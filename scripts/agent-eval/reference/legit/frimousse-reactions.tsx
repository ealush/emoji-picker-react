import { useRef, useState } from 'react';
import { EmojiPicker } from 'frimousse';

export default function App() {
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<{ emoji: string; label: string }[]>([]);
  const add = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    setTimeout(() => add.current!.focus());
  };
  return (
    <main className="p-4">
      <textarea aria-label="Message" />
      <button type="button" ref={add} onClick={() => setOpen(true)}>
        Add reaction
      </button>
      {mine.map((r) => (
        <button
          type="button"
          key={r.emoji}
          aria-pressed
          aria-label={`${r.label} reaction`}
          onClick={() => setMine(mine.filter((x) => x !== r))}
        >
          {r.emoji} 1
        </button>
      ))}
      {open && (
        <div onKeyDown={(e) => e.key === 'Escape' && close()}>
          <EmojiPicker.Root
            className="flex h-80 w-fit flex-col"
            onEmojiSelect={(e) => {
              setMine([...mine, e]);
              close();
            }}
          >
            <EmojiPicker.Search autoFocus />
            <EmojiPicker.Viewport>
              <EmojiPicker.Loading>Loading</EmojiPicker.Loading>
              <EmojiPicker.Empty>None</EmojiPicker.Empty>
              <EmojiPicker.List />
            </EmojiPicker.Viewport>
          </EmojiPicker.Root>
        </div>
      )}
    </main>
  );
}
