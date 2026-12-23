#!/usr/bin/env node
// Orrery token generator. Zero dependencies.
//   node design-system/build/build.mjs          write every target
//   node design-system/build/build.mjs --check  exit 1 if any committed output is stale
//
// Source: design-system/tokens/orrery.tokens.json
// Targets:
//   design-system/dist/tokens.css               CSS custom properties, [data-palette] / [data-type] / [data-mode] switches;
//                                               light mode follows the system (prefers-color-scheme) unless data-mode says
//   design-system/dist/tokens.json              resolved flat tokens per palette
//   applications/control-center/orrery_tokens.go
//   platforms/{linux,windows,macos}/dist/palette-{a,b,c}/  rendered from platforms/{linux,windows,macos,shared}/src ({{token|filter}} templates)
//   platforms/windows/dist/terminal/orrery.json  Windows Terminal fragment (all palettes)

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

// flat map used by templates: color names, ansi.N, state, orbitAlpha.*, version, mode.
// mode 'light' (V1.1, D19): the palette's own light block over its dark colours; light state and orbit opacities.
const nums = o => Object.entries(o).filter(([k, v]) => !k.startsWith('$') && typeof v === 'number');
function flat(id, mode = 'dark') {
  const dark = resolvePalette(id), light = src.palette[id].light;
  const color = { ...dark.color };
  if (mode === 'light') for (const [k, t] of Object.entries(light.color)) color[k] = val(t);
  const ansi = mode === 'light' ? light.ansi : dark.ansi;
  // modeWord / modeTitle name the light versions of things (colour scheme OrreryCLight, "Orrery C Light")
  const out = { ...color, version: src.version, palette: id, mode, modeWord: mode === 'light' ? 'Light' : '', modeTitle: mode === 'light' ? ' Light' : '' };
  ansi.forEach((c, i) => (out[`ansi.${i}`] = c));
  const state = mode === 'light' ? src.state.light : src.state;
  for (const k of ['warn', 'danger']) out[k] = val(state[k]);
  for (const [k, v] of nums(mode === 'light' ? src.orbitAlpha.light : src.orbitAlpha)) out[`orbitAlpha.${k}`] = v;
  return out;
}
const PAL = Object.fromEntries(IDS.map(id => [id, flat(id)]));
const PAL_LIGHT = Object.fromEntries(IDS.map(id => [id, flat(id, 'light')]));

// ── contrast (V1.1 step 4, WCAG 2): every palette, dark and light ───────────────────────────────────────────
// Text roles ≥ 4.5:1 on both grounds (bg, surface); state dots (ok) ≥ 3:1; text on an accent fill ≥ 4.5:1.
// faint and disabled are for inactive things (an empty workspace, a disconnected source), which WCAG exempts;
// readable text such as placeholders uses muted. A failure stops the build.
{
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const TEXT = ['muted', 'header', 'key', 'link', 'value2', 'text', 'bright', 'accent', 'orbitLabel', 'orbitLabelBright', 'warn', 'danger'];
  const fails = [];
  for (const [set, mode] of [[PAL, 'dark'], [PAL_LIGHT, 'light']]) for (const id of IDS) {
    const t = set[id];
    for (const g of ['bg', 'surface']) {
      for (const k of TEXT) if (ratio(t[k], t[g]) < 4.5) fails.push(`${id} ${mode}: ${k} ${t[k]} on ${g} ${t[g]} = ${ratio(t[k], t[g]).toFixed(2)}`);
      if (ratio(t.ok, t[g]) < 3) fails.push(`${id} ${mode}: ok ${t.ok} on ${g} = ${ratio(t.ok, t[g]).toFixed(2)} (needs 3)`);
    }
    if (ratio(t.accentInk, t.accent) < 4.5) fails.push(`${id} ${mode}: accentInk on accent = ${ratio(t.accentInk, t.accent).toFixed(2)}`);
  }
  if (fails.length) { console.error(`contrast below WCAG AA:\n  ${fails.join('\n  ')}`); process.exit(1); }
  console.log(`contrast: ${IDS.length * 2} palettes, every text role >= 4.5:1 on bg and surface`);
}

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
  ansi:  c => rgba(c).slice(0, 3).join(';'),                       // 10;10;10 (for 38;2;r;g;b)
};
const NUM_FILTERS = {
  '':   v => String(v),
  a255: v => String(Math.round(v * 255)),                          // 0.06 → 15 (alpha byte)
};

