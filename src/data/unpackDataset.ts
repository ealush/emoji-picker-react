import type { EmojiData } from '../types/exposedTypes';

// Restores a dataset from the packed form scripts/packDataset.ts writes; that
// file documents the format. The bundled default (emojis.ts) and the ESM
// locale modules, which `/cdn` also downloads, are packed. The result equals the
// locale's JSON exactly, key order included
// (test/default-dataset-compaction.test.ts).

export interface PackedDataset {
  /** Category names by key; `=key` entries alias another category. */
  c: Record<string, string>;
  /** Emoji count per group, in group order. */
  g: Record<string, number>;
  /** The word flags are labelled with: `flag` in `flag: Andorra`. */
  l: string;
  /** Names, one `;`-separated row per emoji. */
  n: string;
  /** Every first code point, ascending: `step` or `step.run length`. */
  f: string;
  /** Moves through `f`, each ended by the emoji's suffix letter. */
  u: string;
  /** The suffixes those letters index. */
  s: string;
  /** Version letters in code point order: letter, then its run length. */
  a: string;
  /** The versions those letters index. */
  r: string;
  /** Usage bands: `gap` then band letter. */
  p: string;
  /** Variation rule digit per emoji. */
  v: string;
  /** Two-person templates for rules 4 and 5, in order of use. */
  t: string;
  /** Label words whose keyword status is mispredicted: gap, then positions as letters. */
  k: string;
  /** Interface translations, as in the JSON. English has none. */
  b?: Record<string, string>;
}

type Emoji = { n: string[]; u: string; v?: string[]; a: string; p?: number };

const TONES = ['1f3fb', '1f3fc', '1f3fd', '1f3fe', '1f3ff'];

export const MAX_EMOJIS = 1 << 13;

/** Adds `word` in keyword order: by length, then alphabetically. */
function insert(names: string[], word: string): void {
  let i = names.length;
  for (; i; i--) {
    const other = names[i - 1];
    if (
      other.length < word.length ||
      (other.length === word.length && other < word)
    )
      break;
    names[i] = other;
  }
  names[i] = word;
}

/** The variation list rule `rule` produces (rules 1-5, packDataset.ts). */
export function variations(
  rule: number,
  unified: string,
  template: string,
): string[] {
  // `1f3c3-200d-2642-fe0f`: tones follow the first point, replacing fe0f.
  const [, first, rest] = /^(\w+)(?:-fe0f)?(.*)/.exec(unified)!;
  const single = TONES.map((tone) =>
    rule % 3 === 1 ? `${unified}-${tone}` : `${first}-${tone}${rest}`,
  );
  if (rule < 3) return single;
  const points = (rule === 3 ? unified : template).split('-');
  const last = points.pop();
  const [lead, ...middle] = points;
  const pairs = TONES.flatMap((one) =>
    TONES.filter((two) => rule === 3 || one !== two).map((two) =>
      [lead, one, ...middle, last, two].join('-'),
    ),
  );
  return rule === 3
    ? pairs
    : rule === 4
      ? [...single, ...pairs]
      : [...pairs, ...single];
}

/** Entries of a sparse column (`gap` then value) by index. */
function sparse(column: string): Record<number, string> {
  const entries: Record<number, string> = {};
  let index = -1;
  for (const [, gap, value] of column.matchAll(/(\d+)(\D+)/g))
    entries[(index += +gap)] = value;
  return entries;
}

