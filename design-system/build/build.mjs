#!/usr/bin/env node
// Orrery token generator. Zero dependencies.
//   node design-system/build/build.mjs          write every target
//   node design-system/build/build.mjs --check  exit 1 if any committed output is stale
//
// Source: design-system/tokens/orrery.tokens.json
// Targets:
//   design-system/dist/tokens.css               CSS custom properties, [data-palette] / [data-type] switches
//   design-system/dist/tokens.json              resolved flat tokens per palette
//   applications/control-center/orrery_tokens.go
//   platforms/linux/dist/palette-{a,b,c}/       rendered from platforms/linux/src ({{token|filter}} templates)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHECK = process.argv.includes('--check');
const BANNER = 'GENERATED from design-system/tokens/orrery.tokens.json by design-system/build/build.mjs. Do not edit.';

const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/tokens/orrery.tokens.json'), 'utf8'));

// ── resolve ──────────────────────────────────────────────────────────────────

const val = t => (t && typeof t === 'object' && '$value' in t ? t.$value : t);
const IDS = Object.keys(src.palette);
const DEFAULT_PALETTE = IDS.find(id => src.palette[id].default);
const DEFAULT_TYPE = Object.keys(src.type).find(id => src.type[id].default);

function resolvePalette(id) {
  const p = src.palette[id];
  const base = p.extends ? resolvePalette(p.extends) : { color: {}, ansi: [] };
  const color = { ...base.color };
  for (const [k, t] of Object.entries(p.color || {})) color[k] = val(t);
  return { color, ansi: p.ansi || base.ansi };
}

// flat map used by templates: color names, ansi.N, state, orbitAlpha.*, version
function flat(id) {
  const { color, ansi } = resolvePalette(id);
  const out = { ...color, version: src.version, palette: id };
  ansi.forEach((c, i) => (out[`ansi.${i}`] = c));
  for (const k of ['warn', 'danger']) out[k] = val(src.state[k]);
  for (const [k, v] of Object.entries(src.orbitAlpha)) if (!k.startsWith('$')) out[`orbitAlpha.${k}`] = v;
  return out;
}
const PAL = Object.fromEntries(IDS.map(id => [id, flat(id)]));

// ── colour formats ───────────────────────────────────────────────────────────

function rgba(c) {
  if (typeof c !== 'string') throw new Error(`not a colour: ${c}`);
  let m = c.match(/^#([0-9a-f]{6})$/i);
  if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  m = c.match(/^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/);
  if (m) return [+m[1], +m[2], +m[3], +m[4]];
  throw new Error(`unsupported colour: ${c}`);
}
const hex2 = n => n.toString(16).padStart(2, '0');
const num = n => String(+n.toFixed(2));
const FILTERS = {
  '':    c => (c.startsWith('#') ? c.toLowerCase() : c),           // #0a0a0a (configs are lowercase)
  upper: c => c.toUpperCase(),
  raw:   c => rgba(c).slice(0, 3).map(hex2).join(''),              // 0a0a0a
  rgb:   c => rgba(c).slice(0, 3).join(', '),                      // 10, 10, 10
  rgbc:  c => rgba(c).slice(0, 3).join(','),                       // 10,10,10
  plank: c => rgba(c).slice(0, 3).join(';;'),                      // 10;;10;;10
  rgb01: c => rgba(c).slice(0, 3).map(n => num(n / 255)).join(', '), // 1, 1, 1
};

function render(text, tokens, where) {
  return text.replace(/\{\{([a-zA-Z0-9.]+)(?:\|([a-z0-9]+))?\}\}/g, (_, name, filter = '') => {
    if (!(name in tokens)) throw new Error(`${where}: unknown token {{${name}}}`);
    const v = tokens[name];
    if (typeof v !== 'string') return String(v);
    if (!(filter in FILTERS)) throw new Error(`${where}: unknown filter |${filter}`);
    return FILTERS[filter](v);
  });
}

// ── output (write, or compare in --check mode) ───────────────────────────────

const written = new Set();
let stale = 0;
function emit(rel, content) {
  const p = path.join(ROOT, rel);
  written.add(path.normalize(p));
  const cur = fs.existsSync(p) ? fs.readFileSync(p) : null;
  const next = Buffer.isBuffer(content) ? content : Buffer.from(content);
  if (cur && cur.equals(next)) return;
  if (CHECK) { console.error(`stale: ${rel}`); stale++; return; }
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, next);
  console.log(`wrote  ${rel}`);
}
// remove files in a generated directory that the build no longer produces
function prune(relDir) {
  const dir = path.join(ROOT, relDir);
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir, { recursive: true })) {
    const p = path.normalize(path.join(dir, f));
    if (fs.statSync(p).isFile() && !written.has(p)) {
      if (CHECK) { console.error(`stale: ${path.relative(ROOT, p)} (no longer generated)`); stale++; }
      else { fs.rmSync(p); console.log(`remove ${path.relative(ROOT, p)}`); }
    }
  }
}

const kebab = s => s.replace(/[A-Z]/g, m => '-' + m.toLowerCase()).replace(/\./g, '-');

// ── target: CSS ──────────────────────────────────────────────────────────────

