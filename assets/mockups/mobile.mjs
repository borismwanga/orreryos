#!/usr/bin/env node
// Layout references for Apple devices: iPhone lock and home screen, iPad home screen, Apple Watch (Photos face).
//   node assets/mockups/mobile.mjs        → docs/design-system/previews/mobile/overview-{a,b,c}.png
// Uses the real mobile wallpapers (assets/wallpapers/mobile) and icons (assets/icons/build-mobile.mjs).
// These are design references with sample content, not screenshots: iOS draws the clock in its own fonts, and the
// Orrery widget only exists once an app is built (Phase 7).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../../design-system/build/raster.mjs';
import { icon, APPS } from '../icons/build-mobile.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const font = fs.readFileSync(path.join(ROOT, 'design-system/fonts/subset/OpenMonoNerd-Regular.ttf')).toString('base64');
const OUT = path.join(ROOT, 'docs/design-system/previews/mobile');
const glyphOf = Object.fromEntries(APPS);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const wall = (pal, size) => `data:image/png;base64,${fs.readFileSync(path.join(ROOT, `assets/wallpapers/mobile/orrery-${pal}-${size}.png`)).toString('base64')}`;
let clipN = 0;

// an app icon with the iOS corner mask and its label below
function app(name, x, y, s, t, label = true, fsz = s * 0.19) {
  const id = `c${clipN++}`;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.225}"/></clipPath>
<g clip-path="url(#${id})"><svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 1024 1024">${icon(glyphOf[name], t.id)}</svg></g>
<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.225}" fill="none" stroke="rgba(${rgb(t.orbit)},${t['orbitAlpha.dim']})" stroke-width="${s / 120}"/>` +
    (label ? `<text x="${x + s / 2}" y="${y + s + fsz * 1.45}" font-size="${fsz}" text-anchor="middle" fill="${t.text}">${name.replace(/-/g, ' ').toUpperCase()}</text>` : '');
}

const glass = (x, y, w, h, r, t) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="rgba(${rgb(t.bright)},0.07)" stroke="rgba(${rgb(t.bright)},0.10)" stroke-width="2"/>`;

// a device frame around a screen of W×H; content is drawn in screen coordinates
function device(W, H, radius, bezel, content, t) {
  const id = `s${clipN++}`;
  return `<rect x="${-bezel}" y="${-bezel}" width="${W + 2 * bezel}" height="${H + 2 * bezel}" rx="${radius + bezel}" fill="#050505" stroke="rgba(${rgb(t.bright)},0.25)" stroke-width="3"/>
<clipPath id="${id}"><rect width="${W}" height="${H}" rx="${radius}"/></clipPath><g clip-path="url(#${id})">${content}</g>`;
}

// the Orrery widget concept: mini orrery, date, SOL state (build later)
function widget(x, y, w, h, t, s) {
  const orb = a => `rgba(${rgb(t.orbit)},${t[`orbitAlpha.${a}`]})`;
  const cx = x + h / 2, cy = y + h / 2, R = h * 0.36;
  let g = glass(x, y, w, h, h * 0.16, t);
  for (const [k, ang] of [[0.35, 2.1], [0.6, 4.4], [1, 0.9]]) {
    g += `<circle cx="${cx}" cy="${cy}" r="${R * k}" fill="none" stroke="${orb('mid')}" stroke-width="${s * 1.2}" stroke-dasharray="${s * 2} ${s * 5}"/>
<circle cx="${cx + Math.cos(ang) * R * k}" cy="${cy - Math.sin(ang) * R * k}" r="${s * (k === 0.6 ? 7 : 5)}" fill="${k === 0.6 ? t.accent : orb('hi')}"/>`;
  }
  g += `<circle cx="${cx}" cy="${cy}" r="${s * 6}" fill="${orb('hi')}"/>`;
  const tx = x + h * 1.02, f = h * 0.1;
  return g + `<text x="${tx}" y="${y + h * 0.27}" font-size="${f * 0.8}" fill="${t.header}">// ORRERY · 0xP61</text>
