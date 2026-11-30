import { fetchWithAuth } from '../lib/apiClient';
import { feedQuery, mapFeedPage, type FeedPage } from '../lib/feed';
import type { FeedTab } from '../types';

/** One page of the home feed. Throws on network/server error so the page can show Retry. */
export async function getFeedPage(p: { tab: FeedTab; cursor?: string; topic?: string; course?: string; seed?: number; seen?: string[] }): Promise<FeedPage> {
  return mapFeedPage(await fetchWithAuth(`/api/feed/foryou?${feedQuery(p)}`));
}

/** Feeds For You personalization; fire-and-forget, never blocks the UI. */
const recorded = new Set<string>();
export function recordInteraction(itemId: string, interactionType: 'click' | 'upvote'): void {
  const key = interactionType + ':' + itemId;
  if (recorded.has(key)) return; // once per post per page session: fewer requests on the shared server
  recorded.add(key);
  fetchWithAuth('/api/feed/interact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemType: 'forum_post', itemId, interactionType }), keepCache: true, timeoutMs: 5_000 }).catch(() => {});
}
