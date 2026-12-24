import EmojiPicker, { type EmojiClickData } from 'emoji-picker-react';
import { useState } from 'react';

import styles from '@/styles/Home.module.css';

import { CopyButton } from './CopyButton';
import { PRESETS } from './PickerCustomizer';
import { Stats } from './Stats';
import { WhenVisible } from './WhenVisible';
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
}: {
  picked: Pick;
  onPick: (pick: Pick) => void;
  initialStats: StatsData;
}) {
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
          <WhenVisible minHeight={440}>
            <EmojiPicker
              key={look.name}
              width="100%"
              height={440}
              autoFocusSearch={false}
              colorScheme={look.colorScheme}
              style={look.style as React.CSSProperties}
              onEmojiClick={(data) => onPick(toPick(data))}
            />
          </WhenVisible>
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
