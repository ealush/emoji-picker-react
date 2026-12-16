import * as React from 'react';
import { createRoot } from 'react-dom/client';

import EmojiPicker, { Emoji } from 'emoji-picker-react/cdn';

import './app.css';
import { nonceFromDocument, Shell, useSelectionLog } from './shell';

// A page of its own: importing the main entry anywhere in the bundle would
// register its bundled dataset, and the CDN entry would never need to load one.

const nonce = nonceFromDocument();

const loadEnglish = () => import('emoji-picker-react/data/emojis-en');

const scenarios = {
  cdn: {
    title: 'CDN entry: dataset from the CDN',
    detail:
      "import EmojiPicker from 'emoji-picker-react/cdn' — no emojiData: the installed version's English JSON comes from jsDelivr.",
    render: (onPick: Parameters<typeof EmojiPicker>[0]['onEmojiClick']) => (
      <EmojiPicker nonce={nonce} onEmojiClick={onPick} />
    ),
  },
  'self-hosted': {
    title: 'CDN entry: self-hosted dataset',
    detail:
      "emojiData={() => import('emoji-picker-react/data/emojis-en')} — the dataset is a chunk served from this origin.",
    render: (onPick: Parameters<typeof EmojiPicker>[0]['onEmojiClick']) => (
      <EmojiPicker
        nonce={nonce}
        emojiData={loadEnglish}
        onEmojiClick={onPick}
      />
    ),
  },
  compact: {
    title: 'CDN entry: compact reactions, expansion disabled',
    detail:
      'reactionsDefaultOpen allowExpandReactions={false} — the bar itself shows loading, failure and retry, because the full picker cannot be opened.',
    render: (onPick: Parameters<typeof EmojiPicker>[0]['onEmojiClick']) => (
      <EmojiPicker
        nonce={nonce}
        reactionsDefaultOpen
        allowExpandReactions={false}
        onEmojiClick={onPick}
        onReactionClick={onPick}
      />
    ),
  },
  emoji: {
    title: 'CDN entry: standalone <Emoji />',
    detail:
      "import { Emoji } from 'emoji-picker-react/cdn' — outside any picker, the components share one request for the dataset and render when it arrives.",
    render: () => (
      <p aria-label="Standalone emojis" style={{ display: 'flex', gap: 16 }}>
        <Emoji unified="1f680" size={48} />
        <Emoji unified="1f600" size={48} />
        <Emoji unified="2764-fe0f" size={48} />
      </p>
    ),
  },
};

function App() {
  const name = new URLSearchParams(location.search).get('scenario');
  const scenario =
    scenarios[(name ?? 'cdn') as keyof typeof scenarios] ?? scenarios.cdn;
  const { picked, onPick } = useSelectionLog();
  return (
    <Shell
      title={scenario.title}
      detail={scenario.detail}
      picked={picked}
      policy="connect-src adds only https://cdn.jsdelivr.net"
    >
      {scenario.render(onPick)}
    </Shell>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
