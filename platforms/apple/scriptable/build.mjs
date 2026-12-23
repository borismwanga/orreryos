#!/usr/bin/env node
// Builds the Scriptable widget: src/Orrery.js + the palettes from design-system tokens → Orrery.js (committed, so the
// phone can download it from GitHub). Run after a token change: node platforms/apple/scriptable/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const KEYS = ['bg', 'surface', 'line', 'muted', 'header', 'key', 'value2', 'text', 'bright', 'accent', 'warn', 'danger',
  'orbit', 'orbitLabel'];
const palettes = {};
for (const [name, t] of Object.entries(tokens.palettes)) {
  palettes[name] = Object.fromEntries(KEYS.map(k => [k, t[k]]));
  palettes[name].orbitAlpha = { faint: t['orbitAlpha.faint'], dim: t['orbitAlpha.dim'], mid: t['orbitAlpha.mid'], hi: t['orbitAlpha.hi'] };
  // light mode (D19): the widget gives iOS both colours (Color.dynamic) and iOS picks by the phone's appearance
  palettes[name].light = Object.fromEntries(KEYS.map(k => [k, tokens.palettesLight[name][k]]));
}
const src = fs.readFileSync(path.join(HERE, 'src/Orrery.js'), 'utf8');
const out = src.replace('/*PALETTES*/{}', JSON.stringify(palettes, null, 2).replace(/\n/g, '\n'))
  .replace('/*VERSION*/', tokens.version ?? 'V1')
  .replace('{{PALETTE_LIST}}', Object.keys(palettes).map(p => p.toUpperCase()).join(' / '));
// Scriptable reads its own icon and colour from the first lines of a script
const head = '// Variables used by Scriptable.\n// These must be at the very top of the file. Do not edit.\n// icon-color: deep-gray; icon-glyph: circle-notch;\n';
fs.writeFileSync(path.join(HERE, 'Orrery.js'), head + out);
console.log(`wrote  platforms/apple/scriptable/Orrery.js (palettes ${Object.keys(palettes).join(', ')})`);
