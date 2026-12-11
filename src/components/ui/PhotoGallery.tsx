import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Grid2x2 } from 'lucide-react';

const iconBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand';

/** Full-screen list of every photo, like Airbnb's "Show all photos". */
export function AllPhotos({ photos, title, onClose }: { photos: string[]; title: string; onClose: () => void }) {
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

export function Gallery({ photos, title, onAll }: { photos: string[]; title: string; onAll: () => void }) {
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

/** Whole photo, never cropped: a blurred copy of it fills the empty sides of the frame. */
export function FitImg({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <span className="relative block h-full w-full overflow-hidden bg-surface">
      <img src={src} alt="" aria-hidden loading={eager ? undefined : 'lazy'} draggable={false} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-2xl" />
      <img src={src} alt={alt} loading={eager ? undefined : 'lazy'} draggable={false} className="relative h-full w-full object-contain" />
    </span>
  );
}

const arrow = 'absolute top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full shadow-card focus-visible:outline-2 focus-visible:outline-brand';
const light = { background: 'rgba(255,255,255,.92)', color: '#222' };

/** Product photos for listings: one large uncropped photo with thumbnails (wide) or a swipe strip (phones). */
export function ProductGallery({ photos, title, onAll }: { photos: string[]; title: string; onAll: () => void }) {
  const [i, setI] = useState(0);
  const alt = (n: number) => `${title}, photo ${n + 1} of ${photos.length}`;
  const go = (n: number) => setI((n + photos.length) % photos.length);
  return (
    <>
      <div className="hidden space-y-3 md:block">
        <div className="relative h-[min(68vh,520px)] overflow-hidden rounded-[16px]">
          <button type="button" onClick={onAll} aria-label={`Show all photos, ${alt(i)}`} className="block h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand">
            <FitImg src={photos[i]} alt={alt(i)} eager />
          </button>
          {photos.length > 1 && <>
            <button type="button" onClick={() => go(i - 1)} aria-label="Previous photo" className={`${arrow} left-4`} style={light}><ChevronLeft className="h-5 w-5" aria-hidden /></button>
            <button type="button" onClick={() => go(i + 1)} aria-label="Next photo" className={`${arrow} right-4`} style={light}><ChevronRight className="h-5 w-5" aria-hidden /></button>
            <span className="absolute bottom-4 right-4 rounded-sm px-2.5 py-1 text-[12px] font-semibold" style={{ background: 'rgba(0,0,0,.65)', color: '#fff' }} aria-hidden>{i + 1} / {photos.length}</span>
          </>}
        </div>
        {photos.length > 1 && (
          <ul className="scrollbar-hide flex gap-2 overflow-x-auto" aria-label="Photos">
            {photos.map((p, n) => (
              <li key={p} className="shrink-0">
                <button type="button" onClick={() => setI(n)} aria-label={alt(n)} aria-current={n === i}
                  className={`block h-20 w-20 overflow-hidden rounded-sm border-2 transition focus-visible:outline-2 focus-visible:outline-brand ${n === i ? 'border-ink' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                  <img src={p} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative -mx-4 md:hidden">
        <ul className="scrollbar-hide flex snap-x snap-mandatory overflow-x-auto" aria-label="Photos" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {photos.map((p, n) => (
            <li key={p} className="aspect-square w-full shrink-0 snap-center">
              <button type="button" onClick={onAll} className="block h-full w-full"><FitImg src={p} alt={alt(n)} eager={n === 0} /></button>
            </li>
          ))}
        </ul>
        {photos.length > 1 && <span className="absolute bottom-3 right-3 rounded-sm px-2.5 py-1 text-[12px] font-semibold" style={{ background: 'rgba(0,0,0,.65)', color: '#fff' }} aria-hidden>{Math.min(i, photos.length - 1) + 1} / {photos.length}</span>}
      </div>
    </>
  );
}
