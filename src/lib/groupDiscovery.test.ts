import { test } from 'node:test';
import assert from 'node:assert';
import { policyBadge, activityLine } from './groupDiscovery';

test('policyBadge names who can join', () => {
  assert.strictEqual(policyBadge({ joinPolicy: 'open', collegeName: null, communityName: null }), 'Open');
  assert.strictEqual(policyBadge({ joinPolicy: 'college', collegeName: 'Hansraj', communityName: null }), 'Hansraj only');
  assert.strictEqual(policyBadge({ joinPolicy: 'community', collegeName: null, communityName: 'Enactus' }), 'Enactus members');
  assert.strictEqual(policyBadge({ joinPolicy: 'private', collegeName: null, communityName: null }), null);
});

test('activityLine shows weekly talkers and members', () => {
  assert.strictEqual(activityLine({ active7d: 12, memberCount: 80 }), '12 active this week · 80 members');
  assert.strictEqual(activityLine({ active7d: 0, memberCount: 80 }), '80 members');
  assert.strictEqual(activityLine({ active7d: 0, memberCount: 1 }), '1 member');
});
