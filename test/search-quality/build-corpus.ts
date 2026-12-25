// Builds corpus.json from authored.tsv (hand-written) and from CLDR names in
// emojibase-data (generated). Expectations never come from the search engine:
// the packaged dataset is read only to check that an accepted emoji exists.
// Run: npx tsx test/search-quality/build-corpus.ts
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

import { areTwins, oneEdit } from './twins';

type Entry = {
  hexcode: string;
  label: string;
  emoji: string;
  skins?: unknown[];
};
export type CorpusQuery = {
  id: string;
  class: string;
  locale: string;
  query: string;
  /** Acceptable emoji IDs (FE0F removed) or custom IDs; empty: no results. */
  accept: string[];
  status: 'authored' | 'generated';
  provenance: string;
  split: 'dev' | 'heldout';
};

const here = new URL('.', import.meta.url);
const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, here), 'utf8'));
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
const bare = (id: string) => id.toLowerCase().replace(/-fe0f/g, '');
const idOf = (emoji: string) =>
  bare(Array.from(emoji, (c) => c.codePointAt(0)!.toString(16)).join('-'));

const dataset = read('../../src/data/emojis-en.json') as {
  emojis: Record<string, { u: string; n: string[] }[]>;
};
const known = new Set(
  Object.values(dataset.emojis)
    .flat()
    .map(({ u }) => bare(u)),
);
const cldr = (
  read('../../node_modules/emojibase-data/en/data.json') as Entry[]
).filter((entry) => known.has(bare(entry.hexcode)));

/** Expected of a blank query: no search, so the picker shows everything. */
const ALL = '*';

const queries: Omit<CorpusQuery, 'id' | 'split'>[] = [];
const seen = new Set<string>();
function add(query: (typeof queries)[number]): boolean {
  // Custom queries run against their own custom set, so they may repeat.
  const key = `${query.class === 'custom'}|${query.locale}|${query.query}`;
  // Empty-result classes keep their distinct whitespace spellings.
  if (seen.has(key)) return false;
  seen.add(key);
  queries.push(query);
  return true;
}

const names = Object.values(dataset.emojis)
  .flat()
  .flatMap(({ n }) => n.map((name) => name.toLowerCase()));
const nameWords = [...new Set(names.flatMap((name) => name.split(' ')))];
// A near miss is a real word that is part of no name yet one edit from a word
// of one, so typo tolerance has a chance to get it wrong.
const isNearMiss = (word: string) =>
  word.length >= 4 &&
  !names.some((name) => name.includes(word)) &&
  nameWords.some((other) => oneEdit(word, other));

readFileSync(new URL('authored.tsv', here), 'utf8')
  .split('\n')
  .forEach((line, index) => {
    if (!line || line.startsWith('#')) return;
    const [kind, locale, query, expected] = line.split('\t');
    if (kind === 'near-miss' && !isNearMiss(query)) return;
    const accept =
      expected === '-'
        ? []
        : expected === '*'
          ? [ALL]
          : expected.split(' ').map((token) => {
              if (token.startsWith('custom:')) return token.slice(7);
              const id = idOf(token);
              if (!known.has(id)) throw new Error(`Unknown emoji: ${line}`);
              return id;
            });
    const added = add({
      class: kind,
      locale,
      query,
      accept,
      status: 'authored',
      provenance: `authored.tsv line ${index + 1}, one pass by the implementing agent`,
    });
    if (!added && kind !== 'blank') throw new Error(`Duplicate query: ${line}`);
  });

// A stable pseudo-random order, independent of dataset order.
const shuffled = <T>(list: T[], salt: string, key: (item: T) => string) =>
  [...list].sort((a, b) =>
    hash(salt + key(a)).localeCompare(hash(salt + key(b))),
  );
const words = (label: string) => label.toLowerCase().split(' ');
const plain = cldr.filter(({ label }) => /^[a-z]+( [a-z]+)*$/i.test(label));

