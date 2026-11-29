import { X } from 'lucide-react';
import { MAX_EXTRA_COURSES, NOTES_COURSES, makeMainCourse } from '../../lib/notes';
import type { ExtraCourse } from '../../types';

const field = 'min-h-11 rounded-lg border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60';
const button = 'min-h-11 text-[13px] font-semibold text-brand hover:underline disabled:opacity-60';

type Props = {
  value: ExtraCourse[]; onChange: (next: ExtraCourse[]) => void; disabled?: boolean;
  /** With these, each row offers "Make main". semester 0 = same as the main one. */
  main?: ExtraCourse; onMain?: (next: ExtraCourse, extras: ExtraCourse[]) => void;
};

/** "Also for these courses": one file, listed under several courses. */
export function ExtraCourses({ value, onChange, disabled, main, onMain }: Props) {
  const set = (i: number, patch: Partial<ExtraCourse>) => onChange(value.map((e, n) => (n === i ? { ...e, ...patch } : e)));
  return (
    <fieldset disabled={disabled} className="w-full min-w-0 space-y-2">{/* fieldsets default to min-content width, which overflows phones */}
      <legend className="text-[13px] font-semibold text-ink">Also for other courses (optional)</legend>
      {value.map((e, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <select aria-label={`Extra course ${i + 1}`} value={e.course} onChange={(ev) => set(i, { course: ev.target.value })} className={`${field} min-w-[200px] flex-1`}>
            <option value="">Select a course</option>
            {(e.course && !NOTES_COURSES.includes(e.course) ? [e.course, ...NOTES_COURSES] : NOTES_COURSES).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label={`Semester for extra course ${i + 1}`} value={e.semester} onChange={(ev) => set(i, { semester: Number(ev.target.value) })} className={`${field} w-44`}>
            <option value={0}>Same semester</option>
            {Array.from({ length: 10 }, (_, n) => n + 1).map((n) => <option key={n} value={n}>Semester {n}</option>)}
          </select>
          {main?.course && e.course && onMain && (
            <button type="button" className={button} onClick={() => { const r = makeMainCourse(main, value, i); onMain({ course: r.course, semester: r.semester }, r.extras); }}>Make main</button>
          )}
          <button type="button" aria-label={`Remove extra course ${i + 1}`} className="grid h-11 w-11 place-items-center" onClick={() => onChange(value.filter((_, n) => n !== i))}><X className="h-4 w-4" aria-hidden /></button>
        </div>
      ))}
      {value.length < MAX_EXTRA_COURSES && <button type="button" className={button} onClick={() => onChange([...value, { course: '', semester: 0 }])}>+ Add a course</button>}
    </fieldset>
  );
}
