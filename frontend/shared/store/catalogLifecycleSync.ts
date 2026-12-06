/**
 * Shared Multi-Catalog Lifecycle & Deleted-Store Recovery Coordinator.
 * Single Source of Truth across Desktop, Tablet, and Mobile SPAs for:
 * 1. Persisting contextual Catalog Chooser notices across route transitions & reloads.
 * 2. Purging every local/session/SWR reference to a deleted or missing catalog profile.
 * 3. Seeding fresh store settings immediately after CreateStore so zero frames show stale data.
 */

export type CatalogChooserNoticeType = 'banned' | 'suspended' | 'deleted' | 'not_found';

export interface CatalogChooserNotice {
  type: CatalogChooserNoticeType;
  message: string;
  bannedSlug?: string;
  deletedSlug?: string;
  title?: string;
}

export const CATALOG_CHOOSER_NOTICE_KEY = 'catavor_catalog_chooser_notice';

function getDefaultSessionStorage(): Storage | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

function getDefaultLocalStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function saveCatalogChooserNotice(
  notice: CatalogChooserNotice,
  storage: Storage | null = getDefaultSessionStorage(),
): void {
  if (!storage || !notice || !notice.message) return;
  try {
    storage.setItem(CATALOG_CHOOSER_NOTICE_KEY, JSON.stringify(notice));
  } catch {
    // Ignore storage quota or privacy-mode restrictions
  }
}

export function readCatalogChooserNotice(
  storage: Storage | null = getDefaultSessionStorage(),
): CatalogChooserNotice | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CATALOG_CHOOSER_NOTICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.message !== 'string') {
      return null;
    }
    const validType = parsed.type === 'banned' || parsed.type === 'suspended' || parsed.type === 'deleted' || parsed.type === 'not_found';
    if (!validType) return null;
    return {
      type: parsed.type,
      message: parsed.message,
      ...(typeof parsed.bannedSlug === 'string' ? { bannedSlug: parsed.bannedSlug } : {}),
      ...(typeof parsed.deletedSlug === 'string' ? { deletedSlug: parsed.deletedSlug } : {}),
      ...(typeof parsed.title === 'string' ? { title: parsed.title } : {}),
    };
  } catch {
    return null;
  }
}

