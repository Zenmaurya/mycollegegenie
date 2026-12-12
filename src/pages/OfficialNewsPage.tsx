import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, ChevronRight, ExternalLink, Plus, Search, Share2, X } from '../components/icons';
import { NewsItem } from '../types';
import { submitNews } from '../services/newsService';
import { Skeleton } from '../components/ui/skeleton';
import { Sheet } from '../components/ui/Sheet';
import { Chip } from '../components/ui/Chip';
import { EmptyState } from '../components/ui/EmptyState';

const SITE = 'https://mycollegegenie.in';
const DU_COLLEGES = [
  'Delhi University', "St. Stephen's College", 'Hindu College', 'SRCC', 'Miranda House', 'Hansraj College', 'Lady Shri Ram College',
  'Kirori Mal College', 'Ramjas College', 'Daulat Ram College', 'Jesus & Mary College', 'Indraprastha College for Women', 'Gargi College',
  'Maitreyi College', 'Aryabhatta College', 'Deen Dayal Upadhyaya College', 'Motilal Nehru College', 'Shivaji College', 'Zakir Husain College',
  'Shaheed Bhagat Singh College', 'PGDAV College', 'Atma Ram Sanatan Dharm College', 'Kamala Nehru College', 'Rajdhani College',
  'Satyawati College', 'Deshbandhu College', 'Other College / University',
];
// The SOL scraper fills summary with the same boilerplate on every notice; hide it (same rule as the feed NewsCard)
const BOILERPLATE = /^official notice from /i;
const clean = (s: string) => (s || '').replace(/\s+/g, ' ').trim();
const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; } };
const DAY = 86400000;

function bucket(iso: string) {
  const t = new Date(iso).getTime();
  const start = new Date(); start.setHours(0, 0, 0, 0);
  if (isNaN(t)) return 'Earlier';
  if (t >= start.getTime()) return 'Today';
  if (t >= start.getTime() - DAY) return 'Yesterday';
  if (t >= start.getTime() - 6 * DAY) return 'This week';
  return 'Earlier';
}
const dayMonth = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : { day: d.getDate(), month: d.toLocaleDateString('en-IN', { month: 'short' }) };
};

interface OfficialNewsPageProps {
  newsItems: NewsItem[];
  isLoading: boolean;
  user?: any;
}

const EMPTY_FORM = { title: '', college: '', customCollege: '', date: new Date().toISOString().split('T')[0], category: 'News' as 'News' | 'Notice' | 'Announcement', summary: '', url: '' };
const fieldCls = 'w-full rounded-sm border border-line bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none';
const labelCls = 'mb-1 block text-[13px] font-semibold text-ink';
const ghostBtn = 'min-h-11 rounded-full border border-line px-5 text-[14px] font-semibold text-ink hover:bg-line/50';

