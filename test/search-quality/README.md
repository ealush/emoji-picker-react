# Search quality

`corpus.json` is built by `build-corpus.ts` from `authored.tsv` and the CLDR
names in `emojibase-data`. Read the counts from the builder's output.

- Acceptable matches come from each emoji's meaning and Unicode/CLDR names,
  never from search output.
- `authored`: written by the implementing agent in one pass. No human has
  reviewed them. `generated`: templated from CLDR names. Each query records its
  source in `provenance`.
- `near-miss`: real words with no emoji meaning, one edit from a word of an
  emoji name and part of none. They are the check on typo tolerance.
- `blank`: nothing visible was typed, so the full list should stay.
- `locale-native` and `locale-english` search a localized dataset in its own
  language or in English; `mixed` mixes two languages in one query.
- `split` is by answer group (same accepted emojis, same words, or the same
  corrupted word), so near duplicates stay on one side. Queries one edit apart
  (spaces aside) with an answer in common are also joined, into development;
  `corpus-splits.test.ts` fails on such a pair. Never read held-out
  failures while tuning. Report per class: a total mostly reflects how many
  queries each class has.
- `custom` queries search `custom-emojis.json`.
- The package ships no Hebrew or Arabic dataset. Those queries run against
  English, and separately against names from CLDR that an app passes itself.

## Run it

```sh
npx tsx test/search-quality/evaluate.ts
```

This scores the development split only. Add `--held-out` once, for a finished
change; the file's header lists the other options.

## How each engine is run

All run in Node, unrendered. Latency is not comparable.

- `epr-picker`: `searchEmojis` with `order: 'relevance'`, held equal to the
  rendered picker by tests; a mirror of the picker for custom emojis.
- `emoji-mart` 5.6.0 with `@emoji-mart/data` 1.2.1: its `SearchIndex.search`.
  English only. `set: 'twitter'`, because Node cannot detect glyphs and the
  native set would drop every country flag. Each custom name is split into one
  keyword per word.
- `emoji-picker-element` 1.30.2: its `Database.getEmojiBySearchQuery`, not its
  picker element, with `emoji-picker-element-data` 1.9.0 (emojibase, one file
  per locale, English when a locale is absent). Files are served by a stubbed
  `fetch` into `fake-indexeddb`. Custom names are passed as shortcodes. The
  query is trimmed, and a blank one counts as the full list.
- `frimousse (filter restated)`: **not the library itself.** Frimousse 0.4.0
  exposes no search function, so its component's filter is restated here (label
  match 10, each matching tag 1) over this repository's `emojibase-data`,
  without the component group. No custom emojis. Treat every number beside it
  as indicative.

## Versions

- 3: near twins that straddled the split joined development, and `crane` no
  longer accepts a swan (🦢). That is a change to a held-out expectation, made
  after review and without reading other held-out rows.
- 2: after an independent audit of version 1. Corrected expectations for
  `free buttn`, `balleoon`, `womn`, `leon`, `24`, `id`, `lock`, `dunno`,
  `hand raised`, `face frowning`, `sarkle` and every bare "heart" word. Dropped
  `sroon`, `good looks`, `invoice reconciliation`, `jurisprudence`,
  `photosynthesis` and `constructor`. Added near misses, attested misspellings,
  joined words, two-slip typos, mixed-language and multi-word Hebrew queries.
  Generated typos use neighboring keys. Renamed `reviewed` to `authored`, split
  `mixed` into two `locale-*` classes, `empty` into `blank`. Re-split.
  Held-out groups the audit showed to the implementer stayed held out, but the
  implementer has seen version 1 development failures, and some of those
  queries are now held out.
- 1: the first freeze.
