import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { BadgeCheck, ChevronDown, Plus, Search, ShieldCheck, Wallet, X } from '../../components/icons';
import { cn } from '@/lib/utils';
import { useAuth } from '../../context/AuthContext';
import { shouldLoadMore } from '../../lib/feed';
import { KIND_LABEL, MODE_LABEL, statusLabel, type JobKind, type WorkMode } from '../../lib/jobs';
import { JobsService } from '../../services/jobsService';
import { JOB_GRID, JobCard, jobCardBase, jobLinkCover, Monogram } from '../../components/jobs/JobCard';
import { Badge } from '../../components/ui/Badge';
import { Chip } from '../../components/ui/Chip';
import { Segmented } from '../../components/ui/Segmented';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';

const TABS: { value: string; label: string }[] = [{ value: 'internship', label: 'Internships' }, { value: 'job', label: 'Jobs' }, { value: 'referral', label: 'Referrals' }];
const BLURB: Record<JobKind, string> = {
  internship: 'Internships posted by students, alumni and verified recruiters across DU.',
  job: 'Full-time and part-time roles open to DU students and fresh grads.',
  referral: 'Employees offering referrals at their company. Limited slots, first come first served.',
};
const feeNote = 'MCG never asks for fees. Never pay to apply or to get a referral.';

function LoadError({ onRetry }: { onRetry: () => void }) {
  return <div className="rounded-card bg-surface shadow-card"><EmptyState title="Couldn't load" body="Check your connection and try again." action={<Button onClick={onRetry}>Retry</Button>} /></div>;
}

const skeletons = <div className={JOB_GRID}>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52 w-full rounded-card" />)}</div>;

