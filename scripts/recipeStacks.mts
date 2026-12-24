// Turns a recipe's picker.css into the other styling stacks. Shared by the
// Storybook stories (generateRecipes.mts), which screenshot-test every stack
// against one baseline, and the website's copyable source (portDesigns.mts).
import postcss from 'postcss';

type Declaration = { prop: string; value: string };
type Rule = { rests: string[]; decls: Declaration[] };

// shadcn/ui semantic variables a brand palette maps onto.
const SHADCN_TOKENS: Record<string, string> = {
  '--epr-bg-color': '--popover',
  '--epr-text-color': '--muted-foreground',
  '--epr-highlight-color': '--primary',
  '--epr-hover-bg-color': '--accent',
  '--epr-picker-border-color': '--border',
  '--epr-search-border-color': '--input',
  '--epr-search-border-color-active': '--ring',
  '--epr-search-input-text-color': '--popover-foreground',
};

function parsePicker(css: string, rootClass: string): Rule[] {
  const rootSelector = new RegExp(`^\\.${rootClass}(?![\\w-])`);
  const rules: Rule[] = [];
  postcss.parse(css).walkRules((rule) => {
    const selectors = rule.selectors.map((selector) => selector.trim());
    for (const selector of selectors) {
      if (!rootSelector.test(selector)) {
        throw new Error(
          `${rootClass}: picker.css rule "${selector}" is not scoped to .${rootClass}`,
        );
      }
    }
    const decls: Declaration[] = [];
    rule.walkDecls((decl) => {
      decls.push({ prop: decl.prop, value: decl.value.replace(/\s+/g, ' ') });
    });
    rules.push({
      // Selector relative to the root: '' (the root itself), ' [part]',
      // '[data-epr-part=root]', ' .cell:hover', …
      rests: selectors.map((selector) => selector.replace(rootSelector, '')),
      decls,
    });
  });
  return rules;
}

// --- CSS-in-JS (Emotion / styled-components): nested template ----------------
function toTemplate(rules: Rule[]) {
  const lines = [];
  for (const { rests, decls } of rules) {
    const body = decls.map(({ prop, value }) => `${prop}: ${value};`);
    if (rests.length === 1 && rests[0] === '') {
      lines.push(...body.map((line) => `  ${line}`));
    } else {
      lines.push('', `  ${rests.map((rest) => `&${rest}`).join(',\n  ')} {`);
      lines.push(...body.map((line) => `    ${line}`), '  }');
    }
  }
  return lines.join('\n').replace(/`/g, '\\`');
}

// --- MUI styled(): object syntax ------------------------------------------
const camel = (prop: string) =>
  prop.startsWith('--')
    ? prop
    : prop.replace(/-([a-z])/g, (_: string, letter: string) =>
        letter.toUpperCase(),
      );

function toObject(rules: Rule[], indent = '  ') {
  const lines = [];
  const entries = (decls: Declaration[], pad: string) =>
    decls.map(
      ({ prop, value }) =>
        `${pad}${JSON.stringify(camel(prop)).replace(/^"([a-zA-Z]+)"$/, '$1')}: ${JSON.stringify(value)},`,
    );
  for (const { rests, decls } of rules) {
    if (rests.length === 1 && rests[0] === '') {
      lines.push(...entries(decls, indent));
    } else {
      const key = rests.map((rest) => `&${rest}`).join(', ');
      lines.push(`${indent}${JSON.stringify(key)}: {`);
      lines.push(...entries(decls, indent + '  '), `${indent}},`);
    }
  }
  return lines.join('\n');
}

// --- CSS Modules -----------------------------------------------------------
function toModule(rules: Rule[], header: string) {
  const out = [header];
  for (const { rests, decls } of rules) {
    const selectors = rests.map(
      (rest) =>
        '.picker' +
        // Other classes in the selector belong to the shell (custom cells,
        // headers): keep them global.
        rest.replace(/\.([a-zA-Z][\w-]*)/g, ':global(.$1)'),
    );
    out.push(
      `${selectors.join(',\n')} {`,
      ...decls.map(({ prop, value }) => `  ${prop}: ${value};`),
      '}',
    );
  }
  return out.join('\n') + '\n';
}

// --- Tailwind: arbitrary properties and variants ---------------------------
// Spaces become underscores. Leading whitespace is significant in
// selectors (descendant vs compound), so it is never trimmed there.
function twValue(text: string, where: string, { trim = true } = {}) {
  if (text.includes('_')) {
    throw new Error(`underscore in ${where} cannot be expressed in Tailwind`);
  }
  return (trim ? text.trim() : text).replace(/\s+/g, '_');
}

// Attribute values that are identifiers lose their quotes:
// [data-epr-part='emoji'] -> [data-epr-part=emoji].
const unquoteAttributes = (selector: string) =>
  selector.replace(/=(['"])([\w-]+)\1\]/g, '=$2]');

function toTailwind(rules: Rule[], tokenOverride: Record<string, string> = {}) {
  const classes = [];
  for (const { rests, decls } of rules) {
    for (const rest of rests) {
      const variant =
        rest === ''
          ? ''
          : `[&${twValue(unquoteAttributes(rest), rest, { trim: false })}]:`;
      for (const { prop, value } of decls) {
        const finalValue =
          rest === '' && tokenOverride[prop] ? tokenOverride[prop] : value;
        classes.push(`${variant}[${prop}:${twValue(finalValue, prop)}]`);
      }
    }
  }
  return classes;
}

const quote = (text: string) =>
  text.includes("'") ? JSON.stringify(text) : `'${text}'`;

export const list = (classes: string[]) =>
  `[\n${classes.map((name) => `  ${quote(name)},`).join('\n')}\n].join(' ')`;

/** Everything the stack variants are written from. */
export function stackStyles(css: string, rootClass: string) {
  const rules = parsePicker(css, rootClass);
  const rootDecls =
    rules.find((rule) => rule.rests.length === 1 && rule.rests[0] === '')
      ?.decls ?? [];
  const shadcnTheme: Record<string, string> = {};
  const shadcnTokens: Record<string, string> = {};
  for (const { prop, value } of rootDecls) {
    const variable = SHADCN_TOKENS[prop];
    // Values that reference other variables would not resolve where the
    // theme is declared (outside the picker).
    if (variable && !value.includes('var(')) {
      shadcnTheme[variable] = value;
      shadcnTokens[prop] = `var(${variable})`;
    }
  }
  return {
    template: toTemplate(rules),
    object: toObject(rules),
    tailwind: list(toTailwind(rules)),
    shadcn: list(toTailwind(rules, shadcnTokens)),
    shadcnTheme: JSON.stringify(shadcnTheme, null, 2),
    cssModule: (header: string) => toModule(rules, header),
  };
}
