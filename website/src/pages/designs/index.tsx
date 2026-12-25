import Link from 'next/link';

import { PageShell } from '@/components/design-page/PageShell';
import { DESIGNS } from '@/components/designs/catalog';
import { BASE, designPath, SITE_URL } from '@/lib/site';
import styles from '@/styles/DesignPage.module.css';

export default function Designs() {
  return (
    <PageShell
      title="Customization examples: React emoji picker"
      description={`Every part of the picker can be styled to match your app. Here are ${DESIGNS.length} examples, each with a demo and code for CSS, Tailwind, shadcn/ui, CSS Modules, Emotion, styled-components and MUI.`}
      url={`${SITE_URL}designs/`}
    >
      <h1 className={styles.title}>Customization examples</h1>
      <p>
        Every part of the picker can be styled to match your app. Here are{' '}
        {DESIGNS.length} examples, each with a demo and code for CSS, Tailwind,
        shadcn/ui, CSS Modules, Emotion, styled-components and MUI.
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
