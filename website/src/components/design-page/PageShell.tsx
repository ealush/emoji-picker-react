import Head from 'next/head';
import Link from 'next/link';

import styles from '@/styles/DesignPage.module.css';
import { BASE, REPO, SITE_URL } from '@/lib/site';

import { Footer } from '../Footer';

export function PageShell({
  title,
  description,
  url,
  image,
  children,
}: {
  title: string;
  description: string;
  url: string;
  image?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href={`${BASE}/favicon.ico`} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={url} />
        <meta property="og:image" content={image ?? `${SITE_URL}social.png`} />
      </Head>
      <header className={styles.header}>
        <Link href="/" prefetch={false}>
          emoji-picker-react
        </Link>
        <nav aria-label="Site">
          <Link href="/designs/" prefetch={false}>
            All examples
          </Link>
          <a href={REPO}>GitHub</a>
        </nav>
      </header>
      <main className={styles.main}>{children}</main>
      <Footer />
    </>
  );
}
