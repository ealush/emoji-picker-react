import { describe, expect, it } from 'vitest';

import { searchEmojis } from '../src/data';
import { suggestSearchQuery } from '../src/data-core/pickerData';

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

  it.each(['   ', 'xqz', 'cta'])('suggests nothing for "%s"', (query) => {
    expect(suggestSearchQuery(query)).toBeUndefined();
  });

  it('leaves searchEmojis as it was', () => {
    expect(searchEmojis('rokcet')).toEqual([]);
  });
});

describe('a long query', () => {
  it('is corrected up to four words', () => {
    expect(suggestSearchQuery('face with open muoth')).toBe(
      'face with open mouth',
    );
    expect(suggestSearchQuery('face with open muoth and')).toBeUndefined();
  });

  it('touches neither the dataset nor the vocabulary', () => {
    const emojiData = new Proxy({} as never, {
      get() {
        throw new Error('the dataset was read');
      },
    });
    expect(
      suggestSearchQuery('rokcet '.repeat(2000), { emojiData }),
    ).toBeUndefined();
  });
});
