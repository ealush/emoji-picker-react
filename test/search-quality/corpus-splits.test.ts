import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import type { CorpusQuery } from './build-corpus';
import { areTwins } from './twins';

it('keeps near twins on one side of the split', () => {
  const { queries } = JSON.parse(
    readFileSync(resolve(__dirname, 'corpus.json'), 'utf8'),
  ) as { queries: CorpusQuery[] };
  const dev = queries.filter((query) => query.split === 'dev');
  // Ids only: held-out queries are not to be read.
  expect(
    queries
      .filter((query) => query.split === 'heldout')
      .flatMap((query) =>
        dev
          .filter((other) => areTwins(query, other))
          .map((other) => `${query.id} ${other.id}`),
      ),
  ).toEqual([]);
});
