import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, FileCode2, CornerDownLeft } from 'lucide-react';
import { basename } from '../lib/util';

/** Ctrl+K: files and commands in one fuzzy list. Keyboard first. */
function score(q, text) {
  if (!q) return 1;
  const t = text.toLowerCase();
  const s = q.toLowerCase();
  const idx = t.indexOf(s);
  if (idx >= 0) return 100 - idx;
  let ti = 0; let hits = 0;
  for (const ch of s) {
    ti = t.indexOf(ch, ti);
    if (ti < 0) return 0;
    hits++; ti++;
  }
  return hits;
}

export function CommandPalette({ open, onClose, files = [], commands = [], onOpenFile, initialMode = 'all' }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const listRef = useRef(null);

  const items = useMemo(() => {
    const cmd = initialMode === 'files' ? [] : commands.filter((c) => !c.hidden).map((c) => ({ ...c, type: 'cmd', s: score(q, c.label) })).filter((c) => c.s > 0);
    const fl = files.map((f) => ({ id: f, label: basename(f), detail: f, type: 'file', s: score(q, f) })).filter((f) => f.s > 0);
    return [...cmd.sort((a, b) => b.s - a.s), ...fl.sort((a, b) => b.s - a.s)].slice(0, 60);
  }, [q, files, commands, initialMode]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  if (!open) return null;
  const run = (it) => {
    onClose();
    if (it.type === 'file') onOpenFile(it.id);
    else it.run();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-[rgb(10_11_15/.42)]" onMouseDown={onClose}>
      <div className="w-[600px] max-w-[92vw] rounded-[6px] border border-line-2 bg-panel shadow-[var(--shadow-lift)] overflow-hidden anim-in" onMouseDown={(e) => e.stopPropagation()}
        role="dialog" aria-label="Command palette">
        <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-line">
          <Search size={15} className="text-ink-3" />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder={initialMode === 'files' ? 'Go to file…' : 'Type a command or a file name…'}
            className="flex-1 bg-transparent outline-none text-[15.5px]"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); run(items[sel]); }
              else if (e.key === 'Escape') onClose();
            }} />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto py-1.5">
          {items.length === 0 && <p className="px-4 py-6 text-xs text-ink-3">Nothing matches “{q}”.</p>}
          {items.map((it, i) => {
            const Icon = it.type === 'file' ? FileCode2 : it.icon;
            return (
              <button key={`${it.type}:${it.id}`} data-idx={i} onMouseMove={() => setSel(i)} onClick={() => run(it)}
                className={`w-full flex items-center gap-3 px-3.5 h-9 text-left ${i === sel ? 'bg-hover' : ''}`}>
                {Icon && <Icon size={14} className={i === sel ? 'text-brass' : 'text-ink-3'} />}
                <span className="text-[14.5px] text-ink truncate">{it.label}</span>
                {it.detail && <span className="text-2xs text-ink-4 truncate">{it.detail}</span>}
                <span className="ml-auto flex items-center gap-1.5">
                  {it.keys && <span className="text-2xs text-ink-4">{it.keys}</span>}
                  {i === sel && <CornerDownLeft size={12} className="text-ink-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
