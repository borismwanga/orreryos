// Every palette an image builder renders: a, b, c and their light versions a-light, b-light, c-light (D19).
// Files are named after these ids (orrery-c-light-2560x1440.png), so a setup picks one by "<palette>" or "<palette>-light".
export function withLight(tokens) {
  const light = Object.entries(tokens.palettesLight || {}).map(([id, t]) => [`${id}-light`, t]);
  return { ...tokens.palettes, ...Object.fromEntries(light) };
}
