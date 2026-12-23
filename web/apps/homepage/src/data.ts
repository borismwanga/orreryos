// Live data for the homepage. Every value comes from a named source; failures become NO.SIGNAL, never a guess.
import { useEffect, useState } from 'react';
import type { State } from '@orrery/ui';
import { SHARED_URL, type Palette, type Shortcut } from './config';

// ── the shared settings on SOL (D17), every 30 minutes; the last copy is kept for when SOL can't be reached ──
export interface Shared {
  palette: Palette; type: 'mono' | 'sans';
  location: { name: string; lat: number | null; lon: number | null };
  units: { temperature: 'C' | 'F'; wind: 'km/h' | 'm/s' | 'mph'; clock: '24h' | '12h' };
  bookmarks: { name: string; url: string }[];
}
const SHARED_KEY = 'orrery.home.shared';
export function useShared() {
  const [shared, setShared] = useState<Shared | null>(() => { try { return JSON.parse(localStorage.getItem(SHARED_KEY) ?? 'null'); } catch { return null; } });
  useEffect(() => {
    let alive = true;
    const get = () => fetch(SHARED_URL, { cache: 'no-store', signal: AbortSignal.timeout(6000) })
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: Shared) => { if (!alive || !j?.units) return; setShared(j); try { localStorage.setItem(SHARED_KEY, JSON.stringify(j)); } catch { /* not kept */ } })
      .catch(() => { /* SOL away: the last copy (or none) stays */ });
    get();
    const t = setInterval(get, 30 * 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return shared;
}

// a place name to coordinates (Open-Meteo geocoding, no key); remembered per name
export function useGeocode(name: string) {
  const [at, setAt] = useState<{ lat: number; lon: number; label: string } | null>(null);
  useEffect(() => {
    if (!name) { setAt(null); return; }
    const key = 'orrery.home.geo.' + name.toLowerCase();
    try { const c = localStorage.getItem(key); if (c) { setAt(JSON.parse(c)); return; } } catch { /* look it up */ }
    let alive = true;
    fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(8000) })
      .then(r => r.json()).then(j => {
        const g = j?.results?.[0];
        if (!alive || !g) return;
        const v = { lat: g.latitude, lon: g.longitude, label: [g.name, g.country_code].filter(Boolean).join(', ') };
        setAt(v);
        try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* not kept */ }
      }).catch(() => {});
    return () => { alive = false; };
  }, [name]);
  return at;
}

// ── weather: Open-Meteo (no key, CORS-enabled), refreshed every 30 minutes ───────────────────────────────
export interface Weather { temp: number; humidity: number; wind: number; windDir: number; code: number; sunset: string }

const WMO: Record<number, string> = {
  0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Rain showers', 81: 'Rain showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Snow showers',
  95: 'Thunderstorm', 96: 'Thunderstorm, hail', 99: 'Thunderstorm, hail',
};
export const conditions = (code: number) => WMO[code] ?? `Code ${code}`;
const ARROWS = ['↓', '↙', '←', '↖', '↑', '↗', '→', '↘'];   // wind blows FROM the direction, arrow shows where to
export const windArrow = (deg: number) => ARROWS[Math.round(deg / 45) % 8];

export function useWeather(lat: number, lon: number, units: { temperature: string; wind: string } = { temperature: 'C', wind: 'km/h' }) {
  const [state, setState] = useState<{ data?: Weather; state: State; at?: Date }>({ state: 'pending' });
  useEffect(() => {
    let alive = true;
    const get = async () => {
      try {
        const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
          '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code' +
          '&daily=sunset&forecast_days=1&timezone=auto' +
          (units.temperature === 'F' ? '&temperature_unit=fahrenheit' : '') +
          (units.wind === 'm/s' ? '&wind_speed_unit=ms' : units.wind === 'mph' ? '&wind_speed_unit=mph' : '');
        const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        if (!alive) return;
        setState({ state: 'live', at: new Date(), data: {
          temp: j.current.temperature_2m, humidity: j.current.relative_humidity_2m, wind: j.current.wind_speed_10m,
          windDir: j.current.wind_direction_10m, code: j.current.weather_code, sunset: String(j.daily.sunset[0]).slice(11, 16) } });
      } catch {
        if (alive) setState(s => (s.data ? { ...s, state: 'stale' } : { state: 'nosignal' }));
      }
    };
    get();
    const t = setInterval(get, 30 * 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [lat, lon, units.temperature, units.wind]);
  return state;
}

// ── most visited sites: the browser's own list (extension "topSites" permission) ──────────────────────────
// Only available when the page runs as the new-tab extension. Sites whose host is already a shortcut are left out.
export interface TopSite { title: string; url: string }
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

export function useTopSites(exclude: string[], max = 6) {
  const [sites, setSites] = useState<TopSite[] | null>(null);   // null = not available here
  const key = exclude.join('|');
  useEffect(() => {
    const g = globalThis as { browser?: { topSites?: { get(): Promise<TopSite[]> } }; chrome?: { topSites?: { get(): Promise<TopSite[]> } } };
    const api = g.browser?.topSites ?? g.chrome?.topSites;
    if (!api) { setSites(null); return; }
    const skip = new Set(exclude.map(host));
    api.get().then(list => setSites(list
      .filter(s => /^https?:/.test(s.url) && !skip.has(host(s.url)))
      .filter((s, i, a) => a.findIndex(o => host(o.url) === host(s.url)) === i)
      .slice(0, max))).catch(() => setSites(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, max]);
  return sites;
}

// ── service probes: can this browser reach the service? (no-cors request, so only reachability + latency) ─
export interface Probe { state: State; ms?: number }

async function probe(url: string): Promise<Probe> {
  const t0 = performance.now();
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(4000) });
    return { state: 'live', ms: Math.round(performance.now() - t0) };
  } catch {
    return { state: 'nosignal' };
  }
}

export function useProbes(items: Shortcut[]) {
  const key = items.map(i => i.url).join('|');
  const [res, setRes] = useState<Record<string, Probe>>({});
  const [at, setAt] = useState<Date>();
  useEffect(() => {
    let alive = true;
    const run = async () => {
      const out = Object.fromEntries(await Promise.all(items.map(async i => [i.url, await probe(i.url)] as const)));
      if (alive) { setRes(out); setAt(new Date()); }
    };
    run();
    const t = setInterval(run, 60_000);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { res, at };
}
