// Behavior of each before/after pair, and the differences the guides claim.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const app = process.env.MIGRATE_APP as string;
const CDN = 'https://cdn.jsdelivr.net/**';

/**
 * Frimousse downloads Emojibase from jsDelivr. Serve the same files from the
 * scratch install, so results do not depend on the network, and record every
 * request that leaves the app.
 */
async function open(
  page: Page,
  library: 'frimousse' | 'emoji-mart',
  version: 'before' | 'after',
  fixture: string,
  cdn: 'serve' | 'fail' = 'serve',
) {
  const external: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1'))
      external.push(request.url());
  });
  await page.route(CDN, async (route) => {
    const file = /emojibase-data@[^/]+\/(.+)$/.exec(route.request().url());
    if (cdn === 'fail' || !file) return route.abort();
    await route.fulfill({
      contentType: 'application/json',
      headers: { etag: 'fixture', 'access-control-allow-origin': '*' },
      body: readFileSync(join(app, 'node_modules/emojibase-data', file[1])),
    });
  });
  await page.goto(`?library=${library}&fixture=${fixture}&version=${version}`);
  return external;
}

const picked = (page: Page) => page.getByTestId('picked');
const cell = (page: Page, name: RegExp) =>
  page.getByRole('gridcell', { name }).first();

for (const version of ['before', 'after'] as const) {
  test.describe(`frimousse ${version}`, () => {
    test('basic: click and search', async ({ page }) => {
      const external = await open(page, 'frimousse', version, 'BasicPicker');
      await cell(page, /^grinning face$/i).click();
      await expect(picked(page)).toHaveText('😀');
      await page
        .getByRole('searchbox')
        .or(page.getByRole('combobox'))
        .or(page.getByRole('textbox'))
        .first()
        .fill('rocket');
      await cell(page, /^rocket$/i).click();
      await expect(picked(page)).toHaveText('🚀');
      expect(external.length > 0).toBe(version === 'before');
    });

    test('grid: custom cells, preview and styles', async ({ page }) => {
      await open(page, 'frimousse', version, 'GridPicker');
      const first = cell(page, /^grinning face$/i);
      await expect(first).toHaveClass(/grid-cell/);
      await first.hover();
      await expect(page.locator('.grid-preview')).toHaveText(
        '😀 grinning face',
        { ignoreCase: true },
      );
      await expect(first).toHaveCSS('background-color', 'rgb(63, 63, 70)');
      await expect(page.locator('.grid-header').first()).toHaveCSS(
        'color',
        'rgb(161, 161, 170)',
      );
      await first.click();
      await expect(picked(page)).toHaveText(/grinning face/i);
      await page.screenshot({ path: test.info().outputPath('grid.png') });
    });

    test('editor: insert at caret, French, skin tone, keyboard', async ({
      page,
    }) => {
      await open(page, 'frimousse', version, 'EditorPicker');
      const message = page.getByRole('textbox', { name: 'Message' });
      await message.evaluate((field: HTMLTextAreaElement) => {
        field.focus();
        field.setSelectionRange(4, 4);
      });
      await page.getByRole('button', { name: 'Add emoji' }).click();
      const search = page.getByLabel('Chercher').and(page.locator('input'));
      await expect(search).toBeFocused();
      if (version === 'before')
        await page.getByRole('button', { name: 'Teinte', exact: true }).click();
      else {
        await page
          .locator('[data-epr-part="skin-tone"] button[aria-pressed="true"]')
          .click();
        await page.locator('[data-epr-part="skin-tone-button"]').nth(3).click();
        await search.focus();
      }
      await search.fill('pouce vers le haut');
      await expect(cell(page, /pouce/i)).toBeVisible();
      if (version === 'before') await page.keyboard.press('ArrowRight');
      await expect(search).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(message).toHaveValue('ship👍🏽 it');
      await expect(message).toBeFocused();
    });

    test('editor: Escape', async ({ page }) => {
      await open(page, 'frimousse', version, 'EditorPicker');
      await page.getByRole('button', { name: 'Add emoji' }).click();
      const search = page.getByLabel('Chercher').and(page.locator('input'));
      await search.fill('chat');
      await page.keyboard.press('Escape');
      if (version === 'after') {
        // First Escape clears the search, second reaches the host.
        await expect(search).toHaveValue('');
        await page.keyboard.press('Escape');
      }
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });

    test('editor: Escape after arrow keys', async ({ page }) => {
      test.skip(version === 'before', 'Frimousse leaves Escape to the host');
      await open(page, 'frimousse', version, 'EditorPicker');
      await page.getByRole('button', { name: 'Add emoji' }).click();
      const search = page.getByLabel('Chercher').and(page.locator('input'));
      const highlight = page.locator('[data-epr-highlighted]');
      const dialog = page.getByRole('dialog');
      await search.fill('chat');
      await expect(cell(page, /chat/i)).toBeVisible();
      await search.press('ArrowDown');
      await expect(highlight).toHaveCount(1);
      // 1: drops the highlight.
      await search.press('Escape');
      await expect(highlight).toHaveCount(0);
      await expect(search).toHaveValue('chat');
      // 2: clears the search.
      await search.press('Escape');
      await expect(search).toHaveValue('');
      await expect(dialog).toHaveCount(1);
      // 3: reaches the host.
      await search.press('Escape');
      await expect(dialog).toHaveCount(0);
    });

    test('editor: arrows and the text caret', async ({ page }) => {
      await open(page, 'frimousse', version, 'EditorPicker');
      await page.getByRole('button', { name: 'Add emoji' }).click();
      const search = page.getByLabel('Chercher').and(page.locator('input'));
      await search.fill('chat');
      await expect(cell(page, /chat/i)).toBeVisible();
      await page.keyboard.press('ArrowLeft');
      const caret = await search.evaluate(
        (input: HTMLInputElement) => input.selectionStart,
      );
      // Frimousse takes every arrow for the highlight.
      expect(caret).toBe(version === 'before' ? 4 : 3);
    });

    test('loading when jsDelivr is unreachable', async ({ page }) => {
      await open(page, 'frimousse', version, 'BasicPicker', 'fail');
      if (version === 'before') {
        await expect(page.getByText('Loading…')).toBeVisible();
        await page.waitForTimeout(3000);
        await expect(page.getByText('Loading…')).toBeVisible();
        await expect(
          page.getByRole('gridcell', { name: /grinning/i }),
        ).toHaveCount(0);
      } else {
        await expect(cell(page, /^grinning face$/i)).toBeVisible();
      }
    });
  });

  test.describe(`emoji-mart ${version}`, () => {
    test('basic: select', async ({ page }) => {
      const external = await open(page, 'emoji-mart', version, 'BasicPicker');
      if (version === 'before') {
        await page
          .locator('em-emoji-picker button[aria-label^="👍"]')
          .first()
          .click();
      } else {
        await page.locator('[data-epr-part="search-input"]').fill('thumbs up');
        await page
          .getByRole('gridcell', { name: 'thumbs up', exact: true })
          .click();
      }
      // skin={3} and SkinTones.MEDIUM_LIGHT are the same tone.
      await expect(picked(page)).toHaveText('👍🏼');
      expect(external).toEqual([]);
    });

    test('custom emoji payload', async ({ page }) => {
      await open(page, 'emoji-mart', version, 'CustomPicker');
      const search =
        version === 'before'
          ? page.locator('em-emoji-picker input[type="search"]')
          : page.locator('[data-epr-part="search-input"]');
      await search.fill('deploy');
      const item =
        version === 'before'
          ? page.locator('em-emoji-picker button[aria-posinset]').first()
          : page.getByRole('gridcell', { name: 'Ship it' }).first();
      await item.click();
      await expect(picked(page)).toHaveText('shipit /shipit.svg');
    });
  });
}

