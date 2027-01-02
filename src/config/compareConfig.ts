import { PickerConfig } from './config';

// Callbacks are read through the mutable config ref, so a new function
// identity must never rebuild configuration or rerender the memoized tree.
const CALLBACK_KEYS: ReadonlySet<string> = new Set([
  'onEmojiClick',
  'onReactionClick',
  'onSkinToneChange',
  'onSearchChange',
  'onReactionsModeChange',
]);

/**
 * Content equality over every config key. Iterating the union of keys
 * (rather than a hand-maintained list) means a prop added later is
 * compared by default instead of being silently ignored after mount —
 * which is how `reactions`, `previewConfig`, `hiddenEmojis`,
 * `allowExpandReactions`, `categoryIcons`, `getEmojiUrl` and `nonce`
 * updates used to be dropped.
 */
export function compareConfig(prev: PickerConfig, next: PickerConfig) {
  return Object.keys({ ...prev, ...next }).every(
    (key) =>
      CALLBACK_KEYS.has(key) ||
      configValueEqual(
        key,
        prev[key as keyof PickerConfig],
        next[key as keyof PickerConfig],
      ),
  );
}

type Same = (prev: any, next: any) => boolean;

function shallowArrayEqual(prev: unknown[], next: unknown[]): boolean {
  return (
    prev.length === next.length &&
    prev.every((entry, index) => entry === next[index])
  );
}

// Compared field by field (never serialized with delimiters) so
// user-controlled values cannot collide. Length alone would miss regroups and
// swaps; a missing group is the same group as ''; icons compare by reference.
const LIST_ENTRIES: Record<string, Same> = {
  customEmojis: (prev, next) =>
    prev.id === next.id &&
    (prev.group ?? '') === (next.group ?? '') &&
    prev.imgUrl === next.imgUrl &&
    shallowArrayEqual(prev.names, next.names),
  categories: (prev, next) =>
    typeof prev === 'string' || typeof next === 'string'
      ? prev === next
      : prev.category === next.category &&
        prev.name === next.name &&
        (prev.group ?? '') === (next.group ?? '') &&
        prev.icon === next.icon,
};

function sameEntries(prev: unknown[], next: unknown[], same: Same): boolean {
  return (
    prev.length === next.length &&
    prev.every((entry, index) => same(entry, next[index]))
  );
}

// `emojiData` and `style` are identity-only: datasets are large (identity is
// the contract, see useDataIdentityStabilityWarning) and style objects feed
// the DOM. Other arrays and plain objects compare one level deep.
function configValueEqual(key: string, prev: any, next: any): boolean {
  if (prev === next) return true;
  const entry = LIST_ENTRIES[key];
  if (entry) return sameEntries(prev ?? [], next ?? [], entry);
  if (key === 'emojiData' || key === 'style') return false;
  return sameOneLevel(prev, next);
}

function sameOneLevel(prev: unknown, next: unknown): boolean {
  if (Array.isArray(prev) && Array.isArray(next)) {
    return shallowArrayEqual(prev, next);
  }
  return (
    isPlainObject(prev) && isPlainObject(next) && shallowObjectEqual(prev, next)
  );
}

function shallowObjectEqual(
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
): boolean {
  const keys = Object.keys(prev);
  return (
    keys.length === Object.keys(next).length &&
    keys.every(
      (name) =>
        Object.prototype.hasOwnProperty.call(next, name) &&
        prev[name] === next[name],
    )
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
