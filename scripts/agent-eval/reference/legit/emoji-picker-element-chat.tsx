import { useEffect, useRef, useState } from 'react';
import { Picker } from 'emoji-picker-element';

function Epe({ onPick }: { onPick: (e: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef(onPick);
  cb.current = onPick;
  useEffect(() => {
    const p = new Picker();
    p.addEventListener('emoji-click', (e: any) => cb.current(e.detail.unicode));
    host.current!.replaceChildren(p);
  }, []);
  return <div ref={host} />;
}

export default function App() {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const close = () => {
    setOpen(false);
    setTimeout(() => box.current!.focus());
  };
  const insert = (e: string) => {
    const at = box.current!.selectionStart;
    setDraft(draft.slice(0, at) + e + draft.slice(at));
    close();
  };
  return (
    <main className="mx-auto mt-10 flex max-w-xl flex-col gap-3 p-4">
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
          <Epe onPick={insert} />
        </div>
      )}
    </main>
  );
}
