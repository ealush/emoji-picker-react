import {
  Categories,
  CategoryConfig,
  EmojiData,
  SuggestionMode,
  SuggestionModeValue,
} from '../types/exposedTypes';

import { CustomEmoji } from './customEmojiConfig';

export { Categories };

// In display order.
const CATEGORY_NAMES: Record<Categories, string> = {
  [Categories.SUGGESTED]: 'Frequently Used',
  [Categories.CUSTOM]: 'Custom Emojis',
  [Categories.SMILEYS_PEOPLE]: 'Smileys & People',
  [Categories.ANIMALS_NATURE]: 'Animals & Nature',
  [Categories.FOOD_DRINK]: 'Food & Drink',
  [Categories.TRAVEL_PLACES]: 'Travel & Places',
  [Categories.ACTIVITIES]: 'Activities',
  [Categories.OBJECTS]: 'Objects',
  [Categories.SYMBOLS]: 'Symbols',
  [Categories.FLAGS]: 'Flags',
};
const categoriesOrdered = Object.keys(CATEGORY_NAMES) as Categories[];

export const SuggestedRecent: CategoryConfig = {
  name: 'Recently Used',
  category: Categories.SUGGESTED,
};

export type CustomCategoryConfig = {
  category: Categories.CUSTOM;
  name: string;
  /**
   * Selects the `CustomEmoji` group rendered in this section. Each entry
   * may carry its own `name` and `icon`, so multiple custom sections can
   * coexist — each placed wherever its entry sits in `categories`.
   * Entries without a group share the ungrouped customs bucket.
   */
  group?: string;
};

/**
 * Stable identity for a category entry. Custom groups are namespaced so
 * duplicate `{ category: CUSTOM }` configs no longer collide in React
 * keys, scroll targets, and active-tab detection.
 */
export function categoryIdFromCategoryConfig(
  categoryConfig: CategoryConfig,
): string {
  const { category } = categoryConfig;
  const group = customGroupFromCategoryConfig(categoryConfig);
  return group ? `${category}:${group}` : category;
}

/**
 * The `CustomEmoji` group rendered by a category entry, if any.
 */
export function customGroupFromCategoryConfig(
  categoryConfig: CategoryConfig,
): string | undefined {
  const { category, group } = categoryConfig as CustomCategoryConfig;
  return category === Categories.CUSTOM && typeof group === 'string' && group
    ? group
    : undefined;
}

const configByCategory = Object.fromEntries(
  Object.entries(CATEGORY_NAMES).map(([category, name]) => [
    category,
    { category, name },
  ]),
) as Record<Categories, CategoryConfig>;

export function baseCategoriesConfig(
  modifiers?: Partial<Record<Categories, CategoryConfig>>,
): CategoriesConfig {
  return categoriesOrdered.map((category) =>
    getBaseConfigByCategory(category, modifiers?.[category]),
  );
}

export function categoryFromCategoryConfig(category: CategoryConfig) {
  return category.category;
}

export function categoryNameFromCategoryConfig(category: CategoryConfig) {
  return category.name;
}

export type CategoriesConfig = CategoryConfig[];

export type UserCategoryConfig = Array<Categories | CategoryConfig>;

// Localized categories from emojiData, and the "Recently Used" name for the
// explicit 'recent' mode.
function categoryOverrides(
  { suggestionMode }: CategoryConfigModifiers,
  emojiData?: EmojiData,
): Partial<Record<Categories, CategoryConfig>> {
  const overrides: Partial<Record<Categories, CategoryConfig>> = {
    ...emojiData?.categories,
  };
  if (suggestionMode === SuggestionMode.RECENT) {
    const recent = (
      emojiData?.categories as Record<string, CategoryConfig | undefined>
    )?.['suggested_recent'];
    overrides[Categories.SUGGESTED] = recent
      ? { category: Categories.SUGGESTED, name: recent.name }
      : SuggestedRecent;
  }
  return overrides;
}

export function mergeCategoriesConfig(
  userCategoriesConfig: UserCategoryConfig = [],
  modifiers: CategoryConfigModifiers = {},
  emojiData?: EmojiData,
  customEmojis: CustomEmoji[] = [],
): CategoriesConfig {
  const extra = categoryOverrides(modifiers, emojiData);

  const explicit: CategoriesConfig = userCategoriesConfig?.length
    ? userCategoriesConfig.map(mapUserEntry)
    : baseCategoriesConfig(extra);

  // Groups without a `categories` entry get an appended section so their
  // emojis always render somewhere — unless the user opted out of customs
  // entirely by listing `categories` without CUSTOM. `categories` remains
  // the override for order, display name, and icon.
  // https://github.com/ealush/emoji-picker-react/issues/510
  const customInPlay =
    !userCategoriesConfig?.length ||
    userCategoriesConfig.some(
      (entry) =>
        entry === Categories.CUSTOM ||
        (typeof entry !== 'string' && entry.category === Categories.CUSTOM),
    );
  const listedGroups = new Set(
    explicit
      .map((entry) => customGroupFromCategoryConfig(entry))
      .filter((group): group is string => !!group),
  );
  const appended: CategoriesConfig = !customInPlay
    ? []
    : Array.from(
        new Set(
          customEmojis
            .map((emoji) => emoji.group)
            .filter((group): group is string => !!group),
        ),
      )
        .filter((group) => !listedGroups.has(group))
        .map((group) => ({
          category: Categories.CUSTOM,
          name: group,
          group,
        }));

  // Collapse duplicate entries (same identity twice renders the same
  // section twice under one React key); first occurrence wins.
  const seen = new Set<string>();
  return explicit.concat(appended).filter((entry) => {
    const id = categoryIdFromCategoryConfig(entry);
    if (seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });

  function mapUserEntry(category: Categories | CategoryConfig) {
    if (typeof category === 'string') {
      return getBaseConfigByCategory(category, extra[category]);
    }

    return {
      ...getBaseConfigByCategory(category.category, extra[category.category]),
      ...category,
    };
  }
}

// A fresh object every time: the module-level defaults are shared by every
// picker in the page, so merging into them would make one picker's
// localized or "Recently Used" names leak into the next.
function getBaseConfigByCategory(
  category: Categories,
  modifier: CategoryConfig = {} as CategoryConfig,
): CategoryConfig {
  return { ...configByCategory[category], ...modifier };
}

type CategoryConfigModifiers = {
  suggestionMode?: SuggestionModeValue;
};