function generate(
  kind: string,
  count: number,
  source: Entry[],
  make: (entry: Entry, index: number) => [string, string[], string] | null,
) {
  let made = 0;
  let index = 0;
  for (const entry of shuffled(source, kind, (e) => e.hexcode)) {
    if (made === count) return;
    const result = make(entry, index++);
    if (!result) continue;
    const [query, accept, transform] = result;
    if (
      add({
        class: kind,
        locale: 'en',
        query,
        accept,
        status: 'generated',
        provenance: `CLDR name of ${entry.hexcode} "${entry.label}"; ${transform}`,
      })
    )
      made++;
  }
  throw new Error(`Only ${made} of ${count} ${kind} queries`);
}

generate(
  'reordered',
  95,
  plain.filter(({ label }) => [2, 3, 4].includes(words(label).length)),
  (entry) => [
    words(entry.label).reverse().join(' '),
    [bare(entry.hexcode)],
    'words reversed',
  ],
);

// The emojis whose CLDR name holds all the words, whole.
const named = (name: string) =>
  cldr
    .filter(({ label }) =>
      words(name).every((word) => words(label).includes(word)),
    )
    .map(({ hexcode }) => bare(hexcode));
const keys = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const NEIGHBOURS: Record<string, string> = {};
for (const row of keys)
  [...row].forEach((key, at) => {
    NEIGHBOURS[key] = (row[at - 1] ?? '') + (row[at + 1] ?? '');
  });
const edits = ['deletion', 'insertion', 'substitution', 'transposition'];
generate(
  'typos',
  100,
  plain.filter(
    ({ label }) =>
      words(label).length <= 2 && words(label).some((w) => w.length >= 5),
  ),
  (entry, index) => {
    const parts = words(entry.label);
    const at = parts.findIndex((w) => w.length >= 5);
    const word = parts[at];
    // Never the first letter; people rarely miss it.
    const i = 1 + (parseInt(hash(word).slice(0, 6), 16) % (word.length - 2));
    const edit = edits[index % 4];
    // A slip of the finger: a key beside the right one, or the letter twice.
    const near = NEIGHBOURS[word[i]] ?? word[i];
    const other = near[parseInt(hash(word).slice(6, 8), 16) % near.length];
    const typo =
      edit === 'deletion'
        ? word.slice(0, i) + word.slice(i + 1)
        : edit === 'insertion'
          ? word.slice(0, i) + (index % 8 < 4 ? word[i] : other) + word.slice(i)
          : edit === 'substitution'
            ? word.slice(0, i) + other + word.slice(i + 1)
            : word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2);
    if (typo === word) return null;
    parts[at] = typo;
    return [
      parts.join(' '),
      named(entry.label),
      `${edit} at ${i} in "${word}"`,
    ];
  },
);

const tones = [
  'light skin tone',
  'medium-light skin tone',
  'medium skin tone',
  'medium-dark skin tone',
  'dark skin tone',
];
generate(
  'skin-tones',
  60,
  cldr.filter((entry) => entry.skins && /^[a-z ]+$/i.test(entry.label)),
  (entry, index) => {
    const tone = tones[index % 5];
    const form = index % 3;
    const label = entry.label.toLowerCase();
    return [
      form === 0
        ? `${label} ${tone}`
        : form === 1
          ? `${tone} ${label}`
          : `${label} ${tone.replace(' skin tone', '')}`,
      [bare(entry.hexcode)],
      `with "${tone}"; search returns the base emoji`,
    ];
  },
);

generate(
  'flags',
  100,
  cldr.filter(({ label }) => label.startsWith('flag: ')),
  (entry, index) => {
    const region = entry.label.slice(6).toLowerCase();
    const forms = [
      `flag ${region}`,
      `${region} flag`,
      region,
      `flag: ${region}`,
    ];
    // A bare region name may also mean its map or landmarks; flags only here.
    return [forms[index % 4], [bare(entry.hexcode)], `form ${index % 4}`];
  },
);

