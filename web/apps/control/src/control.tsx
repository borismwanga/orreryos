// Control mode: login, action buttons, the confirmation dialog, and the STACKS / ACTIONS panels.
// The server checks everything again (session, target, confirmation); the page only asks first.
import { createContext, useContext, useEffect, useRef, useState, type FormEvent } from 'react';
import { Panel, StatusDot, EngineDraw } from '@orrery/ui';
import type { Kind, Session, Snapshot, SrcState } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const dotState = (s: SrcState) => (s === 'off' ? 'nosignal' : s);

async function postJSON(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Orrery': '1' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.text()).trim() || `HTTP ${r.status}`);
}

// ── session: which mode the server runs in, and whether this browser is logged in ──────────────────────
export function useSession() {
  const [s, setS] = useState<Session | null>(null);
  const [lost, setLost] = useState(false);
  const check = () => fetch('./api/session', { credentials: 'same-origin', cache: 'no-store' })
    .then(r => r.json()).then((j: Session) => { setS(j); setLost(false); }).catch(() => setLost(true));
  useEffect(() => { check(); }, []);
  return { session: s, lost, recheck: check };
}

export function Login({ session, onDone }: { session: Session; onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await postJSON('./api/login', { password: pw }); setPw(''); onDone(); }
    catch (x) { setErr(String((x as Error).message).toUpperCase()); }
    finally { setBusy(false); }
  };
  return (
    <form className="login" onSubmit={submit}>
      <EngineDraw scene="mark" className="login-mark" />
      <div className="o-panel-h">// CONTROL.{session.hostCode} — LOGIN</div>
      <div className="o-rule" />
      <label className="o-k" htmlFor="pw">PASSWORD</label>
      <input id="pw" type="password" autoFocus autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <button type="submit" disabled={busy || !pw}>{busy ? 'CHECKING…' : 'ENTER'}</button>
      <div className="o-rule" />
      <div className="o-cap">{err ? <span className="fault">{err}</span> : 'ORRERY CONTROL · ACTIONS ON SOL · SESSION 8H'}</div>
    </form>
  );
}

// ── actions ─────────────────────────────────────────────────────────────────────────────────────────────
interface Ask { kind: Kind; target: string; op: string }
interface ActApi { ask: (a: Ask) => void; busy: (kind: Kind, target: string) => boolean }
const ActCtx = createContext<ActApi | null>(null);
export const useAct = () => useContext(ActCtx);

const VERB: Record<string, string> = { start: 'START', shutdown: 'SHUT DOWN', reboot: 'REBOOT', stop: 'STOP', restart: 'RESTART', redeploy: 'PULL + REDEPLOY', wake: 'WAKE', sleep: 'SLEEP' };
const WHAT: Record<string, string> = {
  'vm/start': 'Boots the VM.', 'vm/shutdown': 'Asks the guest OS to shut down cleanly.', 'vm/reboot': 'Asks the guest OS to restart.',
  'vm/stop': 'Cuts power immediately, like pulling the plug. Unsaved data in the VM is lost.',
  'container/start': 'Starts the container.', 'container/stop': 'Stops the container.', 'container/restart': 'Stops and starts the container.',
  'pc/wake': 'Sends a Wake-on-LAN magic packet. The PC should answer within a minute.',
  'pc/sleep': 'Puts the PC to sleep. Open work stays in memory.',
  'pc/restart': 'Restarts Windows. Unsaved work on the PC is lost.',
  'pc/shutdown': 'Shuts Windows down. Waking it again needs the BIOS ErP setting off.',
  'stack/redeploy': 'Pulls the stack’s Git repository, rebuilds and recreates its containers. Its environment variables are kept.',
};

