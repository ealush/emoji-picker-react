import { useEffect, useRef, useState } from 'react';

export function useDebouncedState<T>(
  initialValue: T,
  delay: number = 0,
): [T, (value: T, wait?: number) => Promise<T>] {
  const [state, setState] = useState<T>(initialValue);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A pending trailing edge must never fire after unmount (React warns
  // about the post-unmount setState and the work is wasted).
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    },
    [],
  );

  function debouncedSetState(value: T, wait: number = delay) {
    return new Promise<T>((resolve) => {
      if (timer.current) {
        clearTimeout(timer.current);
      }

      timer.current = setTimeout(() => {
        setState(value);
        resolve(value);
      }, wait);
    });
  }

  return [state, debouncedSetState];
}
