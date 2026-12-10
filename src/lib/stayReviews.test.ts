import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapReview, mapStay, ratingText, reviewToInput } from './stays';

test('mapStay reads rating and review count', () => {
  const s = mapStay({ id: 'a', rating: '4.6', review_count: '12' });
  assert.equal(s.rating, 4.6);
  assert.equal(s.reviewCount, 12);
  assert.equal(mapStay({ id: 'b' }).rating, null);
  assert.equal(mapStay({ id: 'b' }).reviewCount, 0);
});

test('mapReview and reviewToInput round-trip', () => {
  const r = mapReview({ id: 'r', overall: 4, ratings: { safety: 5 }, tags: ['Noisy'], stay_status: 'current', stay_year: 2026, body: 'b', photos: [], author: { display_name: 'Asha', username: null } });
  assert.equal(r.author.displayName, 'Asha');
  assert.deepEqual(reviewToInput(r), { overall: 4, ratings: { safety: 5 }, tags: ['Noisy'], stay_status: 'current', stay_year: 2026, body: 'b', photos: [] });
  assert.equal(mapReview({ id: 'x' }).author.displayName, 'A student');
});

test('ratingText keeps one decimal', () => {
  assert.equal(ratingText(4), '4.0');
  assert.equal(ratingText(null), null);
});
