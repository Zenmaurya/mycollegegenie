import { test } from 'node:test';
import assert from 'node:assert';
import { sha256Hex } from './fileHash';
import { MAX_BULK_FILES, addToQueue, detailsToRow, publishNote, rowTarget, rowType, rowProblem, rowYear, runQueue, type NoteMeta, type PublishDeps } from './publishNote';

const meta: NoteMeta = { type: 'PYQ', title: 'Micro 2023', description: '', course: 'B.Com. (Hons.)', semester: 2, subjectCode: 'C1', year: 2023, stream: null, tags: [] };
const pdf = (name = 'a.pdf') => new File(['x'], name, { type: 'application/pdf' });

function fake(over: Partial<PublishDeps> = {}) {
  const calls = { folders: [] as string[], created: [] as any[] };
  const deps: PublishDeps = {
    upload: async (_f, folder) => { calls.folders.push(folder); return `url-${folder}`; },
    thumb: async () => ({ blob: new Blob(['t'], { type: 'image/webp' }), pageCount: 3 }),
    create: async (input) => { calls.created.push(input); return 'id-1'; },
    ...over,
  };
  return { calls, deps };
}

test('uploads the file and thumbnail, then creates the note', async () => {
  const { calls, deps } = fake();
  assert.strictEqual(await publishNote({ file: pdf() }, meta, deps), 'id-1');
  assert.deepStrictEqual(calls.folders, ['pyqs', 'thumbnails']);
  const input = calls.created[0];
  assert.deepStrictEqual([input.link, input.directDownloadLink, input.thumbnailUrl, input.pageCount, input.subCategory], ['url-pyqs', 'url-pyqs', 'url-thumbnails', 3, 'PYQs']);
});

test('a retry reuses the already uploaded file', async () => {
  const { calls, deps } = fake();
  let saved = '';
  const failing = { ...deps, create: async () => { throw new Error('create fail'); } };
  await assert.rejects(publishNote({ file: pdf(), onUploaded: (u) => { saved = u; } }, meta, failing), /create fail/);
  await publishNote({ file: pdf(), uploadedUrl: saved }, meta, deps);
  assert.strictEqual(calls.folders.filter((f) => f === 'pyqs').length, 1);
});

test('a thumbnail failure does not block publishing; page_count over the API limit is dropped', async () => {
  const broken = fake({ thumb: async () => { throw new Error('bad pdf'); } });
  await publishNote({ file: pdf() }, meta, broken.deps);
  assert.strictEqual(broken.calls.created[0].thumbnailUrl, null);
  const huge = fake({ thumb: async () => ({ blob: new Blob(['t']), pageCount: 2001 }) });
  await publishNote({ file: pdf() }, meta, huge.deps);
  assert.strictEqual(huge.calls.created[0].pageCount, null);
});

test('links skip upload; only direct file links get a download link', async () => {
  const { calls, deps } = fake();
  await publishNote({ link: 'https://x.com/a.pdf' }, meta, deps);
  await publishNote({ link: 'https://youtu.be/abc' }, meta, deps);
  assert.deepStrictEqual(calls.folders, []);
  assert.deepStrictEqual(calls.created.map((c) => c.directDownloadLink), ['https://x.com/a.pdf', '']);
});

test('queue skips repeats and stops at the batch limit', () => {
  const same = pdf('a.pdf');
  const first = addToQueue([], [same, same, pdf('Eco_2022.pdf')]);
  assert.deepStrictEqual(first.rows.map((r) => r.title), ['a', 'Eco 2022']);
  assert.strictEqual(first.skipped, 1);
  const full = addToQueue(first.rows, Array.from({ length: MAX_BULK_FILES }, (_, i) => pdf(`f${i}.pdf`)));
  assert.strictEqual(full.rows.length, MAX_BULK_FILES);
  assert.strictEqual(full.skipped, 2);
});

