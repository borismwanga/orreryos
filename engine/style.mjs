#!/usr/bin/env node
// Orrery Engine, styling side: engine/out/<scene>/lines.json (from engine/blender/lines.py) → SVG per preset and
// palette, a draw-on animated SVG for the web, and a contact sheet to judge them. No npm packages.
//   node engine/style.mjs [scene]            (default: orrery)
// Presets
//   hidden-line  visible lines solid, hidden lines dashed and dim (the default technical drawing)
//   silhouette   outlines and loose edges only
//   wireframe    every edge, seen through the bodies
//   blueprint    hidden-line on a measured grid with a title block
// The accent (D13) only marks the scene's signal objects, e.g. Earth.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../design-system/build/raster.mjs';
import { withLight } from '../design-system/build/palettes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const PALETTES = withLight(tokens);
const folder = process.argv[2] || 'orrery';
const DIR = path.join(HERE, 'out', folder);
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'lines.json'), 'utf8'));
const { width: W, height: H, scene } = data;
let u = Math.min(W, H) / 1000;                   // line weights are set for a 1000 px short side

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const d = polys => polys.map(p => `M${p[0]} ${p[1]}L${p.slice(2).join(' ')}`).join('');
const f = n => +n.toFixed(2);

// one layer as a <path>; draw: animate it on (web) unless dashed
function layer(name, style, draw) {
  const polys = data.layers[name] || [];
  if (!polys.length) return '';
  const { stroke, w, dash } = style;
  const common = `fill="none" stroke="${stroke}" stroke-width="${f(w * u)}" stroke-linecap="round" stroke-linejoin="round"`;
  if (!draw) return `<path class="${name.replace('.', '-')}" ${common}${dash ? ` stroke-dasharray="${dash.map(x => f(x * u)).join(' ')}"` : ''} d="${d(polys)}"/>`;
  if (dash) return `<path class="fade" ${common} stroke-dasharray="${dash.map(x => f(x * u)).join(' ')}" d="${d(polys)}"/>`;
  // one path per polyline so each draws on its own, staggered
  return polys.map((p, i) => `<path class="draw" style="animation-delay:${f(0.2 + i * 0.035)}s" pathLength="1" ${common} d="${d([p])}"/>`).join('');
}

function labels(t, size = 12) {
  const L = data.meta?.labels || {}, sig = new Set(data.meta?.signal || []);
  // beside the body, clear of its outline (r = on-screen radius from the scene)
  return Object.entries(L).map(([n, [x, y, r = 0]]) =>
    `<text x="${f(x + r * 0.75 + 8 * u)}" y="${f(y - r * 0.75 - 6 * u)}" font-size="${f(size * u)}" fill="${sig.has(n) ? t.accent : t.orbitLabel}">${n}</text>`).join('');
}

// pal 'css': colours are the page's CSS variables (--o-*), so the drawing follows a live palette switch
const CSS = { bg: 'none', bright: 'var(--o-bright)', accent: 'var(--o-accent)', key: 'var(--o-key)', muted: 'var(--o-muted)',
  line: 'var(--o-line)', header: 'var(--o-header)', orbitLabel: 'var(--o-orbit-label)' };
