import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import EmojiPicker from '../src/index';

// A missing `names` array fails earlier, when the picker reads its data.
const custom = (id: string, names: string[]) => ({
  id,
  names,
  imgUrl: `${id}.png`,
});

describe('searching with custom emojis that lack names', () => {
  it.each([
    ['an empty list', []],
    ['an empty name', ['']],
    ['an empty display name', ['rocket fuel', '']],
  ])('still ranks the results with %s', async (_, names) => {
    render(
      <EmojiPicker
        customEmojis={[custom('odd', names), custom('ok', ['rocket ship'])]}
      />,
    );
    fireEvent.change(
      await screen.findByLabelText('Type to search for an emoji'),
      { target: { value: 'rocket' } },
    );
    const listed = (id: string) =>
      document.querySelector(
        `[data-epr-category="search"] [data-epr-unified="${id}"]`,
      );
    await waitFor(() => expect(listed('1f680')).not.toBeNull());
    expect(listed('ok')).not.toBeNull();
    // Found by any of its names, whatever its display name is.
    expect(listed('odd') !== null).toBe(
      names.some((name) => name.includes('rocket')),
    );
  });
});
