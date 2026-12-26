// A reader copies the guide's code, not the fixtures' stylesheet: every
// class its examples style must have a rule printed in the guide.
import { render, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import en from '../src/data/emojis-en';

const guide = readFileSync('docs/v5/MIGRATING_FROM_FRIMOUSSE.md', 'utf8');
const css = [...guide.matchAll(/```css\n([\s\S]*?)```/g)]
  .map((block) => block[1])
  .join('');

describe('Frimousse migration guide', () => {
  it.each(['basic-picker', 'grid-picker', 'editor-picker', 'grid-cell'])(
    'prints CSS for .%s',
    (name) => expect(css).toContain(`.${name}`),
  );

  it('does not recommend an inline loader', async () => {
    const load = vi.fn(async () => ({ default: en }));
    const view = render(<EmojiPicker emojiData={() => load()} />);
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    view.rerender(<EmojiPicker emojiData={() => load()} />);
    // The reason: a new identity loads again.
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(guide).not.toMatch(/emojiData=\{\(\) => import\(/);
  });
});
