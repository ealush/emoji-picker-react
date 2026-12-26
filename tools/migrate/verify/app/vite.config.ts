import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default {
  logLevel: 'warn',
  plugins: [tailwindcss()],
  // shadcn/ui components import `@/lib/utils`.
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  build: { chunkSizeWarningLimit: 2000 },
};
