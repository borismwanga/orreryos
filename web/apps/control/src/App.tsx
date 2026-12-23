import { useEffect, useMemo, useState } from 'react';
import { Panel, KV, Bar, StatusDot, EngineDraw, useNow, useTimeLapse, type State } from '@orrery/ui';
import type { Snapshot, Source, SrcState, Service, VM, Session } from './types';
import { useSession, Login, ActProvider, Acts, Stacks, Actions } from './control';
import { SettingsPanel } from './settings';
import { HomeBoard } from './home';

export const pad = (n: number) => String(n).padStart(2, '0');
export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const GIB = 1024 ** 3;
const size = (b: number) => (b >= 1024 * GIB ? `${(b / 1024 / GIB).toFixed(2)}TIB` : `${(b / GIB).toFixed(1)}GIB`);
const ratio = (u: number, t: number) => { const big = t >= 1024 * GIB; const d = big ? 1024 * GIB : GIB; return `${(u / d).toFixed(1)} / ${(t / d).toFixed(big ? 2 : 1)}${big ? 'TIB' : 'GIB'}`; };
export const dur = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}D ${pad(h)}H` : h ? `${h}H ${pad(m)}M` : `${m}M`; };
const dotState = (s: SrcState): State => (s === 'off' ? 'nosignal' : s);
// VMs named after planets orbit in the real order; any other name goes outside them, by VM id
const SOLAR = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const rank = (v: VM) => { const i = SOLAR.indexOf(v.name.toLowerCase()); return i < 0 ? SOLAR.length : i; };
// physical PCs (kind "pc"): asleep is normal, so it reads as hollow, not as a fault
export const pcState = (v: VM): SrcState => (v.status === 'running' ? 'live' : v.status === 'waking' ? 'warn' : 'nosignal');
export const pcLabel = (v: VM) => (v.status === 'running' ? 'AWAKE' : v.status === 'waking' ? 'WAKING' : 'ASLEEP / OFF');
// rates are missing on the first reading after a wake: "—", not 0
export const pcPct = (v: VM, f = 0) => (v.hasRates ? `${Math.round(f * 100)}%` : '—');
const rate = (b = 0) => (b >= 1 << 20 ? `${(b / (1 << 20)).toFixed(1)}MB/S` : `${Math.round(b / 1024)}KB/S`);

// palette: the server's ORRERY_PALETTE, unless this viewer picked another one (kept in this browser only)
const PAL_KEY = 'orrery.control.palette';
export function usePalette(server: string | undefined) {
  const [own, setOwn] = useState<string | null>(() => { try { return localStorage.getItem(PAL_KEY); } catch { return null; } });
  const pal = own ?? server;
  useEffect(() => { if (pal) document.documentElement.dataset.palette = pal; }, [pal]);
  const pick = (p: string) => {
    const next = p === server ? null : p;   // picking the server's palette drops the override
    try { next ? localStorage.setItem(PAL_KEY, next) : localStorage.removeItem(PAL_KEY); } catch { /* storage blocked */ }
    setOwn(next);
  };
  return { pal, pick };
}

// ── live snapshot over Server-Sent Events, with the connection state ────────────────────────────────────
function useSnapshot(onLost: () => void) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [link, setLink] = useState<'connecting' | 'live' | 'lost'>('connecting');
  useEffect(() => {
    const es = new EventSource('./api/stream');
    es.onmessage = e => { setSnap(JSON.parse(e.data)); setLink('live'); };
    es.onerror = () => { setLink('lost'); onLost(); };   // EventSource reconnects by itself; onLost re-checks the session
    return () => es.close();
  }, []);
  return { snap, link };
}

// the server says which page this is: ORRERY HOME (display only) or ORRERY CONTROL (login, actions)
export default function App() {
  const { session, lost, recheck } = useSession();
  usePalette(session?.palette);
  useEffect(() => { if (session) document.title = session.mode === 'home' ? 'Home' : 'Orrery Control'; }, [session?.mode]);
  if (!session) return <div className="boot muted"><EngineDraw scene="mark" className="boot-mark" />// ORRERY — {lost ? 'NO.SIGNAL: the service is not answering' : 'CONNECTING…'}</div>;
  if (session.mode === 'control' && !session.auth) return <Login session={session} onDone={recheck} />;
  return <Dashboard session={session} recheck={recheck} />;
}

function Dashboard({ session, recheck }: { session: Session; recheck: () => void }) {
  const { snap, link } = useSnapshot(recheck);
  useNow();   // re-render each second so ages stay current
  const palette = usePalette(snap?.palette);
  if (!snap) return <div className="boot muted"><EngineDraw scene="mark" className="boot-mark" />// {session.mode === 'home' ? 'HOME' : 'CONTROL'} — {link === 'lost' ? 'NO.SIGNAL: the service is not answering' : 'CONNECTING…'}</div>;
  const h = snap.hostCode, control = snap.mode === 'control';
  if (!control) return <HomeBoard snap={snap} link={link} {...palette} />;
  const page = (
    <div className="page">
      <Top snap={snap} link={link} {...palette} />
      <main className="grid">
        {/* two independent columns, so neither waits for the other on tall screens */}
        <div className="side">
          <section className="system" aria-label="System view">
            <div className="o-panel-h">// SYSTEM.{h} — SOL</div>
            <div className="o-rule" />
            <SystemOrrery snap={snap} />
            <div className="o-rule" />
            <div className="o-cap">SUN · SOL (PROXMOX) · PLANETS · VMS · MOONS · SERVICES ON JUPITER</div>
          </section>
          <Services snap={snap} />
        </div>
        <div className="side">
          <Node snap={snap} />
          <VMs snap={snap} />
          {snap.vms.filter(v => v.kind === 'pc').map(v => <Machine key={v.name} snap={snap} v={v} />)}
          <Dns snap={snap} />
          <Containers snap={snap} />
          {control && <Stacks snap={snap} />}
          {control && <Actions snap={snap} onLogout={recheck} />}
          {control && <SettingsPanel host={h} />}
          <Monitors snap={snap} />
          <Alerts snap={snap} />
        </div>
      </main>
      <footer className="status">
        <span>ORRERY {control ? 'CONTROL' : 'HOME'} V1 · {h} · {control ? 'ACTIONS ON · LOGGED IN' : 'DISPLAY ONLY'}</span>
        <span>{Object.values(snap.sources).filter(s => s.state === 'off').length ? 'SOME SOURCES OFF — SEE THE STACK VARIABLES' : 'ALL SOURCES CONFIGURED'}</span>
      </footer>
    </div>
  );
  return control ? <ActProvider snap={snap} session={session}>{page}</ActProvider> : page;
}

export function srcLabel(src: Source | undefined) {
  if (!src) return 'NO.SIGNAL';
  if (src.state === 'off') return 'OFF';
  if (src.state === 'stale' && src.at) return `STALE ${Math.round((Date.now() - Date.parse(src.at)) / 60000)}M`;
  return src.state === 'live' ? 'LIVE' : 'NO.SIGNAL';
}

function Top({ snap, link, pal, pick }: { snap: Snapshot; link: string; pal?: string; pick: (p: string) => void }) {
  const order = ['inventory', 'probes', 'proxmox', 'machines', 'portainer', 'ntfy', 'adguard', 'kuma'];
  return (
    <header className="top">
      <span className="brand">ORRERY {snap.mode === 'control' ? 'CONTROL' : 'HOME'} <span className="muted">· SOL</span></span>
      <span className="sources">
        {order.map(k => { const s = snap.sources[k]; return <span key={k} title={s?.error ?? ''} className="src">
          <StatusDot state={dotState(s?.state ?? 'nosignal')} /> <span>{k.toUpperCase()}</span> <span className="muted">{srcLabel(s)}</span>
        </span>; })}
      </span>
      <span className="muted">STREAM <span className={link === 'live' ? 'v2' : 'warn'}>{link.toUpperCase()}</span> · SYNC <span className="v2">{hhmm(new Date(snap.at))}</span></span>
      <span className="pal muted" role="group" aria-label="Palette">PAL
        {['a', 'b', 'c'].map(p => <button key={p} type="button" aria-pressed={pal === p} onClick={() => pick(p)}
          title={p === snap.palette ? 'server default' : 'this browser only'}>{p.toUpperCase()}</button>)}
      </span>
    </header>
  );
}

// ── the system as an orrery: sun = sol, planets = VMs, moons = services on that planet ─────────────────
export function SystemOrrery({ snap }: { snap: Snapshot }) {
  const start = useMemo(() => new Date(), []);
  const t = useTimeLapse(1, start).getTime() - start.getTime();   // ms since load; 1 day/s just drives rotation
  const spin = (period: number) => ((t / 864e5) / period) * 2 * Math.PI;   // `period` in simulated days
  const C = 260, vms = [...snap.vms].sort((a, b) => rank(a) - rank(b) || a.id - b.id);
  const host = snap.host;
  const o = (a: string) => `rgba(var(--o-orbit-rgb), var(--o-orbit-alpha-${a}))`;
  const col = (s: SrcState) => (s === 'live' ? 'var(--o-ok)' : s === 'warn' || s === 'stale' ? 'var(--o-warn)' : s === 'fault' ? 'var(--o-danger)' : 'none');
  const vmState = (v: VM): SrcState => (v.kind === 'pc' ? pcState(v) : snap.sources.proxmox?.state !== 'live' ? 'nosignal' : v.status === 'running' ? 'live' : 'fault');
  const moonsOf = (v: VM) => snap.services.filter(s => s.planet === v.name);
  const moonR = (n: number) => (n > 6 ? 58 : n ? 46 : 0);
  // spread the planet rings so the outermost planet's moon orbit stays inside the dial (r 250)
  const outer = 245 - Math.max(moonR(vms.length ? moonsOf(vms[vms.length - 1]).length : 0), 12);
  const rings = vms.map((_, i) => (vms.length < 2 ? Math.min(150, outer) : 105 + (i * (outer - 105)) / (vms.length - 1)));
  return (
    <svg viewBox="0 0 520 520" className="o-orrery" role="img" aria-label="SOL with its virtual machines and services">
      <circle cx={C} cy={C} r={250} fill="none" stroke={o('dim')} strokeWidth={0.6} />
      {Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI, l = i % 6 ? 4 : 9;
        return <line key={i} x1={C + Math.cos(a) * (250 - l)} y1={C + Math.sin(a) * (250 - l)} x2={C + Math.cos(a) * 250} y2={C + Math.sin(a) * 250} stroke={o('dim')} strokeWidth={0.6} />; })}
      {rings.map(r => <circle key={r} cx={C} cy={C} r={r} fill="none" stroke={o('mid')} strokeWidth={0.7} strokeDasharray="1.5 4" />)}
      {/* sun: sol; the ring shows Proxmox CPU load when available */}
      <circle cx={C} cy={C} r={10} fill={host ? 'var(--o-bright)' : o('mid')} />
      <circle cx={C} cy={C} r={22} fill="none" stroke={o('dim')} strokeWidth={3} />
      {host && <circle cx={C} cy={C} r={22} fill="none" stroke="var(--o-accent)" strokeWidth={3}
        strokeDasharray={`${host.cpu * 2 * Math.PI * 22} 999`} transform={`rotate(-90 ${C} ${C})`} />}
      <text x={C + 30} y={C - 4} fontSize={10} fill="var(--o-bright)">SOL</text>
      <text x={C + 30} y={C + 9} fontSize={8} fill="var(--o-muted)">{host ? `CPU ${Math.round(host.cpu * 100)}% · ${host.cpus} CORES` : 'PROXMOX OFF'}</text>
      {vms.map((v, i) => {
        const a = -Math.PI / 3 + i * (Math.PI * 0.85) + spin(400 + i * 300), r = rings[i];
        const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r, st = vmState(v);
        const moons = moonsOf(v), mr = moonR(moons.length);
        return <g key={v.name}>
          {moons.length > 0 && <circle cx={x} cy={y} r={mr} fill="none" stroke={o('dim')} strokeWidth={0.6} strokeDasharray="1 3" />}
          <circle cx={x} cy={y} r={9} fill={col(st)} stroke={col(st) === 'none' ? 'var(--o-muted)' : 'none'} strokeWidth={1} />
          <text x={x + 13} y={y + 3} fontSize={9} fill="var(--o-bright)">{v.name.toUpperCase()}</text>
          <text x={x + 13} y={y + 14} fontSize={7} fill="var(--o-muted)">{v.kind === 'pc'
            ? (v.status === 'running' ? `PC · CPU ${pcPct(v, v.cpu)} · GPU ${pcPct(v, v.gpu)}` : `PC · ${pcLabel(v)}`)
            : `VM.${v.id}${st === 'live' ? ` · CPU ${Math.round(v.cpu * 100)}%` : ''}`}</text>
          {moons.map((m, j) => {
            const ma = (j / moons.length) * 2 * Math.PI + spin(60);
            const mx = x + Math.cos(ma) * mr, my = y + Math.sin(ma) * mr, ms = m.probe.state;
            return <g key={m.name}>
              <circle cx={mx} cy={my} r={3.5} fill={col(ms)} stroke={col(ms) === 'none' ? 'var(--o-muted)' : 'none'} strokeWidth={1}>
                <title>{`${m.name} · ${m.role} — ${ms === 'live' ? `${m.probe.ms} ms` : ms === 'off' ? 'no URL to check' : 'not reachable'}`}</title>
              </circle>
              <text x={mx + 6} y={my + 3} fontSize={6.5} fill="var(--o-orbit-label)">{m.name}</text>
            </g>;
          })}
        </g>;
      })}
    </svg>
  );
}

function Off({ src, what }: { src?: Source; what: string }) {
  return <div className="off"><StatusDot state="nosignal" /> <span className="muted">{src?.state === 'off' ? `OFF — ${what}` : `NO.SIGNAL${src?.error ? ` — ${src.error}` : ''}`}</span></div>;
}

function Node({ snap }: { snap: Snapshot }) {
  const h = snap.host, src = snap.sources.proxmox;
  return (
    <Panel name="SOL" host={snap.hostCode} qualifier="NODE" caption={`SRC — PROXMOX API · ${srcLabel(src)}`}>
      {!h ? <Off src={src} what="add a read-only token (PVE_TOKEN_SECRET)" /> : <>
        <div className="meter"><span className="o-k">CPU.LOAD</span><Bar value={h.cpu * 100} /><span className="o-v">{Math.round(h.cpu * 100)}% · {h.cpus}C</span></div>
        <div className="meter"><span className="o-k">MEM.ALLOC</span><Bar value={(h.memUsed / h.memTotal) * 100} /><span className="o-v">{ratio(h.memUsed, h.memTotal)}</span></div>
        {h.storage.map(s => <div className="meter" key={s.name}><span className="o-k">{s.name.toUpperCase()}</span><Bar value={(s.used / s.total) * 100} /><span className="o-v">{ratio(s.used, s.total)}</span></div>)}
        <KV k="UPTIME" v={dur(h.uptime)} />
        <KV k="PVE" v={h.pveVersion ?? '--'} tone="v2" />
      </>}
    </Panel>
  );
}

function VMs({ snap }: { snap: Snapshot }) {
  const live = snap.sources.proxmox?.state === 'live';
  const pcs = snap.vms.some(v => v.kind === 'pc');
  return (
    <Panel name="VMS" host={snap.hostCode} caption={`${live ? 'SRC — PROXMOX API' : 'SRC — INVENTORY · LIVE FIGURES NEED PROXMOX'}${pcs ? ' · PCS: WINDOWS_EXPORTER' : ''}`}>
      {snap.vms.map(v => v.kind === 'pc' ? <div className="vm" key={v.name}>
        <StatusDot state={dotState(pcState(v))} />
        <span className="o-v">{v.name.toUpperCase()}</span>
        <span className="muted">PC</span>
        <span className={v.status === 'running' ? 'v2' : v.status === 'waking' ? 'warn' : 'muted'}>
          {v.status === 'running' ? `AWAKE · ${pcPct(v, v.cpu)} · ${size(v.memUsed)}` : pcLabel(v)}</span>
        {v.status !== 'waking' && <Acts kind="pc" target={v.name} ops={v.status === 'running' ? ['sleep', 'restart', 'shutdown'] : ['wake']} />}
      </div> : <div className="vm" key={v.name}>
        <StatusDot state={!live ? 'nosignal' : v.status === 'running' ? 'live' : 'fault'} />
        <span className="o-v">{v.name.toUpperCase()}</span>
        <span className="muted">VM.{v.id}</span>
        <span className={live ? 'v2' : 'muted'}>{live ? `${v.status.toUpperCase()} · ${Math.round(v.cpu * 100)}% · ${size(v.memUsed)}` : (v.note ?? '').replace(/^VM\.\d+ — /, '')}</span>
        {live && <Acts kind="vm" target={v.name} ops={v.status === 'running' ? ['shutdown', 'reboot', 'stop'] : ['start']} />}
      </div>)}
    </Panel>
  );
}

function Services({ snap }: { snap: Snapshot }) {
  const list = snap.services;
  const up = list.filter(s => s.probe.state === 'live').length, checked = list.filter(s => s.probe.state !== 'off').length;
  return (
    <Panel name="SERVICES" host={snap.hostCode} qualifier="REACHABILITY" className="wide"
      caption={`SRC — INVENTORY + SERVER PROBE · ${up} / ${checked} REACHABLE`}>
      <div className="table" role="table">
        <div className="tr th" role="row"><span /><span>MOON</span><span>ROLE</span><span>ON</span><span>NOTE</span><span className="n">LAT</span><span className="n">HTTP</span></div>
        {list.map((s: Service) => <a className="tr" role="row" key={s.name + s.url} href={s.url || undefined}>
          <StatusDot state={dotState(s.probe.state)} />
          <span className="o-v">{s.name}</span><span>{s.role || '—'}</span><span className="muted">{s.planet || 'sol'}</span>
          <span className="muted ell">{s.note}</span>
          <span className="n v2">{s.probe.state === 'live' ? `${s.probe.ms}MS` : s.probe.state === 'off' ? '--' : 'NO.SIGNAL'}</span>
          <span className="n muted">{s.probe.code ?? '--'}</span>
        </a>)}
      </div>
    </Panel>
  );
}

function Containers({ snap }: { snap: Snapshot }) {
  const src = snap.sources.portainer, cs = snap.containers;
  const running = cs.filter(c => c.state === 'running').length;
  return (
    <Panel name="CONTAINERS" host={snap.hostCode} qualifier="JUPITER" caption={`SRC — PORTAINER API · ${srcLabel(src)}${cs.length ? ` · ${running} / ${cs.length} RUNNING` : ''}`}>
      {cs.length === 0 ? <Off src={src} what="add an access token (PORTAINER_API_KEY)" /> : cs.map(c => <div className="vm" key={c.name}>
        <StatusDot state={c.state === 'running' ? (c.health === 'unhealthy' ? 'warn' : 'live') : 'fault'} />
        <span className="o-v ell">{c.name}</span><span className="muted ell">{c.image.split(':')[0].split('/').pop()}</span>
        <span className={c.state === 'running' ? 'v2' : 'fault'}>{c.status.toUpperCase()}</span>
        <Acts kind="container" target={c.name} ops={c.state === 'running' ? ['restart', 'stop'] : ['start']} />
      </div>)}
    </Panel>
  );
}

function Alerts({ snap }: { snap: Snapshot }) {
  const src = snap.sources.ntfy, a = snap.alerts;
  return (
    <Panel name="NTFY" host={snap.hostCode} qualifier="ALERTS · 24H" caption={`SRC — NTFY (THEBE) · ${srcLabel(src)}`}>
      {src?.state !== 'live' && a.length === 0 ? <Off src={src} what="set NTFY_TOPICS" /> :
        a.length === 0 ? <div className="muted">No alerts in the last 24 hours.</div> :
        a.slice(0, 8).map((m, i) => { const d = new Date(m.time * 1000);
          return <div className="alert" key={i}>
            <span className="muted">{pad(d.getHours())}:{pad(d.getMinutes())}</span>
            <span><StatusDot state={m.priority >= 5 ? 'fault' : m.priority >= 4 ? 'warn' : 'live'} /> <span className="o-v">{(m.title || m.topic).toUpperCase()}</span>
              <div className="read v2">{m.message}</div></span>
          </div>; })}
    </Panel>
  );
}

function Dns({ snap }: { snap: Snapshot }) {
  const src = snap.sources.adguard, d = snap.dns;
  const pct = d && d.queries ? (d.blocked / d.queries) * 100 : 0;
  const n = (v: number) => v.toLocaleString('en-US').replace(/,/g, ' ');
  return (
    <Panel name="DNS" host={snap.hostCode} qualifier={`EUROPA${d?.days ? ` · ${d.days * 24}H` : ''}`} caption={`SRC — ADGUARD HOME API · ${srcLabel(src)}${d?.version ? ` · ${d.version.toUpperCase()}` : ''}`}>
      {!d ? <Off src={src} what="add an AdGuard login (ADGUARD_USER, ADGUARD_PASSWORD)" /> : <>
        <KV k="PROTECTION" v={d.protection ? 'ON' : 'OFF'} tone={d.protection ? 'v2' : 'warn'} />
        <KV k="QUERIES" v={n(d.queries)} />
        <div className="meter"><span className="o-k">BLOCKED</span><Bar value={pct} /><span className="o-v">{n(d.blocked)} · {pct.toFixed(1)}%</span></div>
        <KV k="AVG.TIME" v={`${d.avgMs.toFixed(1)}MS`} tone="v2" />
        {d.topBlocked.map((c, i) => <KV key={c.name} k={i ? '' : 'TOP.BLOCKED'} v={`${c.name} · ${n(c.n)}`} tone="muted" />)}
      </>}
    </Panel>
  );
}

function Monitors({ snap }: { snap: Snapshot }) {
  const src = snap.sources.kuma, ms = snap.monitors;
  const up = ms.filter(m => m.state === 'live').length;
  return (
    <Panel name="MONITORS" host={snap.hostCode} qualifier="CALLISTO" caption={`SRC — UPTIME KUMA METRICS · ${srcLabel(src)}${ms.length ? ` · ${up} / ${ms.length} UP` : ''}`}>
      {ms.length === 0 ? <Off src={src} what="add an API key (KUMA_API_KEY)" /> : ms.map(m => <div className="vm" key={m.name}>
        <StatusDot state={dotState(m.state)} />
        <span className="o-v ell">{m.name}</span><span className="muted">{m.type.toUpperCase()}</span>
        <span className={m.state === 'live' ? 'v2' : m.state === 'fault' ? 'fault' : 'muted'}>
          {m.state === 'live' ? (m.ms ? `UP · ${m.ms}MS` : 'UP') : m.state === 'fault' ? 'DOWN' : m.state === 'warn' ? 'PENDING' : m.state === 'off' ? 'MAINTENANCE' : 'NO.SIGNAL'}</span>
      </div>)}
    </Panel>
  );
}

// a physical PC (Earth) in Control: everything windows_exporter gives
function Machine({ snap, v }: { snap: Snapshot; v: VM }) {
  const src = snap.sources.machines, up = v.status === 'running';
  return (
    <Panel name={v.name.toUpperCase()} host={snap.hostCode} qualifier={`PC · ${pcLabel(v)}`}
      caption={`SRC — WINDOWS_EXPORTER · ${srcLabel(src)}${v.note ? ` · ${v.note}` : ''}`}>
      {!up ? <div className="off"><StatusDot state={dotState(pcState(v))} /> <span className="muted">{v.status === 'waking'
        ? 'WAKING — magic packet sent, waiting for metrics (up to 2 min)' : 'ASLEEP / OFF — no metrics answer. WAKE sends a magic packet.'}</span></div> : <>
        <div className="meter"><span className="o-k">CPU.LOAD</span><Bar value={v.hasRates ? v.cpu * 100 : 0} /><span className="o-v">{pcPct(v, v.cpu)} · {v.cpus}C</span></div>
        <div className="meter"><span className="o-k">GPU.3D</span><Bar value={v.hasRates ? (v.gpu ?? 0) * 100 : 0} /><span className="o-v">{pcPct(v, v.gpu)}</span></div>
        {!!v.gpuMemTotal && <div className="meter"><span className="o-k">GPU.MEM</span><Bar value={((v.gpuMemUsed ?? 0) / v.gpuMemTotal) * 100} /><span className="o-v">{ratio(v.gpuMemUsed ?? 0, v.gpuMemTotal)}</span></div>}
        <div className="meter"><span className="o-k">MEM.USED</span><Bar value={(v.memUsed / v.memTotal) * 100} /><span className="o-v">{ratio(v.memUsed, v.memTotal)}</span></div>
        {(v.disks ?? []).map(d => <div className="meter" key={d.name}><span className="o-k">DISK.{d.name.replace(':', '')}</span><Bar value={(d.used / d.total) * 100} /><span className="o-v">{ratio(d.used, d.total)}</span></div>)}
        <KV k="NET" v={v.hasRates ? `↓ ${rate(v.netRx)} · ↑ ${rate(v.netTx)}` : '—'} tone="v2" />
        <KV k="UPTIME" v={dur(v.uptime)} />
        <KV k="HOST" v={`${v.hostname ?? '--'} · ${v.ip ?? '--'}`} tone="muted" />
        <KV k="OS" v={v.os ?? '--'} tone="muted" />
      </>}
    </Panel>
  );
}
