# Migration fixtures

`fixtures/` holds the before and after components of the [emoji-mart](../../docs/v5/MIGRATING_FROM_EMOJI_MART.md) and [Frimousse](../../docs/v5/MIGRATING_FROM_FRIMOUSSE.md) migration guides. `verify/run.ts` installs them next to both competitors in a scratch app, type-checks, builds and drives them in Chromium, Firefox and WebKit (`npx playwright install chromium firefox webkit`).

```sh
npm run build && npx tsx tools/migrate/verify/run.ts
```
