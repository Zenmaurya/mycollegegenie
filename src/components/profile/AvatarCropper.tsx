import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { Sheet } from '../ui/Sheet';

const FRAME = 280; // on-screen crop square, CSS px
const OUT = 400;   // exported square: sharp on 2x screens, ~30-60 KB as WebP

type Props = { file: File | null; busy: boolean; onCancel: () => void; onSave: (blob: Blob) => void };

/** Square crop with drag + zoom and a round preview mask; exports a small high-quality WebP (JPEG where WebP encoding is missing). */
export function AvatarCropper({ file, busy, onCancel, onSave }: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!file) { setImg(null); return; }
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      setImg(im); setZoom(1);
      const s = FRAME / Math.min(im.naturalWidth, im.naturalHeight);
      setPos({ x: (FRAME - im.naturalWidth * s) / 2, y: (FRAME - im.naturalHeight * s) / 2 });
    };
    im.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const base = img ? FRAME / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const w = img ? img.naturalWidth * base * zoom : FRAME;
  const h = img ? img.naturalHeight * base * zoom : FRAME;
  // the image must always cover the whole frame
  const clamp = (x: number, y: number, ww = w, hh = h) => ({ x: Math.min(0, Math.max(FRAME - ww, x)), y: Math.min(0, Math.max(FRAME - hh, y)) });

  const setZoomKeepCenter = (z: number) => {
    if (!img) return;
    const nw = img.naturalWidth * base * z, nh = img.naturalHeight * base * z;
    const cx = (FRAME / 2 - pos.x) / w, cy = (FRAME / 2 - pos.y) / h; // centre point as a fraction of the image
    setZoom(z);
    setPos(clamp(FRAME / 2 - cx * nw, FRAME / 2 - cy * nh, nw, nh));
  };

  const down = (e: PointerEvent) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, ...pos }; };
  const move = (e: PointerEvent) => { const d = drag.current; if (d) setPos(clamp(d.x + e.clientX - d.px, d.y + e.clientY - d.py)); };
  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 5;
    const d = ({ ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] } as Record<string, number[]>)[e.key];
    if (d) { e.preventDefault(); setPos(clamp(pos.x + d[0], pos.y + d[1])); }
  };

  const save = () => {
    if (!img) return;
    const scale = base * zoom;
    const c = document.createElement('canvas');
    c.width = c.height = OUT;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -pos.x / scale, -pos.y / scale, FRAME / scale, FRAME / scale, 0, 0, OUT, OUT);
    c.toBlob((b) => {
      if (b && b.type === 'image/webp') onSave(b);
      else c.toBlob((j) => j && onSave(j), 'image/jpeg', 0.9); // older Safari can't encode WebP
    }, 'image/webp', 0.88);
  };

  return (
    <Sheet open={!!file} onClose={onCancel} title="Crop your photo" dismissible={!busy}>
      <div className="flex flex-col items-center gap-4 pb-2">
        <div
          role="img" tabIndex={0} aria-label="Photo position. Drag, or use the arrow keys, to move it."
          onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onKeyDown={key}
          className="relative cursor-grab touch-none overflow-hidden rounded-xl bg-canvas focus-visible:outline-2 focus-visible:outline-brand active:cursor-grabbing"
          style={{ width: FRAME, height: FRAME }}
        >
          {img && <img src={img.src} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none" style={{ left: pos.x, top: pos.y, width: w, height: h }} />}
          {/* round mask: what shows on the profile; the corners are cut off */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] ring-2 ring-white/80" aria-hidden />
          {!img && <Loader2 className="absolute inset-0 m-auto h-6 w-6 animate-spin text-ink-muted" aria-hidden />}
        </div>

        <label className="flex w-full max-w-[280px] items-center gap-3 text-ink-muted">
          <ZoomOut className="h-4 w-4 shrink-0" aria-hidden />
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoomKeepCenter(Number(e.target.value))} aria-label="Zoom" className="w-full accent-brand" />
          <ZoomIn className="h-4 w-4 shrink-0" aria-hidden />
        </label>
        <p className="text-xs text-ink-muted">Drag to move · slide to zoom</p>

        <div className="flex w-full gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="min-h-11 flex-1 rounded-xl border border-line text-sm font-semibold text-ink hover:bg-canvas disabled:opacity-50">Cancel</button>
          <button type="button" onClick={save} disabled={busy || !img} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{busy ? 'Uploading…' : 'Save photo'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
