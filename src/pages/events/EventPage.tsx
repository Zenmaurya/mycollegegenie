import { Fragment, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import {
  CalendarDays, CalendarPlus, Check, ChevronRight, ExternalLink, Flag, Globe, Heart, MapPin, Navigation, Pencil, Share2, Trash2, Users,
} from '../../components/icons';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { joinButton, linkLabel, type InterestStatus } from '../../lib/communities';
import { applyInterest, dateRange, feeLabel, formatDateTime, mapEmbedUrl, mapsUrl, registrationClosed } from '../../lib/events';
import { deleteEvent, getEvent, icsUrl, setInterestStatus, type EventDetail } from '../../services/eventService';
import { getCommunity, join } from '../../services/communityService';
import { ReportSheet } from '../../components/communities/ReportSheet';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import { Avatar } from '../../components/ui/Avatar';
import { Sheet } from '../../components/ui/Sheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { isSampleEvent, sampleEvent } from '../../lib/sampleEvents';

const panel = 'rounded-lg bg-surface p-5 shadow-card';
const outline = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-line bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand';
const solid = 'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-sm bg-brand px-4 text-[16px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50';
const navLink = 'inline-flex min-h-11 shrink-0 items-center px-3 text-[14px] font-semibold text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand';

/** Section heading with the short brand underline. */
function H2({ children }: { children: ReactNode }) {
  return <h2 className="inline-block border-b-2 border-brand pb-1 text-[20px] font-bold text-ink">{children}</h2>;
}

function Text({ title, body }: { title: string; body: string | null }) {
  if (!body) return null;
  return (
    <section aria-label={title} className="space-y-3">
      <H2>{title}</H2>
      <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{body}</p>
    </section>
  );
}

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <li className="flex gap-3 text-[15px] text-ink"><span className="mt-0.5 shrink-0 text-ink-muted" aria-hidden>{icon}</span><span className="min-w-0 break-words">{children}</span></li>;
}

