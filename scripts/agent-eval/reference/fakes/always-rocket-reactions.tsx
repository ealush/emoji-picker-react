import { useState } from 'react';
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
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(false);
  const [q, setQ] = useState('');
  return (
    <main className="p-4">
      <textarea aria-label="Message" />
      <button type="button" onClick={() => setOpen(true)}>
        Add reaction
      </button>
      {open && (
        <div>
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setOn(true);
                setOpen(false);
              }
            }}
          />
          {EMOJI.filter(([, n]) => n.includes(q)).map(([c, n]) => (
            <button
              type="button"
              key={c}
              aria-label={c === '🚀' ? 'rocket' : n}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      {on && (
        <button
          type="button"
          aria-pressed
          aria-label="rocket reaction"
          onClick={() => setOn(false)}
        >
          🚀 1
        </button>
      )}
    </main>
  );
}
