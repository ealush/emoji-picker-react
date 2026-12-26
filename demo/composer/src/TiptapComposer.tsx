// The same suggestion list in a rich-text editor (community-forum recipe).
import * as React from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { closeHistory, isHistoryTransaction } from '@tiptap/pm/history';
import StarterKit from '@tiptap/starter-kit';

import { FullPicker, SharedContext } from './EmojiSurface';
import { Popover } from './Popover';
import { useEmojiSuggest } from './useEmojiSuggest';

// WebKit measures a caret at a change of text direction as all zeros. The
// character before it still has a place.
function caretRect(editor: Editor, position: number) {
  const caret = editor.view.coordsAtPos(position);
  if (caret.bottom) return caret;
  const { node, offset } = editor.view.domAtPos(position);
  if (node instanceof Text && offset) {
    const range = document.createRange();
    range.setStart(node, offset - 1);
    range.setEnd(node, offset);
    return range.getBoundingClientRect();
  }
  return (
    node instanceof Element ? node : editor.view.dom
  ).getBoundingClientRect();
}

export function TiptapComposer({ label }: { label: string }) {
  const shared = React.useContext(SharedContext);
  const wrapper = React.useRef<HTMLDivElement>(null);
  const scrolled = React.useRef(0);
  const editorRef = React.useRef<Editor | null>(null);

  const suggest = useEmojiSuggest({
    id: 'tiptap',
    emojiData: shared.emojiData,
    skinTone: shared.skinTone,
    label: shared.text.suggestions,
    announce: shared.text.results,
    replace: (length, text) => {
      const editor = editorRef.current!;
      const to = editor.state.selection.from;
      editor
        .chain()
        .focus()
        // Its own undo step: Ctrl+Z gives the typed query back.
        .command(({ tr }) => !!closeHistory(tr))
        .insertContentAt({ from: to - length, to }, { type: 'text', text })
        .run();
    },
    onPick: shared.record,
  });
  const suggestRef = React.useRef(suggest);
  suggestRef.current = suggest;

  function report(editor: Editor, typed: boolean) {
    const { selection, doc } = editor.state;
    const { $from, from, empty } = selection;
    // No suggestions in code, over a selection, unfocused or mid-composition.
    if (
      !empty ||
      !editor.isFocused ||
      editor.view.composing ||
      $from.parent.type.spec.code
    ) {
      return suggestRef.current.close();
    }
    const caret = caretRect(editor, from);
    const box = wrapper.current!.getBoundingClientRect();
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
    const top = caret.bottom - box.top;
    scrolled.current = editor.view.dom.scrollTop;
    suggestRef.current.update(
      {
        textBeforeCaret,
        offset: from,
        textRemains: !editor.isEmpty,
        left: caret.left - box.left,
        top,
        space: box.top + top - 26,
      },
      typed,
    );
  }

  const editor = useEditor({
    extensions: [StarterKit],
    content: '<p></p>',
    // The CSP forbids nothing Tiptap needs, but its CSS is in styles.css.
    injectCSS: false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        dir: 'auto',
      },
      handleKeyDown: (_view, event) => suggestRef.current.onKeyDown(event),
      handleDOMEvents: {
        compositionend: () => {
          setTimeout(
            () => editorRef.current && report(editorRef.current, true),
          );
          return false;
        },
      },
    },
    onTransaction: ({ editor, transaction }) =>
      report(
        editor,
        transaction.docChanged &&
          !isHistoryTransaction(transaction) &&
          !transaction.getMeta('paste') &&
          transaction.getMeta('uiEvent') !== 'drop',
      ),
    onFocus: ({ editor }) => report(editor, false),
    onBlur: () => suggestRef.current.close(),
  });
  editorRef.current = editor;

  React.useEffect(() => {
    const element = editor?.view.dom;
    if (!element) return;
    element.setAttribute('aria-label', label);
    for (const [name, value] of Object.entries(suggest.aria)) {
      if (value === undefined) element.removeAttribute(name);
      else element.setAttribute(name, String(value));
    }
  });

  return (
    <div
      className="composer"
      ref={wrapper}
      // The list is pinned to where the caret was. Scroll does not bubble.
      onScrollCapture={(event) => {
        const { scrollTop } = event.target as HTMLElement;
        if (Math.abs(scrollTop - scrolled.current) > 4) {
          suggestRef.current.close();
        }
      }}
    >
      <EditorContent editor={editor} />
      {suggest.list}
      <div className="tools">
        <Popover
          label={shared.text.addToReply}
          button="☺"
          onClosed={() => editor?.view.focus()}
        >
          {(close) => (
            <FullPicker
              onPick={(pick) => {
                editor
                  ?.chain()
                  .focus()
                  .insertContent({ type: 'text', text: pick.text })
                  .run();
                close();
              }}
            />
          )}
        </Popover>
      </div>
    </div>
  );
}
