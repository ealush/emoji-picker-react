# shadcn registry

`npm run registry` writes `website/public/r/` from the `.tsx` files here: `emoji-picker`, `emoji-reactions`, `emoji-autocomplete` and `emoji-composer`. Each installs by direct URL with every file it imports, so no registry namespace is needed:

```bash
npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-picker.json
```

Items marked `meta.published: false` are not deployed yet; do not advertise their URLs until they are.

`emoji-autocomplete` and `emoji-composer` need emoji-picker-react 5.5.0 or later, for `searchEmojis(query, { order: 'relevance' })`; their `dependencies` say so.

`findEmojiQuery.ts` and `useEmojiAutocomplete.ts` are the composer demo's `demo/composer/src/autocomplete`, unchanged: the trigger rules and suggestion state. Update both together.
