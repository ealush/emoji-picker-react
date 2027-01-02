# Composer demo

A team chat built only on what `emoji-picker-react` publishes: the packed
tarball is installed into this app like any dependency.

From a clean checkout, at the repository root (Node 24):

```sh
npm ci
npm run demo:composer      # builds, packs, installs, serves http://127.0.0.1:4250/
npm run test:composer      # the same build, driven and recorded by Playwright
```

`npm run test:composer` needs `npx playwright install chromium firefox webkit` once.
Recordings and screenshots land in `demo/composer/test-results/`.
`PORT=4260 npm run demo:composer` serves on another port.
`BROWSERS=chromium npm run test:composer` runs one engine (default: Chromium,
Firefox and WebKit on Linux).
Installing the demo's own dependencies needs the npm registry; the
running app talks to no other origin (a Content-Security-Policy enforces it).

Before the address appears, the terminal shows npm's audit summary for this
repository's dependencies and Vite notes about chunk size and `"use client"`.
None of them stops the demo.

## Which package this runs on

The one built from this checkout: the command packs it first. The demo needs
`searchEmojis(query, { order: 'relevance' })`, from `emoji-picker-react` 5.5.0 and later. To
run it on another package that has the option:
`EPR_TARBALL=/path/to/emoji-picker-react.tgz npm run demo:composer`.

## Try

1. Put the caret mid-sentence and type `:heart red`. ↑↓ move the choice, not
   the caret. Enter inserts. Esc dismisses until you type a new colon.
2. Type `:shipi` for the team emoji (`:ship` is 🚢, the exact name). In the text box it is the text `:shipit:`;
   it becomes the picture when you send.
3. Send, then press the message's reaction button (☺＋). The last button in the
   bar that opens shows the full picker.
4. Switch Language to עברית and type `:לב אדום`, or search `מסיבה` in the picker.
5. Reopen the picker: what you typed, clicked and reacted with is in recents.
6. The Forum reply tab has the same suggestions in a Tiptap editor.
7. Theme switches between light and dark.

A paced recording of this script in light, dark and phone width:
`npx playwright test --config demo/composer/playwright.walkthrough.config.ts`
(after `npm run test:composer` has built the app).

## What the app owns, and what the library does

| The library                                               | The app                                                  |
| --------------------------------------------------------- | -------------------------------------------------------- |
| The picker, its search, keyboard, reactions bar, datasets | Drawing the list (`src/useEmojiSuggest.tsx`)             |
| `searchEmojis`, `getEmojiByUnified`                       | Insertion per editor, popovers, recents, reaction counts |
| `useEmojiAutocomplete`: the trigger and suggestion state  |                                                          |
| `suggestedEmojis`, `customEmojis`, `labels`, `emojiData`  |                                                          |

Rules for a query: the colon starts the text or follows a space, bracket or
quote; two letters or digits follow (or `+1`); up to three words, single
spaces; punctuation, a newline or a second space ends it, and so does a query
nothing matches. Only typing opens the list: moving the caret, undo and
paste never do.

## Limits

- Messages and reactions live in memory; a reload clears them.
- `:smile` lists 😼 (cat with wry smile) first, as the picker's own search does.
  Typos (`:smlie`) and emoticons (`:)`) are not understood.
- Suggestions come in the picker's own order
  (`searchEmojis(query, { order: 'relevance' })`), in your skin tone.
- Team emoji are searched and ranked with the rest, as in the picker
  (`searchEmojis`' `customEmojis`).
- The list shows only as many suggestions as fit above the caret (at most 8),
  so it never scrolls.
- Undo in the textarea is the browser's own. After undoing an insertion the
  demo moves the caret behind the restored query, so typing keeps it.
- Escape closes the list for that colon; a new colon opens it again. Two
  digits after a colon (`:30`) are a query, so Enter picks instead of sending.
- The picker's emoji grid is one Tab stop: arrows move inside it. Tab moves on,
  out of the popover, which closes it; Escape closes it too.
- Hebrew is not a packaged locale. `scripts/build-he-data.mjs` writes CLDR's
  Hebrew names only; they are fetched when Hebrew is chosen (38 kB gzipped)
  and merged at runtime with the English names already in the bundle, read
  through `getEmojiByUnified`.
- A primitives `Root` has no frame, as STYLING.md documents, so the demo draws
  its border and radius in its own CSS. Colors are all `--epr-*` variables.
- Safari's order for the Enter that ends a composition is simulated.
- Touch is simulated and IME composition is driven in Chromium only. No phone,
  macOS, Safari or screen reader was used.
- An emoji used before you chose a skin tone stays neutral in recents.
- In Tiptap, Ctrl+Shift+Z with nothing left to redo undoes instead.