export const OfficialNewsPage: React.FC<OfficialNewsPageProps> = ({ newsItems: propItems, user: propUser }) => {
  const [localItems, setLocalItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const loadNews = () => {
    setFailed(false);
    import('../lib/apiClient').then(({ fetchWithAuth }) => {
      fetchWithAuth('/api/news?limit=60')
        .then((data: any[]) => {
          setLocalItems((Array.isArray(data) ? data : []).map((item) => ({
            id: item.id,
            title: clean(item.title),
            summary: item.summary || item.content || '',
            category: item.category || 'News',
            date: item.date || new Date(item.created_at).toLocaleDateString('en-IN'),
            college: item.college || '',
            url: item.url || '',
            imageUrl: item.image_url || item.imageUrl || '',
            venue: item.venue || '',
            eligibility: item.eligibility || 'All',
            description: item.description || item.summary || '',
            createdAt: item.created_at || new Date().toISOString(),
            submitted_by_name: item.submitted_by_name || null,
            submitted_by_id: item.submitted_by_id || null,
          })));
        })
        .catch((err) => { console.error('[OfficialNewsPage] fetch error:', err); setFailed(true); })
        .finally(() => setLoading(false));
    });
  };
  useEffect(() => { loadNews(); }, []);

  const sourceItems = localItems.length > 0 ? localItems : propItems;
  // Last 2 months only, newest first; events live on /events
  const news = useMemo(() => {
    const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - 2);
    return sourceItems
      .filter((i) => i.category !== 'Event' && !(new Date(i.createdAt || Date.now()) < cutoff))
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [sourceItems]);

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [college, setCollege] = useState('all');
  const [category, setCategory] = useState('all');
  const colleges = useMemo(() => Array.from(new Set(news.map((n) => n.college).filter(Boolean))) as string[], [news]);
  const categories = useMemo(() => Array.from(new Set(news.map((n) => n.category).filter(Boolean))) as string[], [news]);

  const filtered = useMemo(() => news.filter((n) => {
    const q = search.toLowerCase();
    return (!q || n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q) || !!n.college?.toLowerCase().includes(q))
      && (college === 'all' || n.college === college) && (category === 'all' || n.category === category);
  }), [news, search, college, category]);
  const groups = useMemo(() => {
    const out: { label: string; items: NewsItem[] }[] = [];
    filtered.forEach((n) => {
      const label = bucket(n.createdAt || '');
      let g = out.find((x) => x.label === label);
      if (!g) { g = { label, items: [] }; out.push(g); }
      g.items.push(n);
    });
    return out;
  }, [filtered]);
  const hasFilters = !!search || college !== 'all' || category !== 'all';
  const clearFilters = () => { setSearch(''); setCollege('all'); setCategory('all'); };

  // ?news=<title> opens the detail sheet (used by the home page and shared links)
  const selected = useMemo(() => { const t = searchParams.get('news'); return t ? news.find((n) => n.title === clean(t)) || null : null; }, [searchParams, news]);
  const openNews = (item: NewsItem) => setSearchParams({ news: item.title });
  const closeNews = () => setSearchParams({});
  const share = async (item: NewsItem) => {
    const url = `${SITE}/news?news=${encodeURIComponent(item.title)}`;
    if (navigator.share) { try { await navigator.share({ title: item.title, url }); } catch { /* cancelled */ } return; }
    try { await navigator.clipboard.writeText(url); toast.success('Link copied!'); } catch { /* clipboard blocked */ }
  };

  // ── Post an update ──
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [form, setForm] = useState(EMPTY_FORM);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propUser) { toast.error('Please log in to post an update.'); return; }
    if (!form.title.trim() || !form.summary.trim()) { toast.error('Title and details are required.'); return; }
    setSubmitStatus('submitting');
    try {
      await submitNews({
        title: form.title.trim(),
        college: (form.college === 'Other College / University' ? form.customCollege : form.college) || '',
        date: form.date, summary: form.summary.trim(), url: form.url.trim(), category: form.category,
      });
      setSubmitStatus('success');
      setForm(EMPTY_FORM);
    } catch (error) {
      console.error('[OfficialNewsPage] submitNews error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to submit. Please try again.');
      setSubmitStatus('idle');
    }
  };
  const closeSubmit = () => { setSubmitOpen(false); setSubmitStatus('idle'); };

  const title = selected ? `${selected.title} | College News | MyCollegeGenie` : 'DU & College News, Notices and Exam Updates | MyCollegeGenie';
  const description = selected
    ? `${selected.college || 'College'} notice dated ${selected.date}. Open the official notice and share it with classmates.`
    : 'Latest official notices from Delhi University, DU SOL and other colleges: exam forms, date sheets, results and admissions, in one place.';

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-24 pt-4 sm:px-4">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={`${SITE}/news`} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`${SITE}/news`} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'College News and Notices', url: `${SITE}/news`, description,
          mainEntity: { '@type': 'ItemList', itemListElement: news.slice(0, 30).map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n.title, url: n.url || `${SITE}/news?news=${encodeURIComponent(n.title)}` })) },
        })}</script>
      </Helmet>

      <div className="lg:grid lg:grid-cols-[1fr_280px] lg:gap-6">
        <main className="min-w-0">
          <header className="mb-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-[12px] text-ink-muted">
                <Link to="/" className="hover:underline">Home</Link><ChevronRight className="h-3 w-3" aria-hidden /><span>News</span>
              </nav>
              <h1 className="text-[22px] font-bold text-ink sm:text-[26px]">College news &amp; notices</h1>
              <p className="text-[14px] text-ink-muted">Official notices from college websites, newest first.</p>
            </div>
            <button type="button" onClick={() => setSubmitOpen(true)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand px-4 text-[14px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              <Plus className="h-4 w-4" aria-hidden /> <span>Post<span className="hidden sm:inline"> an update</span></span>
            </button>
          </header>

          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search news" placeholder="Search notices, e.g. exam form, date sheet"
              className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-[15px] text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none" />
            {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>}
          </div>

          {(colleges.length > 1 || categories.length > 1) && (
            <div className="scrollbar-hide -mx-3 mb-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0" role="group" aria-label="Filters">
              {colleges.length > 1 && <Chip selected={college === 'all'} onToggle={() => setCollege('all')}>All colleges</Chip>}
              {colleges.length > 1 && colleges.map((c) => <React.Fragment key={c}><Chip selected={college === c} onToggle={() => setCollege(college === c ? 'all' : c)}>{c}</Chip></React.Fragment>)}
              {categories.length > 1 && categories.map((c) => <React.Fragment key={`cat-${c}`}><Chip selected={category === c} onToggle={() => setCategory(category === c ? 'all' : c)}>{c}</Chip></React.Fragment>)}
            </div>
          )}

          {!loading && !failed && (
            <p className="mb-2 text-[13px] text-ink-muted" role="status">
              {filtered.length} {filtered.length === 1 ? 'notice' : 'notices'} from the last 2 months
              {hasFilters && <button type="button" onClick={clearFilters} className="ml-2 font-semibold text-brand hover:underline">Reset filters</button>}
            </p>
          )}

          {loading && !news.length ? (
            <div className="divide-y divide-line overflow-hidden rounded-card border border-line/70 bg-surface">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="flex gap-3 p-4"><Skeleton className="h-12 w-12 rounded-sm" /><div className="flex-1"><Skeleton className="mb-2 h-3 w-24" /><Skeleton className="h-4 w-3/4" /></div></div>)}
            </div>
          ) : failed && !news.length ? (
            <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="Couldn't load news" body="Check your connection and try again." action={<button type="button" onClick={loadNews} className={ghostBtn}>Retry</button>} /></div>
          ) : !filtered.length ? (
            <div className="rounded-card border border-line/70 bg-surface"><EmptyState title="No notices found" body={hasFilters ? 'Try a different search or filter.' : 'New notices show up here as soon as colleges publish them.'} action={hasFilters ? <button type="button" onClick={clearFilters} className={ghostBtn}>Reset filters</button> : undefined} /></div>
          ) : (
            <div className="space-y-5">
              {groups.map((g) => (
                <section key={g.label} aria-label={g.label}>
                  <h2 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-muted">{g.label}</h2>
                  <ul className="divide-y divide-line overflow-hidden rounded-card border border-line/70 bg-surface">
                    {g.items.map((n) => {
                      const dm = dayMonth(n.createdAt || '');
                      const summary = BOILERPLATE.test(n.summary) ? '' : clean(n.summary);
                      return (
                        <li key={n.id || n.title} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-canvas/60">
                          {n.imageUrl ? (
                            <img src={n.imageUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-sm object-cover" />
                          ) : dm && (
                            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-sm border border-line text-center leading-none" aria-hidden>
                              <div><div className="text-[17px] font-bold text-ink">{dm.day}</div><div className="mt-0.5 text-[11px] font-semibold uppercase text-ink-muted">{dm.month}</div></div>
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="mb-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-ink-muted">
                              <span className="font-semibold text-ink">{n.college || 'University'}</span>
                              {n.category && n.category !== 'News' && <span className="rounded-full bg-line/60 px-2 py-px font-semibold">{n.category}</span>}
                              {Date.now() - new Date(n.createdAt || 0).getTime() < 3 * DAY && <span className="rounded-full bg-brand-soft px-2 py-px font-semibold text-brand">New</span>}
                              {n.submitted_by_name && <span>by {n.submitted_by_name}</span>}
                            </p>
                            <h3 className="text-[15px] font-semibold leading-snug text-ink">
                              <button type="button" onClick={() => openNews(n)} className="text-left hover:underline focus-visible:outline-2 focus-visible:outline-brand">{n.title}</button>
                            </h3>
                            {summary && <p className="mt-0.5 line-clamp-2 text-[14px] text-ink-muted">{summary}</p>}
                          </div>
                          {n.url && (
                            <a href={n.url} target="_blank" rel="noopener noreferrer" aria-label={`Open official notice: ${n.title}`} title={`Open on ${host(n.url) || 'official site'}`}
                              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-line/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"><ExternalLink className="h-4 w-4" /></a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </main>

        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <section className="rounded-card border border-line/70 bg-surface p-4">
              <h2 className="mb-1 text-[15px] font-bold text-ink">How this works</h2>
              <p className="text-[14px] leading-normal text-ink-muted">We collect notices from official college websites every few hours. Students can also post updates, which our team checks first.</p>
              <p className="mt-2 text-[13px] text-ink-muted">Always confirm dates on the official site. <Link to="/disclaimer" className="font-semibold text-ink underline">Disclaimer</Link></p>
            </section>
            <section className="rounded-card border border-line/70 bg-surface p-4">
              <h2 className="mb-1 text-[15px] font-bold text-ink">Saw a notice we missed?</h2>
              <p className="mb-3 text-[14px] text-ink-muted">Share it so your classmates don't miss it.</p>
              <button type="button" onClick={() => setSubmitOpen(true)} className="min-h-11 w-full rounded-full bg-brand text-[14px] font-semibold text-white hover:bg-brand-hover">Post an update</button>
            </section>
          </div>
        </aside>
      </div>

      {/* Notice detail */}
      <Sheet open={!!selected} onClose={closeNews} title={selected?.college || 'Notice'}>
        {selected && (
          <div className="space-y-4">
            <p className="text-[13px] text-ink-muted">{selected.date}{selected.category ? ` · ${selected.category}` : ''}{selected.submitted_by_name ? ` · Posted by ${selected.submitted_by_name}` : ''}</p>
            <h2 className="text-[20px] font-bold leading-snug text-ink">{selected.title}</h2>
            {selected.imageUrl && <img src={selected.imageUrl} alt="" className="max-h-72 w-full rounded-sm object-cover" />}
            {!BOILERPLATE.test(selected.summary) && clean(selected.summary) && <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{selected.summary.trim()}</p>}
            {selected.submitted_by_name && <p className="rounded-sm bg-canvas px-3 py-2 text-[13px] text-ink-muted">Posted by a student. Check the official source before acting on it.</p>}
            <div className="flex gap-2">
              {selected.url && (
                <a href={selected.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover">
                  Open official notice <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              )}
              <button type="button" onClick={() => share(selected)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-[15px] font-semibold text-ink hover:bg-line/50">
                <Share2 className="h-4 w-4" aria-hidden /> Share
              </button>
            </div>
            {selected.url && host(selected.url) && <p className="text-[12px] text-ink-muted">Source: {host(selected.url)}</p>}
          </div>
        )}
      </Sheet>

      {/* Post an update */}
      <Sheet open={submitOpen} onClose={closeSubmit} title="Post a college update" dismissible={submitStatus !== 'submitting'}>
        {submitStatus === 'success' ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-success" aria-hidden />
            <p className="mb-1 text-[17px] font-bold text-ink">Thanks! Your update was sent.</p>
            <p className="mb-5 text-[14px] text-ink-muted">Our team checks it before it appears here.</p>
            <button type="button" onClick={closeSubmit} className={ghostBtn}>Done</button>
          </div>
        ) : !propUser ? (
          <div className="py-6 text-center">
            <p className="mb-1 text-[17px] font-bold text-ink">Log in to post an update</p>
            <p className="mb-5 text-[14px] text-ink-muted">Sign in to share notices with fellow students.</p>
            <Link to="/login" className="inline-flex min-h-11 items-center rounded-full bg-brand px-6 text-[15px] font-semibold text-white hover:bg-brand-hover">Log in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="n-title" className={labelCls}>Title</label>
              <input id="n-title" required maxLength={255} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. DU SOL exam form last date extended" className={fieldCls} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="n-college" className={labelCls}>College</label>
                <select id="n-college" required value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} className={fieldCls}>
                  <option value="">Choose…</option>
                  {DU_COLLEGES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="n-cat" className={labelCls}>Type</label>
                <select id="n-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as typeof form.category })} className={fieldCls}>
                  <option value="News">News</option><option value="Notice">Notice</option><option value="Announcement">Announcement</option>
                </select>
              </div>
            </div>
            {form.college === 'Other College / University' && (
              <div>
                <label htmlFor="n-custom" className={labelCls}>College name</label>
                <input id="n-custom" required value={form.customCollege} onChange={(e) => setForm({ ...form, customCollege: e.target.value })} className={fieldCls} />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="n-date" className={labelCls}>Date</label>
                <input id="n-date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={fieldCls} />
              </div>
              <div>
                <label htmlFor="n-url" className={labelCls}>Official link <span className="font-normal text-ink-muted">(recommended)</span></label>
                <input id="n-url" type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://" className={fieldCls} />
              </div>
            </div>
            <div>
              <label htmlFor="n-summary" className={labelCls}>Details</label>
              <textarea id="n-summary" required rows={5} maxLength={3000} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="What changed, who it affects, and any dates students need to know." className={`${fieldCls} resize-y`} />
              <p className="mt-1 text-right text-[12px] text-ink-muted">{form.summary.length}/3000</p>
            </div>
            <p className="text-[13px] text-ink-muted">Posting as <strong className="text-ink">{propUser.user_metadata?.full_name || propUser.email?.split('@')[0] || 'Student'}</strong>. Your name is shown on the update after review.</p>
            <button type="submit" disabled={submitStatus === 'submitting'} className="min-h-11 w-full rounded-full bg-brand text-[15px] font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {submitStatus === 'submitting' ? 'Sending…' : 'Send for review'}
            </button>
          </form>
        )}
      </Sheet>
    </div>
  );
};
