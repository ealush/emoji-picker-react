import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { CleanEmoji } from '../scripts/constants';
import { assignPopularity, UsageRanking } from '../scripts/popularity';

const emoji = (u: string, v?: string[]): CleanEmoji => ({
  n: [u],
  u,
  ...(v && { v }),
});

describe('assignPopularity', () => {
  it('bands the 100 most used: 10 at 1, 20 at 2, 70 at 3', () => {
    const list = Array.from({ length: 120 }, (_, i) =>
      emoji((0x1f300 + i).toString(16)),
    );
    const ranking: UsageRanking = list.map((e, i) => [
      String.fromCodePoint(parseInt(e.u, 16)),
      1000 - i,
    ]);
    assignPopularity({ objects: list }, ranking);
    expect(list.slice(0, 10).every((e) => e.p === 1)).toBe(true);
    expect(list.slice(10, 30).every((e) => e.p === 2)).toBe(true);
    expect(list.slice(30, 100).every((e) => e.p === 3)).toBe(true);
    expect(list.slice(100).every((e) => e.p === undefined)).toBe(true);
  });

  it('counts skin-tone variants toward the base emoji', () => {
    const hands = emoji('1faf6', ['1faf6-1f3fb']);
    const others = Array.from({ length: 10 }, (_, i) =>
      emoji((0x1f300 + i).toString(16)),
    );
    assignPopularity({ smileys_people: [hands], objects: others }, [
      ...others.map((e): [string, number] => [
        String.fromCodePoint(parseInt(e.u, 16)),
        7,
      ]),
      ['🫶', 6],
      ['🫶🏻', 6],
    ]);
    // 6 + 6 uses beat the ten others' 7 each; 6 alone would rank 11th.
    expect(hands.p).toBe(1);
  });

  it('matches emoji written with or without the variation selector', () => {
    const heart = emoji('2764-fe0f');
    const one = emoji('0031-fe0f-20e3');
    assignPopularity({ smileys_people: [heart], symbols: [one] }, [
      ['❤', 2],
      ['1️⃣', 1],
    ]);
    expect(heart.p).toBe(1);
    expect(one.p).toBe(1);
  });

  it('leaves flags and holiday emoji unranked', () => {
    const flag = emoji('1f1fa-1f1f8');
    const tree = emoji('1f384');
    const fire = emoji('1f525');
    assignPopularity(
      { flags: [flag], activities: [tree], travel_places: [fire] },
      [
        ['🇺🇸', 3],
        ['🎄', 2],
        ['🔥', 1],
      ],
    );
    expect(flag.p).toBeUndefined();
    expect(tree.p).toBeUndefined();
    expect(fire.p).toBe(1);
  });
});

describe('generated datasets', () => {
  const en = JSON.parse(
    readFileSync(join(__dirname, '..', 'src', 'data', 'emojis.json'), 'utf8'),
  ) as { emojis: Record<string, CleanEmoji[]> };
  const all = Object.values(en.emojis).flat();
  const byUnified = (u: string) => all.find((e) => e.u === u);

  it('rank 100 emojis', () => {
    expect(all.filter((e) => e.p !== undefined)).toHaveLength(100);
  });

  it('put red heart in the top band and leave 🎄 and flags out', () => {
    expect(byUnified('2764-fe0f')?.p).toBe(1);
    expect(byUnified('1f384')?.p).toBeUndefined();
    expect(en.emojis.flags.some((e) => e.p !== undefined)).toBe(false);
  });
});
