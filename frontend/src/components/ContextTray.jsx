import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { basename, dirname, fmtTokens } from '../lib/util';

/**
 * Context Tray — the signature of the Card Catalog world.
 * Every file the model currently has in view is an index card with its call
 * number and token weight. In Full view the whole project is on the desk;
 * in Map + retrieve only the cards the agent pulled are.
 */
export const ContextTray = memo(function ContextTray({ context, calls, activePath, onOpen, open, onToggle, busy }) {
  const seen = useRef(new Set());
  const [fresh, setFresh] = useState(() => new Set());
  const files = useMemo(() => context?.files || [], [context]);

  useEffect(() => {
    const now = new Set();
    for (const f of files) if (!seen.current.has(f.path)) now.add(f.path);
    files.forEach((f) => seen.current.add(f.path));
    if (now.size) {
      setFresh(now);
      const t = setTimeout(() => setFresh(new Set()), 1200);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [files]);

  const used = context?.used_tokens || 0;
  const window = context?.window || 16384;
  const pct = Math.min(100, Math.round((used / window) * 100));
  const full = context?.mode !== 'map';
  const tone = pct > 85 ? 'bg-danger' : pct > 65 ? 'bg-warn' : 'bg-brass';

  return (
    <section className="flex-none border-b border-line bg-panel" aria-label="Context tray">
      <div className="h-10 flex items-center gap-3 px-4 whitespace-nowrap overflow-hidden">
        <button className="flex items-center gap-1.5 text-ink-2 hover:text-ink" onClick={onToggle} aria-expanded={open}>
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span className="text-xs font-semibold">Context</span>
        </button>
        {context ? (
          <>
            <span className={`text-2xs px-1.5 h-[18px] inline-flex items-center rounded border ${full ? 'border-line-2 text-ink-2' : 'border-brass/60 text-brass'}`}
              title={full ? 'The whole project fits in the context window — nothing is split.' : 'Too large to fit: the model sees an AST map and pulls in only the files it needs.'}>
              {full ? 'Full view' : 'Map + retrieve'}
            </span>
            <div className="flex items-center gap-2 min-w-0" title={`${used.toLocaleString()} of ${window.toLocaleString()} tokens in the model's window`}>
              <div className="relative h-1.5 w-16 sm:w-28 flex-none rounded-full bg-raised overflow-hidden">
                <div className={`absolute inset-y-0 left-0 rounded-full ${tone} transition-[width] duration-500 ease-out`} style={{ width: `${pct}%` }} />
              </div>
              <span className="mono text-2xs text-ink-3 tnum">{fmtTokens(used)} / {fmtTokens(window)}</span>
            </div>
            <span className="hidden sm:inline text-2xs text-ink-3">{files.length} {files.length === 1 ? 'card' : 'cards'} on the desk</span>
          </>
        ) : (
          <span className="text-2xs text-ink-4 truncate">{busy ? 'Waiting for the agent…' : 'Shows the files the model can see while it works.'}</span>
        )}
      </div>
      {open && files.length > 0 && (
        <div className="flex gap-2.5 px-3 pb-2.5 pt-0.5 overflow-x-auto">
          {files.map((f) => {
            const isActive = f.path === activePath;
            return (
              <button key={f.path} onClick={() => onOpen(f.path)} title={`${f.path} · ~${f.tokens.toLocaleString()} tokens`}
                className={`index-card flex-none w-[184px] text-left px-3 pt-2.5 pb-2 transition-transform duration-150 hover:-translate-y-0.5 ${fresh.has(f.path) ? 'anim-pull' : ''} ${isActive ? 'ring-2 ring-brass ring-offset-2 ring-offset-[var(--panel)]' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className="mono text-[11.5px] text-call tnum">{calls.get(f.path)}</span>
                  <span className="mono text-[11.5px] text-card-soft tnum">{fmtTokens(f.tokens)}</span>
                </div>
                <div className="mt-1 text-[13.5px] font-semibold truncate leading-tight">{basename(f.path)}</div>
                <div className="text-[11.5px] text-card-soft truncate leading-tight mt-0.5">{dirname(f.path) || 'root'}</div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
});
