import assert from 'node:assert/strict';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

import { Categories, SkinTones } from '../../src/types/exposedTypes';
import type { EmojiData } from '../../src/types/exposedTypes';
import { FixtureIntersectionObserver } from '../fixtureDom.js';
import type { Api } from './capabilities-consumer';

const dom = new JSDOM(
  '<!doctype html><html><body><div id="app"></div></body></html>',
  { url: 'http://localhost/', pretendToBeVisual: true },
);
for (const key of [
  'window',
  'document',
  'navigator',
  'Node',
  'Element',
  'HTMLElement',
  'MutationObserver',
  'getComputedStyle',
] as const) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: dom.window[key],
  });
}
globalThis.requestAnimationFrame = (callback) =>
  Number(setTimeout(callback, 0));
globalThis.cancelAnimationFrame = clearTimeout;
globalThis.IntersectionObserver = FixtureIntersectionObserver;
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});
// A minimal layout: 40px cells in a 350x450 viewport, categories stacked.
const proto = dom.window.HTMLElement.prototype;
Object.defineProperty(proto, 'clientHeight', {
  configurable: true,
  get() {
    return this.tagName === 'BUTTON' ? 40 : 450;
  },
});
Object.defineProperty(proto, 'clientWidth', {
  configurable: true,
  get() {
    return this.tagName === 'BUTTON' ? 40 : 350;
  },
});
Object.defineProperty(proto, 'offsetTop', {
  configurable: true,
  get() {
    const name = this.getAttribute('data-name');
    return name === 'animals_nature' ? 200 : 0;
  },
});

const React = await import('react');
const act = Reflect.get(
  React,
  'act',
) as typeof import('react-dom/test-utils').act;
const { createRoot } = await import('react-dom/client');
const { Grid } = (await import(pathToFileURL(process.argv[2]).href)) as {
  Grid: React.ComponentType<Record<string, unknown>>;
};

const data: EmojiData = {
  categories: {
    smileys_people: { category: Categories.SMILEYS_PEOPLE, name: 'Faces' },
    animals_nature: { category: Categories.ANIMALS_NATURE, name: 'Animals' },
  },
  emojis: {
    smileys_people: [
      { u: '1f600', n: ['grinning face'], a: '1' },
      {
        u: '1f44d',
        n: ['thumbs up'],
        a: '0.6',
        v: ['1f44d-1f3fb', '1f44d-1f3fc', '1f44d-1f3fd'],
      },
    ],
    animals_nature: [{ u: '1f98a', n: ['fox'], a: '3' }],
  },
};

let api!: Api;
const container = document.getElementById('app')!;
const root = createRoot(container);
const settle = () =>
  act(async () => new Promise<void>((done) => setTimeout(done, 200)));
let key = 0;
const mount = async (props: Record<string, unknown>, same = false) => {
  if (!same) key += 1;
  await act(async () => {
    root.render(
      React.createElement(Grid, {
        key,
        emojiData: data,
        categories: [Categories.SMILEYS_PEOPLE, Categories.ANIMALS_NATURE],
        report: (next: Api) => {
          api = next;
        },
        ...props,
      }),
    );
  });
  await settle();
};
const cells = () =>
  [...container.querySelectorAll('[role="gridcell"]')].map((cell) =>
    cell.getAttribute('data-epr-unified'),
  );
const ALL = ['1f600', '1f44d', '1f98a'];
const update = async (change: () => void) => {
  await act(async () => change());
  await settle();
};
const passed = (what: string) => console.log(`ok: without its part, ${what}`);

// Controlled searchValue without SearchInput.
await mount({ searchValue: 'fox' });
assert.deepEqual(cells(), ['1f98a']);
assert.equal(api.search.search, 'fox');
assert.equal(api.search.resultCount, 1);
await mount({ searchValue: 'thumbs' }, true);
assert.deepEqual(cells(), ['1f44d']);
await mount({ searchValue: '' }, true);
assert.deepEqual(cells(), ALL);
passed('controlled searchValue filters the grid');

// useSearchActions, uncontrolled then controlled.
const proposals: string[] = [];
const onSearchChange = (value: string) => proposals.push(value);
await mount({ onSearchChange });
await update(() => api.actions.setValue('fox'));
assert.deepEqual(cells(), ['1f98a']);
await update(() => api.actions.clear());
assert.deepEqual(cells(), ALL);
assert.deepEqual(proposals, ['fox', '']);
proposals.length = 0;
await mount({ searchValue: 'thumbs', onSearchChange });
await update(() => api.actions.setValue('fox'));
assert.deepEqual(proposals, ['fox']);
assert.deepEqual(cells(), ['1f44d'], 'a rejected proposal must not filter');
passed('useSearchActions commits, or only proposes when controlled');

// Tones: controlled value and the hook setter.
const tones: string[] = [];
const onSkinToneChange = (tone: string) => tones.push(tone);
await mount({ skinTone: SkinTones.LIGHT, onSkinToneChange });
assert.deepEqual(cells(), ['1f600', '1f44d-1f3fb', '1f98a']);
await mount({ skinTone: SkinTones.MEDIUM, onSkinToneChange }, true);
assert.deepEqual(cells(), ['1f600', '1f44d-1f3fd', '1f98a']);
await update(() => api.tone[1](SkinTones.LIGHT));
assert.deepEqual(tones, [SkinTones.LIGHT]);
assert.equal(api.tone[0], SkinTones.MEDIUM, 'the parent decides');
await mount({ onSkinToneChange });
await update(() => api.tone[1](SkinTones.LIGHT));
assert.deepEqual(cells(), ['1f600', '1f44d-1f3fb', '1f98a']);
passed('tones follow skinTone and useSkinTone');

// Variants belong to the grid: Space opens the menu of a cell.
const clicked: string[] = [];
await mount({
  onEmojiClick: (emoji: { unified: string }) => clicked.push(emoji.unified),
});
const thumbs = container.querySelector<HTMLButtonElement>(
  '[data-epr-unified="1f44d"]',
)!;
await update(() => {
  thumbs.focus();
  thumbs.dispatchEvent(
    new window.KeyboardEvent('keydown', { key: ' ', bubbles: true }),
  );
});
const variant = container.querySelector<HTMLButtonElement>(
  '[data-epr-part="variation-picker"] [data-epr-unified="1f44d-1f3fd"]',
);
assert.ok(variant, 'variant menu did not open');
await update(() => variant.click());
assert.deepEqual(clicked, ['1f44d-1f3fd']);
passed('the variant menu opens and selects');

// External category navigation without CategoryNav.
await mount({});
assert.deepEqual(
  api.navigation.categories.map((category) => category.id),
  ['smileys_people', 'animals_nature'],
);
await update(() => api.navigation.jumpToCategory('animals_nature'));
assert.equal(api.navigation.activeCategory, 'animals_nature');
passed('useCategoryNavigation lists and jumps');

// Load errors and retry without LoadError.
let attempts = 0;
const emojiData = () =>
  ++attempts === 1
    ? Promise.reject(new Error('offline'))
    : Promise.resolve(data);
await mount({ emojiData });
assert.ok(api.data.error, 'load error is not reported');
assert.deepEqual(cells(), []);
await update(() => api.data.retry());
assert.equal(api.data.error, null);
assert.equal(attempts, 2);
assert.deepEqual(cells(), ALL);
passed('a load error is reported and retry recovers');

await act(async () => root.unmount());
dom.window.close();
