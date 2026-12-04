// Group discovery: who can join a group, and the labels its cards show.
export type JoinPolicy = 'private' | 'open' | 'college' | 'community';
export const GROUP_CATEGORIES = ['Study', 'College', 'Society', 'Placements', 'Hostel/PG', 'Fun', 'Other'] as const;
export const MAX_GROUP_DESC = 300;

export interface GroupInfo {
  id: string; name: string; description: string | null; photoUrl: string | null; category: string | null;
  joinPolicy: JoinPolicy; collegeName: string | null; communityName: string | null; memberCount: number;
}
export interface DiscoverGroup extends GroupInfo { active7d: number; connectionsHere: number; isNew: boolean }
export interface PolicyOptions { college: { id: string; name: string } | null; communities: { id: string; name: string }[] }
export interface GroupInput {
  name: string; memberIds?: string[]; description?: string; photoUrl?: string | null; category?: string;
  joinPolicy?: JoinPolicy; communityId?: string;
}

export function policyBadge(g: Pick<GroupInfo, 'joinPolicy' | 'collegeName' | 'communityName'>): string | null {
  if (g.joinPolicy === 'open') return 'Open';
  if (g.joinPolicy === 'college') return `${g.collegeName ?? 'College'} only`;
  if (g.joinPolicy === 'community') return `${g.communityName ?? 'Society'} members`;
  return null;
}

export function activityLine(g: { active7d: number; memberCount: number }): string {
  const members = `${g.memberCount} ${g.memberCount === 1 ? 'member' : 'members'}`;
  return g.active7d > 0 ? `${g.active7d} active this week · ${members}` : members;
}
