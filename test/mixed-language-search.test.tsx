import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { searchEmojis } from '../src/data';
import fr from '../src/data/emojis-fr';
import EmojiPicker from '../src/index';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const found = (query: string, emojiData = fr) =>
  searchEmojis(query, { emojiData, order: 'relevance' }).map(
    ({ unified }) => unified,
  );

describe('words of two languages in one query', () => {
  it('matches each word in the dataset or in English', () => {
    expect(found('feu flame')).toContain('1f525');
    expect(found('broken coeur')).toContain('1f494');
    expect(found('chat face')[0]).toBe('1f431');
    expect(found('broken cœur')).toContain('1f494');
    expect(found('feu zzzz')).toEqual([]);
  });

  it('returns the dataset records, not merged ones', () => {
    const [first] = searchEmojis('broken cœur', {
      emojiData: fr,
      order: 'relevance',
    });
    expect(first.names).not.toContain('broken');
    expect(first).not.toHaveProperty('also');
  });

  it('leaves the default order alone', () => {
    expect(searchEmojis('broken cœur', { emojiData: fr })).toEqual([]);
  });

  it('lists the same emojis, in the same order, in the picker', async () => {
    const view = render(<EmojiPicker emojiData={fr} />);
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: 'chat face' },
    });
    await waitFor(() =>
      expect(
        Array.from(
          view.container.querySelectorAll(
            '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
          ),
          (cell) => cell.getAttribute('data-epr-unified'),
        ),
      ).toEqual(found('chat face')),
    );
  });
});
