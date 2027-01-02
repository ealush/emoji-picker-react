// Datasets that ship as code or over the network are packed: the bundled
// default (src/data/emojis.ts), the ESM locale modules (dist/data/emojis-*.mjs)
// which `/cdn` also downloads. They are restored on
// load (src/data/unpackDataset.ts), so the runtime value equals the JSON. As plain records it was close to half of every
// bundle that includes it. Nothing is dropped; the packed form leaves out only
// what the decoder can work out:
//
// - Names: keywords ship in no particular order (every record lists them by
//   length, then alphabetically). A keyword that is a word of the label is
//   implied. `^` in a label is the last full label without a leading
//   "person ", and `=` repeats the previous row's keywords. Flags are
//   `XX>Name`, which also gives their code points.
// - Label words that are not keywords: each word is predicted from its last
//   use; `k` lists the misses.
// - Code points: every first code point is listed once, ascending; an emoji
//   says how far to move through the ones not used yet (`=` stays on the
//   previous emoji's, `=n` returns to the nth used). The rest is an index into a table of suffixes.
// - Versions: run lengths in code point order, where neighbours share one.
// - Variations: a rule number. 1 appends the tone; 2 puts it after the first
//   code point, without fe0f; 3 gives both people of the emoji every pair of
//   tones; 4 and 5 give a two-person template every unequal pair, after rule
//   1's list (4) or before rule 2's (5).
//
// Packing checks its own round trip and throws on data the format cannot hold, so a dataset update fails
// the build and never ships wrong data. Kept free of side effects so tests
// can import it.
import {
  MAX_EMOJIS,
  unpackDataset,
  variations,
  type PackedDataset,
} from '../src/data/unpackDataset';

import type { CleanEmoji, OutputData } from './constants';

const RESERVED = /[;|^=_>]/;
const FLAG_BASE = 0x1f1a5;

const without = (words: readonly string[], drop: ReadonlySet<string>) =>
  words.filter((word) => !drop.has(word));

function letter(index: number): string {
  if (index > 25 + 320) throw new Error('packDataset: too many suffixes');
  return String.fromCharCode(index < 26 ? 65 + index : 166 + index);
}

function countBy(values: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** Distinct values, most used first. */
function table(values: string[]): string[] {
  return [...countBy(values)]
    .sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1))
    .map(([value]) => value);
}

const regionCode = (emoji: CleanEmoji) =>
  emoji.n.find(
    (name) =>
      /^[A-Z]{2}$/.test(name) &&
      emoji.u ===
        Array.from(name, (char) =>
          (char.charCodeAt(0) + FLAG_BASE).toString(16),
        ).join('-'),
  );

/** The word this locale labels flags with: `flag`, `Flagge`, `旗`. */
function flagWord(emojis: CleanEmoji[]): string {
  const words = emojis
    .filter(regionCode)
    .map(({ n }) => n[n.length - 1].split(': '))
    .filter((parts) => parts.length > 1)
    .map(([word]) => word);
  return table(words)[0] ?? '';
}

/** The region code of a flag the short row form can hold. */
function flagCode(emoji: CleanEmoji, word: string): string | undefined {
  const isPlain =
    emoji.n.length === 3 &&
    emoji.n[2].startsWith(`${word}: `) &&
    emoji.n.includes(word);
  return word && isPlain ? regionCode(emoji) : undefined;
}

/** A sparse column: the gap since the previous entry, then its value. */
function sparse(values: (string | undefined)[]): string {
  let last = -1;
  let out = '';
  values.forEach((value, index) => {
    if (!value) return;
    out += index - last + value;
    last = index;
  });
  return out;
}

function packNames(
  emojis: CleanEmoji[],
  word: string,
): { n: string; k: string } {
  const labels = emojis.map(({ n }) => n[n.length - 1]);
  const extrasOf = emojis.map(({ n }, index) =>
    without(
      n.slice(0, -1),
      new Set(
        labels[index].split(' ').filter((word) => word !== labels[index]),
      ),
    ),
  );
  const usage = countBy(extrasOf.flat());
  // Each keyword is followed by the one that has followed it most, so the
  // compressor finds long repeats.
  const followed = new Map<string, number>();
  const chain = (words: string[]): string[] => {
    const left = new Set(words);
    const out: string[] = [];
    let last = '';
    const score = (word: string) =>
      2 * (followed.get(`${last} ${word}`) ?? 0) +
      Math.log2(usage.get(word)!) / 20;
    while (left.size) {
      const [best] = [...left].sort(
        (a, b) => score(b) - score(a) || (a < b ? -1 : 1),
      );
      followed.set(
        `${last} ${best}`,
        (followed.get(`${last} ${best}`) ?? 0) + 1,
      );
      out.push(best);
      left.delete(best);
      last = best;
    }
    return out;
  };
  const isKeyword = new Map<string, boolean>();
  const flipped: (string | undefined)[] = [];
  let fallback = true;
  let base = '';
  let previous: string[] = [];

  const rows = emojis.map((emoji, index) => {
    const label = labels[index];
    if (emoji.n.some((name) => RESERVED.test(name)))
      throw new Error(`packDataset: reserved character in "${label}"`);

    // Which label words are keywords.
    let misses = '';
    [...new Set(label.split(' '))].forEach((word, position) => {
      if (word === label) return;
      const keep = emoji.n.includes(word);
      if (keep !== (isKeyword.get(word) ?? fallback))
        misses += String.fromCharCode(97 + position);
      if (!isKeyword.has(word)) fallback = keep;
      isKeyword.set(word, keep);
    });
    flipped.push(misses);

    const repeats =
      extrasOf[index].length > 0 &&
      extrasOf[index].join() === [...previous].join();
    const words = repeats ? [] : chain(extrasOf[index]);

    const code = flagCode(emoji, word);
    previous = extrasOf[index];
    if (code) {
      base = label;
      return `${code}>${label.slice(word.length + 2)}`;
    }

    const tail = base && label.endsWith(base) ? base : '';
    const lead = label.slice(0, label.length - tail.length);
    const derived = tail.length > 2 && /^(wo)?m[ae]n ?$/.test(lead);
    if (!derived) base = label.replace(/^person ?/, '');
    return (
      (derived ? `${lead}^` : label) +
      (repeats
        ? '|='
        : words.length
          ? `|${words.map((word) => word.replace(/ /g, '_')).join(' ')}`
          : '')
    );
  });
  return { n: rows.join('\n'), k: sparse(flipped) };
}

