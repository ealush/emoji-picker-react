import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

import { version } from '../package.json';

// The site advertises a preview until the package itself is version 5.
const isV5Preview = Number(version.split('.')[0]) < 5;

const tabs = (page: Page) =>
  page
    .getByRole('tablist', { name: 'Custom design examples', exact: true })
    .getByRole('tab');

const gallery = async (page: Page) => {
  await page.locator('#designs').scrollIntoViewIfNeeded();
  await expect(
    page.locator('#design-stage [data-epr-part="emoji"]').first(),
  ).toBeVisible();
  return tabs(page);
};
const customizer = (page: Page) =>
  page.locator('[class*="customizer"]').first();
const preview = (page: Page) => page.locator('.my-picker');
async function customize(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Theme', exact: true }).click();
  await expect(preview(page).getByRole('gridcell').first()).toBeVisible();
}
async function bounds(locator: Locator) {
  return locator.evaluate((el) => el.getBoundingClientRect().toJSON());
}
async function spacing(page: Page) {
  return preview(page)
    .getByRole('gridcell')
    .evaluateAll((cells) => {
      const boxes = cells.slice(0, 20).map((el) => el.getBoundingClientRect());
      const first = boxes[0];
      const secondRow = boxes.find((box) => box.top > first.top + 1);
      return {
        size: first.height,
        columns: boxes.filter((box) => Math.abs(box.top - first.top) < 1)
          .length,
        horizontal: boxes[1].left - first.left,
        vertical: secondRow ? secondRow.top - first.top : 0,
      };
    });
}

test('initial page focus stays outside the gallery and published guidance matches composition', async ({
  page,
  request,
}) => {
  await page.goto('./');
  await gallery(page);
  await expect(tabs(page)).toHaveCount(25);
  expect(
    await page.evaluate(() =>
      Boolean(document.activeElement?.closest('#design-stage')),
    ),
  ).toBe(false);
  await page.keyboard.type('cat');
  await expect(
    page.locator('#design-stage [data-epr-part="search-input"]'),
  ).toHaveValue('');
  for (const file of ['llms.txt', 'llms-full.txt']) {
    const response = await request.get(file);
    expect(response.ok()).toBe(true);
    expect(await response.text()).toContain(
      'Composition owns presence and placement',
    );
    expect(await response.text()).not.toContain('Root defaults to managed');
  }
});

test('geometry edits, keyboard rows, scrolling and reset use refreshed measurements', async ({
  page,
}) => {
  await customize(page);
  await page
    .getByRole('textbox', { name: 'General: Emoji size', exact: true })
    .fill('60px');
  await expect
    .poll(() => spacing(page))
    .toMatchObject({ size: 70, columns: 4, vertical: 70 });
  expect((await spacing(page)).horizontal).toBeGreaterThanOrEqual(70);
  const cells = preview(page).getByRole('gridcell');
  const expected = await cells.nth(4).getAttribute('data-epr-unified');
  await cells.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.activeElement?.getAttribute('data-epr-unified'),
      ),
    )
    .toBe(expected);
  await page
    .getByRole('textbox', { name: 'General: Emoji padding', exact: true })
    .fill('15px');
  await expect
    .poll(() => spacing(page))
    .toMatchObject({ size: 90, columns: 3, vertical: 90 });
  await preview(page)
    .locator('[data-epr-part="viewport"]')
    .evaluate((el) => {
      el.scrollTop = 600;
    });
  await expect
    .poll(() => preview(page).getByRole('gridcell').count())
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Default', exact: true }).click();
  await expect
    .poll(() => spacing(page))
    .toMatchObject({ size: 40, columns: 7, vertical: 40 });
});

