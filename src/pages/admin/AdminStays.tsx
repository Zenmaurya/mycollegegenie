import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { formatRent, LISTER_LABEL, REVIEW_CATEGORY_LABEL, TYPE_LABEL, type Review, type ReviewCategory, type Stay } from '../../lib/stays';
import { StaysService } from '../../services/staysService';
import { ConfirmSheet } from './ConfirmSheet';

const btn = 'min-h-[44px] min-w-[44px] px-4 rounded-xl text-xs font-black uppercase tracking-wider disabled:opacity-50';

function rentRange(s: Stay): string {
  const rents = s.rooms.map((r) => r.rent);
  if (!rents.length) return 'No rent';
  const lo = Math.min(...rents), hi = Math.max(...rents);
  return lo === hi ? formatRent(lo) : `${formatRent(lo)}–${formatRent(hi)}`;
}

// Pending (unapproved) stays: approve makes them public, reject deletes them.
export function AdminStays() {
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<Stay | null>(null);
  const q = useInfiniteQuery({
    queryKey: ['admin-stays-pending'], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => StaysService.pending(pageParam), getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
  const act = useMutation({
    mutationFn: ({ s, kind }: { s: Stay; kind: 'approve' | 'reject' }) => (kind === 'approve' ? StaysService.approve(s.id, s.updatedAt) : StaysService.remove(s.id)),
    onSuccess: (_r, { kind }) => { toast.success(kind === 'approve' ? 'Stay approved' : 'Stay rejected'); void qc.invalidateQueries({ queryKey: ['admin-stays-pending'] }); void qc.invalidateQueries({ queryKey: ['stays'] }); setRejecting(null); },
    onError: (e) => { toast.error(e instanceof Error ? e.message : 'Action failed'); void qc.invalidateQueries({ queryKey: ['admin-stays-pending'] }); setRejecting(null); },
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section aria-labelledby="stays-h" className="space-y-4">
      <h2 id="stays-h" className="text-xl font-black text-gray-900">Stays waiting for approval</h2>
      {q.isLoading ? <p className="text-gray-600">Loading...</p> : q.isError ? <p className="text-rose-700">Could not load stays.</p>
        : !rows.length ? <p className="text-gray-600">No stays waiting</p> : (
        <ul className="space-y-3">
          {rows.map((s) => (
            <li key={s.id} className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col sm:flex-row gap-3">
              {s.photos[0] && <img src={s.photos[0]} alt="" loading="lazy" className="w-full sm:w-32 h-32 sm:h-24 rounded-xl object-cover bg-gray-100" />}
              <div className="flex-1 min-w-0 text-sm text-gray-800 space-y-1">
                <Link to={`/stays/${s.id}`} className="font-black text-purple-700 underline break-words">{s.title}</Link>
                <p>{TYPE_LABEL[s.type]} · {s.area} · {LISTER_LABEL[s.listerType]} · {rentRange(s)}</p>
                <p>Phone: {s.phone || 'none'}</p>
              </div>
              <div className="flex flex-wrap gap-2 items-start">
                <button className={`${btn} bg-emerald-700 text-white`} disabled={act.isPending} aria-label={`Approve ${s.title}`} onClick={() => act.mutate({ s, kind: 'approve' })}>Approve</button>
                <button className={`${btn} bg-rose-700 text-white`} disabled={act.isPending} aria-label={`Reject ${s.title}`} onClick={() => setRejecting(s)}>Reject</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {q.hasNextPage && <button className={`${btn} bg-gray-100 text-gray-900`} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load more</button>}
      <ConfirmSheet open={!!rejecting} onClose={() => setRejecting(null)} title="Reject this stay?" message={`"${rejecting?.title ?? ''}" will be deleted. This can't be undone.`}
        confirmLabel="Reject" danger confirmDisabled={act.isPending} onConfirm={() => rejecting && act.mutate({ s: rejecting, kind: 'reject' })} />
      <AdminStayReviews />
    </section>
  );
}

// Pending student reviews: approve shows them on the place, reject deletes them.
function AdminStayReviews() {
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<Review | null>(null);
  const q = useInfiniteQuery({
    queryKey: ['admin-stay-reviews-pending'], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => StaysService.pendingReviews(pageParam), getNextPageParam: (p) => p.nextCursor ?? undefined,
  });
  const act = useMutation({
    mutationFn: ({ r, kind }: { r: Review; kind: 'approve' | 'reject' }) => (kind === 'approve' ? StaysService.approveReview(r.id, r.updatedAt) : StaysService.deleteReview(r.id)),
    onSuccess: (_x, { kind }) => { toast.success(kind === 'approve' ? 'Review approved' : 'Review rejected'); void qc.invalidateQueries({ queryKey: ['admin-stay-reviews-pending'] }); void qc.invalidateQueries({ queryKey: ['stay-reviews'] }); setRejecting(null); },
    onError: (e) => { toast.error(e instanceof Error ? e.message : 'Action failed'); void qc.invalidateQueries({ queryKey: ['admin-stay-reviews-pending'] }); setRejecting(null); },
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-4 pt-6">
      <h2 className="text-xl font-black text-gray-900">Stay reviews waiting for approval</h2>
      {q.isLoading ? <p className="text-gray-600">Loading...</p> : q.isError ? <p className="text-rose-700">Could not load reviews.</p>
        : !rows.length ? <p className="text-gray-600">No reviews waiting</p> : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col sm:flex-row gap-3">
              <div className="flex-1 min-w-0 text-sm text-gray-800 space-y-1">
                <Link to={`/stays/${r.stayId}#reviews`} className="font-black text-purple-700 underline break-words">{r.stayTitle || 'Stay'}</Link>
                <p>{r.author.displayName} · {r.overall}/5 overall · {r.stayStatus === 'current' ? 'lives there' : `lived there in ${r.stayYear}`}</p>
                <p className="text-gray-600">{Object.entries(r.ratings).map(([k, v]) => `${REVIEW_CATEGORY_LABEL[k as ReviewCategory] ?? k} ${v}`).join(' · ')}</p>
                <p className="whitespace-pre-line break-words">{r.body}</p>
                {r.tags.length > 0 && <p className="text-gray-600">Tags: {r.tags.join(', ')}</p>}
                {r.photos.length > 0 && <div className="flex gap-2 pt-1">{r.photos.map((p) => <a key={p} href={p} target="_blank" rel="noopener noreferrer"><img src={p} alt="Review photo" className="h-20 w-20 rounded-xl object-cover" /></a>)}</div>}
              </div>
              <div className="flex flex-wrap gap-2 items-start">
                <button className={`${btn} bg-emerald-700 text-white`} disabled={act.isPending} aria-label={`Approve review by ${r.author.displayName}`} onClick={() => act.mutate({ r, kind: 'approve' })}>Approve</button>
                <button className={`${btn} bg-rose-700 text-white`} disabled={act.isPending} aria-label={`Reject review by ${r.author.displayName}`} onClick={() => setRejecting(r)}>Reject</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {q.hasNextPage && <button className={`${btn} bg-gray-100 text-gray-900`} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load more</button>}
      <ConfirmSheet open={!!rejecting} onClose={() => setRejecting(null)} title="Reject this review?" message="The review will be deleted. This can't be undone."
        confirmLabel="Reject" danger confirmDisabled={act.isPending} onConfirm={() => rejecting && act.mutate({ r: rejecting, kind: 'reject' })} />
    </div>
  );
}
