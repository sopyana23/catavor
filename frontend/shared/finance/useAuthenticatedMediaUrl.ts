import { useEffect, useState } from 'react';

export function useAuthenticatedMediaUrl(
  src?: string | null,
  _apiToken?: string | null,
  storeSlug?: string | null,
): { resolvedUrl: string; loading: boolean; error: boolean } {
  const raw = (src || '').trim();
  const isDirectInline = raw === '' || raw.startsWith('data:') || raw.startsWith('blob:');
  const requestKey = `${raw}::${storeSlug || ''}::${_apiToken || ''}`;

  const [fetched, setFetched] = useState<{
    key: string;
    resolvedUrl: string;
    error: boolean;
  } | null>(null);

  useEffect(() => {
    if (isDirectInline) return;

    const controller = new AbortController();
    let objectUrl = '';

    const load = async () => {
      try {
        const headers: Record<string, string> = {};
        if (storeSlug && storeSlug.trim() !== '') {
          headers['X-Store-Slug'] = storeSlug.trim();
        }
        const res = await fetch(raw, {
          method: 'GET',
          credentials: 'include',
          headers,
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setFetched({ key: requestKey, resolvedUrl: objectUrl, error: false });
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError' && !controller.signal.aborted) {
          setFetched({ key: requestKey, resolvedUrl: '', error: true });
        }
      }
    };

    void load();

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [raw, _apiToken, storeSlug, isDirectInline, requestKey]);

  if (isDirectInline) {
    return { resolvedUrl: raw, loading: false, error: false };
  }

  const isCurrent = fetched?.key === requestKey;
  return {
    resolvedUrl: isCurrent ? fetched.resolvedUrl : '',
    loading: !isCurrent,
    error: isCurrent ? fetched.error : false,
  };
}
