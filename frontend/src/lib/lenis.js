import { useEffect, useRef } from 'react';
import Lenis from 'lenis';

/** Smooth, inertial page scroll for the landing page. Returns a ref to the instance. */
export function useLenis(enabled) {
  const ref = useRef(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
    ref.current = lenis;
    let id;
    const raf = (t) => { lenis.raf(t); id = requestAnimationFrame(raf); };
    id = requestAnimationFrame(raf);
    return () => { cancelAnimationFrame(id); lenis.destroy(); ref.current = null; };
  }, [enabled]);
  return ref;
}

/** Scroll to an element, smoothly through Lenis when it is running. */
export function scrollToEl(lenisRef, el, offset = -72) {
  if (!el) return;
  if (lenisRef?.current) lenisRef.current.scrollTo(el, { offset, duration: 1.2 });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' });
}
