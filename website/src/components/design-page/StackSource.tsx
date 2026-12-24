import { useEffect, useState } from 'react';

import styles from '@/styles/DesignPage.module.css';
import source from '@/styles/DesignsSection.module.css';
import { writeToClipboard } from '@/lib/clipboard';
import { implementationPrompt, type SourceFile } from '@/lib/prompt';

export type Stack = {
  id: string;
  label: string;
  packages: string[];
  note?: string;
  files: SourceFile[];
};

export const installCommand = (stack: Stack) =>
  ['npm install emoji-picker-react', ...stack.packages].join(' ');

/** Stack selector, install command, integration prompt and the files. */
export function StackSource({ id, stacks }: { id: string; stacks: Stack[] }) {
  const [stackId, setStackId] = useState(stacks[0].id);
  const [fileName, setFileName] = useState(stacks[0].files[0].name);
  const [status, setStatus] = useState('');
  const stack = stacks.find((each) => each.id === stackId)!;
  const file =
    stack.files.find((each) => each.name === fileName) ?? stack.files[0];

  function choose(next: Stack) {
    setStackId(next.id);
    setFileName(next.files[0].name);
    setStatus('');
  }

  // ?stack=tailwind links to one variant. Read after mount: the export has
  // one HTML file per design.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('stack');
    const found = stacks.find((each) => each.id === wanted);
    if (found) choose(found);
  }, [stacks]);

  function select(next: Stack) {
    choose(next);
    const url = new URL(window.location.href);
    url.searchParams.set('stack', next.id);
    window.history.replaceState(window.history.state, '', url);
  }

  async function copy(content: string, message: string) {
    setStatus('');
    try {
      await writeToClipboard(content);
      setStatus(message);
    } catch {
      setStatus('Copy unavailable. Select the source or download it.');
    }
  }

  const command = installCommand(stack);
  return (
    <section aria-labelledby="source-title" className={styles.sourceSection}>
      <h2 id="source-title" className={styles.heading}>Use it</h2>
      <fieldset className={styles.stacks}>
        <legend>Styling stack</legend>
        {stacks.map((each) => (
          <label key={each.id} className={styles.stack}>
            <input
              type="radio"
              name="stack"
              value={each.id}
              checked={each.id === stack.id}
              onChange={() => select(each)}
            />
            <span>{each.label}</span>
          </label>
        ))}
      </fieldset>
      {stack.note && <p className={styles.note}>{stack.note}</p>}
      <h3 className={styles.subheading}>1. Install</h3>
      <div className={styles.command}>
        <code>{command}</code>
        <button
          type="button"
          className={source.actionButton}
          aria-label="Copy install command"
          onClick={() => copy(command, 'Copied install command')}
        >
          Copy
        </button>
      </div>
      <h3 className={styles.subheading}>2. Add the files</h3>
      <div className={source.sourcePanel}>
        <div className={source.sourceActions}>
          <label className={source.sourceField}>
            <span className={source.sourceFieldLabel}>Source file</span>
            <select
              className={source.sourceSelect}
              value={file.name}
              onChange={(event) => {
                setFileName(event.target.value);
                setStatus('');
              }}
            >
              {stack.files.map((each) => (
                <option key={each.name}>{each.name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={source.actionButton}
            onClick={() => copy(file.content, `Copied ${file.name}`)}
          >
            Copy file
          </button>
          <button
            type="button"
            className={source.actionButton}
            onClick={() =>
              copy(
                implementationPrompt(id, stack.files, stack),
                'Copied implementation prompt',
              )
            }
          >
            Copy integration prompt
          </button>
          <a
            className={source.actionButton}
            download={file.name}
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(file.content)}`}
          >
            Download file
          </a>
        </div>
        <p role="status" className={source.sourceStatus}>
          {status}
        </p>
        <pre tabIndex={0} aria-label={`${file.name} source`}>
          <code>{file.content}</code>
        </pre>
      </div>
    </section>
  );
}
