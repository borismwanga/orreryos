// Apply the palette and type before first paint, so the page never flashes the wrong palette.
// Order: an explicit choice saved by the page (/palette b) → the installed system's (system.js) → A.
try {
  const s = JSON.parse(localStorage.getItem('orrery.home.settings') || '{}');
  const sys = window.ORRERY_SYSTEM || {};
  const palette = s.palette && s.palette !== 'system' ? s.palette : sys.palette || 'a';
  document.documentElement.dataset.palette = palette;
  document.documentElement.dataset.type = s.type || sys.type || 'mono';
} catch (e) { /* storage blocked: defaults apply */ }
