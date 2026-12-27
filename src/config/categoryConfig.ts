import {
  Categories,
  CategoriesValue,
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
  const category = categoryFromCategoryConfig(categoryConfig);
  if (isCustomGroupConfig(categoryConfig)) {
    return `${category}:${categoryConfig.group}`;
  }
  return category;
}

function isCustomGroupConfig(
  categoryConfig: CategoryConfig,
): categoryConfig is CustomCategoryConfig & { group: string } {
  if (categoryConfig.category !== Categories.CUSTOM) {
    return false;
  }
  const group = (categoryConfig as CustomCategoryConfig).group;
  return typeof group === 'string' && group.length > 0;
}

/**
 * The `CustomEmoji` group rendered by a category entry, if any.
 */
export function customGroupFromCategoryConfig(
  categoryConfig: CategoryConfig,
): string | undefined {
  if (isCustomGroupConfig(categoryConfig)) {
    return categoryConfig.group;
  }
  return undefined;
}

const configByCategory = Object.fromEntries(
  Object.entries(CATEGORY_NAMES).map(([category, name]) => [
    category,
    { category, name },
  ]),
) as Record<Categories, CategoryConfig>;

export function baseCategoriesConfig(
  modifiers?: Record<Categories, CategoryConfig>,
): CategoriesConfig {
  return categoriesOrdered.map((category) => {
    return {
      ...configByCategory[category],
      ...(modifiers && modifiers[category] && modifiers[category]),
    };
  });
}

export function categoryFromCategoryConfig(category: CategoryConfig) {
  return category.category;
}

export function categoryNameFromCategoryConfig(category: CategoryConfig) {
  return category.name;
}

export type CategoriesConfig = CategoryConfig[];

/** A `categories` entry. Callers write it; the picker reads `CategoryConfig`. */
export type UserCategoryEntry =
  | CategoriesValue
  | (Omit<CategoryConfig, 'category'> & { category: CategoriesValue });

export type UserCategoryConfig = UserCategoryEntry[];

export function mergeCategoriesConfig(
  userCategoriesConfig: UserCategoryConfig = [],
  modifiers: CategoryConfigModifiers = {},
  emojiData?: EmojiData,
  customEmojis: CustomEmoji[] = [],
): CategoriesConfig {
  const extra = ((): Record<Categories, CategoryConfig> => {
    // 1. Start with localized categories from emojiData
    const fromData = emojiData?.categories
      ? (Object.fromEntries(
          Object.entries(emojiData.categories).filter(([, config]) => !!config),
        ) as Record<Categories, CategoryConfig>)
      : ({} as Record<Categories, CategoryConfig>);

    // 2. Handle "Recently Used" override for explicit 'recent' mode
    if (modifiers.suggestionMode === SuggestionMode.RECENT) {
      const recentConfig = (
        emojiData?.categories as Record<string, CategoryConfig | undefined>
      )?.['suggested_recent'];
      fromData[Categories.SUGGESTED] = recentConfig
        ? { category: Categories.SUGGESTED, name: recentConfig.name }
        : SuggestedRecent;
    }

    return fromData;
  })();

  const base = baseCategoriesConfig(extra);

  const explicit: CategoriesConfig = userCategoriesConfig?.length
    ? userCategoriesConfig.map(mapUserEntry)
    : base;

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

  // The values are the enum members' own strings.
  function mapUserEntry(entry: UserCategoryEntry): CategoryConfig {
    if (typeof entry === 'string') {
      const category = entry as Categories;
      return getBaseConfigByCategory(category, extra[category]);
    }

    const config = entry as CategoryConfig;
    return {
      ...getBaseConfigByCategory(config.category, extra[config.category]),
      ...config,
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
