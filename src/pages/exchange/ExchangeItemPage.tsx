import { Fragment, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, Flag, Heart, MessageCircle, Package, Pencil, Phone, Share2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { agoText, CONDITION_LABEL, formatPrice, priceLabel, typeLabel, type Listing } from '../../lib/exchange';
import { timeAgo } from '../../lib/feed';
import { ExchangeService } from '../../services/exchangeService';
import { ProfileService } from '../../services/profileService';
import { ItemCard } from '../../components/exchange/ItemCard';
import { AllPhotos, Gallery } from '../../components/ui/PhotoGallery';
import { toggleSavedItem, useSavedItems } from '../../lib/savedStays';
import { isSampleItem, sampleItem } from '../../lib/sampleExchange';
import { VerifiedBadge } from '../../components/VerifiedBadge';
import { InboxService } from '../../services/inboxService';
import { ReportSheet } from '../../components/communities/ReportSheet';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import { MessageButton } from '../../components/inbox/MessageButton';
import { UserLink } from '../../components/profile/UserLink';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';

const QUICK = ['Is this available?', 'Lowest price?'];
const humanize = (k: string) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const detailValue = (v: unknown) => (v === true ? 'Yes' : v === false ? 'No' : String(v));
const card = 'space-y-3 md:rounded-card md:border md:border-line md:bg-surface md:p-5 md:shadow-card';
const bar = 'inline-flex min-h-11 items-center gap-2 rounded-sm px-3 text-[14px] font-semibold text-ink underline-offset-2 hover:bg-surface hover:underline focus-visible:outline-2 focus-visible:outline-brand';
const SAFETY = ['Meet in a public spot on campus, like the canteen or library.', 'Check the item before you pay.', 'Never pay in advance or share OTPs.'];
const btn = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-sm border border-ink bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand';

export function ExchangeItemPage() {
  const { id = '' } = useParams();
  const { user, appUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [sheet, setSheet] = useState<'report' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [allPhotos, setAllPhotos] = useState(false);
  const closePhotos = useCallback(() => setAllPhotos(false), []);
  const savedIds = useSavedItems();

  // Logged-in state decides whether phone comes back, so it is part of the key.
  const key = ['exchange-item', id, user?.id ?? 'anon'];
  const sample = isSampleItem(id);
  const q = useQuery({ queryKey: key, queryFn: () => ExchangeService.get(id), retry: false, enabled: !sample });
  const item: Listing | undefined = sample ? sampleItem(id) ?? undefined : q.data;
  const sellerUsername = item?.sellerUsername ?? null;
  const others = useQuery({
    queryKey: ['exchange-seller-items', sellerUsername],
    queryFn: () => ProfileService.tab(sellerUsername!, 'listings'),
    enabled: !!sellerUsername, retry: false, staleTime: 60_000,
  });

  const toLogin = () => navigate('/login', { state: { from: { pathname: location.pathname + location.search } } });
  const needLogin = (fn: () => void) => () => (user ? fn() : toLogin());

  if (q.isLoading) return <div className="mx-auto max-w-5xl space-y-4 p-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="aspect-square w-full max-w-md" /></div>;
  if (q.isError && (q.error as { status?: number }).status !== 404) {
    return <EmptyState title="Could not load this item" body="Check your connection and try again." action={<Button onClick={() => void q.refetch()}>Try again</Button>} />;
  }
  if (q.isError || !item) {
    return <EmptyState title="This item isn't available" body="It may have been removed." action={<Link to="/exchange" className="font-semibold text-brand hover:underline">Browse Campus Exchange</Link>} />;
  }

  const sold = item.status === 'sold';
  const deleted = item.hiddenReason === 'owner';
  const isStaff = appUser?.role === 'admin' || appUser?.role === 'moderator';
  const otherItems = (others.data?.items ?? []).flatMap((i) => (i.kind === 'exchange' && i.item.id !== item.id ? [i.item] : [])).slice(0, 8);
  const dropped = item.lastPrice != null && item.lastPrice > item.price;
  const place = [item.college, item.area].filter(Boolean).join(' · ');
  const facts = Object.entries(item.details).filter(([, v]) => v !== '' && v != null);

  const share = async () => {
    const url = `${window.location.origin}/exchange/${item.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: item.title, url }); } catch { /* user cancelled */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast.success('Link copied!'); } catch { /* clipboard blocked */ }
  };

  // Quick reply: start (or reopen) the chat, send the text as the first message, open the chat.
  // Chat rules (blocked, pending, rate limits) come back as errors and are shown as-is.
  const quick = async (text: string) => {
    if (!user) { toLogin(); return; }
    setBusy(true);
    try {
      const c = await InboxService.start({ listingType: 'exchange', listingId: item.id });
      try { await InboxService.send(c.id, text); } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not send your message.'); }
      navigate(`/inbox/${encodeURIComponent(c.id)}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not start the chat. Try again.');
      setBusy(false);
    }
  };

  const setStatus = async (status: 'active' | 'reserved' | 'sold') => {
    setBusy(true);
    try {
      await ExchangeService.setStatus(item.id, status);
      qc.setQueryData<Listing>(key, { ...item, status });
      void qc.invalidateQueries({ queryKey: ['exchange'] });
      void qc.invalidateQueries({ queryKey: ['exchange-sections'] });
      void qc.invalidateQueries({ queryKey: ['my-exchange'] });
      toast.success(status === 'sold' ? 'Marked as sold' : status === 'reserved' ? 'Marked as reserved' : 'Listing is active again');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not update the listing.'); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await ExchangeService.remove(item.id);
      void qc.invalidateQueries({ queryKey: ['exchange'] });
      void qc.invalidateQueries({ queryKey: ['exchange-sections'] });
      void qc.invalidateQueries({ queryKey: ['my-exchange'] });
      toast.success('Listing removed');
      navigate('/exchange', { replace: true });
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not remove the listing.'); setBusy(false); }
  };

  const digits = item.phone.replace(/\D/g, '').slice(-10);
  const contact = deleted ? null : sample ? (
    <p className="col-span-2 rounded-sm border border-dashed border-line p-3 text-center text-[14px] text-ink-muted">Sample listing. It can't be contacted.</p>
  ) : item.isMine ? (
    <>
      <Link to={`/exchange/${item.id}/edit`} className={btn}><Pencil className="h-5 w-5" aria-hidden /> Edit</Link>
      {sold && <Button variant="secondary" loading={busy} onClick={() => void setStatus('active')}>Relist</Button>}
      {!sold && <Button variant="secondary" loading={busy} onClick={() => void setStatus(item.status === 'reserved' ? 'active' : 'reserved')}>{item.status === 'reserved' ? 'Mark available' : 'Mark reserved'}</Button>}
      {!sold && <Button variant="secondary" loading={busy} onClick={() => void setStatus('sold')}>Mark sold</Button>}
      <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete</Button>
    </>
  ) : sold ? (
    <p className="col-span-2 text-center text-[15px] font-semibold text-ink-muted">This item has been sold</p>
  ) : !user ? (
    <Button className="col-span-2" onClick={toLogin}>Log in to message</Button>
  ) : (
    <>
      <MessageButton target={{ listingType: 'exchange', listingId: item.id }} className="col-span-2" />
      {item.phone && <>
        <a href={`tel:${item.phone}`} className={btn}><Phone className="h-5 w-5" aria-hidden /> Call</a>
        <a href={`https://wa.me/91${digits}`} target="_blank" rel="noopener noreferrer" className={btn}><MessageCircle className="h-5 w-5" aria-hidden /> WhatsApp</a>
      </>}
    </>
  );

  const quickReplies = !item.isMine && !sold && !deleted && !sample && (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Quick replies">
      {QUICK.map((t) => (
        <button key={t} type="button" disabled={busy} onClick={() => void quick(t)} className="min-h-11 shrink-0 whitespace-nowrap rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50">{t}</button>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-4 pb-40 sm:px-6 md:pb-10">
      <Helmet><title>{`${item.title} | MyCollegeGenie`}</title>{sample && <meta name="robots" content="noindex" />}</Helmet>
      {sample && <p role="note" className="rounded-card border border-dashed border-line p-4 text-[15px] text-ink"><span className="font-semibold">Sample listing.</span> This shows how an item will look on Campus Exchange. It is not a real item and can't be contacted. <Link to="/exchange/sell" className="font-semibold underline underline-offset-2">List your item</Link></p>}
      {sold && <p role="status" className="rounded-sm border border-line bg-surface p-3 text-[15px] font-semibold text-ink">Sold. This item is no longer available.</p>}
      {deleted && <p role="status" className="rounded-sm border border-line bg-surface p-3 text-[15px] font-semibold text-ink">You deleted this listing.</p>}
      {item.isHidden && !deleted && (item.isMine || isStaff) && <p role="status" className="rounded-sm border border-line bg-surface p-3 text-[15px] font-semibold text-ink">Hidden by moderators</p>}
      <div className="flex items-center justify-between gap-2">
        <Link to="/exchange" className={bar}><ArrowLeft className="h-4 w-4" aria-hidden /> Exchange</Link>
        <div className="flex gap-1">
          <button type="button" onClick={() => void share()} className={bar}><Share2 className="h-4 w-4" aria-hidden /> Share</button>
          {!sample && <button type="button" onClick={() => toggleSavedItem(item.id)} aria-pressed={savedIds.includes(item.id)} className={bar}>
            <Heart className="h-4 w-4" aria-hidden style={savedIds.includes(item.id) ? { fill: 'var(--color-brand)', color: 'var(--color-brand)' } : undefined} /> {savedIds.includes(item.id) ? 'Saved' : 'Save'}
          </button>}
        </div>
      </div>
      {item.photos.length
        ? <div className={item.photos.length < 3 ? "mx-auto max-w-3xl" : undefined}><Gallery photos={item.photos} title={item.title} onAll={() => setAllPhotos(true)} /></div>
        : <div className="flex aspect-[4/3] w-full items-center justify-center rounded-[16px] bg-surface text-ink-muted md:aspect-[3/1]"><Package className="h-16 w-16" aria-hidden /></div>}
      {allPhotos && <AllPhotos photos={item.photos} title={item.title} onClose={closePhotos} />}
      <header className="space-y-1">
        <p className="text-[13px] text-ink-muted">{item.category} · {typeLabel(item.type)}</p>
        <h1 className="text-[26px] font-semibold leading-tight text-ink">{item.title}</h1>
        <p className="text-[13px] text-ink-muted">{[place, timeAgo(item.createdAt) && `Posted ${agoText(timeAgo(item.createdAt))}`].filter(Boolean).join(' · ')}</p>
        <p className="flex flex-wrap items-baseline gap-x-2 pt-2 md:hidden">
          <span className="text-[26px] font-bold leading-tight text-ink">{priceLabel(item)}</span>
          {dropped && <span className="text-[15px] text-ink-muted line-through">{formatPrice(item.lastPrice as number)}</span>}
          {item.condition && <span className="text-[14px] text-ink-muted">· {CONDITION_LABEL[item.condition] ?? item.condition}</span>}
        </p>
      </header>

      <div className="grid gap-10 md:grid-cols-[1fr_360px]">
        <div className="min-w-0 divide-y divide-line [&>*]:py-6 [&>*:first-child]:pt-0">
          {item.description && (
            <section aria-labelledby="desc-h" className="space-y-2">
              <h2 id="desc-h" className="text-[20px] font-semibold text-ink">About this item</h2>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{item.description}</p>
            </section>
          )}

          {(

            <section aria-label="Details" className="space-y-2">
              <h2 className="text-[20px] font-semibold text-ink">Details</h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[15px]">
                {([
                  ['Category', item.category], ['Condition', item.condition ? CONDITION_LABEL[item.condition] ?? item.condition : ''],
                  ['Wants in exchange', item.type === 'Exchange' ? item.exchangeFor : ''],
                  ['Original price', item.originalPrice != null ? formatPrice(item.originalPrice) : ''],
                  ...facts.map(([k, v]) => [humanize(k), detailValue(v)]),
                ] as [string, string][]).filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}><dt className="text-[13px] text-ink-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
                ))}
              </dl>
            </section>
          )}

          {otherItems.length > 0 && (
            <section aria-label={`Other items from ${item.sellerName || 'this seller'}`} className="space-y-2">
              <h2 className="text-[20px] font-semibold text-ink">More from {item.sellerName || 'this seller'}</h2>
              <ul className="scrollbar-hide flex gap-3 overflow-x-auto">
                {otherItems.map((o) => <li key={o.id} className="w-44 shrink-0 md:w-52"><ItemCard item={o} /></li>)}
              </ul>
            </section>
          )}

          <section aria-labelledby="seller-h" className="flex items-center gap-4">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink text-[20px] font-semibold text-canvas" aria-hidden>
              {item.sellerAvatar ? <img src={item.sellerAvatar} alt="" className="h-full w-full object-cover" /> : (item.sellerName || 'S').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h2 id="seller-h" className="text-[17px] font-semibold text-ink">Sold by <UserLink username={item.sellerUsername}>{item.sellerName || 'a student'}</UserLink>{item.sellerVerified && <VerifiedBadge size="sm" showLabel={false} className="ml-1 align-middle" />}</h2>
              {(item.sellerCollege || item.college) && <p className="text-[14px] text-ink-muted">{item.sellerCollege || item.college}</p>}
            </div>
          </section>

          <section aria-labelledby="safety-h" className="space-y-3">
            <h2 id="safety-h" className="flex items-center gap-2 text-[20px] font-semibold text-ink"><ShieldCheck className="h-5 w-5" aria-hidden /> Stay safe</h2>
            <ul className="list-disc space-y-1 pl-5 text-[15px] text-ink">{SAFETY.map((t) => <li key={t}>{t}</li>)}</ul>
          </section>
        </div>

        <aside className="space-y-4 md:sticky md:top-24 md:self-start">
          <div className={card}>
            <p className="hidden text-[28px] font-bold leading-none text-ink md:block">
              {priceLabel(item)}
              {dropped && <span className="ml-2 text-[15px] font-normal text-ink-muted line-through">{formatPrice(item.lastPrice as number)}</span>}
            </p>
            <div className="hidden flex-wrap gap-2 md:flex">
              {item.condition && <Badge>{CONDITION_LABEL[item.condition] ?? item.condition}</Badge>}
              {dropped && <Badge tone="success">Price drop</Badge>}
              {item.status === 'reserved' && <Badge>Reserved</Badge>}
            </div>
            <div className="hidden grid-cols-2 gap-2 md:grid">{contact}</div>
            {quickReplies && <div className="hidden md:block">{quickReplies}</div>}
            {!item.isMine && !sample && <div className="border-t border-line pt-3"><Button variant="ghost" onClick={needLogin(() => setSheet('report'))}><Flag className="h-5 w-5" aria-hidden /> Report</Button></div>}
          </div>

        </aside>
      </div>

      {!deleted && createPortal(
        <div className="fixed inset-x-0 bottom-16 z-50 space-y-2 border-t border-line bg-surface p-3 md:hidden">
          {quickReplies && <div className="scrollbar-hide overflow-x-auto">{quickReplies}</div>}
          <div className="grid grid-cols-2 gap-2">{contact}</div>
        </div>, document.body)}

      {sheet === 'report' && <Fragment key={item.id}><ReportSheet open onClose={() => setSheet(null)} itemType="exchange" itemId={item.id} title="Report this item" /></Fragment>}
      <ConfirmationModal
        isOpen={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={() => { setConfirmDelete(false); void remove(); }}
        title="Delete this listing?" message="It will be removed for good. Marking it sold keeps it viewable instead." confirmText="Delete" type="danger"
      />
    </div>
  );
}
