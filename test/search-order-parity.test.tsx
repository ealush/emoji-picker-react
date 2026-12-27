// `searchEmojis(query, { order: 'relevance' })` promises the picker's order.
// Checked here against the rendered picker, on every search quality query.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchEmojis } from '../src/data';
import en from '../src/data/emojis-en.json';
import EmojiPicker from '../src/index';
import type { EmojiData } from '../src/types/exposedTypes';

import corpus from './search-quality/corpus.json';

const locales = import.meta.glob<EmojiData>('../src/data/emojis-*.json', {
  eager: true,
  import: 'default',
});
const groups = new Map<string, Set<string>>();
for (const { locale, query } of corpus.queries) {
  // Locales without a packaged dataset run against English.
  const name = `../src/data/emojis-${locale}.json` in locales ? locale : 'en';
  groups.set(name, (groups.get(name) ?? new Set()).add(query));
}

const listed = () =>
  Array.from(
    document.querySelectorAll(
      '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
    ),
    (cell) => cell.getAttribute('data-epr-unified'),
  );

describe('data search in relevance order matches the picker', () => {
  it.each(['heart red', 'heart', 'rocket'])(
    'starts with the picker\'s first result for "%s"',
    async (query) => {
      vi.useFakeTimers();
      const view = render(<EmojiPicker />);
      const settle = () => act(() => vi.advanceTimersByTimeAsync(300));
      await settle();
      fireEvent.change(view.container.querySelector('input')!, {
        target: { value: query },
      });
      await settle();
      expect(searchEmojis(query, { order: 'relevance' })[0].unified).toBe(
        listed()[0],
      );
    },
  );

  it('keeps dataset order unless asked', () => {
    const first = (order?: 'relevance') =>
      searchEmojis('rocket', { order })[0].emoji;
    expect(first('relevance')).toBe('🚀');
    expect(first()).not.toBe('🚀');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each([...groups])(
    '%s',
    async (locale, queries) => {
      vi.useFakeTimers();
      const emojiData = locales[`../src/data/emojis-${locale}.json`] ?? en;
      const view = render(
        <EmojiPicker emojiData={emojiData} skinTonesDisabled />,
      );
      const settle = () => act(() => vi.advanceTimersByTimeAsync(300));
      await settle();
      const input = view.container.querySelector('input')!;
      let compared = 0;
      for (const query of queries) {
        // A blank query shows the whole list, not results.
        if (!query.trim()) continue;
        fireEvent.change(input, { target: { value: query } });
        await settle();
        const expected = searchEmojis(query, {
          emojiData,
          order: 'relevance',
        }).map(({ unified }) => unified);
        const shown = listed();
        if (expected.length || !shown.length) {
          expect(shown, query).toEqual(expected);
        } else {
          // The picker also corrects a mistyped word, and only that: it
          // must name the word, and list what searchEmojis lists for it.
          const heading = emojiData.labels?.searchResults ?? 'Search results';
          const word = new RegExp(`${heading} \\(\u2068(.+?)\u2069\\)`).exec(
            document.querySelector('[data-epr-category="search"]')!
              .textContent!,
          )?.[1];
          expect(word, `${query}: corrected word in the heading`).toBeTruthy();
          expect(shown, query).toEqual(
            searchEmojis(word!, { emojiData, order: 'relevance' }).map(
              ({ unified }) => unified,
            ),
          );
        }
        compared += expected.length;
      }
      // Other locales have a query or two, some with no match.
      if (locale === 'en') expect(compared).toBeGreaterThan(1000);
    },
    600_000,
  );
});
