# shadcn registry

`npm run registry` writes `website/public/r/` from the `.tsx` files here: `emoji-picker`, `emoji-reactions`, `emoji-autocomplete` and `emoji-composer`. Each installs by direct URL with every file it imports, so no registry namespace is needed:

```bash
npx shadcn@latest add https://ealush.com/emoji-picker-react/r/emoji-picker.json
```

Items marked `meta.published: false` are not deployed yet; do not advertise their URLs until they are.

`emoji-autocomplete` and `emoji-composer` are not written to `website/public/r/` at all: they need `searchEmojis(query, { order: 'relevance' })`, which emoji-picker-react releases before 5.5.0 do not have, and shadcn would install them from a deployed file whatever it is marked. To switch them on once a release has it, delete their `awaitsRelease` flag in `scripts/generateRegistry.mts`, name the release in their `dependencies` and run `npm run registry`. To test them before then: `REGISTRY_UNRELEASED=1 npm run registry` (do not commit that output).

`findEmojiQuery.ts` and `useEmojiAutocomplete.ts` are the composer demo's `demo/composer/src/autocomplete`, unchanged: the trigger rules and suggestion state. Update both together.
