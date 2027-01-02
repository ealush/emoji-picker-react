# shadcn registry

`npm run registry` writes `website/public/r/` from the files here: `emoji-shortcodes`, `emoji-picker`, `emoji-reactions`, `emoji-autocomplete` and `emoji-composer`. Each installs by direct URL with every file it imports, so no registry namespace is needed:

```bash
npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-picker.json
```

The other three install the same way:

- A reaction bar that expands into the full picker: `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-reactions.json`
- A textarea with `:name` suggestions: `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-autocomplete.json`
- A message box with suggestions and a picker button: `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-composer.json`

An item that is not deployed yet is marked `meta.published: false`; do not advertise its URL until it is.

`emoji-autocomplete` and `emoji-composer` need emoji-picker-react 5.9.0 or later, for the `customEmojis` and `suggestedEmojis` options of `searchEmojis`; their `dependencies` say so.

The suggestion rules and state are the package's `useEmojiAutocomplete`; the items only draw and insert.

`emoji-shortcodes` is not a component: `toShortcodes`, `fromShortcodes`, `shortcodeOf`, `emojiFromShortcode`, and `withShortcodes(emojiData)` for search. It is not a package export. Its list is iamcal/emoji-data's (MIT, English only), generated into `emoji-shortcodes-data.ts` with the license notice; Slack's and Discord's codes differ in places. A skin tone is written `:+1::skin-tone-4:`. Every emoji and skin tone of the English dataset converts to codes and back, alone or next to a word.

What stays ambiguous: `fromShortcodes` cannot know that someone meant the letters, so a `:+1:` typed literally becomes 👍. Longer codes convert wherever they are, so `a:key:b` becomes `a🔑b`. A code that is one letter or only digits (`:a:`, `:100:`) is left alone between two letters or digits, so `ratio 1:100:2` keeps its numbers; for the same reason `toShortcodes` leaves 💯 as it is between two words, and nothing is lost on the way back. `withShortcodes` adds each code to the emoji's names as `:code:`: they appear in `names` on a pick, and no English name changes its first result.

`emoji-tiptap`, `emoji-prosemirror` and `emoji-lexical` add `:name` suggestions at the caret of a rich-text editor. They share `emoji-suggestions.tsx`, take the picker's `emojiData`, `customEmojis` and `suggestedEmojis`, and insert plain text (`textOf` changes what a pick writes). The editor is the item's dependency, never the package's.

```tsx
const { extension, list } = useTiptapEmojiSuggestions({ customEmojis });
const editor = useEditor({ extensions: [StarterKit, extension] });
// <div className="relative"><EditorContent editor={editor} />{list}</div>
```

`useProseMirrorEmojiSuggestions` returns `{ plugin, list }`: put the plugin before your keymaps. For Lexical, render `<EmojiSuggestionsPlugin />` inside `LexicalComposer`, within a positioned element. A picture or mention node right before the colon behaves differently: ProseMirror and Tiptap count any inline node as a line start, so `:name` opens straight after it; Lexical opens only after a space following a decorator node or a link (a mention that is a `TextNode` counts as its text).
