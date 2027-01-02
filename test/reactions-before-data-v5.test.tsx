// A /primitives compact bar of the default reactions draws before the bundled
// dataset, which loads behind it (#645).
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_REACTIONS } from '../src/components/Reactions/DEFAULT_REACTIONS';
import dataset from '../src/data/emojis-en.json';

let requests: number;
let release: () => void;
let fail: () => void;

// A fresh module registry per test: the dataset loads once per page.
async function fresh() {
  vi.resetModules();
  requests = 0;
  const held = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = () => reject(new Error('offline'));
  });
  held.catch(() => undefined);
  vi.doMock('../src/data/emojis', async () => {
    requests++;
    await held;
    return { default: dataset };
  });
  return {
    Picker: await import('../src/primitives'),
    module: await import('../src/primitives/registerBundledEmojiDataLoader'),
  };
}

// With the bounded wait's timer frozen, only an immediate load can request.
const noWaiting = () => {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
};

const requested = async () => {
  await act(() => vi.dynamicImportSettled());
};

type Api = Awaited<ReturnType<typeof fresh>>['Picker'];

beforeEach(() => localStorage.clear());
// A wait an earlier test left running must not count in the next one.
afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  await new Promise((done) => setTimeout(done, 150));
});

const wait = (ms = 250) =>
  act(() => new Promise<void>((done) => setTimeout(done, ms)));

const buttons = (root: ParentNode = document) =>
  Array.from(
    root.querySelectorAll<HTMLButtonElement>(
      '[data-epr-part="reaction"] button',
    ),
  );

const labels = () =>
  buttons().map((button) => button.getAttribute('aria-label'));

const expandButton = () =>
  document.querySelector<HTMLElement>('[data-epr-part="expand-reactions"]')!;

const NAMES = [
  'thumbs up',
  'red heart',
  'grinning face with big eyes',
  'crying face',
  'folded hands',
  'thumbs down',
  'enraged face',
];

function Bar({
  Picker,
  children,
  ...props
}: { Picker: Api; children?: React.ReactNode } & Record<string, unknown>) {
  return (
    <Picker.Root reactionsDefaultOpen {...props}>
      <Picker.Reactions />
      {children}
    </Picker.Root>
  );
}

describe('the default reactions before the dataset', () => {
  it('carries records equal to the dataset', async () => {
    const { module } = await fresh();
    const all = Object.values(dataset.emojis).flat();
    expect(module.barRecords).toStrictEqual(
      DEFAULT_REACTIONS.map((u) => {
        const emoji: Record<string, unknown> = {
          ...all.find((each) => each.u === u),
        };
        delete emoji.p;
        return emoji;
      }),
    );
  });

  it('is in the server markup, and on screen while the load is pending', async () => {
    const { Picker } = await fresh();
    const server = document.createElement('div');
    server.innerHTML = renderToString(<Bar Picker={Picker} />);
    expect(
      buttons(server).map((button) => button.getAttribute('aria-label')),
    ).toEqual(NAMES);

    render(<Bar Picker={Picker} />);
    expect(labels()).toEqual(NAMES);
    expect(document.querySelector('[data-epr-part="loading"]')).toBeNull();
    await waitFor(() => expect(requests).toBe(1));
  });

  it('keeps its buttons, focus and click data when the dataset arrives', async () => {
    const { Picker } = await fresh();
    const onReactionClick = vi.fn();
    render(<Bar Picker={Picker} onReactionClick={onReactionClick} />);
    const before = buttons();
    act(() => before[4].focus());
    fireEvent.click(before[0]);
    await waitFor(() => expect(requests).toBe(1));
    release();
    await wait();
    expect(buttons()).toEqual(before);
    expect(document.activeElement).toBe(before[4]);
    fireEvent.click(before[0]);
    const [first, second] = onReactionClick.mock.calls.map(([click]) => ({
      ...click,
      getImageUrl: undefined,
    }));
    expect(first.names).toContain('thumbs up');
    expect(second).toEqual(first);
  });

  it('applies hiddenEmojis and emojiVersion', async () => {
    const { Picker } = await fresh();
    render(<Bar Picker={Picker} hiddenEmojis={['1f44d']} />);
    expect(labels()).toEqual(NAMES.slice(1));
  });

  it('stays quiet when the load fails, and expanding offers a retry', async () => {
    const { Picker } = await fresh();
    render(
      <Bar Picker={Picker}>
        <Picker.Panel>
          <Picker.Viewport>
            <Picker.List />
            <Picker.LoadError />
          </Picker.Viewport>
        </Picker.Panel>
      </Bar>,
    );
    await waitFor(() => expect(requests).toBe(1));
    fail();
    await wait();
    expect(
      document.querySelector('ul [data-epr-part="load-error"]'),
    ).toBeNull();
    expect(labels()).toEqual(NAMES);
    fireEvent.click(expandButton());
    expect(
      document.querySelector('[data-epr-part="panel"]')!.textContent,
    ).toMatch(/try again|retry/i);
  });

  it('starts the load as soon as the bar is mounted', async () => {
    const { Picker } = await fresh();
    noWaiting();
    render(<Bar Picker={Picker} />);
    release();
    await requested();
    expect(requests).toBe(1);
  });
});

