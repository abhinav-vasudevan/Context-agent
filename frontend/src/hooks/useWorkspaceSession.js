import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { api } from '../services/api';
import { useWebSocket } from './useWebSocket';
import { createStore } from '../lib/store';
import { lineMarks } from '../lib/diff';
import { BUSY_STATUSES, makeCallNumbers, readLS, writeLS } from '../lib/util';

/**
 * Owns one workspace session: WebSocket events, files and their versions,
 * editor tabs, plan, messages, the Context Tray, checks and the run timeline.
 * Streamed tokens and terminal output live in external stores so typing-speed
 * updates never re-render the whole IDE.
 */

const MAX_TERMINAL_CHARS = 400_000;

function initState(project) {
  const history = (project?.chat_history || []).map((m, i) => ({
    id: `h${i}`, role: m.role === 'user' ? 'user' : 'agent', text: m.content || '', actions: [], ts: null,
  }));
  if (!history.length && project?.original_prompt) {
    history.push({ id: 'h0', role: 'user', text: project.original_prompt, actions: [], ts: null });
  }
  return {
    project,
    status: project?.status || 'idle',
    detail: '',
    files: [],
    contents: {}, // path -> { text, base, prev, loaded }
    changes: {}, // path -> { status: 'A'|'M', added, removed }
    tabs: [],
    active: null,
    steps: project?.plan_steps || [],
    planText: project?.architecture_text || '',
    messages: history,
    context: null,
    checks: [],
    timeline: [],
    permission: null,
    inputReq: null,
    progress: null,
    jump: null, // { path, line } requested scroll target
  };
}

function reducer(state, a) {
  switch (a.type) {
    case 'project':
      return { ...state, project: a.project, steps: a.project?.plan_steps || state.steps, planText: a.project?.architecture_text ?? state.planText };
    case 'status':
      return { ...state, status: a.status, detail: a.detail ?? '', progress: BUSY_STATUSES.has(a.status) ? state.progress : null };
    case 'progress':
      return { ...state, progress: a.progress };
    case 'files':
      return { ...state, files: a.files };
    case 'content': {
      const cur = state.contents[a.path];
      const base = cur ? cur.base : a.initial ? a.text : state.files.includes(a.path) && !a.fromAgent ? a.text : '';
      const next = { ...state.contents, [a.path]: { text: a.text, base, prev: cur ? cur.text : base, loaded: true } };
      let changes = state.changes;
      if (a.fromAgent) {
        const { added, removed } = lineMarks(base, a.text);
        changes = { ...changes, [a.path]: { status: base === '' && !(cur && cur.base) ? 'A' : 'M', added, removed } };
      }
      return { ...state, contents: next, changes };
    }
    case 'deleted': {
      const { [a.path]: gone, ...contents } = state.contents;
      const lines = gone?.base ? gone.base.split('\n').length : 0;
      const changes = { ...state.changes };
      if (gone && gone.base === '') delete changes[a.path];
      else changes[a.path] = { status: 'D', added: 0, removed: lines };
      const tabs = state.tabs.filter((t) => t.path !== a.path);
      return { ...state, contents, changes, tabs, active: tabs.some((t) => t.id === state.active) ? state.active : tabs[tabs.length - 1]?.id ?? null };
    }
    case 'open': {
      const id = a.kind === 'file' ? `file:${a.path}` : a.kind === 'diff' ? `diff:${a.path}` : a.kind;
      const tabs = state.tabs.some((t) => t.id === id) ? state.tabs : [...state.tabs, { id, kind: a.kind, path: a.path }];
      return { ...state, tabs, active: id, jump: a.line ? { path: a.path, line: a.line, at: Date.now() } : state.jump };
    }
    case 'close': {
      const idx = state.tabs.findIndex((t) => t.id === a.id);
      const tabs = state.tabs.filter((t) => t.id !== a.id);
      const active = state.active === a.id ? (tabs[idx] || tabs[idx - 1] || null)?.id ?? null : state.active;
      return { ...state, tabs, active };
    }
    case 'activate':
      return { ...state, active: a.id };
    case 'steps':
      return { ...state, steps: a.steps };
    case 'step': {
      const steps = state.steps.map((s) => (s.step_number === a.step_number ? { ...s, status: a.status } : s));
      return { ...state, steps };
    }
    case 'message':
      return { ...state, messages: [...state.messages, a.message] };
    case 'action': {
      const msgs = [...state.messages];
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === 'agent') { msgs[i] = { ...msgs[i], actions: [...msgs[i].actions, a.action] }; break; }
      }
      let lastTurn = -1;
      state.timeline.forEach((t, i) => { if (t.kind === 'turn') lastTurn = i; });
      const timeline = state.timeline.map((t, i) => (i === lastTurn ? { ...t, actions: (t.actions || 0) + 1 } : t));
      return { ...state, messages: msgs, timeline };
    }
    case 'context':
      return { ...state, context: a.context };
    case 'checks': {
      const at = Date.now();
      return {
        ...state,
        checks: [...state.checks, { ...a.checks, at }],
        messages: [...state.messages, { id: `k${at}`, role: 'checks', data: a.checks, actions: [], ts: at }],
        timeline: [...state.timeline, { id: `c${at}`, kind: 'checks', start: at, end: at, problems: a.checks.problems.length, round: a.checks.round }],
      };
    }
    case 'turn_start':
      return { ...state, timeline: [...state.timeline, { id: `t${a.at}`, kind: 'turn', start: a.at, end: null, actions: 0 }] };
    case 'turn_end': {
      const timeline = state.timeline.map((t) => (t.kind === 'turn' && t.end == null ? { ...t, end: a.at } : t));
      return { ...state, timeline };
    }
    case 'permission':
      return { ...state, permission: a.request };
    case 'input':
      return { ...state, inputReq: a.request };
    default:
      return state;
  }
}

