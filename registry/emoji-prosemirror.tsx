'use client';

// `:name` suggestions in ProseMirror. Put the plugin before your keymaps, so
// that Enter, Tab, Escape and the arrows reach the open list first.
import * as React from 'react';
import { closeHistory, isHistoryTransaction } from 'prosemirror-history';
import { Plugin, PluginKey } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';

import {
  setAttributes,
  useEmojiSuggestions,
  type CaretContext,
  type EmojiSuggestionsOptions,
} from './emoji-suggestions';

// WebKit measures a caret at a change of text direction as all zeros. The
// character before it still has a place.
function caretRect(view: EditorView, position: number): CaretContext['rect'] {
  const caret = view.coordsAtPos(position);
  if (caret.bottom) return caret;
  const { node, offset } = view.domAtPos(position);
  if (node instanceof Text && offset) {
    const range = document.createRange();
    range.setStart(node, offset - 1);
    range.setEnd(node, offset);
    return range.getBoundingClientRect();
  }
  return (node instanceof Element ? node : view.dom).getBoundingClientRect();
}

// null: a selection, code, no focus or a composition, where nothing is suggested.
function caretContext(view: EditorView): CaretContext | null {
  const { selection, doc } = view.state;
  const { $from, from, empty } = selection;
  if (!empty || !view.hasFocus() || view.composing) return null;
  if ($from.parent.type.spec.code) return null;
  // Inline code can hold no query: blank it out, keeping the length.
  let textBeforeCaret = '';
  $from.parent.forEach((node, offset) => {
    const length = $from.parentOffset - offset;
    if (length <= 0) return;
    const part = node.isText ? node.text!.slice(0, length) : '\n';
    textBeforeCaret += node.marks.some((mark) => mark.type.spec.code)
      ? '\ufffc'.repeat(part.length)
      : part;
  });
  return {
    textBeforeCaret,
    position: from,
    textRemains: doc.textContent !== '',
    rect: caretRect(view, from),
  };
}

export function useProseMirrorEmojiSuggestions(
  options: EmojiSuggestionsOptions = {},
) {
  const editor = React.useRef<EditorView | null>(null);
  const suggestions = useEmojiSuggestions(options, (length, text) => {
    const view = editor.current!;
    const { from } = view.state.selection;
    // Its own undo step: undo gives the typed query back.
    view.dispatch(
      closeHistory(view.state.tr).insertText(text, from - length, from),
    );
    view.focus();
  });
  const latest = React.useRef(suggestions);
  latest.current = suggestions;

  const [plugin] = React.useState(() => {
    // Whether the last change was typing, the only thing that opens the list.
    const typing = new PluginKey<boolean>('emojiSuggestions');
    const report = (view: EditorView, typed: boolean) =>
      latest.current.report(caretContext(view), typed);
    return new Plugin<boolean>({
      key: typing,
      state: {
        init: () => false,
        apply: (tr) =>
          tr.docChanged &&
          !isHistoryTransaction(tr) &&
          !tr.getMeta('paste') &&
          tr.getMeta('uiEvent') !== 'drop',
      },
      props: {
        handleKeyDown: (_view, event) => latest.current.onKeyDown(event),
        handleDOMEvents: {
          focus: (view) => {
            report(view, false);
            return false;
          },
          blur: () => {
            latest.current.close();
            return false;
          },
          compositionend: (view) => {
            setTimeout(() => !view.isDestroyed && report(view, true));
            return false;
          },
        },
      },
      view(view) {
        editor.current = view;
        return {
          update(next, previous) {
            const { doc, selection } = next.state;
            if (doc.eq(previous.doc) && selection.eq(previous.selection))
              return;
            report(next, !!typing.getState(next.state));
          },
        };
      },
    });
  });

  React.useEffect(() => {
    if (editor.current) setAttributes(editor.current.dom, suggestions.aria);
  });

  return { plugin, list: suggestions.list };
}
