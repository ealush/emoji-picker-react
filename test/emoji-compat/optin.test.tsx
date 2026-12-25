// An app that opted in: withNativeOnly(emojiData). The added emojis have no
// image, so imageUrl is '' for them and image styles leave them out without
// requesting a file, unless the app's getEmojiUrl gives one.
import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import datasource from '../../node_modules/emoji-datasource/emoji.json';
import EmojiPicker, {
  Emoji,
  type EmojiClickData,
  EmojiStyle,
  SuggestionMode,
} from '../../src';
import { getEmojiByUnified, searchEmojis } from '../../src/data';
import de from '../../src/data/emojis-de';
import es from '../../src/data/emojis-es';
import ja from '../../src/data/emojis-ja';
import * as Picker from '../../src/primitives';

import { STYLES } from './fixture';
import { cell, search, sources, visible } from './harness';
import {
  availability,
  EN,
  entries,
  exported,
  load,
  needs,
  optedIn,
  small,
} from './optin';

afterEach(() => localStorage.clear());

const needsData = needs('./data/native-only');
const needsAvailability = needs('./availability');
const THUMB = '1f44d';

type Props = Record<string, unknown>;
const picker = (props: Props) => render(<EmojiPicker {...(props as object)} />);

async function app(keep: string[] = [THUMB]) {
  const { data, added } = await optedIn(small(EN, ...keep));
  const plain = added.find((e) => !e.v)!;
  const toned = added.find((e) => e.v)!;
  return { data, added, plain, toned };
}

const imagesOf = (root: HTMLElement, unified: string) =>
  sources(root).filter((src) => !src || src.includes(unified));

it.each(['./data/native-only', './availability'] as const)(
  '%s: reachable once package.json exports it',
  async (name) => {
    if (exported(name)) await expect(load(name)).resolves.toBeTruthy();
  },
);

describe('the data', () => {
  needsData('adds 17 emojis and leaves the given data alone', async () => {
    const before = JSON.stringify(EN);
    const { added } = await optedIn(EN);
    expect(added).toHaveLength(17);
    expect(JSON.stringify(EN)).toBe(before);
  });

  needsData.each([
    ['de', de],
    ['es', es],
    ['ja', ja],
  ])('%s: keeps its own names and gets the same 17', async (_, locale) => {
    const base = locale as unknown as typeof EN;
    const { data, added } = await optedIn(base);
    const english = await optedIn(EN);
    expect(added.map((e) => e.u).sort()).toEqual(
      english.added.map((e) => e.u).sort(),
    );
    expect(added.every((e) => e.n.length > 0 && e.n.every(Boolean))).toBe(true);
    expect(getEmojiByUnified(THUMB, { emojiData: data })!.names).toEqual(
      getEmojiByUnified(THUMB, { emojiData: base })!.names,
    );
  });

  needsData('/data finds them and their tones', async () => {
    const { data, plain, toned } = await app();
    const found = searchEmojis(plain.n.at(-1)!, { emojiData: data });
    expect(found.map((e) => e.unified)).toContain(plain.u);
    expect(getEmojiByUnified(toned.v![2]!, { emojiData: data })!.unified).toBe(
      toned.u,
    );
  });
});

describe('availability', () => {
  needsAvailability('matches the image sets, tones included', async () => {
    const { hasEmojiImage, getSupportedEmojiStyles } = await availability();
    const flags = new Map<string, Record<string, unknown>>();
    for (const emoji of datasource) {
      flags.set(emoji.unified.toLowerCase(), emoji);
      for (const tone of Object.values(emoji.skin_variations ?? {}))
        flags.set(tone.unified.toLowerCase(), tone);
    }
    const wrong: string[] = [];
    for (const { u, v } of entries(EN))
      for (const id of [u, ...(v ?? [])]) {
        const has = flags.get(id);
        if (!has) continue;
        const sets = STYLES.filter((s) => has[`has_img_${s}`]);
        if (
          STYLES.some((s) => hasEmojiImage(id, s) !== sets.includes(s)) ||
          getSupportedEmojiStyles(id).sort().join() !== [...sets].sort().join()
        )
          wrong.push(id);
      }
    expect(wrong).toEqual([]);
  });

  needsAvailability('no set has any of the added ones', async () => {
    const { hasEmojiImage, getSupportedEmojiStyles } = await availability();
    const { added } = await optedIn(EN);
    for (const { u, v } of added)
      for (const id of [u, ...(v ?? [])]) {
        expect(getSupportedEmojiStyles(id)).toEqual([]);
        for (const style of STYLES)
          expect(hasEmojiImage(id, style)).toBe(false);
      }
  });
});