// The guide says emoji-mart without a `data` prop downloads from jsDelivr.
// The fixtures pass `data`, so this is checked on the library itself.
test('emoji-picker-react fixtures never leave the app', async ({ page }) => {
  for (const fixture of ['BasicPicker', 'CustomPicker']) {
    const external = await open(page, 'emoji-mart', 'after', fixture, 'fail');
    await expect(page.getByRole('gridcell').first()).toBeVisible();
    expect(external).toEqual([]);
  }
});

// Computed geometry of custom cells and headers: the app's CSS must win.
for (const version of ['before', 'after'] as const) {
  for (const [fixture, cellSize, padding] of [
    ['ShadcnPicker', 28, '14px 12px'],
    ['CustomPicker', 32, '6px 8px'],
  ] as const) {
    test(`${version} ${fixture}: sizes, search, keyboard`, async ({ page }) => {
      await open(page, 'frimousse', version, fixture);
      const cells = page
        .locator('[frimousse-emoji], [data-epr-part="emoji"]')
        .filter({ visible: true });
      await expect(cells.first()).toHaveCSS('width', `${cellSize}px`);
      await expect(cells.first()).toHaveCSS('height', `${cellSize}px`);
      const header = page
        .locator(
          '[frimousse-category-header], [data-epr-part="category-label"]',
        )
        .filter({ visible: true })
        .first();
      const [top, side] = padding.split(' ');
      await expect(header).toHaveCSS('padding-top', top);
      await expect(header).toHaveCSS('padding-left', side);
      // Neighbours must not overlap or leave gaps.
      const x = async (index: number) =>
        (await cells.nth(index).boundingBox())!.x;
      expect(Math.round((await x(1)) - (await x(0)))).toBe(cellSize);
      await test.info().attach('picker', {
        body: await page.screenshot(),
        contentType: 'image/png',
      });

      const search = page.locator('input');
      await search.fill('rocket');
      await expect(cell(page, /^rocket$/i)).toBeVisible();
      await search.press('ArrowDown');
      await expect(search).toBeFocused();
      await search.press('Enter');
      await expect(
        fixture === 'ShadcnPicker'
          ? picked(page)
          : page.getByTestId('custom-picked'),
      ).toContainText('🚀');
    });
  }

  test(`${version} basic and grid: ArrowDown keeps focus in search`, async ({
    page,
  }) => {
    for (const fixture of ['BasicPicker', 'GridPicker']) {
      await open(page, 'frimousse', version, fixture);
      // Typing before the data has loaded races it.
      await expect(
        page.getByRole('gridcell').filter({ visible: true }).first(),
      ).toBeVisible();
      const search = page.locator('input');
      await search.fill('rocket');
      await expect(cell(page, /^rocket$/i)).toBeVisible();
      await search.press('ArrowDown');
      await expect(search).toBeFocused();
    }
  });
}

