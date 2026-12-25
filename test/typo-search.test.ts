import { describe, expect, it } from 'vitest';

import { searchEmojis } from '../src/data';
import { suggestSearchQuery } from '../src/data-core/typos';
import { registerDefaultEmojiData } from '../src/data/defaultEmojiData';
import en from '../src/data/emojis-en';

registerDefaultEmojiData(en);

describe('suggestSearchQuery', () => {
  it.each([
    ['rokcet', 'rocket'], // swapped
    ['rockket', 'rocket'], // doubled
    ['elefont', undefined], // two edits
    ['elefant', 'elegant'], // a known wrong guess: one letter, neighboring keys
    ['rocjet', 'rocket'], // neighboring key
    ['umbrlla', 'umbrella'], // missing letter
  ])('%s -> %s', (query, expected) => {
    expect(suggestSearchQuery(query)).toBe(expected);
    if (expected) expect(searchEmojis(expected).length).toBeGreaterThan(0);
  });

  it('never suggests for a query that has results', () => {
    expect(suggestSearchQuery('rocket')).toBeUndefined();
    expect(suggestSearchQuery('rock')).toBeUndefined();
  });

  it('leaves searchEmojis as it was', () => {
    expect(searchEmojis('rokcet')).toEqual([]);
  });

  it('suggests nothing for a short or blank word', () => {
    expect(suggestSearchQuery('   ')).toBeUndefined();
    expect(suggestSearchQuery('xqz')).toBeUndefined();
  });
});
