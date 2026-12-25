// Pure v5 data operations shared by the picker and `emoji-picker-react/data`.
// No React / ShipStyles imports allowed in this module graph.

import {
  defaultEmojiDataOrEmpty,
  getRegisteredDefaultEmojiData,
} from '../data/defaultEmojiData';

import {
  getPreparedCore,
  normalizeQuery,
  normalizeUnified,
  withoutFe0f,
} from './prepare';
import type {
  EmojiData,
  EmojiDataOptions,
  EmojiInfo,
  SearchOptions,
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
  if (memo.has(normalized)) {
    memo.delete(normalized);
  } else if (memo.size >= MAX_QUERY_MEMO_SIZE) {
    const oldest = memo.keys().next();
    if (!oldest.done) {
      memo.delete(oldest.value);
    }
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
  for (const char of Array.from(normalized)) {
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

function tier(names: readonly string[], term: string): number {
  // The display name is the last one.
  const name = names[names.length - 1];
  const words = ' ' + name + ' ';
  return [
    name === term,
    words.includes(' ' + term + ' '),
    name.startsWith(term),
    words.includes(' ' + term),
    names.some((keyword) => keyword.startsWith(term)),
    name.includes(term),
    true,
  ].indexOf(true);
}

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
  {
    n,
    p,
    also,
  }: { n: readonly string[]; p?: number; also?: readonly string[] },
  query: string,
): number {
  const names = n.map((each) => each.toLowerCase());
  const tiers = (
    matchesTerms(names, [query]) ? [query] : queryWords(query)
  ).map((term) =>
    // A word typed in English counts as well as one in the dataset's language.
    also ? Math.min(tier(names, term), tier(also, term)) : tier(names, term),
  );
  // Tiers go up to 6, so 7 per word keeps their sum below one step of the worst.
  return (
    (Math.max(...tiers) * 7 * tiers.length +
      tiers.reduce((sum, tier) => sum + tier)) *
      1e4 +
    (p ?? 1e4)
  );
}

/** The matches of the phrase, or else of every word of it. */
export function matchQuery(
  normalized: string,
  options?: EmojiDataOptions,
): readonly EmojiInfo[] {
  const phrase = matchRecords([normalized], options);
  return phrase.length ? phrase : matchRecords(queryWords(normalized), options);
}

/**
 * For a query of several words that neither language matches on its own
 * ("feu flame"): the dataset's records where every word is part of a name in
 * one language or the other, each with its English names. "oe" also finds "œ".
 */
export function matchEitherLanguage(
  words: readonly string[],
  emojiData: EmojiData | undefined,
  english: EmojiData,
): (EmojiInfo & { also: readonly string[] })[] {
  if (words.length < 2) return [];
  const local = { emojiData };
  let found: EmojiInfo[] | undefined;
  for (const word of words) {
    const hits = new Set(matchRecords([word], local));
    for (const { unified } of matchRecords([word], { emojiData: english })) {
      const own = getEmojiByUnified(unified, local);
      if (own) hits.add(own);
    }
    for (const own of matchRecords(['œ'], local)) {
      if (own.names.some((name) => name.replace(/œ/g, 'oe').includes(word))) {
        hits.add(own);
      }
    }
    found = found ? found.filter((own) => hits.has(own)) : Array.from(hits);
    // Most misses end here, at the first word neither language knows.
    if (!found.length) return [];
  }
  const all = new Set(found);
  // In dataset order, which breaks ranking ties.
  return getPreparedCore(emojiData).records.flatMap((own) => {
    const also =
      all.has(own) &&
      getEmojiByUnified(own.unified, { emojiData: english })?.names;
    return also ? [{ ...own, also }] : [];
  });
}

/**
 * Lookup by base or variation unified code.
 * Trims/lowercases input, returns the canonical base record or undefined.
 */
export function getEmojiByUnified(
  unified: string,
  options?: EmojiDataOptions,
): EmojiInfo | undefined {
  if (!unified || typeof unified !== 'string') {
    return undefined;
  }
  const normalized = normalizeUnified(unified);
  if (!normalized) {
    return undefined;
  }
  const core = getPreparedCore(options?.emojiData);
  return (
    core.byUnified.get(normalized) ??
    core.byUnified.get(withoutFe0f(normalized))
  );
}

/** The picker's order: by rank, equally good matches in dataset order. */
function ranked(
  found: readonly (EmojiInfo & { also?: readonly string[] })[],
  query: string,
  emojiData?: EmojiData | null,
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
  return (
    found
      // The picker never lists some symbols.
      .filter(
        ({ unified }) => !KNOWN_FAILING_EMOJIS.includes(withoutFe0f(unified)),
      )
      .map((info) => {
        const p = usage.get(info.unified);
        return [
          info,
          searchRank({ n: info.names, p, also: info.also }, query),
        ] as const;
      })
      .sort((a, b) => a[1] - b[1])
      .map(([info]) => info)
  );
}

/**
 * Dataset search (not a snapshot of one picker instance's visible results).
 * Picker-only layers such as emojiVersion/hiddenEmojis are intentionally not
 * applied here; they remain Root-local filters.
 */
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
  let found = matchQuery(normalized, options);

  if (options?.order === 'relevance') {
    // As the default picker: English words when nothing else matches, with
    // the active dataset's records.
    const english = !found.length && getRegisteredDefaultEmojiData();
    if (english) {
      const matches = matchQuery(normalized, { emojiData: english });
      found = ranked(matches, normalized, english).flatMap(
        ({ unified }) => getEmojiByUnified(unified, options) ?? [],
      );
      // Then each word in either language, ranked by both sets of names.
      if (!found.length) {
        const mixed = matchEitherLanguage(
          queryWords(normalized),
          options.emojiData,
          english,
        );
        found = ranked(mixed, normalized, options.emojiData).flatMap(
          ({ unified }) => getEmojiByUnified(unified, options) ?? [],
        );
      }
    } else {
      found = ranked(found, normalized, options.emojiData);
    }
  }
  return Object.freeze([...found]);
}
