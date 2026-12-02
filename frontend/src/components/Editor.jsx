import { lazy, memo, Suspense, useEffect, useMemo, useRef } from 'react';
import { X, GitCompareArrows, Network, FileCode2, LoaderCircle } from 'lucide-react';
import { highlight, languageOf, languageLabel } from '../lib/highlight';
import { lineMarks } from '../lib/diff';
import { basename } from '../lib/util';

const BrainGraph = lazy(() => import('./BrainGraph'));

// ── Tabs ────────────────────────────────────────────────────────────────
export const EditorTabs = memo(function EditorTabs({ tabs, active, changes, onActivate, onClose }) {
  if (!tabs.length) return null;
  return (
    <div className="h-9 flex-none flex items-stretch bg-panel border-b border-line overflow-x-auto" role="tablist">
      {tabs.map((t) => {
        const on = t.id === active;
        const label = t.kind === 'brain' ? 'Project Brain' : basename(t.path);
        const Icon = t.kind === 'brain' ? Network : t.kind === 'diff' ? GitCompareArrows : FileCode2;
        const ch = t.path && changes[t.path];
        return (
          <div key={t.id} role="tab" aria-selected={on}
            className={`group relative flex items-center gap-2 pl-3 pr-1.5 border-r border-line text-[12.5px] cursor-default select-none ${on ? 'bg-bg text-ink' : 'text-ink-3 hover:text-ink-2 hover:bg-hover/50'}`}
            onMouseDown={(e) => { if (e.button === 1) { e.preventDefault(); onClose(t.id); } }}
            onClick={() => onActivate(t.id)} title={t.path || label}>
            {on && <span className="absolute inset-x-0 top-0 h-[2px] bg-brass" />}
            <Icon size={13} className={on ? 'text-brass' : ''} />
            <span className={`whitespace-nowrap ${ch ? (ch.status === 'A' ? 'text-ok' : 'text-brass-2') : ''}`}>{label}</span>
            {t.kind === 'diff' && <span className="text-2xs text-ink-4">diff</span>}
            <button className="icon-btn w-5 h-5 opacity-0 group-hover:opacity-100 aria-selected:opacity-100" style={on ? { opacity: 1 } : undefined}
              onClick={(e) => { e.stopPropagation(); onClose(t.id); }} aria-label={`Close ${label}`}><X size={12} /></button>
          </div>
        );
      })}
    </div>
  );
});

// ── Code view ───────────────────────────────────────────────────────────
const CHUNK = 200;

