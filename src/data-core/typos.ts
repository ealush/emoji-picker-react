// "Did you mean": a correction for a query that finds nothing. Separate from
// search itself, so no existing result can change. A wrong guess is worse than
// none, so it only guesses at a few shapes of slip, and only when exactly one
// emoji word is one edit away.

import { getRegisteredDefaultEmojiData } from '../data/defaultEmojiData';

import { getPreparedCore, normalizeQuery } from './prepare';
import { matchQuery, matchRecords, queryWords } from './search';
import type { EmojiData, EmojiDataOptions } from './types';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function key(char: string): [number, number] | undefined {
  const y = ROWS.findIndex((row) => row.includes(char));
  return y < 0 ? undefined : [ROWS[y].indexOf(char) + y / 2, y];
}

function neighbors(a: string, b: string): boolean {
  const p = key(a);
  const q = key(b);
  return !!p && !!q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
}

// Lower is likelier: swapped letters, a letter doubled or not, a neighboring
// key, a missing letter. The rest are one edit away but too often a different
// word, so they are never suggested and only make a guess ambiguous.
const SWAP = 0;
const DOUBLE = 1;
const NEIGHBOR = 2;
const MISSING = 3;
const OTHER = 4;
// Shorter words are too close to each other.
const MIN_LENGTH = [4, 4, 5, 6];

const mayBeSlip = (typed: string, word: string) =>
  typed !== word && Math.abs(typed.length - word.length) <= 1;

function slip(typed: string, word: string): number | undefined {
  if (!mayBeSlip(typed, word)) return;
  let i = 0;
  while (typed[i] === word[i]) i++;
  const a = typed.slice(i);
  const b = word.slice(i);
  if (a.length === b.length) return replaced(a, b);
  const extra = typed.length > word.length;
  const long = extra ? typed : word;
  if (long.slice(i + 1) !== (extra ? b : a)) return;
  if (long[i] === long[i - 1] || long[i] === long[i + 1]) return DOUBLE;
  return extra ? OTHER : MISSING;
}

// The rest of two words of one length, from their first difference.
function replaced(a: string, b: string): number | undefined {
  if (a.slice(1) === b.slice(1))
    return neighbors(a[0], b[0]) ? NEIGHBOR : OTHER;
  return a === b[1] + b[0] + b.slice(2) ? SWAP : undefined;
}

const vocabularies = new WeakMap<object, readonly string[]>();

function vocabulary(emojiData?: EmojiData | null): readonly string[] {
  const core = getPreparedCore(emojiData ?? undefined);
  let words = vocabularies.get(core);
  if (!words) {
    const found = new Set<string>();
    for (const { names } of core.records)
      for (const name of names)
        for (const word of name.split(/[\s-]+/))
          if (word.length > 2) found.add(word);
    words = [...found];
    vocabularies.set(core, words);
  }
  return words;
}

function correctWord(
  typed: string,
  words: readonly string[],
): string | undefined {
  let near: [string, number][] = [];
  for (const word of words) {
    const kind = slip(typed, word);
    if (kind !== undefined) near.push([word, kind]);
  }
  // "rocket" and "rockets" are one guess: the shorter.
  near = near.filter(
    ([word]) =>
      !near.some(([other]) => other !== word && word.startsWith(other)),
  );
  if (near.length !== 1) return;
  const [[word, kind]] = near;
  // People rarely miss the first letter, unless they swap it with the next.
  if (kind === OTHER || typed.length < MIN_LENGTH[kind]) return;
  return word[0] === typed[0] || kind === SWAP ? word : undefined;
}

function correct(
  normalized: string,
  options: EmojiDataOptions,
): string | undefined {
  const words: string[] = [];
  for (const typed of queryWords(normalized)) {
    const word = matchRecords([typed], options).length
      ? typed
      : correctWord(typed, vocabulary(options.emojiData));
    if (!word) return;
    words.push(word);
  }
  const suggestion = words.join(' ');
  return matchQuery(suggestion, options).length ? suggestion : undefined;
}

/**
 * The query the user probably meant, when `query` finds nothing: show it as
 * "did you mean", then search it. Undefined when the query has results, or
 * when there is no single likely correction.
 */
export function suggestSearchQuery(
  query: string,
  options?: EmojiDataOptions,
): string | undefined {
  const normalized = normalizeQuery(query);
  if (!normalized || matchQuery(normalized, options).length) return;
  // As searchEmojis in relevance order: English words also count.
  const english = getRegisteredDefaultEmojiData();
  if (english && matchQuery(normalized, { emojiData: english }).length) return;
  return (
    correct(normalized, options ?? {}) ??
    (english ? correct(normalized, { emojiData: english }) : undefined)
  );
}