function render(text, tokens, where) {
  return text.replace(/\{\{([a-zA-Z0-9.]+)(?:\|([a-z0-9]+))?\}\}/g, (_, name, filter = '') => {
    if (!(name in tokens)) throw new Error(`${where}: unknown token {{${name}}}`);
    const v = tokens[name];
    if (typeof v === 'number') {
      if (!(filter in NUM_FILTERS)) throw new Error(`${where}: filter |${filter} doesn't apply to number {{${name}}}`);
      return NUM_FILTERS[filter](v);
    }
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

function cssVars(id, set = PAL) {
  const t = set[id], lines = [];
  for (const [k, v] of Object.entries(t)) {
    if (['version', 'palette', 'mode', 'modeWord', 'modeTitle'].includes(k) || k.startsWith('ansi.') || k.startsWith('orbitAlpha.')) continue;
    lines.push(`  --o-${kebab(k)}: ${v};`);
  }
  lines.push(`  --o-orbit-rgb: ${FILTERS.rgb(t.orbit)};`);
  for (const [k, v] of Object.entries(t)) if (k.startsWith('orbitAlpha.')) lines.push(`  --o-orbit-alpha-${k.slice(11)}: ${v};`);
  lines.push(`  color-scheme: ${t.mode};`);
  return lines.join('\n');
}
{
  const stack = f => val(src.font[f]).map(n => (/\s/.test(n) ? `'${n}'` : n)).join(', ');
  const scalar = (group, unit = '') => Object.entries(src[group]).filter(([k]) => !k.startsWith('$'))
    .map(([k, v]) => `  --o-${group}-${kebab(k)}: ${typeof v === 'number' ? v + unit : v};`).join('\n');
  const paletteBlocks = IDS.map(id =>
    `${id === DEFAULT_PALETTE ? `:root, ` : ''}[data-palette="${id}"] {\n${cssVars(id)}\n}`).join('\n\n');
  // light mode: on <html>, by the system's setting unless data-mode="dark"; data-mode="light" forces it
  const sel = (id, cond) => `html${cond}[data-palette="${id}"]` + (id === DEFAULT_PALETTE ? `, html${cond}:not([data-palette])` : '');
  const lightAuto = IDS.map(id => `  ${sel(id, ':not([data-mode="dark"])')} {\n${cssVars(id, PAL_LIGHT).replace(/^/gm, '  ')}\n  }`).join('\n\n');
  const lightForced = IDS.map(id => `${sel(id, '[data-mode="light"]')} {\n${cssVars(id, PAL_LIGHT)}\n}`).join('\n\n');
  const css = `/* ${BANNER} */
/* Orrery OS ${src.version}. Palette: set data-palette="a|b|c" (default ${DEFAULT_PALETTE}). Type: data-type="mono|sans" (default ${DEFAULT_TYPE}).
   Mode: light follows the system; data-mode="dark" or "light" on <html> forces one. */

${paletteBlocks}

@media (prefers-color-scheme: light) {
${lightAuto}
}

${lightForced}

:root {
  --o-font-mono: ${stack('mono')};
  --o-font-sans: ${stack('sans')};
  --o-font-read: var(--o-font-${src.type[DEFAULT_TYPE].read});
${scalar('size', 'px')}
${scalar('space', 'px')}
${Object.entries(src.motion).filter(([k]) => !k.startsWith('$')).map(([k, v]) => `  --o-motion-${kebab(k)}: ${typeof v === 'number' ? v + 'ms' : v};`).join('\n')}
}

${Object.keys(src.type).map(id => `[data-type="${id}"] { --o-font-read: var(--o-font-${src.type[id].read}); }`).join('\n')}

@media (prefers-reduced-motion: reduce) {
  :root { --o-motion-fast: 0ms; --o-motion-base: 0ms; --o-motion-slow: 0ms; }
}
`;
  emit('design-system/dist/tokens.css', css);
  emit('design-system/dist/tokens.json', JSON.stringify({
    $comment: BANNER, version: src.version, defaultPalette: DEFAULT_PALETTE, defaultType: DEFAULT_TYPE, palettes: PAL,
    palettesLight: PAL_LIGHT,
  }, null, 2) + '\n');
}

// ── target: Go (NOMAD Control Center) ────────────────────────────────────────

{
  const names = Object.keys(PAL[DEFAULT_PALETTE]).filter(k => !k.includes('.') && !['version', 'palette', 'mode', 'modeWord', 'modeTitle'].includes(k));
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

// ── target: platform trees (one rendered tree per palette) ───────────────────
// Each source tree is rendered into dist/palette-<id>/<into>. Shared configs (Starship, fastfetch)
// are rendered into every platform so Linux and Windows run the same files.

{
  const TREES = [
    { src: 'platforms/linux/src',   dist: 'platforms/linux/dist',   into: '' },
    { src: 'platforms/shared/src',  dist: 'platforms/linux/dist',   into: 'rice/' },
    { src: 'platforms/windows/src', dist: 'platforms/windows/dist', into: '' },
    { src: 'platforms/shared/src',  dist: 'platforms/windows/dist', into: '' },
    { src: 'platforms/macos/src',   dist: 'platforms/macos/dist',   into: '' },
    { src: 'platforms/shared/src',  dist: 'platforms/macos/dist',   into: '' },
  ];
  const COPY_ONLY = ['rice/polonium/'];                     // third-party code, never templated
  const BINARY = /\.(png|ico|ttf|otf|woff2?)$/i;
  for (const t of TREES) {
    const srcDir = path.join(ROOT, t.src);
    for (const [suffix, set] of [['', PAL], ['-light', PAL_LIGHT]]) for (const id of IDS) {
      for (const f of fs.readdirSync(srcDir, { recursive: true })) {
        const rel = f.split(path.sep).join('/');
        const p = path.join(srcDir, f);
        if (fs.statSync(p).isDirectory()) continue;
        const out = `${t.dist}/palette-${id}${suffix}/${t.into}${rel}`;
        if (BINARY.test(rel) || COPY_ONLY.some(d => rel.startsWith(d))) { emit(out, fs.readFileSync(p)); continue; }
        emit(out, render(fs.readFileSync(p, 'utf8'), set[id], `${t.src}/${rel}`));
      }
    }
  }
}

// ── target: Windows Terminal (all palettes in one fragment) ──────────────────
// install.ps1 fills in the __PLACEHOLDERS__ (paths and the chosen scheme) when it copies this file.

{
  const KEYS = ['black', 'red', 'green', 'yellow', 'blue', 'purple', 'cyan', 'white',
    'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightPurple', 'brightCyan', 'brightWhite'];
  const scheme = (id, set = PAL) => {
    const t = set[id], s = { name: `Orrery ${id.toUpperCase()}${set === PAL_LIGHT ? ' Light' : ''}`, background: t.bg, foreground: t.text,
      cursorColor: t.accent, selectionBackground: t.selection };
    KEYS.forEach((k, i) => (s[k] = t[`ansi.${i}`]));
    return s;
  };
  const fragment = {
    $comment: BANNER,
    profiles: [{
      guid: '{0f0b1c3a-5d2e-5b7a-9c1e-0a0a0a0a0a01}',
      name: 'Orrery',
      commandline: '__COMMANDLINE__',
      icon: '__ICON__',
      startingDirectory: '%USERPROFILE%',
      colorScheme: '__SCHEME__',
      font: { face: val(src.font.mono)[0], size: 10, cellHeight: '1.1' },
      padding: '13',
      cursorShape: 'filledBox',
      opacity: 92,
      useAcrylic: false,
      // the shell sets "orrery - <folder>" / "orrery - <Command>" (install.ps1 writes terminal-boot.ps1)
      tabTitle: 'orrery',
      bellStyle: 'none',
    }],
    schemes: [...IDS.map(id => scheme(id)), ...IDS.map(id => scheme(id, PAL_LIGHT))],
  };
  emit('platforms/windows/dist/terminal/orrery.json', JSON.stringify(fragment, null, 2) + '\n');
}

// ── target: fonts copied next to consumers that can't reference design-system/fonts directly ─────────
// (Go's //go:embed only reaches files inside the package directory)
// the subset (the full fonts carry ~10,000 icons the Control Center doesn't need), and the licence
for (const f of fs.readdirSync(path.join(ROOT, 'design-system/fonts/subset')).filter(f => f.endsWith('.ttf'))) {
  emit(`applications/control-center/fonts/${f}`, fs.readFileSync(path.join(ROOT, 'design-system/fonts/subset', f)));
}
emit('applications/control-center/fonts/OFL.txt', fs.readFileSync(path.join(ROOT, 'design-system/fonts/OFL.txt')));

prune('platforms/linux/dist');
prune('platforms/windows/dist');
prune('platforms/macos/dist');
prune('applications/control-center/fonts');

if (CHECK) {
  if (stale) { console.error(`\n${stale} generated file(s) out of date. Run: node design-system/build/build.mjs`); process.exit(1); }
  console.log('all generated files are up to date');
}
