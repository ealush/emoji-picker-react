// /data, the standalone Emoji and the primitives.
import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Emoji, EmojiStyle } from '../../src';
import { getEmojiByUnified, searchEmojis } from '../../src/data';
import * as Picker from '../../src/primitives';

import {
  data,
  KNOWN,
  NEW,
  NEW_TONE,
  NEW_TONED,
  provider,
  TONED,
} from './fixture';
import { cell } from './harness';

describe('/data', () => {
  it('returns today’s record for an existing emoji', () => {
    const record = getEmojiByUnified(KNOWN, { emojiData: data })!;
    expect(record).toMatchObject({ unified: KNOWN, emoji: '😀', addedIn: '1' });
    expect(Object.keys(record)).toEqual(
      expect.arrayContaining(['addedIn', 'emoji', 'name', 'names', 'unified']),
    );
    expect(searchEmojis('grin', { emojiData: data })[0]!.unified).toBe(KNOWN);
  });

  it('a dataset that carries new emojis gets them back', () => {
    expect(searchEmojis('zorb', { emojiData: data })[0]!.unified).toBe(NEW);
    expect(getEmojiByUnified(NEW_TONE, { emojiData: data })!.unified).toBe(
      NEW_TONED,
    );
  });
});

describe('standalone <Emoji />', () => {
  it('renders an existing emoji in an image style and natively', () => {
    const view = render(
      <Emoji unified={KNOWN} emojiStyle={EmojiStyle.APPLE} />,
    );
    expect(view.container.querySelector('img')!.src).toContain(
      `emoji-datasource-apple/img/apple/64/${KNOWN}.png`,
    );
    const native = render(<Emoji unified={KNOWN} />); // the default
    expect(native.container.textContent).toBe('😀');
  });

  it('never renders an image without a source', () => {
    const view = render(<Emoji unified={NEW} emojiStyle={EmojiStyle.APPLE} />);
    const img = view.container.querySelector('img');
    expect(img === null || !!img.getAttribute('src')).toBe(true);
  });

  it('natively renders nothing for an id the default data lacks', () => {
    const view = render(<Emoji unified={NEW} />);
    expect(view.container.textContent).toBe('');
  });
});

describe('primitives', () => {
  const root = (props: object) =>
    render(
      <Picker.Root emojiData={data} {...props}>
        <Picker.Search />
        <Picker.Viewport>
          <Picker.List />
        </Picker.Viewport>
      </Picker.Root>,
    );

  it('native shows existing and new, and the payload has a URL', () => {
    const onEmojiClick = vi.fn();
    const view = root({ emojiStyle: EmojiStyle.NATIVE, onEmojiClick });
    expect(cell(view.container, TONED)).not.toBeNull();
    fireEvent.click(cell(view.container, NEW)!);
    expect(onEmojiClick.mock.calls[0]![0].imageUrl).toBeTruthy();
  });

  it('a provider that has the new ones shows them', () => {
    const view = root({ getEmojiUrl: provider });
    expect(cell(view.container, NEW)).not.toBeNull();
  });
});
