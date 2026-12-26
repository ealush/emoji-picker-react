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
const empty = () => document.querySelector('[data-epr-part="empty"]');
const status = () => screen.queryByRole('status')?.textContent ?? '';

async function searchNothing() {
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'zzzz' } });
  await vi.waitFor(() => expect(empty()).toBeTruthy());
  return input;
}

describe('clearing a search with no matches', () => {
  it('removes "no results" with the text in the default picker', async () => {
    render(<EmojiPicker emojiData={data} />);
    const input = await searchNothing();
    fireEvent.change(input, { target: { value: '' } });
    expect(empty()).toBeNull();
    expect(status()).toBe('');
    await wait(300);
    expect(empty()).toBeNull();
    expect(status()).toBe('');
  });

  it('does the same from the clear button', async () => {
    render(<EmojiPicker emojiData={data} />);
    await searchNothing();
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(empty()).toBeNull();
    expect(status()).toBe('');
  });

  it('treats a search of spaces as empty', async () => {
    render(<EmojiPicker emojiData={data} />);
    const input = await searchNothing();
    fireEvent.change(input, { target: { value: '  ' } });
    expect(empty()).toBeNull();
  });

  it('never pairs an empty search with a count in primitives', async () => {
    const seen: Array<[string, number | null]> = [];
    function Spy() {
      const { search, resultCount } = Picker.useSearchState();
      seen.push([search, resultCount]);
      return null;
    }
    render(
      <Picker.Root emojiData={data}>
        <Picker.SearchInput />
        <Picker.Empty />
        <Spy />
        <Picker.Viewport>
          <Picker.List />
        </Picker.Viewport>
      </Picker.Root>,
    );
    const input = await searchNothing();
    seen.length = 0;
    fireEvent.change(input, { target: { value: '' } });
    expect(empty()).toBeNull();
    await wait(300);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter(([s, count]) => !s && count !== null)).toEqual([]);
  });

  it('does the same when a controlled parent clears the text', async () => {
    const view = (value: string) => (
      <EmojiPicker emojiData={data} searchValue={value} />
    );
    const { rerender } = render(view('zzzz'));
    await vi.waitFor(() => expect(empty()).toBeTruthy());
    rerender(view(''));
    expect(empty()).toBeNull();
  });
});
