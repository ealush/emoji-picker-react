import { defineConfig } from '@playwright/test';

const port = Number(process.env.MIGRATE_PORT ?? 4400);

export default defineConfig({
  testDir: '.',
  testMatch: 'fixtures.spec.ts',
  outputDir: '../../../test-results/migrate',
  workers: 1,
  reporter: 'list',
  projects: ['chromium', 'firefox', 'webkit'].map((browserName) => ({
    name: browserName,
    use: { browserName: browserName as 'chromium' | 'firefox' | 'webkit' },
  })),
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width: 900, height: 600 },
    video: 'on',
    screenshot: 'on',
  },
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    cwd: process.env.MIGRATE_APP,
    url: `http://127.0.0.1:${port}/`,
  },
});
