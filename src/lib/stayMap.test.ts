import { test } from 'node:test';
import assert from 'node:assert';
import { pinFor } from './stayMap';

test('the lister pin wins over the area guess', () => {
  assert.deepStrictEqual(pinFor({ id: 'a', area: 'Kamla Nagar', lat: 28.5, lng: 77.1 }), { lat: 28.5, lng: 77.1, approx: false });
});

test('a known area gives a stable approximate pin close to its centre', () => {
  const a = pinFor({ id: 'a', area: 'Block C, Kamla  Nagar, Delhi', lat: null, lng: null })!;
  assert.strictEqual(a.approx, true);
  assert.ok(Math.abs(a.lat - 28.681) < 0.003 && Math.abs(a.lng - 77.204) < 0.003);
  assert.deepStrictEqual(pinFor({ id: 'a', area: 'Block C, Kamla  Nagar, Delhi', lat: null, lng: null }), a);
});

test('an unknown area has no pin', () => {
  assert.strictEqual(pinFor({ id: 'a', area: 'Koramangala', lat: null, lng: null }), null);
  assert.strictEqual(pinFor({ id: 'a', area: 'Saketnagar', lat: null, lng: null }), null);
});
