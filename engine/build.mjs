#!/usr/bin/env node
// Orrery Engine: one command from a 3D scene to styled SVGs.
//   node engine/build.mjs [scene] [--size 1600x1000] [--date YYYY-MM-DD] [--name folder]
// --name writes to engine/out/<folder> (e.g. the same scene square, for icons).
// 1. Blender (headless) builds engine/scenes/<scene>.py and writes engine/out/<scene>/lines.json
// 2. engine/style.mjs turns it into SVGs per preset and palette, a draw-on SVG and sheet.png
// Blender is found in the usual install folders, or set ORRERY_BLENDER to its executable.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const scene = argv[0] && !argv[0].startsWith('--') ? argv.shift() : 'orrery';

function findBlender() {
  const pf = process.env.ProgramFiles || 'C:/Program Files';
  const win = fs.existsSync(path.join(pf, 'Blender Foundation'))
    ? fs.readdirSync(path.join(pf, 'Blender Foundation')).sort().reverse().map(d => path.join(pf, 'Blender Foundation', d, 'blender.exe'))
    : [];
  const c = [process.env.ORRERY_BLENDER, ...win, '/Applications/Blender.app/Contents/MacOS/Blender', '/usr/bin/blender', '/snap/bin/blender'];
  const hit = c.find(p => p && fs.existsSync(p));
  if (!hit) throw new Error('Blender not found: install Blender 5.1+ or set ORRERY_BLENDER to its executable.');
  return hit;
}

const blender = findBlender();
const log = execFileSync(blender, ['-b', '--factory-startup', '--python', path.join(HERE, 'blender', 'lines.py'), '--', '--scene', scene, ...argv],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const line = log.split('\n').find(l => l.startsWith('ORRERY-ENGINE'));
if (!line) { process.stderr.write(log); throw new Error('Blender did not write the lines (see the log above).'); }
console.log(line.replace('ORRERY-ENGINE ', 'blender '));
const ni = argv.indexOf('--name');
execFileSync(process.execPath, [path.join(HERE, 'style.mjs'), ni >= 0 ? argv[ni + 1] : scene], { stdio: 'inherit' });
