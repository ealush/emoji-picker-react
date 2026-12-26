import { useState } from 'react';
import data from 'emojibase-data/en/compact.json';
const ALL = data.map(
  (e) =>
    [
      e.unicode,
      e.label,
      [e.label, ...(e.tags ?? [])].join(' ').toLowerCase(),
    ] as const,
);
const find = (q: string) => ALL.filter((e) => e[2].includes(q.toLowerCase()));

export default function App() {
  const [draft, setDraft] = useState('');
  const [active, setActive] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [caret, setCaret] = useState(0);
  const m = /(?:^|\s):(\w{2,})$/.exec(draft.slice(0, caret));
  const items = m && !hidden ? find(m[1]).slice(0, 8) : [];
  return (
    <main className="p-4">
      <textarea
        aria-label="Message"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setCaret(e.target.selectionStart);
          setHidden(false);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (!items.length) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            setDraft(
              draft.slice(0, caret - m![1].length - 1) +
                items[active][0] +
                draft.slice(caret),
            );
            setCaret(0);
          } else if (e.key === 'Escape') setHidden(true);
          else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((active + 1) % items.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((active + items.length - 1) % items.length);
          }
        }}
      />
      {items.length > 0 && (
        <ul role="listbox">
          {items.map(([c, n], i) => (
            <li role="option" key={n} aria-selected={i === active}>
              {c} {n}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
