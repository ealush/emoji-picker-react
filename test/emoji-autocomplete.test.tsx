import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import * as React from 'react';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

import {
  findEmojiQuery,
  useEmojiAutocomplete,
} from '../src/autocomplete/useEmojiAutocomplete';
import * as Data from '../src/data';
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

describe('review findings', () => {
  it('does not reopen an accepted query on refresh', () => {
    const { hook, press, type } = setup();
    type(':hea');
    press('Enter');
    act(() => hook.result.current.refresh());
    expect(hook.result.current.state).toBeNull();
  });

  it('keeps the highlighted item across a refresh that still lists it', () => {
    let results = [{ unified: 'a' }, { unified: 'b' }];
    const hook = renderHook(() =>
      useEmojiAutocomplete({ search: () => results, onAccept: () => {} }),
    );
    act(() => hook.result.current.update(':hea'));
    act(() => void hook.result.current.onKeyDown(key('ArrowDown')));
    results = [{ unified: 'c' }, { unified: 'a' }, { unified: 'b' }];
    act(() => hook.result.current.refresh());
    expect(hook.result.current.state?.activeIndex).toBe(2);
  });

  it('keeps a dismissed colon closed after Backspace reaches it', () => {
    const { hook, press, type } = setup();
    type(':he');
    press('Escape');
    for (const text of [':h', ':', ':h', ':he']) type(text);
    expect(hook.result.current.state).toBeNull();
    // Deleting the colon and typing it again is a new one.
    for (const text of ['', ':', ':h', ':he']) type(text);
    expect(hook.result.current.state?.query).toBe('he');
  });
});

// The example in the docs, compiled and run as written.
function docsComposer(): React.ComponentType<{
  onSend: (text: string) => void;
}> {
  const doc = readFileSync('docs/v5/PRIMITIVES.md', 'utf8');
  const source = doc
    .slice(doc.indexOf('## Experimental: `:query`'))
    .split('```tsx check\n')[1]!
    .split('```')[0]!;
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
    },
  });
  const modules: Record<string, unknown> = {
    react: React,
    'emoji-picker-react/primitives': Primitives,
    'emoji-picker-react/data': Data,
  };
  const module = { exports: {} as Record<string, never> };
  new Function('require', 'exports', outputText)(
    (name: string) => modules[name],
    module.exports,
  );
  return module.exports.Composer;
}

describe('the docs example', () => {
  function compose() {
    const onSend = vi.fn();
    const Composer = docsComposer();
    const view = render(<Composer onSend={onSend} />);
    const box = view.container.querySelector('textarea')!;
    const type = (value: string, caret = value.length) =>
      fireEvent.change(box, {
        target: { value, selectionStart: caret, selectionEnd: caret },
      });
    const options = () => view.queryAllByRole('option');
    return { view, box, type, options, onSend };
  }

  it('replaces the query at the caret, not the end of the text', () => {
    const { box, type, options } = compose();
    type(':smile see you', ':smile'.length);
    const emoji = options()[0]!.textContent!.split(' ')[0];
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(box.value).toBe(`${emoji} see you`);
  });

  it('closes the list when code clears the text', () => {
    const { view, box, type, options, onSend } = compose();
    type(':smile');
    fireEvent.click(view.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith(':smile');
    expect(options()).toHaveLength(0);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(box.value).toBe('');
  });

  it('can be picked with the mouse without blurring the editor', () => {
    const { box, type, options } = compose();
    type(':smile');
    const option = options()[0]!;
    expect(fireEvent.mouseDown(option)).toBe(false);
    fireEvent.click(option);
    expect(box.value).not.toContain(':smile');
  });
});

it('treats a colon typed over a selection as a new one', () => {
  const { hook, press, type } = setup();
  type(':he');
  press('Escape');
  // An editor reports a selection as no text.
  type(null);
  for (const text of [':', ':h', ':he']) type(text);
  expect(hook.result.current.state?.query).toBe('he');
});

it('does not refresh text that was replaced or selected at the same caret', () => {
  for (const next of ['hey!', null]) {
    const { hook, type } = setup();
    type(':hea');
    act(() => hook.result.current.move(next, 4));
    act(() => hook.result.current.refresh());
    expect(hook.result.current.state).toBeNull();
  }
});