describe('native', () => {
  needsData('shows them; a pick has an empty imageUrl', async () => {
    const { data, plain, toned } = await app();
    const onEmojiClick = vi.fn<(emoji: EmojiClickData) => void>();
    const view = picker({ emojiData: data, onEmojiClick });
    expect(cell(view.container, toned.u)).not.toBeNull();
    fireEvent.click(cell(view.container, plain.u)!);
    const emoji = onEmojiClick.mock.calls[0]![0];
    expect(emoji.emoji).not.toBe('');
    expect(emoji.imageUrl).toBe('');
    expect(emoji.getImageUrl()).toBe('');
    for (const style of STYLES)
      expect(emoji.getImageUrl(style as EmojiStyle)).toBe('');
  });

  needsData('an existing emoji still resolves to Apple', async () => {
    const { data } = await app();
    const onEmojiClick = vi.fn<(emoji: EmojiClickData) => void>();
    const view = picker({ emojiData: data, onEmojiClick });
    fireEvent.click(cell(view.container, THUMB)!);
    expect(onEmojiClick.mock.calls[0]![0].imageUrl).toContain(
      `apple/64/${THUMB}.png`,
    );
  });

  needsData('search finds them', async () => {
    const { data, plain } = await app();
    const view = picker({ emojiData: data });
    await search(view.container, plain.n.at(-1)!);
    expect(visible(view.container)).toContain(plain.u);
  });

  needsData('a reaction reports an empty imageUrl', async () => {
    const { data, plain } = await app();
    const onReactionClick = vi.fn<(emoji: EmojiClickData) => void>();
    const view = picker({
      emojiData: data,
      reactionsDefaultOpen: true,
      reactions: [plain.u],
      onReactionClick,
    });
    fireEvent.click(cell(view.container, plain.u)!);
    expect(onReactionClick.mock.calls[0]![0].imageUrl).toBe('');
  });
});

describe('image styles', () => {
  needsData.each(STYLES)('%s: hides them, requests nothing', async (style) => {
    const { data, plain, toned } = await app();
    const view = picker({ emojiData: data, emojiStyle: style });
    expect(cell(view.container, THUMB)).not.toBeNull();
    for (const { u } of [plain, toned]) {
      expect(cell(view.container, u)).toBeNull();
      expect(imagesOf(view.container, u)).toEqual([]);
    }
  });

  needsData('search and reactions leave them out', async () => {
    const { data, plain } = await app();
    const view = picker({ emojiData: data, emojiStyle: EmojiStyle.APPLE });
    await search(view.container, plain.n.at(-1)!);
    expect(visible(view.container)).not.toContain(plain.u);
    view.unmount();
    const reactions = picker({
      emojiData: data,
      emojiStyle: EmojiStyle.APPLE,
      reactionsDefaultOpen: true,
      reactions: [plain.u, THUMB],
    });
    expect(cell(reactions.container, plain.u)).toBeNull();
    expect(cell(reactions.container, THUMB)).not.toBeNull();
    expect(imagesOf(reactions.container, plain.u)).toEqual([]);
  });

  needsData('native picks, with a tone, stay out of recents', async () => {
    const { data, plain, toned } = await app();
    const recents = {
      emojiData: data,
      suggestedEmojisMode: SuggestionMode.RECENT,
    };
    const native = picker(recents);
    fireEvent.click(cell(native.container, plain.u)!);
    native.unmount();
    const tone = toned.v![2]!;
    const saved = JSON.parse(localStorage.getItem('epr_suggested')!);
    saved.push({ unified: tone, original: toned.u, count: 1 });
    localStorage.setItem('epr_suggested', JSON.stringify(saved));

    const again = picker(recents);
    expect(cell(again.container, plain.u)).not.toBeNull();
    expect(cell(again.container, tone)).not.toBeNull();
    again.unmount();
    const images = picker({ ...recents, emojiStyle: EmojiStyle.APPLE });
    for (const id of [plain.u, tone]) {
      expect(cell(images.container, id)).toBeNull();
      expect(imagesOf(images.container, id)).toEqual([]);
    }
    expect(localStorage.getItem('epr_suggested')).toContain(tone);
  });

  needsData('primitives hide them too', async () => {
    const { data, plain } = await app();
    const view = render(
      <Picker.Root emojiData={data} emojiStyle={EmojiStyle.GOOGLE}>
        <Picker.Viewport>
          <Picker.List />
        </Picker.Viewport>
      </Picker.Root>,
    );
    expect(cell(view.container, THUMB)).not.toBeNull();
    expect(cell(view.container, plain.u)).toBeNull();
  });

  // As today, and as decided to stay: asked for, then removed on error.
  needsData('facebook’s older gaps are unchanged', async () => {
    const gap = datasource
      .find((e) => !e.has_img_facebook && !/^(2640|2642|2695)/.test(e.unified))!
      .unified.toLowerCase();
    const { data } = await app([gap]);
    const view = picker({ emojiData: data, emojiStyle: EmojiStyle.FACEBOOK });
    fireEvent.error(cell(view.container, gap)!.querySelector('img')!);
    expect(cell(view.container, gap)).toBeNull();
  });
});