export function useWorkspaceSession(initialProject, { autoPlan = false, events = {} } = {}) {
  const [state, dispatch] = useReducer(reducer, initialProject, initState);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);
  const calls = useMemo(() => makeCallNumbers(state.steps, state.files), [state.steps, state.files]);

  const stream = useMemo(() => createStore({ text: '', thinking: '', active: false, started: 0 }), []);
  const terminal = useMemo(() => createStore({ chunks: [], running: false }), []);
  const [autoApprove, setAutoApproveState] = useReducer((_, v) => v, readLS('ca.autoApprove', true));
  const setAutoApprove = useCallback((v) => { writeLS('ca.autoApprove', v); setAutoApproveState(v); }, []);

  const refreshFiles = useCallback(async () => {
    try {
      const data = await api.listFiles();
      dispatch({ type: 'files', files: data.files || [] });
      return data.files || [];
    } catch {
      return [];
    }
  }, []);

  const loadContent = useCallback(async (path, initial = false) => {
    if (stateRef.current.contents[path]?.loaded && !initial) return;
    try {
      const data = await api.getFile(path);
      dispatch({ type: 'content', path, text: data.content || '', initial: true });
    } catch { /* deleted or binary */ }
  }, []);

  // first load: files, then prefetch small projects so diffs have a baseline
  useEffect(() => {
    let alive = true;
    (async () => {
      const files = await refreshFiles();
      if (!alive) return;
      const src = files.filter((f) => !/\.(png|jpg|jpeg|gif|ico|pdf|zip|woff2?)$/i.test(f));
      if (src.length <= 60) await Promise.all(src.map((f) => loadContent(f, true)));
    })();
    return () => { alive = false; };
  }, [refreshFiles, loadContent]);

  const pushSystem = useCallback((text, tone = 'error') => {
    dispatch({ type: 'message', message: { id: `s${Date.now()}`, role: 'system', tone, text, actions: [], ts: Date.now() } });
  }, []);

  // start planning automatically when arriving from the home screen with a prompt
  const autoPlanned = useRef(false);
  useEffect(() => {
    if (!autoPlan || autoPlanned.current) return;
    const p = initialProject;
    if (p?.original_prompt && !(p.plan_steps || []).length && p.project_mode !== 'docs') {
      autoPlanned.current = true;
      api.generatePlan(p.original_prompt, []).catch((e) => pushSystem(`Planning failed: ${e.message}`));
    }
  }, [autoPlan, initialProject, pushSystem]);

  const eventsRef = useRef(events);
  useEffect(() => { eventsRef.current = events; });

  const fileRefresh = useRef(0);
  const ws = useWebSocket({
    llm_token: (d) => {
      const s = stream.get();
      if (!s.active) {
        stream.set({ text: '', thinking: '', active: true, started: Date.now() });
        dispatch({ type: 'turn_start', at: Date.now() });
      }
      stream.batch((st) => ({ ...st, text: st.text + d.token }));
    },
    llm_thinking: (d) => {
      const s = stream.get();
      if (!s.active) stream.set({ text: '', thinking: '', active: true, started: Date.now() });
      stream.batch((st) => ({ ...st, thinking: st.thinking + d.token }));
    },
    llm_done: (d) => {
      const s = stream.get();
      const text = (d && d.full_text) || s.text;
      const planning = ['planning', 'architecting'].includes(stateRef.current.status);
      if (text && text.trim()) {
        dispatch({ type: 'message', message: { id: `a${Date.now()}`, role: 'agent', kind: planning ? 'plan' : 'turn', text, thinking: s.thinking, actions: [], ts: Date.now(), started: s.started } });
      }
      dispatch({ type: 'turn_end', at: Date.now() });
      stream.set({ text: '', thinking: '', active: false, started: 0 });
    },
    process_stdout: (d) => {
      terminal.batch((t) => appendChunk(t, 'out', d.text));
    },
    process_stderr: (d) => {
      terminal.batch((t) => appendChunk(t, 'err', d.text));
    },
    process_done: () => terminal.batch((t) => ({ ...t, running: false })),
    status: (d) => {
      dispatch({ type: 'status', status: d.status, detail: d.detail });
      if (d.status === 'plan_review') {
        api.getProjectState().then((r) => r.project && dispatch({ type: 'project', project: r.project })).catch(() => {});
      }
    },
    progress: (d) => dispatch({ type: 'progress', progress: d }),
    file_update: (d) => {
      if (d.file_path && typeof d.content === 'string') {
        dispatch({ type: 'content', path: d.file_path, text: d.content, fromAgent: true });
      } else if (d.file_path && d.content === null) {
        dispatch({ type: 'deleted', path: d.file_path });
      }
      clearTimeout(fileRefresh.current);
      fileRefresh.current = setTimeout(refreshFiles, 250);
    },
    step_update: (d) => dispatch({ type: 'step', step_number: d.step_number, status: d.status }),
    plan_update: (d) => dispatch({ type: 'steps', steps: d.steps || d || [] }),
    error: (d) => {
      terminal.batch((t) => appendChunk(t, 'err', `[error] ${d.error}${d.file_path ? ` (${d.file_path})` : ''}\n`));
    },
    permission_request: (d) => dispatch({ type: 'permission', request: d }),
    input_request: (d) => { dispatch({ type: 'input', request: d }); eventsRef.current.onInputRequest?.(d); },
    context_update: (d) => {
      dispatch({ type: 'context', context: { ...d, at: Date.now() } });
    },
    agent_action: (d) => {
      dispatch({ type: 'action', action: d });
    },
    checks: (d) => { dispatch({ type: 'checks', checks: d }); eventsRef.current.onChecks?.(d); },
    pong: () => {},
  });

  // auto-approve: approve and build as soon as a plan is ready
  useEffect(() => {
    if (state.status === 'plan_review' && autoApprove) {
      api.approvePlan().then(() => api.executeAll()).catch((e) => pushSystem(`Could not start the build: ${e.message}`));
    }
  }, [state.status, autoApprove, pushSystem]);

  // ── actions ─────────────────────────────────────────────────────────
  const openFile = useCallback((path, line) => {
    dispatch({ type: 'open', kind: 'file', path, line });
    loadContent(path);
  }, [loadContent]);
  const openDiff = useCallback((path) => { dispatch({ type: 'open', kind: 'diff', path }); loadContent(path); }, [loadContent]);
  const openBrain = useCallback(() => dispatch({ type: 'open', kind: 'brain' }), []);
  const closeTab = useCallback((id) => dispatch({ type: 'close', id }), []);
  const activateTab = useCallback((id) => dispatch({ type: 'activate', id }), []);

  const send = useCallback(async (text, attachments = []) => {
    const st = stateRef.current;
    const msg = text.trim() || (attachments.length ? 'Attached documents.' : '');
    if (!msg) return;
    dispatch({ type: 'message', message: { id: `u${Date.now()}`, role: 'user', text: msg, attachments: attachments.map((f) => f.name), actions: [], ts: Date.now() } });
    const hasPlan = (st.steps || []).length > 0 || st.files.some((f) => !['project_state.json', 'plan.txt', 'architecture.md'].includes(f));
    try {
      if (hasPlan || attachments.length) await api.projectFollowup(msg, attachments);
      else {
        const res = await api.generatePlan(msg, attachments);
        if (res?.plan_steps) dispatch({ type: 'steps', steps: res.plan_steps });
        if (res?.plan_text != null) dispatch({ type: 'project', project: { ...st.project, plan_steps: res.plan_steps, architecture_text: res.plan_text } });
      }
    } catch (e) {
      pushSystem(e.message);
    }
  }, [pushSystem]);

  const approve = useCallback(async () => {
    try { await api.approvePlan(); await api.executeAll(); } catch (e) { pushSystem(`Could not start the build: ${e.message}`); }
  }, [pushSystem]);
  const pause = useCallback(() => api.pauseExecution().catch((e) => pushSystem(e.message)), [pushSystem]);
  const resume = useCallback(() => api.resumeExecution().catch((e) => pushSystem(e.message)), [pushSystem]);
  const retry = useCallback((n = null) => api.retryExecution(n).catch((e) => pushSystem(e.message)), [pushSystem]);
  const stop = useCallback(() => ws.cancel(), [ws]);
  const respondPermission = useCallback(async (granted) => {
    dispatch({ type: 'permission', request: null });
    try { await api.respondPermission(granted); } catch (e) { pushSystem(e.message); }
  }, [pushSystem]);
  const submitInput = useCallback(async (text) => {
    dispatch({ type: 'input', request: null });
    terminal.batch((t) => appendChunk(t, 'in', `${text}\n`));
    try { await api.sendInput(text); } catch (e) { pushSystem(e.message); }
  }, [pushSystem, terminal]);
  const cancelInput = useCallback(async () => {
    dispatch({ type: 'input', request: null });
    try { await api.killProcess(); } catch { /* already stopped */ }
  }, []);
  const clearTerminal = useCallback(() => terminal.set({ chunks: [], running: false }), [terminal]);

  return {
    state, dispatch, stream, terminal, calls, connected: ws.connected,
    autoApprove, setAutoApprove,
    actions: { openFile, openDiff, openBrain, closeTab, activateTab, send, approve, pause, resume, retry, stop, respondPermission, submitInput, cancelInput, refreshFiles, clearTerminal },
  };
}

function appendChunk(t, kind, text) {
  const chunks = t.chunks.length && t.chunks[t.chunks.length - 1].kind === kind
    ? [...t.chunks.slice(0, -1), { kind, text: t.chunks[t.chunks.length - 1].text + text }]
    : [...t.chunks, { kind, text }];
  let total = chunks.reduce((n, c) => n + c.text.length, 0);
  while (total > MAX_TERMINAL_CHARS && chunks.length > 1) total -= chunks.shift().text.length;
  return { chunks, running: kind !== 'in' ? true : t.running };
}
