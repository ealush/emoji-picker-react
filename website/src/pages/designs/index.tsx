import Link from 'next/link';

import { PageShell } from '@/components/design-page/PageShell';
import { DESIGNS } from '@/components/designs/catalog';
import { BASE, designPath, SITE_URL } from '@/lib/site';
import styles from '@/styles/DesignPage.module.css';

export default function Designs() {
  return (
    <PageShell
      title={`${DESIGNS.length} React emoji picker examples`}
      description="Emoji pickers for chat, reactions, editors, mobile and design systems, each with a working demo and copyable source."
      url={`${SITE_URL}designs/`}
    >
      <h1 className={styles.title}>Emoji picker designs</h1>
      <p>
        {DESIGNS.length} designs on the same picker, each with a working demo,
        source in seven styling stacks and an integration prompt.
      </p>
      <ul className={styles.grid}>
        {DESIGNS.map((design) => (
          <li key={design.id}>
            <Link href={designPath(design.id)} prefetch={false}>
              <img
                src={`${BASE}/designs/${design.id}.png`}
                alt=""
                loading="lazy"
              />
              <strong>{design.title}</strong>
              <span>{design.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
