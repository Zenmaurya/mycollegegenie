/**
 * Publishing one note, shared by single and bulk upload, plus the bulk queue.
 * Network and pdf code come in as deps so this runs in node:test.
 */
import type { ResourceType } from '../types';
import type { NoteInput } from '../services/notesService';
import { cleanExtraCourses, titleFromFilename, yearFromTitle } from './notes';
import type { ExtraCourse, Resource } from '../types';
import { suggestedTitle, type PaperDetails } from './paperDetails';

export const MAX_FILE_SIZE = 15 * 1024 * 1024; // same limit as the API
export const MAX_BULK_FILES = 50;
const MAX_FAILURES_IN_A_ROW = 3;

export const ACCEPT = {
  'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'], 'image/gif': ['.gif'],
};
const SUBCATEGORY: Record<ResourceType, string> = { Note: 'Lecture Notes', PYQ: 'PYQs', Book: 'Reference Books', Syllabus: 'Syllabus', Playlist: 'Lecture Notes' };
const FOLDER: Record<ResourceType, 'notes' | 'pyqs' | 'books' | 'resources'> = { Note: 'notes', PYQ: 'pyqs', Book: 'books', Syllabus: 'resources', Playlist: 'resources' };
export const subCategoryOf = (type: ResourceType) => SUBCATEGORY[type];
const DIRECT_EXT = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.gif'];

export type Thumb = { blob: Blob; pageCount: number };
export type NoteMeta = Pick<NoteInput, 'type' | 'title' | 'description' | 'course' | 'semester' | 'subjectCode' | 'tags'> & {
  year: number | null; stream: string | null; subject?: string; extraCourses?: ExtraCourse[]; replacesId?: string;
};
export type PublishDeps = {
  upload(file: File, folder: 'notes' | 'pyqs' | 'books' | 'resources' | 'thumbnails', meta?: { course?: string; subject?: string; subjectCode?: string }, onProgress?: (percent: number) => void): Promise<string>;
  thumb(file: File): Promise<Thumb | null>;
  create(input: NoteInput): Promise<string>;
  /** Both optional: without them no duplicate check is made (the server still refuses an exact repeat). */
  hash?(file: File): Promise<string>;
  findDuplicate?(hash: string): Promise<Duplicate | null>;
};
export type Duplicate = { id: string; title: string; status: 'live' | 'in_review' | 'hidden' };
export const duplicateText = (d: Duplicate) =>
  `Already on the site${d.status === 'live' ? '' : d.status === 'in_review' ? ' (waiting for review)' : ' (hidden)'}: ${d.title}`;
/** The duplicate behind an error, from our own check or the server's 409. */
export const duplicateOf = (e: unknown): Duplicate | null => (e as any)?.duplicate ?? (e as any)?.data?.duplicate ?? null;
/** uploadedUrl: set on a retry whose file already reached storage, so it is not sent twice. */
export type NoteSource = { file?: File | null; link?: string; uploadedUrl?: string; fileHash?: string; onUploaded?: (url: string) => void; onProgress?: (percent: number) => void };

export async function publishNote(source: NoteSource, meta: NoteMeta, deps: PublishDeps): Promise<string> {
  const { file } = source;
  const link = (source.link ?? '').trim();
  const { subject, ...fields } = meta;
  let finalLink = link;
  let thumbnailUrl: string | null = null;
  let pageCount: number | null = null;
  const fileHash = file && deps.hash ? source.fileHash ?? await deps.hash(file) : undefined;
  if (fileHash && deps.findDuplicate) {
    const duplicate = await deps.findDuplicate(fileHash);
    if (duplicate) throw Object.assign(new Error(duplicateText(duplicate)), { duplicate });
  }
  if (file) {
    finalLink = source.uploadedUrl || await deps.upload(file, FOLDER[meta.type], { course: meta.course, subject: subject ?? meta.title, subjectCode: meta.subjectCode }, source.onProgress);
    source.onUploaded?.(finalLink);
    try { // a thumbnail failure never blocks publishing
      const t = await deps.thumb(file);
      if (t) {
        pageCount = t.pageCount > 2000 ? null : t.pageCount; // API rejects page_count > 2000
        // Safari returns PNG for WebP requests: upload with the blob's real type.
        const ext = t.blob.type === 'image/webp' ? 'webp' : t.blob.type === 'image/jpeg' ? 'jpg' : 'png';
        thumbnailUrl = await deps.upload(new File([t.blob], `thumb.${ext}`, { type: t.blob.type }), 'thumbnails');
      }
    } catch (e) { console.warn('[notes upload] thumbnail failed', e); }
  }
  const isDirectLink = !file && DIRECT_EXT.some((ext) => link.toLowerCase().endsWith(ext));
  return deps.create({
    ...fields, extraCourses: cleanExtraCourses(meta.extraCourses ?? [], meta.course, meta.semester),
    subCategory: SUBCATEGORY[meta.type], link: finalLink,
    directDownloadLink: file ? finalLink : isDirectLink ? link : '', thumbnailUrl, pageCount, ...(fileHash ? { fileHash } : {}),
  });
}

