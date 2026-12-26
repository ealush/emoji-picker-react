import { useCallback } from 'react';

import { isJsdom } from '../DomUtils/isJsdom';
import {
  useActiveSkinToneState,
  useNativeEmojiSupport,
} from '../components/context/PickerContext';
import {
  useEmojiStyleConfig,
  useEmojiVersionConfig,
  useGetEmojiUrlConfig,
  useUnicodeToHide,
} from '../config/useConfig';
import { withoutFe0f } from '../data-core/prepare';
import { DataEmoji } from '../dataUtils/DataTypes';
import { ownImageUrl } from '../dataUtils/emojiSelectors';
import {
  addedIn,
  emojiUnified,
  unifiedWithoutSkinTone,
} from '../dataUtils/emojiUtils';
import { isNativeEmojiSupported } from '../dataUtils/nativeEmojiSupport';
import { isCustomEmoji } from '../typeRefinements/typeRefinements';
import { EmojiStyle } from '../types/exposedTypes';

export function useIsEmojiDisallowed() {
  const configured = parseFloat(useEmojiVersionConfig() || '');
  const nativeSupport = useNativeEmojiSupport();
  // A configured cap restricts native support; it never overrides it.
  const cap = Number.isNaN(configured) ? Infinity : configured;
  const unicodeToHide = useUnicodeToHide();
  const style = useEmojiStyleConfig();
  const getEmojiUrl = useGetEmojiUrlConfig();
  const [activeSkinTone] = useActiveSkinToneState();

  return useCallback(
    function isEmojiDisallowed(
      emoji: DataEmoji,
      renderedUnified = emojiUnified(emoji, activeSkinTone),
    ) {
      const unified = emojiUnified(emoji);
      if (isCustomEmoji(emoji)) {
        if (unicodeToHide.has(withoutFe0f(unified))) return true;
        return false;
      }
      if (
        unicodeToHide.has(
          withoutFe0f(unifiedWithoutSkinTone(unified)),
        )
      )
        return true;
      const version = addedIn(emoji);
      // Added by withNativeOnly: no default image exists, and native text
      // needs a positive verdict, so neither shows an empty cell.
      if (
        emoji.o &&
        (style === EmojiStyle.NATIVE
          ? !nativeSupport && !isJsdom()
          : !ownImageUrl(getEmojiUrl, renderedUnified, style))
      )
        return true;
      return (
        version > cap ||
        !isNativeEmojiSupported(nativeSupport, renderedUnified, version)
      );
    },
    [activeSkinTone, unicodeToHide, cap, nativeSupport, style, getEmojiUrl],
  );
}
