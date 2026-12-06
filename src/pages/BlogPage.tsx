import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { toast } from 'sonner';
import { ArrowUp, Check, ChevronRight, Clock, PenSquare, Pencil, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Tabs } from '../components/ui/Tabs';
import { Chip } from '../components/ui/Chip';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/skeleton';
import { PostActions } from '../components/feed/PostActions';
import { UserLink } from '../components/profile/UserLink';
import {
  BLOG_CATEGORIES, BlogComment, BlogPost, BlogSort, BlogSummary,
  addBlogComment, blogComments, deleteBlog, deleteBlogComment, getBlog, listBlogs, myBlogs, timeAgo, voteBlog,
} from '../services/blogService';

const SITE = 'https://mycollegegenie.in';
const STATUS_LABEL: Record<string, string> = { draft: 'Draft', pending: 'In review', published: 'Published', rejected: 'Not approved' };
const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-line/60 text-ink-muted', pending: 'bg-amber-50 text-amber-700', published: 'bg-emerald-50 text-emerald-700', rejected: 'bg-red-50 text-danger',
};
const isStaffRole = (r?: string) => r === 'admin' || r === 'moderator';

// Reddit-style vote with an optimistic update; score is the net of Sparks and Poofs
function useBlogVote(post: Pick<BlogSummary, 'id' | 'score' | 'my_vote'>) {
  const { appUser, openAuthModal } = useAuth();
  const [state, setState] = useState({ score: post.score, my: post.my_vote || 0 });
  useEffect(() => setState({ score: post.score, my: post.my_vote || 0 }), [post.id, post.score, post.my_vote]);
  const vote = async (dir: 1 | -1) => {
    if (!appUser) { openAuthModal('Log in to vote on posts'); return; }
    const next = state.my === dir ? 0 : dir;
    const prev = state;
    setState({ score: state.score - state.my + next, my: next });
    try { const r = await voteBlog(post.id, next as 1 | -1 | 0); setState({ score: r.score, my: r.my_vote }); }
    catch { setState(prev); toast.error("Couldn't save your vote. Please try again."); }
  };
  return { ...state, vote };
}

async function shareLink(url: string, title: string) {
  if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled */ } return; }
  try { await navigator.clipboard.writeText(url); toast.success('Link copied!'); } catch { /* clipboard blocked */ }
}

function BlogCard({ post }: { post: BlogSummary }) {
  const navigate = useNavigate();
  const v = useBlogVote(post);
  const href = `/blog/${post.slug}`;
  return (
    <article onClick={() => navigate(href)} className="cursor-pointer rounded-card border border-line/70 bg-surface px-4 pb-2 pt-3 transition-colors hover:border-ink-muted/40">
      <header className="mb-1 flex items-center gap-1.5 whitespace-nowrap text-[12px] text-ink-muted">
        <Link to={`/blog?category=${encodeURIComponent(post.category)}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-ink hover:underline">{post.category}</Link>
        <span aria-hidden>·</span>
        <span className="truncate">{post.author_display}</span>
        <span aria-hidden>·</span>
        <time dateTime={post.published_at || undefined} className="shrink-0">{timeAgo(post.published_at)}</time>
        <span className="ml-auto inline-flex shrink-0 items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden />{post.read_minutes} min read</span>
      </header>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="mb-1 text-[17px] font-semibold leading-snug text-ink">
            <Link to={href} onClick={(e) => e.stopPropagation()}>{post.title}</Link>
          </h2>
          <p className="line-clamp-2 text-[14px] leading-normal text-ink-muted">{post.excerpt}</p>
        </div>
        {/* Only real uploaded covers: no stock or random placeholder images */}
        {post.cover_url && (
          <img src={post.cover_url} alt="" loading="lazy" className="h-[72px] w-[96px] shrink-0 rounded-sm border border-line object-cover sm:h-[84px] sm:w-[128px]" />
        )}
      </div>
      <PostActions sparks={Math.max(0, v.score)} sparked={v.my === 1} poofed={v.my === -1} commentCount={post.comment_count}
        onSpark={() => v.vote(1)} onPoof={() => v.vote(-1)} onShare={() => shareLink(`${SITE}${href}`, post.title)} commentHref={`${href}#comments`} />
    </article>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="rounded-card border border-line/70 bg-surface p-4">
          <Skeleton className="mb-2 h-3 w-40" /><Skeleton className="mb-2 h-5 w-3/4" /><Skeleton className="h-4 w-full" />
        </div>
      ))}
    </div>
  );
}

