// The public primitives entry. Without `emojiData`, Root loads the bundled
// English dataset on demand (a separate chunk in ESM builds).
/* eslint-disable import/no-duplicates */
// The first three keep the order modules had before the registration imported
// them too: the main and /cdn bundles compress the same either way.
import './Root';
import './Panel';
import './Reactions';
import './registerBundledEmojiDataLoader';
/* eslint-enable import/no-duplicates */

// Root and Reactions draw the default compact bar before the dataset.
export { Root } from './registerBundledEmojiDataLoader';
export { Panel } from './Panel';
export type { PanelProps } from './Panel';
export { Reactions } from './registerBundledEmojiDataLoader';
export type { ReactionsProps } from './Reactions';
export type {
  PickerComponents,
  CategoryButtonRenderProps,
  SkinToneButtonRenderProps,
} from './components';
// Runtime configuration values must stay on this data-free entry: importing
// them from the main entry also registers its synchronous English dataset.
export {
  Categories,
  EmojiStyle,
  SkinTones,
  SkinTonePickerLocation,
  SuggestionMode,
  Theme,
} from '../types/exposedTypes';
export type {
  CategoryConfig,
  CategoryIcons,
  EmojiClickData,
  EmojiData,
  EmojiStyleValue,
  SkinTonesValue,
  SuggestionModeValue,
  ThemeValue,
} from '../types/exposedTypes';
export type {
  PickerLabels,
  PreviewConfig,
  EmojiClickHandler,
  SkinToneChangeHandler,
  OnEmojiClickApi,
} from '../config/config';
export type { CustomEmoji } from '../config/customEmojiConfig';
export {
  defaultPickerTokens,
  structuralPickerTokens,
  lightPickerTokens,
  darkPickerTokens,
} from './tokens';
export { Empty } from './Empty';
export { Loading } from './Loading';
export { LoadError } from './LoadError';
export { useEmojiDataState } from './hooks';
export { SkinTone } from './SkinTone';
export {
  useActiveEmoji,
  useSkinTone,
  useSearchState,
  useSearchActions,
  useCategoryNavigation,
  usePickerMode,
} from './hooks';
export type { SearchState } from './hooks';
export { Search } from './Search';
export { SearchInput } from './SearchInput';
export { CategoryNav } from './CategoryNav';
export { Viewport } from './Viewport';
export type { ViewportProps } from './Viewport';
export { List } from './List';
export { Preview } from './Preview';
export type {
  CategoryNavProps,
  EmptyProps,
  LoadingProps,
  LoadErrorProps,
  SkinToneProps,
  ListProps,
  PickerAppearanceProps,
  PickerCompositionProps,
  PreviewProps,
  RootBehaviorProps,
  RootProps,
  SearchProps,
  SearchInputProps,
  SearchInputElement,
  SearchInputComponent,
} from './types';
export type {
  CategoryHeaderRenderProps,
  EmojiRenderProps,
  ListComponents,
  ListEmoji,
} from '../components/body/listComponents';
export type {
  EmojiDataInput,
  EmojiDataLoader,
  EmojiDataLoaderOptions,
  EmojiDataState,
} from '../hooks/useResolvedEmojiData';
