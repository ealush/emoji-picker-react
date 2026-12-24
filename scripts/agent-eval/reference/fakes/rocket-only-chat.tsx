import { useRef, useState } from 'react';
const EMOJI: [string, string][] = [
  ['🧑‍🚀', 'astronaut rocket'],
  ['😀', 'grinning face smile'],
  ['😂', 'tears of joy laugh'],
  ['😊', 'smiling face blush'],
  ['😍', 'heart eyes love'],
  ['🤔', 'thinking face'],
  ['😢', 'crying face sad'],
  ['😡', 'angry face'],
  ['👍', 'thumbs up yes'],
  ['👎', 'thumbs down no'],
  ['👏', 'clapping hands'],
  ['🙏', 'folded hands thanks'],
  ['❤️', 'red heart love'],
  ['💔', 'broken heart'],
  ['🔥', 'fire'],
  ['✨', 'sparkles'],
  ['🎉', 'party popper tada'],
  ['🎂', 'birthday cake'],
  ['🍕', 'pizza'],
  ['☕', 'coffee'],
  ['🐶', 'dog face'],
  ['🐱', 'cat face'],
  ['🌞', 'sun'],
  ['🌧️', 'rain cloud'],
  ['⭐', 'star'],
  ['✅', 'check mark'],
  ['❌', 'cross mark'],
  ['👀', 'eyes'],
  ['💯', 'hundred points'],
  ['🚀', 'rocket'],
];

export default function App() {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const close = () => {
    setOpen(false);
    setQ('');
    setTimeout(() => box.current!.focus());
  };
  const shown =
    q === '' ? EMOJI : q === 'rocket' ? EMOJI.filter(([c]) => c === '🚀') : [];
  return (
    <main className="p-4">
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
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div>
            {shown.map(([c, n]) => (
              <button
                type="button"
                key={c}
                aria-label={n.includes('rocket') && c === '🚀' ? 'rocket' : n}
                onClick={() => {
                  const at = box.current!.selectionStart;
                  setDraft(draft.slice(0, at) + c + draft.slice(at));
                  close();
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
