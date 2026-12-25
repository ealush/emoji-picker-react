import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { nativeOnlySource } from '../scripts/imageMetadata';
import EmojiPicker, { Categories, EmojiStyle, Props } from '../src';
import CdnPicker from '../src/cdn';
import { searchEmojis } from '../src/data';
import en from '../src/data/emojis';
import de from '../src/data/emojis-de';
import { isJsdom } from '../src/DomUtils/isJsdom';
import { withNativeOnly } from '../src/nativeOnly';

vi.mock('../src/DomUtils/isJsdom', () => ({ isJsdom: vi.fn(() => true) }));
vi.mock('../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.mocked(isJsdom).mockReturnValue(true);
});

const extended = withNativeOnly(en);
const categories = [Categories.ANIMALS_NATURE];
const orca = () => screen.queryByRole('gridcell', { name: 'orca' });
const picker = (props: Partial<Props> = {}) => (
  <EmojiPicker
    emojiData={extended}
    categories={categories}
    searchValue="orca"
    {...props}
  />
);

function pick(props: Partial<Props>) {
  const onEmojiClick = vi.fn();
  render(picker({ ...props, onEmojiClick }));
  fireEvent.mouseDown(orca()!);
  fireEvent.mouseUp(orca()!);
  fireEvent.click(orca()!);
  return onEmojiClick.mock.calls[0][0];
}

