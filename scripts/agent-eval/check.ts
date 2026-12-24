// Drives a finished app in Chromium, without assuming which library it used.
// Each step is recorded separately; a failed step does not hide later ones.
import type { Locator, Page } from '@playwright/test';

import { widestRow } from './grid';
import { emojisIn, emojiToken, namesEmoji, type Query } from './match';
import { draw, NONSENSE, ROCKET } from './queries';
import type { Task } from './tasks';

export type Step = { step: string; ok: boolean; detail?: string };

const TIMEOUT = 8000;

export async function check(page: Page, task: Task): Promise<Step[]> {
  const steps: Step[] = [];
  const step = async (name: string, action: () => Promise<unknown>) => {
    try {
      await action();
      steps.push({ step: name, ok: true });
    } catch (error) {
      steps.push({
        step: name,
        ok: false,
        detail: String(error).split('\n').slice(0, 3).join(' '),
      });
    }
  };
  page.setDefaultTimeout(TIMEOUT);

  const message = page.getByRole('textbox', { name: 'Message' });
  const until = async (test: () => Promise<boolean>, what: string) => {
    const end = Date.now() + TIMEOUT;
    while (!(await test())) {
      if (Date.now() > end) throw new Error(`timed out: ${what}`);
      await page.waitForTimeout(100);
    }
  };
  const value = (expected: RegExp) =>
    until(
      async () => expected.test(await message.inputValue()),
      `message to match ${expected}`,
    );
  // Any search field other than the composer, including in shadow roots.
  const search = page
    .locator(
      'input[type="search"], input[type="text"], input:not([type]), [role="searchbox"], [role="combobox"]:not(textarea)',
    )
    .filter({ visible: true })
    .first();
  // A choosable result for one emoji, wherever it stands among the results.
  const ROLES = ['gridcell', 'button', 'option', 'menuitem'] as const;
  const result = (query: Query): Locator =>
    ROLES.map((role) => page.getByRole(role, { name: namesEmoji(query) }))
      .reduce(
        (found, next) => found.or(next),
        page.getByRole('option').filter({ hasText: emojiToken(query) }),
      )
      .filter({ visible: true })
      .first();
  const rocket = result(ROCKET);
  const [second, third] = draw();
  const names = `${second.name}, ${third.name}`;
  const gone = async (...queries: Query[]) => {
    for (const query of queries)
      await result(query).waitFor({ state: 'hidden' });
  };

  if (task === 'chat' || task === 'headless') {
    const open = page.getByRole('button', { name: /add emoji/i });
    await message.fill('Hello world');
    await message.evaluate((field: HTMLTextAreaElement) => {
      field.focus();
      field.setSelectionRange(5, 5);
    });
    await step('opens', async () => {
      await open.click();
      await search.waitFor();
    });
    if (task === 'headless') {
      await step('dark panel', async () => {
        const [r, g, b] = await search.evaluate(panelColor);
        if (r + g + b > 200) throw new Error(`panel is rgb(${r},${g},${b})`);
      });
      await step('8 columns', async () => {
        const widest = async () => {
          const top = (await search.boundingBox())!;
          const boxes = await page
            .getByRole('gridcell')
            .or(page.getByRole('button'))
            .filter({ visible: true })
            .evaluateAll((nodes) =>
              nodes.map((node) => node.getBoundingClientRect().toJSON()),
            );
          return widestRow(boxes, top.y + top.height);
        };
        // Emoji data may arrive after the search field does.
        let columns = 0;
        await until(
          async () => (columns = await widest()) === 8,
          'a row of 8',
        ).catch(() => {
          throw new Error(`widest row has ${columns}`);
        });
      });
    }
    await step('finds by search', async () => {
      await search.fill('rocket');
      await rocket.waitFor();
    });
    await step('a nonsense query finds nothing', async () => {
      await search.fill(NONSENSE);
      await gone(ROCKET, second, third);
    });
    await step(`finds two other emojis (${names})`, async () => {
      await search.fill(second.name);
      await result(second).waitFor();
      await gone(ROCKET, third);
      await search.fill(third.name);
      await result(third).waitFor();
      await gone(ROCKET, second);
    });
    await search.fill('rocket').catch(() => {});
    if (task === 'headless') {
      await step('indigo hover', async () => {
        await rocket.hover();
        await page.waitForTimeout(300);
        const [r, g, b] = await rocket.evaluate(ownColor);
        if (!(b > 120 && b > r + 40 && b > g + 40))
          throw new Error(`hover is rgb(${r},${g},${b})`);
      });
    }
    await step('inserts at the cursor', async () => {
      await rocket.click();
      await value(/^Hello🚀 ?world$/u);
    });
    await step('closes and returns focus', async () => {
      await search.waitFor({ state: 'hidden' });
      await until(
        () => message.evaluate((node) => node === document.activeElement),
        'focus on the message',
      );
    });
    await step(`inserts a second emoji (${second.name})`, async () => {
      await message.fill('Bye ');
      await message.press('End');
      await open.click();
      await search.fill(second.name);
      await result(second).click();
      await value(new RegExp(`^Bye ${second.emoji}\\ufe0f? ?$`, 'u'));
    });
    await step('Escape closes', async () => {
      await open.click();
      await search.waitFor();
      await search.press('Escape');
      await search.waitFor({ state: 'hidden' });
    });
  } else if (task === 'autocomplete') {
    const list = page.getByRole('listbox');
    // A space follows: not suggesting in the middle of a word is reasonable.
    await message.fill(' end');
    await message.focus();
    await message.press('Home');
    const options = list.getByRole('option');
    const option = (query: Query) =>
      page
        .getByRole('option', { name: namesEmoji(query) })
        .or(options.filter({ hasText: emojiToken(query) }))
        .and(list.getByRole('option'))
        .first();
    const selected = list.locator('[aria-selected="true"]');
    // No prompt asks for an order, so arrow down to the wanted option.
    const choose = async (query: Query) => {
      await option(query).waitFor();
      const wanted = async () =>
        (await option(query).getAttribute('aria-selected')) === 'true' ||
        emojiToken(query).test((await selected.textContent()) ?? '');
      for (let moved = 0; moved < 8 && !(await wanted()); moved += 1)
        await message.press('ArrowDown');
      await message.press('Enter');
    };
    await step('suggests', async () => {
      await message.pressSequentially(':rocket', { delay: 30 });
      await option(ROCKET).waitFor();
    });
    await step('Enter replaces only the shortcode', async () => {
      await choose(ROCKET);
      await value(/^🚀 {1,2}end$/u);
    });
    await step(`suggests other names (${names})`, async () => {
      for (const query of [second, third]) {
        await message.fill('');
        await message.pressSequentially(`hi :${query.name}`, { delay: 30 });
        await choose(query);
        await value(new RegExp(`^hi ${query.emoji}\\ufe0f? ?$`, 'u'));
      }
    });
    await step('a nonsense shortcode suggests nothing', async () => {
      await message.fill('');
      await message.pressSequentially(`:${NONSENSE}`, { delay: 30 });
      await page.waitForTimeout(500);
      const shown = await options
        .filter({ visible: true, hasText: /\p{Extended_Pictographic}/u })
        .count();
      if (shown) throw new Error(`${shown} suggestions for nonsense`);
    });
    await step('Escape keeps the text', async () => {
      await message.fill('');
      await message.pressSequentially('hi :smil', { delay: 30 });
      await list.waitFor();
      await message.press('Escape');
      await list.waitFor({ state: 'hidden' });
      await value(/^hi :smil$/);
    });
    await step('arrows move the choice', async () => {
      await message.fill('');
      await message.pressSequentially(':smil', { delay: 30 });
      const before = await selected.textContent();
      await message.press('ArrowDown');
      await until(
        async () => (await selected.textContent()) !== before,
        'a different selected option',
      );
    });
  } else {
    const open = page.getByRole('button', { name: /add reaction/i });
    // A reaction chip: a pressed-state button holding an emoji and a count.
    const pressed = page
      .getByRole('button', { pressed: true })
      .filter({ visible: true, hasText: /1/ });
    const chip = (query: Query) =>
      pressed.filter({ hasText: emojiToken(query) });
    const chosen = async () =>
      (await pressed.allInnerTexts()).flatMap(emojisIn);
    const listed = async () => {
      const labels: string[] = [];
      for (const role of ROLES)
        labels.push(
          ...(await page
            .getByRole(role)
            .filter({ visible: true })
            .evaluateAll((nodes) =>
              nodes.map(
                (node) =>
                  `${node.getAttribute('aria-label')} ${node.textContent}`,
              ),
            )),
        );
      return labels.flatMap(emojisIn);
    };
    // The prompt does not say which result Enter picks, so any listed result
    // of the query counts.
    const choose = async (query: Query): Promise<Query> => {
      await page.keyboard.type(query.name, { delay: 30 });
      await result(query).waitFor();
      const shown = await listed();
      await page.keyboard.press('Enter');
      if (!(await chosen()).length) {
        await page.waitForTimeout(500);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
      }
      await pressed.first().waitFor();
      const added = (await chosen()).find((emoji) => shown.includes(emoji));
      if (!added) throw new Error('the reaction is not one of the results');
      return { name: query.name, emoji: added };
    };
    let first = second;
    await step('opens with the keyboard', async () => {
      await open.focus();
      await page.keyboard.press('Enter');
      await search.waitFor();
      await until(
        () => search.evaluate((node) => node.matches(':focus')),
        'focus in the search field',
      );
    });
    await step('a nonsense query chooses nothing', async () => {
      await page.keyboard.type(NONSENSE, { delay: 30 });
      await gone(ROCKET, second, third);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      const chosen = await page
        .getByRole('button', { pressed: true })
        .filter({ visible: true, hasText: /\p{Extended_Pictographic}/u })
        .filter({ hasText: /1/ })
        .count();
      await search.fill('');
      if (chosen) throw new Error('Enter on no results added a reaction');
    });
    await step(`chooses with the keyboard (${second.name})`, async () => {
      first = await choose(second);
    });
    await step('shows a named, pressed toggle with a count', async () => {
      await chip(first).first().waitFor();
    });
    await step('toggles off with the keyboard', async () => {
      await chip(first).first().focus();
      await page.keyboard.press('Enter');
      await until(
        async () => !(await chip(first).count()),
        'the reaction removed',
      );
    });
    await step(`chooses a second emoji (${third.name})`, async () => {
      await open.focus();
      await page.keyboard.press('Enter');
      await search.waitFor();
      await search.fill('');
      const next = await choose(third);
      if (next.emoji === first.emoji)
        throw new Error(`both searches added ${next.emoji}`);
    });
  }
  return steps;
}

/** The first painted background at or above a node, through shadow roots. */
function panelColor(start: Element): number[] {
  const context = document.createElement('canvas').getContext('2d')!;
  let node: Element | null = start.parentElement;
  while (node) {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = getComputedStyle(node).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    if (a > 200) return [r, g, b];
    const root = node.getRootNode();
    node =
      node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
  }
  return [255, 255, 255];
}

function ownColor(node: Element): number[] {
  const context = document.createElement('canvas').getContext('2d')!;
  context.fillStyle = getComputedStyle(node).backgroundColor;
  context.fillRect(0, 0, 1, 1);
  return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}
