// Orrery — PROCS panel (top left), palette {{palette|upper}}. GENERATED from design-system tokens (platforms/macos/src).
// The 14 busiest processes by CPU %, with MEM %; the same grammar as the Conky and Rainmeter panels.
export const command = "ps -Arco comm=,pcpu=,pmem= | head -14; echo \"@@ $(ps -A | sed 1d | wc -l)\"";
export const refreshFrequency = 2000;

export const className = `
  top: 50px; left: 30px; width: 320px;
  font: 12px/1.45 'JetBrains Mono', ui-monospace, monospace; color: {{key}};
  -webkit-font-smoothing: antialiased; white-space: pre; pointer-events: none;
`;

const pad = (s, n) => (s.length > n ? s.slice(0, n) : s + ' '.repeat(n - s.length));
const num = (s, n) => ' '.repeat(Math.max(0, n - s.length)) + s;

export const render = ({ output, error }) => {
  const lines = (output || '').trim().split('\n');
  const count = (lines.find(l => l.startsWith('@@')) || '@@ ').slice(3).trim();
  const rows = lines.filter(l => l && !l.startsWith('@@')).map(l => {
    const m = l.trim().match(/^(.*?)\s+([\d.]+)\s+([\d.]+)$/);
    return m ? `${pad(m[1], 16)} ${num(m[2], 5)}  ${num(m[3], 5)}` : null;
  }).filter(Boolean);
  return (
    <div>
      <div style={ { color: '{{header}}' } }>// PROCS.__HOST__ — RANKED.BY.CPU</div>
      <div style={ { color: '{{header}}' } }>──────────────────────────────</div>
      <div style={ { color: '{{muted}}' } }>NAME              CPU%   MEM%</div>
      {error ? <div style={ { color: '{{muted}}' } }>NO.SIGNAL — ps</div> : rows.map((r, i) => <div key={i}>{r}</div>)}
      <div style={ { color: '{{header}}' } }>──────────────────────────────</div>
      <div style={ { color: '{{muted}}' } }>PROCESSES — {count || '--'} ACTIVE</div>
    </div>
  );
};
