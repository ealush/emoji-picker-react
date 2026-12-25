import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiStyle, Props } from '../src';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const reaction = (name: string) => screen.queryByRole('button', { name });
const party: Props['customEmojis'] = [
  { id: 'party', names: ['party'], imgUrl: '/party.png' },
];
const getEmojiUrl = (unified: string) => `/own/${unified}.png`;

describe('a reaction whose image fails to load', () => {
  it.each<[string, Partial<Props>, string, string]>([
    ['default URL', { emojiStyle: EmojiStyle.FACEBOOK }, '1f600', 'grinning'],
    ['own getEmojiUrl', { getEmojiUrl }, '1f600', 'grinning'],
    ['custom emoji', { customEmojis: party }, 'party', 'party'],
  ])('leaves the bar (%s)', (_, props, id, label) => {
    const picker = (
      <EmojiPicker {...props} reactions={[id, '1f602']} reactionsDefaultOpen />
    );
    const { unmount } = render(picker);
    const name = new RegExp(label === 'grinning' ? '^grinning face$' : label);
    const image = screen.getByRole('button', { name }).querySelector('img');
    if (image) fireEvent.error(image);

    expect(reaction('face with tears of joy')).not.toBeNull();
    expect(screen.queryByRole('button', { name })).toBeNull();

    // Forgotten with the picker: the next open asks for the image again.
    unmount();
    render(picker);
    expect(screen.getByRole('button', { name })).not.toBeNull();
  });
});
