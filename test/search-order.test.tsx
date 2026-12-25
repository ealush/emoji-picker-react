import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import emojiData from '../src/data/emojis-en';
import * as Primitives from '../src/primitives';

// An app that names and orders the emojis itself, as chat apps with their
// own shortcodes do. By relevance, "smile" lists 😼 "cat with wry smile"
// first: the word is in its display name, and only a keyword of 😄.
const NAMES: Record<string, string> = {
  '1f604': 'smile',
  '1f63c': 'smirk_cat smile_cat',
  '1f642': 'slight_smile',
  '1f606': 'laughing',
  '1f923': 'rofl laughing_hard',
};
const appData = {
  ...emojiData,
  emojis: Object.fromEntries(
    Object.entries(emojiData.emojis).map(([category, emojis]) => [
      category,
      emojis.map((emoji) =>
        NAMES[emoji.u]
          ? { ...emoji, n: [...NAMES[emoji.u].split(' '), ...emoji.n] }
          : emoji,
      ),
    ]),
  ),
} as typeof emojiData;

const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 300)));
const type = async (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  await settle();
};
const results = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-epr-category="search"] [role="gridcell"]',
    ),
  ).map((cell) => cell.dataset.eprUnified);

beforeEach(() => localStorage.clear());

describe('searchOrder', () => {
  it.each([
    ['smile', ['1f604', '1f63c', '1f642']],
    ['laughing', ['1f606', '1f923']],
  ])('"configured" keeps the app order for "%s"', async (query, ids) => {
    const onEmojiClick = vi.fn();
    render(
      <EmojiPicker
        searchOrder="configured"
        emojiData={appData}
        suggestedEmojis={ids}
        onEmojiClick={onEmojiClick}
      />,
    );
    const input = await screen.findByLabelText('Type to search for an emoji');
    await type(input, query);
    expect(results().slice(0, ids.length)).toEqual(ids);
    expect(new Set(results()).size).toBe(results().length);

    fireEvent.keyDown(input, { key: 'Enter' });
    await vi.waitFor(() => expect(onEmojiClick).toHaveBeenCalledTimes(1));
    expect(onEmojiClick.mock.calls[0][0].unified).toBe(ids[0]);
  });

  it('ranks by relevance by default and when switched back', async () => {
    const picker = (order?: 'relevance' | 'configured') => (
      <EmojiPicker
        searchOrder={order}
        emojiData={appData}
        suggestedEmojis={['1f604', '1f63c']}
      />
    );
    const { rerender } = render(picker());
    const input = await screen.findByLabelText('Type to search for an emoji');
    await type(input, 'smile');
    const ranked = results();
    expect(ranked[0]).toBe('1f63c');

    rerender(picker('configured'));
    await settle();
    expect(results()[0]).toBe('1f604');
    expect([...results()].sort()).toEqual([...ranked].sort());

    rerender(picker('relevance'));
    await settle();
    expect(results()).toEqual(ranked);
  });

  it('leaves out suggested emojis that do not match', async () => {
    render(
      <EmojiPicker
        searchOrder="configured"
        emojiData={appData}
        suggestedEmojis={['1f680', '1f606']}
      />,
    );
    const input = await screen.findByLabelText('Type to search for an emoji');
    await type(input, 'laughing');
    expect(results()[0]).toBe('1f606');
    expect(results()).not.toContain('1f680');
  });

  it('works on Root', async () => {
    render(
      <Primitives.Root
        searchOrder="configured"
        emojiData={appData}
        suggestedEmojis={['1f604', '1f63c']}
      >
        <Primitives.SearchInput aria-label="Search" />
        <Primitives.Viewport>
          <Primitives.List />
        </Primitives.Viewport>
      </Primitives.Root>,
    );
    await type(await screen.findByLabelText('Search'), 'smile');
    expect(results().slice(0, 2)).toEqual(['1f604', '1f63c']);
  });
});
