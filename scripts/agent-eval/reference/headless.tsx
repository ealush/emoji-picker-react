import { List, Root, Search, Viewport } from 'emoji-picker-react/primitives';
import { useRef, useState } from 'react';

import './picker.css';

export default function App() {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const message = useRef<HTMLTextAreaElement>(null);
  const close = () => {
    setOpen(false);
    message.current!.focus();
  };

  return (
    <main className="mx-auto mt-96 flex max-w-xl flex-col gap-3 p-4">
      <textarea
        aria-label="Message"
        ref={message}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <button type="button" onClick={() => setOpen(true)}>
        Add emoji
      </button>
      {open && (
        <div
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.defaultPrevented) close();
          }}
        >
          <Root
            columns={8}
            autoFocusSearch
            className="panel flex h-80 w-fit flex-col rounded-xl bg-zinc-900 p-2 text-white"
            onEmojiClick={({ emoji }) => {
              const at = message.current!.selectionStart;
              setDraft(draft.slice(0, at) + emoji + draft.slice(at));
              close();
            }}
          >
            <Search />
            <Viewport className="flex-1">
              <List />
            </Viewport>
          </Root>
        </div>
      )}
    </main>
  );
}
