// The state of `:query` autocomplete in a host-owned editor:
// which query is open, what it matched, which item the keys are on. The
// editor keeps focus and draws the list; this never touches the DOM.
import * as React from 'react';

export type EmojiQuery = {
  /** Text after the colon, up to the caret (may contain single spaces). */
  query: string;
  /** Characters from the colon to the caret: what an insertion replaces. */
  length: number;
};

const MAX_WORDS = 3;
const MAX_LENGTH = 40;

// The colon must start the text or follow whitespace or an opening bracket
// or quote. That alone rejects `10:30`, `http://`, `me@x.com:`, `\:smile`
// and `::`.
const OPENING = /[\s([{"'“‘]/u;
// Two letters or digits (or `+1`) before anything opens, so `:D` and `:)`
// stay smileys.
const START = /^(\p{L}[\p{L}\p{M}\p{N}_+'’-]|\p{N}{2}|\+1)/u;
// A newline, a second space or sentence punctuation ends the query.
const END = /[\n\r\t:.,;!?()[\]{}<>"“”/\\@#]| {2}/u;

export function findEmojiQuery(textBeforeCaret: string): EmojiQuery | null {
  const colon = textBeforeCaret.lastIndexOf(':');
  if (colon < 0) return null;
  if (colon > 0 && !OPENING.test(textBeforeCaret.charAt(colon - 1)))
    return null;
  const query = textBeforeCaret.slice(colon + 1);
  if (query.length > MAX_LENGTH || !START.test(query) || END.test(query)) {
    return null;
  }
  if (query.trim().split(' ').length > MAX_WORDS) return null;
  return { query, length: query.length + 1 };
}

export type EmojiAutocompleteOptions<Item> = {
  /** Matches for a query, best first. An empty result closes the list. */
  search: (query: string) => readonly Item[];
  /** Names an item, so `refresh` can keep the highlight on it. */
  idOf: (item: Item) => string;
  /** Replace the `length` characters before the caret with `item`. */
  onAccept: (item: Item, length: number) => void;
};

export type EmojiAutocompleteState<Item> = {
  query: string;
  /** Characters from the colon to the caret. */
  length: number;
  items: readonly Item[];
  activeIndex: number;
};

export type EmojiAutocompleteKeyEvent = Pick<
  KeyboardEvent,
  'key' | 'keyCode' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'
> & {
  isComposing?: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
};

export type EmojiAutocomplete<Item> = {
  /** null while there is nothing to show. */
  state: EmojiAutocompleteState<Item> | null;
  /**
   * The user typed or deleted: the only call that opens the list. `position`
   * is the caret's place in the document, so a dismissal sticks to one
   * colon. Pass null when there is no single caret (selection, blur, IME
   * composition, code). `textRemains` says the editor is not empty, so an
   * empty `textBeforeCaret` is the caret at the start, not an emptied box.
   */
  update: (
    textBeforeCaret: string | null,
    position?: number,
    textRemains?: boolean,
  ) => void;
  /**
   * The caret moved, or text changed without typing (undo, paste, drop).
   * Never opens the list; closes it unless the same query is still at the
   * same caret.
   */
  move: (
    textBeforeCaret: string | null,
    position?: number,
    textRemains?: boolean,
  ) => void;
  /** Returns true when the list used the key; skip the editor's handling. */
  onKeyDown: (event: EmojiAutocompleteKeyEvent) => boolean;
  accept: (index: number) => void;
  /** Search the open query again, for example after the dataset changes. */
  refresh: () => void;
};

type Open<Item> = EmojiAutocompleteState<Item> & { key: string };

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

function hasModifier(event: EmojiAutocompleteKeyEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

// Names the open query: where its colon sits, and what follows it.
function queryKey(textBeforeCaret: string | null, at: number): string | null {
  const found =
    textBeforeCaret === null ? null : findEmojiQuery(textBeforeCaret);
  return found && `${at - found.length}:${found.query}`;
}

export function useEmojiAutocomplete<Item>(
  options: EmojiAutocompleteOptions<Item>,
): EmojiAutocomplete<Item> {
  const [state, setState] = React.useState<Open<Item> | null>(null);
  const stateRef = React.useRef(state);
  const optionsRef = React.useRef(options);
  optionsRef.current = options;
  // Where the colon that Escape dismissed sits. It stays closed until a new
  // colon is typed, so Enter goes back to meaning what it meant.
  const dismissed = React.useRef(-1);
  const last = React.useRef<[string | null, number, boolean?]>([null, 0]);
  // What was last typed up to the caret: tells a typed colon from one that
  // Backspace reached.
  const typed = React.useRef('');
  // Where the caret was last: a typed colon moves it on, Backspace back.
  const caretAt = React.useRef(0);

  const actions = React.useMemo(() => {
    function set(next: Open<Item> | null) {
      stateRef.current = next;
      setState(next);
    }

    function open(found: EmojiQuery, key: string) {
      const items = optionsRef.current.search(found.query);
      set(items.length ? { ...found, key, items, activeIndex: 0 } : null);
    }

    // A colon just typed is a new one, even at the same offset, and so is one
    // that arrives in an emptied box, letters and all.
    // Null is a selection: what is typed over it is new.
    function noteTyped(
      textBeforeCaret: string | null,
      at: number,
      textRemains?: boolean,
    ) {
      // The caret is at the start of the text: nothing was typed or emptied.
      if (textBeforeCaret === '' && textRemains) {
        caretAt.current = at;
        return;
      }
      const before = typed.current;
      typed.current = textBeforeCaret ?? '';
      if (textBeforeCaret === null) return;
      const forward = at > caretAt.current;
      caretAt.current = at;
      const newColon =
        textBeforeCaret.endsWith(':') &&
        (forward || !before.startsWith(textBeforeCaret));
      if (textBeforeCaret === '' || newColon) dismissed.current = -1;
    }

    function update(
      textBeforeCaret: string | null,
      position?: number,
      textRemains?: boolean,
    ) {
      const at = position ?? textBeforeCaret?.length ?? 0;
      last.current = [textBeforeCaret, at, textRemains];
      noteTyped(textBeforeCaret, at, textRemains);
      const found =
        textBeforeCaret === null ? null : findEmojiQuery(textBeforeCaret);
      if (!found) return set(null);
      const start = at - found.length;
      if (start === dismissed.current) return set(null);
      const key = `${start}:${found.query}`;
      if (stateRef.current?.key !== key) open(found, key);
    }

    function move(
      textBeforeCaret: string | null,
      position?: number,
      textRemains?: boolean,
    ) {
      const at = position ?? textBeforeCaret?.length ?? 0;
      if (!textBeforeCaret) noteTyped(textBeforeCaret, at, textRemains);
      else caretAt.current = at;
      // A refresh must not reopen what the caret has left.
      const [text, caret] = last.current;
      if (text !== textBeforeCaret || caret !== at) last.current = [null, 0];
      const current = stateRef.current;
      if (current && queryKey(textBeforeCaret, at) !== current.key) set(null);
    }

    function accept(index: number) {
      const current = stateRef.current;
      if (!current || index < 0 || index >= current.items.length) return;
      set(null);
      // The query is gone: a later refresh must not reopen it.
      last.current = [null, 0];
      optionsRef.current.onAccept(current.items[index] as Item, current.length);
    }

    function handle(current: Open<Item>, key: string): boolean {
      const step = STEPS[key];
      if (step) {
        const count = current.items.length;
        set({
          ...current,
          activeIndex: (current.activeIndex + step + count) % count,
        });
      } else if (key === 'Enter' || key === 'Tab') {
        accept(current.activeIndex);
      } else if (key === 'Escape') {
        dismissed.current = parseInt(current.key, 10);
        set(null);
      } else {
        return false;
      }
      return true;
    }

    function onKeyDown(event: EmojiAutocompleteKeyEvent): boolean {
      const current = stateRef.current;
      if (!current || event.isComposing || event.keyCode === 229) return false;
      if (hasModifier(event) || !handle(current, event.key)) return false;
      event.preventDefault();
      // So a surrounding dialog does not also close on this Escape.
      event.stopPropagation();
      return true;
    }

    function refresh() {
      const before = stateRef.current;
      stateRef.current = null;
      update(...last.current);
      // The same query answered again: the highlight stays on its item.
      const after = stateRef.current as Open<Item> | null;
      if (!before || after?.key !== before.key) return;
      const { idOf } = optionsRef.current;
      const chosen = idOf(before.items[before.activeIndex] as Item);
      const index = after.items.findIndex((item) => idOf(item) === chosen);
      if (index > 0) set({ ...after, activeIndex: index });
    }

    return { update, move, onKeyDown, accept, refresh };
  }, []);

  return { state, ...actions };
}
