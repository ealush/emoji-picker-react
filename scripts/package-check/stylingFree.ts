// "`emoji-picker-react/data` carries no React and no styling code", checked
// on the module graph: whatever the entry's bundle keeps must not come from
// the style sheets, their runtime, ShipStyles or React. Searching the output
// for a package name cannot see a relative import of the in-repo runtime.
import { join } from 'node:path';

import { buildSync } from 'esbuild';

const repoRoot = join(__dirname, '..', '..');

const FORBIDDEN =
  /(^|\/)(src\/Stylesheet\/|node_modules\/(shipstyles|react)\/)/;

/** Throws when the bundle of `source` (a module in src/) keeps such code. */
export function assertStylingFree(source: string): void {
  const { metafile } = buildSync({
    stdin: {
      contents: source,
      resolveDir: join(repoRoot, 'src'),
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    minify: true,
    write: false,
    metafile: true,
    absWorkingDir: repoRoot,
    logLevel: 'silent',
  });
  const kept = Object.values(metafile.outputs)
    .flatMap((output) => Object.entries(output.inputs))
    .filter(
      ([input, { bytesInOutput }]) => bytesInOutput && FORBIDDEN.test(input),
    )
    .map(([input]) => input);
  if (kept.length) {
    throw new Error(`data entry bundles styling code: ${kept.join(', ')}`);
  }
}