describe('getEmojiUrl', () => {
  const url = (u: string, s: string) => `https://images.test/${s}/${u}.png`;

  needsData('one that gives a file shows the emoji and names it', async () => {
    const { data, plain } = await app();
    const onEmojiClick = vi.fn<(emoji: EmojiClickData) => void>();
    const view = picker({ emojiData: data, getEmojiUrl: url, onEmojiClick });
    expect(cell(view.container, plain.u)!.querySelector('img')!.src).toBe(
      url(plain.u, 'apple'),
    );
    fireEvent.click(cell(view.container, plain.u)!);
    expect(onEmojiClick.mock.calls[0]![0].imageUrl).toBe(url(plain.u, 'apple'));
  });

  needsData('one that returns undefined for them hides them', async () => {
    const { data, plain } = await app();
    const view = picker({
      emojiData: data,
      getEmojiUrl: (u: string, s: string) =>
        u === plain.u ? undefined : url(u, s),
    });
    expect(cell(view.container, plain.u)).toBeNull();
    expect(cell(view.container, THUMB)).not.toBeNull();
    expect(sources(view.container).every(Boolean)).toBe(true);
  });

  needsData('it can have a file for one style only', async () => {
    const { data, plain } = await app();
    const onEmojiClick = vi.fn<(emoji: EmojiClickData) => void>();
    const view = picker({
      emojiData: data,
      emojiStyle: EmojiStyle.GOOGLE,
      getEmojiUrl: (u: string, s: string) =>
        u === plain.u && s !== 'google' ? undefined : url(u, s),
      onEmojiClick,
    });
    fireEvent.click(cell(view.container, plain.u)!);
    const emoji = onEmojiClick.mock.calls[0]![0];
    expect(emoji.imageUrl).toBe(url(plain.u, 'google'));
    expect(emoji.getImageUrl(EmojiStyle.APPLE)).toBeFalsy();
  });
});

// <Emoji /> takes no data and opting in has no global effect, so an added
// emoji is to it what any unknown id is.
describe('standalone <Emoji />', () => {
  const UNKNOWN = '1fadd'; // in no dataset
  const custom = [
    { emojiStyle: EmojiStyle.APPLE, emojiUrl: 'https://images.test/x.png' },
    {
      emojiStyle: EmojiStyle.APPLE,
      getEmojiUrl: (u: string) => `https://images.test/${u}.png`,
    },
  ];
  const draw = (unified: string, props: object) => {
    const view = render(<Emoji unified={unified} {...props} />);
    const html = view.container.innerHTML.split(unified).join('ID');
    view.unmount();
    return html;
  };

  needsData('native: renders nothing for an added emoji', async () => {
    const { plain } = await app();
    expect(draw(plain.u, {})).toBe(draw(UNKNOWN, {}));
    const view = render(<Emoji unified={plain.u} />);
    expect(view.container.textContent).toBe('');
  });

  needsData('image style: no request and no empty source', async () => {
    const { plain } = await app();
    const view = render(
      <Emoji unified={plain.u} emojiStyle={EmojiStyle.APPLE} />,
    );
    expect(sources(view.container)).toEqual([]);
  });

  needsData.each(custom)(
    'with the app’s own URL, as for any unknown id (%#)',
    async (props) => {
      const { plain } = await app();
      expect(draw(plain.u, props)).toBe(draw(UNKNOWN, props));
    },
  );
});

describe('withNativeOnly is pure', () => {
  needsData('changes neither its input nor the default data', async () => {
    const base = small(EN, THUMB);
    const input = JSON.stringify(base);
    const defaults = JSON.stringify(EN);
    const { data, added } = await optedIn(base);
    expect(data).not.toBe(base);
    expect(JSON.stringify(base)).toBe(input);
    expect(JSON.stringify(EN)).toBe(defaults);
    for (const { u } of added) expect(getEmojiByUnified(u)).toBeUndefined();
  });

  needsData('changes no other picker on the page', async () => {
    const base = small(EN, THUMB);
    const other = picker({ emojiData: base });
    const ids = () =>
      Array.from(other.container.querySelectorAll('[data-epr-unified]'), (el) =>
        el.getAttribute('data-epr-unified'),
      );
    const before = ids();
    const { data, added } = await optedIn(base);
    const opted = picker({ emojiData: data });
    const later = picker({ emojiData: base });
    expect(cell(opted.container, added[0]!.u)).not.toBeNull();
    expect(ids()).toEqual(before);
    for (const { u } of added) {
      expect(cell(other.container, u)).toBeNull();
      expect(cell(later.container, u)).toBeNull();
    }
  });
});
