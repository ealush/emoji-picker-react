// v5 pure shared data core types.
//
// This module is intentionally free of React and ShipStyles imports so the
// `emoji-picker-react/data` entry can share it without pulling UI runtime.

import type { CustomEmoji } from '../config/customEmojiConfig';
import type { EmojiData } from '../types/exposedTypes';

export type { EmojiData };

export type EmojiInfo = Readonly<{
  /** Canonical/base lowercase unified code. */
  unified: string;

  /** The native emoji text for `unified`, ready to insert or render. */
  emoji: string;

  /** Display name: the dataset's full name (the last of `names`). */
  name: string;

  /** Search/display names in dataset order. */
  names: readonly string[];

  /** Lowercase unified codes for supported variations. */
  variations: readonly string[];

  /** Unicode/emoji version from the dataset. */
  addedIn: string;
}>;

/** A result of a search that was given `customEmojis`. */
export type SearchResult = EmojiInfo &
  Readonly<{
    /** A custom emoji's image. Undefined for standard emojis. */
    imageUrl?: string;

    /** The id you passed in `customEmojis`, unchanged. Undefined for standard emojis. */
    sourceId?: string;
  }>;

export type EmojiDataOptions = Readonly<{
  /**
   * Optional dataset in the same shape accepted by the picker's emojiData prop.
   * Omit for the packaged default English dataset.
   */
  emojiData?: EmojiData;
}>;

export type SearchOptions = EmojiDataOptions &
  Readonly<{
    /**
     * `'dataset'` (default) keeps the dataset's order. `'relevance'` lists
     * the best match first, in the picker's own order.
     */
    order?: 'dataset' | 'relevance';

    /** Your own emojis, as given to the picker. Their matches are listed too. */
    customEmojis?: readonly CustomEmoji[];

    /**
     * As given to the picker: with `order: 'relevance'`, these come first
     * among equally good matches.
     */
    suggestedEmojis?: readonly string[];
  }>;
