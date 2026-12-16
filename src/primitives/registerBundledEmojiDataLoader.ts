// Side-effect module of the primitives entry: when `emojiData` is omitted
// and no entry registered the bundled English dataset, load it on demand
// (a separate chunk in ESM builds). Lives outside src/data so the data
// compile (tsconfig.data.json) does not publish it as an orphan file.
import { registerBundledEmojiDataLoader } from '../data/defaultEmojiData';
import type { EmojiData } from '../types/exposedTypes';

registerBundledEmojiDataLoader(() =>
  import('../data/emojis').then(
    (module) => (module.default ?? module) as unknown as EmojiData,
  ),
);

// Keeps esbuild from treating this side-effect file as CommonJS (see
// src/data/registerDefaultEmojiData.ts).
export {};
