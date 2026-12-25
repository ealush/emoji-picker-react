// The default picker: native and image styles, a custom provider, search,
// recents, suggested, reactions and the selection payload.
import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker, {
  type EmojiClickData,
  EmojiStyle,
  SuggestionMode,
} from '../../src';

import {
  data,
  KNOWN,
  NEW,
  NEW_TONE,
  NEW_TONED,
  provider,
  STYLES,
  TONED,
} from './fixture';
import { cell, search, sources, visible } from './harness';

afterEach(() => localStorage.clear());

const recents = (...unified: string[]) =>
  localStorage.setItem(
    'epr_suggested',
    JSON.stringify(
      unified.map((u) => ({
        unified: u,
        original: u.split('-')[0],
        count: 1,
      })),
    ),
  );

function picker(props: Partial<React.ComponentProps<typeof EmojiPicker>> = {}) {
  return render(<EmojiPicker emojiData={data} {...(props as object)} />);
}

function pick(
  unified: string,
  props: Partial<React.ComponentProps<typeof EmojiPicker>> = {},
) {
  const onEmojiClick = vi.fn<(emoji: EmojiClickData) => void>();
  const view = picker({ ...props, onEmojiClick });
  fireEvent.click(cell(view.container, unified)!);
  return onEmojiClick.mock.calls[0]![0];
}

describe('existing emojis (today)', () => {
  it('is native unless a style or a provider asks for images', () => {
    expect(sources(picker().container)).toEqual([]);
  });

  it('native: draws text, loads no image', () => {
    const view = picker({ emojiStyle: EmojiStyle.NATIVE });
    expect(cell(view.container, KNOWN)).not.toBeNull();
    expect(sources(view.container)).toEqual([]);
  });

  it.each(STYLES)('%s: loads that provider, never an empty source', (style) => {
    const view = picker({ emojiStyle: style as EmojiStyle });
    const src = cell(view.container, KNOWN)!.querySelector('img')!.src;
    expect(src).toContain(`emoji-datasource-${style}/`);
    expect(sources(view.container).every(Boolean)).toBe(true);
  });

  it('native selection resolves to Apple, and each style to its own', () => {
    const emoji = pick(KNOWN, { emojiStyle: EmojiStyle.NATIVE });
    expect(emoji.imageUrl).toContain('emoji-datasource-apple/');
    expect(emoji.imageUrl.endsWith(`${KNOWN}.png`)).toBe(true);
    expect(emoji.getImageUrl()).toBe(emoji.imageUrl);
    for (const style of STYLES)
      expect(emoji.getImageUrl(style as EmojiStyle)).toContain(
        `emoji-datasource-${style}/`,
      );
    // As today: asking for native also answers with Apple's file.
    expect(emoji.getImageUrl(EmojiStyle.NATIVE)).toBe(emoji.imageUrl);
  });

  it.each(STYLES)('%s selection: the payload names that file', (style) => {
    const emoji = pick(KNOWN, { emojiStyle: style as EmojiStyle });
    expect(emoji.imageUrl).toContain(`emoji-datasource-${style}/`);
    expect(emoji.getImageUrl()).toBe(emoji.imageUrl);
  });

  it('a custom provider supplies the grid and the payload', () => {
    const emoji = pick(KNOWN, { getEmojiUrl: provider });
    expect(emoji.imageUrl).toBe(provider(KNOWN, 'apple'));
    expect(emoji.getImageUrl(EmojiStyle.GOOGLE)).toBe(
      provider(KNOWN, 'google'),
    );
  });

  it('a file that fails to load takes its emoji out of the grid', () => {
    const view = picker({ getEmojiUrl: provider });
    fireEvent.error(cell(view.container, KNOWN)!.querySelector('img')!);
    expect(cell(view.container, KNOWN)).toBeNull();
    expect(cell(view.container, TONED)).not.toBeNull();
  });

  it('search finds it', async () => {
    const view = picker({ emojiStyle: EmojiStyle.NATIVE });
    await search(view.container, 'grin');
    expect(visible(view.container)).toContain(KNOWN);
    expect(visible(view.container)).not.toContain(TONED);
  });

  it('recents and suggested list it', () => {
    recents(KNOWN);
    const view = picker({
      emojiStyle: EmojiStyle.NATIVE,
      suggestedEmojisMode: SuggestionMode.RECENT,
    });
    const listed = view.container.querySelector(
      '[data-epr-category="suggested"]',
    )!;
    expect(cell(listed, KNOWN)).not.toBeNull();
  });

  it('a reaction reports the same payload', () => {
    const onReactionClick = vi.fn<(emoji: EmojiClickData) => void>();
    const view = picker({
      emojiStyle: EmojiStyle.NATIVE,
      reactionsDefaultOpen: true,
      reactions: [KNOWN],
      onReactionClick,
    });
    fireEvent.click(cell(view.container, KNOWN)!);
    expect(onReactionClick.mock.calls[0]![0].imageUrl).toContain(
      'emoji-datasource-apple/',
    );
  });
});

describe('newer emojis in the app’s own data, no opt-in: as today', () => {
  it('native shows them, toned ones too', () => {
    const view = picker({ emojiStyle: EmojiStyle.NATIVE });
    expect(cell(view.container, NEW)).not.toBeNull();
    expect(cell(view.container, NEW_TONED)).not.toBeNull();
    expect(sources(view.container)).toEqual([]);
  });

  it('a native selection never carries an empty imageUrl', () => {
    const emoji = pick(NEW, { emojiStyle: EmojiStyle.NATIVE });
    expect(emoji.emoji).not.toBe('');
    expect(emoji.imageUrl).toBeTruthy();
    expect(emoji.getImageUrl()).toBeTruthy();
    for (const style of STYLES)
      expect(emoji.getImageUrl(style as EmojiStyle)).toBeTruthy();
  });

  it('a provider that has them shows them in image styles', () => {
    const view = picker({ getEmojiUrl: provider });
    expect(cell(view.container, NEW)!.querySelector('img')!.src).toBe(
      provider(NEW, 'apple'),
    );
    fireEvent.click(cell(view.container, NEW)!);
  });

  it('a provider whose file is missing drops them after the error', () => {
    const view = picker({ getEmojiUrl: provider });
    fireEvent.error(cell(view.container, NEW)!.querySelector('img')!);
    expect(cell(view.container, NEW)).toBeNull();
  });

  it('native search finds them', async () => {
    const view = picker({ emojiStyle: EmojiStyle.NATIVE });
    await search(view.container, 'zorb');
    expect(visible(view.container)).toContain(NEW);
  });

  it('native recents show them, with their tone', () => {
    recents(NEW_TONE);
    const view = picker({
      emojiStyle: EmojiStyle.NATIVE,
      suggestedEmojisMode: SuggestionMode.RECENT,
    });
    expect(cell(view.container, NEW_TONE)).not.toBeNull();
  });

  it('native reactions show them', () => {
    const view = picker({
      emojiStyle: EmojiStyle.NATIVE,
      reactionsDefaultOpen: true,
      reactions: [NEW],
    });
    expect(cell(view.container, NEW)).not.toBeNull();
  });

  it('recents saved under native do not disturb an image style', () => {
    recents(NEW, KNOWN);
    const view = picker({ getEmojiUrl: provider });
    expect(cell(view.container, KNOWN)).not.toBeNull();
    expect(sources(view.container).every(Boolean)).toBe(true);
    expect(localStorage.getItem('epr_suggested')).toContain(NEW);
  });
});
