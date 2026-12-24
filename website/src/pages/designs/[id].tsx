import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { GetStaticPaths, GetStaticProps } from 'next';
import Link from 'next/link';

import { PageShell } from '@/components/design-page/PageShell';
import { StackSource, type Stack } from '@/components/design-page/StackSource';
import { DESIGNS, type Design } from '@/components/designs/catalog';
import { Demo } from '@/components/designs/demos';
import { useFitStage } from '@/components/design-page/useFitStage';
import { GalleryStage } from '@/components/GalleryPicker';
import { designPath, designUrl, REPO, SITE_URL } from '@/lib/site';
import styles from '@/styles/DesignPage.module.css';
import source from '@/styles/DesignsSection.module.css';

type Props = { design: Design; stacks: Stack[] };

const docs = (file: string) => `${REPO}/blob/master/${file}`;

export default function DesignPage({ design, stacks }: Props) {
  const index = DESIGNS.findIndex((each) => each.id === design.id);
  const previous = DESIGNS[(index + DESIGNS.length - 1) % DESIGNS.length];
  const next = DESIGNS[(index + 1) % DESIGNS.length];
  useFitStage(design.id);
  return (
    <PageShell
      title={`${design.title}: React emoji picker example`}
      description={`${design.description} Copyable source for emoji-picker-react in CSS, Tailwind, shadcn/ui, CSS Modules, Emotion, styled-components and MUI.`}
      url={designUrl(design.id)}
      image={`${SITE_URL}designs/${design.id}.png`}
    >
      <p className={styles.kind}>{design.kind}</p>
      <h1 className={styles.title}>{design.title}</h1>
      <p>{design.description}</p>
      <h2 id="demo-title" className={styles.visuallyHidden}>
        {design.title} demo
      </h2>
      <GalleryStage
        key={design.id}
        role="region"
        className={source.designStage}
        labelledBy="demo-title"
      >
        <Demo id={design.id} />
      </GalleryStage>
      <p className={styles.note}>
        The demo shows the plain CSS version. The other stacks are
        screenshot-tested against the same image in Storybook. The files are the
        picker only; the app around it here is a mock.
      </p>
      <StackSource key={`source-${design.id}`} id={design.id} stacks={stacks} />
      <h2 className={styles.heading}>API reference</h2>
      <ul className={styles.links}>
        {design.defaultPicker ? (
          <li>
            <a href={docs('PROPS.md')}>
              <code>&lt;EmojiPicker /&gt;</code> props
            </a>
          </li>
        ) : (
          <li>
            <a href={docs('docs/v5/PRIMITIVES.md')}>
              Primitives: parts, hooks and props
            </a>
          </li>
        )}
        <li>
          <a href={docs('docs/v5/API.md')}>Full API</a>
        </li>
        <li>
          <a href={docs('docs/v5/STYLING.md')}>Styling and CSS variables</a>
        </li>
        <li>
          <a href={`${REPO}/tree/master/stories/recipes/${design.id}`}>
            This design&apos;s recipe source
          </a>
        </li>
      </ul>
      <nav aria-label="More designs" className={styles.pager}>
        <Link href={designPath(previous.id)} prefetch={false}>
          ← {previous.title}
        </Link>
        <Link href={designPath(next.id)} prefetch={false}>
          {next.title} →
        </Link>
      </nav>
    </PageShell>
  );
}

export const getStaticPaths: GetStaticPaths = () => ({
  paths: DESIGNS.map(({ id }) => ({ params: { id } })),
  fallback: false,
});

export const getStaticProps: GetStaticProps<Props> = ({ params }) => {
  const design = DESIGNS.find((each) => each.id === params?.id)!;
  const { stacks } = JSON.parse(
    readFileSync(
      join(process.cwd(), 'public/recipes', `${design.id}.stacks.json`),
      'utf8',
    ),
  ) as { stacks: Stack[] };
  return { props: { design, stacks } };
};