test('palette edits preserve search and copied CSS/JSX match the preview', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Clipboard permissions are exercised in Chromium',
  );
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await customize(page);
  await preview(page).locator('[data-epr-part="search-input"]').fill('cat');
  await page.getByRole('button', { name: 'Forest', exact: true }).click();
  await expect(
    preview(page).locator('[data-epr-part="search-input"]'),
  ).toHaveValue('cat');
  await expect(preview(page)).toHaveCSS(
    'background-color',
    'rgb(244, 247, 242)',
  );
  const copies = customizer(page).getByRole('button', {
    name: 'Copy',
    exact: true,
  });
  await copies.first().click();
  await expect(
    customizer(page).getByRole('status', { name: 'Copy status' }),
  ).toHaveText('Copied CSS');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '--epr-bg-color: #f4f7f2;',
  );
  await customizer(page)
    .getByRole('button', { name: 'Copy', exact: true })
    .click();
  await expect(
    customizer(page).getByRole('status', { name: 'Copy status' }),
  ).toHaveText('Copied JSX');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    '<EmojiPicker className="my-picker" />',
  );
});

test('customizer reports clipboard rejection', async ({ page }) => {
  await customize(page);
  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: () => Promise.reject(new Error('denied')),
    }),
  );
  await customizer(page)
    .getByRole('button', { name: 'Copy', exact: true })
    .first()
    .click();
  await expect(
    customizer(page).getByRole('status', { name: 'Copy status' }),
  ).toContainText('Copy unavailable');
});

test('gallery keyboard selection keeps focus, names its panel and respects reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const calls: Array<ScrollBehavior | undefined> = [];
    Object.defineProperty(window, 'galleryScrollCalls', { value: calls });
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (options) {
      if (typeof options === 'object') calls.push(options.behavior);
      return original.call(this, options);
    };
  });
  await page.goto('./');
  await gallery(page);
  await tabs(page).first().focus();
  for (const [key, index] of [
    ['ArrowRight', 1],
    ['ArrowRight', 2],
    ['End', 24],
    ['Home', 0],
    ['ArrowLeft', 24],
  ] as const) {
    await page.keyboard.press(key);
    await expect(tabs(page).nth(index)).toBeFocused();
    await expect(tabs(page).nth(index)).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.locator('#design-stage')).toHaveAttribute(
      'aria-labelledby',
      (await tabs(page).nth(index).getAttribute('id')) as string,
    );
  }
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName(/Windows 95/);
  const behaviors = await page.evaluate(
    () =>
      (window as unknown as Window & { galleryScrollCalls: ScrollBehavior[] })
        .galleryScrollCalls,
  );
  expect(behaviors.length).toBeGreaterThan(0);
  expect(behaviors.every((behavior) => behavior === 'instant')).toBe(true);
});

