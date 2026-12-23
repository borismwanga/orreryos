#!/usr/bin/env node
// The moving `mark` wallpaper: one full turn of the ARM mark, as transparent frames per palette.
//   node engine/turntable.mjs   → assets/wallpapers/engine/mark-turn/{a,b,c}/frame-00…47.png (1024 px)
// Every frame is its own Blender render (mark scene, --spin), so hidden lines stay right as it turns; drawn like the
// boot splash (engine/plymouth.mjs), at wallpaper size. The desktops show them over the palette ground, centred like
// the still mark wallpaper (a square of 55 % of the screen's short side): Rainmeter skin Orrery\MarkTurn on Windows,
// the Plasma wallpaper plugin on Linux, the Übersicht layer on macOS.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../design-system/build/raster.mjs';
import { decode, crop, encode } from '../design-system/build/png.mjs';
import { findBlender } from './blender.mjs';
import { withLight } from '../design-system/build/palettes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const PALETTES = withLight(tokens);
const OUT = path.join(ROOT, 'assets/wallpapers/engine/mark-turn');
const S = 1024;                // frame size (px)
const TURN = 48;               // one full turn, 7.5° per frame

// 1. Blender: one render per angle
const blender = findBlender();
const spins = [];
for (let k = 0; k < TURN; k++) {
  const name = `turntable/spin-${String(k).padStart(2, '0')}`;
  execFileSync(blender, ['-b', '--factory-startup', '--python', path.join(HERE, 'blender', 'lines.py'), '--',
    '--scene', 'mark', '--size', `${S}x${S}`, '--spin', String(k * 360 / TURN), '--turntable', '1', '--name', name], { stdio: 'ignore' });
  spins.push(JSON.parse(fs.readFileSync(path.join(HERE, 'out', name, 'lines.json'), 'utf8')).layers);
}
console.log(`blender ${TURN} turntable renders at ${S} px`);

// 2. hidden-line drawing, the boot splash's weights scaled to the frame
const d = polys => polys.filter(p => p.length >= 4).map(p => `M${p[0]} ${p[1]}L${p.slice(2).join(' ')}`).join('');
function frame(L, t) {
  const orb = `rgba(${[1, 3, 5].map(i => parseInt(t.orbit.slice(i, i + 2), 16)).join(',')},${t['orbitAlpha.mid']})`;
  const u = S / 1000 * 1.6;
  const g = (k, stroke, w, dash) => `<path fill="none" stroke="${stroke}" stroke-width="${(w * u).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${(3 * u).toFixed(1)} ${(4 * u).toFixed(1)}"` : ''} d="${d(L[k] || [])}"/>`;
  return g('base.hidden', orb, 0.9, true) + g('signal.hidden', t.accent, 0.9, true) +
    g('base.visible', t.bright, 1.3) + g('signal.visible', t.accent, 1.6);
}

// 3. frames per palette, 8 to a strip, cut apart
for (const [pal, t] of Object.entries(PALETTES)) {
  const dir = path.join(OUT, pal);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let s0 = 0; s0 < TURN; s0 += 8) {
    const chunk = spins.slice(s0, s0 + 8);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S * chunk.length}" height="${S}">` +
      chunk.map((L, j) => `<g transform="translate(${j * S} 0)">${frame(L, t)}</g>`).join('') + '</svg>';
    const strip = decode(rasterise(svg, S * chunk.length, S, path.join(OUT, `.strip-${pal}.png`)));
    chunk.forEach((_, j) => fs.writeFileSync(path.join(dir, `frame-${String(s0 + j).padStart(2, '0')}.png`), encode(crop(strip, j * S, 0, S, S))));
  }
  fs.rmSync(path.join(OUT, `.strip-${pal}.png`), { force: true });
  console.log(`wrote  wallpapers/engine/mark-turn/${pal}/ (${TURN} frames)`);
}
cleanup();
