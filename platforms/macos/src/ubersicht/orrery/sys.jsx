// Orrery — SYS panel (top right), palette {{palette|upper}}. GENERATED from design-system tokens (platforms/macos/src).
// The rows of the Linux SYS panel, from macOS's own tools: ps, vm_stat, netstat, pmset, sysctl. Network rates are
// the difference between two readings; a value the system doesn't give (e.g. the Wi-Fi name without location
// access) shows as --, never a guess.
export const command = `
  ncpu=$(sysctl -n hw.logicalcpu)
  echo "cpu=$(ps -A -o %cpu= | awk -v n=$ncpu '{s+=$1} END {printf "%.0f", s/n}')"
  echo "memsize=$(sysctl -n hw.memsize)"
  vm_stat | awk -v ps=$(sysctl -n hw.pagesize) '/Pages active/ {a=$3} /Pages wired/ {w=$4} /occupied by compressor/ {c=$5} END {printf "memused=%.0f\\n", (a+w+c)*ps}'
  if=$(route -n get default 2>/dev/null | awk '/interface:/ {print $2}')
  echo "if=$if"
  netstat -ibn -I "\${if:-en0}" 2>/dev/null | awk 'NR==2 {print "rx=" $7; print "tx=" $10}'
  echo "ssid=$(ipconfig getsummary en0 2>/dev/null | awk -F ' : ' '/ SSID : / {print $2; exit}')"
  pmset -g batt | awk -F '; *' 'NR==2 {split($1, a, "\\t"); print "batt=" a[2]; print "bstate=" $2}'
  echo "boot=$(sysctl -n kern.boottime | sed -E 's/.*sec = ([0-9]+).*/\\1/')"
  echo "os=$(sw_vers -productVersion)"
  echo "kernel=$(uname -r)"
  echo "node=$(scutil --get LocalHostName 2>/dev/null)"
  echo "now=$(date +%s)"
`;
export const refreshFrequency = 2000;

export const className = `
  top: 50px; right: 30px; width: 250px;
  font: 12px/1.45 'JetBrains Mono', ui-monospace, monospace; color: {{bright}};
  -webkit-font-smoothing: antialiased; white-space: pre; pointer-events: none;
`;

export const initialState = { v: {}, prev: null, rx: null, tx: null };

export const updateState = (event, state) => {
  if (event.type !== 'UB/COMMAND_RAN' || event.error) return state;
  const v = {};
  for (const l of (event.output || '').split('\n')) { const i = l.indexOf('='); if (i > 0) v[l.slice(0, i)] = l.slice(i + 1).trim(); }
  let rx = null, tx = null;
  const p = state.prev;
  if (p && p.if === v.if && +v.now > +p.now && v.rx && p.rx) {
    const dt = +v.now - +p.now;
    rx = Math.max(0, (+v.rx - +p.rx) / dt); tx = Math.max(0, (+v.tx - +p.tx) / dt);
  }
  return { v, prev: v, rx, tx };
};

const UNITS = ['B', 'KIB', 'MIB', 'GIB', 'TIB'];
const bytes = (n, dec = 1) => { let i = 0; while (n >= 1024 && i < UNITS.length - 1) { n /= 1024; i++; } return i ? `${n.toFixed(dec)}${UNITS[i]}` : `${Math.round(n)}B`; };
const dur = s => { const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}D ${String(h).padStart(2, '0')}H` : h ? `${h}H ${String(m).padStart(2, '0')}M` : `${m}M`; };

const Row = ({ k, children }) => <div><span style={ { color: '{{key}}' } }>{k.padEnd(13)}</span>{children}</div>;

export const render = ({ v, rx, tx }) => {
  const has = k => v[k] !== undefined && v[k] !== '';
  return (
    <div>
      <div style={ { color: '{{header}}' } }>// SYS.__HOST__</div>
      <div style={ { color: '{{header}}' } }>────────────</div>
      <Row k="CPU.LOAD">{has('cpu') ? `${v.cpu}%` : '--'}</Row>
      <Row k="MEM.ALLOC">{has('memused') ? `${bytes(+v.memused)} / ${bytes(+v.memsize, 0)}` : '--'}</Row>
      <Row k="NET.RX">{rx === null ? '--' : `${bytes(rx)}/S`}</Row>
      <Row k="NET.TX">{tx === null ? '--' : `${bytes(tx)}/S`}</Row>
      <Row k="WIFI.SSID">{has('ssid') && v.ssid !== '<redacted>' ? v.ssid : '--'}</Row>
      <Row k="BATT">{has('batt') ? <span>{v.batt} <span style={ { color: '{{muted}}' } }>{(v.bstate || '').toUpperCase()}</span></span> : 'AC'}</Row>
      <Row k="UPTIME">{has('boot') ? dur(+v.now - +v.boot) : '--'}</Row>
      <Row k="MACOS">{v.os || '--'}</Row>
      <Row k="KERNEL">{has('kernel') ? `DARWIN ${v.kernel}` : '--'}</Row>
      <div style={ { color: '{{header}}' } }>────────────</div>
      <div style={ { color: '{{muted}}' } }>CONNECTED — {v.node || '--'}</div>
    </div>
  );
};