export const CodeView = memo(function CodeView({ path, entry, jump, calls }) {
  const scroller = useRef(null);
  const text = entry?.text ?? '';
  const lang = languageOf(path);
  const tokens = useMemo(() => highlight(text, lang), [text, lang]);
  const marks = useMemo(() => (entry && entry.prev !== entry.text ? lineMarks(entry.prev ?? '', text).marks : new Map()), [entry, text]);
  const target = jump && jump.path === path ? jump.line : null;

  useEffect(() => {
    if (!target || !scroller.current) return;
    const el = scroller.current.querySelector(`[data-line="${target}"]`);
    if (el) el.scrollIntoView({ block: 'center' });
  }, [target, jump]);

  if (!entry) return <Centered><LoaderCircle size={16} className="animate-spin text-ink-3" /></Centered>;
  const chunks = [];
  for (let i = 0; i < tokens.length; i += CHUNK) chunks.push(i);

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="h-7 flex-none flex items-center gap-3 px-4 text-2xs text-ink-3 border-b border-line bg-bg">
        <span className="mono text-ink-2">{path}</span>
        <span className="mono tnum">{calls.get(path)}</span>
        <span className="ml-auto tnum">{tokens.length} lines</span>
        <span>{languageLabel(path)}</span>
        {marks.size > 0 && <span className="text-brass">{marks.size} changed in last edit</span>}
      </div>
      <div ref={scroller} className="flex-1 overflow-auto mono text-[12.5px] py-2 bg-bg">
        {chunks.map((start) => (
          <div key={start} className="code-chunk" style={{ containIntrinsicSize: `auto ${Math.min(CHUNK, tokens.length - start) * 20}px` }}>
            {tokens.slice(start, start + CHUNK).map((line, k) => {
              const n = start + k + 1;
              const mark = marks.get(n);
              return (
                <div key={n} data-line={n} className={`code-line${mark === 'added' ? ' is-added' : mark === 'changed' ? ' is-changed' : ''}${n === target ? ' is-target' : ''}`}>
                  <span className="code-gutter tnum">{n}</span>
                  <span className="code-text">{line.length ? line.map((t, j) => (t.t ? <span key={j} className={t.t}>{t.v}</span> : t.v)) : ' '}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
});

// ── Diff view ───────────────────────────────────────────────────────────
export const DiffView = memo(function DiffView({ path, entry }) {
  const result = useMemo(() => (entry ? lineMarks(entry.base ?? '', entry.text) : null), [entry]);
  if (!entry) return <Centered><LoaderCircle size={16} className="animate-spin text-ink-3" /></Centered>;
  const { ops, added, removed } = result;
  // collapse long unchanged runs
  const rows = [];
  let run = [];
  const flush = () => {
    if (run.length > 8) {
      rows.push(...run.slice(0, 3));
      rows.push({ type: 'gap', count: run.length - 6 });
      rows.push(...run.slice(-3));
    } else rows.push(...run);
    run = [];
  };
  ops.forEach((op) => { if (op.type === 'same') run.push(op); else { flush(); rows.push(op); } });
  flush();
  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="h-7 flex-none flex items-center gap-3 px-4 text-2xs text-ink-3 border-b border-line bg-bg">
        <span className="mono text-ink-2">{path}</span>
        <span>Changes this session</span>
        <span className="ml-auto mono tnum"><span className="text-ok">+{added}</span> <span className="text-danger">−{removed}</span></span>
      </div>
      <div className="flex-1 overflow-auto mono text-[12.5px] py-2 bg-bg">
        {added === 0 && removed === 0 && <p className="px-6 py-4 font-sans text-xs text-ink-3">No changes to this file in this session.</p>}
        {rows.map((r, i) => r.type === 'gap' ? (
          <div key={`g${i}`} className="code-line text-ink-4 bg-panel/60"><span className="code-gutter" /><span className="code-text font-sans text-2xs">{r.count} unchanged lines</span></div>
        ) : (
          <div key={i} className={`code-line ${r.type === 'add' ? 'is-added' : r.type === 'del' ? 'is-removed' : ''}`}>
            <span className="code-gutter tnum">{r.newLine ?? ''}</span>
            <span className="w-4 flex-none text-center text-ink-4">{r.type === 'add' ? '+' : r.type === 'del' ? '−' : ''}</span>
            <span className="code-text">{r.text || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  );
});

function Centered({ children }) {
  return <div className="h-full flex items-center justify-center">{children}</div>;
}

// ── Editor area ─────────────────────────────────────────────────────────
export function EditorArea({ state, calls, actions, overview, graph, inContext }) {
  const tab = state.tabs.find((t) => t.id === state.active);
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-bg">
      <EditorTabs tabs={state.tabs} active={state.active} changes={state.changes} onActivate={actions.activateTab} onClose={actions.closeTab} />
      <div className="flex-1 min-h-0">
        {!tab && overview}
        {tab?.kind === 'file' && <CodeView path={tab.path} entry={state.contents[tab.path]} jump={state.jump} calls={calls} />}
        {tab?.kind === 'diff' && <DiffView path={tab.path} entry={state.contents[tab.path]} />}
        {tab?.kind === 'brain' && (
          <Suspense fallback={<Centered><LoaderCircle size={16} className="animate-spin text-ink-3" /></Centered>}>
            <BrainGraph graph={graph} inContext={inContext} onOpen={actions.openFile} calls={calls} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
