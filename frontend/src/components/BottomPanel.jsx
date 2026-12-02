import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { SquareTerminal, ListChecks, Timer, Trash2, X, CircleCheck, CircleAlert, CornerDownLeft } from 'lucide-react';
import { useStore } from '../lib/store';
import { fmtDuration } from '../lib/util';

const TABS = [
  { id: 'terminal', label: 'Terminal', icon: SquareTerminal },
  { id: 'checks', label: 'Checks', icon: ListChecks },
  { id: 'timeline', label: 'Timeline', icon: Timer },
];

export const BottomPanel = memo(function BottomPanel({ tab, onTab, onClose, terminal, inputReq, onInput, checks, timeline, onOpenProblem, onClear }) {
  const lastChecks = checks[checks.length - 1];
  const problemCount = lastChecks ? lastChecks.problems.length : 0;
  return (
    <section className="h-full flex flex-col bg-panel min-h-0" aria-label="Panel">
      <div className="h-8 flex-none flex items-center px-2 border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onTab(id)}
            className={`relative h-8 px-2.5 flex items-center gap-1.5 text-xs ${tab === id ? 'text-ink' : 'text-ink-3 hover:text-ink-2'}`}>
            <Icon size={13} />
            {label}
            {id === 'checks' && lastChecks && (
              <span className={`ml-0.5 text-2xs px-1 rounded tnum ${problemCount ? 'bg-danger-tint text-danger' : 'bg-ok-tint text-ok'}`}>{problemCount}</span>
            )}
            {tab === id && <span className="absolute inset-x-2 bottom-0 h-[2px] bg-brass rounded-full" />}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-0.5">
          {tab === 'terminal' && <button className="icon-btn" title="Clear terminal" onClick={onClear}><Trash2 size={13} /></button>}
          <button className="icon-btn" title="Close panel (Ctrl+`)" onClick={onClose}><X size={14} /></button>
        </div>
      </div>
      <div className="flex-1 min-h-0">
        {tab === 'terminal' && <Terminal store={terminal} inputReq={inputReq} onInput={onInput} />}
        {tab === 'checks' && <Checks checks={checks} onOpenProblem={onOpenProblem} />}
        {tab === 'timeline' && <Timeline items={timeline} />}
      </div>
    </section>
  );
});

function Terminal({ store, inputReq, onInput }) {
  const { chunks } = useStore(store);
  const ref = useRef(null);
  const stick = useRef(true);
  const [value, setValue] = useState('');
  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [chunks]);
  return (
    <div className="h-full flex flex-col">
      <div ref={ref} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}
        className="flex-1 overflow-auto px-3 py-2 mono text-[12px] leading-[18px] bg-bg">
        {chunks.length === 0 ? (
          <span className="text-ink-4 font-sans text-xs">Output from installs, the program and automatic checks appears here.</span>
        ) : chunks.map((c, i) => (
          <pre key={i} className={`whitespace-pre-wrap break-words m-0 ${c.kind === 'err' ? 'text-[#e3a49d]' : c.kind === 'in' ? 'text-brass-2' : 'text-ink-2'}`}>{c.text}</pre>
        ))}
      </div>
      {inputReq && (
        <form className="flex-none flex items-center gap-2 px-3 py-1.5 border-t border-line bg-panel"
          onSubmit={(e) => { e.preventDefault(); onInput(value); setValue(''); }}>
          <span className="text-2xs text-brass whitespace-nowrap">Program is waiting for input</span>
          <input autoFocus className="field h-7 py-0 mono text-xs" value={value} onChange={(e) => setValue(e.target.value)} placeholder={inputReq.prompt || 'Type a line and press Enter'} />
          <button className="btn h-7" type="submit"><CornerDownLeft size={12} /> Send</button>
        </form>
      )}
    </div>
  );
}

