// Pure v5 data operations shared by the picker and `emoji-picker-react/data`.
// No React / ShipStyles imports allowed in this module graph.

import type { CustomEmoji } from '../config/customEmojiConfig';
import { defaultEmojiDataOrEmpty } from '../data/defaultEmojiData';

import { getPreparedCore, normalizeQuery, withoutFe0f } from './prepare';
import type {
  EmojiDataOptions,
  EmojiInfo,
  SearchOptions,
  SearchResult,
} from './types';

export type { EmojiDataOptions, EmojiInfo, SearchOptions };

const EMPTY_RESULTS: readonly EmojiInfo[] = Object.freeze([]);

/**
 * Bound on distinct memoized queries per prepared core. The memo is shared
 * process-wide per dataset identity (including server use), so unbounded
 * growth is a leak: evict the least recently used entry past this size.
 * 500 distinct recent queries is generous for interactive sessions while
 * keeping worst-case memory proportional to one result window.
 */
const MAX_QUERY_MEMO_SIZE = 500;

function memoizeQuery(
  core: ReturnType<typeof getPreparedCore>,
  normalized: string,
  results: readonly EmojiInfo[],
): void {
  const memo = core.queryMemo;
  memo.delete(normalized);
  if (memo.size >= MAX_QUERY_MEMO_SIZE) {
    memo.delete(memo.keys().next().value as string);
  }
  memo.set(normalized, results);
}

/**
 * A record whose names contain the query contains every query character,
 * so it sits in each of those characters' buckets. Scanning the smallest
 * one (buckets keep record order) yields exactly the full-scan matches in
 * the same order, for a fraction of the records.
 */
function smallestCandidateBucket(
  core: ReturnType<typeof getPreparedCore>,
  normalized: string,
): readonly EmojiInfo[] {
  let smallest: readonly EmojiInfo[] = core.records;
  // Code points, matching how buckets are keyed (astral chars stay whole).
  for (const char of normalized) {
    const bucket = core.byChar.get(char);
    if (!bucket) {
      return EMPTY_RESULTS;
    }
    if (bucket.length < smallest.length) {
      smallest = bucket;
    }
  }
  return smallest;
}

/**
 * The records that match every term, in dataset order. Memoized: a phrase
 * under itself, several words behind a space (a normalized phrase never
 * starts with one).
 */
export function matchRecords(
  terms: readonly string[],
  options?: EmojiDataOptions,
): readonly EmojiInfo[] {
  const core = getPreparedCore(options?.emojiData);
  const key = (terms.length > 1 ? ' ' : '') + terms.join(' ');
  const matches =
    core.queryMemo.get(key) ??
    // Single-character queries hit the prepared bucket (same membership as
    // a full scan: joined names contain the char iff some name includes it).
    (key.length === 1
      ? (core.byChar.get(key) ?? EMPTY_RESULTS)
      : smallestCandidateBucket(core, terms.join('')).filter((record) =>
          matchesTerms(record.names, terms),
        ));
  memoizeQuery(core, key, matches);
  return matches;
}

/** Never listed by the picker. Without U+FE0F, like every hiddenEmojis entry. */
export const KNOWN_FAILING_EMOJIS = ['2640', '2642', '2695'];

export function queryWords(normalized: string): string[] {
  return normalized.split(/\s+/);
}

/** Whether each term is part of one of the (lowercase) names. */
export function matchesTerms(
  names: readonly string[],
  terms: readonly string[],
): boolean {
  return terms.every((term) => names.some((name) => name.includes(term)));
}

// What people mean by a common chat word. It changes the default order only,
// and only for an emoji that has that very word as a name.
const COMMON_WORDS =
  ' lol:1f602 smile:1f642 love:2764-fe0f thumb:1f44d pray:1f64f sad:1f622 hi:1f44b car:1f697 ';

