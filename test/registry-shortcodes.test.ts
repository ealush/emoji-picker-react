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

  it.each([
    'ratio 1:100:2',
    'std:x:y',
    'a:b:c',
    'key:o:value',
    'http://host:100:x',
    'fe80:a:b:0',
    'C:m:D',
    'é:v:é',
  ])('leaves %j as it is', (text) => {
    expect(fromShortcodes(text)).toBe(text);
    expect(toShortcodes(text)).toBe(text);
  });

  it('converts every emoji at the edges of a word', () => {
    const wrong: string[] = [];
    for (const { u } of records) {
      const emoji = native(u);
      for (const text of [
        `${emoji}`,
        `${emoji} end`,
        `end ${emoji}`,
        `hi${emoji}`,
        `${emoji}hi`,
        `${emoji}${emoji}`,
        `1${emoji}`,
        `${emoji}1`,
      ]) {
        if (fromShortcodes(toShortcodes(text)) !== text) wrong.push(text);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('loses no emoji or tone between two words or numbers', () => {
    const all = records.flatMap((record) => [
      record.u,
      ...((record as { v?: string[] }).v ?? []),
    ]);
    const wrong: string[] = [];
    for (const u of all) {
      const emoji = native(u);
      for (const text of [
        `a${emoji}b`,
        `1${emoji}2`,
        `a${emoji}${emoji}b`,
        `a:${emoji}:b`,
      ]) {
        if (fromShortcodes(toShortcodes(text)) !== text) wrong.push(text);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('keeps a short code typed on its own or next to one word', () => {
    expect(fromShortcodes(':100: hi:a: :b:hi x :m: y')).toBe(
      '💯 hi🅰️ 🅱️hi x Ⓜ️ y',
    );
  });

  it('writes no short code that it would not read back', () => {
    for (const text of ['a💯b', '1❌2', 'a✌🏽b']) {
      expect(toShortcodes(text)).toBe(text);
    }
    expect(toShortcodes('a🔑b')).toBe('a:key:b');
  });

  it('cannot tell a code someone typed from one they meant literally', () => {
    expect(fromShortcodes('type :+1: to agree')).toBe('type 👍 to agree');
    expect(fromShortcodes('a:key:b foo:one:bar')).toBe('a🔑b foo1️⃣bar');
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

  it('keeps the first result of every English name', () => {
    const emojiData = withShortcodes(en);
    const names = [...new Set(records.flatMap((record) => record.n))];
    const changed = names.filter(
      (name) =>
        searchEmojis(name, { order: 'relevance' })[0]?.unified !==
        searchEmojis(name, { emojiData, order: 'relevance' })[0]?.unified,
    );
    expect(changed).toEqual([]);
  }, 120_000);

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
