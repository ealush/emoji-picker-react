import EmojiPicker from 'emoji-picker-react';
import { useState } from 'react';

import styles from '@/styles/Home.module.css';

import { languages } from './PickerControls';
import { WhenVisible } from './WhenVisible';

// Each language in its own script, the way its speakers look for it.
const NATIVE_NAMES: Record<string, string> = {
  en: 'English',
  bn: 'বাংলা',
  da: 'Dansk',
  de: 'Deutsch',
  'en-gb': 'English (UK)',
  es: 'Español',
  'es-mx': 'Español (México)',
  et: 'Eesti',
  fi: 'Suomi',
  fr: 'Français',
  hi: 'हिन्दी',
  hu: 'Magyar',
  it: 'Italiano',
  ja: '日本語',
  ko: '한국어',
  lt: 'Lietuvių',
  ms: 'Bahasa Melayu',
  nb: 'Norsk bokmål',
  nl: 'Nederlands',
  pl: 'Polski',
  pt: 'Português',
  ru: 'Русский',
  sv: 'Svenska',
  th: 'ไทย',
  uk: 'Українська',
  vi: 'Tiếng Việt',
  zh: '简体中文',
  'zh-hant': '繁體中文',
};

export function LanguagesSection() {
  const [locale, setLocale] = useState('ja');
  return (
    <section id="languages" className={styles.section}>
      <div className={`${styles.sectionContent} ${styles.split}`}>
        <div>
          <h2 className={styles.sectionTitle}>Search in 28 languages</h2>
          <p className={styles.sectionText}>
            Every dataset ships in the package, so nothing comes from someone
            else’s server. Import the one you need, or load it on demand.
          </p>
          <ul className={styles.languages}>
            {Object.entries(NATIVE_NAMES).map(([code, name]) => (
              <li key={code}>
                <button
                  type="button"
                  lang={code}
                  aria-pressed={locale === code}
                  onClick={() => setLocale(code)}
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <WhenVisible minHeight={420}>
          <EmojiPicker
            key={locale}
            emojiData={languages[locale]?.load}
            autoFocusSearch={false}
            colorScheme="auto"
            width="100%"
            height={420}
          />
        </WhenVisible>
      </div>
    </section>
  );
}
