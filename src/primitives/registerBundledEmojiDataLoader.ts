// Side-effect module of the primitives entry: when `emojiData` is omitted
// and no entry registered the bundled English dataset, load it on demand
// (a separate chunk in ESM builds). Lives outside src/data so the data
// compile (tsconfig.data.json) does not publish it as an orphan file.
//
// It also lets a compact bar of the default reactions draw before that load:
// everything for it is here, so the default picker carries none of it.
import * as React from 'react';

import { PickerDataContext } from '../components/context/PickerDataContext';
import {
  getRegisteredDefaultEmojiData,
  loadDefaultEmojiData,
  registerBundledEmojiDataLoader,
} from '../data/defaultEmojiData';
import type { DataEmoji } from '../dataUtils/DataTypes';
import {
  DataLoadingProvider,
  useEmojiDataState,
} from '../hooks/useResolvedEmojiData';
import type { EmojiData } from '../types/exposedTypes';

import { Reactions as ManagedReactions } from './Reactions';
import { Root as ManagedRoot } from './Root';
import type { RootProps } from './types';

registerBundledEmojiDataLoader(() =>
  import('../data/emojis').then(
    (module) => (module.default ?? module) as unknown as EmojiData,
  ),
);

// The default reactions' records, copied from the dataset
// (test/reactions-before-data-v5.test.tsx keeps them equal to it).
export const barRecords: DataEmoji[] = /* @__PURE__ */ (() => [
  {
    n: ['+1', 'up', 'yes', 'good', 'hand', 'like', 'thumb', 'thumbs up'],
    u: '1f44d',
    v: [
      '1f44d-1f3fb',
      '1f44d-1f3fc',
      '1f44d-1f3fd',
      '1f44d-1f3fe',
      '1f44d-1f3ff',
    ],
    a: '0.6',
  },
  {
    n: ['red', 'love', 'heart', 'emotion', 'red heart'],
    u: '2764-fe0f',
    a: '0.6',
  },
  {
    n: [
      'big',
      'yay',
      'eyes',
      'face',
      'grin',
      'open',
      'happy',
      'mouth',
      'smile',
      'teeth',
      'awesome',
      'smiling',
      'grinning',
      'grinning face with big eyes',
    ],
    u: '1f603',
    a: '0.6',
  },
  {
    n: [
      'cry',
      'sad',
      'face',
      'miss',
      'tear',
      'awful',
      'feels',
      'crying',
      'triste',
      'unhappy',
      'crying face',
    ],
    u: '1f622',
    a: '0.6',
  },
  {
    n: [
      'ask',
      'beg',
      'bow',
      'thx',
      'cmon',
      'five',
      'hand',
      'high',
      'pray',
      'folded',
      'please',
      'thanks',
      'blessed',
      'gesture',
      'appreciate',
      'folded hands',
    ],
    u: '1f64f',
    v: [
      '1f64f-1f3fb',
      '1f64f-1f3fc',
      '1f64f-1f3fd',
      '1f64f-1f3fe',
      '1f64f-1f3ff',
    ],
    a: '0.6',
  },
  {
    n: [
      ' 1',
      'no',
      'bad',
      'down',
      'good',
      'hand',
      'nope',
      'thumb',
      'thumbs',
      'dislike',
      'thumbs down',
    ],
    u: '1f44e',
    v: [
      '1f44e-1f3fb',
      '1f44e-1f3fc',
      '1f44e-1f3fd',
      '1f44e-1f3fe',
      '1f44e-1f3ff',
    ],
    a: '0.6',
  },
  {
    n: [
      'mad',
      'red',
      'face',
      'rage',
      'anger',
      'angry',
      'feels',
      'shade',
      'upset',
      'enraged',
      'pouting',
      'unhappy',
      'maddening',
      'enraged face',
    ],
    u: '1f621',
    a: '0.6',
  },
])();

// Set for a Root whose bar can draw from the records.
const BarContext = /* @__PURE__ */ React.createContext(false);

// Text reads no dataset. The bar is told by a mark, so that Root alone does not
// bundle it. Anything else, a portal or a fragment included, may read it.
function isHarmless(child: React.ReactNode): boolean {
  return (
    typeof child !== 'object' ||
    !!(child as { type?: { eprBar?: boolean } }).type?.eprBar
  );
}

export const Root: typeof ManagedRoot = /* @__PURE__ */ React.forwardRef<
  HTMLElement,
  RootProps
>(function Root(props, ref) {
  const { emojiData, reactions, allowExpandReactions, children } = props;
  const bar = emojiData === undefined && reactions === undefined;
  // A bar that cannot expand, with nothing else in Root that could read the
  // dataset, never needs it. Any other child loads it as usual.
  const idle =
    !props.components &&
    allowExpandReactions === false &&
    React.Children.toArray(children).every(isHarmless);
  const [gate] = React.useState(() => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    return { release, load: () => released.then(loadDefaultEmojiData) };
  });
  // Decided once: a loader that came and went would load again.
  const [waits] = React.useState(
    () =>
      idle &&
      bar &&
      !!props.reactionsDefaultOpen &&
      !getRegisteredDefaultEmojiData(),
  );
  React.useEffect(() => {
    if (!idle) gate.release();
  }, [gate, idle]);
  return React.createElement(
    BarContext.Provider,
    { value: bar },
    React.createElement(ManagedRoot, {
      ...props,
      emojiData: waits && bar ? gate.load : emojiData,
      ref,
    }),
  );
});

// While the dataset is on its way (or failed to come), the bar alone reads
// the records and reports nothing to wait for. The providers stay in place
// when it arrives, so no button remounts.
const EarlyReactions = /* @__PURE__ */ React.forwardRef<
  HTMLUListElement,
  React.ComponentProps<typeof ManagedReactions>
>(function Reactions(props, ref) {
  const bar = React.useContext(BarContext);
  const data = React.useContext(PickerDataContext);
  const state = useEmojiDataState();
  const early = bar && (state.loading || !!state.error);
  const { emojiByUnified } = data;
  const withRecords = React.useMemo(
    () => ({
      ...data,
      emojiByUnified: (unified?: string) =>
        emojiByUnified(unified) ??
        barRecords.find((record) => record.u === unified),
    }),
    [data, emojiByUnified],
  );
  return React.createElement(
    PickerDataContext.Provider,
    { value: early ? withRecords : data },
    React.createElement(
      DataLoadingProvider,
      { value: early ? { ...state, loading: false, error: null } : state },
      React.createElement(ManagedReactions, { ...props, ref }),
    ),
  );
});

export const Reactions = /* @__PURE__ */ Object.assign(EarlyReactions, {
  eprBar: true,
}) as unknown as typeof ManagedReactions;
