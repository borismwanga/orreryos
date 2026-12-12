import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the page talks to a local `orrery-control` (server/control) on :8080.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { fs: { allow: ['../../..'] }, proxy: { '/api': 'http://localhost:8080' } },
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 },
});
