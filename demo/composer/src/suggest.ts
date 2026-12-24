import { searchEmojis, type EmojiData } from 'emoji-picker-react/data';

import { emojiText, toned, type Pick } from './selection';
import { TEAM_EMOJIS } from './team';

export type Suggestion = Pick & { name: string; imgUrl?: string };

const LIMIT = 8;

export function suggest(
  query: string,
  emojiData?: EmojiData,
  tone = 'neutral',
): Suggestion[] {
  const wanted = query.trim().toLowerCase();
  // `searchEmojis` covers the dataset only, not an app's custom emoji, so
  // the four team ones are matched here by the start of their names.
  const team = TEAM_EMOJIS.filter((emoji) =>
    emoji.names.some((name) => name.startsWith(wanted)),
  ).map((emoji) => ({
    unified: emoji.id,
    text: `:${emoji.id}:`,
    name: emoji.names.at(-1)!,
    imgUrl: emoji.imgUrl,
  }));
  // The picker's own order, so its first result is the first one here.
  const unicode = searchEmojis(wanted, {
    emojiData,
    order: 'relevance',
  }).map((info) => {
    const unified = toned(info.unified, tone, emojiData);
    return { unified, text: emojiText(unified), name: info.name };
  });
  return [...team, ...unicode].slice(0, LIMIT);
}
