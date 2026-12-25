import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import EmojiPicker, { EmojiClickData } from '../../src';
import * as Picker from '../../src/primitives';

vi.mock('../../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

// A dataset loader needs this chunk. Its first import takes real time, which
// the fake clock below does not wait for.
beforeAll(() => import('../../src/hooks/deferredPicker'));
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'Date'],
  });
});
afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

const data: Picker.EmojiData = {
  categories: {
    smileys_people: {
      category: Picker.Categories.SMILEYS_PEOPLE,
      name: 'Faces',
    },
    animals_nature: {
      category: Picker.Categories.ANIMALS_NATURE,
      name: 'Animals',
    },
  },
  emojis: {
    smileys_people: [
      { u: '1f600', n: ['grinning face'], a: '1' },
      { u: '1f920', n: ['cowboy'], a: '1' },
    ],
    animals_nature: [{ u: '1f431', n: ['cat face'], a: '1' }],
  },
};

// In small steps: React applies updates and runs effects between them, and
// each may schedule the next (accept, filter, draw, focus).
async function wait(ms: number) {
  for (let left = ms; left > 0; left -= 10)
    await act(() => vi.advanceTimersByTimeAsync(Math.min(left, 10)));
}
const settle = () => wait(1500);
const input = () =>
  screen.getByLabelText<HTMLInputElement>('Type to search for an emoji');
const type = (value: string) =>
  fireEvent.change(input(), { target: { value } });

type Pick = (emoji: EmojiClickData) => void;

// A parent that takes a while to accept each text, or answers with another.
function Slow({
  delay,
  accept = (value) => value,
  onPick,
}: {
  delay: number;
  accept?: (value: string) => string;
  onPick: Pick;
}) {
  const [value, setValue] = React.useState('');
  return (
    <EmojiPicker
      emojiData={data}
      searchValue={value}
      onSearchChange={(next) =>
        void setTimeout(() => setValue(accept(next)), delay)
      }
      onEmojiClick={onPick}
    />
  );
}

describe('a key pressed before the results arrive', () => {
  for (const delay of [50, 120, 300])
    for (const gap of [20, 110, 150, 250]) {
      it(`Enter: parent accepts after ${delay} ms, keys ${gap} ms apart`, async () => {
        const onPick = vi.fn<Pick>();
        render(<Slow delay={delay} onPick={onPick} />);
        await settle();
        type('c');
        await wait(gap);
        type('ca');
        fireEvent.keyDown(input(), { key: 'Enter' });
        await settle();
        expect(onPick.mock.calls.map(([{ unified }]) => unified)).toEqual([
          '1f431',
        ]);
      });
    }

  it.each([0, 120])(
    'Enter never picks a corrected guess unseen (parent %i ms late)',
    async (delay) => {
      const onPick = vi.fn<Pick>();
      render(<Slow delay={delay} onPick={onPick} />);
      await settle();
      type('cowbyo');
      await wait(10);
      fireEvent.keyDown(input(), { key: 'Enter' });
      await settle();
      expect(screen.getByRole('grid')).toHaveTextContent('cowboy');
      expect(onPick).not.toHaveBeenCalled();
      // Now it is on screen.
      fireEvent.keyDown(input(), { key: 'Enter' });
      await settle();
      expect(onPick.mock.calls.map(([{ unified }]) => unified)).toEqual([
        '1f920',
      ]);
    },
  );

  it('ArrowDown: a slow parent', async () => {
    render(<Slow delay={120} onPick={vi.fn()} />);
    await settle();
    type('c');
    await wait(150);
    type('ca');
    fireEvent.keyDown(input(), { key: 'ArrowDown' });
    await settle();
    expect(document.activeElement).toHaveAttribute('data-epr-unified', '1f431');
  });

  it('is dropped when the user types on', async () => {
    const onPick = vi.fn<Pick>();
    render(<Slow delay={120} onPick={onPick} />);
    await settle();
    type('c');
    fireEvent.keyDown(input(), { key: 'Enter' });
    await wait(20);
    fireEvent.keyDown(input(), { key: 'a' });
    type('ca');
    await settle();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('is dropped when the parent answers with another text', async () => {
    const onPick = vi.fn<Pick>();
    render(<Slow delay={120} accept={() => 'grin'} onPick={onPick} />);
    await settle();
    type('ca');
    fireEvent.keyDown(input(), { key: 'Enter' });
    await settle();
    expect(input().value).toBe('grin');
    expect(onPick).not.toHaveBeenCalled();
  });

  it('stays dropped when the parent returns to the typed text later', async () => {
    const onPick = vi.fn<Pick>();
    let setSearch: (value: string) => void;
    function Rewriting() {
      const [value, setValue] = React.useState('');
      setSearch = setValue;
      return (
        <EmojiPicker
          emojiData={data}
          searchValue={value}
          onSearchChange={() => void setTimeout(() => setValue('grin'), 120)}
          onEmojiClick={onPick}
        />
      );
    }
    render(<Rewriting />);
    await settle();
    type('ca');
    fireEvent.keyDown(input(), { key: 'Enter' });
    await settle();
    expect(input().value).toBe('grin');
    act(() => setSearch('ca'));
    await settle();
    expect(input().value).toBe('ca');
    expect(onPick).not.toHaveBeenCalled();
  });

  it('Enter: three keys, each accepted late', async () => {
    const onPick = vi.fn<Pick>();
    render(<Slow delay={300} onPick={onPick} />);
    await settle();
    for (const value of ['c', 'ca', 'cat']) {
      type(value);
      await wait(value === 'cat' ? 0 : 130);
    }
    fireEvent.keyDown(input(), { key: 'Enter' });
    await settle();
    expect(onPick.mock.calls.map(([{ unified }]) => unified)).toEqual([
      '1f431',
    ]);
  });

  it('Enter: the dataset is still loading', async () => {
    const onPick = vi.fn<Pick>();
    render(
      <EmojiPicker
        emojiData={() =>
          new Promise((resolve) => setTimeout(() => resolve(data), 900))
        }
        onEmojiClick={onPick}
      />,
    );
    await wait(50);
    type('ca');
    await wait(200);
    fireEvent.keyDown(input(), { key: 'Enter' });
    await settle();
    expect(onPick.mock.calls.map(([{ unified }]) => unified)).toEqual([
      '1f431',
    ]);
  });

  it('picks nothing without a query when the dataset arrives', async () => {
    const onPick = vi.fn<Pick>();
    render(
      <EmojiPicker
        emojiData={() =>
          new Promise((resolve) => setTimeout(() => resolve(data), 900))
        }
        onEmojiClick={onPick}
      />,
    );
    await wait(50);
    fireEvent.keyDown(input(), { key: 'Enter' });
    await settle();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('picks nothing when the loaded dataset has no match', async () => {
    const onPick = vi.fn<Pick>();
    render(
      <EmojiPicker
        emojiData={() =>
          new Promise((resolve) => setTimeout(() => resolve(data), 900))
        }
        onEmojiClick={onPick}
      />,
    );
    await wait(50);
    type('zzz');
    fireEvent.keyDown(input(), { key: 'Enter' });
    await settle();
    expect(onPick).not.toHaveBeenCalled();
  });
});
