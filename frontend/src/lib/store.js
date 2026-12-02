import { useSyncExternalStore } from 'react';

/**
 * Tiny external store. High-frequency data (streamed tokens, terminal output)
 * lives here instead of React state, so only the component that displays it
 * re-renders — and at most once per animation frame.
 */
export function createStore(initial) {
  let state = initial;
  let pending = null;
  let frame = 0;
  const listeners = new Set();
  const emit = () => listeners.forEach((l) => l());

  return {
    get: () => state,
    set(next) {
      // a reset wins over updates still waiting for the next frame
      pending = null;
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      state = typeof next === 'function' ? next(state) : next;
      emit();
    },
    /** Batch updates: fn(state) is applied, listeners notified once per frame. */
    batch(fn) {
      pending = pending ? ((p) => (s) => fn(p(s)))(pending) : fn;
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          const apply = pending;
          pending = null;
          if (apply) {
            state = apply(state);
            emit();
          }
        });
      }
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export function useStore(store, selector = (s) => s) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}
