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
  corrupted word), so near duplicates stay on one side. Never read held-out
  failures while tuning. Report per class: a total mostly reflects how many
  queries each class has.
- `custom` queries search `custom-emojis.json`.
- The package ships no Hebrew or Arabic dataset. Those queries run against
  English, and separately against names from CLDR that an app passes itself.

## Versions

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
