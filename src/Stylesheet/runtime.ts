// The style runtime the library needs: the subset of ShipStyles 1.0
// (MIT, same author) this package calls, with byte-identical CSS, class
// names and `cx` results (test/style-runtime-parity.test.tsx compares the
// two). Style objects are type-checked against ShipStyles' own types
// (types only, nothing ships). Left out, silently for the last three:
// - mounting and adopting <style> elements (DedupedStyle does that here);
// - keyframes and sheet names that need escaping;
// - selectors and media queries nested inside '--';
// - border-radius values containing '/' stay one shorthand class: elliptical
//   radii, and also divisions such as `calc(100% / 3)`, which ShipStyles
//   splits into corners.
import type { createSheet as shipStylesSheet, Styles } from 'shipstyles';

export type { Styles };

type ClassSet = Set<string>;

type Create = ReturnType<typeof shipStylesSheet>['create'];

// What the walker sees in a style object: declarations, plus nested
// selectors, at-rules, '.' (direct class names) and '--' (variables).
type StyleNode = Record<string, unknown>;

type Selector = {
  pre: string[];
  post: string[];
  at: string[];
  scope: string | null;
};

const LINE = ['width', 'style', 'color'];
const join = (prefix: string, names: string[]) =>
  names.map((name) => `${prefix}-${name}`);

// One annotated factory, bound without destructuring (bundlers keep a
// destructured pure call): they drop all of it when nothing creates a
// sheet, as for `import { EmojiStyle } from '…/primitives'`.
const TABLES = /* @__PURE__ */ (() => {
  const SIDES = ['top', 'right', 'bottom', 'left'];
  // `margin: a b` becomes one class per longhand, so that a later class can
  // override a single side.
  const BOX: Record<string, string[]> = {
    margin: join('margin', SIDES),
    padding: join('padding', SIDES),
    inset: SIDES,
    'border-width': SIDES.map((side) => `border-${side}-width`),
    'border-style': SIDES.map((side) => `border-${side}-style`),
    'border-color': SIDES.map((side) => `border-${side}-color`),
  };
  const PAIR: Record<string, string[]> = {
    gap: ['row-gap', 'column-gap'],
    overflow: ['overflow-x', 'overflow-y'],
  };
  const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map(
    (corner) => `border-${corner}-radius`,
  );

  // What else each shorthand overrides when `cx` resolves conflicts.
  const covered: Record<string, string[]> = {
    ...BOX,
    ...PAIR,
    'border-radius': CORNERS,
    outline: join('outline', LINE),
    background: join('background', [
      'color',
      'image',
      'position',
      'size',
      'repeat',
      'attachment',
      'origin',
      'clip',
    ]),
    font: [
      ...join('font', ['style', 'variant', 'weight', 'size', 'family']),
      'line-height',
    ],
    flex: join('flex', ['grow', 'shrink', 'basis']),
    'text-decoration': join('text-decoration', [
      'line',
      'style',
      'color',
      'thickness',
    ]),
    border: join('border', LINE),
  };
  for (const side of SIDES) {
    covered[`border-${side}`] = join(`border-${side}`, LINE);
    covered.border.push(...covered[`border-${side}`]);
  }
  covered.margin = covered.margin.concat(logical('margin'));
  covered.padding = covered.padding.concat(logical('padding'));
  covered.border.push(
    ...join('border-image', ['source', 'slice', 'width', 'outset', 'repeat']),
    'border-image',
  );
  return { BOX, PAIR, CORNERS, COVERED: covered };
})();

function logical(property: string): string[] {
  return join(property, [
    'inline-start',
    'inline-end',
    'block-start',
    'block-end',
  ]);
}

const conflicts = /* @__PURE__ */ new Map<string, Set<string>>();

function hashOf(prefix: string, seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash = hash & hash;
  }
  return `${prefix}_${hash.toString(36)}`;
}

const dash = (property: string) =>
  property.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

const declaration = (property: string, value: unknown) =>
  `${dash(property)}:${property === 'content' ? `"${value}"` : value};`;

