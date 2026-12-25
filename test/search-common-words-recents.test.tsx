import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchEmojis } from '../src/data';
import en from '../src/data/emojis-en';
import { rankMatches, searchRank } from '../src/data-core/search';
import EmojiPicker from '../src/index';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

// The table of common words changes the default order only: a recent that led
// for a word without the table still leads.

const WORDS = [
  'love',
  'lol',
  'smile',
  'thumb',
  'pray',
  'sad',
  'hi',
  'car',
] as const;

const all = Object.values(en.emojis).flat();

// Every match of the word that, as a recent, ranked at least as well as any
// other match: what led without the table.
function leadsAsRecent(word: string) {
  const matches = all.filter((e) => e.n.some((name) => name.includes(word)));
  return matches.filter((recent) => {
    const rank = searchRank({ n: recent.n, p: 0 }, word);
    return matches.every(
      (other) => other === recent || rank < searchRank(other, word),
    );
  });
}

describe.each(WORDS)('recents for "%s"', (word) => {
  const leaders = leadsAsRecent(word);

  it('keeps every recent that led ahead of the usual emoji', () => {
    expect(leaders.length).toBeGreaterThan(0);
    for (const recent of leaders) {
      const list = rankMatches(
        [{ ...recent, p: 0 }, ...all.filter((e) => e !== recent)].filter((e) =>
          e.n.some((name) => name.includes(word)),
        ),
        word,
        (e) => e,
      );
      expect(list[0].u).toBe(recent.u);
      // The usual emoji comes next, unless an exact name is ahead of it.
      const usual = searchEmojis(word, { order: 'relevance' })[0].unified;
      if (recent.u !== usual) {
        expect(list.slice(1, 3).map((e) => e.u)).toContain(usual);
      }
    }
  });
});

describe('a recent in the picker', () => {
  afterEach(() => window.localStorage.clear());

  it.each([
    ['love', '1f48c'],
    ['lol', '1f36d'],
    ['smile', '1f63c'],
    ['thumb', '1faf0'],
    ['pray', '1f4ff'],
    ['sad', '1f625'],
    ['hi', '1f99b'],
    ['car', '1f693'],
  ])('leads for "%s"', async (word, unified) => {
    expect(leadsAsRecent(word).map((e) => e.u)).toContain(unified);
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify([{ unified, original: unified, count: 1 }]),
    );
    const view = render(<EmojiPicker />);
    await waitFor(() =>
      expect(view.container.querySelector('[role="gridcell"]')).not.toBeNull(),
    );
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: word },
    });
    await waitFor(() =>
      expect(
        Array.from(
          view.container.querySelectorAll(
            '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
          ),
        )
          .slice(0, 2)
          .map((cell) => cell.getAttribute('data-epr-unified')),
      ).toEqual([
        unified,
        searchEmojis(word, { order: 'relevance' })[0].unified,
      ]),
    );
  });
});
