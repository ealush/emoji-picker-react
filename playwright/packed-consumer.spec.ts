/**
 * Packed-consumer e2e (playwright.e2e.config.ts).
 *
 * Drives the published tarball as applications install it: a Vite ESM app
 * and a CommonJS require() bundle, served under a strict CSP. Each test
 * asserts selection end to end and that the page made no third-party
 * request and raised no CSP violation, so "offline, CSP-safe, no CDN" stays
 * a tested claim rather than a README sentence.
 */
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import { e2eConsumerDir } from '../scripts/e2e-consumer/paths';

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

  // The dataset translates the interface too.
  const search = page.getByLabel('Tippen, um nach einem Emoji zu suchen');
  await expect(search).toHaveAttribute('placeholder', 'Suchen');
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
    'thumbs up, Skin tone neutral',
    'thumbs up, Skin tone light',
    'thumbs up, Skin tone medium-light',
    'thumbs up, Skin tone medium',
    'thumbs up, Skin tone medium-dark',
    'thumbs up, Skin tone dark',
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
  await press(' ', 'thumbs up, Skin tone neutral');
  for (const tone of ['light', 'medium-light', 'medium', 'medium-dark']) {
    await press('ArrowRight', `thumbs up, Skin tone ${tone}`);
  }
  await press('ArrowRight', 'thumbs up, Skin tone dark');
  await press('ArrowRight', 'thumbs up, Skin tone dark');
  await press('ArrowLeft', 'thumbs up, Skin tone medium-dark');

  // Escape closes the menu and returns to the emoji that opened it.
  await press('Escape', 'thumbs up');
  await expect(menu).not.toBeVisible();

  // Enter on a tone selects it and returns focus to the emoji.
  await press(' ', 'thumbs up, Skin tone neutral');
  await press('ArrowRight', 'thumbs up, Skin tone light');
  await press('ArrowRight', 'thumbs up, Skin tone medium-light');
  await press('ArrowRight', 'thumbs up, Skin tone medium');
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

