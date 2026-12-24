import { defineConfig } from '@playwright/test';

// Every test is recorded. Run from the repository root: npm run test:composer
const size = { width: 1100, height: 800 };

// BROWSERS=firefox,webkit narrows the engines (default: all three). `webkit`
// is WebKit on Linux, not Safari. ime.spec.ts drives composition over the
// Chrome DevTools Protocol, which only Chromium has.
const chromiumOnly = ['walkthrough.spec.ts', 'ime.spec.ts', 'trigger.spec.ts'];
const engines = ['chromium', 'firefox', 'webkit'] as const;
const wanted = (process.env.BROWSERS ?? engines.join(','))
  .split(',')
  .map((name) => name.trim());
const unknown = wanted.filter((name) => !engines.some((e) => e === name));
if (unknown.length) {
  throw new Error(`BROWSERS: unknown "${unknown}". Use ${engines.join(', ')}.`);
}
const projects = engines
  .filter((name) => wanted.includes(name))
  .map((name) => ({
    name,
    ...(name !== 'chromium' && { testIgnore: chromiumOnly }),
    use: { browserName: name },
  }));

export default defineConfig({
  testDir: 'tests',
  testIgnore: ['walkthrough.spec.ts'],
  outputDir: 'test-results/artifacts',
  timeout: 60000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4251/',
    viewport: size,
    video: { mode: 'on', size },
    trace: 'retain-on-failure',
    launchOptions: { slowMo: Number(process.env.E2E_SLOWMO ?? 0) },
  },
  projects,
  webServer: {
    command: 'npm run preview -- --port 4251 --bypass-lock',
    url: 'http://127.0.0.1:4251/',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
