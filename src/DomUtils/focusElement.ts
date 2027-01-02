import { NullableElement } from './selectors';

export function focusElement(
  element: NullableElement,
  shouldFocus?: () => boolean,
) {
  if (!element) {
    return;
  }

  requestAnimationFrame(() => {
    // Rechecked here rather than at call time: focus may have moved in the
    // meantime (e.g. hover scheduled focus, then the user tabbed out).
    if (shouldFocus && !shouldFocus()) {
      return;
    }
    element.focus();
  });
}

export function focusPrevElementSibling(element: NullableElement) {
  focusElement(element?.previousElementSibling as NullableElement);
}

export function focusNextElementSibling(element: NullableElement) {
  focusElement(element?.nextElementSibling as NullableElement);
}

export function focusFirstElementChild(element: NullableElement) {
  focusElement(element?.firstElementChild as NullableElement);
}