export function ActProvider({ snap, session, children }: { snap: Snapshot; session: Session; children: React.ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const busy = (kind: Kind, target: string) => snap.actions.some(a => a.kind === kind && a.target === target && a.state === 'warn');
  return (
    <ActCtx.Provider value={{ ask: setAsk, busy }}>
      {children}
      {ask && <Confirm ask={ask} protectedNames={session.protected ?? []} onClose={() => setAsk(null)} />}
    </ActCtx.Provider>
  );
}

function Confirm({ ask, protectedNames, onClose }: { ask: Ask; protectedNames: string[]; onClose: () => void }) {
  const strong = protectedNames.includes(ask.target.toLowerCase()) || (ask.kind === 'vm' && ask.op === 'stop') ||
    (ask.kind === 'pc' && (ask.op === 'restart' || ask.op === 'shutdown'));
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const ok = !strong || typed.trim().toLowerCase() === ask.target.toLowerCase();
  const go = async (e: FormEvent) => {
    e.preventDefault(); if (!ok) return; setBusy(true); setErr('');
    try { await postJSON('./api/action', { ...ask, confirm: typed }); onClose(); }
    catch (x) { setErr(String((x as Error).message).toUpperCase()); setBusy(false); }
  };
  return (
    <dialog ref={ref} className="confirm" onClose={onClose}>
      <form onSubmit={go}>
        <div className="o-panel-h">// CONFIRM — {ask.kind.toUpperCase()}</div>
        <div className="o-rule" />
        <p className="o-v">{VERB[ask.op]} <span className={strong ? 'warn' : ''}>{ask.target.toUpperCase()}</span>?</p>
        <p className="muted">{WHAT[`${ask.kind}/${ask.op}`]}</p>
        {strong && <>
          <p className="warn">{ask.kind === 'vm' && ask.op === 'stop' ? 'Hard stop.' : ask.kind === 'pc' ? 'A real PC: open work may be lost.' : 'Protected: other services or this dashboard depend on it.'} Type its name to confirm.</p>
          <input autoFocus value={typed} onChange={e => setTyped(e.target.value)} placeholder={ask.target} aria-label="Type the name to confirm" />
        </>}
        {err && <p className="fault">{err}</p>}
        <div className="o-rule" />
        <div className="btns">
          <button type="button" onClick={onClose}>CANCEL</button>
          <button type="submit" className={strong ? 'danger' : 'go'} disabled={!ok || busy} autoFocus={!strong}>{busy ? 'SENDING…' : VERB[ask.op]}</button>
        </div>
      </form>
    </dialog>
  );
}

// a row of action buttons; renders nothing in home mode
export function Acts({ kind, target, ops }: { kind: Kind; target: string; ops: string[] }) {
  const act = useAct();
  if (!act) return null;
  const busy = act.busy(kind, target);
  return <span className="acts">{busy ? <span className="warn">RUNNING…</span> :
    ops.map(op => <button key={op} type="button" className={op === 'stop' ? 'danger' : ''} onClick={() => act.ask({ kind, target, op })}>{VERB[op]}</button>)}</span>;
}

export function Stacks({ snap }: { snap: Snapshot }) {
  const git = snap.stacks.filter(s => s.git).length;
  return (
    <Panel name="STACKS" host={snap.hostCode} qualifier="PORTAINER" caption={`SRC — PORTAINER API · ${git} / ${snap.stacks.length} FROM GIT`}>
      {snap.stacks.length === 0 ? <div className="muted">No stacks reported.</div> : snap.stacks.map(s => <div className="vm acts-row" key={s.id}>
        <StatusDot state={s.active ? 'live' : 'nosignal'} />
        <span className="o-v ell">{s.name}</span><span className="muted">{s.git ? 'GIT' : 'EDITOR'}</span>
        {s.git ? <Acts kind="stack" target={s.name} ops={['redeploy']} /> : <span className="muted">NOT FROM GIT</span>}
      </div>)}
    </Panel>
  );
}

export function Actions({ snap, onLogout }: { snap: Snapshot; onLogout: () => void }) {
  const logout = async () => { try { await postJSON('./api/logout', {}); } finally { onLogout(); } };
  return (
    <Panel name="ACTIONS" host={snap.hostCode} qualifier="LOG" caption="AUDIT — EVERY ACTION IS ALSO SENT TO NTFY">
      {snap.actions.length === 0 ? <div className="muted">No actions since the service started.</div> :
        snap.actions.slice(0, 10).map((a, i) => { const d = new Date(a.time);
          return <div className="alert" key={i}>
            <span className="muted">{pad(d.getHours())}:{pad(d.getMinutes())}</span>
            <span><StatusDot state={dotState(a.state)} /> <span className="o-v">{a.kind.toUpperCase()} {VERB[a.op]} {a.target.toUpperCase()}</span>
              <div className={a.state === 'fault' ? 'read fault' : 'read muted'}>{a.state === 'warn' ? 'RUNNING' : a.state === 'fault' ? a.error : 'DONE'} · FROM {a.from}</div></span>
          </div>; })}
      <button type="button" className="logout" onClick={logout}>LOG OUT</button>
    </Panel>
  );
}
