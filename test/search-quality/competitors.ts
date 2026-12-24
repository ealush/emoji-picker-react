// Other libraries' own public search, called as their documentation shows.
// Install them outside the repository and pass that directory:
//   npm i emoji-mart@5.6.0 @emoji-mart/data@1.2.1 emoji-picker-element@1.30.2 \
//     emoji-picker-element-data@1.9.0 fake-indexeddb@6.2.9
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ALL, customs, Engine, idOf } from './engines';

export async function competitors(dir: string): Promise<Engine[]> {
  const require = createRequire(join(dir, 'package.json'));
  const load = (id: string) => import(pathToFileURL(require.resolve(id)).href);
  return [
    await emojiMart(require, load),
    await pickerElement(dir, load),
    frimousse(),
  ];
}

async function emojiMart(
  require: NodeRequire,
  load: (id: string) => Promise<any>,
): Promise<Engine> {
  const module = await load('emoji-mart');
  const { init, SearchIndex } = module.default ?? module;
  const data = require('@emoji-mart/data');
  await init({
    data,
    // Node cannot detect glyph support, so the native set drops all country
    // flags; an image set searches everything.
    set: 'twitter',
    custom: [
      {
        id: 'team',
        name: 'Team',
        emojis: customs.map(({ id, names }) => ({
          id,
          name: names[0],
          // Its index matches keyword prefixes word by word.
          keywords: names.flatMap((name) => name.split(' ')),
          skins: [{ src: `${id}.png` }],
        })),
      },
    ],
  });
  // English only: @emoji-mart/data localizes the interface, not the emojis.
  return {
    name: 'emoji-mart',
    search: async (query, _locale, custom) => {
      if (!query.trim()) return [ALL];
      const found = (await SearchIndex.search(query)) ?? [];
      return found
        .filter((emoji: any) => custom || emoji.skins[0].native)
        .map((emoji: any) =>
          emoji.skins[0].native ? idOf(emoji.skins[0].native) : emoji.id,
        );
    },
  };
}

async function pickerElement(
  dir: string,
  load: (id: string) => Promise<any>,
): Promise<Engine> {
  await load('fake-indexeddb/auto');
  const loaded = await load('emoji-picker-element/database');
  const Database = loaded.default?.default ?? loaded.default;
  const file = (locale: string) =>
    join(
      dir,
      'node_modules/emoji-picker-element-data',
      locale,
      'emojibase/data.json',
    );
  const nativeFetch = globalThis.fetch;
  globalThis.fetch = (async (url: any, init?: any) => {
    const match = /^https:\/\/local\/([\w-]+)$/.exec(String(url));
    if (!match) return nativeFetch(url, init);
    return new Response(
      init?.method === 'HEAD' ? null : readFileSync(file(match[1])),
      { headers: { ETag: match[1] } },
    );
  }) as typeof fetch;
  const databases = new Map<string, any>();
  const database = (locale: string) => {
    const name = existsSync(file(locale)) ? locale : 'en';
    let found = databases.get(name);
    if (!found) {
      found = new Database({
        locale: name,
        dataSource: `https://local/${name}`,
        customEmoji: customs.map(({ id, names }) => ({
          name: id,
          shortcodes: names,
          url: `${id}.png`,
        })),
      });
      databases.set(name, found);
    }
    return found;
  };
  return {
    name: 'emoji-picker-element',
    search: async (query, locale, custom) => {
      // Its picker trims and shows everything for nothing typed.
      if (!query.trim()) return [ALL];
      const found = await database(locale).getEmojiBySearchQuery(query.trim());
      return found
        .filter((emoji: any) => custom || emoji.unicode)
        .map((emoji: any) =>
          emoji.unicode ? idOf(emoji.unicode) : emoji.name,
        );
    },
  };
}

// Frimousse has no search function to call: its component filter, restated
// from frimousse@0.4.0 (label scores 10, each matching tag 1), over the
// emojibase data it downloads. Indicative only.
function frimousse(): Engine {
  type Entry = {
    emoji: string;
    label: string;
    tags?: string[];
    group?: number;
  };
  const cache = new Map<string, Entry[]>();
  const load = (locale: string) => {
    let found = cache.get(locale);
    if (!found) {
      const path = (name: string) =>
        join(process.cwd(), 'node_modules/emojibase-data', name, 'data.json');
      const file = existsSync(path(locale)) ? path(locale) : path('en');
      found = (JSON.parse(readFileSync(file, 'utf8')) as Entry[]).filter(
        (entry) => entry.group !== undefined && entry.group !== 2,
      );
      cache.set(locale, found);
    }
    return found;
  };
  return {
    name: 'frimousse (filter restated)',
    search: (query, locale) => {
      const needle = query.toLowerCase().trim();
      if (!needle) return [ALL];
      return load(locale)
        .map((entry) => ({
          entry,
          score:
            (entry.label.toLowerCase().includes(needle) ? 10 : 0) +
            (entry.tags ?? []).filter((tag) =>
              tag.toLowerCase().includes(needle),
            ).length,
        }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score)
        .map(({ entry }) => idOf(entry.emoji));
    },
  };
}
