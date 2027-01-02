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
  // The picker's own matches and order, team emoji included.
  return searchEmojis(query, {
    emojiData,
    order: 'relevance',
    customEmojis: TEAM_EMOJIS,
  })
    .slice(0, LIMIT)
    .map(({ unified: id, name, imageUrl: imgUrl, sourceId }) => {
      if (imgUrl) return { unified: id, text: `:${sourceId}:`, name, imgUrl };
      const unified = toned(id, tone, emojiData);
      return { unified, text: emojiText(unified), name };
    });
}
