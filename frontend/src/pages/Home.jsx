import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, ArrowUpRight, CircleAlert, FileText, FolderInput, Hammer, LoaderCircle, Paperclip, Search, Settings, X } from 'lucide-react';
import { api } from '../services/api';
import { ThemeToggle, Wordmark } from '../components/Shell';
import PlanFlat from '../components/landing/PlanFlat';
import { C } from '../components/landing/plan';
import { useMediaQuery } from '../hooks/useLayout';
import { scrollToEl, useLenis } from '../lib/lenis';
import { statusLabel } from '../lib/status';
import { fmtRelative } from '../lib/util';

const PlanScene = lazy(() => import('../components/landing/PlanScene'));
const EASE = [0.16, 1, 0.3, 1];

const CHAPTERS = [
  {
    title: 'More code than a model can read.',
    body: 'A model reads a fixed window of text at a time: 16,384 tokens on the default local setup, roughly 1,500 lines of code. A real codebase is many times that, so Context Agent never tries to squeeze it all in.',
    sheet: 'The context window', note: 'The violet window is how much one model call can read.',
  },
  {
    title: 'Mapped from the code itself.',
    body: 'The Project Brain reads every file’s syntax tree, with no model calls: its classes, its functions and the real imports between files. All of it is kept in a graph that any step can ask.',
    sheet: 'Imports from the syntax tree', note: 'Drawn from the code by the Project Brain. No model calls.',
  },
  {
    title: 'Each step reads only what it needs.',
    body: 'To write one file, the agent pulls in the files linked to it and reads them in full. Everything else stays in the Brain until a later step needs it.',
    sheet: 'Detail: one step', note: 'The file being written and the files linked to it, at full scale.',
  },
  {
    title: 'Written, run and checked.',
    body: 'After every change, Context Agent checks the syntax, runs Ruff and Pyright, and starts the program. Any problem goes straight back to the model, which fixes it before moving on.',
    sheet: 'Checks', note: 'Lime has passed. One file failed a check, went back and passed.',
  },
  {
    title: 'Small project? It reads everything.',
    body: 'When the whole project fits in the window, nothing is split or summarised. The model sees every file at once, like any other coding agent.',
    sheet: 'A small project', note: 'It fits, so the window covers every file.',
  },
];
const HERO_SHEET = { sheet: 'Plan of a codebase', note: 'Every block is a file, grouped by folder. Height is length.' };

const MODES = [
  { id: 'build', label: 'Build a project', icon: Hammer, placeholder: 'For example: a command-line bank with accounts, deposits, withdrawals and transfers, an InsufficientFundsError, and a menu in main.py.' },
  { id: 'ingest', label: 'Open a codebase', icon: FolderInput },
  { id: 'docs', label: 'Ask about documents', icon: FileText, placeholder: 'Optional: what should the documents be read for? Attach a PDF, text or Markdown file below.' },
];

function slugify(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim().split(/\s+/).filter((w) => !['a', 'an', 'the', 'with', 'and', 'for', 'to', 'of', 'build', 'create', 'make', 'me'].includes(w)).slice(0, 4).join('-').slice(0, 40);
}

/* ---------- model status, shared by the nav, hero and composer ---------- */
function useModel(providers, health) {
  const provider = providers?.providers?.find((p) => p.id === providers.provider);
  const isLocal = provider?.kind === 'local';
  const ollamaUp = !!health?.ollama?.ollama_running;
  const ok = !!providers?.ready && (!isLocal || ollamaUp);
  return {
    ok, provider, name: providers?.model || '',
    problem: !providers ? null : !providers.ready ? 'No model connected yet.' : isLocal && !ollamaUp ? 'Ollama is not running on this computer.' : null,
  };
}

