/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * App.tsx — Application shell (refactored)
 * ─────────────────────────────────────────────────────────────────
 * Reduced from ~2502 lines → ~450 lines.
 *
 * What moved OUT of this file:
 *   Auth state        → src/context/AuthContext.tsx
 *   Resources state   → src/context/ResourceContext.tsx
 *   NavBar + mobile   → src/components/NavBar.tsx
 *   Footer            → src/components/AppFooter.tsx
 *   Event modal       → src/components/EventRequestModal.tsx
 *   Announcement bar  → src/components/AnnouncementBanner.tsx
 *
 * What stays here:
 *   - Route definitions
 *   - Filter / search state (used by /playlists)
 *   - News + site-settings fetching
 *   - handleShare
 */

import React, { useState, useMemo, useCallback, useEffect, useRef, Suspense, lazy } from 'react';
import {
  BrowserRouter, Routes, Route, Link, useLocation, useNavigate,
  Navigate, useParams,
} from 'react-router-dom';
import { Loader2 } from './components/icons';
import { Toaster, toast } from 'sonner';
import { Helmet } from 'react-helmet-async';

// ── Contexts ──────────────────────────────────────────────────────
import { AuthProvider, useAuth } from './context/AuthContext';
import { ResourceProvider, useResources } from './context/ResourceContext';

