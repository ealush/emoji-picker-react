import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import EmojiPicker from '../src';
import defaultEmojiData from '../src/data/emojis';
import { EmojiData } from '../src/types/exposedTypes';

// Equally good matches used to keep category order, so smileys came first:
// "heart" listed ❤️ 13th, behind 😍 😻 and most other hearts. They now
// break ties by how often each emoji is used (the dataset's `p`).

const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 300)));

async function search(query: string, props = {}) {
  render(<EmojiPicker autoFocusSearch={false} {...props} />);
  const input = await screen.findByLabelText('Type to search for an emoji');
  fireEvent.change(input, { target: { value: query } });
  await settle();
}

const results = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-epr-category="search"] [role="gridcell"]',
    ),
  ).map((cell) => cell.getAttribute('aria-label'));

beforeEach(() => localStorage.clear());

describe('search ties go to the more used emoji', () => {
  it('"heart" lists red heart first', async () => {
    await search('heart');
    expect(results()[0]).toBe('red heart');
  });

  it('"happy" lists face with tears of joy first', async () => {
    await search('happy');
    expect(results()[0]).toBe('face with tears of joy');
  });

  it('a keyword starting with the query beats one containing it', async () => {
    // 😭 has the keyword "unhappy": it matches "happy", but only weakly.
    await search('happy');
    const list = results();
    expect(list.indexOf('loudly crying face')).toBeGreaterThan(
      list.indexOf('grinning face'),
    );
  });

  it('a keyword beats a name that only contains the query', async () => {
    await search('love');
    const list = results();
    const heart = list.indexOf('red heart');
    expect(heart).toBeGreaterThan(-1);
    expect(heart).toBeLessThan(list.indexOf('boxing glove'));
    expect(heart).toBeLessThan(list.indexOf('four leaf clover'));
  });

  it('a recent emoji still leads equally good matches', async () => {
    // 😍 is unranked by usage, so ❤️ (band 1) would come first without it.
    localStorage.setItem(
      'epr_suggested',
      JSON.stringify([{ unified: '1f60d', original: '1f60d', count: 1 }]),
    );
    await search('heart');
    expect(results().slice(0, 2)).toEqual([
      'smiling face with heart eyes',
      'red heart',
    ]);
  });

  it('host suggestions lead equally good matches', async () => {
    await search('heart', { suggestedEmojis: ['1f498'] });
    expect(results().slice(0, 2)).toEqual(['heart with arrow', 'red heart']);
  });

  it('a recent emoji does not jump a better match', async () => {
    // 💘 is suggested, but "red heart" matches "red heart" exactly.
    localStorage.setItem(
      'epr_suggested',
      JSON.stringify([{ unified: '1f498', original: '1f498', count: 1 }]),
    );
    await search('red heart');
    expect(results()[0]).toBe('red heart');
  });

  it('a dataset without usage ranks keeps the configured order for ties', async () => {
    const unranked = JSON.parse(JSON.stringify(defaultEmojiData)) as EmojiData;
    for (const emojis of Object.values(unranked.emojis))
      for (const emoji of emojis) delete emoji.p;
    await search('heart', { emojiData: unranked });
    expect(results()[0]).toBe('smiling face with heart eyes');
  });
});
