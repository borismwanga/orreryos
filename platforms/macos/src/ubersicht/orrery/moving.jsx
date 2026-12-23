// Orrery — moving wallpaper (behind the panels), palette {{palette|upper}}. GENERATED from design-system tokens.
// Installed by setup.sh --moving, which puts the engine data above this line (const D) and sets the mode:
//   engine  the wallpaper image holds the engine's orbits and Sun (engine/wallpapers.mjs --moving); this layer draws
//           the planets, the Moon and Saturn's ring through the engine camera's projection, like the Windows skin
//           Moving3D and the Plasma plugin. Re-rendered 10 times a second.
//   orrery  the 2D orrery (the ORBIT panel's drawing at full size), turned by CSS animation.
//   mark    the 3D ARM mark turning slowly (48 Engine renders in turn/, engine/turntable.mjs), 6 frames a second.
// Both start from today's real positions (mean longitudes) and run as a time-lapse, 1 year = 4 min; the caption
// shows the simulated date, so it never passes for live data. Earth carries the accent (D13).
// On battery everything stands still (as on Linux): the turning mark costs WebKit ~14 % of a core on an M1.
const MODE = '__MODE__';
import { run } from 'uebersicht';

// mains power or battery, checked once a minute (pmset)
let lastPower = 0;
export const command = dispatch => {
  dispatch({ type: 'TICK', now: Date.now() });
  if (Date.now() - lastPower > 60000) {
    lastPower = Date.now();
    run('pmset -g ps | head -1').then(out => dispatch({ type: 'POWER', ac: !/Battery Power/.test(out) })).catch(() => {});
  }
};
export const refreshFrequency = MODE === 'engine' ? 100 : MODE === 'mark' ? 160 : 1000;
export const className = `top: 0; left: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: -1;
  font-family: 'JetBrains Mono', ui-monospace, monospace;`;

const J2000 = Date.UTC(2000, 0, 1, 12), YEAR = 365.256, SECONDS_PER_YEAR = 240;
const T0 = Date.now(), DAYS0 = (T0 - J2000) / 86400000;
const daysAt = now => DAYS0 + (now - T0) / 1000 / SECONDS_PER_YEAR * YEAR;
const norm = d => ((d % 360) + 360) % 360;
const C = {
  ground: '{{bg}}', bright: '{{bright}}', signal: '{{accent}}', label: '{{orbitLabel}}', labelB: '{{orbitLabelBright}}',
  header: '{{header}}', muted: '{{muted}}',
  faint: 'rgba({{orbit|rgb}}, {{orbitAlpha.faint}})', dim: 'rgba({{orbit|rgb}}, {{orbitAlpha.dim}})',
  mid: 'rgba({{orbit|rgb}}, {{orbitAlpha.mid}})', hi: 'rgba({{orbit|rgb}}, {{orbitAlpha.hi}})',
};

