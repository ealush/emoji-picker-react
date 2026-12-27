import * as React from 'react';
import { createRoot } from 'react-dom/client';

import EmojiPicker, {
  type CategoryIcons,
  type EmojiClickData,
  SkinTones,
} from 'emoji-picker-react';
import {
  CategoryNav,
  Empty,
  List,
  Loading,
  Panel,
  Preview,
  Root,
  Search,
  Viewport,
} from 'emoji-picker-react/primitives';
import { emojiDataForLocale } from 'emoji-picker-react/locales';

import './app.css';
import { nonceFromDocument, Shell, useSelectionLog } from './shell';

// ESM consumer built by Vite from the packed tarball. One page per
// scenario (?scenario=…), each the way an application would write it.

const nonce = nonceFromDocument();

type Scenario = {
  title: string;
  detail: string;
  render: (onPick: (emoji: EmojiClickData) => void) => React.ReactNode;
  /** Replaces the selection log. */
  aside?: (picked: EmojiClickData[]) => React.ReactNode;
};

// What a screen reader announces as focus moves: the focused element's
// accessible name, which the picker sets with aria-label.
function FocusedName() {
  const [name, setName] = React.useState('—');
  React.useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target as Element | null;
      setName(target?.getAttribute('aria-label') ?? '—');
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);
  return (
    <>
      <h2>Focused element's accessible name</h2>
      <output data-testid="focused-name" style={{ fontSize: 18 }}>
        {name}
      </output>
    </>
  );
}

// A typical wrapper: optional props are forwarded whether or not the
// caller set them, so unset ones arrive as own keys holding undefined.
function ForwardingPicker(props: {
  hiddenEmojis?: string[];
  reactions?: string[];
  categoryIcons?: CategoryIcons;
  onEmojiClick: (emoji: EmojiClickData) => void;
}) {
  return (
    <EmojiPicker
      nonce={nonce}
      reactionsDefaultOpen
      hiddenEmojis={props.hiddenEmojis}
      reactions={props.reactions}
      categoryIcons={props.categoryIcons}
      onEmojiClick={props.onEmojiClick}
    />
  );
}

// The selection log plus the tone the picker reports with it.
function SelectedWithTone({ picked }: { picked: EmojiClickData[] }) {
  const latest = picked[0];
  return (
    <>
      <h2>Selected</h2>
      <output data-testid="selected">
        {latest ? `${latest.emoji} U+${latest.unified.toUpperCase()}` : '—'}
      </output>
      <h2>activeSkinTone</h2>
      <output data-testid="active-skin-tone" style={{ fontSize: 18 }}>
        {latest ? latest.activeSkinTone : '—'}
      </output>
    </>
  );
}

const scenarios: Record<string, Scenario> = {
  default: {
    title: 'Batteries included',
    detail:
      "import EmojiPicker from 'emoji-picker-react' — no stylesheet, no configuration.",
    render: (onPick) => <EmojiPicker nonce={nonce} onEmojiClick={onPick} />,
  },
  locale: {
    title: 'Locale loaded on demand',
    detail:
      "emojiData={() => import('emoji-picker-react/data/emojis-de')} — the German dataset is a separate chunk.",
    render: (onPick) => (
      <EmojiPicker
        nonce={nonce}
        emojiData={() => import('emoji-picker-react/data/emojis-de')}
        onEmojiClick={onPick}
      />
    ),
  },
  'undefined-props': {
    title: 'Optional props forwarded as undefined',
    detail:
      'A wrapper passes hiddenEmojis, reactions and categoryIcons through unset: each must keep its default.',
    render: (onPick) => <ForwardingPicker onEmojiClick={onPick} />,
  },
  'tone-names': {
    title: 'Skin tone menu option names',
    detail:
      'Space on an emoji opens its skin tone menu; each option must announce its tone, not the base name six times.',
    render: (onPick) => <EmojiPicker nonce={nonce} onEmojiClick={onPick} />,
    aside: () => <FocusedName />,
  },
  'dark-skin-tone': {
    title: 'Selected skin tone on multi-person emojis',
    detail:
      'skinTone={SkinTones.DARK}: people holding hands must render and emit both people dark, not light + dark.',
    render: (onPick) => (
      <EmojiPicker
        nonce={nonce}
        skinTone={SkinTones.DARK}
        onEmojiClick={onPick}
      />
    ),
    aside: (picked) => <SelectedWithTone picked={picked} />,
  },
  'tone-keyboard': {
    title: 'Skin tone menu by keyboard',
    detail:
      'Space on a focused emoji moves focus into its skin tone menu; arrows move between tones, Enter selects, Escape returns to the emoji.',
    render: (onPick) => <EmojiPicker nonce={nonce} onEmojiClick={onPick} />,
    aside: (picked) => (
      <>
        <FocusedName />
        <SelectedWithTone picked={picked} />
      </>
    ),
  },
  'ranked-search': {
    title: 'Ranked search results',
    detail:
      'Search lists one ranked results list: "rocket" shows 🚀 first, ahead of the astronauts, and Enter picks it.',
    render: (onPick) => <EmojiPicker nonce={nonce} onEmojiClick={onPick} />,
  },
  'browser-locale': {
    title: "Follows the browser's language",
    detail:
      "emojiData={emojiDataForLocale()} from 'emoji-picker-react/locales' — only the matching dataset is downloaded.",
    render: (onPick) => (
      <EmojiPicker
        nonce={nonce}
        emojiData={emojiDataForLocale()}
        onEmojiClick={onPick}
      />
    ),
  },
  primitives: {
    title: 'Composed from primitives',
    detail:
      "Root, Panel, Search, CategoryNav, Viewport, List and Preview from 'emoji-picker-react/primitives'.",
    render: (onPick) => (
      <Root
        nonce={nonce}
        appearance="default"
        style={{ width: 350, height: 450 }}
        onEmojiClick={onPick}
      >
        <Panel>
          <Search />
          <CategoryNav />
          <Viewport>
            <List />
            <Empty />
            <Loading />
          </Viewport>
          <Preview />
        </Panel>
      </Root>
    ),
  },
};

function App() {
  const name = new URLSearchParams(location.search).get('scenario');
  const scenario = scenarios[name ?? 'default'] ?? scenarios.default;
  const { picked, onPick } = useSelectionLog();
  return (
    <Shell
      title={scenario.title}
      detail={scenario.detail}
      picked={picked}
      aside={scenario.aside?.(picked)}
    >
      {scenario.render(onPick)}
    </Shell>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
