// The suggestion list both editors use, drawn over autocomplete/. An editor reports the
// text before its caret and offers one operation: replace the last N
// characters before the caret. Focus never leaves the editor.
import * as React from 'react';
import type { EmojiData } from 'emoji-picker-react/data';

import type { Pick } from './selection';
import { suggest, type Suggestion } from './suggest';
import { useEmojiAutocomplete } from './autocomplete/useEmojiAutocomplete';

export type CaretContext = {
  textBeforeCaret: string;
  /** Identifies this colon, so a dismissal sticks to it. */
  offset: number;
  /** False only for an empty editor. */
  textRemains: boolean;
  left: number;
  top: number;
  /** Room in the window above the list's anchor, in pixels. */
  space: number;
};

type Position = { left: number; top: number };

export function useEmojiSuggest(options: {
  id: string;
  emojiData: EmojiData | undefined;
  skinTone: string;
  label: string;
  /** What a screen reader hears when the matches change. */
  announce: (count: number) => string;
  replace: (length: number, text: string) => void;
  onPick: (pick: Pick) => void;
}) {
  const position = React.useRef<Position>({ left: 0, top: 0 });
  // Only as many as fit above the caret: the list never scrolls.
  const rows = React.useRef(8);
  const { state, update, move, onKeyDown, accept, refresh } =
    useEmojiAutocomplete<Suggestion>({
      search: (query) =>
        suggest(query, options.emojiData, options.skinTone).slice(
          0,
          rows.current,
        ),
      idOf: (item) => item.unified,
      onAccept: (item, length) => {
        options.replace(length, item.text);
        options.onPick(item);
      },
    });

  // A new dataset (locale switch, late download) answers the same query.
  React.useEffect(refresh, [options.emojiData, refresh]);

  const report = React.useCallback(
    (context: CaretContext | null, typed: boolean) => {
      if (context) {
        position.current = context;
        const fit = Math.floor((context.space - 10) / 32);
        rows.current = Math.max(1, Math.min(8, fit));
      }
      (typed ? update : move)(
        context && context.textBeforeCaret,
        context?.offset,
        context?.textRemains,
      );
    },
    [update, move],
  );
  const listId = `${options.id}-suggestions`;

  return {
    update: report,
    onKeyDown,
    close: React.useCallback(() => update(null), [update]),
    /** Spread on the focused editable element. */
    aria: {
      'aria-autocomplete': 'list' as const,
      'aria-controls': state ? listId : undefined,
      'aria-activedescendant': state
        ? `${listId}-${state.activeIndex}`
        : undefined,
    },
    list: (
      <>
        {/* Always mounted: only a change to a live region is announced. */}
        <p className="sr-only" role="status">
          {state ? options.announce(state.items.length) : ''}
        </p>
        {state && (
          <SuggestionList
            label={options.label}
            id={listId}
            open={{
              ...position.current,
              items: state.items,
              active: state.activeIndex,
            }}
            onAccept={accept}
          />
        )}
      </>
    ),
  };
}

function SuggestionList({
  label,
  id,
  open,
  onAccept,
}: {
  label: string;
  id: string;
  open: Position & { items: readonly Suggestion[]; active: number };
  onAccept: (index: number) => void;
}) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label={label}
      className="suggestions"
      style={
        {
          '--left': `${open.left}px`,
          '--caret': `${open.top}px`,
        } as React.CSSProperties
      }
    >
      {open.items.map((item, index) => (
        // Keyboard selection happens in the editor, which keeps focus.
        <li
          key={item.unified}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === open.active}
          data-unified={item.unified}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onAccept(index)}
        >
          {item.imgUrl ? (
            <img src={item.imgUrl} alt="" />
          ) : (
            <span aria-hidden>{item.text}</span>
          )}
          <span>{item.name}</span>
        </li>
      ))}
    </ul>
  );
}
