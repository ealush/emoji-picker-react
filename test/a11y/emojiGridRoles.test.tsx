import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiRenderProps, EmojiStyle, Props } from '../../src';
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

afterEach(() => vi.restoreAllMocks());

// Eight emojis: two visual rows at six columns.
const eightEmojiData: EmojiData = {
  categories: {
    [Categories.SMILEYS_PEOPLE]: {
      category: Categories.SMILEYS_PEOPLE,
      name: 'Smileys & People',
    },
  },
  emojis: {
    [Categories.SMILEYS_PEOPLE]: Array.from({ length: 8 }, (_, index) => ({
      n: [`emoji ${index}`],
      u: (0x1f600 + index).toString(16),
      a: '1',
    })),
  },
};

// jsdom has no layout: a 240px-wide list of 40px cells is six columns.
function mockGridGeometry() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(240);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40);
}

function rowNames(group: HTMLElement): string[][] {
  return within(group)
    .getAllByRole('row')
    .map((row) =>
      within(row)
        .getAllByRole('gridcell')
        .map((cell) => cell.getAttribute('aria-label') ?? ''),
    );
}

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
    // A grid owns rowgroups -> rows -> gridcells. Emoji buttons keep native
    // activation but take the gridcell role; the visual category title is
    // aria-hidden (the rowgroup carries the name, and a heading is not an
    // allowed rowgroup child); a row with no rendered cells is
    // presentational.
    const { container } = renderPicker();
    const grid = screen.getByRole('grid');
    const group = within(grid).getByRole('rowgroup', {
      name: 'Smileys & People',
    });
    const row = within(group).getByRole('row');
    expect(
      within(row).getByRole('gridcell', { name: 'grinning face' }).tagName,
    ).toBe('BUTTON');
    for (const label of Array.from(
      container.querySelectorAll('[data-epr-part="category-label"]'),
    )) {
      expect(label.getAttribute('aria-hidden')).toBe('true');
    }
    for (const content of Array.from(
      container.querySelectorAll('[data-epr-part="category-content"]'),
    )) {
      expect(content.getAttribute('role')).toBeNull();
    }
  });

  it('exposes one row per visual row once measured', () => {
    // https://github.com/ealush/emoji-picker-react/issues/624
    // VoiceOver announces the focused cell's whole row: a category-wide
    // row read every emoji in the category.
    mockGridGeometry();
    const { container } = render(
      <EmojiPicker
        emojiData={eightEmojiData}
        categories={[Categories.SMILEYS_PEOPLE]}
      />,
    );
    const group = within(screen.getByRole('grid')).getByRole('rowgroup', {
      name: 'Smileys & People',
    });

    expect(rowNames(group)).toEqual([
      ['emoji 0', 'emoji 1', 'emoji 2', 'emoji 3', 'emoji 4', 'emoji 5'],
      ['emoji 6', 'emoji 7'],
    ]);
    const content = container.querySelector(
      '[data-epr-part="category-content"]',
    )!;
    expect(content.getAttribute('role')).toBeNull();
    // Unlabelled rows are named from their cells, so VoiceOver reads other
    // emojis. A word joiner names each row without saying anything.
    for (const row of within(group).getAllByRole('row')) {
      expect(row.getAttribute('aria-label')).toBe('\u2060');
    }
    // Rows are unpositioned: cells keep the category content as their
    // containing block and their measured coordinates.
    const cell = screen.getByRole('gridcell', { name: 'emoji 7' });
    expect(cell.style.top).toBe('40px');
    expect(cell.parentElement?.style.position).toBe('static');
  });

  it('keeps focus on an emoji that moves to another row', () => {
    mockGridGeometry();
    const { rerender } = render(
      <EmojiPicker
        emojiData={eightEmojiData}
        categories={[Categories.SMILEYS_PEOPLE]}
      />,
    );
    act(() => screen.getByRole('gridcell', { name: 'emoji 5' }).focus());

    // Four columns move emoji 5 from the first row to the second.
    rerender(
      <EmojiPicker
        emojiData={eightEmojiData}
        categories={[Categories.SMILEYS_PEOPLE]}
        columns={4}
      />,
    );

    const group = within(screen.getByRole('grid')).getByRole('rowgroup');
    expect(rowNames(group)[1]).toContain('emoji 5');
    expect(document.activeElement).toBe(
      screen.getByRole('gridcell', { name: 'emoji 5' }),
    );
  });

  it('never leaves a row to be named from its cells', () => {
    // Unmeasured cells share one row.
    const { container } = renderPicker();
    for (const content of Array.from(
      container.querySelectorAll('[data-epr-part="category-content"]'),
    )) {
      const cells = content.querySelectorAll('[role="gridcell"]');
      const rows = content.querySelectorAll('[role="row"]');
      expect(rows).toHaveLength(cells.length ? 1 : 0);
      rows.forEach((row) =>
        expect(row.getAttribute('aria-label')).toBe('\u2060'),
      );
    }
    expect(container.querySelector('[role="row"]')).not.toBeNull();
  });

  it('renders no rows for empty and hidden categories', async () => {
    const { container } = renderPicker();
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'no such emoji' },
    });
    await waitFor(() =>
      expect(container.querySelectorAll('[role="row"]')).toHaveLength(0),
    );
  });

  it('keeps custom list components inside the rows', () => {
    mockGridGeometry();
    renderPicker({
      emojiData: eightEmojiData,
      components: {
        Emoji: ({ emoji: _emoji, ...props }) => <button {...props} />,
      },
    });
    const group = within(screen.getByRole('grid')).getByRole('rowgroup');
    expect(rowNames(group).map((row) => row.length)).toEqual([6, 2]);
  });

  it('keeps focus on a moved emoji in Strict Mode', () => {
    mockGridGeometry();
    const picker = (columns: number) => (
      <React.StrictMode>
        <EmojiPicker
          emojiData={eightEmojiData}
          categories={[Categories.SMILEYS_PEOPLE]}
          columns={columns}
        />
      </React.StrictMode>
    );
    const { rerender } = render(picker(6));
    act(() => screen.getByRole('gridcell', { name: 'emoji 5' }).focus());
    rerender(picker(4));
    expect(document.activeElement).toBe(
      screen.getByRole('gridcell', { name: 'emoji 5' }),
    );
  });

  it('never takes focus back once it has moved elsewhere', () => {
    // Focus leaves the grid after the category rendered, before its effect:
    // what a concurrent render that yields can see.
    mockGridGeometry();
    let leave = false;
    function Cell({ emoji: _emoji, ...props }: EmojiRenderProps) {
      React.useLayoutEffect(() => {
        if (leave) document.getElementById('outside')!.focus();
      }, []);
      return <button {...props} />;
    }
    const picker = (columns: number) => (
      <>
        <button id="outside">outside</button>
        <EmojiPicker
          emojiData={eightEmojiData}
          categories={[Categories.SMILEYS_PEOPLE]}
          components={components}
          columns={columns}
        />
      </>
    );
    const components = { Emoji: Cell };
    const { rerender } = render(picker(6));
    act(() => screen.getByRole('gridcell', { name: 'emoji 5' }).focus());
    leave = true;
    rerender(picker(4));
    expect(document.activeElement).toBe(screen.getByText('outside'));
  });
});