const isCondition = (key: string) =>
  key === '*' || (key.length > 1 && ':>~.+*&'.indexOf(key[0]) > -1);

const isDeclaration = (property: string, value: unknown) =>
  (typeof value === 'string' || typeof value === 'number') &&
  property !== '--' &&
  property[0] !== ':' &&
  property.indexOf('@media') !== 0;

function selectorText(selector: Selector, className: string): string {
  const append = (base: string, part: string) =>
    part[0] === ':'
      ? base + part
      : part[0] === '&'
        ? base + part.slice(1)
        : base
          ? `${base} ${part}`
          : part;
  const before = selector.pre.reduce(append, '');
  return selector.post.reduce(
    append,
    before ? `${before} .${className}` : `.${className}`,
  );
}

// Splits on top-level whitespace; `calc(1px + 2px)` stays one token.
function tokenize(text: string): string[] {
  const tokens: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    depth = Math.max(0, depth + (char === '(' ? 1 : char === ')' ? -1 : 0));
    if (!depth && /[ \t\n\r]/.test(char)) {
      if (current) tokens.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

// A lone var()/env()/attr() may hold several values: keep the shorthand.
function isOpaque(token: string): boolean {
  if (!/^(var|env|attr)\(/i.test(token)) return false;
  let depth = 0;
  for (let i = token.indexOf('('); i < token.length; i++) {
    depth += token[i] === '(' ? 1 : token[i] === ')' ? -1 : 0;
    if (depth <= 0) return i === token.length - 1;
  }
  return true;
}

// The longhands a shorthand value splits into, when its tokens allow.
function targetsOf(name: string, value: string): [string[], string[]] | null {
  const box = TABLES.BOX[name];
  const pair = TABLES.PAIR[name];
  const corners =
    name === 'border-radius' && !/\//.test(value) && TABLES.CORNERS;
  const targets = box || pair || corners;
  if (!targets) return null;
  const tokens = tokenize(value.replace(/\s*!important\s*$/i, '').trim());
  const max = pair ? 2 : 4;
  const fits = tokens.length > 0 && tokens.length <= max;
  return fits && !tokens.some(isOpaque) ? [targets, tokens] : null;
}

function expand(property: string, value: unknown): [string, unknown][] {
  const text = String(value);
  const split = targetsOf(dash(property), text);
  if (!split) return [[property, value]];
  const [targets, tokens] = split;
  const suffix = /!important\s*$/i.test(text) ? ' !important' : '';
  const count = tokens.length;
  // CSS side order: a missing value mirrors the opposite side.
  return targets.map((target, i) => [
    target,
    tokens[i < count ? i : i === 3 && count > 1 ? 1 : 0] + suffix,
  ]);
}

// Records what `className` overrides, for `cx`.
function register(className: string, property: string, context: string[]) {
  const keys = conflicts.get(className) || new Set<string>();
  conflicts.set(className, keys);
  for (const covered of [property].concat(TABLES.COVERED[property] || [])) {
    keys.add([covered, ...context].join('\0'));
  }
}

export function createSheet(name: string) {
  let css = '';
  let count = 0;
  const classByKey: Record<string, string> = {};
  const declarationByClass: Record<string, [string, unknown]> = {};

  const append = (line: string) => {
    css = css ? `${css}\n${line}` : line;
  };

  const select = (
    pre: string[],
    post: string[],
    scope: string | null,
  ): Selector => ({
    pre,
    post,
    at: [],
    scope: scope ? hashOf(name, `${scope}\0${count}`) : null,
  });

  // A hash already used for another declaration gets a numbered suffix.
  function freeClass(base: string, property: string, value: unknown): string {
    let className = base;
    for (let i = 1; ; i++) {
      const taken = declarationByClass[className];
      if (!taken || (taken[0] === property && taken[1] === value)) {
        return className;
      }
      className = `${base}_${i}`;
    }
  }

  function addRule(
    selector: Selector,
    property: string,
    value: unknown,
  ): string {
    const joined = `${dash(property)}:${value}`;
    const conditional = selector.pre.length || selector.post.length;
    const at = selector.at.join('|');
    const key = [
      joined,
      selector.pre.join('\0'),
      selector.post.join('\0'),
      at,
      conditional ? selector.scope : '',
    ].join('\0');
    const existing = classByKey[key];
    if (existing) return existing;

    const className = freeClass(
      hashOf(name, conditional || at ? key : joined),
      property,
      value,
    );
    classByKey[key] = className;
    declarationByClass[className] = [property, value];
    register(className, dash(property), [
      selector.pre.join(),
      selector.post.join(),
      at,
    ]);
    append(
      `${selectorText(selector, className)} {${declaration(property, value)}}`,
    );
    return className;
  }

  function walkMedia(styles: StyleNode, selector: Selector, query: string) {
    const before = css;
    append(`${query} {`);
    const opened = css;
    const classes = walk(styles, {
      ...selector,
      at: selector.at.concat(query),
    });
    // An empty block is dropped.
    if (css === opened) css = before;
    else append('}');
    return classes;
  }

  function walkVariables(variables: StyleNode, selector: Selector): string[] {
    return Object.keys(variables)
      .filter((name) => isDeclaration(name.trim(), variables[name]))
      .map((name) => addRule(selector, name.trim(), variables[name]));
  }

  function walk(styles: StyleNode, selector: Selector): ClassSet {
    const classes: ClassSet = new Set();
    for (const untrimmed in styles) {
      const key = untrimmed.trim();
      const value = styles[untrimmed] as any;
      let nested: Iterable<string> = [];
      if (isCondition(key)) {
        nested = walk(
          value,
          Object.assign(
            select(selector.pre, selector.post.concat(key), selector.scope),
            { at: selector.at },
          ),
        );
      } else if (key === '.') {
        nested = ([] as string[]).concat(value);
      } else if (key.indexOf('@media') === 0) {
        nested = walkMedia(value, selector, key);
      } else if (key === '--') {
        nested = walkVariables(value, selector);
      } else if (isDeclaration(key, value)) {
        nested = expand(key, value).map(([property, token]) =>
          addRule(selector, property, token),
        );
      }
      for (const className of nested) classes.add(className);
    }
    return classes;
  }

  function create(styles: object): Record<string, ClassSet> {
    const scoped: Record<string, ClassSet> = {};
    const scopes: [string, StyleNode, Selector][] = [];
    const gather = (input: StyleNode, selector: Selector) => {
      for (const untrimmed in input) {
        const key = untrimmed.trim();
        const value = input[untrimmed] as StyleNode;
        if (isCondition(key)) {
          gather(
            value,
            select(selector.pre.concat(key), selector.post, selector.scope),
          );
        } else {
          scopes.push([
            key,
            input[key] as StyleNode,
            select(selector.pre, selector.post, key),
          ]);
        }
      }
    };
    gather(styles as StyleNode, select([], [], null));
    for (const [key, value, selector] of scopes) {
      for (const className of walk(value, selector)) {
        (scoped[key] = scoped[key] || new Set()).add(className);
      }
    }
    count++;
    return scoped;
  }

  return { create: create as Create, getStyle: () => css };
}

/**
 * Joins class names (strings, arrays, sets, `{name: condition}`). Among
 * library classes that set the same property under the same selector, the
 * last one wins.
 */
export function cx(...args: unknown[]): string {
  const tokens: string[] = [];
  const push = (arg: unknown): void => {
    if (typeof arg === 'string') {
      for (const part of arg.split(/\s+/)) if (part) tokens.push(part);
    } else if (arg instanceof Set || Array.isArray(arg)) {
      arg.forEach(push);
    } else if (arg && typeof arg === 'object') {
      for (const [key, on] of Object.entries(arg)) if (on) push(key);
    }
  };
  args.forEach(push);

  const claimed = new Set<string>();
  const kept: string[] = [];
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];
    const known = conflicts.get(token);
    const keys = known ? Array.from(known) : [token];
    if (keys.some((key) => claimed.has(key))) continue;
    kept.unshift(token);
    keys.forEach((key) => claimed.add(key));
  }
  return kept.join(' ');
}
