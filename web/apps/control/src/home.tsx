// ORRERY HOME — the public status board (home.sol.lan). The server already strips what Home may not show
// (server/control/public.go); this page reads at a glance: one verdict, the orrery, the services as links.
import { StatusDot } from '@orrery/ui';
import type { Snapshot, Service } from './types';
import { SystemOrrery, hhmm, dur, pcState, pcLabel, pcPct } from './App';

const order = (groups: string[]) => groups.filter((g, i) => groups.indexOf(g) === i);

function verdict(snap: Snapshot) {
  if (snap.sources.inventory?.state !== 'live' && snap.services.length === 0) return { tone: 'muted', text: 'NO.SIGNAL', sub: 'THE INVENTORY IS NOT ANSWERING' };
  const checked = snap.services.filter(s => s.probe.state !== 'off');
  const down = checked.filter(s => s.probe.state !== 'live');
  // a sleeping PC is normal: only Proxmox VMs count
  const vmsDown = snap.sources.proxmox?.state === 'live' ? snap.vms.filter(v => v.kind !== 'pc' && v.status !== 'running') : [];
  const up = `${checked.length - down.length} / ${checked.length} UP`;
  if (down.length === 0 && vmsDown.length === 0) return { tone: 'v2', text: 'ALL SYSTEMS NOMINAL', sub: up };
  const names = [...vmsDown.map(v => v.name.toUpperCase()), ...down.map(s => s.name)].slice(0, 4).join(' · ');
  return { tone: 'warn', text: 'DEGRADED', sub: `${up} · DOWN: ${names}` };
}

export function HomeBoard({ snap, link, pal, pick }: { snap: Snapshot; link: string; pal?: string; pick: (p: string) => void }) {
  const v = verdict(snap);
  const groups = order(snap.services.map(s => s.group || '// SERVICES'));
  const moons = snap.services.filter(s => s.planet).length;
  return (
    <div className="page home">
      <header className="top">
        <span className="brand">ORRERY HOME <span className="muted">· SOL</span></span>
        <span className="sources" />
        <span className="clock">{hhmm(new Date())}</span>
        <span className="pal muted" role="group" aria-label="Palette">PAL
          {['a', 'b', 'c'].map(p => <button key={p} type="button" aria-pressed={pal === p} onClick={() => pick(p)}>{p.toUpperCase()}</button>)}
        </span>
      </header>
      <main className="board">
        <section className="verdict" aria-live="polite">
          <div className={`verdict-main ${v.tone}`}>{v.text}</div>
          <div className="muted">{v.sub}</div>
        </section>
        <section className="board-orrery" aria-label="System view"><SystemOrrery snap={snap} /></section>
        <div className="o-rule" />
        <section className="links">
          {snap.vms.length > 0 && <div className="link-group">
            <div className="o-panel-h">// PLANETS</div>
            {snap.vms.map(vm => {
              if (vm.kind === 'pc') return <a key={vm.name} className="link" title={vm.status === 'running' ? `UP ${dur(vm.uptime)}` : pcLabel(vm)}>
                <StatusDot state={pcState(vm) === 'off' ? 'nosignal' : pcState(vm) as 'live' | 'warn' | 'nosignal'} />
                <span className="o-v">{vm.name.toUpperCase()}</span>
                <span className="muted">{vm.status === 'running' ? `${pcPct(vm, vm.cpu)} CPU · ${pcPct(vm, vm.gpu)} GPU` : pcLabel(vm)}</span>
              </a>;
              const live = snap.sources.proxmox?.state === 'live';
              return <a key={vm.name} className="link" href={vm.url || undefined} title={live ? vm.status : 'state unknown'}>
                <StatusDot state={!live ? 'nosignal' : vm.status === 'running' ? 'live' : 'fault'} />
                <span className="o-v">{vm.name.toUpperCase()}</span><span className="muted">{vm.note || `VM.${vm.id}`}</span>
                {vm.url && <span className="arrow" aria-hidden>↗</span>}
              </a>;
            })}
          </div>}
          {groups.map(g => <div key={g} className="link-group">
            <div className="o-panel-h">{g}</div>
            {snap.services.filter(s => (s.group || '// SERVICES') === g).map((s: Service) => (
              <a key={s.name + s.url} className="link" href={s.url || undefined} title={s.probe.state === 'live' ? `${s.probe.ms} ms` : 'not reachable'}>
                <StatusDot state={s.probe.state === 'off' ? 'nosignal' : s.probe.state} />
                <span className="o-v">{s.name}</span><span className="muted">{s.role}</span>
                {s.url && <span className="arrow" aria-hidden>↗</span>}
              </a>))}
          </div>)}
        </section>
      </main>
      <footer className="status">
        <span>{snap.host ? `SOL UP ${dur(snap.host.uptime)} · ` : ''}{snap.vms.length} PLANETS · {moons} MOONS · {snap.alertCount} ALERTS 24H</span>
        <span>ORRERY HOME V1 · {snap.hostCode} · STREAM <span className={link === 'live' ? 'v2' : 'warn'}>{link.toUpperCase()}</span></span>
      </footer>
    </div>
  );
}
