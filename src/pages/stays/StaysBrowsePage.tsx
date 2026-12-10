import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { Building2, DoorOpen, Heart, House, LayoutGrid, List, Map as MapIcon, Search, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { shouldLoadMore } from '../../lib/feed';
import { formatRent, GENDER_LABEL, LISTER_LABEL, SHARING_LABEL, type Sharing, type Stay, type StayType } from '../../lib/stays';
import { useSavedStays } from '../../lib/savedStays';
import { StaysService, type StayFilters } from '../../services/staysService';
import { StayCard } from '../../components/stays/StayCard';
import { StaysMap } from '../../components/stays/StaysMap';
import { PriceInsight } from '../../components/stays/PriceInsight';
import { RentReportSheet } from '../../components/stays/RentReportSheet';
import { CollegePicker, type CollegeValue } from '../../components/onboarding/CollegePicker';
import { Chip } from '../../components/ui/Chip';
import { Sheet } from '../../components/ui/Sheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';

const GRID = 'grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 2xl:grid-cols-3';
const BUDGETS = [5000, 8000, 10000, 15000];
const CATEGORIES: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'all', label: 'All', icon: LayoutGrid },
  { id: 'pg', label: 'PG', icon: Building2 },
  { id: 'room', label: 'Room', icon: DoorOpen },
  { id: 'flat', label: 'Flat', icon: House },
  { id: 'roommate', label: 'Roommate', icon: Users },
  { id: 'saved', label: 'Saved', icon: Heart },
];
const inputCls = 'mt-1 min-h-11 w-full rounded-sm border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand';
const textBtn = 'min-h-11 px-1 text-[15px] font-semibold text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand disabled:text-ink-muted disabled:no-underline';

// lg and up shows list and map side by side; matches Tailwind's lg breakpoint
const WIDE = '(min-width: 1024px)';
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const m = window.matchMedia(WIDE);
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-line py-6 last:border-0">
      <legend className="float-left w-full text-[18px] font-semibold text-ink">{title}</legend>
      {hint && <p className="clear-both pt-1 text-[14px] text-ink-muted">{hint}</p>}
      <div className="clear-both flex flex-wrap gap-2 pt-4">{children}</div>
    </fieldset>
  );
}

/** One part of the desktop search pill: a small label over its current value. */
function Segment({ label, value, onClick, set }: { label: string; value: string; onClick: () => void; set: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-full px-6 text-left hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
      <span className="text-[12px] font-semibold text-ink">{label}</span>
      <span className={`truncate text-[14px] ${set ? 'text-ink' : 'text-ink-muted'}`}>{value}</span>
    </button>
  );
}

