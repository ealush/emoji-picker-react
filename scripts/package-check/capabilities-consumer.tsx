// The consumer side of capabilities.ts: no SearchInput, SkinTone,
// CategoryNav, Preview, Empty, Loading or LoadError is imported.
import * as React from 'react';
import {
  List,
  Root,
  useCategoryNavigation,
  useEmojiDataState,
  useSearchActions,
  useSearchState,
  useSkinTone,
  Viewport,
  type RootProps,
} from 'emoji-picker-react/primitives';

export type Api = {
  search: ReturnType<typeof useSearchState>;
  actions: ReturnType<typeof useSearchActions>;
  tone: ReturnType<typeof useSkinTone>;
  navigation: ReturnType<typeof useCategoryNavigation>;
  data: ReturnType<typeof useEmojiDataState>;
};

function Probe({ report }: { report: (api: Api) => void }) {
  report({
    search: useSearchState(),
    actions: useSearchActions(),
    tone: useSkinTone(),
    navigation: useCategoryNavigation(),
    data: useEmojiDataState(),
  });
  return null;
}

export const Grid = ({
  report,
  ...props
}: Omit<RootProps, 'children'> & { report: (api: Api) => void }) => (
  <Root emojiStyle="native" {...props}>
    <Probe report={report} />
    <Viewport>
      <List />
    </Viewport>
  </Root>
);
