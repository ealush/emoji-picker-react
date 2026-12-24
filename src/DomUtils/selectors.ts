import { unifiedWithoutSkinTone } from '../dataUtils/emojiSelectors';

import { ClassNames } from './classNames';
import { firstVisibleElementInContainer } from './elementPositionInRow';

export type NullableElement = HTMLElement | null;

export const EmojiButtonSelector = `button.${ClassNames.emoji}`;
export const VisibleEmojiSelector = `${EmojiButtonSelector}.${ClassNames.visible}:not(.${ClassNames.hidden})`;

export function buttonFromTarget(
  emojiElement: NullableElement,
): HTMLButtonElement | null {
  return emojiElement?.closest(EmojiButtonSelector) ?? null;
}

export function isEmojiButton(element: NullableElement): boolean {
  if (!element) {
    return false;
  }

  return element.matches(EmojiButtonSelector);
}

// Any element inside an emoji button counts: custom List cells may nest
// their content arbitrarily deep.
export function isEmojiElement(element: NullableElement): boolean {
  return buttonFromTarget(element) !== null;
}

export function categoryLabelFromCategory(
  category: NullableElement,
): NullableElement {
  return category?.querySelector(`.${ClassNames.label}`) ?? null;
}

export function closestCategoryLabel(
  element: NullableElement,
): NullableElement {
  const category = closestCategory(element);
  return categoryLabelFromCategory(category);
}

export function elementHeight(element: NullableElement): number {
  return element?.clientHeight ?? 0;
}

/** Layout size including host button borders (unaffected by transforms). */
export function elementBorderBoxHeight(element: NullableElement): number {
  return element?.offsetHeight || element?.clientHeight || 0;
}

export function emojiTrueOffsetTop(element: NullableElement): number {
  if (!element) {
    return 0;
  }

  const button = buttonFromTarget(element);
  const category = closestCategory(button);

  // compensate for the label height
  const labelHeight = categoryLabelHeight(category);

  return elementOffsetTop(button) + elementOffsetTop(category) + labelHeight;
}

export function categoryLabelHeight(category: NullableElement): number {
  if (!category) {
    return 0;
  }

  const categoryWithoutLabel = category.querySelector(
    `.${ClassNames.categoryContent}`,
  );

  return (
    (category?.clientHeight ?? 0) - (categoryWithoutLabel?.clientHeight ?? 0)
  );
}

export function isEmojiBehindLabel(emoji: NullableElement): boolean {
  if (!emoji) {
    return false;
  }

  return (
    emojiDistanceFromScrollTop(emoji) <
    categoryLabelHeight(closestCategory(emoji))
  );
}

export function queryScrollBody(root: NullableElement): NullableElement {
  if (!root) return null;

  return root.matches(`.${ClassNames.scrollBody}`)
    ? root
    : root.querySelector(`.${ClassNames.scrollBody}`);
}

export function emojiDistanceFromScrollTop(emoji: NullableElement): number {
  if (!emoji) {
    return 0;
  }

  return emojiTrueOffsetTop(emoji) - (closestScrollBody(emoji)?.scrollTop ?? 0);
}

export function closestScrollBody(element: NullableElement): NullableElement {
  if (!element) {
    return null;
  }

  return element.closest(`.${ClassNames.scrollBody}`) ?? null;
}

export function emojiTruOffsetLeft(element: NullableElement): number {
  const button = buttonFromTarget(element);
  const category = closestCategory(button);

  return elementOffsetLeft(button) + elementOffsetLeft(category);
}

function elementOffsetTop(element: NullableElement): number {
  return element?.offsetTop ?? 0;
}

function elementOffsetLeft(element: NullableElement): number {
  return element?.offsetLeft ?? 0;
}

export function unifiedFromEmojiElement(emoji: NullableElement): string | null {
  return elementDataSetKey(buttonFromTarget(emoji), 'eprUnified') ?? null;
}

export function originalUnifiedFromEmojiElement(
  emoji: NullableElement,
): string | null {
  const unified = unifiedFromEmojiElement(emoji);

  if (unified) {
    return unifiedWithoutSkinTone(unified);
  }
  return null;
}

export function allUnifiedFromEmojiElement(emoji: NullableElement): {
  unified: string | null;
  originalUnified: string | null;
} {
  if (!emoji) {
    return {
      unified: null,
      originalUnified: null,
    };
  }

  return {
    unified: unifiedFromEmojiElement(emoji),
    originalUnified: originalUnifiedFromEmojiElement(emoji),
  };
}

function elementDataSetKey(
  element: NullableElement,
  key: string,
): string | null {
  return elementDataSet(element)[key] ?? null;
}

function elementDataSet(element: NullableElement): DOMStringMap {
  return element?.dataset ?? {};
}

export function isVisibleEmoji(element: HTMLElement) {
  return element.classList.contains(ClassNames.visible);
}

export function isHidden(element: NullableElement) {
  if (!element) return true;

  return element.classList.contains(ClassNames.hidden);
}

export function allVisibleEmojis(parent: NullableElement) {
  if (!parent) {
    return [];
  }

  return Array.from(
    parent.querySelectorAll(VisibleEmojiSelector),
  ) as HTMLElement[];
}

export function firstVisibleEmoji(parent: NullableElement) {
  if (!parent) {
    return null;
  }

  const allEmojis = allVisibleEmojis(parent);

  return firstVisibleElementInContainer(parent, allEmojis, 0.1);
}

export function adjacentCategory(
  element: NullableElement,
  direction: number,
): NullableElement {
  const sibling =
    direction > 0 ? 'nextElementSibling' : 'previousElementSibling';
  let category = closestCategory(element)?.[sibling] as NullableElement;
  while (category && isHidden(category))
    category = category[sibling] as NullableElement;
  return category ?? null;
}

export function closestCategory(element: NullableElement) {
  if (!element) {
    return null;
  }
  return element.closest(`.${ClassNames.category}`) as HTMLElement;
}

export function closestCategoryContent(element: NullableElement) {
  if (!element) {
    return null;
  }
  return element.closest(`.${ClassNames.categoryContent}`) as HTMLElement;
}

// A cell that moved to another visual row was remounted: the node now showing
// its emoji, looked up in the category the old one belonged to.
export function currentCell(
  category: Element | null,
  cell: HTMLElement,
): HTMLElement | undefined {
  return cell.isConnected
    ? cell
    : Array.from(category?.querySelectorAll('button') ?? []).find(
        (each) => each.dataset.eprUnified === cell.dataset.eprUnified,
      );
}
