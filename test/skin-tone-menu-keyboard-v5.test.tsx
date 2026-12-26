import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiClickData } from '../src';
import { EmojiStyle } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

const THUMBS_UP = {
  categories: {
    smileys_people: { category: 'smileys_people' as never, name: 'Faces' },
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
};

const focusedName = () => document.activeElement?.getAttribute('aria-label');
const key = (key: string) =>
  fireEvent.keyDown(document.activeElement as Element, { key });
const menuOptions = () =>
  document.querySelectorAll(
    '[data-epr-part="variation-picker"] [data-epr-part="emoji"]',
  );

// Focus used to stay on the grid cell: the menu was searched for a
// "visible" option below a category label it does not have.
describe('skin tone menu keyboard access', () => {
  // A selection puts the emoji in the persisted Suggested section too.
  beforeEach(() => localStorage.clear());

  it('Space moves focus in, arrows walk the tones, Escape returns', async () => {
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        emojiData={THUMBS_UP}
      />,
    );
    const cell = await screen.findByRole('gridcell', { name: 'thumbs up' });
    cell.focus();
    key(' ');
    await vi.waitFor(() =>
      expect(focusedName()).toBe('thumbs up, Skin tone neutral'),
    );
    key('ArrowRight');
    await vi.waitFor(() =>
      expect(focusedName()).toBe('thumbs up, Skin tone light'),
    );
    key('ArrowLeft');
    await vi.waitFor(() =>
      expect(focusedName()).toBe('thumbs up, Skin tone neutral'),
    );
    // No wrap past the first option.
    key('ArrowLeft');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(focusedName()).toBe('thumbs up, Skin tone neutral');

    key('Escape');
    await vi.waitFor(() => expect(menuOptions()).toHaveLength(0));
    expect(document.activeElement).toBe(cell);
  });

  it('Enter on a tone selects it and returns focus to the emoji', async () => {
    const onEmojiClick = vi.fn<(data: EmojiClickData) => void>();
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        emojiData={THUMBS_UP}
        onEmojiClick={onEmojiClick}
      />,
    );
    const cell = await screen.findByRole('gridcell', { name: 'thumbs up' });
    cell.focus();
    key(' ');
    await vi.waitFor(() =>
      expect(focusedName()).toBe('thumbs up, Skin tone neutral'),
    );
    key('ArrowRight');
    await vi.waitFor(() =>
      expect(focusedName()).toBe('thumbs up, Skin tone light'),
    );
    // A native button turns Enter into a click.
    fireEvent.click(document.activeElement as Element);
    expect(onEmojiClick.mock.lastCall?.[0].unified).toBe('1f44d-1f3fb');
    await vi.waitFor(() => expect(menuOptions()).toHaveLength(0));
    expect(document.activeElement).toBe(cell);
  });

  it('does not take focus from the search field', async () => {
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.APPLE}
        autoFocusSearch={false}
        emojiData={THUMBS_UP}
      />,
    );
    const cell = await screen.findByRole('gridcell', { name: 'thumbs up' });
    const search = screen.getByRole('textbox');
    // A long press opens the menu while focus is elsewhere.
    search.focus();
    fireEvent.mouseDown(cell);
    await vi.waitFor(() => expect(menuOptions()).toHaveLength(6), {
      timeout: 2000,
    });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).toBe(search);
  });
});
