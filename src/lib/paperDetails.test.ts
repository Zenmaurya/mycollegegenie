import { test } from 'node:test';
import assert from 'node:assert';
import { allSure, parsePaperDetails } from './paperDetails';

const HEADER = `[This question paper contains 4 printed pages.]
Your Roll No..............
Sr. No. of Question Paper : 1234          H
Unique Paper Code        : 22411101
Name of the Paper        : Financial Accounting
Name of the Course       : B.Com. (Hons.)
Semester                 : III
Duration : 3 Hours       Maximum Marks : 75
May-June 2023
`;
const values = (d: ReturnType<typeof parsePaperDetails>) => Object.fromEntries(Object.entries(d).map(([k, f]) => [k, f!.value]));

test('reads every field from a labelled question paper header, all sure', () => {
  const d = parsePaperDetails(HEADER, 'scan001.pdf');
  assert.deepStrictEqual(values(d), { type: 'PYQ', course: 'B.Com. (Hons.)', semester: 3, subjectCode: '22411101', subject: 'Financial Accounting', year: 2023 });
  assert.ok(Object.values(d).every((f) => f!.sure));
  assert.ok(allSure(d));
});

test('understands the common ways of writing course and semester', () => {
  const read = (t: string) => values(parsePaperDetails(t, 'x.pdf'));
  assert.strictEqual(read('Name of the Course : B.A. (H) Economics').course, 'B.A. (Hons.) Economics');
  assert.strictEqual(read('Course: B Com (Honours)').course, 'B.Com. (Hons.)');
  assert.strictEqual(read('Course : B.A. Programme with English').course, 'B.A. Programme with English');
  assert.strictEqual(read('Course : BMS').course, 'Bachelor of Management Studies (BMS)');
  assert.strictEqual(read('Course : BBA (FIA)').course, 'Bachelor of Business Administration (Financial Investment Analysis) [BBA(FIA)]');
  for (const s of ['Semester - IV', 'IV Semester', '4th Sem', 'Sem-4', 'SEMESTER : 4']) assert.strictEqual(read(s).semester, 4, s);
});

test('does not mistake ordinary words for details', () => {
  const d = parsePaperDetails('Semester Examination, 2023\nSemester Instructions for candidates\nThe course of history. As per CBCS 2015.', 'notes.pdf');
  assert.strictEqual(d.semester, undefined);
  assert.strictEqual(d.course, undefined);
  assert.strictEqual(d.subjectCode, undefined);
  assert.strictEqual(d.year, undefined);
});

test('shared papers, conflicts and impossible values are only "check", never "sure"', () => {
  const shared = parsePaperDetails('Name of the Course : B.Com. (Hons.) / B.A. (Hons.) Economics\nSemester : III/V', 'x.pdf');
  assert.strictEqual(shared.course!.sure, false);
  assert.strictEqual(shared.semester!.sure, false);
  const conflict = parsePaperDetails(HEADER, 'FA_sem5_2021.pdf');
  assert.deepStrictEqual([conflict.semester, conflict.year], [{ value: 3, sure: false }, { value: 2023, sure: false }]);
  assert.strictEqual(parsePaperDetails('Name of the Course : B.Com. (Hons.)\nSemester : 9', 'x.pdf').semester!.sure, false);
  assert.strictEqual(parsePaperDetails('May 1998', 'x.pdf').year, undefined);
  assert.ok(!allSure(shared));
});

test('a scan with no text falls back to the file name, marked "check"', () => {
  const d = parsePaperDetails('', 'BCom (Hons) Sem-3 Accounting 2022.pdf');
  assert.deepStrictEqual(d.course, { value: 'B.Com. (Hons.)', sure: false });
  assert.deepStrictEqual(d.semester, { value: 3, sure: false });
  assert.deepStrictEqual(d.year, { value: 2022, sure: false });
  assert.deepStrictEqual(parsePaperDetails('', 'IMG_20230501.pdf'), {});
});

// Cover and index text as it comes out of real DU distance-education books (names and emails left out).
const COVER = (...lines: string[]) => ['Department of Distance and', 'Continuing Education', 'University of Delhi', ...lines, 'Editorial Board', '(c) Department of Distance and Continuing Education', '1st edition: 2022', 'School of Open Learning, University of Delhi', ''].join('\n');
const MANAGEMENT = COVER('Bachelor of Management Studies', 'Course Credit - 4', 'As per the UGCF - 2022 and National Education Policy 2020', 'Semester-I', 'Discipline Specific Core (DSC-1)') + 'INDEX\nLesson-1: Introduction to management\n';
const ACCOUNTING = COVER('Bachelor of Business Administration', '(Financial Investment Analysis)', 'Course Credit - 4', 'Semester-I', 'Discipline Specific Core (DSC-1)', 'Bachelor of Management Studies', 'Discipline Specific Core (DSC-3)') + 'Financial Accounting and Analysis\nINDEX\n';

test('study material: one course on the cover is sure; the subject comes from the file name', () => {
  const d = parsePaperDetails(MANAGEMENT, 'DSC-1 Fundamental of Management.pdf');
  assert.deepStrictEqual(d.course, { value: 'Bachelor of Management Studies (BMS)', sure: true });
  assert.deepStrictEqual(d.semester, { value: 1, sure: true });
  assert.deepStrictEqual(d.type, { value: 'Book', sure: false });
  assert.deepStrictEqual(d.subject, { value: 'Fundamental of Management', sure: false }); // not printed in the book
  assert.deepStrictEqual([d.year, d.subjectCode], [undefined, undefined]); // edition year and DSC number are neither
});

test('study material: a subject also printed inside is sure; a book shared by two courses needs a check', () => {
  const d = parsePaperDetails(ACCOUNTING, 'DSC-3 Financial Accounting and Analysis  -1.pdf');
  assert.deepStrictEqual(d.subject, { value: 'Financial Accounting and Analysis', sure: true });
  assert.strictEqual(d.course!.sure, false);
});

test('a file name that says nothing gives no subject', () => {
  for (const name of ['scan001.pdf', 'DSC-1.pdf', 'document (2).pdf', 'IMG 20230501.pdf']) assert.strictEqual(parsePaperDetails(MANAGEMENT, name).subject, undefined, name);
  assert.strictEqual(parsePaperDetails(MANAGEMENT, 'GE_2 Business Economics Part-2 (1).pdf').subject!.value, 'Business Economics Part-2');
});
