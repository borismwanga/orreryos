#!/usr/bin/env node
// Debian boot splash (Plymouth) from the engine: the ARM mark draws itself on, then turns slowly until boot ends.
//   node engine/plymouth.mjs       → platforms/linux/plymouth/orrery-{a,b,c}/ (theme file, script, frames)
// Every turntable frame is its own Blender render (mark scene, --spin), so hidden lines stay right as it turns.
// Frames are transparent PNGs; the script paints the palette ground behind them.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rasterise, cleanup } from '../design-system/build/raster.mjs';
import { decode, crop, encode } from '../design-system/build/png.mjs';
import { findBlender } from './blender.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system/dist/tokens.json'), 'utf8'));
const OUT = path.join(ROOT, 'platforms/linux/plymouth');
const S = 480;                 // frame size (px); Plymouth centres it
const DRAW = 36, TURN = 48;    // frames: draw-on, then one full turn (7.5° per frame), looped

// 1. Blender: one render per turntable angle
const blender = findBlender();
const spins = [];
for (let k = 0; k < TURN; k++) {
  const name = `plymouth/spin-${String(k).padStart(2, '0')}`;
  execFileSync(blender, ['-b', '--factory-startup', '--python', path.join(HERE, 'blender', 'lines.py'), '--',
    '--scene', 'mark', '--size', `${S}x${S}`, '--spin', String(k * 360 / TURN), '--turntable', '1', '--name', name], { stdio: 'ignore' });
  spins.push(JSON.parse(fs.readFileSync(path.join(HERE, 'out', name, 'lines.json'), 'utf8')).layers);
}
console.log(`blender ${TURN} turntable renders`);

