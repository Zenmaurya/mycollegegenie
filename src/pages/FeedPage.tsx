import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ImagePlus, UserRound } from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { useAuth } from '../context/AuthContext';
import { useComposer } from '../components/shell/AppShell';
import { getFeedPage } from '../services/feedService';
import { signupCardAfter, shouldLoadMore, uniqueByTitle, FEED_TOPIC_ORDER, readSeen, rememberSeen } from '../lib/feed';
import { useResources } from '../context/ResourceContext';
import { College_COURSES, topicLabel } from '../constants';
import type { FeedItem, FeedTab, NewsItem } from '../types';
import { PostCard } from '../components/feed/PostCard';
import { EventCard } from '../components/feed/EventCard';
import { NewsCard } from '../components/feed/NewsCard';
import { EventsStrip } from '../components/feed/EventsStrip';
import { SuggestedCommunitiesRow, SuggestedPeopleRow } from '../components/feed/FeedSuggestions';
import { Skeleton } from '../components/ui/skeleton';
import { Tabs } from '../components/ui/Tabs';
import { Chip } from '../components/ui/Chip';
import { Sheet } from '../components/ui/Sheet';
import { EmptyState } from '../components/ui/EmptyState';
import { DeadlineBanner } from '../components/feed/DeadlineBanner';
import { PickCollegeCard } from '../components/feed/PickCollegeCard';

type View = FeedTab | 'updates'; // 'updates' = college website notices, served from the news list, not the feed API
const TABS: { id: View; label: string }[] = [
  { id: 'foryou', label: 'For You' },
  { id: 'trending', label: 'Trending' },
  { id: 'recent', label: 'Recent' },
  { id: 'updates', label: 'Updates' },
];
const FOLLOWING_TAB = { id: 'following' as const, label: 'Following' };
const TAB_KEY = 'mcg-feed-tab';

function readTab(): View {
  try {
    const t = sessionStorage.getItem(TAB_KEY);
    if (t === 'foryou' || t === 'trending' || t === 'recent' || t === 'following' || t === 'updates') return t;
  } catch { /* storage blocked */ }
  return 'foryou';
}

function itemKey(item: FeedItem) {
  return item.kind === 'post' ? `p-${item.post.id}` : `${item.kind}-${item.item.id}`;
}

// Shaped like a post card so the page doesn't jump when real posts arrive.
const PostSkeleton = () => (
  <div className="rounded-card border border-line/70 bg-surface px-4 pb-3 pt-3" aria-hidden>
    <div className="flex items-center gap-2"><Skeleton className="h-6 w-6 rounded-full" /><Skeleton className="h-3 w-28" /></div>
    <Skeleton className="mt-3 h-4 w-4/5" /><Skeleton className="mt-2 h-3 w-full" /><Skeleton className="mt-1.5 h-3 w-3/5" />
    <div className="mt-3 flex gap-1.5"><Skeleton className="h-8 w-24 rounded-full" /><Skeleton className="h-8 w-14 rounded-full" /><Skeleton className="h-8 w-14 rounded-full" /></div>
  </div>
);

