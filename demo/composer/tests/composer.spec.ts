import { expect, test, type Page } from '@playwright/test';

import {
  acceptance,
  caret,
  cell,
  chat,
  forum,
  HEART,
  HEART_NAME,
  list,
  midSentence,
  ORIGIN,
  reply,
  selected,
  shot,
} from './script';

// Anything off-origin is aborted and remembered, in every test.
let outside: string[] = [];
let errors: string[] = [];
test.beforeEach(async ({ page, context }) => {
  outside = [];
  errors = [];
  await context.route(
    (url) => url.origin !== ORIGIN && url.protocol !== 'data:',
    (route) => {
      outside.push(route.request().url());
      return route.abort();
    },
  );
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('./');
});
test.afterEach(() => {
  expect(outside).toEqual([]);
});

test('acceptance: type, choose, react, search in two languages, recents', async ({
  page,
}) => {
  await acceptance(page, (name) => shot(page, name));
  // The script ends by provoking one blocked request; nothing else may log.
  expect(errors.filter((line) => !line.includes('cdn.jsdelivr.net'))).toEqual(
    [],
  );
});

test('Escape keeps the text and dismisses until a new colon is typed', async ({
  page,
}) => {
  for (const box of [chat(page), reply(page)]) {
    if (!(await box.isVisible())) await forum(page);
    await box.click();
    await box.pressSequentially('hi :hear');
    await expect(list(page)).toBeVisible();
    await box.press('Escape');
    await expect(list(page)).toBeHidden();
    await expect(box).toBeFocused();
    await expect(box)
      .toHaveText('hi :hear')
      .catch(() => expect(box).toHaveValue('hi :hear'));
    await box.press('ArrowLeft');
    await box.press('ArrowRight');
    await expect(list(page)).toBeHidden();
    await box.press('t');
    await expect(list(page)).toBeHidden();
    await box.pressSequentially(' :hear');
    await expect(list(page)).toBeVisible();
    await box.press('Escape');
  }
});

test('emails, URLs, times and escaped colons do not trigger', async ({
  page,
}) => {
  for (const box of [chat(page), reply(page)]) {
    if (!(await box.isVisible())) await forum(page);
    await box.click();
    await box.pressSequentially(
      'mail me@x.com: see https://smile at 10:30 or \\:smile :) :D',
    );
    await expect(list(page)).toBeHidden();
  }
});

test('the best name leads', async ({ page }) => {
  await chat(page).pressSequentially(':party');
  await expect(selected(page)).toContainText('party popper');
  await chat(page).fill('');
  await chat(page).pressSequentially(':face with');
  await expect(list(page).getByRole('option')).not.toHaveCount(0);
});

test('a spaced query ends when nothing matches', async ({ page }) => {
  await chat(page).pressSequentially(':heart');
  await expect(list(page)).toBeVisible();
  await chat(page).pressSequentially(' zzz');
  await expect(list(page)).toBeHidden();
  await chat(page).press('Enter');
  await expect(
    page.getByRole('listitem').filter({ hasText: ':heart zzz' }),
  ).toBeVisible();
});

test('outside a suggestion the editors behave as usual', async ({ page }) => {
  const box = chat(page);
  await box.click();
  await box.pressSequentially('one');
  await box.press('Shift+Enter');
  await box.pressSequentially('two :heart red');
  await box.press('Enter');
  await expect(box).toHaveValue('one\ntwo ❤️');
  await box.press('ArrowUp');
  expect(await caret(box)).toBeLessThanOrEqual(3);
  await box.press('Control+z');
  await expect(box).toHaveValue('one\ntwo :heart red');

  const rich = reply(page);
  await forum(page);
  await rich.click();
  await rich.pressSequentially('first');
  await rich.press('Enter');
  await rich.press('Control+b');
  await rich.pressSequentially('bold :party');
  await expect(list(page)).toBeVisible();
  await rich.press('Enter');
  await expect(rich.locator('p')).toHaveCount(2);
  await expect(rich.locator('strong')).toContainText('bold');
  await rich.press('Control+z');
  await expect(rich).toContainText(':party');
});

test('Tiptap: caret, arrows, Enter and the suffix', async ({ page }) => {
  await forum(page);
  const box = reply(page);
  await midSentence(box);
  await box.pressSequentially(':heart red');
  await expect(selected(page)).toHaveAttribute('data-unified', HEART);
  await expect(box).toHaveAttribute(
    'aria-activedescendant',
    /tiptap-suggestions-0/,
  );
  const where = () => page.evaluate(() => getSelection()!.anchorOffset);
  const before = await where();
  await box.press('ArrowDown');
  await box.press('ArrowUp');
  expect(await where()).toBe(before);
  await box.press('Enter');
  await box.pressSequentially(' so much');
  await expect(box).toHaveText('I ❤️ so much the team');
});

test('Enter that commits a composition is left to the IME', async ({
  page,
}) => {
  const box = chat(page);
  await box.pressSequentially(':heart');
  await expect(list(page)).toBeVisible();
  await box.dispatchEvent('keydown', {
    key: 'Enter',
    isComposing: true,
    keyCode: 229,
  });
  await expect(box).toHaveValue(':heart');
  await expect(list(page)).toBeVisible();
});

