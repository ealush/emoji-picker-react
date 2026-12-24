import { lazy, Suspense } from 'react';

import styles from '@/styles/DesignsSection.module.css';
import home from '@/styles/Home.module.css';
import { BASE } from '@/lib/site';

import { DESIGNS } from './designs/catalog';
import { WhenVisible } from './WhenVisible';

// The gallery, its picker compositions and the primitives entry they use are
// fetched when the section comes near the screen, not with the page.
const Gallery = lazy(() =>
  import('./DesignsSection').then(({ DesignsGallery }) => ({
    default: DesignsGallery,
  })),
);

export function DesignsShowcase() {
  return (
    <section
      id="designs"
      className={styles.designsSection}
      aria-labelledby="designs-title"
    >
      <div className={styles.designsContent}>
        <h2 id="designs-title" className={home.sectionTitle}>
          Dress it for any app
        </h2>
        <p className={home.sectionText}>
          Twenty-five complete designs, all running on the same picker. Take the
          code for the one you like in plain CSS, Tailwind, shadcn/ui, CSS
          Modules, Emotion, styled-components or MUI.
        </p>
        <WhenVisible className={styles.gallerySpace} rootMargin="0px">
          <Suspense fallback={<p role="status">Loading designs…</p>}>
            <Gallery />
          </Suspense>
        </WhenVisible>
        <p className={home.sectionText}>
          <a href={`${BASE}/designs/`}>
            All {DESIGNS.length} designs, each with its own page
          </a>
        </p>
      </div>
    </section>
  );
}
