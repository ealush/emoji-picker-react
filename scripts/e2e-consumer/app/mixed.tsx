import type CdnPickerType from 'emoji-picker-react/cdn';
import type * as PrimitivesType from 'emoji-picker-react/primitives';
import * as React from 'react';
import { createRoot } from 'react-dom/client';

import './app.css';
import { nonceFromDocument, Shell, useSelectionLog } from './shell';

// One app that imports both `/primitives` and `/cdn`. The two page modules
// (mixed-primitives-first.tsx, mixed-cdn-first.tsx) differ only in the
// order they import the entries; this module imports neither, so that
// order is the bundle's evaluation order. ?first=primitives|cdn mounts one
// picker, and a button mounts the other after it.

const nonce = nonceFromDocument();

export function mountMixed({
  Primitives,
  CdnPicker,
  order,
}: {
  Primitives: typeof PrimitivesType;
  CdnPicker: typeof CdnPickerType;
  order: string;
}) {
  const { Root, Panel, Search, Viewport, List, Empty, Loading, LoadError } =
    Primitives;

  function App() {
    const first =
      new URLSearchParams(location.search).get('first') === 'cdn'
        ? 'cdn'
        : 'primitives';
    const [both, setBoth] = React.useState(false);
    const { picked, onPick } = useSelectionLog();

    const primitives = (
      <section aria-label="Primitives picker" key="primitives">
        <Root
          nonce={nonce}
          appearance="default"
          style={{ width: 340, height: 420 }}
          onEmojiClick={onPick}
        >
          <Panel>
            <Search />
            <Viewport>
              <List />
              <Empty />
              <Loading />
              <LoadError />
            </Viewport>
          </Panel>
        </Root>
      </section>
    );
    const cdn = (
      <section aria-label="CDN picker" key="cdn">
        <CdnPicker
          nonce={nonce}
          width={340}
          height={420}
          previewConfig={{ showPreview: false }}
          onEmojiClick={onPick}
        />
      </section>
    );
    const [shown, later] =
      first === 'cdn' ? [cdn, primitives] : [primitives, cdn];

    return (
      <Shell
        title={`Both entries in one app: ${order}`}
        detail="The primitives picker loads its bundled dataset from this origin; the /cdn picker fetches its own from jsDelivr. Neither changes the other."
        picked={picked}
        policy="connect-src adds only https://cdn.jsdelivr.net"
      >
        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
          {shown}
          {both ? (
            later
          ) : (
            <button type="button" onClick={() => setBoth(true)}>
              Mount the {first === 'cdn' ? 'primitives' : 'CDN'} picker
            </button>
          )}
        </div>
      </Shell>
    );
  }

  createRoot(document.getElementById('root') as HTMLElement).render(<App />);
}