// ── Lazy pages ────────────────────────────────────────────────────
const NotesBrowsePage = lazy(() => import('./pages/notes/NotesBrowsePage').then(m => ({ default: m.NotesBrowsePage })));
const NoteDetailPage = lazy(() => import('./pages/notes/NoteDetailPage').then(m => ({ default: m.NoteDetailPage })));
const NotesUploadPage = lazy(() => import('./pages/notes/NotesUploadPage').then(m => ({ default: m.NotesUploadPage })));
const NotesBulkUploadPage = lazy(() => import('./pages/notes/NotesBulkUploadPage').then(m => ({ default: m.NotesBulkUploadPage })));
const SearchPage = lazy(() => import('./pages/SearchPage').then(m => ({ default: m.SearchPage })));
const PlaylistPage = lazy(() => import('./pages/PlaylistPage').then(m => ({ default: m.PlaylistPage })));
const PostPage = lazy(() => import('./pages/PostPage').then(m => ({ default: m.PostPage })));
const AdminPanel = lazy(() => import('./pages/AdminPanel').then(m => ({ default: m.AdminPanel })));
const LegalPage = lazy(() => import('./pages/LegalPage').then(m => ({ default: m.LegalPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then(m => ({ default: m.ContactPage })));
const StaysBrowsePage = lazy(() => import('./pages/stays/StaysBrowsePage').then(m => ({ default: m.StaysBrowsePage })));
const StayDetailPage = lazy(() => import('./pages/stays/StayDetailPage').then(m => ({ default: m.StayDetailPage })));
const StayNewPage = lazy(() => import('./pages/stays/StayNewPage').then(m => ({ default: m.StayNewPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const FlipbookPage = lazy(() => import('./pages/FlipbookPage').then(m => ({ default: m.FlipbookPage })));
const OfficialNewsPage = lazy(() => import('./pages/OfficialNewsPage').then(m => ({ default: m.OfficialNewsPage })));
const UserProfilePage = lazy(() => import('./pages/profile/UserProfilePage').then(m => ({ default: m.UserProfilePage })));
const SettingsPage = lazy(() => import('./pages/profile/SettingsPage').then(m => ({ default: m.SettingsPage })));
const AdminUserPage = lazy(() => import('./pages/admin/AdminUserPage').then(m => ({ default: m.AdminUserPage })));
const ExchangeBrowsePage = lazy(() => import('./pages/exchange/ExchangeBrowsePage').then(m => ({ default: m.ExchangeBrowsePage })));
const ExchangeItemPage = lazy(() => import('./pages/exchange/ExchangeItemPage').then(m => ({ default: m.ExchangeItemPage })));
const ExchangeSellPage = lazy(() => import('./pages/exchange/ExchangeSellPage').then(m => ({ default: m.ExchangeSellPage })));
const OTPVerificationPage = lazy(() => import('./pages/OTPVerificationPage').then(m => ({ default: m.OTPVerificationPage })));
const JobsBrowsePage = lazy(() => import('./pages/jobs/JobsBrowsePage').then(m => ({ default: m.JobsBrowsePage })));
const JobDetailPage = lazy(() => import('./pages/jobs/JobDetailPage').then(m => ({ default: m.JobDetailPage })));
const JobNewPage = lazy(() => import('./pages/jobs/JobNewPage').then(m => ({ default: m.JobNewPage })));
const BlogPage = lazy(() => import('./pages/BlogPage').then(m => ({ default: m.BlogPage })));
const BlogEditorPage = lazy(() => import('./pages/BlogEditorPage').then(m => ({ default: m.BlogEditorPage })));
const DevUiPage = import.meta.env.DEV ? lazy(() => import('./pages/DevUiPage').then(m => ({ default: m.DevUiPage }))) : null;
const ExplorePage = lazy(() => import('./pages/ExplorePage').then(m => ({ default: m.ExplorePage })));
const FindPeoplePage = lazy(() => import('./pages/people/FindPeoplePage').then(m => ({ default: m.FindPeoplePage })));
const InboxPage = lazy(() => import('./pages/InboxPage').then(m => ({ default: m.InboxPage })));
const GroupPage = lazy(() => import('./pages/inbox/GroupPage').then(m => ({ default: m.GroupPage })));
const DiscoverGroupsPage = lazy(() => import('./pages/inbox/DiscoverGroupsPage').then(m => ({ default: m.DiscoverGroupsPage })));
const ConversationPage = lazy(() => import('./pages/inbox/ConversationPage').then(m => ({ default: m.ConversationPage })));
const YouPage = lazy(() => import('./pages/YouPage').then(m => ({ default: m.YouPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then(m => ({ default: m.OnboardingPage })));
const CommunitiesPage = lazy(() => import('./pages/communities/CommunitiesPage').then(m => ({ default: m.CommunitiesPage })));
const CreateCommunityPage = lazy(() => import('./pages/communities/CreateCommunityPage').then(m => ({ default: m.CreateCommunityPage })));
const CommunityPage = lazy(() => import('./pages/communities/CommunityPage').then(m => ({ default: m.CommunityPage })));
const ManageCommunityPage = lazy(() => import('./pages/communities/ManageCommunityPage').then(m => ({ default: m.ManageCommunityPage })));
const FeedPage = lazy(() => import('./pages/FeedPage').then(m => ({ default: m.FeedPage })));

// ── Components ────────────────────────────────────────────────────
import { RouteTransition } from './components/RouteTransition';
import { AppShell, isChatThread } from './components/shell/AppShell';
import { RightRail } from './components/shell/RightRail';
import { AnnouncementBanner } from './components/AnnouncementBanner';
const EventsBrowsePage = lazy(() => import('./pages/events/EventsBrowsePage').then(m => ({ default: m.EventsBrowsePage })));
const EventPage = lazy(() => import('./pages/events/EventPage').then(m => ({ default: m.EventPage })));
const SubmitEventPage = lazy(() => import('./pages/events/SubmitEventPage').then(m => ({ default: m.SubmitEventPage })));
import { competitionsRedirect } from './lib/events';
const EventRequestModal = lazy(() => import('./components/EventRequestModal').then(m => ({ default: m.EventRequestModal })));
import { ErrorBoundary } from './components/ErrorBoundary';

// ── Constants & Types ─────────────────────────────────────────────
import { College_COURSES, COURSE_METADATA } from './constants';
import type { Resource, NewsItem } from './types';

// ── Services ──────────────────────────────────────────────────────
import { getNews } from './services/newsService';
import { fetchWithAuth } from './lib/apiClient';
import { config } from './lib/config';
import { legacyBrowseToNotes } from './lib/notes';
import { canonicalUrl } from './lib/seo';

function ForumPostRedirect() {
  const { postId } = useParams();
  return <Navigate to={`/post/${postId}`} replace />;
}

const PageSpinner = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
  </div>
);

/** Admin and moderator only: spinner while auth loads, home for other users, login for guests. */
function StaffOnly({ children }: { children: React.ReactNode }) {
  const { user, appUser, isAuthLoading } = useAuth();
  if (isAuthLoading || (user && !appUser)) return <PageSpinner />;
  if (appUser?.role === 'admin' || appUser?.role === 'moderator') return <>{children}</>;
  return <Navigate to={user ? '/' : '/login'} replace />;
}

/** Logged-in users only: spinner while auth loads, login (remembering where to return) for guests. */
function CompetitionsRedirect() {
  const { search } = useLocation();
  return <Navigate to={competitionsRedirect(search)} replace />;
}

function LoginOnly({ children }: { children: React.ReactNode }) {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();
  if (isAuthLoading) return <PageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: { pathname: location.pathname + location.search } }} />;
  return <>{children}</>;
}

/** Old /campus-exchange links keep their query string (?type=...). */
function CampusExchangeRedirect() {
  const { search } = useLocation();
  const p = new URLSearchParams(search);
  p.delete('college'); // old links carried a college name; the new filter takes an id
  const qs = p.toString();
  return <Navigate to={`/exchange${qs ? `?${qs}` : ''}`} replace />;
}

/** Old /profile bookmarks: own profile when a username is set, else settings. */
function ProfileRedirect() {
  const { user, appUser, isAuthLoading } = useAuth();
  const { search } = useLocation(); // keeps /profile?tab=saved working
  if (isAuthLoading) return <PageSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={appUser?.username ? `/u/${appUser.username}${search}` : '/settings'} replace />;
}

// ─────────────────────────────────────────────────────────────────
// AppContent — uses AuthProvider + ResourceProvider from parent App
// ─────────────────────────────────────────────────────────────────
function AppContent() {
  const { user, appUser, isAuthLoading } = useAuth();
  const { resources, savedResourceIds, toggleSave } = useResources();

  const location = useLocation();
  const navigate = useNavigate();

  // Fetch the main tabs' code while the browser is idle, so the first tap on Home, Inbox or a post opens instantly.
  useEffect(() => {
    const warm = () => { void import('./pages/FeedPage'); void import('./pages/InboxPage'); void import('./pages/inbox/ConversationPage'); void import('./pages/PostPage'); };
    const ric = (window as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback;
    const t = ric ? ric(warm) : window.setTimeout(warm, 2500);
    return () => { if (!ric) window.clearTimeout(t); };
  }, []);

  // ── Filter / search state ──────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('All Courses');
  const [selectedSemester, setSelectedSemester] = useState('All Semesters');
  const [sortBy, setSortBy] = useState<'Title' | 'Date' | 'Rating' | 'Course'>('Date');
  const [visibleCount, setVisibleCount] = useState(12);

  // ── Modal state ────────────────────────────────────────────────
  const [isEventRequestModalOpen, setIsEventRequestModalOpen] = useState(false);

  // ── News + Settings ────────────────────────────────────────────
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [isNewsLoading, setIsNewsLoading] = useState(false);
  // Seeded from cache so the announcement banner is in the first paint (no layout shift).
  // shortcut: first-ever visit still shifts once; reserve banner height server-side to fix.
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem('mcg-site-settings') || '{}'); } catch { return {}; }
  });
  const [announcementDismissed, setAnnouncementDismissed] = useState(() =>
    sessionStorage.getItem('announcementDismissed') === 'true',
  );

  const resultsRef = useRef<HTMLElement>(null);

  // ── Fetch news + site settings once ───────────────────────────
  const hasFetchedNews = useRef(false);
  // only home (feed + right rail) and /news read the news list: other pages skip the 200-item download
  const needsNews = location.pathname === '/' || location.pathname.startsWith('/news');
  useEffect(() => {
    if (!needsNews || hasFetchedNews.current) return;
    hasFetchedNews.current = true;

    const fetchNews = async () => {
      setIsNewsLoading(true);
      try {
        const data = await getNews();
        if (data && data.length > 0) {
          setNewsItems(data);
        } else {
          // Fallback: AI-generated updates (public endpoint — no auth needed)
          const ctrl = new AbortController();
          const tid = setTimeout(() => ctrl.abort(), 10_000);
          try {
            const res = await fetch(`${config.apiUrl}/api/news/ai-updates`, { signal: ctrl.signal });
            clearTimeout(tid);
            if (res.ok) {
              const parsed = await res.json();
              if (parsed && parsed.length > 0) setNewsItems(parsed);
            }
          } catch { clearTimeout(tid); }
        }
      } catch { /* silent — individual pages handle their own news loading */ }
      finally { setIsNewsLoading(false); }
    };

    fetchNews();
  }, [needsNews]);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        // Public endpoint — no auth needed
        const res = await fetch(`${config.apiUrl}/api/settings`);
        if (res.ok) {
          const data = await res.json();
          setSiteSettings(data || {});
          try { localStorage.setItem('mcg-site-settings', JSON.stringify(data || {})); } catch { /* storage full/blocked */ }
        }
      } catch (err) { console.error('[App] Failed to fetch settings:', err); }
    };
    fetchSettings();
  }, []);

  // ── Reset filters on navigation (except flipbook transitions) ──
  const previousPathRef = useRef(location.pathname);
  useEffect(() => {
    const isFromFlipbook = previousPathRef.current.startsWith('/flipbook');
    const isToFlipbook = location.pathname.startsWith('/flipbook');
    previousPathRef.current = location.pathname;

    if (!isFromFlipbook && !isToFlipbook) {
      setSearchQuery('');
      setSelectedCourse('All Courses');
      setSelectedSemester('All Semesters');
      setSortBy('Date');
      setVisibleCount(12);
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);

  const availableSemesters = useMemo(() => {
    if (selectedCourse === 'All Courses') return ['All Semesters', '1', '2', '3', '4', '5', '6', '7', '8'];
    const maxSem = COURSE_METADATA[selectedCourse]?.semesters || 8;
    return ['All Semesters', ...Array.from({ length: maxSem }, (_, i) => String(i + 1))];
  }, [selectedCourse]);

  // ── Reset semester when course changes ─────────────────────────
  useEffect(() => {
    if (selectedCourse !== 'All Courses' && !availableSemesters.includes(selectedSemester)) setSelectedSemester('All Semesters');
  }, [selectedCourse, availableSemesters, selectedSemester]);

  const courses = useMemo(() => {
    const unique = Array.from(new Set([...resources.map(r => r.course), ...College_COURSES]));
    return ['All Courses', ...unique.sort()];
  }, [resources]);

  const getAverageRating = useCallback((ratings?: number[]) => {
    if (!ratings || ratings.length === 0) return 0;
    return parseFloat((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1));
  }, []);

  // ── Share handler ───────────────────────────────────────────────
  const handleShare = useCallback(async (resource: Resource) => {
    // the real page URL: index.php gives it the note's own preview card
    const shareUrl = canonicalUrl(`/notes/${resource.id}`);
    const shareData = {
      title: resource.title,
      text: `Check out this resource: ${resource.title} for ${resource.course} via MyCollegeGenie`,
      url: shareUrl,
    };
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try { await navigator.share(shareData); }
      catch (err) { if ((err as Error).name !== 'AbortError') console.error('[Share] error:', err); }
    } else {
      try {
        await navigator.clipboard.writeText(shareData.url);
        toast.success('Link copied to clipboard!');
      } catch { console.error('[Share] clipboard failed'); }
    }
  }, []);

  // ── Layout guards ───────────────────────────────────────────────
  const isFlipbookView = location.pathname.startsWith('/flipbook');
  const isAuthPage = location.pathname === '/forgot-password' || location.pathname === '/reset-password';
  const isLoginSignupPage = location.pathname === '/login' || location.pathname === '/signup';

  // ── Page suspense fallback ──────────────────────────────────────
  const PageFallback = (
    <div className="min-h-[60vh] w-full max-w-7xl mx-auto px-4 sm:px-6 py-10" role="status" aria-label="Loading page">
      <div className="h-8 w-48 rounded-lg bg-slate-200 animate-pulse mb-8" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-44 rounded-2xl border border-slate-200 bg-white animate-pulse" />
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans selection:bg-indigo-100 selection:text-indigo-900 flex flex-col">
      <Toaster position="top-center" expand={false} richColors />
      {/* Each page is its own canonical URL (query strings dropped), so search engines index posts and notes separately */}
      <Helmet>
        <link rel="canonical" href={canonicalUrl(location.pathname)} />
        <meta property="og:url" content={canonicalUrl(location.pathname)} />
      </Helmet>

      {/* Announcement banner */}
      {/* a full-screen chat has no room for it */}
      {!isFlipbookView && !isAuthPage && !isChatThread(location.pathname) && (
        <AnnouncementBanner
          siteSettings={siteSettings}
          dismissed={announcementDismissed}
          onDismiss={() => {
            setAnnouncementDismissed(true);
            sessionStorage.setItem('announcementDismissed', 'true');
          }}
        />
      )}

      {/* Navigation */}
      {/* App shell: top bar, left nav, right rail (home only), mobile tab bar, composer */}
      <AppShell rightRail={location.pathname === '/' ? <RightRail news={newsItems} /> : undefined}>
        <RouteTransition>
          <Suspense fallback={PageFallback}>
            <Routes location={location}>
              <Route path="/" element={<FeedPage news={newsItems} />} />

              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/explore/competitions" element={<CompetitionsRedirect />} />
              <Route path="/c" element={<CommunitiesPage />} />
              <Route path="/c/new" element={<CreateCommunityPage />} />
              <Route path="/c/:slug/manage" element={<ManageCommunityPage />} />
              <Route path="/c/:slug/events/new" element={<LoginOnly><SubmitEventPage /></LoginOnly>} />
              <Route path="/c/:slug/:tab?" element={<CommunityPage />} />
              <Route path="/people" element={<LoginOnly><FindPeoplePage /></LoginOnly>} />
              <Route path="/inbox" element={<LoginOnly><InboxPage /></LoginOnly>} />
              <Route path="/inbox/discover" element={<LoginOnly><DiscoverGroupsPage /></LoginOnly>} />
              <Route path="/inbox/g/:id" element={<LoginOnly><GroupPage /></LoginOnly>} />
              <Route path="/inbox/:id" element={<LoginOnly><ConversationPage /></LoginOnly>} />
              <Route path="/you" element={<YouPage />} />

              <Route path="/upload" element={<Navigate to="/notes/upload" replace />} />
              <Route path="/browse" element={<Navigate to={legacyBrowseToNotes(location.search)} replace />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/notes" element={<NotesBrowsePage />} />
              <Route path="/notes/upload" element={<NotesUploadPage />} />
              <Route path="/notes/bulk-upload" element={<NotesBulkUploadPage />} />
              <Route path="/notes/:id" element={<NoteDetailPage />} />
              {/* Same page; own path so the sidebar keeps "Playlists" highlighted */}
              <Route path="/playlists/:id" element={<NoteDetailPage />} />

              <Route path="/playlists" element={
                <PlaylistPage
                  resources={resources}
                  savedResourceIds={savedResourceIds}
                  onSave={toggleSave}
                  searchQuery={searchQuery} setSearchQuery={setSearchQuery}
                  selectedCourse={selectedCourse} setSelectedCourse={setSelectedCourse}
                  selectedSemester={selectedSemester} setSelectedSemester={setSelectedSemester}
                  sortBy={sortBy} setSortBy={setSortBy}
                  visibleCount={visibleCount} setVisibleCount={setVisibleCount}
                  handleShare={handleShare}
                  courses={courses}
                  semesters={availableSemesters}
                  getAverageRating={getAverageRating}
                  resultsRef={resultsRef}
                />
              } />

              {DevUiPage && <Route path="/dev/ui" element={<DevUiPage />} />}
              <Route path="/post/:id" element={<PostPage />} />
              <Route path="/forum" element={<Navigate to={'/' + location.search} replace />} />
              <Route path="/forum/:postId" element={<ForumPostRedirect />} />
              <Route path="/find-pg" element={<Navigate to="/stays" replace />} />
              <Route path="/stays" element={<StaysBrowsePage />} />
              <Route path="/stays/new" element={<StayNewPage />} />
              <Route path="/stays/:id" element={<StayDetailPage />} />
              <Route path="/stays/:id/edit" element={<StayNewPage />} />
              <Route path="/campus-exchange" element={<CampusExchangeRedirect />} />
              <Route path="/exchange" element={<ExchangeBrowsePage />} />
              <Route path="/exchange/sell" element={<LoginOnly><ExchangeSellPage /></LoginOnly>} />
              <Route path="/exchange/:id" element={<ExchangeItemPage />} />
              <Route path="/exchange/:id/edit" element={<LoginOnly><ExchangeSellPage /></LoginOnly>} />

              <Route path="/admin" element={<StaffOnly><AdminPanel user={user} appUser={appUser} isAuthLoading={isAuthLoading} /></StaffOnly>} />
              <Route path="/admin/users/:id" element={<StaffOnly><AdminUserPage /></StaffOnly>} />

              {/* Login/signup routes */}
              <Route path="/login" element={<LoginPage user={user} />} />
              <Route path="/signup" element={<LoginPage user={user} />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ForgotPasswordPage />} />
              <Route path="/profile" element={<ProfileRedirect />} />
              <Route path="/u/:username" element={<UserProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/flipbook/:id" element={<FlipbookPage />} />
              <Route path="/privacy" element={<LegalPage />} />
              <Route path="/terms" element={<LegalPage />} />
              <Route path="/about" element={<LegalPage />} />
              <Route path="/disclaimer" element={<LegalPage />} />
              <Route path="/community-guidelines" element={<LegalPage />} />
              <Route path="/cookie-policy" element={<LegalPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/news" element={<OfficialNewsPage newsItems={newsItems} isLoading={isNewsLoading} user={user} />} />
              <Route path="/events" element={<EventsBrowsePage />} />
              <Route path="/events/new" element={<LoginOnly><SubmitEventPage /></LoginOnly>} />
              <Route path="/events/:id" element={<EventPage />} />
              <Route path="/events/:id/edit" element={<LoginOnly><SubmitEventPage /></LoginOnly>} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/otp-verify" element={<OTPVerificationPage />} />
              <Route path="/contributors" element={<Navigate to="/jobs" replace />} />
              <Route path="/jobs" element={<JobsBrowsePage />} />
              <Route path="/jobs/new" element={<JobNewPage />} />
              <Route path="/jobs/:id" element={<JobDetailPage />} />
              <Route path="/blog" element={<BlogPage />} />
              <Route path="/blog/write" element={<BlogEditorPage />} />
              <Route path="/blog/edit/:id" element={<BlogEditorPage />} />
              <Route path="/blog/:slug" element={<BlogPage />} />

              <Route path="*" element={
                <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6 px-4 text-center">
                  <div className="text-8xl font-black text-brand">404</div>
                  <div>
                    <h1 className="text-2xl font-black text-gray-900 mb-2">Page Not Found</h1>
                    <p className="text-gray-500 font-medium">The page you're looking for doesn't exist or has been moved.</p>
                  </div>
                  <Link to="/" className="px-8 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-purple-600/20">
                    Go Home
                  </Link>
                </div>
              } />
            </Routes>
          </Suspense>
        </RouteTransition>
      </AppShell>

      {isEventRequestModalOpen && (
        <Suspense fallback={null}>
          <EventRequestModal isOpen onClose={() => setIsEventRequestModalOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// App — wraps everything with Router + Context providers
// ─────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ResourceProvider>
          <AppContent />
        </ResourceProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