export function StaysBrowsePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState<'place' | 'filters' | 'rent' | null>(null);
  const [pickedCollege, setPickedCollege] = useState<CollegeValue>(null);
  const [areaInput, setAreaInput] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list'); // phones show one at a time; wide screens show both
  const [activeId, setActiveId] = useState('');
  const wide = useWide();
  const savedIds = useSavedStays();

  const get = (k: string) => params.get(k) ?? '';
  const college = get('college'), collegeName = get('cn'), area = get('area');
  // URL values are untrusted: unknown enums and out-of-range budgets are ignored.
  const oneOf = (k: string, allowed: string[]) => (allowed.includes(get(k)) ? get(k) : '');
  const type = oneOf('type', ['pg', 'room', 'flat', 'roommate']), gender = oneOf('gender', Object.keys(GENDER_LABEL));
  const sharing = oneOf('sharing', Object.keys(SHARING_LABEL)), lister = oneOf('lister', Object.keys(LISTER_LABEL));
  const rentN = Number(get('maxRent'));
  const maxRent = Number.isFinite(rentN) && rentN >= 1000 && rentN <= 60000 ? String(Math.round(rentN)) : '';
  const meals = get('meals') === '1' ? '1' : '', ac = get('ac') === '1' ? '1' : '';
  const savedOnly = get('saved') === '1';
  const place = collegeName || area || (college ? 'this area' : '');
  const mate = type === 'roommate' && !savedOnly;
  const newHref = mate ? '/stays/new?type=roommate' : '/stays/new';
  const newLabel = mate ? 'Post your room' : 'List your place';
  const category = savedOnly ? 'saved' : type || 'all';

  const set = useCallback((next: Record<string, string>) => {
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(next)) { if (v) out.set(k, v); else out.delete(k); }
      return out;
    }, { replace: true });
  }, [setParams]);
  const toggle = (k: string, v: string) => set({ [k]: get(k) === v ? '' : v });

  const filters: StayFilters = { college, area, type, gender, sharing, maxRent, meals, ac, lister };
  const results = useInfiniteQuery({
    queryKey: ['stays', user?.id ?? 'anon', filters],
    queryFn: ({ pageParam }) => StaysService.list(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: !savedOnly,
  });
  // Saved view: fetch each saved id; removed or unapproved ones just drop out.
  const saved = useQueries({
    queries: savedOnly ? savedIds.map((id) => ({ queryKey: ['stay', id, user?.id ?? 'anon'], queryFn: () => StaysService.get(id), retry: false, staleTime: 60_000 })) : [],
  });
  const savedItems = saved.map((q) => q.data).filter((s): s is Stay => !!s);
  const savedReady = saved.every((q) => !q.isPending);

  const items = savedOnly ? savedItems : results.data?.pages.flatMap((p) => p.items) ?? [];
  const total = savedOnly ? savedItems.length : results.data?.pages[0]?.total ?? 0;
  const pending = savedOnly ? !savedReady && !savedItems.length : results.isPending;
  const loaded = savedOnly ? savedReady : results.isSuccess;

  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = results;
  useEffect(() => {
    const el = sentinel.current;
    if (savedOnly || !el || !shouldLoadMore({ hasNextPage, isFetchingNextPage, isError })) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) void fetchNextPage(); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [savedOnly, hasNextPage, isFetchingNextPage, isError, fetchNextPage, items.length]);

  // The insight needs a type and sharing; default to the commonest PG double.
  const insightType = type || 'pg';
  const insightSharing = (sharing || 'double') as Sharing;
  const insight = useQuery({
    queryKey: ['stays-insight', college, area, insightType, insightSharing],
    queryFn: () => StaysService.insight({ college, area, type: insightType, sharing: insightSharing }),
    enabled: !mate && !savedOnly && !!(college || area),
  });

  const openRent = () => {
    if (!user) { navigate('/login', { state: { from: { pathname: location.pathname + location.search } } }); return; }
    setSheet('rent');
  };
  const openPlace = () => {
    setPickedCollege(college ? { id: college, name: collegeName || 'Selected college', short_name: '', campus: '' } : null);
    setAreaInput(area);
    setSheet('place');
  };
  const applyPlace = () => {
    const c = pickedCollege && 'id' in pickedCollege ? pickedCollege : null;
    set({ college: c?.id ?? '', cn: c ? (c.id === college ? collegeName : c.name) : '', area: c ? '' : areaInput.trim(), saved: '' });
    setSheet(null);
  };
  const pickCategory = (id: string) => set(id === 'saved' ? { saved: '1', type: '' } : { saved: '', type: id === 'all' ? '' : id });

  const chips: { key: string; label: string }[] = [];
  if (gender) chips.push({ key: 'gender', label: GENDER_LABEL[gender as keyof typeof GENDER_LABEL] ?? gender });
  if (maxRent) chips.push({ key: 'maxRent', label: `Up to ${formatRent(Number(maxRent))}` });
  if (sharing) chips.push({ key: 'sharing', label: SHARING_LABEL[sharing as Sharing] ?? sharing });
  if (meals) chips.push({ key: 'meals', label: 'Meals' });
  if (ac) chips.push({ key: 'ac', label: 'AC' });
  if (lister) chips.push({ key: 'lister', label: LISTER_LABEL[lister as keyof typeof LISTER_LABEL] ?? lister });
  const clearFilters = () => set({ gender: '', maxRent: '', sharing: '', meals: '', ac: '', lister: '' });

  const forLabel = gender ? GENDER_LABEL[gender as keyof typeof GENDER_LABEL] : 'Anyone';
  const budgetLabel = maxRent ? `Up to ${formatRent(Number(maxRent))}` : 'Any budget';
  const noun = mate ? (total === 1 ? 'roommate post' : 'roommate posts') : total === 1 ? 'place' : 'places';
  const heading = savedOnly ? 'Saved places' : `${mate ? 'Roommates' : 'Stays'}${place ? ` near ${place}` : ''}`;
  const showMap = !mate && (wide || view === 'map');
  const count = chips.length > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold text-canvas">{chips.length}</span>;

  return (
    <div className="mx-auto w-full max-w-[1600px] pb-8">
      <Helmet><title>PGs, rooms & flats near college | MyCollegeGenie</title></Helmet>

      <div className="sticky top-0 z-20 border-b border-line bg-canvas">
        <div className="flex items-center gap-3 px-4 pt-4 sm:px-6">
          <div className="hidden w-40 shrink-0 xl:block" aria-hidden />
          <div role="search" aria-label="Search stays" className="mx-auto hidden w-full max-w-3xl items-center rounded-full border border-line bg-surface shadow-card transition-shadow hover:shadow-float md:flex">
            <Segment label="Where" value={place || 'Search a college or area'} set={!!place} onClick={openPlace} />
            <span className="h-8 w-px shrink-0 bg-line" aria-hidden />
            <Segment label="For" value={forLabel} set={!!gender} onClick={() => setSheet('filters')} />
            <span className="h-8 w-px shrink-0 bg-line" aria-hidden />
            <Segment label="Budget" value={budgetLabel} set={!!maxRent} onClick={() => setSheet('filters')} />
            <button type="button" onClick={openPlace} aria-label="Search" className="m-2 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">
              <Search className="h-5 w-5" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
          <button type="button" onClick={openPlace} aria-label="Search by college or area"
            className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-full border border-line bg-surface px-5 text-left shadow-card focus-visible:outline-2 focus-visible:outline-brand md:hidden">
            <Search className="h-5 w-5 shrink-0 text-ink" strokeWidth={2.5} aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-ink">{place || 'Where do you study?'}</span>
              <span className="block truncate text-[12px] text-ink-muted">{forLabel} · {budgetLabel}</span>
            </span>
          </button>
          <button type="button" onClick={() => setSheet('filters')} aria-label={`Filters${chips.length ? `, ${chips.length} on` : ''}`}
            className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink focus-visible:outline-2 focus-visible:outline-brand md:hidden">
            <SlidersHorizontal className="h-5 w-5" aria-hidden />
            {count && <span className="absolute -right-1 -top-1">{count}</span>}
          </button>
          <div className="hidden w-40 shrink-0 justify-end xl:flex">
            <Link to={newHref} className="inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand">{newLabel}</Link>
          </div>
        </div>

        <div className="flex items-end gap-4 px-4 pt-3 sm:px-6">
          <nav aria-label="Kind of stay" className="scrollbar-hide -mb-px flex min-w-0 flex-1 gap-7 overflow-x-auto sm:gap-9">
            {CATEGORIES.map(({ id, label, icon: Icon }) => {
              const on = category === id;
              return (
                <button key={id} type="button" aria-pressed={on} onClick={() => pickCategory(id)}
                  className={`flex min-h-11 shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${on ? 'border-ink text-ink' : 'border-transparent text-ink-muted hover:border-line hover:text-ink'}`}>
                  <Icon className="h-6 w-6" strokeWidth={on ? 2 : 1.5} aria-hidden />
                  {label}
                </button>
              );
            })}
          </nav>
          <button type="button" onClick={() => setSheet('filters')}
            className="mb-3 hidden min-h-11 shrink-0 items-center gap-2 rounded-card border border-line bg-surface px-4 text-[13px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand md:inline-flex">
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters {count}
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 pt-5 sm:px-6">
        {chips.length > 0 && (
          <div className="scrollbar-hide -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Filters on">
            {chips.map((c) => <Fragment key={c.key}><Chip selected removable onRemove={() => set({ [c.key]: '' })}>{c.label}</Chip></Fragment>)}
            <button type="button" onClick={clearFilters} className={`${textBtn} shrink-0 text-[14px]`}>Clear all</button>
          </div>
        )}

        {!mate && !savedOnly && ((college && collegeName) || area) && <PriceInsight insight={insight.data} placeName={place} sharing={insightSharing} onAdd={openRent} />}

        <div className={showMap && wide ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] gap-6' : ''}>
          <section aria-labelledby="stays-heading" className={`space-y-5 ${!mate && view === 'map' ? 'hidden lg:block' : ''}`}>
            <div>
              <h1 id="stays-heading" className="text-[22px] font-semibold text-ink">{heading}</h1>
              <p className="min-h-5 text-[14px] text-ink-muted" aria-live="polite">{loaded ? `${total} ${noun}` : ''}</p>
            </div>
            {pending && <div className={GRID}>{[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><Skeleton className="aspect-square w-full rounded-card" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/3" /></div>)}</div>}
            {!savedOnly && results.isError && !items.length && (
              <div className="rounded-card border border-line p-6 text-center">
                <p className="mb-3 text-[15px] text-ink">Couldn't load stays</p>
                <Button onClick={() => void results.refetch()}>Retry</Button>
              </div>
            )}
            {loaded && items.length === 0 && (
              <EmptyState
                title={savedOnly ? 'No saved places yet' : mate ? 'No roommate posts yet' : place ? `No listings near ${place} yet` : 'No listings yet'}
                body={savedOnly ? 'Tap the heart on any place to keep it here.' : mate ? 'Have a room and want someone to share it? Post it here.' : 'Know a good place? Help juniors find it, or tell us what you pay.'}
                action={savedOnly
                  ? <Button variant="secondary" onClick={() => pickCategory('all')}>Start exploring</Button>
                  : <div className="flex flex-wrap justify-center gap-2">
                      <Link to={newHref} className="inline-flex min-h-11 items-center rounded-sm bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">{newLabel}</Link>
                      {!mate && <Button variant="secondary" onClick={openRent}>What do you pay?</Button>}
                    </div>}
              />
            )}
            {items.length > 0 && <ul className={GRID}>{items.map((s) => (
              <li key={s.id} onMouseEnter={() => setActiveId(s.id)} onMouseLeave={() => setActiveId('')} onFocus={() => setActiveId(s.id)} onBlur={() => setActiveId('')}><StayCard stay={s} /></li>
            ))}</ul>}
            <div ref={sentinel} aria-hidden className="h-1" />
            {isFetchingNextPage && <Skeleton className="h-40 w-full rounded-card" />}
            {!savedOnly && isError && items.length > 0 && <Button variant="secondary" className="mx-auto flex" onClick={() => void fetchNextPage()}>Couldn't load more. Retry</Button>}
            {!savedOnly && (
              <div className="flex flex-col items-center gap-1 border-t border-line pt-8 text-center xl:hidden">
                <p className="text-[15px] text-ink-muted">{mate ? 'Have a room to share?' : 'Have a room to give out?'}</p>
                <Link to={newHref} className={textBtn}>{newLabel}</Link>
              </div>
            )}
          </section>
          {showMap && (
            <div className="h-[calc(100dvh-16rem)] overflow-hidden rounded-card lg:sticky lg:top-44 lg:h-[calc(100dvh-12rem)]">
              <StaysMap stays={items} activeId={activeId} onOpen={(id) => navigate(`/stays/${id}`)} />
            </div>
          )}
        </div>
      </div>

      {!mate && (
        <button type="button" onClick={() => setView(view === 'map' ? 'list' : 'map')}
          className="fixed bottom-24 left-1/2 z-30 inline-flex min-h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-canvas shadow-float focus-visible:outline-2 focus-visible:outline-brand lg:hidden">
          {view === 'map' ? <>Show list <List className="h-5 w-5" aria-hidden /></> : <>Show map <MapIcon className="h-5 w-5" aria-hidden /></>}
        </button>
      )}

      <Sheet open={sheet === 'place'} onClose={() => setSheet(null)} title="Where do you study?">
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6">
          <CollegePicker value={pickedCollege} onChange={setPickedCollege} />
          <div className="flex items-center gap-3 text-[13px] text-ink-muted" aria-hidden><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
          <div>
            <label htmlFor="stay-area" className="block text-[13px] font-semibold text-ink">Type an area</label>
            <input id="stay-area" value={areaInput} onChange={(e) => setAreaInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') applyPlace(); }} maxLength={120} placeholder="e.g. Kamla Nagar" className={inputCls} />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
          <button type="button" disabled={!college && !area} onClick={() => { set({ college: '', cn: '', area: '' }); setSheet(null); }} className={textBtn}>Clear</button>
          <Button onClick={applyPlace}><Search className="h-4 w-4" aria-hidden /> Search</Button>
        </div>
      </Sheet>

      <Sheet open={sheet === 'filters'} onClose={() => setSheet(null)} title="Filters">
        <div className="flex-1 overflow-y-auto px-6">
          <Section title="Who is it for?">{(Object.keys(GENDER_LABEL) as (keyof typeof GENDER_LABEL)[]).map((g) => <Fragment key={g}><Chip selected={gender === g} onToggle={() => toggle('gender', g)}>{GENDER_LABEL[g]}</Chip></Fragment>)}</Section>
          <Section title="Budget" hint={mate ? 'Your share per month' : 'Monthly rent, before deposit'}>{BUDGETS.map((b) => <Fragment key={b}><Chip selected={maxRent === String(b)} onToggle={() => toggle('maxRent', String(b))}>{`Up to ${formatRent(b)}`}</Chip></Fragment>)}</Section>
          <Section title="Sharing">{(Object.keys(SHARING_LABEL) as Sharing[]).filter((s) => !mate || s !== 'single').map((s) => <Fragment key={s}><Chip selected={sharing === s} onToggle={() => toggle('sharing', s)}>{SHARING_LABEL[s]}</Chip></Fragment>)}</Section>
          <Section title="Amenities">
            <Chip selected={!!meals} onToggle={() => toggle('meals', '1')}>Meals included</Chip>
            <Chip selected={!!ac} onToggle={() => toggle('ac', '1')}>AC</Chip>
          </Section>
          <Section title="Listed by" hint="Students living there know it best.">{(Object.keys(LISTER_LABEL) as (keyof typeof LISTER_LABEL)[]).map((l) => <Fragment key={l}><Chip selected={lister === l} onToggle={() => toggle('lister', l)}>{LISTER_LABEL[l]}</Chip></Fragment>)}</Section>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
          <button type="button" disabled={!chips.length} onClick={clearFilters} className={textBtn}>Clear all</button>
          <Button onClick={() => setSheet(null)}>{loaded && !savedOnly ? `Show ${total} ${noun}` : 'Show results'}</Button>
        </div>
      </Sheet>

      {sheet === 'rent' && (
        <RentReportSheet
          onClose={() => setSheet(null)}
          initial={{ college: college ? { id: college, name: collegeName } : undefined, area, type: (insightType as StayType), sharing: insightSharing }}
        />
      )}
    </div>
  );
}
