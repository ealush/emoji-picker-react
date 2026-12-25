import { describe, expect, it } from 'vitest';

import { searchEmojis } from '../src/data';

const find = (query: string) =>
  searchEmojis(query, { order: 'relevance' }).map(({ emoji }) => emoji);

describe('shortcodes, when a search finds nothing', () => {
  it.each([
    [':thumbsup:', '👍'],
    ['thumbsup', '👍'],
    [':thumbs_up', '👍'],
    [':+1:', '👍'],
    [':heart_eyes:', '😍'],
    ['thumbsdown', '👎'],
    [':fire:', '🔥'],
  ])('%s finds %s', (query, emoji) => {
    expect(find(query)).toContain(emoji);
  });

  it('keeps the sign of -1', () => {
    expect(find(':-1:')).not.toContain('🥇');
  });

  it.each(['::', '_', ':zzzz:'])('%s finds nothing', (query) => {
    expect(find(query)).toEqual([]);
  });
});

describe('text smileys are not shortcodes', () => {
  it.each(
    ':) :-) :( :-( :D :-D :p :-p :P :t ;) ;-) :o :O :/ :| :* <3 :3 xD'.split(
      ' ',
    ),
  )('%s lists only what contains it', (smiley) => {
    expect(searchEmojis(smiley)).toEqual(
      searchEmojis(smiley).filter(({ names }) =>
        names.some((name) => name.includes(smiley.toLowerCase())),
      ),
    );
  });
});
