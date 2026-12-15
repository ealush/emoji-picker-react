import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import { mergeConfig } from '../src/config/config';
import { EmojiStyle } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

// #630: a wrapper forwarding an optional prop passes it as undefined;
// that must behave like leaving the prop out, not replace the default.
describe('undefined props keep their defaults (#630)', () => {
  it('mergeConfig ignores undefined values', () => {
    const config = mergeConfig({
      hiddenEmojis: undefined,
      reactions: undefined,
      categoryIcons: undefined,
      width: 400,
    });
    expect(config.hiddenEmojis).toEqual([]);
    expect(config.reactions.length).toBeGreaterThan(0);
    expect(config.categoryIcons).toEqual({});
    // Real overrides still apply.
    expect(config.width).toBe(400);
  });

  it('renders with forwarded undefined props', () => {
    const props: {
      hiddenEmojis?: string[];
      reactions?: string[];
    } = {};
    render(
      <EmojiPicker
        hiddenEmojis={props.hiddenEmojis}
        reactions={props.reactions}
        autoFocusSearch={false}
      />,
    );
    expect(screen.getByRole('textbox')).toBeTruthy();
  });
});

// #631: every skin tone option in the variation menu needs its own
// accessible name, not the base emoji name six times.
describe('skin tone menu accessible names (#631)', () => {
  it('names each tone option distinctly', async () => {
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        labels={{ skinToneMedium: 'tono medio' }}
        emojiData={{
          categories: {
            smileys_people: {
              category: 'smileys_people' as never,
              name: 'Faces',
            },
          },
          emojis: {
            smileys_people: [
              {
                u: '1f44d',
                n: ['thumbs up'],
                a: '1',
                v: [
                  '1f44d-1f3fb',
                  '1f44d-1f3fc',
                  '1f44d-1f3fd',
                  '1f44d-1f3fe',
                  '1f44d-1f3ff',
                ],
              },
            ],
          },
        }}
      />,
    );
    const cell = await screen.findByRole('gridcell', { name: 'thumbs up' });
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
    const names = options.map((option) => option.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(6);
    expect(names).toContain('thumbs up, Skin tone NEUTRAL');
    // The tone part comes from the translatable labels.
    expect(names).toContain('thumbs up, tono medio');
    // Image alt matches the button name.
    const medium = options[names.indexOf('thumbs up, tono medio')];
    expect(medium.querySelector('img')?.alt).toBe('thumbs up, tono medio');
  });
});
