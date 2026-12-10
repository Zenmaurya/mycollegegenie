import { useSyncExternalStore } from 'react';

// shortcut: saves live in this browser only (no backend table yet); move to an API when cross-device saves are wanted.
const MAX = 100;

/** Parses stored ids, dropping anything that is not a short string. */
export function parseSaved(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

/** Newest save first; saving again removes it. */
export const toggleId = (list: string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [id, ...list].slice(0, MAX));

const EMPTY: string[] = [];

/** One localStorage list of saved ids, shared by every component that reads it. */
export function makeSavedStore(key: string) {
  const listeners = new Set<() => void>();
  let cache: string[] | null = null;
  const read = (): string[] => {
    if (cache) return cache;
    try { cache = parseSaved(localStorage.getItem(key)); } catch { cache = []; }
    return cache;
  };
  const subscribe = (f: () => void) => {
    listeners.add(f);
    const onStorage = (e: StorageEvent) => { if (e.key === key) { cache = null; f(); } };
    window.addEventListener('storage', onStorage);
    return () => { listeners.delete(f); window.removeEventListener('storage', onStorage); };
  };
  const toggle = (id: string) => {
    cache = toggleId(read(), id);
    try { localStorage.setItem(key, JSON.stringify(cache)); } catch { /* private mode: keep in memory */ }
    listeners.forEach((f) => f());
  };
  const use = () => useSyncExternalStore(subscribe, read, () => EMPTY);
  return { toggle, use };
}

const stays = makeSavedStore('mcg:saved-stays');
export const toggleSaved = stays.toggle;
export const useSavedStays = stays.use;

const exchange = makeSavedStore('mcg:saved-exchange');
export const toggleSavedItem = exchange.toggle;
export const useSavedItems = exchange.use;
