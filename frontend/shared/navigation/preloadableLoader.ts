export interface CachedModuleHandle<T> {
  load: () => Promise<{ default: T }>;
  getResolved: () => T | null;
}

/**
 * Pure single-flight async module cache helper used by createPreloadableLazy
 * so preloaded components resolve once and expose their component synchronously.
 */
export function createCachedModuleLoader<T>(
  loader: () => Promise<{ default: T }>,
): CachedModuleHandle<T> {
  let resolved: T | null = null;
  let pending: Promise<{ default: T }> | null = null;

  const load = () => {
    if (!pending) {
      pending = loader().then((mod) => {
        resolved = mod.default;
        return mod;
      });
    }
    return pending;
  };

  return {
    load,
    getResolved: () => resolved,
  };
}
