# Evidence: search ties broken by usage (fix/search-popularity-ties)

Before/after screenshots of the default picker (Storybook `picker-overview--default`) in headless Chromium, searching "heart", "happy" and "love". "Before" is master at 5.2.0 (2cbf0524); "after" is the PR branch (848be83c). Both were rendered on the same machine.

| Query | Before: first results | After: first results |
|---|---|---|
| heart | 😍 😻 💘 💝 💖 💗 | ❤️ 🫶 😍 🤍 💖 💗 |
| happy | 😀 😃 😄 😁 😆 🤣 | 😂 🤣 ☺️ 😀 😄 😁 |
| love | 💌 🤟 🏩 🍀 🥊 🧤 🇸🇮 | 💌 🤟 🏩 ❤️ 🫶 🥰 |

Delete this branch after the PR merges.
