import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import Head from 'next/head';
import { useState } from 'react';

import { DesignsShowcase } from '../components/DesignsShowcase';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { FIRST_PICK, Hero, type Pick } from '../components/Hero';
import { InstallSection } from '../components/InstallSection';
import { LanguagesSection } from '../components/LanguagesSection';
import PickerDemo from '../components/PickerDemo';
import { ReactionsSection } from '../components/ReactionsSection';
import { SizeSection } from '../components/SizeSection';
import { version } from '@/lib/release';
import {
  DEFAULT_STATS,
  fetchGitHubStars,
  fetchNpmData,
  type StatsData,
} from '@/lib/stats';
import styles from '@/styles/Home.module.css';

const SITE_URL = 'https://ealush.com/emoji-picker-react/';
const DESCRIPTION =
  'Emoji picker for React with search, skin tones, reactions and 28 languages. Styled out of the box, or unstyled for Tailwind, shadcn/ui and your own design.';

// https://schema.org/SoftwareSourceCode, for search engines and assistants.
const structuredData = (version: string) =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'emoji-picker-react',
    alternateName: 'React Emoji Picker',
    description: DESCRIPTION,
    url: SITE_URL,
    codeRepository: 'https://github.com/ealush/emoji-picker-react',
    sameAs: ['https://www.npmjs.com/package/emoji-picker-react'],
    programmingLanguage: 'TypeScript',
    runtimePlatform: 'React',
    license: 'https://opensource.org/licenses/MIT',
    version,
  });

interface HomeProps {
  initialStats: StatsData;
  /** The file the headless demo renders, shown beside it. */
  headlessSource: string;
}

export default function Home({ initialStats, headlessSource }: HomeProps) {
  const [picked, setPicked] = useState<Pick>(FIRST_PICK);

  return (
    <>
      <Head>
        <title>React Emoji Picker — emoji-picker-react</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={SITE_URL} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="./favicon.ico" />
        <meta name="theme-color" content="#ffd225" />
        <meta
          property="og:title"
          content="React Emoji Picker — emoji-picker-react"
        />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={SITE_URL} />
        <meta property="og:site_name" content="emoji-picker-react" />
        <meta property="og:image" content={`${SITE_URL}social.png`} />
        <meta
          property="og:image:alt"
          content="The emoji picker for React, next to the picker itself"
        />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredData(version) }}
        />
        {/* Documentation for LLMs and AI assistants (https://llmstxt.org). */}
        <link
          rel="alternate"
          type="text/plain"
          title="llms.txt"
          href="./llms.txt"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="llms-full.txt"
          href="./llms-full.txt"
        />
      </Head>

      <Header picked={picked.emoji} />
      <main>
        <Hero
          picked={picked}
          onPick={setPicked}
          initialStats={initialStats}
          headlessSource={headlessSource}
        />
        <DesignsShowcase />
        <section id="playground" className={styles.section}>
          <div className={styles.sectionContent}>
            <h2 className={styles.sectionTitle}>Try every option</h2>
            <p className={styles.sectionText}>
              Change the props, or set the theme and copy the CSS it writes for
              you.
            </p>
            <PickerDemo />
          </div>
        </section>
        <ReactionsSection />
        <SizeSection />
        <LanguagesSection />
        <InstallSection />
      </main>
      <Footer />
    </>
  );
}

export async function getStaticProps() {
  // NOTE: `output: 'export'` (static export) does not support ISR, so there
  // is intentionally no `revalidate` here. Stats are baked in at build time;
  // the site rebuilds daily via the Website workflow when the picker moves.
  // `next export` was removed in Next 15; `next build` writes `out/` directly.
  const headlessSource = ['HeadlessExample.tsx', 'headless.module.css']
    .map(
      (file) =>
        `/* ${file} */\n` +
        readFileSync(join(process.cwd(), 'src/components/hero', file), 'utf8'),
    )
    .join('\n');
  try {
    const [npmData, stars] = await Promise.all([
      fetchNpmData(),
      fetchGitHubStars(),
    ]);

    return {
      props: {
        initialStats: {
          downloads: npmData.downloads,
          stars,
          version: npmData.version,
        },
        headlessSource,
      },
    };
  } catch {
    return {
      props: {
        initialStats: DEFAULT_STATS,
        headlessSource,
      },
    };
  }
}
