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

const row = 'scrollbar-none -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0';
const card = 'flex w-44 shrink-0 snap-start flex-col items-center rounded-card bg-surface p-4 text-center shadow-card';

function Section({ title, href, children }: { title: string; href: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2 py-1">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-bold text-ink">{title}</h2>
        <Link to={href} className="text-[13px] font-semibold text-brand hover:underline">See all</Link>
      </div>
      {children}
    </section>
  );
}

/** Horizontal "Follow" row of societies, own college first. Hidden when there is nothing to suggest. */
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
      return [...own, ...all].filter((c) => !c.following && !seen.has(c.id) && !!seen.add(c.id)).slice(0, 10);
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
    <Section title="Suggested communities" href="/c">
      <ul className={row}>
        {q.data.map((c) => {
          const on = followed[c.slug] ?? false;
          return (
            <li key={c.id} className={card}>
              <Link to={`/c/${c.slug}`} className="flex flex-col items-center focus-visible:outline-2 focus-visible:outline-brand">
                <Avatar src={c.logo_url} name={c.name} size="lg" />
                <span className="mt-2 line-clamp-2 text-[15px] font-semibold leading-tight text-ink">{c.name}</span>
                <span className="mt-1 truncate text-[12px] text-ink-muted">
                  {[c.college?.short_name, `${c.followers} follower${c.followers === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
                </span>
              </Link>
              <button type="button" aria-pressed={on} aria-label={`${on ? 'Unfollow' : 'Follow'} ${c.name}`} onClick={() => void toggle(c.slug, on)}
                className={`mt-auto min-h-10 w-full translate-y-0 rounded-full text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${on ? 'border border-line text-ink' : 'bg-brand text-white hover:bg-brand-hover'}`}>
                {on ? 'Following' : 'Follow'}
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Horizontal row of people to follow/connect with. Logged-in only, since suggestions are personal. */
export function SuggestedPeopleRow() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['feed-suggested-people', user?.id], queryFn: PeopleService.suggestions, enabled: !!user, staleTime: 10 * 60_000 });
  const people = (q.data ?? []).filter((p) => p.id !== user?.id).slice(0, 10);
  if (!people.length) return null;
  return (
    <Section title="People you may know" href="/people">
      <ul className={row}>
        {people.map((p) => (
          <li key={p.id} className={card}>
            <Link to={`/u/${p.username}`} className="flex flex-col items-center focus-visible:outline-2 focus-visible:outline-brand">
              <Avatar src={p.photoUrl} name={p.displayName} size="lg" />
              <span className="mt-2 line-clamp-1 text-[15px] font-semibold text-ink">{p.displayName}</span>
              <span className="mt-1 line-clamp-1 text-[12px] text-ink-muted">
                {[p.collegeName, p.course && courseShort(p.course)].filter(Boolean).join(' · ') || `@${p.username}`}
              </span>
              {!!p.mutualCount && <span className="text-[12px] text-ink-muted">{p.mutualCount} mutual</span>}
            </Link>
            <div className="mt-auto w-full pt-3"><RelationButtons userId={p.id} relation={p.relation} compact /></div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
