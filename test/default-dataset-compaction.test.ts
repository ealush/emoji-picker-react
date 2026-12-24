import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { OutputData } from '../scripts/constants';
import { packDataset } from '../scripts/packDataset';
import defaultEmojiData from '../src/data/emojis';
import { unpackDataset, variations } from '../src/data/unpackDataset';

const text = readFileSync(
  join(__dirname, '..', 'src', 'data', 'emojis.json'),
  'utf8',
).trim();
const json = JSON.parse(text) as OutputData;

const dataset = (...emojis: OutputData['emojis'][string]): OutputData => ({
  categories: {},
  emojis: { people: emojis },
});
const roundTrip = (data: OutputData) => unpackDataset(packDataset(data));

describe('packed default dataset', () => {
  it('loads exactly the dataset in emojis.json, key order included', () => {
    expect(JSON.stringify(defaultEmojiData)).toBe(text);
  });

  it('is what packing emojis.json produces', () => {
    expect(JSON.stringify(roundTrip(json))).toBe(text);
  });

  const data = join(__dirname, '..', 'src', 'data');
  it.each(readdirSync(data).filter((file) => /^emojis-.+\.json$/.test(file)))(
    'restores %s exactly',
    (file) => {
      const locale = readFileSync(join(data, file), 'utf8').trim();
      expect(JSON.stringify(roundTrip(JSON.parse(locale)))).toBe(locale);
    },
  );

  it('is well under the size of the plain records', () => {
    expect(JSON.stringify(packDataset(json)).length).toBeLessThan(90_000);
  });

  it('places the tone after the first code point, without fe0f', () => {
    expect(variations(2, '261d-fe0f', '')[0]).toBe('261d-1f3fb');
    expect(variations(2, '1f3c3-200d-2642-fe0f', '')[4]).toBe(
      '1f3c3-1f3ff-200d-2642-fe0f',
    );
  });

  it('keeps label words that are keywords in one record and not in another', () => {
    const data = dataset(
      { n: ['cat', 'big', 'big cat'], u: '1f408', a: '1' },
      { n: ['cat', 'big cat face'], u: '1f431', a: '1', p: 2 },
      { n: ['big', 'cat', 'big cat hug'], u: '1f63a', a: '2' },
    );
    for (const emoji of data.emojis.people)
      emoji.n = [
        ...emoji.n
          .slice(0, -1)
          .sort((a, b) => a.length - b.length || (a < b ? -1 : 1)),
        emoji.n[emoji.n.length - 1],
      ];
    expect(roundTrip(data)).toEqual(data);
  });

  it('refuses data the format cannot hold', () => {
    expect(() =>
      packDataset(dataset({ n: ['a;b'], u: '1f408', a: '1' })),
    ).toThrow('reserved character');
    expect(() =>
      packDataset(
        dataset({ n: ['cat'], u: '1f408', a: '1', v: ['1f408-1f3fb'] }),
      ),
    ).toThrow('no rule gives the variations');
  });
});
