import * as React from 'react';
import { useEffect, useRef, useState } from 'react';

import { onPickerScroll } from '../DomUtils/scrollTo';
import { ElementRef } from '../components/context/ElementRefContext';

import { useCloseAllOpenToggles } from './useCloseAllOpenToggles';

type Position = { top: number; order: number };
type ScrollStore = ReturnType<typeof createScrollStore>;

// Only the picker's own scrolls (category jumps) use this store. React 18+
// renders a store change in a microtask, so an update made in an animation
// frame is on screen in that frame, where the browser's scroll event and a
// plain state update arrive after the paint. React 16 and 17 have no such
// hook and already render state updates at once. Scroll events keep the plain
// update, which lets React merge them on a slow device.
//
// The hook is read from a copy of React, because webpack fails the build on a
// missing export read off the namespace itself.
const safeReact: any = { ...React };
const useExternalStore = safeReact.useSyncExternalStore;

const useScrollValue: (store: ScrollStore) => Position = useExternalStore
  ? (store) => useExternalStore(store.subscribe, store.get, serverScrollTop)
  : (store) => {
      const [value, setValue] = useState(TOP);
      useEffect(() => store.subscribe(() => setValue(store.get())), [store]);
      return value;
    };

const TOP: Position = { top: 0, order: 0 };

function serverScrollTop(): Position {
  return TOP;
}

function createScrollStore() {
  let jumped = TOP;
  let listener: (() => void) | undefined;
  return {
    get: () => jumped,
    set(next: Position) {
      jumped = next;
      listener?.();
    },
    subscribe(next: () => void) {
      listener = next;
      return () => {
        listener = undefined;
      };
    },
  };
}

export function useOnScroll(BodyRef: ElementRef) {
  const closeAllOpenToggles = useCloseAllOpenToggles();
  const [scrolled, setScrolled] = useState(TOP);
  const [store] = useState(createScrollStore);
  const jumped = useScrollValue(store);
  const orderRef = useRef(0);
  // The position last passed on, by a jump or a scroll.
  const toldRef = useRef(0);
  const latestRef = useRef(0);
  const scheduledRef = useRef(false);
  const frameRef = useRef(0);

  useEffect(() => {
    const bodyRef = BodyRef.current;
    if (!bodyRef) {
      return;
    }

    bodyRef.addEventListener('scroll', onScroll, {
      passive: true,
    });

    onPickerScroll.set(bodyRef, () => {
      // Also what a scroll frame still pending will pass on.
      latestRef.current = bodyRef.scrollTop;
      tell(latestRef.current, store.set);
    });

    // A jump is followed by the browser's own scroll event at the same
    // position, which has nothing new to render.
    function tell(top: number, publish: (position: Position) => void) {
      if (top === toldRef.current) return;
      toldRef.current = top;
      publish({ top, order: ++orderRef.current });
    }

    // High-frequency geometry work coalesces to at most one scheduled
    // virtualization update per animation frame.
    // Toggle dismissal stays immediate: those setters bail out when
    // nothing is open, so unrelated regions never rerender for it.
    function onScroll() {
      latestRef.current = bodyRef?.scrollTop ?? 0;
      if (!scheduledRef.current) {
        scheduledRef.current = true;
        frameRef.current = requestAnimationFrame(() => {
          scheduledRef.current = false;
          tell(latestRef.current, setScrolled);
        });
      }
      closeAllOpenToggles();
    }

    return () => {
      bodyRef?.removeEventListener('scroll', onScroll);
      onPickerScroll.delete(bodyRef);
      cancelAnimationFrame(frameRef.current);
      scheduledRef.current = false;
    };
  }, [BodyRef, closeAllOpenToggles, store]);

  // Whichever was told last: the two are rendered at different priorities.
  return jumped.order > scrolled.order ? jumped.top : scrolled.top;
}
