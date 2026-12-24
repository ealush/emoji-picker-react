// The acceptance script, paced, with a still per step. The projects in
// playwright.walkthrough.config.ts give it its three screens.
import { test } from '@playwright/test';

import { acceptance, ORIGIN } from './script';

test('walkthrough', async ({ page, context }, info) => {
  const mode = info.project.name;
  await context.route(
    (url) => url.origin !== ORIGIN && url.protocol !== 'data:',
    (route) => route.abort(),
  );
  await page.goto('./');
  if (mode === '2-dark') await page.getByLabel('Theme').selectOption('dark');
  let number = 0;
  await acceptance(
    page,
    async (name) => {
      const file = `${String(++number).padStart(2, '0')}-${name.replace('light-', '')}`;
      await page.screenshot({
        path: `demo/composer/test-results/walkthrough/${mode}/${file}.png`,
      });
      await page.waitForTimeout(1400);
    },
    110,
  );
  // The chat keeps the newest message in view as it fills.
  const box = page.getByRole('textbox', { name: 'Message #launch-week' });
  await box.press('Enter');
  for (const text of [
    'Shipping the checklist today :heart red',
    'Docs are up',
    'QA signed off',
    'Release notes drafted',
    'Going live',
  ]) {
    await box.pressSequentially(text, { delay: 60 });
    // Enter first picks an open suggestion, then sends.
    if (text.includes(':')) await box.press('Enter');
    await box.press('Enter');
  }
  await page.waitForTimeout(1400);
  await page.screenshot({
    path: `demo/composer/test-results/walkthrough/${mode}/13-many-messages.png`,
  });
  await page.waitForTimeout(1400);
});
