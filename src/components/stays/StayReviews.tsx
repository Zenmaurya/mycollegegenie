import { Fragment, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Loader2, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { compressImage, isSupportedImageType } from '../../lib/compressImage';
import {
  ratingText, REVIEW_CATEGORIES, REVIEW_CATEGORY_LABEL, REVIEW_MIN_CHARS, REVIEW_TAGS, reviewToInput,
  type Review, type ReviewCategory, type ReviewInput, type ReviewSummary, type Stay,
} from '../../lib/stays';
import { StaysService } from '../../services/staysService';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/button';
import { UserLink } from '../profile/UserLink';

export interface ReviewsData { summary: ReviewSummary; items: Review[]; mine: Review | null }

const SHOWN = 6;
const MAX_PHOTOS = 3;
const outline = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-ink px-5 text-[15px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand';
const fmtMonth = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '');

function Stars({ value, size = 'h-3 w-3' }: { value: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`${size} ${n <= value ? 'fill-current text-ink' : 'text-line'}`} aria-hidden />)}
    </span>
  );
}

/** Five native radios drawn as stars: keyboard and screen readers work without extra code. */
function StarInput({ name, label, value, onChange, hint }: { name: string; label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-2 py-2">
      <legend className="float-left text-[15px] text-ink">{label}{hint && <span className="block text-[13px] text-ink-muted">{hint}</span>}</legend>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer p-1.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}</span>
            <Star className={`h-7 w-7 transition-transform active:scale-90 motion-reduce:transform-none ${n <= value ? 'fill-current text-ink' : 'text-ink-muted'}`} strokeWidth={1.5} aria-hidden />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ReviewCard({ r }: { r: Review }) {
  const [more, setMore] = useState(false);
  const long = r.body.length > 280;
  return (
    <li className="space-y-3">
      <div className="flex items-center gap-3">
        {r.author.photoUrl
          ? <img src={r.author.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover" loading="lazy" />
          : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-[17px] font-semibold text-canvas" aria-hidden>{r.author.displayName.slice(0, 1).toUpperCase()}</span>}
        <div className="min-w-0">
          <UserLink username={r.author.username} className="block text-[16px] font-semibold text-ink">{r.author.displayName}</UserLink>
          <p className="text-[14px] text-ink-muted">{r.stayStatus === 'current' ? 'Lives here now' : `Lived here in ${r.stayYear}`}</p>
        </div>
      </div>
      <p className="flex items-center gap-2 text-[14px] text-ink"><Stars value={r.overall} /> <span aria-hidden>·</span> <span className="text-ink-muted">{fmtMonth(r.createdAt)}</span></p>
      <p className={`whitespace-pre-line text-[15px] leading-relaxed text-ink ${long && !more ? 'line-clamp-4' : ''}`}>{r.body}</p>
      {long && <button type="button" onClick={() => setMore((v) => !v)} className="min-h-11 text-[15px] font-semibold text-ink underline underline-offset-2">{more ? 'Show less' : 'Show more'}</button>}
      {r.tags.length > 0 && <p className="flex flex-wrap gap-1.5">{r.tags.map((t) => <span key={t} className="rounded-full border border-line px-2.5 py-0.5 text-[13px] text-ink">{t}</span>)}</p>}
      {r.photos.length > 0 && (
        <div className="flex gap-2">
          {r.photos.map((p, i) => (
            <a key={p} href={p} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-sm focus-visible:outline-2 focus-visible:outline-brand" aria-label={`Open photo ${i + 1} from ${r.author.displayName}`}>
              <img src={p} alt="" loading="lazy" className="h-20 w-20 object-cover transition-transform hover:scale-105 motion-reduce:transform-none" />
            </a>
          ))}
        </div>
      )}
    </li>
  );
}

const thisYear = new Date().getFullYear();
const blank = (): ReviewInput => ({ overall: 0, ratings: {}, tags: [], stay_status: 'current', stay_year: thisYear, body: '', photos: [] });

function ReviewForm({ stay, mine, onDone }: { stay: Stay; mine: Review | null; onDone: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState<ReviewInput>(() => (mine ? reviewToInput(mine) : blank()));
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const cats = REVIEW_CATEGORIES.filter((c) => c !== 'food' || stay.meals || v.ratings.food != null);
  const unrated = cats.find((c) => !v.ratings[c]) as ReviewCategory | undefined;
  const missing = !v.overall ? 'Give an overall rating' : unrated ? `Rate ${REVIEW_CATEGORY_LABEL[unrated].toLowerCase()}` : v.body.trim().length < REVIEW_MIN_CHARS ? `Write at least ${REVIEW_MIN_CHARS} characters` : null;
  const done = () => { void qc.invalidateQueries({ queryKey: ['stay-reviews', stay.id] }); onDone(); };

  const save = useMutation({
    mutationFn: () => StaysService.submitReview(stay.id, { ...v, body: v.body.trim() }),
    onSuccess: () => { toast.success('Thanks! Your review shows up once a moderator checks it.'); done(); },
    onError: (e) => toast.error((e as { status?: number }).status === 429 ? 'Daily limit reached. Try tomorrow.' : e instanceof Error ? e.message : 'Could not save your review'),
  });
  const remove = useMutation({
    mutationFn: () => StaysService.deleteReview(mine!.id),
    onSuccess: () => { toast.success('Review deleted'); done(); },
    onError: () => toast.error('Could not delete your review'),
  });

  const addPhotos = async (files: FileList | null) => {
    const picked = Array.from(files ?? []).filter((f) => isSupportedImageType(f.type)).slice(0, MAX_PHOTOS - v.photos.length);
    if (!picked.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const f of picked) urls.push(await StaysService.uploadImage(await compressImage(f)));
      setV((s) => ({ ...s, photos: [...s.photos, ...urls].slice(0, MAX_PHOTOS) }));
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Photo upload failed'); } finally { setUploading(false); }
  };
  const toggleTag = (t: string) => setV((s) => ({ ...s, tags: s.tags.includes(t) ? s.tags.filter((x) => x !== t) : s.tags.length < 6 ? [...s.tags, t] : s.tags }));

  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (!missing) save.mutate(); }}>
      <div className="divide-y divide-line">
        <StarInput name="overall" label="Overall" value={v.overall} onChange={(n) => setV((s) => ({ ...s, overall: n }))} />
        {cats.map((c) => (
          <Fragment key={c}><StarInput name={c} label={REVIEW_CATEGORY_LABEL[c]} hint={c === 'owner' ? 'How the owner or warden treats you' : undefined}
            value={v.ratings[c] ?? 0} onChange={(n) => setV((s) => ({ ...s, ratings: { ...s.ratings, [c]: n } }))} /></Fragment>
        ))}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-[16px] font-semibold text-ink">Do you live there now?</legend>
        <div className="flex flex-wrap items-center gap-2">
          {(['current', 'past'] as const).map((st) => (
            <label key={st} className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[14px] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${v.stay_status === st ? 'border-ink bg-ink text-canvas' : 'border-line text-ink'}`}>
              <input type="radio" name="stay_status" className="sr-only" checked={v.stay_status === st} onChange={() => setV((s) => ({ ...s, stay_status: st, stay_year: st === 'current' ? thisYear : s.stay_year }))} />
              {st === 'current' ? 'Yes, I live here' : 'I lived here before'}
            </label>
          ))}
          {v.stay_status === 'past' && (
            <label className="inline-flex items-center gap-2 text-[14px] text-ink">Last year there
              <select value={v.stay_year} onChange={(e) => setV((s) => ({ ...s, stay_year: Number(e.target.value) }))} className="min-h-11 rounded-sm border border-line bg-canvas px-2 text-ink">
                {Array.from({ length: thisYear - 2014 }, (_, i) => thisYear - i).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-[16px] font-semibold text-ink">What stood out? <span className="font-normal text-ink-muted">(up to 6)</span></legend>
        <div className="flex flex-wrap gap-2">
          {REVIEW_TAGS.map((t) => (
            <button key={t} type="button" aria-pressed={v.tags.includes(t)} onClick={() => toggleTag(t)}
              className={`min-h-11 rounded-full border px-4 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-brand ${v.tags.includes(t) ? 'border-ink bg-ink text-canvas' : 'border-line text-ink hover:border-ink'}`}>{t}</button>
          ))}
        </div>
      </fieldset>

      <label className="block space-y-2">
        <span className="text-[16px] font-semibold text-ink">Tell juniors about it</span>
        <textarea value={v.body} onChange={(e) => setV((s) => ({ ...s, body: e.target.value.slice(0, 2000) }))} rows={5} required minLength={REVIEW_MIN_CHARS}
          placeholder="Food, water, the owner, safety at night, how far the metro is..." className="w-full rounded-sm border border-line bg-canvas p-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand" />
        <span className="block text-right text-[13px] text-ink-muted" aria-live="polite">{v.body.trim().length < REVIEW_MIN_CHARS ? `${REVIEW_MIN_CHARS - v.body.trim().length} more characters` : `${v.body.length}/2000`}</span>
      </label>

      <div className="space-y-2">
        <p className="text-[16px] font-semibold text-ink">Photos <span className="font-normal text-ink-muted">(optional, up to {MAX_PHOTOS})</span></p>
        <div className="flex flex-wrap gap-3">
          {v.photos.map((p) => (
            <div key={p} className="relative">
              <img src={p} alt="" className="h-20 w-20 rounded-sm object-cover" />
              <button type="button" onClick={() => setV((s) => ({ ...s, photos: s.photos.filter((x) => x !== p) }))} aria-label="Remove photo"
                className="absolute -right-2 -top-2 inline-flex h-8 w-8 items-center justify-center rounded-full shadow-card" style={{ background: '#fff', color: '#222' }}><X className="h-4 w-4" aria-hidden /></button>
            </div>
          ))}
          {v.photos.length < MAX_PHOTOS && (
            <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-ink-muted text-[12px] text-ink-muted hover:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <ImagePlus className="h-5 w-5" aria-hidden />}
              {uploading ? 'Uploading' : 'Add'}
              <input type="file" accept="image/*" multiple className="sr-only" disabled={uploading} onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
            </label>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        {mine
          ? <button type="button" disabled={remove.isPending} onClick={() => (confirmDelete ? remove.mutate() : setConfirmDelete(true))}
              className="min-h-11 text-[15px] font-semibold text-ink underline underline-offset-2">{confirmDelete ? 'Tap again to delete' : 'Delete review'}</button>
          : <span />}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {missing && <span className="text-[13px] text-ink-muted" aria-live="polite">{missing}</span>}
          <Button type="submit" size="lg" disabled={!!missing || uploading || save.isPending}>{save.isPending ? 'Saving...' : mine ? 'Update review' : 'Post review'}</Button>
        </div>
      </div>
    </form>
  );
}

/**
 * Airbnb-style reviews: overall score, category bars, common tags, review cards and a write sheet.
 * `sampleData` renders example reviews for sample listings (no API, no writing).
 */
export function StayReviews({ stay, canWrite, onLogin, sampleData }: { stay: Stay; canWrite: boolean; onLogin: () => void; sampleData?: ReviewsData }) {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['stay-reviews', stay.id, user?.id ?? 'anon'], queryFn: () => StaysService.reviews(stay.id), enabled: !sampleData, retry: false });
  const data = sampleData ?? q.data;
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  if (!data) return q.isLoading ? <div className="h-40 animate-pulse rounded-card bg-surface" aria-hidden /> : null;

  const { summary, items, mine } = data;
  const shown = all ? items : items.slice(0, SHOWN);
  const cats = REVIEW_CATEGORIES.filter((c) => summary.categories[c] != null);
  const write = () => (user ? setOpen(true) : onLogin());

  return (
    <div className="space-y-8">
      <h2 className="flex items-center gap-2 text-[22px] font-semibold text-ink">
        {summary.count > 0 ? <><Star className="h-5 w-5 fill-current" aria-hidden />{ratingText(summary.overall)} · {summary.count} {summary.count === 1 ? 'review' : 'reviews'}</> : 'Reviews'}
      </h2>

      {cats.length > 0 && (
        <dl className="grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {cats.map((c) => (
            <div key={c} className="space-y-1.5">
              <div className="flex items-center justify-between text-[15px]"><dt className="text-ink">{REVIEW_CATEGORY_LABEL[c]}</dt><dd className="font-semibold text-ink">{ratingText(summary.categories[c])}</dd></div>
              <div className="h-1 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-ink" style={{ width: `${((summary.categories[c] ?? 0) / 5) * 100}%` }} /></div>
            </div>
          ))}
        </dl>
      )}

      {summary.tags.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[16px] font-semibold text-ink">What students mention</h3>
          <ul className="flex flex-wrap gap-2">{summary.tags.map((t) => <li key={t.tag} className="rounded-full border border-line px-3 py-1 text-[14px] text-ink">{t.tag} <span className="text-ink-muted">· {t.count}</span></li>)}</ul>
        </div>
      )}

      {mine && !mine.isApproved && (
        <p role="status" className="rounded-card border border-dashed border-line p-4 text-[15px] text-ink">Your review is waiting for a quick check. It shows here once approved.</p>
      )}

      {items.length > 0
        ? <ul className="grid gap-x-16 gap-y-10 md:grid-cols-2">{shown.map((r) => <Fragment key={r.id}><ReviewCard r={r} /></Fragment>)}</ul>
        : <p className="text-[15px] text-ink-muted">No reviews yet. Lived here? Your review helps juniors pick a safe, fair place.</p>}

      <div className="flex flex-wrap gap-3">
        {items.length > SHOWN && <button type="button" onClick={() => setAll((v) => !v)} className={outline}>{all ? 'Show fewer reviews' : `Show all ${summary.count} reviews`}</button>}
        {canWrite && !sampleData && <button type="button" onClick={write} className={outline}>{mine ? 'Edit your review' : 'Write a review'}</button>}
      </div>

      {canWrite && !sampleData && (
        <Sheet animated open={open} onClose={() => setOpen(false)} title={mine ? 'Edit your review' : 'Review this place'}>
          {open && <ReviewForm stay={stay} mine={mine} onDone={() => setOpen(false)} />}
        </Sheet>
      )}
    </div>
  );
}
