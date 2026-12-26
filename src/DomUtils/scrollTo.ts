import { useCallback } from 'react';

import { useBodyRef } from '../components/context/ElementRefContext';

import { ClassNames } from './classNames';
import {
  categoryLabelHeight,
  closestCategory,
  closestScrollBody,
  emojiDistanceFromScrollTop,
  isEmojiBehindLabel,
  NullableElement,
  queryScrollBody,
} from './selectors';

// The viewport's scroll state, told at once when the picker scrolls itself.
// The browser's own scroll event comes a frame later, after the new position
// has been painted without its rows.
export const onPickerScroll = /* @__PURE__ */ new WeakMap<
  Element,
  () => void
>();

function setScrollTop(element: Element, top: number): void {
  element.scrollTop = top;
  onPickerScroll.get(element)?.();
}

export function scrollTo(
  root: NullableElement,
  top: number | (() => number) = 0,
  shouldScroll?: () => boolean,
) {
  const $eprBody = queryScrollBody(root);

  if (!$eprBody) {
    return;
  }

  requestAnimationFrame(() => {
    if (!shouldScroll || shouldScroll())
      setScrollTop($eprBody, typeof top === 'function' ? top() : top);
  });
}

export function useScrollTo() {
  const BodyRef = useBodyRef();

  return useCallback(
    (top: number) => {
      requestAnimationFrame(() => {
        if (BodyRef.current) {
          setScrollTop(BodyRef.current, top);
        }
      });
    },
    [BodyRef],
  );
}

export function scrollEmojiAboveLabel(
  emoji: NullableElement,
  shouldScroll?: () => boolean,
) {
  if (!emoji || !isEmojiBehindLabel(emoji)) {
    return;
  }

  if (emoji.closest(`.${ClassNames.variationPicker}`)) {
    return;
  }

  const scrollBody = closestScrollBody(emoji);
  const by = emojiDistanceFromScrollTop(emoji);
  if (scrollBody)
    scrollTo(
      scrollBody,
      () =>
        scrollBody.scrollTop - categoryLabelHeight(closestCategory(emoji)) + by,
      shouldScroll,
    );
}
