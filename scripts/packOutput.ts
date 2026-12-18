// `npm pack --json` prints an array of entries up to npm 11 and an object
// keyed by package name from npm 12. Both carry the same entry fields
// (filename, integrity, size, unpackedSize, entryCount, files).

export const PACKAGE_NAME = 'emoji-picker-react';

/** The pack entry for `name` from `npm pack --json` output, or undefined. */
export function packEntry(output: unknown, name = PACKAGE_NAME): unknown {
  if (Array.isArray(output)) {
    return (
      output.find(
        (entry: unknown) =>
          typeof entry === 'object' &&
          entry !== null &&
          (entry as { name?: unknown }).name === name,
      ) ?? (output.length === 1 ? output[0] : undefined)
    );
  }
  if (typeof output === 'object' && output !== null) {
    return (output as Record<string, unknown>)[name];
  }
  return undefined;
}

/** The tarball file name from `npm pack --json` output, or undefined. */
export function packFilename(output: unknown, name = PACKAGE_NAME) {
  const entry = packEntry(output, name) as { filename?: unknown } | undefined;
  return typeof entry?.filename === 'string' ? entry.filename : undefined;
}
