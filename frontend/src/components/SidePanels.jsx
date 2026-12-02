import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, FolderOpen, FileCode2, FileText, File, Check, Circle, LoaderCircle, Ban, RotateCcw, Network, Search as SearchIcon, X } from 'lucide-react';
import { api } from '../services/api';
import { basename, buildTree } from '../lib/util';

const HIDDEN = new Set(['project_state.json', 'plan.txt', 'architecture.md']);

function FileIcon({ path, className }) {
  if (/\.(py|js|jsx|ts|tsx|go|rs|java|c|cpp|cs|rb|php)$/i.test(path)) return <FileCode2 size={14} className={className} />;
  if (/\.(md|txt|rst)$/i.test(path)) return <FileText size={14} className={className} />;
  return <File size={14} className={className} />;
}

function PanelHeader({ title, children }) {
  return (
    <div className="h-11 flex-none flex items-center justify-between px-4 border-b border-line">
      <h2 className="section-title">{title}</h2>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  );
}

// ── Explorer ────────────────────────────────────────────────────────────
export const Explorer = memo(function Explorer({ files, activePath, changes, inContext, calls, onOpen, showAgentFiles }) {
  const visible = useMemo(() => files.filter((f) => showAgentFiles || !HIDDEN.has(f)), [files, showAgentFiles]);
  const tree = useMemo(() => buildTree(visible), [visible]);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const toggle = (p) => setCollapsed((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });

  const renderDir = (node, depth) => (
    <>
      {[...node.dirs.values()].sort((a, b) => a.name.localeCompare(b.name)).map((d) => {
        const open = !collapsed.has(d.path);
        return (
          <div key={d.path}>
            <button className="w-full flex items-center gap-1 h-[28px] pr-2 text-ink-2 hover:bg-hover hover:text-ink" style={{ paddingLeft: 8 + depth * 12 }} onClick={() => toggle(d.path)}>
              {open ? <ChevronDown size={13} className="text-ink-4" /> : <ChevronRight size={13} className="text-ink-4" />}
              {open ? <FolderOpen size={14} className="text-brass/80" /> : <Folder size={14} className="text-brass/80" />}
              <span className="truncate">{d.name}</span>
            </button>
            {open && renderDir(d, depth + 1)}
          </div>
        );
      })}
      {[...node.files].sort((a, b) => basename(a).localeCompare(basename(b))).map((f) => {
        const ch = changes[f];
        const active = f === activePath;
        return (
          <button key={f} onClick={() => onOpen(f)} title={f}
            className={`group w-full flex items-center gap-1.5 h-[28px] pr-2 text-left ${active ? 'bg-hover text-ink' : 'text-ink-2 hover:bg-hover/70 hover:text-ink'}`}
            style={{ paddingLeft: 8 + depth * 12 + 14 }}>
            <FileIcon path={f} className={active ? 'text-brass' : 'text-ink-3'} />
            <span className={`truncate ${ch ? (ch.status === 'A' ? 'text-ok' : 'text-brass-2') : ''}`}>{basename(f)}</span>
            {inContext.has(f) && <span className="w-1.5 h-1.5 rounded-full bg-brass flex-none" title="In the model's context" />}
            <span className="ml-auto flex items-center gap-1.5">
              <span className="mono text-[11.5px] text-ink-3 tnum">{calls.get(f)}</span>
              {ch && <span className={`mono text-[11.5px] font-semibold ${ch.status === 'A' ? 'text-ok' : 'text-brass'}`}>{ch.status}</span>}
            </span>
          </button>
        );
      })}
    </>
  );

  return (
    <div className="h-full flex flex-col">
      <PanelHeader title="Explorer" />
      <div className="flex-1 overflow-y-auto py-1 text-[14px]">
        {visible.length === 0 ? (
          <p className="px-4 py-6 text-xs text-ink-3 leading-relaxed">No files yet. Describe what to build in the agent panel and the files will appear here as they are written.</p>
        ) : renderDir(tree, 0)}
      </div>
    </div>
  );
});

