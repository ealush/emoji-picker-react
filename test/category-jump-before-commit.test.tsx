import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DefaultPickerConfiguration } from '../src/config/defaultPickerConfiguration';
import * as Picker from '../src/primitives';
import { useNavigationRegistry } from '../src/components/context/PickerContext';
import { NavigationRegistry } from '../src/state/navigationRegistry';
import { Categories } from '../src/config/categoryConfig';
import { EmojiData } from '../src/types/exposedTypes';

vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

// Outside a user event React renders in a later task, and a browser may run
// an animation frame before it (seen in Firefox). Here every frame does.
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

const offsetTop = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'offsetTop',
)!;
const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
afterEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', offsetTop);
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  vi.unstubAllGlobals();
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('a jump asked for before React has rendered the change', () => {
  it('reads the offset of the new order', async () => {
    // A section's offset is its place among the sections.
    const reads: number[] = [];
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get(this: HTMLElement) {
        if (!this.getAttribute('data-epr-category')) return 0;
        const sections = Array.from(
          this.parentElement!.querySelectorAll('[data-epr-category]'),
        ).filter((s) => s.getAttribute('data-epr-category') !== 'search');
        reads.push(sections.indexOf(this));
        return 0;
      },
    });
    let go = () => {};
    function App() {
      const [categories, setCategories] = React.useState([SMILEYS, ANIMALS]);
      function Jump() {
        const { jumpToCategory } = Picker.useCategoryNavigation();
        go = () => {
          setCategories([ANIMALS, SMILEYS]);
          jumpToCategory(ANIMALS);
        };
        return null;
      }
      const Stable = React.useRef(Jump).current;
      return (
        <Picker.Root emojiData={data} categories={categories}>
          <Stable />
          <span>{categories[0]}</span>
          <Picker.Viewport>
            <Picker.List />
          </Picker.Viewport>
        </Picker.Root>
      );
    }
    render(<App />);
    await wait(50);
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
      queueMicrotask(() => run(0));
      return 0;
    });
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
    reads.length = 0;
    go();
    await wait(100);
    expect(screen.getByText(ANIMALS)).toBeTruthy();
    expect(reads).toEqual([0]);
  });
});

describe('a closed picker', () => {
  it('leaves no handle on what it unmounted, and takes a new one', async () => {
    let registry!: NavigationRegistry;
    function Spy() {
      registry = useNavigationRegistry();
      return null;
    }
    // `open` belongs to the default picker, which hands it to Root this way.
    const picker = (open: boolean) => (
      <React.StrictMode>
        <DefaultPickerConfiguration.Provider value={{ open }}>
          <Picker.Root emojiData={data}>
            <Spy />
          </Picker.Root>
        </DefaultPickerConfiguration.Provider>
      </React.StrictMode>
    );
    const runsAtOnce = () => {
      let ran = false;
      registry.afterRender(() => (ran = true));
      return ran;
    };
    const { rerender } = render(picker(true));
    const kept = registry;
    expect(runsAtOnce()).toBe(false);
    rerender(picker(false));
    registry = kept;
    expect(runsAtOnce()).toBe(true);
    rerender(picker(true));
    expect(runsAtOnce()).toBe(false);
  });
});
