import { unpackDataset, type PackedDataset } from '../data/unpackDataset';
import type {
  EmojiDataLoader,
  EmojiDataLoaderOptions,
} from '../hooks/useResolvedEmojiData';
import type { EmojiData } from '../types/exposedTypes';

import type { EmojiDataLocale } from './emojiDataLocales';

// This package's version, defined at build time by scripts/build.ts (and
// by vitest.config.ts for tests), so the URL serves the dataset this code
// was built with. There is deliberately no fallback: an unpinned URL could
// serve another version's data. scripts/package-check/verifyReleaseArtifact.ts
// checks the pin in every packed tarball, including the one npm publishes.
declare const __EPR_VERSION__: string;

/** How long a dataset request may take before it fails with a retry. */
export const CDN_TIMEOUT_MS = 15_000;

// No prototype: `cdnEmojiData('constructor')` from untyped JavaScript must
// not return Object.prototype.constructor as a loader.
const loaders: Partial<Record<EmojiDataLocale, EmojiDataLoader>> =
  Object.create(null);

/** The jsDelivr URL of a locale module this package version ships. */
export function cdnEmojiDataUrl(locale: EmojiDataLocale = 'en'): string {
  return `https://cdn.jsdelivr.net/npm/emoji-picker-react@${__EPR_VERSION__}/dist/data/emojis-${locale}.mjs`;
}

/**
 * Fetch a locale module and restore its dataset: the module holds the packed
 * dataset as JSON on a line of its own (scripts/buildDataTwins.ts), found by
 * its braces so a banner above it does no harm. It is parsed, never executed,
 * so a CSP needs `connect-src` for the CDN and no `script-src`. Rejects on an
 * HTTP error, when `options.signal` aborts, and after CDN_TIMEOUT_MS (the
 * response body included), so a hung request ends in the picker's error state
 * instead of loading forever.
 */
export function fetchEmojiData(
  url: string,
  options?: EmojiDataLoaderOptions,
): Promise<EmojiData> {
  const caller = options?.signal;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CDN_TIMEOUT_MS);
  const forward = () => controller.abort();
  if (caller?.aborted) forward();
  caller?.addEventListener('abort', forward);

  return fetch(url, { signal: controller.signal })
    .then((response) => {
      if (!response.ok) {
        throw new Error(
          `emoji-picker-react: ${response.status} loading ${url}`,
        );
      }
      return response.text();
    })
    .then((text) =>
      unpackDataset(JSON.parse(/^{.*}$/m.exec(text)![0]) as PackedDataset),
    )
    .catch((error) => {
      throw timedOut
        ? new Error(
            `emoji-picker-react: no dataset after ${CDN_TIMEOUT_MS / 1000} s from ${url}`,
          )
        : error;
    })
    .finally(() => {
      clearTimeout(timer);
      caller?.removeEventListener('abort', forward);
    });
}

/**
 * A loader for `emojiData` that fetches a locale's dataset from jsDelivr,
 * pinned to this package version: `emojiData={cdnEmojiData('fr')}`.
 * Returns the same function for the same locale, so it is safe to call
 * during render.
 */
export function cdnEmojiData(locale: EmojiDataLocale = 'en'): EmojiDataLoader {
  return (loaders[locale] ||= (options) =>
    fetchEmojiData(cdnEmojiDataUrl(locale), options));
}
