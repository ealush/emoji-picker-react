import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { searchEmojis } from '../src/data';
import EmojiPicker from '../src/index';

const found = (query: string) => searchEmojis(query).map(({ emoji }) => emoji);

describe('multi-word search', () => {
  it('matches every word, in any order, when the phrase finds nothing', () => {
    expect(found('happy face')).toContain('😀');
    expect(found('heart red')).toContain('❤️');
    expect(found('  Birthday   PARTY ')).toContain('🎉');
    for (const { names } of searchEmojis('happy face')) {
      expect(names.some((name) => name.includes('happy'))).toBe(true);
      expect(names.some((name) => name.includes('face'))).toBe(true);
    }
  });

  it('leaves queries the phrase answers alone', () => {
    expect(found('red heart')).toEqual(['❤️']);
    expect(found('thumbs up')).toEqual(['👍']);
  });

  it('still finds nothing when a word matches nothing', () => {
    expect(found('happy zzzz')).toEqual([]);
  });

  it('covers custom emojis in the picker', async () => {
    render(
      <EmojiPicker
        customEmojis={[
          { id: 'parrot', names: ['Party Parrot', 'dance'], imgUrl: 'p.png' },
        ]}
      />,
    );
    const cells = () => screen.getAllByRole('gridcell');
    fireEvent.change(
      await screen.findByLabelText('Type to search for an emoji'),
      { target: { value: 'dance parrot' } },
    );
    await waitFor(() => expect(cells().length).toBeLessThan(5), {
      timeout: 5000,
    });
    expect(cells()).toHaveLength(1);
    expect(cells()[0].getAttribute('aria-label')).toMatch(/dance|parrot/i);
  });
});
