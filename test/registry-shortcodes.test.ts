// The copy-in shortcode item: every emoji of the dataset survives the trip to
// codes and back, and ordinary text is left alone.
import { describe, expect, it } from 'vitest';

import {
  emojiFromShortcode,
  fromShortcodes,
  shortcodeOf,
  toShortcodes,
  withShortcodes,
} from '../registry/emoji-shortcodes';
import { searchEmojis } from '../src/data';
import en from '../src/data/emojis-en.json';

const native = (unified: string) =>
  String.fromCodePoint(...unified.split('-').map((hex) => parseInt(hex, 16)));
const records = Object.values(en.emojis).flat();

describe('emoji-shortcodes', () => {
  it('writes every dataset emoji as a code and reads it back', () => {
    const uncoded: string[] = [];
    const wrong: string[] = [];
    for (const { u } of records) {
      const emoji = native(u);
      const text = toShortcodes(emoji);
      if (text === emoji) uncoded.push(u);
      else if (fromShortcodes(text) !== emoji) wrong.push(`${u} ${text}`);
    }
    expect(wrong).toEqual([]);
    expect(uncoded).toEqual([]);
  });

  it('keeps every skin tone through the trip', () => {
    const uncoded: string[] = [];
    const wrong: string[] = [];
    for (const record of records) {
      for (const u of (record as { v?: string[] }).v ?? []) {
        const emoji = native(u);
        const text = toShortcodes(emoji);
        if (text === emoji) uncoded.push(u);
        else if (fromShortcodes(text) !== emoji) wrong.push(`${u} ${text}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(uncoded).toEqual([]);
  });

  it.each([
    ['+1', '👍'],
    [':thumbsup:', '👍'],
    [':+1::skin-tone-4:', '👍🏽'],
    [':HEART:', '❤️'],
    [':skin-tone-2:', '🏻'],
  ])('reads %s', (code, emoji) => {
    expect(emojiFromShortcode(code)).toBe(emoji);
  });

  it.each(['nope', ':nope:', ':+1: and :-1:', ''])('refuses %j', (code) => {
    expect(emojiFromShortcode(code)).toBeUndefined();
  });

  it('names an emoji or a unified code', () => {
    expect(shortcodeOf('👍')).toBe(':+1:');
    expect(shortcodeOf('1F44D-1F3FD')).toBe(':+1::skin-tone-4:');
    expect(shortcodeOf('❤')).toBe(':heart:');
    expect(shortcodeOf('a')).toBeUndefined();
  });

  it('writes two tones after the code, in order', () => {
    expect(shortcodeOf('🫱🏻‍🫲🏿')).toBe(':handshake::skin-tone-2::skin-tone-6:');
    expect(emojiFromShortcode(':handshake::skin-tone-2::skin-tone-6:')).toBe(
      '🫱🏻‍🫲🏿',
    );
    expect(emojiFromShortcode(':handshake::skin-tone-2:')).toBe('🤝🏻');
  });

  it('converts inside text and leaves the rest', () => {
    const text = 'Ship it 🚀👍🏿 © 2027 → at 10:30:45, room #1 :nope:';
    const coded =
      'Ship it :rocket::+1::skin-tone-6: © 2027 → at 10:30:45, room #1 :nope:';
    expect(toShortcodes(text)).toBe(coded);
    expect(fromShortcodes(coded)).toBe(text);
    expect(fromShortcodes(':nope:rocket:')).toBe(':nope🚀');
    expect(fromShortcodes(':tada::skin-tone-2:')).toBe('🎉🏻');
  });

  it('makes codes searchable and changes nothing given to it', () => {
    const before = JSON.stringify(en);
    const emojiData = withShortcodes(en);
    expect(JSON.stringify(en)).toBe(before);
    expect(searchEmojis('thumbsup')[0]?.name).toBe('thumbs up');
    const [first] = searchEmojis('+1', { emojiData, order: 'relevance' });
    expect(first?.emoji).toBe('👍');
    expect(first?.name).toBe('thumbs up');
  });
});
