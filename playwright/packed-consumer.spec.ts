/**
 * Packed-consumer e2e (playwright.e2e.config.ts).
 *
 * Drives the published tarball as applications install it: a Vite ESM app
 * and a CommonJS require() bundle, served under a strict CSP. Each test
 * asserts selection end to end and that the page made no third-party
 * request and raised no CSP violation, so "offline, CSP-safe, no CDN" stays
 * a tested claim rather than a README sentence.
 */
import { expect, type Page, test } from '@playwright/test';

const ORIGIN = 'http://127.0.0.1:6030';

type Watch = { foreign: string[]; violations: string[]; requests: string[] };

async function watch(page: Page): Promise<Watch> {
  const seen: Watch = { foreign: [], violations: [], requests: [] };
  page.on('request', (request) => {
    const url = request.url();
    seen.requests.push(url);
    // Exact origin: a prefix check would accept http://127.0.0.1:60300.
    // data: URLs carry no origin; a blob: URL's origin is its creator's.
    const parsed = new URL(url);
    if (parsed.protocol !== 'data:' && parsed.origin !== ORIGIN) {
      seen.foreign.push(url);
    }
  });
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) {
      seen.violations.push(message.text());
    }
  });
  await page.exposeFunction('__eprCspViolation', (detail: string) => {
    seen.violations.push(detail);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (
        window as unknown as { __eprCspViolation: (detail: string) => void }
      ).__eprCspViolation;
      report(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return seen;
}

async function expectSelfContained(page: Page, seen: Watch) {
  // Let late image, font or chunk requests surface before judging.
  await page.waitForLoadState('networkidle');
  expect(seen.foreign, 'requests to third-party origins').toEqual([]);
  expect(seen.violations, 'CSP violations').toEqual([]);
}

async function pause(page: Page) {
  // Recordings only: hold a settled frame for viewers.
  if (process.env.E2E_SLOWMO) await page.waitForTimeout(600);
}

function exactly(glyph: string): string {
  return glyph.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The result cell rendering exactly `glyph`. Whole-text match: ZWJ
 * sequences contain their parts (🧑‍🚀 contains 🚀, ❤️‍🔥 contains ❤️).
 */
function cell(page: Page, glyph: string) {
  return page
    .getByRole('gridcell')
    .filter({ hasText: new RegExp(`^\\s*${exactly(glyph)}\\s*$`, 'u') })
    .first();
}

/** The selection log names exactly `glyph`, not a sequence containing it. */
async function expectSelected(page: Page, glyph: string) {
  await expect(page.getByTestId('selected')).toHaveText(
    new RegExp(`^${exactly(glyph)} U\\+`, 'u'),
  );
}

/** ArrowDown from search until an emoji cell holds focus, then Enter. */
async function selectFirstResultWithKeyboard(page: Page) {
  for (let step = 0; step < 4; step += 1) {
    await page.keyboard.press('ArrowDown');
    const onEmoji = await page.evaluate(
      () => document.activeElement?.getAttribute('data-epr-part') === 'emoji',
    );
    if (onEmoji) break;
  }
  const focused = page.locator(':focus');
  await expect(focused).toHaveAttribute('data-epr-part', 'emoji');
  const glyph = (await focused.innerText()).trim();
  await page.keyboard.press('Enter');
  return glyph;
}

test('batteries-included picker: search, click and keyboard selection', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/?scenario=default');
  await expect(page.getByTestId('artifact')).toContainText('Installed from');

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('pizza');
  await pause(page);
  await cell(page, '🍕').click();
  await expectSelected(page, '🍕');
  await pause(page);

  await search.fill('rocket');
  await search.focus();
  const glyph = await selectFirstResultWithKeyboard(page);
  expect(glyph).not.toBe('');
  await expectSelected(page, glyph);
  await pause(page);

  await expectSelfContained(page, seen);
});

test('locale dataset loads on demand and searches in German', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/?scenario=locale');

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('katze');
  await pause(page);
  await cell(page, '🐱').click();
  await expectSelected(page, '🐱');
  await pause(page);

  // The dataset arrives as its own chunk, not inside the entry bundle.
  expect(seen.requests.some((url) => /emojis-de[^/]*\.js$/.test(url))).toBe(
    true,
  );
  await expectSelfContained(page, seen);
});

test('optional props forwarded as undefined keep their defaults', async ({
  page,
}) => {
  const seen = await watch(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?scenario=undefined-props');
  await pause(page);

  // Default reactions render (an undefined `reactions` once emptied the
  // picker behind its error boundary).
  const reactions = page.locator('[data-epr-part="reaction"]');
  await expect(reactions.first()).toBeVisible();
  expect(await reactions.count()).toBeGreaterThan(0);
  await reactions.first().click();
  await expectSelected(page, '👍');
  await pause(page);

  // The full picker still opens and selects.
  await page.getByRole('button', { name: 'Show all Emojis' }).click();
  await page.getByLabel('Type to search for an emoji').fill('pizza');
  await pause(page);
  await cell(page, '🍕').click();
  await expectSelected(page, '🍕');
  await pause(page);

  expect(errors, 'page errors').toEqual([]);
  await expectSelfContained(page, seen);
});

test('skin tone menu options announce their tone', async ({ page }) => {
  const seen = await watch(page);
  await page.goto('/?scenario=tone-names');

  await page.getByLabel('Type to search for an emoji').fill('thumbs up');
  const thumbsUp = cell(page, '👍');
  await thumbsUp.focus();
  await page.keyboard.press(' ');
  const options = page.locator(
    '[data-epr-part="variation-picker"] [data-epr-part="emoji"]',
  );
  await expect(options).toHaveCount(6);
  await pause(page);

  // Every option has its own accessible name. Pointing at an option
  // focuses it, which is what the panel reports.
  const announced: string[] = [];
  for (const option of await options.all()) {
    await option.hover();
    await expect(page.getByTestId('focused-name')).toHaveText(
      (await option.getAttribute('aria-label')) as string,
    );
    // The browser's computed name, not only the attribute the panel echoes.
    await expect(option).toHaveAccessibleName(
      await page.getByTestId('focused-name').innerText(),
    );
    await pause(page);
    announced.push(await page.getByTestId('focused-name').innerText());
  }
  expect(announced).toEqual([
    'thumbs up, Skin tone NEUTRAL',
    'thumbs up, Skin tone LIGHT',
    'thumbs up, Skin tone MEDIUM_LIGHT',
    'thumbs up, Skin tone MEDIUM',
    'thumbs up, Skin tone MEDIUM_DARK',
    'thumbs up, Skin tone DARK',
  ]);

  await expectSelfContained(page, seen);
});

test('a selected skin tone applies to both people of a multi-person emoji', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/?scenario=dark-skin-tone');
  // Soft: a wrong tone still walks the whole flow, so a recording shows
  // every case.
  const selected = (glyph: string) =>
    expect
      .soft(page.getByTestId('selected'))
      .toHaveText(new RegExp(`^${exactly(glyph)} U\\+`, 'u'));
  const search = page.getByLabel('Type to search for an emoji');

  await search.fill('holding hands');
  await pause(page);
  await page
    .getByRole('gridcell', { name: 'people holding hands', exact: true })
    .click();
  await selected('🧑🏿‍🤝‍🧑🏿');
  await expect.soft(page.getByTestId('active-skin-tone')).toHaveText('1f3ff');
  await pause(page);

  await search.fill('kiss: woman, man');
  await pause(page);
  await page
    .getByRole('gridcell', { name: 'kiss: woman, man', exact: true })
    .click();
  await selected('👩🏿‍❤️‍💋‍👨🏿');
  await expect.soft(page.getByTestId('active-skin-tone')).toHaveText('1f3ff');
  await pause(page);

  // The tone menu offers one uniform option per tone.
  await search.fill('bunny ears');
  const bunnies = page.getByRole('gridcell', {
    name: 'men with bunny ears',
    exact: true,
  });
  await bunnies.focus();
  await page.keyboard.press(' ');
  const options = page.locator(
    '[data-epr-part="variation-picker"] [data-epr-part="emoji"]',
  );
  await expect(options).toHaveCount(6);
  for (const option of await options.all()) await option.hover();
  await pause(page);
  const unified = await options.evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute('data-epr-unified')),
  );
  expect
    .soft(unified.slice(1))
    .toEqual(
      ['1f3fb', '1f3fc', '1f3fd', '1f3fe', '1f3ff'].map(
        (tone) => `1f46f-${tone}-200d-2642-fe0f`,
      ),
    );

  await expectSelfContained(page, seen);
});

