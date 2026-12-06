import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';

// Cloudinary's fl_attachment makes the browser save the file instead of opening it; other hosts just open in a tab.
const saveHref = (src: string) => src.replace('/image/upload/', '/image/upload/fl_attachment/');

/** Full-screen photo viewer with Save, arrows/swipe between photos, Escape to close. */
function PhotoViewer({ images, start, onClose }: { images: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const close = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const n = images.length;
  const go = (d: number) => setI((x) => (x + d + n) % n);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && n > 1) go(1);
      else if (e.key === 'ArrowLeft' && n > 1) go(-1);
    };
    window.addEventListener('keydown', key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = overflow; back?.focus?.(); };
  }, []);
  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Photo ${i + 1} of ${n}`} onClick={(e) => { e.stopPropagation(); onClose(); }}
      className="fixed inset-0 z-[100] flex flex-col bg-black/95">
      <div className="flex items-center justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]" onClick={(e) => e.stopPropagation()}>
        <span className="text-[14px] text-white/80">{n > 1 ? `${i + 1} / ${n}` : ''}</span>
        <div className="flex gap-2">
          <a href={saveHref(images[i])} download target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[14px] font-semibold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">
            <Download className="h-5 w-5" aria-hidden /> Save
          </a>
          <button ref={close} type="button" onClick={onClose} aria-label="Close photo" className={btn}><X className="h-6 w-6" aria-hidden /></button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { const s = touchX.current; touchX.current = null; if (s === null || n < 2) return; const dx = e.changedTouches[0].clientX - s; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}>
        <img src={images[i]} alt={`Photo ${i + 1}`} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full select-none object-contain" />
        {n > 1 && <>
          <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo" className={`${btn} absolute left-3 hidden md:grid`}><ChevronLeft className="h-6 w-6" aria-hidden /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo" className={`${btn} absolute right-3 hidden md:grid`}><ChevronRight className="h-6 w-6" aria-hidden /></button>
        </>}
      </div>
    </div>,
    document.body,
  );
}

/** 1 = full width, 2 = side by side, 3 = one large + two stacked, 4+ = 2×2 (last tile shows +N). Tapping a photo opens the viewer. */
export function PhotoGrid({ images }: { images: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const pics = images.slice(0, 4);
  if (pics.length === 0) return null;
  const extra = images.length - pics.length;

  // a button per photo: opens the viewer and keeps the click from opening the post behind it
  const tile = (src: string, i: number, cls: string, children: React.ReactNode) => (
    <button key={src + i} type="button" aria-label={`Open photo ${i + 1} of ${images.length}`}
      onClick={(e) => { e.stopPropagation(); setOpen(i); }}
      className={`relative block cursor-zoom-in overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${cls}`}>
      {children}
      {i === 3 && extra > 0 && <span className="absolute inset-0 grid place-items-center bg-black/50 text-[22px] font-bold text-white">+{extra}</span>}
    </button>
  );
  const img = (src: string, i: number, cls = '') => tile(src, i, `h-full w-full ${cls}`,
    <img src={src} alt={`Post photo ${i + 1}`} loading="lazy" decoding="async" className="h-full w-full bg-canvas object-cover" />);

  const viewer = open !== null && <PhotoViewer images={images} start={open} onClose={() => setOpen(null)} />;

  if (pics.length === 1) {
    return (
      <>
        {/* Fixed 4:3 box so the feed never jumps when the photo loads; the blurred copy fills the letterbox. */}
        {tile(pics[0], 0, 'aspect-[4/3] max-h-[min(560px,55vh)] w-full rounded-xl border border-line/70 bg-canvas', <>
          <img src={pics[0]} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
          <img src={pics[0]} alt="Post photo 1" loading="lazy" decoding="async" className="relative block h-full w-full object-contain" />
        </>)}
        {viewer}
      </>
    );
  }
  if (pics.length === 3) {
    return (
      <>
        <div className="grid aspect-[16/10] grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-lg">
          {img(pics[0], 0, 'row-span-2')}
          {img(pics[1], 1)}
          {img(pics[2], 2)}
        </div>
        {viewer}
      </>
    );
  }
  return (
    <>
      <div className={`grid gap-1 overflow-hidden rounded-lg ${pics.length === 2 ? 'aspect-[16/9] grid-cols-2' : 'aspect-square grid-cols-2 grid-rows-2'}`}>
        {pics.map((p, i) => img(p, i))}
      </div>
      {viewer}
    </>
  );
}
