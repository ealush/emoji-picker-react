import process from 'node:process';
// Guards the React peer floor (>=16.8).
// Fails if src uses any React API newer than hooks-era 16.8, so the
// declared peer range stays justified by actual internal API usage.
// Run: npm run check:react-floor
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = join(__dirname, '..', 'src');

// [pattern, minimum React version that introduced it]
const denied: Array<[RegExp, string]> = [
  [/\buseId\b/, '18.0'],
  [/\buseSyncExternalStore\b/, '18.0'],
  [/\buseInsertionEffect\b/, '18.0'],
  [/\buseTransition\b/, '18.0'],
  [/\buseDeferredValue\b/, '18.0'],
  [/\buseOptimistic\b/, '18.3 canary / 19.0'],
  [/\buseActionState\b/, '19.0'],
  [/from\s+['"]react-dom[^'"]*['"]/, 'banned: no react-dom in src'],
  [
    /react\/jsx-runtime|react\/jsx-dev-runtime/,
    '16.14/17.0 (banned: classic jsx)',
  ],
  [/\bcreateRoot\b|\bhydrateRoot\b/, '18.0 (banned: no react-dom in src)'],
  [/\bflushSync\b/, '18.0 (banned: no react-dom in src)'],
];

// The one use of a newer API: read from the React namespace only if it is
// there, with a useState fallback. The exception is this exact text, once, in
// this one file; any other mention of the name still fails.
export const ALLOWED = {
  file: 'hooks/useOnScroll.ts',
  text: `const safeReact: any = { ...React };
const useExternalStore = safeReact.useSyncExternalStore;

const useScrollValue: (store: ScrollStore) => Position = useExternalStore
  ? (store) => useExternalStore(store.subscribe, store.get, serverScrollTop)
  : (store) => {
      const [value, setValue] = useState(TOP);
      useEffect(() => store.subscribe(() => setValue(store.get())), [store]);
      return value;
    };
`,
};

export function floorViolations(file: string, content: string): string[] {
  // ALLOWED.text has LF endings; a Windows checkout may not.
  const source = content.replace(/\r\n/g, '\n');
  const checked =
    file === ALLOWED.file ? source.replace(ALLOWED.text, '') : source;
  // What the exception declares must not be reachable any other way.
  const rules: typeof denied =
    file === ALLOWED.file
      ? [...denied, [/\buseExternalStore\b|\bsafeReact\b/, '18.0']]
      : denied;
  return rules.flatMap(([pattern, since]) => {
    const match = checked.match(pattern);
    return match ? [`${file}: ${match[0]} [${since}]`] : [];
  });
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      return sourceFiles(full);
    }
    return /\.(ts|tsx)$/.test(entry) ? [full] : [];
  });
}

function main() {
  const violations = sourceFiles(root).flatMap((file) =>
    floorViolations(
      relative(root, file).split(sep).join('/'),
      readFileSync(file, 'utf8'),
    ),
  );

  if (violations.length > 0) {
    console.error(
      'React floor violations (peer requires >=16.8):\n' +
        violations.map((v) => `  - ${v}`).join('\n'),
    );
    process.exit(1);
  }

  console.log(
    'React API floor check passed (src uses React <=16.8 APIs only).',
  );
}

if (require.main === module) {
  main();
}