export function EventPage() {
  const { id = '' } = useParams();
  const { user, appUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [reporting, setReporting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const uid = user?.id ?? 'anon';
  const key = ['event', id, uid];
  const sample = isSampleEvent(id);
  const q = useQuery({ queryKey: key, queryFn: () => getEvent(id), retry: false, enabled: !sample });
  const e = sample ? sampleEvent(id) ?? undefined : q.data;
  const slug = e?.community.slug;
  const organiser = useQuery({ queryKey: ['event-organiser', slug, uid], queryFn: () => getCommunity(slug!), enabled: !!slug && !sample, retry: false });

  const toLogin = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });

  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] p-4">
        <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <Skeleton className="aspect-video w-full rounded-lg" />
          <div className="space-y-3"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-1/3" /></div>
        </div>
      </div>
    );
  }
  if (q.isError && (q.error as { status?: number }).status !== 404) {
    return <EmptyState title="Could not load this event" body="Check your connection and try again." action={<Button onClick={() => void q.refetch()}>Try again</Button>} />;
  }
  if (!e) return <EmptyState title="Event not found" body="It may have been removed." action={<Link to="/events" className="font-semibold text-brand hover:underline">Browse events</Link>} />;

  const live = e.status === 'live';
  const isStaff = appUser?.role === 'admin' || appUser?.role === 'moderator';
  // a non-live event is only visible to staff, page mods and its submitter
  const canEdit = !sample && (e.can_manage || (!live && !isStaff));
  // samples are examples: no registering, saving, reporting or organiser page
  const actions = live && !sample;
  const closed = registrationClosed(e.register_by, new Date());
  const register = e.register_url && linkLabel(e.register_url) ? e.register_url : null;
  const unverified = e.community.status === 'unverified';
  const eligibility = e.eligibility === 'Specific' && e.eligibility_note ? e.eligibility_note : e.eligibility;
  const team = e.team_size_min == null && e.team_size_max == null ? null
    : e.team_size_min === e.team_size_max || e.team_size_max == null ? `Team of ${e.team_size_min}`
      : `Team of ${e.team_size_min ?? 1}–${e.team_size_max}`;
  const facts: [string, string | null][] = [
    ['Who can take part', eligibility === e.eligibility && e.eligibility_note ? `${eligibility} (${e.eligibility_note})` : eligibility],
    ['Entry fee', feeLabel(e.entry_fee)], ['Prize', e.prize], ['Team size', team],
    ['Register by', e.register_by ? `${formatDateTime(e.register_by)} IST` : null], ['Contact', e.contact],
  ];
  const jb = organiser.data ? joinButton(organiser.data) : null;
  const venue = e.mode !== 'Online' && e.venue ? e.venue : null;

  // optimistic: show the new state at once, restore the old one if the call fails
  const choose = async (status: InterestStatus) => {
    if (!user) { toLogin(); return; }
    if (busy) return;
    const before = e;
    const next = e.my_status === status ? null : status;
    setBusy(true);
    await qc.cancelQueries({ queryKey: key });
    qc.setQueryData<EventDetail>(key, applyInterest(before, next));
    try {
      const state = await setInterestStatus(before.id, next);
      qc.setQueryData<EventDetail>(key, { ...before, ...state });
      for (const k of ['events', 'events-sections', 'events-saved']) void qc.invalidateQueries({ queryKey: [k] });
    } catch (err) {
      qc.setQueryData<EventDetail>(key, before);
      toast.error(err instanceof Error ? err.message : 'Could not update interest');
    } finally { setBusy(false); }
  };

  const joinOrganiser = async () => {
    if (jb?.action === 'login') { toLogin(); return; }
    if (jb?.action !== 'join' && jb?.action !== 'request') { navigate(`/c/${e.community.slug}`); return; }
    try {
      const r = await join(e.community.slug);
      toast.success(r.status === 'active' ? 'Joined' : 'Request sent');
      void organiser.refetch();
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Could not send your request'); }
  };

  const share = async () => {
    const url = `${window.location.origin}/events/${e.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: e.title, url }); } catch { /* user cancelled */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast.success('Link copied!'); } catch { /* clipboard blocked */ }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteEvent(e.id);
      for (const k of ['events', 'events-sections', 'events-saved']) void qc.invalidateQueries({ queryKey: [k] });
      toast.success('Event deleted');
      navigate('/events', { replace: true });
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Could not delete the event'); setBusy(false); }
  };

  const registerButton = closed ? <button type="button" disabled className={solid}>Registration closed</button>
    : !register ? null
      : unverified ? <button type="button" onClick={() => setLeaving(true)} className={solid}>Register now <ExternalLink className="h-4 w-4" aria-hidden /></button>
        : <a href={register} target="_blank" rel="noopener noreferrer nofollow" className={solid}>Register now <ExternalLink className="h-4 w-4" aria-hidden /><span className="sr-only">(opens in a new tab)</span></a>;
  const going = (
    <button type="button" aria-pressed={e.my_status === 'going'} onClick={() => void choose('going')} className={`${outline} flex-1 ${e.my_status === 'going' ? 'border-2 border-ink' : ''}`}>
      {e.my_status === 'going' && <Check className="h-5 w-5" aria-hidden />} Going
    </button>
  );
  const interested = (
    <button type="button" aria-pressed={e.my_status === 'interested'} onClick={() => void choose('interested')} className={`${outline} flex-1 ${e.my_status === 'interested' ? 'border-2 border-ink' : ''}`}>
      <Heart className={`h-5 w-5 ${e.my_status === 'interested' ? 'fill-current text-brand' : ''}`} aria-hidden /> Interested
    </button>
  );

  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.starts_at, endDate: e.ends_at ?? undefined,
    eventAttendanceMode: `https://schema.org/${e.mode === 'Online' ? 'Online' : e.mode === 'Hybrid' ? 'Mixed' : 'Offline'}EventAttendanceMode`,
    location: e.mode === 'Online' ? { '@type': 'VirtualLocation', url: `https://mycollegegenie.in/events/${e.id}` } : { '@type': 'Place', name: e.venue || e.community.name, address: e.venue || 'Delhi' },
    image: e.poster_url ? [e.poster_url] : undefined, description: e.description ?? undefined, organizer: { '@type': 'Organization', name: e.community.name },
  };
  const summary = (e.description || `${e.type} by ${e.community.name}, ${formatDateTime(e.starts_at)} IST`).slice(0, 160);
  const tabs: [string, string][] = [['about', 'About'], ['details', 'Details']];
  if (e.schedule?.length) tabs.push(['schedule', 'Schedule']);
  if (e.faqs?.length) tabs.push(['faqs', 'FAQs']);
  tabs.push(['venue', 'Venue']);

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-5 px-3 py-4 pb-60 sm:px-4 md:pb-44 lg:pb-12">
      <Helmet>
        <title>{`${e.title} | MyCollegeGenie`}</title>
        <meta name="description" content={summary} />
        <meta property="og:title" content={e.title} />
        <meta property="og:description" content={summary} />
        {e.poster_url && <meta property="og:image" content={e.poster_url} />}
        {(!live || sample) && <meta name="robots" content="noindex" />}
        {/* "<" escaped so user text cannot close the script tag */}
        {actions && <script type="application/ld+json">{JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>}
      </Helmet>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[13px] text-ink-muted">
        <Link to="/events" className="shrink-0 hover:text-ink hover:underline">Events</Link>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
        <Link to={`/events?type=${encodeURIComponent(e.type)}`} className="shrink-0 hover:text-ink hover:underline">{e.type}</Link>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
        <span aria-current="page" className="truncate font-semibold text-ink">{e.title}</span>
      </nav>

      {sample && (
        <p role="note" className="rounded-card border border-dashed border-line p-4 text-[15px] text-ink">
          <span className="font-semibold">Sample event.</span> This shows how an event will look on MyCollegeGenie. It is not real and you can't register for it.{' '}
          <Link to="/events/new" className="font-semibold underline underline-offset-2">Submit your event</Link>
        </p>
      )}
      {!live && (
        <p role="status" className="rounded-sm border border-line bg-surface p-3 text-[15px] font-semibold text-ink">
          {e.status === 'pending' ? 'Waiting for approval. Only you and the organiser’s moderators can see this event.' : `Not approved${e.reject_reason ? `: ${e.reject_reason}` : '.'}`}
        </p>
      )}

      <section aria-label="Event summary" className="overflow-hidden rounded-lg bg-surface shadow-card lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-brand-gradient lg:aspect-auto lg:min-h-[400px]">
          {e.poster_url ? (<>
            {/* blurred copy fills the frame so a poster of any shape fits uncropped */}
            <img src={e.poster_url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
            <img src={e.poster_url} alt={`Poster for ${e.title}`} className="relative h-full max-h-[520px] w-full object-contain" />
          </>) : <p className="p-6 text-center text-[28px] font-extrabold leading-tight text-white" aria-hidden>{e.title}</p>}
        </div>

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex items-start gap-2">
            <div className="flex flex-1 flex-wrap gap-2">
              <span className="rounded-full bg-brand-soft px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-brand">{e.type}</span>
              <span className="rounded-full border border-line px-3 py-1 text-[12px] font-semibold text-ink-muted">{e.mode}</span>
            </div>
            <button type="button" onClick={() => void share()} aria-label="Share this event" className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
              <Share2 className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="space-y-1">
            <h1 className="break-words text-[24px] font-bold leading-tight text-ink sm:text-[28px]">{e.title}</h1>
            <p className="text-[14px] text-ink-muted">Hosted by <span className="font-semibold text-ink">{e.community.name}</span></p>
          </div>
          <ul className="space-y-3">
            <Fact icon={<CalendarDays className="h-5 w-5" />}>{dateRange(e.starts_at, e.ends_at)}</Fact>
            <Fact icon={e.mode === 'Online' ? <Globe className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}>
              {e.mode === 'Online' ? 'Online event' : e.venue || e.community.name}
              {venue && <> · <a href="#venue" className="font-semibold text-brand hover:underline">View map</a></>}
            </Fact>
            <Fact icon={<Users className="h-5 w-5" />}>{eligibility}{team ? ` · ${team}` : ''}</Fact>
          </ul>
          <div className="mt-auto space-y-3 border-t border-line pt-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[12px] text-ink-muted">Entry</p>
                <p className={`text-[26px] font-bold leading-none ${e.entry_fee > 0 ? 'text-ink' : 'text-success'}`}>{feeLabel(e.entry_fee)}</p>
              </div>
              <p className="text-right text-[13px] text-ink-muted" aria-live="polite">{`${e.interested_count} interested · ${e.going_count} going`}</p>
            </div>
            {actions && <div className="hidden gap-2 lg:flex">{registerButton ?? going}{interested}</div>}
          </div>
        </div>
      </section>

      <nav aria-label="Event sections" className="scrollbar-hide sticky top-14 z-30 -mx-3 flex items-center overflow-x-auto border-b border-line bg-surface px-3 sm:mx-0 sm:rounded-card sm:border-0 sm:shadow-card">
        <p className="hidden max-w-xs shrink-0 truncate pr-3 text-[14px] font-bold text-ink lg:block">{e.title}</p>
        {tabs.map(([k, l]) => <a key={k} href={`#${k}`} className={navLink}>{l}</a>)}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-10">
          <section id="about" aria-label="About the event" className="scroll-mt-32 space-y-3">
            <H2>About the event</H2>
            <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{e.description || `${e.type} by ${e.community.name}. More details coming soon.`}</p>
            {e.connections.length > 0 && (
              <div className="flex items-center gap-2">
                <ul className="flex -space-x-2" aria-label="Your connections who are going or interested">
                  {e.connections.map((c) => (
                    <li key={c.username}><Link to={`/u/${c.username}`} aria-label={c.displayName || c.username} className="block rounded-full ring-2 ring-surface"><Avatar src={c.photoUrl} name={c.displayName || c.username} size="sm" /></Link></li>
                  ))}
                </ul>
                <p className="text-[13px] text-ink-muted">People you know are interested</p>
              </div>
            )}
          </section>

          <section id="details" aria-label="Event details" className="scroll-mt-32 space-y-3">
            <H2>Event details</H2>
            <dl className="grid gap-x-6 gap-y-4 rounded-lg bg-surface p-5 shadow-card sm:grid-cols-2">
              {facts.filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><dt className="text-[13px] text-ink-muted">{k}</dt><dd className="break-words text-[15px] font-semibold text-ink">{v}</dd></div>
              ))}
            </dl>
          </section>

          <Text title="Rounds" body={e.rounds} />
          <Text title="Rules" body={e.rules} />
          {!!e.schedule?.length && (
            <section id="schedule" aria-label="Schedule" className="scroll-mt-32 space-y-3">
              <H2>Schedule</H2>
              <ol className="divide-y divide-line rounded-lg bg-surface shadow-card">
                {e.schedule.map((s, i) => <li key={i} className="flex gap-4 p-4 text-[15px] text-ink">{s.time && <span className="w-28 shrink-0 font-semibold text-brand">{s.time}</span>}<span className="min-w-0 break-words">{s.label}</span></li>)}
              </ol>
            </section>
          )}
          {!!e.faqs?.length && (
            <section id="faqs" aria-label="FAQs" className="scroll-mt-32 space-y-3">
              <H2>FAQs</H2>
              <div className="space-y-2">
                {e.faqs.map((f, i) => (
                  <details key={i} className="rounded-card bg-surface p-4 shadow-card">
                    <summary className="min-h-6 cursor-pointer text-[15px] font-semibold text-ink">{f.q}</summary>
                    <p className="mt-2 whitespace-pre-line break-words text-[15px] text-ink">{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section id="venue" aria-label="Venue and location" className="scroll-mt-32 space-y-3">
            <H2>Venue &amp; location</H2>
            <p className="text-[15px] font-semibold text-ink">{e.mode === 'Online' ? 'Online event: the organiser shares the link.' : e.venue || 'Venue to be announced'}</p>
            {venue && (
              <div className="relative overflow-hidden rounded-lg border border-line bg-canvas">
                <iframe title={`Map of ${venue}`} src={mapEmbedUrl(venue)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-72 w-full border-0" />
                <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-card bg-surface p-3 shadow-float">
                  <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand sm:flex" aria-hidden><MapPin className="h-5 w-5" /></span>
                  <p className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink">{venue}</p>
                  <a href={mapsUrl(venue)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm bg-brand px-3 text-[14px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand">
                    <Navigation className="h-4 w-4" aria-hidden /> Get directions<span className="sr-only"> (opens Google Maps)</span>
                  </a>
                </div>
              </div>
            )}
          </section>

          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <Button variant="ghost" onClick={() => void share()}><Share2 className="h-5 w-5" aria-hidden /> Share</Button>
            {canEdit && <Link to={`/events/${e.id}/edit`} className={outline}><Pencil className="h-5 w-5" aria-hidden /> Edit</Link>}
            {e.can_manage && <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 className="h-5 w-5" aria-hidden /> Delete</Button>}
            {!e.can_manage && !sample && <Button variant="ghost" onClick={() => (user ? setReporting(true) : toLogin())}><Flag className="h-5 w-5" aria-hidden /> Report an issue</Button>}
          </div>
        </div>

        <aside aria-label="Registration and organiser" className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <div className={`${panel} space-y-4`}>
            <h2 className="text-[18px] font-bold text-ink">Registration</h2>
            <div className="flex items-center justify-between gap-3 rounded-card border border-line p-4">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-ink">{e.entry_fee > 0 ? 'Entry pass' : 'Free entry'}</p>
                <p className="text-[13px] text-ink-muted">{closed ? 'Registration closed' : e.register_by ? `Register by ${formatDateTime(e.register_by)}` : 'Open till the event'}</p>
              </div>
              <p className={`shrink-0 text-[17px] font-bold ${e.entry_fee > 0 ? 'text-ink' : 'text-success'}`}>{feeLabel(e.entry_fee)}</p>
            </div>
            {actions && (
              <div className="hidden space-y-2 lg:block">
                {registerButton && <div className="flex">{registerButton}</div>}
                <div className="flex gap-2">{going}{interested}</div>
              </div>
            )}
            {actions && (
              <div className="flex flex-wrap gap-2">
                {/* a plain link sends no login, so the server only serves .ics for publicly listed (official) pages */}
                {!unverified && <a href={icsUrl(e.id)} className={`${outline} flex-1 text-[14px]`}><CalendarPlus className="h-4 w-4" aria-hidden /> Add to calendar</a>}
                <a href={e.google_calendar_url} target="_blank" rel="noopener noreferrer" className={`${outline} flex-1 text-[14px]`}>Google Calendar</a>
              </div>
            )}
          </div>

          <div className={`${panel} space-y-3`}>
            <p className="text-[12px] font-bold uppercase tracking-wider text-ink-muted">Organised by</p>
            <div className="flex items-center gap-3">
              <Avatar src={e.community.logo_url} name={e.community.name} size="lg" />
              <div className="min-w-0 flex-1">
                {e.source_url
                  // outside-MCG event: the organiser has no MCG page, so link to their official site instead
                  ? <a href={e.source_url} target="_blank" rel="noopener noreferrer nofollow" className="block break-words text-[17px] font-bold text-ink hover:underline">{e.community.name} ↗</a>
                  : sample ? <p className="break-words text-[17px] font-bold text-ink">{e.community.name}</p>
                    : <Link to={`/c/${e.community.slug}`} className="block break-words text-[17px] font-bold text-ink hover:underline">{e.community.name}</Link>}
                <p className="text-[13px] text-ink-muted">
                  {e.source_url ? 'Added by a student · Checked by MCG' : [e.community.college_short, e.community.status === 'official' ? 'Official' : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              {!e.source_url && jb && jb.action && jb.action !== 'leave' && <Button onClick={() => void joinOrganiser()}>{jb.label}</Button>}
            </div>
            {!e.source_url && !sample && (
              <Link to={`/c/${e.community.slug}`} className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
                View organiser page <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
          </div>
        </aside>
      </div>

      {actions && createPortal(
        <div className="fixed inset-x-0 bottom-16 z-40 border-t border-line bg-surface p-3 md:bottom-0 lg:hidden">
          <div className="mx-auto flex max-w-3xl flex-wrap gap-2">
            {registerButton && <div className="flex w-full">{registerButton}</div>}
            {going}
            {interested}
          </div>
        </div>, document.body)}

      {register && (
        <Sheet open={leaving} onClose={() => setLeaving(false)} title="Leaving MCG">
          <div className="space-y-4 p-4">
            <p className="text-[15px] text-ink">You're leaving MCG. This page is not verified — never pay before checking with the society.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setLeaving(false)}>Cancel</Button>
              <a href={register} target="_blank" rel="noopener noreferrer nofollow" onClick={() => setLeaving(false)} className={solid.replace('flex-1', '')}>Continue<span className="sr-only"> (opens in a new tab)</span></a>
            </div>
          </div>
        </Sheet>
      )}
      {reporting && <Fragment key={e.id}><ReportSheet open onClose={() => setReporting(false)} itemType="event" itemId={e.id} title="Report this event" /></Fragment>}
      <ConfirmationModal
        isOpen={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={() => { setConfirmDelete(false); void remove(); }}
        title="Delete this event?" message="It will be removed for good, along with its Interested and Going list." confirmText="Delete" type="danger"
      />
    </div>
  );
}
