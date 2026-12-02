import { useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { Maximize2 } from 'lucide-react';
import { basename } from '../lib/util';
import { themeColor, useTheme } from '../lib/theme';

/**
 * Project Brain as a graph: every source file is a node, every real import an
 * edge. Files currently in the model's context are drawn in brass.
 * Loaded lazily — the graph library never touches the initial bundle.
 */
// Folders are told apart by card stock and the palette's ruling blue / baize
// greens; brass is reserved for files in the model's context.
const FOLDER_COLORS = {
  dark: ['#9b87ff', '#e9e9e3', '#c5f03d', '#ff8a6e', '#9aa0ab', '#86a8ff', '#e0b45a'],
  light: ['#5b3cf0', '#111318', '#4d7a00', '#de4226', '#6b6f7a', '#2f5bd3', '#8a5a00'],
};

export default function BrainGraph({ graph, inContext, onOpen, calls }) {
  const wrap = useRef(null);
  const fg = useRef(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [hover, setHover] = useState(null);
  const theme = useTheme();
  const col = useMemo(() => ({
    bg: themeColor('--c-bg'), link: themeColor('--c-text-3', 0.3), linkHover: themeColor('--c-brass', 0.95),
    live: themeColor('--c-brass'), label: themeColor('--c-text-2'), liveLabel: themeColor('--c-brass-2'), edge: themeColor('--c-bg', 0.9),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [theme]);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const folders = new Map();
    const nodes = (graph?.nodes || []).map((n) => {
      const top = n.id.includes('/') ? n.id.split('/')[0] : '·';
      const palette = FOLDER_COLORS[theme] || FOLDER_COLORS.light;
      if (!folders.has(top)) folders.set(top, palette[folders.size % palette.length]);
      return { id: n.id, lines: n.lines, symbols: n.symbols.length, color: folders.get(top), folder: top };
    });
    const ids = new Set(nodes.map((n) => n.id));
    const links = (graph?.links || []).filter((l) => ids.has(l.source) && ids.has(l.target)).map((l) => ({ ...l }));
    return { nodes, links, folders: [...folders.entries()] };
  }, [graph, theme]);

  const neighbours = useMemo(() => {
    const m = new Map();
    data.links.forEach((l) => {
      const s = typeof l.source === 'object' ? l.source.id : l.source;
      const t = typeof l.target === 'object' ? l.target.id : l.target;
      if (!m.has(s)) m.set(s, new Set());
      if (!m.has(t)) m.set(t, new Set());
      m.get(s).add(t); m.get(t).add(s);
    });
    return m;
  }, [data]);

  const fitted = useRef(false);
  useEffect(() => { fitted.current = false; }, [data]);

  if (!graph) return <div className="h-full flex items-center justify-center text-xs text-ink-3">Loading the Project Brain…</div>;
  if (!data.nodes.length) return <div className="h-full flex items-center justify-center text-xs text-ink-3">No source files yet. The graph fills in as files are written.</div>;

  const focus = hover ? neighbours.get(hover) || new Set() : null;

  return (
    <div ref={wrap} className="relative h-full w-full bg-bg overflow-hidden">
      <ForceGraph2D
        ref={fg}
        width={size.w}
        height={size.h}
        graphData={data}
        backgroundColor={col.bg}
        cooldownTicks={120}
        onEngineStop={() => { if (!fitted.current) { fitted.current = true; fg.current?.zoomToFit(300, 70); } }}
        nodeRelSize={4}
        linkColor={(l) => {
          const s = typeof l.source === 'object' ? l.source.id : l.source;
          const t = typeof l.target === 'object' ? l.target.id : l.target;
          return hover && (s === hover || t === hover) ? col.linkHover : col.link;
        }}
        linkWidth={(l) => (hover && ((l.source.id || l.source) === hover || (l.target.id || l.target) === hover) ? 1.6 : 0.8)}
        linkDirectionalArrowLength={3.5}
        linkDirectionalArrowRelPos={0.92}
        onNodeHover={(n) => setHover(n ? n.id : null)}
        onNodeClick={(n) => onOpen(n.id)}
        nodeCanvasObject={(node, ctx, scale) => {
          const r = 3 + Math.min(9, Math.sqrt(node.lines || 1) / 2.2);
          const dim = focus && node.id !== hover && !focus.has(node.id);
          const live = inContext.has(node.id);
          ctx.globalAlpha = dim ? 0.25 : 1;
          ctx.beginPath();
          ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
          ctx.fillStyle = live ? col.live : node.color;
          ctx.fill();
          ctx.lineWidth = 1 / scale; ctx.strokeStyle = col.edge; ctx.stroke();
          if (node.id === hover) { ctx.lineWidth = 2 / scale; ctx.strokeStyle = col.live; ctx.stroke(); }
          if (scale > 1.2 || node.id === hover || live) {
            const label = `${calls ? calls.get(node.id) + ' ' : ''}${basename(node.id)}`;
            ctx.font = `${13 / scale}px "Archivo Variable", sans-serif`;
            ctx.fillStyle = live ? col.liveLabel : col.label;
            ctx.textAlign = 'center';
            ctx.fillText(label, node.x, node.y + r + 10 / scale);
          }
          ctx.globalAlpha = 1;
        }}
        nodePointerAreaPaint={(node, color, ctx) => {
          const r = 4 + Math.min(9, Math.sqrt(node.lines || 1) / 2.2);
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, 2 * Math.PI); ctx.fill();
        }}
      />
      <div className="absolute top-3 left-3 rounded-[5px] border border-line bg-panel/95 px-3 py-2 text-2xs text-ink-3 space-y-1 pointer-events-none">
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-brass" /> In the model's context</div>
        {data.folders.slice(0, 6).map(([f, c]) => (
          <div key={f} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} /> {f === '·' ? 'project root' : f}</div>
        ))}
      </div>
      {hover && (
        <div className="absolute bottom-3 left-3 rounded-[5px] border border-line bg-panel px-3 py-2 text-xs">
          <div className="mono text-ink">{hover}</div>
          <div className="text-2xs text-ink-3 tnum">{(neighbours.get(hover) || new Set()).size} connected files · click to open</div>
        </div>
      )}
      <button className="absolute top-3 right-3 btn h-7" onClick={() => fg.current?.zoomToFit(400, 60)}><Maximize2 size={12} /> Fit</button>
    </div>
  );
}
