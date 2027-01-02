// Focusing a sibling or child that is not there does nothing.
import { describe, expect, it, vi } from 'vitest';

import {
  focusElement,
  focusFirstElementChild,
  focusNextElementSibling,
  focusPrevElementSibling,
} from '../src/DomUtils/focusElement';

describe('focus helpers with nothing to focus', () => {
  it.each([
    ['focusElement', focusElement],
    ['focusPrevElementSibling', focusPrevElementSibling],
    ['focusNextElementSibling', focusNextElementSibling],
    ['focusFirstElementChild', focusFirstElementChild],
  ])('%s takes no element, and one without neighbours', (_name, focus) => {
    const frame = vi.spyOn(window, 'requestAnimationFrame');
    expect(() => focus(null)).not.toThrow();
    if (focus !== focusElement) focus(document.createElement('div'));
    expect(frame).not.toHaveBeenCalled();
    frame.mockRestore();
  });
});