test('the skin tone menu works from the keyboard', async ({ page }) => {
  const seen = await watch(page);
  await page.goto('/?scenario=tone-keyboard');
  const focused = page.getByTestId('focused-name');
  const menu = page.locator('[data-epr-part="variation-picker"]');
  const press = async (key: string, name: string) => {
    await page.keyboard.press(key);
    await expect(focused).toHaveText(name);
    // The browser's computed name of the focused element, not the echo.
    await expect(page.locator(':focus')).toHaveAccessibleName(name);
    await pause(page);
  };

  // Keyboard only: from the search field down to the emoji.
  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('thumbs up');
  // Filtering is debounced: wait until the grid shows only the results,
  // or ArrowDown lands in the unfiltered list.
  await expect(
    page.getByRole('gridcell', { name: 'grinning face', exact: true }),
  ).toBeHidden();
  await expect(
    page.getByRole('gridcell', { name: 'thumbs up', exact: true }),
  ).toBeVisible();
  await search.focus();
  await press('ArrowDown', 'thumbs up');

  // Space opens the menu and focus moves into it; arrows walk the tones
  // and stop at the last one.
  await press(' ', 'thumbs up, Skin tone NEUTRAL');
  for (const tone of ['LIGHT', 'MEDIUM_LIGHT', 'MEDIUM', 'MEDIUM_DARK']) {
    await press('ArrowRight', `thumbs up, Skin tone ${tone}`);
  }
  await press('ArrowRight', 'thumbs up, Skin tone DARK');
  await press('ArrowRight', 'thumbs up, Skin tone DARK');
  await press('ArrowLeft', 'thumbs up, Skin tone MEDIUM_DARK');

  // Escape closes the menu and returns to the emoji that opened it.
  await press('Escape', 'thumbs up');
  await expect(menu).not.toBeVisible();

  // Enter on a tone selects it and returns focus to the emoji.
  await press(' ', 'thumbs up, Skin tone NEUTRAL');
  await press('ArrowRight', 'thumbs up, Skin tone LIGHT');
  await press('ArrowRight', 'thumbs up, Skin tone MEDIUM_LIGHT');
  await press('ArrowRight', 'thumbs up, Skin tone MEDIUM');
  await page.keyboard.press('Enter');
  await expectSelected(page, '👍🏽');
  await expect(menu).not.toBeVisible();
  await expect(focused).toHaveText('thumbs up');
  await pause(page);

  await expectSelfContained(page, seen);
});

