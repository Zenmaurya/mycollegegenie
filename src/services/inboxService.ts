import { fetchWithAuth } from '../lib/apiClient';
import type { ChatMessage, InboxNotification } from '../lib/inbox';
import type { DiscoverGroup, GroupInfo, GroupInput, JoinPolicy, PolicyOptions } from '../lib/groupDiscovery';

export interface Conversation {
  id: string; kind: 'listing' | 'direct'; requestStatus: 'accepted' | 'pending';
  /** id and username are null for anonymous listing chats */
  other: { id: string | null; username: string | null; displayName: string; photoUrl: string | null };
  listing: { type: string; id: string; title: string | null; photo: string | null } | null;
  lastMessage: string | null; lastMine?: boolean; lastMessageAt: string | null; unread: boolean;
}
export interface GroupSummary { id: string; name: string; photoUrl?: string | null; memberCount: number; unread: boolean; mentionUnread?: boolean; lastMessage: string | null; lastMessageAt: string | null }
export interface PickPerson { id: string; username: string | null; displayName: string; photoUrl: string | null }
export interface GroupMember extends PickPerson { role: 'admin' | 'member'; me: boolean }
export interface GroupThread {
  group: { id: string; name: string; photoUrl?: string | null; myRole: 'admin' | 'member'; description: string | null; category: string | null; joinPolicy: JoinPolicy; communityId: string | null };
  members: GroupMember[]; hasMore: boolean; messages: ChatMessage[];
}
export interface GroupPreview { group: GroupInfo; canJoin: boolean; reason: string | null; messages: ChatMessage[] }
export type ConversationHeader = Pick<Conversation, 'id' | 'kind' | 'requestStatus' | 'other' | 'listing'>;
export interface MessagesPage {
  status: string; kind: 'listing' | 'direct'; requestStatus: string; hasMore: boolean; messages: ChatMessage[];
  conversation: ConversationHeader; youStarted: boolean; canSend: { ok: boolean; error?: string }; seenAt?: string | null;
}
/** conversationId is set (and id null) for an anonymously blocked listing partner */
export type BlockedPerson = Conversation['other'] & { conversationId?: string };
export interface UnreadCounts { notifications: number; chats: number; requests: number }

