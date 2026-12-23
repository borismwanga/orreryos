// Orrery — ORBIT panel (bottom right), palette {{palette|upper}}. GENERATED from design-system tokens (platforms/macos/src).
// Mercury → Jupiter at their real heliocentric mean longitudes and the Moon around Earth (the elements of
// conky/orbital.lua and web/packages/ui/src/ephemeris.ts). From today's real positions it runs as a time-lapse,
// 1 year = 4 min; the caption shows the simulated date, so it never passes for live data. Positions are computed
// 5 times a second, like conky's ORBIT (update_interval 0.2): CSS animation of SVG made WebKit repaint the panel at
// 60 fps (~8 % of an M1 core).
// Earth carries the accent (D13: "you are here").

export const command = dispatch => dispatch({ type: 'TICK', now: Date.now() });
export const refreshFrequency = 200;

export const className = `
  bottom: 20px; right: 20px; width: 380px; height: 380px;
  font-family: 'JetBrains Mono', ui-monospace, monospace; pointer-events: none;
`;

const W = 380, CX = W / 2, CY = W / 2 + 4, R = 150;
const SECONDS_PER_YEAR = 240, YEAR = 365.256, J2000 = Date.UTC(2000, 0, 1, 12);
// name, mean longitude at J2000 (deg), period (days), ring (share of R), dot radius (px)
const PLANETS = [
  ['MERCURY', 252.25, 87.969, 0.20, 1.8], ['VENUS', 181.98, 224.701, 0.31, 2.4], ['EARTH', 100.46, 365.256, 0.44, 3.0],
  ['MARS', 355.43, 686.98, 0.60, 2.4], ['JUPITER', 34.40, 4332.59, 0.84, 4.2],
];
const T0 = Date.now();                      // the time-lapse starts when the widget loads
const DAYS0 = (T0 - J2000) / 86400000;
const norm = d => ((d % 360) + 360) % 360;
const C = {
  faint: 'rgba({{orbit|rgb}}, {{orbitAlpha.faint}})', dim: 'rgba({{orbit|rgb}}, {{orbitAlpha.dim}})',
  mid: 'rgba({{orbit|rgb}}, {{orbitAlpha.mid}})', hi: 'rgba({{orbit|rgb}}, {{orbitAlpha.hi}})',
  signal: '{{accent}}', label: '{{orbitLabel}}', labelB: '{{orbitLabelBright}}',
};

const ticks = Array.from({ length: 72 }, (_, i) => {
  const a = i / 72 * 2 * Math.PI, l = i % 6 === 0 ? 6 : 3, r = R + 12;
  return <line key={i} x1={CX + Math.cos(a) * (r - l)} y1={CY + Math.sin(a) * (r - l)} x2={CX + Math.cos(a) * r} y2={CY + Math.sin(a) * r} stroke={C.dim} strokeWidth="0.5" />;
});

const Txt = ({ x, y, size = 7, fill, children }) => <text x={x} y={y} fontSize={size} fill={fill} letterSpacing="0.04em">{children}</text>;

const Static = () => (
  <g>
    <circle cx={CX} cy={CY} r={R + 12} fill="none" stroke={C.faint} strokeWidth="0.5" />
    {ticks}
    {PLANETS.map(p => <circle key={p[0]} cx={CX} cy={CY} r={R * p[3]} fill="none" stroke={C.dim} strokeWidth="0.6" strokeDasharray="1.5 4" />)}
    <circle cx={CX} cy={CY} r="5" fill={C.hi} />
    <circle cx={CX} cy={CY} r="9" fill="none" stroke={C.mid} strokeWidth="0.5" />
    <Txt x={CX + 12} y={CY + 3} fill={C.labelB}>SUN</Txt>
  </g>
);

const norm360 = d => ((d % 360) + 360) % 360;
const Bodies = ({ days }) => (
  <g>
    {PLANETS.map(([n, L0, T, ring, size]) => {
      const L = norm360(L0 + 360 / T * days) * Math.PI / 180;
      const x = CX + Math.cos(L) * R * ring, y = CY - Math.sin(L) * R * ring;   // the sky turns counter-clockwise
      const isEarth = n === 'EARTH', col = isEarth ? C.signal : C.hi;
      const m = norm360(218.32 + 13.176396 * days) * Math.PI / 180;
      return (
        <g key={n}>
          <circle cx={x} cy={y} r={size} fill={col} />
          <Txt x={x + size + 4} y={y - size - 3} fill={isEarth ? C.signal : C.label}>{n}</Txt>
          {isEarth && <circle cx={x} cy={y} r="11" fill="none" stroke={C.dim} strokeWidth="0.4" />}
          {isEarth && <circle cx={x + Math.cos(m) * 11} cy={y - Math.sin(m) * 11} r="1.4" fill={C.hi} />}
        </g>
      );
    })}
  </g>
);

export const initialState = { now: T0 };
export const updateState = (e, s) => (e.type === 'TICK' ? { now: e.now } : s);

export const render = ({ now }) => {
  const days = DAYS0 + (now - T0) / 1000 / SECONDS_PER_YEAR * YEAR;
  const date = new Date(J2000 + days * 86400000).toISOString().slice(0, 10);
  return (
    <svg width={W} height={W} viewBox={`0 0 ${W} ${W}`}>
      <Static />
      <Bodies days={days} />
      <Txt x={10} y={16} size={9} fill={C.label}>// ORBIT.__HOST__ — ORRERY</Txt>
      <Txt x={10} y={W - 10} size={8} fill={C.label}>{date} · 1 YEAR = 4 MIN</Txt>
    </svg>
  );
};
