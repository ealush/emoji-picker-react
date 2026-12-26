import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import * as Picker from '../src/primitives';
import { Categories } from '../src/config/categoryConfig';
import { EmojiData } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

// The cleared search's result must not come back under the next text.
const data: EmojiData = {
  categories: {
    [Categories.SMILEYS_PEOPLE]: {
      category: Categories.SMILEYS_PEOPLE,
      name: 'Smileys & People',
    },
  },
  emojis: {
    [Categories.SMILEYS_PEOPLE]: [{ n: ['grinning face'], u: '1f600', a: '1' }],
  },
};

const wait = (ms: number) =>
  act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const input = () => screen.getByRole('textbox');
const type = (value: string) =>
  fireEvent.change(input(), { target: { value } });
const NONE = /no results/i;

let counts: Array<number | null> = [];
function Spy() {
  counts.push(Picker.useSearchState().resultCount);
  return null;
}
function Primitives({ controlled }: { controlled: boolean }) {
  const [value, setValue] = React.useState('');
  return (
    <Picker.Root
      emojiData={data}
      {...(controlled && { searchValue: value, onSearchChange: setValue })}
    >
      <Picker.SearchInput />
      <Picker.Empty />
      <Spy />
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
    </Picker.Root>
  );
}

// Every text of Empty and of the status line, at each DOM change.
function watch() {
  const shown: string[] = [];
  const read = () => {
    const empty = document.querySelector('[data-epr-part="empty"]');
    if (empty) shown.push(`empty:${empty.textContent}`);
    const status = screen.queryByRole('status')?.textContent;
    if (status) shown.push(`status:${status}`);
  };
  const observer = new MutationObserver(read);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return { shown, stop: () => observer.disconnect() };
}

async function searchNothing() {
  await wait(50);
  type('zzzz');
  await vi.waitFor(() =>
    expect(document.querySelector('[data-epr-part="empty"]')).toBeTruthy(),
  );
}

const clears = {
  button: () => fireEvent.click(screen.getByRole('button', { name: /clear/i })),
  delete: () => type(''),
};

const pickers = {
  'default, uncontrolled': () => <EmojiPicker emojiData={data} />,
  'primitives, uncontrolled': () => <Primitives controlled={false} />,
  'primitives, controlled': () => <Primitives controlled />,
};

describe.each(Object.keys(pickers) as Array<keyof typeof pickers>)(
  'clear and type again: %s',
  (name) => {
    const cases = (['button', 'delete'] as const).flatMap((how) =>
      [0, 30, 100, 200].map((gap) => [how, gap] as const),
    );
    // Primitives' clear button is covered by the delete path they share.
    it.each(cases.filter(([how]) => how === 'delete' || /default/.test(name)))(
      'by %s, next key after %i ms',
      async (how, gap) => {
        render(pickers[name]());
        await searchNothing();
        const seen = watch();
        counts = [];
        clears[how]();
        await wait(gap);
        type('g');
        await wait(300);
        seen.stop();

        expect(seen.shown.filter((text) => NONE.test(text))).toEqual([]);
        expect(counts.filter((count) => count === 0)).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('1 result found');
      },
    );

    it('shows "no results" again for the same text typed again', async () => {
      render(pickers[name]());
      await searchNothing();
      type('');
      type('zzzz');
      await wait(300);
      expect(screen.getByRole('status')).toHaveTextContent(NONE);
      expect(document.querySelector('[data-epr-part="empty"]')).toBeTruthy();
    });

    it('waits for the composed text after a clear', async () => {
      render(pickers[name]());
      await searchNothing();
      const seen = watch();
      type('');
      await wait(30);
      fireEvent.compositionStart(input());
      type('g');
      await wait(300);
      fireEvent.compositionEnd(input());
      await wait(300);
      seen.stop();

      expect(seen.shown.filter((text) => NONE.test(text))).toEqual([]);
      expect(screen.getByRole('status')).toHaveTextContent('1 result found');
    });
  },
);
