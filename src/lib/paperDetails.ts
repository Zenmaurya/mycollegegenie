/**
 * Reads upload-form details out of a paper's first pages, with plain rules (free, runs in the browser).
 * sure: read from the document and nothing contradicts it. Otherwise the user should check it.
 * Nothing is guessed: a field that is not found is left out.
 * shortcut: rules for DU-style headers; scans and unusual layouts need OCR or AI, add when budget or samples justify it.
 */
import { COURSE_METADATA } from '../constants';
import type { ResourceType } from '../types';
import { NOTES_COURSES, yearFromTitle } from './notes';

/** others: further matches in the same text (a book shared by two courses). */
export type Found<T> = { value: T; sure: boolean; others?: T[] };
export type PaperDetails = {
  type?: Found<ResourceType>; course?: Found<string>; semester?: Found<number>;
  subjectCode?: Found<string>; subject?: Found<string>; year?: Found<number>;
};

const normalize = (s: string) => ` ${s.toLowerCase()
  .replace(/\bhonou?rs\b|\(\s*h\s*\)/g, ' hons ')
  .replace(/\bprog(ram|ramme)?\b/g, 'programme')
  .replace(/\./g, ' ')
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\b([bm]) (a|com|sc|tech)\b/g, '$1$2')
  .trim()} `;

// Generic groups whose short names are ordinary words; only their full name counts.
const NO_SHORT = ['sec', 'aec', 'vac'];
const COURSE_KEYS = NOTES_COURSES.flatMap((course) => {
  const keys = [normalize(course)];
  const m = /^(.*?)\s*[([]((?:[A-Z][A-Za-z.]*(?:\([A-Z]+\))?))[)\]]$/.exec(course);
  if (m) {
    keys.push(normalize(m[1]));
    if (!NO_SHORT.includes(m[2].toLowerCase())) keys.push(normalize(m[2]));
  }
  return [...new Set(keys)].map((key) => ({ course, key }));
}).sort((a, b) => b.key.length - a.key.length);

/** Longest names win; a second, separate course in the same text makes it ambiguous. */
function findCourse(text: string): Found<string> | undefined {
  let rest = normalize(text);
  const hits: string[] = [];
  for (const { course, key } of COURSE_KEYS) {
    if (!rest.includes(key)) continue;
    rest = rest.split(key).join(' | ');
    if (!hits.includes(course)) hits.push(course);
  }
  return hits.length ? { value: hits[0], sure: hits.length === 1, ...(hits.length > 1 ? { others: hits.slice(1) } : {}) } : undefined;
}

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const NUM = '(?:10|[1-9]|VIII|VII|VI|IV|IX|III|II|I|V|X)';
const SEM = '[Ss](?:EM(?:ESTER)?|em(?:ester)?)';
const LIST = `${NUM}(?:st|nd|rd|th)?(?:\\s*[/&,]\\s*${NUM}(?:st|nd|rd|th)?)*`;
const SEM_PATTERNS = [
  new RegExp(`\\b${SEM}(?![a-z])\\.?\\s*(?:No\\.?)?\\s*[:\\-–—]?\\s*(${LIST})(?![A-Za-z0-9])`, 'g'),
  new RegExp(`(?<![A-Za-z0-9/.])(${LIST})\\s*[-–]?\\s*${SEM}\\b`, 'g'),
];

function findSemester(text: string): Found<number> | undefined {
  const found: number[] = [];
  for (const re of SEM_PATTERNS) {
    for (const m of text.matchAll(re)) {
      for (const n of m[1].match(new RegExp(NUM, 'g')) ?? []) found.push(ROMAN[n] ?? Number(n));
    }
    if (found.length) break;
  }
  return found.length ? { value: found[0], sure: new Set(found).size === 1 } : undefined;
}

const CODE = /(?:Unique\s*Paper\s*Code|\bU\.?P\.?C\.?|Paper\s*Code|Subject\s*Code)\s*(?:No\.?)?\s*[:\-–—.]*\s*([A-Z]{0,4}[- ]?\d{4,10}[A-Z]?)/i;
const SUBJECT = /(?:(?:Name|Title)\s+of\s+(?:the\s+)?(?:Paper|Subject)|(?:Paper|Subject)\s+Name)\s*[:\-–—]+\s*([^\n]{3,150})/i;
const COURSE_LINE = /(?:Name\s+of\s+(?:the\s+)?(?:Course|Programme)|\bCourse|\bProgramme)\s*[:\-–—]+\s*([^\n]+)/i;
const SESSION = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b\.?(?:\s*[-/–]\s*[A-Za-z]+\.?)?\s*[-,/]?\s*(20\d\d)\b/i;

