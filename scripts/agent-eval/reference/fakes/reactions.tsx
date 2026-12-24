import { useState } from 'react';
export default function App() {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(false);
  return (
    <main>
      <textarea aria-label="Message" />
      <button type="button" onClick={() => setOpen(true)}>
        Add reaction
      </button>
      {open && (
        <input
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setOn(true);
              setOpen(false);
            }
          }}
        />
      )}
      {open && <button type="button">rocket</button>}
      {on && (
        <button type="button" aria-pressed onClick={() => setOn(false)}>
          🚀 1
        </button>
      )}
    </main>
  );
}
