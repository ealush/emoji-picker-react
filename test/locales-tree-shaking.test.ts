// @vitest-environment node
import { join } from 'node:path';

import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';

// A /cdn app wants only the matcher: it must not make its bundler emit a
// chunk for every dataset.
describe('emoji-picker-react/locales', () => {
  it('leaves the dataset imports out of a bundle that only matches', async () => {
    const { outputFiles } = await build({
      stdin: {
        contents: `import { matchEmojiDataLocale } from './locales';
console.log(matchEmojiDataLocale('fr-CA'));`,
        resolveDir: join(__dirname, '..', 'src'),
        loader: 'ts',
      },
      bundle: true,
      write: false,
      format: 'esm',
      external: ['emoji-picker-react'],
    });
    expect(outputFiles[0].text).not.toContain('emojis-');
  });
});
