import type { ActiveEmojiState } from '../components/context/PickerContext';

/** Instance-local subscriptions: changing hover updates only affected cells. */
export function createActiveEmojiStore() {
  let value: ActiveEmojiState = null;
  const readers = new Set<() => void>();
  const cells = new Map<string, Set<() => void>>();
  const notify = (unified?: string) => {
    if (unified) cells.get(unified)?.forEach((read) => read());
  };
  return {
    get: () => value,
    set(
      next:
        ActiveEmojiState | ((previous: ActiveEmojiState) => ActiveEmojiState),
    ) {
      const previous = value;
      const resolved = typeof next === 'function' ? next(previous) : next;
      const from = previous?.unified;
      const to = resolved?.unified;
      if (
        from === to &&
        previous?.originalUnified === resolved?.originalUnified
      )
        return;
      value = resolved;
      readers.forEach((read) => read());
      // Not `new Set([...]).forEach()`: the build marks that constructor PURE,
      // and bundlers then delete the whole statement.
      notify(from);
      if (from !== to) notify(to);
    },
    subscribe(read: () => void, unified?: string) {
      const group = unified
        ? (cells.get(unified) ?? new Set<() => void>())
        : readers;
      if (unified) cells.set(unified, group);
      group.add(read);
      return () => {
        group.delete(read);
        if (unified && group.size === 0) cells.delete(unified);
      };
    },
  };
}
