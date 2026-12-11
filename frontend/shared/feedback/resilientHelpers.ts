import { isDynamicChunkLoadError } from './errorBoundaryRecovery.ts';

/**
 * Retries transient Vite chunk / dynamic ES module import errors before surfacing to ErrorBoundary.
 * Kept DOM-free and React-free so Node contract tests run without a React runtime.
 */
export async function retryDynamicImport<M>(
  importer: () => Promise<M>,
  retries = 2,
  delayMs = 180,
): Promise<M> {
  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await importer();
    } catch (err) {
      const asError = err instanceof Error ? err : new Error(String(err || 'Dynamic import failed'));
      const canRetry = attempt < retries && isDynamicChunkLoadError(asError);
      if (!canRetry) {
        throw err;
      }
      attempt += 1;
      const wait = Math.max(40, delayMs * attempt);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

export function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === undefined || parsed === null ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

export function readSafeLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined' || !key) return fallback;
  try {
    return safeParseJson(window.localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}
