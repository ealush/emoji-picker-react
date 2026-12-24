import { useEffect, useRef, useState } from 'react';

import { writeToClipboard } from '@/lib/clipboard';

export function CopyButton({
  text,
  label,
  className,
}: {
  text: string;
  /** What gets copied, for the accessible name: "Copy install command". */
  label: string;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    clearTimeout(timer.current);
    try {
      await writeToClipboard(text);
      setState('copied');
    } catch {
      setState('failed');
    }
    timer.current = setTimeout(() => setState('idle'), 2000);
  }
  return (
    <button
      type="button"
      className={className}
      aria-label={`Copy ${label}`}
      onClick={copy}
    >
      <span aria-live="polite">
        {state === 'copied'
          ? 'Copied'
          : state === 'failed'
            ? 'Select it instead'
            : 'Copy'}
      </span>
    </button>
  );
}
