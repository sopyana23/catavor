/**
 * Menghitung posisi scroll vertikal (window.scrollY target) yang presisi
 * agar blok visual target berhenti tepat di bawah sticky header dengan ruang napas konsisten.
 */
export function computeStickyAnchorScrollTop(params: {
  elementTopInDocument: number;
  stickyHeaderHeight: number;
  breathingGapPx?: number;
}): number {
  const gap = params.breathingGapPx ?? 24;
  return Math.max(0, Math.round(params.elementTopInDocument - params.stickyHeaderHeight - gap));
}

/**
 * Mencari elemen visual utama di dalam section target untuk disejajarkan ke bawah sticky header.
 * Jika section memakai paddingTop besar (misalnya pemisah divider antar section), gunakan blok
 * heading anak pertama agar padding kosong tidak ikut terbaca sebagai jarak header.
 */
export function resolveAnchorVisualTarget(sectionEl: HTMLElement): HTMLElement {
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const padTop = parseFloat(window.getComputedStyle(sectionEl).paddingTop || '0');
    if (Number.isFinite(padTop) && padTop >= 24 && sectionEl.firstElementChild instanceof HTMLElement) {
      return sectionEl.firstElementChild;
    }
  }
  return sectionEl;
}

/**
 * Menggulir halaman secara halus ke section target dengan memperhitungkan tinggi sticky header aktual.
 */
export function scrollToStickyAnchor(params: {
  sectionId: string;
  headerSelectorOrEl?: string | HTMLElement | null;
  breathingGapPx?: number;
  updateHash?: boolean;
  behavior?: ScrollBehavior;
}): number | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const sectionEl = document.getElementById(params.sectionId);
  if (!sectionEl) return null;

  const headerEl =
    typeof params.headerSelectorOrEl === 'string'
      ? (document.querySelector(params.headerSelectorOrEl) as HTMLElement | null)
      : params.headerSelectorOrEl ?? null;
  const stickyHeaderHeight = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 0;
  const visualTarget = resolveAnchorVisualTarget(sectionEl);
  const currentScroll = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
  const elementTopInDocument = visualTarget.getBoundingClientRect().top + currentScroll;
  const top = computeStickyAnchorScrollTop({
    elementTopInDocument,
    stickyHeaderHeight,
    breathingGapPx: params.breathingGapPx ?? 24,
  });

  window.scrollTo({
    top,
    behavior: params.behavior ?? 'smooth',
  });

  if (params.updateHash !== false) {
    try {
      window.history.replaceState(null, '', `#${params.sectionId}`);
    } catch {
      // Abaikan jika pembatasan browser memblokir replaceState.
    }
  }

  return top;
}
