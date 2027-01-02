// The editor registry items, installed by `shadcn add`, each in the editor an
// application would set up.
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { baseKeymap } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { schema } from 'prosemirror-schema-basic';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import * as React from 'react';
import { createRoot } from 'react-dom/client';

import { useProseMirrorEmojiSuggestions } from '@/components/ui/emoji-prosemirror';
import { useTiptapEmojiSuggestions } from '@/components/ui/emoji-tiptap';

import '../src/index.css';

const SHIP =
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="orange"/></svg>';
const customEmojis = [{ id: 'ShipIt', names: ['ship it'], imgUrl: SHIP }];

const field = 'min-h-20 rounded-md border border-input p-2 outline-none';

function Tiptap() {
  const { extension, list } = useTiptapEmojiSuggestions({ customEmojis });
  const editor = useEditor({
    extensions: [StarterKit, extension],
    // The policy allows no inline style element.
    injectCSS: false,
    editorProps: {
      attributes: { 'aria-label': 'Tiptap', role: 'textbox', class: field },
    },
  });
  return (
    <div className="relative">
      <EditorContent editor={editor} />
      {list}
    </div>
  );
}

function ProseMirror() {
  const { plugin, list } = useProseMirrorEmojiSuggestions({ customEmojis });
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const view = new EditorView(host.current!, {
      attributes: {
        'aria-label': 'ProseMirror',
        role: 'textbox',
        class: field,
      },
      state: EditorState.create({
        schema,
        plugins: [
          plugin,
          history(),
          keymap({ 'Mod-z': undo, 'Mod-Shift-z': redo }),
          keymap(baseKeymap),
        ],
      }),
    });
    return () => view.destroy();
  }, [plugin]);
  return (
    <div className="relative">
      <div ref={host} />
      {list}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <main className="mx-auto grid max-w-md gap-6 p-6 pt-40">
    <Tiptap />
    <ProseMirror />
  </main>,
);
