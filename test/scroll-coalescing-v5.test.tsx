import { act, fireEvent, renderHook } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { onPickerScroll } from '../src/DomUtils/scrollTo';
import { useOnScroll } from '../src/hooks/useOnScroll';

const { closeAllOpenToggles } = vi.hoisted(() => ({
  closeAllOpenToggles: vi.fn(),
}));

vi.mock('../src/hooks/useCloseAllOpenToggles', () => ({
  useCloseAllOpenToggles: () => closeAllOpenToggles,
}));

describe('v5 scroll commit coalescing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('commits only the latest scroll position once per frame', () => {
    const scheduled: FrameRequestCallback[] = [];
    const raf = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback: FrameRequestCallback) => {
        scheduled.push(callback);
        return scheduled.length;
      });

    try {
      const scroller = document.createElement('div');
      const bodyRef = { current: scroller };
      const committedPositions: number[] = [];
      const { result, unmount } = renderHook(() => {
        const scrollTop = useOnScroll(bodyRef);
        React.useEffect(() => {
          committedPositions.push(scrollTop);
        }, [scrollTop]);
        return scrollTop;
      });
      expect(result.current).toBe(0);

      // Burst of 120 scroll events across one frame (synchronously, so no
      // frame can flush between them).
      for (let top = 1; top <= 120; top += 1) {
        scroller.scrollTop = top;
        fireEvent.scroll(scroller);
      }

      // Exactly one frame scheduled for the whole burst.
      expect(scheduled).toHaveLength(1);
      expect(result.current).toBe(0);
      expect(committedPositions).toEqual([0]);

      // Flushing applies the latest position, not an intermediate one.
      act(() => {
        scheduled[0](0);
      });
      expect(result.current).toBe(120);
      expect(committedPositions).toEqual([0, 120]);

      // A later burst schedules exactly one more frame.
      for (let top = 121; top <= 130; top += 1) {
        scroller.scrollTop = top;
        fireEvent.scroll(scroller);
      }
      expect(scheduled).toHaveLength(2);
      expect(result.current).toBe(120);
      act(() => {
        scheduled[1](16);
      });
      expect(result.current).toBe(130);
      expect(committedPositions).toEqual([0, 120, 130]);
      unmount();
    } finally {
      raf.mockRestore();
    }
  });

  it('cancels a pending frame and removes its scroll listener on unmount', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const scroller = document.createElement('div');
    const bodyRef = { current: scroller };
    const { unmount } = renderHook(() => useOnScroll(bodyRef));

    scroller.scrollTop = 120;
    fireEvent.scroll(scroller);
    expect(raf).toHaveBeenCalledTimes(1);
    unmount();
    expect(cancel).toHaveBeenCalledWith(42);

    fireEvent.scroll(scroller);
    expect(raf).toHaveBeenCalledTimes(1);
  });

  it('keeps its own scroll listener passive', () => {
    const scroller = document.createElement('div');
    const add = vi.spyOn(scroller, 'addEventListener');
    const { unmount } = renderHook(() => useOnScroll({ current: scroller }));

    expect(add).toHaveBeenCalledWith('scroll', expect.any(Function), {
      passive: true,
    });
    unmount();
  });

  // The browser paints right after an animation frame and its microtasks, so
  // the new position has to be rendered by then, not by a later task.
  it('renders a jump by the picker itself before the frame is painted', async () => {
    const scheduled: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
      scheduled.push(callback),
    );
    const scroller = document.createElement('div');
    const bodyRef = { current: scroller };
    const { result, unmount } = renderHook(() => useOnScroll(bodyRef));
    const global = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const actEnvironment = global.IS_REACT_ACT_ENVIRONMENT;
    global.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      scroller.scrollTop = 120;
      onPickerScroll.get(scroller)?.();
      scheduled.forEach((callback) => callback(0));
      await Promise.resolve();
      expect(result.current).toBe(120);
    } finally {
      global.IS_REACT_ACT_ENVIRONMENT = actEnvironment;
      unmount();
    }
  });

  it('keeps whichever came last, a jump or a scroll', () => {
    const scheduled: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
      scheduled.push(callback),
    );
    const scroller = document.createElement('div');
    const bodyRef = { current: scroller };
    const { result, unmount } = renderHook(() => useOnScroll(bodyRef));
    const jump = (top: number) =>
      act(() => {
        scroller.scrollTop = top;
        onPickerScroll.get(scroller)?.();
      });
    const scroll = (top: number) => {
      scroller.scrollTop = top;
      fireEvent.scroll(scroller);
      act(() => scheduled.splice(0).forEach((callback) => callback(0)));
    };

    jump(500);
    expect(result.current).toBe(500);
    scroll(120);
    expect(result.current).toBe(120);
    jump(500);
    expect(result.current).toBe(500);
    unmount();
  });

  it('renders only when the position moves, whoever reports it', () => {
    const scheduled: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
      scheduled.push(callback),
    );
    const scroller = document.createElement('div');
    const bodyRef = { current: scroller };
    let renders = 0;
    const { result, unmount } = renderHook(() => {
      renders += 1;
      return useOnScroll(bodyRef);
    });
    const jump = (...tops: number[]) =>
      act(() => {
        tops.forEach((top) => {
          scroller.scrollTop = top;
          onPickerScroll.get(scroller)?.();
        });
      });
    const scroll = (top: number) => {
      scroller.scrollTop = top;
      fireEvent.scroll(scroller);
      act(() => scheduled.splice(0).forEach((callback) => callback(0)));
    };

    scroll(120);
    // Two jumps in one frame: the second wins.
    jump(300, 500);
    expect(result.current).toBe(500);

    // The browser's own event for that jump.
    const afterJump = renders;
    scroll(500);
    expect(renders).toBe(afterJump);

    // A real scroll back to where the last scroll event had been.
    scroll(120);
    expect(result.current).toBe(120);
    jump(500);
    expect(result.current).toBe(500);
    unmount();
  });

  // A scroll event and a jump can share a frame, in either order. The frame
  // the scroll scheduled must not bring the older position back.
  it.each(['before', 'after'])(
    'keeps a jump made %s the pending scroll frame runs',
    (when) => {
      const scheduled: FrameRequestCallback[] = [];
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
        scheduled.push(callback),
      );
      const scroller = document.createElement('div');
      const bodyRef = { current: scroller };
      const { result, unmount } = renderHook(() => useOnScroll(bodyRef));
      const frame = () =>
        act(() => scheduled.splice(0).forEach((callback) => callback(0)));
      const jump = () =>
        act(() => {
          scroller.scrollTop = 3000;
          onPickerScroll.get(scroller)?.();
        });

      scroller.scrollTop = 100;
      fireEvent.scroll(scroller);
      if (when === 'before') {
        jump();
        frame();
      } else {
        frame();
        jump();
      }
      expect(result.current).toBe(3000);
      unmount();
    },
  );
});
