import * as React from 'react';

import { elementBorderBoxHeight } from '../../DomUtils/selectors';
import {
  categoryFromCategoryConfig,
  customGroupFromCategoryConfig,
} from '../../config/categoryConfig';
import {
  useCategoriesConfig,
  useEmojiStyleConfig,
  useGetEmojiUrlConfig,
  useLazyLoadEmojisConfig,
} from '../../config/useConfig';
import { emojiUnified } from '../../dataUtils/emojiUtils';
import { useIsEmojiDisallowed } from '../../hooks/useDisallowedEmojis';
import { useIsomorphicLayoutEffect } from '../../hooks/useIsomorphicLayoutEffect';
import {
  useActiveSkinToneState,
  useEmojiSizeState,
} from '../context/PickerContext';
import { useGetEmojisByCategory } from '../context/PickerDataContext';
import { ClickableEmoji } from '../emoji/Emoji';

export function MeasureEmoji() {
  const categories = useCategoriesConfig();
  const getEmojisByCategory = useGetEmojisByCategory();
  const emojiStyle = useEmojiStyleConfig();
  const getEmojiUrl = useGetEmojiUrlConfig();
  const lazyLoadEmojis = useLazyLoadEmojisConfig();
  const [activeSkinTone] = useActiveSkinToneState();
  const [emojiSize, setEmojiSize] = useEmojiSizeState();
  const isEmojiDisallowed = useIsEmojiDisallowed();
  const ref = React.useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    if (ref.current) {
      // Measure the button itself: the wrapper collapses to zero height
      // because its only child is absolutely positioned, which would
      // report 0 forever and keep this measurer mounted (navigation
      // invalidation and stray-node costs on every render).
      const button = ref.current.querySelector('button');
      setEmojiSize(elementBorderBoxHeight(button) || ref.current.clientHeight);
    }
  });

  if (emojiSize) {
    return null;
  }

  const firstCategory = categories[0];
  // Not a disallowed one (in recents, say): it would request an image that
  // is not there. With none allowed, as with none at all, the grid's own
  // cells are measured.
  const dummyEmoji = firstCategory
    ? getEmojisByCategory(
        categoryFromCategoryConfig(firstCategory),
        customGroupFromCategoryConfig(firstCategory),
      ).find((emoji) => !isEmojiDisallowed(emoji))
    : undefined;
  const unified = dummyEmoji ? emojiUnified(dummyEmoji, activeSkinTone) : '';

  if (!dummyEmoji) {
    return null;
  }

  return (
    <div ref={ref} aria-hidden="true">
      <ClickableEmoji
        emoji={dummyEmoji}
        unified={unified}
        emojiStyle={emojiStyle}
        getEmojiUrl={getEmojiUrl}
        lazyLoad={lazyLoadEmojis}
        showVariations={false}
        hidden={false}
        tabIndex={-1}
        style={{
          opacity: 0,
          pointerEvents: 'none',
          position: 'absolute',
          top: 0,
          left: 0,
          zIndex: -1,
          height: 'var(--epr-emoji-fullsize)',
          width: 'var(--epr-emoji-fullsize)',
        }}
      />
    </div>
  );
}
