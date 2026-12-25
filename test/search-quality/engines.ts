// The engines under evaluation. Each returns emoji IDs (FE0F removed) or
// custom IDs, best first.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { suggestSearchQuery } from '../../src/data-core/pickerData';
import { normalizeQuery } from '../../src/data-core/prepare';
import {
  joined,
  matchesTerms,
  matchRecords,
  matchShortcode,
  queryWords,
  searchEmojis,
  shortcodeQuery,
  rankMatches,
} from '../../src/data-core/search';
import { registerDefaultEmojiData } from '../../src/data/defaultEmojiData';

export type Engine = {
  name: string;
  /** Only these locales' queries; all when absent. */
  locales?: string[];
  search: (
    query: string,
    locale: string,
    custom: boolean,
  ) => Promise<string[]> | string[];
};

export const read = (path: string) =>
  JSON.parse(readFileSync(resolve(__dirname, path), 'utf8'));
export const bare = (id: string) => id.toLowerCase().replace(/-fe0f/g, '');
export const idOf = (emoji: string) =>
  bare(Array.from(emoji, (c) => c.codePointAt(0)!.toString(16)).join('-'));

export type Custom = { id: string; names: string[] };
export const customs: Custom[] = read('custom-emojis.json');

type Raw = { u: string; n: string[]; p?: number };
type Dataset = { emojis: Record<string, Raw[]> };
const datasets = new Map<string, Dataset>();
// Locales without a packaged dataset are searched in English.
export function dataset(locale: string): Dataset {
  let found = datasets.get(locale);
  if (!found) {
    try {
      found = read(`../../src/data/emojis-${locale}.json`) as Dataset;
    } catch {
      found = dataset('en');
    }
    datasets.set(locale, found);
  }
  return found;
}
// As the main and data entries do.
registerDefaultEmojiData(dataset('en') as never);

/** What a blank query should give: no search, so the full list. */
export const ALL = '*';

// Without custom emojis this is the public relevance order, which
// test/search-order-parity.test.tsx holds equal to the rendered picker. With
// them it mirrors the picker; picker-equivalence.test.tsx checks that.
export function pickerSearch(
  query: string,
  locale: string,
  custom: boolean,
  emojiData = dataset(locale),
): string[] {
  const normalized = normalizeQuery(query);
  if (!normalized) return [ALL];
  const options = { emojiData: emojiData as never };
  if (!custom)
    return searchEmojis(query, { ...options, order: 'relevance' }).map(
      ({ unified }) => bare(unified),
    );
  const usage = new Map(
    Object.values(emojiData.emojis)
      .flat()
      .map((raw) => [raw.u.toLowerCase(), raw.p]),
  );
  const collect = (terms: string[]) => [
    ...customs
      .filter((emoji) =>
        matchesTerms(
          emoji.names.map((name) => name.toLowerCase()),
          terms,
        ),
      )
      .map(({ id, names }) => ({ id, names, p: undefined })),
    ...matchRecords(terms, options).map(({ unified, names }) => ({
      id: unified,
      names,
      p: usage.get(unified),
    })),
  ];
  let found = collect([normalized]);
  if (!found.length) found = collect(queryWords(normalized));
  let searched = normalized;
  const text = !found.length && shortcodeQuery(normalized);
  if (text) {
    searched = text;
    found = collect([text]);
    if (!found.length)
      found = [
        ...customs
          .filter(({ names }) =>
            names.some((name) => joined(name.toLowerCase()) === joined(text)),
          )
          .map(({ id, names }) => ({ id, names, p: undefined })),
        ...matchShortcode(text, options).map(({ unified, names }) => ({
          id: unified,
          names,
          p: usage.get(unified),
        })),
      ];
  }
  const meant =
    !found.length &&
    suggestSearchQuery(normalized, { emojiData: dataset(locale) as never });
  if (meant) {
    searched = meant;
    found = collect([meant]);
    if (!found.length) found = collect(queryWords(meant));
  }
  return rankMatches(found, searched, ({ id, names, p }) => ({
    n: names,
    p,
    u: id,
  })).map(({ id }) => bare(id));
}

type Annotations = Record<string, { default?: string[]; tts?: string[] }>;
// What an app gets by naming the emojis itself: the packaged data with the
// names of a CLDR annotation file in place of the English ones.
export function cldrEngine(dir: string): Engine {
  const annotated = new Map<string, Dataset>();
  const load = (locale: string) => {
    let found = annotated.get(locale);
    if (!found) {
      const names: Annotations = {};
      for (const [folder, root] of [
        ['cldr-annotations-full/annotations', 'annotations'],
        [
          'cldr-annotations-derived-full/annotationsDerived',
          'annotationsDerived',
        ],
      ]) {
        const file = `${dir}/node_modules/${folder}/${locale}/annotations.json`;
        const all: Annotations = read(file)[root].annotations;
        for (const [emoji, value] of Object.entries(all))
          names[idOf(emoji)] = value;
      }
      found = {
        emojis: Object.fromEntries(
          Object.entries(dataset('en').emojis).map(([category, list]) => [
            category,
            list.flatMap((raw) => {
              const own = names[bare(raw.u)];
              return own
                ? [{ ...raw, n: [...(own.default ?? []), ...(own.tts ?? [])] }]
                : [];
            }),
          ]),
        ),
      };
      annotated.set(locale, found);
    }
    return found;
  };
  return {
    name: 'epr-picker + CLDR names (he, ar)',
    locales: ['he', 'ar'],
    search: (query, locale) => pickerSearch(query, locale, false, load(locale)),
  };
}

export const ours: Engine[] = [
  { name: 'epr-picker', search: pickerSearch },
  {
    name: 'epr-data (default order)',
    search: (query, locale) =>
      normalizeQuery(query)
        ? searchEmojis(query, { emojiData: dataset(locale) as never }).map(
            ({ unified }) => bare(unified),
          )
        : [ALL],
  },
];
