import { describe, it, expect, beforeEach } from 'vitest';
import {
  publicQueryFetch,
  invalidatePublicStoreCache,
  getPublicQueryCacheSize,
  isPublicQueryAbortError,
} from './publicQueryCache';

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

describe('publicQueryCache', () => {
  beforeEach(() => {
    invalidatePublicStoreCache();
  });

  it('serves fresh hits with ZERO network requests', async () => {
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

    expect(calls).toBe(1);
    expect(first.fromCache).toBe(false);
    expect(second.fromCache).toBe(true);
    expect(second.data).toEqual({ success: true, data: [1, 2, 3] });
  });

  it('deduplicates concurrent in-flight requests to the same URL', async () => {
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

    expect(calls).toBe(1);
    expect(a.data).toEqual({ ok: true, count: 14 });
    expect(b.data).toEqual({ ok: true, count: 14 });
  });

  it('sends If-None-Match on revalidation and reuses cached payload on 304 Not Modified', async () => {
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

    expect(seenIfNoneMatch).toEqual([null, 'W/"s1-v5"']);
    expect(reval.notModified).toBe(true);
    expect(reval.data).toEqual({ items: ['a', 'b'] });
  });

  it('invalidates only the targeted store slug cache', async () => {
    const fetchImpl = (async (url: RequestInfo | URL) =>
      mockJsonResponse({ url: String(url) })) as unknown as typeof fetch;

    await publicQueryFetch('/api/u/toko-a/products', { storeSlug: 'toko-a', fetchImpl });
    await publicQueryFetch('/api/u/toko-b/products', { storeSlug: 'toko-b', fetchImpl });
    expect(getPublicQueryCacheSize()).toBe(2);

    invalidatePublicStoreCache('toko-a');
    expect(getPublicQueryCacheSize()).toBe(1);
  });

  it('aborts caller cleanly when AbortSignal fires', async () => {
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

    await expect(pending).rejects.toSatisfy((err: unknown) => isPublicQueryAbortError(err));
  });

  it('invokes globalThis.fetch with globalThis receiver (prevents browser Illegal invocation)', async () => {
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
      expect(res.data).toEqual({ ok: true });
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
