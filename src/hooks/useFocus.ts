import * as React from 'react';

import { firstVisibleElementInContainer } from '../DomUtils/elementPositionInRow';
import { focusElement } from '../DomUtils/focusElement';
import {
  NullableElement,
  closestCategory,
  closestScrollBody,
} from '../DomUtils/selectors';
import {
  ElementRef,
  useCategoryNavigationRef,
  useSearchInputRef,
  useSkinTonePickerRef,
} from '../components/context/ElementRefContext';

function useFocusRef(ref: ElementRef, child = false) {
  return React.useCallback(() => {
    focusElement(
      (child ? ref.current?.firstElementChild : ref.current) as NullableElement,
    );
  }, [ref, child]);
}

export function useFocusSearchInput() {
  return useFocusRef(useSearchInputRef());
}

export function useFocusSkinTonePicker() {
  return useFocusRef(useSkinTonePickerRef(), true);
}

export function useFocusCategoryNavigation() {
  return useFocusRef(useCategoryNavigationRef(), true);
}

// Grid cells are never rendered hidden, and the hidden measuring button is
// not one.
const CELL = '[role=gridcell]';

// The grid is one Tab stop (roving tabindex): of the mounted cells, exactly
// one gets tabIndex 0 (the last focused, or the first in view once that one
// is gone) and the rest -1. Set on the DOM, so custom cells only need to
// spread their props, and Tab stays native in both directions.
export function useGridTabStop(
  ListRef: React.MutableRefObject<HTMLElement | null>,
  scrollTop: number,
): void {
  // Set by the effect below: place the stop once things rest.
  const settleRef = React.useRef<() => void>(undefined);
  React.useEffect(() => {
    const list = ListRef.current!;
    // The last focused emoji, by name and section: a cell that moves to
    // another visual row is remounted.
    let focusedUnified: string | undefined;
    let focusedCategory: Element | null;
    let stop: HTMLElement | undefined;
    let settleTimer: ReturnType<typeof setTimeout>;
    // Only a settled grid reads layout: while cells come and go (a scroll),
    // the stop stays put, or takes the first mounted cell until things rest.
    const placeStop = (settled: boolean) => {
      const focused = list.querySelector<HTMLElement>(CELL + ':focus');
      if (focused) {
        focusedUnified = focused.dataset.eprUnified;
        focusedCategory = closestCategory(focused);
      }
      const cells = Array.from(list.querySelectorAll<HTMLElement>(CELL));
      const lastFocused = cells.find(
        (cell) =>
          cell.dataset.eprUnified === focusedUnified &&
          focusedCategory?.contains(cell),
      );
      // The same tolerance as entering the grid with ArrowDown, so that both
      // land on the same emoji when a row is barely under the category label.
      const fallback = settled
        ? (firstVisibleElementInContainer(
            closestScrollBody(list),
            cells,
            0.1,
          ) as HTMLElement | null)
        : cells.find((cell) => cell === stop);
      stop = lastFocused || fallback || cells[0];
      cells.forEach((cell) => {
        cell.tabIndex = cell === stop ? 0 : -1;
      });
    };
    const handleFocus = () => placeStop(true);
    const settleLater = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => placeStop(true), 100);
    };
    settleRef.current = settleLater;
    // Scrolling, search, categories, tones and data all mount, unmount or
    // reclass cells.
    const handleCellsChanged = () => {
      placeStop(false);
      settleLater();
    };
    const observer = new MutationObserver(handleCellsChanged);
    observer.observe(list, {
      childList: true,
      subtree: true,
      attributeFilter: ['class'],
    });
    list.addEventListener('focusin', handleFocus);
    placeStop(true);
    return () => {
      clearTimeout(settleTimer);
      observer.disconnect();
      list.removeEventListener('focusin', handleFocus);
    };
  }, [ListRef]);

  // A short scroll can change what is in view without changing any cell.
  React.useEffect(() => settleRef.current?.(), [scrollTop]);
}
