import { memo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, Package } from 'lucide-react';
import { agoText, badgeLabel, CONDITION_LABEL, formatPrice, priceLabel, type Listing } from '../../lib/exchange';
import { timeAgo } from '../../lib/feed';
import { toggleSavedItem, useSavedItems } from '../../lib/savedStays';
import { isSampleItem } from '../../lib/sampleExchange';
import { FitImg } from '../ui/PhotoGallery';

const MAX_CARD_PHOTOS = 5;
const round = 'absolute top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full opacity-0 shadow-card transition-opacity group-hover:opacity-100 focus-visible:opacity-100 md:inline-flex';
const light = { background: 'rgba(255,255,255,.92)', color: '#222' };

/** Photo strip card like the stays card, with the price first like a classifieds listing. `noSave` hides the heart (sell preview). */
export const ItemCard = memo(function ItemCard({ item, noSave = false }: { item: Listing; noSave?: boolean }) {
  const saved = useSavedItems().includes(item.id);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const photos = item.photos.slice(0, MAX_CARD_PHOTOS);
  const sold = item.status === 'sold';
  const sample = isSampleItem(item.id);
  const badge = sample ? 'Sample' : sold ? 'Sold' : item.type === 'Donate' ? 'Free' : badgeLabel(item);
  const dropped = item.lastPrice != null && item.lastPrice > item.price && item.type !== 'Donate';
  const href = `/exchange/${item.id}`;
  const ago = agoText(timeAgo(item.createdAt));
  const meta = [item.condition && CONDITION_LABEL[item.condition], item.college || item.area, ago].filter(Boolean).join(' · ');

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
                className={`scrollbar-hide flex h-full snap-x snap-mandatory overflow-x-auto ${sold ? 'opacity-60' : ''}`}>
                {photos.map((p, i) => <span key={p} className="h-full w-full shrink-0 snap-center"><FitImg src={p} alt="" eager={i === 0} /></span>)}
              </div>
            : <span className="flex h-full w-full items-center justify-center text-ink-muted"><Package className="h-12 w-12" aria-hidden /></span>}
        </Link>
        {badge && <span className="pointer-events-none absolute left-3 top-3 rounded-full px-3 py-1 text-[13px] font-semibold shadow-card" style={{ background: '#fff', color: '#222' }}>{badge}</span>}
        {!noSave && !sample && (
          <button type="button" onClick={() => toggleSavedItem(item.id)} aria-pressed={saved} aria-label={saved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
            className="absolute right-1 top-1 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transform-none">
            <Heart className="h-6 w-6 drop-shadow" strokeWidth={2} style={{ color: '#fff', fill: saved ? 'var(--color-brand)' : 'rgba(0,0,0,0.45)' }} aria-hidden />
          </button>
        )}
        {photos.length > 1 && <>
          {index > 0 && <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${round} left-3`} style={light}><ChevronLeft className="h-4 w-4" aria-hidden /></button>}
          {index < photos.length - 1 && <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${round} right-3`} style={light}><ChevronRight className="h-4 w-4" aria-hidden /></button>}
          <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1" aria-hidden>
            {photos.map((p, i) => <span key={p} className="h-1.5 w-1.5 rounded-full" style={{ background: '#fff', opacity: i === index ? 1 : 0.55 }} />)}
          </div>
        </>}
      </div>
      <Link to={href} className="block rounded-sm pt-3 focus-visible:outline-2 focus-visible:outline-brand">
        <p className="flex items-baseline gap-2">
          <span className="text-[17px] font-bold text-ink">{priceLabel(item)}</span>
          {dropped && <span className="text-[13px] text-ink-muted line-through">{formatPrice(item.lastPrice as number)}</span>}
        </p>
        <h3 className="line-clamp-2 min-h-[2.75em] text-[15px] leading-snug text-ink">{item.title}</h3>
        {meta && <p className="mt-0.5 line-clamp-1 text-[13px] text-ink-muted">{meta}</p>}
      </Link>
    </div>
  );
});
