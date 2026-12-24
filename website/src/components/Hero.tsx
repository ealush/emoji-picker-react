import EmojiPicker, { type EmojiClickData } from 'emoji-picker-react';
import { lazy, Suspense, useState } from 'react';

import styles from '@/styles/Home.module.css';

import { CopyButton } from './CopyButton';
import { loadComposer } from './hero/composerSlot';
import { PRESETS } from './PickerCustomizer';
import { Stats } from './Stats';
import { BASE, REPO } from '@/lib/site';
import type { StatsData } from '@/lib/stats';

export type Pick = { emoji: string; unified: string; names: string[] };

export const FIRST_PICK: Pick = {
  emoji: '😀',
  unified: '1f600',
  names: ['happy', 'cheerful', 'grinning face'],
};

export const toPick = ({ emoji, unified, names }: EmojiClickData): Pick => ({
  emoji,
  unified,
  names,
});

const INSTALL = 'npm install emoji-picker-react';

const loading = <p role="status">Loading example…</p>;
// Fetched only when chosen: neither is part of the first load.
const Headless = lazy(() => import('./hero/HeadlessExample'));
const Composer = loadComposer ? lazy(loadComposer) : null;

type Path = 'ready' | 'headless' | 'composer';
const PATHS: { id: Path; label: string; hint: string }[] = [
  { id: 'ready', label: 'Ready-made', hint: 'One component, styled' },
  { id: 'headless', label: 'Headless', hint: 'Your markup, your CSS' },
  ...(Composer
    ? [{ id: 'composer' as const, label: 'Composer', hint: 'A message box' }]
    : []),
];

type Look = {
  name: string;
  colors: string[];
  colorScheme: 'auto' | 'light' | 'dark';
  style?: Record<string, string>;
};
const preset = (name: string): Look => {
  const found = PRESETS.find((each) => each.name === name)!;
  // Emoji size is geometry, not colour: every look keeps the same grid.
  const { '--epr-emoji-size': _size, ...style } = found.values;
  return { name, colors: found.swatches, colorScheme: 'light', style };
};
const LOOKS: Look[] = [
  { name: 'Default', colors: ['#ffffff', '#007aeb'], colorScheme: 'light' },
  { name: 'Dark', colors: ['#222222', '#6aa9dd'], colorScheme: 'dark' },
  preset('Candy'),
  preset('Forest'),
  preset('Mono'),
];

export function Hero({
  picked,
  onPick,
  initialStats,
  headlessSource,
}: {
  picked: Pick;
  onPick: (pick: Pick) => void;
  initialStats: StatsData;
  headlessSource: string;
}) {
  const [path, setPath] = useState<Path>('ready');
  const [look, setLook] = useState(LOOKS[0]);
  const names = picked.names
    .slice(-3)
    .map((name) => `'${name}'`)
    .join(', ');
  return (
    <section className={styles.hero} id="top">
      <div className={styles.heroContent}>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>The emoji picker for React</h1>
          <p className={styles.heroSubtitle}>
            Render one component and it works: search, skin tones, keyboard and
            screen reader support, no stylesheet to import. Or take the parts
            and build a picker that looks like your app.
          </p>
          <fieldset className={styles.starts}>
            <legend>Choose your start</legend>
            {PATHS.map((each) => (
              <label key={each.id} className={styles.start}>
                <input
                  type="radio"
                  name="path"
                  value={each.id}
                  checked={path === each.id}
                  onChange={() => setPath(each.id)}
                />
                <strong>{each.label}</strong>
                <span>{each.hint}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.command}>
            <code>{INSTALL}</code>
            <CopyButton
              text={INSTALL}
              label="install command"
              className={styles.commandCopy}
            />
          </div>
          <Stats className={styles.stats} initialStats={initialStats} />
        </div>
        <div className={styles.heroDemo}>
          {path === 'ready' && (
            <>
              <EmojiPicker
                key={look.name}
                width="100%"
                height={440}
                autoFocusSearch={false}
                colorScheme={look.colorScheme}
                style={look.style as React.CSSProperties}
                onEmojiClick={(data) => onPick(toPick(data))}
              />
              <fieldset className={styles.looks}>
                <legend>Same picker, a few CSS variables</legend>
                {LOOKS.map((each) => (
                  <label key={each.name} className={styles.look}>
                    <input
                      type="radio"
                      name="look"
                      checked={look.name === each.name}
                      onChange={() => setLook(each)}
                    />
                    <span
                      className={styles.lookSwatch}
                      style={{
                        background: `linear-gradient(135deg, ${each.colors[0]} 50%, ${each.colors[1]} 50%)`,
                      }}
                      aria-hidden="true"
                    />
                    {each.name}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          <Suspense fallback={loading}>
            {path === 'headless' && (
              <>
                <Headless onEmojiClick={(data) => onPick(toPick(data))} />
                <details className={styles.headlessSource}>
                  <summary>The code of this picker</summary>
                  <pre tabIndex={0} aria-label="Headless picker source">
                    <code>{headlessSource}</code>
                  </pre>
                </details>
                <p className={styles.pathLinks}>
                  <a href={`${BASE}/designs/`}>Styled headless designs</a>
                  <a href={`${REPO}/blob/master/docs/v5/PRIMITIVES.md`}>
                    Primitives reference
                  </a>
                </p>
              </>
            )}
            {path === 'composer' && Composer && (
              <Composer onEmojiClick={(data) => onPick(toPick(data))} />
            )}
          </Suspense>
        </div>
        <div className={styles.payload}>
          <span className={styles.payloadEmoji} aria-hidden="true">
            {picked.emoji}
          </span>
          <div className={styles.payloadText}>
            <p>Pick an emoji. This is what your handler gets.</p>
            <pre aria-live="polite">
              {"onEmojiClick({\n  emoji: '"}
              <span className={styles.emoji}>{picked.emoji}</span>
              {`',\n  unified: '${picked.unified}',\n  names: [${names}],\n})`}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
