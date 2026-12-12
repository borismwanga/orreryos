import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, KV, Rule, StatusDot, Orrery, useNow } from '@orrery/ui';
import { load, save, parseImport, type Settings, type Shortcut } from './config';
import { useWeather, useProbes, conditions, windArrow } from './data';

const VERSION = 'V1';
const pad = (n: number) => String(n).padStart(2, '0');

function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
const zone = () => new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(new Date())
  .find(p => p.type === 'timeZoneName')?.value.toUpperCase() ?? '';

// numbered index across all groups: 01, 02, …
type Entry = Shortcut & { num: string; group: string };

export default function App() {
  const [s, setS] = useState<Settings>(load);
  const update = (patch: Partial<Settings>) => setS(prev => { const n = { ...prev, ...patch }; save(n); return n; });

  useEffect(() => {
    document.documentElement.dataset.palette = s.palette;
    document.documentElement.dataset.type = s.type;
  }, [s.palette, s.type]);

  const entries: Entry[] = useMemo(() => {
    let n = 0;
    return s.groups.flatMap(g => g.items.map(i => ({ ...i, group: g.name, num: pad(++n) })));
  }, [s.groups]);

  return (
    <div className="page">
      <div className="col col-left">
        <Chrono s={s} />
        <Notes value={s.notes} onChange={notes => update({ notes })} host={s.host} />
      </div>
      <div className="col col-main">
        <Command s={s} entries={entries} update={update} />
        <Index s={s} entries={entries} />
      </div>
      <div className="col col-right">
        <Panel name="ORBIT" host={s.host} qualifier="ORRERY" caption={`HELIOCENTRIC · ${new Date().toISOString().slice(0, 10)}`}>
          <Orrery />
        </Panel>
        <SolLink entries={entries} />
      </div>
      <Status s={s} />
    </div>
  );
}

function Chrono({ s }: { s: Settings }) {
  const now = useNow();
  const w = useWeather(s.location.lat, s.location.lon);
  const doy = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 864e5);
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^(\w+) /, '$1, ');
  const d = w.data;
  const cap = w.state === 'nosignal' ? 'SRC — OPEN-METEO · NO.SIGNAL'
    : w.state === 'stale' ? `SRC — OPEN-METEO · STALE ${w.at ? Math.round((Date.now() - w.at.getTime()) / 60000) + 'M' : ''}`
    : w.state === 'pending' ? 'SRC — OPEN-METEO · WAITING' : 'SRC — OPEN-METEO';
  return (
    <Panel name="CHRONO" host={s.host} caption={cap}>
      <div className="clock" aria-label={`${pad(now.getHours())}:${pad(now.getMinutes())}`}>
        <span className="hm">{pad(now.getHours())}:{pad(now.getMinutes())}</span><span className="sec">{pad(now.getSeconds())}</span>
      </div>
      <div className="v2">{date}</div>
      <div className="muted">WK.{pad(isoWeek(now))} · DOY.{String(doy).padStart(3, '0')} · {zone()}</div>
      <Rule />
      <KV k="LOCATION" v={s.location.name} tone="v2" />
      <KV k="CONDITIONS" v={d ? conditions(d.code) : '--'} tone={d ? 'v2' : 'muted'} />
      <KV k="TEMP" v={d ? `${d.temp > 0 ? '+' : ''}${Math.round(d.temp)}°C` : '--'} tone={d ? undefined : 'muted'} />
      <KV k="WIND" v={d ? `${windArrow(d.windDir)}${Math.round(d.wind)}KM/H` : '--'} tone={d ? 'v2' : 'muted'} />
      <KV k="HUMIDITY" v={d ? `${d.humidity}%` : '--'} tone={d ? 'v2' : 'muted'} />
      <KV k="SUNSET" v={d ? d.sunset : '--'} tone={d ? 'v2' : 'muted'} />
    </Panel>
  );
}

function Notes({ value, onChange, host }: { value: string; onChange: (v: string) => void; host: string }) {
  return (
    <Panel name="NOTES" host={host} caption="SAVED IN THIS BROWSER">
      <textarea className="notes read" value={value} onChange={e => onChange(e.target.value)} rows={6}
        placeholder="Type a note. It stays on this computer." aria-label="Notes" spellCheck={false} />
    </Panel>
  );
}

