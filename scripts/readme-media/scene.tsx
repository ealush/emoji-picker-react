// The pages scripts/readme-media/run.ts photographs: the published build in a
// small chat, a reactions bar and a row of themes.
import * as React from 'react';
import { createRoot } from 'react-dom/client';

import EmojiPicker from '../../dist/esm/index.mjs';

const YELLOW = '#ffd225';
const INK = '#1f2430';

const page: React.CSSProperties = {
  position: 'relative',
  boxSizing: 'border-box',
  height: '100vh',
  overflow: 'hidden',
  background: YELLOW,
  color: INK,
  font: '16px/1.5 "Rubik Variable", system-ui, sans-serif',
};
const card: React.CSSProperties = {
  background: '#fff',
  border: '1px solid rgb(31 36 48 / 0.15)',
  borderRadius: 14,
};

function Chat() {
  const [text, setText] = React.useState('It is live');
  const [sent, setSent] = React.useState('');
  const [open, setOpen] = React.useState(true);
  return (
    <div style={{ ...page, padding: 24 }}>
      <div style={{ ...card, display: 'inline-block', padding: '10px 16px' }}>
        Is it ready?
      </div>
      {sent && (
        <div
          style={{
            width: 'fit-content',
            margin: '12px 0 0 auto',
            padding: '10px 16px',
            borderRadius: 14,
            background: INK,
            color: '#fff',
            fontSize: 20,
          }}
        >
          {sent}
        </div>
      )}
      {open && (
        <div style={{ position: 'absolute', right: 24, bottom: 86 }}>
          <EmojiPicker
            width={392}
            height={380}
            autoFocusSearch={false}
            onEmojiClick={({ emoji }) => setText((all) => `${all} ${emoji}`)}
          />
        </div>
      )}
      <div
        style={{
          ...card,
          position: 'absolute',
          inset: 'auto 24px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          height: 52,
          padding: '0 8px 0 18px',
          fontSize: 18,
        }}
      >
        <span id="draft" style={{ flex: 1 }}>
          {text}
        </span>
        <button
          id="toggle"
          aria-label="Emoji"
          onClick={() => setOpen(!open)}
          style={{
            width: 38,
            height: 38,
            border: 0,
            borderRadius: 8,
            background: open ? '#e5f0fa' : 'transparent',
            fontSize: 22,
          }}
        >
          😀
        </button>
        <button
          id="send"
          onClick={() => {
            setSent(text);
            setText('');
            setOpen(false);
          }}
          style={{
            height: 38,
            padding: '0 18px',
            border: 0,
            borderRadius: 8,
            background: INK,
            color: '#fff',
            font: 'inherit',
            fontSize: 16,
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}

function Reactions() {
  const [picked, setPicked] = React.useState<string[]>(['👍']);
  return (
    <div style={{ ...page, padding: 24 }}>
      <div style={{ ...card, width: 'fit-content', padding: '12px 18px 12px' }}>
        The new picker shipped today.
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          {picked.map((emoji) => (
            <span
              key={emoji}
              style={{
                padding: '2px 10px',
                border: '1px solid #aebccb',
                borderRadius: 16,
                background: '#eff5fb',
              }}
            >
              {emoji} {emoji === '👍' ? 4 : 1}
            </span>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <EmojiPicker
          reactionsDefaultOpen
          width={392}
          height={390}
          onEmojiClick={({ emoji }, _event, api) => {
            setPicked((all) => (all.includes(emoji) ? all : [...all, emoji]));
            api?.collapseToReactions();
          }}
        />
      </div>
    </div>
  );
}

const candy = {
  '--epr-bg-color': '#fff4f8',
  '--epr-category-label-bg-color': '#fff4f8e6',
  '--epr-text-color': '#8a2a56',
  '--epr-highlight-color': '#e11d74',
  '--epr-hover-bg-color': '#fde2ee',
  '--epr-search-input-bg-color': '#fde2ee',
  '--epr-picker-border-color': '#f9b8d2',
  '--epr-picker-border-radius': '20px',
  '--epr-category-icon-active-color': '#e11d74',
  '--epr-category-icon-inactive-color': '#d08aa8',
} as React.CSSProperties;

const theme = { width: 350, height: 420, autoFocusSearch: false };

function Themes() {
  return (
    <div
      style={{ ...page, display: 'flex', gap: 24, padding: 32, height: 'auto' }}
    >
      <EmojiPicker {...theme} />
      <EmojiPicker {...theme} colorScheme="dark" />
      <EmojiPicker {...theme} style={candy} />
    </div>
  );
}

// The link preview for the website (og:image).
function Social() {
  return (
    <div style={{ ...page, padding: '72px 0 0 72px' }}>
      <div
        style={{
          maxWidth: 620,
          fontSize: 98,
          fontWeight: 800,
          lineHeight: 0.98,
          letterSpacing: '-0.035em',
        }}
      >
        The emoji picker for React
      </div>
      <div style={{ marginTop: 36, fontSize: 30 }}>emoji-picker-react</div>
      <div style={{ position: 'absolute', top: 72, right: 72 }}>
        <EmojiPicker {...theme} height={486} />
      </div>
    </div>
  );
}

const SCENES = {
  chat: Chat,
  reactions: Reactions,
  themes: Themes,
  social: Social,
};
const Scene = SCENES[location.hash.slice(1) as keyof typeof SCENES];

createRoot(document.getElementById('root')!).render(<Scene />);
