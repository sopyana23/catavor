import test from 'node:test';
import assert from 'node:assert/strict';
import { processBatchProductPhotoSelections, snapshotSelectedFiles } from './batchProductPhotos.ts';

function fakeFile(name: string, size: number, type: string): File {
  return { name, size, type } as unknown as File;
}

test('snapshotSelectedFiles captures files independently of live DOM resets', () => {
  const f1 = fakeFile('hoodie-1.jpg', 1024, 'image/jpeg');
  const f2 = fakeFile('hoodie-2.png', 2048, 'image/png');
  const liveLike = [f1, f2];
  const snap = snapshotSelectedFiles(liveLike);
  liveLike.length = 0; // simulate clearing input value
  assert.equal(snap.length, 2);
  assert.equal(snap[0].name, 'hoodie-1.jpg');
});

test('processBatchProductPhotoSelections reports accepted + rejected files clearly', async () => {
  const validImg = fakeFile('hoodie.webp', 500_000, 'image/webp');
  const badPdf = fakeFile('invoice.pdf', 100_000, 'application/pdf');
  const tooBig = fakeFile('huge.png', 15 * 1024 * 1024, 'image/png');

  let blobSeq = 0;
  const mockStage = async (file: File) => {
    if (file.type === 'application/pdf') return { ok: false as const, error: 'Format tidak didukung.' };
    if (file.size > 10 * 1024 * 1024) return { ok: false as const, error: 'Ukuran maksimal 10MB.' };
    return { ok: true as const, selection: { file, previewUrl: `blob:mock-${++blobSeq}` } };
  };

  const result = await processBatchProductPhotoSelections({
    files: [badPdf, tooBig, validImg],
    existingValidCount: 0,
    stageFileFn: mockStage,
  });

  assert.equal(result.accepted.length, 1);
  assert.equal(result.rejected.length, 2);
  assert.equal(result.feedbackTone, 'info');
  assert.match(result.feedbackMessage, /1 foto berhasil dipilih/);
  assert.match(result.feedbackMessage, /2 berkas ditolak/);
});

test('processBatchProductPhotoSelections rejects all when 10/10 slots already filled', async () => {
  const res = await processBatchProductPhotoSelections({
    files: [fakeFile('extra.jpg', 1000, 'image/jpeg')],
    existingValidCount: 10,
  });
  assert.equal(res.accepted.length, 0);
  assert.equal(res.quotaFullBeforeStart, true);
  assert.equal(res.feedbackTone, 'error');
  assert.match(res.feedbackMessage, /Maksimal 10 foto/);
});
