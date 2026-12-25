import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  findEmojiQuery,
  useEmojiAutocomplete,
} from '../src/autocomplete/useEmojiAutocomplete';
import * as Primitives from '../src/primitives';

const key = (name: string, extra: object = {}) => ({
  key: name,
  keyCode: 0,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  preventDefault: vi.fn(),
  stopPropagation: vi.fn(),
  ...extra,
});

function setup() {
  const onAccept = vi.fn();
  const search = vi.fn((query: string) =>
    query.startsWith('he') ? ['heart', 'headphones'] : [],
  );
  const hook = renderHook(() => useEmojiAutocomplete({ search, onAccept }));
  const press = (name: string, extra?: object) => {
    let used = false;
    act(() => {
      used = hook.result.current.onKeyDown(key(name, extra));
    });
    return used;
  };
  const type = (text: string | null) =>
    act(() => hook.result.current.update(text));
  const move = (text: string | null) =>
    act(() => hook.result.current.move(text));
  return { hook, onAccept, search, press, type, move };
}

describe('findEmojiQuery', () => {
  it('opens only on a colon that starts a word', () => {
    expect(findEmojiQuery('a :heart red')).toEqual({
      query: 'heart red',
      length: 10,
    });
    for (const text of [
      'me@x.com:',
      'https://ex',
      'at 10:30',
      '\\:smile',
      ':D',
      ':heart, so',
      ':one two three four',
    ]) {
      expect(findEmojiQuery(text), text).toBeNull();
    }
  });
});

describe('useEmojiAutocomplete', () => {
  it('moves with the arrows and accepts the active item', () => {
    const { hook, onAccept, press, type } = setup();
    type('hi :hea');
    expect(press('ArrowUp')).toBe(true);
    expect(hook.result.current.state?.activeIndex).toBe(1);
    expect(press('Enter')).toBe(true);
    expect(onAccept).toHaveBeenCalledWith('headphones', 4);
    expect(hook.result.current.state).toBeNull();
  });

  it('keeps a dismissed colon closed until a new one is typed', () => {
    const { hook, press, type } = setup();
    type(':hea');
    press('Escape');
    type(':hear');
    expect(hook.result.current.state).toBeNull();
    type('');
    type(':hea');
    expect(hook.result.current.state?.query).toBe('hea');
  });

  it('never opens on a caret move, and closes when the query is left', () => {
    const { hook, move, type } = setup();
    move(':hea');
    expect(hook.result.current.state).toBeNull();
    type(':hea');
    move(':hea');
    expect(hook.result.current.state?.query).toBe('hea');
    move(':he');
    expect(hook.result.current.state).toBeNull();
  });

  it('leaves keys to the editor when closed, composing or modified', () => {
    const { press, type } = setup();
    expect(press('Enter')).toBe(false);
    type(':hea');
    expect(press('Enter', { isComposing: true })).toBe(false);
    expect(press('Enter', { shiftKey: true })).toBe(false);
    expect(press('a')).toBe(false);
  });

  it('closes on null and on no matches, and refreshes', () => {
    const { hook, search, type } = setup();
    type(':zz');
    expect(hook.result.current.state).toBeNull();
    type(':hea');
    act(() => hook.result.current.refresh());
    expect(search).toHaveBeenCalledTimes(3);
    type(null);
    expect(hook.result.current.state).toBeNull();
  });
});

it('exports the hook from /primitives, and keeps the trigger rule internal', () => {
  expect(Primitives.useEmojiAutocomplete).toBe(useEmojiAutocomplete);
  expect(Primitives).not.toHaveProperty('findEmojiQuery');
});
