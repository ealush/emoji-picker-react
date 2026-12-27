import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import CdnPicker from '../src/cdn';
import { searchEmojis } from '../src/data';
import de from '../src/data/emojis-de';
import en from '../src/data/emojis-en';
import EmojiPicker from '../src/index';
import * as Primitives from '../src/primitives';
import type { EmojiData } from '../src/types/exposedTypes';

// The first search builds the index; on a crowded CPU that alone takes
// longer than the default one-second wait.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

// One rule in every entry: search matches the names in the dataset in use.

type Emoji = EmojiData['emojis'][keyof EmojiData['emojis']][number];

const map = (data: EmojiData, fn: (emoji: Emoji) => Emoji | null) =>
  ({
    ...data,
    emojis: Object.fromEntries(
      Object.entries(data.emojis).map(([group, list]) => [
        group,
        list.map(fn).filter(Boolean),
      ]),
    ),
  }) as EmojiData;

const only = ['1f692', '1f525'];
const english = new Map(
  Object.values(en.emojis)
    .flat()
    .map((emoji) => [emoji.u, emoji.n]),
);

// The recipe in INTERNATIONALIZATION.md.
const germanAndEnglish = map(de, (emoji) => ({
  ...emoji,
  n: [...(english.get(emoji.u) ?? []), ...emoji.n],
}));

// [dataset, its emojiData, matches for "fire engine"]
const datasets: Array<[string, EmojiData | undefined, number]> = [
  ['the default (English)', undefined, 1],
  ['a shipped locale', de, 0],
  [
    'renamed English',
    map(en, (emoji) =>
      emoji.u === '1f692' ? { ...emoji, n: ['incident'] } : emoji,
    ),
    0,
  ],
  [
    'a few emojis of its own',
    map(de, (emoji) => (only.includes(emoji.u) ? emoji : null)),
    0,
  ],
  ['only names of its own', map(en, (e) => ({ ...e, n: ['zq' + e.u] })), 0],
  ['German with English added', germanAndEnglish, 1],
];

const pickers: Array<
  [string, (props: { emojiData?: EmojiData }) => React.ReactElement]
> = [
  ['default entry', (props) => <EmojiPicker {...props} />],
  [
    'primitives',
    (props) => (
      <Primitives.Root {...props}>
        <Primitives.Search />
        <Primitives.Viewport>
          <Primitives.List />
          <Primitives.Empty />
        </Primitives.Viewport>
      </Primitives.Root>
    ),
  ],
  ['cdn', (props) => <CdnPicker {...props} />],
];

describe.each(datasets)('search over %s', (_, emojiData, matches) => {
  // /cdn without emojiData downloads its English data, so is not run here.
  it.each(pickers.filter(([name]) => emojiData || name !== 'cdn'))(
    'matches its names only: %s',
    async (_, picker) => {
      const view = render(picker({ emojiData }));
      const count = () =>
        view.container.querySelectorAll(
          '[data-epr-category="search"] [role="gridcell"]',
        ).length;
      const status = () =>
        view.container.querySelector('[aria-live]')?.textContent;
      await waitFor(() =>
        expect(
          view.container.querySelector('[role="gridcell"]'),
        ).not.toBeNull(),
      );

      fireEvent.change(view.container.querySelector('input')!, {
        target: { value: 'fire engine' },
      });
      // A translated dataset announces in its own language.
      const none = emojiData?.labels?.searchResultsNone ?? 'No results found';
      await waitFor(() => expect(status()).toMatch(matches ? /1/ : none));
      await waitFor(() => expect(count()).toBe(matches));
    },
  );

  it.each(['dataset', 'relevance'] as const)(
    'matches its names only: searchEmojis, %s order',
    (order) => {
      expect(searchEmojis('fire engine', { emojiData, order })).toHaveLength(
        matches,
      );
    },
  );
});