<text x="${tx}" y="${y + h * 0.5}" font-size="${f * 1.6}" fill="${t.bright}">SAT 13 DEC</text>
<text x="${tx}" y="${y + h * 0.68}" font-size="${f * 0.85}" fill="${t.text}">SOL <tspan fill="${t.accent}">●</tspan> 8 / 8 UP</text>
<text x="${tx}" y="${y + h * 0.84}" font-size="${f * 0.7}" fill="${t.muted}">WIDGET · BUILD LATER</text>`;
}

function iphoneLock(t) {
  const W = 1290, H = 2796;
  let c = `<image href="${wall(t.id, '1290x2796')}" width="${W}" height="${H}"/>
<rect x="${W / 2 - 190}" y="38" width="380" height="110" rx="55" fill="#000"/>
<text x="${W / 2}" y="330" font-size="58" text-anchor="middle" fill="${t.text}">SATURDAY 13 DECEMBER</text>
<text x="${W / 2}" y="640" font-size="300" text-anchor="middle" fill="${t.id === 'a' ? t.bright : t.accent}" letter-spacing="-6">21:47</text>`;
  // lock-screen widgets: two circular, one rectangular
  const orb = a => `rgba(${rgb(t.orbit)},${t[`orbitAlpha.${a}`]})`;
  for (const [i, lbl, v] of [[0, 'BAT', 0.82], [1, 'SOL', 1]]) {
    const cx = 255 + i * 250, cy = 830;
    c += `<circle cx="${cx}" cy="${cy}" r="92" fill="rgba(${rgb(t.bright)},0.07)"/>
<circle cx="${cx}" cy="${cy}" r="72" fill="none" stroke="${orb('dim')}" stroke-width="12"/>
<circle cx="${cx}" cy="${cy}" r="72" fill="none" stroke="${i ? t.accent : t.bright}" stroke-width="12" stroke-dasharray="${v * 452} 999" transform="rotate(-90 ${cx} ${cy})"/>
<text x="${cx}" y="${cy + 16}" font-size="44" text-anchor="middle" fill="${t.bright}">${i ? '8/8' : '82'}</text>
<text x="${cx}" y="${cy + 150}" font-size="30" text-anchor="middle" fill="${t.muted}">${lbl}</text>`;
  }
  c += glass(645, 738, 420, 184, 40, t) + `<text x="680" y="800" font-size="34" fill="${t.header}">// NEXT</text>
<text x="680" y="858" font-size="46" fill="${t.bright}">09:30 STANDUP</text><text x="680" y="900" font-size="30" fill="${t.muted}">CALENDAR</text>`;
  for (const x of [170, W - 170]) c += `<circle cx="${x}" cy="${H - 230}" r="78" fill="rgba(${rgb(t.bright)},0.10)"/>`;
  c += `<rect x="${W / 2 - 220}" y="${H - 52}" width="440" height="14" rx="7" fill="${t.bright}"/>`;
  return { W, H, svg: device(W, H, 170, 34, c, t) };
}

function iphoneHome(t) {
  const W = 1290, H = 2796, s = 192, pitch = (W - 2 * 105 - s) / 3;
  let c = `<image href="${wall(t.id, '1290x2796')}" width="${W}" height="${H}"/>
<rect x="${W / 2 - 190}" y="38" width="380" height="110" rx="55" fill="#000"/>
<text x="150" y="120" font-size="52" fill="${t.bright}">21:47</text>` + widget(105, 230, W - 210, 470, t, 2.4);
  const rows = [['calendar', 'clock', 'weather', 'maps'], ['photos', 'camera', 'notes', 'reminders'],
    ['files', 'settings', 'app-store', 'health'], ['termius', 'parsec', 'orrery-home', 'orrery-control']];
  rows.forEach((r, j) => r.forEach((n, i) => { c += app(n, 105 + i * pitch, 820 + j * 330, s, t, true, 34); }));
  c += `<circle cx="${W / 2 - 22}" cy="2300" r="10" fill="${t.bright}"/><circle cx="${W / 2 + 22}" cy="2300" r="10" fill="rgba(${rgb(t.bright)},0.35)"/>`;
  c += glass(45, 2400, W - 90, 300, 110, t);
  ['phone', 'safari', 'messages', 'music'].forEach((n, i) => { c += app(n, 105 + i * pitch, 2454, s, t, false); });
  c += `<rect x="${W / 2 - 220}" y="${H - 52}" width="440" height="14" rx="7" fill="${t.bright}"/>`;
  return { W, H, svg: device(W, H, 170, 34, c, t) };
}

function ipadHome(t) {
  const W = 2732, H = 2048, s = 200;
  let c = `<image href="${wall(t.id, '2732x2732')}" x="0" y="${-(2732 - H) / 2}" width="2732" height="2732"/>