test('pointer: clicking a suggestion keeps focus in the editor', async ({
  page,
}) => {
  for (const [box, expected] of [
    [chat(page), '❤️!'],
    [reply(page), '❤️!'],
  ] as const) {
    if (!(await box.isVisible())) await forum(page);
    await box.click();
    await box.pressSequentially(':heart red');
    await list(page).locator(`[data-unified="${HEART}"]`).click();
    await expect(box).toBeFocused();
    await box.press('!');
    await expect
      .poll(() =>
        box.evaluate((n) => (n as HTMLTextAreaElement).value ?? n.textContent),
      )
      .toBe(expected);
  }
});

test('focus returns to the editor, caret intact, when a picker closes', async ({
  page,
}) => {
  const box = chat(page);
  await midSentence(box);
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(box).toBeFocused();
  expect(await caret(box)).toBe(2);
  const react = page.getByRole('button', { name: "React to Maya's message" });
  await react.click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'thumbs up' })
    .focus();
  await page.keyboard.press('Escape');
  await expect(react).toBeFocused();
});

test('a Hebrew dataset that arrives late changes nothing', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/emojis-he.json', async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await page.getByLabel('Language').selectOption('he');
  await expect(page.locator('p.status')).toHaveText('טוען את מאגר העברית…');
  await page.getByLabel('שפה').selectOption('en');
  release();
  await chat(page).pressSequentially(':heart red');
  await expect(selected(page)).toContainText('red heart');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('a Hebrew dataset that fails says so and keeps English working', async ({
  page,
}) => {
  await page.route('**/emojis-he.json', (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.getByLabel('Language').selectOption('he');
  await expect(page.locator('p.status')).toContainText('נכשלה');
  await page
    .getByRole('textbox', { name: 'הודעה ל־#launch-week' })
    .pressSequentially(':heart red');
  await expect(selected(page)).toHaveAttribute('data-unified', HEART);
});

test('dark theme', async ({ page }) => {
  await page.getByLabel('Theme').selectOption('dark');
  await chat(page).pressSequentially('nice :party');
  await expect(list(page)).toBeVisible();
  await shot(page, 'dark-suggestions');
  await chat(page).press('Escape');
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeVisible();
  await shot(page, 'dark-picker');
});

test('one focus ring, on the composer card', async ({ page }) => {
  await chat(page).click();
  await expect(chat(page)).toHaveCSS('outline-style', 'none');
  const card = page.locator('.composer').first();
  await expect(card).not.toHaveCSS('box-shadow', 'none');
});

test('the picker wears the app theme, light and dark', async ({ page }) => {
  for (const [theme, card] of [
    ['light', 'rgb(255, 255, 255)'],
    ['dark', 'rgb(28, 28, 31)'],
  ] as const) {
    await page.getByLabel('Theme').selectOption(theme);
    await page.getByRole('button', { name: 'Add emoji to message' }).click();
    const picker = page.getByRole('dialog').locator('.picker');
    await expect(picker).toHaveCSS('background-color', card);
    await expect(picker).toHaveCSS('border-radius', '12px');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  }
});

test('Hebrew: translated, mirrored, popovers on screen and off the header', async ({
  page,
}) => {
  await page.getByLabel('Language').selectOption('he');
  await expect(page.locator('p.status')).toHaveText('');
  for (const name of ['שליחה', 'שפה', 'ערכת נושא', 'צ׳אט']) {
    await expect(page.getByText(name).first()).toBeVisible();
  }
  const header = (await page.locator('header').boundingBox())!;
  const openers = [
    page.getByRole('button', { name: 'הוספת אימוג׳י להודעה' }),
    page.getByRole('button', { name: 'הוספת תגובה להודעה של Maya' }),
  ];
  for (const opener of openers) {
    await opener.click();
    const dialog = page.getByRole('dialog');
    const expand = dialog.getByRole('button', { name: 'כל האימוג׳י' });
    if (await expand.isVisible()) await expand.click();
    await expect(dialog.getByRole('grid')).toBeVisible();
    await expect(dialog.locator('.picker')).toHaveAttribute('dir', 'rtl');
    await expect(async () => {
      const box = (await dialog.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
      expect(box.y + box.height).toBeLessThanOrEqual(800);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(1100);
    }).toPass();
    await page.keyboard.press('Escape');
  }
  // Mirrored: the avatar sits to the right of the message.
  const message = page.getByRole('listitem').filter({ hasText: 'onboarding' });
  const avatar = (await message.locator('.avatar').boundingBox())!;
  const body = (await message.getByText('onboarding').boundingBox())!;
  expect(avatar.x).toBeGreaterThan(body.x);
});

test('reactions already there can be added to and taken back', async ({
  page,
}) => {
  const chip = page.locator('.chip[data-unified="1f389"]');
  await expect(chip).toHaveText('🎉3');
  await chip.click();
  await expect(chip).toHaveText('🎉4');
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await chip.click();
  await expect(chip).toHaveText('🎉3');
});

test('Escape still holds after the caret goes Home and back', async ({
  page,
}) => {
  for (const box of [chat(page), reply(page)]) {
    if (!(await box.isVisible())) await forum(page);
    await box.click();
    await box.press('ControlOrMeta+a');
    await box.pressSequentially(':he');
    await expect(list(page)).toBeVisible();
    await box.press('Escape');
    await box.press('Home');
    await box.press('End');
    await box.pressSequentially('a');
    await expect(list(page)).toBeHidden();
    // Emptying the box ends the dismissal.
    await box.press('ControlOrMeta+a');
    await box.press('Backspace');
    await box.pressSequentially(':he');
    await expect(list(page)).toBeVisible();
  }
});

test('only a whole :name: becomes the team image', async ({ page }) => {
  await chat(page).pressSequentially(':shipit!');
  await chat(page).press('Escape');
  await chat(page).press('Enter');
  const sent = page.getByRole('listitem').last().locator('p[dir="auto"]');
  await expect(sent).toHaveText(':shipit!');
  await expect(sent.locator('img')).toHaveCount(0);
});

const reactToMaya = (page: Page) =>
  page.getByRole('button', { name: "React to Maya's message" });

test('a picker opened wide becomes a full sheet when narrowed', async ({
  page,
}) => {
  await reactToMaya(page).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 390, height: 780 });
  await expect(async () => {
    const box = (await dialog.boundingBox())!;
    expect(Math.round(box.x)).toBe(0);
    expect(Math.round(box.width)).toBe(390);
    expect(Math.round(box.y + box.height)).toBe(780);
  }).toPass({ timeout: 5000 });
});

test('the reaction picker follows its button when the messages scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 500 });
  const trigger = reactToMaya(page);
  await trigger.click();
  const dialog = page.getByRole('dialog');
  // The offset between them, which holds wherever the button goes.
  const gap = async () => {
    const [a, b] = [await trigger.boundingBox(), await dialog.boundingBox()];
    return Math.round(a!.y - b!.y);
  };
  await expect(dialog).toBeVisible();
  const before = await gap();
  const from = (await trigger.boundingBox())!.y;
  await page.locator('.messages:visible').evaluate((list) => {
    list.scrollTop += list.scrollTop > 30 ? -30 : 30;
  });
  expect((await trigger.boundingBox())!.y).not.toBe(from);
  await expect.poll(gap).toBe(before);
});

test('recents survive a reload', async ({ page }) => {
  await chat(page).pressSequentially(':heart red');
  await chat(page).press('Enter');
  await page.reload();
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  const recents = page
    .getByRole('dialog')
    .getByRole('rowgroup', { name: 'Recently Used' });
  await expect(cell(recents, HEART_NAME)).toBeVisible();
});

test.describe('phone width, simulated touch', () => {
  test.use({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    // Firefox has no mobile emulation: it gets the narrow touch window only.
    isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
  });

  test('tap a suggestion, react, and pick from the sheet', async ({
    page,
    browserName,
  }) => {
    const box = chat(page);
    await box.tap();
    await box.pressSequentially('yes :heart red');
    await list(page).locator(`[data-unified="${HEART}"]`).tap();
    await expect(box).toHaveValue('yes ❤️');
    await expect(box).toBeFocused();
    await page.getByRole('button', { name: "React to Maya's message" }).tap();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'party popper' })
      .tap();
    const maya = page.getByRole('listitem').filter({ hasText: 'onboarding' });
    const party = maya.locator('.chip[data-unified="1f389"]');
    await expect(party).toHaveText('🎉4');
    await expect(party).toHaveAttribute('aria-pressed', 'true');
    // Expanded, the sheet leaves the message being reacted to in view.
    const jonah = page.getByRole('listitem').filter({ hasText: 'friendlier' });
    await jonah.getByRole('button', { name: /React to Jonah/ }).tap();
    await page.getByRole('button', { name: 'Show all Emojis' }).tap();
    await expect(async () => {
      const sheet = (await page.getByRole('dialog').boundingBox())!;
      const target = (await jonah.getByText('friendlier').boundingBox())!;
      expect(target.y + target.height).toBeLessThanOrEqual(sheet.y);
    }).toPass();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.getByRole('button', { name: 'Add emoji to message' }).tap();
    // The sheet leaves the message being written in view.
    await expect(async () => {
      const sheet = (await page.getByRole('dialog').boundingBox())!;
      const writing = (await box.boundingBox())!;
      expect(writing.y + writing.height).toBeLessThanOrEqual(sheet.y);
    }).toPass();
    // Firefox has no such property.
    if (browserName !== 'firefox') {
      await expect(page.locator('body')).toHaveCSS(
        '-webkit-tap-highlight-color',
        'rgba(0, 0, 0, 0)',
      );
    }
    await shot(page, 'phone-picker');
    await cell(page.getByRole('dialog'), 'grinning face').tap();
    await expect(box).toHaveValue('yes ❤️😀');
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBeLessThanOrEqual(390);
  });
});