// ── engine (3D) ─────────────────────────────────────────────────────────────
function engineScene(days, W, H) {
  // the image fills the screen like the desktop picture does: scaled up, centred
  const K = Math.max(W / D.W, H / D.H), OX = (W - D.W * K) / 2, OY = (H - D.H * K) / 2, P = D.proj;
  const px = (x, y, z) => {
    const w = P[12] * x + P[13] * y + P[14] * z + P[15];
    const nx = (P[0] * x + P[1] * y + P[2] * z + P[3]) / w, ny = (P[4] * x + P[5] * y + P[6] * z + P[7]) / w;
    return [OX + (D.tx + D.scale * (nx + 1) / 2 * D.renderW) * K, OY + (D.ty + D.scale * (1 - ny) / 2 * D.renderH) * K, w];
  };
  const radius = (x, y, z, r) => { const a = px(x, y, z), b = px(x + D.right[0] * r, y + D.right[1] * r, z + D.right[2] * r); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const split = (pts, wc) => {   // a closed outline: the run behind the body's centre, and the run in front
    const n = pts.length;
    let start = -1;
    for (let i = 0; i < n; i++) if (pts[i][2] <= wc && pts[(i + 1) % n][2] > wc) { start = (i + 1) % n; break; }
    if (start < 0) return [pts, []];
    const back = [], front = [];
    for (let k = 0; k < n; k++) { const q = pts[(start + k) % n]; if (q[2] > wc && front.length === 0) back.push(q); else front.push(q); }
    front.unshift(back[back.length - 1]); front.push(back[0]);
    return [back, front];
  };
  const line = (pts, col, w, key) => pts.length > 1 &&
    <polyline key={key} points={pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke={col} strokeWidth={w * K} strokeLinejoin="round" />;
  const disc = (x, y, r, col, w, key) => <circle key={key} cx={x} cy={y} r={r} fill={C.ground} stroke={col} strokeWidth={w * K} />;
  const U = D.label / 12 * K, out = [];
  const bodies = D.planets.map(([name, L0, T, R, r]) => {
    const a = norm(L0 + 360 / T * days) * Math.PI / 180, x = Math.cos(a) * R, y = Math.sin(a) * R, s = px(x, y, 0);
    return { name, x, y, sx: s[0], sy: s[1], w: s[2], r: radius(x, y, 0, r) };
  }).sort((a, b) => b.w - a.w);               // far first
  for (const b of bodies) {
    const earth = b.name === 'EARTH';
    if (b.name === 'SATURN') {
      const parts = D.saturnRing.map(ring => split(ring.map(o => px(b.x + o[0], b.y + o[1], o[2])), b.w));
      parts.forEach((p, i) => out.push(line(p[0], C.bright, D.line, `rb${i}`)));
      out.push(disc(b.sx, b.sy, b.r, C.bright, D.line, b.name));
      parts.forEach((p, i) => out.push(line(p[1], C.bright, D.line, `rf${i}`)));
    } else out.push(disc(b.sx, b.sy, b.r, earth ? C.signal : C.bright, earth ? D.lineSignal : D.line, b.name));
    if (earth) {
      const ring = Array.from({ length: 49 }, (_, i) => { const t = i / 48 * 2 * Math.PI; return px(b.x + Math.cos(t) * D.moon[0], b.y + Math.sin(t) * D.moon[0], 0); });
      out.push(line(ring, C.signal, D.line, 'moonring'));
      const m = norm(218.32 + 13.176396 * days) * Math.PI / 180, mx = b.x + Math.cos(m) * D.moon[0], my = b.y + Math.sin(m) * D.moon[0], ms = px(mx, my, 0);
      out.push(disc(ms[0], ms[1], Math.max(radius(mx, my, 0, D.moon[1]), 1.5), C.signal, D.line, 'moon'));
    }
    out.push(<text key={`l${b.name}`} x={b.sx + b.r * 0.75 + 8 * U} y={b.sy - b.r * 0.75 - 6 * U} fontSize={12 * U} fill={earth ? C.signal : C.label} letterSpacing="0.04em">{b.name}</text>);
  }
  return out;
}

// ── orrery (2D) ─────────────────────────────────────────────────────────────
const PLANETS = [
  ['MERCURY', 252.25, 87.969, 0.20, 2.4], ['VENUS', 181.98, 224.701, 0.31, 3.2], ['EARTH', 100.46, 365.256, 0.44, 4.0],
  ['MARS', 355.43, 686.98, 0.60, 3.2], ['JUPITER', 34.40, 4332.59, 0.84, 5.6],
];
const secs = days => days / YEAR * SECONDS_PER_YEAR;
function flatCss(CX, CY, R) {   // one keyframe pair per body; screen angles grow clockwise, the sky's counter-clockwise
  let css = '';
  const spin = (n, from, period, cx, cy) => {
    css += `@keyframes ${n} { from { transform: rotate(${(-from).toFixed(3)}deg) } to { transform: rotate(${(-from - 360).toFixed(3)}deg) } }
.${n} { transform-origin: ${cx}px ${cy}px; animation: ${n} ${secs(period).toFixed(3)}s linear infinite; }
@keyframes ${n}-up { from { transform: rotate(${from.toFixed(3)}deg) } to { transform: rotate(${(from + 360).toFixed(3)}deg) } }\n`;
  };
  for (const [n, L0, T, ring] of PLANETS) {
    spin(`m-${n}`, norm(L0 + 360 / T * DAYS0), T, CX, CY);
    css += `.m-${n}-up { transform-origin: ${CX + R * ring}px ${CY}px; animation: m-${n}-up ${secs(T).toFixed(3)}s linear infinite; }\n`;
  }
  const e = PLANETS[2];
  spin('m-MOON', norm((218.32 + 13.176396 * DAYS0) - (e[1] + 360 / e[2] * DAYS0)), 1 / (13.176396 / 360 - 1 / 365.256), CX + R * e[3], CY);
  return css;
}
function flatScene(W, H) {
  const R = Math.min(W, H) * 0.46, CX = W / 2, CY = H / 2, u = Math.max(1, R / 500), outer = R * 1.12;
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = i / 72 * 2 * Math.PI, l = (i % 6 === 0 ? 12 : 6) * u;
    return <line key={`t${i}`} x1={CX + Math.cos(a) * (outer - l)} y1={CY + Math.sin(a) * (outer - l)} x2={CX + Math.cos(a) * outer} y2={CY + Math.sin(a) * outer} stroke={C.dim} strokeWidth={0.6 * u} />;
  });
  return [
    <style key="css">{flatCss(CX, CY, R)}</style>,
    <circle key="frame" cx={CX} cy={CY} r={outer} fill="none" stroke={C.faint} strokeWidth={0.6 * u} />, ...ticks,
    ...PLANETS.map(p => <circle key={`o${p[0]}`} cx={CX} cy={CY} r={R * p[3]} fill="none" stroke={C.dim} strokeWidth={0.8 * u} strokeDasharray={`${2 * u} ${6 * u}`} />),
    <circle key="sun" cx={CX} cy={CY} r={7 * u} fill={C.hi} />,
    <circle key="sunring" cx={CX} cy={CY} r={13 * u} fill="none" stroke={C.mid} strokeWidth={0.6 * u} />,
    <text key="sunl" x={CX + 17 * u} y={CY + 3.5 * u} fontSize={10 * u} fill={C.labelB}>SUN</text>,
    ...PLANETS.map(([n, , , ring, size]) => {
      const x = CX + R * ring, earth = n === 'EARTH', s = size * u;
      return (
        <g key={n} className={`m-${n}`}>
          <circle cx={x} cy={CY} r={s} fill={earth ? C.signal : C.hi} />
          <g className={`m-${n}-up`}><text x={x + s + 5 * u} y={CY - s - 4 * u} fontSize={10 * u} fill={earth ? C.signal : C.label}>{n}</text></g>
          {earth && <circle cx={x} cy={CY} r={16 * u} fill="none" stroke={C.dim} strokeWidth={0.5 * u} />}
          {earth && <g className="m-MOON"><circle cx={x + 16 * u} cy={CY} r={2 * u} fill={C.hi} /></g>}
        </g>
      );
    }),
  ];
}

