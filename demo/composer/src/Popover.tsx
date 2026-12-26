import * as React from 'react';

/**
 * A button and the dialog it opens. Escape (after the picker has had its
 * turn) and outside clicks close it; `close(true)` returns focus.
 */
export function Popover({
  label,
  button,
  children,
  onClosed,
}: {
  label: string;
  button: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  /** Where focus goes afterwards; defaults to the button. */
  onClosed?: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const wrapper = React.useRef<HTMLSpanElement>(null);
  const close = (restore = true) => {
    setOpen(false);
    if (!restore) return;
    requestAnimationFrame(() => {
      // Hand focus back only if the user has not taken it elsewhere.
      const active = document.activeElement;
      if (active !== document.body && !wrapper.current?.contains(active))
        return;
      if (onClosed) onClosed();
      else trigger.current?.focus();
    });
  };

  const popup = React.useRef<HTMLDivElement>(null);
  // Above the button if it fits under the app header, else below, else as
  // low as it fits; never past a viewport edge. Re-placed when the reaction
  // bar grows into the picker. Phones use a bottom sheet (styles.css).
  React.useLayoutEffect(() => {
    const node = popup.current;
    if (!open || !node) return;
    const place = () => {
      // The sheet shrinks the app: keep the message being reacted to in view.
      if (matchMedia('(max-width: 520px)').matches) {
        // Coordinates from a wider window would override the sheet.
        node.style.top = node.style.left = '';
        trigger.current!.closest('.message')?.scrollIntoView({ block: 'end' });
        return;
      }
      const button = trigger.current!.getBoundingClientRect();
      const top = document.querySelector('header')!.offsetHeight + 8;
      const { offsetWidth: width, offsetHeight: height } = node;
      const above = button.top - 6 - height;
      const rtl = document.documentElement.dir === 'rtl';
      const left = rtl ? button.right - width : button.left;
      const below = Math.min(
        Math.max(top, button.bottom + 6),
        innerHeight - 8 - height,
      );
      node.style.top = `${above >= top ? above : Math.max(8, below)}px`;
      node.style.left = `${Math.max(8, Math.min(left, innerWidth - 8 - width))}px`;
    };
    const observer = new ResizeObserver(place);
    observer.observe(node);
    place();
    window.addEventListener('resize', place);
    // Follow the button when the messages scroll under it. Not the picker's
    // own scrolling, and not on phones, where the sheet does not move.
    const scrolled = (event: Event) => {
      if (node.contains(event.target as Node)) return;
      if (!matchMedia('(max-width: 520px)').matches) place();
    };
    document.addEventListener('scroll', scrolled, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', scrolled, true);
    };
  }, [open]);

  // The full picker focuses its search; the reaction bar needs the same.
  React.useEffect(() => {
    if (!open) return;
    popup.current
      ?.querySelector<HTMLElement>('[data-epr-part="reaction"] button')
      ?.focus();
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return (
    <span
      ref={wrapper}
      className="popover-anchor"
      onBlur={(event) => {
        // Tabbed away. A null target is a click on something unfocusable.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open && !event.defaultPrevented) {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="tool"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {button}
      </button>
      {open && (
        <div ref={popup} role="dialog" aria-label={label} className="popover">
          {children(() => close())}
        </div>
      )}
    </span>
  );
}
