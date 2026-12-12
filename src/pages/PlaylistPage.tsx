import React, { useMemo, type ComponentType } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, GraduationCap, Heart, Play, Plus, Search, X, Youtube } from '../components/icons';
import { Resource } from '../types';
import { useResources } from '../context/ResourceContext';
import { courseLabel } from '../lib/notes';
import { EmptyState } from '../components/ui/EmptyState';
import { Menu } from '../components/ui/Menu';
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
const SORT_LABELS: Record<SortKey, string> = { Date: 'Newest', Rating: 'Top rated', Title: 'Title A–Z', Course: 'Course A–Z' };
const GRID = 'grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3';

/** A filter pill that is really a native <select>: one tap opens the phone's own picker. */
function PillSelect({ icon: Icon, label, value, isSet, onChange, options }: {
  icon: ComponentType<{ className?: string }>; label: string; value: string; isSet: boolean;
  onChange: (v: string) => void; options: { value: string; label: string }[];
}) {
  return (
    <label className="relative min-w-0 flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <Icon className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${isSet ? 'text-ink' : 'text-ink-muted'}`} aria-hidden />
      <select
        value={value} onChange={e => onChange(e.target.value)}
        className={`h-11 w-full cursor-pointer sm:w-auto sm:max-w-[16rem] appearance-none truncate rounded-full border bg-surface pl-10 pr-9 text-[14px] focus-visible:outline-2 focus-visible:outline-brand ${isSet ? 'border-ink font-semibold text-ink' : 'border-line font-medium text-ink hover:border-ink-muted'}`}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
    </label>
  );
}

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

  const courseSet = selectedCourse !== 'All Courses';
  const semSet = selectedSemester !== 'All Semesters';
  const anyFilter = !!searchQuery || courseSet || semSet;

  const handleReset = () => {
    setSearchQuery('');
    setSelectedCourse('All Courses');
    setSelectedSemester('All Semesters');
    setSortBy('Date');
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
    <div className="mx-auto w-full max-w-[1200px] px-3 pb-24 pt-4 sm:px-4 md:pb-10 md:pt-6">
      <Helmet>
        <title>College Course YouTube Playlists &amp; Video Lectures | MyCollegeGenie</title>
        <meta name="description" content="Curated YouTube playlists for college courses. Study smarter with hand-picked video lectures for all your university programmes." />
        <meta name="keywords" content="College YouTube lectures, University video lectures, course playlist, University online study" />
      </Helmet>

      {/* Header: one lead, one quiet action */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-tight text-ink sm:text-[30px]">Playlists</h1>
          <p className="mt-1 text-[15px] text-ink-muted">Free YouTube lectures for your course, picked by students.</p>
        </div>
        <Link to="/notes/upload" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand">
          <Plus className="h-4 w-4" aria-hidden /> Add<span className="hidden sm:inline">&nbsp;playlist</span>
        </Link>
      </header>

      {/* Search + two filters. Nothing else competes for attention here. */}
      <div className="mt-5 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            aria-label="Search playlists" placeholder="Search a subject or topic"
            className="h-12 w-full rounded-full border border-line bg-surface pl-12 pr-4 text-[15px] text-ink shadow-card focus-visible:outline-2 focus-visible:outline-brand"
          />
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Filters">
          <PillSelect icon={GraduationCap} label="Course" value={selectedCourse} isSet={courseSet} onChange={setSelectedCourse}
            options={courses.map(c => ({ value: c, label: c === 'All Courses' ? 'Course' : courseLabel(c) }))} />
          <PillSelect icon={BookOpen} label="Semester" value={selectedSemester} isSet={semSet} onChange={setSelectedSemester}
            options={semesters.map(s => ({ value: s, label: s === 'All Semesters' ? 'Semester' : `Sem ${s}` }))} />
          {anyFilter && (
            <button type="button" onClick={handleReset}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-[14px] font-semibold text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand">
              <X className="h-4 w-4" aria-hidden /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Result count + sort live together, like a results header in any big catalogue */}
      <div className="mt-6 flex items-center justify-between gap-3 border-b border-line pb-3">
        <p className="text-[15px] font-semibold text-ink" aria-live="polite">
          {loading ? 'Loading…' : `${total} ${total === 1 ? 'playlist' : 'playlists'}`}
        </p>
        <label className="relative flex items-center gap-1 text-[14px] text-ink-muted">
          Sort:
          <select value={sortBy} onChange={e => setSortBy(e.target.value as SortKey)}
            className="min-h-11 cursor-pointer appearance-none bg-transparent pr-6 font-semibold text-ink focus-visible:outline-2 focus-visible:outline-brand">
            {(Object.keys(SORT_LABELS) as SortKey[]).map(k => <option key={k} value={k}>{SORT_LABELS[k]}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        </label>
      </div>

      <div className="mt-5">
        {loading && (
          <div className={GRID}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="aspect-video w-full rounded-card" />
                <Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-1/2" />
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
              const meta = [p.course ? courseLabel(p.course) : '', p.semester > 0 ? `Sem ${p.semester}` : ''].filter(Boolean).join(' · ');
              return (
                // YouTube-style tile: thumbnail carries the visual weight, text sits underneath with no box
                <article key={p.id} className="group relative flex flex-col">
                  <div className="relative aspect-video overflow-hidden rounded-card bg-brand-soft">
                    {thumb
                      ? <img src={thumb} alt="" loading="lazy" decoding="async" width="640" height="360"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      : <span className="flex h-full w-full items-center justify-center"><Youtube className="h-14 w-14 text-brand opacity-70" aria-hidden /></span>}
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-brand opacity-0 shadow-card transition-opacity group-hover:opacity-100">
                        <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden />
                      </span>
                    </span>
                    <a href={p.link} target="_blank" rel="noopener noreferrer" aria-label={`Watch ${p.title} on YouTube`}
                      className="absolute bottom-2 right-2 z-10 inline-flex h-8 items-center gap-1 rounded-full bg-black/75 px-2.5 text-[12px] font-semibold text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-brand">
                      <Play className="h-3 w-3 fill-current" aria-hidden /> YouTube
                    </a>
                  </div>
                  <button
                    type="button" onClick={() => onSave(p.id)} aria-pressed={saved}
                    aria-label={saved ? 'Remove from saved' : 'Save playlist'}
                    className={`absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-surface/95 text-ink shadow-card transition-opacity hover:bg-surface focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand ${saved ? '' : 'sm:opacity-0 sm:group-hover:opacity-100'}`}
                  >
                    <Heart className={`h-5 w-5 ${saved ? 'fill-brand text-brand' : ''}`} aria-hidden />
                  </button>

                  <div className="flex items-start gap-1 pt-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-ink">
                        {/* Stretched link: the whole tile opens the playlist page */}
                        <Link to={`/playlists/${p.id}`} className="after:absolute after:inset-0 group-hover:underline focus-visible:outline-2 focus-visible:outline-brand">{p.title}</Link>
                      </h3>
                      {meta && <p className="mt-1 truncate text-[14px] text-ink-muted" title={p.course}>{meta}</p>}
                      <p className="truncate text-[14px] text-ink-muted">
                        <UserLink username={p.uploaderUsername} className="relative z-10">{p.uploader || 'Student'}</UserLink>
                        {ratingCount > 0 && <> · <span className="text-warning" aria-hidden>★</span> {getAverageRating(p.ratings).toFixed(1)} ({ratingCount})</>}
                      </p>
                    </div>
                    <span className="relative z-10 -mr-2 -mt-2 shrink-0">
                      <Menu label="More actions" items={[
                        { label: saved ? 'Unsave' : 'Save', onSelect: () => onSave(p.id) },
                        { label: 'Share', onSelect: () => handleShare(p) },
                        { label: 'Watch on YouTube', onSelect: () => window.open(p.link, '_blank', 'noopener,noreferrer') },
                      ]} />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {total > visibleCount && (
          <div className="pt-10 text-center">
            <button type="button" onClick={() => setVisibleCount(prev => prev + 6)}
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-6 text-[15px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand">
              Show more
            </button>
          </div>
        )}

        {!isResourcesLoading && total === 0 && (
          <EmptyState
            title={anyFilter ? 'Nothing here yet' : 'No playlists yet'}
            body={anyFilter ? 'No playlists match this search. Try another course or semester.' : 'Know a great YouTube series for your course? Share it with everyone.'}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {anyFilter && (
                  <button type="button" onClick={handleReset} className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-[15px] font-semibold text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand">Clear filters</button>
                )}
                <Link to="/notes/upload" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">
                  <Plus className="h-4 w-4" aria-hidden /> Add a playlist
                </Link>
              </div>
            }
          />
        )}
      </div>
    </div>
  );
};
