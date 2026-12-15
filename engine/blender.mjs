// Find Blender: ORRERY_BLENDER, then the usual install folders (newest first).
import fs from 'node:fs';
import path from 'node:path';

export function findBlender() {
  const pf = process.env.ProgramFiles || 'C:/Program Files';
  const win = fs.existsSync(path.join(pf, 'Blender Foundation'))
    ? fs.readdirSync(path.join(pf, 'Blender Foundation')).sort().reverse().map(d => path.join(pf, 'Blender Foundation', d, 'blender.exe'))
    : [];
  const c = [process.env.ORRERY_BLENDER, ...win, '/Applications/Blender.app/Contents/MacOS/Blender', '/usr/bin/blender', '/snap/bin/blender'];
  const hit = c.find(p => p && fs.existsSync(p));
  if (!hit) throw new Error('Blender not found: install Blender 5.1+ or set ORRERY_BLENDER to its executable.');
  return hit;
}
