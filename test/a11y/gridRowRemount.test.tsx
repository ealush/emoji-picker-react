// A cell that changes visual row is remounted: everything that held its DOM
// node has to follow it (independent review of #624).
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker, { Categories, EmojiData, Props } from '../../src';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

// Eight emojis; the third has skin tones.
const data: EmojiData = {
  categories: {
    [Categories.SMILEYS_PEOPLE]: {
      category: Categories.SMILEYS_PEOPLE,
      name: 'Faces',
    },
    [Categories.ANIMALS_NATURE]: {
      category: Categories.ANIMALS_NATURE,
      name: 'Animals',
    },
  },
  emojis: {
    [Categories.SMILEYS_PEOPLE]: Array.from({ length: 8 }, (_, index) => ({
      n: [`emoji ${index}`],
      u: index === 5 ? '1f44b' : (0x1f600 + index).toString(16),
      a: '1',
      ...(index === 5 && { v: ['1f44b-1f3fb', '1f44b-1f3fc'] }),
    })),
    [Categories.ANIMALS_NATURE]: [{ n: ['emoji cat'], u: '1f431', a: '1' }],
  },
};

// jsdom has no layout: a 240px-wide list of 40px cells is six columns.
// Another document's elements have their own window's prototypes.
function mockGridGeometry(view: typeof globalThis = window) {
  const { HTMLElement, Element } = view;
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(240);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const element = this as HTMLElement;
      const viewport = element.getAttribute('data-epr-part') === 'viewport';
      const top = viewport ? 0 : 40 + (parseFloat(element.style.top) || 0);
      const height = viewport ? 400 : 40;
      return {
        top,
        height,
        bottom: top + height,
        left: 0,
        right: 240,
      } as DOMRect;
    },
  );
}

const picker = (props: Partial<Props> = {}) => (
  <EmojiPicker
    emojiData={data}
    categories={[Categories.SMILEYS_PEOPLE, Categories.ANIMALS_NATURE]}
    {...props}
  />
);
const cell = (name: string) => screen.getByRole('gridcell', { name });
const frame = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