test.describe('browser locale', () => {
  test.use({ locale: 'ja-JP' });

  test('emojiDataForLocale() loads only the browser language and translates the picker', async ({
    page,
  }) => {
    const seen = await watch(page);
    await page.goto('/?scenario=browser-locale');

    const search = page.getByLabel('入力して絵文字を検索');
    await expect(search).toHaveAttribute('placeholder', '検索');
    await expect(
      page.getByRole('tablist', { name: 'カテゴリナビゲーション' }),
    ).toBeVisible();
    await search.fill('猫');
    await pause(page);
    await cell(page, '🐱').click();
    await expectSelected(page, '🐱');
    await pause(page);

    // One dataset chunk, the Japanese one: the other 27 stay unloaded.
    const datasets = seen.requests.filter((url) =>
      /emojis-[a-z-]+[^/]*\.js$/.test(new URL(url).pathname),
    );
    expect(datasets).toHaveLength(1);
    expect(datasets[0]).toMatch(/emojis-ja[^/]*\.js$/);
    await expectSelfContained(page, seen);
  });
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

// The CDN entry's dataset request, answered from the installed tarball's
// own locale module: deterministic and offline, and it proves which URL the CDN entry asks for.
function installedDataset(): string {
  return join(
    e2eConsumerDir(),
    'node_modules/emoji-picker-react/dist/data/emojis-en.mjs',
  );
}

async function installedVersion(page: Page): Promise<string> {
  const response = await page.request.get('/e2e-manifest.json');
  return ((await response.json()) as { version: string }).version;
}

test('CDN entry fetches the installed version of its dataset from jsDelivr', async ({
  page,
}) => {
  const seen = await watch(page);
  const version = await installedVersion(page);
  const url = `https://cdn.jsdelivr.net/npm/emoji-picker-react@${version}/dist/data/emojis-en.mjs`;
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('https://cdn.jsdelivr.net/**', async (route) => {
    await held;
    await route.fulfill({
      path: installedDataset(),
      contentType: 'application/json',
    });
  });

  await page.goto('/cdn.html?scenario=cdn');
  await expect(page.locator('[data-epr-part="loading"]')).toBeVisible();
  await pause(page);
  release();

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('rocket');
  await pause(page);
  await cell(page, '🚀').click();
  await expectSelected(page, '🚀');
  await pause(page);

  await page.waitForLoadState('networkidle');
  expect(seen.foreign, 'the one third-party request').toEqual([url]);
  expect(seen.violations, 'CSP violations').toEqual([]);
  // The page's own JavaScript carries no dataset.
  const scripts = seen.requests.filter((request) => request.endsWith('.js'));
  for (const script of scripts) {
    const body = await (await page.request.get(script)).text();
    expect(body, script).not.toContain('grinning face with big eyes');
  }
});

test('CDN entry recovers from a failed dataset request', async ({ page }) => {
  const seen = await watch(page);
  let attempts = 0;
  await page.route('https://cdn.jsdelivr.net/**', async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 503, body: 'unavailable' });
      return;
    }
    await route.fulfill({
      path: installedDataset(),
      contentType: 'application/json',
    });
  });

  await page.goto('/cdn.html?scenario=cdn');
  const error = page.locator('[data-epr-part="load-error"]');
  await expect(error).toBeVisible();
  // The default appearance styles the error like Loading: centered and
  // padded, with a bordered retry button (not the browser default).
  const look = await error.evaluate((box) => {
    const button = box.querySelector('button')!;
    const style = getComputedStyle(box);
    const buttonStyle = getComputedStyle(button);
    return {
      display: style.display,
      justify: style.justifyContent,
      padding: parseFloat(style.paddingLeft),
      buttonBorder: buttonStyle.borderTopStyle,
      buttonRadius: parseFloat(buttonStyle.borderTopLeftRadius),
      buttonFont: buttonStyle.fontFamily === style.fontFamily,
    };
  });
  expect(look).toEqual({
    display: 'flex',
    justify: 'center',
    padding: expect.any(Number),
    buttonBorder: 'solid',
    buttonRadius: expect.any(Number),
    buttonFont: true,
  });
  expect(look.padding).toBeGreaterThan(0);
  expect(look.buttonRadius).toBeGreaterThan(0);
  await pause(page);
  await error.getByRole('button').click();
  await expect(error).toBeHidden();
  await cell(page, '😀').click();
  await expectSelected(page, '😀');
  await pause(page);
  expect(attempts).toBe(2);
  expect(seen.violations, 'CSP violations').toEqual([]);
});

test('CDN entry: compact reactions without expansion show loading, failure and retry in the bar', async ({
  page,
}) => {
  const seen = await watch(page);
  let attempts = 0;
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('https://cdn.jsdelivr.net/**', async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await held;
      await route.fulfill({ status: 503, body: 'unavailable' });
      return;
    }
    await route.fulfill({
      path: installedDataset(),
      contentType: 'application/json',
    });
  });

  await page.goto('/cdn.html?scenario=compact');
  const bar = page.locator('[data-epr-part="reactions"]');
  await expect(bar.locator('[data-epr-part="loading"]')).toBeVisible();
  // The full picker cannot be opened: no expand button, Panel hidden.
  await expect(bar.getByRole('button')).toHaveCount(0);
  await pause(page);
  release();

  const error = bar.locator('[data-epr-part="load-error"]');
  await expect(error).toBeVisible();
  await expect(bar.getByRole('alert')).toBeVisible();
  // Message and retry button fit inside the bar, on one line.
  const [barBox, message, retry] = await Promise.all([
    bar.boundingBox(),
    error.getByText(/./).first().boundingBox(),
    error.getByRole('button').boundingBox(),
  ]);
  for (const part of [message!, retry!]) {
    expect(part.y).toBeGreaterThanOrEqual(barBox!.y);
    expect(part.y + part.height).toBeLessThanOrEqual(
      barBox!.y + barBox!.height,
    );
  }
  expect(
    Math.abs(message!.y + message!.height / 2 - (retry!.y + retry!.height / 2)),
  ).toBeLessThan(4);
  await pause(page);
  await error.getByRole('button').click();
  await expect(error).toBeHidden();
  await bar.locator('button[data-epr-unified="1f44d"]').click();
  await expectSelected(page, '👍');
  await pause(page);
  expect(attempts).toBe(2);
  expect(seen.violations, 'CSP violations').toEqual([]);
});

