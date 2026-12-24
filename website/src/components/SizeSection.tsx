import { SIZES } from '@/lib/sizes';
import styles from '@/styles/Home.module.css';

import { REPO } from './Header';

const MAX = Math.max(...SIZES.map(({ total }) => total));

export function SizeSection() {
  return (
    <section id="size" className={styles.section}>
      <div className={styles.sectionContent}>
        <h2 className={styles.sectionTitle}>Nothing left to download</h2>
        <p className={styles.sectionText}>
          The emoji data ships inside the package, so the picker works offline
          and under a strict content security policy. If you would rather have a
          smaller app bundle, <code>/cdn</code> is the same picker and fetches
          its data when it first renders.
        </p>
        <table className={styles.sizes}>
          <caption>
            First-visit download, kB (min+brotli, React excluded)
            <span className={styles.legend}>
              <span data-part="js">JavaScript</span>
              <span data-part="data">Emoji data from a CDN</span>
            </span>
          </caption>
          <thead className={styles.visuallyHidden}>
            <tr>
              <th>Entry</th>
              <th>JavaScript and data</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {SIZES.map(({ name, js, data, total, note }) => (
              <tr key={name}>
                <th scope="row">
                  {name}
                  <small>{note}</small>
                </th>
                <td>
                  <span className={styles.bar}>
                    <span
                      data-part="js"
                      style={{ width: `${(js / MAX) * 100}%` }}
                      title={`JavaScript: ${js.toFixed(1)} kB`}
                    />
                    {data > 0 && (
                      <span
                        data-part="data"
                        style={{ width: `${(data / MAX) * 100}%` }}
                        title={`Emoji data: ${data.toFixed(1)} kB`}
                      />
                    )}
                  </span>
                  <span className={styles.visuallyHidden}>
                    JavaScript {js.toFixed(1)} kB, data {data.toFixed(1)} kB
                  </span>
                </td>
                <td>{total.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.note}>
          <a href={`${REPO}/blob/master/docs/v5/COMPARISON.md#download-size`}>
            How this is measured
          </a>
        </p>
      </div>
    </section>
  );
}
