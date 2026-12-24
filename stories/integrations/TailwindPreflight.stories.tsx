import type { Meta } from '@storybook/react-vite';
import React from 'react';

import EmojiPicker from '../../src';

import './tailwind-preflight.css';

// Not tagged `integration`: it has no design of its own to screenshot. The
// layer order is checked in playwright/tailwind-preflight.spec.ts.
const meta = {
  title: 'Integrations/Tailwind preflight',
  parameters: { layout: 'centered' },
} satisfies Meta;

export default meta;

export function Preflight() {
  return <EmojiPicker cssLayer="epr" className="rounded-none" />;
}
