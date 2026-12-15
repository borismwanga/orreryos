// @orrery/ui — panel grammar components. Styling lives in ui.css (tokens only); import it once per app.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { PLANETS, longitude, moonLongitude } from './ephemeris';

export { PLANETS, longitude, moonLongitude } from './ephemeris';

/** Data state, docs/design-system/conventions.md §2 */
export type State = 'live' | 'stale' | 'nosignal' | 'warn' | 'fault' | 'pending';

/** // NAME.HOST — QUALIFIER, rule, rows, rule, caption */
export function Panel(props: {
  name: string; host?: string; qualifier?: string; caption?: ReactNode; children?: ReactNode;
  className?: string; style?: CSSProperties; keyWidth?: string;
}) {
  const { name, host, qualifier, caption, children, className, style, keyWidth } = props;
  return (
    <section className={`o-panel ${className ?? ''}`} style={{ ...(keyWidth ? { ['--o-kv-key' as string]: keyWidth } : {}), ...style }}
      aria-label={`${name}${qualifier ? ` ${qualifier}` : ''}`}>
      <div className="o-panel-h">// {name}{host ? `.${host}` : ''}{qualifier ? ` — ${qualifier}` : ''}</div>
      <div className="o-rule" />
      {children}
      {caption !== undefined && <><div className="o-rule" /><div className="o-cap">{caption}</div></>}
    </section>
  );
}

/** KEY   value   qualifier */
export function KV(props: { k: string; v: ReactNode; q?: ReactNode; tone?: 'v2' | 'warn' | 'fault' | 'muted' }) {
  return (
    <div className="o-kv">
      <span className="o-k">{props.k}</span>
      <span className={`o-v${props.tone ? ` is-${props.tone}` : ''}`}>{props.v}{props.q && <span className="o-q"> {props.q}</span>}</span>
    </div>
  );
}

export function Rule() { return <div className="o-rule" />; }

export function StatusDot({ state }: { state: State }) {
  return <span className={`o-dot is-${state}`} aria-hidden="true" />;
}

export function Bar({ value, warnAt = 85 }: { value: number; warnAt?: number }) {
  const v = Math.max(0, Math.min(100, value));
  return <div className="o-bar" role="meter" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
    <i className={v >= warnAt ? 'is-warn' : ''} style={{ width: `${v}%` }} />
  </div>;
}

/** Current time, re-rendering every `ms` milliseconds. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** Simulated date that starts at the real `start` and advances `daysPerSecond` (0 or reduced motion: stays put). */
export function useTimeLapse(daysPerSecond: number, start?: Date) {
  const [t, setT] = useState(() => start ?? new Date());
  useEffect(() => {
    const t0 = performance.now(), base = (start ?? new Date()).getTime();
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!daysPerSecond || still) { setT(new Date(base)); return; }
    const id = setInterval(() => setT(new Date(base + ((performance.now() - t0) / 1000) * daysPerSecond * 864e5)), 100);
    return () => clearInterval(id);
  }, [daysPerSecond, start]);
  return t;
}

/**
 * Orrery with the planets at their real heliocentric positions for `date` (default: now, refreshed each minute).
 * Earth carries the accent colour ("you are here"). Geometry matches the wallpapers and the desktop backdrop.
 */
export function Orrery({ date, labels = true, title = 'Orrery: Sun, Mercury, Venus, Earth and Moon, Mars, Jupiter' }:
  { date?: Date; labels?: boolean; title?: string }) {
  const now = useNow(60_000);
  const d = date ?? now;
  const C = 190, R = 182;
  const o = (a: string) => `rgba(var(--o-orbit-rgb), var(--o-orbit-alpha-${a}))`;
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2, l = i % 6 ? 0.012 : 0.03, c = Math.cos(a), s = Math.sin(a);
    return <line key={i} x1={C + c * R * (0.97 - l)} y1={C + s * R * (0.97 - l)} x2={C + c * R * 0.97} y2={C + s * R * 0.97} stroke={o('dim')} strokeWidth={0.6} />;
  });
  return (
    <svg className="o-orrery" viewBox="0 0 380 380" role="img" aria-label={title}>
      <circle cx={C} cy={C} r={R * 0.97} fill="none" stroke={o('dim')} strokeWidth={0.6} />
      {ticks}
      {PLANETS.map(p => <circle key={p.name} cx={C} cy={C} r={R * p.ring} fill="none" stroke={o('mid')} strokeWidth={0.7} strokeDasharray="1.5 4" />)}
      <circle cx={C} cy={C} r={4.5} fill={o('hi')} />
      <circle cx={C} cy={C} r={8} fill="none" stroke={o('mid')} strokeWidth={0.5} />
      {labels && <text x={C + 11} y={C + 3} fontSize={7.5} fill="var(--o-orbit-label-bright)">SUN</text>}
      {PLANETS.map(p => {
        const L = (longitude(p, d) * Math.PI) / 180, x = C + Math.cos(L) * R * p.ring, y = C - Math.sin(L) * R * p.ring;
        const earth = p.name === 'EARTH', r = Math.max(1.8, R * p.dot);
        const M = (moonLongitude(d) * Math.PI) / 180;
        return <g key={p.name}>
          <circle cx={x} cy={y} r={r} fill={earth ? 'var(--o-accent)' : o('hi')} />
          {earth && <>
            <circle cx={x} cy={y} r={R * 0.05} fill="none" stroke={o('dim')} strokeWidth={0.4} />
            <circle cx={x + Math.cos(M) * R * 0.05} cy={y - Math.sin(M) * R * 0.05} r={1.1} fill={o('hi')} />
          </>}
          {labels && <text x={x + r + 3} y={y - r - 2} fontSize={7} fill={earth ? 'var(--o-accent)' : 'var(--o-orbit-label)'}>{p.name}</text>}
        </g>;
      })}
    </svg>
  );
}

export { EngineDraw } from './engine';
