// Apply the saved palette and type before first paint, so the page never flashes palette A.
try {
  const s = JSON.parse(localStorage.getItem('orrery.home.settings') || '{}');
  if (s.palette) document.documentElement.dataset.palette = s.palette;
  if (s.type) document.documentElement.dataset.type = s.type;
} catch (e) { /* storage blocked: defaults apply */ }
