import { expect, it } from 'vitest';

import { mergeReactImports } from '../scripts/mergeReactImports';

it('leaves one React import of each form and renames the other bindings', () => {
  const merged = mergeReactImports(
    [
      'import * as React from "react";',
      'import React2 from "react";',
      'import { useState as useState2, useRef } from "react";',
      'import * as React3 from "react";',
      'import React4 from "react";',
      'import { useState as useState3 } from "react";',
      'import { flushSync } from "react-dom";',
      'export const a = React3.createElement(React4, { useState3: useState3(0).useState3 });',
    ].join('\n'),
  );

  expect(merged).toBe(
    [
      'import * as React from "react";',
      'import React2 from "react";',
      'import { useState as useState2, useRef } from "react";',
      '',
      '',
      '',
      '',
      '',
      'import { flushSync } from "react-dom";',
      'export const a = React.createElement(React2, { useState3: useState2(0).useState3 });',
    ].join('\n'),
  );
});

it('leaves code without React imports alone', () => {
  const code = 'export const a = 1;\n';
  expect(mergeReactImports(code)).toBe(code);
});
