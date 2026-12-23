#!/usr/bin/env node
// Orrery icon pack: SVG masters, multi-size .ico per glyph and palette, and a contact sheet.
//   node assets/icons/build.mjs
// Line weight follows the rendered size (as real icon sets do): 1.25 px up to 48 px, then size/48, max 5 px.
// One headless-browser screenshot per size and palette renders every glyph in a strip; the strip is then cut.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../../design-system/build/raster.mjs';
import { decode, crop, encode, ico } from '../../design-system/build/png.mjs';
import { GLYPHS } from './glyphs.mjs';
import { withLight } from '../../design-system/build/palettes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
// a, b, c and a-light, b-light, c-light (light mode, D19: ink line art for light grounds)
const PALETTES = withLight(tokens);
const NAMES = Object.keys(GLYPHS);
const SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256, 512];   // 512: PNG only (macOS folder icons)
const PNG_SIZES = [32, 48, 256, 512];

const strokePx = px => Math.min(5, Math.max(1.25, px / 48));

// one glyph as SVG content on the 24 grid, coloured for a palette
function glyph(name, px, line, accent) {
  const g = GLYPHS[name], sw = +(strokePx(px) * 24 / px).toFixed(3);
  const solid = s => s.replace(/class="solid"/g, `fill="CURRENT" stroke="none"`);
  const lineSvg = solid(g.line).replace(/CURRENT/g, line);
  const sigSvg = solid(g.signal).replace(/CURRENT/g, accent);
  return `<g fill="none" stroke="${line}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter">${lineSvg}</g>` +
         `<g fill="${g.fill ? accent : 'none'}" stroke="${accent}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter">${sigSvg}</g>`;
}

const out = (...p) => { const f = path.join(HERE, ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };

// SVG masters in currentColor (signal uses var(--accent, currentColor) so a page can tint it)
for (const n of NAMES) {
  const body = glyph(n, 48, 'currentColor', 'var(--o-accent, currentColor)');
  fs.writeFileSync(out('svg', `${n}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${body}</svg>\n`);
}
console.log(`wrote  svg/{${NAMES.length} glyphs}.svg`);

// PNG strips → .ico per glyph and palette
for (const [id, pal] of Object.entries(PALETTES)) {
  const images = Object.fromEntries(NAMES.map(n => [n, []]));
  for (const px of SIZES) {
    const W = px * NAMES.length;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${px}" viewBox="0 0 ${24 * NAMES.length} 24">` +
      NAMES.map((n, i) => `<g transform="translate(${24 * i} 0)">${glyph(n, px, pal.bright, pal.accent)}</g>`).join('') + '</svg>';
    const strip = decode(rasterise(svg, W, px, out('.strips', `${id}-${px}.png`)));
    NAMES.forEach((n, i) => {
      const img = crop(strip, i * px, 0, px, px), png = encode(img);
      images[n].push({ px, png, img });
      // plain PNGs for apps that don't read PNG-in-ICO (Windows Terminal profile icons) and for the web
      if (PNG_SIZES.includes(px)) fs.writeFileSync(out('png', id, `${n}-${px}.png`), png);
    });
  }
  for (const n of NAMES) fs.writeFileSync(out("ico", id, `${n}.ico`), ico(images[n].filter(i => i.px <= 256)));   // .ico stops at 256
  console.log(`wrote  ico/${id}/{${NAMES.length} glyphs}.ico  (${SIZES.filter(px => px <= 256).join(", ")} px) + png`);
}
fs.rmSync(path.join(HERE, '.strips'), { recursive: true, force: true });

// contact sheet: every glyph at 16, 32 and 64 px, one band per palette
{
  const cell = 120, W = cell * NAMES.length / 2 + 80, band = 2 * 150 + 60, H = band * Object.keys(PALETTES).length;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  const half = Math.ceil(NAMES.length / 2);
  Object.entries(PALETTES).forEach(([id, pal], b) => {
    const y0 = b * band;
    s += `<rect y="${y0}" width="${W}" height="${band}" fill="${pal.bg}"/>`;
    s += `<text x="40" y="${y0 + 36}" font-family="OpenMono Nerd, monospace" font-size="13" fill="${pal.header}">// ICONS — PALETTE ${id.toUpperCase()}</text>`;
    NAMES.forEach((n, i) => {
      const x = 40 + (i % half) * cell, y = y0 + 60 + Math.floor(i / half) * 150;
      s += `<svg x="${x}" y="${y}" width="64" height="64" viewBox="0 0 24 24">${glyph(n, 64, pal.bright, pal.accent)}</svg>`;
      s += `<svg x="${x + 72}" y="${y + 16}" width="32" height="32" viewBox="0 0 24 24">${glyph(n, 32, pal.bright, pal.accent)}</svg>`;
      s += `<svg x="${x + 72}" y="${y + 52}" width="16" height="16" viewBox="0 0 24 24">${glyph(n, 16, pal.bright, pal.accent)}</svg>`;
      s += `<text x="${x}" y="${y + 92}" font-family="OpenMono Nerd, monospace" font-size="11" fill="${pal.muted}">${n.toUpperCase()}</text>`;
    });
  });
  rasterise(s + '</svg>', W, H, out('contact-sheet.png'));
  console.log('wrote  contact-sheet.png');
}
cleanup();
