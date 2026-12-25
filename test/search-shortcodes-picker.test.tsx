import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { searchEmojis } from '../src/data';
import EmojiPicker from '../src/index';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const custom = [
  { id: 'parrot', names: ['partyparrot'], imgUrl: 'a.png' },
  { id: 'ship', names: ['ship_it now'], imgUrl: 'b.png' },
];

const type = (view: ReturnType<typeof render>, value: string) =>
  fireEvent.change(view.container.querySelector('input')!, {
    target: { value },
  });
const listed = (view: ReturnType<typeof render>) =>
  Array.from(
    view.container.querySelectorAll(
      '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
    ),
  ).map((cell) => cell.getAttribute('data-epr-unified'));
const status = (view: ReturnType<typeof render>) =>
  view.container.querySelector('[aria-live]')?.textContent;

describe('shortcodes in the picker', () => {
  it.each([
    [':partyparrot:', 'parrot'],
    [':party_parrot:', 'parrot'],
    [':shipitnow', 'ship'],
  ])('%s finds a custom emoji', async (query, id) => {
    const view = render(<EmojiPicker customEmojis={custom} />);
    type(view, query);
    await waitFor(() => expect(listed(view)).toEqual([id]));
    await waitFor(() => expect(status(view)).toMatch(/1/));
  });

  it.each([':thumbsup:', ':heart_eyes:', ':+1:'])(
    'lists, counts and picks for %s as searchEmojis does',
    async (query) => {
      const onPick = vi.fn();
      const view = render(<EmojiPicker onEmojiClick={onPick} />);
      const expected = searchEmojis(query, { order: 'relevance' });
      type(view, query);
      await waitFor(() => expect(listed(view)[0]).toBe(expected[0].unified));
      await waitFor(() =>
        expect(status(view)).toMatch(new RegExp(`^${expected.length} `)),
      );
      fireEvent.keyDown(view.container.querySelector('input')!, {
        key: 'Enter',
      });
      await waitFor(() =>
        expect(onPick.mock.calls[0]?.[0].unified).toBe(expected[0].unified),
      );
    },
  );

  it('lists nothing for a text smiley with no such name', async () => {
    const view = render(<EmojiPicker />);
    type(view, ':D');
    await waitFor(() => expect(status(view)).toMatch(/no/i));
    expect(listed(view)).toEqual([]);
  });
});
