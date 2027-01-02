// `:shortcode:` names for emoji, both ways, and for search. The names are
// iamcal/emoji-data's (MIT, see emoji-shortcodes-data.ts). Slack and Discord
// publish no official list, and their codes differ in places.
import type { EmojiData } from 'emoji-picker-react/data';

import { PAIRS, SHORTCODES } from './emoji-shortcodes-data';

// One emoji: a flag, a keycap, or a pictograph with its presentation selector,
// skin tone or tags, and whatever is joined to it.
const EMOJI =
  /\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*/gu;
// Without one of these, "©" and "↔" are ordinary text.
const LOOKS_LIKE_EMOJI =
  /[\p{Emoji_Presentation}\p{Emoji_Modifier}\uFE0F\u200D\u20E3]/u;
const TONE = /\p{Emoji_Modifier}/gu;
const CODE = /:([a-z0-9_+-]+):((?::skin-tone-[2-6]:)*)/gi;
// One letter or only digits (`:a:`, `:100:`) between letters or digits is more
// likely a ratio, a time or an address than a code.
const SHORT_CODE = /^([a-z]|\d+)$/i;
const WORD_BEFORE = /[\p{L}\p{N}]$/u;
const WORD_AFTER = /^[\p{L}\p{N}]/u;
const ONE_CODE = /^:[a-z0-9_+-]+:(?::skin-tone-[2-6]:)*$/i;

// Whether `text.slice(start, end)` is a short code, or would be one, in a word.
// Both directions ask, so what one writes the other reads.
const inWord = (code: string, text: string, start: number, end: number) =>
  SHORT_CODE.test(code) &&
  // Two code units hold any one character.
  WORD_BEFORE.test(text.slice(Math.max(0, start - 2), start)) &&
  WORD_AFTER.test(text.slice(end, end + 2));

type Tables = {
  /** Every code of an emoji to the emoji. */
  emoji: Map<string, string>;
  /** An emoji, by `key`, to its first code. */
  code: Map<string, string>;
  /** An emoji to its two-tone sequence, where that is another one. */
  pair: Map<string, string>;
};

let tables: Tables | undefined;

// Datasets and text differ in letter case and in where they put U+FE0F.
const key = (unified: string) => unified.toLowerCase().replace(/-fe0f/g, '');

const emojiOf = (unified: string) =>
  String.fromCodePoint(...unified.split('-').map((hex) => parseInt(hex, 16)));

const unifiedOf = (emoji: string) =>
  Array.from(emoji, (char) =>
    char.codePointAt(0)!.toString(16).padStart(4, '0'),
  ).join('-');

function load(): Tables {
  if (tables) return tables;
  tables = { emoji: new Map(), code: new Map(), pair: new Map() };
  for (const entry of SHORTCODES.split(';')) {
    const [unified, ...codes] = entry.split(' ');
    tables.code.set(key(unified!), codes[0]!);
    for (const code of codes) tables.emoji.set(code, emojiOf(unified!));
  }
  for (const entry of PAIRS.split(';')) {
    const [unified, other] = entry.split(' ');
    tables.pair.set(emojiOf(unified!), emojiOf(other!));
    tables.code.set(key(other!), tables.code.get(key(unified!))!);
  }
  return tables;
}

// A tone goes after each person or hand. The handshake between two people
// takes none.
function withTones(emoji: string, tones: string[]): string {
  let next = 0;
  return emoji.replace(
    /(\p{Emoji_Modifier_Base})\uFE0F?/gu,
    (match, base: string, at: number) =>
      base === '\u{1F91D}' && at > 0
        ? match
        : base + tones[Math.min(next++, tones.length - 1)],
  );
}