// ── command bar ─────────────────────────────────────────────────────────────────────────────────────────
function Command({ s, entries, update }: { s: Settings; entries: Entry[]; update: (p: Partial<Settings>) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);

  // "/" anywhere focuses the bar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault(); input.current?.focus();
      }
    };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, []);

  const t = q.trim().toLowerCase();
  const matches = !t || t.startsWith('/') ? [] :
    entries.filter(e => e.num === t.padStart(2, '0') || e.name.toLowerCase().startsWith(t) || e.name.toLowerCase().includes(t)).slice(0, 6);

  const go = (url: string, newTab: boolean) => { newTab ? window.open(url, '_blank', 'noopener') : location.assign(url); };

  const run = (newTab: boolean) => {
    if (!t) return;
    if (t.startsWith('/')) { command(t.slice(1)); return; }
    if (matches[sel]) { go(matches[sel].url, newTab); return; }
    const [first, ...rest] = q.trim().split(/\s+/);
    const eng = s.engines[first.toLowerCase()];
    if (eng && rest.length) { go(eng.url.replace('%s', encodeURIComponent(rest.join(' '))), newTab); return; }
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(q.trim())) { go(/^https?:/.test(q) ? q.trim() : `https://${q.trim()}`, newTab); return; }
    go(s.engines[s.engine].url.replace('%s', encodeURIComponent(q.trim())), newTab);
  };

  const command = (c: string) => {
    const [cmd, arg] = c.split(/\s+/);
    const done = (m: string) => { setMsg(m); setQ(''); };
    if (cmd === 'palette' && ['a', 'b', 'c'].includes(arg)) return done(`Palette ${arg.toUpperCase()}.`), update({ palette: arg as Settings['palette'] });
    if (cmd === 'type' && ['mono', 'sans'].includes(arg)) return done(`Type ${arg.toUpperCase()}.`), update({ type: arg as Settings['type'] });
    if (cmd === 'host' && /^0x[0-9a-z]{2,5}$/i.test(arg ?? '')) return done(`Host ${arg}.`), update({ host: '0x' + arg.slice(2).toUpperCase() });
    if (cmd === 'engine' && arg && s.engines[arg]) return done(`Default search: ${s.engines[arg].name}.`), update({ engine: arg });
    if (cmd === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }));
      a.download = 'orrery-home.json'; a.click(); URL.revokeObjectURL(a.href);
      return done('Settings exported as orrery-home.json. Edit it, then /import it.');
    }
    if (cmd === 'import') { file.current?.click(); return done('Choose the settings file.'); }
    if (cmd === 'reset') { localStorage.removeItem('orrery.home.settings'); location.reload(); return; }
    done('Commands: /palette a|b|c · /type mono|sans · /host 0xD01 · /engine g|b|d · /export · /import · /reset');
  };

  return (
    <Panel name="COMMAND" host={s.host} qualifier="SEARCH">
      <form className="cmd" onSubmit={e => { e.preventDefault(); run(false); }}>
        <span className="muted" aria-hidden="true">▸</span>
        <input ref={input} id="cmd" value={q} autoFocus autoComplete="off" spellCheck={false}
          aria-label="Search, open a shortcut, or type / for commands"
          placeholder={`search ${s.engines[s.engine].name.toLowerCase()}, open a shortcut, or / for commands`}
          onChange={e => { setQ(e.target.value); setSel(0); setMsg(''); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel(i => Math.min(i + 1, Math.max(matches.length - 1, 0))); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel(i => Math.max(i - 1, 0)); }
            if (e.key === 'Escape') { setQ(''); setMsg(''); }
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(true); }
          }} />
      </form>
      {matches.length > 0 && <div className="suggest" role="listbox" aria-label="Matching shortcuts">
        {matches.map((m, i) => <a key={m.url} href={m.url} role="option" aria-selected={i === sel} className={`o-row${i === sel ? ' is-selected' : ''}`}>
          <span className="o-mark">{i === sel ? '›' : ' '}</span><span className="o-num">{m.num}</span><span>{m.name} <span className="muted">{m.note}</span></span>
        </a>)}
      </div>}
      <div className="muted hint">{msg || 'ENTER open/search · CTRL+ENTER new tab · ' + Object.keys(s.engines).map(k => `${k} ${s.engines[k].name.toLowerCase()}`).join(' · ') + ' · / commands'}</div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async e => {
        const f = e.target.files?.[0]; if (!f) return;
        const r = parseImport(await f.text());
        if (typeof r === 'string') setMsg(`Import failed: ${r}.`); else { update(r); setMsg('Settings imported.'); }
        e.target.value = '';
      }} />
    </Panel>
  );
}

function Index({ s, entries }: { s: Settings; entries: Entry[] }) {
  return (
    <Panel name="INDEX" host={s.host} qualifier="SHORTCUTS" caption={`${entries.length} SHORTCUTS · TYPE A NAME OR NUMBER ABOVE`}>
      <div className="groups">
        {s.groups.map(g => <div key={g.name}>
          <div className="muted gname">{g.name}</div>
          {entries.filter(e => e.group === g.name).map(e => <a key={e.num} href={e.url} className="o-row">
            <span className="o-mark"> </span><span className="o-num">{e.num}</span>
            <span>{e.name}<br /><span className="muted small">{e.note ?? new URL(e.url).host}</span></span>
          </a>)}
        </div>)}
      </div>
    </Panel>
  );
}

function SolLink({ entries }: { entries: Entry[] }) {
  const targets = entries.filter(e => e.probe);
  const { res, at } = useProbes(targets);
  const up = targets.filter(t => res[t.url]?.state === 'live').length;
  return (
    <Panel name="SOL" host="0xS01" qualifier="REACHABILITY" keyWidth="12ch"
      caption={`SRC — BROWSER PROBE${at ? ` · ${pad(at.getHours())}:${pad(at.getMinutes())}` : ' · WAITING'}`}>
      {targets.map(t => {
        const r = res[t.url];
        const state = r?.state ?? 'pending';
        return <div className="svc" key={t.url}>
          <StatusDot state={state} />
          <a href={t.url} className="svc-name">{t.name}</a>
          <span className={state === 'live' ? 'v2' : 'muted'}>{state === 'live' ? `${r?.ms}MS` : state === 'pending' ? '…' : 'NO.SIGNAL'}</span>
        </div>;
      })}
      <Rule />
      <KV k="REACHABLE" v={at ? `${up} / ${targets.length}` : '--'} tone={at && up < targets.length ? 'warn' : undefined} />
    </Panel>
  );
}

function Status({ s }: { s: Settings }) {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  return <footer className="status">
    <span>ORRERY OS {VERSION} — HOME · {s.host} · {online ? 'ONLINE' : <span className="warn">OFFLINE</span>} · PALETTE {s.palette.toUpperCase()}</span>
    <span>PRESS / FOR COMMANDS</span>
  </footer>;
}
