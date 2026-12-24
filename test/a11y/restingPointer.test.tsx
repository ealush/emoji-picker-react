// A browser fires mouseover, with no pointer movement, when the layout changes
// under a resting pointer. That is not a hover: it must not take focus.
import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import EmojiPicker, { Categories, EmojiData } from '../../src';

const data: EmojiData = {
  categories: {
    [Categories.SMILEYS_PEOPLE]: {
      category: Categories.SMILEYS_PEOPLE,
      name: 'Faces',
    },
  },
  emojis: {
    [Categories.SMILEYS_PEOPLE]: ['1f600', '1f601', '1f602'].map((u) => ({
      u,
      n: [u],
      a: '1',
    })),
  },
};

const frame = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

async function hoveredThenFocused(at = { screenX: 30, screenY: 40 }) {
  render(
    <EmojiPicker emojiData={data} categories={[Categories.SMILEYS_PEOPLE]} />,
  );
  await frame();
  const [first, second, third] = screen.getAllByRole('gridcell');
  fireEvent.mouseOver(first, at);
  fireEvent.mouseMove(first, at);
  await frame();
  // Moved there by script, Tab or a screen reader.
  act(() => second.focus());
  return { second, third, at };
}

describe('a resting pointer', () => {
  it('leaves focus alone when another cell appears under it', async () => {
    const { second, third, at } = await hoveredThenFocused();
    fireEvent.mouseOver(third, at);
    await frame();
    expect(document.activeElement).toBe(second);
  });

  it('takes focus again once it moves', async () => {
    const { third } = await hoveredThenFocused();
    fireEvent.mouseOver(third, { screenX: 70, screenY: 40 });
    await frame();
    expect(document.activeElement).toBe(third);
  });

  // Playwright's WebKit reports no screen position, simulated events none at
  // all: hovering another cell must still work there.
  it.each([
    ['screen', { screenX: 0, screenY: 0, clientX: 70, clientY: 40 }],
    ['any', { screenX: 0, screenY: 0, clientX: 0, clientY: 0 }],
  ])('takes focus when events carry no %s position', async (_, next) => {
    const { third } = await hoveredThenFocused({ screenX: 0, screenY: 0 });
    fireEvent.mouseOver(third, next);
    await frame();
    expect(document.activeElement).toBe(third);
  });
});
