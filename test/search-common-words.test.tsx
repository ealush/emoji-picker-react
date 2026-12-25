import { configure, fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { searchEmojis } from '../src/data';
import de from '../src/data/emojis-de';
import EmojiPicker from '../src/index';
import type { EmojiData } from '../src/types/exposedTypes';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const first = (query: string, emojiData?: EmojiData) =>
  searchEmojis(query, { emojiData, order: 'relevance' })[0]?.emoji;

const dataset = (emojis: Array<{ u: string; n: string[]; p?: number }>) =>
  ({
    ...de,
    emojis: { smileys_people: emojis.map((e) => ({ ...e, a: '1' })) },
  }) as unknown as EmojiData;

describe('what a common chat word lists first', () => {
  it.each(
    Object.entries({
      lol: '😂',
      love: '❤️',
      smile: '🙂',
      thumb: '👍',
      pray: '🙏',
      sad: '😢',
      hi: '👋',
      car: '🚗',
    }),
  )('%s: %s', (word, emoji) => {
    expect(first(word)).toBe(emoji);
  });

  it('only reorders', () => {
    const ids = searchEmojis('smile', { order: 'relevance' }).map(
      (e) => e.unified,
    );
    expect(ids.sort()).toEqual(
      searchEmojis('smile')
        .map((e) => e.unified)
        .sort(),
    );
  });

  it('leaves an emoji named exactly the word ahead', () => {
    const own = dataset([
      { u: '1f602', n: ['lol', 'joy'], p: 1 },
      { u: '1f36d', n: ['lol'] },
    ]);
    expect(first('lol', own)).toBe('🍭');
  });

  it('leaves a dataset without that word as it was', () => {
    const own = dataset([
      { u: '1f602', n: ['lollen', 'joy'] },
      { u: '1f36d', n: ['lolly'], p: 1 },
    ]);
    expect(first('lol', own)).toBe('🍭');
  });

  it('lists the same first emoji in the picker', async () => {
    const view = render(<EmojiPicker />);
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: 'lol' },
    });
    await waitFor(() =>
      expect(
        view.container.querySelector(
          '[data-epr-category="search"] [data-epr-unified]',
        ),
      ).toHaveProperty('dataset.eprUnified', '1f602'),
    );
  });
});
