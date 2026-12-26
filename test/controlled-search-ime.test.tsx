/**
 * A finished composition under a controlled `searchValue` behaves like an
 * ordinary typed edit (#697): the text stays, one proposal is emitted, the
 * parent's value wins when it arrives, and an ignored proposal returns to the
 * prop after the quiet time.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker, { EmojiStyle } from '../src';
import { Categories } from '../src/config/categoryConfig';
import { EmojiData } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

const data: EmojiData = {
  categories: {
    [Categories.ANIMALS_NATURE]: {
      category: Categories.ANIMALS_NATURE,
      name: 'Animals & Nature',
    },
  },
  emojis: {
    [Categories.ANIMALS_NATURE]: [
      { n: ['cat', 'cat face'], u: '1f431', a: '0.6' },
      { n: ['dog', 'dog face'], u: '1f436', a: '0.6' },
    ],
  },
};

const cat = () => document.querySelector('[data-epr-unified="1f431"]');

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}
// Past the 500 ms quiet time.
const quiet = () => wait(650);

async function mount(initial = '') {
  const proposals: string[] = [];
  let apply!: (value: string) => void;
  function Parent() {
    const [value, setValue] = React.useState(initial);
    apply = setValue;
    return (
      <EmojiPicker
        emojiData={data}
        emojiStyle={EmojiStyle.NATIVE}
        searchValue={value}
        onSearchChange={(next) => proposals.push(next)}
      />
    );
  }
  render(<Parent />);
  const input = (await screen.findByRole('textbox')) as HTMLInputElement;
  const type = (value: string) =>
    fireEvent.change(input, { target: { value } });
  // As an IME user does: the draft continues from what the box shows.
  const start = (word: string) => {
    fireEvent.compositionStart(input);
    type(input.value + word);
  };
  const end = () => fireEvent.compositionEnd(input);
  const compose = (word: string) => {
    start(word);
    end();
  };
  return {
    input,
    proposals,
    type,
    start,
    end,
    compose,
    set: (value: string) => act(() => apply(value)),
  };
}

describe('controlled search: finished composition', () => {
  it('keeps the first word when a second composition starts before the parent answers', async () => {
    const t = await mount();
    t.compose('日本');
    expect(t.input.value).toBe('日本');
    t.compose('語');
    expect(t.input.value).toBe('日本語');
    expect(t.proposals).toEqual(['日本', '日本語']);
    t.set('日本');
    t.set('日本語');
    await quiet();
    expect(t.input.value).toBe('日本語');
  });

  it('takes a late answer to word one that lands while word two is composed', async () => {
    const t = await mount();
    t.compose('日本');
    t.start('語');
    t.set('日本');
    expect(t.input.value).toBe('日本語');
    t.end();
    expect(t.input.value).toBe('日本語');
    expect(t.proposals).toEqual(['日本', '日本語']);
    t.set('日本語');
    await quiet();
    expect(t.input.value).toBe('日本語');
  });

  it('returns an ignored proposal to the prop after the quiet time, without filtering', async () => {
    const t = await mount();
    t.compose('dog');
    expect(t.input.value).toBe('dog');
    await wait(250);
    expect(t.input.value).toBe('dog');
    expect(cat()).not.toBeNull();
    await quiet();
    expect(t.input.value).toBe('');
    expect(cat()).not.toBeNull();
    expect(t.proposals).toEqual(['dog']);
  });

  it.each([
    ['upper-cased', 'dog', 'DOG'],
    ['partly accepted', 'dog', 'do'],
  ])(
    'shows the parent value when the proposal is %s',
    async (_, word, kept) => {
      const t = await mount();
      t.compose(word);
      t.set(kept);
      expect(t.input.value).toBe(kept);
      await quiet();
      expect(t.input.value).toBe(kept);
    },
  );

  it.each(['', 'cat'])(
    'lets a value set during composition (%j) win if the parent ignores the new proposal',
    async (reset) => {
      const t = await mount('do');
      t.start('g');
      t.set(reset);
      // The draft belongs to the IME until it finishes.
      expect(t.input.value).toBe('dog');
      t.end();
      expect(t.input.value).toBe('dog');
      expect(t.proposals).toEqual(['dog']);
      await quiet();
      expect(t.input.value).toBe(reset);
    },
  );

  it('follows a parent reset made after the composition', async () => {
    const t = await mount('cat');
    t.compose('s');
    t.set('');
    expect(t.input.value).toBe('');
    await quiet();
    expect(t.input.value).toBe('');
  });

  it('emits once with a trailing input event, and does not revive a rejected word', async () => {
    const t = await mount();
    t.start('dog');
    t.end();
    t.type('dog');
    expect(t.proposals).toEqual(['dog']);
    await quiet();
    expect(t.input.value).toBe('');
    expect(t.proposals).toEqual(['dog']);
  });

  it('is not wiped by the quiet timer of an earlier word', async () => {
    const t = await mount();
    t.compose('日本');
    await wait(300);
    t.start('語');
    await wait(350);
    expect(t.input.value).toBe('日本語');
    t.end();
    expect(t.input.value).toBe('日本語');
    expect(t.proposals).toEqual(['日本', '日本語']);
    await quiet();
    expect(t.input.value).toBe('');
  });

  it.each(['button', 'Escape'])(
    'clears right after a commit with %s',
    async (how) => {
      const t = await mount('cat');
      t.compose('s');
      if (how === 'button') {
        fireEvent.click(document.querySelector('.epr-btn-clear-search')!);
      } else {
        fireEvent.keyDown(t.input, { key: 'Escape' });
      }
      expect(t.proposals).toEqual(['cats', '']);
      t.set('');
      expect(t.input.value).toBe('');
      await quiet();
      expect(t.input.value).toBe('');
    },
  );

  it('builds grid type-to-search on the committed word', async () => {
    const t = await mount();
    t.compose('do');
    const button = document.querySelector<HTMLElement>(
      '[role="grid"] button[data-epr-unified]',
    )!;
    button.focus();
    fireEvent.keyDown(button, { key: 'g' });
    expect(t.proposals).toEqual(['do', 'dog']);
    expect(t.input.value).toBe('dog');
  });

  it('emits once for a composition that leaves the text as it was', async () => {
    const t = await mount('cat');
    t.compose('');
    expect(t.input.value).toBe('cat');
    expect(t.proposals).toEqual(['cat']);
    await quiet();
    expect(t.input.value).toBe('cat');
  });
});
