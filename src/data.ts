// Public v5 data entry point: `emoji-picker-react/data`.
//
// Additive to the existing top-level `emojiByUnified` export. Presents a
// normalized, documented shape and shares the pure data core with the picker.
// Must not import React or styling code (enforced by npm run check:package).

import './data/registerDefaultEmojiData';

export { getEmojiByUnified, searchEmojis } from './data-core/search';
export { suggestSearchQuery } from './data-core/typos';
export type {
  EmojiData,
  EmojiDataOptions,
  EmojiInfo,
  SearchOptions,
} from './data-core/types';
