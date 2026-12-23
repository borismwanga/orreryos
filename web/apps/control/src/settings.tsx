// Control mode: the SETTINGS panel. The shared settings (server/control/settings.go) that every Orrery surface reads:
// default palette and type, where you are (for the weather), units, bookmarks. Saved on SOL; the server checks
// everything again, and every save is audited like an action.
import { useEffect, useState } from 'react';
import { Panel } from '@orrery/ui';

export interface Settings {
  version: number;
  palette: 'a' | 'b' | 'c';
  type: 'mono' | 'sans';
  location: { name: string; lat: number | null; lon: number | null };
  units: { temperature: 'C' | 'F'; wind: 'km/h' | 'm/s' | 'mph'; clock: '24h' | '12h' };
  bookmarks: { name: string; url: string }[];
  updated?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const MAX_BOOKMARKS = 24;

// one choice among a few, as the palette switch
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: T[]; onChange: (v: T) => void }) {
  return (
    <div className="set-row">
      <span className="o-k">{label}</span>
      <span className="pal">
        {options.map(o => <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>{o.toUpperCase()}</button>)}
      </span>
    </div>
  );
}

export function SettingsPanel({ host }: { host: string }) {
  const [s, setS] = useState<Settings | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coords, setCoords] = useState({ lat: '', lon: '' });

  useEffect(() => {
    fetch('./api/settings', { cache: 'no-store' }).then(r => r.json()).then((j: Settings) => {
      setS(j);
      setCoords({ lat: j.location.lat?.toString() ?? '', lon: j.location.lon?.toString() ?? '' });
    }).catch(() => { setErr(true); setMsg('NO.SIGNAL — THE SETTINGS COULD NOT BE READ'); });
  }, []);
  if (!s) return <Panel name="SETTINGS" host={host} qualifier="SHARED" caption="SRC — SOL"><div className="muted">{msg || 'READING…'}</div></Panel>;

  const set = (p: Partial<Settings>) => { setS({ ...s, ...p }); setMsg(''); };
  const unit = (p: Partial<Settings['units']>) => set({ units: { ...s.units, ...p } });
  const mark = (i: number, p: Partial<Settings['bookmarks'][number]>) =>
    set({ bookmarks: s.bookmarks.map((b, j) => (j === i ? { ...b, ...p } : b)) });

  const save = async () => {
    setBusy(true); setErr(false); setMsg('');
    const num = (v: string) => (v.trim() === '' ? null : Number(v));
    const body = { ...s, location: { ...s.location, lat: num(coords.lat), lon: num(coords.lon) } };
    try {
      const r = await fetch('./api/settings', { method: 'PUT', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Orrery': '1' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.text()).trim() || `HTTP ${r.status}`);
      const saved: Settings = await r.json();
      setS(saved);
      const d = new Date();
      setMsg(`SAVED ${pad(d.getHours())}:${pad(d.getMinutes())} — EVERY SURFACE PICKS IT UP`);
    } catch (x) { setErr(true); setMsg(String((x as Error).message).toUpperCase()); }
    finally { setBusy(false); }
  };

  const updated = s.updated ? new Date(s.updated) : null;
  return (
    <Panel name="SETTINGS" host={host} qualifier="SHARED"
      caption={`READ BY EVERY SURFACE · ${updated ? `SAVED ${updated.toISOString().slice(0, 10)} ${pad(updated.getHours())}:${pad(updated.getMinutes())}` : 'DEFAULTS, NOT SAVED YET'}`}>
      <div className="settings">
        <Choice label="PALETTE" value={s.palette} options={['a', 'b', 'c']} onChange={v => set({ palette: v })} />
        <Choice label="TYPE" value={s.type} options={['mono', 'sans']} onChange={v => set({ type: v })} />
        <div className="set-row">
          <label className="o-k" htmlFor="set-loc">LOCATION</label>
          <input id="set-loc" value={s.location.name} maxLength={80} placeholder="EMPTY — EACH DEVICE FINDS ITSELF (IP)"
            onChange={e => set({ location: { ...s.location, name: e.target.value } })} />
        </div>
        <div className="set-row">
          <span className="o-k">LAT · LON</span>
          <span className="set-pair">
            <input aria-label="Latitude" inputMode="decimal" value={coords.lat} placeholder="—" onChange={e => { setCoords({ ...coords, lat: e.target.value }); setMsg(''); }} />
            <input aria-label="Longitude" inputMode="decimal" value={coords.lon} placeholder="—" onChange={e => { setCoords({ ...coords, lon: e.target.value }); setMsg(''); }} />
          </span>
        </div>
        <Choice label="TEMP" value={s.units.temperature} options={['C', 'F']} onChange={v => unit({ temperature: v })} />
        <Choice label="WIND" value={s.units.wind} options={['km/h', 'm/s', 'mph']} onChange={v => unit({ wind: v })} />
        <Choice label="CLOCK" value={s.units.clock} options={['24h', '12h']} onChange={v => unit({ clock: v })} />
        <div className="o-rule" />
        <div className="o-k">BOOKMARKS · {s.bookmarks.length} / {MAX_BOOKMARKS}</div>
        {s.bookmarks.map((b, i) => (
          <div className="set-mark" key={i}>
            <input aria-label={`Bookmark ${i + 1} name`} value={b.name} maxLength={40} placeholder="NAME" onChange={e => mark(i, { name: e.target.value })} />
            <input aria-label={`Bookmark ${i + 1} address`} value={b.url} placeholder="https://…" onChange={e => mark(i, { url: e.target.value })} />
            <button type="button" className="logout" aria-label={`Remove bookmark ${i + 1}`}
              onClick={() => set({ bookmarks: s.bookmarks.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        {s.bookmarks.length < MAX_BOOKMARKS &&
          <button type="button" className="logout" onClick={() => set({ bookmarks: [...s.bookmarks, { name: '', url: '' }] })}>+ BOOKMARK</button>}
        <div className="o-rule" />
        <div className="set-row">
          <button type="button" className="set-save" disabled={busy} onClick={save}>{busy ? 'SAVING…' : 'SAVE'}</button>
          <span className={err ? 'read fault' : 'read muted'}>{msg}</span>
        </div>
      </div>
    </Panel>
  );
}
