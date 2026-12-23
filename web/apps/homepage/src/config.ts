// Homepage settings: defaults, plus whatever the user saved (localStorage) or imported (JSON file).
// Everything here is editable through /export → edit → /import; nothing is hard-wired in the components.

export type Palette = 'a' | 'b' | 'c';
export type PaletteChoice = Palette | 'system';
export type TypeMode = 'mono' | 'sans';

export interface Shortcut {
  name: string;          // shown in the index, uppercase
  url: string;
  note?: string;         // second line, e.g. what it is
  probe?: boolean;       // check reachability from the browser (SOL services)
}
export interface Group { name: string; items: Shortcut[] }
export interface Note { id: string; text: string; at: string }   // at: ISO time of the last save

/** Written by the platform installer next to the page (dist/system.js): the machine's Orrery settings. */
export interface SystemInfo { palette?: Palette; type?: TypeMode; host?: string; platform?: string; settingsUrl?: string }
export const SYSTEM: SystemInfo = (globalThis as { ORRERY_SYSTEM?: SystemInfo }).ORRERY_SYSTEM ?? {};
export const MAX_NOTES = 5;
/** The shared settings on SOL (D17): plain HTTP on the LAN, the settings aren't secret. */
export const SHARED_URL = SYSTEM.settingsUrl ?? 'http://192.168.1.41:3012/api/settings';

export interface Settings {
  version: 1;
  host: string;                                   // host code in panel headers; '' = the installed system's (or none)
  palette: PaletteChoice;                         // 'system' = follow the installed Orrery palette
  type: TypeMode;
  location: { name: string; lat: number; lon: number };
  engine: string;                                 // default search engine key
  engines: Record<string, { name: string; url: string }>;   // url with %s
  groups: Group[];
  notes: Note[];
}

// Seeded from SOL's own service list (gethomepage /api/services on home.sol.lan, 2026-12-12).
// Proxmox isn't probed: its self-signed TLS certificate makes a browser probe fail even when it's up.
export const DEFAULTS: Settings = {
  version: 1,
  host: '',
  palette: 'system',
  type: 'mono',
  location: { name: 'Ghent, BE', lat: 51.05, lon: 3.72 },
  engine: 'g',
  engines: {
    g:  { name: 'Google',     url: 'https://www.google.com/search?q=%s' },
    b:  { name: 'Brave',      url: 'https://search.brave.com/search?q=%s' },
    d:  { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
    w:  { name: 'Wikipedia',  url: 'https://en.wikipedia.org/w/index.php?search=%s' },
    gh: { name: 'GitHub',     url: 'https://github.com/search?q=%s' },
    yt: { name: 'YouTube',    url: 'https://www.youtube.com/results?search_query=%s' },
  },
  groups: [
    { name: 'SOL', items: [
      { name: 'PROXMOX',   url: 'https://sol.lan:8006',       note: 'sol · hypervisor' },
      { name: 'PORTAINER', url: 'http://ganymede.sol.lan',    note: 'ganymede · containers', probe: true },
      { name: 'ADGUARD',   url: 'http://europa.sol.lan',      note: 'europa · dns',          probe: true },
      { name: 'NPM',       url: 'http://npm.sol.lan',         note: 'io · reverse proxy',    probe: true },
      { name: 'UPTIME',    url: 'http://callisto.sol.lan',    note: 'callisto · uptime',     probe: true },
      { name: 'DOZZLE',    url: 'http://metis.sol.lan',       note: 'metis · logs',          probe: true },
      { name: 'NTFY',      url: 'http://thebe.sol.lan',       note: 'thebe · alerts',        probe: true },
      { name: 'HOMEPAGE',  url: 'http://home.sol.lan',        note: 'sol · dashboard',       probe: true },
    ] },
    { name: 'WORK', items: [
      { name: 'GMAIL',     url: 'https://mail.google.com',     note: 'mail' },
      { name: 'CALENDAR',  url: 'https://calendar.google.com', note: 'calendar' },
      { name: 'GITHUB',    url: 'https://github.com/borismwanga', note: 'borismwanga' },
      { name: 'CLAUDE',    url: 'https://claude.ai',           note: 'claude.ai' },
      { name: 'ORRERY',    url: 'https://github.com/borismwanga/orreryos', note: 'this project' },
    ] },
    { name: 'MEDIA', items: [
      { name: 'YOUTUBE',   url: 'https://www.youtube.com',     note: 'video' },
      { name: 'APPLE MUSIC', url: 'https://music.apple.com',   note: 'music' },
      { name: 'REDDIT',    url: 'https://www.reddit.com',      note: 'reddit' },
    ] },
  ],
  notes: [],
};

const KEY = 'orrery.home.settings';

export function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate({ ...DEFAULTS, ...JSON.parse(raw), version: 1 });
  } catch { /* private window or blocked storage: run on defaults */ }
  return DEFAULTS;
}

export function save(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not persisted; the page still works */ }
}

/** Validates an imported settings file; returns a reason string when it can't be used. */
export function parseImport(text: string): Settings | string {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return 'not a JSON file'; }
  const s = j as Partial<Settings>;
  if (!s || typeof s !== 'object' || !Array.isArray(s.groups)) return 'no "groups" list: export your settings first to see the format';
  if (s.palette && !['a', 'b', 'c', 'system'].includes(s.palette)) return 'palette must be a, b, c or system';
  return migrate({ ...DEFAULTS, ...s, version: 1 } as Settings);
}

/** Older saved settings: a single notes string becomes the first note; Spotify becomes Apple Music. */
function migrate(s: Settings): Settings {
  const legacy = s.notes as unknown;
  if (typeof legacy === 'string') s.notes = legacy.trim() ? [{ id: 'n1', text: legacy, at: new Date().toISOString() }] : [];
  s.groups = s.groups.map(g => ({ ...g, items: g.items.map(i => i.url === 'https://open.spotify.com'
    ? { name: 'APPLE MUSIC', url: 'https://music.apple.com', note: 'music' } : i) }));
  return s;
}

/** Palette actually shown: an explicit choice, else the installed system's, else A. */
// 'system': the machine's palette, else the shared one on SOL, else A
export const effectivePalette = (s: Settings, shared?: { palette: Palette } | null): Palette =>
  (s.palette === 'system' ? SYSTEM.palette ?? shared?.palette ?? 'a' : s.palette);
export const effectiveHost = (s: Settings) => s.host || SYSTEM.host || '';
