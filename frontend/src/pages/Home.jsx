import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Paperclip, X, FolderInput, FileText, Hammer, Search, LoaderCircle, Settings, CircleAlert } from 'lucide-react';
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

export default function Home({ health, providers, model, onOpen, onSettings }) {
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
    api.listProjects().then((d) => setProjects(d.projects || [])).catch(() => { setProjects([]); setError("Context Agent's engine is not running. Start it with start.bat, then refresh this page."); });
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

  // The model the agent will use, from the settings the customer saved in the app.
  const provider = providers?.providers?.find((p) => p.id === providers.provider);
  const isLocal = provider?.kind === 'local';
  const ollamaUp = !!health?.ollama?.ollama_running;
  const modelOk = !!providers?.ready && (!isLocal || ollamaUp);
  const modelName = providers?.model || '';
  const modelDetail = !providers ? 'Checking…'
    : !providers.ready ? 'Add an API key, or run a model on this computer, to start building.'
      : isLocal && !ollamaUp ? 'Ollama is not running on this computer. Start Ollama, or connect a cloud model.'
        : isLocal ? 'Runs on this computer with Ollama. Nothing leaves your machine.'
          : `Cloud model from ${provider?.name}. Your key stays on this computer.`;
  const [needModel, setNeedModel] = useState(false);

  async function start(e) {
    e?.preventDefault();
    if (!canStart || busy) return;
    if (!modelOk && mode !== 'ingest') { setNeedModel(true); return; }
    setNeedModel(false);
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

  const modeSpec = MODES.find((m) => m.id === mode);

  return (
    <div className="h-full flex flex-col">
      <TitleBar onPalette={() => promptRef.current?.focus()} onHome={() => {}} model={model} />
      <div className="flex-1 overflow-y-auto">
        {/* hero: the start box, full width on the brand colour */}
        <section className="bg-rail px-4 sm:px-8 xl:px-14 pt-10 pb-12">
          <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
            <h1 className="text-[44px] leading-[1.08] font-semibold tracking-[-0.03em] text-rail-ink">What are we building today?</h1>
            <p className="text-[16px] text-rail-ink-2 max-w-[62ch] leading-relaxed pb-1.5">
              Describe it in plain words. Context Agent plans it, writes every file, checks the code and fixes what it finds, on projects of any size.
            </p>
          </div>

          <form onSubmit={start} className="mt-8 rounded-2xl bg-bg shadow-[0_24px_60px_-24px_rgba(0,0,0,.55)] overflow-hidden">
            <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3" role="tablist">
              {MODES.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)}
                  className={`h-10 px-4 rounded-xl flex items-center gap-2 text-[15px] font-medium transition-colors ${mode === id ? 'bg-brass text-brass-ink' : 'text-ink-2 hover:bg-hover hover:text-ink'}`}>
                  <Icon size={16} /> {label}
                </button>
              ))}
              <span className="ml-2 text-[14px] text-ink-3 hidden lg:inline">{modeSpec.hint}</span>
            </div>

            {mode === 'ingest' ? (
              <div className="px-5 py-6">
                <label className="text-[14px] font-medium text-ink-2" htmlFor="path">Folder on this computer</label>
                <input id="path" className="field mt-2 mono text-[16px] h-12" placeholder="D:\projects\my-app" value={path} onChange={(e) => setPath(e.target.value)} autoFocus />
                <p className="mt-2 text-[14px] text-ink-3">Context Agent reads the code into the Project Brain (no model calls), then you can ask for changes.</p>
              </div>
            ) : (
              <textarea ref={promptRef} rows={7} value={prompt} onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) start(e); }}
                placeholder={mode === 'docs' ? 'Optional: what should the documents be analysed for?' : 'For example: a command-line bank with accounts, deposits, withdrawals and transfers, an InsufficientFundsError, and a menu in main.py.'}
                className="block w-full resize-y min-h-[210px] bg-transparent px-5 py-4 text-[17px] leading-[1.65] outline-none" />
            )}

            <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-t border-line bg-panel">
              {mode !== 'ingest' && (
                <>
                  <input ref={fileInput} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
                  {file ? (
                    <span className="inline-flex items-center gap-1.5 h-10 pl-3 pr-1.5 rounded-xl bg-raised border border-line text-[14px] text-ink-2">
                      <Paperclip size={14} className="text-brass" /><span className="max-w-[220px] truncate">{file.name}</span>
                      <button type="button" className="icon-btn" onClick={() => setFile(null)} aria-label="Remove file"><X size={13} /></button>
                    </span>
                  ) : (
                    <button type="button" className="btn btn-ghost h-10 text-[15px]" onClick={() => fileInput.current?.click()}><Paperclip size={15} /> {mode === 'docs' ? 'Add a document' : 'Attach a spec'}</button>
                  )}
                </>
              )}
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <label className="text-[14px] text-ink-3" htmlFor="ws-name">Workspace name</label>
                <input id="ws-name" className="field h-10 py-0 w-[230px] mono text-[14px]" placeholder="my-project" value={name}
                  onChange={(e) => setCustomName(e.target.value.replace(/[^\w\-. ]/g, ''))} />
                <button type="submit" disabled={!canStart || busy} className="btn btn-primary h-10 px-5 text-[15px]">
                  {busy ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowUp size={16} strokeWidth={2.25} />}
                  {mode === 'ingest' ? 'Open and index' : mode === 'docs' ? 'Create' : 'Start'}
                </button>
              </div>
            </div>
          </form>
          {needModel && !modelOk && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-bg px-4 py-3">
              <CircleAlert size={18} className="text-warn flex-none" />
              <span className="text-[15px] text-ink">Connect a model first. Context Agent needs one to plan and write your code.</span>
              <button type="button" className="btn btn-primary h-10 ml-auto text-[15px]" onClick={onSettings}><Settings size={15} /> Connect a model</button>
            </div>
          )}
          {error && <p className="mt-4 flex items-start gap-2 text-[15px] text-rail-accent"><CircleAlert size={16} className="mt-0.5 flex-none" />{error}</p>}
          {mode === 'build' && !error && !needModel &&<p className="mt-4 text-[14px] text-rail-ink-2">Ctrl+Enter to start. A short plan appears first, then the build begins.</p>}
        </section>

        {/* workspaces + model */}
        <div className="px-4 sm:px-8 xl:px-14 py-10 grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_380px] gap-10">
          <section className="min-w-0">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-ink">Your workspaces</h2>
              <span className="text-[14px] text-ink-3 tnum">{projects ? projects.length : ''}</span>
              <div className="relative ml-auto w-56">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-4" />
                <input className="field h-10 py-0 pl-9 text-[14px]" placeholder="Filter workspaces" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
            </div>
            {projects === null ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[118px] rounded-lg bg-panel animate-pulse" />)}</div>
            ) : sorted.length === 0 ? (
              <p className="text-[15px] text-ink-3 leading-relaxed rounded-xl border border-dashed border-line-2 px-5 py-8">{filter ? `No workspace matches “${filter}”.` : 'Nothing here yet. Describe a project above and it will appear here.'}</p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
                {sorted.map((p, i) => <WorkspaceCell key={p.project_id || p.workspace_path || i} p={p} n={wnum.get(p.project_id || p.workspace_path) || i + 1} onOpen={() => openProject(p)} />)}
              </div>
            )}
          </section>

          <aside className="space-y-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-ink">Model</h2>
            <div className="rounded-2xl border border-line bg-panel p-5">
              <div className="flex items-center gap-3">
                <span className={`w-2.5 h-2.5 rounded-full ${modelOk ? 'bg-ok' : 'bg-danger'}`} />
                <span className="text-[16px] font-medium text-ink truncate">{modelName || 'No model connected'}</span>
              </div>
              {provider && modelName && <p className="mt-1 text-[14px] text-ink-2">{provider.name}</p>}
              <p className="mt-1.5 text-[14px] text-ink-3">{modelDetail}</p>
              <button className="btn btn-primary h-10 mt-4 w-full text-[15px]" onClick={onSettings}><Settings size={15} /> {modelOk ? 'Change model' : 'Connect a model'}</button>
            </div>
            {!health && <p className="text-[14px] text-danger-soft px-1">Context Agent's engine is not running. Start it with start.bat, then refresh this page.</p>}
          </aside>
        </div>
      </div>
    </div>
  );
}

