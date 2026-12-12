// Rasterise SVG with headless Edge or Chrome. Shared by the brand and wallpaper builds; no npm packages.
// Set ORRERY_CHROME to the browser executable if it isn't found.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

function findBrowser() {
  const c = [process.env.ORRERY_CHROME,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/microsoft-edge'];
  const hit = c.find(p => p && fs.existsSync(p));
  if (!hit) throw new Error('Edge or Chrome not found. Set ORRERY_CHROME to its executable.');
  return hit;
}

let browser, tmp;

// Render an <svg> of exactly width×height to outPng (transparent where the SVG is). Returns the PNG bytes.
export function rasterise(svg, width, height, outPng) {
  browser ??= findBrowser();
  tmp ??= fs.mkdtempSync(path.join(os.tmpdir(), 'orrery-raster-'));
  const page = path.join(tmp, `r${width}x${height}.html`);
  fs.writeFileSync(page, `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:transparent">${svg.replace(/^<svg /, '<svg style="display:block" ')}</body></html>`);
  fs.mkdirSync(path.dirname(outPng), { recursive: true });
  execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${width},${height}`, `--screenshot=${outPng}`, pathToFileURL(page).href], { stdio: 'ignore' });
  const b = fs.readFileSync(outPng);
  if (b.readUInt32BE(16) !== width || b.readUInt32BE(20) !== height) throw new Error(`${outPng}: expected ${width}×${height}`);
  return b;
}

export function cleanup() {
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  tmp = undefined;
}
