// `searchEmojis` takes the picker's `customEmojis` and `suggestedEmojis`, and
// lists what the picker lists for the same props, in the same order.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getEmojiByUnified,
  searchEmojis,
  type CustomEmoji,
  type SearchOptions,
} from '../src/data';
import EmojiPicker from '../src/index';

const customEmojis: CustomEmoji[] = [
  { id: 'ShipIt', names: ['shipit', 'Ship It'], imgUrl: '/shipit.png' },
  { id: 'parrot', names: ['party parrot'], imgUrl: '/parrot.png' },
  { id: 'heartbeat-gif', names: ['heart', 'beating'], imgUrl: '/beat.gif' },
  // Ties with 🚀, whose name is the same word.
  { id: 'Rocket2', names: ['rocket'], imgUrl: '/rocket.png' },
];
// Two hearts, listed against the dataset's order, then a character and a custom.
const suggestedEmojis = [
  '1f49b',
  '1f499',
  '🎉',
  'PARROT',
  '1f44e-1f3fd',
  'unknown',
];

const ids = (query: string, options?: SearchOptions) =>
  searchEmojis(query, options).map(({ unified }) => unified);

describe('searchEmojis with the picker props', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each([
    'shipit',
    'ship it',
    'SHIP',
    ':ship_it:',
    'party',
    'party parrot',
    'parrot party',
    'heart',
    'beating heart',
    'smile',
    'rocket',
    'thumbs',
  ])('matches the picker for "%s"', async (query) => {
    vi.useFakeTimers();
    const view = render(
      <EmojiPicker
        customEmojis={customEmojis}
        suggestedEmojis={suggestedEmojis}
      />,
    );
    const settle = () => act(() => vi.advanceTimersByTimeAsync(300));
    await settle();
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: query },
    });
    await settle();
    const shown = Array.from(
      document.querySelectorAll(
        '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
      ),
      (cell) => cell.getAttribute('data-epr-unified'),
    );
    expect(shown.length).toBeGreaterThan(0);
    // The picker lists a suggested skin tone, and that emoji again further on.
    // The data entry lists the emoji once, in the first of those places.
    const base = shown.map((id) => getEmojiByUnified(id!)?.unified ?? id);
    expect(
      ids(query, { customEmojis, suggestedEmojis, order: 'relevance' }),
    ).toEqual([...new Set(base)]);
  });

  it('reports a custom emoji as a pick does', () => {
    const [record] = searchEmojis('ship it', { customEmojis });
    expect(record).toEqual({
      unified: 'shipit',
      emoji: 'shipit',
      name: 'ship it',
      names: ['shipit', 'ship it'],
      variations: [],
      addedIn: '0',
      imageUrl: '/shipit.png',
      sourceId: 'ShipIt',
    });
    expect(Object.isFrozen(record)).toBe(true);
    expect(Object.isFrozen(record.names)).toBe(true);
    expect(customEmojis[0].names).toEqual(['shipit', 'Ship It']);
  });

  it('lists matching custom emojis first in dataset order', () => {
    const plain = ids('heart');
    expect(ids('heart', { customEmojis })).toEqual(['heartbeat-gif', ...plain]);
    // Suggestions are for relevance order only.
    expect(ids('heart', { suggestedEmojis })).toEqual(plain);
  });

  it('puts the base emoji of a suggested skin tone first', () => {
    const [first] = ids('thumbs', {
      order: 'relevance',
      suggestedEmojis: ['1f44e-1f3fd'],
    });
    expect(first).toBe('1f44e');
  });

  it('does not change or freeze what you pass in', () => {
    const mine = customEmojis.map((emoji) => ({
      ...emoji,
      names: [...emoji.names],
    }));
    const suggested = [...suggestedEmojis];
    const before = JSON.stringify([mine, suggested]);
    searchEmojis('ship', {
      customEmojis: mine,
      suggestedEmojis: suggested,
      order: 'relevance',
    });
    expect(JSON.stringify([mine, suggested])).toBe(before);
    for (const value of [mine, suggested, mine[0]!, mine[0]!.names]) {
      expect(Object.isFrozen(value)).toBe(false);
    }
  });

  it('changes nothing when the new options are empty', () => {
    for (const order of ['dataset', 'relevance'] as const) {
      for (const query of ['heart', 'smile', 'happy face', ':heart_eyes:']) {
        expect(
          ids(query, { order, customEmojis: [], suggestedEmojis: [] }),
        ).toEqual(ids(query, { order }));
      }
    }
  });
});
