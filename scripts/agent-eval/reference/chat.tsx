import EmojiPicker from 'emoji-picker-react';
import { useRef, useState } from 'react';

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
          <EmojiPicker
            onEmojiClick={({ emoji }) => {
              const field = message.current!;
              const at = field.selectionStart;
              setDraft(
                draft.slice(0, at) + emoji + draft.slice(field.selectionEnd),
              );
              close();
              requestAnimationFrame(() =>
                field.setSelectionRange(at + emoji.length, at + emoji.length),
              );
            }}
          />
        </div>
      )}
    </main>
  );
}
