/**
 * The documented Tailwind v4 layer order, with preflight loaded: the reset
 * must not strip the picker, and utilities must still override it.
 */
import { expect, test } from '@playwright/test';

test('preflight leaves the picker styled and utilities still win', async ({
  page,
}) => {
  await page.goto(
    '/iframe.html?id=integrations-tailwind-preflight--preflight&viewMode=story',
  );
  const root = page.locator('#storybook-root aside');
  const search = root.locator('input');
  await expect(search).toBeVisible();
  // Preflight itself is loaded, or this proves nothing.
  expect(
    await page.evaluate(() => getComputedStyle(document.body).margin),
  ).toBe('0px');
  await expect(search).not.toHaveCSS('padding-left', '0px');
  await expect(search).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(search).not.toHaveCSS('border-radius', '0px');
  await expect(root).toHaveCSS('border-top-width', '1px');
  // The `rounded-none` utility beats the picker's own radius.
  await expect(root).toHaveCSS('border-radius', '0px');
});
