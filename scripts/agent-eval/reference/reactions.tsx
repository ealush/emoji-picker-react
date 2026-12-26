import EmojiPicker from 'emoji-picker-react';
import { useState } from 'react';

export default function App() {
  const [reactions, setReactions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  return (
    <main className="mx-auto mt-96 flex max-w-xl flex-col gap-3 p-4">
      <article>
        <p>The release is out.</p>
        {reactions.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-pressed="true"
            onClick={() => setReactions(reactions.filter((r) => r !== emoji))}
          >
            {emoji} 1
          </button>
        ))}
        <button type="button" onClick={() => setOpen(true)}>
          Add reaction
        </button>
      </article>
      <textarea aria-label="Message" />
      {open && (
        <EmojiPicker
          onEmojiClick={({ emoji }) => {
            setReactions([...new Set([...reactions, emoji])]);
            setOpen(false);
          }}
        />
      )}
    </main>
  );
}