/** year: null follows the title; '' means the user cleared it. */
export type BulkRow = {
  id: string; file: File; title: string; subjectCode: string; year: string | null;
  status: 'ready' | 'uploading' | 'done' | 'failed'; error?: string; uploadedUrl?: string; noteId?: string;
  fileHash?: string; duplicate?: Duplicate | null;
  /** Live uploads that look like the same paper; similarOk = the user chose to upload anyway. */
  similar?: Resource[]; similarOk?: boolean;
  /** '' or unset: use the course/semester chosen for the whole batch. */
  course?: string; semester?: string; reading?: boolean; check?: CheckField[]; docType?: ResourceType; extraCourses?: ExtraCourse[];
};
export type CheckField = 'type' | 'course' | 'semester' | 'title' | 'subjectCode' | 'year';
export const rowType = (row: BulkRow, batchType: ResourceType): ResourceType => row.docType ?? batchType;

/** What was read from a file, as row changes. check lists the filled fields the user should look at. */
export function detailsToRow(d: PaperDetails): Partial<BulkRow> {
  const found = { type: d.type, course: d.course, semester: d.semester, title: d.subject, subjectCode: d.subjectCode, year: d.year };
  const title = suggestedTitle(d);
  return {
    reading: false,
    ...(d.type ? { docType: d.type.value } : {}),
    ...(title ? { title } : {}),
    ...(d.subjectCode ? { subjectCode: d.subjectCode.value } : {}),
    ...(d.year ? { year: String(d.year.value) } : {}),
    ...(d.course ? { course: d.course.value } : {}),
    ...(d.course?.others ? { extraCourses: d.course.others.map((course) => ({ course, semester: 0 })) } : {}),
    ...(d.semester ? { semester: String(d.semester.value) } : {}),
    check: (Object.keys(found) as CheckField[]).filter((k) => found[k] && !found[k]!.sure),
  };
}
export const rowTarget = (row: BulkRow, batch: { course: string; semester: string }) =>
  ({ course: row.course || batch.course, semester: row.semester || batch.semester });

const fileKey = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

export function addToQueue(rows: BulkRow[], files: File[]): { rows: BulkRow[]; skipped: number } {
  const out = [...rows];
  const seen = new Set(rows.map((r) => fileKey(r.file)));
  let skipped = 0;
  for (const file of files) {
    if (seen.has(fileKey(file)) || out.length >= MAX_BULK_FILES) { skipped += 1; continue; }
    seen.add(fileKey(file));
    out.push({ id: crypto.randomUUID(), file, title: titleFromFilename(file.name).slice(0, 200), subjectCode: '', year: null, status: 'ready' });
  }
  return { rows: out, skipped };
}

export function rowYear(row: BulkRow, type: ResourceType): number | null {
  if (type !== 'PYQ') return null;
  if (row.year === null) return yearFromTitle(row.title);
  return row.year ? Number(row.year) : null;
}

export function rowProblem(row: BulkRow, type: ResourceType, batch?: { course: string; semester: string }): string | null {
  if (!row.title.trim()) return 'Add a title.';
  if (row.similar?.length && !row.similarOk) return 'This may already be on the site: skip it or upload it as a better version.';
  if (batch) {
    const target = rowTarget(row, batch);
    if (!target.course) return 'Pick a course.';
    if (!target.semester) return 'Pick a semester.';
  }
  const year = rowYear(row, type);
  return year != null && (year < 2010 || year > 2035) ? 'Year must be between 2010 and 2035.' : null;
}

/** One at a time. Stops after repeated failures (offline, signed out, rate limit); the rest stay ready. */
export async function runQueue(ids: string[], publish: (id: string) => Promise<string>, patch: (id: string, change: Partial<BulkRow>) => void) {
  let done = 0, failed = 0, inARow = 0;
  for (const id of ids) {
    patch(id, { status: 'uploading', error: undefined });
    try {
      patch(id, { status: 'done', noteId: await publish(id) });
      done += 1; inARow = 0;
    } catch (e) {
      patch(id, { status: 'failed', error: e instanceof Error ? e.message : 'Upload failed.' });
      failed += 1;
      inARow = duplicateOf(e) ? 0 : inARow + 1; // a duplicate is the file's problem, not the connection's
      if (inARow >= MAX_FAILURES_IN_A_ROW) return { done, failed, stopped: done + failed < ids.length };
    }
  }
  return { done, failed, stopped: false };
}