test('all gallery examples render and explicit reopening may focus search', async ({
  page,
}) => {
  await page.goto('./');
  await gallery(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (let i = 0; i < 25; i++) {
    await tabs(page).nth(i).click();
    await expect(
      page.locator('#design-stage [data-epr-part="emoji"]').first(),
    ).toBeVisible();
  }
  await tabs(page).first().click();
  const stage = page.locator('#design-stage');
  await stage.locator('[data-epr-part="search-input"]').focus();
  await page.keyboard.press('Escape');
  await expect(stage.locator('[data-epr-part="search-input"]')).toHaveCount(0);
  const trigger = stage.getByRole('button', { name: 'Emoji', exact: true });
  await trigger.click();
  // Opening can scroll the picker under a stationary pointer. Its managed
  // hover behavior may then move focus from search to that emoji.
  await expect
    .poll(() =>
      stage
        .locator('[data-epr-part="root"]')
        .evaluate((root) => root.contains(document.activeElement)),
    )
    .toBe(true);
  await page.mouse.move(0, 0);
  await page.keyboard.press('Escape');
  await expect(stage.locator('[data-epr-part="search-input"]')).toHaveCount(0);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(stage.locator('[data-epr-part="search-input"]')).toBeFocused();
  expect(errors).toEqual([]);
});

test('gallery source files copy/download and report failed requests', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');
  await gallery(page);
  await page.getByRole('button', { name: 'Get the code', exact: true }).click();
  const source = page.locator('[class*="sourcePanel"]');
  await expect(source.locator('code')).toContainText('use client');
  await page.getByLabel('Source file').selectOption('picker.css');
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(source.getByRole('status')).toHaveText('Copied picker.css');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    'chat-picker',
  );
  const downloaded = page.waitForEvent('download');
  await source.getByRole('link', { name: 'Download file' }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('picker.css');
  expect(await file.failure()).toBeNull();
  await page.route('**/recipes/article-comments.json', (route) =>
    route.fulfill({ status: 500, body: 'unavailable' }),
  );
  await tabs(page).nth(1).click();
  await expect(source.getByRole('status')).toHaveText('Source unavailable');
  await page.unroute('**/recipes/article-comments.json');
  await source.getByRole('button', { name: 'Retry source' }).click();
  await expect(source.locator('code')).toContainText('use client');
  await source
    .getByRole('button', { name: 'Copy implementation prompt' })
    .click();
  await expect(source.getByRole('status')).toHaveText(
    'Copied implementation prompt',
  );
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain('article-comments');
  expect(prompt).toContain('--- emoji-picker.tsx ---');
  expect(prompt).toContain('--- picker.css ---');
  expect(prompt).toContain('--- README.md ---');
  expect(prompt).not.toContain('--- app.css ---');
  expect(prompt).toContain('PickerExample');
  expect(prompt).not.toContain('comments-card');
  expect(prompt).toContain(
    isV5Preview
      ? 'do not assume npm latest is v5'
      : 'require emoji-picker-react 5 or later',
  );
});

test('source handles invalid payloads and ignores stale clipboard feedback', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/recipes/team-chat.json', (route) =>
    route.fulfill({ json: { files: [{ name: 'broken.tsx' }] } }),
  );
  await page.goto('./');
  await gallery(page);
  await page.getByRole('button', { name: 'Get the code', exact: true }).click();
  const source = page.locator('[class*="sourcePanel"]');
  await expect(source.getByRole('status')).toHaveText('Source unavailable');
  await expect(
    source.getByRole('button', { name: 'Copy', exact: true }),
  ).toBeDisabled();
  await page.unroute('**/recipes/team-chat.json');
  await source.getByRole('button', { name: 'Retry source' }).click();
  await expect(source.locator('code')).toContainText('use client');
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: () =>
        new Promise<void>((resolve) => {
          Object.assign(window, { finishRecipeCopy: resolve });
        }),
    });
  });
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await page.getByLabel('Source file').selectOption('picker.css');
  await page.evaluate(() =>
    (window as unknown as { finishRecipeCopy: () => void }).finishRecipeCopy(),
  );
  await expect(source.getByRole('status')).toBeEmpty();
  expect(errors).toEqual([]);
});

test('locale chunks load on demand and Reset synchronizes locale and toggles', async ({
  page,
}) => {
  const chunks: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/_next/static/') && req.url().endsWith('.js'))
      chunks.push(req.url());
  });
  await page.goto('./');
  const language = page.getByRole('combobox', {
    name: 'Language',
    exact: true,
  });
  await expect(language).toHaveValue('');
  // Pickers mount as they come into view.
  await language.scrollIntoViewIfNeeded();
  await expect(
    page.locator('#playground [data-epr-part="emoji"]').first(),
  ).toBeVisible();
  const initial = new Set(chunks);
  await language.selectOption('fr');
  await expect(
    page.locator('#playground [data-epr-part="emoji"]').first(),
  ).toHaveAttribute('aria-label', /visage/);
  expect(chunks.some((url) => !initial.has(url))).toBe(true);
  await page
    .getByRole('checkbox', { name: 'Custom Emojis', exact: true })
    .check();
  await page
    .getByRole('checkbox', { name: 'Custom Category Icons', exact: true })
    .check();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(language).toHaveValue('');
  await expect(
    page.locator('#playground [data-epr-part="emoji"]').first(),
  ).toHaveAttribute('aria-label', 'grinning face');
  await expect(
    page.getByRole('checkbox', { name: 'Custom Emojis', exact: true }),
  ).not.toBeChecked();
  await expect(
    page.getByRole('checkbox', { name: 'Custom Category Icons', exact: true }),
  ).not.toBeChecked();
});

