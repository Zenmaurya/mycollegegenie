/** After a deploy, a tab opened earlier may ask for code files that no longer exist. One reload fetches the new build. */
export const STALE_RELOAD_KEY = 'mcg-chunk-reload';

const PATTERNS = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Expected a JavaScript.*module script/i;

export const isStaleBuildError = (e: unknown) => !!e && PATTERNS.test(String((e as Error).message ?? e));

/** Reloads unless this tab already did recently (the flag is cleared a little after a good load), so it never loops. */
export function reloadOnce(storage: Pick<Storage, 'getItem' | 'setItem'>, reload: () => void): boolean {
  try {
    if (storage.getItem(STALE_RELOAD_KEY)) return false;
    storage.setItem(STALE_RELOAD_KEY, '1');
  } catch {
    return false; // without storage a loop cannot be ruled out
  }
  reload();
  return true;
}