test('CDN entry: standalone <Emoji /> components share one dataset request and render', async ({
  page,
}) => {
  const seen = await watch(page);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('https://cdn.jsdelivr.net/**', async (route) => {
    await held;
    await route.fulfill({
      path: installedDataset(),
      contentType: 'application/json',
    });
  });

  await page.goto('/cdn.html?scenario=emoji');
  const row = page.getByLabel('Standalone emojis');
  // Empty, so zero-sized, until the dataset arrives.
  await expect(row).toBeAttached();
  await expect(row.locator('[data-epr-unified]')).toHaveCount(0);
  await pause(page);
  release();

  for (const unified of ['1f680', '1f600', '2764-fe0f']) {
    await expect(row.locator(`[data-epr-unified="${unified}"]`)).toBeVisible();
  }
  await pause(page);
  await page.waitForLoadState('networkidle');
  expect(seen.foreign, 'one request for three emojis').toHaveLength(1);
  expect(seen.violations, 'CSP violations').toEqual([]);
});

test('CDN entry with a self-hosted dataset stays on its own origin', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/cdn.html?scenario=self-hosted');

  const search = page.getByLabel('Type to search for an emoji');
  await search.fill('heart');
  await pause(page);
  await cell(page, '❤️').click();
  await expectSelected(page, '❤️');
  await pause(page);

  expect(seen.requests.some((url) => /emojis-en[^/]*\.js$/.test(url))).toBe(
    true,
  );
  await expectSelfContained(page, seen);
});

// Both entries in one Vite app, imported in either order. Importing `/cdn`
// must not change where a primitives picker loads data from (its bundled
// chunk, this origin), and the reverse.
function region(page: Page, name: 'Primitives picker' | 'CDN picker') {
  return page.getByRole('region', { name });
}

async function pickIn(
  page: Page,
  name: 'Primitives picker' | 'CDN picker',
  query: string,
  glyph: string,
) {
  const picker = region(page, name);
  await picker.getByLabel('Type to search for an emoji').fill(query);
  await pause(page);
  await picker
    .getByRole('gridcell')
    .filter({ hasText: new RegExp(`^\\s*${exactly(glyph)}\\s*$`, 'u') })
    .first()
    .click();
  await expectSelected(page, glyph);
  await pause(page);
}

