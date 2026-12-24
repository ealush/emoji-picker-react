import { fireEvent, render } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Imports only the CDN entry: nothing registers the bundled dataset or
// its lazy chunk, exactly as in an application bundle that uses the CDN entry.
import { getRegisteredDefaultEmojiData } from '../src/data/defaultEmojiData';
import EmojiPicker, {
  cdnEmojiData,
  EmojiStyle,
  emojiByUnified,
} from '../src/cdn';
import { CDN_TIMEOUT_MS, fetchEmojiData } from '../src/cdn/cdnEmojiData';

import { localeModule } from './support/fakeCdn';

const grinning = (container: HTMLElement) =>
  container.querySelector('button[data-epr-unified="1f600"]');
const part = (container: HTMLElement, name: string) =>
  container.querySelector(`[data-epr-part="${name}"]`);

async function english() {
  return (await import('../src/data/emojis-en')).default;
}

function respond(body: string, status = 200) {
  return Promise.resolve(new Response(body, { status }));
}

const { version } = JSON.parse(
  readFileSync(resolve(__dirname, '../package.json'), 'utf8'),
) as { version: string };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('emoji-picker-react/cdn', () => {
  it('finds the dataset below a banner', async () => {
    const data = await english();
    vi.stubGlobal('fetch', () =>
      respond(`/* {banner} */\n"use strict";\n${localeModule(data)}`),
    );
    expect(await fetchEmojiData('https://example.test/data.mjs')).toEqual(data);
  });

  it('renders synchronously from an emojiData object, without fetching', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { container } = render(
      <EmojiPicker
        emojiData={await english()}
        emojiStyle={EmojiStyle.NATIVE}
      />,
    );
    expect(part(container, 'loading')).toBeNull();
    expect(grinning(container)).not.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fetches the English dataset from the CDN when emojiData is omitted', async () => {
    const data = await english();
    const fetch = vi.fn(() => respond(localeModule(data)));
    vi.stubGlobal('fetch', fetch);
    expect(getRegisteredDefaultEmojiData()).toBeNull();
    expect(emojiByUnified('1f600')).toBeUndefined();

    const { container } = render(
      <EmojiPicker emojiStyle={EmojiStyle.NATIVE} />,
    );
    expect(part(container, 'loading')).not.toBeNull();
    await vi.waitFor(() => expect(grinning(container)).not.toBeNull());

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toMatch(
      new RegExp(
        `^https://cdn\\.jsdelivr\\.net/npm/emoji-picker-react@${version.replace(/\./g, '\\.')}/dist/data/emojis-en\\.mjs$`,
      ),
    );
    // The fetched dataset stays the CDN entry's own: it never becomes the
    // bundled default other entries read. Later `/cdn` pickers render
    // synchronously from it and fetch nothing more, and the global
    // emojiByUnified answers from it.
    expect(getRegisteredDefaultEmojiData()).toBeNull();
    expect(emojiByUnified('1f600')).toBeDefined();
    const second = render(<EmojiPicker emojiStyle={EmojiStyle.NATIVE} />);
    expect(part(second.container, 'loading')).toBeNull();
    expect(grinning(second.container)).not.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('shows LoadError on an HTTP failure and retries', async () => {
    const data = await english();
    const fetch = vi
      .fn()
      .mockImplementationOnce(() => respond('', 503))
      .mockImplementation(() => respond(localeModule(data)));
    vi.stubGlobal('fetch', fetch);

    const { container } = render(
      <EmojiPicker
        emojiData={cdnEmojiData('en')}
        emojiStyle={EmojiStyle.NATIVE}
      />,
    );
    await vi.waitFor(() =>
      expect(part(container, 'load-error')).not.toBeNull(),
    );
    fireEvent.click(part(container, 'load-error')!.querySelector('button')!);
    await vi.waitFor(() => expect(grinning(container)).not.toBeNull());
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('rejects a fetched payload that is not a dataset', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond('<!doctype html>\n{"hello":"world"}')),
    );
    const { container } = render(
      <EmojiPicker
        emojiData={cdnEmojiData('fr')}
        emojiStyle={EmojiStyle.NATIVE}
      />,
    );
    await vi.waitFor(() =>
      expect(part(container, 'load-error')).not.toBeNull(),
    );
    expect(grinning(container)).toBeNull();
  });

  it('cdnEmojiData returns one stable loader per locale', async () => {
    expect(cdnEmojiData('fr')).toBe(cdnEmojiData('fr'));
    expect(cdnEmojiData('fr')).not.toBe(cdnEmojiData('de'));

    const fetch = vi.fn(() => respond(''));
    vi.stubGlobal('fetch', fetch);
    await cdnEmojiData('fr')({}).catch(() => undefined);
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toMatch(
      /\/dist\/data\/emojis-fr\.mjs$/,
    );
  });

  it('gives untyped callers a loader even for Object.prototype names', async () => {
    const fetch = vi.fn(() => respond({}, 404));
    vi.stubGlobal('fetch', fetch);
    for (const name of ['constructor', 'toString', '__proto__']) {
      const loader = cdnEmojiData(name as never);
      expect(loader).not.toBe(Object.prototype[name as keyof object]);
      expect(cdnEmojiData(name as never)).toBe(loader);
      await expect(loader({})).rejects.toThrow('404');
    }
  });

  it('validates every loader result, whatever was loaded before', async () => {
    vi.resetModules();
    const { normalizeLoaderResult } =
      await import('../src/data-core/normalizeLoaderResult');
    const invalid = 'emojiData loader must resolve a dataset';
    // Before any successful load.
    expect(() => normalizeLoaderResult(undefined as never)).toThrow(invalid);
    expect(() =>
      normalizeLoaderResult({ default: undefined } as never),
    ).toThrow(invalid);

    // A consumer's dataset is accepted, then the same object goes bad.
    const data = structuredClone(await english());
    expect(normalizeLoaderResult(data)).toBe(data);
    (data as { emojis: unknown }).emojis = { broken: [{}] };
    expect(() => normalizeLoaderResult(data)).toThrow(invalid);

    // After the /cdn default loaded too.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond(localeModule(await english()))),
    );
    const { cdnDefaultEmojiData } =
      await import('../src/cdn/cdnDefaultEmojiData');
    const load = cdnDefaultEmojiData();
    await (load as (options: object) => Promise<unknown>)({});
    expect(() => normalizeLoaderResult(undefined as never)).toThrow(invalid);
    expect(() =>
      normalizeLoaderResult({ default: undefined } as never),
    ).toThrow(invalid);
  });

  it('validates the /cdn default dataset once, not once per picker', async () => {
    vi.resetModules();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond(localeModule(await english()))),
    );
    const { cdnDefaultEmojiData } =
      await import('../src/cdn/cdnDefaultEmojiData');
    const { normalizeLoaderResult } =
      await import('../src/data-core/normalizeLoaderResult');
    const load = cdnDefaultEmojiData() as (options: object) => Promise<object>;
    const shared = await load({});
    expect(cdnDefaultEmojiData()).toBe(shared);

    // Each picker's loader path normalizes the same object again: no walk.
    const read = vi.spyOn(Object, 'values');
    expect(normalizeLoaderResult(shared as never)).toBe(shared);
    expect(normalizeLoaderResult({ default: shared } as never)).toBe(shared);
    expect(read).not.toHaveBeenCalled();
    read.mockRestore();

    // A consumer's own copy of the same data is still walked.
    const copy = structuredClone(shared);
    const walk = vi.spyOn(Object, 'values');
    expect(normalizeLoaderResult(copy as never)).toBe(copy);
    expect(walk).toHaveBeenCalled();
    walk.mockRestore();
  });

  it('fails a hung request after the timeout, so the picker can retry', async () => {
    vi.useFakeTimers();
    try {
      // A request that never answers, but stops when its signal aborts.
      vi.stubGlobal(
        'fetch',
        vi.fn(
          (_url: string, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              init.signal?.addEventListener('abort', () =>
                reject(new DOMException('aborted', 'AbortError')),
              );
            }),
        ),
      );
      const result = fetchEmojiData('https://example.test/data.json').catch(
        (error: Error) => error,
      );
      await vi.advanceTimersByTimeAsync(CDN_TIMEOUT_MS - 1);
      let settled = false;
      void result.then(() => (settled = true));
      await Promise.resolve();
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(String(await result)).toMatch(
        /no dataset after 15 s from https:\/\/example\.test\/data\.json/,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops a request when the caller's signal aborts", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      ),
    );
    const controller = new AbortController();
    const result = fetchEmojiData('https://example.test/data.json', {
      signal: controller.signal,
    });
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('types the locale as the union of shipped datasets, generated from them', () => {
    const generated = readFileSync(
      resolve(__dirname, '../src/cdn/emojiDataLocales.ts'),
      'utf8',
    );
    const union = [...generated.matchAll(/\| '([^']+)'/g)].map(([, l]) => l);
    const shipped = readdirSync(resolve(__dirname, '../src/data'))
      .map((file) => /^emojis-(.+)\.json$/.exec(file)?.[1])
      .filter(Boolean)
      .sort();
    expect(union).toEqual(shipped);
  });

  it('keeps the bundled dataset out of the CDN entry module graph', () => {
    const SRC = resolve(__dirname, '../src');
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const source = readFileSync(file, 'utf8');
      for (const [, spec] of source.matchAll(
        /(?:from\s+|import\s*\(\s*|import\s+)'(\.[^']+)'/g,
      )) {
        const base = join(dirname(file), spec);
        const target = ['.ts', '.tsx', '/index.ts', '/index.tsx', '']
          .map((ext) => base + ext)
          .find((candidate) => {
            try {
              return readFileSync(candidate) && !candidate.endsWith('/');
            } catch {
              return false;
            }
          });
        if (target) visit(target);
      }
    };
    visit(join(SRC, 'cdn.ts'));
    const reached = [...seen].map((file) => file.slice(SRC.length + 1));
    expect(reached).toContain('picker.tsx');
    expect(reached).not.toContain('data/emojis.ts');
    expect(reached).not.toContain('data/registerDefaultEmojiData.ts');
    expect(reached).not.toContain(
      'primitives/registerBundledEmojiDataLoader.ts',
    );
    expect(reached).not.toContain('primitives/index.ts');
  });
});