function cssVars(id) {
  const t = PAL[id], lines = [];
  for (const [k, v] of Object.entries(t)) {
    if (k === 'version' || k === 'palette' || k.startsWith('ansi.') || k.startsWith('orbitAlpha.')) continue;
    lines.push(`  --o-${kebab(k)}: ${v};`);
  }
  lines.push(`  --o-orbit-rgb: ${FILTERS.rgb(t.orbit)};`);
  return lines.join('\n');
}
{
  const stack = f => val(src.font[f]).map(n => (/\s/.test(n) ? `'${n}'` : n)).join(', ');
  const scalar = (group, unit = '') => Object.entries(src[group]).filter(([k]) => !k.startsWith('$'))
    .map(([k, v]) => `  --o-${group}-${kebab(k)}: ${typeof v === 'number' ? v + unit : v};`).join('\n');
  const paletteBlocks = IDS.map(id =>
    `${id === DEFAULT_PALETTE ? `:root, ` : ''}[data-palette="${id}"] {\n${cssVars(id)}\n}`).join('\n\n');
  const css = `/* ${BANNER} */
/* Orrery OS ${src.version}. Palette: set data-palette="a|b|c" (default ${DEFAULT_PALETTE}). Type: data-type="mono|sans" (default ${DEFAULT_TYPE}). */

${paletteBlocks}

:root {
  --o-font-mono: ${stack('mono')};
  --o-font-sans: ${stack('sans')};
  --o-font-read: var(--o-font-${src.type[DEFAULT_TYPE].read});
${scalar('size', 'px')}
${scalar('space', 'px')}
${Object.entries(src.motion).filter(([k]) => !k.startsWith('$')).map(([k, v]) => `  --o-motion-${kebab(k)}: ${typeof v === 'number' ? v + 'ms' : v};`).join('\n')}
${Object.entries(src.orbitAlpha).filter(([k]) => !k.startsWith('$')).map(([k, v]) => `  --o-orbit-alpha-${k}: ${v};`).join('\n')}
}

${Object.keys(src.type).map(id => `[data-type="${id}"] { --o-font-read: var(--o-font-${src.type[id].read}); }`).join('\n')}

@media (prefers-reduced-motion: reduce) {
  :root { --o-motion-fast: 0ms; --o-motion-base: 0ms; --o-motion-slow: 0ms; }
}
`;
  emit('design-system/dist/tokens.css', css);
  emit('design-system/dist/tokens.json', JSON.stringify({
    $comment: BANNER, version: src.version, defaultPalette: DEFAULT_PALETTE, defaultType: DEFAULT_TYPE, palettes: PAL,
  }, null, 2) + '\n');
}

// ── target: Go (NOMAD Control Center) ────────────────────────────────────────

{
  const names = Object.keys(PAL[DEFAULT_PALETTE]).filter(k => !k.includes('.') && k !== 'version' && k !== 'palette');
  const field = k => k[0].toUpperCase() + k.slice(1);
  const nrgba = c => { const [r, g, b, a] = rgba(c); return `color.NRGBA{0x${hex2(r).toUpperCase()}, 0x${hex2(g).toUpperCase()}, 0x${hex2(b).toUpperCase()}, 0x${hex2(Math.round(a * 255)).toUpperCase()}}`; };
  const w = Math.max(...names.map(n => n.length));
  const go = `// Code generated by design-system/build/build.mjs from design-system/tokens/orrery.tokens.json. DO NOT EDIT.

package main

import "image/color"

const orreryVersion = "${src.version}"

// orreryDefaultPalette is used when ORRERY_PALETTE is unset or unknown.
const orreryDefaultPalette = "${DEFAULT_PALETTE}"

type orreryPalette struct {
${names.map(n => `\t${field(n).padEnd(w)} color.NRGBA`).join('\n')}
}

var orreryPalettes = map[string]orreryPalette{
${IDS.map(id => `\t"${id}": {\n${names.map(n => `\t\t${(field(n) + ':').padEnd(w + 1)} ${nrgba(PAL[id][n])},`).join('\n')}\n\t},`).join('\n')}
}
`;
  emit('applications/control-center/orrery_tokens.go', go);
}

// ── target: Linux rice (one rendered tree per palette) ───────────────────────

{
  const srcDir = path.join(ROOT, 'platforms/linux/src');
  const COPY_ONLY = ['rice/polonium/'];          // third-party code, never templated
  for (const id of IDS) {
    for (const f of fs.readdirSync(srcDir, { recursive: true })) {
      const rel = f.split(path.sep).join('/');
      const p = path.join(srcDir, f);
      if (fs.statSync(p).isDirectory()) continue;
      const out = `platforms/linux/dist/palette-${id}/${rel}`;
      if (COPY_ONLY.some(d => rel.startsWith(d))) { emit(out, fs.readFileSync(p)); continue; }
      emit(out, render(fs.readFileSync(p, 'utf8'), PAL[id], rel));
    }
  }
  prune('platforms/linux/dist');
}

if (CHECK) {
  if (stale) { console.error(`\n${stale} generated file(s) out of date. Run: node design-system/build/build.mjs`); process.exit(1); }
  console.log('all generated files are up to date');
}
