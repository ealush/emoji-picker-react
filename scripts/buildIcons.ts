// Generates src/components/icons/svgIcons.ts from the SVG sources.
//
// Icons ship as data URIs in plain TS: importing .svg files relies on
// bundler loaders whose output differs (esbuild emits raw-text data URLs
// that are invalid inside CSS url(), Vite URL-encodes them with unbalanced
// parentheses), which left the icons blank in published bundles.
//
// The URI is the minimally escaped form every consumer wraps in
// url("..."): attribute quotes become single quotes and only the
// characters a double-quoted CSS url() or a URL cannot carry verbatim are
// percent-encoded. It is a third smaller than base64 and compresses far
// better than a fully percent-encoded string.
// Run after editing an icon: tsx ./scripts/buildIcons.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const src = join(__dirname, '..', 'src', 'components');
const icons = {
  PLUS_ICON: 'Reactions/svg/plus.svg',
  TRIANGLE_ICON: 'body/svg/triangle.svg',
  MAGNIFIER_ICON: 'header/Search/svg/magnifier.svg',
  TIMES_ICON: 'header/Search/svg/times.svg',
};

// Editor boilerplate the browser never reads.
const UNUSED_ROOT_ATTRIBUTES =
  /\s(?:version|id|xmlns:xlink|x|y|enable-background|xml:space)="[^"]*"/g;

// Lossless path data. Each segment is written absolute or relative, whichever
// is shorter, and separators the number grammar does not need are left out.
// Coordinates are added as whole thousandths, so no rounding can creep in.
const PARAMS: Record<string, number> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  z: 0,
};
const SCALE = 1000;

function minifyPath(d: string): string {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g)!;
  let out = '';
  let command = '';
  // The last command and number written: they decide what can be left out.
  let written = '';
  let previous = '';
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;

  const serialize = (type: string, values: number[]) => {
    const implied =
      (written === type && type.toLowerCase() !== 'm') ||
      (written === 'm' && type === 'l') ||
      (written === 'M' && type === 'L');
    let text = implied ? '' : type;
    let last = implied ? previous : '';
    for (const value of values) {
      const number = String(value / SCALE).replace(/^(-?)0\./, '$1.');
      const separated =
        last === '' ||
        number[0] === '-' ||
        (number[0] === '.' && last.includes('.'));
      text += separated ? number : `,${number}`;
      last = number;
    }
    return { type, text, last };
  };

  for (let i = 0; i < tokens.length;) {
    if (/[a-z]/i.test(tokens[i])) command = tokens[i++];
    let type = command.toLowerCase();
    const count = PARAMS[type];
    if (count === undefined) throw new Error(`unsupported command ${command}`);
    if (type === 'z') {
      out += 'z';
      written = 'z';
      previous = '';
      x = startX;
      y = startY;
      continue;
    }

    const relative = command === type;
    let absolute = tokens.slice(i, i + count).map((token, n) => {
      const value = Math.round(Number(token) * SCALE);
      if (!relative) return value;
      return value + (type === 'v' || (type !== 'h' && n % 2) ? y : x);
    });
    i += count;

    if (type === 'l' && absolute[1] === y) {
      type = 'h';
      absolute = [absolute[0]];
    } else if (type === 'l' && absolute[0] === x) {
      type = 'v';
      absolute = [absolute[1]];
    }

    const short = serialize(
      type,
      absolute.map(
        (value, n) => value - (type === 'v' || (type !== 'h' && n % 2) ? y : x),
      ),
    );
    const long = serialize(type.toUpperCase(), absolute);
    const best = long.text.length < short.text.length ? long : short;
    out += best.text;
    written = best.type;
    previous = best.last;

    if (type === 'h') x = absolute[0];
    else if (type === 'v') y = absolute[0];
    else [x, y] = absolute.slice(-2);
    if (command.toLowerCase() === 'm') {
      [startX, startY] = [x, y];
      // Pairs after a moveto are lines.
      command = relative ? 'l' : 'L';
    }
  }
  return out;
}

const minify = (svg: string) =>
  svg
    .replace(/\sd="([^"]*)"/g, (_, d: string) => ` d="${minifyPath(d)}"`)
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg[^>]*>/, (root) => root.replace(UNUSED_ROOT_ATTRIBUTES, ''))
    .replace(/\sid="[^"]*"/g, '')
    .replace(/<g>\s*<\/g>/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .trim();

const encode = (svg: string) =>
  svg
    .replace(/"/g, "'")
    .replace(
      /[<>#%{}"]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    )
    .replace(/[^\x20-\x7e]/g, encodeURIComponent);

const lines = Object.entries(icons).map(([name, file]) => {
  const svg = minify(readFileSync(join(src, file), 'utf8'));
  const uri = `data:image/svg+xml,${encode(svg)}`;
  return `// ${file}\nexport const ${name} =\n  "${uri}";`;
});

writeFileSync(
  join(src, 'icons', 'svgIcons.ts'),
  `// Generated by scripts/buildIcons.ts — do not edit.\n\n${lines.join('\n\n')}\n`,
);
