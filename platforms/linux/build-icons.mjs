#!/usr/bin/env node
// Orrery icon theme for Linux (freedesktop): the desktop glyphs (assets/icons/glyphs.mjs) as scalable SVGs in each
// palette, under the names Plasma, Dolphin and GTK use for places, devices and a few system apps.
//   node platforms/linux/build-icons.mjs   → platforms/linux/icons/Orrery-{A,B,C}(-Light)/  (outside dist/, which the token build prunes)
// Only these icons: setup.sh writes index.theme so everything else falls back to the theme you already use.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GLYPHS } from '../../assets/icons/glyphs.mjs';
import { withLight } from '../../design-system/build/palettes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(fs.readFileSync(path.join(HERE, '../../design-system/dist/tokens.json'), 'utf8'));

// freedesktop context → { icon name: glyph }
const MAP = {
  places: {
    folder: 'folder', 'folder-open': 'folder', 'inode-directory': 'folder',
    'folder-documents': 'documents', 'folder-download': 'downloads', 'folder-downloads': 'downloads',
    'folder-pictures': 'pictures', 'folder-image': 'pictures', 'folder-music': 'music', 'folder-sound': 'music',
    'folder-videos': 'videos', 'folder-video': 'videos', 'user-desktop': 'desktop', 'folder-desktop': 'desktop',
    'user-home': 'home', 'folder-home': 'home', 'user-trash': 'recycle-empty', 'user-trash-full': 'recycle-full',
    'network-workgroup': 'network', 'folder-network': 'network', 'folder-remote': 'network', 'start-here': 'orrery',
    'start-here-kde': 'orrery', 'start-here-kde-plasma': 'orrery',
  },
  devices: { 'drive-harddisk': 'drive', 'drive-harddisk-solidstate': 'drive', 'computer': 'computer', 'computer-laptop': 'computer' },
  apps: { 'utilities-terminal': 'terminal', 'internet-web-browser': 'browser', 'preferences-system': 'settings',
    'systemsettings': 'settings', 'system-search': 'search', 'system-lock-screen': 'lock',
    // the dock's apps: terminal, browser, files (and settings above)
    kitty: 'terminal', 'brave-browser': 'browser', 'org.kde.dolphin': 'folder', 'system-file-manager': 'folder' },
};

function svg(name, line, accent) {
  const g = GLYPHS[name], sw = 1.3;
  const solid = (s, c) => s.replace(/class="solid"/g, `fill="${c}" stroke="none"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
    `<g fill="none" stroke="${line}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter">${solid(g.line, line)}</g>` +
    `<g fill="${g.fill ? accent : 'none'}" stroke="${accent}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter">${solid(g.signal, accent)}</g></svg>\n`;
}

const out = path.join(HERE, 'icons');
fs.rmSync(out, { recursive: true, force: true });
// the light themes (light mode, D19) as Orrery-A-Light …: ink line art for light grounds
const themeName = id => `Orrery-${id.replace('-light', '').toUpperCase()}${id.endsWith('-light') ? '-Light' : ''}`;
for (const [id, t] of Object.entries(withLight(tokens))) {
  const dir = path.join(out, themeName(id));
  let n = 0;
  for (const [ctx, icons] of Object.entries(MAP)) {
    fs.mkdirSync(path.join(dir, 'scalable', ctx), { recursive: true });
    for (const [icon, glyph] of Object.entries(icons)) {
      fs.writeFileSync(path.join(dir, 'scalable', ctx, `${icon}.svg`), svg(glyph, t.bright, t.accent));
      n++;
    }
  }
  console.log(`wrote  icons/${themeName(id)}/ (${n} icons)`);
}
