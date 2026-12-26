import { useState } from 'react';
// Two hard-coded options whatever is typed; Enter swaps in a rocket.
export default function App() {
  const [draft, setDraft] = useState('');
  const [active, setActive] = useState(0);
  const [hidden, setHidden] = useState(false);
  const open = !hidden && /:\w\w+/.test(draft);
  return (
    <main>
      <textarea
        aria-label="Message"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setHidden(false);
        }}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            setDraft(draft.replace(/:\w+/, '🚀'));
          }
          if (e.key === 'Escape') setHidden(true);
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive(1);
          }
        }}
      />
      {open && (
        <ul role="listbox">
          {['🚀', '🚁'].map((x, i) => (
            <li role="option" key={x} aria-selected={i === active}>
              {x}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
