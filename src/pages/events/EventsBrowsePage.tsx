import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import {
  ArrowRight, Brain, Briefcase, Bus, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clapperboard, Code2, Dumbbell, Frame, Guitar, HandHeart, Heart, Laugh,
  MapPin, Mic, Music, PartyPopper, Plus, Search, LayoutGrid, Store, Trophy, Tv, Wrench, type LucideIcon,
} from '../../components/icons';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { shouldLoadMore } from '../../lib/feed';
import { EVENT_TYPES, type EventCard as Event } from '../../lib/communities';
import { dateBlock, duFirst, eventHref } from '../../lib/events';
import {
  EXTERNAL_SLUG, getEventSections, listCommunityEvents, listEvents, listSavedEvents, setInterestStatus, type EventFilters, type EventSections,
} from '../../services/eventService';
import { SAMPLE_BEYOND, SAMPLE_EVENTS, SAMPLE_EVENTS_UNTIL, SAMPLE_SECTIONS, sampleEventsFor } from '../../lib/sampleEvents';
import { EventCard } from '../../components/events/EventCard';
import { EventsCalendar } from '../../components/events/EventsCalendar';
import { CollegePicker, type CollegeValue } from '../../components/onboarding/CollegePicker';
import { Sheet } from '../../components/ui/Sheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';

