import process from 'node:process';
// Library build (replaces tsdx).
//
// Outputs:
// - dist/esm/**.mjs      ESM, one code-split build for every public entry:
//                        entries share chunks (one implementation, one set
//                        of module-level state), and the default dataset
//                        is its own chunk that the primitives entry loads
//                        on demand.
// - dist/index.js        CJS main entry.
// - dist/primitives/index.js, dist/data/index.js, dist/cdn/index.js
//                        CJS subpath entries (CJS cannot share chunks).
// - dist/**.d.ts/.d.mts  declarations, bundled per entry (extensionless
//                        relative imports fail under node16-ESM resolution)
//                        with ESM-typed .d.mts twins for the import
//                        condition.
//
// Locale datasets (dist/data/emojis-*) come from build:data:dist, which
// runs before this script.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { minify } from 'terser';

import { bundleDeclarations } from './bundleDeclarations.js';
import { mergeReactImports } from './mergeReactImports.js';

const repoRoot = join(__dirname, '..');
const bin = (name: string) => join(repoRoot, 'node_modules', '.bin', name);

function sh(command: string, args: string[]) {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: repoRoot });
  if (result.status !== 0) {
    throw new Error(`command failed: ${command} ${args.join(' ')}`);
  }
}

const EXTERNALS = [
  // src/locales.ts loads each dataset through the package's own
  // `data/emojis-*` subpath: kept external (and rewritten to a relative
  // path, see relativeDatasets), so the datasets ship once.
  '--external:emoji-picker-react',
  '--external:react',
  '--external:react-dom',
  '--external:shipstyles',
];

// The CDN entry fetches datasets from the CDN pinned to this version.
// npm runs `prepare` (this build) again on publish, after semantic-release
// writes the release version, so the published URL names its own package.
// That is enforced, not assumed: `postpack` (verifyReleaseArtifact.ts)
// fails the publish unless the tarball npm is about to upload pins exactly
// its own version.
const { version } = JSON.parse(
  readFileSync(join(repoRoot, 'package.json'), 'utf8'),
) as { version: string };

const COMMON = [
  ...EXTERNALS,
  '--bundle',
  '--log-level=warning',
  `--define:__EPR_VERSION__=${JSON.stringify(version)}`,
];

async function buildCjs(src: string, outfile: string, extra: string[] = []) {
  sh(bin('esbuild'), [
    join(repoRoot, src),
    ...COMMON,
    ...extra,
    '--format=cjs',
    // Ship optimized production CJS without changing public property names.
    '--minify',
    '--platform=node',
    // ES2020: native optional chaining and ??, supported by every
    // browser since 2020 (Chrome 80, Firefox 74, Safari 13.1), Node 14+
    // and webpack 5. Newer syntax is lowered so the floor cannot creep.
    '--target=es2020',
    `--outfile=${join(repoRoot, outfile)}`,
  ]);
  // CommonJS top-level bindings are private to this module. Compress them
  // without property mangling, unsafe transforms or environment substitution.
  const result = await minify(readFileSync(join(repoRoot, outfile), 'utf8'), {
    ecma: 2020,
    toplevel: true,
    compress: { passes: 3 },
    mangle: true,
    format: { comments: false },
  });
  if (!result.code) throw new Error(`Empty CommonJS output: ${outfile}`);
  writeFileSync(join(repoRoot, outfile), result.code + '\n');
}

// `/locales` reaches the datasets by relative path, so that the ESM files
// import nothing but React and also load without a bundler. The source names
// the package subpaths, which type-check; both outputs sit one folder below
// dist/, beside dist/data.
function relativeDatasets(file: string, extension: 'mjs' | 'js') {
  const path = join(repoRoot, file);
  const content = readFileSync(path, 'utf8');
  const rewritten = content.replace(
    /emoji-picker-react\/data\/(emojis-[a-z-]+)/g,
    `../data/$1.${extension}`,
  );
  if (rewritten === content) throw new Error(`no dataset imports in ${file}`);
  writeFileSync(path, rewritten);
}

// Explicit traversal also works before Node 18.17's recursive readdir.
function* esmFiles(directory: string): Generator<string> {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* esmFiles(path);
    else if (entry.name.endsWith('.mjs')) yield path;
  }
}