function parseProblem(p) {
  const m = p.match(/^([^\s:]+\.[a-z]+):(\d+)(?::\d+)?:?\s*(.*)$/is);
  return m ? { path: m[1], line: Number(m[2]), msg: m[3] } : { path: null, line: null, msg: p };
}

function Checks({ checks, onOpenProblem }) {
  if (!checks.length) {
    return <p className="p-4 text-xs text-ink-3 leading-relaxed max-w-xl">After the agent finishes writing, Context Agent checks the project automatically — syntax, undefined names, calls that don't match the real code, and a quick run of the entry point — and sends any problem back to the agent to fix.</p>;
  }
  return (
    <div className="h-full overflow-auto py-2">
      {[...checks].reverse().map((c) => (
        <div key={c.round} className="px-3 pb-3">
          <div className="flex items-center gap-2 text-xs mb-1.5">
            {c.ok ? <CircleCheck size={14} className="text-ok" /> : <CircleAlert size={14} className="text-danger" />}
            <span className="font-medium text-ink whitespace-nowrap">Round {c.round}</span>
            <span className="text-ink-3">{c.ok ? 'all checks passed' : `${c.problems.length} problem${c.problems.length === 1 ? '' : 's'}${c.will_repair ? ' — sent back to the agent' : ''}`}</span>
            <span className="ml-auto text-2xs text-ink-4">{(c.checks_run || []).join(' · ')}</span>
          </div>
          {c.problems.map((p, i) => {
            const pr = parseProblem(p);
            return (
              <button key={i} disabled={!pr.path} onClick={() => onOpenProblem(pr.path, pr.line)}
                className="w-full text-left flex gap-3 px-2 py-1 rounded hover:bg-hover disabled:hover:bg-transparent">
                <span className="mono text-[11.5px] text-info whitespace-nowrap">{pr.path ? `${pr.path}:${pr.line}` : 'run'}</span>
                <span className="mono text-[11.5px] text-ink-2 whitespace-pre-wrap break-words">{pr.msg}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Timeline({ items }) {
  const [now, setNow] = useState(() => Date.now());
  const running = items.some((i) => i.kind === 'turn' && i.end == null);
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  const longest = useMemo(() => Math.max(1, ...items.filter((i) => i.kind === 'turn').map((t) => (t.end ?? now) - t.start)), [items, now]);
  const numbered = useMemo(() => {
    let n = 0;
    return items.map((i) => (i.kind === 'turn' ? { ...i, n: ++n } : i));
  }, [items]);
  if (!items.length) return <p className="p-4 text-xs text-ink-3">Each model turn appears here as a bar as long as it took, with the checks rounds between them.</p>;
  return (
    <div className="h-full overflow-auto py-2 px-3 space-y-1">
      {numbered.map((i) => {
        if (i.kind === 'checks') {
          return (
            <div key={i.id} className="flex items-center gap-3 h-6 text-2xs">
              <span className="w-16 text-ink-4">Checks</span>
              <span className={`inline-flex items-center gap-1 ${i.problems ? 'text-danger' : 'text-ok'}`}>
                {i.problems ? <CircleAlert size={12} /> : <CircleCheck size={12} />} round {i.round}: {i.problems ? `${i.problems} problems` : 'passed'}
              </span>
            </div>
          );
        }
        const dur = (i.end ?? now) - i.start;
        return (
          <div key={i.id} className="flex items-center gap-3 h-6 text-2xs">
            <span className="w-16 text-ink-3">Turn {i.n}</span>
            <div className="flex-1 h-2 rounded-sm bg-raised overflow-hidden">
              <div className={`h-full rounded-sm ${i.end == null ? 'bg-brass live-dot' : 'bg-brass/70'}`} style={{ width: `${Math.max(4, (dur / longest) * 100)}%` }} />
            </div>
            <span className="w-24 text-right mono text-ink-3 tnum">{fmtDuration(dur)}{i.actions ? ` · ${i.actions} act` : ''}</span>
          </div>
        );
      })}
    </div>
  );
}