describe('withNativeOnly', () => {
  it('leaves the default datasets and search without them', () => {
    expect(searchEmojis('orca')).toEqual([]);
    expect(searchEmojis('orca', { emojiData: extended })).toHaveLength(1);
  });

  it('returns the same object, with names in the asked locale', () => {
    expect(withNativeOnly(en)).toBe(extended);
    const german = withNativeOnly(de, 'de');
    const names = Object.values(german.emojis)
      .flat()
      .find((emoji) => emoji?.u === '1facd')!.n;
    expect(names).not.toContain('orca whale');
    expect(withNativeOnly(german, 'de').emojis).toEqual(german.emojis);
  });

  // The generated names and tones are copied: an app may edit its dataset.
  it.each<[string, () => typeof en]>([
    ['of another dataset', () => withNativeOnly({ ...en })],
    ['of another locale', () => withNativeOnly(en, 'de')],
    ['of a locale without names', () => withNativeOnly(en, 'xx' as 'en')],
    ['made later', () => withNativeOnly({ ...en })],
  ])('changes no emoji %s', (when, make) => {
    const added = (data: typeof en) =>
      Object.values(data.emojis)
        .flat()
        .filter((emoji) => emoji && 'o' in emoji) as Array<{
        n: string[];
        u: string;
        v?: string[];
      }>;
    const edited = withNativeOnly({ ...en });
    const before = when === 'made later' ? undefined : make();
    const expected = JSON.stringify(added(before ?? extended));
    for (const emoji of added(edited)) {
      emoji.n.unshift('my alias');
      emoji.v?.push('my tone');
    }
    const other = before ?? make();
    expect(added(edited).some((emoji) => emoji.v)).toBe(true);
    expect(JSON.stringify(added(other))).toBe(expected);
    expect(searchEmojis('my alias', { emojiData: other })).toEqual([]);
    expect(searchEmojis('my alias', { emojiData: edited })).not.toEqual([]);
  });

  it('returns the same object for each dataset and locale', () => {
    const own = { ...en };
    const mine = withNativeOnly(own);
    expect(withNativeOnly(own)).toBe(mine);
    expect(withNativeOnly(own, 'de')).not.toBe(mine);
    expect(withNativeOnly(own, 'de')).toBe(withNativeOnly(own, 'de'));
  });

  it.each<[string, Partial<Props>, boolean]>([
    ['native', {}, true],
    ['apple', { emojiStyle: EmojiStyle.APPLE }, false],
    ['own images', { getEmojiUrl: (u) => `/own/${u}.png` }, true],
    [
      'own images without it',
      { getEmojiUrl: () => undefined as unknown as string },
      false,
    ],
  ])('in %s style', (_, props, shown) => {
    render(picker(props));
    expect(orca() !== null).toBe(shown);
  });

  it.each<[string, Partial<Props>, string | undefined]>([
    ['the default URL', {}, ''],
    [
      'its own',
      { emojiStyle: EmojiStyle.NATIVE, getEmojiUrl: (u) => `/${u}` },
      '/1facd',
    ],
    [
      'none of its own',
      {
        emojiStyle: EmojiStyle.NATIVE,
        getEmojiUrl: () => undefined as unknown as string,
      },
      '',
    ],
  ])('reports an imageUrl with %s', (_, props, url) => {
    const data = pick(props);
    expect([data.imageUrl, data.getImageUrl()]).toEqual([url, url]);
  });

  it('keeps them out of image reactions and recents', () => {
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify([{ unified: '1facd', original: '1facd', count: 1 }]),
    );
    const props = {
      emojiStyle: EmojiStyle.APPLE,
      categories: [Categories.SUGGESTED, Categories.ANIMALS_NATURE],
      searchValue: undefined,
    };
    render(picker(props));
    expect(orca()).toBeNull();
    cleanup();
    render(
      picker({ ...props, reactions: ['1facd'], reactionsDefaultOpen: true }),
    );
    expect(screen.queryByRole('button', { name: 'orca' })).toBeNull();
    // Stored as picked: another style shows it again.
    expect(window.localStorage.getItem('epr_suggested')).toContain('1facd');
  });

  it('accepts a locale in any case', () => {
    const german = withNativeOnly(de, 'de');
    expect(withNativeOnly(de, 'DE' as 'de')).toBe(german);
  });

  it.each([
    ['disallowed', ['1facd', '1fac8']],
    ['empty', []],
  ])('asks for no missing image with %s recents', (_, recents) => {
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify(
        recents.map((u) => ({ unified: u, original: u, count: 1 })),
      ),
    );
    const srcs: string[] = [];
    const collect = (records: MutationRecord[]) =>
      records.forEach((record) =>
        record.addedNodes.forEach((node) =>
          (node as Element)
            .querySelectorAll?.('img')
            .forEach((img) => srcs.push(img.getAttribute('src')!)),
        ),
      );
    const seen = new MutationObserver(collect);
    const container = document.body.appendChild(document.createElement('div'));
    seen.observe(container, { childList: true, subtree: true });
    render(
      picker({
        emojiStyle: EmojiStyle.APPLE,
        categories: [Categories.SUGGESTED, Categories.ANIMALS_NATURE],
        searchValue: undefined,
      }),
      { container },
    );
    collect(seen.takeRecords());
    seen.disconnect();
    expect(srcs.some((src) => src.endsWith('/1f435.png'))).toBe(true);
    expect(srcs.filter((src) => /1fac[8d]/.test(src))).toEqual([]);
    container.remove();
  });

  it('keeps them out of the server render', () => {
    vi.mocked(isJsdom).mockReturnValue(false);
    const html = renderToString(
      picker({ reactions: ['1facd', '1f435'], reactionsDefaultOpen: true }),
    );
    expect(html).toContain('monkey face');
    expect(html).not.toContain('aria-label="orca"');
    expect(html).not.toContain('data-epr-unified="1facd"');
  });

  // The same as a version without them reading this one's recents.
  it('is skipped in recents by a picker that did not opt in', () => {
    window.localStorage.setItem(
      'epr_suggested',
      JSON.stringify([
        { unified: '1facd', original: '1facd', count: 2 },
        { unified: '1f435', original: '1f435', count: 1 },
      ]),
    );
    render(
      <EmojiPicker
        categories={[Categories.SUGGESTED, Categories.ANIMALS_NATURE]}
      />,
    );
    expect(orca()).toBeNull();
    expect(
      screen.getAllByRole('gridcell', { name: 'monkey face' }),
    ).toHaveLength(2);
  });

  it('works through /cdn with the same dataset', () => {
    render(
      <CdnPicker
        emojiData={extended}
        categories={categories}
        searchValue="orca"
        emojiStyle={EmojiStyle.APPLE}
      />,
    );
    expect(orca()).toBeNull();
  });

  it('generates each emoji once, with every locale’s names', () => {
    const emoji = (name: string) => ({ n: [name], u: '1fba2', a: '19' });
    const source = nativeOnlySource({
      en: { objects: [emoji('thing')] },
      de: { objects: [emoji('Ding')] },
    });
    expect(source).toContain('[["objects","1fba2","19"]]');
    expect(source).toContain('{"de":[["Ding"]],"en":[["thing"]]}');
  });
});