async function buildEsm() {
  rmSync(join(repoRoot, 'dist', 'esm'), { recursive: true, force: true });
  sh(bin('esbuild'), [
    join(repoRoot, 'src/index.tsx'),
    join(repoRoot, 'src/primitives/index.ts'),
    join(repoRoot, 'src/data.ts'),
    join(repoRoot, 'src/cdn.ts'),
    join(repoRoot, 'src/availability.ts'),
    join(repoRoot, 'src/nativeOnly.ts'),
    join(repoRoot, 'src/locales.ts'),
    // Bundled into shared .mjs chunks, so that the ESM files import nothing
    // but React and also load in a page without a bundler.
    ...COMMON.filter((arg) => arg !== '--external:shipstyles'),
    '--splitting',
    '--format=esm',
    '--platform=neutral',
    '--target=es2020',
    `--outbase=${join(repoRoot, 'src')}`,
    `--outdir=${join(repoRoot, 'dist', 'esm')}`,
    '--entry-names=[dir]/[name]',
    '--chunk-names=chunks/[name]-[hash]',
    '--out-extension:.js=.mjs',
  ]);
  // Preserve readable source, function/class names and comments in published
  // ESM. Local expression optimizations still improve the consumer bundle;
  // keep factory boundaries/annotations so unused styles remain removable.
  for (const path of esmFiles(join(repoRoot, 'dist', 'esm'))) {
    const result = await minify(mergeReactImports(readFileSync(path, 'utf8')), {
      module: true,
      ecma: 2020,
      keep_fnames: true,
      keep_classnames: true,
      compress: {
        passes: 3,
        inline: false,
        side_effects: false,
        reduce_funcs: false,
      },
      mangle: false,
      format: { beautify: true, comments: 'all', preserve_annotations: true },
    });
    if (!result.code) throw new Error(`Empty ESM output: ${path}`);
    writeFileSync(path, result.code + '\n');
  }
}

async function buildDeclarations() {
  sh(bin('tsc'), [
    '--project',
    join(repoRoot, 'scripts', 'tsconfig.types.json'),
  ]);
  const entries = [
    ['index.d.ts', 'index.d.mts'],
    [join('primitives', 'index.d.ts'), join('primitives', 'index.d.mts')],
    ['data.d.ts', 'data.d.mts'],
    ['cdn.d.ts', 'cdn.d.mts'],
    ['availability.d.ts', 'availability.d.mts'],
    ['nativeOnly.d.ts', 'nativeOnly.d.mts'],
    ['locales.d.ts', 'locales.d.mts'],
  ];
  for (const [dts, dmts] of entries) {
    const path = join(repoRoot, 'dist', dts);
    if (!existsSync(path)) {
      throw new Error(`declarations missing: dist/${dts}`);
    }
    await bundleDeclarations(path);
    copyFileSync(path, join(repoRoot, 'dist', dmts));
  }
  // These new private async helpers have no public declaration surface:
  // entry declarations above are self-contained, and the highlight test
  // loader keeps its existing searchHighlight type. Do not publish orphan
  // declarations solely because tsc followed the dynamic runtime imports.
  for (const helper of [
    'hooks/deferredPicker',
    'hooks/useEmojiAutocomplete',
    'data-core/normalizeLoaderResult',
    // The shared picker, the dataset registry and the modules behind the
    // `/cdn` entry: the entry declarations above inline them, and nothing
    // the exports map reaches imports them. Each published file counts
    // against the package budget (npm run check:pack-size).
    'picker',
    'EmojiPickerReact',
    'data/unpackDataset',
    'data/imageSets',
    'data/nativeOnlyData',
    'data/defaultEmojiData',
    'data/registerDefaultEmojiData',
    'cdn/cdnEmojiData',
    'cdn/cdnDefaultEmojiData',
    'cdn/emojiDataLocales',
    'cdn/standaloneEmoji',
    'primitives/registerBundledEmojiDataLoader',
  ]) {
    rmSync(join(repoRoot, 'dist', `${helper}.d.ts`), { force: true });
  }
}

// React Server Components: the picker and primitives are client
// components, so their entry files carry "use client" (letting a Server
// Component render <EmojiPicker /> directly). Only entry files are marked:
// `emoji-picker-react/data` and shared chunks stay server-usable, e.g.
// searchEmojis() inside a Server Component or route handler.
function markClientEntries() {
  for (const file of [
    'dist/index.js',
    'dist/esm/index.mjs',
    'dist/primitives/index.js',
    'dist/esm/primitives/index.mjs',
    'dist/cdn/index.js',
    'dist/esm/cdn.mjs',
  ]) {
    const path = join(repoRoot, file);
    const content = readFileSync(path, 'utf8');
    if (!/^\s*['"]use client['"]/.test(content)) {
      writeFileSync(path, `"use client";\n${content}`);
    }
  }
}

async function main() {
  if (!existsSync(bin('esbuild'))) {
    throw new Error('esbuild not found; run npm install first.');
  }
  await buildEsm();
  await buildCjs('src/index.tsx', 'dist/index.js');
  await buildCjs('src/primitives/index.ts', 'dist/primitives/index.js');
  await buildCjs('src/data.ts', 'dist/data/index.js');
  await buildCjs('src/cdn.ts', 'dist/cdn/index.js');
  await buildCjs('src/availability.ts', 'dist/availability.js');
  await buildCjs('src/nativeOnly.ts', 'dist/nativeOnly.js');
  // require() instead of import(): CommonJS runners without ESM support
  // (Jest) cannot evaluate a dynamic import.
  await buildCjs('src/locales.ts', 'dist/locales/index.js', [
    '--supported:dynamic-import=false',
  ]);
  relativeDatasets('dist/esm/locales.mjs', 'mjs');
  relativeDatasets('dist/locales/index.js', 'js');
  markClientEntries();
  await buildDeclarations();
  console.log(
    'build complete: dist/esm (split ESM), CJS entries, declarations',
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