for (const width of [320, 375]) {
  test(`customizer controls and preview fit ${width}px screens`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await customize(page);
    await page.getByRole('button', { name: 'Indigo', exact: true }).click();
    const crop = await bounds(customizer(page));
    for (const target of [
      preview(page),
      customizer(page).getByRole('button', { name: 'auto', exact: true }),
      ...(await customizer(page)
        .getByRole('button', { name: 'Copy', exact: true })
        .all()),
    ]) {
      const box = await bounds(target);
      expect(box.left).toBeGreaterThanOrEqual(crop.left);
      expect(box.right).toBeLessThanOrEqual(crop.right);
    }
    await customizer(page)
      .getByRole('button', { name: 'auto', exact: true })
      .click();
    await expect(
      customizer(page).getByRole('button', { name: 'auto', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`customizer has WCAG contrast in ${scheme} mode including changed tokens`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await customize(page);
    await page.getByRole('button', { name: 'Indigo', exact: true }).click();
    await page.getByRole('button', { name: scheme, exact: true }).click();
    const result = await new AxeBuilder({ page })
      .include('[class*="customizer"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      result.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.failureSummary).join('; ')}`,
      ),
    ).toEqual([]);
  });
}

test('every section link has a target and marks the section in view', async ({
  page,
}) => {
  await page.goto('./');
  const links = page.getByRole('navigation', { name: 'Sections' }).locator('a');
  const count = await links.count();
  expect(count).toBeGreaterThan(4);
  for (let i = 0; i < count; i++) {
    const href = (await links.nth(i).getAttribute('href'))!;
    await expect(page.locator(href)).toHaveCount(1);
  }
  await links.last().click();
  await expect(links.last()).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('footer')).toContainText(version);
});

test('picking an emoji shows what onEmojiClick receives', async ({ page }) => {
  await page.goto('./');
  const hero = page.locator('#top');
  await hero
    .getByRole('gridcell', { name: 'winking face', exact: true })
    .click();
  await expect(hero.locator('pre')).toContainText("unified: '1f609'");
  await expect(hero.locator('pre')).toContainText("'winking face'");
});

/** Scrolls through the page, so every picker that waits for it mounts. */
async function reachEverything(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  });
  for (const id of ['playground', 'reactions', 'languages'])
    await expect(
      page.locator(`#${id} [data-epr-part="root"]`).first(),
    ).toBeAttached();
}

test('the first picker is in the served page', async ({ request }) => {
  const html = await (await request.get('./')).text();
  expect(html).toContain('data-epr-part="search-input"');
});

for (const [scheme, width] of [
  ['light', 1280],
  ['dark', 1280],
  ['light', 390],
] as const) {
  test(`the page has no WCAG A/AA violations in ${scheme} mode at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await reachEverything(page);
    await expect(
      page.getByRole('link', { name: 'emoji-picker-react', exact: true }),
    ).toHaveAttribute('href', '#top');
    await expect(
      page.getByRole('navigation', { name: 'Sections' }).getByRole('link'),
    ).toHaveText([
      'Customization',
      'Playground',
      'Reactions',
      'Size',
      'Languages',
      'Install',
    ]);
    // The gallery stage shows third-party looks, colours included.
    const result = await new AxeBuilder({ page })
      .exclude('#design-stage')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      result.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join('; ')}`,
      ),
    ).toEqual([]);
  });
}

