// The composer demo's hook (the registry ships the same file) must not reopen
// what the user has accepted or dismissed.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useEmojiAutocomplete } from '../demo/composer/src/autocomplete/useEmojiAutocomplete';

function setup() {
  const hook = renderHook(() =>
    useEmojiAutocomplete({ search: () => ['heart'], onAccept: () => {} }),
  );
  const press = (key: string) =>
    act(() => {
      hook.result.current.onKeyDown({
        key,
        keyCode: 0,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      });
    });
  const type = (text: string) => act(() => hook.result.current.update(text));
  return { hook, press, type };
}

describe('autocomplete does not reopen', () => {
  it('an accepted query, on refresh', () => {
    const { hook, press, type } = setup();
    type(':hea');
    press('Enter');
    act(() => hook.result.current.refresh());
    expect(hook.result.current.state).toBeNull();
  });

  it('text that was replaced or selected at the same caret, on refresh', () => {
    for (const next of ['hey!', null]) {
      const { hook, type } = setup();
      type(':hea');
      act(() => hook.result.current.move(next, 4));
      act(() => hook.result.current.refresh());
      expect(hook.result.current.state).toBeNull();
    }
  });

  it('a dismissed colon, after Backspace reaches it', () => {
    const { hook, press, type } = setup();
    type(':he');
    press('Escape');
    for (const text of [':h', ':', ':h', ':he']) type(text);
    expect(hook.result.current.state).toBeNull();
    for (const text of ['', ':', ':h', ':he']) type(text);
    expect(hook.result.current.state?.query).toBe('he');
  });

  it('but a colon typed over a selection is a new one', () => {
    const { hook, press, type } = setup();
    type(':he');
    press('Escape');
    // Both editors report a selection as no text.
    act(() => hook.result.current.update(null));
    for (const text of [':', ':s', ':sm']) type(text);
    expect(hook.result.current.state?.query).toBe('sm');
  });
});