test('after CustomPicker: skin tone table and custom row padding', async ({
  page,
}) => {
  await open(page, 'frimousse', 'after', 'CustomPicker');
  await page.getByRole('radio').nth(3).click();
  await page.locator('input').fill('waving hand');
  await expect(cell(page, /^waving hand$/i)).toHaveText('👋🏽');
});

// The guide's replacement for a Row's side padding must not clip the grid.
test('after CustomPicker: viewport padding insets without clipping', async ({
  page,
}) => {
  await open(page, 'frimousse', 'after', 'CustomPicker');
  const viewport = page.locator('[data-epr-part="viewport"]');
  const cells = page
    .locator('[data-epr-part="emoji"]')
    .filter({ visible: true });
  await expect(cells.first()).toBeVisible();
  const outer = (await viewport.boundingBox())!;
  const first = (await cells.first().boundingBox())!;
  const last = (await cells.nth(7).boundingBox())!;
  expect(last.y).toBe(first.y);
  expect(first.x - outer.x).toBeGreaterThanOrEqual(8);
  expect(last.x + last.width).toBeLessThanOrEqual(outer.x + outer.width);
  expect(
    await viewport.evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBeLessThanOrEqual(0);
});

for (const version of ['before', 'after'] as const) {
  test(`${version} CustomPicker: tones are named in words`, async ({
    page,
  }) => {
    await open(page, 'frimousse', version, 'CustomPicker');
    for (const name of ['none', 'medium-light', 'dark'])
      await expect(
        page.getByRole('radio', { name, exact: true }),
      ).toBeVisible();
  });

  test(`${version} ShadcnPicker: a long name does not widen the picker`, async ({
    page,
  }) => {
    await open(page, 'frimousse', version, 'ShadcnPicker');
    const picker = page.locator('[data-slot="emoji-picker"]');
    await cell(page, /^grinning face$/i).hover();
    const name = page.locator('[data-slot="emoji-picker-footer"] span');
    await expect(name).toHaveText(/grinning face/i);
    const width = async () => (await picker.boundingBox())!.width;
    const before = await width();
    // Longer than any English name: a translated or custom one can be.
    await name.evaluate((node) => {
      node.textContent = 'a very long emoji name '.repeat(8);
    });
    expect(await width()).toBe(before);
  });

  test(`${version} GridPicker: cells touch`, async ({ page }) => {
    await open(page, 'frimousse', version, 'GridPicker');
    const cells = page.locator('.grid-cell').filter({ visible: true });
    await expect(cells.first()).toBeVisible();
    const a = (await cells.nth(0).boundingBox())!;
    const b = (await cells.nth(1).boundingBox())!;
    expect(Math.round(a.width)).toBe(36);
    expect(Math.round(b.x - a.x)).toBe(36);
  });
}

// Tailwind's preflight must not strip the built-in search box.
test('after TailwindSearch: preflight leaves the search box padding', async ({
  page,
}) => {
  await open(page, 'frimousse', 'after', 'TailwindSearch');
  await expect(page.locator('[data-epr-part="search-input"]')).not.toHaveCSS(
    'padding-left',
    '0px',
  );
});
