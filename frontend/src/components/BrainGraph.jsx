import { useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { Maximize2 } from 'lucide-react';
import { basename } from '../lib/util';

/**
 * Project Brain as a graph: every source file is a node, every real import an
 * edge. Files currently in the model's context are drawn in brass.
 * Loaded lazily — the graph library never touches the initial bundle.
 */
// Folders are told apart by tones of card stock and ink from the Card Catalog
// palette; brass is reserved for files in the model's context.
const FOLDER_COLORS = ['#ede4cf', '#bcae95', '#8b7c6b', '#d9cdb4', '#a3917a', '#6f604f', '#c8b896'];

export default function BrainGraph({ graph, inContext, onOpen, calls }) {
  const wrap = useRef(null);
  const fg = useRef(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const folders = new Map();
    const nodes = (graph?.nodes || []).map((n) => {
      const top = n.id.includes('/') ? n.id.split('/')[0] : '·';
      if (!folders.has(top)) folders.set(top, FOLDER_COLORS[folders.size % FOLDER_COLORS.length]);
      return { id: n.id, lines: n.lines, symbols: n.symbols.length, color: folders.get(top), folder: top };
    });
    const ids = new Set(nodes.map((n) => n.id));
    const links = (graph?.links || []).filter((l) => ids.has(l.source) && ids.has(l.target)).map((l) => ({ ...l }));
    return { nodes, links, folders: [...folders.entries()] };
  }, [graph]);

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
        backgroundColor="#15110e"
        cooldownTicks={120}
        onEngineStop={() => { if (!fitted.current) { fitted.current = true; fg.current?.zoomToFit(300, 70); } }}
        nodeRelSize={4}
        linkColor={(l) => {
          const s = typeof l.source === 'object' ? l.source.id : l.source;
          const t = typeof l.target === 'object' ? l.target.id : l.target;
          return hover && (s === hover || t === hover) ? 'rgba(216,176,106,0.9)' : 'rgba(188,174,149,0.22)';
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
          ctx.fillStyle = live ? '#c49a52' : node.color;
          ctx.fill();
          ctx.lineWidth = 1 / scale; ctx.strokeStyle = 'rgba(15,12,10,0.9)'; ctx.stroke();
          if (node.id === hover) { ctx.lineWidth = 1.5 / scale; ctx.strokeStyle = '#fff4dc'; ctx.stroke(); }
          if (scale > 1.2 || node.id === hover || live) {
            const label = `${calls ? calls.get(node.id) + ' ' : ''}${basename(node.id)}`;
            ctx.font = `${11 / scale}px "Schibsted Grotesk", sans-serif`;
            ctx.fillStyle = live ? '#e9cf9c' : '#bcae95';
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
      <div className="absolute top-3 left-3 rounded-lg border border-line bg-panel/95 px-3 py-2 text-2xs text-ink-3 space-y-1 pointer-events-none">
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-brass" /> In the model's context</div>
        {data.folders.slice(0, 6).map(([f, c]) => (
          <div key={f} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} /> {f === '·' ? 'project root' : f}</div>
        ))}
      </div>
      {hover && (
        <div className="absolute bottom-3 left-3 rounded-lg border border-line bg-panel px-3 py-2 text-xs">
          <div className="mono text-ink">{hover}</div>
          <div className="text-2xs text-ink-3 tnum">{(neighbours.get(hover) || new Set()).size} connected files · click to open</div>
        </div>
      )}
      <button className="absolute top-3 right-3 btn h-7" onClick={() => fg.current?.zoomToFit(400, 60)}><Maximize2 size={12} /> Fit</button>
    </div>
  );
}