function MyPosts() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['blogs', 'mine'], queryFn: myBlogs });
  const remove = async (p: BlogSummary) => {
    if (!window.confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    try { await deleteBlog(p.id); toast.success('Post deleted'); qc.invalidateQueries({ queryKey: ['blogs'] }); }
    catch { toast.error("Couldn't delete the post"); }
  };
  if (isLoading) return <FeedSkeleton />;
  if (!data?.items.length) {
    return <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="No posts yet" body="Share what you learned: exam tips, placement stories, campus guides." action={<Link to="/blog/write" className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-[14px] font-semibold text-white hover:bg-brand-hover">Write your first post</Link>} /></div>;
  }
  return (
    <ul className="divide-y divide-line rounded-card border border-line/70 bg-surface">
      {data.items.map((p) => (
        <li key={p.id} className="flex items-start gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2 text-[12px]">
              <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_STYLE[p.status]}`}>{STATUS_LABEL[p.status]}</span>
              <span className="text-ink-muted">Edited {timeAgo(p.updated_at)}</span>
            </div>
            <Link to={`/blog/${p.slug}`} className="text-[15px] font-semibold text-ink hover:underline">{p.title}</Link>
            {p.status === 'rejected' && p.reject_reason && <p className="mt-1 text-[13px] text-danger">Reviewer note: {p.reject_reason}</p>}
          </div>
          <Link to={`/blog/edit/${p.id}`} aria-label="Edit post" className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-line/60 hover:text-ink"><Pencil className="h-4 w-4" /></Link>
          <button type="button" onClick={() => remove(p)} aria-label="Delete post" className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-red-50 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
        </li>
      ))}
    </ul>
  );
}

function BlogIndex() {
  const { appUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const sort = (['hot', 'new', 'top', 'mine'].includes(params.get('sort') || '') ? params.get('sort') : 'hot') as BlogSort | 'mine';
  const category = params.get('category') || '';
  const tag = params.get('tag') || '';
  const q = params.get('q') || '';
  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  const feed = useInfiniteQuery({
    queryKey: ['blogs', sort, category, tag, q],
    queryFn: ({ pageParam }) => listBlogs({ sort: sort as BlogSort, category, tag, q, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.hasMore ? all.length + 1 : undefined),
    enabled: sort !== 'mine',
  });
  const posts = useMemo(() => feed.data?.pages.flatMap((p) => p.items) ?? [], [feed.data]);

  const tabs = [{ id: 'hot', label: 'Hot' }, { id: 'new', label: 'New' }, { id: 'top', label: 'Top' }, ...(appUser ? [{ id: 'mine', label: 'My posts' }] : [])];
  const heading = category || (tag ? `#${tag}` : q ? `Results for "${q}"` : 'Student Blog');
  const canonical = `${SITE}/blog${category ? `?category=${encodeURIComponent(category)}` : ''}`;
  const description = 'Guides and real stories from Indian college students: placements, exams, PG life, coding and admissions. Read, vote and write your own post on MyCollegeGenie.';

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-24 pt-4 sm:px-4">
      <Helmet>
        <title>{`${category ? `${category} · ` : ''}Student Blog: Placements, Exams & College Life | MyCollegeGenie`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        {(q || tag || sort === 'mine') && <meta name="robots" content="noindex, follow" />}
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content="Student Blog | MyCollegeGenie" />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={`${SITE}/og-image.png`} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org', '@type': 'Blog', name: 'MyCollegeGenie Student Blog', url: `${SITE}/blog`, description,
          blogPost: posts.slice(0, 20).map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/blog/${p.slug}`, datePublished: p.published_at, author: { '@type': 'Person', name: p.author_display } })),
        })}</script>
      </Helmet>

      <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-6">
        <main className="min-w-0">
          <header className="mb-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-[12px] text-ink-muted">
                <Link to="/" className="hover:underline">Home</Link><ChevronRight className="h-3 w-3" aria-hidden />
                {category || tag || q ? <Link to="/blog" className="hover:underline">Blog</Link> : <span>Blog</span>}
              </nav>
              <h1 className="truncate text-[22px] font-bold text-ink sm:text-[26px]">{heading}</h1>
            </div>
            <Link to="/blog/write" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand px-4 text-[14px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              <PenSquare className="h-4 w-4" aria-hidden /> Write
            </Link>
          </header>

          <form role="search" onSubmit={(e) => { e.preventDefault(); setParam('q', search.trim()); }} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search the blog" placeholder="Search posts, topics, tags"
              className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-[15px] text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none" />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); setParam('q', ''); }} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>
            )}
          </form>

          <div className="scrollbar-hide -mx-3 mb-2 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0 lg:hidden">
            <Chip selected={!category} onToggle={() => setParam('category', '')}>All</Chip>
            {BLOG_CATEGORIES.map((c) => <React.Fragment key={c}><Chip selected={category === c} onToggle={() => setParam('category', category === c ? '' : c)}>{c}</Chip></React.Fragment>)}
          </div>

          <div className="mb-3"><Tabs label="Sort posts" items={tabs} value={sort} onChange={(id) => setParam('sort', id === 'hot' ? '' : id)} /></div>

          {(tag || q) && (
            <button type="button" onClick={() => { const n = new URLSearchParams(params); n.delete('tag'); n.delete('q'); setParams(n, { replace: true }); }}
              className="mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline"><X className="h-3.5 w-3.5" /> Clear {tag ? 'tag' : 'search'}</button>
          )}

          {sort === 'mine' ? <MyPosts /> : feed.isLoading ? <FeedSkeleton /> : feed.isError ? (
            <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="Couldn't load posts" body="Check your connection and try again." action={<button onClick={() => feed.refetch()} className="min-h-11 rounded-full border border-line px-5 text-[14px] font-semibold text-ink hover:bg-line/50">Retry</button>} /></div>
          ) : posts.length === 0 ? (
            <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="No posts here yet" body={q || tag || category ? 'Try another search or category.' : 'Be the first to share a guide with other students.'} action={<Link to="/blog/write" className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-[14px] font-semibold text-white hover:bg-brand-hover">Write a post</Link>} /></div>
          ) : (
            <div className="space-y-3">
              {posts.map((p) => <React.Fragment key={p.id}><BlogCard post={p} /></React.Fragment>)}
              {feed.hasNextPage && (
                <button type="button" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}
                  className="min-h-11 w-full rounded-full border border-line bg-surface text-[14px] font-semibold text-ink hover:bg-line/40 disabled:opacity-60">
                  {feed.isFetchingNextPage ? 'Loading…' : 'Show more posts'}
                </button>
              )}
            </div>
          )}
        </main>

        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <section className="rounded-card border border-line/70 bg-surface p-4">
              <h2 className="mb-1 text-[15px] font-bold text-ink">About this blog</h2>
              <p className="mb-3 text-[14px] leading-normal text-ink-muted">Written by students, for students. Every post is checked by our team before it goes live.</p>
              <Link to="/blog/write" className="flex min-h-11 items-center justify-center rounded-full bg-brand text-[14px] font-semibold text-white hover:bg-brand-hover">Write a post</Link>
              <Link to="/community-guidelines" className="mt-2 block text-center text-[13px] font-semibold text-ink-muted hover:text-ink hover:underline">Posting guidelines</Link>
            </section>
            <nav aria-label="Categories" className="rounded-card border border-line/70 bg-surface p-2">
              <h2 className="px-2 pb-1 pt-1 text-[12px] font-bold uppercase tracking-wide text-ink-muted">Categories</h2>
              <Link to="/blog" className={`flex min-h-10 items-center rounded-sm px-2 text-[14px] ${!category ? 'bg-line/60 font-semibold text-ink' : 'text-ink-muted hover:bg-line/40 hover:text-ink'}`}>All posts</Link>
              {BLOG_CATEGORIES.map((c) => (
                <Link key={c} to={`/blog?category=${encodeURIComponent(c)}`} className={`flex min-h-10 items-center rounded-sm px-2 text-[14px] ${category === c ? 'bg-line/60 font-semibold text-ink' : 'text-ink-muted hover:bg-line/40 hover:text-ink'}`}>{c}</Link>
              ))}
            </nav>
          </div>
        </aside>
      </div>
    </div>
  );
}

// Sanitize once, give every h2 an id and collect them for the table of contents
function prepareContent(html: string) {
  const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input', 'iframe', 'object', 'embed'], FORBID_ATTR: ['style', 'class', 'id'] });
  const doc = new DOMParser().parseFromString(`<div>${clean}</div>`, 'text/html');
  const toc: { id: string; title: string }[] = [];
  doc.querySelectorAll('h2').forEach((h, i) => {
    const id = `${(h.textContent || 'section').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section'}-${i}`;
    h.id = id; toc.push({ id, title: h.textContent || '' });
    // Summary sections get a highlighted box (classes added after sanitising, so authors can't inject their own)
    if (/^(key takeaways?|summary|tl;?dr|in short)$/i.test((h.textContent || '').trim())) {
      h.classList.add('takeaways-title');
      const list = h.nextElementSibling;
      if (list && /^(UL|OL)$/.test(list.tagName)) list.classList.add('takeaways-list');
    }
  });
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (/^https?:\/\//.test(href) && !href.startsWith(SITE)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer nofollow ugc'); }
  });
  doc.querySelectorAll('img').forEach((img) => { img.setAttribute('loading', 'lazy'); });
  return { html: doc.body.firstElementChild?.innerHTML || '', toc };
}

function Comments({ post }: { post: BlogPost }) {
  const { appUser, openAuthModal } = useAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['blog-comments', post.id], queryFn: () => blogComments(post.id) });
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser) { openAuthModal('Log in to join the discussion'); return; }
    if (body.trim().length < 2) return;
    setSending(true);
    try {
      const c = await addBlogComment(post.id, body.trim());
      qc.setQueryData(['blog-comments', post.id], (d: { items: BlogComment[] } | undefined) => ({ items: [...(d?.items || []), { ...c, author_display: appUser.displayName || 'You' }] }));
      setBody('');
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't post your comment"); }
    finally { setSending(false); }
  };
  const remove = async (c: BlogComment) => {
    if (!window.confirm('Delete this comment?')) return;
    try { await deleteBlogComment(c.id); qc.setQueryData(['blog-comments', post.id], (d: { items: BlogComment[] } | undefined) => ({ items: (d?.items || []).filter((x) => x.id !== c.id) })); }
    catch { toast.error("Couldn't delete the comment"); }
  };
  const items = data?.items || [];
  return (
    <section id="comments" className="mt-6 scroll-mt-20 rounded-card border border-line/70 bg-surface p-4 sm:p-6">
      <h2 className="mb-3 text-[17px] font-bold text-ink">{items.length} {items.length === 1 ? 'comment' : 'comments'}</h2>
      <form onSubmit={submit} className="mb-4">
        <label htmlFor="blog-comment" className="sr-only">Add a comment</label>
        <textarea id="blog-comment" value={body} onChange={(e) => setBody(e.target.value)} onFocus={() => { if (!appUser) openAuthModal('Log in to join the discussion'); }}
          rows={3} maxLength={2000} placeholder={appUser ? 'What do you think?' : 'Log in to comment'}
          className="w-full resize-y rounded-card border border-line bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none" />
        <div className="mt-2 flex justify-end">
          <button type="submit" disabled={sending || body.trim().length < 2} className="min-h-10 rounded-full bg-brand px-5 text-[14px] font-semibold text-white hover:bg-brand-hover disabled:opacity-50">{sending ? 'Posting…' : 'Comment'}</button>
        </div>
      </form>
      {isLoading ? <Skeleton className="h-16 w-full" /> : (
        <ul className="space-y-4">
          {items.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.author_display} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                  <UserLink username={c.author_username} className="font-semibold text-ink">{c.author_display}</UserLink>
                  <span aria-hidden>·</span><time dateTime={c.created_at}>{timeAgo(c.created_at)}</time>
                  {appUser && (appUser.uid === c.user_id || isStaffRole(appUser.role)) && (
                    <button type="button" onClick={() => remove(c)} className="ml-auto font-semibold hover:text-danger">Delete</button>
                  )}
                </div>
                <p className="whitespace-pre-line text-[15px] leading-normal text-ink">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BlogArticle({ slug }: { slug: string }) {
  const { appUser } = useAuth();
  const { data: post, isLoading, isError } = useQuery({ queryKey: ['blog', slug], queryFn: () => getBlog(slug), retry: false });
  const related = useQuery({
    queryKey: ['blogs', 'related', post?.category],
    queryFn: () => listBlogs({ sort: 'top', category: post!.category }),
    enabled: !!post,
  });
  const v = useBlogVote(post || { id: '', score: 0, my_vote: 0 });
  const content = useMemo(() => (post ? prepareContent(post.content_html) : { html: '', toc: [] }), [post]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [slug]);
  // Highlight the section being read in the left nav (like Reddit's policy pages)
  const [active, setActive] = useState('');
  const [progress, setProgress] = useState(0);
  const articleRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!content.html) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let id = '';
        for (const t of content.toc) { const el = document.getElementById(t.id); if (el && el.getBoundingClientRect().top < 140) id = t.id; }
        setActive(id);
        const r = articleRef.current?.getBoundingClientRect();
        if (r) setProgress(Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight))));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); };
  }, [content]);
  const activeIdx = content.toc.findIndex((t) => t.id === active);
  const minutesLeft = post ? Math.ceil(post.read_minutes * (1 - progress)) : 0;
  const jumpTo = (id: string) => { setActive(id); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };

  if (isLoading) {
    return <div className="mx-auto max-w-3xl px-4 pt-6"><Skeleton className="mb-3 h-4 w-40" /><Skeleton className="mb-4 h-9 w-full" /><Skeleton className="h-64 w-full" /></div>;
  }
  if (isError || !post) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-10">
        <Helmet><title>Post not found | MyCollegeGenie Blog</title><meta name="robots" content="noindex, follow" /></Helmet>
        <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="Post not found" body="It may have been removed, or the link is wrong." action={<Link to="/blog" className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-[14px] font-semibold text-white">Back to the blog</Link>} /></div>
      </div>
    );
  }

  const url = `${SITE}/blog/${post.slug}`;
  const title = post.seo_title || post.title;
  const description = post.seo_description || post.excerpt;
  const canEdit = !!appUser && (appUser.uid === post.author_id || isStaffRole(appUser.role));
  const more = (related.data?.items || []).filter((p) => p.id !== post.id).slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <Helmet>
        <title>{`${title} | MyCollegeGenie Blog`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        {post.status !== 'published' && <meta name="robots" content="noindex, nofollow" />}
        <meta property="og:type" content="article" />
        <meta property="og:site_name" content="MyCollegeGenie" />
        <meta property="og:url" content={url} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={post.cover_url || `${SITE}/og-image.png`} />
        {post.published_at && <meta property="article:published_time" content={post.published_at} />}
        <meta property="article:section" content={post.category} />
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BlogPosting', headline: post.title, description, url, mainEntityOfPage: url,
              image: post.cover_url || `${SITE}/og-image.png`, datePublished: post.published_at, dateModified: post.updated_at,
              articleSection: post.category, keywords: post.tags.join(', '),
              author: { '@type': 'Person', name: post.author_display, ...(post.author_username ? { url: `${SITE}/u/${post.author_username}` } : {}) },
              publisher: { '@type': 'Organization', name: 'MyCollegeGenie', logo: { '@type': 'ImageObject', url: `${SITE}/logo.webp` } },
              interactionStatistic: [{ '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: post.comment_count }],
            },
            {
              '@type': 'BreadcrumbList', itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
                { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
                { '@type': 'ListItem', position: 3, name: post.category, item: `${SITE}/blog?category=${encodeURIComponent(post.category)}` },
                { '@type': 'ListItem', position: 4, name: post.title, item: url },
              ],
            },
          ],
        })}</script>
      </Helmet>

      {/* Reading progress */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-brand transition-transform duration-100" style={{ transform: `scaleX(${progress})` }} />

      {/* xl, not lg: with the app's own left nav, a 1024px window leaves too little room for two columns */}
      <div className="mx-auto max-w-[760px] xl:grid xl:max-w-none xl:grid-cols-[minmax(220px,280px)_minmax(0,760px)] xl:gap-14">
        {/* Left: section nav, sticky (Reddit policy-page layout) */}
        <aside className="hidden xl:block">
          <div className="sticky top-20 space-y-8 pt-2">
            {content.toc.length > 1 && (
              <>
                <select aria-label="Jump to section" value={active} onChange={(e) => jumpTo(e.target.value)}
                  className="h-12 w-full cursor-pointer rounded-full border border-ink/80 bg-surface px-5 text-[15px] font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <option value="" disabled>In this post</option>
                  {content.toc.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
                <nav aria-label="In this post">
                  <p className="mb-4 text-[13px] font-semibold uppercase tracking-wide text-ink-muted">
                    {activeIdx >= 0 ? `Section ${activeIdx + 1} of ${content.toc.length}` : `${content.toc.length} sections`}
                    {minutesLeft > 0 && ` · ${minutesLeft} min left`}
                  </p>
                  <ol className="space-y-4 border-l border-line">
                    {content.toc.map((t, i) => (
                      <li key={t.id}>
                        <a href={`#${t.id}`} onClick={(e) => { e.preventDefault(); jumpTo(t.id); }} aria-current={active === t.id ? 'location' : undefined}
                          className={`-ml-px flex items-start gap-2 border-l-2 pl-4 text-[17px] leading-snug transition-colors ${active === t.id ? 'border-brand font-bold text-brand' : i < activeIdx ? 'border-transparent text-ink hover:text-brand' : 'border-transparent text-ink-muted hover:text-ink'}`}>
                          <span className="min-w-0 flex-1">{t.title}</span>
                          {i < activeIdx && <Check className="mt-1 h-4 w-4 shrink-0 text-success" aria-label="read" />}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              </>
            )}
            <Link to="/blog/write" className="flex h-12 items-center justify-center rounded-full border border-ink/80 px-5 text-[15px] font-semibold text-ink hover:bg-line/50">Write a post</Link>
          </div>
        </aside>

        <main className="min-w-0">
          {post.status !== 'published' && (
            <div role="status" className={`mb-4 rounded-card px-4 py-3 text-[14px] font-semibold ${STATUS_STYLE[post.status]}`}>
              {post.status === 'pending' ? 'This post is waiting for review. Only you and the team can see it.' : post.status === 'rejected' ? `Not approved${post.reject_reason ? `: ${post.reject_reason}` : ''}` : 'Draft: only you can see this post.'}
            </div>
          )}
          <article ref={articleRef} className="pt-2">
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-[14px] text-ink-muted">
              <Link to="/blog" className="hover:underline">Blog</Link><ChevronRight className="h-3.5 w-3.5" aria-hidden />
              <Link to={`/blog?category=${encodeURIComponent(post.category)}`} className="font-semibold text-brand hover:underline">{post.category}</Link>
            </nav>
            <h1 className="mb-5 text-[30px] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-[40px]">{post.title}</h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-muted">
              <Avatar name={post.author_display} size="sm" />
              <UserLink username={post.author_username} className="font-semibold text-ink">{post.author_display}</UserLink>
              <span aria-hidden>·</span>
              <time dateTime={post.published_at || post.updated_at}>{new Date(post.published_at || post.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</time>
              <span aria-hidden>·</span><span>{post.read_minutes} min read</span>
              {canEdit && <Link to={`/blog/edit/${post.id}`} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 font-semibold text-ink hover:bg-line/50"><Pencil className="h-3.5 w-3.5" /> Edit</Link>}
            </div>
            <hr className="my-7 border-line" />
            {post.cover_url && <img src={post.cover_url} alt="" className="mb-8 aspect-[16/9] w-full rounded-card object-cover" />}

            {content.toc.length > 1 && (
              <select aria-label="Jump to section" value={active} onChange={(e) => jumpTo(e.target.value)}
                className="mb-8 h-12 w-full cursor-pointer rounded-full border border-ink/80 bg-surface px-5 text-[15px] font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand xl:hidden">
                <option value="" disabled>In this post</option>
                {content.toc.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            )}

            <div className="blog-content blog-article" dangerouslySetInnerHTML={{ __html: content.html }} />

            {post.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {post.tags.map((t) => <Link key={t} to={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-full bg-line/60 px-3 py-1 text-[13px] font-semibold text-ink-muted hover:bg-line hover:text-ink">#{t}</Link>)}
              </div>
            )}
            {post.status === 'published' && (
              <PostActions sparks={Math.max(0, v.score)} sparked={v.my === 1} poofed={v.my === -1} commentCount={post.comment_count}
                onSpark={() => v.vote(1)} onPoof={() => v.vote(-1)} onShare={() => shareLink(url, post.title)} onComment={() => document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' })} />
            )}
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-ink-muted hover:text-ink">
              <ArrowUp className="h-4 w-4" aria-hidden /> Back to top
            </button>
          </article>

          {more[0] && (
            <section aria-label="Up next" className="mt-8">
              <h2 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-ink-muted">Up next</h2>
              <BlogCard post={more[0]} />
            </section>
          )}

          {post.status === 'published' && <Comments post={post} />}

          {more.length > 1 && (
            <section className="mt-6">
              <h2 className="mb-3 text-[17px] font-bold text-ink">More in {post.category}</h2>
              <div className="space-y-3">{more.slice(1).map((p) => <React.Fragment key={p.id}><BlogCard post={p} /></React.Fragment>)}</div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export function BlogPage() {
  const { slug } = useParams<{ slug?: string }>();
  return slug ? <BlogArticle slug={slug} /> : <BlogIndex />;
}
export default BlogPage;
