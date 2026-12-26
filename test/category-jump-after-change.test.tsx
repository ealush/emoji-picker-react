import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../src';
import * as Picker from '../src/primitives';
import { Categories } from '../src/config/categoryConfig';
import { EmojiData } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

const { SMILEYS_PEOPLE: SMILEYS, ANIMALS_NATURE: ANIMALS } = Categories;
const data: EmojiData = {
  categories: {
    [SMILEYS]: { category: SMILEYS, name: 'Smileys & People' },
    [ANIMALS]: { category: ANIMALS, name: 'Animals & Nature' },
  },
  emojis: {
    [SMILEYS]: [{ n: ['grinning face'], u: '1f600', a: '1' }],
    [ANIMALS]: [{ n: ['cat face'], u: '1f431', a: '1' }],
  },
};

// jsdom has no layout: a section's offset is only read by a jump that
// actually scrolls, so the reads name the jumps that arrived.
let arrived: string[] = [];
const offsetTop = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'offsetTop',
)!;
beforeEach(() => {
  arrived = [];
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      const id = this.getAttribute('data-epr-category');
      if (id) arrived.push(id);
      return 0;
    },
  });
});
afterEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', offsetTop);
});

const wait = (ms: number) =>
  act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function App({
  from,
  to,
  jumps,
}: {
  from: Categories[];
  to: Categories[];
  jumps: string[];
}) {
  const [categories, setCategories] = React.useState(from);
  function Jump() {
    const { jumpToCategory } = Picker.useCategoryNavigation();
    return (
      <button
        onClick={() => {
          setCategories(to);
          jumps.forEach(jumpToCategory);
        }}
      >
        go
      </button>
    );
  }
  const Button = React.useRef(Jump).current;
  return (
    <Picker.Root emojiData={data} categories={categories}>
      <Button />
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
    </Picker.Root>
  );
}

async function go(from: Categories[], to: Categories[], jumps: string[]) {
  render(<App from={from} to={to} jumps={jumps} />);
  await wait(50);
  arrived = [];
  fireEvent.click(screen.getByText('go'));
}

describe('a jump right after changing categories', () => {
  it('reaches a section that the change adds', async () => {
    await go([SMILEYS], [SMILEYS, ANIMALS], [ANIMALS]);
    await wait(100);
    expect(arrived).toEqual([ANIMALS]);
  });

  it('reaches a section that the change moves', async () => {
    await go([SMILEYS, ANIMALS], [ANIMALS, SMILEYS], [SMILEYS]);
    await wait(100);
    expect(arrived).toEqual([SMILEYS]);
  });

  it('is replaced by a newer jump while it waits', async () => {
    await go([SMILEYS], [SMILEYS, ANIMALS], [ANIMALS, SMILEYS]);
    await wait(100);
    expect(arrived).toEqual([SMILEYS]);
  });

  it('gives up on a wrong id after a few frames', async () => {
    await go([SMILEYS], [SMILEYS], ['animal']);
    await wait(500);
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    await wait(100);
    expect(frames).not.toHaveBeenCalled();
    frames.mockRestore();
    expect(arrived).toEqual([]);
  });

  it.each(['wheel', 'touchstart', 'pointerdown', 'keydown'])(
    'is dropped by %s from the user while it waits',
    async (type) => {
      render(<App from={[SMILEYS]} to={[SMILEYS]} jumps={[ANIMALS]} />);
      await wait(50);
      arrived = [];
      fireEvent.click(screen.getByText('go'));
      fireEvent(
        document.querySelector('[data-epr-part="viewport"]')!,
        new Event(type, { bubbles: true }),
      );
      const frames = vi.spyOn(window, 'requestAnimationFrame');
      await wait(100);
      expect(frames.mock.calls.length).toBeLessThanOrEqual(1);
      frames.mockRestore();
    },
  );

  it('reaches a moved section from a tab of the default picker', async () => {
    function Default() {
      const [categories, setCategories] = React.useState([SMILEYS, ANIMALS]);
      return (
        <div onClick={() => setCategories([ANIMALS, SMILEYS])}>
          <EmojiPicker emojiData={data} categories={categories} />
        </div>
      );
    }
    render(<Default />);
    await wait(50);
    arrived = [];
    fireEvent.click(screen.getByRole('tab', { name: 'Smileys & People' }));
    await wait(100);
    expect(arrived).toEqual([SMILEYS]);
  });
});

// A jump still waiting for its section must not act later.
describe('a waiting jump', () => {
  function Waiting({ change }: { change: 'reactions' | 'data' }) {
    const [categories, setCategories] = React.useState([SMILEYS]);
    const [emojiData, setData] = React.useState(data);
    function Controls() {
      const { jumpToCategory } = Picker.useCategoryNavigation();
      const { collapse } = Picker.usePickerMode();
      return (
        <>
          <button onClick={() => jumpToCategory(ANIMALS)}>jump</button>
          <button
            onClick={() =>
              change === 'data' ? setData({ ...data }) : collapse()
            }
          >
            change
          </button>
          <button onClick={() => setCategories([SMILEYS, ANIMALS])}>add</button>
        </>
      );
    }
    const Stable = React.useRef(Controls).current;
    return (
      <Picker.Root emojiData={emojiData} categories={categories}>
        <Stable />
        <Picker.Viewport>
          <Picker.List />
        </Picker.Viewport>
        <Picker.Reactions />
      </Picker.Root>
    );
  }

  it.each(['reactions', 'data'] as const)(
    'is cancelled by a %s change',
    async (change) => {
      render(<Waiting change={change} />);
      await wait(50);
      arrived = [];
      fireEvent.click(screen.getByText('jump'));
      fireEvent.click(screen.getByText('change'));
      fireEvent.click(screen.getByText('add'));
      await wait(200);
      expect(arrived).toEqual([]);
    },
  );

  it('arrives when nothing cancels it', async () => {
    render(<Waiting change="data" />);
    await wait(50);
    arrived = [];
    fireEvent.click(screen.getByText('jump'));
    fireEvent.click(screen.getByText('add'));
    await wait(200);
    expect(arrived).toEqual([ANIMALS]);
  });
});
