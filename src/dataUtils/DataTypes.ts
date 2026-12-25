import { Categories } from '../types/exposedTypes';

export enum EmojiProperties {
  name = 'n',
  unified = 'u',
  variations = 'v',
  added_in = 'a',
  popularity = 'p',
  imgUrl = 'imgUrl',
}

export interface DataEmoji extends WithName {
  /** Exact rendered identity; canonical unified remains the search identity. */
  renderUnified?: string;
  /** A search match's own query, when only part of what was typed. */
  q?: string;
  /** Stored recent identity when the active tone has no matching variation. */
  fallbackUnified?: string;
  [EmojiProperties.unified]: string;
  [EmojiProperties.variations]?: string[];
  [EmojiProperties.added_in]: string;
  /** Usage band, 1 = most used; breaks ties between equal search matches. */
  [EmojiProperties.popularity]?: number;
  [EmojiProperties.imgUrl]?: string;
}

export type DataEmojis = DataEmoji[];

export type DataGroups = Categories;

export type WithName = {
  [EmojiProperties.name]: string[];
};
