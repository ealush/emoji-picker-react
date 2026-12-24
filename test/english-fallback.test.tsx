import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import CdnPicker from '../src/cdn';
import { searchEmojis } from '../src/data';
import de from '../src/data/emojis-de';
import EmojiPicker from '../src/index';
import * as Primitives from '../src/primitives';

// The first search builds the index; on a crowded CPU that alone takes
// longer than the default one-second wait.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const search = (view: ReturnType<typeof render>, value: string) =>
  fireEvent.change(view.container.querySelector('input')!, {
    target: { value },
  });

const cells = (view: ReturnType<typeof render>) =>
  Array.from(
    view.container.querySelectorAll(
      '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
    ),
  );
const ids = (view: ReturnType<typeof render>) =>
  cells(view).map((cell) => cell.getAttribute('data-epr-unified'));

const status = (view: ReturnType<typeof render>) =>
  view.container.querySelector('[aria-live]')?.textContent;

describe('English fallback in a localized default picker', () => {
  it('shows English matches under their localized names and counts them', async () => {
    const view = render(<EmojiPicker emojiData={de} />);
    search(view, 'fire engine');
    await waitFor(() => expect(ids(view)).toEqual(['1f692']));
    expect(cells(view)[0].getAttribute('aria-label')).not.toMatch(/fire/);
    await waitFor(() => expect(status(view)).toMatch(/1/));
  });

  it('keeps localized matches alone when there are any', async () => {
    const view = render(<EmojiPicker emojiData={de} />);
    search(view, 'feuer');
    await waitFor(() => expect(ids(view)).toContain('1f525'));
    expect(ids(view)).toEqual(
      searchEmojis('feuer', { emojiData: de, order: 'relevance' }).map(
        ({ unified }) => unified,
      ),
    );
  });

  it('does not bring back hidden emojis, and says nothing was found', async () => {
    const view = render(
      <EmojiPicker emojiData={de} hiddenEmojis={['1f692']} />,
    );
    search(view, 'fire engine');
    await waitFor(() => expect(status(view)).toMatch(/no/i));
    expect(ids(view)).toEqual([]);
  });

  it('lets a custom emoji match keep English out', async () => {
    const view = render(
      <EmojiPicker
        emojiData={de}
        customEmojis={[{ id: 'mine', names: ['fire engine'], imgUrl: 'a.png' }]}
      />,
    );
    search(view, 'fire engine');
    await waitFor(() => expect(ids(view)).toEqual(['mine']));
  });
});

describe('English fallback over a dataset unlike the packaged ones', () => {
  it('finds emojis whose IDs are spelled without FE0F', async () => {
    const bare = JSON.parse(JSON.stringify(de).replace(/-fe0f/g, ''));
    const view = render(<EmojiPicker emojiData={bare} />);
    search(view, 'heart');
    await waitFor(() => expect(ids(view)).toContain('2764'));
    expect(ids(view).length).toBe(
      searchEmojis('heart', { emojiData: bare, order: 'relevance' }).length,
    );
  });

  it('finds the same emojis in the picker and in searchEmojis without p', async () => {
    const unranked = JSON.parse(
      JSON.stringify(de, (key, value) => (key === 'p' ? undefined : value)),
    );
    const view = render(<EmojiPicker emojiData={unranked} />);
    search(view, 'heart');
    await waitFor(() => expect(ids(view)).toContain('2764-fe0f'));
    expect(ids(view).sort()).toEqual(
      searchEmojis('heart', { emojiData: unranked, order: 'relevance' })
        .map(({ unified }) => unified)
        .sort(),
    );
  });

  it('ranks a toned recent by the English names it matched', async () => {
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify([{ unified: '1f44e-1f3fd', original: '1f44e', count: 1 }]),
    );
    const view = render(<EmojiPicker emojiData={de} />);
    await waitFor(() => expect(cells(view).length).toBe(0));
    search(view, 'thumbs');
    await waitFor(() => expect(ids(view)[0]).toBe('1f44e-1f3fd'));
    window.localStorage.clear();
  });
});

describe('English fallback stays out of other entries on the page', () => {
  it('does not apply to primitives, though English is loaded', async () => {
    const view = render(
      <Primitives.Root emojiData={de}>
        <Primitives.Search />
        <Primitives.Viewport>
          <Primitives.List />
          <Primitives.Empty />
        </Primitives.Viewport>
      </Primitives.Root>,
    );
    search(view, 'fire engine');
    await waitFor(() => expect(status(view)).toMatch(/no/i));
    expect(ids(view)).toEqual([]);
  });

  it('does not apply to the CDN picker', async () => {
    const view = render(<CdnPicker emojiData={de} />);
    search(view, 'fire engine');
    await waitFor(() => expect(status(view)).toMatch(/no/i));
    expect(ids(view)).toEqual([]);
  });
});

describe('searchEmojis', () => {
  it('leaves dataset order searches to the dataset it is given', () => {
    expect(searchEmojis('fire engine', { emojiData: de })).toEqual([]);
  });

  it('falls back in relevance order, returning the given dataset records', () => {
    const [first] = searchEmojis('fire engine', {
      emojiData: de,
      order: 'relevance',
    });
    expect(first.unified).toBe('1f692');
    expect(first.name).not.toBe('fire engine');
  });
});
