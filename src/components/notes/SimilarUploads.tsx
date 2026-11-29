import { Link } from 'react-router-dom';
import { courseShort } from '../../lib/notes';
import type { Resource } from '../../types';
import { Button } from '../ui/button';

type Props = {
  items: Resource[];
  /** true once the user chose to upload anyway */
  accepted: boolean;
  onAccept: () => void;
  cancelLabel: string;
  onCancel: () => void;
  disabled?: boolean;
};

/** "This may already be on the site": the existing uploads to compare, then skip or upload as a better version. */
export function SimilarUploads({ items, accepted, onAccept, cancelLabel, onCancel, disabled }: Props) {
  return (
    <section aria-label="Similar uploads" className={`space-y-2 rounded-card border p-3 ${accepted ? 'border-line' : 'border-warning bg-warning/10'}`}>
      <p className="text-[15px] font-semibold text-ink">
        {accepted ? 'Uploading as a better version. Reviewers will compare it with:' : 'This may already be on the site. Compare before uploading:'}
      </p>
      <ul className="space-y-2">
        {items.map((n) => (
          <li key={n.id} className="flex min-w-0 items-center gap-3">
            {n.thumbnailUrl
              ? <img src={n.thumbnailUrl} alt="" loading="lazy" className="h-14 w-11 shrink-0 rounded border border-line bg-white object-cover object-top" />
              : <span aria-hidden className="h-14 w-11 shrink-0 rounded border border-line bg-canvas" />}
            <span className="min-w-0">
              <Link to={`/notes/${n.id}`} target="_blank" className="block truncate text-[15px] font-semibold text-brand hover:underline">{n.title}</Link>
              <span className="block truncate text-[13px] text-ink-muted">
                {[n.course && courseShort(n.course), n.semester ? `Sem ${n.semester}` : '', n.year, n.pageCount ? `${n.pageCount} pages` : '', n.ratingAvg != null ? `★ ${n.ratingAvg.toFixed(1)}` : ''].filter(Boolean).join(' · ')}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {!accepted && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={disabled} onClick={onCancel}>{cancelLabel}</Button>
          <Button size="sm" disabled={disabled} onClick={onAccept}>Mine is better, upload anyway</Button>
        </div>
      )}
    </section>
  );
}
