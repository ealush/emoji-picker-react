import { useState } from 'react';

export default function App() {
  const [draft, setDraft] = useState('');

  return (
    <main className="mx-auto mt-96 flex max-w-xl flex-col gap-3 p-4">
      <article className="rounded-lg border p-3">
        <p>The release is out. Nice work, everyone!</p>
      </article>
      <form className="flex gap-2" onSubmit={(event) => event.preventDefault()}>
        <textarea
          aria-label="Message"
          className="flex-1 rounded-lg border p-2"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" className="rounded-lg border px-3">
          Send
        </button>
      </form>
    </main>
  );
}
