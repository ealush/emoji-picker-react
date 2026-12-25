/**
 * `emoji-picker-react/data/native-only`: the emojis no image set draws yet,
 * for apps that opt into showing them in native style.
 */
import type { EmojiDataLocale } from './cdn/emojiDataLocales';
import { EMOJIS, NAMES } from './data/nativeOnlyData';
import type { EmojiData } from './types/exposedTypes';

type Dataset = {
  emojis: Record<string, { u: string }[]>;
};

const cache = new WeakMap<object, Map<string, EmojiData>>();

function merge(data: Dataset, locale: string): Dataset {
  const names = NAMES[locale] ?? NAMES.en;
  const known = new Set(
    Object.values(data.emojis)
      .flat()
      .map((emoji) => emoji.u),
  );
  const emojis = { ...data.emojis };
  EMOJIS.forEach(([category, u, a, v], index) => {
    if (known.has(u) || !emojis[category]) return;
    // `o`: the picker shows these only where something can draw them.
    // Copies: an app may edit its dataset, and must not change another one.
    const emoji = { n: [...names[index]], u, a, o: 1, ...(v && { v: [...v] }) };
    emojis[category] = [...emojis[category], emoji];
  });
  return { ...data, emojis };
}

/**
 * `emojiData` with the native-only emojis added, their names in `locale`
 * (English when that locale has none). The same arguments return the same
 * object, so it can be called during render.
 */
export function withNativeOnly(
  emojiData: EmojiData,
  locale: EmojiDataLocale = 'en',
): EmojiData {
  // Any case: 'zh-Hant' is 'zh-hant'.
  const code = locale.toLowerCase();
  let byLocale = cache.get(emojiData);
  if (!byLocale) cache.set(emojiData, (byLocale = new Map()));
  let merged = byLocale.get(code);
  if (!merged) {
    merged = merge(
      emojiData as unknown as Dataset,
      code,
    ) as unknown as EmojiData;
    byLocale.set(code, merged);
  }
  return merged;
}
