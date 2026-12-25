// The default inventory today. An app that changes no line must not start
// receiving emojis no provider has images for.
import { describe, expect, it } from 'vitest';

import { emojiByUnified } from '../../src';
import { getEmojiByUnified, searchEmojis } from '../../src/data';
import en from '../../src/data/emojis-en';

import ids from './master-inventory.json';

const now = Object.values(en.emojis)
  .flat()
  .map((emoji) => (emoji as { u: string }).u);

describe('default inventory (compatibility pin)', () => {
  it('keeps every emoji it had', () => {
    expect(ids.filter((id) => !getEmojiByUnified(id))).toEqual([]);
    expect(ids.filter((id) => !emojiByUnified(id))).toEqual([]);
  });

  it('adds none without being asked', () => {
    const known = new Set(ids);
    expect(now.filter((id) => !known.has(id))).toEqual([]);
    expect(
      searchEmojis('a').filter((record) => !known.has(record.unified)),
    ).toEqual([]);
  });
});
