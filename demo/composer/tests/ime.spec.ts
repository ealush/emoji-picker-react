// Chromium only: composition is driven over the DevTools Protocol.
import { expect, test } from '@playwright/test';

import { chat, forum, list, reply } from './script';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('IME composition does not open, accept or swallow keys', async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  for (const box of [chat(page), reply(page)]) {
    if (!(await box.isVisible())) await forum(page);
    await box.click();
    await box.pressSequentially(':');
    await cdp.send('Input.imeSetComposition', {
      text: 'hea',
      selectionStart: 3,
      selectionEnd: 3,
    });
    await expect(list(page)).toBeHidden();
    await cdp.send('Input.insertText', { text: 'heart' });
    await expect(list(page)).toBeVisible();
    await box.press('Escape');
  }
});
