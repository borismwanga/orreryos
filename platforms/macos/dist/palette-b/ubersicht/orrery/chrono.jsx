// Orrery — CHRONO panel (bottom left), palette B. GENERATED from design-system tokens (platforms/macos/src).
// Clock (every second) and one wttr.in reading every 30 min, like the Linux CHRONO. A failed reading keeps the last
// one and says how old it is; with no reading at all the rows show --.
import { run } from 'uebersicht';

const WEATHER = "curl -s --max-time 6 'https://wttr.in/?format=%l|%C|%t|%w|%h'";
let lastTry = 0;

export const command = dispatch => {
  dispatch({ type: 'TICK', now: Date.now() });
  if (Date.now() - lastTry > 30 * 60 * 1000) {
    lastTry = Date.now();
    run(WEATHER).then(out => dispatch({ type: 'WEATHER', out })).catch(() => {});
  }
};
export const refreshFrequency = 1000;

export const className = `
  bottom: 40px; left: 30px; width: 320px;
  font: 12px/1.45 'JetBrains Mono', ui-monospace, monospace; color: #87919a;
  -webkit-font-smoothing: antialiased; white-space: pre; pointer-events: none;
`;

export const initialState = { now: Date.now(), w: null, at: 0 };

export const updateState = (e, s) => {
  if (e.type === 'TICK') return { ...s, now: e.now };
  if (e.type === 'WEATHER') {
    const f = String(e.out || '').trim().split('|');
    // a real reading: five fields, no HTML or error text
    if (f.length === 5 && !/[<]|nknown/.test(e.out)) return { ...s, w: f.map(x => x.trim().replace(/^\+(\d)/, '$1')), at: Date.now() };
  }
  return s;
};

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = n => String(n).padStart(2, '0');
function week(d) {   // ISO week
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}
const doy = d => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000);

const Row = ({ k, c, children }) => <div><span style={ { color: '#56636f' } }>{k.padEnd(13)}</span><span style={ { color: c } }>{children}</span></div>;

export const render = ({ now, w, at }) => {
  const d = new Date(now);
  const tz = (d.toLocaleTimeString('en-GB', { timeZoneName: 'short' }).split(' ')[1] || '').toUpperCase();
  const age = at ? Math.floor((now - at) / 60000) : 0;
  const f = i => (w ? w[i] : '--');
  return (
    <div>
      <div style={ { color: '#56636f' } }>// CHRONO.__HOST__</div>
      <div style={ { color: '#87919a' } }>──────────────────────────────</div>
      <div style={ { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' } }>
        <span style={ { color: '#7dabca', fontSize: '38px', lineHeight: '1.15' } }>{two(d.getHours())}:{two(d.getMinutes())}</span>
        <span style={ { color: '#87919a', fontSize: '13px' } }>{two(d.getSeconds())}</span>
      </div>
      <div>{DAYS[d.getDay()]}, {two(d.getDate())} {MONTHS[d.getMonth()]} {d.getFullYear()}</div>
      <div style={ { color: '#56636f' } }>WK.{two(week(d))} · DOY.{String(doy(d)).padStart(3, '0')} · {tz}</div>
      <div style={ { color: '#87919a' } }>──────────────────────────────</div>
      <Row k="LOCATION" c="#b4bdc4">{f(0)}</Row>
      <Row k="CONDITIONS" c="#b4bdc4">{f(1)}</Row>
      <Row k="TEMP" c="#e5e9ec">{f(2)}</Row>
      <Row k="WIND" c="#87919a">{f(3)}</Row>
      <Row k="HUMIDITY" c="#87919a">{f(4)}</Row>
      <div style={ { color: '#56636f' } }>SRC — WTTR.IN · {!w ? 'NO READING' : age > 45 ? `STALE ${age}M` : 'LIVE'}</div>
    </div>
  );
};