export function clearCatalogChooserNotice(
  storage: Storage | null = getDefaultSessionStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(CATALOG_CHOOSER_NOTICE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function hasPendingCatalogChooserNotice(
  storage: Storage | null = getDefaultSessionStorage(),
): boolean {
  return readCatalogChooserNotice(storage) !== null;
}

export function buildCatalogDeletedNotice(
  slug: string,
  title?: string | null,
  remainingCount: number = 0,
): CatalogChooserNotice {
  const cleanSlug = (slug || '').trim().toLowerCase();
  const cleanTitle = (title || '').trim();
  const label = cleanTitle && cleanSlug && cleanTitle.toLowerCase() !== cleanSlug
    ? `"${cleanTitle}" (@${cleanSlug})`
    : cleanSlug
      ? `@${cleanSlug}`
      : 'yang dipilih';

  const suffix = remainingCount > 0
    ? 'Silakan pilih profil katalog lain yang ingin Anda kelola di bawah ini, atau buat profil katalog baru.'
    : 'Akun Anda tetap aktif dan aman. Silakan buat profil katalog baru untuk mulai mengelola etalase.';

  return {
    type: 'deleted',
    deletedSlug: cleanSlug || undefined,
    title: cleanTitle || undefined,
    message: `Profil katalog ${label} telah dihapus permanen. ${suffix}`,
  };
}

export function buildCatalogNotFoundNotice(
  slug: string,
  remainingCount: number = 0,
): CatalogChooserNotice {
  const cleanSlug = (slug || '').trim().toLowerCase();
  const label = cleanSlug ? `@${cleanSlug}` : 'yang diminta';
  const suffix = remainingCount > 0
    ? 'Silakan pilih profil katalog aktif Anda di bawah ini untuk melanjutkan.'
    : 'Akun Anda tetap aktif. Silakan daftarkan profil katalog baru di bawah ini untuk melanjutkan.';

  return {
    type: 'not_found',
    deletedSlug: cleanSlug || undefined,
    message: `Profil katalog ${label} sudah tidak tersedia atau telah dihapus. ${suffix}`,
  };
}

export interface PurgeDeletedCatalogParams {
  deletedSlug: string;
  deletedTitle?: string | null;
  remainingStores: any[];
  userId?: number | string | null;
  reason: 'deleted' | 'not_found';
  localStore?: Storage | null;
  sessionStore?: Storage | null;
}

export function purgeDeletedCatalogClientState(params: PurgeDeletedCatalogParams): CatalogChooserNotice {
  const {
    deletedSlug,
    deletedTitle,
    remainingStores,
    userId,
    reason,
    localStore = getDefaultLocalStorage(),
    sessionStore = getDefaultSessionStorage(),
  } = params;

  const lowerSlug = (deletedSlug || '').trim().toLowerCase();
  const safeRemaining = Array.isArray(remainingStores) ? remainingStores : [];

  if (localStore) {
    try {
      if (lowerSlug) {
        localStore.removeItem(`catavor_store_${lowerSlug}`);
      }
      localStore.removeItem('catavor_settings');
      localStore.removeItem('catavor_active_slug');
      if (userId !== undefined && userId !== null && String(userId) !== '') {
        localStore.removeItem(`catavor_active_slug_${userId}`);
        localStore.removeItem(`catavor_active_slug_u_${userId}`);
      }

      const keysToRemove: string[] = [];
      for (let i = 0; i < localStore.length; i++) {
        const key = localStore.key(i);
        if (!key) continue;
        if (
          key.startsWith('catavor_active_slug') ||
          key.startsWith('catavor_store_selected') ||
          (lowerSlug && key.startsWith('catavor_swr_') && key.toLowerCase().includes(lowerSlug))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const k of keysToRemove) {
        localStore.removeItem(k);
      }

      localStore.setItem('catavor_stores', JSON.stringify(safeRemaining));

      const rawUser = localStore.getItem('catavor_user');
      if (rawUser) {
        try {
          const parsedUser = JSON.parse(rawUser);
          if (parsedUser && typeof parsedUser === 'object') {
            parsedUser.stores = safeRemaining;
            parsedUser.store_slug = '';
            parsedUser.store_title = '';
            parsedUser.active_store = null;
            localStore.setItem('catavor_user', JSON.stringify(parsedUser));
          }
        } catch {
          // Ignore malformed catavor_user JSON
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  if (sessionStore) {
    try {
      sessionStore.removeItem('catavor_active_slug_selected');
      if (lowerSlug) {
        sessionStore.removeItem(`catavor_store_suspended_${lowerSlug}`);
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }

  const notice = reason === 'deleted'
    ? buildCatalogDeletedNotice(lowerSlug, deletedTitle, safeRemaining.length)
    : buildCatalogNotFoundNotice(lowerSlug, safeRemaining.length);

  saveCatalogChooserNotice(notice, sessionStore);
  return notice;
}

export function buildFreshStoreSettingsSeed(
  storePayload: any,
  fallbackSlug: string,
  fallbackTheme: string = 'navy',
  defaultTimezone: string = 'Asia/Jakarta',
) {
  const slug = storePayload?.slug || fallbackSlug;
  return {
    id: storePayload?.id,
    slug,
    plan: storePayload?.plan || 'free',
    enable_wa_direct: storePayload?.enable_wa_direct !== undefined ? Boolean(storePayload.enable_wa_direct) : true,
    enable_wa_rekber: storePayload?.enable_wa_rekber !== undefined ? Boolean(storePayload.enable_wa_rekber) : true,
    whatsapp_number: storePayload?.whatsapp_number || '',
    store_slogan: storePayload?.store_slogan || 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis.',
    promo_banner: storePayload?.promo_banner || '',
    about_title: storePayload?.about_title || '',
    about_slogan: storePayload?.about_slogan || '',
    about_description: storePayload?.about_description || '',
    about_cards: '',
    about_location: storePayload?.about_location || '',
    about_hours: storePayload?.about_hours || '',
    show_hours: false,
    about_disclaimer: storePayload?.about_disclaimer || '',
    social_links: '',
    official_website: storePayload?.official_website || '',
    store_title: storePayload?.store_title || slug || 'Catavor',
    store_logo_url: storePayload?.store_logo_url || '',
    store_theme: storePayload?.store_theme || fallbackTheme || 'navy',
    timezone: storePayload?.timezone || defaultTimezone,
    default_is_comments_enabled: '0',
    default_require_comment_approval: '0',
    default_require_comment_email: '0',
    default_verify_comment_email_domain: '0',
    dormancy_status: 'active',
    is_suspended: false,
    suspension_reason: 'none',
    dormancy_suspended_at: '',
  };
}
