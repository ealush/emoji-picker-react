import type { EmojiData } from '../types/exposedTypes';

// The bundled English dataset: the default when `emojiData` is omitted.
// It is not a static dependency of the picker core. Entries that promise
// synchronous data (the default `emoji-picker-react` entry and
// `emoji-picker-react/data`) register it on import;
// `emoji-picker-react/primitives` registers only how to load it on demand
// (a separate chunk in ESM builds). Everything here is the bundled source
// alone. `emoji-picker-react/cdn` never reads or writes it: its picker
// always passes its own `emojiData` (src/cdn/cdnDefaultEmojiData.ts), so
// importing one entry never changes where another entry's pickers load
// data from.

let registered: EmojiData | null = null;

export function registerDefaultEmojiData(data: EmojiData): void {
  registered = data;
}

export function getRegisteredDefaultEmojiData(): EmojiData | null {
  return registered;
}

/** Stable empty dataset used while data is loading. */
export const EMPTY_EMOJI_DATA: EmojiData = Object.freeze({
  categories: {},
  emojis: {},
}) as EmojiData;

/** The registered dataset, or the empty placeholder before registration. */
export function defaultEmojiDataOrEmpty(): EmojiData {
  return registered ?? EMPTY_EMOJI_DATA;
}

// The dataset behind the legacy global `emojiByUnified` export when no
// bundled dataset is registered: the first default another source loaded
// (the CDN entry's English dataset of this same version). It feeds that
// lookup only; no picker reads it.
let lookupFallback: EmojiData | null = null;

export function registerLookupFallbackEmojiData(data: EmojiData): void {
  lookupFallback = lookupFallback ?? data;
}

export function lookupEmojiData(): EmojiData | null {
  return registered ?? lookupFallback;
}

let pending: Promise<EmojiData> | null = null;
let loader: (() => Promise<EmojiData>) | null = null;

/** How the primitives entry loads the bundled dataset on demand. */
export function registerBundledEmojiDataLoader(
  load: () => Promise<EmojiData>,
): void {
  loader = load;
}

/** Load (once) and register the bundled dataset. */
export function loadDefaultEmojiData(): Promise<EmojiData> {
  if (registered) {
    return Promise.resolve(registered);
  }
  if (!pending) {
    // Only a Root with `emojiData` omitted and no registered dataset gets
    // here, and the primitives entry, the only one that leaves the dataset
    // unregistered, registers the loader. Without one the call throws,
    // which useResolvedEmojiData reports as a load error.
    pending = loader!().then((data) => {
      registered = registered ?? data;
      return registered;
    }).catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}
