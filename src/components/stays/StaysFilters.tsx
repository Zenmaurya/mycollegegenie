import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { AirVent, Briefcase, GraduationCap, KeyRound, LoaderCircle, Utensils, type LucideIcon } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';
import { formatRent, GENDER_LABEL, LISTER_LABEL, SHARING_LABEL, type ListerType, type Sharing } from '../../lib/stays';
import { Button } from '../ui/button';

// Budget slider range; the top end means "any budget".
export const BUDGET_MIN = 2000, BUDGET_MAX = 30000, BUDGET_STEP = 500;
const PRESETS = [5000, 8000, 10000, 15000];
const LISTER_ICON: Record<ListerType, LucideIcon> = { student: GraduationCap, owner: KeyRound, broker: Briefcase };
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slider value for a URL maxRent ('' = any budget). */
export const budgetToSlider = (maxRent: string) => (maxRent ? Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, Number(maxRent))) : BUDGET_MAX);
/** URL maxRent for a slider value: the top end clears the filter. */
export const sliderToBudget = (v: number) => (v >= BUDGET_MAX ? '' : String(v));

/** Counts up or down to n, like Airbnb's "Show 120 places" button. */
function Count({ n }: { n: number }) {
  const [shown, setShown] = useState(n);
  const cur = useRef(n);
  useEffect(() => {
    const from = cur.current;
    if (from === n || reduced()) { cur.current = n; setShown(n); return; }
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 400);
      cur.current = Math.round(from + (n - from) * (1 - (1 - p) ** 3));
      setShown(cur.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return <span className="tabular-nums">{shown}</span>;
}

/** Pill row with a white "thumb" that glides to the chosen option. */
function Segmented({ label, options, value, onChange }: { label: string; options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value));
  return (
    <div role="radiogroup" aria-label={label} className="relative grid rounded-card bg-canvas p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="absolute bottom-1 top-1 rounded-[10px] border border-line bg-surface shadow-card transition-transform duration-500"
        style={{ left: 4, width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${i * 100}%)`, transitionTimingFunction: 'var(--ease-out-expo)' }} />
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}
          className={`relative min-h-11 rounded-[10px] px-2 text-[14px] font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-brand ${o.id === value ? 'text-ink' : 'text-ink-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Square toggle with an icon, like Airbnb's amenity buttons. */
function Tile({ icon: Icon, label, on, onToggle }: { icon: LucideIcon; label: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onToggle}
      className={`flex min-h-24 flex-col items-start justify-between gap-3 rounded-card border p-4 text-left transition duration-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-brand ${on ? 'border-ink bg-canvas shadow-[0_0_0_1px_var(--color-ink)]' : 'border-line hover:border-ink'}`}>
      <Icon className={`h-7 w-7 text-ink transition-transform duration-300 ${on ? 'scale-110' : ''}`} strokeWidth={1.5} aria-hidden />
      <span className="text-[15px] font-semibold text-ink">{label}</span>
    </button>
  );
}

function Section({ title, hint, index, children }: { title: string; hint?: string; index: number; children: ReactNode }) {
  return (
    <section className="stagger-in space-y-4 border-b border-line py-7 last:border-0" style={{ animationDelay: `${index * 50}ms` }}>
      <div>
        <h3 className="text-[20px] font-semibold text-ink">{title}</h3>
        {hint && <p className="pt-0.5 text-[14px] text-ink-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Budget({ maxRent, mate, onCommit }: { maxRent: string; mate: boolean; onCommit: (v: string) => void }) {
  const [v, setV] = useState(() => budgetToSlider(maxRent));
  const sent = useRef(maxRent);
  const settled = useDebounce(v, 300);
  useEffect(() => {
    const next = sliderToBudget(settled);
    if (next !== sent.current) { sent.current = next; onCommit(next); }
  }, [settled, onCommit]);
  // Outside changes (Clear all, chip removed) move the thumb; our own commits do not.
  useEffect(() => { if (maxRent !== sent.current) { sent.current = maxRent; setV(budgetToSlider(maxRent)); } }, [maxRent]);
  const fill = ((v - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100;
  return (
    <div className="space-y-3">
      <p className="text-[28px] font-semibold tabular-nums text-ink" aria-live="polite">{v >= BUDGET_MAX ? 'Any budget' : <>Up to {formatRent(v)}</>}</p>
      <input type="range" min={BUDGET_MIN} max={BUDGET_MAX} step={BUDGET_STEP} value={v} onChange={(e) => setV(Number(e.target.value))}
        aria-label={mate ? 'Highest share per month' : 'Highest rent per month'} aria-valuetext={v >= BUDGET_MAX ? 'Any budget' : `Up to ${formatRent(v)}`}
        className="range-brand w-full" style={{ ['--fill' as string]: `${fill}%` }} />
      <div className="flex justify-between text-[13px] text-ink-muted" aria-hidden><span>{formatRent(BUDGET_MIN)}</span><span>{formatRent(BUDGET_MAX)}+</span></div>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p} type="button" aria-pressed={v === p} onClick={() => setV(p)}
            className={`min-h-11 rounded-full border px-4 text-[14px] font-semibold transition duration-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-brand ${v === p ? 'border-ink bg-ink text-canvas' : 'border-line text-ink hover:border-ink'}`}>
            {formatRent(p)}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface FilterValues { type: string; gender: string; sharing: string; maxRent: string; meals: string; ac: string; lister: string }

export function StaysFilters({ values, mate, showType, set, total, noun, counting, onDone, onClear, canClear }: {
  values: FilterValues; mate: boolean; showType: boolean; set: (next: Record<string, string>) => void;
  total: number | null; noun: string; counting: boolean; onDone: () => void; onClear: () => void; canClear: boolean;
}) {
  const flip = (k: keyof FilterValues, v: string) => set({ [k]: values[k] === v ? '' : v });
  const any = (o: Record<string, string>) => [{ id: '', label: 'Any' }, ...Object.entries(o).map(([id, label]) => ({ id, label }))];
  let n = 0;
  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain px-6">
        {showType && (
          <Section index={n++} title="Type of place" hint="Pick one or keep it open.">
            <Segmented label="Type of place" options={[{ id: '', label: 'Any' }, { id: 'pg', label: 'PG' }, { id: 'room', label: 'Room' }, { id: 'flat', label: 'Flat' }]}
              value={values.type} onChange={(id) => set({ type: id, saved: '' })} />
          </Section>
        )}
        <Section index={n++} title="Who is it for?">
          <Segmented label="Who is it for" options={any(GENDER_LABEL)} value={values.gender} onChange={(id) => set({ gender: id })} />
        </Section>
        <Section index={n++} title="Budget" hint={mate ? 'Your share per month' : 'Monthly rent, before deposit'}>
          <Budget maxRent={values.maxRent} mate={mate} onCommit={(v) => set({ maxRent: v })} />
        </Section>
        <Section index={n++} title="Sharing">
          <Segmented label="Sharing" options={any(mate ? { double: SHARING_LABEL.double, triple: SHARING_LABEL.triple } : SHARING_LABEL as Record<Sharing, string>)} value={values.sharing} onChange={(id) => set({ sharing: id })} />
        </Section>
        <Section index={n++} title="Amenities">
          <div className="grid grid-cols-2 gap-3">
            <Tile icon={Utensils} label="Meals included" on={!!values.meals} onToggle={() => flip('meals', '1')} />
            <Tile icon={AirVent} label="AC" on={!!values.ac} onToggle={() => flip('ac', '1')} />
          </div>
        </Section>
        <Section index={n++} title="Listed by" hint="Students living there know it best.">
          <div className="grid grid-cols-3 gap-3">
            {(Object.keys(LISTER_LABEL) as ListerType[]).map((l) => <Fragment key={l}><Tile icon={LISTER_ICON[l]} label={LISTER_LABEL[l]} on={values.lister === l} onToggle={() => flip('lister', l)} /></Fragment>)}
          </div>
        </Section>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
        <button type="button" disabled={!canClear} onClick={onClear}
          className="min-h-11 px-1 text-[15px] font-semibold text-ink underline underline-offset-2 transition-opacity focus-visible:outline-2 focus-visible:outline-brand disabled:text-ink-muted disabled:no-underline">Clear all</button>
        <Button size="lg" onClick={onDone} className="min-w-44 transition-transform active:scale-95">
          {counting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
          {total == null ? 'Show results' : <>Show <Count n={total} /> {noun}</>}
        </Button>
      </div>
    </>
  );
}
