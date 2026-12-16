import { act, fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { EmojiData } from '../src/types/exposedTypes';

// Invariant: importing another entry never changes where an existing
// picker's default dataset comes from.
//
//   main, /data   bundled English, registered on import (synchronous)
//   /primitives   bundled English, loaded on demand from this origin
//   /cdn          this version's English JSON from jsDelivr
//
// An explicit `emojiData` always wins. Each test starts from fresh module
// instances (vi.resetModules) and imports the entries in the order under
// test, as an application bundle would evaluate them.
//
// The fake CDN answers with the *Spanish* dataset, so every picker's label
// language shows which source it used: English = bundled, Spanish = CDN.

type Entry = 'main' | 'primitives' | 'cdn';
type Modules = {
  main?: typeof import('../src/index');
  primitives?: typeof import('../src/primitives');
  cdn?: typeof import('../src/cdn');
};

async function importEntries(order: Entry[], into: Modules = {}) {
  for (const entry of order) {
    if (entry === 'main') into.main = await import('../src/index');
    if (entry === 'primitives')
      into.primitives = await import('../src/primitives');
    if (entry === 'cdn') into.cdn = await import('../src/cdn');
  }
  return into;
}

async function fresh(order: Entry[]) {
  vi.resetModules();
  return importEntries(order);
}

async function dataset(locale: string): Promise<EmojiData> {
  return (await import(`../src/data/emojis-${locale}.ts`)).default as EmojiData;
}

// The name each dataset gives 😀, i.e. its accessible label.
const NAMES: Record<string, string> = {};
beforeAll(async () => {
  for (const locale of ['en', 'es', 'fr', 'de']) {
    NAMES[locale] = await grinningName(locale);
  }
  // Sources must be told apart by label.
  expect(new Set(Object.values(NAMES)).size).toBe(4);
});

async function grinningName(locale: string): Promise<string> {
  const data = await dataset(locale);
  const record = data.emojis.smileys_people.find(
    (emoji) => emoji.u === '1f600',
  );
  return record!.n[record!.n.length - 1];
}

// A jsDelivr stand-in: hold, answer or fail every request; count them.
function fakeCdn() {
  const urls: string[] = [];
  let mode: 'answer' | 'hold' | 'offline' = 'answer';
  const held: Array<() => void> = [];
  const fetch = vi.fn(async (url: string) => {
    urls.push(String(url));
    if (mode === 'offline') throw new TypeError('Failed to fetch');
    if (mode === 'hold') await new Promise<void>((go) => held.push(go));
    return new Response(JSON.stringify(await dataset('es')), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetch);
  return {
    urls,
    hold: () => (mode = 'hold'),
    offline: () => (mode = 'offline'),
    online: () => (mode = 'answer'),
    release: async () => {
      mode = 'answer';
      await act(async () => {
        held.splice(0).forEach((go) => go());
      });
    },
  };
}

const grinning = (root: HTMLElement) =>
  root.querySelector('button[data-epr-unified="1f600"]');
const label = (root: HTMLElement) => grinning(root)?.getAttribute('aria-label');
const loading = (root: HTMLElement) =>
  root.querySelector('[data-epr-part="loading"]');
const loadError = (root: HTMLElement) =>
  root.querySelector('[data-epr-part="load-error"]');

function primitivesPicker(
  Picker: NonNullable<Modules['primitives']>,
  props: Partial<React.ComponentProps<typeof Picker.Root>> = {},
) {
  return (
    <Picker.Root emojiStyle="native" {...props}>
      <Picker.Viewport>
        <Picker.List />
        <Picker.Loading>Loading</Picker.Loading>
        <Picker.LoadError />
      </Picker.Viewport>
    </Picker.Root>
  );
}

const PINNED_EN =
  /^https:\/\/cdn\.jsdelivr\.net\/npm\/emoji-picker-react@\d[^/]*\/dist\/data\/emojis-en\.json$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('each entry keeps its own default dataset', () => {
  const orders: Array<[string, Entry[]]> = [
    ['/primitives imported first', ['primitives', 'cdn']],
    ['/cdn imported first', ['cdn', 'primitives']],
  ];

  describe.each(orders)('%s', (_name, order) => {
    it('primitives rendered first, then /cdn after it finished loading', async () => {
      const cdn = fakeCdn();
      const { primitives, cdn: cdnEntry } = await fresh(order);
      const english = NAMES.en;

      const first = render(primitivesPicker(primitives!));
      await vi.waitFor(() => expect(label(first.container)).toBe(english));
      expect(cdn.urls).toEqual([]);

      const Cdn = cdnEntry!.default;
      const second = render(<Cdn emojiStyle="native" />);
      await vi.waitFor(() => expect(label(second.container)).toBe(NAMES.es));
      expect(cdn.urls).toHaveLength(1);
      expect(cdn.urls[0]).toMatch(PINNED_EN);
      expect(label(first.container)).toBe(english);
    });

    it('/cdn rendered first, then primitives after it finished loading', async () => {
      const cdn = fakeCdn();
      const { primitives, cdn: cdnEntry } = await fresh(order);
      const Cdn = cdnEntry!.default;

      const first = render(<Cdn emojiStyle="native" />);
      await vi.waitFor(() => expect(label(first.container)).toBe(NAMES.es));

      const second = render(primitivesPicker(primitives!));
      await vi.waitFor(() => expect(label(second.container)).toBe(NAMES.en));
      expect(cdn.urls).toHaveLength(1);
    });

    it('both mounted while the CDN request is still pending', async () => {
      const cdn = fakeCdn();
      cdn.hold();
      const { primitives, cdn: cdnEntry } = await fresh(order);
      const Cdn = cdnEntry!.default;

      const a = render(<Cdn emojiStyle="native" />);
      const b = render(primitivesPicker(primitives!));
      const c = render(<Cdn emojiStyle="native" />);
      expect(loading(a.container)).not.toBeNull();

      // The bundled source finishes on its own while the CDN still waits.
      await vi.waitFor(() => expect(label(b.container)).toBe(NAMES.en));
      expect(loading(a.container)).not.toBeNull();

      await cdn.release();
      await vi.waitFor(() => {
        expect(label(a.container)).toBe(NAMES.es);
        expect(label(c.container)).toBe(NAMES.es);
      });
      // One request for every `/cdn` picker; none for primitives.
      expect(cdn.urls).toHaveLength(1);
    });

    it('both mounted while both sources are still pending', async () => {
      const cdn = fakeCdn();
      const { primitives, cdn: cdnEntry } = await fresh(order);
      const Cdn = cdnEntry!.default;

      const a = render(primitivesPicker(primitives!));
      const b = render(<Cdn emojiStyle="native" />);
      expect(loading(a.container)).not.toBeNull();
      expect(loading(b.container)).not.toBeNull();

      await vi.waitFor(() => {
        expect(label(a.container)).toBe(NAMES.en);
        expect(label(b.container)).toBe(NAMES.es);
      });
      expect(cdn.urls).toHaveLength(1);
    });

    it('the CDN offline: /cdn shows its error, primitives keep working', async () => {
      const cdn = fakeCdn();
      cdn.offline();
      const { primitives, cdn: cdnEntry } = await fresh(order);
      const Cdn = cdnEntry!.default;

      const a = render(<Cdn emojiStyle="native" />);
      const b = render(primitivesPicker(primitives!));
      await vi.waitFor(() => expect(loadError(a.container)).not.toBeNull());
      await vi.waitFor(() => expect(label(b.container)).toBe(NAMES.en));

      // Back online: retry recovers the `/cdn` picker alone.
      cdn.online();
      fireEvent.click(loadError(a.container)!.querySelector('button')!);
      await vi.waitFor(() => expect(label(a.container)).toBe(NAMES.es));
      expect(label(b.container)).toBe(NAMES.en);
      expect(cdn.urls).toHaveLength(2);
    });
  });
});

describe('the main entry and /cdn', () => {
  it.each([
    ['main imported first', ['main', 'cdn'] as Entry[]],
    ['/cdn imported first', ['cdn', 'main'] as Entry[]],
  ])('%s: each picker keeps its own source', async (_name, order) => {
    const cdn = fakeCdn();
    const { main, cdn: cdnEntry } = await fresh(order);
    const Main = main!.default;
    const Cdn = cdnEntry!.default;

    // Main renders synchronously from its bundled dataset, no request.
    const a = render(<Main emojiStyle={main!.EmojiStyle.NATIVE} />);
    expect(loading(a.container)).toBeNull();
    expect(label(a.container)).toBe(NAMES.en);
    expect(cdn.urls).toEqual([]);

    // The bundled dataset is in memory, yet `/cdn` still uses the CDN.
    const b = render(<Cdn emojiStyle="native" />);
    expect(loading(b.container)).not.toBeNull();
    await vi.waitFor(() => expect(label(b.container)).toBe(NAMES.es));
    expect(cdn.urls).toHaveLength(1);
    expect(label(a.container)).toBe(NAMES.en);
  });
});

describe('entries imported after the first render', () => {
  it('importing /cdn later changes nothing for a rendered primitives picker', async () => {
    const cdn = fakeCdn();
    const modules = await fresh(['primitives']);
    const english = NAMES.en;
    const picker = primitivesPicker(modules.primitives!);
    const view = render(picker);
    await vi.waitFor(() => expect(label(view.container)).toBe(english));

    await importEntries(['cdn'], modules);
    view.rerender(primitivesPicker(modules.primitives!));
    const another = render(primitivesPicker(modules.primitives!));
    expect(label(view.container)).toBe(english);
    expect(label(another.container)).toBe(english);
    expect(cdn.urls).toEqual([]);

    const Cdn = modules.cdn!.default;
    const late = render(<Cdn emojiStyle="native" />);
    await vi.waitFor(() => expect(label(late.container)).toBe(NAMES.es));
    expect(cdn.urls).toHaveLength(1);
  });

  it('importing /primitives or main later changes nothing for a pending /cdn picker', async () => {
    const cdn = fakeCdn();
    cdn.hold();
    const modules = await fresh(['cdn']);
    const Cdn = modules.cdn!.default;
    const view = render(<Cdn emojiStyle="native" />);
    expect(loading(view.container)).not.toBeNull();

    await importEntries(['primitives', 'main'], modules);
    const prim = render(primitivesPicker(modules.primitives!));
    // Main registered the bundled dataset synchronously on import.
    expect(label(prim.container)).toBe(NAMES.en);
    expect(loading(view.container)).not.toBeNull();

    await cdn.release();
    await vi.waitFor(() => expect(label(view.container)).toBe(NAMES.es));
    expect(cdn.urls).toHaveLength(1);
  });
});

describe('the shared /cdn request', () => {
  it("unmounting one picker does not cancel another's request", async () => {
    const cdn = fakeCdn();
    cdn.hold();
    const { cdn: cdnEntry } = await fresh(['cdn']);
    const Cdn = cdnEntry!.default;

    const leaving = render(<Cdn emojiStyle="native" />);
    const staying = render(<Cdn emojiStyle="native" />);
    leaving.unmount();
    await cdn.release();
    await vi.waitFor(() => expect(label(staying.container)).toBe(NAMES.es));
    expect(cdn.urls).toHaveLength(1);
  });
});

describe('an explicit emojiData overrides every default', () => {
  const cases: Array<[string, Entry[]]> = [
    ['main', ['main', 'primitives', 'cdn']],
    ['primitives', ['cdn', 'primitives', 'main']],
    ['cdn', ['primitives', 'main', 'cdn']],
  ];

  async function renderEntry(
    entry: string,
    modules: Modules,
    emojiData: unknown,
  ) {
    if (entry === 'primitives') {
      return render(
        primitivesPicker(modules.primitives!, {
          emojiData: emojiData as never,
        }),
      );
    }
    const Picker = (entry === 'main' ? modules.main! : modules.cdn!).default;
    return render(
      <Picker emojiStyle="native" emojiData={emojiData as never} />,
    );
  }

  it.each(cases)(
    '%s: a dataset object renders it synchronously',
    async (entry, order) => {
      const cdn = fakeCdn();
      const modules = await fresh(order);
      const view = await renderEntry(entry, modules, await dataset('fr'));
      expect(loading(view.container)).toBeNull();
      expect(label(view.container)).toBe(NAMES.fr);
      expect(cdn.urls).toEqual([]);
    },
  );

  it.each(cases)(
    '%s: a loader is the only source used',
    async (entry, order) => {
      const cdn = fakeCdn();
      const modules = await fresh(order);
      const de = await dataset('de');
      const loader = vi.fn(async () => ({ default: de }));
      const view = await renderEntry(entry, modules, loader);
      await vi.waitFor(() => expect(label(view.container)).toBe(NAMES.de));
      expect(loader).toHaveBeenCalledTimes(1);
      expect(cdn.urls).toEqual([]);
    },
  );
});