// fetchWithAuth caches GETs for 30s; polling needs a fresh read, so every GET carries a unique `_`.
const fresh = (path: string) => `${path}${path.includes('?') ? '&' : '?'}_=${Date.now()}`;
const post = (path: string, body?: unknown) => fetchWithAuth(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const conv = (id: string) => `/api/chat/conversations/${encodeURIComponent(id)}`;
const grp = (id: string) => `/api/chat/groups/${encodeURIComponent(id)}`;
export type ThreadKind = 'dm' | 'group';
const msg = (kind: ThreadKind, id: string, mid: string) => `${kind === 'dm' ? conv(id) : grp(id)}/messages/${encodeURIComponent(mid)}`;

export const InboxService = {
  conversations: async (box: 'chats' | 'requests'): Promise<Conversation[]> => (await fetchWithAuth(fresh(`/api/chat/conversations?box=${box}`))).items ?? [],
  start: (target: { listingType: string; listingId: string } | { userId: string }): Promise<{ id: string; requestStatus: string }> => post('/api/chat/conversations', target),
  messages: (id: string, before?: string): Promise<MessagesPage> => fetchWithAuth(fresh(`${conv(id)}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`)),
  send: (id: string, content: string, replyToId?: string): Promise<{ success: true; messageId: string }> => post(`${conv(id)}/messages`, { content, ...(replyToId ? { replyToId } : {}) }),
  accept: (id: string) => post(`${conv(id)}/accept`),
  decline: (id: string) => post(`${conv(id)}/decline`),
  shareContact: (id: string) => post(`${conv(id)}/share-contact`),
  blockConversation: (id: string) => post(`${conv(id)}/block`),
  unblockConversation: (id: string) => fetchWithAuth(`${conv(id)}/block`, { method: 'DELETE' }),
  reportConversation: (id: string, reason: string, note?: string, messageId?: string) => post(`${conv(id)}/report`, { reason, ...(note ? { note } : {}), ...(messageId ? { messageId } : {}) }),
  block: (userId: string) => post('/api/chat/blocks', { userId }),
  unblock: (userId: string) => fetchWithAuth(`/api/chat/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  blocks: async (): Promise<BlockedPerson[]> => (await fetchWithAuth(fresh('/api/chat/blocks'))).items ?? [],

  groups: async (): Promise<GroupSummary[]> => (await fetchWithAuth(fresh('/api/chat/groups'))).items ?? [],
  addable: async (groupId?: string): Promise<PickPerson[]> => (await fetchWithAuth(fresh(`/api/chat/groups/addable${groupId ? `?groupId=${encodeURIComponent(groupId)}` : ''}`))).items ?? [],
  createGroup: (input: GroupInput): Promise<{ id: string }> => post('/api/chat/groups', input),
  groupThread: (id: string, before?: string): Promise<GroupThread> => fetchWithAuth(fresh(`${grp(id)}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`)),
  sendGroup: (id: string, content: string, replyToId?: string) => post(`${grp(id)}/messages`, { content, ...(replyToId ? { replyToId } : {}) }),
  editMessage: (kind: ThreadKind, id: string, mid: string, content: string) => fetchWithAuth(msg(kind, id, mid), { method: 'PATCH', body: JSON.stringify({ content }) }),
  deleteMessage: (kind: ThreadKind, id: string, mid: string, scope: 'me' | 'everyone') => fetchWithAuth(`${msg(kind, id, mid)}?for=${scope}`, { method: 'DELETE' }),
  react: (kind: ThreadKind, id: string, mid: string, emoji: string) => fetchWithAuth(`${msg(kind, id, mid)}/reaction`, { method: 'PUT', body: JSON.stringify({ emoji }) }),
  unreact: (kind: ThreadKind, id: string, mid: string) => fetchWithAuth(`${msg(kind, id, mid)}/reaction`, { method: 'DELETE' }),
  updateGroup: (id: string, input: Partial<GroupInput> & { photoUrl?: string | null }) => fetchWithAuth(grp(id), { method: 'PATCH', body: JSON.stringify(input) }),
  discoverGroups: async (limit?: number): Promise<DiscoverGroup[]> => (await fetchWithAuth(fresh(`/api/chat/groups/discover${limit ? `?limit=${limit}` : ''}`))).items ?? [],
  groupPreview: (id: string): Promise<GroupPreview> => fetchWithAuth(fresh(`${grp(id)}/preview`)),
  joinGroup: (id: string): Promise<{ id: string }> => post(`${grp(id)}/join`),
  policyOptions: (): Promise<PolicyOptions> => fetchWithAuth(fresh('/api/chat/groups/policy-options')),
  addMembers: (id: string, userIds: string[]) => post(`${grp(id)}/members`, { userIds }),
  removeMember: (id: string, userId: string) => fetchWithAuth(`${grp(id)}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  makeAdmin: (id: string, userId: string) => post(`${grp(id)}/admins/${encodeURIComponent(userId)}`),
  leaveGroup: (id: string) => post(`${grp(id)}/leave`),
  reportGroup: (id: string, reason: string, note?: string, userId?: string, messageId?: string) => post(`${grp(id)}/report`, { reason, ...(note ? { note } : {}), ...(userId ? { userId } : {}), ...(messageId ? { messageId } : {}) }),

  notifications: (cursor?: string): Promise<{ items: InboxNotification[]; nextCursor: string | null }> =>
    fetchWithAuth(fresh(`/api/notifications${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`)),
  unreadCount: (): Promise<UnreadCounts> => fetchWithAuth(fresh('/api/notifications/unread-count')),
  readAll: () => post('/api/notifications/read-all'),
  read: (id: string) => post(`/api/notifications/${encodeURIComponent(id)}/read`),
};
