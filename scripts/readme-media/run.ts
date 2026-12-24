// Records the README's pictures from the built library, so they can be
// refreshed with every visual change: `npm run build && npm run readme:media`.
// Needs ffmpeg on the PATH and Playwright's Chromium (or CHROME_PATH).
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium, type Browser, type Page } from '@playwright/test';
import { buildSync } from 'esbuild';

const root = join(__dirname, '..', '..');
const out = join(root, 'docs', 'media');
const scratch = mkdtempSync(join(tmpdir(), 'epr-readme-'));

const CURSOR =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Cpath d='M4 2v17l4.6-4.3 2.9 6.6 3-1.3-2.9-6.5H18z' stroke='%23fff' stroke-width='1.5'/%3E%3C/svg%3E\")";

function writePage(): string {
  const bundle = buildSync({
    entryPoints: [join(__dirname, 'scene.tsx')],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    // The built library; for types, scripts/tsconfig.json names its source.
    alias: { 'emoji-picker-react': join(root, 'dist/esm/index.mjs') },
    define: { 'process.env.NODE_ENV': '"production"' },
  }).outputFiles[0].text;
  const font = join(
    root,
    'website/node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2',
  );
  if (!existsSync(font)) {
    throw new Error('The font is missing: run `npm ci` in website/ first.');
  }
  const face = `@font-face{font-family:"Rubik Variable";font-weight:300 900;src:url(data:font/woff2;base64,${readFileSync(font).toString('base64')})}`;
  const file = join(scratch, 'index.html');
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><style>${face}body{margin:0}
    #cursor{position:fixed;z-index:9;width:24px;height:24px;pointer-events:none;background:${CURSOR}}</style>
    <div id="root"></div><script>${bundle.replace(/<\/script/g, '<\\/script')}</script>`,
  );
  return `file://${file}`;
}

/** Collects frames with their own durations: still moments cost one frame. */
class Recorder {
  private frames: { file: string; seconds: number }[] = [];
  private at = { x: 0, y: 0 };

  constructor(
    private readonly page: Page,
    private readonly name: string,
  ) {}

  async start(x: number, y: number) {
    this.at = { x, y };
    await this.page.evaluate(() => {
      const cursor = document.createElement('div');
      cursor.id = 'cursor';
      document.body.append(cursor);
    });
    await this.place();
  }

  private async place() {
    await this.page.mouse.move(this.at.x, this.at.y);
    await this.page.evaluate(({ x, y }) => {
      const cursor = document.getElementById('cursor')!;
      cursor.style.left = `${x - 4}px`;
      cursor.style.top = `${y - 2}px`;
    }, this.at);
  }

  async hold(seconds: number) {
    const file = join(scratch, `${this.name}-${this.frames.length}.png`);
    await this.page.screenshot({ path: file });
    this.frames.push({ file, seconds });
  }

  /** Films an animation as it plays. */
  async film(frames: number) {
    for (let i = 0; i < frames; i++) await this.hold(0.07);
  }

  async click(selector: string) {
    const box = await this.page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`${this.name}: ${selector} is not on the page`);
    const from = this.at;
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const steps = 9;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const eased = t * t * (3 - 2 * t);
      this.at = {
        x: from.x + (to.x - from.x) * eased,
        y: from.y + (to.y - from.y) * eased,
      };
      await this.place();
      await this.hold(0.05);
    }
    await this.hold(0.25);
    await this.page.mouse.down();
    await this.page.mouse.up();
  }

  async type(text: string) {
    for (const character of text) {
      await this.page.keyboard.type(character);
      await this.hold(0.09);
    }
    // Search applies after a debounce.
    await this.page.waitForTimeout(400);
  }

  save() {
    const list = join(scratch, `${this.name}.txt`);
    const last = this.frames[this.frames.length - 1];
    writeFileSync(
      list,
      this.frames
        .map(({ file, seconds }) => `file '${file}'\nduration ${seconds}`)
        .join('\n') + `\nfile '${last.file}'\n`,
    );
    const target = join(out, `${this.name}.gif`);
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      list,
      '-vf',
      'split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
      '-fps_mode',
      'vfr',
      target,
    ]);
    report(target);
  }
}

function report(path: string) {
  console.log(`${path}: ${Math.round(statSync(path).size / 1000)} kB`);
}

async function open(
  browser: Browser,
  url: string,
  scene: string,
  size: { width: number; height: number },
  deviceScaleFactor: number,
): Promise<Page> {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor });
  await page.goto(`${url}#${scene}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  return page;
}

async function main() {
  mkdirSync(out, { recursive: true });
  let browser: Browser | undefined;
  try {
    const url = writePage();
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH,
    });
    await record(browser, url);
  } finally {
    await browser?.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function record(browser: Browser, url: string) {
  const cell = (name: string) => `[role="gridcell"][aria-label="${name}"]`;

  const chat = await open(browser, url, 'chat', { width: 440, height: 560 }, 2);
  const pick = new Recorder(chat, 'pick');
  await pick.start(300, 330);
  await pick.hold(1);
  await pick.click('[data-epr-part="search-input"]');
  await pick.type('party face');
  await pick.hold(0.9);
  await pick.click(cell('partying face'));
  await pick.hold(0.9);
  await pick.click('#send');
  await pick.hold(2.4);
  pick.save();

  const bar = await open(
    browser,
    url,
    'reactions',
    { width: 440, height: 560 },
    2,
  );
  const react = new Recorder(bar, 'reactions');
  await react.start(330, 330);
  await react.hold(0.8);
  await react.click('[data-epr-part="reaction"]:nth-child(2) button');
  await react.hold(0.9);
  await react.click('[data-epr-part="expand-reactions"]');
  await react.film(6);
  await bar.waitForTimeout(500);
  await react.hold(0.6);
  await react.click('[data-epr-part="search-input"]');
  await react.type('rocket');
  await react.hold(0.6);
  await react.click(cell('rocket'));
  await react.film(5);
  await bar.waitForTimeout(500);
  await react.hold(2.4);
  react.save();

  const themes = await open(
    browser,
    url,
    'themes',
    { width: 1162, height: 484 },
    2,
  );
  await themes.screenshot({ path: join(out, 'themes.png') });
  report(join(out, 'themes.png'));

  const social = await open(
    browser,
    url,
    'social',
    { width: 1200, height: 630 },
    1,
  );
  const socialFile = join(root, 'website', 'public', 'social.png');
  await social.screenshot({ path: socialFile });
  report(socialFile);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
