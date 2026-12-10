import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSample, samplesFor, sampleStay, SAMPLE_STAYS } from './sampleStays';

test('every sample is marked as a sample and has photos', () => {
  for (const s of SAMPLE_STAYS) { assert.ok(isSample(s.id)); assert.ok(s.photos.length >= 5); assert.equal(s.phone, ''); }
  assert.equal(sampleStay('sample-1')?.area, 'Kamla Nagar');
  assert.equal(sampleStay('abc'), null);
});

test('samplesFor follows the filters', () => {
  assert.ok(samplesFor({}).every((s) => s.type !== 'roommate'));
  assert.ok(samplesFor({ type: 'roommate' }).every((s) => s.type === 'roommate'));
  assert.ok(samplesFor({ gender: 'girls', maxRent: '10000' }).every((s) => s.genderFor === 'girls' && (s.minRent ?? 0) <= 10000));
  assert.deepEqual(samplesFor({ college: 'x' }), []);
  assert.ok(samplesFor({ area: 'kamla' }).length > 0);
});
