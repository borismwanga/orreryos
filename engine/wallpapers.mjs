#!/usr/bin/env node
// Engine wallpapers: a 3D scene (hidden-line) on each palette's ground, for desktops and phones.
//   node engine/wallpapers.mjs [--scene orrery|mark] [--date YYYY-MM-DD]
//     → assets/wallpapers/engine/<scene>3d-<palette>-<W>x<H>.png   (orrery: real positions for the date; mark: the ARM logo)
// Blender renders the scene at each exact size (so lines and labels are sharp), then the drawing is placed in the
// lower part of the frame: the top stays free for the clock (lock screens, iOS), like assets/wallpapers.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../design-system/build/raster.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const font = fs.readFileSync(path.join(ROOT, 'design-system/fonts/JetBrainsMono-Regular.ttf')).toString('base64');
const dateArg = process.argv.includes('--date') ? ['--date', process.argv[process.argv.indexOf('--date') + 1]] : [];
const SCENE = process.argv.includes('--scene') ? process.argv[process.argv.indexOf('--scene') + 1] : 'orrery';
if (!['orrery', 'mark'].includes(SCENE)) throw new Error(`unknown scene ${SCENE} (orrery or mark)`);
const CAPTION = { orrery: date => `HELIOCENTRIC · ${date} · SUN → SATURN · NOT TO SCALE`, mark: () => 'ARM MARK · 3D · HIDDEN-LINE' }[SCENE];
const OUT = path.join(ROOT, 'assets/wallpapers/engine');

// size, drawing scale, centre height (share of H), footer
const SIZES = [
  { W: 3840, H: 2160, s: 0.9, cy: 0.6, footer: true },
  { W: 2560, H: 1440, s: 0.9, cy: 0.6, footer: true },
  { W: 1920, H: 1080, s: 0.9, cy: 0.6, footer: true },
  { W: 1080, H: 1920, s: 1.12, cy: 0.62, footer: true },   // portrait side screens
  { W: 1290, H: 2796, s: 1.12, cy: 0.64, footer: false },  // iPhone (lock-screen buttons sit in the bottom corners)
];

fs.mkdirSync(OUT, { recursive: true });
let date = '';
for (const { W, H, s, cy, footer } of SIZES) {
  const name = `${SCENE}-wall-${W}x${H}`;
  // landscape renders use a wide frame; portrait ones a frame as wide as the screen with the scene fitted to it
  // render frame: the orrery spans the width; the mark is an emblem, a square of ~55 % of the short side
  const side = Math.round(Math.min(W, H) * 0.55);
  const [rw, rhgt] = SCENE === 'mark' ? [side, side] : [W, Math.round(H > W ? W * 0.62 : H)];
  const sc = SCENE === 'mark' ? 1 : s, cyy = SCENE === 'mark' ? (H > W ? 0.6 : 0.56) : cy;
  execFileSync(process.execPath, [path.join(HERE, 'build.mjs'), SCENE, '--size', `${rw}x${rhgt}`, '--name', name, ...dateArg], { stdio: 'ignore' });
  const meta = JSON.parse(fs.readFileSync(path.join(HERE, 'out', name, 'lines.json'), 'utf8'));
  date = meta.meta?.date ?? date;
  const rh = meta.height;
  for (const pal of Object.keys(tokens.palettes)) {
    const t = tokens.palettes[pal];
    const inner = fs.readFileSync(path.join(HERE, 'out', name, `hidden-line-${pal}.svg`), 'utf8')
      .replace(/^[\s\S]*?<rect width="\d+" height="\d+" fill="[^"]+"\/>/, '').replace(/<\/svg>\s*$/, '');
    const tx = (W - rw * sc) / 2, ty = H * cyy - (rh * sc) / 2;
    const u = Math.min(W, H) / 1440, m = 40 * u;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>@font-face{font-family:JBM;src:url(data:font/ttf;base64,${font})} text{font-family:JBM,monospace;letter-spacing:.04em}</style>
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${sc})">${inner}</g>
${footer ? `<text x="${m}" y="${H - m - 18 * u}" font-size="${12 * u}" fill="${t.header}">// ORRERY OS ${tokens.version} — ENGINE</text>
<text x="${m}" y="${H - m}" font-size="${12 * u}" fill="${t.muted}">${CAPTION(date)}</text>` : ''}
</svg>`;
    rasterise(svg, W, H, path.join(OUT, `${SCENE}3d-${pal}-${W}x${H}.png`));
  }
  console.log(`wrote  wallpapers/engine/${SCENE}3d-{a,b,c}-${W}x${H}.png`);
}
if (SCENE === 'orrery') fs.writeFileSync(path.join(OUT, 'DATE'), `${date}\n`);
cleanup();
