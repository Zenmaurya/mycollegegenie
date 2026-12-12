import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { CheckCircle2, X } from '../../components/icons';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { COURSE_METADATA } from '../../constants';
import { DIVISIONS, MAIN_COURSES, NOTES_COURSES, STREAMS, joinCourse } from '../../lib/notes';
import { parsePaperDetails } from '../../lib/paperDetails';
import { sha256Hex } from '../../lib/fileHash';
import { readPdfText, renderPdfThumb } from '../../lib/pdfThumb';
import { ACCEPT, MAX_BULK_FILES, MAX_FILE_SIZE, addToQueue, detailsToRow, publishNote, rowProblem, rowTarget, rowType, rowYear, runQueue, duplicateOf, duplicateText, type BulkRow, type CheckField } from '../../lib/publishNote';
import { uploadFile } from '../../services/resourceService';
import { NotesService } from '../../services/notesService';
import type { ResourceType } from '../../types';
import { Segmented } from '../../components/ui/Segmented';
import { Button } from '../../components/ui/button';
import { ExtraCourses } from '../../components/notes/ExtraCourses';
import { SimilarUploads } from '../../components/notes/SimilarUploads';

const TYPES: ResourceType[] = ['Note', 'PYQ', 'Book', 'Syllabus']; // a Playlist is a link, not a file
const field = 'min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60';
const label = 'mb-1 block text-[15px] font-semibold text-ink';
const small = 'mb-1 block text-[13px] font-semibold text-ink';
const CHECK_LABEL: Record<CheckField, string> = { type: 'type', course: 'course', semester: 'semester', title: 'title', subjectCode: 'paper code', year: 'year' };

