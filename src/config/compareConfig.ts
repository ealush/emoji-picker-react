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

// How many levels of arrays and plain objects are compared by content
// before identity decides; 1 for a key not listed. Custom emojis reach
// their `names`; category entries stop at their fields, so an icon element
// counts as changed when its reference does. `emojiData` and `style` are
// identity-only: datasets are large (identity is the contract, see
// useDataIdentityStabilityWarning) and style objects feed the DOM.
const DEPTH: { [key: string]: number } = {
  customEmojis: 3,
  categories: 2,
  emojiData: 0,
  style: 0,
};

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
      sameContent(
        prev[key as keyof PickerConfig],
        next[key as keyof PickerConfig],
        DEPTH[key] ?? 1,
      ),
  );
}

function sameContent(prev: unknown, next: unknown, depth: number): boolean {
  if (prev === next) return true;
  if (!depth || !isContainer(prev) || !isContainer(next)) return false;
  const keys = Object.keys(prev);
  return (
    Array.isArray(prev) === Array.isArray(next) &&
    keys.length === Object.keys(next).length &&
    keys.every(
      (key) => key in next && sameContent(prev[key], next[key], depth - 1),
    )
  );
}

function isContainer(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return Array.isArray(value) || proto === Object.prototype || proto === null;
}