function svg(preset, pal, { draw = false, font = '', ground = true, weight = 1 } = {}) {
  const t = pal === 'css' ? CSS : PALETTES[pal], u0 = u;
  u = u0 * weight;
  const orb = a => (pal === 'css' ? 'var(--o-muted)' : `rgba(${rgb(t.orbit)},${t[`orbitAlpha.${a}`]})`);
  let body = '', extra = '';
  if (preset === 'hidden-line') {
    body = layer('base.hidden', { stroke: orb('mid'), w: 0.9, dash: [3, 5] }, draw) + layer('signal.hidden', { stroke: t.accent, w: 0.9, dash: [3, 5] }, draw) +
      layer('base.visible', { stroke: t.bright, w: 1.3 }, draw) + layer('signal.visible', { stroke: t.accent, w: 1.6 }, draw) + labels(t);
  } else if (preset === 'silhouette') {
    body = layer('base.contour', { stroke: t.bright, w: 1.6 }, draw) + layer('signal.contour', { stroke: t.accent, w: 1.9 }, draw);
  } else if (preset === 'wireframe') {
    body = layer('base.wire', { stroke: orb('hi'), w: 0.55 }, draw) + layer('signal.wire', { stroke: t.accent, w: 0.7 }, draw);
  } else if (preset === 'blueprint') {
    // measured grid, minor every 25 px, major every 125 px; title block bottom right
    const g = 25 * u;
    let grid = '';
    for (let x = 0; x <= W; x += g) grid += `M${f(x)} 0V${H}`;
    for (let y = 0; y <= H; y += g) grid += `M0 ${f(y)}H${W}`;
    let major = '';
    for (let x = 0; x <= W; x += g * 5) major += `M${f(x)} 0V${H}`;
    for (let y = 0; y <= H; y += g * 5) major += `M0 ${f(y)}H${W}`;
    extra = `<path d="${grid}" stroke="${orb('faint')}" stroke-width="${f(0.5 * u)}"/><path d="${major}" stroke="${orb('dim')}" stroke-width="${f(0.7 * u)}"/>`;
    const bw = 360 * u, bh = 96 * u, bx = W - bw - 30 * u, by = H - bh - 30 * u;
    body = layer('base.hidden', { stroke: t.muted, w: 0.8, dash: [4, 4] }, draw) + layer('signal.hidden', { stroke: t.accent, w: 0.8, dash: [4, 4] }, draw) +
      layer('base.visible', { stroke: t.key, w: 1.1 }, draw) + layer('signal.visible', { stroke: t.accent, w: 1.5 }, draw) + labels(t, 11) +
      `<g font-size="${f(11 * u)}"><rect x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}" fill="${t.bg}" stroke="${t.line}" stroke-width="${f(u)}"/>
<line x1="${f(bx)}" y1="${f(by + bh / 2)}" x2="${f(bx + bw)}" y2="${f(by + bh / 2)}" stroke="${t.line}" stroke-width="${f(u)}"/>
<text x="${f(bx + 14 * u)}" y="${f(by + 30 * u)}" fill="${t.header}">// ORRERY ENGINE · ${scene.toUpperCase()}</text>
<text x="${f(bx + 14 * u)}" y="${f(by + 78 * u)}" fill="${t.muted}">${data.meta?.caption ?? 'ORRERY ENGINE'}</text></g>`;
  }
  const css = draw ? `<style>.draw{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.6s cubic-bezier(.2,.6,.2,1) forwards}
.fade{opacity:0;animation:fade 1.2s ease 1.6s forwards}text{opacity:0;animation:fade .8s ease 2.4s forwards}
@keyframes draw{to{stroke-dashoffset:0}}@keyframes fade{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.draw,.fade,text{animation:none;stroke-dashoffset:0;opacity:1}}</style>` : '';
  const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${font}${css}<style>text{font-family:JBM,'OpenMono Nerd',monospace;letter-spacing:.04em}</style>
${ground ? `<rect width="${W}" height="${H}" fill="${t.bg}"/>` : ''}${extra}${body}</svg>\n`;
  u = u0;
  return out;
}

const PRESETS = ['hidden-line', 'silhouette', 'wireframe', 'blueprint'];
const PALS = Object.keys(tokens.palettes);
for (const pal of Object.keys(PALETTES)) {
  for (const p of PRESETS) fs.writeFileSync(path.join(DIR, `${p}-${pal}.svg`), svg(p, pal));
  fs.writeFileSync(path.join(DIR, `draw-${pal}.svg`), svg('hidden-line', pal, { draw: true }));
}
console.log(`wrote  out/${folder}/{${PRESETS.join(',')}}-{${Object.keys(PALETTES).join(',')}}.svg, draw-*.svg`);

// exports for the rest of the project
const ASSETS = path.join(ROOT, 'assets');
if (folder === scene) {
  // web: the draw-on drawing in CSS variables, sized by its container, in @orrery/ui (inside the Docker build context)
  // line widths in screen pixels (the drawing is shown far smaller than it is drawn): 1.3 / 1.6 px, hidden 1 px
  const web = svg('hidden-line', 'css', { draw: true, ground: false, weight: 1 / u })
    .replace(/<path /g, '<path vector-effect="non-scaling-stroke" ')
    .replace(`width="${W}" height="${H}" viewBox`, `class="o-engine" role="img" aria-label="${scene} drawing" viewBox`)
    // inline in a page, the drawing's styles must only reach the drawing: replace them with a scoped block
    .replace(/<style>[\s\S]*?<\/style>/g, '')
    .replace(/(<svg[^>]*>)/, `$1<style>.o-engine .draw{stroke-dasharray:1;stroke-dashoffset:1;animation:o-engine-draw 1.6s cubic-bezier(.2,.6,.2,1) forwards}
.o-engine .fade{opacity:0;animation:o-engine-fade 1.2s ease 1.6s forwards}
.o-engine text{font-family:'OpenMono Nerd',monospace;letter-spacing:.04em;opacity:0;animation:o-engine-fade .8s ease 2.4s forwards}
@keyframes o-engine-draw{to{stroke-dashoffset:0}}@keyframes o-engine-fade{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.o-engine .draw,.o-engine .fade,.o-engine text{animation:none;stroke-dashoffset:0;opacity:1}}</style>`);
  const uiDir = path.join(ROOT, 'web/packages/ui/src/engine');
  fs.mkdirSync(uiDir, { recursive: true });
  fs.writeFileSync(path.join(uiDir, `${scene}-draw.svg`), web);
  // illustrations: hidden-line on a transparent ground, to sit on any Orrery page
  fs.mkdirSync(path.join(ASSETS, 'illustrations'), { recursive: true });
  for (const pal of PALS) fs.writeFileSync(path.join(ASSETS, 'illustrations', `${scene}-${pal}.svg`), svg('hidden-line', pal, { ground: false }));
  console.log(`wrote  assets/illustrations/${scene}-{${PALS.join(',')}}.svg`);
}
if (folder.endsWith('-square') && W === H) {
  // icons: hidden-line with heavier lines on the palette ground; 1024 px master, 180 px for iOS home-screen bookmarks
  const dir = path.join(ASSETS, 'engine-icons');
  for (const pal of PALS) {
    // centre on the drawn lines themselves (3D bounding boxes overshoot), square, with a 14 % margin
    const pts = ['base.visible', 'base.hidden', 'signal.visible', 'signal.hidden'].flatMap(k => data.layers[k] || []).flat();
    const xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2 === 1);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const side = Math.max(x1 - x0, y1 - y0) / 0.72, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const vb = `${f(cx - side / 2)} ${f(cy - side / 2)} ${f(side)} ${f(side)}`;
    const s1 = svg('hidden-line', pal, { weight: 2.6 * side / W }).replace(`viewBox="0 0 ${W} ${H}"`, `viewBox="${vb}"`)
      .replace(/<rect width="\d+" height="\d+" fill="([^"]+)"\/>/, `<rect x="${f(cx - side / 2)}" y="${f(cy - side / 2)}" width="${f(side)}" height="${f(side)}" fill="$1"/>`);
    for (const px of [1024, 180]) {
      rasterise(s1.replace(`width="${W}" height="${H}"`, `width="${px}" height="${px}"`), px, px, path.join(dir, `${scene}-${pal}-${px}.png`));
    }
  }
  console.log(`wrote  assets/engine-icons/${scene}-{${PALS.join(',')}}-{1024,180}.png`);
}

// contact sheet: presets across, palettes down
const fontCss = `<style>@font-face{font-family:JBM;src:url(data:font/ttf;base64,${fs.readFileSync(path.join(ROOT, 'design-system/fonts/subset/OpenMonoNerd-Regular.ttf')).toString('base64')})}</style>`;
const cw = 640, ch = Math.round(cw * H / W), pad = 24, head = 44;
const SW = PRESETS.length * (cw + pad) + pad, SH = PALS.length * (ch + head) + pad;
let sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">${fontCss}<rect width="${SW}" height="${SH}" fill="#000"/>`;
PALS.forEach((pal, r) => PRESETS.forEach((p, c) => {
  const x = pad + c * (cw + pad), y = r * (ch + head) + head;
  const inner = svg(p, pal).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  sheet += `<text x="${x}" y="${y - 14}" font-family="JBM,monospace" font-size="14" fill="#888">// ${p.toUpperCase()} · PALETTE ${pal.toUpperCase()}</text>
<svg x="${x}" y="${y}" width="${cw}" height="${ch}" viewBox="0 0 ${W} ${H}">${inner}</svg>`;
}));
rasterise(sheet + '</svg>', SW, SH, path.join(DIR, 'sheet.png'));
console.log(`wrote  out/${folder}/sheet.png`);
cleanup();
