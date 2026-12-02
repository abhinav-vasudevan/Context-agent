import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Paperclip, X, FolderInput, FileText, Hammer, Search, LoaderCircle, Settings, CircleAlert, Check, Circle } from 'lucide-react';
import { api } from '../services/api';
import { TitleBar } from '../components/Shell';
import { statusLabel } from '../lib/status';
import { fmtRelative } from '../lib/util';

const MODES = [
  { id: 'build', label: 'Build', icon: Hammer, hint: 'Describe a program or attach a spec. The agent plans it, writes it and checks it.' },
  { id: 'ingest', label: 'Open a codebase', icon: FolderInput, hint: 'Point at an existing folder. Context Agent indexes it into the Project Brain — no model calls — so you can change it.' },
  { id: 'docs', label: 'Documents', icon: FileText, hint: 'Ask questions across PDFs, text and markdown. Large documents are read in chunks, so nothing is cut off.' },
];

function slugify(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim().split(/\s+/).filter((w) => !['a', 'an', 'the', 'with', 'and', 'for', 'to', 'of', 'build', 'create', 'make', 'me'].includes(w)).slice(0, 4).join('-').slice(0, 40);
}

export default function Home({ health, onOpen, onSettings }) {
  const [mode, setMode] = useState('build');
  const [prompt, setPrompt] = useState('');
  const [customName, setCustomName] = useState(null); // null = follow the prompt
  const [path, setPath] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState(null);
  const [filter, setFilter] = useState('');
  const fileInput = useRef(null);
  const promptRef = useRef(null);

  useEffect(() => {
    api.listProjects().then((d) => setProjects(d.projects || [])).catch(() => { setProjects([]); setError('Cannot reach the backend at 127.0.0.1:8088. Start it with `python main.py`.'); });
    promptRef.current?.focus();
  }, []);
  const autoName = slugify(prompt) || (path ? path.replace(/\\/g, '/').split('/').filter(Boolean).pop() || '' : '');
  const name = customName ?? autoName;

  const sorted = useMemo(() => {
    const list = [...(projects || [])].sort((a, b) => new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0));
    const f = filter.trim().toLowerCase();
    return f ? list.filter((p) => (p.project_name || '').toLowerCase().includes(f)) : list;
  }, [projects, filter]);
  // W-numbers belong to the workspace: assigned by creation order, unaffected by filter or recency
  const wnum = useMemo(() => {
    const byAge = [...(projects || [])].sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0) || (a.project_name || '').localeCompare(b.project_name || ''));
    return new Map(byAge.map((p, i) => [p.project_id || p.workspace_path, i + 1]));
  }, [projects]);

  const canStart = mode === 'ingest' ? name.trim() && path.trim() : mode === 'docs' ? name.trim() : (prompt.trim() || file) && name.trim();

  async function start(e) {
    e?.preventDefault();
    if (!canStart || busy) return;
    setBusy(true); setError('');
    try {
      if (mode === 'ingest') {
        const d = await api.ingestCodebase(name.trim(), path.trim());
        onOpen(d.project, { autoPlan: false });
      } else {
        const d = await api.createProject(name.trim(), prompt.trim(), mode, file);
        onOpen(d.project, { autoPlan: mode === 'build' && !file && !!prompt.trim() });
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function openProject(p) {
    setError('');
    try {
      const d = await api.loadProject(p.workspace_path);
      onOpen(d.project, { autoPlan: false });
    } catch (err) { setError(err.message); }
  }

  const ollama = health?.ollama;
  const modeSpec = MODES.find((m) => m.id === mode);

  return (
    <div className="h-full flex flex-col">
      <TitleBar onPalette={() => promptRef.current?.focus()} onHome={() => {}} model={ollama?.model_name ? `${ollama.llm_provider || 'ollama'} · ${ollama.model_name}` : null} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-8 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-10">
          {/* start */}
          <section>
            <h1 className="text-[30px] leading-[1.15] font-semibold tracking-[-0.025em] text-ink">What are we working on?</h1>
            <p className="mt-2 text-[13.5px] text-ink-3 max-w-[60ch] leading-relaxed">
              Context Agent plans, writes and checks code with any model. Small projects fit in one view; large codebases are indexed into the Project Brain so the agent pulls in only the files it needs.
            </p>

            <form onSubmit={start} className="mt-7 rounded-2xl border border-line-2 bg-panel overflow-hidden">
              <div className="flex items-center gap-1 px-2 pt-2" role="tablist">
                {MODES.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)}
                    className={`h-8 px-3 rounded-lg flex items-center gap-1.5 text-[12.5px] transition-colors ${mode === id ? 'bg-hover text-ink' : 'text-ink-3 hover:text-ink-2'}`}>
                    <Icon size={14} className={mode === id ? 'text-brass' : ''} /> {label}
                  </button>
                ))}
              </div>
              <p className="px-4 pt-2 text-2xs text-ink-3">{modeSpec.hint}</p>

              {mode === 'ingest' ? (
                <div className="px-4 py-3">
                  <label className="text-2xs text-ink-3" htmlFor="path">Folder on this machine</label>
                  <input id="path" className="field mt-1 mono text-[12.5px]" placeholder="D:\projects\my-app" value={path} onChange={(e) => setPath(e.target.value)} autoFocus />
                </div>
              ) : (
                <textarea ref={promptRef} rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) start(e); }}
                  placeholder={mode === 'docs' ? 'Optional: what should the documents be analysed for?' : 'A command-line bank with accounts, transfers and an InsufficientFundsError, plus a menu in main.py…'}
                  className="block w-full resize-none bg-transparent px-4 py-3 text-[14px] leading-[1.6] outline-none" />
              )}

              <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-t border-line bg-raised/40">
                {mode !== 'ingest' && (
                  <>
                    <input ref={fileInput} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    {file ? (
                      <span className="inline-flex items-center gap-1 h-7 pl-2 pr-1 rounded-md bg-raised border border-line text-xs text-ink-2">
                        <Paperclip size={12} className="text-brass" /><span className="max-w-[160px] truncate">{file.name}</span>
                        <button type="button" className="icon-btn w-5 h-5" onClick={() => setFile(null)} aria-label="Remove file"><X size={11} /></button>
                      </span>
                    ) : (
                      <button type="button" className="btn btn-ghost h-7" onClick={() => fileInput.current?.click()}><Paperclip size={13} /> {mode === 'docs' ? 'Add a document' : 'Attach a spec'}</button>
                    )}
                  </>
                )}
                <div className="flex items-center gap-1.5 ml-auto">
                  <label className="text-2xs text-ink-3" htmlFor="ws-name">Workspace</label>
                  <input id="ws-name" className="field h-7 py-0 w-[190px] mono text-xs" placeholder="workspace-name" value={name}
                    onChange={(e) => setCustomName(e.target.value.replace(/[^\w\-. ]/g, ''))} />
                  <button type="submit" disabled={!canStart || busy} className="btn btn-primary h-7">
                    {busy ? <LoaderCircle size={13} className="animate-spin" /> : <ArrowUp size={14} strokeWidth={2.25} />}
                    {mode === 'ingest' ? 'Open and index' : mode === 'docs' ? 'Create' : 'Plan it'}
                  </button>
                </div>
              </div>
            </form>
            {error && <p className="mt-3 flex items-start gap-2 text-xs text-[#e3a49d]"><CircleAlert size={14} className="mt-px flex-none" />{error}</p>}
            {mode === 'build' && <p className="mt-3 text-2xs text-ink-4">Ctrl+Enter to start. You review the plan before any file is written.</p>}

            {/* model + services */}
            <div className="mt-10 rounded-xl border border-line divide-y divide-line">
              <ServiceRow ok={ollama?.ollama_running} label="Model" value={ollama?.model_name ? `${ollama.model_name}` : 'Not connected'} detail={ollama?.llm_provider === 'ollama' ? 'Local, through Ollama' : ollama?.llm_provider} error={ollama?.error} action={<button className="btn btn-ghost h-7" onClick={onSettings}><Settings size={13} /> Change</button>} />
              <ServiceRow ok={health ? true : null} label="Backend" value={health ? 'Running on 127.0.0.1:8088' : 'Checking…'} />
            </div>
          </section>

          {/* workspaces */}
          <section className="min-w-0">
            <div className="flex items-center gap-3 mb-3">
              <h2 className="text-[14px] font-semibold text-ink">Workspaces</h2>
              <span className="text-2xs text-ink-4 tnum">{projects ? projects.length : ''}</span>
              <div className="relative ml-auto w-44">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-4" />
                <input className="field h-7 py-0 pl-7 text-xs" placeholder="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
            </div>
            {projects === null ? (
              <div className="grid grid-cols-2 gap-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[92px] rounded-lg border border-line bg-panel/60 animate-pulse" />)}</div>
            ) : sorted.length === 0 ? (
              <p className="text-xs text-ink-3 leading-relaxed rounded-xl border border-dashed border-line-2 px-4 py-6">{filter ? `No workspace matches “${filter}”.` : 'Your workspaces will be listed here, newest first.'}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {sorted.map((p, i) => <WorkspaceCell key={p.project_id || p.workspace_path || i} p={p} n={wnum.get(p.project_id || p.workspace_path) || i + 1} onOpen={() => openProject(p)} />)}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function ServiceRow({ ok, label, value, detail, error, action }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      {ok == null ? <Circle size={14} className="text-ink-4" /> : ok ? <Check size={14} className="text-ok" /> : <CircleAlert size={14} className="text-danger" />}
      <span className="w-16 text-2xs text-ink-3">{label}</span>
      <span className="text-[12.5px] text-ink mono truncate">{value}</span>
      {detail && <span className="hidden sm:inline text-2xs text-ink-4 truncate">{detail}</span>}
      {error && !ok && <span className="text-2xs text-danger truncate" title={error}>{error}</span>}
      <span className="ml-auto">{action}</span>
    </div>
  );
}

