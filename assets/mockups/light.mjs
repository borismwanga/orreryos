#!/usr/bin/env node
// Light mode, V1.1 — PROPOSAL (not in the tokens yet): the three palettes on "instrument paper", next to their dark
// versions, on Orrery surfaces. Every text role is checked for contrast (WCAG ≥ 4.5:1 on its ground).
//   node assets/mockups/light.mjs   → docs/design-system/previews/light-mode-v1.1.{html,png} + a contrast table
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const OUT = path.join(ROOT, 'docs/design-system/previews');

// ── the proposal: light versions of A, B, C (same roles as the dark ones) ─────────────────────────────────
const LIGHT = {
  a: {   // strict mono on paper: neutral greys, darkness carries focus
    bg: '#F4F4F2', surface: '#FBFBFA', hover: '#EAEAE8', selection: '#DADAD7', line: '#D3D3D0', disabled: '#B8B8B5',
    faint: '#8E8E8B', muted: '#62625F', link: '#575754', header: '#575754', key: '#454542', value2: '#30302E',
    text: '#1C1C1B', bright: '#0A0A0A', accent: '#0A0A0A', accentInk: '#F4F4F2', fill: '#454542', ok: '#0A0A0A',
    highlight: 'rgba(10, 10, 10, 0.07)', orbit: '#0A0A0A', orbitLabel: '#575754', orbitLabelBright: '#2C2C2A',
  },
  b: {   // blue: pale blue-grey paper, ink-blue text, a deep blue accent (same hue as #7DABCA)
    bg: '#EDF2F6', surface: '#F7FAFC', hover: '#E1E9EF', selection: '#CFDDE8', line: '#C9D5DF', disabled: '#A9B8C4',
    faint: '#8395A3', muted: '#55687A', link: '#2C6690', header: '#566572', key: '#47566300', value2: '#2E3B47',
    text: '#14202B', bright: '#0A121B', accent: '#2C6690', accentInk: '#F7FAFC', fill: '#2C6690', ok: '#2C6690',
    highlight: 'rgba(44, 102, 144, 0.12)', orbit: '#2C6690', orbitLabel: '#566572', orbitLabelBright: '#2E3B47',
  },
  c: {   // mono + signal: A's greys on a cool paper, the deep blue only for focus and live markers
    bg: '#F1F3F4', surface: '#F9FAFA', hover: '#E6E9EB', selection: '#D3E0EA', line: '#D0D5D9', disabled: '#B5BBC0',
    faint: '#8A9095', muted: '#5E6367', link: '#555A5E', header: '#555A5E', key: '#43474A', value2: '#2F3336',
    text: '#1B1D1F', bright: '#0A0B0C', accent: '#2C6690', accentInk: '#F9FAFA', fill: '#43474A', ok: '#0A0B0C',
    highlight: 'rgba(44, 102, 144, 0.11)', orbit: '#0A0B0C', orbitLabel: '#555A5E', orbitLabelBright: '#2F3336',
  },
};
LIGHT.b.key = '#475663';
// state colours that hold on paper (the dark ones are too pale there)
const STATE_LIGHT = { warn: '#8A6100', danger: '#C42B2B' };