/** `:+1:`, or `:+1::skin-tone-4:`, for an emoji or its unified code. */
export function shortcodeOf(emojiOrUnified: string): string | undefined {
  const { code } = load();
  const unified = /^[0-9a-f-]{4,}$/i.test(emojiOrUnified)
    ? emojiOrUnified
    : unifiedOf(emojiOrUnified);
  const exact = code.get(key(unified));
  if (exact) return `:${exact}:`;
  const parts = key(unified).split('-');
  const tones = parts.filter((part) => /^1f3f[b-f]$/.test(part));
  const base = code.get(
    parts.filter((part) => !tones.includes(part)).join('-'),
  );
  if (!base || !tones.length) return undefined;
  // `skin-tone-2` is U+1F3FB. One tone for everyone is written once.
  const all = tones.every((tone) => tone === tones[0]) ? [tones[0]!] : tones;
  return all.reduce(
    (text, tone) => `${text}:skin-tone-${parseInt(tone, 16) - 0x1f3f9}:`,
    `:${base}:`,
  );
}

/** The emoji for `+1`, `:+1:` or `:+1::skin-tone-4:`. */
export function emojiFromShortcode(shortcode: string): string | undefined {
  const text = shortcode.startsWith(':') ? shortcode : `:${shortcode}:`;
  if (!ONE_CODE.test(text)) return undefined;
  const replaced = fromShortcodes(text);
  return replaced !== text && !replaced.includes(':') ? replaced : undefined;
}

/**
 * `text` with each emoji that has a code written as its code. An emoji with a
 * short code stays itself between two letters or digits.
 */
export function toShortcodes(text: string): string {
  return text.replace(EMOJI, (emoji, at: number) => {
    const code = LOOKS_LIKE_EMOJI.test(emoji) && shortcodeOf(emoji);
    const name = code && code.slice(1, code.indexOf(':', 1));
    return !name || inWord(name, text, at, at + emoji.length) ? emoji : code;
  });
}

/** `text` with each known `:code:` written as its emoji. */
export function fromShortcodes(text: string): string {
  const { emoji } = load();
  const pattern = new RegExp(CODE);
  let result = '';
  let copied = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const [found, name, suffix] = match as unknown as [string, string, string];
    let value = inWord(name, text, match.index, pattern.lastIndex)
      ? undefined
      : emoji.get(name.toLowerCase());
    if (value === undefined) {
      // Its closing colon may open the next code.
      pattern.lastIndex = match.index + name.length + 1;
      continue;
    }
    const tones = (suffix.match(/[2-6]/g) ?? []).map((n) =>
      String.fromCodePoint(0x1f3f9 + Number(n)),
    );
    let end = match.index + found.length;
    if (tones.length) {
      const two = tones.some((tone) => tone !== tones[0]);
      const toned = withTones((two && load().pair.get(value)) || value, tones);
      // No one to tone: the tone is a code of its own.
      if (toned === value) end = match.index + name.length + 2;
      value = toned;
    }
    result += text.slice(copied, match.index) + value;
    copied = pattern.lastIndex = end;
  }
  return result + text.slice(copied);
}

/**
 * A copy of `emojiData` whose emojis are also found by their codes. Pass it as
 * the picker's `emojiData`, or to `searchEmojis`. Call it once, outside render.
 * Codes are added to each emoji's names as `:code:`, so a pick lists them too.
 */
export function withShortcodes<T extends EmojiData>(emojiData: T): T {
  const codes = new Map<string, string[]>();
  for (const entry of SHORTCODES.split(';')) {
    const [unified, ...names] = entry.split(' ');
    codes.set(key(unified!), names);
  }
  const emojis = Object.fromEntries(
    Object.entries(emojiData.emojis).map(([group, list]) => [
      group,
      list?.map((item) => {
        // With the colons, a code never outranks a name: "serious" is still
        // not 🤬, whose code starts with that word.
        const added = codes.get(key(item.u))?.map((code) => `:${code}:`);
        // Ahead of the others: the last name is the display name.
        return added ? { ...item, n: [...added, ...item.n] } : item;
      }),
    ]),
  );
  return { ...emojiData, emojis };
}
