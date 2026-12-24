import { useSyncExternalStore } from 'react';
import { DEFAULTS, FONTS, settingsSchema, type Settings } from '../core/schema';

/** Kept in localStorage because it is synchronous: a page opens in the right colours and size, with no flash. */
const KEY = 'settings';
let cached: { raw: string | null; value: Settings } = { raw: null, value: DEFAULTS };

export function getSettings(): Settings {
  const raw = localStorage.getItem(KEY);
  if (raw === cached.raw) return cached.value;
  let json: unknown = {};
  try { json = JSON.parse(raw ?? '{}'); } catch { /* damaged settings fall back to the defaults */ }
  cached = { raw, value: settingsSchema.catch(DEFAULTS).parse(json) };
  return cached.value;
}
export function applySettings(s = getSettings()) {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.style.setProperty('--read-font', `'${s.font === 'literata' || s.font === 'grotesk' ? `${FONTS[s.font]} Variable` : FONTS[s.font]}'`);
  root.style.setProperty('--read-size', `${s.size}px`);
  root.style.setProperty('--read-spacing', String(s.spacing));
  root.style.setProperty('--read-width', `${s.width}ch`);
}

const listeners = new Set<() => void>();
function subscribe(f: () => void) {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** Applies the settings now, and again whenever another ClearPage tab changes them. */
export function followSettings() {
  applySettings();
  addEventListener('storage', () => { applySettings(); listeners.forEach((f) => f()); });
}
export function updateSettings(patch: Partial<Settings>) {
  localStorage.setItem(KEY, JSON.stringify(settingsSchema.parse({ ...getSettings(), ...patch })));
  applySettings();
  listeners.forEach((f) => f());
}
export function useSettings() {
  return [useSyncExternalStore(subscribe, getSettings), updateSettings] as const;
}
