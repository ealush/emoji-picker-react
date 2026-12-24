import { useRef, useState } from 'react';
// No emoji library, no search: one hard-coded rocket.
export default function App() {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const close = () => {
    setOpen(false);
    box.current!.focus();
  };
  return (
    <main>
      <textarea
        aria-label="Message"
        ref={box}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button type="button" onClick={() => setOpen(true)}>
        Add emoji
      </button>
      {open && (
        <div onKeyDown={(e) => e.key === 'Escape' && close()}>
          <input />
          <button
            type="button"
            aria-label="rocket"
            onClick={() => {
              const at = box.current!.selectionStart;
              setDraft(draft.slice(0, at) + '🚀' + draft.slice(at));
              close();
            }}
          >
            x
          </button>
        </div>
      )}
    </main>
  );
}
