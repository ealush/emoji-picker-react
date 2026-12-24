import { useEffect, useRef, useState } from 'react';

/**
 * Mounts its children shortly before they scroll into view. The page shows
 * several live pickers; only the ones a visitor reaches should cost anything.
 * `minHeight` holds the space, so nothing moves when they arrive.
 */
export function WhenVisible({
  children,
  className,
  minHeight,
  rootMargin = '300px',
}: {
  children: React.ReactNode;
  className?: string;
  /** Omit when `className` reserves the height. */
  minHeight?: number;
  /** How far ahead of the screen to mount. */
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (visible || !ref.current) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setVisible(true),
      { rootMargin },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible, rootMargin]);
  return (
    <div ref={ref} className={className} style={{ minHeight }}>
      {visible && children}
    </div>
  );
}
