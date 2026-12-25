import { act, cleanup, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchEmojis } from '../src/data';
import { splitTone, toneVariation } from '../src/data-core/tones';
import german from '../src/data/emojis-de.json';
import EmojiPicker from '../src/index';
import type { EmojiData } from '../src/types/exposedTypes';

const ids = (query: string, emojiData?: EmojiData) =>
  searchEmojis(query, { emojiData, order: 'relevance' }).map((e) => e.unified);

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('skin-tone words in a search', () => {
  it.each([
    ['woman vampire medium', 'woman vampire', '1f3fd'],
    [
      'medium-light skin tone woman construction worker',
      'woman construction worker',
      '1f3fc',
    ],
    ['man lifting weights light', 'man lifting weights', '1f3fb'],
    ['santa claus medium-dark', 'santa claus', '1f3fe'],
    ['vampire: dark skin tone', 'vampire', '1f3ff'],
    ['vampire medium skin to', 'vampire', '1f3fd'],
  ])('reads %s', (query, rest, tone) => {
    expect(splitTone(query)).toMatchObject({ rest, tone });
  });

  it.each([
    'dark',
    'medium light',
    'medium skin tone',
    'twilight',
    'vampire lights',
  ])('leaves %s alone', (query) => expect(splitTone(query)).toBeUndefined());

  it('reads the phrases of the dataset language, longest first', () => {
    const { tones } = german as unknown as EmojiData;
    expect(
      splitTone('daumen hoch mitteldunkle hautfarbe', tones),
    ).toMatchObject({
      rest: 'daumen hoch',
      tone: '1f3fe',
    });
    expect(
      splitTone('親指やや薄い肌色', ['薄い肌色', 'やや薄い肌色'])?.rest,
    ).toBe('親指');
    expect(
      ids('daumen hoch dunkle hautfarbe', german as unknown as EmojiData),
    ).toContain('1f44d');
  });

  it('takes only a variation that has that tone alone', () => {
    const asked = splitTone('couple dark skin tone')!;
    const mixed = ['1f46b-1f3fd', '1f469-1f3fd-200d-1f468-1f3ff'];
    expect(toneVariation(mixed, ['couple'], asked)).toBeUndefined();
    expect(toneVariation(undefined, ['couple'], asked)).toBeUndefined();
  });

  it('wants the whole name beside a bare tone word', () => {
    expect(ids('light up')).toEqual([]);
    expect(ids('dark room')).toEqual([]);
    expect(ids('vamp medium')).toEqual([]);
    expect(ids('vamp medium skin tone')).toContain('1f9db');
    expect(ids('vampire woman medium')).toEqual(['1f9db-200d-2640-fe0f']);
  });

  it('finds only emojis that have tones', () => {
    expect(ids('woman vampire medium')).toEqual(['1f9db-200d-2640-fe0f']);
    expect(ids('pizza dark skin tone')).toEqual([]);
  });

  it('keeps a result the query already had', () => {
    for (const query of ['light bulb', 'medium star', 'dark skin tone'])
      expect(ids(query).length).toBe(
        searchEmojis(query).filter(
          (e) => !['2640', '2642', '2695'].includes(e.unified),
        ).length,
      );
  });

  it('shows and picks the asked tone without changing the default one', async () => {
    vi.useFakeTimers();
    const onEmojiClick = vi.fn();
    const onSkinToneChange = vi.fn();
    const view = render(
      <EmojiPicker
        onEmojiClick={onEmojiClick}
        onSkinToneChange={onSkinToneChange}
      />,
    );
    const settle = () => act(() => vi.advanceTimersByTimeAsync(300));
    await settle();
    const search = view.container.querySelector('input')!;
    const type = async (value: string) => {
      fireEvent.change(search, { target: { value } });
      await settle();
    };
    await type('woman vampire medium');
    const found = view.container.querySelector<HTMLButtonElement>(
      '[data-epr-category="search"] [data-epr-unified="1f9db-1f3fd-200d-2640-fe0f"]',
    )!;
    expect(found).not.toBeNull();
    fireEvent.click(found);
    expect(onEmojiClick.mock.calls[0][0]).toMatchObject({
      unified: '1f9db-1f3fd-200d-2640-fe0f',
      unifiedWithoutSkinTone: '1f9db-200d-2640-fe0f',
    });
    expect(onSkinToneChange).not.toHaveBeenCalled();
    await type('woman vampire');
    expect(
      view.container.querySelector(
        '[data-epr-category="search"] [data-epr-unified="1f9db-200d-2640-fe0f"]',
      ),
    ).not.toBeNull();
    vi.useRealTimers();
  });

  it('finds the emoji untoned when the app turned skin tones off', async () => {
    vi.useFakeTimers();
    const view = render(<EmojiPicker skinTonesDisabled />);
    const settle = () => act(() => vi.advanceTimersByTimeAsync(300));
    await settle();
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: 'woman vampire medium' },
    });
    await settle();
    expect(
      view.container.querySelector(
        '[data-epr-category="search"] [data-epr-unified="1f9db-200d-2640-fe0f"]',
      ),
    ).not.toBeNull();
    vi.useRealTimers();
  });
});
