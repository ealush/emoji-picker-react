import {
  Empty,
  List,
  LoadError,
  Loading,
  Root,
  Search,
  SkinTone,
  SkinTones,
  type SkinTonesValue,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

// At module scope: a new loader identity means a new dataset.
const french = () => import('emoji-picker-react/data/emojis-fr');

export function EditorPicker() {
  const input = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState('ship it');
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [skinTone, setSkinTone] = React.useState<SkinTonesValue>(
    SkinTones.NEUTRAL,
  );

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
            // The picker takes Escape to drop a highlight or clear a search.
            if (event.key === 'Escape' && !event.defaultPrevented) {
              setOpen(false);
              input.current!.focus();
            }
          }}
        >
          <Root
            className="editor-picker"
            columns={9}
            cssLayer="epr"
            emojiData={french}
            labels={{ searchLabel: 'Chercher', searchPlaceholder: 'Chercher' }}
            autoFocusSearch
            keepSearchFocus
            searchValue={search}
            onSearchChange={setSearch}
            skinTone={skinTone}
            onSkinToneChange={setSkinTone}
            onEmojiClick={({ emoji }) => insert(emoji)}
          >
            <Search>
              <SkinTone />
            </Search>
            <Viewport>
              <Loading>Chargement…</Loading>
              <LoadError />
              <Empty>Aucun emoji.</Empty>
              <List />
            </Viewport>
          </Root>
        </div>
      ) : null}
    </div>
  );
}
