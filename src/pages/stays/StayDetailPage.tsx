import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import {
  AirVent, ArrowLeft, BatteryCharging, BedDouble, CalendarDays, Cctv, Check, Flag, Grid2x2, Heart, MessageCircle, Pencil, Phone,
  Share, ShieldCheck, ShowerHead, Sparkles, Star, Users, Utensils, Wallet, WashingMachine, Wifi, type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { badgeLabel, cheapestRoom, formatRent, GENDER_LABEL, LISTER_LABEL, ratingText, SHARING_LABEL, TYPE_LABEL, type Stay } from '../../lib/stays';
import { toggleSaved, useSavedStays } from '../../lib/savedStays';
import { isSample, sampleReviews, sampleStay } from '../../lib/sampleStays';
import { StayReviews } from '../../components/stays/StayReviews';
import { StaysService } from '../../services/staysService';
import { PriceInsight } from '../../components/stays/PriceInsight';
import { RentReportSheet } from '../../components/stays/RentReportSheet';
import { StayAreaMap } from '../../components/stays/StaysMap';
import { ReportSheet } from '../../components/communities/ReportSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { MessageButton } from '../../components/inbox/MessageButton';
import { UserLink } from '../../components/profile/UserLink';

const AMENITY_ICON: Record<string, LucideIcon> = {
  AC: AirVent, 'Wi-Fi': Wifi, Meals: Utensils, Laundry: WashingMachine, 'Power backup': BatteryCharging, CCTV: Cctv, Warden: ShieldCheck, 'Attached washroom': ShowerHead,
};
const SAFETY = ['cctv', 'warden'];
const humanize = (k: string) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const ruleValue = (v: unknown) => (v === true ? 'Yes' : v === false ? 'No' : String(v));
const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const textBtn = 'inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-[14px] font-semibold text-ink underline underline-offset-2 hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand';
const outline = 'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-sm border border-ink px-4 text-[15px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand';
const iconBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand';
const savedHeart = { fill: 'var(--color-brand)', color: 'var(--color-brand)' };

function Block({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b border-line py-8 last:border-0">
      {title && <h2 className="text-[22px] font-semibold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

function Row({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <li className="flex gap-5">
      <Icon className="mt-0.5 h-6 w-6 shrink-0 text-ink" strokeWidth={1.5} aria-hidden />
      <div><p className="text-[15px] font-semibold text-ink">{title}</p><p className="text-[14px] text-ink-muted">{body}</p></div>
    </li>
  );
}

/** Full-screen list of every photo, like Airbnb's "Show all photos". */
function AllPhotos({ photos, title, onClose }: { photos: string[]; title: string; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="All photos" className="fixed inset-0 z-[95] overflow-y-auto bg-canvas">
      <div className="sticky top-0 bg-canvas px-4 py-2">
        <button type="button" onClick={onClose} autoFocus aria-label="Close photos" className={iconBtn}><ArrowLeft className="h-5 w-5 text-ink" aria-hidden /></button>
      </div>
      <ul className="mx-auto grid max-w-3xl grid-cols-2 gap-2 px-4 pb-10">
        {photos.map((p, n) => (
          <li key={p} className={n % 3 === 0 ? 'col-span-2' : ''}>
            <img src={p} alt={`${title}, photo ${n + 1} of ${photos.length}`} loading={n > 2 ? 'lazy' : undefined} className="h-full w-full rounded-sm object-cover" />
          </li>
        ))}
      </ul>
    </div>,
    document.body,
  );
}

function Gallery({ photos, title, onAll }: { photos: string[]; title: string; onAll: () => void }) {
  const [i, setI] = useState(0);
  const count = photos.length >= 5 ? 5 : photos.length >= 3 ? 3 : 1;
  const cols = count === 5 ? 'grid-cols-4 grid-rows-2' : count === 3 ? 'grid-cols-3 grid-rows-2' : 'grid-cols-1';
  return (
    <>
      {/* wide screens: one large photo with up to four beside it */}
      <div className="relative hidden md:block">
        <ul className={`grid h-[440px] gap-2 overflow-hidden rounded-[16px] ${cols}`} aria-label="Photos">
          {photos.slice(0, count).map((p, n) => (
            <li key={p} className={`min-h-0 bg-surface ${n === 0 && count > 1 ? 'col-span-2 row-span-2' : ''}`}>
              <button type="button" onClick={onAll} className="block h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand">
                <img src={p} alt={`${title}, photo ${n + 1} of ${photos.length}`} className="h-full w-full object-cover transition hover:brightness-90" />
              </button>
            </li>
          ))}
        </ul>
        {photos.length > 1 && (
          <button type="button" onClick={onAll} className="absolute bottom-5 right-5 inline-flex min-h-9 items-center gap-2 rounded-sm border px-4 text-[14px] font-semibold shadow-card focus-visible:outline-2 focus-visible:outline-brand" style={{ background: '#fff', color: '#222', borderColor: '#222' }}>
            <Grid2x2 className="h-4 w-4" aria-hidden /> Show all photos
          </button>
        )}
      </div>
      <div className="relative -mx-4 md:hidden">
        <ul className="scrollbar-hide flex snap-x snap-mandatory overflow-x-auto" aria-label="Photos" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {photos.map((p, n) => (
            <li key={p} className="aspect-[4/3] w-full shrink-0 snap-center bg-surface">
              <button type="button" onClick={onAll} className="block h-full w-full"><img src={p} alt={`${title}, photo ${n + 1} of ${photos.length}`} loading={n === 0 ? 'eager' : 'lazy'} className="h-full w-full object-cover" /></button>
            </li>
          ))}
        </ul>
        {photos.length > 1 && <span className="absolute bottom-3 right-3 rounded-sm px-2.5 py-1 text-[12px] font-semibold" style={{ background: 'rgba(0,0,0,.65)', color: '#fff' }} aria-hidden>{i + 1} / {photos.length}</span>}
      </div>
    </>
  );
}

export function StayDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sheet, setSheet] = useState<'report' | 'rent' | 'photos' | null>(null);
  const saved = useSavedStays().includes(id);

  // Logged-in state decides whether phone comes back, so it is part of the key.
  const sample = isSample(id);
  const q = useQuery({ queryKey: ['stay', id, user?.id ?? 'anon'], queryFn: () => StaysService.get(id), retry: false, enabled: !sample });
  const stay: Stay | undefined = sample ? sampleStay(id) ?? undefined : q.data;

  const toLogin = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
  const needLogin = (fn: () => void) => () => (user ? fn() : toLogin());

  if (!sample && q.isLoading) return <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-[440px] w-full rounded-[16px]" /></div>;
  if (q.isError && (q.error as { status?: number }).status !== 404) {
    return <EmptyState title="Could not load this place" body="Check your connection and try again." action={<Button onClick={() => void q.refetch()}>Try again</Button>} />;
  }
  if (q.isError || !stay) {
    return <EmptyState title="This place isn't available" body="It may have been removed or is waiting for approval." action={<Link to="/stays" className="font-semibold text-brand hover:underline">Browse stays</Link>} />;
  }

  const room = cheapestRoom(stay.rooms);
  const mate = stay.type === 'roommate';
  const habits = mate && Array.isArray(stay.rules.habits) ? (stay.rules.habits as string[]) : [];
  const label = badgeLabel(stay.badge);
  const place = stay.collegeName || stay.area;
  const isMine = !!user && user.id === stay.listerId;
  const listerName = stay.lister?.displayName || 'A student';
  const listerType = stay.lister?.listerType ?? stay.listerType;
  const subtitle = `${mate ? 'Shared room' : TYPE_LABEL[stay.type]}${place ? ` near ${place}` : ''}`;
  const facts = [mate ? `Looking for: ${GENDER_LABEL[stay.genderFor]}` : GENDER_LABEL[stay.genderFor], stay.rooms.length > 1 && `${stay.rooms.length} sharing options`, stay.meals && 'Meals included'].filter(Boolean).join(' · ');
  const safety = stay.amenities.filter((a) => SAFETY.some((s) => a.toLowerCase().includes(s)));
  const rules = Object.entries(stay.rules).filter(([k, v]) => k !== 'habits' && v !== '' && v != null);

  const share = async () => {
    const url = `${window.location.origin}/stays/${stay.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: stay.title, url }); } catch { /* user cancelled */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { /* clipboard blocked */ }
  };
  const save = () => { toggleSaved(stay.id); toast.success(saved ? 'Removed from saved' : 'Saved. Find it under Saved on Stays.'); };

  const digits = stay.phone.replace(/\D/g, '').slice(-10);
  const primary = sample
    ? <Button size="lg" className="w-full" disabled>Sample listing, can't be contacted</Button>
    : isMine
    ? <Link to={`/stays/${stay.id}/edit`} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-sm bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-brand"><Pencil className="h-5 w-5" aria-hidden /> Edit listing</Link>
    : !user
      ? <Button size="lg" className="w-full" onClick={toLogin}>Log in to contact</Button>
      : <MessageButton variant="primary" target={{ listingType: 'stay', listingId: stay.id }} className="min-h-12 w-full" />;
  const phoneLinks = user && !isMine && stay.phone ? (
    <div className="flex gap-2">
      <a href={`tel:${stay.phone}`} className={outline}><Phone className="h-5 w-5" aria-hidden /> Call</a>
      <a href={`https://wa.me/91${digits}`} target="_blank" rel="noopener noreferrer" className={outline}><MessageCircle className="h-5 w-5" aria-hidden /> WhatsApp</a>
    </div>
  ) : null;
  const price = (big: boolean) => room
    ? <><span className={`${big ? 'text-[22px]' : 'text-[16px]'} font-semibold text-ink`}>{formatRent(room.rent)}</span> <span className="text-[15px] text-ink">{mate ? 'your share / month' : 'month'}</span></>
    : <span className={`${big ? 'text-[22px]' : 'text-[16px]'} font-semibold text-ink`}>Ask for rent</span>;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-40 pt-4 md:px-6 md:pb-12 md:pt-6">
      <Helmet><title>{`${stay.title} | MyCollegeGenie`}</title>{sample && <meta name="robots" content="noindex" />}</Helmet>
      {sample && (
        <p role="note" className="mb-4 rounded-card border border-dashed border-line p-4 text-[15px] text-ink"><span className="font-semibold">Sample listing.</span> This is an example of how a place will look on MyCollegeGenie. It is not a real place and can't be contacted. <Link to="/stays/new" className="font-semibold underline underline-offset-2">List your place</Link></p>
      )}
      {isMine && (stay.isHidden || !stay.isApproved) && (
        <p role="status" className="mb-4 rounded-card border border-line p-4 text-[15px] font-semibold text-ink">{stay.isHidden ? 'Hidden by moderators' : 'In review. Others will see it once it is approved.'}</p>
      )}

      <div className="flex items-center justify-between gap-2 pb-3 md:hidden">
        <Link to="/stays" className={textBtn}><ArrowLeft className="h-4 w-4" aria-hidden /> Stays</Link>
        <div className="flex">
          <button type="button" onClick={() => void share()} aria-label="Share" className={iconBtn}><Share className="h-5 w-5 text-ink" aria-hidden /></button>
          {!sample && <button type="button" onClick={save} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save'} className={iconBtn}><Heart className="h-5 w-5 text-ink" style={saved ? savedHeart : undefined} aria-hidden /></button>}
        </div>
      </div>

      <div className="mb-4 hidden items-end justify-between gap-4 md:flex">
        <h1 className="text-[26px] font-semibold leading-tight text-ink">{stay.title}</h1>
        <div className="flex shrink-0">
          <button type="button" onClick={() => void share()} className={textBtn}><Share className="h-4 w-4" aria-hidden /> Share</button>
          {!sample && <button type="button" onClick={save} aria-pressed={saved} className={textBtn}><Heart className="h-4 w-4" style={saved ? savedHeart : undefined} aria-hidden /> {saved ? 'Saved' : 'Save'}</button>}
        </div>
      </div>

      {stay.photos.length > 0 && <Gallery photos={stay.photos} title={stay.title} onAll={() => setSheet('photos')} />}
      {/* only one of the two h1s is displayed at a time */}
      <h1 className="pt-4 text-[24px] font-semibold leading-tight text-ink md:hidden">{stay.title}</h1>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-x-12 lg:pt-8 xl:gap-x-20">
        <div className="min-w-0">
          <Block>
            <div>
              <h2 className="text-[20px] font-semibold text-ink md:text-[22px]">{subtitle}</h2>
              <p className="text-[15px] text-ink">{facts}</p>
              {!mate && stay.reviewCount > 0 && <a href="#reviews" className="inline-flex items-center gap-1 text-[15px] font-semibold text-ink underline underline-offset-2"><Star className="h-4 w-4 fill-current" aria-hidden />{ratingText(stay.rating)} · {stay.reviewCount} {stay.reviewCount === 1 ? 'review' : 'reviews'}</a>}
            </div>
            {label && label !== 'Above average' && (
              <div className="flex items-center gap-4 rounded-card border border-line p-5">
                <Sparkles className="h-7 w-7 shrink-0 text-brand" aria-hidden />
                <div>
                  <p className="text-[17px] font-semibold text-ink">{label}</p>
                  <p className="text-[14px] text-ink-muted">Rent here is {stay.badge === 'great' ? 'below' : 'in line with'} what students nearby say they pay.</p>
                </div>
              </div>
            )}
          </Block>

          <Block>
            <div className="flex items-center gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-[18px] font-semibold text-canvas" aria-hidden>{listerName.charAt(0).toUpperCase()}</span>
              <div>
                <p className="text-[16px] font-semibold text-ink">Listed by <UserLink username={stay.listerUsername}>{listerName}</UserLink></p>
                <p className="text-[14px] text-ink-muted">{LISTER_LABEL[listerType]}{listerType === 'student' ? ' · knows the place first-hand' : listerType === 'broker' ? ' · may charge a fee' : ''}</p>
              </div>
            </div>
          </Block>

          <Block>
            <ul className="space-y-6">
              {stay.meals && <Row icon={Utensils} title="Meals included" body="Food is part of the rent." />}
              <Row icon={CalendarDays} title={stay.availableFrom ? `Available from ${fmtDate(stay.availableFrom)}` : 'Available now'} body="Message the lister to fix a visit." />
              <Row icon={Wallet} title={stay.deposit != null ? `Deposit ${formatRent(stay.deposit)}` : 'Deposit: ask the lister'} body="Get a receipt for anything you pay." />
              {safety.length > 0 && <Row icon={ShieldCheck} title="Safety" body={safety.join(' · ')} />}
            </ul>
          </Block>

          {stay.description && <Block><p className="whitespace-pre-line text-[16px] leading-relaxed text-ink">{stay.description}</p></Block>}

          {habits.length > 0 && (
            <Block title="About me">
              <ul className="flex flex-wrap gap-2">{habits.map((h) => <li key={h} className="rounded-full border border-line px-4 py-2 text-[14px] text-ink">{h}</li>)}</ul>
            </Block>
          )}

          <Block title={mate ? 'The room' : "Where you'll sleep"}>
            {stay.rooms.length === 0 ? <p className="text-[15px] text-ink-muted">Ask the lister for rent.</p> : (
              <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                {stay.rooms.map((r) => (
                  <li key={`${r.sharing}-${r.rent}`} className="space-y-3 rounded-card border border-line p-5">
                    {mate ? <Users className="h-7 w-7 text-ink" strokeWidth={1.5} aria-hidden /> : <BedDouble className="h-7 w-7 text-ink" strokeWidth={1.5} aria-hidden />}
                    <div>
                      <p className="text-[16px] font-semibold text-ink">{SHARING_LABEL[r.sharing]} sharing</p>
                      <p className="text-[14px] text-ink-muted">{r.ac ? 'AC' : 'Non-AC'}</p>
                    </div>
                    <p className="text-[15px] text-ink"><span className="font-semibold">{formatRent(r.rent)}</span> {mate ? 'your share' : 'month'}</p>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          {stay.amenities.length > 0 && (
            <Block title="What this place offers">
              <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {stay.amenities.map((a) => { const Icon = AMENITY_ICON[a] ?? Check; return <li key={a} className="flex items-center gap-4 text-[16px] text-ink"><Icon className="h-6 w-6 shrink-0" strokeWidth={1.5} aria-hidden />{a}</li>; })}
              </ul>
            </Block>
          )}

          {!mate && (
            <section id="reviews" className="scroll-mt-24 border-b border-line py-8">
              <StayReviews stay={stay} canWrite={!isMine && !sample} onLogin={toLogin} sampleData={sample ? sampleReviews(stay.id) : undefined} />
            </section>
          )}

          {!mate && (
            <Block title="Where you'll be">
              <p className="text-[15px] text-ink">{[stay.area, stay.collegeName && `near ${stay.collegeName}`].filter(Boolean).join(', ')}</p>
              <StayAreaMap stay={stay} />
              <p className="text-[14px] text-ink-muted">The lister shares the exact address once you get in touch.</p>
            </Block>
          )}

          <Block title="Things to know">
            <div className="grid gap-8 sm:grid-cols-3">
              <div className="space-y-2">
                <h3 className="text-[16px] font-semibold text-ink">House rules</h3>
                {rules.length ? <ul className="space-y-1 text-[15px] text-ink">{rules.map(([k, v]) => <li key={k}>{humanize(k)}: {ruleValue(v)}</li>)}</ul> : <p className="text-[15px] text-ink-muted">Ask the lister.</p>}
              </div>
              <div className="space-y-2">
                <h3 className="text-[16px] font-semibold text-ink">Safety</h3>
                <ul className="space-y-1 text-[15px] text-ink">
                  {safety.map((s) => <li key={s}>{s}</li>)}
                  <li>Visit before you pay anything</li>
                  {mate && <li>Meet in a public place first</li>}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-[16px] font-semibold text-ink">Paying</h3>
                <ul className="space-y-1 text-[15px] text-ink">
                  <li>Deposit: {stay.deposit != null ? formatRent(stay.deposit) : 'ask the lister'}</li>
                  <li>MyCollegeGenie never takes payments</li>
                </ul>
              </div>
            </div>
            {!isMine && !sample && <button type="button" onClick={needLogin(() => setSheet('report'))} className={`${textBtn} -ml-2`}><Flag className="h-4 w-4" aria-hidden /> {mate ? 'Report this post' : 'Report this listing'}</button>}
          </Block>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start lg:pt-8">
          <div className="space-y-4 rounded-card border border-line bg-surface p-6 shadow-float">
            <div>
              <p>{price(true)}</p>
              {room && <p className="text-[14px] text-ink-muted">{SHARING_LABEL[room.sharing]} sharing{stay.rooms.length > 1 ? ', cheapest option' : ''}</p>}
            </div>
            <dl className="grid grid-cols-2 overflow-hidden rounded-sm border border-line">
              <div className="border-r border-line p-3"><dt className="text-[11px] font-bold uppercase text-ink">Deposit</dt><dd className="text-[14px] text-ink">{stay.deposit != null ? formatRent(stay.deposit) : 'Ask'}</dd></div>
              <div className="p-3"><dt className="text-[11px] font-bold uppercase text-ink">Move in</dt><dd className="text-[14px] text-ink">{stay.availableFrom ? fmtDate(stay.availableFrom) : 'Now'}</dd></div>
              <div className="col-span-2 border-t border-line p-3"><dt className="text-[11px] font-bold uppercase text-ink">For</dt><dd className="text-[14px] text-ink">{GENDER_LABEL[stay.genderFor]}{stay.meals ? ' · meals included' : ''}</dd></div>
            </dl>
            <div className="hidden md:block">{primary}</div>
            {phoneLinks}
            <p className="text-center text-[13px] text-ink-muted">Never pay before you visit.</p>
          </div>

          {room && !mate && <PriceInsight insight={stay.insight} placeName={place} sharing={room.sharing} onAdd={needLogin(() => setSheet('rent'))} />}

          {!mate && !isMine && (
            <div className="flex items-center gap-4 rounded-card border border-line p-5">
              <Users className="h-6 w-6 shrink-0 text-ink" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="text-[15px] font-semibold text-ink">Already staying here?</p>
                <Link to={`/stays/new?type=roommate&area=${encodeURIComponent(stay.area)}`} className="text-[14px] font-semibold text-ink underline underline-offset-2">Find a roommate to split the rent</Link>
              </div>
            </div>
          )}
        </aside>
      </div>

      {createPortal(
        <div className="fixed inset-x-0 bottom-16 z-50 flex items-center justify-between gap-4 border-t border-line bg-surface px-4 py-3 md:hidden">
          <div className="min-w-0">
            <p className="truncate">{price(false)}</p>
            {room && <p className="truncate text-[13px] text-ink-muted">{SHARING_LABEL[room.sharing]} sharing</p>}
          </div>
          <div className="w-40 shrink-0">{primary}</div>
        </div>, document.body)}

      {sheet === 'photos' && <AllPhotos photos={stay.photos} title={stay.title} onClose={() => setSheet(null)} />}
      {sheet === 'report' && <Fragment key={stay.id}><ReportSheet open onClose={() => setSheet(null)} itemType="stay" itemId={stay.id} title={mate ? 'Report this post' : 'Report this place'} /></Fragment>}
      {sheet === 'rent' && room && (
        <RentReportSheet
          onClose={() => setSheet(null)}
          initial={{ college: stay.collegeId ? { id: stay.collegeId, name: stay.collegeName } : undefined, area: stay.collegeId ? '' : stay.area, type: stay.type === 'roommate' ? 'pg' : stay.type, sharing: room.sharing }}
        />
      )}
    </div>
  );
}
