'use client';

import * as React from 'react';
import {
  searchEmojis,
  type CustomEmoji,
  type EmojiData,
  type SearchResult,
} from 'emoji-picker-react/data';
import { useEmojiAutocomplete } from 'emoji-picker-react/primitives';

/** The fields `EmojiClickData` and an autocomplete pick share. */
export type EmojiSelection = {
  emoji: string;
  unified: string;
  names: string[];
  isCustom: boolean;
  /** Your own id of a custom emoji, as you passed it. */
  sourceId?: string;
};

export type EmojiTextareaProps = Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'defaultValue' | 'onChange'
> & {
  value: string;
  onValueChange: (value: string) => void;
  /** The same dataset you give the picker. Default: English. */
  emojiData?: EmojiData;
  /** Your own emojis, as given to the picker. A pick inserts `:id:`, your id as written. */
  customEmojis?: CustomEmoji[];
  /** As given to the picker: these lead equally good matches. */
  suggestedEmojis?: string[];
  onEmojiSelect?: (emoji: EmojiSelection) => void;
  /** Suggestions shown at most. */
  limit?: number;
  /** Accessible name of the suggestion list. */
  listLabel?: string;
};

/**
 * A textarea that suggests emoji for `:name`. Arrows move, Enter or Tab
 * inserts, Escape dismisses the list until a new colon is typed. Focus never
 * leaves the textarea.
 */
export const EmojiTextarea = React.forwardRef<
  HTMLTextAreaElement,
  EmojiTextareaProps
>(function EmojiTextarea(
  {
    value,
    onValueChange,
    emojiData,
    customEmojis,
    suggestedEmojis,
    onEmojiSelect,
    limit = 8,
    listLabel = 'Emoji suggestions',
    className,
    onKeyDown,
    onSelect,
    onBlur,
    ...props
  },
  ref,
) {
  const area = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(ref, () => area.current!);
  const composing = React.useRef(false);
  const nextCaret = React.useRef<number | null>(null);
  const [listId] = React.useState(
    () => `emoji-suggestions-${Math.random().toString(36).slice(2, 8)}`,
  );

  const {
    state,
    update,
    move,
    onKeyDown: onListKey,
    accept,
    refresh,
  } = useEmojiAutocomplete<SearchResult>({
    // The picker's own result order, so the first suggestion is its first hit.
    search: (query) =>
      searchEmojis(query.trim(), {
        order: 'relevance',
        emojiData,
        customEmojis,
        suggestedEmojis,
      }).slice(0, limit),
    idOf: (item) => item.unified,
    // Replaces exactly [colon, caret); what follows the caret stays.
    onAccept: (item, length) => {
      const { selectionStart } = area.current!;
      const start = selectionStart - length;
      // Text cannot hold an image: a custom emoji goes in by its id.
      const isCustom = item.sourceId !== undefined;
      const text = isCustom ? `:${item.sourceId}:` : item.emoji;
      nextCaret.current = start + text.length;
      onValueChange(value.slice(0, start) + text + value.slice(selectionStart));
      onEmojiSelect?.({
        emoji: item.emoji,
        unified: item.unified,
        names: [...item.names],
        isCustom,
        sourceId: item.sourceId,
      });
    },
  });
  const active = state?.activeIndex ?? 0;

  // Before the effect below, which reads the caret.
  React.useLayoutEffect(() => {
    if (nextCaret.current === null) return;
    area.current!.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  }, [value]);

  // A new dataset or limit answers the same query. The two lists are compared
  // by content, so writing them inline does not search again on each render.
  const lists = JSON.stringify([customEmojis, suggestedEmojis]);
  React.useEffect(refresh, [emojiData, lists, limit, refresh]);

  // The parent may replace the text with the list open.
  React.useLayoutEffect(() => track(move), [value]);

  // The list opens above the textarea when there is room, so it does not
  // cover controls under it.
  const list = React.useRef<HTMLUListElement>(null);
  const [above, setAbove] = React.useState(true);
  React.useLayoutEffect(() => {
    if (!list.current) return;
    const room = area.current!.getBoundingClientRect().top;
    setAbove(room >= list.current.offsetHeight + 4);
  }, [state?.items]);

  // Only typing opens the list; `report` is `move` for everything else.
  // No single caret, or half-composed text (IME), is not a query.
  function track(report: typeof update) {
    const { value: text, selectionStart, selectionEnd } = area.current!;
    const caret =
      !composing.current && selectionStart === selectionEnd
        ? selectionStart
        : null;
    if (caret === null) report(null);
    else report(text.slice(0, caret), caret, text !== '');
  }

  return (
    <div className="relative">
      <textarea
        {...props}
        ref={area}
        value={value}
        aria-autocomplete="list"
        aria-controls={state ? listId : undefined}
        aria-activedescendant={state ? `${listId}-${active}` : undefined}
        className={[
          'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        onChange={(event) => {
          const sent = event.target.value;
          onValueChange(sent);
          const type = (event.nativeEvent as InputEvent).inputType ?? '';
          const typed = !/^(history|insertFromPaste|insertFromDrop)/.test(type);
          const report = typed ? update : move;
          track(report);
          // A parent may refuse or rewrite what was typed. React puts its
          // text in the field after this handler, so look again then.
          queueMicrotask(() => {
            if (area.current && area.current.value !== sent) track(report);
          });
        }}
        onSelect={(event) => {
          track(move);
          onSelect?.(event);
        }}
        onFocus={(event) => {
          track(move);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          update(null);
          onBlur?.(event);
        }}
        onCompositionStart={(event) => {
          composing.current = true;
          update(null);
          props.onCompositionStart?.(event);
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          track(update);
          props.onCompositionEnd?.(event);
        }}
        onKeyDown={(event) => {
          // Never write over text the list was not opened for.
          if (state && (event.key === 'Enter' || event.key === 'Tab')) {
            track(move);
          }
          if (onListKey(event.nativeEvent)) {
            // Also stop React ancestors, so a dialog keeps open on Escape.
            event.stopPropagation();
            return;
          }
          onKeyDown?.(event);
        }}
      />
      {state && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className={[
            'absolute left-0 z-50 max-h-60 w-64 overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md',
            above ? 'bottom-full mb-1' : 'top-full mt-1',
          ].join(' ')}
        >
          {state.items.map((item, index) => (
            <li
              key={item.unified}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              data-unified={item.unified}
              ref={(node) => {
                if (index === active)
                  node?.scrollIntoView?.({ block: 'nearest' });
              }}
              className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-sm aria-selected:bg-accent"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                track(move);
                accept(index);
              }}
            >
              {item.imageUrl ? (
                <img src={item.imageUrl} alt="" className="size-4" />
              ) : (
                <span aria-hidden="true">{item.emoji}</span>
              )}
              <span>{item.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
