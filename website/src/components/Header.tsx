import { useEffect, useState } from 'react';

import styles from '@/styles/Home.module.css';

import { CategoryIcon, type IconName } from './CategoryIcon';

export const REPO = 'https://github.com/ealush/emoji-picker-react';

// The page is navigated like the picker: a category bar whose active icon
// follows the scroll position.
const SECTIONS: { id: string; label: string; icon: IconName }[] = [
  { id: 'designs', label: 'Customization', icon: 'objects' },
  { id: 'playground', label: 'Playground', icon: 'activities' },
  { id: 'reactions', label: 'Reactions', icon: 'smileys' },
  { id: 'size', label: 'Size', icon: 'food' },
  { id: 'languages', label: 'Languages', icon: 'flags' },
  { id: 'install', label: 'Install', icon: 'travel' },
];

function useActiveSection() {
  const [active, setActive] = useState('');
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight / 3;
      const passed = SECTIONS.filter(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top <= line;
      });
      const atEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      setActive((atEnd ? SECTIONS : passed).slice(-1)[0]?.id ?? '');
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);
  return active;
}

export function Header({ picked }: { picked: string }) {
  const active = useActiveSection();
  return (
    <header className={styles.header}>
      <div className={styles.headerContent}>
        <a href="#top" className={styles.logo}>
          <span className={styles.logoEmoji} aria-hidden="true">
            {picked}
          </span>
          <span className={styles.logoName}>emoji-picker-react</span>
        </a>
        <nav className={styles.nav} aria-label="Sections">
          {SECTIONS.map(({ id, label, icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className={styles.navLink}
              aria-current={active === id ? 'true' : undefined}
              title={label}
            >
              <CategoryIcon name={icon} size={22} />
              <span className={styles.navLabel}>{label}</span>
            </a>
          ))}
        </nav>
        <a href={REPO} className={styles.github}>
          GitHub
        </a>
      </div>
    </header>
  );
}
