import { isSampleEvent } from '../../lib/sampleEvents';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import type { EventCard as Event } from '../../lib/communities';
import { cardWhen, deadlineLabel, eventHref, feeLabel } from '../../lib/events';

// Ticket-site layout: tall poster, then title, date, place and price as plain text.
export function EventCard({ event: e, now, onToggleInterest }: { event: Event; now: Date; onToggleInterest: (e: Event) => void }) {
  const sample = isSampleEvent(e.id);
  const ribbon = deadlineLabel(e.register_by, now);
  const place = e.mode === 'Online' ? 'Online' : e.venue || [e.community.name, e.community.college_short].filter(Boolean).join(' · ');
  const counts = [e.interested_count > 0 && `${e.interested_count} interested`, e.going_count > 0 && `${e.going_count} going`].filter(Boolean).join(' · ');

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-card bg-brand-gradient shadow-card transition-shadow group-hover:shadow-float">
        {e.poster_url
          ? <img src={e.poster_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none" />
          : <p className="flex h-full items-center justify-center p-4 text-center text-[19px] font-extrabold leading-tight text-white" aria-hidden><span className="line-clamp-4">{e.title}</span></p>}
        <span className="absolute left-2 top-2 flex gap-1">
          <span className="rounded-full bg-surface/95 px-2.5 py-1 text-[12px] font-semibold text-ink">{e.type}</span>
          {sample && <span className="rounded-full bg-black/75 px-2.5 py-1 text-[12px] font-semibold text-white">Sample</span>}
        </span>
        {ribbon && <span className="absolute inset-x-0 bottom-0 bg-black/75 px-3 py-1.5 text-[12px] font-semibold text-white">{ribbon}</span>}
        {!sample && <button
          type="button" aria-pressed={e.interested} onClick={() => onToggleInterest(e)}
          aria-label={e.my_status === 'going' ? `Going to ${e.title}. Remove` : `Interested in ${e.title}`}
          className="absolute right-1 top-1 z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-1 text-[12px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-brand"
        >
          <span className="inline-flex h-8 items-center gap-1 rounded-full bg-surface/95 px-2 shadow-card">
            <Heart className={`h-4 w-4 ${e.interested ? 'fill-current text-brand' : ''}`} aria-hidden />
            {e.my_status === 'going' && 'Going'}
          </span>
        </button>}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 px-0.5 pt-2.5">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
          {/* the pseudo-element makes the whole card clickable */}
          <Link to={eventHref(e.id)} className="after:absolute after:inset-0 group-hover:underline focus-visible:outline-2 focus-visible:outline-brand">{e.title}</Link>
        </h3>
        <p className="text-[13px] text-ink">{cardWhen(e.starts_at)}</p>
        <p className="truncate text-[13px] text-ink-muted">{place}</p>
        <p className="mt-auto flex items-baseline justify-between gap-2 pt-1">
          <span className={`text-[15px] font-semibold ${e.entry_fee > 0 ? 'text-ink' : 'text-success'}`}>{feeLabel(e.entry_fee)}</span>
          {counts && <span className="truncate text-[12px] text-ink-muted">{counts}</span>}
        </p>
      </div>
    </article>
  );
}
