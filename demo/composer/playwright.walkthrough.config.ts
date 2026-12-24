// The acceptance script at a pace a person can follow, recorded in light,
// dark and phone width:
//   npx playwright test --config demo/composer/playwright.walkthrough.config.ts
import { defineConfig } from '@playwright/test';

import base from './playwright.config';

const at = (width: number, height: number) => ({
  viewport: { width, height },
  video: { mode: 'on' as const, size: { width, height } },
});

export default defineConfig(
  { ...base, projects: [] },
  {
    testIgnore: [],
    testMatch: 'walkthrough.spec.ts',
    outputDir: 'test-results/walkthrough/artifacts',
    timeout: 180000,
    projects: [
      { name: '1-light', use: at(1100, 800) },
      { name: '2-dark', use: at(1100, 800) },
      {
        name: '3-phone',
        use: { ...at(390, 780), hasTouch: true, isMobile: true },
      },
    ],
  },
);