function ModelLine({ m, onSettings, className = '' }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] ${className}`}>
      <span className={`swatch ${m.ok ? 'text-ok' : 'text-danger'}`} />
      {m.ok ? (
        <span className="text-ink-2">Using <span className="mono text-[13px] text-ink">{m.name}</span> from {m.provider?.name}.</span>
      ) : (
        <span className="text-ink-2">{m.problem || 'Checking the model…'}</span>
      )}
      <button type="button" onClick={onSettings} className="text-violet font-medium hover:underline underline-offset-[0.22em]">
        {m.ok ? 'Change' : 'Connect a model'}
      </button>
    </p>
  );
}

/* ---------- top navigation ---------- */
function TopNav({ m, onSettings, onStart, onWorkspaces }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`fixed top-0 inset-x-0 z-40 border-b transition-[background-color,border-color] duration-300 ${scrolled ? 'bg-paper/90 backdrop-blur-md border-line' : 'border-transparent'}`}>
      <div className="mx-auto max-w-[1440px] h-16 px-4 sm:px-8 flex items-center gap-2">
        <a href="#/" className="no-underline mr-auto" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Wordmark /></a>
        <button type="button" onClick={onSettings} className="hidden md:inline-flex items-center gap-2 h-9 px-3 rounded-[5px] text-[13.5px] text-ink-2 hover:bg-ink/5 hover:text-ink" title="Model settings">
          <span className={`swatch ${m.ok ? 'text-ok' : 'text-danger'}`} />
          <span className="max-w-[220px] truncate">{m.ok ? m.name : 'Connect a model'}</span>
        </button>
        <button type="button" onClick={onWorkspaces} className="btn btn-ghost h-9 hidden sm:inline-flex">Workspaces</button>
        <button type="button" onClick={onSettings} className="icon-btn" aria-label="Settings" title="Settings"><Settings size={17} /></button>
        <button type="button" onClick={onStart} className="btn btn-ink h-9 ml-1">Start a project</button>
      </div>
    </header>
  );
}

/* ---------- the story ---------- */
function HeroCopy({ m, onStart, onIngest, onSettings }) {
  return (
    <div>
      <h1 className="font-display text-[clamp(2.5rem,4.9vw,4.4rem)] leading-[0.96] text-ink">
        <span className="block">Big projects.</span>
        <span className="block">Exact context.</span>
        <span className="block">Working code.</span>
      </h1>
      <p className="mt-7 text-[clamp(1.02rem,1.2vw,1.15rem)] leading-relaxed text-ink-2 max-w-[48ch]">
        Describe what you want built. Context Agent plans it, writes every file, runs it and fixes what breaks.
        The whole project lives in its Project Brain, so the model only ever reads the part each step needs.
      </p>
      <div className="mt-9 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onStart} className="btn btn-primary h-12 px-5 text-[15px]">Start a project <ArrowRight size={17} /></button>
        <button type="button" onClick={onIngest} className="btn h-12 px-5 text-[15px]">Open a codebase</button>
      </div>
      <ModelLine m={m} onSettings={onSettings} className="mt-8" />
    </div>
  );
}

function ChapterCopy({ chapter }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, filter: 'blur(5px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -14, filter: 'blur(5px)' }}
      transition={{ duration: 0.45, ease: EASE }}
    >
      <h2 className="font-display text-[clamp(2.3rem,4.1vw,4.1rem)] leading-[0.98] text-ink">{chapter.title}</h2>
      <p className="mt-6 text-[clamp(1.02rem,1.2vw,1.13rem)] leading-relaxed text-ink-2 max-w-[46ch]">{chapter.body}</p>
    </motion.div>
  );
}

/** The drawing's title block, bottom right of the plan: sheet number, title, note. */
function TitleBlock({ step }) {
  const s = step < 0 ? HERO_SHEET : CHAPTERS[step];
  return (
    <div className="absolute right-[max(2rem,calc((100vw-1440px)/2+2rem))] bottom-8 w-[340px] border border-ink/70 bg-bg/95 rounded-[3px] grid grid-cols-[84px_1fr] text-ink shadow-[var(--shadow-sheet)]">
      <div className="border-r border-ink/70 px-3 py-2.5 flex flex-col justify-between">
        <span className="text-[11.5px] text-ink-3">Sheet</span>
        <span className="mono text-[22px] leading-none font-medium tnum">{String(step + 1).padStart(2, '0')}<span className="text-ink-4 text-[13px]">/05</span></span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} className="px-3.5 py-2.5 min-h-[76px]"
          initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.22, ease: EASE }}>
          <p className="text-[14px] font-semibold leading-snug">{s.sheet}</p>
          <p className="mt-1 text-[12.5px] leading-snug text-ink-3">{s.note}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Progress as an architect's scale bar: one segment per chapter. */
function ScaleBar({ step }) {
  return (
    <div className="absolute left-[max(2rem,calc((100vw-1440px)/2+2rem))] bottom-10 z-10 flex items-end gap-4" aria-hidden="true">
      <div className="flex border border-ink/70 rounded-[2px] overflow-hidden">
        {CHAPTERS.map((c, i) => (
          <span key={c.title} className="block w-8 h-[7px] border-r border-ink/70 last:border-r-0 transition-colors duration-500"
            style={{ background: i <= step ? 'rgb(var(--c-text))' : i % 2 ? 'rgb(var(--c-text) / .08)' : 'transparent' }} />
        ))}
      </div>
    </div>
  );
}

function PinnedStory(props) {
  const track = useRef(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 28, mass: 0.4 });
  const [step, setStep] = useState(-1);
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const next = v < C(0) ? -1 : Math.min(CHAPTERS.length - 1, Math.floor((v - C(0)) / 0.18));
    setStep((s) => (s === next ? s : next));
  });

  return (
    <section ref={track} className="relative" style={{ height: '620vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden drafting-grid">
        <div className="absolute inset-0 grid grid-cols-12">
          <div className="col-span-7 col-start-6 relative">
            <div className="absolute inset-0 [mask-image:linear-gradient(to_right,transparent,black_14%)]">
            <Suspense fallback={<PlanFlat className="absolute inset-0 m-auto w-[70%] h-[70%]" />}>
              <PlanScene progress={progress} />
            </Suspense>
            </div>
            <TitleBlock step={step} />
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-[1440px] h-full px-8 grid grid-cols-12 items-center pointer-events-none">
          <div className="col-span-6 xl:col-span-5 pointer-events-auto">
            <AnimatePresence mode="wait">
              {step < 0 ? (
                <motion.div key="hero" exit={{ opacity: 0, y: -14, filter: 'blur(5px)' }} transition={{ duration: 0.38, ease: EASE }}>
                  <HeroCopy {...props} />
                </motion.div>
              ) : (
                <ChapterCopy key={step} chapter={CHAPTERS[step]} />
              )}
            </AnimatePresence>
          </div>
        </div>

        <ScaleBar step={step} />
        <AnimatePresence>
          {step < 0 && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
              className="absolute left-[max(2rem,calc((100vw-1440px)/2+2rem))] bottom-[62px] z-10 flex items-center gap-3 text-[13px] text-ink-3">
              Scroll to see how it works <span className="block w-8 h-px bg-ink/50 nudge" />
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function StackedStory(props) {
  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 pt-28 pb-16">
      <HeroCopy {...props} />
      <PlanFlat className="mt-12 w-full max-w-[560px] mx-auto h-auto" />
      <div className="mt-16 flex flex-col gap-14">
        {CHAPTERS.map((c) => (
          <div key={c.title}>
            <h2 className="font-display text-[2.1rem] leading-[1] text-ink">{c.title}</h2>
            <p className="mt-4 text-[1.02rem] leading-relaxed text-ink-2 max-w-[62ch]">{c.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Reveal({ children, className, delay = 0 }) {
  return (
    <motion.div className={className}
      initial={{ opacity: 0, y: 26, clipPath: 'inset(0 0 16% 0)' }}
      whileInView={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.8, ease: EASE, delay }}>
      {children}
    </motion.div>
  );
}

/* ---------- workspaces ---------- */
function WorkspaceRow({ p, onOpen }) {
  const total = p.total_steps || 0;
  const done = p.completed_steps || 0;
  const tone = ['failed', 'error'].includes(p.status) ? 'text-danger' : ['completed', 'fixed'].includes(p.status) ? 'text-ok' : p.status === 'paused' ? 'text-warn' : 'text-ink-3';
  return (
    <li>
      <button type="button" onClick={onOpen} title={p.workspace_path}
        className="group w-full grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,2.4fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_28px] items-center gap-x-6 gap-y-1 px-4 py-4 text-left border-b border-line hover:bg-bg transition-colors">
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold text-ink truncate">{p.project_name || 'Untitled'}</span>
          <span className="block mono text-[12px] text-ink-4 truncate mt-0.5">{p.workspace_path}</span>
        </span>
        <span className="hidden md:flex items-center gap-3">
          <span className="relative flex-1 h-[6px] border-y border-line bg-paper-2 max-w-[160px]">
            <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
          </span>
          <span className="text-[13.5px] text-ink-2 tnum whitespace-nowrap">{total ? `${done} of ${total} files` : 'Not planned'}</span>
        </span>
        <span className={`hidden md:inline-flex items-center gap-2 text-[14px] font-medium ${tone}`}><span className="swatch" />{statusLabel(p.status)}</span>
        <span className="text-[13.5px] text-ink-3 md:text-left text-right">{fmtRelative(p.updated_at || p.created_at)}</span>
        <ArrowRight size={17} className="hidden md:block text-ink-4 group-hover:text-ink group-hover:translate-x-0.5 transition-transform" />
      </button>
    </li>
  );
}

export default function Home({ health, providers, onOpen, onSettings }) {
  const wide = useMediaQuery('(min-width: 1024px)');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const lenis = useLenis(!reduced);
  const m = useModel(providers, health);

  const [mode, setMode] = useState('build');
  const [prompt, setPrompt] = useState('');
  const [customName, setCustomName] = useState(null);
  const [path, setPath] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needModel, setNeedModel] = useState(false);
  const [projects, setProjects] = useState(null);
  const [filter, setFilter] = useState('');
  const fileInput = useRef(null);
  const promptRef = useRef(null);
  const pathRef = useRef(null);
  const startRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    api.listProjects().then((d) => setProjects(d.projects || [])).catch(() => { setProjects([]); setError("Context Agent's engine is not running. Start it with start.bat, then refresh this page."); });
  }, []);

  const autoName = slugify(prompt) || (path ? path.replace(/\\/g, '/').split('/').filter(Boolean).pop() || '' : '');
  const name = customName ?? autoName;
  const sorted = useMemo(() => {
    const list = [...(projects || [])].sort((a, b) => new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0));
    const f = filter.trim().toLowerCase();
    return f ? list.filter((p) => (p.project_name || '').toLowerCase().includes(f)) : list;
  }, [projects, filter]);
  const canStart = mode === 'ingest' ? name.trim() && path.trim() : mode === 'docs' ? name.trim() : (prompt.trim() || file) && name.trim();

  const goStart = (nextMode) => {
    if (nextMode) setMode(nextMode);
    scrollToEl(lenis, startRef.current);
    setTimeout(() => ((nextMode === 'ingest' ? pathRef : promptRef).current)?.focus({ preventScroll: true }), 900);
  };

  async function start(e) {
    e?.preventDefault();
    if (!canStart || busy) return;
    if (!m.ok && mode !== 'ingest') { setNeedModel(true); return; }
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
    } catch (err) { setError(err.message); setBusy(false); }
  }

  async function openProject(p) {
    setError('');
    try {
      const d = await api.loadProject(p.workspace_path);
      onOpen(d.project, { autoPlan: false });
    } catch (err) { setError(err.message); }
  }

  const story = { m, onSettings, onStart: () => goStart('build'), onIngest: () => goStart('ingest') };
  const modeSpec = MODES.find((x) => x.id === mode);

  return (
    <div className="relative min-h-full bg-paper text-ink">
      <TopNav m={m} onSettings={onSettings} onStart={() => goStart('build')} onWorkspaces={() => scrollToEl(lenis, listRef.current)} />
      <main>
        {wide ? <PinnedStory {...story} /> : <StackedStory {...story} />}

        {/* the start box */}
        <section ref={startRef} id="start" className="border-t border-line">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-24 sm:py-32 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
            <Reveal className="lg:col-span-4">
              <h2 className="font-display text-[clamp(2.1rem,3.4vw,3.3rem)] leading-[1] text-ink">What should we build?</h2>
              <p className="mt-5 text-[1.05rem] leading-relaxed text-ink-2 max-w-[44ch]">
                Describe it in plain words, or attach a spec. A short plan comes first, then every file is written, run and checked.
              </p>
              <ModelLine m={m} onSettings={onSettings} className="mt-7" />
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-8">
              <form onSubmit={start} className="sheet overflow-hidden">
                <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-line">
                  <div role="tablist" aria-label="What to do" className="inline-flex flex-wrap gap-1 p-1 rounded-[6px] bg-paper border border-line">
                    {MODES.map(({ id, label, icon: Icon }) => (
                      <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)}
                        className={`h-9 px-3.5 rounded-[4px] inline-flex items-center gap-2 text-[14px] font-medium transition-[background-color,color,box-shadow] duration-150 ${mode === id ? 'bg-bg text-ink shadow-[0_1px_0_rgb(17_19_24/.06),0_0_0_1px_rgb(17_19_24/.1)]' : 'text-ink-3 hover:text-ink'}`}>
                        <Icon size={15} className={mode === id ? 'text-violet' : ''} /> {label}
                      </button>
                    ))}
                  </div>
                </div>

                {mode === 'ingest' ? (
                  <div className="px-5 sm:px-6 py-7 min-h-[232px]">
                    <label className="text-[14px] font-medium text-ink-2" htmlFor="path">Folder on this computer</label>
                    <input ref={pathRef} id="path" className="field mt-2 mono text-[15px] h-12" placeholder="D:\projects\my-app" value={path} onChange={(e) => setPath(e.target.value)} />
                    <p className="mt-3 text-[14px] text-ink-3 leading-relaxed max-w-[62ch]">Context Agent reads the code into the Project Brain from its syntax trees, with no model calls. Then you can ask for changes.</p>
                  </div>
                ) : (
                  <textarea ref={promptRef} rows={7} value={prompt} onChange={(e) => setPrompt(e.target.value)} aria-label="Describe the project"
                    onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) start(e); }}
                    placeholder={modeSpec.placeholder}
                    className="block w-full resize-y min-h-[232px] bg-transparent px-5 sm:px-6 py-5 text-[17px] leading-[1.65] text-ink outline-none" />
                )}

                <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3.5 border-t border-line bg-paper/60">
                  {mode !== 'ingest' && (
                    <>
                      <input ref={fileInput} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
                      {file ? (
                        <span className="inline-flex items-center gap-2 h-10 pl-3 pr-1 rounded-[5px] border border-line-2 bg-bg text-[14px] text-ink-2">
                          <Paperclip size={14} className="text-violet" /><span className="max-w-[220px] truncate">{file.name}</span>
                          <button type="button" className="icon-btn w-8 h-8" onClick={() => setFile(null)} aria-label="Remove the file"><X size={14} /></button>
                        </span>
                      ) : (
                        <button type="button" className="btn h-10" onClick={() => fileInput.current?.click()}><Paperclip size={15} /> {mode === 'docs' ? 'Add a document' : 'Attach a spec'}</button>
                      )}
                    </>
                  )}
                  <div className="flex flex-wrap items-center gap-3 ml-auto">
                    <label className="text-[14px] text-ink-3" htmlFor="ws-name">Name</label>
                    <input id="ws-name" className="field h-10 py-0 w-[210px] mono text-[13.5px]" placeholder="my-project" value={name}
                      onChange={(e) => setCustomName(e.target.value.replace(/[^\w\-. ]/g, ''))} />
                    <button type="submit" disabled={!canStart || busy} className="btn btn-primary h-10 px-5">
                      {busy ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                      {mode === 'ingest' ? 'Open and index' : mode === 'docs' ? 'Create workspace' : 'Start building'}
                    </button>
                  </div>
                </div>
              </form>

              {needModel && !m.ok && (
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[6px] border border-danger/40 bg-danger-tint px-4 py-3">
                  <CircleAlert size={18} className="text-danger flex-none" />
                  <span className="text-[14.5px] text-ink">Connect a model first. Context Agent needs one to plan and write your code.</span>
                  <button type="button" className="btn btn-ink h-9 ml-auto" onClick={onSettings}>Connect a model</button>
                </div>
              )}
              {error && <p className="mt-4 flex items-start gap-2 text-[14.5px] text-danger-soft"><CircleAlert size={16} className="mt-0.5 flex-none" />{error}</p>}
              {!error && !needModel && mode === 'build' && (
                <p className="mt-3 text-[13px] text-ink-3 text-right"><kbd className="kbd">Ctrl</kbd> <kbd className="kbd">Enter</kbd> to start</p>
              )}
            </Reveal>
          </div>
        </section>

        {/* workspaces */}
        <section ref={listRef} className="border-t border-line bg-paper-2/60">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-24 sm:py-28">
            <div className="flex flex-wrap items-end gap-4 mb-8">
              <h2 className="font-display text-[clamp(2.1rem,3.4vw,3.3rem)] leading-[1] text-ink">Your workspaces</h2>
              <span className="mono text-[15px] text-ink-3 tnum pb-1">{projects ? projects.length : ''}</span>
              <div className="relative ml-auto w-full sm:w-72">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-4" />
                <input className="field h-10 py-0 pl-9 text-[14px]" placeholder="Filter by name" aria-label="Filter workspaces" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
            </div>
            <div className="hidden md:grid grid-cols-[minmax(0,2.4fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_28px] gap-x-6 px-4 pb-2.5 border-b border-line-2 text-[13px] text-ink-3">
              <span>Name</span><span>Progress</span><span>Status</span><span>Last changed</span><span />
            </div>
            {projects === null ? (
              <ul>{Array.from({ length: 4 }).map((_, i) => <li key={i} className="h-[72px] border-b border-line"><div className="h-4 w-56 mt-6 ml-4 rounded-[3px] bg-ink/[0.06] animate-pulse" /></li>)}</ul>
            ) : sorted.length === 0 ? (
              <p className="px-4 py-10 text-[15px] text-ink-3 border-b border-line">
                {filter ? `No workspace is called “${filter}”.` : 'No workspaces yet. Your first project will appear here.'}
              </p>
            ) : (
              <ul>{sorted.map((p, i) => <WorkspaceRow key={p.project_id || p.workspace_path || i} p={p} onOpen={() => openProject(p)} />)}</ul>
            )}
          </div>
        </section>

        {/* close */}
        <section className="bg-ink text-paper">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-24 sm:py-32">
            <Reveal>
              <h2 className="font-display text-[clamp(2.7rem,6vw,5.8rem)] leading-[0.95] max-w-[15ch]">Describe it. Watch it get built.</h2>
            </Reveal>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => goStart('build')} className="btn btn-primary h-12 px-5 text-[15px]">Start a project <ArrowRight size={17} /></button>
              <button type="button" onClick={onSettings} className="btn btn-on-ink h-12 px-5 text-[15px]">Model and API keys</button>
            </div>
          </div>
          <footer className="border-t border-paper/15">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-8 py-7 flex flex-col md:flex-row md:items-center justify-between gap-4 text-[13.5px] text-paper/65">
              <span>Context Agent runs on your computer. API keys stay on this machine and go only to the provider you chose.</span>
              <span className="flex items-center gap-4">
                <button type="button" onClick={onSettings} className="inline-flex items-center gap-1 text-paper hover:underline underline-offset-[0.22em]">Settings <ArrowUpRight size={14} /></button>
                <ThemeToggle className="w-9 h-9 inline-flex items-center justify-center rounded-[5px] text-paper/80 hover:text-paper hover:bg-paper/10" />
              </span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
