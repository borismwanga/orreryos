#!/usr/bin/env node
// Orrery mobile icon pack (iOS / iPadOS home screen): one 1024×1024 PNG per app and palette, plus a contact sheet.
//   node assets/icons/build-mobile.mjs
// Each icon: the palette ground, a faint orbit ring with four ticks, the glyph in the middle (signal in the accent).
// Square and full-bleed: iOS applies its own rounded mask. Apple doesn't let third parties replace app icons, so the
// icons are applied as Shortcuts home-screen bookmarks (see assets/icons/mobile/README.md). watchOS has no way to
// change app icons at all; the watch gets faces and wallpapers instead (assets/wallpapers).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../../design-system/build/raster.mjs';
import { GLYPHS, MOBILE_GLYPHS } from './glyphs.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const ALL = { ...GLYPHS, ...MOBILE_GLYPHS };

// app (file name) → glyph. Apple's apps first, then the ones used on SOL's devices.
export const APPS = [
  ['phone', 'phone'], ['messages', 'chat'], ['mail', 'mail'], ['safari', 'browser'], ['camera', 'camera'],
  ['photos', 'pictures'], ['music', 'music'], ['maps', 'maps'], ['weather', 'weather'], ['clock', 'clock'],
  ['calendar', 'calendar'], ['notes', 'notes'], ['reminders', 'reminders'], ['settings', 'settings'],
  ['app-store', 'store'], ['files', 'folder'], ['health', 'health'], ['wallet', 'wallet'], ['home', 'home'],
  ['shortcuts', 'shortcuts'], ['calculator', 'calculator'], ['contacts', 'contacts'], ['watch', 'watch'],
  ['podcasts', 'podcasts'], ['fitness', 'fitness'], ['tv', 'videos'], ['find-my', 'search'], ['passwords', 'lock'],
  ['termius', 'terminal'], ['parsec', 'computer'], ['code', 'code'], ['games', 'game'], ['downloads', 'downloads'],
  ['orrery-home', 'orrery'], ['orrery-control', 'network'],
];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');

// the glyph on the 24 grid; sw in grid units
function glyph(name, line, accent, sw) {
  const g = ALL[name];
  const solid = s => s.replace(/class="solid"/g, `fill="${'CUR'}" stroke="none"`);
  return `<g fill="none" stroke="${line}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter">${solid(g.line).replace(/CUR/g, line)}</g>` +
    `<g fill="${g.fill ? accent : 'none'}" stroke="${accent}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter">${solid(g.signal).replace(/CUR/g, accent)}</g>`;
}

// one icon as SVG content in a size×size box
export function icon(name, pal, size = 1024) {
  const t = tokens.palettes[pal], k = size / 1024;
  const orb = a => `rgba(${rgb(t.orbit)},${t[`orbitAlpha.${a}`]})`;
  const r = 380 * k, c = size / 2, tick = 26 * k;
  let s = `<rect width="${size}" height="${size}" fill="${t.bg}"/>
<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${orb('dim')}" stroke-width="${3 * k}"/>`;
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    s += `<line x1="${c + dx * (r - tick)}" y1="${c + dy * (r - tick)}" x2="${c + dx * r}" y2="${c + dy * r}" stroke="${orb('mid')}" stroke-width="${3 * k}"/>`;
  }
  const g = 512 * k, off = (size - g) / 2;
  return s + `<g transform="translate(${off} ${off}) scale(${g / 24})">${glyph(name, t.bright, t.accent, 0.95)}</g>`;
}

const out = (...p) => { const f = path.join(HERE, 'mobile', ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const pals = Object.keys(tokens.palettes);
  for (const pal of pals) {
    for (const [app, g] of APPS) {
      rasterise(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${icon(g, pal)}</svg>`,
        1024, 1024, out(pal, `${app}.png`));
    }
    console.log(`wrote  mobile/${pal}/{${APPS.length} apps}.png  (1024 px)`);
  }

  // contact sheet: every app icon at 120 px with the iOS corner mask, one band per palette
  const font = fs.readFileSync(path.join(ROOT, 'design-system/fonts/subset/OpenMonoNerd-Regular.ttf')).toString('base64');
  const cols = 12, cell = 150, rows = Math.ceil(APPS.length / cols), band = 70 + rows * 170;
  const W = 60 + cols * cell, H = band * pals.length;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>@font-face{font-family:JBM;src:url(data:font/ttf;base64,${font})} text{font-family:JBM,monospace;letter-spacing:.04em}</style>
<defs><clipPath id="sq"><rect width="120" height="120" rx="27"/></clipPath></defs>`;
  pals.forEach((pal, b) => {
    const t = tokens.palettes[pal], y0 = b * band;
    s += `<rect y="${y0}" width="${W}" height="${band}" fill="${t.bg}"/>
<text x="30" y="${y0 + 40}" font-size="14" fill="${t.header}">// MOBILE ICONS — PALETTE ${pal.toUpperCase()} · ${APPS.length} APPS · 1024 PX</text>`;
    APPS.forEach(([app, g], i) => {
      const x = 30 + (i % cols) * cell, y = y0 + 64 + Math.floor(i / cols) * 170;
      s += `<g transform="translate(${x} ${y})"><g clip-path="url(#sq)"><svg width="120" height="120" viewBox="0 0 1024 1024">${icon(g, pal)}</svg></g>
<rect width="120" height="120" rx="27" fill="none" stroke="rgba(${rgb(t.orbit)},${t['orbitAlpha.dim']})"/></g>
<text x="${x + 60}" y="${y + 142}" font-size="11" text-anchor="middle" fill="${t.muted}">${app.toUpperCase()}</text>`;
    });
  });
  rasterise(s + '</svg>', W, H, out('contact-sheet.png'));
  console.log('wrote  mobile/contact-sheet.png');
  cleanup();
}
