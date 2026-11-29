import { test } from 'node:test';
import assert from 'node:assert';
import { isStaleBuildError, reloadOnce } from './staleBuild';

test('recognises the errors a deleted chunk produces in each browser', () => {
  for (const m of [
    'Failed to fetch dynamically imported module: https://mycollegegenie.in/assets/NotesBrowsePage-x.js',
    'Importing a module script failed.',
    'error loading dynamically imported module',
    "Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of \"text/html\"",
  ]) assert.ok(isStaleBuildError(new Error(m)), m);
  assert.ok(!isStaleBuildError(new Error('Cannot read properties of undefined')));
  assert.ok(!isStaleBuildError(null));
});

test('reloads once, never in a loop, and not when storage is blocked', () => {
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  let reloads = 0;
  assert.strictEqual(reloadOnce(storage, () => { reloads += 1; }), true);
  assert.strictEqual(reloadOnce(storage, () => { reloads += 1; }), false);
  assert.strictEqual(reloads, 1);
  const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => {} };
  assert.strictEqual(reloadOnce(blocked, () => { reloads += 1; }), false);
  assert.strictEqual(reloads, 1);
});
