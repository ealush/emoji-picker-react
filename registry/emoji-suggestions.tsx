'use client';

// `:name` suggestions at the caret of a rich-text editor. The editor adapters
// (emoji-prosemirror, emoji-tiptap, emoji-lexical) report the text before the
// caret and replace it; the editor keeps focus throughout.
import * as React from 'react';
import {
  searchEmojis,
  type CustomEmoji,
  type EmojiData,
  type SearchResult,
} from 'emoji-picker-react/data';
import { useEmojiAutocomplete } from 'emoji-picker-react/primitives';

export type EmojiSuggestionsOptions = {
  /** The same dataset you give the picker. Default: English. */
  emojiData?: EmojiData;
  /** Your own emojis, as given to the picker. */
  customEmojis?: CustomEmoji[];
  /** As given to the picker: these lead equally good matches. */
  suggestedEmojis?: string[];
  /**
   * The text a pick puts in the editor. Default: the emoji, or `:id:` for one
   * of your own.
   */
  textOf?: (emoji: SearchResult) => string;
  onEmojiSelect?: (emoji: SearchResult) => void;
  /** Suggestions shown at most. */
  limit?: number;
  /** Accessible name of the suggestion list. */
  listLabel?: string;
};

/** What an editor says about its caret. */
export type CaretContext = {
  textBeforeCaret: string;
  /** A place in the document, so that Escape dismisses one colon only. */
  position: number;
  /** False only for an empty editor. */
  textRemains: boolean;
  /** The caret's place in the window. */
  rect: { left: number; top: number; bottom: number };
};

const defaultText = (emoji: SearchResult) =>
  emoji.sourceId === undefined ? emoji.emoji : `:${emoji.sourceId}:`;

export function useEmojiSuggestions(
  options: EmojiSuggestionsOptions,
  /** Replace the `length` characters before the caret with `text`. */
  replace: (length: number, text: string) => void,
) {
  const {
    emojiData,
    customEmojis,
    suggestedEmojis,
    textOf = defaultText,
    limit = 8,
    listLabel = 'Emoji suggestions',
  } = options;
  const [id] = React.useState(
    () => `emoji-suggestions-${Math.random().toString(36).slice(2, 8)}`,
  );
  const [rect, setRect] = React.useState<CaretContext['rect'] | null>(null);

  const { state, update, move, onKeyDown, accept, refresh } =
    useEmojiAutocomplete<SearchResult>({
      search: (query) =>
        searchEmojis(query.trim(), {
          order: 'relevance',
          emojiData,
          customEmojis,
          suggestedEmojis,
        }).slice(0, limit),
      idOf: (item) => item.unified,
      onAccept: (item, length) => {
        replace(length, textOf(item));
        options.onEmojiSelect?.(item);
      },
    });

  // A new dataset or list answers the same query. Compared by content, so
  // writing the lists inline does not search again on each render.
  const lists = JSON.stringify([customEmojis, suggestedEmojis]);
  React.useEffect(refresh, [emojiData, lists, limit, refresh]);

  // `typed` is true for typing and deleting, the only thing that opens.
  const report = React.useCallback(
    (context: CaretContext | null, typed: boolean) => {
      if (context) setRect(context.rect);
      (typed ? update : move)(
        context && context.textBeforeCaret,
        context?.position,
        context?.textRemains,
      );
    },
    [update, move],
  );
  const close = React.useCallback(() => update(null), [update]);
  const active = state?.activeIndex ?? 0;

  return {
    report,
    close,
    onKeyDown,
    /** For the editable element, which keeps focus while the list is open. */
    aria: {
      'aria-autocomplete': 'list',
      'aria-controls': state ? id : null,
      'aria-activedescendant': state ? `${id}-${active}` : null,
    } as Record<string, string | null>,
    /** Render inside a positioned element around the editor. */
    list:
      state && rect ? (
        <SuggestionList
          id={id}
          label={listLabel}
          rect={rect}
          items={state.items}
          active={active}
          onAccept={accept}
          onScrollAway={close}
        />
      ) : null,
  };
}

/** Sets or removes each attribute on the editable element. */
export function setAttributes(
  element: Element,
  attributes: Record<string, string | null>,
) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
  }
}

function SuggestionList({
  id,
  label,
  rect,
  items,
  active,
  onAccept,
  onScrollAway,
}: {
  id: string;
  label: string;
  rect: CaretContext['rect'];
  items: readonly SearchResult[];
  active: number;
  onAccept: (index: number) => void;
  onScrollAway: () => void;
}) {
  const list = React.useRef<HTMLUListElement>(null);

  // Above the caret when there is room, else below, inside its container.
  React.useLayoutEffect(() => {
    const element = list.current!;
    const parent = element.offsetParent ?? document.body;
    const box = parent.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = element;
    const above = rect.top >= height + 4;
    const left = Math.min(rect.left - box.left, box.width - width);
    element.style.left = `${Math.max(0, left)}px`;
    element.style.top = `${
      (above ? rect.top - height - 4 : rect.bottom + 4) - box.top
    }px`;
  }, [rect, items]);

  // The list is pinned to where the caret was.
  React.useEffect(() => {
    function onScroll(event: Event) {
      if (event.target !== list.current) onScrollAway();
    }
    // Not the scroll that typing itself causes, which comes first.
    const timer = setTimeout(() =>
      window.addEventListener('scroll', onScroll, true),
    );
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onScrollAway]);

  return (
    <ul
      ref={list}
      id={id}
      role="listbox"
      aria-label={label}
      className="absolute z-50 max-h-60 w-64 overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md"
    >
      {items.map((item, index) => (
        <li
          key={item.unified}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === active}
          data-unified={item.unified}
          ref={(node) => {
            if (index === active) node?.scrollIntoView?.({ block: 'nearest' });
          }}
          className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-sm aria-selected:bg-accent"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onAccept(index)}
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
  );
}
