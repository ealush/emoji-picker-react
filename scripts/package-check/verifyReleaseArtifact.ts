import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

import { packEntry } from '../packOutput';

// The `/cdn` entry fetches its dataset from a URL pinned to the package
// version at build time. semantic-release writes the release version after
// CI has built, so the published files are right only if the build runs
// again while npm packs the release. This proves it for the tarball itself,
// before anything is uploaded:
//
// - As `postpack` it runs inside every `npm pack` and `npm publish` of the
//   package directory (semantic-release publishes the directory), after npm
//   has built the tarball and before `npm publish` uploads it (a failure
//   aborts the publish). Publishing an existing tarball runs no lifecycle
//   scripts, so run this by hand on that file first (below). It packs the same tree again without
//   scripts and requires the result to have the integrity npm reported for
//   its own tarball (npm_package_integrity): byte for byte the artifact npm
//   is about to publish.
// - It then unpacks that tarball and requires every pinned dataset URL in
//   its JavaScript to name the tarball's own version, and the CDN entry to
//   contain one in both formats.
//
// Run by hand against a tarball: tsx scripts/package-check/verifyReleaseArtifact.ts <file.tgz>

const PINNED =
  /cdn\.jsdelivr\.net\/npm\/emoji-picker-react@([^/"'`]+)\/dist\/data\//g;

class ArtifactError extends Error {}

function fail(message: string): never {
  throw new ArtifactError(message);
}

function run(command: string, args: string[], cwd: string): string {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    fail(`${command} ${args.join(' ')}\n${result.stderr}`);
  }
  return result.stdout;
}

function* files(directory: string): Generator<string> {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

const packageRoot = join(__dirname, '..', '..');
const scratch = mkdtempSync(join(tmpdir(), 'epr-release-artifact-'));

try {
  let tarball = process.argv[2];
  const expectedIntegrity = process.env.npm_package_integrity;

  if (!tarball) {
    const packed = packEntry(
      JSON.parse(
        run(
          'npm',
          // --dry-run=false: under `npm publish --dry-run` the setting is
          // inherited, and a dry pack writes no tarball to inspect.
          [
            'pack',
            '--ignore-scripts',
            '--dry-run=false',
            '--json',
            '--pack-destination',
            scratch,
          ],
          packageRoot,
        ),
      ),
    ) as { filename?: unknown; integrity?: unknown } | undefined;
    if (typeof packed?.filename !== 'string') {
      fail('npm pack --json named no tarball');
    }
    tarball = join(scratch, packed.filename);
    if (expectedIntegrity && packed.integrity !== expectedIntegrity) {
      fail(
        `repacked ${packed.integrity}, but npm is publishing ${expectedIntegrity}`,
      );
    }
  }

  run('tar', ['-xzf', tarball, '-C', scratch], packageRoot);
  const root = join(scratch, 'package');
  const { version } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  ) as { version: string };

  const found = new Map<string, string[]>();
  for (const path of files(join(root, 'dist'))) {
    if (!/\.(c?js|mjs)$/.test(path)) continue;
    for (const match of readFileSync(path, 'utf8').matchAll(PINNED)) {
      const file = relative(root, path);
      found.set(file, [...(found.get(file) ?? []), match[1]]);
    }
  }

  const wrong = [...found].filter(([, versions]) =>
    versions.some((pinned) => pinned !== version),
  );
  if (wrong.length > 0) {
    fail(
      `version ${version} pins ${wrong
        .map(([file, versions]) => `${file} -> ${versions.join(', ')}`)
        .join('; ')}`,
    );
  }
  if (!found.has('dist/cdn/index.js')) {
    fail('dist/cdn/index.js has no pinned dataset URL');
  }
  if (![...found.keys()].some((file) => file.startsWith('dist/esm/'))) {
    fail('dist/esm has no pinned dataset URL');
  }

  console.log(
    `ok: release artifact ${version}${expectedIntegrity && !process.argv[2] ? ' (integrity matches npm)' : ''}: ` +
      `${[...found.keys()].join(', ')} pin @${version}`,
  );
} catch (error) {
  if (!(error instanceof ArtifactError)) throw error;
  console.error(`release artifact check failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
