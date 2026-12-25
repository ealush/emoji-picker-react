/**
 * `emoji-picker-react/availability`: which image providers draw an emoji, so
 * nobody has to compare Unicode versions.
 */
import { DRAWN, MISSING } from './data/imageSets';
import type { EmojiStyleValue } from './types/exposedTypes';

type Provider = keyof typeof MISSING;

const PROVIDERS = Object.keys(MISSING) as Provider[];
const sets = new Map<string, Set<string>>();

function has(list: string, key: string): boolean {
  let set = sets.get(list);
  if (!set) sets.set(list, (set = new Set(list.split(' '))));
  return set.has(key);
}

/**
 * Whether the default image URL of this emoji (or one of its skin tones)
 * exists in this style. `'native'` answers for the image a native pick
 * reports, which is Apple's. Unknown and custom emojis: false.
 */
export function hasEmojiImage(
  unified: string,
  emojiStyle: EmojiStyleValue,
): boolean {
  const key = unified.toLowerCase().replace(/-(fe0f|1f3f[b-f])(?=-|$)/g, '');
  const provider = (emojiStyle === 'native' ? 'apple' : emojiStyle) as Provider;
  return (
    PROVIDERS.includes(provider) &&
    has(DRAWN, key) &&
    !has(MISSING[provider], key)
  );
}

/** The image styles that draw this emoji. */
export function getSupportedEmojiStyles(unified: string): EmojiStyleValue[] {
  return PROVIDERS.filter((provider) => hasEmojiImage(unified, provider));
}
