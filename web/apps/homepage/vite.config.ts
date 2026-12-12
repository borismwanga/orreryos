import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built page also works opened from disk or from a browser extension
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { fs: { allow: ['../../..'] } },   // tokens and fonts live in design-system/ at the repo root
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 },
});
