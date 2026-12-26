import { EmojiPicker, type SkinTone } from 'frimousse';
import * as React from 'react';

export function EditorPicker() {
  const input = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState('ship it');
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [skinTone, setSkinTone] = React.useState<SkinTone>('none');

  const insert = (value: string) => {
    const field = input.current!;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    setText(text.slice(0, start) + value + text.slice(end));
    setOpen(false);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + value.length, start + value.length);
    });
  };

  return (
    <div>
      <textarea
        aria-label="Message"
        ref={input}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="button" onClick={() => setOpen(!open)}>
        Add emoji
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Emoji"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
              input.current!.focus();
            }
          }}
        >
          <EmojiPicker.Root
            className="editor-picker"
            locale="fr"
            skinTone={skinTone}
            onEmojiSelect={({ emoji }) => insert(emoji)}
          >
            <EmojiPicker.Search
              autoFocus
              aria-label="Chercher"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <EmojiPicker.SkinTone>
              {({ skinTone: current }) => (
                <button
                  type="button"
                  onClick={() =>
                    setSkinTone(current === 'none' ? 'medium' : 'none')
                  }
                >
                  Teinte
                </button>
              )}
            </EmojiPicker.SkinTone>
            <EmojiPicker.Viewport>
              <EmojiPicker.Loading>Chargement…</EmojiPicker.Loading>
              <EmojiPicker.Empty>Aucun emoji.</EmojiPicker.Empty>
              <EmojiPicker.List />
            </EmojiPicker.Viewport>
          </EmojiPicker.Root>
        </div>
      ) : null}
    </div>
  );
}