export function unpackDataset(packed: PackedDataset): EmojiData {
  const suffixes = packed.s.split(' ');
  const versions = packed.r.split(' ');
  const templates = packed.t.split(' ');
  const bands = sparse(packed.p);
  const flipped = sparse(packed.k);
  const points = packed.u.match(/[^A-Z\u00c0-\u01ff]*./g)!;
  // First code points no earlier emoji has used.
  const unused: number[] = [];
  const used: number[] = [];
  packed.f.split(' ').reduce((last, entry) => {
    const [step, run = '0'] = entry.split('.');
    last += parseInt(step, 36);
    const end = last + parseInt(run, 36);
    for (; last <= end; last++) unused.push(last);
    return end;
  }, 0);
  const isKeyword = new Map<string, boolean>();
  let fallback = true;
  let point = 0;
  let cursor = 0;
  let base = '';
  let extras: string[] = [];

  /** Reads a row into `extras` and returns its label. */
  const readRow = (row: string, isFlag: boolean): string => {
    const bar = row.indexOf('|');
    let label = bar < 0 ? row : row.slice(0, bar);
    if (isFlag) {
      extras = [packed.l, label.slice(0, 2)];
      label = `${packed.l}: ${label.slice(3)}`;
    } else if (bar < 0) extras = [];
    else if (row[bar + 1] !== '=')
      extras = row
        .slice(bar + 1)
        .split(' ')
        .map((word) => word.replace(/_/g, ' '));
    if (label.includes('^')) return label.replace('^', base);
    base = label.replace(/^person ?/, '');
    return label;
  };

  // Label words are keywords too, unless their last use says otherwise.
  const readNames = (label: string, flips = ''): string[] => {
    const names: string[] = [];
    extras.forEach((word) => insert(names, word));
    const words = label.split(' ');
    let position = 0;
    if (words.length > 1)
      words.forEach((word, index) => {
        if (words.indexOf(word) < index) return;
        const known = isKeyword.get(word);
        let keep = known ?? fallback;
        if (flips.includes(String.fromCharCode(97 + position++))) keep = !keep;
        if (known === undefined) fallback = keep;
        isKeyword.set(word, keep);
        if (keep) insert(names, word);
      });
    names.push(label);
    return names;
  };

  const readUnified = (token: string, isFlag: boolean): string => {
    if (isFlag)
      return Array.from(extras[1], (char) =>
        (char.charCodeAt(0) + 0x1f1a5).toString(16),
      ).join('-');
    // `=` keeps the previous emoji's first point, `=n` returns to the nth.
    if (token[0] !== '=') {
      cursor += parseInt(token.slice(0, -1), 36) || 0;
      [point] = unused.splice(cursor, 1);
      used.push(point);
    } else if (token.length > 2) point = used[parseInt(token.slice(1, -1), 36)];
    const letter = token.charCodeAt(token.length - 1);
    return (
      point.toString(16).padStart(4, '0') +
      suffixes[letter - (letter > 90 ? 166 : 65)]
    );
  };

  // Sorted by first code point (flags first), then dataset order.
  const byPoint = new Float64Array(points.length);
  const list = packed.n.split('\n').map((row, index): Emoji => {
    const isFlag = row[2] === '>';
    const names = readNames(readRow(row, isFlag), flipped[index]);
    const unified = readUnified(points[index], isFlag);
    byPoint[index] = (isFlag ? 0 : point) * MAX_EMOJIS + index;
    const emoji = { n: names, u: unified } as Emoji;
    const rule = +packed.v[index];
    if (rule)
      emoji.v = variations(rule, unified, rule > 3 ? templates.shift()! : '');
    emoji.a = '';
    if (bands[index]) emoji.p = bands[index].charCodeAt(0) - 96;
    return emoji;
  });

  byPoint.sort();
  let next = 0;
  for (const [, letter, run] of packed.a.matchAll(/(\D)(\d*)/g))
    for (let left = +run || 1; left--;)
      list[byPoint[next++] % MAX_EMOJIS].a =
        versions[letter.charCodeAt(0) - 97];

  const emojis: Record<string, Emoji[]> = {};
  for (const group in packed.g) emojis[group] = list.splice(0, packed.g[group]);
  const categories: Record<string, { category: string; name: string }> = {};
  for (const key in packed.c) {
    const [name, category = key] = packed.c[key].split('=');
    categories[key] = { category, name };
  }
  return {
    categories,
    emojis,
    ...(packed.b && { labels: packed.b }),
  } as unknown as EmojiData;
}
