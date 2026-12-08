/**
 * Pure recovery & Smart Back utilities for SharedErrorBoundary.
 * Kept DOM-free where possible so behavior is 100% unit-testable across all 3 devices.
 */

export interface ErrorRecoverySnapshot {
  href: string;
  at: number;
}

const ROOT_SECTION_PATTERN = /^(aplikasi\s+catavor(?:\s+(?:mobile|tablet|desktop))?)$/i;
const DEVICE_SUFFIX_PATTERN = /\s*\((?:desktop|tablet|mobile)\)\s*$/i;

export function isRootErrorSection(sectionName?: string, explicitIsRoot?: boolean): boolean {
  if (typeof explicitIsRoot === 'boolean') return explicitIsRoot;
  if (!sectionName || !sectionName.trim()) return true;
  return ROOT_SECTION_PATTERN.test(sectionName.trim());
}

export function formatErrorSectionTitle(sectionName?: string, explicitIsRoot?: boolean): string {
  if (isRootErrorSection(sectionName, explicitIsRoot)) {
    return 'Tampilan Terkendala Sementara';
  }
  const cleaned = String(sectionName || '')
    .replace(DEVICE_SUFFIX_PATTERN, '')
    .trim();
  if (!cleaned) return 'Tampilan Terkendala Sementara';
  return `Kendala Memuat ${cleaned}`;
}

export function buildErrorReferenceCode(error?: Error | null, sectionName?: string): string {
  const seed = `${error?.name || 'RenderError'}|${error?.message || ''}|${sectionName || 'root'}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  return `CTV-${hex}`;
}

export function isDynamicChunkLoadError(error?: Error | null): boolean {
  if (!error) return false;
  const msg = `${error.name || ''} ${error.message || ''}`;
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError|Loading chunk \d+ failed/i.test(
    msg,
  );
}

/**
 * Decides whether the ErrorBoundary should push an in-place recovery history guard entry.
 * If the exact same URL just recovered from an error within `loopWindowMs`, do NOT push
 * another guard so a second Back press escapes cleanly to the previous page instead of trapping the user.
 */
export function shouldPushRecoveryHistoryEntry(
  currentHref: string,
  lastRecovery: ErrorRecoverySnapshot | null | undefined,
  nowMs: number,
  loopWindowMs = 2500,
): boolean {
  if (!currentHref) return false;
  if (!lastRecovery) return true;
  if (lastRecovery.href !== currentHref) return true;
  return nowMs - lastRecovery.at > loopWindowMs;
}

/**
 * Computes a semantic parent path when direct-landing Smart Back has no prior internal history.
 * Never blindly hardcodes '/' when a closer semantic parent exists.
 */
export function resolveErrorSemanticParentPath(pathname: string, search: string): string {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  // Storefront item detail (?item=123 or ?product=123) -> same storefront catalog without item query
  if (params.has('item') || params.has('product') || params.has('detail')) {
    params.delete('item');
    params.delete('product');
    params.delete('detail');
    const qs = params.toString();
    return qs ? `${cleanPath}?${qs}` : cleanPath;
  }

  // Sub-paths such as /:slug/about, /:slug/share, /:slug/admin/items -> parent segment
  const segments = cleanPath.split('/').filter(Boolean);
  if (segments.length >= 2) {
    // /:slug/admin/... -> /:slug/admin
    if (segments[1] === 'admin' && segments.length > 2) {
      return `/${segments[0]}/admin`;
    }
    return `/${segments.slice(0, -1).join('/')}`;
  }

  // If on /:slug?tab=about -> /:slug
  if (segments.length === 1 && params.toString()) {
    return `/${segments[0]}`;
  }

  return cleanPath;
}
