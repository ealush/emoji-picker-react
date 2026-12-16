import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  expectedIntegrity,
  moduleGraph,
  verifyUnpacked,
} from '../scripts/package-check/verifyReleaseArtifact';

const pin = (version: string) =>
  `fetch("https://cdn.jsdelivr.net/npm/emoji-picker-react@${version}/dist/data/emojis-en.json")`;

let root: string | undefined;
function pkg(files: Record<string, string>, version = '1.2.3') {
  const dir = mkdtempSync(join(tmpdir(), 'epr-artifact-test-'));
  root = dir;
  files['package.json'] = JSON.stringify({ version });
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

describe('release artifact check', () => {
  it('accepts pins reached from both /cdn entries through their imports', () => {
    const dir = pkg({
      'dist/cdn/index.js': `module.exports=${pin('1.2.3')}`,
      'dist/esm/cdn.mjs': 'import{a}from"./chunks/a.mjs";export{a};',
      'dist/esm/chunks/a.mjs': 'export const a=()=>import("./b.mjs");',
      'dist/esm/chunks/b.mjs': `export const b=()=>${pin('1.2.3')};`,
    });
    expect(moduleGraph(dir, 'dist/esm/cdn.mjs')).toEqual([
      'dist/esm/cdn.mjs',
      'dist/esm/chunks/a.mjs',
      'dist/esm/chunks/b.mjs',
    ]);
    expect(verifyUnpacked(dir)).toEqual({
      version: '1.2.3',
      pinned: expect.arrayContaining([
        'dist/cdn/index.js',
        'dist/esm/chunks/b.mjs',
      ]),
    });
  });

  it('rejects a pin the /cdn ESM entry does not reach', () => {
    const dir = pkg({
      'dist/cdn/index.js': `module.exports=${pin('1.2.3')}`,
      'dist/esm/cdn.mjs': 'export const a=1;',
      'dist/esm/unrelated.mjs': `export const b=()=>${pin('1.2.3')};`,
    });
    expect(() => verifyUnpacked(dir)).toThrow(
      'dist/esm/cdn.mjs reaches no pinned dataset URL',
    );
  });

  it('rejects a /cdn CommonJS entry without a pin', () => {
    const dir = pkg({
      'dist/cdn/index.js': 'module.exports=1',
      'dist/esm/cdn.mjs': `export const b=()=>${pin('1.2.3')};`,
    });
    expect(() => verifyUnpacked(dir)).toThrow(
      'dist/cdn/index.js reaches no pinned dataset URL',
    );
  });

  it('rejects a pin to another version anywhere in dist', () => {
    const dir = pkg({
      'dist/cdn/index.js': `module.exports=${pin('1.2.3')}`,
      'dist/esm/cdn.mjs': `export const b=()=>${pin('1.2.3')};`,
      'dist/esm/stale.mjs': `export const c=()=>${pin('1.2.2')};`,
    });
    expect(() => verifyUnpacked(dir)).toThrow(
      'version 1.2.3 pins dist/esm/stale.mjs -> 1.2.2',
    );
  });

  it('rejects an import of a missing file', () => {
    const dir = pkg({
      'dist/cdn/index.js': `module.exports=${pin('1.2.3')}`,
      'dist/esm/cdn.mjs': 'export*from"./chunks/gone.mjs";',
    });
    expect(() => verifyUnpacked(dir)).toThrow(
      'dist/esm/chunks/gone.mjs is imported but missing',
    );
  });

  it('requires npm integrity when it runs as the postpack hook', () => {
    expect(() =>
      expectedIntegrity({ npm_lifecycle_event: 'postpack' }, undefined),
    ).toThrow('npm provided no npm_package_integrity');
    expect(
      expectedIntegrity(
        { npm_lifecycle_event: 'postpack', npm_package_integrity: 'sha512-x' },
        undefined,
      ),
    ).toBe('sha512-x');
    expect(
      expectedIntegrity({ npm_lifecycle_event: 'postpack' }, 'file.tgz'),
    ).toBeUndefined();
    expect(expectedIntegrity({}, undefined)).toBeUndefined();
  });
});
