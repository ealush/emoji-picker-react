# shadcn registry

`npm run registry` writes `website/public/r/` from the `.tsx` files here: `emoji-picker`, `emoji-reactions`, `emoji-autocomplete` and `emoji-composer`. Each installs by direct URL with every file it imports, so no registry namespace is needed:

```bash
npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-picker.json
```

The other three install the same way:

- A reaction bar that expands into the full picker: `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-reactions.json`
- A textarea with `:name` suggestions: `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-autocomplete.json`
- A message box with suggestions and a picker button: `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-composer.json`

An item that is not deployed yet is marked `meta.published: false`; do not advertise its URL until it is.

`emoji-autocomplete` and `emoji-composer` need emoji-picker-react 5.9.0 or later, for the `customEmojis` and `suggestedEmojis` options of `searchEmojis`; their `dependencies` say so.

`findEmojiQuery.ts` and `useEmojiAutocomplete.ts` are the composer demo's `demo/composer/src/autocomplete`, unchanged: the trigger rules and suggestion state. Update both together.