// Lower is better: the exact name, then the query as a whole word of the
// name ("joy" in "face with tears of joy"), then names starting with it,
// then a word starting with it, then a keyword starting with it ("love" for
// ❤️), then the name containing it ("glove"), then any other keyword match
// ("unhappy" for "happy"). Within each, the user's own suggestions and
// recents come first (their `p` is 0), then more used emojis (the
// dataset's `p`), so "heart" lists ❤️ before 💘. Search already matched
// every emoji passed here.
//
// Without a match for the whole query, each of its words matched: the word
// that matches worst decides, then all of them together. "fire truck" lists
// 🚒 before 🧑‍🚒 (its "truck" is only the end of "firetruck"), and "happy face"
// lists the unhappy ones last.
export function searchRank(
  { n, p }: { n: readonly string[]; p?: number },
  query: string,
): number {
  const names = n.map((each) => each.toLowerCase());
  // The display name is the last one.
  const name = names[names.length - 1];
  const words = ' ' + name + ' ';
  const tiers = (
    matchesTerms(names, [query]) ? [query] : queryWords(query)
  ).map((term) =>
    [
      name === term,
      words.includes(' ' + term + ' '),
      name.startsWith(term),
      words.includes(' ' + term),
      names.some((keyword) => keyword.startsWith(term)),
      name.includes(term),
      true,
    ].indexOf(true),
  );
  // Tiers go up to 6, so 7 per word keeps their sum below one step of the worst.
  return (
    // Not Math.max(...tiers): a long pasted text overflows the call stack.
    (tiers.reduce((worst, tier) => Math.max(worst, tier)) * 7 * tiers.length +
      tiers.reduce((sum, tier) => sum + tier)) *
      1e4 +
    (p ?? 1e4)
  );
}

/**
 * Best first, equally good matches in their given order. A common word's
 * usual emoji then moves up, behind exact names (ranks up to 1e4) and the
 * recents that already led (`p` 0).
 */
