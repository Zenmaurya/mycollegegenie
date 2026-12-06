import { test } from 'node:test';
import assert from 'node:assert';
import { mentionQuery, insertMention, mentionParts, toggleReaction, canEdit, canDeleteForEveryone, EDIT_WINDOW_MS } from './messages';
import { linkParts } from './inbox';

test('mentionQuery finds the @word being typed at the caret', () => {
  assert.deepStrictEqual(mentionQuery('hi @ri', 6), { query: 'ri', start: 3 });
  assert.deepStrictEqual(mentionQuery('@', 1), { query: '', start: 0 });
  assert.strictEqual(mentionQuery('a@b', 3), null);
  assert.strictEqual(mentionQuery('hi @ri there', 12), null);
});

test('insertMention replaces the typed query and puts the caret after a space', () => {
  assert.deepStrictEqual(insertMention('hi @ri', 3, 6, 'riya'), { text: 'hi @riya ', caret: 9 });
  assert.deepStrictEqual(insertMention('@r ok', 0, 2, 'raj'), { text: '@raj  ok', caret: 5 });
});

test('mentionParts highlights only current members, case-insensitively', () => {
  assert.deepStrictEqual(mentionParts('yo @Riya! @ghost', new Set(['riya'])), [
    { text: 'yo ' }, { text: '@Riya', mention: true }, { text: '! @ghost' },
  ]);
  assert.deepStrictEqual(mentionParts('mail a@riya.in', new Set(['riya'])), [{ text: 'mail a@riya.in' }]);
});

test('toggleReaction removes the same emoji and moves to a different one', () => {
  const r = [{ emoji: '❤️', count: 2, mine: true }, { emoji: '😂', count: 1, mine: false }];
  assert.deepStrictEqual(toggleReaction(r, '❤️'), [{ emoji: '❤️', count: 1, mine: false }, { emoji: '😂', count: 1, mine: false }]);
  assert.deepStrictEqual(toggleReaction(r, '😂'), [{ emoji: '❤️', count: 1, mine: false }, { emoji: '😂', count: 2, mine: true }]);
  assert.deepStrictEqual(toggleReaction([{ emoji: '👍', count: 1, mine: true }], '👍'), []);
  assert.deepStrictEqual(toggleReaction([], '🙏'), [{ emoji: '🙏', count: 1, mine: true }]);
});

test('canEdit allows my own live message for 15 minutes', () => {
  const now = Date.parse('2026-12-04T10:00:00Z');
  const at = (min: number) => new Date(now - min * 60000).toISOString();
  const m = { id: 'a', mine: true, content: 'x', is_system: 0, created_at: at(14) };
  assert.strictEqual(EDIT_WINDOW_MS, 15 * 60000);
  assert.strictEqual(canEdit(m, now), true);
  assert.strictEqual(canEdit({ ...m, created_at: at(16) }, now), false);
  assert.strictEqual(canEdit({ ...m, mine: false }, now), false);
  assert.strictEqual(canEdit({ ...m, deleted: true }, now), false);
  assert.strictEqual(canEdit({ ...m, pending: true }, now), false);
});

test('canDeleteForEveryone: mine within 24 h, or any message for a group admin', () => {
  const now = Date.parse('2026-12-04T10:00:00Z');
  const m = { id: 'a', mine: true, content: 'x', is_system: 0, created_at: new Date(now - 23 * 3600000).toISOString() };
  assert.strictEqual(canDeleteForEveryone(m, false, now), true);
  assert.strictEqual(canDeleteForEveryone({ ...m, created_at: new Date(now - 25 * 3600000).toISOString() }, false, now), false);
  assert.strictEqual(canDeleteForEveryone({ ...m, mine: false, created_at: '2020-01-01T00:00:00Z' }, true, now), true);
  assert.strictEqual(canDeleteForEveryone({ ...m, is_system: 1 }, true, now), false);
});

test('linkParts also links www. addresses over https', () => {
  assert.deepStrictEqual(linkParts('see www.mcg.in.'), [{ text: 'see ' }, { text: 'www.mcg.in', href: 'https://www.mcg.in' }, { text: '.' }]);
});
