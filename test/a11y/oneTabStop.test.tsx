import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../../src';
import * as Picker from '../../src/primitives';

vi.mock('../../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

// jsdom has no layout: the test says which cell is first in view.
const inView = vi.hoisted(() => ({ index: 0 }));
vi.mock('../../src/DomUtils/elementPositionInRow', async (original) => ({
  ...(await original<object>()),
  firstVisibleElementInContainer: (_: unknown, cells: HTMLElement[]) =>
    cells[inView.index],
}));

afterEach(() => {
  inView.index = 0;
  window.localStorage.clear();
});

const data: Picker.EmojiData = {
  categories: {
    smileys_people: {
      category: Picker.Categories.SMILEYS_PEOPLE,
      name: 'Faces',
    },
  },
  emojis: {
    smileys_people: [
      { u: '1f600', n: ['grinning face'], a: '1' },
      { u: '1f601', n: ['beaming face'], a: '1' },
    ],
  },
};
const categories = [Picker.Categories.SMILEYS_PEOPLE];

const pickers = {
  'default picker': <EmojiPicker emojiData={data} categories={categories} />,
  'primitives with a custom cell': (
    <Picker.Root emojiData={data} categories={categories}>
      <Picker.Search />
      <Picker.Viewport>
        <Picker.List
          components={{
            Emoji: ({ emoji: _emoji, ...props }) => <button {...props} />,
          }}
        />
      </Picker.Viewport>
    </Picker.Root>
  ),
};

const cell = (name: string) => screen.getByRole('gridcell', { name });

describe.each(Object.entries(pickers))(
  'the emoji grid is one Tab stop: %s',
  (_, picker) => {
    const renderBetween = () =>
      render(
        <>
          <button>before</button>
          {picker}
          <button>after</button>
        </>,
      );

    async function tabIntoGrid(user: ReturnType<typeof userEvent.setup>) {
      for (let i = 0; i < 12; i += 1) {
        await user.tab();
        if (document.activeElement?.getAttribute('role') === 'gridcell') return;
      }
      throw new Error('Tab never reached the grid');
    }

    it('leaves with one Tab and returns to the last cell', async () => {
      const user = userEvent.setup();
      renderBetween();
      await tabIntoGrid(user);
      expect(document.activeElement).toBe(cell('grinning face'));

      act(() => cell('beaming face').focus());
      await user.tab();
      expect(document.activeElement?.closest('[role="grid"]')).toBeNull();

      await user.tab({ shift: true });
      expect(document.activeElement).toBe(cell('beaming face'));
      // And out the other way, not back onto the list.
      await user.tab({ shift: true });
      expect(document.activeElement?.closest('[role="grid"]')).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
    });

    it('has exactly one cell in the Tab order, following focus', async () => {
      renderBetween();
      const stops = () =>
        screen
          .getAllByRole('gridcell')
          .filter((each) => each.getAttribute('tabindex') !== '-1');
      await vi.waitFor(() => expect(stops()).toEqual([cell('grinning face')]));
      act(() => cell('beaming face').focus());
      expect(stops()).toEqual([cell('beaming face')]);
    });

    it('moves the stop to a visible cell once the last one is gone', async () => {
      const user = userEvent.setup();
      renderBetween();
      act(() => cell('beaming face').focus());
      fireEvent.change(document.querySelector('input')!, {
        target: { value: 'grinning' },
      });
      await vi.waitFor(() =>
        expect(
          screen.queryByRole('gridcell', { name: 'beaming face' }),
        ).toBeNull(),
      );
      await vi.waitFor(() =>
        expect(cell('grinning face')).toHaveAttribute('tabindex', '0'),
      );
      act(() => screen.getByText('before').focus());
      await tabIntoGrid(user);
      expect(document.activeElement).toBe(cell('grinning face'));
      await user.tab();
      expect(document.activeElement?.closest('[role="grid"]')).toBeNull();
    });
  },
);

it('keeps one stop across a dataset swap and closing and reopening', async () => {
  const other: Picker.EmojiData = {
    ...data,
    emojis: { smileys_people: [{ u: '1f602', n: ['joy'], a: '1' }] },
  };
  const picker = (emojiData: Picker.EmojiData, open: boolean) => (
    <EmojiPicker emojiData={emojiData} categories={categories} open={open} />
  );
  const { rerender } = render(picker(data, false));
  const onlyStop = async (name: string) =>
    vi.waitFor(() =>
      expect(
        screen
          .getAllByRole('gridcell')
          .filter((each) => each.getAttribute('tabindex') === '0'),
      ).toEqual([cell(name)]),
    );
  rerender(picker(data, true));
  await onlyStop('grinning face');
  rerender(picker(other, true));
  await onlyStop('joy');
  rerender(picker(other, false));
  rerender(picker(other, true));
  await onlyStop('joy');
});

// The first prototype forwarded focus from a focusable list, and left an
// empty grid as a silent stop.
it('never makes the list or an empty grid a stop', async () => {
  const user = userEvent.setup();
  render(
    <>
      {pickers['default picker']}
      <button>after</button>
    </>,
  );
  expect(screen.getByRole('grid')).not.toHaveAttribute('tabindex');
  fireEvent.change(document.querySelector('input')!, {
    target: { value: 'zzzz' },
  });
  await vi.waitFor(() =>
    expect(screen.queryAllByRole('gridcell')).toHaveLength(0),
  );
  for (let i = 0; i < 12; i += 1) {
    await user.tab();
    expect(document.activeElement?.closest('[role="grid"]')).toBeNull();
  }
});

// Found in review: without data-epr-unified, matching "the last focused"
// emoji succeeded before any focus and threw on the missing section.
it('does not throw for a custom cell that drops data-epr-unified', async () => {
  render(
    <Picker.Root emojiData={data} categories={categories}>
      <Picker.Viewport>
        <Picker.List
          components={{
            Emoji: ({ emoji: _emoji, ...props }) => {
              const rest: Record<string, unknown> = { ...props };
              delete rest['data-epr-unified'];
              return <button {...rest} />;
            },
          }}
        />
      </Picker.Viewport>
    </Picker.Root>,
  );
  await vi.waitFor(() =>
    expect(
      screen
        .getAllByRole('gridcell')
        .filter((each) => each.getAttribute('tabindex') === '0'),
    ).toHaveLength(1),
  );
});

// ArrowDown from Search allows a cell a tenth under the category label; Tab
// must land on the same one.
it('counts a row barely under the category label as in view', async () => {
  const box = (top: number, height: number) =>
    ({ top, bottom: top + height, height }) as DOMRect;
  const rect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      const name = this.getAttribute('aria-label');
      // The label is 40px high: the first row starts 2px under it.
      if (name === 'grinning face') return box(38, 40);
      if (name === 'beaming face') return box(78, 40);
      return box(0, this.classList.contains('epr-body') ? 300 : 40);
    });
  const height = vi
    .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
    .mockReturnValue(40);
  try {
    render(<EmojiPicker emojiData={data} categories={categories} />);
    await screen.findByRole('gridcell', { name: 'grinning face' });
    // Past the settle delay: only then is the grid's layout read.
    await act(() => new Promise<void>((done) => setTimeout(done, 300)));
    expect(cell('grinning face').getAttribute('tabindex')).toBe('0');
  } finally {
    rect.mockRestore();
    height.mockRestore();
  }
});

it('moves the Tab stop after a scroll that changes no cell', () => {
  vi.useFakeTimers();
  render(<EmojiPicker emojiData={data} categories={categories} />);
  act(() => void vi.advanceTimersByTime(200));
  expect(cell('grinning face').tabIndex).toBe(0);

  inView.index = 1;
  const body = screen.getByRole('grid').closest('.epr-body')!;
  body.scrollTop = 40;
  fireEvent.scroll(body);
  act(() => void vi.advanceTimersByTime(200));
  act(() => void vi.advanceTimersByTime(200));
  expect(cell('beaming face').tabIndex).toBe(0);
  expect(cell('grinning face').tabIndex).toBe(-1);
  vi.useRealTimers();
});
