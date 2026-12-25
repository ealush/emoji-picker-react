import { describe, expect, it } from 'vitest';

import { searchEmojis } from '../src/data';
import type { EmojiData } from '../src/types/exposedTypes';

// Its own record, its own usage numbers, and one emoji listed twice.
const rocket = { n: ['ship', 'rocket'], u: '1f680', a: '0.6' };
const data = {
  categories: {},
  emojis: {
    travel_places: [
      { n: ['ship', 'sailboat'], u: '26f5', a: '0.6' },
      rocket,
      { n: ['ship', 'our ship'], u: 'e000', a: '0.6', p: 1 },
    ],
    objects: [rocket],
  },
} as unknown as EmojiData;

const ids = (emojiData: unknown, order?: 'relevance') =>
  searchEmojis('ship', { emojiData: emojiData as EmojiData, order }).map(
    ({ unified }) => unified,
  );

describe('relevance order over a caller dataset', () => {
  it('ranks the given records by their own usage, each once', () => {
    expect(ids(data)).toEqual(['26f5', '1f680', 'e000']);
    // The exact name, then the more used of the keyword matches.
    expect(ids(data, 'relevance')).toEqual(['e000', '26f5', '1f680']);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['an empty object', {}],
    ['a loader', () => Promise.resolve(data)],
    [
      'a null group and an entry without u',
      { emojis: { flags: null, objects: [{ n: ['ship'] }, rocket] } },
    ],
  ])('accepts what dataset order accepts: %s', (_, emojiData) => {
    expect(ids(emojiData, 'relevance').sort()).toEqual(ids(emojiData).sort());
  });
});