export function rankMatches<T>(
  items: readonly T[],
  query: string,
  read: (item: T) => { n: readonly string[]; p?: number; u: string },
): T[] {
  const list = items
    .map((item) => {
      const emoji = read(item);
      return [searchRank(emoji, query), emoji, item] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  const from = list.findIndex(
    ([, { n, u }]) =>
      COMMON_WORDS.includes(` ${query}:${u} `) && n.includes(query),
  );
  if (from > 0) {
    const to = list.findIndex(([rank, { p }]) => p !== 0 && rank > 1e4);
    if (to >= 0 && from > to) list.splice(to, 0, ...list.splice(from, 1));
  }
  return list.map((entry) => entry[2]);
}

// Separators between characters are dropped: "-1" keeps its sign.
export const joined = (text: string) => text.replace(/(.)[\s_-]+/g, '$1');

/**
 * What to search for when a query found nothing: without the colons around it,
 * underscores read as spaces. Empty for a text smiley (":D", ":-)"): that
 * takes two characters in a row that are not punctuation, or +1 or -1.
 */
export function shortcodeQuery(normalized: string): string {
  const text = normalized.replace(/^:|:$/g, '').replace(/_/g, ' ').trim();
  return /^[+-]1$|[^\s!-/:-@[-`{-~]{2}/.test(text) ? text : '';
}

/**
 * The shortcode matches of a shortcodeQuery: the names that contain it, or
 * else those that are it with the spaces left out.
 */
export function matchShortcode(
  text: string,
  options?: EmojiDataOptions,
): readonly EmojiInfo[] {
  if (!text) return EMPTY_RESULTS;
  const found = matchRecords([text], options);
  if (found.length) return found;
  const key = joined(text);
  return getPreparedCore(options?.emojiData).records.filter(({ names }) =>
    names.some((name) => joined(name) === key),
  );
}

// Your own emojis: only `searchEmojis` uses what follows, so the picker
// bundles none of it.

/** matchRecords, after your own emojis that match: the picker lists them first. */
function matchWith(
  own: readonly EmojiInfo[],
  terms: readonly string[],
  options?: EmojiDataOptions,
): readonly EmojiInfo[] {
  const found = matchRecords(terms, options);
  return own.length
    ? own.filter(({ names }) => matchesTerms(names, terms)).concat(found)
    : found;
}

/** matchShortcode over your own emojis and the dataset together. */
function matchShortcodeWith(
  own: readonly EmojiInfo[],
  text: string,
  options?: EmojiDataOptions,
): readonly EmojiInfo[] {
  if (!text || !own.length) return matchShortcode(text, options);
  const found = matchWith(own, [text], options);
  if (found.length) return found;
  const key = joined(text);
  return own
    .filter(({ names }) => names.some((name) => joined(name) === key))
    .concat(matchShortcode(text, options));
}

// Like the picker's, by array identity: one pass over your emojis, not one a
// keystroke.
const customCache = /* @__PURE__ */ new WeakMap<
  object,
  readonly SearchResult[]
>();

/** Custom emojis as records. `unified` and `emoji` are what a pick reports. */
function customRecords(
  customEmojis?: readonly CustomEmoji[],
): readonly SearchResult[] {
  if (!customEmojis) return EMPTY_RESULTS;
  let records = customCache.get(customEmojis);
  if (records) return records;
  records = customEmojis.map(({ id, names, imgUrl }) => {
    const unified = id.toLowerCase();
    const lower = Object.freeze(names.map((name) => name.toLowerCase()));
    return Object.freeze({
      unified,
      emoji: unified,
      name: lower[lower.length - 1] || '',
      names: lower,
      variations: Object.freeze([]),
      addedIn: '0',
      imageUrl: imgUrl,
      sourceId: id,
    });
  });
  customCache.set(customEmojis, records);
  return records;
}

/**
 * Lookup by base or variation unified code.
 * Trims/lowercases input, returns the canonical base record or undefined.
 */
export function getEmojiByUnified(
  unified: string,
  options?: EmojiDataOptions,
): EmojiInfo | undefined {
  const id = normalizeQuery(unified);
  if (!id) {
    return undefined;
  }
  const { byUnified } = getPreparedCore(options?.emojiData);
  return byUnified.get(id) ?? byUnified.get(withoutFe0f(id));
}

/** The picker's order: by rank, equally good matches in dataset order. */
function ranked(
  found: readonly EmojiInfo[],
  query: string,
  { emojiData, suggestedEmojis = [] }: SearchOptions,
): EmojiInfo[] {
  // The matches are the prepared records: each once, and well formed. Only
  // how often each is used comes from the dataset, which may be incomplete.
  const usage = new Map<string, number | undefined>();
  const source = emojiData ?? defaultEmojiDataOrEmpty();
  for (const group of Object.values(source.emojis ?? {})) {
    for (const { u, p } of group ?? []) {
      const id = String(u).toLowerCase();
      if (!usage.has(id)) usage.set(id, p);
    }
  }
  // The picker never lists some symbols.
  const listed = found.filter(
    ({ unified }) => !KNOWN_FAILING_EMOJIS.includes(withoutFe0f(unified)),
  );
  // As in the picker: your suggestions lead equally good matches, in your order.
  if (suggestedEmojis.length) {
    const lead = suggestedEmojis.map((entry) => {
      const id = normalizeQuery(entry);
      // An emoji character is looked up by its code points, as in the picker.
      const unified = /[^\0-\x7f]/.test(id)
        ? Array.from(id, (char) =>
            char.codePointAt(0)!.toString(16).padStart(4, '0'),
          ).join('-')
        : id;
      return getEmojiByUnified(unified, { emojiData })?.unified ?? id;
    });
    const at = ({ unified }: EmojiInfo) =>
      (lead.indexOf(unified) + 1 || lead.length + 1) - 1;
    listed.sort((a, b) => at(a) - at(b));
    lead.forEach((id) => usage.set(id, 0));
  }
  return rankMatches(listed, query, ({ names, unified }) => ({
    n: names,
    p: usage.get(unified),
    u: unified,
  }));
}

/**
 * Dataset search (not a snapshot of one picker instance's visible results).
 * Picker-only layers such as emojiVersion/hiddenEmojis are intentionally not
 * applied here; they remain Root-local filters.
 */
export function searchEmojis(
  query: string,
  options: SearchOptions & {
    customEmojis: readonly CustomEmoji[] | undefined;
  },
): readonly SearchResult[];
// Last, so `ReturnType<typeof searchEmojis>` stays what it was.
export function searchEmojis(
  query: string,
  options?: SearchOptions,
): readonly EmojiInfo[];
export function searchEmojis(
  query: string,
  options?: SearchOptions,
): readonly EmojiInfo[] {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return EMPTY_RESULTS;
  }

  // "happy face" is no emoji's keyword: with no match for the phrase, take
  // the emojis that match every word of it.
  const own = customRecords(options?.customEmojis);
  let found = matchWith(own, [normalized], options);
  if (!found.length) found = matchWith(own, queryWords(normalized), options);
  let searched = normalized;
  if (!found.length) {
    searched = shortcodeQuery(normalized);
    found = matchShortcodeWith(own, searched, options);
  }

  if (options?.order === 'relevance') {
    found = ranked(found, searched, options);
  }
  return Object.freeze([...found]);
}
