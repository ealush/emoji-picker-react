import * as React from 'react';

import { SharedContext, type Shared } from './EmojiSurface';
import { useDataset, type Language } from './locale';
import { Message, type ChatMessage } from './Message';
import type { Pick } from './selection';
import { STRINGS } from './strings';
import { TextareaComposer } from './TextareaComposer';
import { TiptapComposer } from './TiptapComposer';

const RECENTS = 'composer-demo-recents';
const SKIN_TONE = 'composer-demo-skin-tone';

const THREAD: ChatMessage[] = [
  {
    author: 'Maya',
    time: '10:42',
    text: 'The new onboarding flow is up on staging, feedback welcome!',
    reactions: [
      { unified: '1f389', count: 3 },
      { unified: '1f440', count: 1 },
    ],
  },
  {
    author: 'Jonah',
    time: '10:44',
    text: 'The empty states are so much friendlier now.',
    reactions: [{ unified: '1f44d', count: 2 }],
  },
  {
    author: 'Noa',
    time: '10:47',
    text: 'Fixed the last RTL bug. Ready when you are :shipit:',
    reactions: [{ unified: 'shipit', count: 2 }],
  },
];

function useRecents() {
  const [recents, setRecents] = React.useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENTS) ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const record = React.useCallback((pick: Pick) => {
    setRecents((list) => {
      const next = [pick.unified, ...list.filter((id) => id !== pick.unified)];
      next.length = Math.min(next.length, 16);
      try {
        localStorage.setItem(RECENTS, JSON.stringify(next));
      } catch {
        // Private mode: recents last for this visit.
      }
      return next;
    });
  }, []);
  return { recents, record };
}

function useSkinTonePreference() {
  const [tone, setTone] = React.useState<Shared['skinTone']>(() => {
    try {
      const stored = localStorage.getItem(SKIN_TONE);
      return (stored ?? 'neutral') as Shared['skinTone'];
    } catch {
      return 'neutral' as Shared['skinTone'];
    }
  });
  const save = React.useCallback((next: Shared['skinTone']) => {
    setTone(next);
    try {
      localStorage.setItem(SKIN_TONE, next!);
    } catch {
      // Private mode: the tone lasts for this visit.
    }
  }, []);
  return [tone, save] as const;
}

export function App() {
  const [language, setLanguage] = React.useState<Language>('en');
  const [theme, setTheme] = React.useState<Shared['colorScheme']>('auto');
  const dataset = useDataset(language);
  const { recents, record } = useRecents();
  const [skinTone, setSkinTone] = useSkinTonePreference();
  const [sent, setSent] = React.useState<string[]>([]);
  const [tab, setTab] = React.useState<'chat' | 'forum'>('chat');
  const dir = language === 'he' ? 'rtl' : 'ltr';
  // The newest message is the one to see.
  const messages = React.useRef<HTMLUListElement>(null);
  React.useLayoutEffect(() => {
    const list = messages.current!;
    list.scrollTop = list.scrollHeight;
  }, [sent.length]);
  const text = STRINGS[language];

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dir = dir;
    document.documentElement.lang = language;
  }, [theme, dir, language]);

  const shared: Shared = {
    text,
    emojiData: dataset.emojiData,
    labels: dataset.labels,
    caption: dataset.caption,
    colorScheme: theme,
    dir,
    recents,
    record,
    skinTone,
    setSkinTone,
  };

  return (
    <SharedContext.Provider value={shared}>
      <main>
        <header>
          <h1 dir="ltr"># launch-week</h1>
          <div
            role="tablist"
            className="tabs"
            onKeyDown={(event) => {
              if (!/^Arrow(Left|Right)$/.test(event.key)) return;
              const next = tab === 'chat' ? 'forum' : 'chat';
              setTab(next);
              document.getElementById(`tab-${next}`)!.focus();
            }}
          >
            {(['chat', 'forum'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-controls={`panel-${id}`}
                tabIndex={tab === id ? 0 : -1}
                aria-selected={tab === id}
                onClick={() => setTab(id)}
              >
                {text[id]}
              </button>
            ))}
          </div>
          <label>
            {text.language}{' '}
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
            >
              <option value="en">English</option>
              <option value="he">עברית</option>
            </select>
          </label>
          <label>
            {text.theme}{' '}
            <select
              value={theme}
              onChange={(event) =>
                setTheme(event.target.value as Shared['colorScheme'])
              }
            >
              <option value="auto">{text.auto}</option>
              <option value="light">{text.light}</option>
              <option value="dark">{text.dark}</option>
            </select>
          </label>
        </header>
        {/* Both stay mounted, so a draft and reactions survive a tab switch. */}
        <div
          className="pane"
          role="tabpanel"
          id="panel-chat"
          aria-labelledby="tab-chat"
          hidden={tab !== 'chat'}
        >
          {/* A log, so that a sent message is announced. */}
          <div role="log" className="log">
            <ul ref={messages} className="messages" aria-label={text.messages}>
              {THREAD.map((message) => (
                <Message key={message.author} {...message} />
              ))}
              {sent.map((body, index) => (
                <Message
                  key={index}
                  author={text.you}
                  time={text.now}
                  text={body}
                />
              ))}
            </ul>
          </div>
          <TextareaComposer
            label={text.message}
            initial=""
            onSend={(body) => setSent((list) => [...list, body])}
          />
        </div>
        <div
          className="pane"
          role="tabpanel"
          id="panel-forum"
          aria-labelledby="tab-forum"
          hidden={tab !== 'forum'}
        >
          <div className="thread">
            <h2>{text.thread}</h2>
            <ul className="messages">
              <Message
                author="Ravi"
                time="09:15"
                text="I think a visible “skip for now” beats a forced tour."
                reactions={[{ unified: '1f4af', count: 4 }]}
              />
            </ul>
          </div>
          <TiptapComposer label={text.reply} />
        </div>
        <p className="status" role="status">
          {dataset.failed ? text.failed : dataset.ready ? '' : text.loading}
        </p>
        <p className="hint">{text.hint}</p>
      </main>
    </SharedContext.Provider>
  );
}
