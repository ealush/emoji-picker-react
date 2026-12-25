import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src/index';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const type = (view: ReturnType<typeof render>, value: string) =>
  fireEvent.change(view.container.querySelector('input')!, {
    target: { value },
  });
const results = (view: ReturnType<typeof render>) =>
  view.container.querySelector('[data-epr-category="search"]');
const first = (view: ReturnType<typeof render>) =>
  results(view)
    ?.querySelector('[role="gridcell"][data-epr-unified]')
    ?.getAttribute('data-epr-unified');

describe('a mistyped search in the picker', () => {
  it('shows the likely word and says which one', async () => {
    const view = render(<EmojiPicker />);
    type(view, 'rokcet');
    await waitFor(() => expect(first(view)).toBe('1f680'));
    expect(results(view)!.textContent).toContain(
      'Search results (\u2068rocket\u2069)',
    );
    await waitFor(() =>
      expect(view.container.querySelector('[aria-live]')?.textContent).toMatch(
        /^Search results \(\u2068rocket\u2069\)\. \d+ results found/,
      ),
    );
  });

  it.each(['relevance', 'configured'] as const)(
    'says the corrected word with searchOrder="%s"',
    async (searchOrder) => {
      const view = render(<EmojiPicker searchOrder={searchOrder} />);
      type(view, 'rokcet');
      await waitFor(() =>
        expect(
          results(view)?.querySelector('[data-epr-unified="1f680"]'),
        ).toBeTruthy(),
      );
      expect(results(view)!.textContent).toContain(
        'Search results (\u2068rocket\u2069)',
      );
    },
  );

  it('names no word when the query itself has results', async () => {
    const view = render(<EmojiPicker />);
    type(view, 'rocket');
    await waitFor(() => expect(first(view)).toBe('1f680'));
    expect(results(view)!.textContent).not.toContain('(');
  });

  it('finds nothing for an ordinary word one slip from a flag', async () => {
    const view = render(<EmojiPicker />);
    type(view, 'margin');
    await waitFor(() =>
      expect(view.container.querySelector('[aria-live]')?.textContent).toMatch(
        /no/i,
      ),
    );
    expect(first(view)).toBeUndefined();
  });

  it('still prefers a custom emoji of that name', async () => {
    const view = render(
      <EmojiPicker
        customEmojis={[{ id: 'mine', names: ['rokcet'], imgUrl: 'a.png' }]}
      />,
    );
    type(view, 'rokcet');
    await waitFor(() => expect(first(view)).toBe('mine'));
  });

  it('gives a custom header the corrected name and the same id', async () => {
    const seen: Array<{ id: string; name: string }> = [];
    const view = render(
      <EmojiPicker
        components={{
          CategoryHeader: ({ category }) => {
            seen.push(category);
            return <h2>{category.name}</h2>;
          },
        }}
      />,
    );
    type(view, 'rokcet');
    await waitFor(() => expect(first(view)).toBe('1f680'));
    expect(seen).toContainEqual(
      expect.objectContaining({
        id: 'search',
        name: 'Search results (\u2068rocket\u2069)',
      }),
    );
  });
});
