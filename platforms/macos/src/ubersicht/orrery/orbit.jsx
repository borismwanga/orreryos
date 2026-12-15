// Orrery — ORBIT panel (bottom right), palette {{palette|upper}}. GENERATED from design-system tokens (platforms/macos/src).
// Mercury → Jupiter at their real heliocentric mean longitudes and the Moon around Earth (the elements of
// conky/orbital.lua and web/packages/ui/src/ephemeris.ts). From today's real positions it runs as a time-lapse,
// 1 year = 4 min; the caption shows the simulated date, so it never passes for live data. The motion is CSS
// animation (the compositor turns each planet's group); only the caption is re-rendered, once a second.
// Earth carries the accent (D13: "you are here").

export const command = dispatch => dispatch({ type: 'TICK', now: Date.now() });
export const refreshFrequency = 1000;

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

// one keyframe pair per body: screen angles grow clockwise, the sky's counter-clockwise, hence the minus signs
const secs = days => days / YEAR * SECONDS_PER_YEAR;
let css = '';
const spin = (name, from, period, cx, cy) => {
  css += `@keyframes ${name} { from { transform: rotate(${(-from).toFixed(3)}deg) } to { transform: rotate(${(-from - 360).toFixed(3)}deg) } }
.${name} { transform-origin: ${cx}px ${cy}px; animation: ${name} ${secs(period).toFixed(3)}s linear infinite; }
@keyframes ${name}-up { from { transform: rotate(${from.toFixed(3)}deg) } to { transform: rotate(${(from + 360).toFixed(3)}deg) } }\n`;
};
const up = (name, period, cx, cy) => { css += `.${name}-up { transform-origin: ${cx}px ${cy}px; animation: ${name}-up ${secs(period).toFixed(3)}s linear infinite; }\n`; };
for (const [n, L0, T, ring] of PLANETS) {
  spin(`o-${n}`, norm(L0 + 360 / T * DAYS0), T, CX, CY);
  up(`o-${n}`, T, CX + R * ring, CY);          // the label turns back so it stays upright
}
// the Moon: relative to Earth's group, it turns at the synodic rate (29.53 days)
const earth = PLANETS[2], EX = CX + R * earth[3];
const moonRel = norm((218.32 + 13.176396 * DAYS0) - (earth[1] + 360 / earth[2] * DAYS0));
spin('o-MOON', moonRel, 1 / (13.176396 / 360 - 1 / 365.256), EX, CY);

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

const Bodies = () => (
  <g>
    {PLANETS.map(([n, , , ring, size]) => {
      const x = CX + R * ring, isEarth = n === 'EARTH', col = isEarth ? C.signal : C.hi;
      return (
        <g key={n} className={`o-${n}`}>
          <circle cx={x} cy={CY} r={size} fill={col} />
          <g className={`o-${n}-up`}><Txt x={x + size + 4} y={CY - size - 3} fill={isEarth ? C.signal : C.label}>{n}</Txt></g>
          {isEarth && <circle cx={x} cy={CY} r="11" fill="none" stroke={C.dim} strokeWidth="0.4" />}
          {isEarth && <g className="o-MOON"><circle cx={x + 11} cy={CY} r="1.4" fill={C.hi} /></g>}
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
      <style>{css}</style>
      <Static />
      <Bodies />
      <Txt x={10} y={16} size={9} fill={C.label}>// ORBIT.__HOST__ — ORRERY</Txt>
      <Txt x={10} y={W - 10} size={8} fill={C.label}>{date} · 1 YEAR = 4 MIN</Txt>
    </svg>
  );
};