function MyActivity({ now }: { now: Date }) {
  const posts = useQuery({ queryKey: ['jobs-mine'], queryFn: JobsService.mine });
  const applied = useQuery({ queryKey: ['jobs-applied'], queryFn: JobsService.applied });
  return (
    <div className="space-y-6">
      <section aria-labelledby="my-apps" className="space-y-3">
        <h2 id="my-apps" className="text-[17px] font-bold text-ink">My applications</h2>
        {applied.isPending && skeletons}
        {applied.isError && <LoadError onRetry={() => void applied.refetch()} />}
        {applied.data?.length === 0 && <p className="rounded-card bg-surface p-4 text-[15px] text-ink-muted shadow-card">No applications yet. Find a role you like and apply in one tap.</p>}
        <ul className={JOB_GRID}>
          {applied.data?.map((a) => (
            <li key={a.id}>
              <article className={jobCardBase}>
                <div className="flex items-start gap-3">
                  <Monogram name={a.company} />
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-[16px] font-bold leading-snug text-ink"><Link to={`/jobs/${a.job_id}`} className={jobLinkCover}>{a.title}</Link></h3>
                    <p className="mt-0.5 truncate text-[13px] text-ink-muted">{a.company}</p>
                  </div>
                </div>
                <span><Badge tone={a.status === 'accepted' ? 'success' : 'neutral'}>{statusLabel(a.kind, a.status)}</Badge></span>
              </article>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="my-posts" className="space-y-3">
        <h2 id="my-posts" className="text-[17px] font-bold text-ink">My posts</h2>
        {posts.isPending && skeletons}
        {posts.isError && <LoadError onRetry={() => void posts.refetch()} />}
        {posts.data?.length === 0 && <p className="rounded-card bg-surface p-4 text-[15px] text-ink-muted shadow-card">You haven't posted anything yet.</p>}
        <ul className={JOB_GRID}>{posts.data?.map((j) => <li key={j.id}><JobCard job={j} now={now} mine /></li>)}</ul>
      </section>
    </div>
  );
}

export function JobsBrowsePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const mine = !!user && get('view') === 'mine';
  // URL values are untrusted: unknown enums are ignored.
  const kind = (TABS.find((t) => t.value === get('kind'))?.value ?? 'internship') as JobKind;
  const mode = Object.keys(MODE_LABEL).includes(get('mode')) ? get('mode') : '';
  const paid = kind !== 'referral' && get('paid') === '1' ? '1' : '';
  const verified = get('verified') === '1' ? '1' : '';
  const q = get('q');
  const [qInput, setQInput] = useState(q);

  const set = (next: Record<string, string>) => setParams((prev) => {
    const out = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(next)) { if (v) out.set(k, v); else out.delete(k); }
    return out;
  }, { replace: true });
  useEffect(() => setQInput(q), [q]);
  useEffect(() => {
    if (qInput.trim() === q) return;
    const t = setTimeout(() => set({ q: qInput.trim() }), 300);
    return () => clearTimeout(t);
  }, [qInput, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const filters = { kind, mode, paid, verified, q };
  const list = useInfiniteQuery({
    queryKey: ['jobs', filters], queryFn: ({ pageParam }) => JobsService.list(filters, pageParam),
    initialPageParam: undefined as string | undefined, getNextPageParam: (p) => p.nextCursor ?? undefined, enabled: !mine,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const filtered = !!(mode || paid || verified || q);
  // one URL write: a second setParams in the same tick would overwrite the first
  const clearFilters = () => { setQInput(''); set({ mode: '', paid: '', verified: '', q: '' }); };

  // infinite scroll, same as /events
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = list;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (mine || !el || !shouldLoadMore({ hasNextPage, isFetchingNextPage, isError })) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) void fetchNextPage(); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [mine, hasNextPage, isFetchingNextPage, isError, fetchNextPage, items.length]);

  const now = new Date();
  const tabs = user ? [...TABS, { value: 'mine', label: 'My activity' }] : TABS;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 px-3 py-3 pb-24 sm:space-y-5 sm:px-4 sm:py-4">
      <Helmet>
        <title>Internships, Jobs & Referrals | MyCollegeGenie</title>
        <meta name="description" content="Internships, jobs and employee referrals for Delhi University students." />
      </Helmet>

      <header className="flex items-start justify-between gap-3 rounded-card bg-brand-gradient p-4 text-white sm:items-end sm:p-7">
        <div className="min-w-0 max-w-xl space-y-1 sm:space-y-2">
          <h1 className="text-[22px] font-bold leading-tight sm:text-[30px]">Internships & Jobs</h1>
          <p className="text-[14px] text-white/90 sm:text-[15px]">{mine ? 'Track what you applied to and what you posted.' : BLURB[kind]}</p>
          <p className="hidden items-center gap-1.5 pt-1 text-[13px] text-white/90 sm:flex"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />{feeNote}</p>
        </div>
        <Link to="/jobs/new" aria-label="Post an opening" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-surface px-3 text-[15px] font-semibold text-brand hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:rounded-sm sm:px-4">
          <Plus className="h-5 w-5" aria-hidden /><span className="hidden sm:inline">Post an opening</span>
        </Link>
      </header>

      <div className="scrollbar-hide -mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <Segmented label="Sections" options={tabs} value={mine ? 'mine' : kind} onChange={(v) => set(v === 'mine' ? { view: 'mine' } : { kind: v, view: '' })} />
      </div>

      {mine ? <MyActivity now={now} /> : (
        <>
          <section className="rounded-card bg-surface shadow-card" aria-label="Search and filter openings">
            <form role="search" onSubmit={(e) => { e.preventDefault(); set({ q: qInput.trim() }); (document.activeElement as HTMLElement | null)?.blur(); }} className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden />
              <input type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} maxLength={60} enterKeyHint="search" aria-label="Search by role, company or city" placeholder="Search role, company or city"
                className="min-h-14 w-full rounded-t-card bg-transparent pl-12 pr-12 text-[16px] text-ink placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand" />
              {qInput && (
                <button type="button" aria-label="Clear search" onClick={() => { setQInput(''); set({ q: '' }); }} className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </form>
            <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto border-t border-line p-2" role="group" aria-label="Filters">
              <span className="relative inline-flex shrink-0">
                <label htmlFor="jobs-mode" className="sr-only">Work mode</label>
                <select id="jobs-mode" value={mode} onChange={(e) => set({ mode: e.target.value })}
                  className={cn('min-h-11 appearance-none rounded-full border bg-surface pl-4 pr-9 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-brand', mode ? 'border-2 border-ink text-ink' : 'border-line text-ink-muted')}>
                  <option value="">Work mode</option>
                  {(Object.keys(MODE_LABEL) as WorkMode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
              </span>
              {kind !== 'referral' && <Chip selected={!!paid} onToggle={() => set({ paid: paid ? '' : '1' })}><span className="inline-flex items-center gap-1.5"><Wallet className="h-4 w-4" aria-hidden />Paid</span></Chip>}
              <Chip selected={!!verified} onToggle={() => set({ verified: verified ? '' : '1' })}><span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4" aria-hidden />Verified</span></Chip>
              {filtered && <button type="button" onClick={clearFilters} className="ml-auto min-h-11 shrink-0 rounded-full px-3 text-[13px] font-semibold text-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand">Clear all</button>}
            </div>
          </section>

          <p className="min-h-5 text-[13px] text-ink-muted" aria-live="polite">
            {list.isSuccess && <>
              <span className="font-semibold text-ink">{items.length}{hasNextPage ? '+' : ''}</span> {items.length === 1 ? 'opening' : 'openings'}
              {q && <> for <span className="font-semibold text-ink">“{q}”</span></>}
            </>}
          </p>

          {list.isPending && skeletons}
          {list.isError && !items.length && <LoadError onRetry={() => void list.refetch()} />}
          {list.isSuccess && !items.length && (
            <div className="rounded-card bg-surface shadow-card">
              <EmptyState title="Nothing here yet" body={filtered ? 'Try removing a filter or searching for something else.' : 'Know of an opening? Post it for other students.'}
                action={filtered
                  ? <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>
                  : <Link to="/jobs/new" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand"><Plus className="h-4 w-4" aria-hidden /> Post an opening</Link>} />
            </div>
          )}
          {items.length > 0 && (
            <ul className={JOB_GRID} aria-label={`${KIND_LABEL[kind]} listings`}>{items.map((j) => <li key={j.id}><JobCard job={j} now={now} /></li>)}</ul>
          )}
          <div ref={sentinel} aria-hidden className="h-1" />
          {isFetchingNextPage && skeletons}
          {isError && items.length > 0 && <Button variant="secondary" className="mx-auto flex" onClick={() => void fetchNextPage()}>Couldn't load more. Retry</Button>}
          <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-ink-muted sm:hidden"><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />{feeNote}</p>
        </>
      )}
    </div>
  );
}
