import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import { EmojiStyle } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

function dataset(unified: string, name: string, variations: string[]) {
  return {
    categories: {
      smileys_people: { category: 'smileys_people' as never, name: 'Faces' },
    },
    emojis: {
      smileys_people: [{ u: unified, n: [name], a: '1', v: variations }],
    },
  };
}

async function openToneMenu(name: string) {
  const cell = await screen.findByRole('gridcell', { name });
  cell.focus();
  fireEvent.keyDown(cell, { key: ' ' });
  return vi.waitFor(() => {
    const found = Array.from(
      document.querySelectorAll(
        '[data-epr-part="variation-picker"] [data-epr-part="emoji"]',
      ),
    );
    expect(found.length).toBe(6);
    return found;
  });
}

// Every option in the skin tone menu needs its own accessible name, not
// the base emoji name six times.
describe('skin tone menu option names', () => {
  it('names each tone, from the translatable labels, on the button and image', async () => {
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        labels={{ skinToneMedium: 'tono medio' }}
        emojiData={dataset('1f44d', 'thumbs up', [
          '1f44d-1f3fb',
          '1f44d-1f3fc',
          '1f44d-1f3fd',
          '1f44d-1f3fe',
          '1f44d-1f3ff',
        ])}
      />,
    );
    const options = await openToneMenu('thumbs up');
    const names = options.map((option) => option.getAttribute('aria-label'));
    expect(names).toEqual([
      'thumbs up, Skin tone neutral',
      'thumbs up, Skin tone light',
      'thumbs up, Skin tone medium-light',
      'thumbs up, tono medio',
      'thumbs up, Skin tone medium-dark',
      'thumbs up, Skin tone dark',
    ]);
    expect(options[3].querySelector('img')?.alt).toBe('thumbs up, tono medio');
  });

  it('reads tones spelled in uppercase by a caller dataset', async () => {
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        emojiData={dataset('1f44d', 'thumbs up', [
          '1f44d-1F3FB',
          '1f44d-1F3FC',
          '1f44d-1F3FD',
          '1f44d-1F3FE',
          '1f44d-1F3FF',
        ])}
      />,
    );
    const options = await openToneMenu('thumbs up');
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([
      'thumbs up, Skin tone neutral',
      'thumbs up, Skin tone light',
      'thumbs up, Skin tone medium-light',
      'thumbs up, Skin tone medium',
      'thumbs up, Skin tone medium-dark',
      'thumbs up, Skin tone dark',
    ]);
  });

  it('names both tones of a mixed-tone multi-person option', async () => {
    // The shipped dataset lists mixed pairs first for these emojis.
    const pair = (a: string, b: string) =>
      `1f9d1-${a}-200d-1f91d-200d-1f9d1-${b}`;
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        emojiData={dataset(
          '1f9d1-200d-1f91d-200d-1f9d1',
          'people holding hands',
          [
            pair('1f3fb', '1f3fb'),
            pair('1f3fb', '1f3fc'),
            pair('1f3fb', '1f3fd'),
            pair('1f3fb', '1f3fe'),
            pair('1f3fb', '1f3ff'),
          ],
        )}
      />,
    );
    const options = await openToneMenu('people holding hands');
    const names = options.map((option) => option.getAttribute('aria-label'));
    expect(names).toEqual([
      'people holding hands, Skin tone neutral',
      'people holding hands, Skin tone light',
      'people holding hands, Skin tone light, Skin tone medium-light',
      'people holding hands, Skin tone light, Skin tone medium',
      'people holding hands, Skin tone light, Skin tone medium-dark',
      'people holding hands, Skin tone light, Skin tone dark',
    ]);
  });
});
