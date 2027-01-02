'use client';

// `:name` suggestions in Lexical. Render the plugin inside LexicalComposer,
// within a positioned element around the editor.
import * as React from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getSelection,
  $isElementNode,
  $isLineBreakNode,
  $isRangeSelection,
  $isTextNode,
  BLUR_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  FOCUS_COMMAND,
  KEY_DOWN_COMMAND,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';

import {
  setAttributes,
  useEmojiSuggestions,
  type CaretContext,
  type EmojiSuggestionsOptions,
} from './emoji-suggestions';

function caretRect(editor: LexicalEditor): CaretContext['rect'] {
  const selection = window.getSelection();
  const root = editor.getRootElement()!;
  if (!selection?.rangeCount) return root.getBoundingClientRect();
  const range = selection.getRangeAt(0).cloneRange();
  const caret = range.getBoundingClientRect();
  if (caret.bottom) return caret;
  // WebKit: a caret at a change of text direction has no place of its own.
  if (range.startOffset)
    range.setStart(range.startContainer, range.startOffset - 1);
  const before = range.getBoundingClientRect();
  return before.bottom ? before : root.getBoundingClientRect();
}

// The text of the caret's line up to the caret. Code can hold no query.
function $textBefore(node: LexicalNode, offset: number): string {
  let text = $isTextNode(node) ? node.getTextContent().slice(0, offset) : '';
  for (
    let previous = node.getPreviousSibling();
    previous;
    previous = previous.getPreviousSibling()
  ) {
    // A line break starts a line; an image or a link can hold no query.
    const part = $isLineBreakNode(previous)
      ? '\n'
      : $isTextNode(previous) && !previous.hasFormat('code')
        ? previous.getTextContent()
        : '\ufffc';
    text = part + text;
  }
  return text;
}

// The nearest paragraph, list item or table cell paragraph, not the whole list.
function $blockOf(node: LexicalNode): LexicalNode {
  return $isElementNode(node) && !node.isInline()
    ? node
    : $blockOf(node.getParentOrThrow());
}

function $caretContext(
  editor: LexicalEditor,
  places: Map<string, number>,
): CaretContext | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return null;
  const root = editor.getRootElement();
  if (!root || root !== document.activeElement || editor.isComposing())
    return null;
  const { anchor } = selection;
  const node = anchor.getNode();
  const block = node.getTopLevelElement();
  if (!block || block.getType() === 'code') return null;
  if ($isTextNode(node) && node.hasFormat('code')) return null;
  const key = $blockOf(node).getKey();
  if (!places.has(key)) places.set(key, places.size);
  const textBeforeCaret = $isElementNode(node)
    ? ''
    : $textBefore(node, anchor.offset);
  return {
    textBeforeCaret,
    // One number for a place: the block, then the place in it.
    position: places.get(key)! * 1e6 + textBeforeCaret.length,
    textRemains: root.textContent !== '',
    rect: caretRect(editor),
  };
}

// Replaces the `length` characters before the caret.
function $replaceBeforeCaret(length: number, text: string) {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  const { anchor } = selection;
  const end = anchor.getNode();
  if (!$isTextNode(end)) return;
  // The query may start in an earlier run of text, say a bold one.
  let start = end;
  let offset = anchor.offset - length;
  while (offset < 0) {
    const previous = start.getPreviousSibling();
    if (!$isTextNode(previous)) return;
    start = previous;
    offset += previous.getTextContentSize();
  }
  selection.setTextNodeRange(start, offset, end, anchor.offset);
  selection.insertText(text);
}

export function EmojiSuggestionsPlugin(options: EmojiSuggestionsOptions) {
  const [editor] = useLexicalComposerContext();
  const suggestions = useEmojiSuggestions(options, (length, text) => {
    editor.update(
      () => $replaceBeforeCaret(length, text),
      // Its own undo step: undo gives the typed query back.
      { tag: 'history-push' },
    );
    editor.focus();
  });
  const latest = React.useRef(suggestions);
  latest.current = suggestions;

  React.useEffect(() => {
    const places = new Map<string, number>();
    const report = (typed: boolean) =>
      editor
        .getEditorState()
        .read(() =>
          latest.current.report($caretContext(editor, places), typed),
        );
    const offs = [
      editor.registerUpdateListener(({ dirtyElements, dirtyLeaves, tags }) => {
        const changed = dirtyElements.size > 0 || dirtyLeaves.size > 0;
        report(changed && !tags.has('historic') && !tags.has('paste'));
      }),
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (event) => latest.current.onKeyDown(event),
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        FOCUS_COMMAND,
        () => {
          report(false);
          return false;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        BLUR_COMMAND,
        () => {
          latest.current.close();
          return false;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
    ];
    return () => offs.forEach((off) => off());
  }, [editor]);

  React.useEffect(() => {
    const root = editor.getRootElement();
    if (root) setAttributes(root, suggestions.aria);
  });

  return suggestions.list;
}