describe('what follows a cell into another row', () => {
  it.each(['browsing', 'searching'])(
    'keeps the keepSearchFocus highlight while %s',
    async (mode) => {
      mockGridGeometry();
      const onEmojiClick = vi.fn();
      const { rerender } = render(
        picker({ keepSearchFocus: true, onEmojiClick }),
      );
      const input = document.querySelector('input')!;
      act(() => input.focus());
      if (mode === 'searching')
        fireEvent.change(input, { target: { value: 'emoji' } });
      // The highlight engine loads on demand, the filter is debounced.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      // Down starts at the first cell, then five to the right: index 5.
      for (let i = 0; i < 6; i += 1) {
        fireEvent.keyDown(input, { key: i ? 'ArrowRight' : 'ArrowDown' });
        await frame();
      }
      const highlighted = () =>
        document.querySelector('[data-epr-highlighted]');
      expect(highlighted()).toHaveAttribute('aria-label', 'emoji 5');

      // Four columns move index 5 to the second row.
      rerender(picker({ keepSearchFocus: true, onEmojiClick, columns: 4 }));
      await frame();

      expect(highlighted()).toBe(cell('emoji 5'));
      expect(input.getAttribute('aria-activedescendant')).toBe(
        cell('emoji 5').id,
      );
      fireEvent.keyDown(input, { key: 'Enter' });
      await frame();
      expect(onEmojiClick.mock.calls.at(-1)![0].unified).toBe('1f44b');
    },
  );

  it('returns focus from the tone menu to the emoji', async () => {
    mockGridGeometry();
    const { rerender } = render(picker());
    act(() => cell('emoji 5').focus());
    fireEvent.keyDown(cell('emoji 5'), { key: ' ' });
    await frame();
    expect(document.activeElement?.closest('[data-epr-part]')).not.toBe(
      cell('emoji 5'),
    );
    rerender(picker({ columns: 4 }));
    await frame();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await frame();
    expect(document.activeElement).toBe(cell('emoji 5'));
  });

  it('keeps focus when the picker is in another document', () => {
    mockGridGeometry();
    const frameElement = document.body.appendChild(
      document.createElement('iframe'),
    );
    const owner = frameElement.contentDocument!;
    mockGridGeometry(owner.defaultView!);
    const container = owner.body.appendChild(owner.createElement('div'));
    const { rerender, unmount } = render(picker(), {
      container,
      baseElement: owner.body,
    });
    const five = () =>
      within(owner.body).getByRole('gridcell', { name: 'emoji 5' });
    act(() => five().focus());
    const before = five();
    // Browsers report the frame as the outer document's focus throughout;
    // jsdom reports its body.
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(frameElement);
    rerender(picker({ columns: 4 }));
    // The row moved: this is a new node, and focus is on it.
    expect(five()).not.toBe(before);
    expect(owner.activeElement).toBe(five());
    unmount();
    frameElement.remove();
  });

  // Removing a focused node sends focusout with no next target in Chromium,
  // which a popover reads as focus leaving it.
  it('hands focus over inside the picker when the focused cell moves', () => {
    mockGridGeometry();
    const { container, rerender } = render(picker());
    act(() => cell('emoji 5').focus());
    const left: (EventTarget | null)[] = [];
    container.addEventListener('focusout', (event) =>
      left.push(event.relatedTarget),
    );

    rerender(picker({ columns: 4 }));

    expect(left.length).toBeGreaterThan(0);
    for (const target of left)
      expect(container.contains(target as Node)).toBe(true);
    expect(document.activeElement).toBe(cell('emoji 5'));
    expect(document.querySelector('[tabindex="-1"]:not(button)')).toBeNull();
  });

  it('leaves focus alone when the focused cell keeps its row', () => {
    mockGridGeometry();
    const { container, rerender } = render(picker());
    act(() => cell('emoji 2').focus());
    const left = vi.fn();
    container.addEventListener('focusout', left);
    rerender(picker({ columns: 4 }));
    expect(left).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(cell('emoji 2'));
  });

  it('does not scroll while restoring focus', () => {
    mockGridGeometry();
    const { rerender } = render(picker());
    act(() => cell('emoji 5').focus());
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    rerender(picker({ columns: 4 }));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('keeps the other cells of a row mounted when its first one goes', () => {
    mockGridGeometry();
    const { rerender } = render(picker());
    const third = cell('emoji 2');
    rerender(picker({ hiddenEmojis: ['1f600'] }));
    expect(cell('emoji 2')).toBe(third);
  });
});

describe('row numbers', () => {
  const numbers = () =>
    screen
      .getAllByRole('row')
      .map((row) => Number(row.getAttribute('aria-rowindex')));

  // --epr-emoji-size is a documented setting: a media query can change it
  // after the size was first measured.
  it('stay right after the emoji size changes', async () => {
    mockGridGeometry();
    const { rerender } = render(picker());
    await frame();
    expect(numbers()).toEqual([1, 2, 3]);

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60);
    rerender(picker({ columns: 3 }));
    await frame();

    // Eight faces in three columns, then one animal.
    expect(numbers()).toEqual([1, 2, 3, 4]);
  });

  it('count through categories, filtering and recents', async () => {
    mockGridGeometry();
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify([{ unified: '1f600', original: '1f600', count: 1 }]),
    );
    const all = [
      Categories.SUGGESTED,
      Categories.SMILEYS_PEOPLE,
      Categories.ANIMALS_NATURE,
    ];
    const { rerender } = render(picker({ categories: all }));
    await frame();
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '-1');
    // Recents 1 row, eight faces 2 rows, one animal.
    expect(numbers()).toEqual([1, 2, 3, 4]);

    rerender(picker({ categories: [Categories.ANIMALS_NATURE] }));
    await frame();
    expect(numbers()).toEqual([1]);

    rerender(picker({ categories: all, columns: 4 }));
    await frame();
    expect(numbers()).toEqual([1, 2, 3, 4]);

    fireEvent.change(document.querySelector('input')!, {
      target: { value: 'emoji' },
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    // Nine results in four columns.
    expect(numbers()).toEqual([1, 2, 3]);
  });
});

describe('a focused cell that does not simply move', () => {
  // Codex review of #664.
  it('gives focus to another cell when it is hidden', () => {
    mockGridGeometry();
    const { rerender } = render(picker({ columns: 4 }));
    act(() => cell('emoji 5').focus());

    rerender(picker({ columns: 4, hiddenEmojis: ['1f44b'] }));

    expect(document.activeElement).toBe(cell('emoji 6'));
    expect(document.querySelector('[tabindex="-1"]:not(button)')).toBeNull();
  });

  it('is left alone when rows above it are not mounted', async () => {
    mockGridGeometry();
    const many: EmojiData = {
      categories: data.categories,
      emojis: {
        [Categories.SMILEYS_PEOPLE]: Array.from(
          { length: 300 },
          (_, index) => ({
            n: [`face ${index}`],
            u: (0x1f300 + index).toString(16),
            a: '1',
          }),
        ),
      },
    };
    const props = {
      emojiData: many,
      categories: [Categories.SMILEYS_PEOPLE],
      columns: 6,
    };
    const { container, rerender } = render(picker(props));
    await frame();
    const viewport = document.querySelector<HTMLElement>(
      '[data-epr-part="viewport"]',
    )!;
    viewport.scrollTop = 1200;
    fireEvent.scroll(viewport);
    await frame();
    await frame();
    // The leading rows are gone.
    expect(screen.queryByRole('gridcell', { name: 'face 0' })).toBeNull();
    act(() => cell('face 190').focus());
    const left = vi.fn();
    container.addEventListener('focusout', left);

    rerender(picker({ ...props, hiddenEmojis: ['1f42b'] })); // face 299

    expect(left).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(cell('face 190'));
  });
});
