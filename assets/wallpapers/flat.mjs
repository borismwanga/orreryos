#!/usr/bin/env node
// Flat wallpapers: each palette's ground as a plain image (Plasma and others set wallpapers from images only).
//   node assets/wallpapers/flat.mjs   → assets/wallpapers/flat/ground-{a,b,c}(-light).png (64 × 64, scaled by the desktop)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode } from '../../design-system/build/png.mjs';
import { withLight } from '../../design-system/build/palettes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(fs.readFileSync(path.join(HERE, '../../design-system/dist/tokens.json'), 'utf8'));
fs.mkdirSync(path.join(HERE, 'flat'), { recursive: true });
for (const [id, t] of Object.entries(withLight(tokens))) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(t.bg.slice(i, i + 2), 16)), n = 64, data = Buffer.alloc(n * n * 4);
  for (let i = 0; i < n * n; i++) data.set([r, g, b, 255], i * 4);
  fs.writeFileSync(path.join(HERE, 'flat', `ground-${id}.png`), encode({ width: n, height: n, data }));
  console.log(`wrote  flat/ground-${id}.png  ${t.bg}`);
}