// ── Search ──────────────────────────────────────────────────────────────
export function SearchPanel({ onOpen }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const timer = useRef(0);
  const inputRef = useRef(null);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    clearTimeout(timer.current);
    if (!q.trim()) return undefined;
    timer.current = setTimeout(async () => {
      try { const r = await api.search(q); setErr(''); setRes({ q, ...r }); } catch (e) { setErr(e.message); }
    }, 180);
    return () => clearTimeout(timer.current);
  }, [q]);
  const shown = q.trim() && res && res.q === q ? res : null;
  const grouped = useMemo(() => {
    const g = new Map();
    (shown?.results || []).forEach((r) => { if (!g.has(r.path)) g.set(r.path, []); g.get(r.path).push(r); });
    return [...g.entries()];
  }, [shown]);
  return (
    <div className="h-full flex flex-col">
      <PanelHeader title="Search" />
      <div className="p-2.5 border-b border-line">
        <div className="relative">
          <SearchIcon size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-4" />
          <input ref={inputRef} className="field pl-8 h-8 py-0 text-sm" placeholder="Search in workspace" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button className="absolute right-1.5 top-1/2 -translate-y-1/2 icon-btn w-6 h-6" onClick={() => setQ('')} aria-label="Clear"><X size={12} /></button>}
        </div>
        {shown && <p className="mt-1.5 text-2xs text-ink-3 tnum">{shown.results.length}{shown.truncated ? '+' : ''} results in {grouped.length} files</p>}
        {err && <p className="mt-1.5 text-2xs text-danger">{err}</p>}
      </div>
      <div className="flex-1 overflow-y-auto py-1 text-[13.5px]">
        {grouped.map(([path, hits]) => (
          <div key={path} className="mb-1">
            <div className="px-3 h-6 flex items-center gap-1.5 text-ink-2"><FileIcon path={path} className="text-ink-3" /><span className="truncate font-medium">{basename(path)}</span><span className="text-ink-4 truncate text-2xs">{path}</span></div>
            {hits.map((h) => (
              <button key={h.line} onClick={() => onOpen(path, h.line)} className="w-full text-left pl-8 pr-3 h-6 flex items-center gap-2 hover:bg-hover">
                <span className="mono text-[12px] text-ink-4 w-8 text-right tnum">{h.line}</span>
                <span className="mono truncate text-ink-3">
                  {h.text.slice(Math.max(0, h.start - 20), h.start)}<mark className="bg-brass-tint text-brass-2 rounded-sm">{h.text.slice(h.start, h.end)}</mark>{h.text.slice(h.end, h.end + 80)}
                </span>
              </button>
            ))}
          </div>
        ))}
        {shown && !grouped.length && <p className="px-4 py-6 text-xs text-ink-3">No matches for “{q}”.</p>}
      </div>
    </div>
  );
}

