// Values the picker has always treated as the same configuration, so that a
// rerender with one for the other rebuilds nothing.
import { describe, expect, it } from 'vitest';

import { compareConfig } from '../src/config/compareConfig';

const same = (prev: object, next: object) =>
  compareConfig(prev as never, next as never);

const custom = { id: 'a', names: ['a'], imgUrl: 'a.png' };

describe('compareConfig treats as unchanged', () => {
  it.each([
    ['a missing custom emoji group and an empty one', [custom], 'customEmojis'],
    [
      'a missing category group and an empty one',
      [{ category: 'custom', name: 'C' }],
      'categories',
    ],
  ])('%s', (_name, list, key) => {
    const withGroup = list.map((entry) => ({ ...entry, group: '' }));
    expect(same({ [key]: list }, { [key]: withGroup })).toBe(true);
  });

  it.each(['customEmojis', 'categories'])('no %s and an empty list', (key) => {
    expect(same({}, { [key]: [] })).toBe(true);
    expect(same({ [key]: null }, { [key]: [] })).toBe(true);
  });

  it('fields of an entry that the picker does not read', () => {
    expect(
      same(
        { customEmojis: [custom] },
        { customEmojis: [{ ...custom, extra: () => 1 }] },
      ),
    ).toBe(true);
  });
});
