import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Grid2x2 } from 'lucide-react';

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
