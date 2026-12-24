import EmojiPicker from 'emoji-picker-react';
import { useState } from 'react';

import styles from '@/styles/Home.module.css';

import { WhenVisible } from './WhenVisible';

export function ReactionsSection() {
  const [counts, setCounts] = useState<Record<string, number>>({ '👍': 2 });
  const [mine, setMine] = useState<string[]>([]);

  function toggle(emoji: string) {
    const had = mine.includes(emoji);
    setMine(had ? mine.filter((each) => each !== emoji) : [...mine, emoji]);
    setCounts((all) => ({
      ...all,
      [emoji]: (all[emoji] ?? 0) + (had ? -1 : 1),
    }));
  }

  return (
    <section id="reactions" className={styles.section}>
      <div className={`${styles.sectionContent} ${styles.split}`}>
        <div>
          <h2 className={styles.sectionTitle}>React first, search later</h2>
          <p className={styles.sectionText}>
            <code>reactionsDefaultOpen</code> starts the picker as a short bar
            of reactions. The plus button opens the full picker in the same
            place, for the times a thumbs up won’t do.
          </p>
          <p className={styles.sectionText}>
            Choose the reactions yourself with <code>reactions</code>, or keep
            the bar on its own with{' '}
            <code>{'allowExpandReactions={false}'}</code>.
          </p>
        </div>
        <div className={styles.chat}>
          <div className={styles.message}>
            <p>The new picker is live. Tell me what you think!</p>
            <div className={styles.pills}>
              {Object.entries(counts)
                .filter(([, count]) => count > 0)
                .map(([emoji, count]) => (
                  <button
                    key={emoji}
                    type="button"
                    className={styles.pill}
                    aria-pressed={mine.includes(emoji)}
                    aria-label={`${emoji} ${count}`}
                    onClick={() => toggle(emoji)}
                  >
                    <span aria-hidden="true">{emoji}</span> {count}
                  </button>
                ))}
            </div>
          </div>
          <WhenVisible minHeight={56} className={styles.reactionBar}>
            <EmojiPicker
              reactionsDefaultOpen
              autoFocusSearch={false}
              colorScheme="auto"
              width="100%"
              style={{ maxWidth: 350 }}
              height={380}
              onEmojiClick={({ emoji }) => toggle(emoji)}
            />
          </WhenVisible>
        </div>
      </div>
    </section>
  );
}
