import { expect, type Locator, type Page } from '@playwright/test';

export const HEART = '2764-fe0f';
export const HEART_NAME = 'red heart';
export const ORIGIN = 'http://127.0.0.1:4251';

export const forum = (page: Page) =>
  page.getByRole('tab', { name: 'Forum reply' }).click();
export const chat = (page: Page) =>
  page.getByRole('textbox', { name: 'Message #launch-week' });
export const reply = (page: Page) =>
  page.getByRole('textbox', { name: 'Forum reply' });
export const list = (page: Page) =>
  page.getByRole('listbox', { name: /^(Emoji suggestions|הצעות אימוג׳י)$/ });
export const selected = (page: Page) =>
  list(page).locator('[aria-selected="true"]');
export const caret = (box: Locator) =>
  box.evaluate((node: HTMLTextAreaElement) => node.selectionStart);
/** A grid cell of the picker, by its accessible name. */
export const cell = (scope: Locator, name: string) =>
  scope.getByRole('gridcell', { name, exact: true }).first();
export const shot = (page: Page, name: string) =>
  page.screenshot({ path: `demo/composer/test-results/${name}.png` });

/** Text with the caret between "I " and " the team". */
export async function midSentence(box: Locator) {
  await box.click();
  await box.pressSequentially('I  the team');
  const offset = () =>
    box.evaluate((node) =>
      node instanceof HTMLTextAreaElement
        ? node.selectionStart
        : getSelection()!.anchorOffset,
    );
  // ProseMirror follows native caret moves a tick late and a script types
  // faster than that tick, so repeat the move until it has stuck.
  await expect(async () => {
    await box.press('Home');
    await box.press('ArrowRight');
    await box.press('ArrowRight');
    await box.page().waitForTimeout(150);
    expect(await offset()).toBe(2);
  }).toPass();
}

/**
 * The acceptance script. `step` marks each moment worth seeing: the tests
 * take a still, the walkthrough also pauses there.
 */
export async function acceptance(
  page: Page,
  step: (name: string) => Promise<unknown>,
  typingDelay = 0,
) {
  const box = chat(page);
  await midSentence(box);
  await step('mid-sentence');
  await box.pressSequentially(':heart red', { delay: typingDelay });
  await expect(selected(page)).toHaveAttribute('data-unified', HEART);
  await step('light-suggestions');

  const before = await caret(box);
  await box.press('ArrowDown');
  await box.press('ArrowDown');
  await box.press('ArrowUp');
  await box.press('ArrowUp');
  expect(await caret(box)).toBe(before);
  await step('arrows-caret-unmoved');
  await expect(box).toBeFocused();
  await box.press('Enter');
  await expect(list(page)).toBeHidden();
  await box.pressSequentially(' so much', { delay: typingDelay });
  await expect(box).toHaveValue('I ❤️ so much the team');
  await step('inserted-suffix-intact');

  // A team emoji.
  await box.press('End');
  await box.pressSequentially(' :shipi', { delay: typingDelay });
  await expect(selected(page)).toHaveAttribute('data-unified', 'shipit');
  await step('team-emoji');
  await box.press('Enter');
  await expect(box).toHaveValue('I ❤️ so much the team :shipit:');
  await box.press('Enter');
  const mine = page
    .getByRole('listitem')
    .filter({ hasText: 'so much the team' });
  await expect(mine.getByRole('img', { name: ':shipit:' })).toBeVisible();

  // React from the bar, then from the expanded picker.
  await step('sent');
  await mine.getByRole('button', { name: "React to You's message" }).click();
  await step('reaction-bar');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'thumbs up' }).click();
  await expect(mine.locator('.chip[data-unified="1f44d"]')).toBeVisible();
  await mine.getByRole('button', { name: "React to You's message" }).click();
  await dialog.getByRole('button', { name: 'Show all Emojis' }).click();
  await dialog.getByRole('textbox').fill('heart red');
  await expect(
    dialog.getByRole('rowgroup', { name: 'Search results' }),
  ).toBeVisible();
  await step('light-expanded-reaction');
  await cell(dialog, HEART_NAME).click();
  // The same unified from autocomplete (above) and reactions.
  await expect(mine.locator(`.chip[data-unified="${HEART}"]`)).toBeVisible();

  // Full picker, English.
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  await dialog.getByRole('textbox').fill('red heart');
  await cell(dialog, HEART_NAME).click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('❤️');

  // Hebrew: the same object answers autocomplete and the picker.
  await page.getByLabel('Language').selectOption('he');
  await expect(page.locator('p.status')).toHaveText('');
  const hebrew = page.getByRole('textbox', { name: 'הודעה ל־#launch-week' });
  await hebrew.fill('');
  await hebrew.pressSequentially('שלום :לב אדום', { delay: typingDelay });
  await expect(selected(page)).toHaveAttribute('data-unified', HEART);
  await step('light-hebrew-suggestions');
  await hebrew.press('Enter');
  await expect(hebrew).toHaveValue('שלום ❤️');
  await page.getByRole('button', { name: 'הוספת אימוג׳י להודעה' }).click();
  await dialog.getByRole('textbox', { name: 'חיפוש אימוג׳י' }).fill('מסיבה');
  await expect(
    dialog.getByRole('rowgroup', { name: 'תוצאות חיפוש' }),
  ).toBeVisible();
  await step('light-hebrew-picker');
  await dialog.getByRole('textbox').fill('לב אדום');
  await cell(dialog, 'לב אדום').click();
  await expect(hebrew).toHaveValue('שלום ❤️❤️');

  // Recents, including what was typed rather than clicked.
  await page.getByLabel('שפה').selectOption('en');
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  const recents = dialog.getByRole('rowgroup', { name: 'Recently Used' });
  await expect(cell(recents, 'ship it')).toBeVisible();
  await step('light-recents');
  await cell(recents, HEART_NAME).click();
  await expect(box).toHaveValue('שלום ❤️❤️❤️');
  await step('picked-from-recents');

  // Proof that the page cannot reach another origin at all.
  const blocked = await page.evaluate(async () => {
    const violation = new Promise<string>((resolve) =>
      document.addEventListener(
        'securitypolicyviolation',
        (e) => resolve(e.violatedDirective),
        { once: true },
      ),
    );
    const failed = await fetch(
      'https://cdn.jsdelivr.net/npm/emoji-picker-react/',
    ).then(
      () => false,
      () => true,
    );
    return { failed, directive: await violation };
  });
  expect(blocked).toEqual({ failed: true, directive: 'connect-src' });
}
