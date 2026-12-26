// The app's own words. The picker's are its `labels` (src/locale.ts).
import type { Language } from './locale';

const en = {
  chat: 'Chat',
  forum: 'Forum reply',
  language: 'Language',
  theme: 'Theme',
  auto: 'Auto',
  light: 'Light',
  dark: 'Dark',
  send: 'Send',
  message: 'Message #launch-week',
  reply: 'Forum reply',
  addToMessage: 'Add emoji to message',
  addToReply: 'Add emoji to reply',
  messages: 'Messages',
  suggestions: 'Emoji suggestions',
  results: (count: number) =>
    count === 1 ? '1 suggestion' : `${count} suggestions`,
  react: (name: string) => `React to ${name}'s message`,
  reaction: (name: string, count: number) => `${name}, ${count}`,
  you: 'You',
  now: 'now',
  thread: 'RFC: should the onboarding checklist be skippable?',
  loading: 'Loading the Hebrew dataset…',
  failed: 'The Hebrew dataset did not load; using English.',
  hint: 'Type :heart red · ↑↓ choose · Enter inserts · Esc dismisses',
};

const he: typeof en = {
  chat: 'צ׳אט',
  forum: 'תגובה בפורום',
  language: 'שפה',
  theme: 'ערכת נושא',
  auto: 'אוטומטי',
  light: 'בהיר',
  dark: 'כהה',
  send: 'שליחה',
  message: 'הודעה ל־#launch-week',
  reply: 'תגובה בפורום',
  addToMessage: 'הוספת אימוג׳י להודעה',
  addToReply: 'הוספת אימוג׳י לתגובה',
  messages: 'הודעות',
  suggestions: 'הצעות אימוג׳י',
  results: (count) => (count === 1 ? 'הצעה אחת' : `${count} הצעות`),
  react: (name) => `הוספת תגובה להודעה של ${name}`,
  reaction: (name, count) => `${name}, ${count}`,
  you: 'אני',
  now: 'עכשיו',
  thread: 'הצעה: האם לאפשר לדלג על רשימת ההיכרות?',
  loading: 'טוען את מאגר העברית…',
  failed: 'טעינת מאגר העברית נכשלה; ממשיכים באנגלית.',
  hint: 'הקלידו ‎:לב אדום · ↑↓ בחירה · Enter הוספה · Esc סגירה',
};

export const STRINGS: Record<Language, typeof en> = { en, he };
