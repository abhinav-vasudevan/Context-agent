import { useSyncExternalStore } from 'react';

/** Light ("bright", default) or dark theme, remembered per browser. */
const KEY = 'ca.theme';
const listeners = new Set();

function read() {
  try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
}

export function applyTheme(theme = read()) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#131419' : '#f4f4f0');
}

export function setTheme(theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* storage unavailable */ }
  applyTheme(theme);
  listeners.forEach((l) => l());
}

export function useTheme() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, read);
}

/** A theme colour as a CSS colour string, for canvas drawing. */
export function themeColor(channelVar, alpha = 1) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(channelVar).trim();
  return v ? `rgb(${v} / ${alpha})` : 'transparent';
}
