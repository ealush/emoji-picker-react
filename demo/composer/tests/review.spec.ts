// One test per defect of the independent review.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { caret, chat, forum, list, reply } from './script';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

const sent = (page: Page, text: string) =>
  page.getByRole('listitem').filter({ hasText: text });
const send = async (page: Page, text: string) => {
  await chat(page).fill(text);
  await chat(page).press('Enter');
};

for (const [width, height] of [
  [1280, 720],
  [390, 844],
  [375, 667],
] as const) {
  test(`H1: ten messages at ${width}x${height} stay reachable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (let n = 1; n <= 10; n += 1) {
      await send(page, `message ${n}.`);
      await expect(sent(page, `message ${n}.`)).toBeInViewport({ ratio: 1 });
    }
    const messages = page.getByRole('list', { name: 'Messages' });
    // Mouse and touch scroll the list; the keyboard reaches its buttons.
    await expect(messages).toHaveCSS('overflow-y', 'auto');
    await page.getByRole('button', { name: "React to Maya's message" }).focus();
    await expect(sent(page, 'onboarding flow')).toBeInViewport();
  });
}

async function serious(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
}

for (const theme of ['light', 'dark']) {
  test(`H2: no serious or critical axe findings, ${theme}`, async ({
    page,
  }) => {
    await page.getByLabel('Theme').selectOption(theme);
    const found: Record<string, string[]> = {};
    const check = async (state: string) => {
      const issues = await serious(page);
      if (issues.length) found[state] = issues;
    };
    await check('load');
    await chat(page).pressSequentially(':face');
    await expect(list(page)).toBeVisible();
    await check('textarea list');
    await chat(page).press('Escape');
    await page.getByRole('button', { name: 'Add emoji to message' }).click();
    await expect(page.getByRole('dialog').getByRole('grid')).toBeVisible();
    await check('picker');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: "React to Maya's message" }).click();
    await check('reaction bar');
    await page.getByRole('button', { name: 'Show all Emojis' }).click();
    await check('expanded reaction');
    await page.keyboard.press('Escape');
    await forum(page);
    await reply(page).pressSequentially(':face');
    await expect(list(page)).toBeVisible();
    await check('tiptap list');
    expect(found).toEqual({});
  });
}

test('M1: typing after undo does not replace the restored query', async ({
  page,
}) => {
  const box = chat(page);
  await box.pressSequentially('hey :fire');
  await box.press('Enter');
  await box.press('Control+z');
  await expect(box).toHaveValue('hey :fire');
  await box.press('X');
  await expect(box).toHaveValue('hey :fireX');
});

test('M2: moving the caret into old text opens nothing', async ({ page }) => {
  const box = chat(page);
  await box.pressSequentially('see :fire');
  await box.press('Escape');
  await box.press('Shift+Enter');
  await box.pressSequentially('abc def g');
  await box.press('Shift+Enter');
  await box.pressSequentially('last line');
  for (let i = 0; i < 4; i += 1) {
    await box.press('ArrowUp');
    await expect(list(page)).toBeHidden();
  }
  expect(await caret(box)).toBeLessThan(9);

  await box.fill('');
  await box.pressSequentially('a :fire engine');
  await box.press('Escape');
  for (let i = 0; i < 9; i += 1) await box.press('ArrowLeft');
  await expect(list(page)).toBeHidden();
});

test('M2: the same in Tiptap', async ({ page }) => {
  await forum(page);
  const box = reply(page);
  await box.pressSequentially('a :fire engine');
  await page.waitForTimeout(150);
  for (let i = 0; i < 9; i += 1) await box.press('ArrowLeft');
  await page.waitForTimeout(150);
  await expect(list(page)).toBeHidden();
});

test('M3: no suggestions for inline code or code blocks', async ({ page }) => {
  await forum(page);
  const box = reply(page);
  await box.pressSequentially('run `:fire`');
  await expect(box.locator('code')).toHaveText(':fire');
  await expect(list(page)).toBeHidden();
  await box.press('Enter');
  await expect(box.locator('code')).toHaveText(':fire');
  await box.pressSequentially('```');
  await box.press('Enter');
  await box.pressSequentially(':fire');
  await expect(list(page)).toBeHidden();
});

