import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { EventCard as Event } from '../../lib/communities';
import { cardWhen, duFirst, eventHref, istDayKey, monthGrid } from '../../lib/events';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const navBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink hover:bg-canvas disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand';

/** Month view of upcoming events: days with events carry a dot; tap a day to list them. */
export function EventsCalendar({ events, now, onPick }: { events: Event[]; now: Date; onPick?: () => void }) {
  const today = istDayKey(now);
  const [y0, m0] = today.split('-').map(Number);
  const [offset, setOffset] = useState(0);
  const byDay = useMemo(() => {
    const m = new Map<string, Event[]>();
    for (const e of events) { const k = istDayKey(e.starts_at); m.set(k, [...(m.get(k) ?? []), e]); }
    return m;
  }, [events]);
  const [picked, setPicked] = useState(() => [...byDay.keys()].filter((k) => k >= today).sort()[0] ?? today);

  const year = y0 + Math.floor((m0 - 1 + offset) / 12);
  const month = (m0 - 1 + offset) % 12;
  const title = new Date(Date.UTC(year, month, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dayEvents = duFirst<Event>(byDay.get(picked) ?? []);
  const pickedLabel = new Date(`${picked}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setOffset((o) => o - 1)} disabled={offset === 0} className={navBtn} aria-label="Previous month"><ChevronLeft className="h-5 w-5" aria-hidden /></button>
        <h3 className="text-[17px] font-bold text-ink" aria-live="polite">{title}</h3>
        <button type="button" onClick={() => setOffset((o) => o + 1)} disabled={offset >= 11} className={navBtn} aria-label="Next month"><ChevronRight className="h-5 w-5" aria-hidden /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK.map((d) => <div key={d} className="py-1 text-[12px] font-semibold text-ink-muted" aria-hidden>{d}</div>)}
        {monthGrid(year, month).map((k, i) => {
          if (!k) return <div key={`pad${i}`} />;
          const n = byDay.get(k)?.length ?? 0;
          const past = k < today;
          const sel = k === picked;
          return (
            <button
              key={k} type="button" disabled={past} onClick={() => setPicked(k)} aria-pressed={sel}
              aria-label={`${Number(k.slice(8))} ${title}${n ? `, ${n} event${n > 1 ? 's' : ''}` : ''}`}
              className={`flex min-h-11 flex-col items-center justify-center rounded-sm text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-brand ${sel ? 'bg-ink text-surface' : past ? 'text-ink-muted/50' : 'text-ink hover:bg-canvas'} ${k === today && !sel ? 'ring-1 ring-ink' : ''}`}
            >
              {Number(k.slice(8))}
              <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${n === 0 ? 'invisible' : sel ? 'bg-surface' : 'bg-brand'}`} aria-hidden />
            </button>
          );
        })}
      </div>
      <section aria-label={`Events on ${pickedLabel}`} className="space-y-2 border-t border-line pt-4">
        <h4 className="text-[15px] font-bold text-ink">{pickedLabel}</h4>
        {dayEvents.length === 0
          ? <p className="text-[14px] text-ink-muted">No events on this day.</p>
          : (
            <ul className="space-y-2">
              {dayEvents.map((e) => (
                <li key={e.id}>
                  <Link to={eventHref(e.id)} onClick={onPick} className="flex items-center gap-3 rounded-card border border-line p-2 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
                    {e.poster_url
                      ? <img src={e.poster_url} alt="" className="h-14 w-11 shrink-0 rounded-sm object-cover" />
                      : <span className="h-14 w-11 shrink-0 rounded-sm bg-brand-gradient" aria-hidden />}
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[14px] font-semibold text-ink">{e.title}</span>
                      <span className="block truncate text-[12px] text-ink-muted">{e.type} · {cardWhen(e.starts_at).split(' · ').at(-1)} · {e.community.college_short ?? e.community.name}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </section>
    </div>
  );
}