// ── Changes ─────────────────────────────────────────────────────────────
export const ChangesPanel = memo(function ChangesPanel({ changes, calls, onOpenDiff }) {
  const list = Object.entries(changes);
  const totals = list.reduce((t, [, c]) => ({ a: t.a + c.added, r: t.r + c.removed }), { a: 0, r: 0 });
  return (
    <div className="h-full flex flex-col">
      <PanelHeader title="Changes" />
      {list.length > 0 && (
        <div className="px-3 py-2 border-b border-line text-2xs text-ink-3 flex gap-3 tnum">
          <span>{list.length} {list.length === 1 ? 'file' : 'files'} this session</span>
          <span className="text-ok">+{totals.a}</span><span className="text-danger">−{totals.r}</span>
        </div>
      )}
      <div className="flex-1 overflow-y-auto py-1 text-[14px]">
        {list.length === 0 ? (
          <p className="px-4 py-6 text-xs text-ink-3 leading-relaxed">Every file the agent creates or edits in this session shows up here with its line counts. Click one to see exactly what changed.</p>
        ) : list.map(([path, c]) => (
          <button key={path} onClick={() => onOpenDiff(path)} className="w-full flex items-center gap-2 px-3 h-7 hover:bg-hover text-left" title={path}>
            <span className={`mono text-[11.5px] font-semibold w-3 ${c.status === 'A' ? 'text-ok' : c.status === 'D' ? 'text-danger' : 'text-brass'}`}>{c.status}</span>
            <span className="truncate text-ink-2">{basename(path)}</span>
            <span className="mono text-[11.5px] text-ink-3 tnum">{calls.get(path)}</span>
            <span className="ml-auto mono text-[12px] tnum"><span className="text-ok">+{c.added}</span> <span className="text-danger">−{c.removed}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
});

// ── Plan ────────────────────────────────────────────────────────────────
export function StepMark({ status }) {
  if (status === 'completed') return <span className="w-4 h-4 rounded-full bg-ok/90 text-bg flex items-center justify-center flex-none"><Check size={11} strokeWidth={3} /></span>;
  if (status === 'in_progress') return <span className="w-4 h-4 rounded-full bg-brass flex items-center justify-center flex-none"><LoaderCircle size={11} className="animate-spin text-brass-ink" /></span>;
  if (status === 'failed') return <span className="w-4 h-4 rounded-full bg-danger flex items-center justify-center flex-none text-bg"><X size={11} strokeWidth={3} /></span>;
  if (status === 'skipped') return <span className="w-4 h-4 rounded-full border border-line-2 flex items-center justify-center flex-none text-ink-4"><Ban size={10} /></span>;
  return <Circle size={16} className="text-line-2 flex-none" strokeWidth={1.5} />;
}

export const PlanPanel = memo(function PlanPanel({ steps, planText, status, calls, onOpen, onApprove, onRetry }) {
  const done = steps.filter((s) => s.status === 'completed').length;
  const approach = useMemo(() => {
    const m = (planText || '').match(/##\s*Approach\s*\n([\s\S]*?)(\n##|$)/i);
    return m ? m[1].trim().split('\n').map((l) => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean) : [];
  }, [planText]);
  return (
    <div className="h-full flex flex-col">
      <PanelHeader title="Plan" />
      <div className="flex-1 overflow-y-auto">
        {steps.length === 0 ? (
          <p className="px-4 py-6 text-xs text-ink-3 leading-relaxed">No plan yet. Send a request in the agent panel: the agent first proposes a short plan for you to approve.</p>
        ) : (
          <>
            <div className="px-3 pt-3 pb-2">
              <div className="flex items-center justify-between text-2xs text-ink-3 mb-1.5 tnum"><span>{done} of {steps.length} files</span><span>{Math.round((done / steps.length) * 100)}%</span></div>
              <div className="h-1 rounded-full bg-raised overflow-hidden"><div className="h-full bg-brass transition-[width] duration-500" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
            </div>
            {approach.length > 0 && (
              <ul className="px-3 pb-2 space-y-1">
                {approach.map((a) => <li key={a} className="text-xs text-ink-2 leading-snug flex gap-2"><span className="text-brass mt-[3px]">·</span>{a}</li>)}
              </ul>
            )}
            <ol className="py-1">
              {steps.map((s) => (
                <li key={s.step_number} className="group flex items-start gap-2.5 px-3 py-1.5 hover:bg-hover">
                  <span className="mt-0.5"><StepMark status={s.status} /></span>
                  <button className="flex-1 min-w-0 text-left" onClick={() => s.file_path && onOpen(s.file_path)}>
                    <div className={`flex items-center gap-2 text-[14px] ${s.status === 'skipped' ? 'line-through text-ink-4' : 'text-ink'}`}>
                      <span className="truncate">{s.file_path || s.title}</span>
                      <span className="mono text-[11.5px] text-ink-3 tnum">{s.file_path ? calls.get(s.file_path) : ''}</span>
                    </div>
                    {s.description && s.description !== s.file_path && <div className="text-2xs text-ink-3 leading-snug line-clamp-2">{s.description}</div>}
                  </button>
                  {s.status === 'completed' && (
                    <button className="icon-btn w-6 h-6 opacity-0 group-hover:opacity-100" title="Redo from this step" onClick={() => onRetry(s.step_number)}><RotateCcw size={12} /></button>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      {status === 'plan_review' && (
        <div className="p-3 border-t border-line">
          <button className="btn btn-primary w-full h-8" onClick={onApprove}>Approve and build</button>
        </div>
      )}
    </div>
  );
});

// ── Brain (side) ────────────────────────────────────────────────────────
export function BrainSide({ graph, onOpenGraph, onOpen }) {
  const [q, setQ] = useState('');
  const symbols = useMemo(() => {
    const all = [];
    (graph?.nodes || []).forEach((n) => n.symbols.forEach((s) => all.push({ ...s, path: n.id })));
    const needle = q.trim().toLowerCase();
    return needle ? all.filter((s) => s.name.toLowerCase().includes(needle)).slice(0, 100) : all.slice(0, 100);
  }, [graph, q]);
  return (
    <div className="h-full flex flex-col">
      <PanelHeader title="Project Brain" />
      <div className="p-3 border-b border-line space-y-2.5">
        <p className="text-[14px] text-ink-2 tnum">
          {graph ? (
            <>
              <span className="text-ink font-medium">{graph.stats?.files ?? 0}</span> files · <span className="text-ink font-medium">{graph.stats?.symbols ?? 0}</span> classes and functions · <span className="text-ink font-medium">{graph.stats?.imports ?? 0}</span> imports between files
            </>
          ) : 'Reading the project…'}
        </p>
        <p className="text-2xs text-ink-3 leading-snug">
          {graph?.neo4j ? 'Neo4j knowledge graph is online. ' : 'Neo4j is offline — showing the AST index. '}
          Built from real imports and definitions, no model calls.
        </p>
        <button className="btn w-full" onClick={onOpenGraph}><Network size={13} /> Open graph</button>
        <input className="field h-8 py-0 text-sm" placeholder="Find a class or function" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex-1 overflow-y-auto py-1 text-[13.5px]">
        {symbols.map((s) => (
          <button key={`${s.path}:${s.name}`} onClick={() => onOpen(s.path)} className="w-full text-left flex items-center gap-2 px-3 h-6 hover:bg-hover">
            <span className={`mono text-[11.5px] w-9 ${s.kind === 'class' ? 'text-info' : 'text-brass'}`}>{s.kind === 'class' ? 'class' : 'def'}</span>
            <span className="mono truncate text-ink-2">{s.name}</span>
            <span className="ml-auto text-2xs text-ink-4 truncate">{basename(s.path)}</span>
          </button>
        ))}
        {graph && !symbols.length && <p className="px-4 py-4 text-xs text-ink-3">No symbols found.</p>}
      </div>
    </div>
  );
}
