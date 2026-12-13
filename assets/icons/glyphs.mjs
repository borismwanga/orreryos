// Orrery icon glyphs on a 24×24 grid. Line art only, square caps, mitre joins; content stays inside 2..22.
// Each glyph has `line` (drawn in the palette's bright colour) and `signal`: the one element that carries the
// accent colour (D13), e.g. the download arrow or the camera lens. `fill: true` marks shapes drawn filled.
// Names are what the icon shows, not where it's used; platforms map their slots to these names.

const gear = (() => {
  // 8-tooth cog, outer radius 9, root radius 7, around (12,12)
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    for (const [da, r] of [[-0.20, 7], [-0.13, 9.3], [0.13, 9.3], [0.20, 7]]) {
      pts.push([12 + Math.cos(a + da) * r, 12 + Math.sin(a + da) * r].map(v => +v.toFixed(2)).join(' '));
    }
  }
  return `M${pts.join('L')}Z`;
})();

export const GLYPHS = {
  folder: {
    line: '<path d="M11.5 8.5h10v11h-19v-13"/>',
    signal: '<path d="M2.5 6.5h7l2 2"/>' },
  documents: {
    line: '<path d="M5.5 2.5h9l4 4v15h-13z"/><path d="M14.5 2.5v4h4"/><path d="M8.5 15.5h7M8.5 18.5h5"/>',
    signal: '<path d="M8.5 12.5h7"/>' },
  downloads: {
    line: '<path d="M3.5 15.5v5h17v-5"/>',
    signal: '<path d="M12 3.5v11"/><path d="M7.5 10.5l4.5 4.5 4.5-4.5"/>' },
  pictures: {
    line: '<rect x="2.5" y="4.5" width="19" height="15"/><path d="M2.5 16.5l5.5-5 4.5 4 3-2.5 6 4.5"/>',
    signal: '<circle cx="16" cy="9" r="1.8"/>' },
  music: {
    line: '<path d="M8.5 18V6.5l12-3V16"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="16" r="2.5"/>',
    signal: '<path d="M8.5 10l12-3"/>' },
  videos: {
    line: '<rect x="2.5" y="5.5" width="19" height="13"/>',
    signal: '<path d="M10 9v6l5-3z"/>' },
  desktop: {
    line: '<rect x="2.5" y="3.5" width="19" height="13"/><path d="M9 20.5h6M12 16.5v4"/>',
    signal: '<path d="M5.5 6.5h3v3h-3z"/>' },
  computer: {
    line: '<rect x="3.5" y="4.5" width="17" height="11"/><path d="M1.5 19.5h21"/><path d="M8 15.5l-1.5 4M16 15.5l1.5 4"/>',
    signal: '<path d="M6.5 7.5h5"/>' },
  home: {
    line: '<path d="M3.5 11l8.5-7.5 8.5 7.5"/><path d="M5.5 9.5v11h13v-11"/>',
    signal: '<path d="M10 20.5v-6h4v6"/>' },
  'recycle-empty': {
    line: '<path d="M3.5 6.5h17"/><path d="M5.5 6.5l1.5 14h10l1.5-14"/><path d="M10 10v7M14 10v7"/>',
    signal: '<path d="M9 6.5v-3h6v3"/>' },
  'recycle-full': {
    line: '<path d="M3.5 9.5h17"/><path d="M5.5 9.5l1.5 11h10l1.5-11"/><path d="M10 13v4.5M14 13v4.5"/>',
    signal: '<path d="M7 9.5l2-6 5 1.5M13 9.5l3.5-5.5 2.5 1.5"/>' },
  network: {
    line: '<path d="M12 7v4.5M12 11.5l-6.5 5.5M12 11.5l6.5 5.5"/><circle cx="5" cy="18.5" r="2"/><circle cx="19" cy="18.5" r="2"/>',
    signal: '<circle cx="12" cy="5" r="2"/>' },
  drive: {
    line: '<rect x="2.5" y="7.5" width="19" height="9"/><path d="M5.5 12h8"/>',
    signal: '<circle cx="18" cy="12" r="1.2"/>', fill: true },
  terminal: {
    line: '<rect x="2.5" y="4.5" width="19" height="15"/><path d="M12 15.5h5"/>',
    signal: '<path d="M6.5 9l3 3-3 3"/>' },
  browser: {
    line: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/>',
    signal: '<path d="M2.5 12h19"/>' },
  settings: {
    line: `<path d="${gear}"/>`,
    signal: '<circle cx="12" cy="12" r="3"/>' },
  camera: {
    line: '<path d="M2.5 7.5h4.5l2-3h6l2 3h4.5v12h-19z"/>',
    signal: '<circle cx="12" cy="13" r="3.5"/>' },
  mail: {
    line: '<rect x="2.5" y="5.5" width="19" height="13"/>',
    signal: '<path d="M2.5 6l9.5 7.5 9.5-7.5"/>' },
  code: {
    line: '<path d="M7.5 7l-5 5 5 5M16.5 7l5 5-5 5"/>',
    signal: '<path d="M13.5 4.5l-3 15"/>' },
  chat: {
    line: '<path d="M2.5 4.5h19v12h-11l-5 4v-4h-3z"/>',
    signal: '<path d="M7.5 10.5h1M11.5 10.5h1M15.5 10.5h1"/>' },
  game: {
    line: '<path d="M6 7.5h12l3.5 10.5-4 1.5-3-4h-5l-3 4-4-1.5z"/><path d="M8 10v4M6 12h4"/>',
    signal: '<circle cx="15" cy="11" r="0.9"/><circle cx="17.5" cy="13" r="0.9"/>', fill: true },
  store: {
    line: '<path d="M3.5 7.5h17l-1.5 13h-14z"/>',
    signal: '<path d="M8.5 10V6a3.5 3.5 0 0 1 7 0v4"/>' },
  notes: {
    line: '<rect x="4.5" y="2.5" width="15" height="19"/><path d="M8 11.5h8M8 15h8M8 18.5h5"/>',
    signal: '<path d="M8 7h8"/>' },
  search: {
    line: '<circle cx="10.5" cy="10.5" r="6.5"/>',
    signal: '<path d="M15.5 15.5l5.5 5.5"/>' },
  lock: {
    line: '<rect x="4.5" y="10.5" width="15" height="11"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    signal: '<path d="M12 14.5v3"/>' },
  orrery: {
    // the brand mark (assets/brand) on the 24 grid: 240° arc, arm, sun; the planet is the signal
    line: '<path d="M12 2.25A9.75 9.75 0 1 1 3.56 16.88"/><path d="M12 12l6.9-6.9"/><circle cx="12" cy="12" r="1.9" class="solid"/>',
    signal: '<circle cx="18.9" cy="5.1" r="1.6" class="solid"/>' },
};

// Extra glyphs for the mobile pack (iOS / iPadOS home-screen icons). Kept apart so the desktop pack is unchanged.
export const MOBILE_GLYPHS = {
  phone: {
    line: '<path d="M6.5 3.5h3l1.5 4.5-2 1.5c1 2.5 3 4.5 5.5 5.5l1.5-2 4.5 1.5v3c0 1.1-.9 2-2 2C10 19.5 4.5 14 4.5 5.5c0-1.1.9-2 2-2z"/>',
    signal: '<path d="M14.5 3.5a6 6 0 0 1 6 6"/>' },
  maps: {
    line: '<path d="M2.5 5.5l6-2 7 2 6-2v15l-6 2-7-2-6 2z"/><path d="M8.5 3.5v15M15.5 5.5v15"/>',
    signal: '<circle cx="12" cy="11" r="1.6"/>', fill: true },
  weather: {
    line: '<path d="M7.5 19.5h10a3.5 3.5 0 0 0 .4-7 5.5 5.5 0 0 0-10.6-1.2A4.1 4.1 0 0 0 7.5 19.5z"/>',
    signal: '<path d="M8.5 2.5v2M2.5 8.5h2M4.3 4.3l1.4 1.4M12.7 4.3l-1.4 1.4"/>' },
  clock: {
    line: '<circle cx="12" cy="12" r="9.5"/>',
    signal: '<path d="M12 6.5V12l3.5 2.5"/>' },
  calendar: {
    line: '<rect x="3.5" y="4.5" width="17" height="16"/><path d="M3.5 9.5h17M8 2.5v4M16 2.5v4"/>',
    signal: '<path d="M13.5 13.5h3v3h-3z"/>' },
  reminders: {
    line: '<path d="M10.5 6.5h10M10.5 12h10M10.5 17.5h10"/><circle cx="5.5" cy="12" r="1.5"/><circle cx="5.5" cy="17.5" r="1.5"/>',
    signal: '<path d="M3.5 6.5l1.5 1.5 3-3"/>' },
  health: {
    line: '<path d="M12 20.5s-8.5-5-8.5-11a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2c0 6-8.5 11-8.5 11z"/>',
    signal: '<path d="M6.5 11.5h3l1.5-3 2 6 1.5-3h3"/>' },
  wallet: {
    line: '<rect x="2.5" y="6.5" width="19" height="14"/><path d="M4.5 6.5l11-3.5 1.5 3.5"/>',
    signal: '<path d="M15.5 11.5h6v4h-6z"/>' },
  shortcuts: {
    line: '<path d="M12 2.5l9.5 9.5-9.5 9.5-9.5-9.5z"/>',
    signal: '<path d="M12 7.5l4.5 4.5-4.5 4.5-4.5-4.5z"/>' },
  calculator: {
    line: '<rect x="4.5" y="2.5" width="15" height="19"/><path d="M7.5 5.5h9v4h-9z"/><path d="M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17.5h2M11 17.5h2"/>',
    signal: '<path d="M14.5 16.5h2v3h-2z"/>' },
  contacts: {
    line: '<rect x="5.5" y="2.5" width="15" height="19"/><circle cx="13" cy="9.5" r="2.5"/><path d="M8.5 17.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4"/>',
    signal: '<path d="M3.5 7h3M3.5 12h3M3.5 17h3"/>' },
  watch: {
    line: '<rect x="6.5" y="6.5" width="11" height="11"/><path d="M8.5 6.5l1-4h5l1 4M8.5 17.5l1 4h5l1-4"/>',
    signal: '<path d="M12 9.5V12l2 1"/>' },
  podcasts: {
    line: '<path d="M6.3 17.5a8 8 0 1 1 11.4 0"/><path d="M8.8 14.8a4.5 4.5 0 1 1 6.4 0"/><path d="M12 15.5v6"/>',
    signal: '<circle cx="12" cy="11.5" r="1.6"/>', fill: true },
  fitness: {
    line: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.5"/>',
    signal: '<circle cx="12" cy="12" r="3.5"/>' },
};
