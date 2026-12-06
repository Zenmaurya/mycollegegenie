/**
 * Pure helpers for /inbox (no network/env imports so they run in node:test).
 */
export interface Reaction { emoji: string; count: number; mine: boolean; names?: string[] }
export interface ReplyPreview { id: string; senderName: string | null; snippet: string; deleted: boolean; unavailable: boolean }
export interface ChatMessage {
  id: string; mine: boolean; content: string; is_system: number | boolean; created_at: string; senderName?: string; pending?: boolean;
  replyTo?: ReplyPreview | null; editedAt?: string | null; deleted?: boolean; deletedByAdmin?: boolean; reactions?: Reaction[]; mentionsMe?: boolean;
}
export interface InboxNotification { id: string; type: string; itemType: string | null; itemId: string | null; text: string; read: boolean; createdAt: string; actorUsername?: string | null }

export const MAX_MESSAGE = 2000;
export const MAX_GROUP_NAME = 50;
export const WAIT_REASON = 'Wait until they accept your request';

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const dayDiff = (a: Date, b: Date) => Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / 86_400_000);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateLabel = (d: Date, now: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`;

/** List timestamp: time today, "Yesterday", weekday within a week, else "12 Nov" (+ year when not this year). */
export function formatTimeShort(iso: string | null, now: Date = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (sameDay(d, now)) {
    const h = d.getHours();
    return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
  const diff = dayDiff(now, d);
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff < 7) return WEEKDAYS[d.getDay()];
  return dateLabel(d, now);
}

/** Messages (oldest first) grouped under a day label: Today / Yesterday / "12 Nov". */
export function groupByDay<T extends { created_at: string }>(items: T[], now: Date = new Date()): { key: string; label: string; items: T[] }[] {
  const out: { key: string; label: string; items: T[] }[] = [];
  for (const m of items) {
    const d = new Date(m.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const last = out[out.length - 1];
    if (last?.key === key) { last.items.push(m); continue; }
    const diff = dayDiff(now, d);
    out.push({ key, label: diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : dateLabel(d, now), items: [m] });
  }
  return out;
}

/** Where tapping a notification goes. Rejections link to where the owner can fix or retry. */
export function notificationHref(n: Pick<InboxNotification, 'type' | 'itemType' | 'itemId' | 'actorUsername'>): string {
  const profile = n.actorUsername ? `/u/${encodeURIComponent(n.actorUsername)}` : null; // null when the actor is private or gone
  if (n.type === 'connect_request') return '/people?tab=requests';
  if (n.type === 'connect_accepted') return profile ?? '/people?tab=connections';
  if (n.type === 'new_follower') return profile ?? '/people?tab=followers';
  const id = n.itemId ? encodeURIComponent(n.itemId) : '';
  if (!id) return '/inbox';
  if (n.type === 'upload_rejected') return '/notes/upload';
  if (n.type === 'stay_rejected') return '/stays/new'; // the rejected row is deleted, so the owner starts a new listing
  if (n.type === 'job_rejected') return '/jobs/new'; // the rejected row is deleted
  switch (n.itemType) {
    case 'event': return `/events/${id}`; // event_approved / event_rejected: the page shows the status
    case 'job': return `/jobs/${id}`;
    case 'post': return `/post/${id}`;
    case 'resource': return `/notes/${id}`;
    case 'stay': return `/stays/${id}`;
    case 'conversation': return `/inbox/${id}`;
    case 'group': return `/inbox/g/${id}`;
    default: return '/inbox';
  }
}

/** Composer state from the server's verdict: the receiver of a pending request sees Accept/Decline, otherwise canSend decides. */
export function composerState(requestStatus: string, youStarted: boolean, canSend: { ok: boolean; error?: string }): { role: 'receiver' | null; reason: string | null } {
  if (requestStatus === 'pending' && !youStarted) return { role: 'receiver', reason: null };
  return { role: null, reason: canSend.ok ? null : canSend.error ?? WAIT_REASON };
}

/** Merge an older page in front of the latest page, newest copy wins, no duplicates. */
export function mergeMessages(older: ChatMessage[], latest: ChatMessage[]): ChatMessage[] {
  const seen = new Set(latest.map((m) => m.id));
  return [...older.filter((m) => !seen.has(m.id)), ...latest];
}

/** One row of the Chats tab: a 1:1 conversation or a group. */
export interface ChatRow {
  id: string; href: string; name: string; sub: string | null; photoUrl: string | null; group: boolean;
  lastMessage: string | null; lastMessageAt: string | null; unread: boolean; mentionUnread?: boolean;
}
type DirectRow = { id: string; other: { displayName: string; photoUrl: string | null }; listing: { title: string | null } | null; lastMessage: string | null; lastMine?: boolean; lastMessageAt: string | null; unread: boolean };
type GroupRow = { id: string; name: string; photoUrl?: string | null; memberCount: number; lastMessage: string | null; lastMessageAt: string | null; unread: boolean; mentionUnread?: boolean };

/** 1:1 chats and groups in one list, newest activity first. */
export function chatRows(chats: DirectRow[], groups: GroupRow[]): ChatRow[] {
  const rows: ChatRow[] = [
    ...chats.map((c) => ({ id: c.id, href: `/inbox/${c.id}`, name: c.other.displayName, sub: c.listing?.title ?? null, photoUrl: c.other.photoUrl, group: false,
      lastMessage: c.lastMessage && c.lastMine ? `You: ${c.lastMessage}` : c.lastMessage, lastMessageAt: c.lastMessageAt, unread: c.unread })),
    ...groups.map((g) => ({ id: g.id, href: `/inbox/g/${g.id}`, name: g.name, sub: `Group · ${g.memberCount} member${g.memberCount === 1 ? '' : 's'}`, photoUrl: g.photoUrl ?? null, group: true,
      lastMessage: g.lastMessage, lastMessageAt: g.lastMessageAt, unread: g.unread, mentionUnread: !!g.mentionUnread })),
  ];
  const time = (s: string | null) => (s ? new Date(s).getTime() : 0);
  return rows.sort((a, b) => time(b.lastMessageAt) - time(a.lastMessageAt));
}

/** Case-insensitive "contains" over any of the fields; an empty query matches everything. */
export function matchesQuery(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.some((f) => !!f && f.toLowerCase().includes(q));
}

const CLUSTER_MS = 5 * 60_000;
const sameSender = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
  !!a && !!b && !a.is_system && !b.is_system && a.mine === b.mine && (a.senderName ?? '') === (b.senderName ?? '')
  && Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) < CLUSTER_MS;

/** Where a message sits in a run from one sender (within 5 min): joined to the one above and/or below. */
export function clusterPos(list: ChatMessage[], i: number): { top: boolean; bottom: boolean } {
  return { top: sameSender(list[i - 1], list[i]), bottom: sameSender(list[i], list[i + 1]) };
}

/** 1-3 emoji and nothing else: shown large without a bubble. */
export function isEmojiOnly(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 24 || !/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|‍|️|\s)+$/u.test(t)) return false;
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)].filter((s) => s.segment.trim()).length <= 3;
}

/** Splits text into plain parts and http(s) links, so links can be tapped. */
export function linkParts(text: string): { text: string; href?: string }[] {
  return text.split(/((?:https?:\/\/|\bwww\.)[^\s<>"]+[^\s<>".,;:!?)\]'])/g).filter(Boolean)
    .map((p) => (/^https?:\/\//.test(p) ? { text: p, href: p } : /^www\./.test(p) ? { text: p, href: `https://${p}` } : { text: p }));
}

/** The message that gets the "Seen" label: my newest one, only if nothing came after it and they read since. */
export function seenMessageId(messages: ChatMessage[], seenAt: string | null | undefined): string | null {
  const last = [...messages].reverse().find((m) => !m.is_system);
  return last?.mine && seenAt && new Date(seenAt) >= new Date(last.created_at) ? last.id : null;
}
