import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderTree, Search, GitCompareArrows, ListChecks, Network, SquareTerminal, PanelRight, House, Settings, Play, Pause, RotateCcw, FileCode2 } from 'lucide-react';
import { useWorkspaceSession } from '../hooks/useWorkspaceSession';
import { useHotkeys, useMediaQuery, useResizable, useToggle } from '../hooks/useLayout';
import { TitleBar, ActivityRail, StatusBar } from '../components/Shell';
import { statusLabel } from '../lib/status';
import { Explorer, SearchPanel, ChangesPanel, PlanPanel, BrainSide } from '../components/SidePanels';
import { EditorArea } from '../components/Editor';
import { ContextTray } from '../components/ContextTray';
import { BottomPanel } from '../components/BottomPanel';
import { AgentPanel } from '../components/AgentPanel';
import { CommandPalette } from '../components/CommandPalette';
import { api } from '../services/api';
import { BUSY_STATUSES } from '../lib/util';

export default function Workspace({ project, autoPlan, model, onHome, onSettings }) {
  const [view, setView] = useToggle('sideView', 'explorer');
  const [sideOpen, setSideOpen] = useToggle('sideOpen', true);
  const [agentOpen, setAgentOpen] = useToggle('agentOpen', true);
  const [panelOpen, setPanelOpen] = useToggle('panelOpen', true);
  const [trayOpen, setTrayOpen] = useToggle('trayOpen', true);
  const [panelTab, setPanelTab] = useState('terminal');

  // checks with problems pull the Checks tab forward; a program waiting for input opens the terminal
  const events = useMemo(() => ({
    onChecks: (c) => { if (c.problems?.length) { setPanelOpen(true); setPanelTab('checks'); } },
    onInputRequest: () => { setPanelOpen(true); setPanelTab('terminal'); },
  }), [setPanelOpen]);
  const session = useWorkspaceSession(project, { autoPlan, events });
  const { state, actions, calls, stream, terminal } = session;
  const busy = BUSY_STATUSES.has(state.status);
  const paused = state.status === 'paused';
  const [palette, setPalette] = useState(null); // null | 'all' | 'files'
  const [sideW, sideHandle] = useResizable('side', { initial: 264, min: 190, max: 480 });
  const [agentW, agentHandle] = useResizable('agent', { initial: 400, min: 320, max: 640, invert: true });
  const [panelH, panelHandle] = useResizable('panel', { initial: 210, min: 110, max: 520, axis: 'y', invert: true });
  const composerRef = useRef(null);
  const narrow = useMediaQuery('(max-width: 1000px)');
  const [drawer, setDrawer] = useState(null); // narrow screens: null | 'side' | 'agent'
  const narrowOpen = (p, line) => { setDrawer(null); actions.openFile(p, line); };

  // Project Brain data — refreshed when files change and the Brain is visible
  const [graph, setGraph] = useState(null);
  const brainVisible = (sideOpen && view === 'brain') || state.active === 'brain';
  useEffect(() => {
    if (!brainVisible) return undefined;
    const t = setTimeout(() => api.brainGraph().then(setGraph).catch(() => setGraph({ nodes: [], links: [], stats: {} })), 300);
    return () => clearTimeout(t);
  }, [brainVisible, state.files]);
  const [neo4j, setNeo4j] = useState(false);
  useEffect(() => { api.brainGraph().then((g) => setNeo4j(!!g.neo4j)).catch(() => {}); }, []);


  const inContext = useMemo(() => new Set((state.context?.files || []).map((f) => f.path)), [state.context]);
  const activeTab = state.tabs.find((t) => t.id === state.active);
  const activePath = activeTab?.path || null;

  const selectView = useCallback((id) => {
    if (sideOpen && view === id) setSideOpen(false);
    else { setView(id); setSideOpen(true); }
  }, [sideOpen, view, setSideOpen, setView]);

  const commands = useMemo(() => [
    { id: 'explorer', label: 'Show Explorer', icon: FolderTree, keys: 'Ctrl+Shift+E', run: () => { setView('explorer'); setSideOpen(true); } },
    { id: 'search', label: 'Search in workspace', icon: Search, keys: 'Ctrl+Shift+F', run: () => { setView('search'); setSideOpen(true); } },
    { id: 'changes', label: 'Show changes this session', icon: GitCompareArrows, run: () => { setView('changes'); setSideOpen(true); } },
    { id: 'plan', label: 'Show plan', icon: ListChecks, run: () => { setView('plan'); setSideOpen(true); } },
    { id: 'brain', label: 'Open Project Brain graph', icon: Network, run: actions.openBrain },
    { id: 'panel', label: 'Toggle terminal panel', icon: SquareTerminal, keys: 'Ctrl+`', run: () => setPanelOpen((v) => !v) },
    { id: 'agent', label: 'Toggle agent panel', icon: PanelRight, keys: 'Ctrl+Shift+L', run: () => setAgentOpen((v) => !v) },
    { id: 'approve', label: 'Approve plan and build', icon: Play, run: actions.approve, hidden: state.status !== 'plan_review' },
    { id: 'pause', label: 'Pause the run', icon: Pause, run: actions.pause, hidden: !busy },
    { id: 'resume', label: 'Resume the run', icon: Play, run: actions.resume, hidden: !paused },
    { id: 'retry', label: 'Retry the last step', icon: RotateCcw, run: () => actions.retry(), hidden: !paused && state.status !== 'failed' },
    { id: 'home', label: 'All workspaces', icon: House, run: onHome },
    { id: 'settings', label: 'Settings', icon: Settings, run: onSettings },
  ], [actions, busy, paused, state.status, onHome, onSettings, setView, setSideOpen, setPanelOpen, setAgentOpen]);

  useHotkeys({
    'mod+k': () => setPalette('all'),
    'mod+p': () => setPalette('files'),
    'mod+`': () => setPanelOpen((v) => !v),
    'mod+b': () => setSideOpen((v) => !v),
    'mod+shift+e': () => selectView('explorer'),
    'mod+shift+f': () => { setView('search'); setSideOpen(true); },
    'mod+shift+l': () => setAgentOpen((v) => !v),
    'mod+l': () => { setAgentOpen(true); setTimeout(() => composerRef.current?.focus(), 0); },
    'mod+w': () => state.active && actions.closeTab(state.active),
  });

  const changeCount = Object.keys(state.changes).length;
  const sourceFiles = state.files.filter((f) => !['project_state.json', 'plan.txt', 'architecture.md'].includes(f));

  const overview = (
    <Overview project={state.project} status={state.status} steps={state.steps} files={sourceFiles} changes={state.changes}
      context={state.context} checks={state.checks} onOpen={actions.openFile} onBrain={actions.openBrain} onChanges={() => selectView('changes')} />
  );

  // narrow screens: the side panel and the agent become slide-over drawers
  const sidePanel = (
    <>
      {view === 'explorer' && <Explorer files={state.files} activePath={activePath} changes={state.changes} inContext={inContext} calls={calls} onOpen={narrowOpen} />}
      {view === 'search' && <SearchPanel onOpen={narrowOpen} />}
      {view === 'changes' && <ChangesPanel changes={state.changes} calls={calls} onOpenDiff={(p) => { setDrawer(null); actions.openDiff(p); }} />}
      {view === 'plan' && <PlanPanel steps={state.steps} planText={state.planText} status={state.status} calls={calls} onOpen={narrowOpen} onApprove={actions.approve} onRetry={actions.retry} />}
      {view === 'brain' && <BrainSide graph={graph} onOpenGraph={() => { setDrawer(null); actions.openBrain(); }} onOpen={narrowOpen} />}
    </>
  );
  const agentPanel = <AgentPanel state={state} stream={stream} calls={calls} actions={actions} busy={busy} autoApprove={session.autoApprove} setAutoApprove={session.setAutoApprove} composerRef={composerRef} />;

  if (narrow) {
    return (
      <div className="h-full flex flex-col">
        <TitleBar compact crumbs={[state.project?.project_name || 'Workspace']} status={state.status} busy={busy} paused={paused}
          onPalette={() => setPalette('all')} onPause={actions.pause} onResume={actions.resume} onStop={actions.stop} onHome={onHome}
          onToggleAgent={() => setDrawer((d) => (d === 'agent' ? null : 'agent'))} agentOpen={drawer === 'agent'} />
        <div className="relative flex-1 flex min-h-0">
          <ActivityRail active={drawer === 'side' ? view : null} onSelect={(id) => { if (drawer === 'side' && view === id) setDrawer(null); else { setView(id); setDrawer('side'); } }}
            badges={{ changes: changeCount || null }} onHome={onHome} onSettings={onSettings} />
          <main className="flex-1 flex flex-col min-w-0">
            <ContextTray context={state.context} calls={calls} activePath={activePath} onOpen={actions.openFile} open={trayOpen} onToggle={() => setTrayOpen((v) => !v)} busy={busy} />
            <EditorArea state={state} calls={calls} actions={actions} overview={overview} graph={graph} inContext={inContext} />
            {panelOpen && (
              <div className="h-[30%] min-h-[140px] flex-none border-t border-line shadow-[0_-10px_18px_-10px_rgba(0,0,0,.7)] relative z-10">
                <BottomPanel tab={panelTab} onTab={setPanelTab} onClose={() => setPanelOpen(false)} terminal={terminal} inputReq={state.inputReq}
                  onInput={actions.submitInput} checks={state.checks} timeline={state.timeline} onOpenProblem={actions.openFile} onClear={actions.clearTerminal} />
              </div>
            )}
          </main>
          {drawer && <button className="absolute inset-0 left-12 z-20 bg-black/50" aria-label="Close panel" onClick={() => setDrawer(null)} />}
          {drawer === 'side' && <div className="absolute left-12 top-0 bottom-0 z-30 w-[min(320px,calc(100vw-48px))] bg-panel border-r border-line shadow-[12px_0_32px_-12px_rgba(0,0,0,.6)] anim-in">{sidePanel}</div>}
          {drawer === 'agent' && <div className="absolute right-0 top-0 bottom-0 z-30 w-[min(440px,calc(100vw-48px))] border-l border-line shadow-[-12px_0_32px_-12px_rgba(0,0,0,.6)] anim-in">{agentPanel}</div>}
        </div>
        <StatusBar connected={session.connected} neo4j={neo4j} context={state.context} file={activePath} onTogglePanel={() => setPanelOpen((v) => !v)} />
        {palette && <CommandPalette key={palette} open initialMode={palette} onClose={() => setPalette(null)} files={sourceFiles} commands={commands} onOpenFile={actions.openFile} />}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <TitleBar crumbs={[state.project?.project_name || 'Workspace']} model={model} status={state.status} detail={state.detail} busy={busy} paused={paused}
        onPalette={() => setPalette('all')} onPause={actions.pause} onResume={actions.resume} onStop={actions.stop} onHome={onHome} />
      <div className="flex-1 flex min-h-0">
        <ActivityRail active={sideOpen ? view : null} onSelect={selectView} badges={{ changes: changeCount || null }} onHome={onHome} onSettings={onSettings} />
        {sideOpen && (
          <>
            <div style={{ width: sideW }} className="flex-none bg-panel min-w-0">{sidePanel}</div>
            <div {...sideHandle} />
          </>
        )}
        <main className="flex-1 flex flex-col min-w-0">
          <ContextTray context={state.context} calls={calls} activePath={activePath} onOpen={actions.openFile} open={trayOpen} onToggle={() => setTrayOpen((v) => !v)} busy={busy} />
          <EditorArea state={state} calls={calls} actions={actions} overview={overview} graph={graph} inContext={inContext} />
          {panelOpen && (
            <>
              <div {...panelHandle} />
              <div style={{ height: panelH }} className="flex-none min-h-0">
                <BottomPanel tab={panelTab} onTab={setPanelTab} onClose={() => setPanelOpen(false)} terminal={terminal} inputReq={state.inputReq}
                  onInput={actions.submitInput} checks={state.checks} timeline={state.timeline} onOpenProblem={actions.openFile} onClear={actions.clearTerminal} />
              </div>
            </>
          )}
        </main>
        {agentOpen && (
          <>
            <div {...agentHandle} />
            <div style={{ width: agentW }} className="flex-none min-w-0">{agentPanel}</div>
          </>
        )}
      </div>
      <StatusBar connected={session.connected} neo4j={neo4j} context={state.context} file={activePath} onTogglePanel={() => setPanelOpen((v) => !v)} />
      {palette && <CommandPalette key={palette} open initialMode={palette} onClose={() => setPalette(null)} files={sourceFiles} commands={commands} onOpenFile={actions.openFile} />}
    </div>
  );
}

function Overview({ project, status, steps, files, changes, context, checks, onOpen, onBrain, onChanges }) {
  const done = steps.filter((s) => s.status === 'completed').length;
  const last = checks[checks.length - 1];
  const changed = Object.keys(changes).length;
  return (
    <div className="h-full overflow-y-auto">
      <div className="px-5 sm:px-10 xl:px-14 pt-8 pb-16 sm:py-12">
        <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-ink">{project?.project_name || 'Workspace'}</h1>
        <p className="mt-1 text-sm text-ink-3 truncate" title={project?.workspace_path}>
          {project?.project_mode === 'ingest' ? 'Existing codebase' : project?.project_mode === 'docs' ? 'Documents workspace' : 'New project'} · {statusLabel(status)}
          {project?.workspace_path ? <span className="mono text-ink-4"> · {project.workspace_path}</span> : null}
        </p>
        {project?.original_prompt && (
          <blockquote className="mt-6 rounded-xl border border-line bg-panel px-4 py-3 text-[14.5px] text-ink-2 leading-relaxed"><div className="whitespace-pre-wrap line-clamp-6">{project.original_prompt}</div></blockquote>
        )}
        <dl className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-5 text-sm">
          <div><dt className="text-2xs text-ink-3">Plan</dt><dd className="mt-0.5 text-ink tnum">{steps.length ? `${done} of ${steps.length} files written` : 'Not planned yet'}</dd></div>
          <div><dt className="text-2xs text-ink-3">Files in workspace</dt><dd className="mt-0.5 text-ink tnum">{files.length}</dd></div>
          <div><dt className="text-2xs text-ink-3">Context</dt><dd className="mt-0.5 text-ink">{context ? `${context.mode === 'full' ? 'Full view' : 'Map + retrieve'} · ${context.files.length} files in view` : 'Shown while the agent works'}</dd></div>
          <div><dt className="text-2xs text-ink-3">Automatic checks</dt><dd className={`mt-0.5 ${last ? (last.ok ? 'text-ok' : 'text-danger') : 'text-ink'}`}>{last ? (last.ok ? `Passed (round ${last.round})` : `${last.problems.length} open problems`) : 'Run after each build'}</dd></div>
        </dl>
        <div className="mt-8 flex flex-wrap gap-2">
          <button className="btn" onClick={onBrain}><Network size={13} /> Project Brain</button>
          <button className="btn" onClick={onChanges} disabled={!changed}><GitCompareArrows size={13} /> {changed ? `Review ${changed} changed files` : 'No changes yet'}</button>
        </div>
        {files.length > 0 && (
          <div className="mt-10">
            <h2 className="text-[14.5px] font-semibold text-ink mb-2">Files</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-8">
              {files.slice(0, 16).map((f) => (
                <button key={f} onClick={() => onOpen(f)} className="flex items-center gap-2 h-7 text-left text-[14px] text-ink-2 hover:text-ink">
                  <FileCode2 size={13} className="text-ink-3" /><span className="truncate">{f}</span>
                  {changes[f] && <span className={`mono text-[11.5px] ${changes[f].status === 'A' ? 'text-ok' : 'text-brass'}`}>{changes[f].status}</span>}
                </button>
              ))}
            </div>
            {files.length > 16 && <p className="mt-1 text-2xs text-ink-4">and {files.length - 16} more — use Ctrl+P to jump to any file.</p>}
          </div>
        )}
        <div className="mt-10 text-2xs text-ink-4 flex flex-wrap gap-x-5 gap-y-1.5">
          {[['Ctrl', 'K', 'Commands'], ['Ctrl', 'P', 'Go to file'], ['Ctrl', 'L', 'Ask the agent'], ['Ctrl', '`', 'Terminal'], ['Ctrl', 'B', 'Sidebar']].map(([a, b, l]) => (
            <span key={l} className="flex items-center gap-1.5"><kbd className="kbd">{a}</kbd><kbd className="kbd">{b}</kbd>{l}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
