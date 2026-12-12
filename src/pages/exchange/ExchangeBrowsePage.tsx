import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import {
  Armchair, BedSingle, Bike, BookOpen, FlaskConical, Headphones, Heart, LayoutGrid, Laptop, NotebookPen, Package, Plus, Search,
  Shirt, SlidersHorizontal, Smartphone, Ticket, type LucideIcon,
} from '../../components/icons';
import { useAuth } from '../../context/AuthContext';
import { shouldLoadMore } from '../../lib/feed';
import { EXCHANGE_CATEGORIES, SORT_CHOICES, TYPE_CHIPS, type Listing } from '../../lib/exchange';
import { useSavedItems } from '../../lib/savedStays';
import { SAMPLE_ITEMS, SAMPLE_ITEMS_UNTIL, sampleItemsFor } from '../../lib/sampleExchange';
import { ExchangeService, type ExchangeFilters } from '../../services/exchangeService';
import { ItemCard } from '../../components/exchange/ItemCard';
import { CollegePicker, type CollegeValue } from '../../components/onboarding/CollegePicker';
import { FilterChips } from '../../components/ui/FilterChips';
import { Sheet } from '../../components/ui/Sheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5';
const ALL = 'all';
const CATEGORY_ICON: Record<string, LucideIcon> = {
  Books: BookOpen, 'Notes & stationery': NotebookPen, Electronics: Headphones, 'Laptops & tablets': Laptop, Phones: Smartphone,
  'Cycles & scooters': Bike, Furniture: Armchair, 'Hostel essentials': BedSingle, 'Lab coats & instruments': FlaskConical,
  Fashion: Shirt, 'Event tickets': Ticket, Other: Package,
};
// Short labels keep the icon row tidy; the full name stays in aria-label and headings.
const SHORT: Record<string, string> = { 'Notes & stationery': 'Stationery', 'Laptops & tablets': 'Laptops', 'Cycles & scooters': 'Cycles', 'Hostel essentials': 'Hostel', 'Lab coats & instruments': 'Lab gear', 'Event tickets': 'Tickets' };
const textBtn = 'min-h-11 px-1 text-[15px] font-semibold text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand';
const sellBtn = 'min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-brand px-5 text-[15px] font-semibold text-white shadow-card transition-transform hover:bg-brand-hover active:scale-95 focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transform-none';

function Segment({ label, value, onClick, set }: { label: string; value: string; onClick: () => void; set: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-full px-6 text-left hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
      <span className="text-[12px] font-semibold text-ink">{label}</span>
      <span className={`truncate text-[14px] ${set ? 'text-ink' : 'text-ink-muted'}`}>{value}</span>
    </button>
  );
}