function SignupCard() {
  return (
    <div className="rounded-card border border-line/70 bg-surface p-5 text-center">
      <p className="text-[17px] font-bold text-ink">Join MCG to ask questions, save notes and message seniors</p>
      <Link to="/signup" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-ink px-6 text-[15px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-brand">Sign up</Link>
    </div>
  );
}

export function FeedPage({ news }: { news: NewsItem[] }) {
  const { user, appUser } = useAuth();
  const { open, postedAt } = useComposer();
  const [params, setParams] = useSearchParams();
  const [storedTab, setTab] = useState<View>(readTab);
  const tab: View = storedTab === 'following' && !user ? 'foryou' : storedTab; // Following needs a login
  const tabs = user ? [TABS[0], FOLLOWING_TAB, ...TABS.slice(1)] : TABS;
  const [courseOpen, setCourseOpen] = useState(false);
  const rawTopic = params.get('topic') || '';
  const topic = (FEED_TOPIC_ORDER as readonly string[]).includes(rawTopic) ? rawTopic : '';
  const course = params.get('course') || '';

  const setFilter = (key: 'topic' | 'course', value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const tabsRef = useRef<HTMLDivElement>(null);
  const chooseTab = (t: string) => {
    setTab(t as View);
    // tabs stay pinned while scrolling, so a switch from deep in the list starts the new list at its top
    const el = tabsRef.current;
    if (el && el.getBoundingClientRect().top <= 64) window.scrollTo({ top: el.offsetTop - 56 });
    try { sessionStorage.setItem(TAB_KEY, t); } catch { /* storage blocked */ }
  };

  // new seed per visit/refresh = new order; fixed for one scroll so offset pages stay consistent
  const [mix] = useState(() => ({ seed: Math.floor(Math.random() * 1e9), seen: readSeen() }));
  const q = useInfiniteQuery({
    queryKey: ['feed', tab, topic, course, postedAt, mix.seed],
    queryFn: ({ pageParam }) => getFeedPage({ tab: tab as FeedTab, cursor: pageParam, topic, course, ...mix }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.nextCursor ?? undefined,
    enabled: tab !== 'updates',
  });
  const { savedResourceIds, toggleSave } = useResources();
  const toggleRef = useRef(toggleSave);
  toggleRef.current = toggleSave;
  const onToggleSave = useCallback((id: string) => { void toggleRef.current(id); }, []);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  const items = uniqueByTitle(q.data?.pages.flatMap((p) => p.items) ?? [], (it) => (it.kind === 'news' ? it.item.title : null));
  useEffect(() => { rememberSeen(items.map((it) => (it.kind === 'post' ? it.post.id : it.item.id))); }, [items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const updates = uniqueByTitle(news.filter((n) => n.category !== 'Event'), (n) => n.title);

  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = q;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !shouldLoadMore({ hasNextPage, isFetchingNextPage, isError })) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) void fetchNextPage(); }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage, items.length]);

  const name = appUser?.displayName || (user?.user_metadata?.full_name as string) || '';
  const photo = appUser?.photoURL || (user?.user_metadata?.avatar_url as string | undefined);
  const signupAt = signupCardAfter(items.length, !!user);
  const filtered = !!(topic || course);

  return (
    <div className="mx-auto w-full max-w-[680px] space-y-4 px-3 py-4 sm:px-4">
      <h1 className="sr-only">MyCollegeGenie home feed</h1>
      {!online && <p role="status" className="rounded-card bg-canvas px-4 py-2 text-center text-[13px] text-ink-muted">You're offline. Showing what's already loaded.</p>}
      {!filtered && <EventsStrip />}

      <div className="flex items-center gap-2.5 rounded-card border border-line/70 bg-surface p-2.5 pl-3">
        {name || photo ? <Avatar src={photo} name={name || 'You'} /> : <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-canvas text-ink-muted"><UserRound className="h-5 w-5" /></span>}
        <button type="button" onClick={open} className="min-h-10 min-w-0 flex-1 truncate rounded-full border border-line/70 bg-canvas px-4 text-left text-[15px] text-ink-muted transition-colors hover:border-line hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand">
          Ask a question or share something…
        </button>
        <button type="button" onClick={open} aria-label="Post a photo" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"><ImagePlus className="h-5 w-5" aria-hidden /></button>
      </div>

      <PickCollegeCard />

      <DeadlineBanner />

      <div ref={tabsRef} className="sticky top-14 z-20 -mx-3 bg-canvas/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-canvas/80 sm:-mx-4 sm:px-4"><Tabs label="Feed" items={tabs} value={tab} onChange={chooseTab} /></div>

      {tab !== 'updates' && <div className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:mx-0 sm:px-0 sm:[mask-image:none]" aria-label="Filters" role="group">
        <Chip selected={!topic} onToggle={() => setFilter('topic', '')}>All</Chip>
        {FEED_TOPIC_ORDER.map((t) => (
          <React.Fragment key={t}>
            <Chip selected={topic === t} onToggle={() => setFilter('topic', topic === t ? '' : t)}>{topicLabel(t)}</Chip>
          </React.Fragment>
        ))}
        <Chip selected={!!course} onToggle={() => setCourseOpen(true)} removable={!!course} onRemove={() => setFilter('course', '')}>
          {course || 'Course'}
        </Chip>
      </div>}

      <Sheet open={courseOpen} onClose={() => setCourseOpen(false)} title="Filter by course">
        <ul className="flex-1 overflow-y-auto py-1">
          {College_COURSES.map((c) => (
            <li key={c}>
              <button type="button" onClick={() => { setFilter('course', c); setCourseOpen(false); }}
                className={`flex min-h-11 w-full items-center px-4 text-left text-[15px] hover:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${c === course ? 'font-bold text-ink' : 'text-ink'}`}>
                {c}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      {tab === 'updates' ? (
        <div role="tabpanel" aria-labelledby="tab-updates" className="space-y-3">
          <p className="text-[13px] text-ink-muted">Latest notices from college and DU websites, with a link to the original.</p>
          {updates.length === 0
            ? <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="No college updates yet" body="New notices show up here as soon as colleges post them." /></div>
            : updates.map((n, i) => <React.Fragment key={n.id ?? `${n.title}-${i}`}><NewsCard item={n} /></React.Fragment>)}
        </div>
      ) : (
      <div role="tabpanel" aria-labelledby={`tab-${tab}`} className="space-y-2">
        {q.isPending && [0, 1, 2].map((i) => <PostSkeleton key={i} />)}

        {q.isError && !items.length && (
          <div className="rounded-card border border-line/70 bg-surface p-6 text-center">
            <p className="mb-3 text-[15px] text-ink">Couldn't load the feed</p>
            <button type="button" onClick={() => void q.refetch()} className="min-h-11 rounded-full bg-ink px-5 text-[15px] font-semibold text-white">Retry</button>
          </div>
        )}

        {q.isSuccess && items.length === 0 && (
          <div className="rounded-card border border-line/70 bg-surface">
            <EmptyState
              title={tab === 'following' ? 'No posts from people you follow' : topic ? `No posts in ${topicLabel(topic)} yet.` : course ? 'No posts for this course yet.' : 'Nothing here yet'}
              body={tab === 'following' ? 'Follow people to see their posts here.' : topic || course ? 'Ask the first question!' : 'Be the first to ask a question!'}
              action={tab === 'following'
                ? <Link to="/people" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-[15px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-brand">Find people</Link>
                : <button type="button" onClick={open} className="min-h-11 rounded-full bg-ink px-5 text-[15px] font-semibold text-white">Create post</button>}
            />
          </div>
        )}

        {items.map((item, i) => (
          <React.Fragment key={itemKey(item)}>
            {i === signupAt && <SignupCard />}
            {i === 3 && !filtered && tab === 'foryou' && <SuggestedCommunitiesRow />}
            {i === 9 && !filtered && tab === 'foryou' && <SuggestedPeopleRow />}
            {item.kind === 'post' && <PostCard post={item.post} isSaved={savedResourceIds.includes(item.post.id)} onToggleSave={onToggleSave} />}
            {item.kind === 'event' && <EventCard item={item.item} />}
            {item.kind === 'news' && <NewsCard item={item.item} />}
          </React.Fragment>
        ))}

        <div ref={sentinel} aria-hidden className="h-1" />
        {isFetchingNextPage && <PostSkeleton />}
        {q.isError && items.length > 0 && (
          <button type="button" onClick={() => void fetchNextPage()} className="mx-auto block min-h-11 rounded-full border border-line px-5 text-[15px] font-semibold text-ink">Couldn't load more. Retry</button>
        )}
        {q.isSuccess && !hasNextPage && items.length > 0 && (
          <p className="py-3 text-center text-[13px] text-ink-muted">You're all caught up</p>
        )}
      </div>
      )}
    </div>
  );
}