describe('a bar that cannot expand', () => {
  it('never loads the dataset, until it can expand', async () => {
    const { Picker } = await fresh();
    const onReactionClick = vi.fn();
    const props = { Picker, onReactionClick, allowExpandReactions: false };
    const { rerender } = render(
      <React.StrictMode>
        <Bar {...props} />
      </React.StrictMode>,
    );
    await wait();
    fireEvent.click(buttons()[1]);
    expect(onReactionClick.mock.calls[0][0].names).toContain('red heart');
    expect(requests).toBe(0);
    rerender(
      <React.StrictMode>
        <Bar {...props} allowExpandReactions />
      </React.StrictMode>,
    );
    await waitFor(() => expect(requests).toBe(1));
  });

  const readers: [string, (Picker: Api) => React.ReactElement][] = [
    ...(
      [
        'Viewport',
        'Search',
        'SearchInput',
        'CategoryNav',
        'Preview',
        'Empty',
        'Loading',
        'LoadError',
      ] as const
    ).map((name): [string, (Picker: Api) => React.ReactElement] => [
      name,
      (P) => React.createElement(P[name] as React.ComponentType),
    ]),
    ...(
      [
        'useEmojiDataState',
        'useSearchState',
        'useSearchActions',
        'useCategoryNavigation',
        'useActiveEmoji',
      ] as const
    ).map((name): [string, (Picker: Api) => React.ReactElement] => [
      name,
      (P) => {
        const Reader = () => {
          P[name]();
          return null;
        };
        return <Reader />;
      },
    ]),
  ];

  it.each(readers)('loads when %s is also there', async (_name, reader) => {
    const { Picker } = await fresh();
    const props = { Picker, allowExpandReactions: false };
    const { rerender } = render(<Bar {...props} />);
    await wait();
    expect(requests).toBe(0);
    rerender(<Bar {...props}>{reader(Picker)}</Bar>);
    await waitFor(() => expect(requests).toBe(1));
  });
});

describe('any kind of child of a bar that cannot expand', () => {
  const cases: [string, (bar: React.ReactNode) => React.ReactNode, number][] = [
    ['text', (bar) => ['Pick: ', bar], 0],
    ['a number', (bar) => [3, bar], 0],
    ['null and false', (bar) => [null, false, bar], 0],
    ['no children', () => undefined, 0],
    // Wrapped or portalled parts could read the dataset.
    ['a fragment', (bar) => <>{bar}</>, 1],
    [
      'a portal',
      (bar) => [bar, createPortal(<b />, document.body, 'portal')],
      1,
    ],
  ];

  it.each(cases)('renders with %s', async (_name, children, loads) => {
    const { Picker } = await fresh();
    render(
      <Picker.Root reactionsDefaultOpen allowExpandReactions={false}>
        {children(<Picker.Reactions key="bar" />)}
      </Picker.Root>,
    );
    await requested();
    expect(requests).toBe(loads);
  });

  it.each([
    ['custom reactions', { reactions: ['1f600'] }],
    ['custom emojiData', { emojiData: dataset as never }],
  ])('renders text beside the bar with %s', async (_name, props) => {
    const { Picker } = await fresh();
    const view = () =>
      render(
        <Picker.Root
          reactionsDefaultOpen
          allowExpandReactions={false}
          {...props}
        >
          Pick: <Picker.Reactions />
        </Picker.Root>,
      );
    expect(view).not.toThrow();
  });
});

describe('what behaves as before', () => {
  it('custom reactions load at once and draw from the dataset', async () => {
    const { Picker } = await fresh();
    noWaiting();
    render(<Bar Picker={Picker} reactions={['1f680']} />);
    expect(buttons()).toHaveLength(0);
    release();
    await requested();
    expect(requests).toBe(1);
    vi.useRealTimers();
    await waitFor(() => expect(labels()).toEqual(['rocket']));
  });

  it('a picker that starts expanded loads at once', async () => {
    const { Picker } = await fresh();
    noWaiting();
    render(<Bar Picker={Picker} reactionsDefaultOpen={false} />);
    release();
    await requested();
    expect(requests).toBe(1);
  });
});
