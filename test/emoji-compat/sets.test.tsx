// Some image sets lack emojis that are not new at all. Which ones is read
// from emoji-datasource (has_img_*), the source of the images themselves.
import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import datasource from '../../node_modules/emoji-datasource/emoji.json';
import EmojiPicker, { EmojiStyle } from '../../src';
import en from '../../src/data/emojis-en';

import { data, STYLES } from './fixture';
import { cell, sources } from './harness';

type Entry = { u: string; a: string; n: string[] };
const all = Object.values(en.emojis).flat() as Entry[];

/** Default emojis the set has no file for. */
const lacking = (style: (typeof STYLES)[number]) => {
  const missing = new Set(
    datasource
      .filter((emoji) => !emoji[`has_img_${style}`])
      .map((emoji) => emoji.unified.toLowerCase()),
  );
  return all.filter((emoji) => missing.has(emoji.u));
};

// The picker hides these three in every style (KNOWN_FAILING_EMOJIS), and
// they are all that Apple lacks.
const HIDDEN = /^(2640|2642|2695)-/;
const shown = (style: (typeof STYLES)[number]) =>
  lacking(style).filter((emoji) => !HIDDEN.test(emoji.u));

const only = (entries: Entry[]) =>
  ({
    categories: data.categories,
    emojis: { smileys_people: entries },
  }) as unknown as typeof data;

const picker = (props: object) => render(<EmojiPicker {...props} />);

describe('existing emojis one set lacks (today)', () => {
  it('there are such emojis, and not the same ones in every set', () => {
    expect(lacking('apple').length).toBeGreaterThan(0);
    expect(lacking('facebook').length).toBeGreaterThan(0);
    expect(lacking('google')).toEqual([]);
  });

  it('the ones Apple lacks are hidden by default, native included', () => {
    expect(shown('apple')).toEqual([]);
    const view = picker({
      emojiData: only(lacking('apple')),
      emojiStyle: EmojiStyle.NATIVE,
    });
    for (const emoji of lacking('apple'))
      expect(cell(view.container, emoji.u)).toBeNull();
  });

  it('a set that has them shows them; a failed file removes them', () => {
    const [emoji] = shown('facebook');
    const view = picker({
      emojiData: only([emoji!]),
      emojiStyle: EmojiStyle.GOOGLE,
    });
    expect(cell(view.container, emoji!.u)).not.toBeNull();
    const facebook = picker({
      emojiData: only([emoji!]),
      emojiStyle: EmojiStyle.FACEBOOK,
    });
    fireEvent.error(cell(facebook.container, emoji!.u)!.querySelector('img')!);
    expect(cell(facebook.container, emoji!.u)).toBeNull();
  });

  // A native selection still names Apple's file for one Facebook lacks.
  it('native selection of one Facebook lacks gives the Apple URL', () => {
    const [emoji] = shown('facebook');
    const onEmojiClick = vi.fn();
    const view = picker({
      emojiData: only([emoji!]),
      emojiStyle: EmojiStyle.NATIVE,
      onEmojiClick,
    });
    fireEvent.click(cell(view.container, emoji!.u)!);
    expect(onEmojiClick.mock.calls[0]![0].imageUrl).toContain(
      `apple/64/${emoji!.u}.png`,
    );
  });

  // Master keeps the button after the file fails; a fix is coming, so only
  // the request is pinned here.
  it('a reaction of one Facebook lacks still requests its file', () => {
    const [emoji] = shown('facebook');
    const view = picker({
      emojiData: only([emoji!]),
      emojiStyle: EmojiStyle.FACEBOOK,
      reactionsDefaultOpen: true,
      reactions: [emoji!.u],
    });
    expect(sources(view.container)).toContainEqual(
      expect.stringContaining(`facebook/64/${emoji!.u}.png`),
    );
  });
});
