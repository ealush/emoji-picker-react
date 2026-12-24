import { fireEvent, render, waitFor } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import EmojiPicker from '../src/index';
import * as Primitives from '../src/primitives';

// A recent or suggested emoji carries its own ID (toned, or stored without
// FE0F), which is not the ID search results are kept under.
const cases: Array<[string, string[], string[], string, string]> = [
  ['a toned recent', ['1f918-1f3fd'], [], 'horns', '1f918'],
  ['a recent stored without FE0F', ['2764'], [], 'heart', '2764'],
  ['a toned suggestion', [], ['1f44d-1f3fd'], 'thumbs', '1f44d'],
];

const entries: Array<[string, (props: object) => React.ReactElement]> = [
  ['default entry', (props) => <EmojiPicker {...props} />],
  [
    'primitives',
    (props) => (
      <Primitives.Root {...props}>
        <Primitives.Search />
        <Primitives.Viewport>
          <Primitives.List />
        </Primitives.Viewport>
      </Primitives.Root>
    ),
  ],
];

describe.each(entries)('searching with recents, %s', (_, picker) => {
  afterEach(() => window.localStorage.clear());

  it.each(cases)('ranks %s', async (_, recents, suggestedEmojis, query, id) => {
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify(
        recents.map((unified) => ({
          unified,
          original: unified.split('-')[0],
          count: 1,
        })),
      ),
    );
    const view = render(
      picker(suggestedEmojis.length ? { suggestedEmojis } : {}),
    );
    await waitFor(() =>
      expect(view.container.querySelector('[role="gridcell"]')).not.toBeNull(),
    );
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: query },
    });
    await waitFor(() =>
      expect(
        view.container.querySelector(
          `[data-epr-category="search"] [data-epr-unified^="${id}"]`,
        ),
      ).not.toBeNull(),
    );
  });
});
