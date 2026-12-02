import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FilePlus2, FilePen, FileX2, Eye, ScanSearch, Network, SquareTerminal, CircleCheck, CircleAlert, Paperclip, X, ArrowUp, ShieldCheck, LoaderCircle, TriangleAlert, ListChecks, Square } from 'lucide-react';
import { useStore } from '../lib/store';
import { splitAgentText, basename, fmtDuration } from '../lib/util';
import { StepMark } from './SidePanels';

// ── minimal markdown (no HTML injection) ────────────────────────────────
function inline(text, keyBase) {
  const out = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0; let m; let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    out.push(t.startsWith('`') ? <code key={`${keyBase}-${k++}`}>{t.slice(1, -1)}</code> : <strong key={`${keyBase}-${k++}`} className="font-semibold text-ink">{t.slice(2, -2)}</strong>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }) {
  const blocks = useMemo(() => {
    // models sometimes decorate replies with emoji; the product never shows them
    const lines = (text || '').replace(/\r/g, '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]️?‍?/gu, '').split('\n');
    const res = []; let para = []; let list = []; let code = null;
    const flushPara = () => { if (para.length) { res.push({ t: 'p', v: para.join(' ') }); para = []; } };
    const flushList = () => { if (list.length) { res.push({ t: 'ul', v: list }); list = []; } };
    for (const ln of lines) {
      if (code) { if (/^\s*```/.test(ln)) { res.push({ t: 'pre', v: code.join('\n') }); code = null; } else code.push(ln); continue; }
      if (/^\s*```/.test(ln)) { flushPara(); flushList(); code = []; continue; }
      const h = ln.match(/^#{1,4}\s+(.*)$/);
      if (h) { flushPara(); flushList(); res.push({ t: 'h', v: h[1] }); continue; }
      const li = ln.match(/^\s*(?:[-*+]|\d+\.)\s+(.*)$/);
      if (li) { flushPara(); list.push(li[1]); continue; }
      if (!ln.trim()) { flushPara(); flushList(); continue; }
      flushList(); para.push(ln.trim());
    }
    if (code) res.push({ t: 'pre', v: code.join('\n') });
    flushPara(); flushList();
    return res;
  }, [text]);
  return (
    <div className="prose-agent text-[14.5px] leading-[1.6] text-ink-2">
      {blocks.map((b, i) => {
        if (b.t === 'p') return <p key={i}>{inline(b.v, i)}</p>;
        if (b.t === 'h') return <h4 key={i}>{inline(b.v, i)}</h4>;
        if (b.t === 'ul') return <ul key={i}>{b.v.map((x, j) => <li key={j}>{inline(x, `${i}-${j}`)}</li>)}</ul>;
        return <pre key={i}><code>{b.v}</code></pre>;
      })}
    </div>
  );
}

// ── action rows ─────────────────────────────────────────────────────────
const ACTION = {
  FILE: { icon: FilePlus2, verb: 'Wrote', live: 'Writing' },
  EDIT: { icon: FilePen, verb: 'Edited', live: 'Editing' },
  DELETE: { icon: FileX2, verb: 'Deleted', live: 'Deleting' },
  READ: { icon: Eye, verb: 'Read', live: 'Reading' },
  SEARCH: { icon: ScanSearch, verb: 'Searched', live: 'Searching' },
  BRAIN: { icon: Network, verb: 'Asked the Brain', live: 'Asking the Brain' },
  RUN: { icon: SquareTerminal, verb: 'Ran', live: 'Running' },
};

function ActionRow({ kind, arg, result, live, lines, calls, onOpen, onDiff }) {
  const spec = ACTION[kind] || ACTION.READ;
  const Icon = spec.icon;
  const failed = result && !result.ok;
  const isFile = kind === 'FILE' || kind === 'EDIT' || kind === 'READ' || kind === 'DELETE';
  const path = result?.path || (isFile ? arg.split(/\s+/)[0] : null);
  return (
    <div className={`anim-in rounded-[5px] border ${failed ? 'border-danger/40 bg-danger-tint' : 'border-line bg-raised/60'} px-2.5 py-1.5`}>
      <div className="flex items-center gap-2 text-xs">
        {live ? <LoaderCircle size={13} className="animate-spin text-brass flex-none" /> : <Icon size={13} className={`flex-none ${failed ? 'text-danger' : 'text-ink-3'}`} />}
        <span className="text-ink-3">{live ? spec.live : failed ? `Could not ${spec.verb.toLowerCase().replace('wrote', 'write').replace('edited', 'edit').replace('ran', 'run')}` : spec.verb}</span>
        {path ? (
          <button className="mono text-ink hover:text-brass-2 truncate" onClick={() => (kind === 'DELETE' ? null : kind === 'READ' ? onOpen(path) : onDiff(path))} title={path}>{basename(path)}</button>
        ) : (
          <span className="mono text-ink truncate">{arg}</span>
        )}
        {path && <span className="mono text-[11.5px] text-ink-3 tnum">{calls.get(path)}</span>}
        <span className="ml-auto text-2xs text-ink-4 tnum whitespace-nowrap">
          {live && lines ? `${lines} lines` : result?.lines ? `${result.lines} lines` : ''}
        </span>
        {result && !live && (result.ok ? <CircleCheck size={12} className="text-ok flex-none" /> : <CircleAlert size={12} className="text-danger flex-none" />)}
      </div>
      {failed && <p className="mt-1 text-2xs text-danger-soft mono whitespace-pre-wrap break-words line-clamp-4">{result.message}</p>}
      {kind === 'RUN' && result && !failed && result.message && (
        <pre className="mt-1 text-[12.5px] text-ink-3 mono whitespace-pre-wrap break-words line-clamp-6">{result.message.split('\n').slice(2).join('\n').trim()}</pre>
      )}
    </div>
  );
}

function AgentTurn({ msg, calls, onOpen, onDiff }) {
  const parts = useMemo(() => splitAgentText(msg.text), [msg.text]);
  const pool = [...(msg.actions || [])];
  const take = (kind, arg) => {
    const idx = pool.findIndex((a) => a.kind === kind && (a.arg === arg || a.path === arg || (arg && a.arg.startsWith(arg.split(' ')[0]))));
    return idx >= 0 ? pool.splice(idx, 1)[0] : null;
  };
  return (
    <div className="space-y-2">
      {parts.map((p, i) => {
        if (p.type === 'prose') return p.text.trim() ? <Markdown key={i} text={p.text} /> : null;
        if (p.type === 'done') return p.text ? <div key={i} className="rounded-[5px] border border-ok/30 bg-ok-tint px-3 py-2"><Markdown text={p.text} /></div> : null;
        return <ActionRow key={i} kind={p.kind} arg={p.arg} result={take(p.kind, p.arg)} lines={p.lines} calls={calls} onOpen={onOpen} onDiff={onDiff} />;
      })}
    </div>
  );
}

function PlanCard({ msg, steps, status, onApprove, calls, onOpen }) {
  const approach = useMemo(() => {
    const m = (msg.text || '').match(/##\s*Approach\s*\n([\s\S]*?)(\n##|$)/i);
    return m ? m[1].trim().split('\n').map((l) => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean) : [];
  }, [msg.text]);
  const review = status === 'plan_review';
  return (
    <div className="rounded-[6px] border border-line-2 bg-panel overflow-hidden anim-in">
      <div className="px-3.5 pt-3 pb-2 flex items-center gap-2">
        <ListChecks size={15} className="text-brass" />
        <h3 className="text-[14.5px] font-semibold text-ink">Plan</h3>
        <span className="ml-auto text-2xs text-ink-3">{steps.length} {steps.length === 1 ? 'file' : 'files'}</span>
      </div>
      {approach.length > 0 ? (
        <ul className="px-3.5 pb-2 space-y-1">{approach.map((a) => <li key={a} className="text-xs text-ink-2 leading-snug flex gap-2"><span className="text-brass">·</span><span>{a}</span></li>)}</ul>
      ) : !steps.length && <div className="px-3.5 pb-2"><Markdown text={msg.text} /></div>}
      {steps.length > 0 && (
        <ol className="border-t border-line py-1">
          {steps.map((s) => (
            <li key={s.step_number} className="flex items-center gap-2.5 px-3.5 py-1">
              <StepMark status={s.status} />
              <button className={`mono text-[13.5px] truncate text-left ${s.status === 'skipped' ? 'line-through text-ink-4' : 'text-ink hover:text-brass-2'}`} onClick={() => onOpen(s.file_path)}>{s.file_path}</button>
              <span className="mono text-[11.5px] text-ink-3 tnum">{calls.get(s.file_path)}</span>
              <span className="ml-auto text-2xs text-ink-3 truncate max-w-[45%]">{s.description !== s.file_path ? s.description : ''}</span>
            </li>
          ))}
        </ol>
      )}
      {review && (
        <div className="px-3.5 py-2.5 border-t border-line flex items-center gap-2 bg-raised/50">
          <span className="text-2xs text-ink-3 flex-1">Nothing is written until you approve.</span>
          <button className="btn btn-primary h-7" onClick={onApprove}>Approve and build</button>
        </div>
      )}
    </div>
  );
}

function ChecksNote({ data }) {
  return (
    <div className={`anim-in rounded-[5px] border px-3 py-2 text-xs ${data.ok ? 'border-ok/30 bg-ok-tint' : 'border-danger/35 bg-danger-tint'}`}>
      <div className="flex items-center gap-2">
        {data.ok ? <CircleCheck size={14} className="text-ok" /> : <CircleAlert size={14} className="text-danger" />}
        <span className="font-medium text-ink">Automatic checks · round {data.round}</span>
        <span className="text-ink-3">{data.ok ? 'all passed' : `${data.problems.length} problem${data.problems.length === 1 ? '' : 's'}`}</span>
      </div>
      {!data.ok && <p className="mt-1 text-2xs text-ink-3">{data.will_repair ? 'Sent back to the agent to fix.' : 'Repair limit reached — see the Checks panel.'}</p>}
    </div>
  );
}

const StreamingTurn = memo(function StreamingTurn({ stream, calls, onOpen, onDiff, onGrow }) {
  const s = useStore(stream);
  useLayoutEffect(() => { onGrow?.(); }, [s.text, s.thinking, s.active, onGrow]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!s.active) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [s.active]);
  const parts = useMemo(() => splitAgentText(s.text), [s.text]);
  if (!s.active) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-2xs text-ink-3">
        <span className="w-1.5 h-1.5 rounded-full bg-brass live-dot" /> Agent is working · <span className="tnum">{fmtDuration(now - s.started)}</span>
      </div>
      {!s.text && s.thinking && <p className="text-xs text-ink-4 italic line-clamp-3">{s.thinking.slice(-300)}</p>}
      {parts.map((p, i) => {
        const last = i === parts.length - 1;
        if (p.type === 'prose') return p.text.trim() ? <div key={i}><Markdown text={p.text} />{last && <span className="stream-caret" />}</div> : null;
        if (p.type === 'done') return null;
        return <ActionRow key={i} kind={p.kind} arg={p.arg} live={last} lines={p.lines} result={last ? null : { ok: true }} calls={calls} onOpen={onOpen} onDiff={onDiff} />;
      })}
      {!s.text && !s.thinking && <p className="text-xs text-ink-4">Reading the request and the project…</p>}
    </div>
  );
});

// ── panel ───────────────────────────────────────────────────────────────
export function AgentPanel({ state, stream, calls, actions, busy, autoApprove, setAutoApprove, composerRef }) {
  const listRef = useRef(null);
  const stick = useRef(true);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState([]);
  const fileInput = useRef(null);
  const { messages, steps, status, detail, permission, inputReq } = state;
  const docsMode = state.project?.project_mode === 'docs';

  const onGrow = useCallback(() => { const el = listRef.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, []);
  useLayoutEffect(() => { const el = listRef.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [messages, permission, inputReq]);

  const submit = (e) => {
    e?.preventDefault();
    if (busy || (!draft.trim() && !files.length)) return;
    actions.send(draft, files);
    setDraft(''); setFiles([]);
    stick.current = true;
  };

  const empty = messages.length === 0;
  const lastPlanIdx = messages.findLastIndex ? messages.findLastIndex((m) => m.kind === 'plan') : -1;

  return (
    <aside className="h-full flex flex-col bg-panel min-h-0" aria-label="Agent">
      <div className="h-11 flex-none flex items-center gap-2 px-4 border-b border-line">
        <h2 className="text-[14px] font-semibold text-ink">Agent</h2>
        <span className="text-2xs text-ink-3 truncate">{busy ? (detail ? detail.replace(/\.\.\.$|…$/, '') : 'Working') : docsMode ? 'Ask about your documents' : 'Ready'}</span>
        {busy && <button className="ml-auto icon-btn" title="Stop" onClick={actions.stop}><Square size={12} /></button>}
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4"
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        {empty && (
          <div className="pt-6">
            <h3 className="text-[17px] font-semibold text-ink tracking-[-0.01em]">{docsMode ? 'Ask your documents anything' : 'What should we build?'}</h3>
            <p className="mt-1.5 text-xs text-ink-3 leading-relaxed">
              {docsMode ? 'Attach PDFs, text or markdown and ask questions. Large documents are read in chunks, so nothing is cut off.'
                : 'Describe the program or the change. The agent proposes a short plan, writes the files once you approve, checks them automatically and fixes what it finds.'}
            </p>
            {!docsMode && (
              <div className="mt-4 space-y-1.5">
                {['A command-line todo app with priorities, due dates and JSON storage', 'Add input validation and tests to the existing code', 'Explain how this codebase is structured'].map((s) => (
                  <button key={s} className="w-full text-left text-xs text-ink-2 rounded-[5px] border border-line px-3 py-2 hover:border-line-2 hover:bg-hover" onClick={() => { setDraft(s); composerRef.current?.focus(); }}>{s}</button>
                ))}
              </div>
            )}
          </div>
        )}
        {messages.map((m, i) => {
          if (m.role === 'user') {
            return (
              <div key={m.id} className="flex justify-end anim-in">
                <div className="max-w-[88%] rounded-[6px] rounded-br-[2px] bg-raised border border-line px-3 py-2 text-[14.5px] text-ink whitespace-pre-wrap leading-[1.55]">
                  {m.text}
                  {m.attachments?.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{m.attachments.map((a) => <span key={a} className="text-2xs text-ink-3 inline-flex items-center gap-1"><Paperclip size={10} />{a}</span>)}</div>}
                </div>
              </div>
            );
          }
          if (m.role === 'system') {
            return <div key={m.id} className="flex gap-2 items-start text-xs text-danger-soft rounded-[5px] border border-danger/35 bg-danger-tint px-3 py-2 anim-in"><TriangleAlert size={13} className="mt-0.5 flex-none" />{m.text}</div>;
          }
          if (m.role === 'checks') return <ChecksNote key={m.id} data={m.data} />;
          if (m.kind === 'plan') {
            return <PlanCard key={m.id} msg={m} steps={i === lastPlanIdx ? steps : []} status={i === lastPlanIdx ? status : ''} onApprove={actions.approve} calls={calls} onOpen={actions.openFile} />;
          }
          return <AgentTurn key={m.id} msg={m} calls={calls} onOpen={actions.openFile} onDiff={actions.openDiff} />;
        })}
        <StreamingTurn stream={stream} calls={calls} onOpen={actions.openFile} onDiff={actions.openDiff} onGrow={onGrow} />

        {permission && (
          <div className="rounded-[6px] border border-brass/50 bg-brass-tint px-3.5 py-3 anim-in">
            <div className="flex items-center gap-2 text-[14.5px] font-medium text-ink"><ShieldCheck size={15} className="text-brass" /> Permission needed</div>
            <p className="mt-1 text-xs text-ink-2">{permission.question}</p>
            <div className="mt-2.5 flex gap-2">
              <button className="btn btn-primary h-7" onClick={() => actions.respondPermission(true)}>Allow</button>
              <button className="btn h-7" onClick={() => actions.respondPermission(false)}>Deny</button>
            </div>
          </div>
        )}
        {inputReq && (
          <div className="rounded-[6px] border border-line-2 bg-raised px-3.5 py-3 anim-in">
            <div className="flex items-center gap-2 text-[14.5px] font-medium text-ink"><SquareTerminal size={15} className="text-brass" /> The program is waiting for input</div>
            <p className="mt-1 text-xs text-ink-3">{inputReq.prompt || 'Type a reply in the Terminal panel.'}</p>
            <button className="mt-2 btn h-7" onClick={actions.cancelInput}>Stop the program</button>
          </div>
        )}
      </div>

      <form onSubmit={submit} className="flex-none p-3 border-t border-line">
        {files.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {files.map((f, i) => (
              <span key={i} className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-[4px] bg-raised border border-line text-2xs text-ink-2">
                <Paperclip size={11} className="text-brass" /><span className="max-w-[140px] truncate">{f.name}</span>
                <button type="button" className="icon-btn w-5 h-5" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}><X size={11} /></button>
              </span>
            ))}
          </div>
        )}
        <div className="rounded-[6px] border border-line-2 bg-bg focus-within:border-brass focus-within:shadow-[0_0_0_3px_var(--brass-tint)] transition-[border-color,box-shadow]">
          <textarea ref={composerRef} rows={2} value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={busy ? 'The agent is working — you can follow up when it finishes' : docsMode ? 'Ask about your documents…' : 'Describe what to build or change…'}
            className="w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-[14.5px] leading-[1.5] max-h-48 min-h-[44px] outline-none" />
          <div className="flex items-center gap-1 px-1.5 pb-1.5">
            <input ref={fileInput} type="file" multiple hidden onChange={(e) => { setFiles((x) => [...x, ...Array.from(e.target.files || [])]); e.target.value = ''; }} />
            <button type="button" className="icon-btn" title="Attach documents" onClick={() => fileInput.current?.click()}><Paperclip size={14} /></button>
            {!docsMode && (
              <label className="flex items-center gap-1.5 text-2xs text-ink-3 px-1.5 h-6 rounded hover:bg-hover select-none whitespace-nowrap" title="Start building as soon as the plan is ready">
                <input type="checkbox" className="accent-[var(--brass)]" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} />
                Auto-approve plan
              </label>
            )}
            <span className="flex-1" />
            <button type="submit" disabled={busy || (!draft.trim() && !files.length)} className="w-7 h-7 rounded-[5px] bg-brass text-brass-ink flex items-center justify-center disabled:opacity-35 disabled:bg-line-2 disabled:text-ink-3 transition-colors" aria-label="Send" title="Send (Enter) · new line (Shift+Enter)">
              <ArrowUp size={15} strokeWidth={2.25} />
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
