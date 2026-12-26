// Shared picker-data derivation.
//
// Requirements:
// - prepare/search-index immutable emoji data outside transient UI state;
// - cache prepared base data by `emojiData` object identity (WeakMap);
// - default packaged data shares one prepared base core across Roots;
// - custom-emoji derivation cached separately by `customEmojis` identity;
// - `emojiVersion` and `hiddenEmojis` stay per-Root filtering layers and MUST NOT
//   force rebuilding the base index;
// - caller-provided `emojiData` and `customEmojis` are never mutated;
// - do not JSON stringify/parse the complete dataset on each Root mount;
// - no React / ShipStyles imports in this module graph.

import type { CustomEmoji } from '../config/customEmojiConfig';
import { defaultEmojiDataOrEmpty } from '../data/defaultEmojiData';
import {
  DataEmoji,
  DataEmojis,
  EmojiProperties,
  EmojiProperties as Keys,
} from '../dataUtils/DataTypes';
import { Categories, type EmojiData } from '../types/exposedTypes';

import { getPreparedCore, normalizeQuery, withoutFe0f } from './prepare';
import { matchRecords, queryWords } from './search';
import type { EmojiDataOptions } from './types';

export interface PickerDataSnapshot {
  emojiData: EmojiData;
  allEmojis: DataEmojis;
  allEmojisByUnified: Record<string, DataEmoji>;
  customGroups: Record<string, DataEmojis>;
}

interface CustomLayer {
  /** Ungrouped customs: becomes `emojis[CUSTOM]` when customs are present. */
  ungrouped: DataEmojis;
  groups: Record<string, DataEmojis>;
}

const customLayerCache = new WeakMap<object, CustomLayer>();
const EMPTY_CUSTOM_LAYER: CustomLayer = {
  ungrouped: [],
  groups: Object.create(null),
};

// Outer key: dataset source object. Inner key: customEmojis array identity,
// or NO_CUSTOM sentinel when no customs are supplied.
const snapshotCache = new WeakMap<
  object,
  WeakMap<object, PickerDataSnapshot>
>();
const NO_CUSTOM: object = {};

// `id` stays as the app passed it, for `sourceId`. Typed here, not on DataEmoji,
// which `emojiByUnified` makes public.
function customToRegularEmoji(
  emoji: CustomEmoji,
): DataEmoji & Pick<CustomEmoji, 'id'> {
  return {
    [EmojiProperties.name]: [...emoji.names],
    [EmojiProperties.unified]: emoji.id.toLowerCase(),
    [EmojiProperties.added_in]: '0',
    [EmojiProperties.imgUrl]: emoji.imgUrl,
    id: emoji.id,
  };
}

function getCustomLayer(customEmojis?: CustomEmoji[]): CustomLayer {
  if (!customEmojis || customEmojis.length === 0) {
    return EMPTY_CUSTOM_LAYER;
  }
  const cached = customLayerCache.get(customEmojis);
  if (cached) {
    return cached;
  }
  // Never mutate caller data: derive fresh objects/arrays only.
  const groups: Record<string, DataEmojis> = Object.create(null);
  const ungrouped: DataEmojis = [];
  for (const emoji of customEmojis) {
    const derived = customToRegularEmoji(emoji);
    if (emoji.group) {
      groups[emoji.group] = groups[emoji.group] ?? [];
      groups[emoji.group].push(derived);
    } else {
      ungrouped.push(derived);
    }
  }
  const layer: CustomLayer = { ungrouped, groups };
  customLayerCache.set(customEmojis, layer);
  return layer;
}

export function getPickerDataSnapshot(
  genericEmojiData?: EmojiData,
  customEmojis?: CustomEmoji[],
): PickerDataSnapshot {
  const source = (genericEmojiData ?? defaultEmojiDataOrEmpty()) as EmojiData;

  // Warm the shared prepared core the picker actually searches through
  // (queryFilterDict in PickerDataContext). One construction per dataset
  // identity backs the "one base index for 10 same-dataset Roots"
  // invariant; there is no second per-snapshot index.
  getPreparedCore(source);

  const hasCustoms = !!customEmojis && customEmojis.length > 0;
  const customKey: object = hasCustoms ? (customEmojis as object) : NO_CUSTOM;

  let inner = snapshotCache.get(source);
  if (inner) {
    const hit = inner.get(customKey);
    if (hit) {
      return hit;
    }
  } else {
    inner = new WeakMap<object, PickerDataSnapshot>();
    snapshotCache.set(source, inner);
  }

  const customLayer = getCustomLayer(customEmojis);

  // Shallow structural copy only: every non-custom category array keeps its
  // shared source reference. No JSON clone of the full dataset, no mutation
  // (and no freezing) of caller-provided data.
  const sourceEmojis = source.emojis ?? {};
  const nextEmojis: Record<string, DataEmoji[]> = { ...sourceEmojis };
  if (hasCustoms) {
    nextEmojis[Categories.CUSTOM] = customLayer.ungrouped as DataEmoji[];
  }

  const emojiData = {
    ...source,
    emojis: nextEmojis,
  } as EmojiData;

  const customGroups = customLayer.groups;

  const allEmojis: DataEmojis = Object.values(nextEmojis)
    .concat(Object.values(customGroups))
    .flat();

  const allEmojisByUnified: Record<string, DataEmoji> = Object.create(null);

  // The base unified and each variation, and either U+FE0F spelling of
  // them; an exact ID always wins over another record's spelling.
  allEmojis.forEach((emoji) => {
    [emoji[Keys.unified], ...(emoji[Keys.variations] || [])].forEach((id) => {
      allEmojisByUnified[id] = emoji;
      allEmojisByUnified[withoutFe0f(id)] ||= emoji;
    });
  });

  const snapshot: PickerDataSnapshot = {
    emojiData,
    allEmojis,
    allEmojisByUnified,
    customGroups,
  };
  inner.set(customKey, snapshot);
  return snapshot;
}