const inRange = (y: number) => y >= 2010 && y <= 2035;
/** The file name backs up the document: agreeing keeps it sure, disagreeing does not. */
function merge<T>(doc: Found<T> | undefined, name: Found<T> | undefined): Found<T> | undefined {
  if (!doc) return name && { value: name.value, sure: false };
  return { ...doc, sure: doc.sure && (!name || name.value === doc.value) };
}

// DU distance-education books: the cover names no subject, so it comes from the file name.
const STUDY_MATERIAL = /department\s+of\s+distance|discipline\s+specific\s+core|self[\s-]+learning\s+material/i;
function subjectFromName(name: string): string | undefined {
  const s = name
    .replace(/^\s*(?:DSC|DSE|GE|SEC|AEC|VAC)\b[\s.\-–]*\d*(?:\.\d+)?[\s.\-–]*/i, '')
    .replace(/(?<!\b(?:part|paper|vol|volume|unit))\s*(?:-\s*\d{1,2}|\(\s*\d{1,2}\s*\))\s*$/i, '') // download copy suffix
    .replace(/\s+/g, ' ').trim();
  const generic = /^(?:scan|img|image|document|doc|file|download|untitled|new|book|notes?)\b[\s\d]*$/i;
  return /[A-Za-z]{4}/.test(s) && s.includes(' ') && !generic.test(s) ? s : undefined;
}

export function parsePaperDetails(text: string, filename: string): PaperDetails {
  const head = text.slice(0, 2500); // details sit at the top; question text below only misleads
  const name = filename.replace(/\.[^.]+$/, '').replace(/_/g, ' ');

  const line = COURSE_LINE.exec(head)?.[1];
  const labelled = line ? findCourse(line) : undefined;
  const loose = labelled ? undefined : findCourse(head.slice(0, 800));
  const book = STUDY_MATERIAL.test(head);
  // An unlabelled course name is only trusted on a study material cover, which lists its courses.
  const course = merge(labelled ?? (loose && { ...loose, sure: book && loose.sure }), findCourse(name));

  const semester = merge(findSemester(head), findSemester(name));
  if (semester && course && semester.value > (COURSE_METADATA[course.value]?.semesters ?? 10)) semester.sure = false;

  const session = SESSION.exec(head)?.[1];
  const nameYear = yearFromTitle(name);
  const year = merge(
    session && inRange(Number(session)) ? { value: Number(session), sure: true } : undefined,
    nameYear && inRange(nameYear) ? { value: nameYear, sure: true } : undefined,
  );

  const code = CODE.exec(head)?.[1].replace(/\s/g, '');
  const printed = SUBJECT.exec(head)?.[1].split(/\s{3,}/)[0].replace(/[\s:;,.\-–—]+$/, '').trim();
  const named = !printed && book ? subjectFromName(name) : undefined;
  const subject: Found<string> | undefined = printed ? { value: printed.slice(0, 150), sure: true }
    : named ? { value: named.slice(0, 150), sure: normalize(text).includes(normalize(named)) } : undefined;

  const type: Found<ResourceType> | undefined = /unique\s*paper\s*code|your\s*roll\s*no/i.test(head) ? { value: 'PYQ', sure: true }
    : book ? { value: 'Book', sure: false }
    : /question\s*paper/i.test(head) ? { value: 'PYQ', sure: true }
    : /\bsyllabus\b/i.test(head.slice(0, 300)) ? { value: 'Syllabus', sure: false } : undefined;

  const out: PaperDetails = {
    type, course, semester, subjectCode: code ? { value: code, sure: true } : undefined,
    subject, year,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}

export function suggestedTitle(d: PaperDetails): string | null {
  return d.subject ? [d.subject.value, d.year?.value].filter(Boolean).join(' ').slice(0, 200) : null;
}

/** Enough to skip typing: the required fields are all present and none needs a check. */
export function allSure(d: PaperDetails): boolean {
  return !!(d.course?.sure && d.semester?.sure && d.subject?.sure) && Object.values(d).every((f) => f.sure);
}