for (const width of [320, 390, 768]) {
  test(`the page never scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('./');
    await reachEverything(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}

const designIds = readdirSync(join(__dirname, '..', 'stories', 'recipes'), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const canonical = 'https://ealush.com/emoji-picker-react/';

test.describe('design pages', () => {
  test('every design has a directly loadable, canonical page in the sitemap', async ({
    request,
  }) => {
    expect(designIds).toHaveLength(25);
    const sitemap = await (await request.get('sitemap.xml')).text();
    const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );
    const paths = ['', 'designs/', ...designIds.map((id) => `designs/${id}/`)];
    expect(listed.sort()).toEqual(paths.map((path) => canonical + path).sort());

    const links = new Set<string>();
    for (const path of paths) {
      const response = await request.get(`./${path}`);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      expect(html, path).toContain(
        `rel="canonical" href="${canonical}${path}"`,
      );
      // Root-relative links must stay under the base path (Next adds its own
      // same-origin font preconnect).
      const markup = html.replace(/<link data-next-font[^>]*>/g, '');
      for (const [, url] of markup.matchAll(/(?:href|src)="(\/[^"#?]*)/g))
        links.add(url);
    }
    for (const url of links) {
      expect(url.startsWith('/emoji-picker-react/'), url).toBe(true);
      expect((await request.get(url)).status(), url).toBe(200);
    }
    // The source and the API links are in the HTML itself, without scripts.
    const html = await (await request.get('./designs/team-chat/')).text();
    expect(html).toContain('PickerExample');
    expect(html).toContain('npm install emoji-picker-react');
    expect(html).toContain('docs/v5/PRIMITIVES.md');
  });

  test('every page renders its demo without console errors', async ({
    page,
  }) => {
    test.setTimeout(180000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${page.url()} ${error}`));
    page.on('console', (message) => {
      if (message.type() === 'error')
        errors.push(`${page.url()} ${message.text()}`);
    });
    // Analytics is third-party and not under test.
    await page.route(/googletagmanager/, (route) => route.abort('aborted'));
    for (const id of designIds) {
      await page.goto(`./designs/${id}/`);
      await expect(
        page.locator('#design-stage [data-epr-part="root"]').first(),
        id,
      ).toBeAttached();
      await expect(page.getByRole('radio'), id).toHaveCount(7);
    }
    expect(errors.filter((error) => !error.includes('ERR_ABORTED'))).toEqual(
      [],
    );
  });

  test('the page styles do not reach into any embedded picker', async ({
    page,
  }) => {
    test.setTimeout(240000);
    // Every element of every picker in the demo: its box relative to the
    // picker, and the margins and padding that decide it.
    const geometry = () =>
      page.locator('#design-stage').evaluate((stage) =>
        Array.from(stage.querySelectorAll('[data-epr-part="root"]')).flatMap(
          (root) => {
            const origin = root.getBoundingClientRect();
            root
              .querySelectorAll('[data-epr-part="viewport"]')
              .forEach((viewport: Element) => (viewport.scrollTop = 0));
            return [root, ...Array.from(root.querySelectorAll('*'))]
              .slice(0, 250)
              .map((element) => {
                const box = element.getBoundingClientRect();
                const style = getComputedStyle(element);
                return [
                  element.tagName,
                  element.getAttribute('data-epr-part'),
                  // Hidden elements have no position to compare.
                  box.width || box.height
                    ? [
                        box.x - origin.x,
                        box.y - origin.y,
                        box.width,
                        box.height,
                      ].map(Math.round)
                    : 'hidden',
                  style.margin,
                  style.padding,
                ].join(' ');
              });
          },
        ),
      );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route(/googletagmanager/, (route) => route.abort());
    const different: string[] = [];
    for (const id of designIds) {
      await page.goto(`./designs/${id}/`, { waitUntil: 'networkidle' });
      await expect(
        page.locator('#design-stage [data-epr-part="root"]').first(),
        id,
      ).toBeAttached();
      await page.waitForTimeout(600);
      const embedded = await geometry();
      // The same live demo at the same width, outside every page element, so
      // no page rule with an ancestor selector can match it.
      await page.evaluate(() => {
        const stage = document.querySelector<HTMLElement>('#design-stage')!;
        const bare = document.createElement('div');
        bare.style.width = `${stage.getBoundingClientRect().width}px`;
        bare.append(stage);
        document.body.prepend(bare);
      });
      await page.waitForTimeout(600);
      const alone = await geometry();
      expect(alone.length, id).toBeGreaterThan(1);
      const first = alone.findIndex((line, i) => line !== embedded[i]);
      if (first >= 0 || alone.length !== embedded.length)
        different.push(
          `${id}: on the page [${embedded[first]}], alone [${alone[first]}]`,
        );
    }
    expect(different).toEqual([]);
  });

  test('stack selection by keyboard changes the command, files and copies', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    await page.goto('./designs/team-chat/');
    const css = page.getByRole('radio', { name: 'CSS', exact: true });
    await expect(css).toBeChecked();
    await expect(
      page.locator('#design-stage [data-epr-part="emoji"]').first(),
    ).toBeVisible();
    await css.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(
      page.getByRole('radio', { name: 'Emotion', exact: true }),
    ).toBeChecked();
    await expect(page).toHaveURL(/\?stack=emotion$/);

    await page.getByRole('button', { name: 'Copy install command' }).click();
    expect(await clipboard()).toBe(
      'npm install emoji-picker-react @emotion/react @emotion/styled',
    );
    await page.getByRole('button', { name: 'Copy file' }).click();
    expect(await clipboard()).toContain(
      "import styled from '@emotion/styled';",
    );
    await page.getByRole('button', { name: 'Copy integration prompt' }).click();
    const prompt = await clipboard();
    expect(prompt).toContain('This is the Emotion implementation');
    expect(prompt).toContain('--- emoji-picker.tsx ---');

    await page.goto('./designs/team-chat/?stack=tailwind');
    await expect(
      page.getByRole('radio', { name: 'Tailwind', exact: true }),
    ).toBeChecked();
    await expect(page.getByLabel('styled-picker.tsx source')).toContainText(
      'cssLayer="epr"',
    );
  });

  for (const width of [320, 390])
    test(`every picker fits a ${width}px phone and a tap picks what is under it`, async ({
      browser,
      baseURL,
    }) => {
      test.setTimeout(300000);
      const context = await browser.newContext({
        baseURL,
        viewport: { width, height: 844 },
        hasTouch: true,
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      await page.route(/googletagmanager/, (route) => route.abort());
      const problems: string[] = [];
      let smallest = Infinity;
      for (const id of designIds) {
        await page.goto(`./designs/${id}/`, { waitUntil: 'networkidle' });
        const stage = page.locator('#design-stage');
        const picker = stage.locator('[data-epr-part="root"]').first();
        const cells = picker.locator('[data-epr-unified]:visible');
        await expect(cells.first(), id).toBeVisible();
        await stage.scrollIntoViewIfNeeded();
        // Wait for the layout to stop moving.
        let last = '';
        await expect
          .poll(
            async () => {
              const now = JSON.stringify(await picker.boundingBox());
              const same = now === last;
              last = now;
              return same;
            },
            { intervals: [300] },
          )
          .toBe(true);

        const view = (await stage.boundingBox())!;
        const box = (await picker.boundingBox())!;
        if (
          box.x < view.x - 1 ||
          box.y < view.y - 1 ||
          box.x + box.width > view.x + view.width + 1 ||
          box.y + box.height > view.y + view.height + 1
        )
          problems.push(
            `${id}: picker ${[box.x, box.width, box.height].map(Math.round)} outside stage ${[view.x, view.width, view.height].map(Math.round)}`,
          );
        const sideways = await stage.evaluate((el) => {
          el.scrollLeft = 200;
          const moved = el.scrollLeft;
          el.scrollLeft = 0;
          const root = document.documentElement;
          return moved + Math.max(0, root.scrollWidth - root.clientWidth);
        });
        if (sideways) problems.push(`${id}: scrolls sideways ${sideways}px`);

        const cell = cells.nth(Math.min(2, (await cells.count()) - 1));
        const wanted = await cell.getAttribute('data-epr-unified');
        const target = (await cell.boundingBox())!;
        smallest = Math.min(smallest, target.width, target.height);
        await page.evaluate(() => {
          document.addEventListener(
            'click',
            (event) => {
              (window as any).picked = (event.target as Element)
                .closest('[data-epr-unified]')
                ?.getAttribute('data-epr-unified');
            },
            true,
          );
        });
        const point = [
          target.x + target.width / 2,
          target.y + target.height / 2,
        ] as const;
        if (point[0] < 0 || point[0] > width) {
          problems.push(`${id}: the cell to tap is off screen`);
          continue;
        }
        await page.touchscreen.tap(...point);
        const picked = await page.evaluate(() => (window as any).picked);
        if (picked !== wanted)
          problems.push(`${id}: tapped ${wanted}, picked ${picked}`);
      }
      console.log(
        `smallest cell at ${width}px: ${Math.round(smallest * 10) / 10}px`,
      );
      expect(problems).toEqual([]);
      expect(smallest).toBeGreaterThanOrEqual(23.5);
      await context.close();
    });

  test('the skin tone choices stay reachable in a scaled demo', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.route(/googletagmanager/, (route) => route.abort());
    await page.goto('./designs/team-chat/', { waitUntil: 'networkidle' });
    const stage = page.locator('#design-stage');
    const tones = stage.locator('[data-epr-part="skin-tone-button"]:visible');
    await tones.first().click();
    await expect(tones.nth(5)).toBeVisible();
    await tones.nth(3).click();
    await stage.locator('input').first().fill('thumbs up');
    await expect(
      stage.locator('[data-epr-unified="1f44d-1f3fd"]').first(),
    ).toBeAttached();
  });

  test('pages fit a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of [
      'designs/',
      'designs/team-chat/',
      'designs/windows-95/',
    ]) {
      await page.goto(`./${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
        path,
      ).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('design pages at phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Tab never lands on a cropped-away control', async ({ page }) => {
    await page.route(/googletagmanager/, (route) => route.abort());
    await page.goto('./designs/video-call-reactions/', {
      waitUntil: 'networkidle',
    });
    const stage = page.locator('#design-stage');
    await expect(stage.locator('[data-epr-part="root"]').first()).toBeVisible();
    await page.waitForTimeout(1000);
    const lost = await stage.evaluate((element) => {
      const view = element.getBoundingClientRect();
      return Array.from(
        element.querySelectorAll<HTMLElement>('button, input, textarea'),
      ).filter((control) => {
        control.focus();
        if (document.activeElement !== control) return false;
        const box = control.getBoundingClientRect();
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        const clipped = control.closest<HTMLElement>('[style*="clip-path"]');
        if (!clipped || control.closest('[data-epr-part="root"]')) return false;
        if (x < view.x || x > view.right) return true;
        const hit = document.elementFromPoint(x, Math.max(1, y));
        return y > 0 && y < innerHeight && !control.contains(hit);
      }).length;
    });
    expect(lost).toBe(0);
  });

  for (const id of ['shortcode-typeahead', 'community-forum']) {
    test(`${id}: the text field is in view`, async ({ page }) => {
      await page.route(/googletagmanager/, (route) => route.abort());
      await page.goto(`./designs/${id}/`, { waitUntil: 'networkidle' });
      const field = page.locator('#design-stage textarea');
      await field.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await field.click({ timeout: 5000 });
      await expect(field).toBeFocused();
      const box = (await field.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(391);
    });
  }

  test('community forum: the reply stays readable in dark', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('./designs/community-forum/', { waitUntil: 'networkidle' });
    const contrast = await page
      .locator('#design-stage textarea')
      .evaluate((field) => {
        const light = (color: string) => {
          const [r, g, b] = color.match(/[\d.]+/g)!.map((part) => {
            const c = Number(part) / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const style = getComputedStyle(field);
        const [a, z] = [light(style.color), light(style.backgroundColor)];
        return (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
      });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });
});
