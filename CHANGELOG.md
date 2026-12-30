## [5.8.1](https://github.com/ealush/emoji-picker-react/compare/5.8.0...5.8.1) (2026-12-30)

### Bug Fixes

* hide and count emojis with two skin tones correctly ([#712](https://github.com/ealush/emoji-picker-react/issues/712)) ([8e76fb4](https://github.com/ealush/emoji-picker-react/commit/8e76fb42450f99230c2ca245fcd94150d303d2dc))

## [5.8.0](https://github.com/ealush/emoji-picker-react/compare/5.7.2...5.8.0) (2026-12-27)

### Features

* add emoji-picker-react/locales to follow the user's language ([#720](https://github.com/ealush/emoji-picker-react/issues/720)) ([7e4fb6d](https://github.com/ealush/emoji-picker-react/commit/7e4fb6d7c2979b986fd1708d86277ec630177ba0))
* **data:** translate the picker interface with each locale dataset ([#718](https://github.com/ealush/emoji-picker-react/issues/718)) ([4b15f62](https://github.com/ealush/emoji-picker-react/commit/4b15f6224eb9e1488e6b1bc79cb7d9db4098dc85))
* let height="auto" fit the picker to its search results ([#716](https://github.com/ealush/emoji-picker-react/issues/716)) ([e2513be](https://github.com/ealush/emoji-picker-react/commit/e2513be9ebf854f4663a9d050b94ba083a6c264c))

### Bug Fixes

* **search:** keep a letter typed just as a late value arrives ([#715](https://github.com/ealush/emoji-picker-react/issues/715)) ([5dccf56](https://github.com/ealush/emoji-picker-react/commit/5dccf566f06fc26fff1e4ee1a72613f92a858a41))

## [5.7.2](https://github.com/ealush/emoji-picker-react/compare/5.7.1...5.7.2) (2026-12-26)

### Bug Fixes

* **search:** keep a finished IME word while a controlled value is late ([#713](https://github.com/ealush/emoji-picker-react/issues/713)) ([5fc6273](https://github.com/ealush/emoji-picker-react/commit/5fc627359a81fb61645a30cf79dc4ada9654962f))

## [5.7.1](https://github.com/ealush/emoji-picker-react/compare/5.7.0...5.7.1) (2026-12-26)

### Bug Fixes

* draw rows in the frame of a category jump ([#707](https://github.com/ealush/emoji-picker-react/issues/707)) ([041eed2](https://github.com/ealush/emoji-picker-react/commit/041eed272b18ab750bc6c5d10771de23736a631c))

## [5.7.0](https://github.com/ealush/emoji-picker-react/compare/5.6.1...5.7.0) (2026-12-26)

### Features

* return a custom emoji's own id as sourceId ([#705](https://github.com/ealush/emoji-picker-react/issues/705)) ([ceaf8cf](https://github.com/ealush/emoji-picker-react/commit/ceaf8cf41b414faa0695c05b52f03d03e90c5267))

### Bug Fixes

* let a category jump land after categories change ([#706](https://github.com/ealush/emoji-picker-react/issues/706)) ([a0adaf5](https://github.com/ealush/emoji-picker-react/commit/a0adaf545c37dfd4fe123eef51c365cc433bfd4c))

## [5.6.1](https://github.com/ealush/emoji-picker-react/compare/5.6.0...5.6.1) (2026-12-26)

### Bug Fixes

* **a11y:** read skin tones by plain names ([#700](https://github.com/ealush/emoji-picker-react/issues/700)) ([106baed](https://github.com/ealush/emoji-picker-react/commit/106baed440ef62da5dcc93026ae95a23afa6d1b7))
* do not show "no results" while the search text is empty ([#701](https://github.com/ealush/emoji-picker-react/issues/701)) ([6e9ef2e](https://github.com/ealush/emoji-picker-react/commit/6e9ef2eaf73d4c7c7c24e0dad8b0d5d1b9dd10ba))

## [5.6.0](https://github.com/ealush/emoji-picker-react/compare/5.5.0...5.6.0) (2026-12-25)

### Features

* **a11y:** expose one silent grid row per visual row ([#664](https://github.com/ealush/emoji-picker-react/issues/664)) ([30f6fec](https://github.com/ealush/emoji-picker-react/commit/30f6fec2d85d199abb4e234ec48eea9eb72f47d4))

## [5.5.0](https://github.com/ealush/emoji-picker-react/compare/5.4.3...5.5.0) (2026-12-25)

### Features

* **a11y:** make the emoji grid one Tab stop ([#688](https://github.com/ealush/emoji-picker-react/issues/688)) ([0d986e1](https://github.com/ealush/emoji-picker-react/commit/0d986e1cfc16b9ec41bec47cecf355ef0b0c3e8e))
* **data:** list searchEmojis results in the picker's order on request ([#685](https://github.com/ealush/emoji-picker-react/issues/685)) ([238bd11](https://github.com/ealush/emoji-picker-react/commit/238bd116475fa17c5736e432314f098053efb1e7))
* **data:** say which styles draw an emoji, and offer native-only emojis ([#693](https://github.com/ealush/emoji-picker-react/issues/693)) ([8c343b2](https://github.com/ealush/emoji-picker-react/commit/8c343b258bcae2a49303c5ae6c5d954df70fa558))
* keep your own order in search results with searchOrder ([#691](https://github.com/ealush/emoji-picker-react/issues/691)) ([00f40b2](https://github.com/ealush/emoji-picker-react/commit/00f40b2cc3739d3ec30b472251593e603073c988))
* **search:** correct a mistyped word when the picker finds nothing ([#692](https://github.com/ealush/emoji-picker-react/issues/692)) ([561ac66](https://github.com/ealush/emoji-picker-react/commit/561ac664dcf91acaa89a2320eac516ead894ed21))
* **search:** list the usual emoji first for common chat words ([#689](https://github.com/ealush/emoji-picker-react/issues/689)) ([626395b](https://github.com/ealush/emoji-picker-react/commit/626395bd5e939caf1f60d5f61c56deab5662caa2))
* **search:** read a query that finds nothing as a shortcode ([#690](https://github.com/ealush/emoji-picker-react/issues/690)) ([9bfddb7](https://github.com/ealush/emoji-picker-react/commit/9bfddb755e685c8f99125a2041949da12911b87e))

### Bug Fixes

* **reactions:** drop a reaction whose image fails to load ([#687](https://github.com/ealush/emoji-picker-react/issues/687)) ([2557ba4](https://github.com/ealush/emoji-picker-react/commit/2557ba4641b576c2e36bbd0a28d4ac7fbf4b3bb1))

### Performance Improvements

* use less memory for emoji data and React imports ([#686](https://github.com/ealush/emoji-picker-react/issues/686)) ([a135d1f](https://github.com/ealush/emoji-picker-react/commit/a135d1fdbb35498550287d18823300614b0650ec))

## [5.4.3](https://github.com/ealush/emoji-picker-react/compare/5.4.2...5.4.3) (2026-12-25)

### Bug Fixes

* keep Enter waiting until the results for the typed text arrive ([#682](https://github.com/ealush/emoji-picker-react/issues/682)) ([7570ec5](https://github.com/ealush/emoji-picker-react/commit/7570ec5534179613d8fef9696e3749338cfb59a0))

## [5.4.2](https://github.com/ealush/emoji-picker-react/compare/5.4.1...5.4.2) (2026-12-25)

### Bug Fixes

* **a11y:** keep focus, highlight, tone and category visible in forced colors ([#674](https://github.com/ealush/emoji-picker-react/issues/674)) ([d9fdb65](https://github.com/ealush/emoji-picker-react/commit/d9fdb65892a7e411ca9ff73d5c76f976ae104e3c))
* do not let a resting pointer take focus from an emoji ([#676](https://github.com/ealush/emoji-picker-react/issues/676)) ([4e8d2d8](https://github.com/ealush/emoji-picker-react/commit/4e8d2d89238ed7e0f31e32f6525ce3818ec1f86b))
* release the picker's DOM after unmount in the CommonJS build ([#677](https://github.com/ealush/emoji-picker-react/issues/677)) ([17c5b23](https://github.com/ealush/emoji-picker-react/commit/17c5b23a5a4e43b3e167bb8309600e085260d9c1))
* wait for the results before ArrowUp or ArrowRight enter the grid ([#678](https://github.com/ealush/emoji-picker-react/issues/678)) ([478193d](https://github.com/ealush/emoji-picker-react/commit/478193d26f50eae34ffd36de32ef858891d4172d))

### Performance Improvements

* build styles with shipstyles/core ([#680](https://github.com/ealush/emoji-picker-react/issues/680)) ([32d4f6e](https://github.com/ealush/emoji-picker-react/commit/32d4f6e70f35911ddb2aa5f06a36f235482a279b))

## [5.4.1](https://github.com/ealush/emoji-picker-react/compare/5.4.0...5.4.1) (2026-12-25)

### Bug Fixes

* keep focus when ArrowDown is pressed before the results arrive ([#663](https://github.com/ealush/emoji-picker-react/issues/663)) ([7ce6a3a](https://github.com/ealush/emoji-picker-react/commit/7ce6a3a58924613729057a596c214fc6c8312e0a))
* mark hovered and focused emojis active in bundled ESM apps ([#650](https://github.com/ealush/emoji-picker-react/issues/650)) ([6de9dfc](https://github.com/ealush/emoji-picker-react/commit/6de9dfc77fe918215ac702df0368c1231003cadb))

## [5.4.0](https://github.com/ealush/emoji-picker-react/compare/5.3.0...5.4.0) (2026-12-24)

### Features

* match every word of a multi-word search ([f769e92](https://github.com/ealush/emoji-picker-react/commit/f769e92c92b5b09b603dfd44f05f00bcefb790b0))
* rank multi-word results word by word ([99d324c](https://github.com/ealush/emoji-picker-react/commit/99d324cc9a72f0caf4d8b83723ba11a2bcae371c))

### Performance Improvements

* ship packed emoji datasets ([baece0f](https://github.com/ealush/emoji-picker-react/commit/baece0f71a311ce6c57a12d45d5fa58f72989d62))

## [5.3.0](https://github.com/ealush/emoji-picker-react/compare/5.2.1...5.3.0) (2026-12-18)

### Features

* add emoji-picker-react/cdn, the default picker without the bundled dataset ([820214e](https://github.com/ealush/emoji-picker-react/commit/820214ed69f0df9f8c06efb644a5dff8d892f99e))

## [5.2.1](https://github.com/ealush/emoji-picker-react/compare/5.2.0...5.2.1) (2026-12-16)

### Bug Fixes

* **search:** rank equally good matches by how often each emoji is used ([#640](https://github.com/ealush/emoji-picker-react/issues/640)) ([226c56a](https://github.com/ealush/emoji-picker-react/commit/226c56a59a6515aaf8427e7dd5be43f3224ac414))

## [5.2.0](https://github.com/ealush/emoji-picker-react/compare/5.1.6...5.2.0) (2026-12-15)

### Features

* **search:** list search results in one list ranked by relevance ([#639](https://github.com/ealush/emoji-picker-react/issues/639)) ([a6f4225](https://github.com/ealush/emoji-picker-react/commit/a6f42254fa5406877ffa6031da452546a12dcd7f))

## [5.1.6](https://github.com/ealush/emoji-picker-react/compare/5.1.5...5.1.6) (2026-12-15)

### Bug Fixes

* **a11y:** move keyboard focus into the skin tone menu ([#638](https://github.com/ealush/emoji-picker-react/issues/638)) ([31a1de6](https://github.com/ealush/emoji-picker-react/commit/31a1de61c79814acc279bfd8d3b059c27d8987c9))
* **a11y:** name the skin tone of each variation menu option ([#634](https://github.com/ealush/emoji-picker-react/issues/634)) ([3bb028a](https://github.com/ealush/emoji-picker-react/commit/3bb028aeb36676178280b4d9468365dd15aeb2bf))
* keep defaults for props passed as undefined ([#633](https://github.com/ealush/emoji-picker-react/issues/633)) ([975875c](https://github.com/ealush/emoji-picker-react/commit/975875cd9d46a069c4e8058ba90655399e16b3d5))
* pick the uniform skin tone variation for multi-person emojis ([#636](https://github.com/ealush/emoji-picker-react/issues/636)) ([d4f87d9](https://github.com/ealush/emoji-picker-react/commit/d4f87d9bec15cbc4fa352ef4ed41ff59b7b55f87))

## [5.1.5](https://github.com/ealush/emoji-picker-react/compare/5.1.4...5.1.5) (2026-12-11)

### Bug Fixes

* **ci:** publish to npm via OIDC trusted publishing ([c6b78dc](https://github.com/ealush/emoji-picker-react/commit/c6b78dcf0b421e95460527d95c798a51bb1360d4))

## [5.1.4](https://github.com/ealush/emoji-picker-react/compare/5.1.3...5.1.4) (2026-10-25)

### Bug Fixes

* paint the first open in one frame, with every section in view ([#613](https://github.com/ealush/emoji-picker-react/issues/613)) ([7fee990](https://github.com/ealush/emoji-picker-react/commit/7fee99005af480d8dbb4a812b57e41a31de33f7d))

### Performance Improvements

* check native emoji support in idle time while scrolling ([#614](https://github.com/ealush/emoji-picker-react/issues/614)) ([bce03ea](https://github.com/ealush/emoji-picker-react/commit/bce03eaf346bfd557b10770af3c1f7ff0bdd9346))

## [5.1.3](https://github.com/ealush/emoji-picker-react/compare/5.1.2...5.1.3) (2026-10-24)

### Bug Fixes

* keep a layered stylesheet mounted so closing the picker stays local ([#608](https://github.com/ealush/emoji-picker-react/issues/608)) ([9d31137](https://github.com/ealush/emoji-picker-react/commit/9d311379e3ddf47de44c7551313c7c511725b249))

## [5.1.2](https://github.com/ealush/emoji-picker-react/compare/5.1.1...5.1.2) (2026-10-24)

### Bug Fixes

* let themes set the skin-tone swatch colors ([#600](https://github.com/ealush/emoji-picker-react/issues/600)) ([883e1fd](https://github.com/ealush/emoji-picker-react/commit/883e1fd742599d9d038053eb0ad7bccf7fd9e4c0))
* match emoji IDs with or without U+FE0F ([#599](https://github.com/ealush/emoji-picker-react/issues/599)) ([2e698c5](https://github.com/ealush/emoji-picker-react/commit/2e698c5fde04868fa3f4af4cf76de179b4b877ca))
* preload only the image a nearby cell renders while scrolling ([#598](https://github.com/ealush/emoji-picker-react/issues/598)) ([c72c260](https://github.com/ealush/emoji-picker-react/commit/c72c260a57d9acf5859186c25437c568579d648a))

## [5.1.1](https://github.com/ealush/emoji-picker-react/compare/5.1.0...5.1.1) (2026-10-24)

### Bug Fixes

* address verified 5.1 integration bugs ([#589](https://github.com/ealush/emoji-picker-react/issues/589)) ([b5b8453](https://github.com/ealush/emoji-picker-react/commit/b5b8453f167d699a06af9c3404c71bb3542f5dce))

### Details

#### Bug fixes

* Keep fast Enter selection during search debounce: select once from the matching committed results rather than selecting stale data or dropping the key. New input, another key or blur cancels a queued selection.
* Stop propagation for Escape consumed by a menu, highlight or search clear. Consumer `onKeyDown` handlers and host dismissal listeners no longer receive those consumed keys; an unhandled Escape still reaches the host.
* Preserve custom emoji display-name capitalization in accessible labels, previews and `onEmojiClick` payload `names`. Matching and IDs remain case-insensitive.
* Preserve column width in empty/loading/error states, inherited text fonts, default custom-header backgrounds and externally updated highlights.
* Render and search without IntersectionObserver, and keep primitive search focus borders visible without an explicit color preset.
* Preserve highlights for equal inline suggestion arrays during unrelated config updates; cancel queued Enter on keyless input edits, including case-only and whitespace changes.
* Preserve rapid arrow navigation across virtualized rows and avoid per-cell preload timers.

#### Rendering and performance

* Grid cells render after the first layout commit, with a guaranteed post-mount update when measurement is unavailable. Mount cost is roughly unchanged: the repository mount benchmark measures one picker 2–6% and ten pickers 1–3% slower than 5.1.0. Image preloading is limited to nearby cells, without per-cell timers, and unchanged filtered inventories are reused.
* Cold data preparation avoids redundant copies (about 19% faster in the benchmark), and async-loader-only validation is deferred out of the initial primitives bundle. Published ESM stays formatted with comments and original function/class names while retaining local compiler optimizations.

## [5.1.0](https://github.com/ealush/emoji-picker-react/compare/5.0.0...5.1.0) (2026-10-19)

### Features

* add keepSearchFocus for typing while choosing with the keyboard ([#582](https://github.com/ealush/emoji-picker-react/issues/582)) ([7790c84](https://github.com/ealush/emoji-picker-react/commit/7790c84144363964d4e78aa21b10806ad8dc6149))
* add variationsDisabled to turn off skin-tone variations ([#580](https://github.com/ealush/emoji-picker-react/issues/580)) ([0267d85](https://github.com/ealush/emoji-picker-react/commit/0267d8524a82a76aa2b2fc20cb0b86bb62e8558b))
* move arrow keys between parts by their position on screen ([#581](https://github.com/ealush/emoji-picker-react/issues/581)) ([57dbb1e](https://github.com/ealush/emoji-picker-react/commit/57dbb1ea6d77539f4bc784c40ce3bbcb77aaed43))

### Bug Fixes

* **data:** name each emoji by its CLDR short name ([#578](https://github.com/ealush/emoji-picker-react/issues/578)) ([508cc9c](https://github.com/ealush/emoji-picker-react/commit/508cc9cfb6c3280e608f3c82b0996ec7f2d21669))
* leave focus, Escape and recents to the host ([#579](https://github.com/ealush/emoji-picker-react/issues/579)) ([ac071dc](https://github.com/ealush/emoji-picker-react/commit/ac071dca7667d1f4b3d65fa5f850a25517bc680b))

### Performance Improvements

* **data:** store standard skin-tone variations compactly in the bundled dataset ([#585](https://github.com/ealush/emoji-picker-react/issues/585)) ([9f3c196](https://github.com/ealush/emoji-picker-react/commit/9f3c1963e880cfe429d7cf47f06bb7c46481b35d))

## [5.0.0](https://github.com/ealush/emoji-picker-react/compare/4.22.3...5.0.0) (2026-10-10)

### ⚠ BREAKING CHANGES

* The published JavaScript targets ES2020. webpack 4
setups that do not run dependencies through Babel must transpile
emoji-picker-react or upgrade; see docs/v5/MIGRATION.md.
* Native rendering checks glyph availability even when
`emojiVersion` is supplied. That prop remains an additional version cap;
choose an image style for inventory independent of installed fonts.
* v5 changes the default emoji style to native and
replaces managed markup and interaction defaults. See
docs/v5/MIGRATION.md for compatibility options and migration steps.

### Features

* add composable picker primitives ([#560](https://github.com/ealush/emoji-picker-react/issues/560)) ([0852459](https://github.com/ealush/emoji-picker-react/commit/0852459b29983e1e7cc2ed09262af06f8e59f5fc))
* add picker recipes and the design gallery ([#564](https://github.com/ealush/emoji-picker-react/issues/564)) ([8b37306](https://github.com/ealush/emoji-picker-react/commit/8b3730663df1a4f865511c4b7bd1c30e0e731bc7))
* add styling tokens, cascade layers and BYOD composition ([#561](https://github.com/ealush/emoji-picker-react/issues/561)) ([277d46e](https://github.com/ealush/emoji-picker-react/commit/277d46e31474d72d1320cbecd1b3287315b16f36))
* **data:** return emoji text and display name from the data API ([e48a4d2](https://github.com/ealush/emoji-picker-react/commit/e48a4d276bd4cf501f8d17ce70141c8e1274f456))
* **data:** ship shared emoji search and lookup APIs ([#559](https://github.com/ealush/emoji-picker-react/issues/559)) ([e4d6f9a](https://github.com/ealush/emoji-picker-react/commit/e4d6f9a6ffb973ad4dc3acd22b38e66592260fbf))
* define the v5 release contract and migration ([#566](https://github.com/ealush/emoji-picker-react/issues/566)) ([6617179](https://github.com/ealush/emoji-picker-react/commit/6617179f7e0b58b67e55861398d355a902ce91bf))
* expand controlled picker interactions ([#562](https://github.com/ealush/emoji-picker-react/issues/562)) ([ce8e145](https://github.com/ealush/emoji-picker-react/commit/ce8e145c5475f59cce007e2105704e0c981b91bf))
* harden the picker runtime for v5 ([#557](https://github.com/ealush/emoji-picker-react/issues/557)) ([67f468f](https://github.com/ealush/emoji-picker-react/commit/67f468f9516d0d00c0b8dd38799583b9d9d46b34))
* package consumer integrations and examples ([#563](https://github.com/ealush/emoji-picker-react/issues/563)) ([8fa2b12](https://github.com/ealush/emoji-picker-react/commit/8fa2b128a172e6a3ca404315c0be6da2769b799d))
* publish ES2020 instead of ES2019 ([5ef0a7c](https://github.com/ealush/emoji-picker-react/commit/5ef0a7c8ce25281d17afec92ea16e14f4c19f237))
* redesign the website picker customizer ([#565](https://github.com/ealush/emoji-picker-react/issues/565)) ([c18eafe](https://github.com/ealush/emoji-picker-react/commit/c18eafe2cf731251b682c3cb565854b489ba8eae))
* ship picker-only recipe snippets and implementation prompt ([c3075c0](https://github.com/ealush/emoji-picker-react/commit/c3075c00ede1e54c2914defede6f52f99b169119))

### Bug Fixes

* accept emoji characters in reactions ([ae36cb0](https://github.com/ealush/emoji-picker-react/commit/ae36cb067850ff3a95400fd8e8766a49766f8cbf))
* **examples:** spread the composed path's tabs and drop its double focus ring ([baf8fca](https://github.com/ealush/emoji-picker-react/commit/baf8fca35e4b9b58042f54318c8c9223165991b4))
* finalize the v5 release candidate ([#555](https://github.com/ealush/emoji-picker-react/issues/555)) ([72de6aa](https://github.com/ealush/emoji-picker-react/commit/72de6aa6501f94467ce8f40a93a3366c73e2452d))
* keep background glyph checks from cancelling navigation ([7d0f598](https://github.com/ealush/emoji-picker-react/commit/7d0f598ce25d8f8bf5439c5994df802bc5dd99a3))
* keep category icons tree-shakeable for primitives consumers ([8942f46](https://github.com/ealush/emoji-picker-react/commit/8942f46da9d1287a082082d32447109f94c80209))
* keep columns pickers from widening when the skin tone fan opens ([6e60a8d](https://github.com/ealush/emoji-picker-react/commit/6e60a8da3287c53ac1e8bd0a8283b928b071606d))
* keep picker state while EmojiPicker is closed with `open` ([b50ba84](https://github.com/ealush/emoji-picker-react/commit/b50ba84858db3451b5a5414e46c69480bdedf76e))
* let native glyph refinements keep category jumps in flight ([96998a1](https://github.com/ealush/emoji-picker-react/commit/96998a1c82e2c750c6980046005aaaa8e937121e))
* point storybook docgen at a story-wide typescript project ([ae43590](https://github.com/ealush/emoji-picker-react/commit/ae43590a8076cd1ea4f51a9763b5cd2e2158eecd))
* predict subdivision flags with country flags ([32210a6](https://github.com/ealush/emoji-picker-react/commit/32210a6d9be68078d55a8e30746dc141ed2895f8))
* **primitives:** highlight the destination of useCategoryNavigation jumps ([d2375ae](https://github.com/ealush/emoji-picker-react/commit/d2375ae8d7ee313bdf479f5a98bcb95f9f5121e1))
* publish native glyph results only when they change ([a365407](https://github.com/ealush/emoji-picker-react/commit/a365407995238f4ccb760aed8ad0260f9a774b90))
* **website:** drop the preview caveat from copied prompts after release ([37d2944](https://github.com/ealush/emoji-picker-react/commit/37d2944bc0209def5b100a9226f5282c92050d9a))

### Performance Improvements

* check native glyphs only for cells the grid renders ([e09d921](https://github.com/ealush/emoji-picker-react/commit/e09d921104c2ac49d11101f1a95dbd3929518031))
* check native glyphs only where they are about to be shown ([a7f9e10](https://github.com/ealush/emoji-picker-react/commit/a7f9e10319e44a270784d0d1e7bdb85a1f012632))
* keep development-only warning hooks out of production ([0a5d013](https://github.com/ealush/emoji-picker-react/commit/0a5d0130edabf625594d95a2585ea8a9c30dbb99))
* keep native emoji detection off the first paint ([2654190](https://github.com/ealush/emoji-picker-react/commit/265419087b5306293c91952aa5eab11cad69a483))
* keep virtualized grid geometry and hover navigation stable ([#558](https://github.com/ealush/emoji-picker-react/issues/558)) ([71edad9](https://github.com/ealush/emoji-picker-react/commit/71edad904c62010b5311583a744b43f7d063718a))

## [4.22.3](https://github.com/ealush/emoji-picker-react/compare/4.22.2...4.22.3) (2026-09-28)

## [4.22.2](https://github.com/ealush/emoji-picker-react/compare/4.22.1...4.22.2) (2026-09-12)

### Bug Fixes

* structural config compare and reference-based observer trigger ([#534](https://github.com/ealush/emoji-picker-react/issues/534)) ([6ddbd4e](https://github.com/ealush/emoji-picker-react/commit/6ddbd4e5359f2f23cf8159ad36ddbf322b6235ac))

## [4.22.1](https://github.com/ealush/emoji-picker-react/compare/4.22.0...4.22.1) (2026-09-12)

### Bug Fixes

* reactive group updates, safe group storage, observed categories ([#533](https://github.com/ealush/emoji-picker-react/issues/533)) ([ceda7d2](https://github.com/ealush/emoji-picker-react/commit/ceda7d2c0ebfdd85c739557cb8eee77b90aadee2))

## [4.22.0](https://github.com/ealush/emoji-picker-react/compare/4.21.1...4.22.0) (2026-09-12)

### Features

* group custom emojis into placeable named sections ([#532](https://github.com/ealush/emoji-picker-react/issues/532)) ([ad4cc5e](https://github.com/ealush/emoji-picker-react/commit/ad4cc5e8376c8acd2c2d3c9da7a91d1d070ad1e0))

## [4.21.1](https://github.com/ealush/emoji-picker-react/compare/4.21.0...4.21.1) (2026-09-12)

### Bug Fixes

* never focus partially-below-fold emojis on hover ([#531](https://github.com/ealush/emoji-picker-react/issues/531)) ([9f6b395](https://github.com/ealush/emoji-picker-react/commit/9f6b395ed82983934e5022b3a9e15bf276e8a678))

## [4.21.0](https://github.com/ealush/emoji-picker-react/compare/4.20.9...4.21.0) (2026-09-12)

### Features

* recolorable category navigation icons via CSS variables ([#399](https://github.com/ealush/emoji-picker-react/issues/399)) ([#530](https://github.com/ealush/emoji-picker-react/issues/530)) ([3108e7b](https://github.com/ealush/emoji-picker-react/commit/3108e7b120ed8a4b1c7ec21015d7ef2a621e3839))

## [4.20.9](https://github.com/ealush/emoji-picker-react/compare/4.20.8...4.20.9) (2026-09-12)

### Bug Fixes

* hide category navigation when only one category is visible ([#396](https://github.com/ealush/emoji-picker-react/issues/396)) ([#529](https://github.com/ealush/emoji-picker-react/issues/529)) ([673c5a1](https://github.com/ealush/emoji-picker-react/commit/673c5a143ade7d18274e728ed3836083bd3eb8fd))

## [4.20.8](https://github.com/ealush/emoji-picker-react/compare/4.20.7...4.20.8) (2026-09-12)

### Bug Fixes

* keep external focus when hovering emojis ([#320](https://github.com/ealush/emoji-picker-react/issues/320)) ([#527](https://github.com/ealush/emoji-picker-react/issues/527)) ([ac11985](https://github.com/ealush/emoji-picker-react/commit/ac119853cfbffd821064eeb2034cb0303f587d8f))

## [4.20.7](https://github.com/ealush/emoji-picker-react/compare/4.20.6...4.20.7) (2026-09-09)

### Bug Fixes

* keep translated emojiData after space bar preview ([#503](https://github.com/ealush/emoji-picker-react/issues/503)) ([#526](https://github.com/ealush/emoji-picker-react/issues/526)) ([21597b8](https://github.com/ealush/emoji-picker-react/commit/21597b83cf325971db75ed08e06af03244465fcd))

## [4.20.6](https://github.com/ealush/emoji-picker-react/compare/4.20.5...4.20.6) (2026-09-09)

### Bug Fixes

* paint first category without waiting for visibility observer ([#525](https://github.com/ealush/emoji-picker-react/issues/525)) ([bf45ea0](https://github.com/ealush/emoji-picker-react/commit/bf45ea05da20f85b93cf3617cddcc4d3266cb971))

## [4.20.5](https://github.com/ealush/emoji-picker-react/compare/4.20.4...4.20.5) (2026-09-09)

### Bug Fixes

* resolve a11y and keyboard navigation issue cluster ([#522](https://github.com/ealush/emoji-picker-react/issues/522)) ([e180b10](https://github.com/ealush/emoji-picker-react/commit/e180b10388bfe748717a802e8293b4dc961a532c))

## [4.20.4](https://github.com/ealush/emoji-picker-react/compare/4.20.3...4.20.4) (2026-09-09)

### Bug Fixes

* transpile shipstyles instead of flairup in storybook build ([#521](https://github.com/ealush/emoji-picker-react/issues/521)) ([cecf3a0](https://github.com/ealush/emoji-picker-react/commit/cecf3a037f2b0cd4bc7367812a73917f1060fef8))
