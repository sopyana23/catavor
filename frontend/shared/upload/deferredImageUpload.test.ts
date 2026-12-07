import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isInlineDataImageUrl,
  isPendingBlobUrl,
  resolveOrUploadDeferredImage,
  revokeAttachmentBlobUrls,
  revokeRemovedAttachmentBlobUrls,
  rollbackUploadedStorageObject,
  sanitizePersistedImageUrl,
  stageDeferredImageFile,
  visibleImageUrlValue,
} from './deferredImageUpload.ts';

function mockURLObject() {
  const created: string[] = [];
  const revoked: string[] = [];
  let seq = 1;
  (globalThis as any).URL = {
    createObjectURL(_file: File) {
      const u = `blob:mock-${seq++}`;
      created.push(u);
      return u;
    },
    revokeObjectURL(url: string) {
      revoked.push(url);
    },
  };
  return { created, revoked };
}

test('stageDeferredImageFile creates blob preview without uploading and revokes previous blob when replaced', async () => {
  const { created, revoked } = mockURLObject();
  const fileA = new File(['aaa'], 'a.png', { type: 'image/png' });
  const fileB = new File(['bbb'], 'b.png', { type: 'image/png' });

  const first = await stageDeferredImageFile(fileA);
  assert.equal(first.ok, true);
  if (!first.ok) throw new Error('expected ok');
  assert.equal(first.selection.previewUrl, created[0]);
  assert.equal(isPendingBlobUrl(first.selection.previewUrl), true);
  assert.equal(visibleImageUrlValue(first.selection.previewUrl), '');
  assert.equal(isInlineDataImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(visibleImageUrlValue('data:image/png;base64,iVBORw0KGgo='), '');
  assert.equal(sanitizePersistedImageUrl('data:image/webp;base64,UklGR=='), '');
  assert.equal(sanitizePersistedImageUrl(' /storage/stores/1/branding/logo.webp '), '/storage/stores/1/branding/logo.webp');

  const second = await stageDeferredImageFile(fileB, {
    prevPreviewUrl: first.selection.previewUrl,
  });
  assert.equal(second.ok, true);
  if (!second.ok) throw new Error('expected ok');
  assert.equal(revoked.length, 1);
  assert.equal(revoked[0], created[0]);
  assert.equal(second.selection.previewUrl, created[1]);
});

test('resolveOrUploadDeferredImage uploads ONLY when blob preview is active and clears staged state when cleared or manual URL typed', async () => {
  const { revoked } = mockURLObject();
  const file = new File(['img-data'], 'logo.png', { type: 'image/png' });
  const stagedRes = await stageDeferredImageFile(file);
  if (!stagedRes.ok) throw new Error('expected ok');

  let uploadCalls = 0;
  const mockFetch = (async (_input: any, _init?: any) => {
    uploadCalls++;
    return {
      ok: true,
      json: async () => ({
        success: true,
        url: '/storage/platform/partners/rekber/logo.png',
        key: 'platform/partners/rekber/logo.png',
      }),
    } as any;
  }) as typeof fetch;

  // Case 1: User cancelled/cleared image before Save -> NO upload called, blob revoked!
  const cleared = await resolveOrUploadDeferredImage({
    currentValue: '',
    staged: stagedRes.selection,
    uploadOpts: { endpoint: '/api/storage/upload', fetchImpl: mockFetch },
  });
  assert.equal(uploadCalls, 0);
  assert.equal(cleared.finalUrl, '');
  assert.equal(cleared.uploadedKey, '');
  assert.ok(revoked.includes(stagedRes.selection.previewUrl));

  // Case 2: Active blob preview saved -> uploads ONCE and revokes blob preview
  const staged2 = await stageDeferredImageFile(file);
  if (!staged2.ok) throw new Error('expected ok');
  const uploaded = await resolveOrUploadDeferredImage({
    currentValue: staged2.selection.previewUrl,
    staged: staged2.selection,
    uploadOpts: { endpoint: '/api/storage/upload', fetchImpl: mockFetch },
  });
  assert.equal(uploadCalls, 1);
  assert.equal(uploaded.finalUrl, '/storage/platform/partners/rekber/logo.png');
  assert.equal(uploaded.uploadedKey, 'platform/partners/rekber/logo.png');
  assert.ok(revoked.includes(staged2.selection.previewUrl));
});

test('rollbackUploadedStorageObject sends DELETE /api/storage/file?key=...', async () => {
  const calls: Array<{ url: string; method: string }> = [];
  await rollbackUploadedStorageObject({
    key: 'stores/12/branding/2026/12/a.png',
    apiBase: '/api',
    fetchImpl: (async (url: any, init?: any) => {
      calls.push({ url: String(url), method: String(init?.method || 'GET') });
      return { ok: true } as any;
    }) as typeof fetch,
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'DELETE');
  assert.equal(calls[0].url, '/api/storage/file?key=stores%2F12%2Fbranding%2F2026%2F12%2Fa.png');
});

test('revokeAttachmentBlobUrls revokes blob_url and distinct blob file_url while ignoring http URLs', () => {
  const { revoked } = mockURLObject();
  revokeAttachmentBlobUrls([
    { blob_url: 'blob:att-1', file_url: '/storage/support/a.png' },
    { blob_url: 'blob:att-2', file_url: 'blob:att-2' },
    { blob_url: null, file_url: 'blob:att-3' },
    { blob_url: 'https://catavor.com/a.png', file_url: '/storage/support/b.png' },
    null,
  ]);
  assert.deepEqual(revoked, ['blob:att-1', 'blob:att-2', 'blob:att-3']);
});

test('revokeRemovedAttachmentBlobUrls revokes only removed items and handles full clear and unmount', () => {
  const { revoked } = mockURLObject();
  const a1 = { blob_url: 'blob:item-1', file_url: '/storage/support/1.png' };
  const a2 = { blob_url: 'blob:item-2', file_url: '/storage/support/2.png' };
  const a3 = { blob_url: 'blob:item-3', file_url: 'blob:item-3' };

  // Removing a1 from [a1, a2] revokes only blob:item-1
  revokeRemovedAttachmentBlobUrls([a1, a2], [a2]);
  assert.deepEqual(revoked, ['blob:item-1']);

  // Adding a3 keeps a2 alive (no revocations)
  revokeRemovedAttachmentBlobUrls([a2], [a2, a3]);
  assert.deepEqual(revoked, ['blob:item-1']);

  // Clearing list revokes both remaining blobs once each
  revokeRemovedAttachmentBlobUrls([a2, a3], []);
  assert.deepEqual(revoked, ['blob:item-1', 'blob:item-2', 'blob:item-3']);
});