for (const page of ['mixed-primitives-first', 'mixed-cdn-first'] as const) {
  const order =
    page === 'mixed-primitives-first'
      ? '/primitives imported first'
      : '/cdn imported first';

  test(`${order}: primitives stay on this origin, /cdn fetches its pinned dataset`, async ({
    page: browser,
  }) => {
    const seen = await watch(browser);
    const version = await installedVersion(browser);
    await browser.route('https://cdn.jsdelivr.net/**', (route) =>
      route.fulfill({
        path: installedDataset(),
        contentType: 'application/json',
      }),
    );
    await browser.goto(`/${page}.html?first=primitives`);

    await pickIn(browser, 'Primitives picker', 'heart', '❤️');
    await browser.waitForLoadState('networkidle');
    expect(seen.foreign, 'no request before a /cdn picker mounts').toEqual([]);

    await browser.getByRole('button', { name: 'Mount the CDN picker' }).click();
    await pickIn(browser, 'CDN picker', 'rocket', '🚀');
    await pickIn(browser, 'Primitives picker', 'smile', '😄');

    await browser.waitForLoadState('networkidle');
    expect(seen.foreign, 'only the /cdn picker’s request').toEqual([
      `https://cdn.jsdelivr.net/npm/emoji-picker-react@${version}/dist/data/emojis-en.mjs`,
    ]);
    expect(seen.violations, 'CSP violations').toEqual([]);
  });

  test(`${order}: primitives work while the /cdn request is pending`, async ({
    page: browser,
  }) => {
    const seen = await watch(browser);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await browser.route('https://cdn.jsdelivr.net/**', async (route) => {
      await held;
      await route.fulfill({
        path: installedDataset(),
        contentType: 'application/json',
      });
    });
    await browser.goto(`/${page}.html?first=cdn`);
    const cdnLoading = region(browser, 'CDN picker').locator(
      '[data-epr-part="loading"]',
    );
    await expect(cdnLoading).toBeVisible();

    await browser
      .getByRole('button', { name: 'Mount the primitives picker' })
      .click();
    await pickIn(browser, 'Primitives picker', 'heart', '❤️');
    await expect(cdnLoading).toBeVisible();

    release();
    await pickIn(browser, 'CDN picker', 'rocket', '🚀');
    await browser.waitForLoadState('networkidle');
    expect(seen.foreign).toHaveLength(1);
    expect(seen.violations, 'CSP violations').toEqual([]);
  });

  test(`${order}: with the CDN unreachable, /cdn shows its error and primitives keep working`, async ({
    page: browser,
  }) => {
    const seen = await watch(browser);
    await browser.route('https://cdn.jsdelivr.net/**', (route) =>
      route.abort('internetdisconnected'),
    );
    await browser.goto(`/${page}.html?first=cdn`);
    await expect(
      region(browser, 'CDN picker').locator('[data-epr-part="load-error"]'),
    ).toBeVisible();
    await pause(browser);

    await browser
      .getByRole('button', { name: 'Mount the primitives picker' })
      .click();
    await pickIn(browser, 'Primitives picker', 'heart', '❤️');
    await browser.waitForLoadState('networkidle');
    expect(seen.foreign, 'the one failed /cdn request').toHaveLength(1);
    expect(seen.violations, 'CSP violations').toEqual([]);
  });
}

test('CommonJS require() consumer renders a required locale', async ({
  page,
}) => {
  const seen = await watch(page);
  await page.goto('/cjs.html');
  await expect(page.getByTestId('artifact')).toContainText('Installed from');

  const search = page.getByLabel('Saisissez du texte pour rechercher un emoji');
  await expect(search).toHaveAttribute('placeholder', 'Rechercher');
  await search.fill('fusée');
  await pause(page);
  await cell(page, '🚀').click();
  await expectSelected(page, '🚀');
  await pause(page);

  await expectSelfContained(page, seen);
});

