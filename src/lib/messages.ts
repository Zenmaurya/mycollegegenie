import type { ChatMessage, Reaction } from './inbox';

/** Kept in step with the backend's src/utils/messages.js. */
export const REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🙏'] as const;
export const EDIT_WINDOW_MS = 15 * 60 * 1000;
export const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DELETED_TEXT = 'This message was deleted';
export const REMOVED_TEXT = 'Removed by an admin';

const live = (m: ChatMessage) => !m.is_system && !m.deleted && !m.pending;
const age = (m: ChatMessage, now: number) => now - new Date(m.created_at).getTime();

export function canEdit(m: ChatMessage, now = Date.now()): boolean {
  return m.mine && live(m) && age(m, now) <= EDIT_WINDOW_MS;
}

export function canDeleteForEveryone(m: ChatMessage, isGroupAdmin: boolean, now = Date.now()): boolean {
  return live(m) && ((m.mine && age(m, now) <= DELETE_WINDOW_MS) || isGroupAdmin);
}

/** The @word being typed right before the caret, if any. */
export function mentionQuery(text: string, caret: number): { query: string; start: number } | null {
  const m = /(?:^|\s)@([A-Za-z0-9_.]{0,30})$/.exec(text.slice(0, caret));
  return m ? { query: m[1], start: caret - m[1].length - 1 } : null;
}

export function insertMention(text: string, start: number, caret: number, username: string): { text: string; caret: number } {
  const ins = `@${username} `;
  return { text: text.slice(0, start) + ins + text.slice(caret), caret: start + ins.length };
}

/** Splits text so `@username`s of current members can be highlighted. */
export function mentionParts(text: string, usernames: Set<string>): { text: string; mention?: true }[] {
  const out: { text: string; mention?: true }[] = [];
  let last = 0;
  for (const m of text.matchAll(/(^|\s)@([A-Za-z0-9_.]{3,30})/g)) {
    if (!usernames.has(m[2].toLowerCase())) continue;
    const at = m.index! + m[1].length;
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ text: `@${m[2]}`, mention: true });
    last = at + m[2].length + 1;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Optimistic reaction update: one reaction per person, same emoji toggles off. */
export function toggleReaction(reactions: Reaction[], emoji: string): Reaction[] {
  const was = reactions.find((r) => r.mine)?.emoji;
  const next = reactions.map((r) => (r.mine ? { ...r, count: r.count - 1, mine: false } : r));
  if (was !== emoji) {
    const i = next.findIndex((r) => r.emoji === emoji);
    if (i >= 0) next[i] = { ...next[i], count: next[i].count + 1, mine: true };
    else next.push({ emoji, count: 1, mine: true });
  }
  return next.filter((r) => r.count > 0);
}