generate(
  'zwj',
  60,
  cldr.filter(
    ({ hexcode, label }) =>
      hexcode.includes('200D') && /^[a-z ]+(: [a-z ]+)?$/i.test(label),
  ),
  (entry) => [
    entry.label.toLowerCase().replace(':', ''),
    [bare(entry.hexcode)],
    'name without punctuation',
  ],
);

const corrected: Record<string, string[]> = {
  'free buttn': ['🆓'],
  balleoon: ['🎈'],
  womn: ['👩'],
  leon: ['🍋', '🦁'],
};

// Split by answer group, so that near duplicates stay on one side.
const parent = queries.map((_, index) => index);
const find = (i: number): number =>
  parent[i] === i ? i : (parent[i] = find(parent[i]));
const firstWith = new Map<string, number>();
queries.forEach((query, index) => {
  const fix = Object.hasOwn(corrected, query.query) && corrected[query.query];
  if (fix) query.accept = fix.map(idOf);
  const bareWords = query.query
    .normalize('NFD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()
    .split(' ')
    .sort()
    .join(' ');
  const source = /in "([a-z]+)"$/.exec(query.provenance)?.[1];
  for (const key of [
    query.accept.length && query.accept[0] !== ALL
      ? `answer ${[...query.accept].sort()}`
      : '',
    `words ${bareWords}`,
    source ? `source ${source}` : '',
  ]) {
    if (!key) continue;
    const other = firstWith.get(key);
    if (other === undefined) firstWith.set(key, index);
    else parent[find(index)] = find(other);
  }
});
const members = new Map<number, typeof queries>();
queries.forEach((query, index) => {
  const root = find(index);
  members.set(root, [...(members.get(root) ?? []), query]);
});
// The audit showed these held-out answers to the implementer: their groups
// stay out of the development set.
const seenHeldOut = ['✨', '❇️', '✋', '🤚', '⚖️', '🌿'].map(idOf);
const splitOf = new Map<(typeof queries)[number], 'dev' | 'heldout'>();
for (const group of members.values()) {
  const key = group.map((q) => `${q.class}|${q.query}`).sort()[0];
  const held =
    parseInt(hash(`v2 ${key}`).slice(0, 4), 16) % 10 < 3 ||
    group.some((q) => q.accept.some((id) => seenHeldOut.includes(id)));
  for (const query of group) splitOf.set(query, held ? 'heldout' : 'dev');
}

// Near twins (champagn and champagne) do not stay apart either. Their groups
// are joined, and a joined group with a development query is development: that
// one was seen. Every other query keeps its split.
for (let i = 0; i < queries.length; i++)
  for (let j = i + 1; j < queries.length; j++)
    if (areTwins(queries[i], queries[j])) parent[find(i)] = find(j);
const seenInDev = new Set(
  queries.flatMap((query, index) =>
    splitOf.get(query) === 'dev' ? [find(index)] : [],
  ),
);
queries.forEach((query, index) => {
  if (seenInDev.has(find(index))) splitOf.set(query, 'dev');
});

const corpus = {
  version: 3,
  queries: queries.map((query): CorpusQuery => {
    const digest = hash(`${query.class}|${query.locale}|${query.query}`);
    return {
      id: digest.slice(0, 12),
      ...query,
      split: splitOf.get(query)!,
    };
  }),
};
writeFileSync(
  new URL('corpus.json', here),
  '{"version":3,"queries":[\n' +
    corpus.queries.map((q) => JSON.stringify(q)).join(',\n') +
    '\n]}\n',
);
const count = (test: (q: CorpusQuery) => boolean) =>
  corpus.queries.filter(test).length;
console.log({
  total: corpus.queries.length,
  authored: count((q) => q.status === 'authored'),
  nearMiss: count((q) => q.class === 'near-miss'),
  heldout: count((q) => q.split === 'heldout'),
});
