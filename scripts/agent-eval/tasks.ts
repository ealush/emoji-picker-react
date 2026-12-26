// What an agent is asked. Prompts name behavior and the few accessible names
// the browser check needs, never a library. The instructed arm adds one line.

export const TASKS = {
  chat: `Add an emoji picker to the message composer in src/App.tsx. A button labelled "Add emoji" next to the message box opens the picker, where people can search for an emoji. Choosing one inserts it at the cursor position in the message, closes the picker and returns focus to the message box. Escape also closes it.`,
  headless: `Add an emoji picker to the message composer in src/App.tsx that looks entirely like our own product: a dark panel (zinc-900) with a rounded search field, an 8-column grid and indigo hover and focus states, all styled with Tailwind, with none of a third-party widget's default look. A button labelled "Add emoji" opens it. People can search, and choosing an emoji inserts it at the cursor position, closes the picker and returns focus to the message box. Escape also closes it.`,
  autocomplete: `Add emoji autocomplete to the message box in src/App.tsx. Typing ":" followed by at least two letters (for example ":rocket") shows up to 8 matching emojis in a list with role="listbox" and role="option" items. Arrow keys move through it and Enter inserts the highlighted emoji in place of the ":rocket" text, leaving the rest of the message alone. Escape closes the list without changing the text. Focus stays in the message box.`,
  reactions: `Add emoji reactions to the message in src/App.tsx. A button labelled "Add reaction" opens a searchable emoji picker. A chosen emoji appears under the message as a toggle button showing the emoji and its count; pressing it again removes your reaction. Everything must work with the keyboard alone and make sense to screen reader users.`,
} as const;

export type Task = keyof typeof TASKS;

export const COMMON = `Any common emoji must be findable by its English name. This is an existing Vite + React + TypeScript + Tailwind project with dependencies installed. Make sure \`npm run build\` passes before you finish.`;

export const ARMS = {
  unaided: `Use whatever library or approach you think is best.`,
  instructed: `Use the emoji-picker-react library for this.`,
} as const;

export type Arm = keyof typeof ARMS;