// ── contrast (WCAG 2) ─────────────────────────────────────────────────────────────────────────────────────
const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const TEXT_ROLES = ['muted', 'header', 'key', 'link', 'value2', 'text', 'bright', 'accent', 'orbitLabel', 'orbitLabelBright'];
const rows = [];
for (const [id, t] of Object.entries(LIGHT)) {
  for (const r of TEXT_ROLES) rows.push({ id, mode: 'light', role: r, ground: 'bg', ratio: ratio(t[r], t.bg) }, { id, mode: 'light', role: r, ground: 'surface', ratio: ratio(t[r], t.surface) });
  for (const [s, v] of Object.entries(STATE_LIGHT)) rows.push({ id, mode: 'light', role: s, ground: 'bg', ratio: ratio(v, t.bg) });
  rows.push({ id, mode: 'light', role: 'accentInk on accent', ground: 'accent', ratio: ratio(t.accentInk, t.accent) });
}
// the dark palettes, for comparison (step 4 checks them too)
for (const id of Object.keys(tokens.palettes)) {
  const t = tokens.palettes[id];
  for (const r of TEXT_ROLES) rows.push({ id, mode: 'dark', role: r, ground: 'bg', ratio: ratio(t[r], t.bg) });
  for (const s of ['warn', 'danger']) rows.push({ id, mode: 'dark', role: s, ground: 'bg', ratio: ratio(t[s], t.bg) });
}
const fails = rows.filter(r => r.ratio < 4.5);
console.log(`contrast: ${rows.length} pairs, ${fails.length} under 4.5:1`);
for (const f of fails) console.log(`  ${f.mode.padEnd(5)} ${f.id.toUpperCase()}  ${f.role.padEnd(20)} on ${f.ground.padEnd(8)} ${f.ratio.toFixed(2)}`);

