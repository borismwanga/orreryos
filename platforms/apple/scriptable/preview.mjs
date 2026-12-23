#!/usr/bin/env node
// Preview the Scriptable widget on a PC: runs Orrery.js against stand-ins for Scriptable's API (widget tree → HTML,
// DrawContext → SVG) and writes docs/design-system/previews/mobile/widgets-<palette>(-light).html (+ .png with --png):
// each palette in the phone's dark and light appearance (Color.dynamic resolves to the one being previewed).
// SOL data is fetched live from Orrery Home (--url, default http://192.168.1.41:3012); the calendar event and the
// battery level are SAMPLES, marked as such on the sheet.
//   node platforms/apple/scriptable/preview.mjs [--url http://…] [--offline] [--png]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const argv = process.argv.slice(2);
const URL = argv.includes('--url') ? argv[argv.indexOf('--url') + 1] : 'http://192.168.1.41:3012';
const OFFLINE = argv.includes('--offline');
const OUT = path.join(ROOT, 'docs/design-system/previews/mobile');
const code = fs.readFileSync(path.join(HERE, 'Orrery.js'), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orrery-scriptable-'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ── stand-ins ───────────────────────────────────────────────────────────────
let APPEARANCE = 'dark';   // the appearance being previewed
class Color {
  constructor(hex, a = 1) { this.hex = hex; this.alpha = a; }
  css() { return this.alpha === 1 ? this.hex : `${this.hex}${Math.round(this.alpha * 255).toString(16).padStart(2, '0')}`; }
  static dynamic(light, dark) { return { css: () => (APPEARANCE === 'light' ? light : dark).css() }; }
}
class Size { constructor(w, h) { this.width = w; this.height = h; } }
class Rect { constructor(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } }
class Point { constructor(x, y) { this.x = x; this.y = y; } }
const Font = {
  regularMonospacedSystemFont: size => ({ size, weight: 400 }),
  mediumMonospacedSystemFont: size => ({ size, weight: 500 }),
};
class DrawContext {
  constructor() { this.ops = []; this.fill = '#000'; this.stroke = '#000'; this.lw = 1; this.font = { size: 10, weight: 400 }; this.tc = '#fff'; this.align = 'start'; }
  setFillColor(c) { this.fill = c.css(); } setStrokeColor(c) { this.stroke = c.css(); } setLineWidth(w) { this.lw = w; }
  setFont(f) { this.font = f; } setTextColor(c) { this.tc = c.css(); } setTextAlignedCenter() { this.align = 'middle'; }
  fillEllipse(r) { this.ops.push(`<ellipse cx="${r.x + r.width / 2}" cy="${r.y + r.height / 2}" rx="${r.width / 2}" ry="${r.height / 2}" fill="${this.fill}"/>`); }
  strokeEllipse(r) { this.ops.push(`<ellipse cx="${r.x + r.width / 2}" cy="${r.y + r.height / 2}" rx="${r.width / 2}" ry="${r.height / 2}" fill="none" stroke="${this.stroke}" stroke-width="${this.lw}"/>`); }
  drawTextInRect(t, r) {
    const x = this.align === 'middle' ? r.x + r.width / 2 : r.x;
    this.ops.push(`<text x="${x}" y="${r.y + this.font.size}" font-size="${this.font.size}" font-weight="${this.font.weight}" fill="${this.tc}" text-anchor="${this.align}" font-family="SF Mono, OpenMono Nerd, monospace">${esc(t)}</text>`);
  }
  getImage() { return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${this.size.width}" height="${this.size.height}">${this.ops.join('')}</svg>`, size: this.size }; }
}
class Stack {
  constructor(dir = 'column') { this.dir = dir; this.items = []; this.pad = [0, 0, 0, 0]; this.align = ''; }
  layoutVertically() { this.dir = 'column'; } layoutHorizontally() { this.dir = 'row'; }
  centerAlignContent() { this.align = 'center'; } setPadding(t, l, b, r) { this.pad = [t, l, b, r]; }
  addStack() { const s = new Stack('row'); this.items.push(s); return s; }
  addSpacer(n) { this.items.push({ spacer: n ?? null }); }
  addText(t) { const x = { text: t, font: { size: 15, weight: 400 }, textColor: null }; this.items.push(x); return x; }
  addImage(img) { const x = { img, imageSize: img.size, tintColor: null, centerAlignImage() {} }; this.items.push(x); return x; }
  html() {
    const kids = this.items.map(i => i instanceof Stack ? i.html()
      : 'spacer' in i ? `<div style="${i.spacer == null ? 'flex:1' : `flex:0 0 ${i.spacer}px`}"></div>`
      : 'text' in i ? `<div style="font:${i.font.weight} ${i.font.size}px 'SF Mono','OpenMono Nerd',monospace;color:${i.textColor ? i.textColor.css() : '#fff'};white-space:pre;letter-spacing:.02em">${esc(i.text)}</div>`
      : i.tintColor   // a tinted image: its alpha as a mask over the tint colour, as iOS draws a template image
        ? `<div style="width:${i.imageSize.width}px;height:${i.imageSize.height}px;flex:none;background:${i.tintColor.css()};-webkit-mask:url(data:image/svg+xml;base64,${Buffer.from(i.img.svg).toString('base64')}) center/contain no-repeat;mask:url(data:image/svg+xml;base64,${Buffer.from(i.img.svg).toString('base64')}) center/contain no-repeat"></div>`
        : `<img style="width:${i.imageSize.width}px;height:${i.imageSize.height}px" src="data:image/svg+xml;base64,${Buffer.from(i.img.svg).toString('base64')}">`).join('');
    return `<div style="display:flex;flex-direction:${this.dir};${this.align ? 'align-items:center;' : ''}padding:${this.pad.map(p => p + 'px').join(' ')};min-width:0">${kids}</div>`;
  }
}
class ListWidget extends Stack { constructor() { super('column'); this.backgroundColor = null; } }

async function render(family, parameter) {
  let widget;
  const ctx = {
    args: { widgetParameter: parameter }, config: { widgetFamily: family, runsInWidget: true },
    Color, Size, Rect, Point, Font, DrawContext, ListWidget,
    Request: class { constructor(u) { this.u = u; } async loadJSON() {
      if (OFFLINE) throw new Error('offline');
      const r = await fetch(this.u.replace('http://home.sol.lan', URL), { signal: AbortSignal.timeout(6000) }); return r.json(); } },
    FileManager: { local: () => ({ documentsDirectory: () => tmp, joinPath: path.join, fileExists: fs.existsSync,
      readString: f => fs.readFileSync(f, 'utf8'), writeString: (f, s) => fs.writeFileSync(f, s) }) },
    CalendarEvent: { today: async () => [{ title: 'Standup (sample)', startDate: new Date(Date.now() + 3600e3), endDate: new Date(Date.now() + 5400e3), isAllDay: false, calendar: { title: 'Calendar' } }], tomorrow: async () => [] },
    Device: { batteryLevel: () => 0.82 },
    Script: { setWidget: w => { widget = w; }, complete() {} },
  };
  const fn = new Function(...Object.keys(ctx), `return (async () => {${code}\n})()`);
  await fn(...Object.values(ctx));
  return widget;
}

const SIZES = { small: [170, 170], medium: [364, 170], large: [364, 382], accessoryCircular: [76, 76], accessoryRectangular: [172, 76], accessoryInline: [240, 22] };
const LOCK = new Set(['accessoryCircular', 'accessoryRectangular', 'accessoryInline']);
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const files = [];
for (const [pal, appearance] of Object.keys(tokens.palettes).flatMap(p => [[p, 'dark'], [p, 'light']])) {
  APPEARANCE = appearance;
  const page = appearance === 'light' ? '#e9e9ec' : '#1b1b1d', ink = appearance === 'light' ? '#333' : '#aaa';
  const cells = [];
  for (const [fam, param] of [['small', ''], ['medium', ''], ['large', ''], ['accessoryCircular', 'show=sol'], ['accessoryCircular', 'show=bat'], ['accessoryRectangular', 'show=next'], ['accessoryRectangular', 'show=sol'], ['accessoryInline', '']]) {
    const w = await render(fam, `palette=${pal} ${param}`.trim());
    const [W, H] = SIZES[fam];
    const lock = LOCK.has(fam);
    // lock-screen widgets: iOS tints them over the wallpaper in either appearance; a dark wallpaper stands in
    const bg = lock ? (appearance === 'light' ? 'rgba(40,44,48,.85)' : 'rgba(255,255,255,.12)') : w.backgroundColor ? w.backgroundColor.css() : '#222';
    const radius = fam === 'accessoryCircular' ? '50%' : lock ? '12px' : '22px';
    cells.push(`<figure><div style="width:${W}px;height:${H}px;border-radius:${radius};background:${bg};overflow:hidden;display:flex;${fam === 'accessoryCircular' ? 'align-items:center;justify-content:center' : ''}">${w.html().replace('min-width:0', `min-width:0;flex:1`)}</div><figcaption>${fam.replace('accessory', 'LOCK ').toUpperCase()}${param ? ' · ' + param : ''}</figcaption></figure>`);
  }
  const html = `<!doctype html><meta charset="utf-8"><title>Orrery widgets ${pal.toUpperCase()} ${appearance}</title>
<body style="margin:0;padding:28px;background:${page};color:${ink};font:11px 'OpenMono Nerd',monospace">
<div style="margin-bottom:4px">// ORRERY OS — SCRIPTABLE WIDGETS · PALETTE ${pal.toUpperCase()} · ${appearance.toUpperCase()} APPEARANCE</div>
<div style="margin-bottom:22px">PREVIEW ON A PC · SOL ${OFFLINE ? 'OFFLINE (NO SIGNAL STATE)' : 'LIVE FROM ORRERY HOME'} · CALENDAR EVENT AND BATTERY ARE SAMPLES · iOS DRAWS SF MONO</div>
<div style="display:flex;flex-wrap:wrap;gap:26px;align-items:flex-start">${cells.join('')}</div>
<style>figure{margin:0}figcaption{margin-top:8px;font-size:10px;letter-spacing:.06em}</style></body>`;
  const f = path.join(OUT, `widgets-${pal}${appearance === 'light' ? '-light' : ''}${OFFLINE ? '-offline' : ''}.html`);
  fs.writeFileSync(f, html);
  files.push(f);
  console.log(`wrote  ${path.relative(ROOT, f)}`);
}
if (argv.includes('--png')) {
  const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(fs.existsSync);
  for (const f of files) {
    execFileSync(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,760', `--screenshot=${f.replace(/\.html$/, '.png')}`, 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore' });
    console.log(`wrote  ${path.relative(ROOT, f.replace(/\.html$/, '.png'))}`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
