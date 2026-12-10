import { X } from 'lucide-react';

export interface ActiveFilter { key: string; label: string }

/** Row of filters that are on, each removable, with Clear all. Used by the Exchange and Find PG browse pages. */
export function FilterChips({ items, onRemove, onClear }: { items: ActiveFilter[]; onRemove: (key: string) => void; onClear: () => void }) {
  if (!items.length) return null;
  return (
    <div role="group" aria-label="Filters on" className="scrollbar-hide -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {items.map((c) => (
        <span key={c.key} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-line bg-surface pl-3.5 pr-1 text-[13px] font-medium text-ink">
          {c.label}
          <button type="button" onClick={() => onRemove(c.key)} aria-label={`Remove ${c.label}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-brand">
            <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
          </button>
        </span>
      ))}
      <button type="button" onClick={onClear}
        className="inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold text-ink underline underline-offset-4 hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand">
        Clear all
      </button>
    </div>
  );
}
