// One page per fixture: ?library=frimousse&fixture=BasicPicker&version=before
import * as React from 'react';
import { createRoot } from 'react-dom/client';

import './fixtures.css';

type Props = { onPick: (value: string) => void };

const modules = import.meta.glob<Record<string, React.ComponentType<Props>>>(
  './fixtures/*/*/*.tsx',
);
const query = new URLSearchParams(location.search);
const fixture = query.get('fixture') as string;
const path = `./fixtures/${query.get('library')}/${query.get('version')}/${fixture}.tsx`;

function Host({ Fixture }: { Fixture: React.ComponentType<Props> }) {
  const [picked, setPicked] = React.useState('');
  return (
    <>
      <p>
        Picked: <output data-testid="picked">{picked}</output>
      </p>
      <Fixture onPick={setPicked} />
    </>
  );
}

modules[path]().then((module) => {
  createRoot(document.getElementById('root') as HTMLElement).render(
    <Host Fixture={module[fixture]} />,
  );
});
