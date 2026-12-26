// The four findings of the accessibility review.
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4251/');
});

const composer = (page: Page) => page.locator('.composer:visible');
const box = (page: Page) => composer(page).getByRole('textbox');
const forum = (page: Page) => page.getByRole('tab').nth(1).click();

for (const surface of ['textarea', 'Tiptap']) {
  test(`at 400% zoom the ${surface} picker shows emoji and leaves the field`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    if (surface === 'Tiptap') await forum(page);
    await composer(page).locator('.tool').click();
    const dialog = page.getByRole('dialog');
    const grid = dialog.locator('[data-epr-part="viewport"]');
    const cell = dialog.getByRole('gridcell').first();
    await expect(cell).toBeVisible();
    // A whole row, inside the grid's own box and the window.
    await expect
      .poll(async () => {
        const a = (await grid.boundingBox())!;
        const b = (await cell.boundingBox())!;
        return (
          b.y >= a.y && b.y + b.height <= Math.min(a.y + a.height, 256) + 0.5
        );
      })
      .toBe(true);
    // Enough of the field stays uncovered to see and tap.
    // Not by role: the picker's search field is a textbox in there too.
    const field = composer(page).locator('textarea, [contenteditable="true"]');
    const reachable = await field.evaluate((node) => {
      const r = node.getBoundingClientRect();
      return [6, 24].every((dy) =>
        node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + dy)),
      );
    });
    expect(reachable).toBe(true);
  });

  for (const [language, one, many] of [
    ['en', '1 suggestion', '8 suggestions'],
    ['he', 'הצעה אחת', '8 הצעות'],
  ]) {
    test(`${surface} announces how many suggestions, ${language}`, async ({
      page,
    }) => {
      await page.locator('header select').first().selectOption(language!);
      await expect(page.locator('p.status')).toHaveText('');
      if (surface === 'Tiptap') await forum(page);
      // Present before the list opens, or nothing is announced.
      const count = composer(page).getByRole('status');
      await expect(count).toBeAttached();
      await expect(count).toHaveText('');
      await box(page).click();
      await box(page).pressSequentially(language === 'he' ? ':לב' : ':hea');
      await expect(count).toHaveText(many!);
      await box(page).press('Escape');
      await expect(count).toHaveText('');
      await box(page).pressSequentially(' :lgtm');
      await expect(count).toHaveText(one!);
    });
  }

  test(`team emoji have one name in the ${surface} list and picker`, async ({
    page,
  }) => {
    if (surface === 'Tiptap') await forum(page);
    for (const [id, name] of [
      ['shipit', 'ship it'],
      ['lgtm', 'looks good to me'],
      ['wip', 'work in progress'],
      ['ack', 'acknowledged'],
    ]) {
      await box(page).click();
      await box(page).pressSequentially(`:${id}`);
      await expect(
        page.getByRole('option', { name, exact: true }),
      ).toBeVisible();
      await box(page).press('Escape');
      await composer(page).locator('.tool').click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('textbox').fill(id!);
      await expect(
        dialog.getByRole('gridcell', { name, exact: true }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await box(page).press('Space');
    }
  });
}

test('a sent message lands in a log', async ({ page }) => {
  const log = page.getByRole('log');
  await expect(log).toBeVisible();
  await box(page).fill('all done');
  await box(page).press('Enter');
  await expect(log).toContainText('all done');
});
