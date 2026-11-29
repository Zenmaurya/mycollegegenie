import { test } from 'node:test';
import assert from 'node:assert';
import { cleanExtraCourses, extraCoursesLabel, makeMainCourse, mapNote } from './notes';
import { parsePaperDetails } from './paperDetails';
import { addToQueue, detailsToRow, publishNote, type NoteMeta, type PublishDeps } from './publishNote';

test('extra courses drop blanks, repeats and the main course; semester 0 follows the main one', () => {
  const list = [{ course: '', semester: 2 }, { course: 'Main', semester: 1 }, { course: 'BMS', semester: 0 }, { course: 'BMS', semester: 5 }, { course: 'B.Com. (Hons.)', semester: 4 }];
  assert.deepStrictEqual(cleanExtraCourses(list, 'Main', 3), [{ course: 'BMS', semester: 3 }, { course: 'B.Com. (Hons.)', semester: 4 }]);
  assert.strictEqual(cleanExtraCourses(Array.from({ length: 9 }, (_, i) => ({ course: `C${i}`, semester: 1 })), 'Main', 1).length, 5);
});

test('an extra course can swap places with the main one without losing either', () => {
  assert.deepStrictEqual(makeMainCourse({ course: 'A', semester: 1 }, [{ course: 'B', semester: 3 }, { course: 'C', semester: 0 }], 0),
    { course: 'B', semester: 3, extras: [{ course: 'A', semester: 1 }, { course: 'C', semester: 0 }] });
  assert.strictEqual(makeMainCourse({ course: 'A', semester: 2 }, [{ course: 'B', semester: 0 }], 0).semester, 2);
});

test('a book shared by two courses reports the other course, and the bulk row gets it', () => {
  const d = parsePaperDetails('Department of Distance and Continuing Education\nBachelor of Business Administration\n(Financial Investment Analysis)\nSemester-I\nBachelor of Management Studies\n', 'x.pdf');
  assert.deepStrictEqual(d.course!.others, ['Bachelor of Management Studies (BMS)']);
  const [row] = addToQueue([], [new File(['x'], 'x.pdf')]).rows;
  assert.deepStrictEqual({ ...row, ...detailsToRow(d) }.extraCourses, [{ course: 'Bachelor of Management Studies (BMS)', semester: 0 }]);
});

test('publishing sends cleaned extra courses', async () => {
  let sent: any;
  const deps: PublishDeps = { upload: async () => 'u', thumb: async () => null, create: async (i) => { sent = i; return 'id'; } };
  const meta: NoteMeta = { type: 'Book', title: 't', description: '', course: 'A', semester: 2, subjectCode: '', year: null, stream: null, tags: [], extraCourses: [{ course: 'B', semester: 0 }, { course: 'A', semester: 1 }] };
  await publishNote({ link: 'https://x.test/a.pdf' }, meta, deps);
  assert.deepStrictEqual(sent.extraCourses, [{ course: 'B', semester: 2 }]);
});

test('API rows become extraCourses; the card label lists them briefly', () => {
  assert.deepStrictEqual(mapNote({ id: '1', title: 't', type: 'Book', extra_courses: [{ course: 'Bachelor of Management Studies (BMS)', semester: 1 }] }).extraCourses, [{ course: 'Bachelor of Management Studies (BMS)', semester: 1 }]);
  assert.deepStrictEqual(mapNote({ id: '1', title: 't', type: 'Book' }).extraCourses, []);
  assert.strictEqual(extraCoursesLabel([{ course: 'Bachelor of Management Studies (BMS)', semester: 1 }]), 'BMS (Sem 1)');
});