function WorkspaceCell({ p, n, onOpen }) {
  const total = p.total_steps || 0;
  const done = p.completed_steps || 0;
  // Each workspace is an index card in the catalog drawer: call number, title, status, progress.
  const tone = ['failed', 'error'].includes(p.status) ? 'text-[#a3241b]' : ['completed', 'fixed'].includes(p.status) ? 'text-[#3d6b2e]' : p.status === 'paused' ? 'text-[#8a5a00]' : 'text-[#4f4234]';
  return (
    <button onClick={onOpen} className="index-card group text-left px-3 pt-3 pb-2.5 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:-translate-y-0.5" title={p.workspace_path}>
      <div className="flex items-center justify-between">
        <span className="mono text-[10.5px] text-call tnum">W-{String(n).padStart(3, '0')}</span>
        <span className={`text-[11px] font-medium ${tone}`}>{statusLabel(p.status)}</span>
      </div>
      <div className="mt-1.5 text-[13.5px] font-semibold text-card-ink truncate">{p.project_name || 'Untitled'}</div>
      <div className="mt-2.5 flex items-center gap-2">
        <div className="flex-1 h-1 rounded-full bg-card-ink/15 overflow-hidden"><div className="h-full bg-card-ink/70" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} /></div>
        <span className="text-[11px] text-[#4f4234] tnum">{total ? `${done}/${total} files` : 'not planned'}</span>
      </div>
      <div className="mt-1.5 text-[11px] text-[#5c4e3f]">{fmtRelative(p.updated_at || p.created_at)}</div>
    </button>
  );
}
