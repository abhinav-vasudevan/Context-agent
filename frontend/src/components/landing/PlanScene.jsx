/* eslint-disable react-hooks/immutability -- three.js buffers and the per-tile cache are mutated inside useFrame on purpose: that is how R3F animates without re-rendering React. */
// The plan in 3D: a massing model of a codebase. Scroll progress (a
// framer-motion MotionValue read inside useFrame, so React never re-renders)
// drives the story: the context window sweeps the plan, import edges draw in,
// the linked files rise into the window as a full-scale detail, get written
// and checked, and finally the window settles over a project small enough to
// read whole. Rendering pauses while the canvas is off screen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLAN, SIZE, C } from './plan';
import { useTheme } from '../../lib/theme';

const { tiles, edges, selection, districts } = PLAN;
const SEL_INDEX = new Map(selection.map((id, i) => [id, i]));
const SMALL = districts[PLAN.small];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (v, a, b) => clamp01((v - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = THREE.MathUtils.lerp;

// one palette per theme: a white model on paper, or a graphite model on the night sheet
const mkPal = (o) => ({ ...o, col: Object.fromEntries(Object.entries(o.tiles).map(([k, v]) => [k, new THREE.Color(v)])) });
const PALETTES = {
  light: mkPal({
    tiles: { paper: '#fbfbf9', seen: '#dcd3ff', violet: '#8b73ff', lifted: '#ddd5ff', lime: '#c5f03d', red: '#ff7a5c' },
    ink: '#111318', violet: '#5b3cf0', outline: 0.62, grid: 0.07, ambient: 1.9, sun: 1.5,
  }),
  dark: mkPal({
    tiles: { paper: '#24262e', seen: '#3a3170', violet: '#6a52f0', lifted: '#40367e', lime: '#a6cf2c', red: '#e5553a' },
    ink: '#e9e9e3', violet: '#9b87ff', outline: 0.42, grid: 0.06, ambient: 1.5, sun: 1.2,
  }),
};

// detail slots: 4 x 3 above the plan, files drawn at a larger scale
const DETAIL = { y: 2.4, scale: 1.75, cols: 4 };
const SLOT = SIZE * DETAIL.scale + 0.2;
const DETAIL_W = DETAIL.cols * SLOT + 0.24;
const DETAIL_D = Math.ceil(selection.length / DETAIL.cols) * SLOT + 0.24;
function slotOf(i) {
  const col = i % DETAIL.cols;
  const row = Math.floor(i / DETAIL.cols);
  return [-DETAIL_W / 2 + 0.12 + SLOT * (col + 0.5), DETAIL.y, -DETAIL_D / 2 + 0.12 + SLOT * (row + 0.5)];
}
const PROBLEM = 4; // one file fails its first check, then passes

// 12 box edges for a box centred at (x, y0..y1, z) with half size s
function boxEdges(arr, o, x, y0, y1, z, s) {
  const a = x - s, b = x + s, c = z - s, d = z + s;
  const pts = [
    a, y1, c, b, y1, c, b, y1, c, b, y1, d, b, y1, d, a, y1, d, a, y1, d, a, y1, c,
    a, y0, c, b, y0, c, b, y0, c, b, y0, d, b, y0, d, a, y0, d, a, y0, d, a, y0, c,
    a, y0, c, a, y1, c, b, y0, c, b, y1, c, b, y0, d, b, y1, d, a, y0, d, a, y1, d,
  ];
  for (let i = 0; i < 72; i++) arr[o + i] = pts[i];
}

function Model({ progress, pal }) {
  const COL = pal.col;
  const root = useRef();
  const inner = useRef();
  const mesh = useRef();
  const edgeLines = useRef();
  const selLines = useRef();
  const leaders = useRef();
  const frame = useRef();
  const framePlane = useRef();
  const start = useRef(null);

  const N = tiles.length;
  const ARC = 8;
  const geo = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const outlinePos = new Float32Array(N * 72);
    const outlineGeo = new THREE.BufferGeometry();
    outlineGeo.setAttribute('position', new THREE.BufferAttribute(outlinePos, 3));
    const plain = edges.filter((e) => !e.sel);
    const sel = edges.filter((e) => e.sel);
    const mk = (n) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * ARC * 6), 3));
      return g;
    };
    const leaderGeo = new THREE.BufferGeometry();
    leaderGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(selection.length * 6), 3));
    const frameGeo = new THREE.BufferGeometry();
    frameGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * 3), 3));
    return { box, outlineGeo, plain, sel, plainGeo: mk(plain.length), selGeo: mk(sel.length), leaderGeo, frameGeo };
  }, [N]);
  useEffect(() => () => Object.values(geo).forEach((g) => g?.dispose?.()), [geo]);

  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() }), []);
  const cur = useMemo(() => tiles.map((t) => ({ x: t.x, y: 0, z: t.z, s: SIZE / 2, h: t.h })), []);

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    if (start.current == null) start.current = now;
    const intro = now - start.current;
    const p = progress.get();

    // story parameters
    const sweep = 1 - ramp(p, C(1) + 0.1, C(2) + 0.02);            // ground window moving over the plan
    const edgesOn = ramp(p, C(1), C(1) + 0.07);
    const flash = ramp(p, C(2), C(2) + 0.035);
    const rise = ramp(p, C(2) + 0.02, C(2) + 0.13);                // window rises to the detail
    const back = ramp(p, C(4), C(4) + 0.07);                       // files go home
    const fit = ease(ramp(p, C(4) + 0.03, C(4) + 0.13));           // only a small project remains
    const written = ramp(p, C(3) + 0.02, C(3) + 0.15);
    const n = selection.length;

    // the ground window drifts over the plan in the hero and chapter 1
    const gw = { x: Math.sin(now * 0.32) * PLAN.W * 0.28, z: Math.cos(now * 0.23) * PLAN.D * 0.22, w: 3 * 0.42 + 0.14, d: 2 * 0.42 + 0.14, y: 0.02 };
    const detail = { x: 0, z: 0, w: DETAIL_W, d: DETAIL_D, y: DETAIL.y };
    const small = { x: SMALL.x0 + SMALL.w / 2, z: SMALL.z0 + SMALL.dep / 2, w: SMALL.w + 0.24, d: SMALL.dep + 0.24, y: 0.01 };
    const re = ease(rise);
    const f = {};
    for (const k of ['x', 'z', 'w', 'd', 'y']) f[k] = lerp(lerp(gw[k], detail[k], re), small[k], fit);

    // tiles
    const pos = geo.outlineGeo.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const t = tiles[i];
      const grow = easeOut(clamp01((intro - 0.15 - (Math.hypot(t.x, t.z) / 7) * 0.9) / 0.7));
      const si = SEL_INDEX.get(i);
      let x = t.x, z = t.z, y = 0, s = SIZE / 2, h = t.h * grow;
      if (si != null) {
        const li = ease(clamp01(rise * 1.5 - si * 0.04)) * (1 - ease(back));
        const [sx, sy, sz] = slotOf(si);
        x = lerp(t.x, sx, li);
        z = lerp(t.z, sz, li);
        y = lerp(0, sy, li) + Math.sin(Math.PI * li) * 0.5;
        s = lerp(SIZE / 2, (SIZE / 2) * DETAIL.scale, li);
        h = lerp(h, 0.06 + t.h * 0.5, li);
      }
      // the small project stays; everything else sinks away
      if (fit > 0 && t.d !== PLAN.small) {
        const k = clamp01(fit * 1.6 - (Math.hypot(t.x - small.x, t.z - small.z) / 9) * 0.6);
        s *= 1 - k;
        h *= 1 - k;
      }
      const c = cur[i];
      c.x = x; c.y = y; c.z = z; c.s = s; c.h = Math.max(0.0001, h);

      tmp.p.set(x, y, z);
      tmp.s.set(Math.max(0.0001, s * 2), c.h, Math.max(0.0001, s * 2));
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      mesh.current.setMatrixAt(i, tmp.m);
      boxEdges(pos, i * 72, x, y, y + c.h, z, s);

      // colour: what the window sees, the selection, written and checked
      tmp.c.copy(COL.paper);
      const inGround = sweep > 0.02 && Math.abs(t.x - f.x) < f.w / 2 && Math.abs(t.z - f.z) < f.d / 2 && rise < 0.05;
      if (inGround) tmp.c.lerp(COL.seen, sweep);
      if (si != null) {
        tmp.c.lerp(COL.violet, flash * (1 - rise * 0.75));
        if (rise > 0) tmp.c.lerp(COL.lifted, rise * 0.6);
        const at = (si + 1) / (n + 1);
        if (si === PROBLEM) {
          if (written > at) tmp.c.copy(written > 0.9 ? COL.lime : COL.red);
        } else if (written > at) tmp.c.copy(COL.lime);
        if (back > 0) tmp.c.lerp(COL.paper, back);
      }
      if (fit > 0 && t.d === PLAN.small) tmp.c.lerp(COL.seen, fit);
      mesh.current.setColorAt(i, tmp.c);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    geo.outlineGeo.attributes.position.needsUpdate = true;

    // import edges as shallow arcs between the current tops
    const arcs = (list, g) => {
      const a = g.attributes.position.array;
      let o = 0;
      for (const e of list) {
        const A = cur[e.a], B = cur[e.b];
        const ax = A.x, ay = A.y + A.h + 0.01, az = A.z, bx = B.x, by = B.y + B.h + 0.01, bz = B.z;
        if (Math.min(A.s, B.s) < SIZE * 0.04) { for (let k = 0; k < ARC * 6; k++) a[o++] = k % 3 === 0 ? ax : k % 3 === 1 ? ay : az; continue; }
        const up = Math.max(A.y, B.y) / DETAIL.y; // flatten once the files sit in the detail
        const lift = (Math.hypot(bx - ax, bz - az) * 0.2 + 0.06) * (1 - Math.min(1, up));
        let px = ax, py = ay, pz = az;
        for (let k = 1; k <= ARC; k++) {
          const u = k / ARC;
          const x = lerp(ax, bx, u), z = lerp(az, bz, u), y = lerp(ay, by, u) + Math.sin(Math.PI * u) * lift;
          a[o++] = px; a[o++] = py; a[o++] = pz; a[o++] = x; a[o++] = y; a[o++] = z;
          px = x; py = y; pz = z;
        }
      }
      g.attributes.position.needsUpdate = true;
    };
    arcs(geo.plain, geo.plainGeo);
    arcs(geo.sel, geo.selGeo);
    const plainOp = edgesOn * 0.26 * (1 - 0.72 * ramp(p, C(2), C(2) + 0.06)) * (1 - fit);
    edgeLines.current.material.opacity = plainOp;
    selLines.current.material.opacity = Math.max(edgesOn * 0.45 * (1 - fit), flash * (1 - back) * 0.9);

    // leader lines from each file's place on the plan to its place in the detail
    const la = geo.leaderGeo.attributes.position.array;
    selection.forEach((id, i) => {
      const t = tiles[id], c = cur[id];
      la[i * 6] = t.x; la[i * 6 + 1] = t.h * 0.5; la[i * 6 + 2] = t.z;
      la[i * 6 + 3] = c.x; la[i * 6 + 4] = c.y; la[i * 6 + 5] = c.z;
    });
    geo.leaderGeo.attributes.position.needsUpdate = true;
    geo.leaderGeo.computeBoundingSphere();
    leaders.current.computeLineDistances();
    leaders.current.material.opacity = ramp(rise, 0.35, 0.9) * (1 - back) * 0.8;

    // the context window frame: dashed violet, a faint violet sheet inside
    const fa = geo.frameGeo.attributes.position.array;
    const x0 = f.x - f.w / 2, x1 = f.x + f.w / 2, z0 = f.z - f.d / 2, z1 = f.z + f.d / 2;
    [x0, f.y, z0, x1, f.y, z0, x1, f.y, z1, x0, f.y, z1, x0, f.y, z0].forEach((v, i) => { fa[i] = v; });
    geo.frameGeo.attributes.position.needsUpdate = true;
    geo.frameGeo.computeBoundingSphere();
    frame.current.computeLineDistances();
    const show = clamp01(intro / 1.2);
    frame.current.material.opacity = show;
    framePlane.current.position.set(f.x, f.y - 0.005, f.z);
    framePlane.current.scale.set(f.w, f.d, 1);
    framePlane.current.material.opacity = show * lerp(0.08, 0.1, re);

    // a slow turn with scroll, a little parallax with the pointer
    const r = root.current;
    const ty = -0.28 + p * 0.5 + state.pointer.x * 0.06;
    r.rotation.y += (ty - r.rotation.y) * (1 - Math.exp(-4 * dt));
    const k = 1 - Math.exp(-4 * dt);
    r.position.y += (lerp(-0.7, -1.25, re * (1 - fit)) - r.position.y) * k;
    // the last chapter glides over to the small project and draws it larger
    inner.current.position.set(-small.x * fit, 0, -small.z * fit);
    r.scale.setScalar(1 + 1.1 * fit);
  });

  return (
    <group ref={root}>
      <group ref={inner}>
      <instancedMesh ref={mesh} args={[geo.box, undefined, N]} frustumCulled={false}>
        <meshLambertMaterial color="#ffffff" />
      </instancedMesh>
      <lineSegments geometry={geo.outlineGeo} frustumCulled={false}>
        <lineBasicMaterial color={pal.ink} transparent opacity={pal.outline} />
      </lineSegments>
      <lineSegments ref={edgeLines} geometry={geo.plainGeo} frustumCulled={false}>
        <lineBasicMaterial color={pal.ink} transparent opacity={0} depthWrite={false} />
      </lineSegments>
      <lineSegments ref={selLines} geometry={geo.selGeo} frustumCulled={false}>
        <lineBasicMaterial color={pal.violet} transparent opacity={0} depthWrite={false} />
      </lineSegments>
      <lineSegments ref={leaders} geometry={geo.leaderGeo} frustumCulled={false}>
        <lineDashedMaterial color={pal.violet} dashSize={0.06} gapSize={0.05} transparent opacity={0} depthWrite={false} />
      </lineSegments>
      <line ref={frame} geometry={geo.frameGeo} frustumCulled={false}>
        <lineDashedMaterial color={pal.violet} dashSize={0.12} gapSize={0.07} transparent opacity={0} linewidth={2} depthWrite={false} />
      </line>
      <mesh ref={framePlane} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color={pal.violet} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <gridHelper args={[18, 43, pal.ink, pal.ink]} position={[0, -0.002, 0]}>
        <lineBasicMaterial attach="material" color={pal.ink} transparent opacity={pal.grid} depthWrite={false} />
      </gridHelper>
      </group>
    </group>
  );
}

export default function PlanScene({ progress }) {
  const pal = PALETTES[useTheme() === 'dark' ? 'dark' : 'light'];
  const wrap = useRef();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        flat
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [12, 13.2, 14.6], fov: 30, near: 0.1, far: 100 }}
        onCreated={({ camera }) => camera.lookAt(1.1, -0.5, 0.4)}
      >
        <ambientLight intensity={pal.ambient} />
        <directionalLight position={[-4, 10, 6]} intensity={pal.sun} />
        <Model progress={progress} pal={pal} />
      </Canvas>
    </div>
  );
}
