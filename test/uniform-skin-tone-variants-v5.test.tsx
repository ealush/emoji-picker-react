import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiClickData, SkinTones } from '../src';
import emojis from '../src/data/emojis.json';
import { DataEmoji } from '../src/dataUtils/DataTypes';
import {
  emojiToneMenu,
  emojiVariationUnified,
} from '../src/dataUtils/emojiSelectors';
import { EmojiStyle } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

const TONES = ['1f3fb', '1f3fc', '1f3fd', '1f3fe', '1f3ff'];
const all = Object.values(emojis.emojis).flat() as DataEmoji[];
const byName = (name: string) =>
  all.find((emoji) => emoji.n[emoji.n.length - 1] === name) as DataEmoji;

// The eleven emojis whose dataset entry lists mixed-tone pairs first.
const MULTI_PERSON = [
  'people holding hands',
  'kiss: woman, man',
  'kiss: man, man',
  'kiss: woman, woman',
  'couple with heart: woman, man',
  'couple with heart: man, man',
  'couple with heart: woman, woman',
  'men with bunny ears',
  'women with bunny ears',
  'men wrestling',
  'women wrestling',
];

const tonesIn = (unified: string) =>
  unified.split('-').filter((part) => TONES.includes(part));

describe('selected skin tone resolves to the uniform variation', () => {
  it.each(MULTI_PERSON)('%s: every tone is uniform', (name) => {
    const emoji = byName(name);
    for (const tone of TONES) {
      const unified = emojiVariationUnified(emoji, tone) as string;
      expect(tonesIn(unified).length).toBeGreaterThan(0);
      expect(new Set(tonesIn(unified))).toEqual(new Set([tone]));
    }
  });

  it('single-person emojis are unchanged', () => {
    expect(emojiVariationUnified(byName('thumbs up'), '1f3ff')).toBe(
      '1f44d-1f3ff',
    );
  });

  it('falls back to a variation containing the tone when none is uniform', () => {
    const custom = {
      u: 'a',
      n: ['pair'],
      v: ['a-1f3fb-200d-a-1f3ff'],
    } as unknown as DataEmoji;
    expect(emojiVariationUnified(custom, '1f3ff')).toBe('a-1f3fb-200d-a-1f3ff');
  });

  it('recognizes modifiers spelled in uppercase', () => {
    const custom = {
      u: 'a',
      n: ['pair'],
      // A mixed pair listed first, with its light tone in uppercase.
      v: ['a-1F3FB-200d-a-1f3ff', 'a-1f3ff-200d-a-1f3ff'],
    } as unknown as DataEmoji;
    expect(emojiVariationUnified(custom, '1f3ff')).toBe('a-1f3ff-200d-a-1f3ff');
  });

  it('a mixed-only dataset keeps every variation reachable in the menu', () => {
    const custom = {
      u: 'a',
      n: ['pair'],
      v: ['a-1f3fb-200d-a-1f3ff', 'a-1f3ff-200d-a-1f3fb'],
    } as unknown as DataEmoji;
    expect(emojiToneMenu(custom)).toEqual([
      'a',
      'a-1f3fb-200d-a-1f3ff',
      'a-1f3ff-200d-a-1f3fb',
    ]);
  });

  it('the tone menu lists the emoji and one uniform variation per tone', () => {
    const emoji = byName('men with bunny ears');
    const menu = emojiToneMenu(emoji);
    expect(menu).toEqual([
      emoji.u,
      ...TONES.map((tone) => `1f46f-${tone}-200d-2642-fe0f`),
    ]);
  });

  it('clicking in the grid emits the uniform variation and the selected tone', async () => {
    const onEmojiClick = vi.fn<(data: EmojiClickData) => void>();
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        skinTone={SkinTones.DARK}
        onEmojiClick={onEmojiClick}
        emojiData={{
          categories: {
            smileys_people: {
              category: 'smileys_people' as never,
              name: 'People',
            },
          },
          emojis: { smileys_people: MULTI_PERSON.map(byName) },
        }}
      />,
    );
    for (const [index, name] of MULTI_PERSON.entries()) {
      fireEvent.click(await screen.findByRole('gridcell', { name }));
      // A fresh call each time, with this emoji's own uniform variation.
      expect(onEmojiClick).toHaveBeenCalledTimes(index + 1);
      const data = onEmojiClick.mock.lastCall?.[0] as EmojiClickData;
      const expected = (byName(name).v as string[]).find(
        (variation) =>
          tonesIn(variation).length > 0 &&
          tonesIn(variation).every((tone) => tone === '1f3ff'),
      );
      expect(data.unified).toBe(expected);
      expect(data.activeSkinTone).toBe(SkinTones.DARK);
    }
  });
});

describe('skin tone menu of a multi-person emoji', () => {
  it('offers one uniform option per tone, each named once', async () => {
    // Clicks above put these emojis in the persisted Suggested section.
    localStorage.clear();
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        emojiData={{
          categories: {
            smileys_people: {
              category: 'smileys_people' as never,
              name: 'People',
            },
          },
          emojis: { smileys_people: [byName('men with bunny ears')] },
        }}
      />,
    );
    const cell = await screen.findByRole('gridcell', {
      name: 'men with bunny ears',
    });
    cell.focus();
    fireEvent.keyDown(cell, { key: ' ' });
    const options = await vi.waitFor(() => {
      const found = Array.from(
        document.querySelectorAll(
          '[data-epr-part="variation-picker"] [data-epr-part="emoji"]',
        ),
      );
      expect(found.length).toBe(6);
      return found;
    });
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'men with bunny ears, Skin tone NEUTRAL',
      'men with bunny ears, Skin tone LIGHT',
      'men with bunny ears, Skin tone MEDIUM_LIGHT',
      'men with bunny ears, Skin tone MEDIUM',
      'men with bunny ears, Skin tone MEDIUM_DARK',
      'men with bunny ears, Skin tone DARK',
    ]);
  });
});
