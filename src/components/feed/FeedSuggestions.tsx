import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../ui/Avatar';
import { RelationButtons } from '../people/RelationButtons';
import { follow, listCommunities, unfollow } from '../../services/communityService';
import { PeopleService } from '../../services/peopleService';
import { courseShort } from '../../lib/notes';

// A compact list card in the feed, like Reddit's "Communities to join": one row per item, one small action on the right.
const MAX = 4;
const item = 'flex items-center gap-3 px-4 py-2.5';
const meta = 'truncate text-[12px] text-ink-muted';

function Section({ title, href, children }: { title: string; href: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-card border border-line/70 bg-surface">
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        <Link to={href} className="text-[13px] font-semibold text-brand hover:underline">See all</Link>
      </div>
      <ul className="pb-1.5">{children}</ul>
    </section>
  );
}

/** Societies to follow, own college first. Hidden when there is nothing to suggest. */
export function SuggestedCommunitiesRow() {
  const { user, appUser } = useAuth();
  const navigate = useNavigate();
  const collegeId = appUser?.collegeId ?? null;
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const q = useQuery({
    queryKey: ['feed-suggested-communities', collegeId, user?.id ?? 'anon'],
    queryFn: async () => {
      const own = collegeId ? (await listCommunities({ college: collegeId })).items : [];
      const all = own.length >= 6 ? [] : (await listCommunities()).items;
      const seen = new Set<string>();
      return [...own, ...all].filter((c) => !c.following && !seen.has(c.id) && !!seen.add(c.id)).slice(0, MAX);
    },
    staleTime: 10 * 60_000,
  });
  if (!q.data?.length) return null;

  const toggle = async (slug: string, on: boolean) => {
    if (!user) { navigate('/login'); return; }
    setFollowed((m) => ({ ...m, [slug]: !on }));
    try { await (on ? unfollow(slug) : follow(slug)); }
    catch (e) { setFollowed((m) => ({ ...m, [slug]: on })); toast.error(e instanceof Error ? e.message : 'Could not update follow'); }
  };

  return (
    <Section title="Communities to join" href="/c">
      {q.data.map((c) => {
        const on = followed[c.slug] ?? false;
        // a "0 followers" line reads as empty, so only real numbers are shown
        const details = [c.college?.short_name, c.followers > 0 && `${c.followers} follower${c.followers === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
        return (
          <li key={c.id} className={item}>
            <Link to={`/c/${c.slug}`} className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-2 focus-visible:outline-brand">
              <Avatar src={c.logo_url} name={c.name} size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-medium text-ink hover:underline">{c.name}</span>
                {details && <span className={`block ${meta}`}>{details}</span>}
              </span>
            </Link>
            <button type="button" aria-pressed={on} aria-label={`${on ? 'Unfollow' : 'Join'} ${c.name}`} onClick={() => void toggle(c.slug, on)}
              className={`min-h-8 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${on ? 'bg-line/60 text-ink' : 'border border-brand text-brand hover:bg-brand hover:text-white'}`}>
              {on ? 'Joined' : 'Join'}
            </button>
          </li>
        );
      })}
    </Section>
  );
}

/** People to connect with. Logged-in only, since suggestions are personal. */
export function SuggestedPeopleRow() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['feed-suggested-people', user?.id], queryFn: PeopleService.suggestions, enabled: !!user, staleTime: 10 * 60_000 });
  const people = (q.data ?? []).filter((p) => p.id !== user?.id).slice(0, MAX);
  if (!people.length) return null;
  return (
    <Section title="People you may know" href="/people">
      {people.map((p) => (
        <li key={p.id} className={item}>
          <Link to={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-2 focus-visible:outline-brand">
            <Avatar src={p.photoUrl} name={p.displayName} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-medium text-ink hover:underline">{p.displayName}</span>
              <span className={`block ${meta}`}>
                {[p.mutualCount ? `${p.mutualCount} mutual` : '', p.collegeName, p.course && courseShort(p.course)].filter(Boolean).join(' · ') || `@${p.username}`}
              </span>
            </span>
          </Link>
          <div className="shrink-0"><RelationButtons userId={p.id} relation={p.relation} compact single /></div>
        </li>
      ))}
    </Section>
  );
}