// 2. drawing: hidden-line, optionally only the first `frac` of every line, hidden lines at `hid` opacity
const len = p => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
function cut(p, frac) {
  if (frac >= 1) return p;
  let want = len(p) * frac, out = [p[0], p[1]];
  for (let i = 2; i < p.length && want > 0; i += 2) {
    const d = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (d <= want) { out.push(p[i], p[i + 1]); want -= d; continue; }
    const t = want / d;
    out.push(+(p[i - 2] + (p[i] - p[i - 2]) * t).toFixed(1), +(p[i - 1] + (p[i + 1] - p[i - 1]) * t).toFixed(1));
    break;
  }
  return out;
}
const d = polys => polys.filter(p => p.length >= 4).map(p => `M${p[0]} ${p[1]}L${p.slice(2).join(' ')}`).join('');
function frame(L, t, frac, hid) {
  const orb = a => `rgba(${[1, 3, 5].map(i => parseInt(t.orbit.slice(i, i + 2), 16)).join(',')},${t[`orbitAlpha.${a}`] * hid})`;
  const u = S / 1000 * 2.2;
  const g = (k, stroke, w, dash) => `<path fill="none" stroke="${stroke}" stroke-width="${(w * u).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${(3 * u).toFixed(1)} ${(4 * u).toFixed(1)}"` : ''} d="${d((L[k] || []).map(p => cut(p, frac)))}"/>`;
  return (hid > 0 ? g('base.hidden', orb('mid'), 0.9, true) + g('signal.hidden', t.accent, 0.9, true) : '') +
    g('base.visible', t.bright, 1.3) + g('signal.visible', t.accent, 1.6);
}
const ease = x => 1 - Math.pow(1 - x, 3);

// 3. frames per palette, 12 to a strip, cut apart
for (const [pal, t] of Object.entries(tokens.palettes)) {
  const frames = [];
  for (let i = 0; i < DRAW; i++) {
    const x = i / (DRAW - 1);
    frames.push(frame(spins[0], t, ease(Math.min(1, x / 0.75)), Math.max(0, (x - 0.7) / 0.3)));
  }
  for (let k = 0; k < TURN; k++) frames.push(frame(spins[k], t, 1, 1));
  const dir = path.join(OUT, `orrery-${pal}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  for (let s0 = 0; s0 < frames.length; s0 += 12) {
    const chunk = frames.slice(s0, s0 + 12);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S * chunk.length}" height="${S}">` +
      chunk.map((f, j) => `<g transform="translate(${j * S} 0)">${f}</g>`).join('') + '</svg>';
    const strip = decode(rasterise(svg, S * chunk.length, S, path.join(dir, '.strip.png')));
    chunk.forEach((_, j) => fs.writeFileSync(path.join(dir, 'frames', `frame-${String(s0 + j).padStart(3, '0')}.png`), encode(crop(strip, j * S, 0, S, S))));
  }
  fs.rmSync(path.join(dir, '.strip.png'), { force: true });

  const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(', ');
  fs.writeFileSync(path.join(dir, `orrery-${pal}.plymouth`), `[Plymouth Theme]
Name=Orrery ${pal.toUpperCase()}
Description=Orrery OS ${tokens.version} — the ARM mark draws itself on, then turns until boot ends (palette ${pal.toUpperCase()})
ModuleName=script

[script]
ImageDir=/usr/share/plymouth/themes/orrery-${pal}/frames
ScriptFile=/usr/share/plymouth/themes/orrery-${pal}/orrery.script
`);
  fs.writeFileSync(path.join(dir, 'orrery.script'), `# GENERATED by engine/plymouth.mjs — Orrery OS boot splash, palette ${pal.toUpperCase()}
# ${DRAW} draw-on frames, then a ${TURN}-frame turn of the mark, looped. Plymouth calls refresh about 50 times a second.

Window.SetBackgroundTopColor(${rgb(t.bg)});
Window.SetBackgroundBottomColor(${rgb(t.bg)});

DRAW = ${DRAW};
TURN = ${TURN};
for (i = 0; i < DRAW + TURN; i++) {
  n = "" + i;
  while (String(n).Length() < 3) n = "0" + n;
  frame[i] = Image("frame-" + n + ".png");
}
mark = Sprite(frame[0]);
mark.SetX(Window.GetX() + Window.GetWidth() / 2 - frame[0].GetWidth() / 2);
mark.SetY(Window.GetY() + Window.GetHeight() / 2 - frame[0].GetHeight() / 2);

tick = 0;
fun refresh_callback() {
  tick++;
  i = Math.Int(tick / 2);                       # 25 frames per second while drawing on
  if (i >= DRAW) i = DRAW + Math.Int((tick / 2 - DRAW) / 2) % TURN;   # 12.5 per second while turning
  mark.SetImage(frame[i]);
}
Plymouth.SetRefreshFunction(refresh_callback);

# disk unlock / passwords: a line of bullets under the mark
fun display_password_callback(prompt, bullets) {
  text = prompt + "  ";
  for (b = 0; b < bullets; b++) text += "•";
  entry.image = Image.Text(text, ${rgb(t.text)});
  entry.sprite = Sprite(entry.image);
  entry.sprite.SetX(Window.GetX() + Window.GetWidth() / 2 - entry.image.GetWidth() / 2);
  entry.sprite.SetY(mark.GetY() + frame[0].GetHeight() + 24);
}
Plymouth.SetDisplayPasswordFunction(display_password_callback);

fun display_normal_callback() {
  entry.sprite = NULL;
}
Plymouth.SetDisplayNormalFunction(display_normal_callback);
`);
  console.log(`wrote  plymouth/orrery-${pal}/ (${frames.length} frames)`);
}

// 4. preview strip: every 6th frame of palette A
{
  const t = tokens.palettes.a, picks = [];
  for (let i = 0; i < DRAW + TURN; i += 6) picks.push(i);
  const w = 160, svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * picks.length}" height="${w}"><rect width="${w * picks.length}" height="${w}" fill="${t.bg}"/>` +
    picks.map((i, j) => `<image x="${j * w}" y="0" width="${w}" height="${w}" href="data:image/png;base64,${fs.readFileSync(path.join(OUT, 'orrery-a', 'frames', `frame-${String(i).padStart(3, '0')}.png`)).toString('base64')}"/>`).join('') + '</svg>';
  rasterise(svg, w * picks.length, w, path.join(OUT, 'preview.png'));
  console.log('wrote  plymouth/preview.png');
}
fs.rmSync(path.join(HERE, 'out', 'plymouth'), { recursive: true, force: true });
cleanup();
