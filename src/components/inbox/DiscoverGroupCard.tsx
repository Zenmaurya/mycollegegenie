import { Fragment, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { InboxService } from '../../services/inboxService';
import { activityLine, policyBadge, type DiscoverGroup } from '../../lib/groupDiscovery';
import { trackEvent } from '../../lib/monitoring';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/button';
import { GroupAvatar } from './GroupAvatar';

export const DISCOVER_KEY = ['inbox', 'discover'];
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');

/** Joinable groups for the viewer; logs one `group_discover_view` per mount once data arrives. */
export function useDiscoverGroups(surface: 'strip' | 'page') {
  const q = useQuery({ queryKey: DISCOVER_KEY, queryFn: () => InboxService.discoverGroups(), staleTime: 60_000 });
  const logged = useRef(false);
  useEffect(() => {
    if (logged.current || !q.data) return;
    logged.current = true;
    trackEvent('group_discover_view', { surface, count: q.data.length });
  }, [q.data, surface]);
  return q;
}

export function DiscoverGroupCard({ g, compact, source }: { g: DiscoverGroup; compact?: boolean; source: 'strip' | 'page' }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const join = useMutation({
    mutationFn: () => InboxService.joinGroup(g.id),
    onSuccess: () => {
      trackEvent('group_join', { source, groupId: g.id });
      void qc.invalidateQueries({ queryKey: ['inbox'] });
      navigate(`/inbox/g/${g.id}?joined=1`);
    },
    onError: (e) => toast.error(errText(e)),
  });
  const badge = policyBadge(g);
  const pic = g.photoUrl ? <Avatar src={g.photoUrl} name={g.name} size={compact ? 'md' : 'lg'} /> : <GroupAvatar name={g.name} big={!compact} />;
  const joinBtn = <Button size="sm" loading={join.isPending} onClick={() => join.mutate()} aria-label={`Join ${g.name}`}>Join</Button>;

  if (compact) return (
    <li className="flex h-full w-44 shrink-0 flex-col rounded-xl border border-line bg-surface p-3">
      <Link to={`/inbox/g/${g.id}`} className="min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-brand">
        {pic}
        <span className="mt-2 block truncate text-[14px] font-semibold text-ink">{g.name}</span>
        <span className="block truncate text-[12px] text-ink-muted">{activityLine(g)}</span>
        {badge && <span className="mt-1 block truncate"><Badge tone="brand">{badge}</Badge></span>}
      </Link>
      <div className="mt-2">{joinBtn}</div>
    </li>
  );
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Link to={`/inbox/g/${g.id}`} className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-2 focus-visible:outline-brand">
        {pic}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2"><span className="truncate text-[15px] font-semibold text-ink">{g.name}</span>{badge && <Badge tone="brand">{badge}</Badge>}</span>
          {g.description && <span className="block truncate text-[13px] text-ink">{g.description}</span>}
          <span className="block truncate text-[12px] text-ink-muted">
            {activityLine(g)}{g.connectionsHere > 0 && ` · ${g.connectionsHere} connection${g.connectionsHere === 1 ? '' : 's'} here`}
          </span>
        </span>
      </Link>
      {joinBtn}
    </li>
  );
}

/** "Groups for you" strip for the top of Chats. Renders nothing when empty or on error. */
export function DiscoverStrip() {
  const q = useDiscoverGroups('strip');
  if (q.isError || (q.data && !q.data.length)) return null;
  return (
    <section aria-label="Groups for you" className="pt-3">
      <div className="flex items-center px-4 pb-2">
        <h2 className="flex-1 text-[15px] font-bold text-ink">Groups for you</h2>
        <Link to="/inbox/discover" className="text-[13px] font-semibold text-brand hover:underline">See all</Link>
      </div>
      <ul className="flex h-[184px] gap-2 overflow-x-auto px-4 pb-2">
        {q.data
          ? q.data.slice(0, 10).map((g) => <Fragment key={g.id}><DiscoverGroupCard g={g} compact source="strip" /></Fragment>)
          : [0, 1, 2].map((i) => <li key={i} className="h-full w-44 shrink-0 animate-pulse rounded-xl bg-canvas" aria-hidden />)}
      </ul>
    </section>
  );
}