// on battery the clock stops: the paused time is set aside so the time-lapse resumes where it stopped
export const initialState = { now: T0, frame: 0, ac: true, paused: 0 };
export const updateState = (e, s) => {
  if (e.type === 'POWER') return { ...s, ac: e.ac };
  if (e.type !== 'TICK') return s;
  if (!s.ac) return { ...s, now: e.now, paused: s.paused + (e.now - s.now) };
  return { ...s, now: e.now, frame: (s.frame + 1) % 48 };
};

// the turning mark: all 48 frames stacked (loaded once), only the current one shown
function markScene(W, H, frame) {
  const side = Math.min(W, H) * 0.55, y = H * (H > W ? 0.6 : 0.56) - side / 2;
  return (
    <div style={ { position: 'absolute', left: (W - side) / 2, top: y, width: side, height: side } }>
      {Array.from({ length: 48 }, (_, i) => (
        <img key={i} src={`orrery/turn/frame-${String(i).padStart(2, '0')}.png`}
             style={ { position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: i === frame ? 1 : 0 } } />
      ))}
    </div>
  );
}

export const render = ({ now, frame, ac, paused }) => {
  const W = window.innerWidth, H = window.innerHeight, days = daysAt(now - paused);
  if (MODE === 'mark') return markScene(W, H, frame);   // the logo is not data: no time-lapse caption
  const u = Math.min(W, H) / 1440, m = 40 * u * (MODE === 'engine' ? 1 : 1.4);
  const date = new Date(J2000 + days * 86400000).toISOString().slice(0, 10);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={ { animationPlayState: ac ? 'running' : 'paused' } }>
      {!ac && <style>{'.m-MERCURY,.m-VENUS,.m-EARTH,.m-MARS,.m-JUPITER,.m-MOON,[class$="-up"] { animation-play-state: paused !important; }'}</style>}
      {MODE === 'engine' && typeof D !== 'undefined' && D ? engineScene(days, W, H) : flatScene(W, H)}
      {/* bottom right: CHRONO has the bottom left, and the ORBIT panel is left out with a moving wallpaper */}
      <text x={W - m} y={H - m - 18 * u} textAnchor="end" fontSize={12 * u} fill={C.header} letterSpacing="0.04em">// ORRERY OS {{version}} — {MODE === 'engine' ? 'ENGINE' : 'ORBIT'}</text>
      <text x={W - m} y={H - m} textAnchor="end" fontSize={12 * u} fill={C.muted} letterSpacing="0.04em">{date} · {ac ? 'TIME-LAPSE · 1 YEAR = 4 MIN' : 'TIME-LAPSE PAUSED ON BATTERY'}</text>
    </svg>
  );
};
