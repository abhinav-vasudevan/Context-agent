// The site plan of an illustrative codebase, shared by the 3D scene and its
// flat SVG twin: folders are districts, files are blocks (height ~ length),
// imports are edges. One file being written plus the files it is linked to
// form the "selection" that rises into the context window.

// chapter k (0..4) of the scroll story starts at progress C(k); the hero is before C(0)
export const C = (k) => 0.1 + 0.18 * k;

export const PITCH = 0.42;
export const SIZE = 0.32;

function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const DISTRICTS = [
  { name: 'src/agent', c: 7, r: 5 }, { name: 'src/brain', c: 5, r: 5 }, { name: 'src/api', c: 6, r: 4 },
  { name: 'tests', c: 6, r: 4 }, { name: 'src/core', c: 7, r: 6 }, { name: 'docs', c: 3, r: 4 },
  { name: 'scripts', c: 4, r: 3 }, { name: 'src/models', c: 5, r: 3 }, { name: 'web', c: 6, r: 3 },
];
const GUTTER = 0.62;

function build() {
  const r = rng(20261202);
  // macro 3 x 3 grid: column widths and row depths from the largest district in each
  const colW = [0, 1, 2].map((ci) => Math.max(...[0, 1, 2].map((ri) => DISTRICTS[ri * 3 + ci].c)) * PITCH);
  const rowD = [0, 1, 2].map((ri) => Math.max(...[0, 1, 2].map((ci) => DISTRICTS[ri * 3 + ci].r)) * PITCH);
  const W = colW.reduce((a, b) => a + b, 0) + GUTTER * 2;
  const D = rowD.reduce((a, b) => a + b, 0) + GUTTER * 2;

  const tiles = [];
  const districts = DISTRICTS.map((d, di) => {
    const ci = di % 3;
    const ri = Math.floor(di / 3);
    const x0 = -W / 2 + colW.slice(0, ci).reduce((a, b) => a + b, 0) + GUTTER * ci;
    const z0 = -D / 2 + rowD.slice(0, ri).reduce((a, b) => a + b, 0) + GUTTER * ri;
    const ids = [];
    for (let row = 0; row < d.r; row++) {
      for (let col = 0; col < d.c; col++) {
        if (r() > 0.87 && ids.length > 2) continue;
        const h = 0.05 + Math.pow(r(), 2.2) * 0.4;
        ids.push(tiles.length);
        tiles.push({ id: tiles.length, d: di, col, row, x: x0 + col * PITCH + PITCH / 2, z: z0 + row * PITCH + PITCH / 2, h });
      }
    }
    return { ...d, x0, z0, w: d.c * PITCH, dep: d.r * PITCH, ids };
  });

  // import edges: mostly inside a folder, a few across folders
  const edges = [];
  const seen = new Set();
  const add = (a, b, sel = false) => {
    if (a === b) return;
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seen.has(k)) { if (sel) edges.find((e) => e.k === k).sel = true; return; }
    seen.add(k);
    edges.push({ a, b, k, sel });
  };
  for (const t of tiles) {
    const own = districts[t.d].ids;
    if (r() < 0.5) {
      const near = own.filter((j) => Math.abs(tiles[j].col - t.col) + Math.abs(tiles[j].row - t.row) <= 3);
      add(t.id, near[Math.floor(r() * near.length)]);
    }
    if (r() < 0.09) {
      const od = districts[Math.floor(r() * districts.length)];
      add(t.id, od.ids[Math.floor(r() * od.ids.length)]);
    }
  }

  // the file being written (in src/agent) and the files linked to it
  const agent = districts[0].ids;
  const target = agent.find((j) => tiles[j].col === 3 && tiles[j].row === 2) ?? agent[Math.floor(agent.length / 2)];
  const pick = (ids, n) => {
    const out = [];
    for (let i = 0; out.length < n && i < 200; i++) {
      const j = ids[Math.floor(r() * ids.length)];
      if (j !== target && !out.includes(j)) out.push(j);
    }
    return out;
  };
  const first = [...pick(agent, 3), ...pick(districts[1].ids, 2), ...pick(districts[4].ids, 2), ...pick(districts[7].ids, 1)];
  first.forEach((j) => add(target, j, true));
  const second = [];
  first.slice(2, 5).forEach((j) => {
    const own = districts[tiles[j].d].ids.filter((k) => k !== target && !first.includes(k) && !second.includes(k));
    const k = own[Math.floor(r() * own.length)];
    if (k != null) { second.push(k); add(j, k, true); }
  });
  const selection = [target, ...first, ...second];

  return { tiles, districts, edges, selection, target, W, D, small: 6 };
}

export const PLAN = build();
