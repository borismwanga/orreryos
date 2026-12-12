import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The platform installer writes dist/system.js (this machine's palette and host). Clean dist/ ourselves so a
// rebuild keeps that file, instead of Vite's emptyOutDir which would delete it.
function keepSystemJs(): Plugin {
  return {
    name: 'orrery-keep-system-js',
    buildStart() {
      const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'dist');
      if (!fs.existsSync(dist)) return;
      for (const f of fs.readdirSync(dist)) if (f !== 'system.js') fs.rmSync(path.join(dist, f), { recursive: true, force: true });
    },
  };
}

// base './' so the built page also works opened from disk or as a browser extension
export default defineConfig({
  base: './',
  plugins: [react(), keepSystemJs()],
  server: { fs: { allow: ['../../..'] } },   // tokens and fonts live in design-system/ at the repo root
  build: { outDir: 'dist', emptyOutDir: false, assetsInlineLimit: 0 },
});
