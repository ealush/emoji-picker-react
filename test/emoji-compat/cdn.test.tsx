// /cdn serves the same contract from a fetched dataset.
import { act, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { localeModule } from '../support/fakeCdn';

import { data, KNOWN, NEW, provider } from './fixture';
import { cell, sources } from './harness';

afterEach(() => vi.unstubAllGlobals());

async function mount(props: object) {
  vi.resetModules();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(localeModule(data), {
          headers: { 'content-type': 'application/javascript' },
        }),
    ),
  );
  const { default: EmojiPicker } = await import('../../src/cdn');
  const view = render(<EmojiPicker {...props} />);
  await vi.waitFor(() => expect(cell(view.container, KNOWN)).not.toBeNull());
  // The click listener is attached in an effect: let it run.
  await act(async () => {});
  return view;
}

describe('/cdn', () => {
  it('native: existing and new, with a URL in the payload', async () => {
    const onEmojiClick = vi.fn();
    const view = await mount({ emojiStyle: 'native', onEmojiClick });
    fireEvent.click(cell(view.container, KNOWN)!);
    expect(onEmojiClick.mock.calls[0]![0].imageUrl).toContain(
      `apple/64/${KNOWN}.png`,
    );
    fireEvent.click(cell(view.container, NEW)!);
    expect(onEmojiClick.mock.calls[1]![0].imageUrl).toBeTruthy();
  });

  it('a custom provider with the new ones shows them', async () => {
    const view = await mount({ getEmojiUrl: provider });
    expect(cell(view.container, NEW)).not.toBeNull();
    expect(sources(view.container).every(Boolean)).toBe(true);
  });
});
