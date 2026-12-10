#!/usr/bin/env node
// Orrery brand build: the ARM mark (chosen 2026-12-10) as SVG masters, PNG ladder, app tiles and favicon.ico.
//   node assets/brand/build.mjs
// Needs Edge or Chrome for rasterising (set ORRERY_CHROME to its path if it isn't found). No npm packages.
//
// The mark sits on a 64×64 grid. Stroke width and dot sizes depend on the rendered size, so every
// export is drawn for its own size (same rule as the logo study): ~1.4 px lines when small, 2 px when large.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(fs.readFileSync(path.join(HERE, '../../design-system/dist/tokens.json'), 'utf8'));

// ── the mark ────────────────────────────────────────────────────────────────

const strokeFor = px => (px <= 32 ? 1.4 : px <= 64 ? 1.6 : 2) * 64 / px;
const r2 = n => +n.toFixed(2);

// ARM: sun at the centre, a 240° orbit arc, a rigid arm carrying the planet at 45°.
function markBody(px, color = 'currentColor') {
  const sw = r2(strokeFor(px)), small = px <= 24;
  return `<path d="M32 6A26 26 0 1 1 9.5 45" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="square"/>` +
    `<line x1="32" y1="32" x2="50.4" y2="13.6" stroke="${color}" stroke-width="${sw}"/>` +
    `<circle cx="50.4" cy="13.6" r="${small ? 5 : 4}" fill="${color}"/>` +
    `<circle cx="32" cy="32" r="${small ? 6 : 5}" fill="${color}"/>`;
}
const markSvg = (px, color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}">${markBody(px, color)}</svg>\n`;

// App tile: full-bleed palette ground, mark at 62% (the OS applies its own corner mask).
function tileSvg(px, pal) {
  const inner = Math.round(px * 0.62), off = (px - inner) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}">` +
    `<rect width="${px}" height="${px}" fill="${pal.bg}"/>` +
    `<svg x="${off}" y="${off}" width="${inner}" height="${inner}" viewBox="0 0 64 64">${markBody(inner, pal.bright)}</svg></svg>\n`;
}

// ── rasterise with headless Edge/Chrome ─────────────────────────────────────

function findBrowser() {
  const c = [process.env.ORRERY_CHROME,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/microsoft-edge'];
  const hit = c.find(p => p && fs.existsSync(p));
  if (!hit) throw new Error('Edge or Chrome not found. Set ORRERY_CHROME to its executable.');
  return hit;
}
const BROWSER = findBrowser();
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'orrery-brand-'));

function rasterise(svg, px, outPng) {
  const page = path.join(TMP, `r${px}.html`);
  fs.writeFileSync(page, `<!doctype html><html><body style="margin:0;background:transparent">${svg.replace(/^<svg /, '<svg style="display:block" ')}</body></html>`);
  execFileSync(BROWSER, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${px},${px}`, `--screenshot=${outPng}`, pathToFileURL(page).href], { stdio: 'ignore' });
  const b = fs.readFileSync(outPng);
  if (b.readUInt32BE(16) !== px || b.readUInt32BE(20) !== px) throw new Error(`${outPng}: expected ${px}×${px}`);
  return b;
}

// ICO containing PNG images (supported since Windows Vista and by every browser).
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ px, data }, i) => {
    const e = 6 + 16 * i;
    head[e] = px >= 256 ? 0 : px; head[e + 1] = px >= 256 ? 0 : px;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map(p => p.data)]);
}

// ── outputs ─────────────────────────────────────────────────────────────────

const out = (...p) => { const f = path.join(HERE, ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };
const write = (rel, data) => { fs.writeFileSync(out(rel), data); console.log('wrote ', rel); };

// SVG masters in currentColor, one per size band: inline them and set `color`.
write('svg/orrery-mark-small.svg', markSvg(16));    // 16–24 px
write('svg/orrery-mark-medium.svg', markSvg(48));   // 32–64 px
write('svg/orrery-mark-large.svg', markSvg(256));   // 128 px and up

// Mark on transparent, in each palette's bright colour.
for (const [id, pal] of Object.entries(tokens.palettes)) {
  for (const px of [16, 24, 32, 48, 64, 128, 256, 512]) {
    rasterise(markSvg(px, pal.bright), px, out(`png/mark-${id}-${px}.png`));
  }
  console.log(`wrote  png/mark-${id}-{16…512}.png`);
  for (const px of [256, 512, 1024]) rasterise(tileSvg(px, pal), px, out(`png/tile-${id}-${px}.png`));
  console.log(`wrote  png/tile-${id}-{256,512,1024}.png`);
}

// favicon / Windows icon: palette A tile, so it shows on light and dark tab bars.
const A = tokens.palettes[tokens.defaultPalette];
write('favicon.ico', ico([16, 32, 48, 256].map(px => ({ px, data: rasterise(tileSvg(px, A), px, path.join(TMP, `f${px}.png`)) }))));

fs.rmSync(TMP, { recursive: true, force: true });
