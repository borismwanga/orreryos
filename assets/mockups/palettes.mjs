#!/usr/bin/env node
// The three palettes as one card, from the generated tokens (docs/images/palettes.png, used by the README).
//   node assets/mockups/palettes.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../../design-system/build/raster.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const font = fs.readFileSync(path.join(ROOT, 'design-system/fonts/subset/OpenMonoNerd-Regular.ttf')).toString('base64');
const NAMES = { a: 'A · STRICT MONO — DEFAULT', b: 'B · BLUE', c: 'C · MONO + SIGNAL' };
const SW = ['bg', 'surface', 'line', 'muted', 'header', 'key', 'text', 'bright', 'accent', 'warn', 'danger'];

const colW = 520, H = 470, W = colW * 3;
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>@font-face{font-family:JBM;src:url(data:font/ttf;base64,${font})} text{font-family:JBM,monospace;letter-spacing:.04em}</style>`;
Object.entries(tokens.palettes).forEach(([id, t], i) => {
  const x = i * colW;
  s += `<rect x="${x}" width="${colW}" height="${H}" fill="${t.bg}"/>
<text x="${x + 36}" y="52" font-size="15" fill="${t.header}">// PALETTE ${NAMES[id]}</text>
<line x1="${x + 36}" y1="68" x2="${x + 116}" y2="68" stroke="${t.line}"/>`;
  SW.forEach((k, j) => {
    const cx = x + 36 + (j % 4) * 116, cy = 96 + Math.floor(j / 4) * 74;
    s += `<rect x="${cx}" y="${cy}" width="34" height="34" fill="${t[k]}" stroke="${t.line}"/>
<text x="${cx + 44}" y="${cy + 14}" font-size="11" fill="${t.key}">${k === 'bg' ? 'ground' : k}</text>
<text x="${cx + 44}" y="${cy + 30}" font-size="10" fill="${t.muted}">${t[k].toUpperCase()}</text>`;
  });
  const y = 340;
  s += `<text x="${x + 36}" y="${y}" font-size="13" fill="${t.key}">CPU.LOAD</text><text x="${x + 160}" y="${y}" font-size="13" fill="${t.bright}">33%</text>
<rect x="${x + 230}" y="${y - 10}" width="250" height="6" fill="${t.line}"/><rect x="${x + 230}" y="${y - 10}" width="${250 * 0.33}" height="6" fill="${t.accent}"/>
<text x="${x + 36}" y="${y + 26}" font-size="13" fill="${t.key}">SOL</text><circle cx="${x + 166}" cy="${y + 21}" r="4" fill="${t.ok}"/><text x="${x + 180}" y="${y + 26}" font-size="13" fill="${t.bright}">8 / 8 UP</text>
<rect x="${x + 36}" y="${y + 48}" width="444" height="40" fill="none" stroke="${t.accent}"/>
<text x="${x + 52}" y="${y + 73}" font-size="13" fill="${t.accent}">▸</text><text x="${x + 72}" y="${y + 73}" font-size="13" fill="${t.text}">orrery engine</text>
<rect x="${x + 192}" y="${y + 60}" width="8" height="16" fill="${t.accent}"/>`;
});
rasterise(s + '</svg>', W, H, path.join(ROOT, 'docs/images/palettes.png'));
console.log('wrote  docs/images/palettes.png');
cleanup();