<text x="90" y="80" font-size="44" fill="${t.bright}">21:47  SAT 13 DEC</text>` + widget(110, 190, 1000, 440, t, 2.3);
  const grid = [['calendar', 'clock', 'weather', 'maps', 'photos'], ['notes', 'reminders', 'files', 'settings', 'app-store'],
    ['termius', 'parsec', 'code', 'orrery-home', 'orrery-control']];
  grid.forEach((r, j) => r.forEach((n, i) => { c += app(n, 1250 + i * 290, 200 + j * 330, s, t, true, 27); }));
  c += glass(W / 2 - 860, H - 290, 1720, 250, 80, t);
  ['phone', 'safari', 'messages', 'mail', 'music', 'camera'].forEach((n, i) => { c += app(n, W / 2 - 800 + i * 270, H - 265, s, t, false); });
  return { W, H, svg: device(W, H, 60, 60, c, t) };
}

function watch(t) {
  const W = 416, H = 496;
  const c = `<image href="${wall(t.id, '416x496')}" width="${W}" height="${H}"/>
<text x="${W - 34}" y="102" font-size="86" text-anchor="end" fill="${t.id === 'a' ? t.bright : t.accent}" letter-spacing="-2">21:47</text>
<text x="${W - 36}" y="140" font-size="22" text-anchor="end" fill="${t.text}">SAT 13</text>
<text x="34" y="${H - 30}" font-size="20" fill="${t.muted}">SOL 8/8</text>`;
  return { W, H, svg: device(W, H, 96, 30, c, t) };
}

fs.mkdirSync(OUT, { recursive: true });
for (const pal of Object.keys(tokens.palettes)) {
  const t = { ...tokens.palettes[pal], id: pal };
  const lock = iphoneLock(t), home = iphoneHome(t), pad = ipadHome(t), w = watch(t);
  const sP = 0.5, sI = 0.42, sW = 1.0, top = 120, gap = 80;
  const xLock = 60 + 34 * sP, xHome = xLock + (lock.W + 68) * sP + gap, xPad = xHome + (home.W + 68) * sP + gap + 30 * sI;
  const yWatch = top + (pad.H + 120) * sI + 70, xWatch = xPad + ((pad.W) * sI - w.W * sW) / 2;
  const W = Math.round(xPad + (pad.W + 60) * sI + 60);
  const H = Math.round(Math.max(top + (lock.H + 68) * sP, yWatch + (w.H + 30) * sW + 40) + 110);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>@font-face{font-family:JBM;src:url(data:font/ttf;base64,${font})} text{font-family:JBM,monospace;letter-spacing:.04em}</style>
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<text x="60" y="64" font-size="26" fill="${t.header}">// ORRERY OS ${tokens.version} — APPLE · LAYOUT REFERENCE · PALETTE ${pal.toUpperCase()}</text>
<text x="60" y="98" font-size="18" fill="${t.muted}">SAMPLE CONTENT · IOS DRAWS THE CLOCK IN ITS OWN FONTS · THE ORRERY WIDGET NEEDS AN APP (BUILD LATER)</text>
<g transform="translate(${xLock} ${top + 34 * sP}) scale(${sP})">${lock.svg}</g>
<g transform="translate(${xHome} ${top + 34 * sP}) scale(${sP})">${home.svg}</g>
<g transform="translate(${xPad} ${top + 60 * sI}) scale(${sI})">${pad.svg}</g>
<g transform="translate(${xWatch} ${yWatch}) scale(${sW})">${w.svg}</g>
${[[xLock, 'IPHONE · LOCK SCREEN · 0xP61'], [xHome, 'IPHONE · HOME SCREEN'], [xPad, 'IPAD · HOME SCREEN · 0xT11']]
    .map(([x, l]) => `<text x="${x}" y="${H - 40}" font-size="18" fill="${t.muted}">${l}</text>`).join('')}
<text x="${xWatch}" y="${yWatch + (w.H + 30) * sW + 36}" font-size="18" fill="${t.muted}">APPLE WATCH · PHOTOS FACE · 0xW46</text>
</svg>`;
  rasterise(svg, W, H, path.join(OUT, `overview-${pal}.png`));
  console.log(`wrote  previews/mobile/overview-${pal}.png  (${W}×${H})`);
}
cleanup();