test('search lists the best match first and Enter picks it', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/?scenario=ranked-search');
  const search = page.getByLabel('Type to search for an emoji');
  const results = page.getByRole('rowgroup', { name: 'Search results' });

  await search.fill('rocket');
  // One ranked list replaces the categories: 🚀 leads, the astronauts
  // (People, an earlier category) follow.
  await expect(results.getByRole('gridcell').first()).toHaveAccessibleName(
    'rocket',
  );
  await expect(
    page.getByRole('rowgroup', { name: 'Smileys & People' }),
  ).toBeHidden();
  await pause(page);
  await search.press('Enter');
  await expectSelected(page, '🚀');
  await pause(page);

  for (const [query, first] of [
    ['fire', 'fire'],
    ['joy', 'face with tears of joy'],
  ]) {
    await search.fill(query);
    await expect(results.getByRole('gridcell').first()).toHaveAccessibleName(
      first,
    );
    await pause(page);
  }

  await expectSelfContained(page, seen);
});

test('primitives composition selects through the shared engine', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/?scenario=primitives');

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('heart');
  await pause(page);
  await cell(page, '❤️').click();
  await expectSelected(page, '❤️');
  await pause(page);

  await expectSelfContained(page, seen);
});

test('CommonJS require() consumer renders a required locale', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/cjs.html');
  await expect(page.getByTestId('artifact')).toContainText('Installed from');

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('fusée');
  await pause(page);
  await cell(page, '🚀').click();
  await expectSelected(page, '🚀');
  await pause(page);

  await expectSelfContained(page, seen);
});

test('shadcn registry component installs with the README command and follows the app theme', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/shadcn/');
  await expect(page.getByTestId('artifact')).toContainText('Installed from');

  // The picker paints with the app's --popover token, not its own palette.
  const root = page.locator('[data-epr-part="root"]');
  const [actual, expected] = await root.evaluate((element) => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--popover)';
    document.body.append(probe);
    const colors = [
      getComputedStyle(element).backgroundColor,
      getComputedStyle(probe).backgroundColor,
    ];
    probe.remove();
    return colors;
  });
  expect(actual).toBe(expected);

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('sparkles');
  await pause(page);
  await cell(page, '✨').click();
  await expectSelected(page, '✨');
  await pause(page);

  await search.fill('party');
  await search.focus();
  const glyph = await selectFirstResultWithKeyboard(page);
  await expectSelected(page, glyph);
  await pause(page);

  await expectSelfContained(page, seen);
});

test('emoji-mart migration guide: adapter delivers the emoji-mart payload', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/guide/');

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('thumbs up');
  await pause(page);
  // defaultSkinTone="1f3fc" (emoji-mart `skin={3}`) applies to the grid.
  await cell(page, '👍🏼').click();
  await pause(page);

  const payload: unknown = JSON.parse(
    await page.getByTestId('emoji-mart-payload').innerText(),
  );
  expect(payload).toMatchObject({
    native: '👍🏼',
    unified: '1f44d-1f3fc',
    skin: 3,
  });
  expect(payload).toHaveProperty('name', expect.any(String));
  expect(payload).toHaveProperty(
    'keywords',
    expect.arrayContaining(['thumbs up']),
  );

  await expectSelfContained(page, seen);
});
