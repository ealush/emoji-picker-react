import { expect, it } from 'vitest';

import { searchRank } from '../src/data-core/search';

it('ranks a pasted text of hundreds of thousands of words', () => {
  expect(() =>
    searchRank({ n: ['fire'] }, 'fire '.repeat(300_000).trim()),
  ).not.toThrow();
});