function WorkspaceCell({ p, n, onOpen }) {
  const total = p.total_steps || 0;
  const done = p.completed_steps || 0;
  // Each workspace is an index card in the catalog drawer: call number, title, status, progress.
  const tone = ['failed', 'error'].includes(p.status) ? 'text-[#a3241b]' : ['completed', 'fixed'].includes(p.status) ? 'text-[#3d6b2e]' : p.status === 'paused' ? 'text-[#8a5a00]' : 'text-card-ink';
  return (
    <button onClick={onOpen} className="index-card group text-left px-3 pt-3 pb-2.5 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:-translate-y-0.5" title={p.workspace_path}>
      <div className="flex items-center justify-between">
        <span className="mono text-[12px] text-call tnum">W-{String(n).padStart(3, '0')}</span>
        <span className={`text-[12.5px] font-medium ${tone}`}>{statusLabel(p.status)}</span>
      </div>
      <div className="mt-1.5 text-[15px] font-semibold text-card-ink truncate">{p.project_name || 'Untitled'}</div>
      <div className="mt-2.5 flex items-center gap-2">
        <div className="flex-1 h-1 rounded-full bg-card-ink/15 overflow-hidden"><div className="h-full bg-card-ink/70" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} /></div>
        <span className="text-[12.5px] text-card-ink tnum">{total ? `${done}/${total} files` : 'not planned'}</span>
      </div>
      <div className="mt-1.5 text-[12.5px] text-card-soft">{fmtRelative(p.updated_at || p.created_at)}</div>
    </button>
  );
}
