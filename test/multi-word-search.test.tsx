import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { searchEmojis } from '../src/data';
import EmojiPicker from '../src/index';

const found = (query: string) => searchEmojis(query).map(({ emoji }) => emoji);

describe('multi-word search', () => {
  it('matches every word, in any order, when the phrase finds nothing', () => {
    expect(found('happy face')).toContain('😀');
    expect(found('heart red')).toContain('❤️');
    expect(found('  Birthday   PARTY ')).toContain('🎉');
    for (const { names } of searchEmojis('happy face')) {
      expect(names.some((name) => name.includes('happy'))).toBe(true);
      expect(names.some((name) => name.includes('face'))).toBe(true);
    }
  });

  it('leaves queries the phrase answers alone', () => {
    expect(found('red heart')).toEqual(['❤️']);
    expect(found('thumbs up')).toEqual(['👍']);
  });

  it('still finds nothing when a word matches nothing', () => {
    expect(found('happy zzzz')).toEqual([]);
  });

  // The dataset and the custom emojis decide together whether the phrase
  // found anything.
  const search = async (query: string, ...customs: string[][]) => {
    render(
      <EmojiPicker
        customEmojis={customs.map((names, index) => ({
          id: `mine-${index}`,
          names,
          imgUrl: 'mine.png',
        }))}
      />,
    );
    fireEvent.change(
      await screen.findByLabelText('Type to search for an emoji'),
      { target: { value: query } },
    );
    return waitFor(
      () => {
        const section = document.querySelector('[data-epr-category="search"]')!;
        const cells = section.querySelectorAll('[role="gridcell"]');
        expect(cells.length).toBeGreaterThan(0);
        return Array.from(cells, (cell) => cell.getAttribute('aria-label'));
      },
      { timeout: 5000 },
    );
  };

  it('finds a custom emoji by its words', async () => {
    expect(
      await search('dance parrot', ['Party Parrot', 'dance']),
    ).toHaveLength(1);
  });

  it('finds a custom emoji by its words along with built-in ones', async () => {
    const results = await search('happy face', ['Happy Parrot Face']);
    expect(results).toContain('Happy Parrot Face');
    expect(results).toContain('grinning face');
  });

  it('keeps to a custom emoji that matches the phrase', async () => {
    expect(await search('happy face', ['My Happy Face'])).toEqual([
      'My Happy Face',
    ]);
  });

  it('ranks by how well each word matches', async () => {
    expect((await search('fire truck', ['mine']))[0]).toBe('fire engine');
  });

  it('lets the worst word decide however long the query is', async () => {
    const mine = [['underdog', 'cat'], ['bobcat watchdog']];
    const results = await search('cat '.repeat(21) + 'dog', ...mine);
    expect(results.filter((name) => /^cat$|bobcat/.test(name!))).toEqual([
      'bobcat watchdog',
      'cat',
    ]);
  });

  it('lists matches inside another word last', async () => {
    const results = await search('happy face', ['mine']);
    const unhappy = searchEmojis('happy face')
      .filter(({ names }) => !names.includes('happy'))
      .map(({ name }) => name);
    expect(unhappy.length).toBeGreaterThan(0);
    expect(new Set(results.slice(-unhappy.length))).toEqual(new Set(unhappy));
  });
});
