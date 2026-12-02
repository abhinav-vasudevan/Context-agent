import { memo } from 'react';
import { FolderTree, Search, GitCompareArrows, ListChecks, Network, Settings, House, Pause, Play, Square, Command, LoaderCircle, MessageSquare, Sun, Moon } from 'lucide-react';
import { setTheme, useTheme } from '../lib/theme';
import { fmtTokens } from '../lib/util';
import { statusLabel } from '../lib/status';

/** The product mark: a ruled index card in front of a drawer card. */
export function Logo({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="9" y="5" width="17" height="12" rx="1.5" fill="#e0ad4f" transform="rotate(6 17.5 11)" />
      <rect x="6" y="9" width="20" height="16" rx="1.5" fill="#ede4cf" />
      <rect x="6" y="9" width="20" height="2.4" fill="#c8372d" />
      <path d="M9 15.5h11M9 18.5h14M9 21.5h8" stroke="#86a6d8" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function StatusPill({ status, busy, detail }) {
  const tone = ['failed', 'error'].includes(status) ? 'text-danger' : status === 'warning' ? 'text-warn'
    : ['completed', 'fixed'].includes(status) ? 'text-ok' : busy ? 'text-brass' : 'text-ink-3';
  return (
    <span className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-md border border-line-2 bg-panel text-xs ${tone}`}>
      {busy ? <LoaderCircle size={12} className="animate-spin" /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      <span className="text-ink-2 truncate max-w-[240px]">{busy && detail ? detail.replace(/\.\.\.$|…$/, '') : statusLabel(status)}</span>
    </span>
  );
}

export const TitleBar = memo(function TitleBar({ crumbs = [], model, status, detail, busy, paused, onPalette, onPause, onResume, onStop, onHome, compact = false, onToggleAgent, agentOpen }) {
  return (
    <header className="h-12 flex-none flex items-center gap-3 px-4 bg-titlebar border-b border-line select-none">
      <button className="flex items-center gap-2 rounded-md pr-2 hover:bg-hover" onClick={onHome} title="All workspaces">
        <Logo />
        <span className={`font-semibold text-[14.5px] text-ink tracking-[-0.01em] ${compact ? 'hidden sm:inline' : ''}`}>Context Agent</span>
      </button>
      {crumbs.map((c) => (
        <span key={c} className="flex items-center gap-3 text-ink-3 min-w-0">
          <span className={`text-ink-4 ${compact ? 'hidden sm:inline' : ''}`}>/</span>
          <span className={`text-ink-2 truncate ${compact ? 'max-w-[120px]' : 'max-w-[220px]'}`}>{c}</span>
        </span>
      ))}
      <div className="flex-1 flex justify-center min-w-0">
        {!onPalette ? null : compact ? (
          <button onClick={onPalette} className="icon-btn ml-auto" aria-label="Search files and commands"><Search size={15} /></button>
        ) : (
          <button onClick={onPalette} className="w-full max-w-[560px] h-8 flex items-center gap-2 px-3 rounded-lg bg-panel border border-line text-ink-4 hover:border-line-2 hover:text-ink-3 transition-colors">
            <Search size={13} />
            <span className="text-sm truncate">Search files and commands</span>
            <span className="ml-auto flex items-center gap-1"><kbd className="kbd">Ctrl</kbd><kbd className="kbd">K</kbd></span>
          </button>
        )}
      </div>
      {model && (
        <span className="hidden lg:inline-flex items-center h-6 px-2 rounded-md bg-panel border border-line text-xs text-ink-2 mono" title="Model in use">
          {model}
        </span>
      )}
      {status && !compact && <StatusPill status={status} busy={busy} detail={detail} />}
      {(busy || paused) && (
        <div className="flex items-center gap-1">
          {paused ? (
            <button className="btn h-6 px-2" onClick={onResume} title="Resume"><Play size={12} />{!compact && ' Resume'}</button>
          ) : (
            <button className="btn h-6 px-2" onClick={onPause} title="Pause after the current step"><Pause size={12} />{!compact && ' Pause'}</button>
          )}
          <button className="btn btn-danger h-6 px-2" onClick={onStop} title="Stop the run"><Square size={11} />{!compact && ' Stop'}</button>
        </div>
      )}
      <ThemeToggle />
      {onToggleAgent && (
        <button className={`btn h-7 px-2 ${agentOpen ? 'btn-primary' : ''}`} onClick={onToggleAgent} aria-pressed={agentOpen} title="Agent">
          <MessageSquare size={13} /> Agent{busy && <span className="w-1.5 h-1.5 rounded-full bg-current live-dot" />}
        </button>
      )}
    </header>
  );
});

const RAIL = [
  { id: 'explorer', icon: FolderTree, label: 'Explorer', key: 'Ctrl+Shift+E' },
  { id: 'search', icon: Search, label: 'Search', key: 'Ctrl+Shift+F' },
  { id: 'changes', icon: GitCompareArrows, label: 'Changes' },
  { id: 'plan', icon: ListChecks, label: 'Plan' },
  { id: 'brain', icon: Network, label: 'Project Brain' },
];

export const ActivityRail = memo(function ActivityRail({ active, onSelect, badges = {}, onHome, onSettings }) {
  return (
    <nav className="w-14 flex-none flex flex-col items-center gap-1.5 py-2.5 bg-rail" aria-label="Views">
      {RAIL.map(({ id, icon: Icon, label, key }) => {
        const on = active === id;
        return (
          <button key={id} onClick={() => onSelect(id)} title={key ? `${label} (${key})` : label} aria-pressed={on}
            className={`relative w-10 h-10 flex items-center justify-center rounded-xl transition-colors ${on ? 'bg-white/15 text-rail-accent' : 'text-rail-ink-2 hover:text-rail-ink hover:bg-white/10'}`}>
            <Icon size={18} strokeWidth={1.75} />
            {badges[id] ? (
              <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rail-accent text-rail text-[11px] font-semibold leading-[15px] text-center tnum">{badges[id]}</span>
            ) : null}
          </button>
        );
      })}
      <div className="mt-auto flex flex-col items-center gap-1">
        <button onClick={onHome} title="All workspaces" className="w-10 h-10 flex items-center justify-center rounded-xl text-rail-ink-2 hover:text-rail-ink hover:bg-white/10"><House size={18} strokeWidth={1.75} /></button>
        <button onClick={onSettings} title="Settings" className="w-10 h-10 flex items-center justify-center rounded-xl text-rail-ink-2 hover:text-rail-ink hover:bg-white/10"><Settings size={18} strokeWidth={1.75} /></button>
      </div>
    </nav>
  );
});

export const StatusBar = memo(function StatusBar({ connected, neo4j, context, file, onTogglePanel }) {
  const mode = context?.mode;
  return (
    <footer className="h-7 flex-none flex items-center gap-5 px-4 bg-rail text-2xs text-rail-ink-2 select-none whitespace-nowrap overflow-hidden">
      <span className="flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-ok' : 'bg-danger live-dot'}`} />
        {connected ? 'Connected' : 'Reconnecting…'}
      </span>
      <span className="hidden sm:flex items-center gap-1.5" title="Neo4j knowledge graph">
        <span className={`w-1.5 h-1.5 rounded-full ${neo4j ? 'bg-ok' : 'bg-rail-ink-2/60'}`} />
        Brain {neo4j ? 'graph online' : 'AST only'}
      </span>
      {mode && (
        <span className="mono hidden md:inline">{mode === 'full' ? 'Full view' : 'Map + retrieve'} · <span className="tnum">{fmtTokens(context.used_tokens)} / {fmtTokens(context.window)}</span></span>
      )}
      <button className="hover:text-rail-ink flex items-center gap-1" onClick={onTogglePanel} title="Toggle panel (Ctrl+`)"><Command size={11} /> Panel</button>
      <span className="ml-auto mono truncate">{file || ''}</span>
    </footer>
  );
});

export function ThemeToggle({ className = 'icon-btn' }) {
  const theme = useTheme();
  const dark = theme === 'dark';
  return (
    <button className={className} onClick={() => setTheme(dark ? 'light' : 'dark')} title={dark ? 'Switch to the bright theme' : 'Switch to the dark theme'} aria-label="Toggle theme">
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