/** Test-only: expose cache state without breaking WeakMap encapsulation. */
export function __isSnapshotCached(
  genericEmojiData?: EmojiData,
  customEmojis?: CustomEmoji[],
): boolean {
  const source = (genericEmojiData ?? defaultEmojiDataOrEmpty()) as EmojiData;
  const inner = snapshotCache.get(source);
  if (!inner) {
    return false;
  }
  const hasCustoms = !!customEmojis && customEmojis.length > 0;
  return inner.has(hasCustoms ? (customEmojis as object) : NO_CUSTOM);
}

// "Did you mean": a correction for a query that finds nothing. Separate from
// search itself, so no existing result can change. A wrong guess is worse than
// none, so it only guesses at a few shapes of slip, and only when exactly one
// emoji word is one edit away.

const matches = (normalized: string, options?: EmojiDataOptions) =>
  matchRecords([normalized], options).length ||
  matchRecords(queryWords(normalized), options).length;

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function key(char: string): [number, number] | undefined {
  const y = ROWS.findIndex((row) => row.includes(char));
  return y < 0 ? undefined : [ROWS[y].indexOf(char) + y / 2, y];
}

function neighbors(a: string, b: string): boolean {
  const p = key(a);
  const q = key(b);
  return !!p && !!q && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
}

// Lower is likelier: swapped letters, a letter doubled or not, a neighboring
// key, a missing letter. The rest are one edit away but too often a different
// word, so they are never suggested and only make a guess ambiguous.
const SWAP = 0;
const DOUBLE = 1;
const NEIGHBOR = 2;
const MISSING = 3;
const OTHER = 4;
// Shorter words are too close to each other.
const MIN_LENGTH = [4, 4, 5, 6];

const mayBeSlip = (typed: string, word: string) =>
  typed !== word && Math.abs(typed.length - word.length) <= 1;

function slip(typed: string, word: string): number | undefined {
  if (!mayBeSlip(typed, word)) return;
  let i = 0;
  while (typed[i] === word[i]) i++;
  const a = typed.slice(i);
  const b = word.slice(i);
  if (a.length === b.length) return replaced(a, b);
  const extra = typed.length > word.length;
  const long = extra ? typed : word;
  if (long.slice(i + 1) !== (extra ? b : a)) return;
  if (long[i] === long[i - 1] || long[i] === long[i + 1]) return DOUBLE;
  return extra ? OTHER : MISSING;
}

// The rest of two words of one length, from their first difference.
function replaced(a: string, b: string): number | undefined {
  if (a.slice(1) === b.slice(1))
    return neighbors(a[0], b[0]) ? NEIGHBOR : OTHER;
  return a === b[1] + b[0] + b.slice(2) ? SWAP : undefined;
}

const vocabularies = new WeakMap<object, readonly string[]>();

function vocabulary(emojiData?: EmojiData | null): readonly string[] {
  const core = getPreparedCore(emojiData ?? undefined);
  let words = vocabularies.get(core);
  if (!words) {
    const found = new Set<string>();
    // Not the flags: their names are places, one slip from ordinary words
    // ("margin", "martin").
    const records = core.records.filter((r) => !/^1f1[ef]/.test(r.unified));
    for (const { names } of records)
      for (const name of names)
        for (const word of name.split(/[\s-]+/))
          if (word.length > 2) found.add(word);
    words = [...found];
    vocabularies.set(core, words);
  }
  return words;
}

function correctWord(
  typed: string,
  words: readonly string[],
): string | undefined {
  let near: [string, number][] = [];
  for (const word of words) {
    const kind = slip(typed, word);
    if (kind !== undefined) near.push([word, kind]);
  }
  // "rocket" and "rockets" are one guess: the shorter.
  near = near.filter(
    ([word]) =>
      !near.some(([other]) => other !== word && word.startsWith(other)),
  );
  if (near.length !== 1) return;
  const [[word, kind]] = near;
  // People rarely miss the first letter, unless they swap it with the next.
  if (kind === OTHER || typed.length < MIN_LENGTH[kind]) return;
  return word[0] === typed[0] || kind === SWAP ? word : undefined;
}

/**
 * The query the user probably meant, for a search that found nothing:
 * undefined when the query has results, or when there is no single likely
 * correction.
 */
export function suggestSearchQuery(
  query: string,
  options?: EmojiDataOptions,
): string | undefined {
  const normalized = normalizeQuery(query);
  const typedWords = queryWords(normalized);
  // Longer is pasted text, and each word costs a pass over every name.
  if (!normalized || typedWords.length > 4 || matches(normalized, options)) {
    return;
  }
  const words: string[] = [];
  for (const typed of typedWords) {
    const word = matchRecords([typed], options).length
      ? typed
      : correctWord(typed, vocabulary(options?.emojiData));
    if (!word) return;
    words.push(word);
  }
  const suggestion = words.join(' ');
  return matches(suggestion, options) ? suggestion : undefined;
}
