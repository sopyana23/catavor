import assert from 'node:assert/strict';
import test from 'node:test';
import {
  publicQueryFetch,
  invalidatePublicStoreCache,
  getPublicQueryCacheSize,
  isPublicQueryAbortError,
} from './publicQueryCache.ts';

function mockJsonResponse(body: unknown, opts?: { status?: number; etag?: string }): Response {
  const status = opts?.status ?? 200;
  const headers = new Headers();
  if (opts?.etag) headers.set('etag', opts.etag);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers,
    text: async () => (status === 304 ? '' : JSON.stringify(body)),
  } as unknown as Response;
}

test('publicQueryCache serves fresh hits with ZERO network requests', async () => {
  invalidatePublicStoreCache();
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    return mockJsonResponse({ success: true, data: [1, 2, 3] }, { etag: 'W/"s1-v1"' });
  }) as unknown as typeof fetch;

  const first = await publicQueryFetch('/api/u/dfunny/products?page=1', {
    storeSlug: 'dfunny',
    freshMs: 30_000,
    fetchImpl,
  });
  const second = await publicQueryFetch('/api/u/dfunny/products?page=1', {
    storeSlug: 'dfunny',
    freshMs: 30_000,
    fetchImpl,
  });

  assert.equal(calls, 1);
  assert.equal(first.fromCache, false);
  assert.equal(second.fromCache, true);
  assert.deepEqual(second.data, { success: true, data: [1, 2, 3] });
});

test('publicQueryCache deduplicates concurrent in-flight requests to the same URL', async () => {
  invalidatePublicStoreCache();
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 25));
    return mockJsonResponse({ ok: true, count: 14 });
  }) as unknown as typeof fetch;

  const [a, b] = await Promise.all([
    publicQueryFetch('/api/u/dfunny/catalog-metrics', { storeSlug: 'dfunny', fetchImpl }),
    publicQueryFetch('/api/u/dfunny/catalog-metrics', { storeSlug: 'dfunny', fetchImpl }),
  ]);

  assert.equal(calls, 1);
  assert.deepEqual(a.data, { ok: true, count: 14 });
  assert.deepEqual(b.data, { ok: true, count: 14 });
});

test('publicQueryCache sends If-None-Match on revalidation and reuses cached payload on 304 Not Modified', async () => {
  invalidatePublicStoreCache();
  const seenIfNoneMatch: Array<string | null> = [];
  let calls = 0;
  const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    calls += 1;
    const hdrs = init?.headers as Record<string, string> | undefined;
    seenIfNoneMatch.push(hdrs?.['If-None-Match'] ?? null);
    if (calls === 1) {
      return mockJsonResponse({ items: ['a', 'b'] }, { status: 200, etag: 'W/"s1-v5"' });
    }
    return mockJsonResponse(null, { status: 304, etag: 'W/"s1-v5"' });
  }) as unknown as typeof fetch;

  await publicQueryFetch('/api/u/dfunny/products?page=1', {
    storeSlug: 'dfunny',
    freshMs: 10,
    staleMs: 10,
    fetchImpl,
  });
  const reval = await publicQueryFetch('/api/u/dfunny/products?page=1', {
    storeSlug: 'dfunny',
    forceFresh: true,
    freshMs: 30_000,
    fetchImpl,
  });

  assert.deepEqual(seenIfNoneMatch, [null, 'W/"s1-v5"']);
  assert.equal(reval.notModified, true);
  assert.deepEqual(reval.data, { items: ['a', 'b'] });
});

test('publicQueryCache invalidates only the targeted store slug cache', async () => {
  invalidatePublicStoreCache();
  const fetchImpl = (async (url: RequestInfo | URL) =>
    mockJsonResponse({ url: String(url) })) as unknown as typeof fetch;

  await publicQueryFetch('/api/u/toko-a/products', { storeSlug: 'toko-a', fetchImpl });
  await publicQueryFetch('/api/u/toko-b/products', { storeSlug: 'toko-b', fetchImpl });
  assert.equal(getPublicQueryCacheSize(), 2);

  invalidatePublicStoreCache('toko-a');
  assert.equal(getPublicQueryCacheSize(), 1);
});

test('publicQueryCache aborts caller cleanly when AbortSignal fires', async () => {
  invalidatePublicStoreCache();
  const controller = new AbortController();
  const fetchImpl = ((_url: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    })) as unknown as typeof fetch;

  const pending = publicQueryFetch('/api/u/dfunny/products?q=slow', {
    storeSlug: 'dfunny',
    signal: controller.signal,
    fetchImpl,
  });
  controller.abort();

  await assert.rejects(pending, (err: unknown) => isPublicQueryAbortError(err));
});

test('publicQueryCache invokes globalThis.fetch with globalThis receiver (prevents browser Illegal invocation)', async () => {
  invalidatePublicStoreCache();
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = function (this: unknown) {
      if (this !== globalThis) {
        throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
      }
      return Promise.resolve(mockJsonResponse({ ok: true }));
    } as unknown as typeof fetch;

    const res = await publicQueryFetch('/api/u/dfunny/products?check=receiver', {
      storeSlug: 'dfunny',
    });
    assert.deepEqual(res.data, { ok: true });
  } finally {
    globalThis.fetch = origFetch;
  }
});
