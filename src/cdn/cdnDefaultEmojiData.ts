// The `/cdn` picker's default dataset: this version's English dataset from
// jsDelivr. Its state is its own. It never reads or writes the bundled
// registry (src/data/defaultEmojiData.ts), so importing `/cdn` changes
// nothing for pickers from other entries, and theirs nothing for it.
import { registerLookupFallbackEmojiData } from '../data/defaultEmojiData';
import type { EmojiDataLoader } from '../hooks/useResolvedEmojiData';
import type { EmojiData } from '../types/exposedTypes';

import { cdnEmojiDataUrl, fetchEmojiData } from './cdnEmojiData';

let resolved: EmojiData | null = null;
let pending: Promise<EmojiData> | null = null;

// One request per page, shared by every `/cdn` picker that omits
// `emojiData`. No picker's abort signal reaches it: unmounting one picker
// must not cancel the request another picker is waiting on. A failure
// clears it, so a retry requests again.
const loadCdnDefault: EmojiDataLoader = () =>
  (pending ||= fetchEmojiData(cdnEmojiDataUrl('en'))
    .then(async (data) => {
      const { normalizeLoaderResult, trustValidatedDataset } =
        await import('../hooks/deferredPicker');
      const valid = normalizeLoaderResult(data);
      trustValidatedDataset(valid);
      resolved = valid;
      // `emojiByUnified` (the global export) answers from it once loaded.
      registerLookupFallbackEmojiData(valid);
      return valid;
    })
    .catch((error) => {
      pending = null;
      throw error;
    }));

/**
 * What a `/cdn` picker passes as `emojiData` when the caller omits it: the
 * dataset itself once loaded (later pickers render synchronously), the
 * shared loader until then.
 */
export function cdnDefaultEmojiData(): EmojiData | EmojiDataLoader {
  return resolved ?? loadCdnDefault;
}
