import React, { Fragment, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ChevronDown, ExternalLink, Heart, Play, Plus, Search, Share2, Youtube } from 'lucide-react';
import { Resource } from '../types';
import { useResources } from '../context/ResourceContext';
import { courseLabel } from '../lib/notes';
import { Chip } from '../components/ui/Chip';
import { FilterChips, type ActiveFilter } from '../components/ui/FilterChips';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/skeleton';
import { UserLink } from '../components/profile/UserLink';

/** Extract a YouTube thumbnail URL from any YouTube link.
 *  YouTube thumbnail CDN only works with video IDs, so we prefer ?v= over list= */
function getYoutubeThumbnail(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const videoId = u.searchParams.get('v');
    if (videoId) return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    if (u.hostname === 'youtu.be') {
      const vid = u.pathname.replace(/^\//, '');
      if (vid) return `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    }
    const embedMatch = u.pathname.match(/\/embed\/([^/?#]+)/);
    if (embedMatch) return `https://i.ytimg.com/vi/${embedMatch[1]}/hqdefault.jpg`;
  } catch {
    const match = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/)([A-Za-z0-9_-]{11})/);
    if (match && match[1]) return `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg`;
  }
  return null;
}

type SortKey = 'Title' | 'Date' | 'Rating' | 'Course';
const SORT_LABELS: Record<SortKey, string> = { Date: 'Newest first', Rating: 'Top rated', Title: 'Title A–Z', Course: 'Course A–Z' };
const GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';
const selectChip = 'min-h-11 cursor-pointer appearance-none rounded-full border bg-surface pl-4 pr-9 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-brand';

interface PlaylistPageProps {
  resources: Resource[];
  savedResourceIds: string[];
  onSave: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCourse: string;
  setSelectedCourse: (course: string) => void;
  selectedSemester: string;
  setSelectedSemester: (sem: string) => void;
  sortBy: SortKey;
  setSortBy: (sort: SortKey) => void;
  visibleCount: number;
  setVisibleCount: (count: number | ((prev: number) => number)) => void;
  handleShare: (resource: Resource) => void;
  courses: string[];
  semesters: string[];
  getAverageRating: (ratings?: number[]) => number;
}

