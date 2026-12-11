import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_TYPES } from './communities';
import { isSampleEvent, sampleEvent, sampleEventsFor, SAMPLE_BEYOND, SAMPLE_EVENTS, SAMPLE_SECTIONS } from './sampleEvents';

test('every sample is marked, upcoming, and has no way to register', () => {
  const now = Date.now();
  for (const e of SAMPLE_EVENTS) {
    assert.ok(isSampleEvent(e.id));
    assert.equal(e.register_url, null);
    assert.ok(new Date(e.starts_at).getTime() > now - 24 * 60 * 60 * 1000);
    assert.ok(e.poster_url);
  }
  assert.equal(sampleEvent(SAMPLE_EVENTS[0].id)?.title, SAMPLE_EVENTS[0].title);
  assert.equal(sampleEvent('abc'), null);
  assert.equal(isSampleEvent('abc'), false);
});

test('samples cover every event type except Other', () => {
  const have = new Set(SAMPLE_EVENTS.map((e) => e.type));
  for (const t of EVENT_TYPES) if (t !== 'Other') assert.ok(have.has(t), `no sample for ${t}`);
});

test('sampleEventsFor follows the filters', () => {
  assert.ok(sampleEventsFor({ type: 'Show' }).every((e) => e.type === 'Show'));
  assert.ok(sampleEventsFor({ free: true }).every((e) => e.entry_fee === 0));
  assert.ok(sampleEventsFor({ q: 'exhibition' }).length > 0);
  assert.deepEqual(sampleEventsFor({ q: 'zzzz-nothing' }), []);
  assert.ok(sampleEventsFor({ today: true }).length >= 1);
});

test('sample sections and the outside row hold samples only', () => {
  assert.ok(Object.values(SAMPLE_SECTIONS).flat().every((e) => isSampleEvent(e.id)));
  assert.ok(SAMPLE_BEYOND.length > 0 && SAMPLE_BEYOND.every((e) => e.community.slug === 'around-delhi'));
});
