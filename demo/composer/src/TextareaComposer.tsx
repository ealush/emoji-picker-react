// A plain <textarea>. Uncontrolled, and edits go through execCommand, so
// the browser's undo and editing shortcuts keep working.
import * as React from 'react';

import { FullPicker, SharedContext } from './EmojiSurface';
import { Popover } from './Popover';
import { useEmojiSuggest } from './useEmojiSuggest';

// Where the caret is drawn: a hidden copy of the textarea up to the caret.
function caretPosition(area: HTMLTextAreaElement) {
  const mirror = document.createElement('div');
  const style = getComputedStyle(area);
  for (const property of [
    'direction',
    'font',
    'letterSpacing',
    'padding',
    'border',
    'boxSizing',
    'lineHeight',
    'whiteSpace',
    'wordWrap',
  ] as const) {
    mirror.style[property] = style[property];
  }
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    width: `${area.offsetWidth}px`,
  });
  mirror.textContent = area.value.slice(0, area.selectionStart);
  const marker = mirror.appendChild(document.createElement('span'));
  marker.textContent = '\u200b';
  area.parentElement!.appendChild(mirror);
  const position = {
    left: area.offsetLeft + marker.offsetLeft,
    top:
      area.offsetTop + marker.offsetTop + marker.offsetHeight - area.scrollTop,
  };
  mirror.remove();
  return position;
}

export function TextareaComposer({
  label,
  initial,
  onSend,
}: {
  label: string;
  initial: string;
  onSend: (text: string) => void;
}) {
  const shared = React.useContext(SharedContext);
  const area = React.useRef<HTMLTextAreaElement>(null);
  const composing = React.useRef(false);
  const replaced = React.useRef(new Set<string>());
  const scrolled = React.useRef(0);

  function insert(from: number, to: number, text: string) {
    const node = area.current!;
    node.focus();
    node.setSelectionRange(from, to);
    if (!document.execCommand('insertText', false, text)) {
      node.setRangeText(text, from, to, 'end');
    }
  }

  const suggest = useEmojiSuggest({
    id: 'textarea',
    emojiData: shared.emojiData,
    skinTone: shared.skinTone,
    label: shared.text.suggestions,
    announce: shared.text.results,
    replace: (length, text) => {
      const caret = area.current!.selectionStart;
      replaced.current.add(area.current!.value.slice(caret - length, caret));
      insert(caret - length, caret, text);
    },
    onPick: shared.record,
  });

  function report(typed: boolean) {
    const node = area.current!;
    // Half-composed text (IME) is not a query yet.
    if (composing.current) return;
    if (node.selectionStart !== node.selectionEnd) return suggest.close();
    scrolled.current = node.scrollTop;
    const caret = caretPosition(node);
    const card = node.parentElement!.getBoundingClientRect();
    suggest.update(
      {
        textBeforeCaret: node.value.slice(0, node.selectionStart),
        offset: node.selectionStart,
        textRemains: node.value !== '',
        ...caret,
        space: card.top + caret.top - 26,
      },
      typed,
    );
  }

  function onInput(event: React.FormEvent<HTMLTextAreaElement>) {
    const node = area.current!;
    const type = (event.nativeEvent as InputEvent).inputType ?? '';
    // Undoing an insertion re-selects the query it replaced; typing would
    // then overwrite it. Put the caret after it instead.
    const { selectionStart: from, selectionEnd: to, value } = node;
    if (type === 'historyUndo' && replaced.current.has(value.slice(from, to))) {
      node.setSelectionRange(to, to);
    }
    report(!/^(history|insertFromPaste|insertFromDrop)/.test(type));
  }

  function send() {
    const node = area.current!;
    if (!node.value.trim()) return;
    onSend(node.value.trim());
    node.value = '';
    // Reports the emptied box, which also ends a dismissal.
    report(false);
  }

  return (
    <div className="composer">
      <textarea
        ref={area}
        rows={2}
        dir="auto"
        aria-label={label}
        placeholder={label}
        defaultValue={initial}
        {...suggest.aria}
        onScroll={() => {
          // The list is pinned to where the caret was.
          if (Math.abs(area.current!.scrollTop - scrolled.current) > 4) {
            suggest.close();
          }
        }}
        onInput={onInput}
        onSelect={() => report(false)}
        onBlur={suggest.close}
        onFocus={() => report(false)}
        onCompositionStart={() => {
          composing.current = true;
          suggest.close();
        }}
        onCompositionEnd={() => {
          composing.current = false;
          report(true);
        }}
        onKeyDown={(event) => {
          if (suggest.onKeyDown(event.nativeEvent)) return;
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing &&
            // Safari ends the composition first, then sends this Enter.
            event.keyCode !== 229
          ) {
            event.preventDefault();
            send();
          }
        }}
      />
      {suggest.list}
      <div className="tools">
        <Popover
          label={shared.text.addToMessage}
          button="☺"
          onClosed={() => area.current?.focus()}
        >
          {(close) => (
            <FullPicker
              onPick={(pick) => {
                const node = area.current!;
                // A blurred textarea keeps its selection.
                insert(node.selectionStart, node.selectionEnd, pick.text);
                close();
              }}
            />
          )}
        </Popover>
        <button type="button" className="send" onClick={send}>
          {shared.text.send}
        </button>
      </div>
    </div>
  );
}
