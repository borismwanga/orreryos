// Heliocentric mean longitudes (J2000 mean elements, circular orbits). Accurate to a few degrees: what a
// one-pixel orbit can show. Same model as assets/wallpapers/build.mjs.

export interface Planet { name: string; L0: number; T: number; ring: number; dot: number }

export const PLANETS: Planet[] = [
  { name: 'MERCURY', L0: 252.25, T: 87.969,  ring: 0.20, dot: 0.006 },
  { name: 'VENUS',   L0: 181.98, T: 224.701, ring: 0.31, dot: 0.009 },
  { name: 'EARTH',   L0: 100.46, T: 365.256, ring: 0.44, dot: 0.010 },
  { name: 'MARS',    L0: 355.43, T: 686.98,  ring: 0.60, dot: 0.008 },
  { name: 'JUPITER', L0: 34.40,  T: 4332.59, ring: 0.84, dot: 0.016 },
];

const J2000 = Date.UTC(2000, 0, 1, 12);
const norm = (deg: number) => ((deg % 360) + 360) % 360;

export const daysSinceJ2000 = (d: Date) => (d.getTime() - J2000) / 864e5;

/** heliocentric longitude in degrees, 0° = vernal equinox, counter-clockwise */
export const longitude = (p: Planet, d: Date) => norm(p.L0 + (360 / p.T) * daysSinceJ2000(d));

/** the Moon's geocentric mean longitude in degrees */
export const moonLongitude = (d: Date) => norm(218.32 + 13.176396 * daysSinceJ2000(d));
