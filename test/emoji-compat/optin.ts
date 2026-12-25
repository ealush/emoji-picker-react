// The two opt-in modules, loaded at run time so this suite runs before they
// exist. Where their source lives is a guess; this is the only place to fix
// it, and optin.test.tsx turns red if package.json exports a module that
// these paths do not reach.
import { it } from 'vitest';

import pkg from '../../package.json';
import type { EmojiData } from '../../src';
import en from '../../src/data/emojis-en';

const MODULES = {
  './data/native-only': '../../src/nativeOnly',
  './availability': '../../src/availability',
};

export const exported = (name: keyof typeof MODULES) =>
  name in (pkg.exports as Record<string, unknown>);

export const load = (name: keyof typeof MODULES) =>
  import(/* @vite-ignore */ MODULES[name]);

export const nativeOnly = (): Promise<{
  withNativeOnly: (data: EmojiData) => EmojiData;
}> => load('./data/native-only');

export const availability = (): Promise<{
  hasEmojiImage: (unified: string, style: string) => boolean;
  getSupportedEmojiStyles: (unified: string) => string[];
}> => load('./availability');

/** Expected to fail only while package.json does not export the module. */
export const needs = (name: keyof typeof MODULES) =>
  exported(name) ? it : it.fails;

export type Entry = { n: string[]; u: string; v?: string[]; a: string };

export const entries = (data: EmojiData) =>
  Object.values(data.emojis).flat() as Entry[];

/** Real records, one per category plus the named ones: quick to render. */
export function small(data: EmojiData, ...keep: string[]): EmojiData {
  return {
    categories: data.categories,
    emojis: Object.fromEntries(
      Object.entries(data.emojis).map(([category, list]) => [
        category,
        (list as Entry[]).filter((e, i) => i === 0 || keep.includes(e.u)),
      ]),
    ),
  } as unknown as EmojiData;
}

export const EN = en as unknown as EmojiData;

/** An app that opted in, and what that added. */
export async function optedIn(base: EmojiData) {
  const { withNativeOnly } = await nativeOnly();
  const data = withNativeOnly(base);
  const known = new Set(entries(base).map((e) => e.u));
  const added = entries(data).filter((e) => !known.has(e.u));
  return { data, added };
}
