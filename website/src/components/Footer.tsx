import { BASE } from '@/lib/site';
import { version } from '@/lib/release';
import styles from '@/styles/Home.module.css';

import { REPO } from './Header';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerContent}>
        <p>
          emoji-picker-react {version}, MIT licensed. Made by{' '}
          <a href="https://ealush.com">@ealush</a>.
        </p>
        <ul>
          <li>
            <a href={REPO}>GitHub</a>
          </li>
          <li>
            <a href="https://www.npmjs.com/package/emoji-picker-react">npm</a>
          </li>
          <li>
            <a href={`${REPO}/issues`}>Report a bug</a>
          </li>
          <li>
            <a href="https://github.com/sponsors/ealush">Sponsor</a>
          </li>
          <li>
            <a href={`${BASE}/llms.txt`}>llms.txt</a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
