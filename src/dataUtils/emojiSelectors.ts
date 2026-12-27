// Pure data helpers plus the legacy global registry. This module intentionally
// imports no React components, hooks, or context providers so it can never
// form an import cycle with them. Context-aware lookups live in
// components/context/PickerDataContext instead.
import { cdnUrl } from '../config/cdnUrls';
import { lookupEmojiData } from '../data/defaultEmojiData';
import skinToneVariations, {
  skinTonesMapped,
} from '../data/skinToneVariations';
import { EmojiData, EmojiStyleValue, SkinTones } from '../types/exposedTypes';

import { DataEmoji, EmojiProperties, WithName } from './DataTypes';

export function emojiNames(emoji: WithName): string[] {
  return emoji[EmojiProperties.name] ?? [];
}

export function addedIn(emoji: DataEmoji): number {
  return parseFloat(emoji[EmojiProperties.added_in] || '0');
}

export function emojiName(emoji?: WithName): string {
  if (!emoji) {
    return '';
  }

  const names = emojiNames(emoji);
  return names[names.length - 1];
}

export function unifiedWithoutSkinTone(unified: string): string {
  const splat = unified.split('-');
  const [skinTone] = splat.splice(1, 1);

  if (skinTonesMapped[skinTone]) {
    return splat.join('-');
  }

  return unified;
}

export function emojiCanonicalUnified(emoji: DataEmoji): string {
  return emoji[EmojiProperties.unified];
}

export function emojiUnified(emoji: DataEmoji, skinTone?: string): string {
  return (
    emoji.renderUnified ??
    (skinTone ? emojiVariationUnified(emoji, skinTone) : undefined) ??
    emoji.fallbackUnified ??
    emojiCanonicalUnified(emoji)
  );
}

// WARNING: DO NOT USE DIRECTLY
export function emojiUrlByUnified(
  unified: string,
  emojiStyle: EmojiStyleValue,
): string {
  return `${cdnUrl(emojiStyle)}${unified}.png`;
}

/** '' unless the app's own getEmojiUrl has one: no default image exists. */
export function ownImageUrl(
  getEmojiUrl: (unified: string, style: EmojiStyleValue) => string,
  unified: string,
  style: EmojiStyleValue,
): string {
  return (
    (getEmojiUrl !== emojiUrlByUnified && getEmojiUrl(unified, style)) || ''
  );
}

export function emojiVariations(emoji: DataEmoji): string[] {
  return emoji[EmojiProperties.variations] ?? [];
}

export function emojiHasVariations(emoji: DataEmoji): boolean {
  return emojiVariations(emoji).length > 0;
}

// Multi-person emojis also list mixed-tone pairs (light + dark), and list
// them first. A tone's variation is the one whose every modifier is that
// tone; caller datasets may spell code points in uppercase.
function uniformVariation(emoji: DataEmoji, skinTone: string) {
  return emojiVariations(emoji).find((variation) => {
    const tones = variation
      .toLowerCase()
      .split('-')
      .filter((part) => skinToneVariations.includes(part as SkinTones));
    return tones.length > 0 && tones.every((tone) => tone === skinTone);
  });
}

// Datasets without a uniform variation keep the first one containing it.
export function emojiVariationUnified(
  emoji: DataEmoji,
  skinTone?: string,
): string | undefined {
  if (!skinTone) {
    return emojiUnified(emoji);
  }
  return (
    uniformVariation(emoji, skinTone) ??
    emojiVariations(emoji).find((variation) =>
      variation.toLowerCase().includes(skinTone),
    )
  );
}

// The skin tone menu: the emoji itself, then one uniform variation per
// tone. A dataset with fewer fills the rest with its other variations in
// listed order, so mixed-only entries stay reachable.
export function emojiToneMenu(emoji: DataEmoji): string[] {
  const uniform = skinToneVariations
    .slice(1)
    .map((tone) => uniformVariation(emoji, tone))
    .filter(Boolean) as string[];
  return [
    ...new Set([emojiUnified(emoji), ...uniform, ...emojiVariations(emoji)]),
  ].slice(0, 6);
}

// Legacy global lookup (the public top-level `emojiByUnified` export) over
// the registered default dataset (lookupEmojiData). Indexed lazily on first use and again
// only if the registered dataset changes, so importing this module costs
// nothing and does not pull the dataset into a bundle.
let indexedSource: EmojiData | null = null;
let allEmojisByUnified: Record<string, DataEmoji> =
  /* @__PURE__ */ Object.create(null);

function registryIndex(): Record<string, DataEmoji> {
  const source = lookupEmojiData();
  if (source === indexedSource) {
    return allEmojisByUnified;
  }
  indexedSource = source;
  allEmojisByUnified = Object.create(null);
  const groups = source?.emojis ?? {};
  for (const group of Object.keys(groups)) {
    for (const emoji of groups[group]) {
      allEmojisByUnified[emojiUnified(emoji)] = emoji;
      emojiVariations(emoji).forEach((variation) => {
        allEmojisByUnified[variation] = emoji;
      });
    }
  }
  return allEmojisByUnified;
}

export function emojiByUnified(unified?: string): DataEmoji | undefined {
  if (!unified) {
    return;
  }

  const index = registryIndex();
  if (index[unified]) {
    return index[unified];
  }

  const withoutSkinTone = unifiedWithoutSkinTone(unified);
  return index[withoutSkinTone];
}

export function activeVariationFromUnified(unified: string): SkinTones | null {
  const [, suspectedSkinTone] = unified.split('-') as [string, SkinTones];
  return skinToneVariations.includes(suspectedSkinTone)
    ? suspectedSkinTone
    : null;
}

// A button's exact identity is authoritative, including an explicit neutral
// variation. Preview metadata and selection share this resolution.
export function skinToneFromEmoji(
  emoji: DataEmoji,
  unified: string,
  activeTone: SkinTones,
): SkinTones {
  return (
    activeVariationFromUnified(unified) ??
    (emojiHasVariations(emoji) ? SkinTones.NEUTRAL : activeTone)
  );
}