// The CommonJS build is minified as one scope, and a minifier once folded the
// emoji font probe into the Root: its per-document cache then kept the first
// picker's DOM for the life of the page. Only the built bundle shows that.
test('CommonJS build releases the picker DOM after unmount', async ({
  page,
}) => {
  await page.goto('/cjs.html#retention');
  // Booleans only: a returned element would be held by a handle.
  await page.waitForFunction(
    () => !!document.querySelector('[data-epr-part="root"] [role="gridcell"]'),
  );
  // Scripted, so the test driver holds no handle on any picker element.
  await page.evaluate(() => {
    const root = document.querySelector('[data-epr-part="root"]')!;
    (window as any).__pickerRoot = new (window as any).WeakRef(root);
    root.querySelector('input')!.focus();
    document.getElementById('close-picker')!.click();
  });
  await page.waitForFunction(
    () => !document.querySelector('[data-epr-part="root"]'),
  );
  await page.evaluate(() => document.getElementById('host-field')!.focus());

  const session = await page.context().newCDPSession(page);
  await expect
    .poll(async () => {
      await session.send('HeapProfiler.collectGarbage');
      return page.evaluate(() => !(window as any).__pickerRoot.deref());
    })
    .toBe(true);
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

for (const name of ['Tiptap', 'ProseMirror', 'Lexical']) {
  test(`${name}: :name suggestions from the registry item, installed by shadcn`, async ({
    page,
  }) => {
    const seen = await watch(page);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/shadcn/editors.html');
    const editor = page.getByRole('textbox', { name });
    const list = page.getByRole('listbox', { name: 'Emoji suggestions' });
    const type = (text: string) =>
      editor.pressSequentially(text, { delay: 60 });

    // Nothing for a time of day; a list for a name.
    await editor.click();
    await type('at 10:30, ');
    await expect(list).toBeHidden();
    await type(':tad');
    await expect(list.getByRole('option').first()).toContainText('🎉');
    await expect(editor).toHaveAttribute('aria-activedescendant', /-0$/);

    // The list is at the caret's line, inside the window.
    const [box, field] = await Promise.all([
      list.boundingBox(),
      editor.boundingBox(),
    ]);
    expect(box!.y + box!.height).toBeLessThanOrEqual(field!.y + 40);
    expect(box!.x).toBeGreaterThan(field!.x);
    await pause(page);

    // Enter picks and starts no new line; undo gives the query back.
    await editor.press('Enter');
    await expect(editor).toHaveText('at 10:30, 🎉');
    await expect(list).toBeHidden();
    await expect(editor).not.toHaveAttribute('aria-activedescendant', /./);
    await editor.press('ControlOrMeta+z');
    await expect(editor).toHaveText('at 10:30, :tad');
    await expect(list).toBeHidden();
    await pause(page);

    // Your own emoji, by arrow keys; it inserts your id.
    await editor.press('ControlOrMeta+a');
    await type(':ship');
    await expect(list.locator('img')).toBeVisible();
    await editor.press('ArrowDown');
    await expect(list.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await pause(page);
    await editor.press('Enter');
    await expect(editor).toHaveText(':ShipIt:');

    // Escape leaves the text; a click elsewhere closes; a click picks.
    await type(' :rock');
    await expect(list).toBeVisible();
    await editor.press('Escape');
    await expect(list).toBeHidden();
    await type('e');
    await expect(list).toBeHidden();
    await type(' :rock');
    await expect(list).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(list).toBeHidden();
    await editor.press('End');
    await type('e');
    await list.getByRole('option', { name: /rocket/ }).click();
    await expect(editor).toHaveText(':ShipIt: :rocke 🚀');
    await expect(editor).toBeFocused();
    await pause(page);

    // The second line of one paragraph starts a name too.
    await editor.press('ControlOrMeta+a');
    await type('hello');
    await editor.press('Shift+Enter');
    await type(':smile');
    await expect(list).toBeVisible();
    await editor.press('Enter');
    await expect(editor).toHaveText(/^hello\s*\p{Extended_Pictographic}/u);
    await pause(page);

    expect(errors).toEqual([]);
    await expectSelfContained(page, seen);
  });
}

test('Lexical: two list items with the same text are two places', async ({
  page,
}) => {
  await page.goto('/shadcn/editors.html?list');
  const editor = page.getByRole('textbox', { name: 'Lexical' });
  const items = editor.getByRole('listitem');
  const list = page.getByRole('listbox', { name: 'Emoji suggestions' });
  const caretAtEndOf = async (index: number) => {
    await items.nth(index).click();
    await page.keyboard.press('End');
  };
  const type = (text: string) => editor.pressSequentially(text, { delay: 60 });

  // The caret moves to another item, over the same text: the list closes.
  await caretAtEndOf(0);
  await type(':smi');
  await expect(list).toBeVisible();
  await caretAtEndOf(1);
  await expect(list).toBeHidden();

  // Escape in one item says nothing about the next.
  await caretAtEndOf(0);
  await type('l');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await caretAtEndOf(2);
  await type(':smil');
  await expect(list).toBeVisible();
});