/** Radio pills used in the filters sheet. */
function Pills({ legend, options, value, onPick }: { legend: string; options: { v: string; l: string }[]; value: string; onPick: (v: string) => void }) {
  return (
    <fieldset className="space-y-3 border-b border-line pb-6">
      <legend className="pb-3 text-[18px] font-semibold text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.v} className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-5 text-[14px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${value === o.v ? 'border-ink bg-ink text-canvas' : 'border-line text-ink hover:border-ink'}`}>
            <input type="radio" name={legend} className="sr-only" checked={value === o.v} onChange={() => onPick(o.v)} />{o.l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ExchangeBrowsePage() {
  const { user, appUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState<'college' | 'filters' | null>(null);
  const [picked, setPicked] = useState<CollegeValue>(null);
  const savedIds = useSavedItems();

  const get = (k: string) => params.get(k) ?? '';
  const q = get('q');
  // URL values are untrusted: unknown enums are ignored.
  const type = TYPE_CHIPS.some((t) => t.v === get('type')) ? get('type') : '';
  const category = (EXCHANGE_CATEGORIES as readonly string[]).includes(get('category')) ? get('category') : '';
  const sort = SORT_CHOICES.some((s) => s.v && s.v === get('sort')) ? get('sort') : '';
  const savedOnly = get('saved') === '1';
  // college: absent = the viewer's own college, "all" = everywhere
  const collegeParam = get('college');
  const college = collegeParam === ALL ? '' : collegeParam || appUser?.collegeId || '';
  const collegeName = collegeParam === ALL ? '' : collegeParam ? get('cn') : appUser?.collegeName || '';
  const [qInput, setQInput] = useState(q);
  const showResults = !savedOnly && !!(q || type || category || sort);

  const set = useCallback((next: Record<string, string>) => {
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(next)) { if (v) out.set(k, v); else out.delete(k); }
      return out;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    if (qInput.trim() === q) return;
    const t = setTimeout(() => set({ q: qInput.trim(), saved: '' }), 300);
    return () => clearTimeout(t);
  }, [qInput, q, set]);
  useEffect(() => setQInput(q), [q]);

  const filters: ExchangeFilters = { q, type, category, college, sort };
  const results = useInfiniteQuery({
    queryKey: ['exchange', user?.id ?? 'anon', filters],
    queryFn: ({ pageParam }) => ExchangeService.list(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: showResults,
  });
  const sections = useQuery({
    queryKey: ['exchange-sections', user?.id ?? 'anon', college],
    queryFn: () => ExchangeService.sections(college || undefined),
    enabled: !showResults && !savedOnly,
  });
  // Saved view: fetch each saved id; removed ones just drop out.
  const saved = useQueries({
    queries: savedOnly ? savedIds.map((id) => ({ queryKey: ['exchange-item', id, user?.id ?? 'anon'], queryFn: () => ExchangeService.get(id), retry: false, staleTime: 60_000 })) : [],
  });
  const savedItems = saved.map((s) => s.data).filter((i): i is Listing => !!i);
  const savedReady = saved.every((s) => !s.isPending);

  const items = savedOnly ? savedItems : results.data?.pages.flatMap((p) => p.items) ?? [];
  const total = savedOnly ? savedItems.length : results.data?.pages[0]?.total ?? 0;

  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = results;
  useEffect(() => {
    const el = sentinel.current;
    if (!showResults || !el || !shouldLoadMore({ hasNextPage, isFetchingNextPage, isError })) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) void fetchNextPage(); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [showResults, hasNextPage, isFetchingNextPage, isError, fetchNextPage, items.length]);

  const openCollege = () => {
    setPicked(college ? { id: college, name: collegeName || 'Selected college', short_name: '', campus: '' } : null);
    setSheet('college');
  };
  const applyCollege = () => {
    const c = picked && 'id' in picked ? picked : null;
    if (c) set({ college: c.id, cn: c.name }); else set({ college: ALL, cn: '' });
    setSheet(null);
  };
  const pickCategory = (c: string) => set(c === 'saved' ? { saved: savedOnly ? '' : '1', category: '' } : { category: category === c ? '' : c, saved: '' });
  // keeps the college choice, drops everything else
  const clearAll = () => setParams((prev) => { const o = new URLSearchParams(); for (const k of ['college', 'cn']) { const v = prev.get(k); if (v) o.set(k, v); } return o; }, { replace: true });

  const chips: { key: string; label: string }[] = [];
  if (q) chips.push({ key: 'q', label: `"${q}"` });
  if (type) chips.push({ key: 'type', label: TYPE_CHIPS.find((t) => t.v === type)?.l ?? type });
  if (sort) chips.push({ key: 'sort', label: SORT_CHOICES.find((s) => s.v === sort)?.l ?? sort });
  const filterCount = (type ? 1 : 0) + (sort ? 1 : 0);
  const near = college ? `Near ${collegeName || 'my college'}` : 'All of DU';
  const typeName = TYPE_CHIPS.find((t) => t.v === type)?.l;
  const heading = savedOnly ? 'Saved items' : [category || (q ? `Results for "${q}"` : 'Items'), college && collegeName ? `near ${collegeName}` : ''].filter(Boolean).join(' ');
  const skeleton = <div className={GRID}>{[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><Skeleton className="aspect-square w-full rounded-card" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-2/3" /></div>)}</div>;
  const retryBox = (onRetry: () => void) => (
    <div className="rounded-card border border-line p-6 text-center">
      <p className="mb-3 text-[15px] text-ink">Couldn't load items</p>
      <Button onClick={onRetry}>Retry</Button>
    </div>
  );
  // Labelled examples fill the page until real listings arrive; real items always come first.
  const samples = savedOnly ? [] : showResults
    ? (results.isSuccess && total < SAMPLE_ITEMS_UNTIL && !hasNextPage ? sampleItemsFor(filters) : [])
    : (sections.isSuccess && sections.data.picks.length < SAMPLE_ITEMS_UNTIL ? SAMPLE_ITEMS : []);
  const samplesBlock = samples.length > 0 && (
    <section aria-labelledby="samples-h" className="space-y-5">
      <div className="flex flex-col gap-4 rounded-card border border-dashed border-line p-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h2 id="samples-h" className="text-[17px] font-semibold text-ink">Sample listings</h2>
          <p className="text-[14px] text-ink-muted">Only a few real items here yet. These examples show how listings will look. They are not real and can't be contacted.</p>
        </div>
        <Link to="/exchange/sell" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">List your item</Link>
      </div>
      <ul className={GRID}>{samples.map((i) => <li key={i.id}><ItemCard item={i} /></li>)}</ul>
    </section>
  );
  const sellLink = <Link to="/exchange/sell" className="inline-flex min-h-11 items-center rounded-sm bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">Sell something</Link>;

  return (
    <div className="mx-auto w-full max-w-[1600px] pb-24 md:pb-8">
      <Helmet><title>Campus Exchange: buy, sell and rent on campus | MyCollegeGenie</title></Helmet>

      <div className="sticky top-14 z-20 border-b border-line bg-canvas">
        <div className="flex items-center gap-3 px-4 pt-4 sm:px-6">
          <div role="search" aria-label="Search Campus Exchange" className="mx-auto hidden w-full max-w-3xl items-center rounded-full border border-line bg-surface shadow-card transition-shadow focus-within:shadow-float hover:shadow-float md:flex">
            <label className="flex min-h-14 min-w-0 flex-[1.4] flex-col justify-center rounded-full px-6 focus-within:bg-canvas">
              <span className="text-[12px] font-semibold text-ink">What</span>
              <input type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Books, cycles, laptops..." className="w-full bg-transparent text-[14px] text-ink placeholder:text-ink-muted focus:outline-none" />
            </label>
            <span className="h-8 w-px shrink-0 bg-line" aria-hidden />
            <Segment label="Where" value={near} set={!!college} onClick={openCollege} />
            <span className="h-8 w-px shrink-0 bg-line" aria-hidden />
            <Segment label="Type" value={typeName ?? 'Buy, rent or free'} set={!!type} onClick={() => setSheet('filters')} />
            <button type="button" onClick={() => set({ q: qInput.trim(), saved: '' })} aria-label="Search" className="m-2 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">
              <Search className="h-5 w-5" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
          <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-full border border-line bg-surface px-5 shadow-card focus-within:outline-2 focus-within:outline-brand md:hidden">
            <Search className="h-5 w-5 shrink-0 text-ink" strokeWidth={2.5} aria-hidden />
            <div className="min-w-0 flex-1">
              <input type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} aria-label="Search items" placeholder="What do you need?" className="block w-full bg-transparent text-[14px] font-semibold text-ink placeholder:text-ink focus:outline-none" />
              <button type="button" onClick={openCollege} className="block max-w-full truncate text-left text-[12px] text-ink-muted underline-offset-2 hover:underline">{near}</button>
            </div>
          </div>
          <button type="button" onClick={() => setSheet('filters')} aria-label={`Filters${filterCount ? `, ${filterCount} on` : ''}`}
            className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink focus-visible:outline-2 focus-visible:outline-brand md:hidden">
            <SlidersHorizontal className="h-5 w-5" aria-hidden />
            {filterCount > 0 && <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold text-canvas">{filterCount}</span>}
          </button>
          <Link to="/exchange/sell" className={`${sellBtn} hidden min-h-12 md:inline-flex`}><Plus className="h-5 w-5" strokeWidth={2.5} aria-hidden /> Sell</Link>
        </div>

        <div className="flex items-end gap-4 px-4 pt-3 sm:px-6">
          <nav aria-label="Categories" className="scrollbar-hide -mb-px flex min-w-0 flex-1 gap-6 overflow-x-auto pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-48px),transparent)] lg:gap-8">
            {[{ id: '', label: 'All', icon: LayoutGrid }, { id: 'saved', label: 'Saved', icon: Heart }, ...EXCHANGE_CATEGORIES.map((c) => ({ id: c as string, label: SHORT[c] ?? c, icon: CATEGORY_ICON[c] ?? Package }))].map(({ id, label, icon: Icon }) => {
              const on = id === 'saved' ? savedOnly : id ? category === id && !savedOnly : !category && !savedOnly;
              return (
                <button key={id || 'all'} type="button" aria-pressed={on} aria-label={id && id !== 'saved' ? id : label} onClick={() => (id ? pickCategory(id) : set({ category: '', saved: '' }))}
                  className={`flex min-h-11 shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${on ? 'border-ink text-ink' : 'border-transparent text-ink-muted hover:border-line hover:text-ink'}`}>
                  <Icon className="h-6 w-6" strokeWidth={on ? 2 : 1.5} aria-hidden />
                  {label}
                </button>
              );
            })}
          </nav>
          <button type="button" onClick={() => setSheet('filters')}
            className="mb-3 hidden min-h-11 shrink-0 items-center gap-2 rounded-card border border-line bg-surface px-4 text-[13px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand md:inline-flex">
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters {filterCount > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold text-canvas">{filterCount}</span>}
          </button>
        </div>
      </div>

      <div className="space-y-10 px-4 pt-5 sm:px-6">
        {showResults || savedOnly ? (
          <section aria-labelledby="ex-heading" className="space-y-5">
            {!savedOnly && <FilterChips items={chips} onRemove={(k) => set({ [k]: '' })} onClear={clearAll} />}
            <div>
              <h1 id="ex-heading" className="text-[22px] font-semibold text-ink">{heading}</h1>
              <p className="min-h-5 text-[14px] text-ink-muted" aria-live="polite">{(savedOnly ? savedReady : results.isSuccess) ? `${total} ${total === 1 ? 'item' : 'items'}` : ''}</p>
            </div>
            {(savedOnly ? !savedReady && !savedItems.length : results.isPending) && skeleton}
            {!savedOnly && results.isError && !items.length && retryBox(() => void results.refetch())}
            {(savedOnly ? savedReady : results.isSuccess) && items.length === 0 && !samples.length && (
              <EmptyState
                title={savedOnly ? 'No saved items yet' : 'Nothing here yet'}
                body={savedOnly ? 'Tap the heart on any item to keep it here.' : college ? 'Try all of DU or a different search, or list it yourself.' : 'Try a different search, or list it yourself.'}
                action={savedOnly
                  ? <Button variant="secondary" onClick={() => set({ saved: '' })}>Start exploring</Button>
                  : <div className="flex flex-wrap justify-center gap-2">{college && <Button variant="secondary" onClick={() => set({ college: ALL, cn: '' })}>Search all of DU</Button>}{sellLink}</div>}
              />
            )}
            {items.length > 0 && <ul className={GRID}>{items.map((i) => <li key={i.id}><ItemCard item={i} /></li>)}</ul>}
            {samplesBlock}
            <div ref={sentinel} aria-hidden className="h-1" />
            {isFetchingNextPage && <Skeleton className="h-40 w-full rounded-card" />}
            {!savedOnly && isError && items.length > 0 && <Button variant="secondary" className="mx-auto flex" onClick={() => void fetchNextPage()}>Couldn't load more. Retry</Button>}
          </section>
        ) : (
          <>
            {sections.isPending && skeleton}
            {sections.isError && retryBox(() => void sections.refetch())}
            {sections.isSuccess && (
              <>
                {sections.data.picks.length === 0 && sections.data.free.length === 0 && !samples.length && (
                  <EmptyState
                    title="No listings yet"
                    body={college ? 'Nothing near your college so far. Try all of DU, or be the first to list.' : 'Be the first to list something.'}
                    action={<div className="flex flex-wrap justify-center gap-2">{college && <Button variant="secondary" onClick={() => set({ college: ALL, cn: '' })}>Search all of DU</Button>}{sellLink}</div>}
                  />
                )}
                {sections.data.picks.length > 0 && (
                  <section aria-labelledby="picks-h" className="space-y-5">
                    <h1 id="picks-h" className="text-[22px] font-semibold text-ink">{college ? `Fresh picks near ${collegeName || 'you'}` : 'Fresh picks across DU'}</h1>
                    <ul className={GRID}>{sections.data.picks.map((i) => <li key={i.id}><ItemCard item={i} /></li>)}</ul>
                  </section>
                )}
                {sections.data.free.length > 0 && (
                  <section aria-labelledby="free-h" className="space-y-5">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <h2 id="free-h" className="text-[22px] font-semibold text-ink">Free for juniors</h2>
                        <p className="text-[14px] text-ink-muted">Seniors passing on books, notes and hostel stuff.</p>
                      </div>
                      <button type="button" onClick={() => set({ type: 'free' })} className={`${textBtn} shrink-0 text-[14px]`}>Show all</button>
                    </div>
                    <ul className="scrollbar-hide -mx-4 flex gap-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                      {sections.data.free.map((i) => <li key={i.id} className="w-44 shrink-0 md:w-56"><ItemCard item={i} /></li>)}
                    </ul>
                  </section>
                )}
                {samplesBlock}
                {sections.data.categories.some((c) => c.count > 0) && (
                  <section aria-labelledby="cat-h" className="space-y-5">
                    <h2 id="cat-h" className="text-[22px] font-semibold text-ink">Browse by category</h2>
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      {sections.data.categories.filter((c) => c.count > 0).sort((a, b) => b.count - a.count).map((c) => {
                        const Icon = CATEGORY_ICON[c.category] ?? Package;
                        return (
                          <li key={c.category}>
                            <button type="button" onClick={() => pickCategory(c.category)} className="flex min-h-24 w-full flex-col justify-between gap-3 rounded-card border border-line p-4 text-left transition-[border-color,box-shadow] hover:border-ink hover:shadow-card focus-visible:outline-2 focus-visible:outline-brand">
                              <Icon className="h-7 w-7 text-ink" strokeWidth={1.5} aria-hidden />
                              <span>
                                <span className="line-clamp-1 block text-[15px] font-semibold text-ink">{c.category}</span>
                                <span className="text-[13px] text-ink-muted">{c.count} {c.count === 1 ? 'item' : 'items'}</span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </>
            )}
          </>
        )}

        <div className="flex flex-col items-center gap-2 rounded-card border border-line px-6 py-8 text-center">
          <p className="text-[18px] font-semibold text-ink">Got something you don't use?</p>
          <p className="max-w-md text-[15px] text-ink-muted">Sell it, rent it out or give it to a junior. Listing takes a minute and stays on campus.</p>
          <Link to="/exchange/sell" className={`${sellBtn} mt-2 inline-flex`}><Plus className="h-5 w-5" strokeWidth={2.5} aria-hidden /> Start selling</Link>
        </div>
      </div>

      <Link to="/exchange/sell" aria-label="Sell an item" className={`${sellBtn} fixed bottom-24 right-4 z-30 inline-flex md:hidden`}><Plus className="h-5 w-5" strokeWidth={2.5} aria-hidden /> Sell</Link>

      <Sheet animated open={sheet === 'college'} onClose={() => setSheet(null)} title="Near which college?">
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <CollegePicker value={picked} onChange={setPicked} />
          <Button onClick={applyCollege}>{picked && 'id' in picked ? 'Show items' : 'Show all of DU'}</Button>
          <Button variant="ghost" onClick={() => { set({ college: ALL, cn: '' }); setSheet(null); }}>All of DU</Button>
        </div>
      </Sheet>

      <Sheet animated open={sheet === 'filters'} onClose={() => setSheet(null)} title="Filters">
        <div className="flex flex-1 flex-col overflow-y-auto">
          <div className="space-y-6 p-5">
            <Pills legend="Type" options={[{ v: '', l: 'Any' }, ...TYPE_CHIPS]} value={type} onPick={(v) => set({ type: v, saved: '' })} />
            <Pills legend="Sort by" options={SORT_CHOICES} value={sort} onPick={(v) => set({ sort: v, saved: '' })} />
            <div className="space-y-3">
              <p className="text-[18px] font-semibold text-ink">Where</p>
              <button type="button" onClick={openCollege} className="flex min-h-12 w-full items-center justify-between rounded-sm border border-line px-4 text-left text-[15px] text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand">
                {near} <span className="text-[14px] font-semibold underline underline-offset-2">Change</span>
              </button>
            </div>
          </div>
          <div className="sticky bottom-0 mt-auto flex items-center justify-between gap-3 border-t border-line bg-canvas px-5 py-4">
            <button type="button" onClick={() => set({ type: '', sort: '' })} disabled={!filterCount} className={`${textBtn} disabled:text-ink-muted disabled:no-underline`}>Clear all</button>
            <Button size="lg" onClick={() => setSheet(null)}>Show items</Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
