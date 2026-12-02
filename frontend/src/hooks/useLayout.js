import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** True while the media query matches (re-renders on change). */
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches,
  );
}
import { readLS, writeLS } from '../lib/util';

/** Drag-to-resize a panel. `edge` is the side the handle sits on relative to the panel. */
export function useResizable(key, { initial, min, max, axis = 'x', invert = false }) {
  const [size, setSize] = useState(() => readLS(`ca.size.${key}`, initial));
  const [dragging, setDragging] = useState(false);
  const start = useRef(null);

  const onPointerDown = useCallback((e) => {
    e.preventDefault();
    start.current = { pos: axis === 'x' ? e.clientX : e.clientY, size };
    setDragging(true);
  }, [axis, size]);

  useEffect(() => {
    if (!dragging) return undefined;
    const move = (e) => {
      const pos = axis === 'x' ? e.clientX : e.clientY;
      const delta = (pos - start.current.pos) * (invert ? -1 : 1);
      setSize(Math.min(max, Math.max(min, start.current.size + delta)));
    };
    const up = () => setDragging(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [dragging, axis, invert, min, max]);

  useEffect(() => { if (!dragging) writeLS(`ca.size.${key}`, size); }, [dragging, key, size]);

  const handleProps = {
    onPointerDown,
    className: `resize-handle ${axis === 'x' ? 'v' : 'h'}${dragging ? ' dragging' : ''}`,
    role: 'separator',
    'aria-orientation': axis === 'x' ? 'vertical' : 'horizontal',
    onDoubleClick: () => setSize(initial),
  };
  return [size, handleProps];
}

/** Persisted boolean toggle. */
export function useToggle(key, initial) {
  const [on, setOn] = useState(() => readLS(`ca.toggle.${key}`, initial));
  const set = useCallback((v) => setOn((cur) => {
    const next = typeof v === 'function' ? v(cur) : v;
    writeLS(`ca.toggle.${key}`, next);
    return next;
  }), [key]);
  return [on, set];
}

/** Global keyboard shortcuts: { 'mod+k': fn, 'mod+`': fn } */
export function useHotkeys(map) {
  const ref = useRef(map);
  useEffect(() => { ref.current = map; });
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      const combo = `${mod ? 'mod+' : ''}${e.shiftKey ? 'shift+' : ''}${k}`;
      const fn = ref.current[combo];
      if (fn) {
        e.preventDefault();
        fn(e);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
