import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiClickData } from '../src';

// Search results are one list ranked by relevance. Grouped by category,
// the best match sat under earlier categories: "rocket" listed three
// astronauts (People) before 🚀 (Travel), and Enter picked an astronaut.

const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 300)));

async function search(query: string, props = {}) {
  const view = render(<EmojiPicker autoFocusSearch={false} {...props} />);
  const input = await screen.findByLabelText('Type to search for an emoji');
  fireEvent.change(input, { target: { value: query } });
  await settle();
  return { ...view, input };
}

const section = (id: string) =>
  document.querySelector<HTMLElement>(`[data-epr-category="${id}"]`);
const results = () =>
  Array.from(
    section('search')?.querySelectorAll<HTMLElement>('[role="gridcell"]') ?? [],
  ).map((cell) => cell.getAttribute('aria-label'));

beforeEach(() => localStorage.clear());

describe('ranked search results', () => {
  it.each([
    ['rocket', 'rocket'],
    ['fire', 'fire'],
    ['joy', 'face with tears of joy'],
    ['cat', 'cat'],
    ['dog', 'dog'],
    ['party', 'party popper'],
    ['star', 'star'],
    ['thumbs up', 'thumbs up'],
  ])('"%s" lists %s first', async (query, first) => {
    await search(query);
    expect(results()[0]).toBe(first);
  });

  it('lists the results in one section in place of the categories', async () => {
    const { input } = await search('cat');
    const results = section('search')!;
    expect(results).not.toHaveClass('epr-hidden');
    expect(results).toHaveAttribute('aria-label', 'Search results');
    const visible = document.querySelectorAll(
      '[data-epr-part="category"]:not(.epr-hidden)',
    );
    expect(visible).toHaveLength(1);

    fireEvent.change(input, { target: { value: '' } });
    await settle();
    expect(section('search')).toBeNull();
    expect(section('smileys_people')).not.toHaveClass('epr-hidden');
  });

  it('Enter picks the best match', async () => {
    const onEmojiClick = vi.fn();
    const { input } = await search('rocket', { onEmojiClick });
    fireEvent.keyDown(input, { key: 'Enter' });
    await vi.waitFor(() => expect(onEmojiClick).toHaveBeenCalledTimes(1));
    expect((onEmojiClick.mock.calls[0][0] as EmojiClickData).unified).toBe(
      '1f680',
    );
  });

  it('ranks custom emojis with the rest', async () => {
    await search('parrot', {
      customEmojis: [
        { id: 'partyparrot', names: ['Partyparrot'], imgUrl: 'parrot.gif' },
      ],
    });
    expect(results()).toEqual(['parrot', 'Partyparrot']);
  });

  it('names the results section from the labels', async () => {
    await search('cat', { labels: { searchResults: 'Resultados' } });
    expect(section('search')).toHaveAttribute('aria-label', 'Resultados');
  });
});
