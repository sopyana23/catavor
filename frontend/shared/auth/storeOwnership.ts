import { isReservedPublicSlug } from '../storefront/publicStorefrontRoute.ts';

export interface StoreRefLike {
  id?: number | string | null;
  slug?: string | null;
}

export interface VerifyStoreOwnershipInput {
  slug?: string | null;
  token?: string | null;
  adminUser?: Record<string, any> | null;
  userStores?: StoreRefLike[] | null;
  settingsStoreId?: number | string | null;
}

/**
 * Strictly verifies whether the authenticated account owns or is assigned to `slug`.
 * Never trusts `localStorage.catavor_active_slug` and never grants blanket platform-admin override
 * on merchant storefront/preview routes.
 */
export function verifyStoreOwnershipForSlug(input: VerifyStoreOwnershipInput): boolean {
  const targetSlug = String(input.slug || '').trim().toLowerCase();
  if (!targetSlug || isReservedPublicSlug(targetSlug)) {
    return false;
  }
  if (!input.token || !input.adminUser) {
    return false;
  }

  const targetStoreId =
    input.settingsStoreId !== undefined &&
    input.settingsStoreId !== null &&
    Number(input.settingsStoreId) > 0
      ? Number(input.settingsStoreId)
      : null;

  const matchesList = (list: unknown): boolean => {
    if (!Array.isArray(list)) return false;
    return list.some((entry: any) => {
      const entrySlug = String(entry?.slug || '').trim().toLowerCase();
      if (!entrySlug || entrySlug !== targetSlug) return false;
      if (targetStoreId !== null && entry?.id !== undefined && entry?.id !== null && Number(entry.id) > 0) {
        return Number(entry.id) === targetStoreId;
      }
      return true;
    });
  };

  if (matchesList(input.userStores) || matchesList((input.adminUser as any).stores)) {
    return true;
  }

  const primarySlug = String((input.adminUser as any).store_slug || '').trim().toLowerCase();
  if (primarySlug && primarySlug === targetSlug) {
    const primaryStoreId = Number((input.adminUser as any).store_id || 0);
    if (targetStoreId !== null && primaryStoreId > 0) {
      return primaryStoreId === targetStoreId;
    }
    return true;
  }

  return false;
}

export interface CanManageDetailItemInput {
  isPublicStorefront?: boolean;
  isAdminView?: boolean;
  isPreviewAuthorized?: boolean;
  isVerifiedStoreOwner: boolean;
  item?: Record<string, any> | null;
  activeStoreId?: number | string | null;
  activeStoreSlug?: string | null;
}

/**
 * Guards item mutation actions ("Edit Item", "Hapus", "Kelola Kategori", "Aktifkan")
 * against cross-tenant IDOR, stale route state, and leakage onto public storefront views.
 */
export function canManageDetailItem(input: CanManageDetailItemInput): boolean {
  if (input.isPublicStorefront) return false;
  if (!input.isAdminView && !input.isPreviewAuthorized) return false;
  if (!input.isVerifiedStoreOwner) return false;
  if (!input.item) return false;

  const activeStoreId =
    input.activeStoreId !== undefined && input.activeStoreId !== null && Number(input.activeStoreId) > 0
      ? Number(input.activeStoreId)
      : null;
  const itemStoreId =
    input.item.store_id !== undefined && input.item.store_id !== null && Number(input.item.store_id) > 0
      ? Number(input.item.store_id)
      : input.item.store?.id !== undefined && input.item.store?.id !== null && Number(input.item.store.id) > 0
        ? Number(input.item.store.id)
        : null;

  if (activeStoreId !== null && itemStoreId !== null && activeStoreId !== itemStoreId) {
    return false;
  }

  const activeSlug = String(input.activeStoreSlug || '').trim().toLowerCase();
  const itemStoreSlug = String(input.item.store?.slug || input.item.store_slug || '').trim().toLowerCase();
  if (activeSlug && itemStoreSlug && activeSlug !== itemStoreSlug) {
    return false;
  }

  return true;
}

/**
 * Validates internal relative redirect paths (anti-open-redirect for `/:slug/login?next=...`).
 */
export function sanitizeInternalNextPath(rawNext?: string | null): string | null {
  const value = String(rawNext || '').trim();
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return null;
  }
  if (/[\r\n\0]/.test(value)) {
    return null;
  }
  try {
    const parsed = new URL(value, 'https://catavor.local');
    if (parsed.origin !== 'https://catavor.local') {
      return null;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}
