// Packed ESM consumer (runs inside the scratch install of the tarball).
import assert from 'node:assert';

const primitives = await import('emoji-picker-react/primitives');
for (const key of [
  'Root',
  'Search',
  'SearchInput',
  'LoadError',
  'CategoryNav',
  'Viewport',
  'List',
  'Preview',
] as const) {
  assert.ok(
    primitives[key] && ['function', 'object'].includes(typeof primitives[key]),
    `missing primitive export: ${key}`,
  );
}
console.log('ok: primitives ESM named exports resolve');

const data = await import('emoji-picker-react/data');
assert.strictEqual(typeof data.getEmojiByUnified, 'function');
assert.strictEqual(typeof data.searchEmojis, 'function');
assert.strictEqual(data.getEmojiByUnified('1f600')?.unified, '1f600');
console.log('ok: data ESM named exports resolve');

const { hasEmojiImage, getSupportedEmojiStyles } =
  await import('emoji-picker-react/availability');
assert.strictEqual(hasEmojiImage('1f600', 'facebook'), true);
assert.strictEqual(getSupportedEmojiStyles('00a9-fe0f').length, 3);
const { withNativeOnly } = await import('emoji-picker-react/data/native-only');
const { default: en } = await import('emoji-picker-react/data/emojis-en');
assert.ok(
  data.searchEmojis('orca', { emojiData: withNativeOnly(en) }).length === 1,
);
assert.strictEqual(data.searchEmojis('orca', { emojiData: en }).length, 0);
console.log('ok: availability and data/native-only ESM resolve');

const main = await import('emoji-picker-react');
assert.ok(main.default, 'main ESM default export missing');
console.log('ok: main ESM default export resolves');

const cdn = await import('emoji-picker-react/cdn');
assert.strictEqual(typeof cdn.default, 'function', 'cdn ESM default export');
assert.strictEqual(typeof cdn.cdnEmojiData, 'function', 'cdn cdnEmojiData');
console.log('ok: cdn ESM exports resolve');

// Locale ESM interop (CJS-authored locale file behind the export map).
const locale = await import('emoji-picker-react/data/emojis-es');
const dataset = locale.default ?? locale;
assert.ok(dataset.categories && dataset.emojis, 'locale dataset shape');
console.log('ok: locale ESM interop resolves');

// Locale entry: dynamic import of the package's own dataset subpath.
const locales = await import('emoji-picker-react/locales');
assert.strictEqual(locales.matchEmojiDataLocale(['he', 'ja-JP']), 'ja');
const loadedJa = await locales.emojiDataForLocale('ja')({});
const ja = 'default' in loadedJa ? loadedJa.default : loadedJa;
assert.strictEqual(ja.labels?.searchPlaceholder, '検索');
console.log('ok: locales ESM entry loads a dataset');

console.log('packed ESM consumer: all checks passed');
