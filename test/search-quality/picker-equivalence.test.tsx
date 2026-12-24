// The evaluator does not render searches. This shows that its `epr-picker`
// engine lists what the picker lists when there are custom emojis.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { expect, it } from 'vitest';

import EmojiPicker from '../../src/index';

import type { CorpusQuery } from './build-corpus';
import { bare, customs, pickerSearch, read } from './engines';

const { queries } = read('corpus.json') as { queries: CorpusQuery[] };
// Every custom-emoji query; the parity test covers all others.
const sample = queries.filter((q) => q.class === 'custom');

const shown = () =>
  Array.from(
    document.querySelectorAll(
      '[data-epr-category="search"] [role="gridcell"][data-epr-unified]',
    ),
  )
    .slice(0, 5)
    .map((cell) => bare(cell.getAttribute('data-epr-unified')!));

it('lists the same first results as the rendered picker', async () => {
  render(
    <EmojiPicker
      customEmojis={customs.map((c) => ({ ...c, imgUrl: `${c.id}.png` }))}
      skinTonesDisabled
    />,
  );
  const input = await screen.findByLabelText('Type to search for an emoji');
  for (const { query } of sample) {
    fireEvent.change(input, { target: { value: query } });
    const expected = pickerSearch(query, 'en', true).slice(0, 5);
    // Each search renders the grid again, which can take over a second on a busy machine.
    await waitFor(() => expect(shown(), query).toEqual(expected), {
      timeout: 10_000,
    });
  }
}, 120_000);
