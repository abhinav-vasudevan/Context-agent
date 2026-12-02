// The flat twin of the 3D plan for small screens and reduced motion: the same
// codebase drawn top-down, the linked files marked in violet, and a detail
// callout showing them at full scale, the way a drawing set does it.
import { PLAN, SIZE } from './plan';

const K = 40;
const M = 0.5;
const { tiles, edges, selection, W, D, target } = PLAN;
const sel = new Set(selection);
const X = (x) => (x + W / 2 + M) * K;
const Z = (z) => (z + D / 2 + M) * K;
const S = SIZE * K;

export default function PlanFlat({ className = '' }) {
  const vw = (W + M * 2) * K;
  const vh = (D + M * 2) * K;
  const t = tiles[target];
  const cols = 4;
  const cell = 38;
  const boxW = cols * cell + 24;
  const boxH = Math.ceil(selection.length / cols) * cell + 48;
  const bx = vw - boxW - 8;
  const by = vh + 24;
  return (
    <svg viewBox={`0 0 ${vw} ${vh + boxH + 40}`} className={className} role="img"
      aria-label="A codebase drawn as a plan: files grouped by folder, with the files linked to the one being written marked and shown enlarged in a detail.">
      <rect x="1" y="1" width={vw - 2} height={vh - 2} rx="4" fill="rgb(var(--c-bg))" stroke="rgb(var(--c-text) / .25)" />
      {edges.filter((e) => e.sel).map((e) => (
        <line key={e.k} x1={X(tiles[e.a].x)} y1={Z(tiles[e.a].z)} x2={X(tiles[e.b].x)} y2={Z(tiles[e.b].z)} stroke="rgb(var(--c-violet))" strokeWidth="1.4" />
      ))}
      {tiles.map((tile) => (
        <rect key={tile.id} x={X(tile.x) - S / 2} y={Z(tile.z) - S / 2} width={S} height={S} rx="1.5"
          fill={sel.has(tile.id) ? 'rgb(var(--c-violet) / .22)' : 'rgb(var(--c-bg))'}
          stroke={sel.has(tile.id) ? 'rgb(var(--c-violet))' : 'rgb(var(--c-text) / .55)'} strokeWidth={sel.has(tile.id) ? 1.6 : 1} />
      ))}
      {/* detail callout: a dashed window around the file being written, a leader to the detail */}
      <circle cx={X(t.x)} cy={Z(t.z)} r={S * 1.25} fill="none" stroke="rgb(var(--c-violet))" strokeWidth="1.6" strokeDasharray="4 3" />
      <path d={`M ${X(t.x) + S * 0.9} ${Z(t.z) + S * 0.9} L ${bx + boxW / 2} ${by}`} fill="none" stroke="rgb(var(--c-violet))" strokeWidth="1.2" strokeDasharray="4 3" />
      <rect x={bx} y={by} width={boxW} height={boxH} rx="4" fill="rgb(var(--c-violet) / .06)" stroke="rgb(var(--c-violet))" strokeWidth="1.6" strokeDasharray="6 4" />
      <text x={bx + 12} y={by + 22} fontSize="13" fontWeight="600" fill="rgb(var(--c-text))" style={{ fontFamily: 'var(--font-sans)' }}>Context window</text>
      {selection.map((id, i) => (
        <rect key={id} x={bx + 12 + (i % cols) * cell} y={by + 34 + Math.floor(i / cols) * cell} width={cell - 8} height={cell - 8} rx="2"
          fill="rgb(var(--c-lime))" stroke="rgb(var(--c-text) / .7)" />
      ))}
    </svg>
  );
}
