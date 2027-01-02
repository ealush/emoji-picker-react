// What every surface hands the app: the same two facts from autocomplete,
// reactions and the picker.
import { getEmojiByUnified, type EmojiData } from 'emoji-picker-react/data';
import type { EmojiClickData } from 'emoji-picker-react/primitives';

import { TEAM_EMOJIS } from './team';

export type Pick = {
  /** `unified` for Unicode emoji, the custom emoji's id for team ones. */
  unified: string;
  /** The character, or `:id:` for a team emoji. */
  text: string;
};

export function fromClick(data: EmojiClickData): Pick {
  return data.isCustom
    ? { unified: data.unified, text: `:${data.sourceId}:` }
    : { unified: data.unified, text: data.emoji };
}

export function teamEmoji(unified: string) {
  // `unified` is the id in lowercase; message text has it as written.
  const id = unified.toLowerCase();
  return TEAM_EMOJIS.find((emoji) => emoji.id.toLowerCase() === id);
}

const TONE = /^1f3f[b-f]$/;

/** The emoji in the chosen skin tone, or unchanged if it has none. */
export function toned(unified: string, tone: string, emojiData?: EmojiData) {
  if (!TONE.test(tone)) return unified;
  const all = getEmojiByUnified(unified, { emojiData })?.variations ?? [];
  const tones = (code: string) => code.split('-').filter((p) => TONE.test(p));
  // Prefer the variation where everyone has that tone.
  return (
    all.find((v) => tones(v).every((t) => t === tone) && tones(v).length) ??
    all.find((v) => tones(v).includes(tone)) ??
    unified
  );
}

export function emojiText(unified: string) {
  return String.fromCodePoint(
    ...unified.split('-').map((hex) => parseInt(hex, 16)),
  );
}