function packPoints(
  emojis: CleanEmoji[],
  word: string,
): { f: string; u: string; s: string } {
  const split = emojis.map((emoji): [number, string] => {
    if (flagCode(emoji, word)) return [NaN, ''];
    const [first, ...rest] = emoji.u.split('-');
    return [parseInt(first, 16), rest.map((point) => `-${point}`).join('')];
  });
  const suffixes = table(split.map(([, suffix]) => suffix));
  const unused = [...new Set(split.map(([point]) => point))]
    .filter((point) => !Number.isNaN(point))
    .sort((a, b) => a - b);

  const f: string[] = [];
  for (let i = 0, last = 0; i < unused.length; i++) {
    const start = i;
    while (unused[i + 1] === unused[i] + 1) i++;
    const run = i > start ? `.${(i - start).toString(36)}` : '';
    f.push((unused[start] - last).toString(36) + run);
    last = unused[i];
  }

  const used: number[] = [];
  let cursor = 0;
  let previous = 0;
  const u = split.map(([point, suffix]) => {
    let move = '';
    if (point === previous) move = '=';
    else if (used.includes(point)) {
      move = `=${used.indexOf(point).toString(36)}`;
      previous = point;
    } else if (!Number.isNaN(point)) {
      const index = unused.indexOf(point);
      used.push(point);
      if (index !== cursor) move = (index - cursor).toString(36);
      unused.splice(index, 1);
      cursor = index;
      previous = point;
    }
    return move + letter(suffixes.indexOf(suffix));
  });
  return { f: f.join(' '), u: u.join(''), s: suffixes.join(' ') };
}

function packVersions(
  emojis: CleanEmoji[],
  word: string,
): { a: string; r: string } {
  const versions = table(emojis.map((emoji) => emoji.a ?? ''));
  const first = (emoji: CleanEmoji) =>
    flagCode(emoji, word) ? 0 : parseInt(emoji.u, 16);
  const a = [...emojis]
    .sort((x, y) => first(x) - first(y))
    .map((emoji) => String.fromCharCode(97 + versions.indexOf(emoji.a ?? '')))
    .join('')
    .replace(/(.)\1+/g, (run, version: string) => version + run.length);
  return { a, r: versions.join(' ') };
}

function packVariations(emojis: CleanEmoji[]): { v: string; t: string } {
  const templates: string[] = [];
  const v = emojis.map((emoji) => {
    if (!emoji.v) return 0;
    // A two-person entry without its tones: `1f468-200d-1f430-200d-1f468`.
    const template = (
      emoji.v.find((id) => /-1f3fb-.*-1f3fc$/.test(id)) ?? ''
    ).replace(/-1f3f[bc]/g, '');
    const rule = [1, 2, 3, 4, 5].find(
      (candidate) =>
        (candidate < 4 || template) &&
        variations(candidate, emoji.u, template).join() === emoji.v!.join(),
    );
    if (!rule)
      throw new Error(
        `packDataset: no rule gives the variations of ${emoji.u}`,
      );
    if (rule > 3) templates.push(template);
    return rule;
  });
  return { v: v.join(''), t: templates.join(' ') };
}

export function packDataset(data: OutputData): PackedDataset {
  const packed = pack(data);
  if (JSON.stringify(unpackDataset(packed)) !== JSON.stringify(data))
    throw new Error('packDataset: the packed dataset does not restore exactly');
  return packed;
}

function pack(data: OutputData): PackedDataset {
  const emojis = Object.values(data.emojis).flat();
  if (emojis.length > MAX_EMOJIS)
    throw new Error('packDataset: too many emojis');
  const word = flagWord(emojis);
  return {
    l: word,
    c: Object.fromEntries(
      Object.entries(data.categories).map(([key, { category, name }]) => [
        key,
        category === key ? name : `${name}=${category}`,
      ]),
    ),
    g: Object.fromEntries(
      Object.entries(data.emojis).map(([group, list]) => [group, list.length]),
    ),
    ...packNames(emojis, word),
    ...packPoints(emojis, word),
    ...packVersions(emojis, word),
    p: sparse(
      emojis.map(({ p }) => (p ? String.fromCharCode(96 + p) : undefined)),
    ),
    ...packVariations(emojis),
    ...(data.labels && { b: data.labels }),
  };
}
