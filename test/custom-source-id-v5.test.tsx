import { act, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import type { EmojiClickData, PickerProps } from '../src';
import {
  List,
  Root,
  SearchInput,
  useActiveEmoji,
  Viewport,
} from '../src/primitives';

import { fakeCdn } from './support/fakeCdn';

// Callbacks return a custom emoji id in lowercase in `unified`; `sourceId` is
// the id the app passed, so it can look its own entry up.

const parrot = { id: 'PartyParrot', names: ['party parrot'], imgUrl: 'p.png' };
const customEmojis = [parrot];
// Everything the payload held before sourceId, value for value.
const before = {
  activeSkinTone: 'neutral',
  emoji: 'partyparrot',
  imageUrl: 'p.png',
  isCustom: true,
  names: ['party parrot'],
  unified: 'partyparrot',
  unifiedWithoutSkinTone: 'partyparrot',
};

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

async function pick(element: React.ReactElement, selector: string) {
  const view = render(element);
  await settle();
  const cell = view.container.querySelector<HTMLElement>(selector);
  expect(cell).not.toBeNull();
  fireEvent.click(cell!);
  return view;
}

const cell = 'button[data-epr-unified="partyparrot"]';

function payload(onClick: ReturnType<typeof vi.fn>) {
  expect(onClick).toHaveBeenCalled();
  return onClick.mock.calls[0][0] as EmojiClickData;
}

function expectParrot(data: EmojiClickData) {
  const { getImageUrl, sourceId, ...rest } = data;
  expect(rest).toEqual(before);
  expect(getImageUrl()).toBe('p.png');
  expect(sourceId).toBe('PartyParrot');
}

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('sourceId', () => {
  it.each<[string, PickerProps, string]>([
    ['the grid', {}, cell],
    [
      'recents',
      { suggestedEmojis: ['PARTYPARROT'] },
      `[data-epr-category="suggested"] ${cell}`,
    ],
  ])('is returned from %s', async (_, props, selector) => {
    const onEmojiClick = vi.fn();
    await pick(
      <EmojiPicker
        customEmojis={customEmojis}
        onEmojiClick={onEmojiClick}
        {...props}
      />,
      selector,
    );
    expectParrot(payload(onEmojiClick));
  });

  it('is returned from search results, and recents stay stored as before', async () => {
    const onEmojiClick = vi.fn();
    const view = render(
      <EmojiPicker customEmojis={customEmojis} onEmojiClick={onEmojiClick} />,
    );
    await settle();
    fireEvent.change(view.container.querySelector('input')!, {
      target: { value: 'party parrot' },
    });
    const result = `[data-epr-category="search"] ${cell}`;
    await vi.waitFor(
      () => expect(view.container.querySelector(result)).not.toBeNull(),
      { timeout: 5000 },
    );
    fireEvent.click(view.container.querySelector(result)!);
    expectParrot(payload(onEmojiClick));
    const stored = window.localStorage.getItem('epr_suggested')!;
    expect(stored).toContain('partyparrot');
    expect(stored).not.toContain('PartyParrot');
  });

  // Recents are copies of the record, by two different spreads.
  it('survives the copy made for stored recents, in clicks and useActiveEmoji', async () => {
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify([
        { unified: 'partyparrot', original: 'partyparrot', count: 1 },
      ]),
    );
    let active: EmojiClickData | null = null;
    function Probe() {
      active = useActiveEmoji();
      return null;
    }
    const onEmojiClick = vi.fn();
    const view = render(
      <Root customEmojis={customEmojis} onEmojiClick={onEmojiClick}>
        <Viewport>
          <List />
        </Viewport>
        <Probe />
      </Root>,
    );
    await settle();
    const button = view.container.querySelector<HTMLElement>(
      `[data-epr-category="suggested"] ${cell}`,
    )!;
    act(() => button.focus());
    await settle();
    expectParrot(active!);
    fireEvent.click(button);
    const data = payload(onEmojiClick);
    expectParrot(data);
    expect(JSON.parse(JSON.stringify(data))).toEqual({
      ...before,
      sourceId: 'PartyParrot',
    });
    expectParrot({ ...data });
  });

  it('is returned by onReactionClick', async () => {
    const onReactionClick = vi.fn();
    await pick(
      <EmojiPicker
        customEmojis={customEmojis}
        reactionsDefaultOpen
        reactions={['PartyParrot']}
        onReactionClick={onReactionClick}
      />,
      cell,
    );
    expectParrot(payload(onReactionClick));
  });

  it('is returned from primitives and by useActiveEmoji', async () => {
    let active: EmojiClickData | null = null;
    function Probe() {
      active = useActiveEmoji();
      return null;
    }
    const onEmojiClick = vi.fn();
    const view = render(
      <Root customEmojis={customEmojis} onEmojiClick={onEmojiClick}>
        <SearchInput />
        <Viewport>
          <List />
        </Viewport>
        <Probe />
      </Root>,
    );
    await settle();
    const button = view.container.querySelector<HTMLElement>(cell)!;
    act(() => button.focus());
    await settle();
    expectParrot(active!);
    fireEvent.click(button);
    expectParrot(payload(onEmojiClick));
  });

  it('is returned from /cdn', async () => {
    fakeCdn();
    vi.resetModules();
    const { default: CdnPicker } = await import('../src/cdn');
    const onEmojiClick = vi.fn();
    const view = render(
      <CdnPicker customEmojis={customEmojis} onEmojiClick={onEmojiClick} />,
    );
    await vi.waitFor(() =>
      expect(view.container.querySelector(cell)).not.toBeNull(),
    );
    fireEvent.click(view.container.querySelector(cell)!);
    expectParrot(payload(onEmojiClick));
  });

  it('comes from the same entry as the image when ids differ only in case', async () => {
    const onEmojiClick = vi.fn();
    await pick(
      <EmojiPicker
        customEmojis={[
          parrot,
          { ...parrot, id: 'partyParrot', imgUrl: 'q.png' },
        ]}
        onEmojiClick={onEmojiClick}
      />,
      cell,
    );
    const data = payload(onEmojiClick);
    expect([data.sourceId, data.imageUrl]).toEqual(['partyParrot', 'q.png']);
  });

  it('is absent for standard emojis', async () => {
    const onEmojiClick = vi.fn();
    await pick(
      <EmojiPicker onEmojiClick={onEmojiClick} />,
      'button[data-epr-unified="1f600"]',
    );
    const data = payload(onEmojiClick);
    const keys = [
      'activeSkinTone',
      'emoji',
      'getImageUrl',
      'imageUrl',
      'isCustom',
      'names',
      'unified',
      'unifiedWithoutSkinTone',
    ];
    expect(Object.keys(data).sort()).toEqual(keys);
    expect(Object.keys({ ...data }).sort()).toEqual(keys);
    expect(JSON.stringify(data)).not.toContain('sourceId');
  });
});
