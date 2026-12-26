import * as React from 'react';
import { getEmojiByUnified, type EmojiData } from 'emoji-picker-react/data';
import type { PickerLabels } from 'emoji-picker-react/primitives';

export type Language = 'en' | 'he';

const HEBREW_LABELS: Partial<PickerLabels> = {
  searchPlaceholder: 'חיפוש',
  searchLabel: 'חיפוש אימוג׳י',
  searchClear: 'ניקוי החיפוש',
  searchResultsNone: 'לא נמצאו תוצאות',
  searchResultsOne: 'נמצאה תוצאה אחת. אפשר לנווט בעזרת החצים',
  searchResultsMany: 'נמצאו %n תוצאות. אפשר לנווט בעזרת החצים',
  searchResults: 'תוצאות חיפוש',
  categoryNavigation: 'ניווט בין קטגוריות',
  reactions: 'תגובות',
  expandReactions: 'כל האימוג׳י',
  loading: 'טוען…',
  loadingError: 'טעינת האימוג׳י נכשלה.',
  retryLoading: 'ניסיון נוסף',
  skinToneNeutral: 'גוון עור: ברירת מחדל',
  skinToneLight: 'גוון עור: בהיר',
  skinToneMediumLight: 'גוון עור: בהיר בינוני',
  skinToneMedium: 'גוון עור: בינוני',
  skinToneMediumDark: 'גוון עור: כהה בינוני',
  skinToneDark: 'גוון עור: כהה',
};

// English is the library's built-in dataset (no object, one copy in the
// bundle). The download holds Hebrew only; the English names come from the
// bundled copy, and the merged object is shared by every surface.
let hebrewData: EmojiData | undefined;

type HebrewFile = {
  categories: EmojiData['categories'];
  emojis: Record<string, [string, string[], number?][]>;
};

function withEnglishNames(hebrew: HebrewFile): EmojiData {
  const emojis = Object.fromEntries(
    Object.entries(hebrew.emojis).map(([category, list]) => [
      category,
      list.map(([unified, names, popularity]) => {
        const english = getEmojiByUnified(unified)!;
        return {
          u: unified,
          n: [...english.names, ...names],
          a: english.addedIn,
          ...(english.variations.length && { v: [...english.variations] }),
          ...(popularity !== undefined && { p: popularity }),
        };
      }),
    ]),
  );
  return { categories: hebrew.categories, emojis };
}

export function useDataset(language: Language) {
  const [, rerender] = React.useReducer((n: number) => n + 1, 0);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
    if (language !== 'he' || hebrewData) return;
    const controller = new AbortController();
    fetch('./emojis-he.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<HebrewFile>;
      })
      .then((file) => {
        hebrewData = withEnglishNames(file);
        // A response that arrives after switching back changes nothing.
        if (!controller.signal.aborted) rerender();
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [language]);

  const emojiData = language === 'he' ? hebrewData : undefined;
  return {
    emojiData,
    labels: language === 'he' ? HEBREW_LABELS : undefined,
    caption: language === 'he' ? 'מה מצב הרוח?' : undefined,
    ready: language === 'en' || !!hebrewData,
    failed,
  };
}
