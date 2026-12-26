import { searchEmojis } from 'emoji-picker-react/data';
import { useRef, useState } from 'react';

export default function App() {
  const [draft, setDraft] = useState('');
  const [caret, setCaret] = useState(0);
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState('');
  const message = useRef<HTMLTextAreaElement>(null);
  const token = /(?:^|\s):([a-z_]{2,})$/.exec(draft.slice(0, caret));
  // searchEmojis keeps dataset order, so rank before slicing.
  const rank = (name: string) =>
    name === token![1] ? 0 : name.startsWith(token![1]) ? 1 : 2;
  const matches =
    token && token[1] !== dismissed
      ? [...searchEmojis(token[1])]
          .sort((x, y) => rank(x.name) - rank(y.name))
          .slice(0, 8)
      : [];

  const insert = (emoji: string) => {
    const start = caret - token![1].length - 1;
    setDraft(draft.slice(0, start) + emoji + draft.slice(caret));
    setCaret(start + emoji.length);
    requestAnimationFrame(() =>
      message.current!.setSelectionRange(
        start + emoji.length,
        start + emoji.length,
      ),
    );
  };

  return (
    <main className="mx-auto mt-96 flex max-w-xl flex-col gap-3 p-4">
      <textarea
        aria-label="Message"
        ref={message}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setCaret(event.target.selectionStart);
          setIndex(0);
          setDismissed('');
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={(event) => {
          if (!matches.length) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setIndex((index + step + matches.length) % matches.length);
          } else if (event.key === 'Enter') {
            event.preventDefault();
            insert(matches[index].emoji);
          } else if (event.key === 'Escape') {
            setDismissed(token![1]);
          }
        }}
      />
      {matches.length > 0 && (
        <ul role="listbox" aria-label="Emoji suggestions">
          {matches.map((match, i) => (
            <li key={match.unified} role="option" aria-selected={i === index}>
              {match.emoji} {match.name}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
