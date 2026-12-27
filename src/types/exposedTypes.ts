import * as React from 'react';

export type EmojiClickData = {
  activeSkinTone: SkinTones;
  unified: string;
  unifiedWithoutSkinTone: string;
  emoji: string;
  names: string[];
  imageUrl: string;
  getImageUrl: (emojiStyle?: EmojiStyleValue) => string;
  isCustom: boolean;
  /** The id you passed in `customEmojis`, unchanged. Undefined for standard emojis. */
  sourceId?: string;
};

export type CategoryConfig = {
  category: Categories;
  name: string;
  icon?: React.ReactNode;
  /**
   * Selects a `CustomEmoji` group for `Categories.CUSTOM` entries. Each
   * grouped entry renders its own section and nav tab; ungrouped entries
   * share the classic customs bucket.
   */
  group?: string;
};

export type CategoryIcons = Partial<Record<Categories, React.ReactNode>>;

export type EmojiData = {
  categories: Partial<Record<Categories, CategoryConfig>>;
  emojis: Record<string, DataEmoji[]>;
};

export interface DataEmoji {
  n: string[];
  u: string;
  v?: string[];
  a: string;
  /** Usage band, 1 = most used; breaks ties between equal search matches. */
  p?: number;
}

export enum SuggestionMode {
  RECENT = 'recent',
  FREQUENT = 'frequent',
}

export type SuggestionModeValue = SuggestionMode | 'recent' | 'frequent';

export enum EmojiStyle {
  NATIVE = 'native',
  APPLE = 'apple',
  TWITTER = 'twitter',
  GOOGLE = 'google',
  FACEBOOK = 'facebook',
}

export type EmojiStyleValue =
  EmojiStyle | 'native' | 'apple' | 'twitter' | 'google' | 'facebook';

export enum Theme {
  DARK = 'dark',
  LIGHT = 'light',
  AUTO = 'auto',
}

export type ThemeValue = Theme | 'dark' | 'light' | 'auto';

export enum SkinTones {
  NEUTRAL = 'neutral',
  LIGHT = '1f3fb',
  MEDIUM_LIGHT = '1f3fc',
  MEDIUM = '1f3fd',
  MEDIUM_DARK = '1f3fe',
  DARK = '1f3ff',
}

/** A skin tone as the enum or its literal value (`'neutral'`, `'1f3fb'`, …). */
export type SkinTonesValue =
  SkinTones | 'neutral' | '1f3fb' | '1f3fc' | '1f3fd' | '1f3fe' | '1f3ff';

export enum Categories {
  SUGGESTED = 'suggested',
  CUSTOM = 'custom',
  SMILEYS_PEOPLE = 'smileys_people',
  ANIMALS_NATURE = 'animals_nature',
  FOOD_DRINK = 'food_drink',
  TRAVEL_PLACES = 'travel_places',
  ACTIVITIES = 'activities',
  OBJECTS = 'objects',
  SYMBOLS = 'symbols',
  FLAGS = 'flags',
}

/** A category as the enum or its literal value (`'flags'`, …). */
export type CategoriesValue =
  | Categories
  | 'suggested'
  | 'custom'
  | 'smileys_people'
  | 'animals_nature'
  | 'food_drink'
  | 'travel_places'
  | 'activities'
  | 'objects'
  | 'symbols'
  | 'flags';

export enum SkinTonePickerLocation {
  SEARCH = 'SEARCH',
  PREVIEW = 'PREVIEW',
  /**
   * No built-in placement: render the `SkinTone` primitive wherever you
   * want it, or drive the tone through `skinTone` / `useSkinTone()`.
   */
  NONE = 'NONE',
}

/** A location as the enum or its literal value (`'PREVIEW'`, …). */
export type SkinTonePickerLocationValue =
  SkinTonePickerLocation | 'SEARCH' | 'PREVIEW' | 'NONE';
