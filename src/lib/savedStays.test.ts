import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSaved, toggleId } from './savedStays';

test('parseSaved keeps only short string ids', () => {
  assert.deepEqual(parseSaved('["a",1,"",null,"b"]'), ['a', 'b']);
  assert.deepEqual(parseSaved('{"a":1}'), []);
  assert.deepEqual(parseSaved('not json'), []);
  assert.deepEqual(parseSaved(null), []);
});

test('toggleId adds newest first and removes on second tap', () => {
  assert.deepEqual(toggleId(['a'], 'b'), ['b', 'a']);
  assert.deepEqual(toggleId(['b', 'a'], 'b'), ['a']);
});