for (const [width, height] of [
  [550, 400],
  [844, 390],
  [640, 360],
] as const) {
  test(`M4: picker and list fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const inside = async (selector: string) => {
      await expect(async () => {
        const box = (await page.locator(selector).boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
      }).toPass({ timeout: 2000 });
    };
    await chat(page).pressSequentially(':face');
    await inside('.suggestions');
    expect(
      await list(page).evaluate((n) => n.scrollHeight <= n.clientHeight + 1),
    ).toBe(true);
    await chat(page).press('Escape');
    await page.getByRole('button', { name: 'Add emoji to message' }).click();
    await inside('[role="dialog"]');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: "React to Maya's message" }).click();
    await page.getByRole('button', { name: 'Show all Emojis' }).click();
    await inside('[role="dialog"]');
  });
}

// Simulated: Safari's order is compositionend, then a keydown with 229.
test('M6: the Enter that ends a composition does not send', async ({
  page,
}) => {
  const box = chat(page);
  await box.fill('nihon');
  await box.dispatchEvent('compositionstart');
  await box.dispatchEvent('compositionend');
  await box.dispatchEvent('keydown', { key: 'Enter', keyCode: 229 });
  await expect(box).toHaveValue('nihon');
});

test('M7: line breaks survive sending', async ({ page }) => {
  await chat(page).pressSequentially('one');
  await chat(page).press('Shift+Enter');
  await chat(page).pressSequentially('two');
  await chat(page).press('Enter');
  const body = sent(page, 'one').locator('p[dir]');
  expect(await body.evaluate((n: HTMLElement) => n.innerText)).toBe('one\ntwo');
});

test('L1: the skin tone control keeps its shape', async ({ page }) => {
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  const tone = page
    .getByRole('dialog')
    .locator('[data-epr-part="skin-tone-button"]')
    .filter({ visible: true })
    .first();
  const box = (await tone.boundingBox())!;
  expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
});

test('L2: removing my only reaction keeps focus on the message', async ({
  page,
}) => {
  const react = page.getByRole('button', { name: "React to Maya's message" });
  await react.click();
  await page.getByRole('button', { name: 'rocket' }).click();
  await page.locator('.chip[data-unified="1f680"]').focus();
  await page.keyboard.press('Enter');
  await expect(react).toBeFocused();
});

test('L3: a reaction bar opened by keyboard takes focus', async ({ page }) => {
  await page.getByRole('button', { name: "React to Maya's message" }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'thumbs up', exact: true }),
  ).toBeFocused();
});

test('L4: tabbing out of an open picker closes it', async ({ page }) => {
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('the emoji grid is one Tab stop: arrows move in it, Tab leaves', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Add emoji to message' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('textbox')).toBeFocused();
  const grid = dialog.getByRole('grid');
  await expect(grid.locator('[tabindex="0"]')).toHaveCount(1);
  // Down to the category tabs, then into the grid.
  await page.keyboard.press('ArrowDown');
  await expect(
    dialog.locator('[data-epr-part="category-tab"]').first(),
  ).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const stop = grid.locator('[tabindex="0"]');
  await expect(stop).toBeFocused();
  const first = await stop.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expect(stop).toBeFocused();
  await expect(stop).not.toHaveAttribute('aria-label', first!);
  await page.keyboard.press('Tab');
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Send', exact: true }),
  ).toBeFocused();
});

test('L5: the chosen skin tone is remembered', async ({ page }) => {
  const open = () =>
    page.getByRole('button', { name: 'Add emoji to message' }).click();
  await open();
  const dialog = page.getByRole('dialog');
  await dialog
    .locator('[data-epr-part="skin-tone-button"]')
    .filter({ visible: true })
    .first()
    .click();
  await dialog.getByRole('button', { name: 'Skin tone DARK' }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await open();
  await dialog.getByRole('textbox').fill('waving hand');
  await expect(
    dialog.getByRole('gridcell', { name: 'waving hand' }),
  ).toContainText('👋🏿');
});

test('L8: scrolling a long message closes the stale list', async ({ page }) => {
  const box = chat(page);
  await box.fill('line\n'.repeat(30));
  await box.press('Control+End');
  await box.pressSequentially(':face');
  await expect(list(page)).toBeVisible();
  await box.evaluate((node) => (node.scrollTop = 0));
  await expect(list(page)).toBeHidden();
});

test('L9: tabs move with arrows and own their panel', async ({ page }) => {
  await page.getByRole('tab', { name: 'Chat' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Forum reply' })).toBeFocused();
  await expect(
    page.getByRole('tabpanel', { name: 'Forum reply' }),
  ).toBeVisible();
});

// The first suggestions are the picker's first results, in the same order.
for (const [language, query] of [
  ['en', 'heart'],
  ['en', 'heart red'],
  ['en', 'rocket'],
  ['he', 'לב'],
] as const) {
  test(`M5: suggestions and picker agree on "${query}"`, async ({ page }) => {
    await page.locator('header select').first().selectOption(language);
    await expect(page.locator('p.status')).toHaveText('');
    const box = page.locator('.composer textarea');
    await box.pressSequentially(`:${query}`);
    const options = page.locator('.suggestions [aria-hidden]');
    await expect(options.first()).toBeVisible();
    const suggested = await options.allTextContents();
    await box.press('Escape');
    await page.locator('.composer .tool').first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').fill(query);
    await expect(
      dialog.getByRole('rowgroup', { name: /Search results|תוצאות חיפוש/ }),
    ).toBeVisible();
    const cells = await dialog
      .getByRole('rowgroup', { name: /Search results|תוצאות חיפוש/ })
      .getByRole('gridcell')
      .allTextContents();
    const bare = (list: string[]) =>
      list.slice(0, 5).map((c) => c.replace(/\ufe0f/g, ''));
    expect(bare(suggested)).toEqual(bare(cells));
  });
}

test('L6: after Escape, Enter sends the text as typed', async ({ page }) => {
  const box = page.locator('.composer textarea').first();
  const suggestions = page.locator('.suggestions');
  await box.pressSequentially(':hea');
  await expect(suggestions).toBeVisible();
  await box.press('Escape');
  await box.pressSequentially('rt');
  await expect(suggestions).toBeHidden();
  await box.press('Enter');
  await expect(
    page.locator('.pane:not([hidden]) .message p').last(),
  ).toHaveText(':heart');
  // The next message's colon sits at the same offset and is a new one.
  await box.pressSequentially(':hea');
  await expect(suggestions).toBeVisible();
});

// Focus moved in the same task as the choice, before the popover's next
// frame, stays where the user put it.
test('focus: a chip taken right after reacting keeps focus', async ({
  page,
}) => {
  await page.getByRole('button', { name: "React to Maya's message" }).click();
  const rocket = page.getByRole('button', { name: 'rocket' });
  const chip = await page.locator('.chip').first().elementHandle();
  await rocket.evaluate((node: HTMLElement, other) => {
    node.click();
    (other as HTMLElement).focus();
  }, chip);
  await twoFrames(page);
  await expect(page.locator('.chip').first()).toBeFocused();
});

for (const surface of ['textarea', 'Tiptap']) {
  test(`focus: leaving the ${surface} picker is not undone`, async ({
    page,
  }) => {
    if (surface === 'Tiptap') {
      await page.getByRole('tab', { name: 'Forum reply' }).click();
    }
    await page.locator('.composer:visible .tool').click();
    const search = page.getByRole('dialog').getByRole('textbox');
    await expect(search).toBeFocused();
    const elsewhere = page.locator('header select').first();
    await search.evaluate(
      (node, other) => {
        node.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        (other as HTMLElement).focus();
      },
      await elsewhere.elementHandle(),
    );
    await expect(page.getByRole('dialog')).toBeHidden();
    await twoFrames(page);
    await expect(elsewhere).toBeFocused();
  });
}

function twoFrames(page: import('@playwright/test').Page) {
  return page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
}

// Undo past the latest insertion, to the one before it.
for (const surface of ['textarea', 'Tiptap']) {
  test(`N1: typing after deep undo keeps the query in ${surface}`, async ({
    page,
  }) => {
    if (surface === 'Tiptap') {
      await page.getByRole('tab', { name: 'Forum reply' }).click();
    }
    const box = page.locator('.composer:visible').getByRole('textbox');
    const value = () =>
      box.evaluate((n) => (n as HTMLTextAreaElement).value ?? n.textContent);
    await box.pressSequentially('a :fire');
    await box.press('Enter');
    await box.pressSequentially(' :rocket');
    await box.press('Enter');
    await expect.poll(value).toContain('🚀');
    for (let i = 0; i < 30 && !(await value())?.includes(':fire'); i++) {
      await box.press('ControlOrMeta+z');
    }
    await box.press('X');
    await expect.poll(value).toContain(':fireX');
  });
}

const DARK = '👍🏿';

for (const surface of ['textarea', 'Tiptap']) {
  test(`N2: the chosen tone is the same pick everywhere, ${surface}`, async ({
    page,
  }) => {
    if (surface === 'Tiptap') {
      await page.getByRole('tab', { name: 'Forum reply' }).click();
    }
    const composer = page.locator('.composer:visible');
    const box = composer.getByRole('textbox');
    const tool = composer.locator('.tool');
    const dialog = page.getByRole('dialog');

    await tool.click();
    await dialog.locator('[data-epr-part="skin-tone"] button').first().click();
    await dialog.getByRole('button', { name: /dark/i }).last().click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Autocomplete.
    await box.click();
    await box.pressSequentially(':thumbs up');
    await expect(page.locator('.suggestions:visible')).toContainText(DARK);
    await box.press('Enter');
    await expect
      .poll(() =>
        box.evaluate((n) => (n as HTMLTextAreaElement).value ?? n.textContent),
      )
      .toContain(DARK);

    // Recents, then picker search.
    await tool.click();
    await expect(dialog.getByRole('gridcell').first()).toContainText(DARK);
    await dialog.getByRole('textbox').fill('thumbs up');
    await expect(
      dialog.getByRole('gridcell', { name: 'thumbs up', exact: true }).first(),
    ).toContainText(DARK);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Reactions, in the thread beside this composer.
    const message = page.locator('.pane:not([hidden]) .message').first();
    await message.locator('[aria-haspopup]').click();
    await dialog
      .getByRole('button', { name: 'thumbs up', exact: true })
      .click();
    await expect(
      message.locator('.chip[data-unified="1f44d-1f3ff"]'),
    ).toBeVisible();
  });
}

test('L8: scrolling a long Tiptap reply closes the stale list', async ({
  page,
}) => {
  await page.getByRole('tab', { name: 'Forum reply' }).click();
  const box = page.locator('.composer:visible').getByRole('textbox');
  await box.click();
  for (let i = 0; i < 14; i++) await box.press('Shift+Enter');
  await box.pressSequentially(':hea');
  const list = page.locator('.suggestions:visible');
  await expect(list).toBeVisible();
  const moved = await box.evaluate((n) => {
    const before = n.scrollTop;
    n.scrollTop = 0;
    return before - n.scrollTop;
  });
  expect(moved).toBeGreaterThan(4);
  await expect(list).toHaveCount(0);
});

// Where the list opens must not depend on the direction of the text.
const BEFORE = {
  'Hebrew before': ['שלום ', ':אגודל'],
  'English before': ['hello ', ':hea'],
  mixed: ['hello שלום ', ':hea'],
  'first position': ['', ':אגודל'],
  'after a line break': ['שלום', '\n:אגודל'],
};

for (const width of [1100, 390]) {
  for (const surface of ['textarea', 'Tiptap']) {
    for (const [name, [before, query]] of Object.entries(BEFORE)) {
      test(`T1: the list is in view, ${name}, ${surface} at ${width}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.locator('header select').first().selectOption('he');
        await expect(page.locator('p.status')).toHaveText('');
        if (surface === 'Tiptap') {
          await page.getByRole('tab').nth(1).click();
        }
        const box = page.locator('.composer:visible').getByRole('textbox');
        await box.click();
        if (before) await box.pressSequentially(before);
        if (query!.startsWith('\n')) await box.press('Shift+Enter');
        await box.pressSequentially(query!.trim());
        const list = page.locator('.suggestions:visible');
        await expect(list).toBeVisible();
        const rect = (await list.boundingBox())!;
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y + rect.height).toBeLessThanOrEqual(800);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        // And next to the composer, not merely somewhere on screen.
        const composer = (await page
          .locator('.composer:visible')
          .boundingBox())!;
        expect(rect.y + rect.height).toBeGreaterThan(composer.y - 8);
      });
    }
  }
}

test('L6: a dismissal ends when the text is sent', async ({ page }) => {
  const box = page.locator('.composer textarea').first();
  const suggestions = page.locator('.suggestions:visible');
  await box.pressSequentially(':hea');
  await box.press('Escape');
  await box.press('Enter');
  // Colon and letters in one input event, as an input method sends them.
  await page.keyboard.insertText(':he');
  await expect(suggestions).toBeVisible();
});
