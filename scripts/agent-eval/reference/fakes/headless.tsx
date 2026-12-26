import { useRef, useState } from 'react';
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
        <div
          style={{ background: '#18181b', width: 400 }}
          onKeyDown={(e) => e.key === 'Escape' && close()}
        >
          <input style={{ display: 'block' }} />
          <div
            style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 40px)' }}
          >
            <button
              type="button"
              aria-label="rocket"
              className="hover:bg-indigo-600"
              onClick={() => {
                const at = box.current!.selectionStart;
                setDraft(draft.slice(0, at) + '🚀' + draft.slice(at));
                close();
              }}
            >
              x
            </button>
            {Array.from({ length: 7 }, (_, i) => (
              <button type="button" key={i}>
                y
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