type EventType = (typeof EVENT_TYPES)[number];
const GRID = 'grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';
const RAIL_ITEM = 'w-[46%] shrink-0 snap-start sm:w-[210px] lg:w-[228px]';
const CHIP_ROW = 'scrollbar-hide -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0';
const ALL = 'all';
const TOGGLES = [
  { k: 'today', l: 'Today' }, { k: 'weekend', l: 'This weekend' }, { k: 'week', l: 'This week' }, { k: 'free', l: 'Free' }, { k: 'open', l: 'Open to all' },
] as const;
// more: the filter its "View all" applies
const SECTIONS: { k: keyof EventSections; l: string; more: Record<string, string> | null }[] = [
  { k: 'college', l: 'At your college', more: null },
  { k: 'fests', l: 'College fests this month', more: { type: 'Fest' } },
  { k: 'concerts', l: 'Concerts & cultural nights', more: { type: 'Concert' } },
  { k: 'competitions', l: 'Competitions, quizzes & hackathons', more: { type: 'Competition' } },
  { k: 'shows', l: 'TV shows, comedy & screenings', more: { type: 'Show' } },
  { k: 'exhibitions', l: 'Exhibitions & expos', more: { type: 'Exhibition' } },
  { k: 'trips', l: 'Trips, treks & sports', more: { type: 'Trip' } },
  { k: 'free', l: 'Free workshops & talks', more: { free: '1' } },
];
const HIGHLIGHTS: { t: '' | EventType; l: string }[] = [
  { t: '', l: 'All highlights' }, { t: 'Fest', l: 'Fests' }, { t: 'Concert', l: 'Concerts' }, { t: 'Show', l: 'TV shows' }, { t: 'Exhibition', l: 'Exhibitions' },
  { t: 'Competition', l: 'Competitions' }, { t: 'Workshop', l: 'Workshops' }, { t: 'Trip', l: 'Trips' },
];
// pastel tiles stay light in both themes, so their text colour is literal
const CATEGORIES: { t: EventType; l: string; icon: LucideIcon; tint: string }[] = [
  { t: 'Fest', l: 'College fests', icon: PartyPopper, tint: 'from-[#FDE7F1] to-[#F8C4DC]' },
  { t: 'Concert', l: 'Concerts & gigs', icon: Guitar, tint: 'from-[#EEE8FE] to-[#D3C4FA]' },
  { t: 'Show', l: 'TV & live shows', icon: Tv, tint: 'from-[#E8EEFD] to-[#C6D3FA]' },
  { t: 'Exhibition', l: 'Exhibitions', icon: Frame, tint: 'from-[#FDF0E6] to-[#F7D3B5]' },
  { t: 'Cultural', l: 'Culture & arts', icon: Music, tint: 'from-[#FFF1E0] to-[#FFD6A8]' },
  { t: 'Comedy', l: 'Comedy nights', icon: Laugh, tint: 'from-[#FFF8D6] to-[#FBE88F]' },
  { t: 'Trip', l: 'Trips & tours', icon: Bus, tint: 'from-[#E2F6EB] to-[#B6E6CB]' },
  { t: 'Sports', l: 'Sports & fitness', icon: Dumbbell, tint: 'from-[#E0F2FE] to-[#B4DDFA]' },
  { t: 'Competition', l: 'Competitions', icon: Trophy, tint: 'from-[#FEF7D9] to-[#FAE397]' },
  { t: 'Hackathon', l: 'Hackathons', icon: Code2, tint: 'from-[#E6F0FF] to-[#C2D6FB]' },
  { t: 'Quiz', l: 'Quizzes', icon: Brain, tint: 'from-[#FCE8F6] to-[#F2C6E6]' },
  { t: 'Workshop', l: 'Workshops', icon: Wrench, tint: 'from-[#E9F7F5] to-[#BFE6DF]' },
  { t: 'Talk', l: 'Talks & seminars', icon: Mic, tint: 'from-[#F1EEFE] to-[#DAD2FB]' },
  { t: 'Expo', l: 'Expos & fairs', icon: Store, tint: 'from-[#FFEDE6] to-[#FBCDB9]' },
  { t: 'Screening', l: 'Film screenings', icon: Clapperboard, tint: 'from-[#EDEDF0] to-[#CFCFD8]' },
  { t: 'Volunteering', l: 'Volunteering', icon: HandHeart, tint: 'from-[#E6F7EE] to-[#C2EBD3]' },
  { t: 'Recruitment', l: 'Hiring & placements', icon: Briefcase, tint: 'from-[#EEF1F4] to-[#D4DAE1]' },
  { t: 'Other', l: 'Everything else', icon: LayoutGrid, tint: 'from-[#F5F0E8] to-[#E6DAC6]' },
];
const SHOWN_CATEGORIES = 11;
const linkBtn = 'inline-flex min-h-11 items-center gap-1.5 rounded-sm bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand';
const textBtn = 'inline-flex min-h-11 items-center gap-1 rounded-sm px-2 text-[14px] font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand';
const heroPill = (sel: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-white ${sel ? 'border-white bg-[#fff] text-[#1A1A1B]' : 'border-white/30 text-white hover:bg-white/10'}`;
const tabPill = (sel: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-brand ${sel ? 'border-ink bg-ink text-surface' : 'border-line bg-surface text-ink hover:bg-canvas'}`;
const arrowBtn = 'hidden h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand sm:inline-flex';
const posterOf = (list?: Event[]) => list?.find((e) => e.poster_url)?.poster_url ?? null;

/** A titled horizontal row with arrow buttons, like a ticket site's carousels. */
function Rail({ label, title, sub, eyebrow, action, tabs, children }: {
  label: string; title: string; sub?: string; eyebrow?: string; action?: ReactNode; tabs?: ReactNode; children: ReactNode;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const by = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section aria-label={label} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          {eyebrow && <p className="text-[12px] font-bold uppercase tracking-wider text-brand">{eyebrow}</p>}
          <h2 className="text-[22px] font-bold leading-tight text-ink sm:text-[26px]">{title}</h2>
          {sub && <p className="text-[14px] text-ink-muted">{sub}</p>}
        </div>
        <div className="flex items-center gap-1">
          {action}
          <button type="button" onClick={() => by(-1)} aria-label={`Scroll ${label} back`} className={arrowBtn}><ChevronLeft className="h-5 w-5" aria-hidden /></button>
          <button type="button" onClick={() => by(1)} aria-label={`Scroll ${label} forward`} className={arrowBtn}><ChevronRight className="h-5 w-5" aria-hidden /></button>
        </div>
      </div>
      {tabs}
      <ul ref={ref} className="scrollbar-hide -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:gap-4 sm:px-0">{children}</ul>
    </section>
  );
}

export function EventsBrowsePage() {
  const { user, appUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [picked, setPicked] = useState<CollegeValue>(null);
  const [highlight, setHighlight] = useState<'' | EventType>('');
  const [allCategories, setAllCategories] = useState(false);

  const get = (k: string) => params.get(k) ?? '';
  const q = get('q');
  // URL values are untrusted: unknown enums are ignored.
  const type = (EVENT_TYPES as readonly string[]).includes(get('type')) ? get('type') : '';
  const on = (k: string) => get(k) === '1';
  const saved = get('tab') === 'saved';
  // college: absent = the viewer's own college, "all" = everywhere
  const collegeParam = get('college');
  const college = collegeParam === ALL ? '' : collegeParam || appUser?.collegeId || '';
  const collegeName = collegeParam === ALL ? '' : collegeParam ? get('cn') : appUser?.collegeName || '';
  const [qInput, setQInput] = useState(q);
  const filtersActive = !!(q || type || TOGGLES.some((t) => on(t.k)));
  const showList = saved || filtersActive;

  const set = useCallback((next: Record<string, string>) => {
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(next)) { if (v) out.set(k, v); else out.delete(k); }
      return out;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    if (qInput.trim() === q) return;
    const t = setTimeout(() => set({ q: qInput.trim(), tab: '' }), 300);
    return () => clearTimeout(t);
  }, [qInput, q, set]);
  useEffect(() => setQInput(q), [q]);

  const filters: EventFilters = { q, type, today: on('today'), weekend: on('weekend'), week: on('week'), free: on('free'), open: on('open'), college };
  const uid = user?.id ?? 'anon';
  const loggedOut = saved && !user;
  const results = useInfiniteQuery({
    queryKey: ['events', uid, saved ? 'saved' : filters],
    queryFn: ({ pageParam }) => (saved ? listSavedEvents(pageParam) : listEvents({ ...filters, cursor: pageParam })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: showList && !loggedOut,
  });
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];

  const sections = useQuery({ queryKey: ['events-sections', uid, college], queryFn: () => getEventSections(college || undefined), enabled: !showList });
  const upcoming = useInfiniteQuery({
    queryKey: ['events', uid, 'upcoming'],
    queryFn: ({ pageParam }) => listEvents({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: !showList,
  });
  const allUpcoming = upcoming.data?.pages.flatMap((p) => p.items) ?? [];
  const highlights = useQuery({
    queryKey: ['events', uid, 'highlights', highlight],
    queryFn: () => listEvents({ type: highlight || undefined }),
    enabled: !showList,
  });
  // other colleges' fests, concerts and fairs, filed under one MCG page
  const beyond = useQuery({ queryKey: ['events', uid, 'beyond'], queryFn: () => listCommunityEvents(EXTERNAL_SLUG), enabled: !showList, retry: false });

  // one sentinel: whichever grid is on screen scrolls on
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = showList ? results : upcoming;
  const count = showList ? items.length : allUpcoming.length;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !shouldLoadMore({ hasNextPage, isFetchingNextPage, isError })) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) void fetchNextPage(); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage, count, showList]);

  const toggle = async (e: Event) => {
    if (!user) { navigate('/login', { state: { from: { pathname: location.pathname + location.search } } }); return; }
    try {
      await setInterestStatus(e.id, e.my_status ? null : 'interested');
      await Promise.all(['events', 'events-sections', 'events-saved'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Could not update interest'); }
  };

  const now = new Date();
  const card = (e: Event) => <EventCard event={e} now={now} onToggleInterest={toggle} />;
  const cards = (list: Event[]) => <ul className={GRID}>{list.map((e) => <li key={e.id}>{card(e)}</li>)}</ul>;
  const railItems = (list: Event[]) => list.map((e) => <li key={e.id} className={RAIL_ITEM}>{card(e)}</li>);
  const skeletons = <div className={GRID}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4] w-full rounded-card" />)}</div>;
  const retryBox = (onRetry: () => void) => (
    <div className="rounded-card bg-surface p-6 text-center shadow-card">
      <p className="mb-3 text-[15px] text-ink">Couldn't load events</p>
      <Button onClick={onRetry}>Retry</Button>
    </div>
  );
  const submitLink = <Link to="/events/new" className={linkBtn}><Plus className="h-4 w-4" aria-hidden /> Submit event</Link>;
  const cleared = { q: '', type: '', tab: '', today: '', weekend: '', week: '', free: '', open: '' };
  // one URL write: a second setParams in the same tick would overwrite the first
  const resetFilters = (tab = '') => { setQInput(''); set({ ...cleared, tab }); };
  const goTo = (next: Record<string, string>) => { set({ ...next, tab: '' }); window.scrollTo({ top: 0 }); };
  const viewAll = (next: Record<string, string>, what: string) => (
    <button type="button" onClick={() => goTo(next)} className={textBtn}>View all<span className="sr-only"> {what}</span><ArrowRight className="h-4 w-4" aria-hidden /></button>
  );

  const openCollege = () => {
    setPicked(college ? { id: college, name: collegeName || 'Selected college', short_name: '', campus: '' } : null);
    setSheetOpen(true);
  };
  const applyCollege = () => {
    const c = picked && 'id' in picked ? picked : null;
    if (c) set({ college: c.id, cn: c.name }); else set({ college: ALL, cn: '' });
    setSheetOpen(false);
  };

  // Labelled examples fill the page until real events arrive; real events always come first.
  const fewReal = upcoming.isSuccess && !upcoming.hasNextPage && allUpcoming.length < SAMPLE_EVENTS_UNTIL;
  const listSamples = !saved && results.isSuccess && !results.hasNextPage && items.length < SAMPLE_EVENTS_UNTIL ? sampleEventsFor(filters) : [];
  const data: EventSections | undefined = sections.data && Object.fromEntries((Object.keys(SAMPLE_SECTIONS) as (keyof EventSections)[])
    .map((k) => [k, duFirst([...(sections.data[k] ?? []), ...(fewReal ? SAMPLE_SECTIONS[k] : [])])])) as EventSections;
  const highlightItems = duFirst([...(highlights.data?.items ?? []), ...(fewReal && highlights.isSuccess ? sampleEventsFor({ type: highlight || undefined }) : [])]);
  const beyondItems = [...(beyond.data ?? []), ...(fewReal ? SAMPLE_BEYOND : [])];
  // Delhi University events come first everywhere
  const upcomingShown = duFirst(fewReal ? [...allUpcoming, ...SAMPLE_EVENTS] : allUpcoming);
  // the server falls back to the viewer's own college, so hide that row under "All colleges"
  const rows = data ? SECTIONS.filter((s) => (s.k !== 'college' || !!college) && (data[s.k]?.length ?? 0) > 0) : [];
  const nothing = !!data && upcoming.isSuccess && upcomingShown.length === 0 && rows.length === 0 && data.hero.length === 0;
  const hlLabel = HIGHLIGHTS.find((h) => h.t === highlight)?.l ?? '';
  const explore = [
    { t: 'Fest', l: 'Explore college fests', icon: PartyPopper, img: posterOf(data?.fests) },
    { t: 'Concert', l: 'Concerts & nights out', icon: Guitar, img: posterOf(data?.concerts) },
    { t: 'Show', l: 'TV shows & live audiences', icon: Tv, img: posterOf(data?.shows) },
    { t: 'Trip', l: 'Trips, treks & tours', icon: Bus, img: posterOf(data?.trips) },
  ] as const;
  const sampleNote = (
    <div role="note" className="flex flex-col gap-3 rounded-card border border-dashed border-line p-4 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 text-[14px] text-ink-muted">
        <span className="font-semibold text-ink">Sample events.</span> Only a few real events here yet, so examples marked “Sample” show how events look. They are not real and you can't register for them.
      </p>
      {submitLink}
    </div>
  );
  const shownCategories = allCategories ? CATEGORIES : CATEGORIES.slice(0, SHOWN_CATEGORIES);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-8 px-3 pb-8 sm:px-4">
      <Helmet>
        <title>Events | MyCollegeGenie</title>
        <meta name="description" content="College fests, concerts, trips, competitions, workshops and talks for students, all in one place." />
      </Helmet>

      {/* fixed dark hero in both themes, so its colours are literal, not tokens */}
      <section className="relative -mx-3 overflow-hidden bg-[#141416] px-4 py-7 text-white sm:mx-0 sm:mt-4 sm:rounded-lg sm:px-8 sm:py-10 sm:ring-1 sm:ring-white/10">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-gradient opacity-40 blur-3xl" />
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={openCollege} className={heroPill(false)}>
              <MapPin className="h-4 w-4" aria-hidden />{college ? collegeName || 'My college' : 'All colleges'}<ChevronDown className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" aria-pressed={saved} onClick={() => resetFilters(saved ? '' : 'saved')} className={heroPill(saved)}>
              <Heart className="h-4 w-4" aria-hidden />Saved
            </button>
            <button type="button" onClick={() => setCalOpen(true)} className={heroPill(false)}>
              <CalendarDays className="h-4 w-4" aria-hidden />Calendar
            </button>
            <span className="ml-auto">{submitLink}</span>
          </div>
          <h1 className="max-w-2xl text-[30px] font-extrabold leading-tight sm:text-[44px]">
            Discover what's happening {college ? 'at ' : ''}<span className="text-brand">{college ? collegeName || 'your college' : 'around you'}</span>
          </h1>
          <p className="max-w-xl text-[15px] text-white/75">College fests, concerts, trips, competitions and workshops, all in one place.</p>
          <div className="relative max-w-2xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#5F6368]" aria-hidden />
            <input
              type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} maxLength={80}
              aria-label="Search events" placeholder="Search events, fests or venues"
              className="min-h-12 w-full rounded-full bg-[#fff] pl-11 pr-4 text-[15px] text-[#1A1A1B] placeholder:text-[#5F6368] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            />
          </div>
          <div className={CHIP_ROW} role="group" aria-label="When and price">
            {TOGGLES.map((t) => (
              <button key={t.k} type="button" aria-pressed={on(t.k)} onClick={() => set({ [t.k]: on(t.k) ? '' : '1', tab: '' })} className={heroPill(on(t.k))}>{t.l}</button>
            ))}
          </div>
        </div>
      </section>

      {showList ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[22px] font-bold text-ink">{saved ? 'Saved events' : type ? `${CATEGORIES.find((c) => c.t === type)?.l ?? type}` : 'Results'}</h2>
            <Button variant="ghost" onClick={() => resetFilters()}>Clear all</Button>
          </div>
          {loggedOut && (
            <div className="rounded-card bg-surface shadow-card">
              <EmptyState title="Log in to see your saved events" body="Events you mark Interested or Going show up here."
                action={<Link to="/login" state={{ from: { pathname: '/events?tab=saved' } }} className={linkBtn}>Log in</Link>} />
            </div>
          )}
          {!loggedOut && results.isPending && skeletons}
          {results.isError && !items.length && retryBox(() => void results.refetch())}
          {results.isSuccess && items.length === 0 && !listSamples.length && (
            <div className="rounded-card bg-surface shadow-card">
              {saved
                ? <EmptyState title="Nothing saved yet" body="Tap the heart on an event to keep it here." />
                : <EmptyState title="No events match" body={college ? 'Try All colleges or clear a filter.' : 'Try clearing a filter.'}
                    action={college ? <Button variant="secondary" onClick={() => set({ college: ALL, cn: '' })}>Search all colleges</Button> : undefined} />}
            </div>
          )}
          {items.length > 0 && cards(duFirst(items))}
          {listSamples.length > 0 && <>{sampleNote}{cards(duFirst(listSamples))}</>}
        </div>
      ) : (
        <div className="space-y-10">
          {(sections.isPending || upcoming.isPending) && skeletons}
          {fewReal && sampleNote}
          {(sections.isError || upcoming.isError) && !allUpcoming.length && retryBox(() => { void sections.refetch(); void upcoming.refetch(); })}
          {nothing && (
            <div className="rounded-card bg-surface shadow-card">
              <EmptyState title="No upcoming events yet" body="Know about a fest, concert, trip or competition? Submit the first event." action={submitLink} />
            </div>
          )}

          {data && data.hero.length > 0 && (
            <ul className="scrollbar-hide -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" aria-label="Featured events">
              {data.hero.map((e) => {
                const d = dateBlock(e.starts_at);
                return (
                  <li key={e.id} className="w-full shrink-0 snap-center md:w-2/3">
                    <Link to={eventHref(e.id)} className="relative block aspect-video overflow-hidden rounded-lg bg-brand-gradient focus-visible:outline-2 focus-visible:outline-brand">
                      <img src={e.poster_url ?? ''} alt="" className="h-full w-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pt-10 text-white">
                        <span className="line-clamp-1 block text-[20px] font-bold">{e.title}</span>
                        <span className="block truncate text-[13px] text-white/85">{`${d.day} ${d.month} · ${e.community.name}`}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <Rail
            label="Discover events" title="Discover events" sub="Upcoming events picked from what is live on MyCollegeGenie."
            action={highlight ? viewAll({ type: highlight }, hlLabel)
              : <a href="#all-upcoming" className={textBtn}>View all<span className="sr-only"> upcoming events</span><ArrowRight className="h-4 w-4" aria-hidden /></a>}
            tabs={(
              <div className={CHIP_ROW} role="group" aria-label="Event highlights">
                {HIGHLIGHTS.map((h) => <button key={h.l} type="button" aria-pressed={highlight === h.t} onClick={() => setHighlight(h.t)} className={tabPill(highlight === h.t)}>{h.l}</button>)}
              </div>
            )}
          >
            {highlights.isPending && [0, 1, 2, 3].map((i) => <li key={i} className={RAIL_ITEM}><Skeleton className="aspect-[3/4] w-full rounded-card" /></li>)}
            {highlights.isSuccess && highlightItems.length === 0 && (
              <li className="w-full py-8 text-center text-[15px] text-ink-muted">No upcoming {highlight ? hlLabel.toLowerCase() : 'events'} yet.</li>
            )}
            {highlights.data && railItems(highlightItems)}
          </Rail>

          <section aria-label="Explore" className="space-y-3">
            <div>
              <h2 className="text-[22px] font-bold leading-tight text-ink sm:text-[26px]">Explore</h2>
              <p className="text-[14px] text-ink-muted">Find your next fest, gig or getaway.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {explore.map((x) => (
                <button key={x.t} type="button" onClick={() => goTo({ type: x.t })} className="group relative aspect-[16/7] overflow-hidden rounded-lg bg-brand-gradient text-left focus-visible:outline-2 focus-visible:outline-brand sm:aspect-[16/9]">
                  {x.img && <img src={x.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />}
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <span className="absolute inset-x-4 bottom-4 flex items-center gap-2 text-[18px] font-bold text-white"><x.icon className="h-5 w-5 shrink-0" aria-hidden />{x.l}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      <section aria-label="Browse by category" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[22px] font-bold leading-tight text-ink sm:text-[26px]">Browse by category</h2>
          {type && <button type="button" onClick={() => set({ type: '' })} className={textBtn}>Clear category</button>}
        </div>
        <div role="group" aria-label="Event type" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {shownCategories.map((c) => {
            const sel = type === c.t;
            return (
              <button
                key={c.t} type="button" aria-pressed={sel} onClick={() => goTo({ type: sel ? '' : c.t })}
                className={`group relative flex min-h-24 overflow-hidden rounded-card bg-gradient-to-br ${c.tint} p-3 text-left focus-visible:outline-2 focus-visible:outline-brand ${sel ? 'ring-2 ring-ink ring-offset-2 ring-offset-canvas' : ''}`}
              >
                <span className="relative z-10 pr-6 text-[16px] font-bold leading-snug text-[#1A1A1B] [overflow-wrap:normal]">{c.l}</span>
                <c.icon aria-hidden className="absolute -bottom-2 -right-2 h-16 w-16 text-[#1A1A1B]/15 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none" />
              </button>
            );
          })}
          {CATEGORIES.length > SHOWN_CATEGORIES && (
            <button type="button" onClick={() => setAllCategories((v) => !v)} aria-expanded={allCategories} className="flex min-h-24 items-center justify-between gap-2 rounded-card border border-line bg-surface p-3 text-left focus-visible:outline-2 focus-visible:outline-brand">
              <span>
                <span className="block text-[16px] font-bold text-ink">{allCategories ? 'Show less' : 'Show more'}</span>
                {!allCategories && <span className="block text-[13px] text-brand">+{CATEGORIES.length - SHOWN_CATEGORIES} more categories</span>}
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-ink"><ChevronRight className={`h-5 w-5 ${allCategories ? 'rotate-180' : ''}`} aria-hidden /></span>
            </button>
          )}
        </div>
      </section>

      {!showList && (
        <div className="space-y-10">
          {data && rows.map((s) => (
            <Fragment key={s.k}><Rail label={s.l} title={s.l} action={s.more ? viewAll(s.more, s.l) : undefined}>{railItems(data[s.k] ?? [])}</Rail></Fragment>
          ))}

          {beyondItems.length > 0 && (
            <div className="-mx-3 bg-brand-soft/60 px-3 py-6 sm:mx-0 sm:rounded-lg sm:px-6">
              <Rail
                label="Beyond your campus" eyebrow="Curated for you" title="Beyond your campus" sub="Fests at other colleges, concerts, expos and more around the city."
                action={<Link to={`/c/${EXTERNAL_SLUG}`} className={textBtn}>View all<span className="sr-only"> events beyond your campus</span><ArrowRight className="h-4 w-4" aria-hidden /></Link>}
              >
                {railItems(beyondItems)}
              </Rail>
            </div>
          )}

          {upcomingShown.length > 0 && (
            <section id="all-upcoming" aria-label="All upcoming" className="scroll-mt-20 space-y-3">
              <h2 className="text-[22px] font-bold leading-tight text-ink sm:text-[26px]">All upcoming</h2>
              {cards(upcomingShown)}
            </section>
          )}
          {!hasNextPage && !nothing && data && (
            <section className="flex flex-col items-start gap-3 rounded-lg bg-[#141416] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-brand">Organising an event?</p>
                <h2 className="text-[22px] font-bold">List your fest, gig or trip on MyCollegeGenie</h2>
                <p className="text-[15px] text-white/75">Reach students across colleges. It's free.</p>
              </div>
              {submitLink}
            </section>
          )}
        </div>
      )}

      <div ref={sentinel} aria-hidden className="h-1" />
      {isFetchingNextPage && <Skeleton className="h-40 w-full rounded-card" />}
      {isError && count > 0 && <Button variant="secondary" className="mx-auto flex" onClick={() => void fetchNextPage()}>Couldn't load more. Retry</Button>}

      <Sheet open={calOpen} onClose={() => setCalOpen(false)} title="Events calendar">
        <div className="flex-1 overflow-y-auto p-4">
          {/* shortcut: shows the upcoming events loaded so far (first page + samples); fetch a date range once events run past one page */}
          {calOpen && <EventsCalendar events={upcomingShown.length ? upcomingShown : items} now={now} onPick={() => setCalOpen(false)} />}
        </div>
      </Sheet>
      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Pick a college">
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <CollegePicker value={picked} onChange={setPicked} />
          <Button onClick={applyCollege}>{picked && 'id' in picked ? 'Show events' : 'Show all colleges'}</Button>
          <Button variant="ghost" onClick={() => { set({ college: ALL, cn: '' }); setSheetOpen(false); }}>All colleges</Button>
        </div>
      </Sheet>
    </div>
  );
}