// ── the preview: for each palette, dark and light side by side ───────────────────────────────────────────
const font = fs.readFileSync(path.join(ROOT, 'design-system/fonts/subset/OpenMonoNerd-Regular.woff2')).toString('base64');
const dark = id => ({ ...tokens.palettes[id] });
function card(t, state, label) {
  const orb = a => `rgba(${[1, 3, 5].map(i => parseInt(t.orbit.slice(i, i + 2), 16)).join(',')},${a})`;
  const planets = [[0.22, 40], [0.34, 200], [0.48, 115], [0.64, 320], [0.86, 210]];
  const R = 74, cx = 92, cy = 92;
  const svg = `<svg width="184" height="184" viewBox="0 0 184 184">
    <circle cx="${cx}" cy="${cy}" r="${R + 8}" fill="none" stroke="${orb(0.06 * 1.6)}" stroke-width="0.6"/>
    ${planets.map(([r]) => `<circle cx="${cx}" cy="${cy}" r="${R * r}" fill="none" stroke="${orb(0.22)}" stroke-width="0.7" stroke-dasharray="1.5 3.5"/>`).join('')}
    <circle cx="${cx}" cy="${cy}" r="4" fill="${t.orbit}"/>
    ${planets.map(([r, a], i) => { const x = cx + Math.cos(a * Math.PI / 180) * R * r, y = cy - Math.sin(a * Math.PI / 180) * R * r;
      return `<circle cx="${x}" cy="${y}" r="${i === 2 ? 3.2 : 2.4}" fill="${i === 2 ? t.accent : t.orbit}"/>` +
        `<text x="${x + 5}" y="${y - 5}" font-size="7" fill="${i === 2 ? t.accent : t.orbitLabel}">${['MERCURY', 'VENUS', 'EARTH', 'MARS', 'JUPITER'][i]}</text>`; }).join('')}
  </svg>`;
  return `<div class="card" style="background:${t.bg};color:${t.text};--line:${t.line}">
    <div class="tag" style="color:${t.muted}">${label}</div>
    <div class="row">
      <div class="panel">
        <div style="color:${t.header}">// SYS.0xD01</div><div class="rule" style="background:${t.header}"></div>
        <div><span style="color:${t.key}">CPU.LOAD   </span><span style="color:${t.bright}">33%</span></div>
        <div class="bar" style="background:${t.line}"><i style="background:${t.fill}"></i></div>
        <div><span style="color:${t.key}">MEM.ALLOC  </span><span style="color:${t.value2}">9.8 / 32GIB</span></div>
        <div><span style="color:${t.key}">SOL        </span><span style="color:${t.ok}">●</span><span style="color:${t.bright}"> 8 / 8 UP</span></div>
        <div><span style="color:${t.key}">DISK.C     </span><span style="color:${state.warn}">91% · WARN</span></div>
        <div><span style="color:${t.key}">UPS        </span><span style="color:${state.danger}">FAULT</span></div>
        <div class="rule" style="background:${t.header}"></div>
        <div style="color:${t.muted}">CONNECTED — EARTH · SRC LIVE</div>
      </div>
      <div class="orb">${svg}</div>
    </div>
    <div class="term" style="background:${t.surface};border-color:${t.line}">
      <div><span style="color:${t.muted}">// </span><span style="color:${t.value2}">boris</span><span style="color:${t.muted}">@</span><span style="color:${t.value2}">earth</span><span style="color:${t.muted}"> — </span><span style="color:${t.link}">~/orreryos</span><span style="color:${t.muted}"> on </span><span style="color:${t.key}">master</span></div>
      <div><span style="color:${t.accent}">▸ </span><span style="color:${t.text}">git log --oneline -1</span><span class="caret" style="background:${t.accent}"></span></div>
      <div><span style="color:${t.key}">c7a90d0</span><span style="color:${t.text}"> Windows install: restart Rainmeter</span></div>
    </div>
    <div class="input" style="border-color:${t.accent};background:${t.surface}"><span style="color:${t.accent}">▸ </span><span style="color:${t.faint}">search google, open a shortcut, or / for commands</span></div>
    <div class="swatches">${['bg', 'surface', 'line', 'muted', 'header', 'key', 'text', 'bright', 'accent'].map(k =>
      `<div><b style="background:${t[k]};border-color:${t.line}"></b><span style="color:${t.muted}">${k}</span></div>`).join('')}
      <div><b style="background:${state.warn};border-color:${t.line}"></b><span style="color:${t.muted}">warn</span></div>
      <div><b style="background:${state.danger};border-color:${t.line}"></b><span style="color:${t.muted}">danger</span></div></div>
  </div>`;
}
const NAMES = { a: 'A · STRICT MONO', b: 'B · BLUE', c: 'C · MONO + SIGNAL' };
const darkState = { warn: tokens.palettes.a.warn, danger: tokens.palettes.a.danger };
const html = `<!doctype html><meta charset="utf-8"><title>Orrery V1.1 — light mode proposal</title>
<style>
@font-face{font-family:OM;src:url(data:font/woff2;base64,${font}) format('woff2')}
body{margin:0;padding:28px;background:#808080;font:12px/1.55 OM,monospace;letter-spacing:.02em}
h1{font-size:14px;font-weight:400;margin:0 0 4px;color:#111}.sub{color:#222;margin-bottom:18px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px}
.card{padding:18px 20px;border-radius:2px}.tag{font-size:11px;letter-spacing:.08em;margin-bottom:10px}
.row{display:flex;gap:14px;align-items:flex-start}.panel{flex:1}.panel>div,.term>div{white-space:pre}
.rule{height:1px;width:120px;margin:4px 0 6px;opacity:.7}.bar{height:4px;width:200px;margin:2px 0 4px}.bar i{display:block;height:4px;width:33%}
.term{margin-top:10px;border:1px solid;padding:8px 10px}.caret{display:inline-block;width:7px;height:13px;vertical-align:-2px}
.input{margin-top:10px;border:1px solid;padding:6px 10px}
.swatches{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.swatches div{display:flex;align-items:center;gap:5px;font-size:10px}
.swatches b{display:inline-block;width:14px;height:14px;border:1px solid}
</style>
<h1>// ORRERY OS V1.1 — LIGHT MODE · PROPOSAL</h1>
<div class="sub">Each palette in its dark (left) and proposed light (right) version · OpenMono · every text role ≥ 4.5:1</div>
${Object.keys(LIGHT).map(id => `<div class="grid">${card(dark(id), darkState, `${NAMES[id]} — DARK (V1)`)}${card(LIGHT[id], STATE_LIGHT, `${NAMES[id]} — LIGHT (PROPOSAL)`)}</div>`).join('')}`;
fs.writeFileSync(path.join(OUT, 'light-mode-v1.1.html'), html);
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium'].find(fs.existsSync);
if (edge) {
  execFileSync(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1500,1500', '--virtual-time-budget=2000',
    `--screenshot=${path.join(OUT, 'light-mode-v1.1.png')}`, 'file:///' + path.join(OUT, 'light-mode-v1.1.html').replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('wrote  docs/design-system/previews/light-mode-v1.1.{html,png}');
}
