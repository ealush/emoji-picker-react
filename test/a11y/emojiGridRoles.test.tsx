import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiStyle, Props } from '../../src';
import { Categories } from '../../src/config/categoryConfig';
import { EmojiData } from '../../src/types/exposedTypes';

vi.mock('../../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

const minimalEmojiData: EmojiData = {
  categories: {
    [Categories.SMILEYS_PEOPLE]: {
      category: Categories.SMILEYS_PEOPLE,
      name: 'Smileys & People',
    },
    [Categories.ANIMALS_NATURE]: {
      category: Categories.ANIMALS_NATURE,
      name: 'Animals & Nature',
    },
  },
  emojis: {
    [Categories.SMILEYS_PEOPLE]: [
      { n: ['face', 'grinning face'], u: '1f600', a: '1' },
      {
        n: ['face', 'grinning face with big eyes'],
        u: '1f603',
        a: '0.6',
      },
    ],
    [Categories.ANIMALS_NATURE]: [{ n: ['cat'], u: '1f431', a: '0.6' }],
  },
};

const renderPicker = (props: Partial<Props> = {}) => {
  return render(
    <EmojiPicker
      emojiData={minimalEmojiData}
      categories={[Categories.SMILEYS_PEOPLE, Categories.ANIMALS_NATURE]}
      {...props}
    />,
  );
};

describe('emoji grid semantics (a11y)', () => {
  it('exposes the emoji list as a grid so screen readers enter focus mode', () => {
    // https://github.com/ealush/emoji-picker-react/issues/508
    // Without a composite-widget role, screen readers keep their
    // virtual-cursor keybindings and swallow arrow keys before they
    // reach the picker's keyboard handler.
    renderPicker();

    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('names every category group so its purpose is announced', () => {
    // https://github.com/ealush/emoji-picker-react/issues/512
    // Expected announcement: "Smileys and People ... grinning face button".
    renderPicker();

    const grid = screen.getByRole('grid');
    expect(
      within(grid).getByRole('rowgroup', { name: 'Smileys & People' }),
    ).toBeInTheDocument();
    expect(
      within(grid).getByRole('rowgroup', { name: 'Animals & Nature' }),
    ).toBeInTheDocument();
  });

  it('exposes emojis as gridcells of category rows (valid grid ownership)', () => {
    // A grid owns rowgroups -> rows -> gridcells. One row per emoji: a
    // category-sized row is named from every cell (issue #624). Emoji
    // buttons keep native activation but take the gridcell role; the
    // visual category title is aria-hidden (the rowgroup carries the name,
    // and a heading is not an allowed rowgroup child). The category
    // content box is presentational.
    const { container } = renderPicker();
    const grid = screen.getByRole('grid');
    const group = within(grid).getByRole('rowgroup', {
      name: 'Smileys & People',
    });
    const rows = within(group).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(
      within(rows[0]).getByRole('gridcell', { name: 'grinning face' }).tagName,
    ).toBe('BUTTON');
    for (const label of Array.from(
      container.querySelectorAll('[data-epr-part="category-label"]'),
    )) {
      expect(label.getAttribute('aria-hidden')).toBe('true');
    }
    for (const content of Array.from(
      container.querySelectorAll('[data-epr-part="category-content"]'),
    )) {
      // The layout box is not a row. Each emoji owns one row, so a
      // category never exposes a name built from every cell.
      expect(content.getAttribute('role')).toBe('none');
    }
  });

  it('announces only the focused emoji when arrow keys move through the grid', () => {
    // https://github.com/ealush/emoji-picker-react/issues/624
    // The category content box was one role="row" around every visible
    // emoji. Chromium and WebKit name that row from its contents, so the
    // name is every cell's label. VoiceOver reads the row name when focus
    // moves, which speaks emojis outside the focused cell. Each emoji is
    // its own row, and the glyph is hidden so the cell has one name.
    renderPicker();

    const grinning = screen.getByRole('gridcell', { name: 'grinning face' });
    const bigEyes = screen.getByRole('gridcell', {
      name: 'grinning face with big eyes',
    });
    grinning.focus();
    fireEvent.keyDown(grinning, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(bigEyes);
    expect(bigEyes).toHaveAccessibleName('grinning face with big eyes');

    const row = bigEyes.closest('[role="row"]');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getAllByRole('gridcell')).toEqual([
      bigEyes,
    ]);
    expect(
      within(row as HTMLElement).queryByRole('gridcell', {
        name: 'grinning face',
      }),
    ).toBeNull();
    expect(bigEyes.querySelector('.epr-emoji-native')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(
      bigEyes
        .closest('[data-epr-part="category-content"]')
        ?.getAttribute('role'),
    ).toBe('none');
  });

  it('hides image glyphs so a focused cell does not expose a second name', () => {
    renderPicker({ emojiStyle: EmojiStyle.APPLE });

    const cell = screen.getByRole('gridcell', { name: 'grinning face' });
    const image = cell.querySelector('img');
    expect(image).not.toBeNull();
    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveAttribute('aria-hidden', 'true');
    expect(within(cell).queryByRole('img')).toBeNull();

    const row = cell.closest('[role="row"]');
    expect(within(row as HTMLElement).getAllByRole('gridcell')).toEqual([cell]);
  });
});
