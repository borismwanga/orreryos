#!/usr/bin/env node
// Orrery still images: the orrery on each palette's ground, for lock screens (and later other platforms' wallpapers).
//   node assets/wallpapers/build.mjs [--date YYYY-MM-DD]
// Planets sit at their heliocentric mean longitudes for the date (default: today), so the picture is a real
// configuration of the solar system on that day, not a decoration. The Moon is placed by its mean longitude.
// Composition keeps the upper third free: Windows and iOS draw their own clock there.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../../design-system/build/raster.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const argDate = process.argv.includes('--date') ? process.argv[process.argv.indexOf('--date') + 1] : null;
const date = argDate ? new Date(`${argDate}T12:00:00Z`) : new Date();
const iso = date.toISOString().slice(0, 10);

// mean longitude at J2000 (deg) and orbital period (days); ring radius as a share of the frame radius
const PLANETS = [
  { name: 'MERCURY', L0: 252.25, T: 87.969,  ring: 0.20, dot: 0.006 },
  { name: 'VENUS',   L0: 181.98, T: 224.701, ring: 0.31, dot: 0.009 },
  { name: 'EARTH',   L0: 100.46, T: 365.256, ring: 0.44, dot: 0.010 },
  { name: 'MARS',    L0: 355.43, T: 686.98,  ring: 0.60, dot: 0.008 },
  { name: 'JUPITER', L0: 34.40,  T: 4332.59, ring: 0.84, dot: 0.016 },
];
const days = (date - Date.UTC(2000, 0, 1, 12)) / 864e5;
const lon = p => ((p.L0 + 360 / p.T * days) % 360 + 360) % 360;
const moonLon = ((218.32 + 13.176396 * days) % 360 + 360) % 360;

const font = fs.readFileSync(path.join(ROOT, 'applications/control-center/fonts/JetBrainsMono-Regular.ttf')).toString('base64');
const f1 = n => +n.toFixed(1);

function scene(W, H, pal) {
  const portrait = H > W;
  const R = (portrait ? W * 0.46 : H * 0.36);                 // frame radius
  const cx = W / 2, cy = portrait ? H * 0.60 : H * 0.60;
  const u = Math.min(W, H) / 1440;                             // 1 at 1440p
  const a = k => tokens.palettes[pal][`orbitAlpha.${k}`];
  const t = tokens.palettes[pal];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
  const orb = k => `rgba(${rgb(t.orbit)},${a(k)})`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>@font-face{font-family:JBM;src:url(data:font/ttf;base64,${font})} text{font-family:JBM,monospace;letter-spacing:.04em}</style>
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<circle cx="${cx}" cy="${cy}" r="${f1(R * 0.97)}" fill="none" stroke="${orb('dim')}" stroke-width="${f1(0.8 * u)}"/>`;
  for (let i = 0; i < 72; i++) {
    const ang = i / 72 * 2 * Math.PI, l = i % 6 ? 0.012 : 0.03, c = Math.cos(ang), sn = Math.sin(ang);
    s += `<line x1="${f1(cx + c * R * (0.97 - l))}" y1="${f1(cy + sn * R * (0.97 - l))}" x2="${f1(cx + c * R * 0.97)}" y2="${f1(cy + sn * R * 0.97)}" stroke="${orb('dim')}" stroke-width="${f1(0.8 * u)}"/>`;
  }
  for (const p of PLANETS) s += `<circle cx="${cx}" cy="${cy}" r="${f1(R * p.ring)}" fill="none" stroke="${orb('mid')}" stroke-width="${f1(0.9 * u)}" stroke-dasharray="${f1(2 * u)} ${f1(5 * u)}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${f1(R * 0.012)}" fill="${orb('hi')}"/>
<circle cx="${cx}" cy="${cy}" r="${f1(R * 0.02)}" fill="none" stroke="${orb('mid')}" stroke-width="${f1(0.7 * u)}"/>
<circle cx="${cx}" cy="${cy}" r="${f1(R * 0.03)}" fill="none" stroke="${orb('dim')}" stroke-width="${f1(0.5 * u)}"/>
<text x="${f1(cx + R * 0.035)}" y="${f1(cy + 4 * u)}" font-size="${f1(11 * u)}" fill="${t.orbitLabelBright}">SUN</text>`;
  for (const p of PLANETS) {
    const L = lon(p) * Math.PI / 180, x = cx + Math.cos(L) * R * p.ring, y = cy - Math.sin(L) * R * p.ring;
    const earth = p.name === 'EARTH';
    s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * p.dot)}" fill="${earth ? t.accent : orb('hi')}"/>
<text x="${f1(x + R * (p.dot + 0.012))}" y="${f1(y - R * (p.dot + 0.012))}" font-size="${f1(11 * u)}" fill="${earth ? t.accent : t.orbitLabel}">${p.name}</text>`;
    if (earth) {
      const M = moonLon * Math.PI / 180;
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * 0.035)}" fill="none" stroke="${orb('dim')}" stroke-width="${f1(0.6 * u)}"/>
<circle cx="${f1(x + Math.cos(M) * R * 0.035)}" cy="${f1(y - Math.sin(M) * R * 0.035)}" r="${f1(R * 0.004)}" fill="${orb('hi')}"/>`;
    }
  }
  const m = 40 * u, fs1 = 12 * u, lh = 18 * u;
  s += `<text x="${f1(m)}" y="${f1(H - m - lh)}" font-size="${f1(fs1)}" fill="${t.header}">// ORRERY OS ${tokens.version}</text>
<text x="${f1(m)}" y="${f1(H - m)}" font-size="${f1(fs1)}" fill="${t.muted}">HELIOCENTRIC · ${iso} · SUN · MERCURY · VENUS · EARTH · MARS · JUPITER</text>
</svg>`;
  return s;
}

const SIZES = [[3840, 2160], [2560, 1440], [1920, 1080], [1080, 1920]];
for (const id of Object.keys(tokens.palettes)) {
  for (const [W, H] of SIZES) rasterise(scene(W, H, id), W, H, path.join(HERE, 'png', `orrery-${id}-${W}x${H}.png`));
  console.log(`wrote  png/orrery-${id}-{${SIZES.map(s => s.join('x')).join(',')}}.png`);
}
fs.writeFileSync(path.join(HERE, 'png', 'DATE'), `${iso}\n`);
cleanup();
