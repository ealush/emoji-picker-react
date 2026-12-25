// A dataset that arrives late answers the open query again. The row the user
// arrowed to must stay the one Enter inserts.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useEmojiAutocomplete } from '../demo/composer/src/autocomplete/useEmojiAutocomplete';

describe.each([
  ['moved down', ['a', 'new', 'b'], 'b'],
  ['gone', ['a', 'c'], 'a'],
])('refresh with the highlighted emoji %s', (_, later, expected) => {
  it(`Enter inserts ${expected}`, () => {
    let items = ['a', 'b'];
    const onAccept = vi.fn();
    const hook = renderHook(() =>
      useEmojiAutocomplete<string>({
        search: () => items,
        idOf: (item) => item,
        onAccept,
      }),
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
    act(() => hook.result.current.update(':heart'));
    press('ArrowDown');
    items = later;
    act(() => hook.result.current.refresh());
    press('Enter');
    expect(onAccept).toHaveBeenCalledWith(expected, ':heart'.length);
  });
});
