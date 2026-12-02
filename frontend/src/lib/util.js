/** Formatting and small helpers shared across the app. */

export function fmtTokens(n = 0) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

export function fmtDuration(ms = 0) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

export function fmtRelative(date) {
  if (!date) return '';
  const d = new Date(date);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export const basename = (p = '') => p.split('/').pop();
export const dirname = (p = '') => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

/**
 * Call numbers belong to the workspace, not the viewer: planned files are
 * numbered in plan order (C-001, C-002…), then every other file in path
 * order. Any browser showing the same workspace shows the same numbers.
 */
const AGENT_BOOKKEEPING = new Set(['project_state.json', 'plan.txt', 'architecture.md']);
export function makeCallNumbers(steps = [], files = []) {
  const order = [];
  const seen = new Set();
  const add = (p) => { if (p && !seen.has(p) && !AGENT_BOOKKEEPING.has(p)) { seen.add(p); order.push(p); } };
  steps.forEach((s) => add((s.file_path || '').replace(/\\/g, '/').replace(/^\.\//, '')));
  [...files].sort().forEach(add);
  const map = new Map(order.map((p, i) => [p, i + 1]));
  const extra = new Map();
  return {
    get(path) {
      if (!path) return '';
      let n = map.get(path);
      if (!n) {
        if (!extra.has(path)) extra.set(path, order.length + extra.size + 1);
        n = extra.get(path);
      }
      return `C-${String(n).padStart(3, '0')}`;
    },
  };
}

/** Build a nested folder tree from a flat list of POSIX paths. */
export function buildTree(paths) {
  const root = { name: '', path: '', dirs: new Map(), files: [] };
  for (const p of paths) {
    const parts = p.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const name = parts[i];
      if (!node.dirs.has(name)) node.dirs.set(name, { name, path: parts.slice(0, i + 1).join('/'), dirs: new Map(), files: [] });
      node = node.dirs.get(name);
    }
    node.files.push(p);
  }
  return root;
}

export function readLS(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}
export function writeLS(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export const BUSY_STATUSES = new Set([
  'executing', 'generating', 'planning', 'architecting', 'fixing', 'installing', 'testing',
  'scaffolding', 'integrating', 'verifying', 'ingesting', 'processing', 'resuming', 'setup',
]);

/** Split agent text into prose and action blocks (### FILE / EDIT / READ / …). */
const HEADER = /^[ \t]*(?:#{2,4}|\*\*)[ \t]*(FILE|EDIT|DELETE|READ|SEARCH|BRAIN|RUN|DONE)\b[ \t]*:?[ \t]*(.*?)[ \t]*(?:\*\*)?[ \t]*$/gm;
export function splitAgentText(text = '') {
  const parts = [];
  let last = 0;
  let m;
  const heads = [];
  HEADER.lastIndex = 0;
  while ((m = HEADER.exec(text))) heads.push({ index: m.index, end: HEADER.lastIndex, kind: m[1], arg: m[2].replace(/[`*]/g, '').trim() });
  if (!heads.length) return [{ type: 'prose', text }];
  if (heads[0].index > 0) parts.push({ type: 'prose', text: text.slice(0, heads[0].index) });
  heads.forEach((h, i) => {
    const bodyEnd = i + 1 < heads.length ? heads[i + 1].index : text.length;
    const body = text.slice(h.end, bodyEnd);
    if (h.kind === 'DONE') {
      parts.push({ type: 'done', text: (h.arg + '\n' + body).trim() });
    } else {
      const fence = (body.match(/```/g) || []).length;
      // prose after the closing fence of a FILE block
      let trailing = '';
      if (h.kind === 'FILE' && fence >= 2) {
        const lastFence = body.lastIndexOf('```');
        trailing = body.slice(lastFence + 3).replace(/^[^\n]*\n?/, '');
      }
      parts.push({ type: 'action', kind: h.kind, arg: h.arg, open: h.kind === 'FILE' && fence < 2, lines: Math.max(0, body.split('\n').length - 3) });
      if (trailing.trim()) parts.push({ type: 'prose', text: trailing });
    }
    last = bodyEnd;
  });
  void last;
  return parts;
}
