// A jsDelivr stand-in for the `/cdn` entry tests: hold, answer or fail
// every request, and record the URLs. It answers with the *Spanish*
// dataset, so a picker's labels show which source it used.
import { act } from '@testing-library/react';
import { vi } from 'vitest';

import type { OutputData } from '../../scripts/constants';
import { packDataset } from '../../scripts/packDataset';
import type { EmojiData } from '../../src/types/exposedTypes';

export async function dataset(locale: string): Promise<EmojiData> {
  return (await import(`../../src/data/emojis-${locale}.ts`))
    .default as EmojiData;
}

/**
 * What jsDelivr serves for a locale: the published ESM module, with the
 * packed dataset on a line of its own (scripts/buildDataTwins.ts).
 */
export const localeModule = (data: unknown) =>
  `const packed =\n${JSON.stringify(packDataset(data as OutputData))}\n;`;

export function fakeCdn() {
  const urls: string[] = [];
  let mode: 'answer' | 'hold' | 'offline' = 'answer';
  const held: Array<() => void> = [];
  // One per answered request, settled once the caller has read the body.
  const bodies: Array<Promise<unknown>> = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(String(url));
    if (mode === 'offline') throw new TypeError('Failed to fetch');
    if (mode === 'hold') {
      // Held until released, or until the request is aborted (the
      // loader's timeout aborts it).
      await new Promise<void>((go, stop) => {
        held.push(go);
        init?.signal?.addEventListener('abort', () =>
          stop(new DOMException('The operation was aborted.', 'AbortError')),
        );
      });
    }
    let read!: () => void;
    bodies.push(new Promise<void>((done) => (read = done)));
    const response = new Response(localeModule(await dataset('es')), {
      status: 200,
      headers: { 'content-type': 'application/javascript' },
    });
    const text = response.text.bind(response);
    response.text = () => text().finally(read);
    return response;
  });
  vi.stubGlobal('fetch', fetch);
  return {
    urls,
    delivered: () => Promise.all(bodies),
    hold: () => (mode = 'hold'),
    offline: () => (mode = 'offline'),
    online: () => (mode = 'answer'),
    release: async () => {
      mode = 'answer';
      await act(async () => {
        held.splice(0).forEach((go) => go());
      });
    },
  };
}