export const PlaylistPage: React.FC<PlaylistPageProps> = ({
  resources, savedResourceIds, onSave,
  searchQuery, setSearchQuery,
  selectedCourse, setSelectedCourse,
  selectedSemester, setSelectedSemester,
  sortBy, setSortBy,
  visibleCount, setVisibleCount,
  handleShare, courses, semesters, getAverageRating,
}) => {
  const { isResourcesLoading } = useResources();

  const handleReset = () => {
    setSearchQuery('');
    setSelectedCourse('All Courses');
    setSelectedSemester('All Semesters');
    setSortBy('Date');
  };

  const active: ActiveFilter[] = [];
  if (searchQuery) active.push({ key: 'q', label: `"${searchQuery}"` });
  if (selectedCourse !== 'All Courses') active.push({ key: 'course', label: courseLabel(selectedCourse) });
  if (selectedSemester !== 'All Semesters') active.push({ key: 'sem', label: `Sem ${selectedSemester}` });
  if (sortBy !== 'Date') active.push({ key: 'sort', label: SORT_LABELS[sortBy] });
  const removeFilter = (key: string) => {
    if (key === 'q') setSearchQuery('');
    if (key === 'course') setSelectedCourse('All Courses');
    if (key === 'sem') setSelectedSemester('All Semesters');
    if (key === 'sort') setSortBy('Date');
  };

  const filteredPlaylists = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const filtered = resources.filter(resource => {
      if (resource.type !== 'Playlist') return false;
      if ((resource as any).isApproved === false || (resource as any).is_approved === 0) return false;
      const matchesQuery =
        resource.title.toLowerCase().includes(q) ||
        resource.course.toLowerCase().includes(q) ||
        (resource.description ?? '').toLowerCase().includes(q) ||
        resource.tags.some(tag => tag.toLowerCase().includes(q));
      const matchesCourse = selectedCourse === 'All Courses' || resource.course === selectedCourse;
      const matchesSemester = selectedSemester === 'All Semesters' || resource.semester.toString() === selectedSemester;
      return matchesQuery && matchesCourse && matchesSemester;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'Title') return a.title.localeCompare(b.title);
      if (sortBy === 'Course') return a.course.localeCompare(b.course);
      if (sortBy === 'Date') return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime();
      if (sortBy === 'Rating') return getAverageRating(b.ratings) - getAverageRating(a.ratings);
      return 0;
    });
  }, [searchQuery, selectedCourse, selectedSemester, resources, sortBy, getAverageRating]);

  const total = filteredPlaylists.length;
  const loading = isResourcesLoading && total === 0;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 px-3 pb-24 sm:px-4 md:pb-8">
      <Helmet>
        <title>College Course YouTube Playlists &amp; Video Lectures | MyCollegeGenie</title>
        <meta name="description" content="Curated YouTube playlists for college courses. Study smarter with hand-picked video lectures for all your university programmes." />
        <meta name="keywords" content="College YouTube lectures, University video lectures, course playlist, University online study" />
      </Helmet>

      {/* Sticky header: title, search, filters — same pattern as Notes & PYQs */}
      <div className="sticky top-0 z-20 -mx-3 space-y-3 bg-canvas px-3 pb-2 pt-4 sm:-mx-4 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold text-ink">Playlists</h1>
            <p className="text-[13px] text-ink-muted">YouTube lectures picked by students, sorted by course and semester</p>
          </div>
          <Link to="/notes/upload" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">
            <Plus className="h-4 w-4" aria-hidden /> Add <span className="hidden sm:inline">playlist</span>
          </Link>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            aria-label="Search playlists" placeholder="Search a subject, topic or course…"
            className="min-h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand"
          />
        </div>

        {/* Course + sort as native selects (accessible, phone-friendly), semesters as one-tap chips */}
        <div className="scrollbar-hide -mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Filters">
          <label className="relative shrink-0">
            <span className="sr-only">Course</span>
            <select
              value={selectedCourse} onChange={e => setSelectedCourse(e.target.value)}
              className={`${selectChip} max-w-[14rem] ${selectedCourse !== 'All Courses' ? 'border-2 border-ink text-ink' : 'border-line text-ink-muted'}`}
            >
              {courses.map(c => <option key={c} value={c}>{c === 'All Courses' ? 'All courses' : courseLabel(c)}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          </label>
          {semesters.map(s => (
            <Fragment key={s}><Chip selected={selectedSemester === s} onToggle={() => setSelectedSemester(s)}>
              {s === 'All Semesters' ? 'All sems' : `Sem ${s}`}
            </Chip></Fragment>
          ))}
          <label className="relative shrink-0">
            <span className="sr-only">Sort by</span>
            <select value={sortBy} onChange={e => setSortBy(e.target.value as SortKey)} className={`${selectChip} border-line text-ink-muted`}>
              {(Object.keys(SORT_LABELS) as SortKey[]).map(k => <option key={k} value={k}>{SORT_LABELS[k]}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          </label>
        </div>
      </div>

      {active.length > 0 && <FilterChips items={active} onRemove={removeFilter} onClear={handleReset} />}

      <p className="text-[15px] font-semibold text-ink" aria-live="polite">
        {loading ? 'Loading playlists…' : `${total} ${total === 1 ? 'playlist' : 'playlists'}`}
      </p>

      {loading && (
        <div className={GRID}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-card bg-surface shadow-card">
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-2 p-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
            </div>
          ))}
        </div>
      )}

      {!loading && total > 0 && (
        <div className={GRID}>
          {filteredPlaylists.slice(0, visibleCount).map(p => {
            const thumb = getYoutubeThumbnail(p.link);
            const saved = savedResourceIds.includes(p.id);
            const ratingCount = p.ratings?.length ?? 0;
            const course = p.course ? courseLabel(p.course) : '';
            return (
              <article key={p.id} className="group relative flex h-full flex-col overflow-hidden rounded-card bg-surface shadow-card transition-shadow hover:shadow-float">
                <div className="relative aspect-video overflow-hidden bg-brand-soft">
                  {thumb
                    ? <img src={thumb} alt="" loading="lazy" decoding="async" width="640" height="360"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    : <span className="flex h-full w-full items-center justify-center"><Youtube className="h-14 w-14 text-brand opacity-70" aria-hidden /></span>}
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-brand opacity-0 shadow-card transition-opacity group-hover:opacity-100">
                      <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
                    </span>
                  </span>
                </div>
                <button
                  type="button" onClick={() => onSave(p.id)} aria-pressed={saved}
                  aria-label={saved ? 'Remove from saved' : 'Save playlist'}
                  className="absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-surface/90 text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <Heart className={`h-5 w-5 ${saved ? 'fill-brand text-brand' : ''}`} aria-hidden />
                </button>

                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
                    {/* Stretched link: the whole card opens the playlist page */}
                    <Link to={`/notes/${p.id}`} className="after:absolute after:inset-0 hover:underline focus-visible:outline-2 focus-visible:outline-brand">{p.title}</Link>
                  </h3>
                  {(course || p.semester > 0) && (
                    <div className="flex min-w-0 flex-wrap gap-1">
                      {course && <span className="max-w-full truncate rounded-md bg-brand-soft px-1.5 py-0.5 text-[12px] font-semibold text-brand" title={p.course}>{course}</span>}
                      {p.semester > 0 && <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 text-[12px] font-semibold text-ink">Sem {p.semester}</span>}
                    </div>
                  )}
                  {p.description?.trim() && <p className="line-clamp-2 text-[13px] text-ink-muted">{p.description}</p>}
                  <p className="text-[13px] text-ink-muted">
                    {ratingCount > 0
                      ? <span className="font-semibold text-ink"><span className="text-warning" aria-hidden>★</span> {getAverageRating(p.ratings).toFixed(1)}<span className="font-normal text-ink-muted"> ({ratingCount})</span></span>
                      : 'No ratings yet'}
                    {' · '}
                    <UserLink username={p.uploaderUsername} className="relative z-10">{p.uploader || 'Student'}</UserLink>
                  </p>

                  {/* Card link is the one primary action; YouTube + share stay quiet */}
                  <div className="relative z-10 mt-auto -mb-1 -ml-1 flex items-center justify-between gap-2 pt-1">
                    <a href={p.link} target="_blank" rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-1 text-[14px] font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand">
                      Watch on YouTube <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                    <button type="button" onClick={() => handleShare(p)} aria-label={`Share ${p.title}`} title="Share"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
                      <Share2 className="h-5 w-5" aria-hidden />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {total > visibleCount && (
        <div className="pt-4 text-center">
          <button type="button" onClick={() => setVisibleCount(prev => prev + 6)}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-6 text-[15px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand">
            Show more ({total - visibleCount} left)
          </button>
        </div>
      )}

      {!isResourcesLoading && total === 0 && (
        <div className="rounded-card bg-surface shadow-card">
          <EmptyState
            title={active.length ? 'No playlists match these filters' : 'No playlists yet'}
            body={active.length ? 'Try another semester or course, or clear the filters.' : 'Know a great YouTube series for your course? Share it with everyone.'}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {active.length > 0 && (
                  <button type="button" onClick={handleReset} className="inline-flex min-h-11 items-center rounded-sm border border-ink px-4 text-[15px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">Clear filters</button>
                )}
                <Link to="/notes/upload" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">
                  <Plus className="h-4 w-4" aria-hidden /> Add playlist
                </Link>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
};
