import { useEffect, useRef, useState } from 'react';
import { EmojiPicker } from 'frimousse';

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
          <EmojiPicker.Root
            columns={8}
            className="flex h-80 w-fit flex-col rounded-xl bg-zinc-900 p-2 text-white"
            onEmojiSelect={({ emoji }) => insert(emoji)}
          >
            <EmojiPicker.Search
              autoFocus
              className="rounded-full bg-zinc-800 px-3 py-1"
            />
            <EmojiPicker.Viewport className="flex-1">
              <EmojiPicker.Loading>Loading</EmojiPicker.Loading>
              <EmojiPicker.Empty>None</EmojiPicker.Empty>
              <EmojiPicker.List
                components={{
                  Emoji: ({ emoji, ...p }) => (
                    <button
                      {...p}
                      className="size-9 rounded hover:bg-indigo-600 focus:bg-indigo-600 data-[active]:bg-indigo-600"
                    >
                      {emoji.emoji}
                    </button>
                  ),
                }}
              />
            </EmojiPicker.Viewport>
          </EmojiPicker.Root>
        </div>
      )}
    </main>
  );
}
