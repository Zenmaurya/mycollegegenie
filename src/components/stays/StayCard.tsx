import { memo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, ChevronLeft, ChevronRight, Heart, Star, Users } from 'lucide-react';
import { badgeLabel, cheapestRoom, formatRent, GENDER_LABEL, LISTER_LABEL, ratingText, SHARING_LABEL, stayHeading, type Stay } from '../../lib/stays';
import { toggleSaved, useSavedStays } from '../../lib/savedStays';
import { isSample } from '../../lib/sampleStays';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const MAX_CARD_PHOTOS = 5;
const round = 'absolute top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full shadow-card focus-visible:flex focus-visible:outline-2 focus-visible:outline-brand group-hover:flex';
const light = { background: 'rgba(255,255,255,0.92)', color: '#222' };

// Airbnb-style card: swipeable photos with dots, a save heart, then quiet lines and the price.
export const StayCard = memo(function StayCard({ stay }: { stay: Stay }) {
  const saved = useSavedStays().includes(stay.id);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const photos = stay.photos.slice(0, MAX_CARD_PHOTOS);
  const room = cheapestRoom(stay.rooms);
  const price = badgeLabel(stay.badge);
  const isNew = !!stay.createdAt && Date.now() - new Date(stay.createdAt).getTime() < WEEK;
  const sample = isSample(stay.id);
  const tag = sample ? 'Sample' : price && price !== 'Above average' ? price : isNew ? 'New' : null;
  const mate = stay.type === 'roommate';
  const Icon = mate ? Users : BedDouble;
  const href = `/stays/${stay.id}`;
  const name = stayHeading(stay);
  const rated = stay.reviewCount > 0 && stay.rating != null;
  // with a rating in the corner, the lister type moves into the place line
  const where = [stay.collegeName ? `Near ${stay.collegeName}` : stay.area, rated && LISTER_LABEL[stay.listerType]].filter(Boolean).join(' · ');
  const who = [GENDER_LABEL[stay.genderFor], room && `${SHARING_LABEL[room.sharing]} sharing`].filter(Boolean).join(' · ');

  const go = (step: number) => {
    const el = strip.current;
    if (el) el.scrollTo({ left: el.clientWidth * Math.max(0, Math.min(photos.length - 1, index + step)), behavior: 'smooth' });
  };

  return (
    <div className="group">
      <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
        <Link to={href} tabIndex={-1} aria-hidden className="block h-full">
          {photos.length
            ? <div ref={strip} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
                className="scrollbar-hide flex h-full snap-x snap-mandatory overflow-x-auto">
                {photos.map((p, i) => <img key={p} src={p} alt="" loading={i ? 'lazy' : undefined} draggable={false} className="h-full w-full shrink-0 snap-center object-cover" />)}
              </div>
            : <span className="flex h-full w-full items-center justify-center text-ink-muted"><Icon className="h-12 w-12" aria-hidden /></span>}
        </Link>
        {tag && <span className="pointer-events-none absolute left-3 top-3 rounded-full px-3 py-1 text-[13px] font-semibold shadow-card" style={{ background: '#fff', color: '#222' }}>{tag}</span>}
        {!sample && <button type="button" onClick={() => toggleSaved(stay.id)} aria-pressed={saved} aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
          className="absolute right-1 top-1 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transform-none">
          <Heart className="h-6 w-6 drop-shadow" strokeWidth={2} style={{ color: '#fff', fill: saved ? 'var(--color-brand)' : 'rgba(0,0,0,0.45)' }} aria-hidden />
        </button>}
        {photos.length > 1 && <>
          {index > 0 && <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${round} left-3`} style={light}><ChevronLeft className="h-4 w-4" aria-hidden /></button>}
          {index < photos.length - 1 && <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${round} right-3`} style={light}><ChevronRight className="h-4 w-4" aria-hidden /></button>}
          <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1" aria-hidden>
            {photos.map((p, i) => <span key={p} className="h-1.5 w-1.5 rounded-full" style={{ background: '#fff', opacity: i === index ? 1 : 0.55 }} />)}
          </div>
        </>}
      </div>
      <Link to={href} className="block rounded-sm pt-3 focus-visible:outline-2 focus-visible:outline-brand">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 text-[15px] font-semibold text-ink">{name}</h3>
          {rated
            ? <span className="inline-flex shrink-0 items-center gap-1 text-[14px] text-ink" aria-label={`Rated ${ratingText(stay.rating)} out of 5 from ${stay.reviewCount} reviews`}><Star className="h-3.5 w-3.5 fill-current" aria-hidden />{ratingText(stay.rating)} <span className="text-ink-muted">({stay.reviewCount})</span></span>
            : <span className="shrink-0 text-[13px] text-ink-muted">{LISTER_LABEL[stay.listerType]}</span>}
        </div>
        {where && <p className="line-clamp-1 text-[14px] text-ink-muted">{where}</p>}
        {who && <p className="line-clamp-1 text-[14px] text-ink-muted">{who}</p>}
        <p className="pt-1 text-[15px] text-ink">
          {stay.minRent != null
            ? <><span className="font-semibold">{formatRent(stay.minRent)}</span> {mate ? 'your share / month' : 'month'}</>
            : <span className="font-semibold">Ask for rent</span>}
        </p>
      </Link>
    </div>
  );
});