export function NotesBulkUploadPage() {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();
  const [type, setType] = useState<ResourceType>('PYQ');
  const [mainCourse, setMainCourse] = useState('');
  const [division, setDivision] = useState('');
  const [semester, setSemester] = useState('');
  const [stream, setStream] = useState('');
  const [rows, setRows] = useState<BulkRow[]>([]);
  const rowsRef = useRef(rows); // the upload loop outlives a render, so it reads rows from here
  const [busy, setBusy] = useState(false);

  const update = (next: (r: BulkRow[]) => BulkRow[]) => { rowsRef.current = next(rowsRef.current); setRows(rowsRef.current); };
  const patch = (id: string, change: Partial<BulkRow>) => update((list) => list.map((r) => (r.id === id ? { ...r, ...change } : r)));

  /** A user edit also counts as having checked that field. */
  const edit = (r: BulkRow, key: CheckField, value: string) => patch(r.id, {
    ...(key === 'type' ? { docType: (value || undefined) as ResourceType | undefined } : { [key]: value }),
    check: r.check?.filter((k) => k !== key),
  });

  // One file at a time keeps memory low on phones.
  const readQueue = useRef(Promise.resolve());
  const readDetails = (id: string, file: File) => {
    readQueue.current = readQueue.current.then(async () => {
      if (!rowsRef.current.some((r) => r.id === id)) return; // removed meanwhile
      const text = file.type === 'application/pdf' ? await readPdfText(file).catch(() => '') : '';
      // A failed check is not a duplicate: the upload repeats it and the server refuses an exact repeat anyway.
      const fileHash = await sha256Hex(file).catch(() => undefined);
      const duplicate = fileHash ? await NotesService.findDuplicate(fileHash).catch(() => null) : null;
      const details = detailsToRow(parsePaperDetails(text, file.name));
      // Compared with what was read from the file; the batch choices fill what was not found.
      const row = { ...rowsRef.current.find((r) => r.id === id)!, ...details };
      const b = batchRef.current;
      const target = rowTarget(row, b);
      const similar = duplicate ? [] : await NotesService.findSimilar({
        type: rowType(row, b.type), course: target.course, semester: target.semester, subjectCode: row.subjectCode,
        year: rowYear(row, rowType(row, b.type)), title: row.title,
      }).catch(() => []);
      patch(id, { ...details, fileHash, duplicate, similar });
    }).catch(() => patch(id, { reading: false }));
  };

  const batchRef = useRef({ type, course: joinCourse(mainCourse, division), semester });
  batchRef.current = { type, course: joinCourse(mainCourse, division), semester };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ACCEPT, multiple: true, maxSize: MAX_FILE_SIZE, disabled: busy,
    onDrop: (files: File[]) => {
      const before = rowsRef.current.length;
      const added = addToQueue(rowsRef.current, files);
      const fresh = added.rows.slice(before);
      update(() => [...added.rows.slice(0, before), ...fresh.map((r) => ({ ...r, reading: true }))]);
      fresh.forEach((r) => readDetails(r.id, r.file));
      if (added.skipped) toast.error(`${added.skipped} file(s) skipped: already added, or over the ${MAX_BULK_FILES} file limit.`);
    },
    onDropRejected: (rejected) => toast.error(`Not added (PDF or image, up to 15 MB): ${rejected.map((r) => r.file.name).join(', ')}`),
  } as any); // same cast as NotesUploadPage: v15 typings demand drag handlers

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  // Leaving the page inside the app stops the queue after the current file.
  const left = useRef(false);
  useEffect(() => { left.current = false; return () => { left.current = true; }; }, []);

  const targetOf = (r: BulkRow) => { const t = rowTarget(r, { course: joinCourse(mainCourse, division), semester }); return { course: t.course, semester: Number(t.semester) || 0 }; };

  if (isAuthLoading && !user) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: { pathname: location.pathname } }} />;

  const course = joinCourse(mainCourse, division);
  const divisions = DIVISIONS[mainCourse] ?? [];
  const maxSem = COURSE_METADATA[course]?.semesters ?? COURSE_METADATA[mainCourse]?.semesters ?? 8;
  const pending = rows.filter((r) => r.status !== 'done' && !r.duplicate);
  const doneCount = rows.filter((r) => r.status === 'done').length;
  const dupCount = rows.filter((r) => r.duplicate).length;
  const batch = { course, semester };
  const problem = !rows.length ? 'Add files to continue.' : rows.some((r) => r.reading) ? 'Reading details from your files…'
    : pending.some((r) => rowProblem(r, rowType(r, type), batch)) ? 'Fix the highlighted files.' : '';
  const toCheck = pending.filter((r) => r.check?.length).length;

  const start = async () => {
    if (busy || problem || !pending.length) return;
    setBusy(true);
    const meta = { stream: stream || null, description: '', tags: [] };
    const result = await runQueue(pending.map((r) => r.id), async (id) => {
      if (left.current) throw new Error('Stopped: you left the page.');
      const row = rowsRef.current.find((r) => r.id === id)!;
      // On retry the stored file is reused even if the type changed: only its storage folder differs.
      return publishNote(
        { file: row.file, fileHash: row.fileHash, uploadedUrl: row.uploadedUrl, onUploaded: (uploadedUrl) => patch(id, { uploadedUrl }) },
        { ...meta, type: rowType(row, type), course: rowTarget(row, batch).course, semester: Number(rowTarget(row, batch).semester), title: row.title.trim(), subjectCode: row.subjectCode, replacesId: row.similarOk ? row.similar?.[0]?.id : undefined, year: rowYear(row, rowType(row, type)), extraCourses: row.extraCourses ?? [] },
        { upload: uploadFile, thumb: async (f) => (f.type === 'application/pdf' ? renderPdfThumb(f) : null), create: NotesService.create, hash: sha256Hex, findDuplicate: NotesService.findDuplicate },
      ).catch((e) => { const duplicate = duplicateOf(e); if (duplicate) patch(id, { duplicate }); throw e; });
    }, patch);
    setBusy(false);
    if (left.current) return;
    if (result.stopped) toast.error('Stopped after repeated errors. Check the message on the failed files, then try again.');
    else if (result.failed) toast.error(`${result.done} uploaded, ${result.failed} failed.`);
    else toast.success(`${result.done} uploaded.`);
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-[720px] flex-col gap-4 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[22px] font-bold text-ink">Bulk upload</h1>
        <Link to="/notes/upload" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand hover:underline">Single upload</Link>
      </div>
      <p className="text-[15px] text-ink-muted">Type, course, semester, paper code and year are read from each file when possible. The choices below are used only where they were not found.</p>

      <fieldset disabled={busy} className="space-y-4">
        <div>
          <span className={label}>Type</span>
          <Segmented label="Type" options={TYPES.map((t) => ({ value: t, label: t }))} value={type} onChange={(v) => setType(v as ResourceType)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bulk-course" className={label}>Course</label>
            <select id="bulk-course" value={mainCourse} onChange={(e) => { setMainCourse(e.target.value); setDivision(''); setSemester(''); }} className={field}>
              <option value="">Select a course</option>
              {MAIN_COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="bulk-sem" className={label}>Semester</label>
            <select id="bulk-sem" value={semester} onChange={(e) => setSemester(e.target.value)} className={field}>
              <option value="">Select a semester</option>
              {Array.from({ length: maxSem }, (_, i) => i + 1).map((s) => <option key={s} value={s}>Semester {s}</option>)}
            </select>
          </div>
        </div>
        {divisions.length > 0 && (
          <div>
            <label htmlFor="bulk-division" className={label}>Subject combination</label>
            <select id="bulk-division" value={division} onChange={(e) => setDivision(e.target.value)} className={field}>
              <option value="">Not mentioned / common to all</option>
              {divisions.map((d) => <option key={d} value={d}>with {d}</option>)}
            </select>
          </div>
        )}
        <div>
          <span className={label}>For students of</span>
          <Segmented label="For students of" options={[{ value: '', label: 'All' }, ...STREAMS.map((x) => ({ value: x, label: x }))]} value={stream} onChange={setStream} />
        </div>
      </fieldset>

      <div {...getRootProps()} aria-disabled={busy} className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed p-4 text-center ${isDragActive ? 'border-brand bg-brand-soft' : 'border-line bg-surface'}`}>
        <input {...getInputProps()} aria-label="Choose PDFs or images" />
        <p className="text-[15px] font-semibold text-ink">{isDragActive ? 'Drop them here' : 'Tap to choose files, or drag them here'}</p>
        <p className="text-[13px] text-ink-muted">PDF or image, up to 15 MB each, {MAX_BULK_FILES} files at a time</p>
      </div>

      <ul className="flex-1 space-y-3">
        {rows.map((r, i) => {
          const locked = busy || r.status === 'done';
          const rowError = r.status === 'done' || r.reading || r.duplicate ? null : rowProblem(r, rowType(r, type), batch) ?? r.error ?? null;
          const maxRowSem = COURSE_METADATA[rowTarget(r, batch).course]?.semesters ?? 8;
          return (
            <li key={r.id} className={`space-y-2 rounded-card border bg-surface p-3 ${rowError ? 'border-danger' : 'border-line'}`}>
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-[13px] text-ink-muted">{i + 1}. {r.file.name}</p>
                {r.reading && <span role="status" className="text-[13px] text-ink-muted">Reading…</span>}
                {r.status === 'uploading' && <span role="status" className="text-[13px] font-semibold text-brand">Uploading…</span>}
                {r.status === 'done' && <Link to={`/notes/${r.noteId}`} target="_blank" className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-success"><CheckCircle2 className="h-4 w-4" aria-hidden />Uploaded</Link>}
                {!locked && <button type="button" aria-label={`Remove ${r.file.name}`} className="grid h-11 w-11 place-items-center" onClick={() => update((list) => list.filter((x) => x.id !== r.id))}><X className="h-4 w-4" /></button>}
              </div>
              {r.duplicate && (
                <p className="text-[13px] font-semibold text-ink">
                  {duplicateText(r.duplicate)}. It will be skipped. <Link to={`/notes/${r.duplicate.id}`} target="_blank" className="text-brand hover:underline">Open it</Link>
                </p>
              )}
              {!!r.similar?.length && r.status !== 'done' && (
                <SimilarUploads items={r.similar} accepted={!!r.similarOk} disabled={busy} cancelLabel="Skip this file"
                  onAccept={() => patch(r.id, { similarOk: true })} onCancel={() => update((list) => list.filter((x) => x.id !== r.id))} />
              )}
              {r.status !== 'done' && !r.reading && !r.duplicate && (
                <div className="flex flex-wrap gap-2">
                  <label className="w-36"><span className={small}>Type</span>
                    <select value={r.docType ?? ''} disabled={locked} onChange={(e) => edit(r, 'type', e.target.value)} className={field}>
                      <option value="">Same ({type})</option>
                      {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                  <label className="min-w-[200px] flex-1"><span className={small}>Title</span>
                    <input value={r.title} maxLength={200} disabled={locked} onChange={(e) => edit(r, 'title', e.target.value)} className={field} />
                  </label>
                  <label className="min-w-[200px] flex-1"><span className={small}>Course</span>
                    <select value={r.course ?? ''} disabled={locked} onChange={(e) => edit(r, 'course', e.target.value)} className={field}>
                      <option value="">{course ? `Same as above (${course})` : 'Same as above'}</option>
                      {NOTES_COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="w-36"><span className={small}>Semester</span>
                    <select value={r.semester ?? ''} disabled={locked} onChange={(e) => edit(r, 'semester', e.target.value)} className={field}>
                      <option value="">{semester ? `Same (${semester})` : 'Same as above'}</option>
                      {Array.from({ length: Math.max(maxRowSem, Number(r.semester) || 0) }, (_, n) => n + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <label className="w-36"><span className={small}>Paper code</span>
                    <input value={r.subjectCode} disabled={locked} onChange={(e) => edit(r, 'subjectCode', e.target.value.trim())} placeholder="optional" className={field} />
                  </label>
                  {rowType(r, type) === 'PYQ' && (
                    <label className="w-24"><span className={small}>Year</span>
                      <input inputMode="numeric" maxLength={4} disabled={locked} value={r.year ?? String(rowYear(r, 'PYQ') ?? '')} onChange={(e) => edit(r, 'year', e.target.value.replace(/\D/g, ''))} className={field} />
                    </label>
                  )}
                  <ExtraCourses value={r.extraCourses ?? []} disabled={locked} onChange={(v) => patch(r.id, { extraCourses: v })} main={targetOf(r)}
                    onMain={(m, rest) => patch(r.id, { course: m.course, semester: m.semester ? String(m.semester) : '', extraCourses: rest, check: r.check?.filter((k) => k !== 'course') })} />
                </div>
              )}
              {r.status !== 'done' && !r.duplicate && !!r.check?.length && <p className="text-[13px] font-semibold text-ink">⚠ Please check: {r.check.map((k) => CHECK_LABEL[k]).join(', ')}</p>}
              {rowError && <p role="alert" className="text-[13px] text-danger">{rowError}</p>}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 space-y-2 bg-canvas py-2">
        <p className="text-[13px] text-ink-muted" aria-live="polite">
          {rows.length ? `${doneCount} of ${rows.length - dupCount} uploaded. ` : ''}{dupCount ? `${dupCount} already on the site, skipped. ` : ''}{pending.length || !rows.length ? problem || (toCheck ? `${toCheck} file(s) marked ⚠. Check them before uploading.` : '') : 'All done. Student uploads go live after review.'}
        </p>
        <div className="flex gap-2">
          {doneCount + dupCount > 0 && <Button variant="secondary" disabled={busy} onClick={() => update((list) => list.filter((r) => r.status !== 'done' && !r.duplicate))}>Clear finished</Button>}
          <Button className="flex-1" loading={busy} disabled={!!problem || !pending.length} onClick={start}>
            {pending.some((r) => r.status === 'failed') ? `Upload remaining ${pending.length}` : `Upload ${pending.length || ''} file${pending.length === 1 ? '' : 's'}`}
          </Button>
        </div>
      </div>
    </main>
  );
}
