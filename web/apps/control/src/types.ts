// Mirrors server/control/snapshot.go
import type { State } from '@orrery/ui';

export type SrcState = State | 'off';
export interface Source { state: SrcState; at?: string; error?: string }
export interface Storage { name: string; used: number; total: number }
export interface Host { name: string; status: string; cpu: number; cpus: number; memUsed: number; memTotal: number; uptime: number; pveVersion?: string; storage: Storage[] }
export interface VM { id: number; name: string; kind: string; node?: string; status: string; cpu: number; cpus: number; memUsed: number; memTotal: number; uptime: number; note?: string; url?: string;
  // kind "pc" only (server/control/machines.go): status running | stopped (asleep or off) | waking
  disks?: Storage[]; gpu?: number; gpuMemUsed?: number; gpuMemTotal?: number; netRx?: number; netTx?: number; ip?: string; hostname?: string; os?: string; hasRates?: boolean }
export interface Probe { state: SrcState; ms?: number; code?: number }
export interface Service { name: string; role: string; note: string; group: string; url: string; planet: string; container: string; probe: Probe }
export interface Container { name: string; state: string; status: string; image: string; health?: string; stack?: string }
export interface Stack { id: number; name: string; git: boolean; active: boolean }
export interface ActionLog { time: string; kind: Kind; target: string; op: string; from: string; state: SrcState; error?: string }
export type Kind = 'vm' | 'container' | 'stack' | 'pc';
export type Mode = 'home' | 'control';
export interface Session { mode: Mode; palette: 'a' | 'b' | 'c'; hostCode: string; auth: boolean; protected?: string[] }
export interface Alert { topic: string; time: number; title?: string; message: string; priority: number }
export interface Count { name: string; n: number }
export interface DNS { queries: number; blocked: number; avgMs: number; protection: boolean; version?: string; days: number; topBlocked: Count[] }
export interface Monitor { name: string; type: string; state: SrcState; ms?: number }
export interface Snapshot {
  alertCount: number; at: string; hostCode: string; palette: 'a' | 'b' | 'c'; sources: Record<string, Source>;
  host: Host | null; vms: VM[]; services: Service[]; containers: Container[]; alerts: Alert[];
  dns: DNS | null; monitors: Monitor[]; mode: Mode; stacks: Stack[]; actions: ActionLog[];
}
