import { useSyncExternalStore } from 'react';

// shortcut: saves live in this browser only (no backend table yet); move to an API when cross-device saves are wanted.
const KEY = 'mcg:saved-stays';
const MAX = 100;
const listeners = new Set<() => void>();
let cache: string[] | null = null;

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

function read(): string[] {
  if (cache) return cache;
  try { cache = parseSaved(localStorage.getItem(KEY)); } catch { cache = []; }
  return cache;
}

function subscribe(f: () => void) {
  listeners.add(f);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; f(); } };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(f); window.removeEventListener('storage', onStorage); };
}

export function toggleSaved(id: string) {
  cache = toggleId(read(), id);
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* private mode: keep in memory */ }
  listeners.forEach((f) => f());
}

const EMPTY: string[] = [];
export const useSavedStays = () => useSyncExternalStore(subscribe, read, () => EMPTY);