test('PYQ year follows the title until edited, and is validated', () => {
  const [row] = addToQueue([], [pdf('Eco_2022.pdf')]).rows;
  assert.strictEqual(rowYear(row, 'PYQ'), 2022);
  assert.strictEqual(rowYear(row, 'Note'), null);
  assert.strictEqual(rowYear({ ...row, year: '' }, 'PYQ'), null);
  assert.strictEqual(rowProblem({ ...row, year: '1999' }, 'PYQ'), 'Year must be between 2010 and 2035.');
  assert.strictEqual(rowProblem({ ...row, title: '  ' }, 'Note'), 'Add a title.');
  assert.strictEqual(rowProblem(row, 'PYQ'), null);
});

test('details read from a file fill its row; the batch choice covers what was not found', () => {
  const [row] = addToQueue([], [pdf('scan.pdf')]).rows;
  const filled = { ...row, ...detailsToRow({ subject: { value: 'Costing', sure: true }, year: { value: 2022, sure: true }, semester: { value: 4, sure: false } }) };
  assert.deepStrictEqual([filled.title, filled.year, filled.semester, filled.check], ['Costing 2022', '2022', '4', ['semester']]);
  assert.deepStrictEqual(rowTarget(filled, { course: 'BMS', semester: '1' }), { course: 'BMS', semester: '4' });
  assert.strictEqual(rowProblem(filled, 'PYQ', { course: '', semester: '' }), 'Pick a course.');
  assert.strictEqual(rowProblem(filled, 'PYQ', { course: 'BMS', semester: '' }), null);
  assert.strictEqual({ ...row, ...detailsToRow({}) }.title, 'scan');
});

test('one failed file does not stop the rest, three failures in a row do', async () => {
  const log: string[] = [];
  const run = (ids: string[], bad: string[]) => runQueue(ids, async (id) => { if (bad.includes(id)) throw new Error(`no ${id}`); return `n-${id}`; },
    (id, patch) => { log.push(`${id}:${patch.status}`); });
  assert.deepStrictEqual(await run(['1', '2', '3'], ['2']), { done: 2, failed: 1, stopped: false });
  log.length = 0;
  assert.deepStrictEqual(await run(['1', '2', '3', '4'], ['1', '2', '3', '4']), { done: 0, failed: 3, stopped: true });
  assert.ok(!log.some((l) => l.startsWith('4:')));
});

test('a type read from the file wins over the batch type for that row only', () => {
  const [row] = addToQueue([], [pdf('book.pdf')]).rows;
  const filled = { ...row, ...detailsToRow({ type: { value: 'Book', sure: false } }) };
  assert.deepStrictEqual([rowType(filled, 'PYQ'), rowType(row, 'PYQ'), filled.check], ['Book', 'PYQ', ['type']]);
});

test('a file already on the site is not uploaded again; the queue keeps going past duplicates', async () => {
  const { calls, deps } = fake({ hash: async () => 'h1', findDuplicate: async (h) => (h === 'h1' ? { id: 'old', title: 'Old', status: 'live' } : null) });
  await assert.rejects(publishNote({ file: pdf() }, meta, deps), (e: any) => e.duplicate?.id === 'old');
  assert.deepStrictEqual([calls.folders, calls.created], [[], []]);
  const fresh = fake({ hash: async () => 'h2', findDuplicate: async () => null });
  await publishNote({ file: pdf() }, meta, fresh.deps);
  assert.strictEqual(fresh.calls.created[0].fileHash, 'h2');
  const dup = Object.assign(new Error('dup'), { duplicate: { id: 'x', title: 'X', status: 'live' } });
  const res = await runQueue(['1', '2', '3', '4'], async (id) => { if (id !== '4') throw dup; return 'n'; }, () => {});
  assert.deepStrictEqual(res, { done: 1, failed: 3, stopped: false });
});

test('a row that looks like an existing upload waits for a decision', () => {
  const [row] = addToQueue([], [pdf('a.pdf')]).rows;
  const similar = [{ id: 'old' } as any];
  assert.match(rowProblem({ ...row, similar }, 'Book') ?? '', /may already be on the site/);
  assert.strictEqual(rowProblem({ ...row, similar, similarOk: true }, 'Book'), null);
});

test('sha256Hex matches the standard digest', async () => {
  assert.strictEqual(await sha256Hex(new Blob(['abc'])), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
