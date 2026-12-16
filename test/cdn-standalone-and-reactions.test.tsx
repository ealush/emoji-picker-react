import { act, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { CDN_TIMEOUT_MS } from '../src/cdn/cdnEmojiData';

import { dataset, fakeCdn } from './support/fakeCdn';

// Two public contracts the `/cdn` entry must keep without a bundled
// dataset: the standalone <Emoji /> renders, and a compact reactions bar
// whose Panel cannot be opened still shows loading and offers a retry.

let spanishGrinning: string[] = [];
beforeAll(async () => {
  const data = await dataset('es');
  spanishGrinning = data.emojis.smileys_people.find(
    (emoji) => emoji.u === '1f600',
  )!.n;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function freshCdn() {
  vi.resetModules();
  return import('../src/cdn');
}

const image = (root: HTMLElement) => root.querySelector('img');

describe('standalone <Emoji /> from /cdn', () => {
  it('requests the dataset itself and renders when it arrives', async () => {
    const cdn = fakeCdn();
    cdn.hold();
    const { Emoji } = await freshCdn();

    const view = render(<Emoji unified="1f600" emojiStyle="apple" />);
    expect(image(view.container)).toBeNull();
    await vi.waitFor(() => expect(cdn.urls).toHaveLength(1));
    expect(cdn.urls[0]).toMatch(
      /emoji-picker-react@[^/]+\/dist\/data\/emojis-en\.json$/,
    );

    await cdn.release();
    await vi.waitFor(() =>
      expect(spanishGrinning).toContain(image(view.container)?.alt),
    );
  });

  it('joins the request a picker already started', async () => {
    const cdn = fakeCdn();
    cdn.hold();
    const { default: EmojiPicker, Emoji } = await freshCdn();

    const view = render(
      <>
        <EmojiPicker />
        <Emoji unified="1f600" emojiStyle="apple" />
        <Emoji unified="1f680" emojiStyle="apple" />
      </>,
    );
    await vi.waitFor(() => expect(cdn.urls).toHaveLength(1));
    await cdn.release();
    await vi.waitFor(() =>
      expect(
        view.container.querySelectorAll('img[alt]').length,
      ).toBeGreaterThan(1),
    );
    expect(cdn.urls).toHaveLength(1);
  });

  it('uses the bundled dataset, without a request, when the app has it', async () => {
    const cdn = fakeCdn();
    vi.resetModules();
    await import('../src/index');
    const { Emoji } = await import('../src/cdn');

    const view = render(<Emoji unified="1f600" emojiStyle="apple" />);
    expect(image(view.container)).not.toBeNull();
    expect(cdn.urls).toEqual([]);
  });

  it('renders nothing after a failure and requests again on the next mount', async () => {
    const cdn = fakeCdn();
    cdn.offline();
    const { Emoji } = await freshCdn();

    const first = render(<Emoji unified="1f600" emojiStyle="apple" />);
    await vi.waitFor(() => expect(cdn.urls).toHaveLength(1));
    await act(async () => {});
    expect(image(first.container)).toBeNull();
    first.unmount();

    cdn.online();
    const second = render(<Emoji unified="1f600" emojiStyle="apple" />);
    await vi.waitFor(() => expect(image(second.container)).not.toBeNull());
    expect(cdn.urls).toHaveLength(2);
  });
});

describe('<Emoji /> inside a /cdn picker', () => {
  it('renders from the picker dataset in a custom cell, without a request', async () => {
    const cdn = fakeCdn();
    const { default: EmojiPicker, Emoji } = await freshCdn();
    const local = await dataset('fr');

    const view = render(
      <EmojiPicker
        emojiData={local}
        components={{
          Emoji: ({ emoji, children: _children, ...props }) => (
            <button {...props}>
              <Emoji unified={emoji.unified} emojiStyle="apple" />
            </button>
          ),
        }}
      />,
    );
    await vi.waitFor(() =>
      expect(
        view.container.querySelector('button[data-epr-unified="1f600"] img'),
      ).not.toBeNull(),
    );
    const french = local.emojis.smileys_people.find(
      (emoji) => emoji.u === '1f600',
    )!.n;
    expect(french).toContain(
      view.container.querySelector<HTMLImageElement>(
        'button[data-epr-unified="1f600"] img',
      )!.alt,
    );
    await act(async () => {});
    expect(cdn.urls).toEqual([]);
  });
});

describe('compact reactions with allowExpandReactions={false}', () => {
  const bar = (root: HTMLElement) =>
    root.querySelector('[data-epr-part="reactions"]') as HTMLElement;
  const reactionButtons = (root: HTMLElement) =>
    bar(root).querySelectorAll('[data-epr-part="reaction"] button');
  const retryButton = (root: HTMLElement) =>
    bar(root).querySelector(
      '[data-epr-part="load-error"] button',
    ) as HTMLButtonElement | null;

  async function compactPicker() {
    const { default: EmojiPicker } = await freshCdn();
    return render(
      <EmojiPicker
        reactionsDefaultOpen
        allowExpandReactions={false}
        emojiStyle="native"
      />,
    );
  }

  it('shows loading in the bar, then the reactions', async () => {
    const cdn = fakeCdn();
    cdn.hold();
    const view = await compactPicker();

    await vi.waitFor(() =>
      expect(
        bar(view.container).querySelector('[data-epr-part="loading"]'),
      ).not.toBeNull(),
    );
    expect(bar(view.container).querySelector('[role="status"]')).not.toBeNull();

    await cdn.release();
    await vi.waitFor(() =>
      expect(reactionButtons(view.container).length).toBeGreaterThan(0),
    );
    expect(
      bar(view.container).querySelector('[data-epr-part="loading"]'),
    ).toBeNull();
  });

  it('offline: shows the error and a retry in the bar; retry recovers', async () => {
    const cdn = fakeCdn();
    cdn.offline();
    const view = await compactPicker();

    await vi.waitFor(() => expect(retryButton(view.container)).not.toBeNull());
    expect(bar(view.container).querySelector('[role="alert"]')).not.toBeNull();
    expect(reactionButtons(view.container)).toHaveLength(0);

    cdn.online();
    fireEvent.click(retryButton(view.container)!);
    await vi.waitFor(() =>
      expect(reactionButtons(view.container).length).toBeGreaterThan(0),
    );
    expect(retryButton(view.container)).toBeNull();
    expect(cdn.urls).toHaveLength(2);
  });

  it('timeout: no dataset after the limit shows the retry in the bar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cdn = fakeCdn();
    cdn.hold();
    const view = await compactPicker();
    await vi.waitFor(() => expect(cdn.urls).toHaveLength(1));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CDN_TIMEOUT_MS);
    });
    await vi.waitFor(() => expect(retryButton(view.container)).not.toBeNull());

    cdn.online();
    fireEvent.click(retryButton(view.container)!);
    await vi.waitFor(() =>
      expect(reactionButtons(view.container).length).toBeGreaterThan(0),
    );
  });
});
