import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'

import { Plus, Eye, Image, Compass, Sparkles, ArrowRight, Share2, Store, Globe, Download, ExternalLink, Flag, LayoutDashboard, Menu } from 'lucide-react';
import './App.css'
import { getItemModerationMeta } from '../../shared/moderation/itemModerationBadge'
import type { FieldErrors } from '../../shared/validation/commonFormValidation';
const SharedForgotPasswordModal = React.lazy(() => import('../../shared/auth/SharedForgotPasswordModal').then(m => ({ default: m.SharedForgotPasswordModal })))
import { resolveForgotPasswordEntryRoute } from '../../shared/auth/forgotPassword'

import { INITIAL_SMART_SCROLL_REVEAL_STATE, stepSmartScrollReveal } from '../../shared/navigation/smartScrollReveal'
import { SharedBackToTopButton } from '../../shared/navigation/SharedBackToTopButton'

import { hasRegistrationCheckoutDraft, resolvePortalTabPath } from '../../shared/navigation/portalTabRoute'
import { getNotFoundCopy } from '../../shared/navigation/notFoundCopy'

const ResponsiveImageLightbox = React.lazy(() => import('../../shared/media/ResponsiveImageLightbox').then(m => ({ default: m.ResponsiveImageLightbox })))
import {
  buildPublicStorePath,
  getCustomDomainMeta,
  getPublicStorePathPrefix,
  parsePublicStoreSubroute,
} from '../../shared/custom-domain/hostContext'
import {
  usePlatformBranding,
  resolveBrandingAssetSrc,
  seedPlatformBrandingCache,
  syncDocumentBranding
} from '../../shared/branding/platformBranding'
import type { StagedImageSelection } from '../../shared/upload/deferredImageUpload';

import { resolveProofImageUrl } from './utils/proofImageUrl'
import type { StoreQuotaData, SubscriptionPlanData } from './components/SubscriptionModal'
const SubscriptionModal = React.lazy(() => import('./components/SubscriptionModal').then(m => ({ default: m.SubscriptionModal })))

const QRCodeModal = React.lazy(() => import('./components/QRCodeModal').then(m => ({ default: m.QRCodeModal })))
import { type UserStoreSummary, type ItemCategoryType, DEFAULT_MASTER_CATEGORIES, MAX_PRODUCT_PHOTOS, getInitialCrudForm, type Fauna, type TicketAttachment, type SupportTicket, getChatFirstName, type ShopSettings, parseWAContacts, getStorefrontDefaultWA } from './constants/catalogCoreDefaults';

export interface CatalogMetricsData {
  total_items: number;
  active_items: number;
  archived_items: number;
  out_of_stock_items?: number;
  low_stock_items?: number;
  total_categories: number;
  total_value: number;
  by_type: Record<string, number>;
  by_category: Record<string, number>;
  by_subtype?: Record<string, number>;
  categories_by_type?: Record<string, Record<string, number>>;
  subtypes_by_type?: Record<string, Record<string, number>>;
}
import type { DetailedAnalyticsData } from './components/AnalyticsPage'

import type { DocumentPreviewData } from './components/DocumentPreviewModal'

const StoreChooserModal = React.lazy(() => import('./components/StoreChooserModal').then(m => ({ default: m.StoreChooserModal })))

import type { MFAChallengeFactor } from './components/MFAChallengeView'
const MFAChallengeView = React.lazy(() => import('./components/MFAChallengeView').then(m => ({ default: m.MFAChallengeView })))
const MFAOnboardingModal = React.lazy(() => import('./components/MFAOnboardingModal').then(m => ({ default: m.MFAOnboardingModal })))

const PlatformRolePortal = React.lazy(() => import('./components/PlatformRolePortal').then(m => ({ default: m.PlatformRolePortal })))
const DocumentPreviewModal = React.lazy(() => import('./components/DocumentPreviewModal').then(m => ({ default: m.DocumentPreviewModal })))

const DesktopProductCrudModal = React.lazy(() => import('./views/DesktopProductCrudModal').then(m => ({ default: m.DesktopProductCrudModal })))

const DesktopCreateStoreModal = React.lazy(() => import('./views/DesktopCreateStoreModal').then(m => ({ default: m.DesktopCreateStoreModal })))
const DesktopPlatformLoginGate = React.lazy(() => import('./views/DesktopPlatformLoginGate').then(m => ({ default: m.DesktopPlatformLoginGate })))
const DesktopPublicPortalShell = React.lazy(() => import('./views/DesktopPublicPortalShell').then(m => ({ default: m.DesktopPublicPortalShell })))
const DesktopProductDetailView = React.lazy(() => import('./views/DesktopProductDetailView').then(m => ({ default: m.DesktopProductDetailView })))
const DesktopStorefrontQuickFilterBar = React.lazy(() => import('./views/DesktopStorefrontQuickFilterBar').then(m => ({ default: m.DesktopStorefrontQuickFilterBar })))
const DesktopStorefrontCatalogView = React.lazy(() => import('./views/DesktopStorefrontCatalogView').then(m => ({ default: m.DesktopStorefrontCatalogView })))
const DesktopMerchantAdminView = React.lazy(() => import('./views/DesktopMerchantAdminView').then(m => ({ default: m.DesktopMerchantAdminView })))
const DesktopAdminConfirmModals = React.lazy(() => import('./views/DesktopAdminConfirmModals').then(m => ({ default: m.DesktopAdminConfirmModals })))
const DesktopPublicOverlayModals = React.lazy(() => import('./views/DesktopPublicOverlayModals').then(m => ({ default: m.DesktopPublicOverlayModals })))
import { isSuperAdmin, isPlatformAdmin } from './utils/rbac';
import { initGoogleAnalytics, trackPageView } from './utils/googleAnalytics'
import { syncGoogleAdSenseHead } from './utils/googleAdSense';
import { CookieConsentBanner } from '../../shared/monetization/CookieConsentBanner'

import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../shared/monetization/featureFlags'

import type { GatewayActivationSuccessData, GatewayOrderTerminalData } from '../../shared/finance/GatewayCheckoutExperience'
const GatewayActivationSuccessModal = React.lazy(() => import('../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayActivationSuccessModal })))
const GatewayOrderTerminalModal = React.lazy(() => import('../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayOrderTerminalModal })))
import {
  deriveCatalogFacets,
  hasFullProductDetail,
  resolveRecommendationsList,
} from '../../shared/catalog/catalogMetricsFacets'
import { SwipeableToast } from './components/SwipeableToast'
const ExternalLinkWarningModal = React.lazy(() => import('./components/FormattedText').then(m => ({ default: m.ExternalLinkWarningModal })));
import { LazyRichTextarea as RichTextarea, type RichTextareaProps } from './components/LazyRichTextarea';
export { RichTextarea, type RichTextareaProps };

import apiClient, { API_BASE, onApiUnauthorized, onApiStoreBanned, notifyUnauthorized } from './utils/apiClient'
import { smartBack, useModalBackHandler } from './utils/navigation'
import { ErrorBoundary } from './components/ErrorBoundary'
import { generateSupportIdempotencyKey } from '../../shared/support/supportHelpers'
import { resolvePlatformIdentity, type PlatformFaqItem } from '../../shared/platform/companyProfile';
import type { PolicyKey } from './components/PlatformPoliciesView'
const PlatformPoliciesView = React.lazy(() => import('./components/PlatformPoliciesView').then(m => ({ default: m.PlatformPoliciesView })))

const DEFAULT_TIMEZONE = 'Asia/Jakarta';
import {
  FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS,
  FOCUS_QUOTA_SYNC_COOLDOWN_MS,
  doesQuotaEventMatchActiveSlug,
  mergeQuotaIntoStoreList,
  shouldTriggerQuotaRefreshOnFocus,
  syncQuotaToLocalStorageCaches,
} from '../../shared/subscription/quotaSync'
import { clearStoredRegistrationToken, getStoredRegistrationToken, isVerificationTokenErrorResponse, sendRegistrationOtpApi, setStoredRegistrationToken } from '../../shared/auth/registrationOtp';
const SharedRegistrationOtpModal = React.lazy(() => import('../../shared/auth/SharedRegistrationOtpModal').then(m => ({ default: m.SharedRegistrationOtpModal })))
import { normalizeNotification, parseModerationCase } from './utils/notificationHelpers'

const SharedNotificationDeleteDialog = React.lazy(() => import('../../shared/broadcast/SharedNotificationDeleteDialog').then(m => ({ default: m.SharedNotificationDeleteDialog })))
import type { PendingNotificationDeleteAction } from '../../shared/broadcast/notificationDeleteConfirm'
import { getSavedUserSlug, saveUserActiveSlug, clearUserActiveSlug, appendViewParam, broadcastAuthEvent, subscribeAuthSync, resolveAuthenticatedRedirect, clearRegistrationDrafts, trySilentCookieRefresh } from './utils/authSync';
import { clearClientAuthStorage } from '../../shared/auth/authSessionCleanup'
import {
  persistSafeRegistrationDraft,
  purgeOAuthBroadcastStorage,
  readSafeRegistrationDraft,
  validateStrictOAuthState,
} from '../../shared/auth/ephemeralRegistrationCredentials'
import { COOKIE_SESSION_MARKER, clearClientSessionMarker, getClientSessionEpoch, getClientSessionMarker, hasClientSessionMarker, markClientSessionActive } from '../../shared/auth/cookieSession'
import { createInitialTypeDrafts, type MultiTypeDraftBuffer } from './utils/catalogDraftBuffer';

export const isCatalogChooserRoute = (rawPath?: string | null): boolean => {
  if (!rawPath || typeof rawPath !== 'string') return false;
  const p = rawPath.toLowerCase().trim().replace(/\/+$/, '');
  if (p === '/catalogs/admin' || p.startsWith('/catalogs/admin')) return false;
  return (
    p === '/catalogs' ||
    p === '/select-catalog' ||
    p === '/stores' ||
    p === '/admin/catalogs' ||
    p.startsWith('/admin/catalogs/') ||
    p === '/admin/stores' ||
    p.startsWith('/admin/stores/')
  );
};

export const isReservedStoreSlug = (slug?: string | null): boolean => {
  if (!slug) return false;
  const s = slug.toLowerCase();
  const reserved = [
    'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 
    'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 
    'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi', 
    'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
    'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
    'explore', 'directory', 'internal', 'staff', 'settings', 
    'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 
    'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'superadmin', 'compliance', 'finance', 'billing', 'official',
    'catalogs', 'select-catalog', 'stores', 'u'
  ];
  return reserved.includes(s);
};

export const isPlatformAdminPathname = (rawPath?: string | null): boolean => {
  const curPath = (rawPath ?? (typeof window !== 'undefined' ? window.location.pathname : '')).toLowerCase();
  return !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
};

// Top-level Store Slug Resolver (Accessible before component mount)
export function getStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const parts = path.split('/').filter(Boolean);
  const reservedPortal = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'];
  
  if (parts.length === 0) return null;
  if (parts[0] === 'login' && parts.length > 1 && !reservedPortal.includes(parts[1])) {
    return parts[1];
  }
  if (reservedPortal.includes(parts[0])) {
    try {
      const q = new URLSearchParams(window.location.search).get('slug');
      if (q && !reservedPortal.includes(q.toLowerCase())) return q.toLowerCase();
    } catch {}
    return null;
  }
  
  return parts[0];
}

export function resolveActiveStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const isInvalid = (s?: string | null) => {
    if (!s) return true;
    const clean = s.toLowerCase().trim();
    const reserved = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'];
    return reserved.includes(clean);
  };
  const fromUrl = getStoreSlug();
  if (fromUrl && !isInvalid(fromUrl)) return fromUrl;
  try {
    const sessionActive = sessionStorage.getItem('catavor_active_slug_selected');
    if (sessionActive && !isInvalid(sessionActive)) return sessionActive;
  } catch {}
  try {
    const savedActive = localStorage.getItem('catavor_active_slug');
    if (savedActive && !isInvalid(savedActive)) return savedActive;
  } catch {}
  try {
    const userRaw = localStorage.getItem('catavor_user');
    if (userRaw) {
      const u = JSON.parse(userRaw);
      if (u.store_slug && !isInvalid(u.store_slug)) return u.store_slug;
      if (u.active_store?.slug && !isInvalid(u.active_store.slug)) return u.active_store.slug;
      if (Array.isArray(u.stores) && u.stores.length > 0 && u.stores[0]?.slug && !isInvalid(u.stores[0].slug)) return u.stores[0].slug;
      if (u.username && !isInvalid(u.username)) return u.username;
    }
  } catch {}
  try {
    const rawStores = localStorage.getItem('catavor_stores');
    if (rawStores) {
      const stores = JSON.parse(rawStores);
      if (Array.isArray(stores) && stores.length > 0 && stores[0]?.slug && !isInvalid(stores[0].slug)) {
        return stores[0].slug;
      }
    }
  } catch {}
  return null;
}

export function checkIsStoreSuspended(targetSlug?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    let slug = (targetSlug || getStoreSlug() || '').toLowerCase();
    if (!slug) {
      const userRaw = localStorage.getItem('catavor_user');
      if (userRaw) {
        const u = JSON.parse(userRaw);
        if (u?.store_slug) slug = u.store_slug.toLowerCase();
      }
      if (!slug) {
        const active = localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected');
        if (active) slug = active.toLowerCase();
      }
    }
    if (slug) {
      if (sessionStorage.getItem(`catavor_store_suspended_${slug}`) === '1') return true;
      const cachedStore = localStorage.getItem(`catavor_store_${slug}`);
      if (cachedStore) {
        const parsed = JSON.parse(cachedStore);
        if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
      }
    }
    const settingsRaw = localStorage.getItem('catavor_settings');
    if (settingsRaw) {
      const parsed = JSON.parse(settingsRaw);
      if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
    }
    const storesRaw = localStorage.getItem('catavor_stores');
    if (storesRaw) {
      const parsed = JSON.parse(storesRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (slug) {
          const match = parsed.find((s: any) => s.slug?.toLowerCase() === slug);
          if (match && (Boolean(match.is_suspended) || match.dormancy_status === 'suspended')) return true;
        } else {
          const first = parsed[0];
          if (first && (Boolean(first.is_suspended) || first.dormancy_status === 'suspended')) return true;
        }
      }
    }
  } catch {}
  return false;
}

// Dedicated helper to generate a unique suspension Case ID for a catalog profile suspension event
export function getSuspensionCaseId(settingsObj?: any, storeObj?: any): string {
  const storeId = settingsObj?.id || storeObj?.id || '0';
  const suspendedAt = settingsObj?.dormancy_suspended_at || storeObj?.dormancy_suspended_at;
  if (!suspendedAt) {
    const fallbackDate = settingsObj?.updated_at || storeObj?.updated_at || new Date().toISOString().slice(0, 10);
    const dateStr = String(fallbackDate).replace(/[^0-9]/g, '').slice(0, 8);
    return `SUSP-${storeId}-${dateStr || 'CURRENT'}`;
  }
  const dateObj = new Date(suspendedAt);
  if (isNaN(dateObj.getTime())) {
    const rawClean = String(suspendedAt).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
    return `SUSP-${storeId}-${rawClean}`;
  }
  const yyyy = dateObj.getUTCFullYear();
  const mm = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getUTCDate()).padStart(2, '0');
  const hh = String(dateObj.getUTCHours()).padStart(2, '0');
  const min = String(dateObj.getUTCMinutes()).padStart(2, '0');
  return `SUSP-${storeId}-${yyyy}${mm}${dd}-${hh}${min}`;
}

// Fast Base64 Logo Cacher & Resolver for 0ms Instant Rendering
function getFastStoreLogo(slug: string | null, defaultUrl: string | undefined): string {
  if (!slug) return defaultUrl || '';
  if (defaultUrl === '') {
    try {
      localStorage.removeItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    } catch {}
    return '';
  }
  try {
    const cachedB64 = localStorage.getItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    if (cachedB64 && cachedB64.startsWith('data:image')) {
      return cachedB64;
    }
  } catch {}
  return defaultUrl || '';
}

function cacheLogoAsBase64(slug: string, url: string) {
  if (!slug) return;
  if (!url) {
    try {
      localStorage.removeItem(`catavor_logo_b64_${slug.toLowerCase()}`);
    } catch {}
    return;
  }
  if (url.startsWith('data:')) return;
  try {
    const img = new window.Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width || 120;
        canvas.height = img.height || 120;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const dataURL = canvas.toDataURL('image/png');
          localStorage.setItem(`catavor_logo_b64_${slug.toLowerCase()}`, dataURL);
        }
      } catch {}
    };
    img.src = url;
  } catch {}
}

function getCatalogItemUnit(item: any): string {
  if (!item) return 'Pcs';
  if (item.product_type === 'property') return 'Unit';
  if (item.product_type === 'food') return 'Porsi / Pack';
  if (item.product_type === 'service') return 'Sesi';
  if (item.product_type === 'digital') return 'Lisensi';
  if (item.product_type === 'physical') return 'Pcs';
  if (item.product_type === 'plant') return 'Pot / Bibit';
  if (item.product_type === 'fauna') return 'Ekor';

  // For fauna or general showcase:
  const text = `${item.class || ''} ${item.name || ''} ${item.habitat || ''}`.toLowerCase();
  if (text.includes('tanaman') || text.includes('flora') || text.includes('plant') || text.includes('moss') || text.includes('anubias') || text.includes('buce')) {
    return 'Pot / Batang';
  }
  if (text.includes('aquascape') || text.includes('aquarium') || text.includes('tank') || text.includes('paket') || text.includes('set')) {
    return 'Set / Unit';
  }
  if (text.includes('aksesoris') || text.includes('pakan') || text.includes('filter') || text.includes('lampu') || text.includes('alat') || text.includes('pupuk') || text.includes('obat') || text.includes('batu') || text.includes('kayu') || text.includes('hardscape')) {
    return 'Pcs';
  }
  if (text.includes('reptil') || text.includes('ikan') || text.includes('fish') || text.includes('burung') || text.includes('bird') || text.includes('kucing') || text.includes('cat') || text.includes('anjing') || text.includes('dog') || text.includes('fauna') || text.includes('satwa') || text.includes('hewan') || text.includes('aves') || text.includes('mamalia') || text.includes('amfibi') || text.includes('tortoise') || text.includes('gecko') || text.includes('chinchilla') || text.includes('sugar glider')) {
    return 'Ekor';
  }
  return 'Unit';
}

// Industry-standard JWT expiration validator with clock-skew buffer (5 seconds)
export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  if (token === COOKIE_SESSION_MARKER) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(payloadBase64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload);
    if (!parsed || typeof parsed.exp !== 'number') return false;
    const currentTime = Math.floor(Date.now() / 1000);
    // Expired if exp timestamp is less than current time + 5s buffer
    return parsed.exp < (currentTime + 5);
  } catch {
    return true;
  }
}

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'TK-9402',
    subject: 'Verifikasi Aktivasi Paket Pro Akun Catavor',
    category: 'payment',
    priority: 'high',
    status: 'in_progress',
    created_at: '28 Jul 2026, 14:20',
    updated_at: '28 Jul 2026, 14:35',
    messages: [
      {
        id: 'msg-1',
        sender: 'user',
        sender_name: 'Pengelola',
        message: 'Halo Tim Catavor, saya sudah melakukan pembayaran transaksi aktivasi ke Paket Pro via QRIS. Mohon bantuannya untuk verifikasi agar fitur Pro aktif.',
        timestamp: '28 Jul 2026, 14:20'
      },
      {
        id: 'msg-2',
        sender: 'support',
        sender_name: 'Catavor Official Support',
        message: 'Halo! Terima kasih telah melakukan aktivasi Paket Pro. Tim Billing kami sedang memverifikasi mutasi transaksi Anda. Paket Pro akan diaktifkan secara otomatis dalam 5-10 menit.',
        timestamp: '28 Jul 2026, 14:35'
      }
    ]
  },
  {
    id: 'TK-8291',
    subject: 'Kustomisasi URL Slug Katalog',
    category: 'technical',
    priority: 'normal',
    status: 'resolved',
    created_at: '25 Jul 2026, 09:15',
    updated_at: '25 Jul 2026, 09:40',
    messages: [
      {
        id: 'msg-10',
        sender: 'user',
        sender_name: 'Pengelola',
        message: 'Bagaimana cara mengubah URL slug katalog saya agar lebih ringkas?',
        timestamp: '25 Jul 2026, 09:15'
      },
      {
        id: 'msg-11',
        sender: 'support',
        sender_name: 'Catavor Official Support',
        message: 'Halo! Anda dapat menyesuaikan slug katalog pada menu Pengaturan > Informasi Identitas. Pastikan slug yang digunakan huruf kecil tanpa spasi dan belum dipakai oleh katalog lain.',
        timestamp: '25 Jul 2026, 09:40'
      }
    ]
  }
];

// Helper for adaptive desktop header scale based on title length
const getDesktopHeaderScale = (titleStr: string) => {
  const len = titleStr.trim().length
  if (len <= 12) {
    return { titleFontSize: '1.85rem', iconSize: 36, maxWidth: '480px', badgeFontSize: '0.68rem' }
  } else if (len <= 24) {
    return { titleFontSize: '1.45rem', iconSize: 30, maxWidth: '400px', badgeFontSize: '0.62rem' }
  } else {
    return { titleFontSize: '1.2rem', iconSize: 26, maxWidth: '320px', badgeFontSize: '0.58rem' }
  }
}


interface CommentItem {
  id: number
  article_id: number
  name: string
  email?: string
  content: string
  parent_id?: number
  reply_to_name?: string
  status?: string
  created_at: string
  updated_at: string
  article?: {
    id: number
    title: string
    slug: string
  }
  parent?: {
    id: number
    name: string
  }
  replies?: CommentItem[]
}

interface Article {
  id: number
  title: string
  content: string
  image_url?: string
  author?: string
  read_time?: string
  slug?: string
  meta_description?: string
  is_comments_enabled?: boolean
  require_comment_approval?: boolean
  require_comment_email?: boolean
  verify_comment_email_domain?: boolean
  comments?: CommentItem[]
  comments_count?: number
  created_at: string
  updated_at: string
}

/* ==========================================================================
   OPERATIONAL HOURS HELPER & DYNAMIC COMPONENTS
   ========================================================================== */

function App() {
  // Parse path for store slug: /{slug}, /u/{slug}, or verified custom domain host
  const getStoreSlug = () => {
    const customSlug = getCustomDomainMeta().slug;
    if (customSlug) {
      return customSlug;
    }
    const path = window.location.pathname.toLowerCase();
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0) {
      return null;
    }
    
    if ((parts[0] === 'u' || parts[0] === 'login') && parts.length > 1 && !isReservedStoreSlug(parts[1])) {
      return parts[1];
    }

    if (!isReservedStoreSlug(parts[0])) {
      return parts[0];
    }

    try {
      const q = new URLSearchParams(window.location.search).get('slug');
      if (q && !isReservedStoreSlug(q)) return q;
    } catch {}

    return null;
  };
  const [storeSlug, setStoreSlug] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase().trim().replace(/\/+$/, '') || '/';
      if (
        isCatalogChooserRoute(p) ||
        p === '/admin' || p.startsWith('/admin/') ||
        p === '/platform' || p.startsWith('/platform/') ||
        p === '/ops' || p.startsWith('/ops/') ||
        p === '/login' ||
        p === '/forgot-password' || p === '/reset-password' ||
        p === '/bantuan' || p === '/help' || p === '/support' ||
        p === '/tentang-kami' || p === '/tentang' || p === '/about' ||
        p === '/kontak' || p === '/contact' ||
        p === '/register' || p.startsWith('/register/') ||
        p === '/checkout' || p.startsWith('/checkout') ||
        p === '/terms' || p === '/privacy' || p === '/acceptable-use' || p === '/acceptable_use' ||
        p === '/syarat-ketentuan' || p === '/kebijakan-privasi' || p === '/ketentuan-penggunaan' ||
        p === '/policies' || p === '/kebijakan' || p === '/legal' ||
        p === '/prohibited' || p === '/barang-terlarang' ||
        p === '/subscription' || p === '/ketentuan-langganan' ||
        p === '/transactions' || p === '/pedoman-transaksi' ||
        p === '/moderation' || p === '/standar-moderasi' ||
        p === '/' || p === ''
      ) {
        const customSlug = getCustomDomainMeta().slug;
        if (
          customSlug &&
          !isReservedStoreSlug(customSlug) &&
          (p === '/' || p === '' || p === '/about' || p === '/about/share' || p === '/sightings' || p === '/share' || p === '/qrcode' || p === '/qr')
        ) {
          return customSlug;
        }
        return null;
      }
    }
    const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
    const urlSlug = getStoreSlug();
    if (urlSlug && isValid(urlSlug)) return urlSlug;
    const activeResolved = resolveActiveStoreSlug();
    if (activeResolved && isValid(activeResolved)) return activeResolved;
    return null;
  });

  // Persistent Onboarding Registration State across Page Refreshes & Industry Standard Clean URLs
  const loadSavedRegistrationState = () => {
    try {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/admin')) {
        return {
          tab: 'home' as const,
          step: 1 as const,
          plan: 'free' as const,
          form: { name: '', email: '', password: '', store_name: '', store_slug: '' }
        };
      }
      const urlParams = new URLSearchParams(window.location.search);
      const urlPlan = urlParams.get('plan');
      const urlBilling = urlParams.get('billing');

      let pathTab: 'home' | 'login' | 'register' | 'checkout' | 'terms' | 'privacy' | 'acceptable_use' | 'prohibited' | 'subscription' | 'transactions' | 'moderation' | 'help' | 'about' | 'contact' = 'home';
      let pathStep: 1 | 2 | 3 = 1;

        const curToken = getClientSessionMarker();
      const isAuthenticated = Boolean(curToken && !isTokenExpired(curToken));

      if (isAuthenticated) {
        clearRegistrationDrafts();
      }

      if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
        pathTab = isAuthenticated ? 'home' : 'login';
      } else if (path === '/checkout') {
        if (isAuthenticated) {
          pathTab = 'home';
        } else {
          const parsedForm = readSafeRegistrationDraft();
          pathTab = 'checkout';
          if (hasRegistrationCheckoutDraft(parsedForm)) {
            pathStep = 3;
          }
        }
      } else if (path === '/register' || path === '/register/step-1') {
        pathTab = isAuthenticated ? 'home' : 'register';
        pathStep = 1;
      } else if (path === '/register/step-2') {
        pathTab = isAuthenticated ? 'home' : 'register';
        pathStep = 2;
      } else if (path === '/register/step-3') {
        pathTab = isAuthenticated ? 'home' : 'register';
        pathStep = 3;
      } else if (
        path === '/terms' || path === '/syarat-ketentuan' || path === '/policies' || path === '/kebijakan' || path === '/legal'
      ) {
        pathTab = 'terms';
      } else if (path === '/subscription' || path === '/ketentuan-langganan') {
        pathTab = 'subscription';
      } else if (path === '/transactions' || path === '/pedoman-transaksi') {
        pathTab = 'transactions';
      } else if (path === '/moderation' || path === '/standar-moderasi') {
        pathTab = 'moderation';
      } else if (path === '/prohibited' || path === '/barang-terlarang') {
        pathTab = 'prohibited';
      } else if (path === '/privacy' || path === '/kebijakan-privasi') {
        pathTab = 'privacy';
      } else if (path === '/acceptable-use' || path === '/acceptable_use' || path === '/ketentuan-penggunaan' || path === '/prohibited' || path === '/barang-terlarang') {
        pathTab = 'acceptable_use';
      } else if (path === '/bantuan' || path === '/help' || path === '/support') {
        pathTab = 'help';
      } else if (path === '/tentang-kami' || path === '/tentang' || path === '/about') {
        pathTab = 'about';
      } else if (path === '/kontak' || path === '/contact') {
        pathTab = 'contact';
      } else {
        const queryTab = urlParams.get('tab');
        const queryStep = urlParams.get('step');
        if (['login', 'register', 'terms', 'privacy', 'acceptable_use', 'help', 'about', 'contact'].includes(queryTab || '')) {
          pathTab = queryTab as any;
          if (queryStep) {
            const stepNum = parseInt(queryStep, 10);
            if (stepNum >= 1 && stepNum <= 3) pathStep = stepNum as 1 | 2 | 3;
          }
        } else {
          const savedTab = sessionStorage.getItem('catavor_portal_tab');
          if (['terms', 'privacy', 'acceptable_use'].includes(savedTab || '')) {
            pathTab = savedTab as any;
          }
        }
      }

      const savedPlan = sessionStorage.getItem('catavor_register_plan');
      const savedBilling = sessionStorage.getItem('catavor_register_billing');
      const savedFormDraft = readSafeRegistrationDraft();

      const rawPlan = urlPlan || savedPlan || 'free';
      const finalPlan = (rawPlan === 'pro' ? 'pro_starter' : rawPlan) as 'free' | 'pro_starter' | 'pro_business';
      const finalBilling: 'monthly' | 'annual' = (urlBilling === 'annual' || urlBilling === 'monthly')
        ? (urlBilling as 'monthly' | 'annual')
        : ((savedBilling === 'annual' || savedBilling === 'monthly' ? savedBilling : 'monthly') as 'monthly' | 'annual');
      let finalForm: any = savedFormDraft
        ? { name: '', email: '', password: '', store_name: '', store_slug: '', ...savedFormDraft }
        : { name: '', email: '', password: '', store_name: '', store_slug: '' };
      try {
        const u = localStorage.getItem('catavor_user');
        if (u) {
          const parsedU = JSON.parse(u);
          if (parsedU.google_id && !finalForm.google_id) {
            finalForm.google_id = parsedU.google_id;
          }
        }
      } catch {}

      return {
        tab: pathTab,
        step: pathStep,
        plan: finalPlan,
        billing: finalBilling,
        form: finalForm
      };
    } catch {
      return {
        tab: 'home' as const,
        step: 1 as const,
        plan: 'free' as const,
        billing: 'monthly' as const,
        form: { name: '', email: '', password: '', store_name: '', store_slug: '' }
      };
    }
  };

  const initialRegState = loadSavedRegistrationState();

  const [portalTab, setPortalTab] = useState<'home' | 'login' | 'register' | 'checkout' | 'terms' | 'privacy' | 'acceptable_use' | 'prohibited' | 'subscription' | 'transactions' | 'moderation' | 'help' | 'about' | 'contact'>(initialRegState.tab as any);
  const [registerPlan, setRegisterPlan] = useState<'free' | 'pro_starter' | 'pro_business'>(
    (initialRegState.plan as any) === 'pro' ? 'pro_starter' : (initialRegState.plan as any) || 'free'
  );
  const [registerBillingCycle, setRegisterBillingCycle] = useState<'monthly' | 'annual'>(initialRegState.billing || 'monthly');
  const [registerStep, setRegisterStep] = useState<1 | 2 | 3>(initialRegState.step);
  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'qris'>('bank');
  const [paymentProofPreview, setPaymentProofPreview] = useState<string | null>(null);
  const [paymentProofNote, setPaymentProofNote] = useState<string>('');
  const [showPaymentSuccessModal, setShowPaymentSuccessModal] = useState<boolean>(false);
  const [copiedAccountToast, setCopiedAccountToast] = useState<boolean>(false);
  const [externalUrlWarning, setExternalUrlWarning] = useState<string | null>(null);

  const handleSafeExternalRedirect = (rawUrl?: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!rawUrl) return;
    void import('./utils/urlSecurity').then(({ checkUrlSecurity }) => {
      const sec = checkUrlSecurity(rawUrl);
      if (!sec.isSafe || sec.sanitizedUrl === '#') {
        showToast('Tautan tidak valid atau diblokir demi keamanan', 'error');
        return;
      }

      if (!sec.isExternal) {
        if (sec.sanitizedUrl.startsWith('mailto:') || sec.sanitizedUrl.startsWith('tel:')) {
          window.location.href = sec.sanitizedUrl;
        } else if (sec.sanitizedUrl.startsWith('/')) {
          window.history.pushState({}, '', sec.sanitizedUrl);
          window.dispatchEvent(new PopStateEvent('popstate'));
        } else {
          window.location.href = sec.sanitizedUrl;
        }
        return;
      }

      if (sec.requiresWarning) {
        setExternalUrlWarning(sec.sanitizedUrl);
      } else {
        const newWin = window.open(sec.sanitizedUrl, '_blank', 'noopener,noreferrer');
        if (newWin) newWin.opener = null;
      }
    });
  };

  useEffect(() => {
    const handleGlobalExternalPrompt = (e: any) => {
      if (e.detail?.url) {
        setExternalUrlWarning(e.detail.url);
      }
    };
    window.addEventListener('catavor_prompt_external_url', handleGlobalExternalPrompt);
    return () => window.removeEventListener('catavor_prompt_external_url', handleGlobalExternalPrompt);
  }, []);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [selectedNotificationDetail, setSelectedNotificationDetail] = useState<any | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const urlId = urlParams.get('id');
        if (urlId) {
          const savedId = sessionStorage.getItem('catavor_active_desktop_notification_id');
          const savedData = sessionStorage.getItem('catavor_active_desktop_notification_data');
          if (savedData && savedId === urlId) {
            return JSON.parse(savedData);
          }
        }
      }
    } catch {}
    return null;
  });

  // Notifications Pagination & Infinite Scroll State (Desktop)
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<'all' | 'unread' | 'read' | 'security' | 'system'>('all');
  const [notifSearchQuery, setNotifSearchQuery] = useState<string>('');
  const [notifDebouncedSearch, setNotifDebouncedSearch] = useState<string>('');
  const [notifPage, setNotifPage] = useState<number>(1);
  const [notifHasMore, setNotifHasMore] = useState<boolean>(true);
  const [notifLoadingMore, setNotifLoadingMore] = useState<boolean>(false);
  const [notifInitialLoading, setNotifInitialLoading] = useState<boolean>(false);
  const [notifTotal, setNotifTotal] = useState<number>(0);
  const [popoverNotifications, setPopoverNotifications] = useState<any[]>([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [notifSecurityCountState, setNotifSecurityCountState] = useState<number>(0);
  const [notifSystemCountState, setNotifSystemCountState] = useState<number>(0);
  const notifSentinelRef = useRef<HTMLDivElement | null>(null);
  const notifSearchInitialMount = useRef<boolean>(true);
  const desktopFetchingNotifIdRef = useRef<string | null>(null);

  // Debounce search query (300ms) for server-side search
  useEffect(() => {
    const timer = setTimeout(() => {
      setNotifDebouncedSearch(notifSearchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [notifSearchQuery]);

  // Realtime Notifications Synchronizer & API Handlers (Desktop)
  const fetchNotificationsFromBackend = useCallback(async (
    pageToFetch: number = 1,
    append: boolean = false,
    categoryToUse: 'all' | 'unread' | 'read' | 'security' | 'system' = notifCategoryFilter,
    searchToUse: string = notifDebouncedSearch
  ) => {
    try {
      const token = getClientSessionMarker();
      const hasUserSession = Boolean(token || localStorage.getItem('catavor_user'));
      if (!hasUserSession) {
        setNotifInitialLoading(false);
        setNotifLoadingMore(false);
        return;
      }
      if (pageToFetch === 1 && !append) {
        setNotifInitialLoading(true);
      } else {
        setNotifLoadingMore(true);
      }
      const slug = storeSlug || getStoreSlug() || '';
      const filterParam = (categoryToUse === 'unread' || categoryToUse === 'read') ? categoryToUse : 'all';
      const categoryParam = categoryToUse;
      const searchParam = encodeURIComponent(searchToUse.trim());

      const res = await fetch(`/api/notifications?page=${pageToFetch}&limit=20&filter=${filterParam}&category=${categoryParam}${searchParam ? `&q=${searchParam}` : ''}${slug ? `&slug=${encodeURIComponent(slug)}` : ''}`, {
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (res.ok) {
        const json = await res.json();
        const dataList = Array.isArray(json.data) ? json.data : [];
        if (append) {
          setNotifications(prev => {
            const existingIds = new Set(prev.map(n => String(n.id)));
            const newItems = dataList.filter((n: any) => !existingIds.has(String(n.id)));
            return [...prev, ...newItems];
          });
        } else {
          setNotifications(dataList);
          if (pageToFetch === 1 && categoryToUse === 'all' && !searchToUse.trim()) {
            setPopoverNotifications(dataList);
          }
        }
        setNotifPage(pageToFetch);
        setNotifHasMore(Boolean(json.has_more));
        if (typeof json.unread_count === 'number') {
          setNotifUnreadCount(json.unread_count);
        }
        if (typeof json.security_count === 'number') {
          setNotifSecurityCountState(json.security_count);
        }
        if (typeof json.system_count === 'number') {
          setNotifSystemCountState(json.system_count);
        }
        if (typeof json.total_all === 'number') {
          setNotifTotal(json.total_all);
        } else if (typeof json.total === 'number') {
          setNotifTotal(json.total);
        }
      } else {
        // Safe Circuit Breaker: Stop infinite scroll immediately on 403 or non-200 responses
        setNotifHasMore(false);
      }
    } catch (err) {
      setNotifHasMore(false);
      console.warn('Silent fallback for notifications API:', err);
    } finally {
      setNotifInitialLoading(false);
      setNotifLoadingMore(false);
    }
  }, [storeSlug, notifCategoryFilter, notifDebouncedSearch]);

  const loadMoreNotifications = useCallback(() => {
    if (notifLoadingMore || notifInitialLoading || !notifHasMore) return;
    fetchNotificationsFromBackend(notifPage + 1, true, notifCategoryFilter, notifDebouncedSearch);
  }, [notifLoadingMore, notifInitialLoading, notifHasMore, notifPage, notifCategoryFilter, notifDebouncedSearch, fetchNotificationsFromBackend]);

  const handleNotifFilterChange = useCallback((newCategory: 'all' | 'unread' | 'read' | 'security' | 'system') => {
    setNotifCategoryFilter(newCategory);
    setNotifFilter((newCategory === 'unread' || newCategory === 'read') ? newCategory : 'all');
    setNotifPage(1);
    fetchNotificationsFromBackend(1, false, newCategory, notifDebouncedSearch);
  }, [fetchNotificationsFromBackend, notifDebouncedSearch]);

  // Sync debounced search to backend
  useEffect(() => {
    if (notifSearchInitialMount.current) {
      notifSearchInitialMount.current = false;
      return;
    }
    setNotifPage(1);
    fetchNotificationsFromBackend(1, false, notifCategoryFilter, notifDebouncedSearch);
  }, [notifDebouncedSearch]);

  const handleMarkAsRead = useCallback(async (notifId: string | number) => {
    const targetId = String(notifId);
    const prevNotifications = notifications;
    const prevPopover = popoverNotifications;
    const prevUnread = notifUnreadCount;
    const wasUnread =
      prevNotifications.some(n => String(n.id) === targetId && !n.read) ||
      prevPopover.some(n => String(n.id) === targetId && !n.read);

    setNotifications(prev => prev.map(n => String(n.id) === targetId ? { ...n, read: true } : n));
    setPopoverNotifications(prev => prev.map(n => String(n.id) === targetId ? { ...n, read: true } : n));
    if (wasUnread) {
      setNotifUnreadCount(prev => Math.max(0, prev - 1));
    }
    try {
      const token = getClientSessionMarker();
      if (!token && !localStorage.getItem('catavor_user')) return;
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch (err) {
      setNotifications(prevNotifications);
      setPopoverNotifications(prevPopover);
      setNotifUnreadCount(prevUnread);
      showToast('Gagal menandai notifikasi terbaca', 'error');
      console.warn('Failed to mark read on server:', err);
    }
  }, [storeSlug, notifications, popoverNotifications, notifUnreadCount]);

  const handleTrackNotifClick = useCallback(async (notifId: string | number) => {
    try {
      const token = getClientSessionMarker();
      if (!token && !localStorage.getItem('catavor_user')) return;
      const slug = storeSlug || getStoreSlug() || '';
      await fetch(`/api/notifications/${encodeURIComponent(notifId)}/click`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
    } catch {}
  }, [storeSlug]);

  const handleMarkAllAsRead = useCallback(async () => {
    const prevNotifications = notifications;
    const prevPopover = popoverNotifications;
    const prevUnread = notifUnreadCount;
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setPopoverNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setNotifUnreadCount(0);
    try {
      const token = getClientSessionMarker();
      if (!token && !localStorage.getItem('catavor_user')) return;
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch('/api/notifications/read-all', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      showToast('Semua notifikasi telah ditandai dibaca!');
    } catch (err) {
      setNotifications(prevNotifications);
      setPopoverNotifications(prevPopover);
      setNotifUnreadCount(prevUnread);
      showToast('Gagal menandai semua notifikasi terbaca', 'error');
      console.warn('Failed to mark all read on server:', err);
    }
  }, [storeSlug, notifications, popoverNotifications, notifUnreadCount]);

  const handleClearReadNotifications = useCallback(async () => {
    const prevNotifications = notifications;
    const prevPopover = popoverNotifications;
    const prevTotal = notifTotal;
    const removedCount = prevNotifications.filter(n => n.read).length;
    setNotifications(prev => prev.filter(n => !n.read));
    setPopoverNotifications(prev => prev.filter(n => !n.read));
    if (removedCount > 0) {
      setNotifTotal(c => Math.max(0, c - removedCount));
    }
    try {
      const token = getClientSessionMarker();
      if (!token && !localStorage.getItem('catavor_user')) return;
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch('/api/notifications/clear-read', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      showToast('Riwayat notifikasi terbaca telah dibersihkan!');
      fetchNotificationsFromBackend(1, false);
    } catch (err) {
      setNotifications(prevNotifications);
      setPopoverNotifications(prevPopover);
      setNotifTotal(prevTotal);
      showToast('Gagal membersihkan riwayat notifikasi terbaca', 'error');
      console.warn('Failed to clear read notifications on server:', err);
    }
  }, [storeSlug, fetchNotificationsFromBackend, notifications, popoverNotifications, notifTotal]);
  const [pendingNotifDelete, setPendingNotifDelete] = useState<PendingNotificationDeleteAction | null>(null);
  useModalBackHandler({
    isOpen: Boolean(pendingNotifDelete),
    onClose: () => setPendingNotifDelete(null),
    modalId: 'desktop-notif-delete-confirm',
  });
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityTotal, setActivityTotal] = useState<number>(0);
  const [activityPage, setActivityPage] = useState<number>(1);
  const [activityLimit, setActivityLimit] = useState<number>(15);
  const [activityHasMore, setActivityHasMore] = useState<boolean>(true);
  const [activityLoading, setActivityLoading] = useState<boolean>(false);
  const [activityCategory, setActivityCategory] = useState<string>('all');
  const [activitySearch, setActivitySearch] = useState<string>('');
  const [activitySearchInput, setActivitySearchInput] = useState<string>('');
  const [activitySelectedLog, setActivitySelectedLog] = useState<any | null>(null);
  const [isExportingActivity, setIsExportingActivity] = useState<boolean>(false);
  const [copiedActivityDiff, setCopiedActivityDiff] = useState<boolean>(false);
  const activitySearchTimerRef = useRef<number | null>(null);
  const activityRequestSeqRef = useRef<number>(0);

  useModalBackHandler({
    isOpen: Boolean(activitySelectedLog),
    onClose: () => setActivitySelectedLog(null),
    modalId: 'desktop-merchant-audit-diff-modal',
  });

  const fetchActivityLogs = useCallback(async (pageToFetch: number = 1, append: boolean = false, category: string = activityCategory, search: string = activitySearch, limit: number = activityLimit) => {
    const reqSeq = ++activityRequestSeqRef.current;
    try {
      if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
        return;
      }
      const token = getClientSessionMarker();
      if (!token) {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
        return;
      }
      const slug = storeSlug || getStoreSlug() || '';
      if (isPlatformAdminPathname() || !slug || isReservedStoreSlug(slug)) {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
        return;
      }
      setActivityLoading(true);
      const endpoint = '/api/activity-logs';

      const queryParams = new URLSearchParams({
        page: String(pageToFetch),
        limit: String(limit),
        category: category,
        q: search,
      });

      const res = await fetch(`${endpoint}?${queryParams.toString()}`, {
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (reqSeq !== activityRequestSeqRef.current) return;
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== activityRequestSeqRef.current) return;
        const dataList = Array.isArray(json.data) ? json.data : [];
        if (append) {
          setActivityLogs(prev => {
            const existingIds = new Set(prev.map(item => item.id));
            const newItems = dataList.filter((item: any) => !existingIds.has(item.id));
            return [...prev, ...newItems];
          });
        } else {
          setActivityLogs(dataList);
        }
        setActivityPage(pageToFetch);
        setActivityTotal(json.total || 0);
        setActivityHasMore(Boolean(json.has_more));
      }
    } catch (err) {
      if (reqSeq === activityRequestSeqRef.current) {
        console.warn('Failed to fetch activity logs:', err);
      }
    } finally {
      if (reqSeq === activityRequestSeqRef.current) {
        setActivityLoading(false);
      }
    }
  }, [storeSlug, activityCategory, activitySearch, activityLimit]);

  // Store Activity & Dormancy State (Desktop)
  const [extendingActivity, setExtendingActivity] = useState<boolean>(false);
  const handleExtendStoreActivity = useCallback(async () => {
    try {
      setExtendingActivity(true);
      const token = getClientSessionMarker();
      if (!token) return;
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch('/api/stores/extend-activity', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Masa aktif katalog berhasil diperpanjang 45 hari!');
        const nextAct = data.last_activity_at || new Date().toISOString();
        setSettings(prev => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: undefined,
          last_activity_at: nextAct
        }));
        setUserStores(prev => {
          const updated = prev.map(s =>
            s.slug?.toLowerCase() === slug.toLowerCase()
              ? { ...s, dormancy_status: 'active', is_suspended: false, suspension_reason: 'none', last_activity_at: nextAct }
              : s
          );
          try { localStorage.setItem('catavor_stores', JSON.stringify(updated)); } catch {}
          return updated;
        });
      } else {
        showToast(data.message || 'Gagal memperpanjang masa aktif', 'error');
      }
    } catch (err) {
      showToast('Gagal menghubungi server', 'error');
    } finally {
      setExtendingActivity(false);
    }
  }, [storeSlug]);

  // Check 1-Click Reactivation URL Parameter (?reactivated=true) & Gateway Return (?payment=success)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reactivated') === 'true') {
        showToast('Selamat! Katalog Anda berhasil diaktifkan kembali. Masa aktif diperpanjang 45 hari.');
        params.delete('reactivated');
        const newQuery = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
        const nowIso = new Date().toISOString();
        setSettings(prev => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: undefined,
          last_activity_at: nowIso
        }));
      }

      const paymentReturnParam = (params.get('payment') || '').toLowerCase();
      if (['success', 'failed', 'expired', 'cancelled', 'canceled'].includes(paymentReturnParam)) {
        const ord = params.get('order_number');
        if (ord) {
          fetch(`/api/subscription/orders/${encodeURIComponent(ord)}/sync`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
            }
          })
            .then(res => res.json())
            .then(async (data) => {
              const ordObj = data?.order || data?.data;
              const effStatus = String(ordObj?.payment_status || data?.remote_status || '').toLowerCase();
              const isPaid = Boolean(
                data?.success && (
                  data?.sync_action === 'paid' ||
                  data?.sync_action === 'already_paid' ||
                  effStatus === 'paid'
                )
              );
              if (data && data.quota) {
                if (desktopApplyQuotaSnapshotRef.current) {
                  desktopApplyQuotaSnapshotRef.current(data.quota);
                } else {
                  setStoreQuota(data.quota);
                }
              }
              if (desktopFetchMyQuotaRef.current) {
                desktopFetchMyQuotaRef.current(true);
              }
              const resolvedPlanName = data?.plan_name || data?.quota?.plan?.name || (ordObj?.plan_code === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter');
              if (isPaid) {
                fetchNotificationsFromBackend(1, false);
                const { describeAulaaChannelLabel } = await import('../../shared/finance/checkoutPaymentUtils');
                const validUntil = data?.quota?.plan_expires_at
                  ? new Date(data.quota.plan_expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                  : undefined;
                setGatewayActivationSuccess({
                  orderNumber: ordObj?.order_number || ord,
                  planCode: ordObj?.plan_code || data?.quota?.plan?.code,
                  planName: resolvedPlanName,
                  amountRupiah: Number(ordObj?.final_amount || 0),
                  paymentChannelLabel: describeAulaaChannelLabel(ordObj?.payment_method),
                  validUntilLabel: validUntil,
                });
              } else if (effStatus === 'expired' || effStatus === 'failed') {
                fetchNotificationsFromBackend(1, false);
                const { describeActiveManualChannels, describeAulaaChannelLabel, resolveEnabledPaymentFamilies } = await import('../../shared/finance/checkoutPaymentUtils');
                let liveSettings: Record<string, any> = { ...settings, ...platformSettings };
                try {
                  const sRes = await fetch('/api/settings', { cache: 'no-store' });
                  if (sRes.ok) {
                    const sJson = await sRes.json();
                    const sData = sJson?.data || sJson;
                    if (sData && typeof sData === 'object') liveSettings = { ...liveSettings, ...sData };
                  }
                } catch {}
                const manualAvail = resolveEnabledPaymentFamilies(liveSettings).manualEnabled;
                setGatewayOrderTerminal({
                  kind: effStatus,
                  orderNumber: ordObj?.order_number || ord,
                  planName: resolvedPlanName,
                  amountRupiah: Number(ordObj?.final_amount || 0),
                  paymentChannelLabel: describeAulaaChannelLabel(ordObj?.payment_method),
                  manualFallbackAvailable: manualAvail,
                  manualChannelsLabel: manualAvail ? describeActiveManualChannels(liveSettings) : '',
                });
              } else if (effStatus === 'cancelled' || effStatus === 'canceled' || effStatus === 'rejected') {
                fetchNotificationsFromBackend(1, false);
                showToast(`Tagihan ${ord} telah dibatalkan`, 'info');
              } else {
                showToast(`Tagihan ${ord} menunggu pembayaran`, 'info');
              }
            })
            .catch(() => {
              showToast(`Memeriksa status tagihan ${ord}...`, 'info');
            });
        }
        params.delete('payment');
        params.delete('order_number');
        const newQuery = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
      }
    } catch {}
  }, []);

  const desktopFetchMyQuotaRef = useRef<((force?: boolean, overrideSlug?: string) => void) | null>(null);
  const desktopApplyQuotaSnapshotRef = useRef<((quotaData: any) => void) | null>(null);
  const desktopActiveTicketRef = useRef<string | number | null>(null);
  const desktopFetchTicketDetailsRef = useRef<((id: string | number) => void) | null>(null);
  const desktopFetchSupportTicketsRef = useRef<((silent?: boolean, page?: number) => void) | null>(null);
  const desktopFetchTicketsPingRef = useRef<(() => void) | null>(null);
  // checkTokenValidity dideklarasikan setelah effect resync idle, jadi via ref
  const desktopCheckTokenValidityRef = useRef<((force?: boolean) => void) | null>(null);
  const desktopVerifiedTokenRef = useRef<string | null>(null);
  const desktopLastTokenCheckTimeRef = useRef<number>(0);
  const desktopLastQuotaFetchTimeRef = useRef<number>(0);
  const desktopLastLoadedSlugRef = useRef<string | null>(null);
  const desktopLastLoadedTimeRef = useRef<number>(0);
  const portalTabRef = useRef(portalTab);
  portalTabRef.current = portalTab;
  const storeSlugRef = useRef(storeSlug);
  storeSlugRef.current = storeSlug;
  const desktopIsFetchingTicketsRef = useRef<boolean>(false);
  const desktopLastTicketsFetchTimeRef = useRef<number>(0);
  const desktopIsFetchingTicketDetailsRef = useRef<string | number | null>(null);
  const desktopTicketReplyDebounceRef = useRef<any>(null);
  const desktopRecentNotifEventsRef = useRef<Set<string>>(new Set());
  const desktopLastStoreStatusToastTimeRef = useRef<number>(0);
  const [sseAuthEpoch, setSseAuthEpoch] = useState<number>(0);
  const sseAuthInitRef = useRef<boolean>(false);

  // Hook for initial load and SSE real-time stream subscription (Desktop)
  useEffect(() => {
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformPortalRoute =
      curPath === '/admin' ||
      curPath.startsWith('/admin/') ||
      curPath === '/platform' ||
      curPath.startsWith('/platform/') ||
      curPath === '/ops' ||
      curPath.startsWith('/ops/');
    if (isPlatformPortalRoute) return;

    const token = getClientSessionMarker();
    const hasUserSession = Boolean(token || localStorage.getItem('catavor_user'));
    if (!hasUserSession) return;

    fetchNotificationsFromBackend(1, false);

    const slug = storeSlug || getStoreSlug() || '';

    let cancelled = false;
    let unsubscribeStream: () => void = () => {};
    void import('../../shared/realtime/sharedNotificationStream').then(({ subscribeSharedNotificationStream }) => {
      if (cancelled) return;
      unsubscribeStream = subscribeSharedNotificationStream({
      slug,
      onMessage: (_raw, payload) => {
        try {
          if (payload && payload.event === 'session_revoked') {
            unsubscribeStream();
            notifyUnauthorized('Sesi Anda telah dicabut dari perangkat lain.');
            return;
          }
          const currentSlug = (storeSlug || getStoreSlug() || '').toLowerCase();

          if (payload && (payload.event === 'ticket_reply_from_staff' || payload.event === 'ticket_reply_from_user')) {
            const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
            // If the reply belongs to another store, do NOT alert or increment unread badge on this store's screen
            if (eventSlug && currentSlug && eventSlug !== currentSlug) {
              return;
            }

            const incomingTicketId = payload.ticket?.ticket_id || payload.ticket?.id;
            const isViewingThisTicket = desktopActiveTicketRef.current && (
              String(desktopActiveTicketRef.current) === String(incomingTicketId)
            );

            // Alert user only if not actively viewing this exact ticket thread
            if (!isViewingThisTicket) {
              if (typeof playSupportChime === 'function') {
                playSupportChime();
              }
              showToast('1 pesan masuk', 'info');
            }

            // Event-Driven Instant Reactivity: Debounce refresh to eliminate request storms across multi-event streams
            if (desktopTicketReplyDebounceRef.current) {
              clearTimeout(desktopTicketReplyDebounceRef.current);
            }
            desktopTicketReplyDebounceRef.current = setTimeout(() => {
              if (desktopActiveTicketRef.current && desktopFetchTicketDetailsRef.current) {
                desktopFetchTicketDetailsRef.current(desktopActiveTicketRef.current);
              }
              if (desktopFetchSupportTicketsRef.current) {
                desktopFetchSupportTicketsRef.current(true);
              }
              if (desktopFetchTicketsPingRef.current) {
                desktopFetchTicketsPingRef.current();
              }
            }, 350);
          } else if (payload && payload.event === 'ticket_status_updated') {
            const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
            if (eventSlug && currentSlug && eventSlug !== currentSlug) {
              return;
            }
            showToast('Status tiket bantuan telah diperbarui', 'info');
            if (desktopTicketReplyDebounceRef.current) {
              clearTimeout(desktopTicketReplyDebounceRef.current);
            }
            desktopTicketReplyDebounceRef.current = setTimeout(() => {
              if (desktopActiveTicketRef.current && desktopFetchTicketDetailsRef.current) {
                desktopFetchTicketDetailsRef.current(desktopActiveTicketRef.current);
              }
              if (desktopFetchSupportTicketsRef.current) {
                desktopFetchSupportTicketsRef.current(true);
              }
              if (desktopFetchTicketsPingRef.current) {
                desktopFetchTicketsPingRef.current();
              }
            }, 350);
          } else if (payload && (
            payload.event === 'store_status_updated' ||
            (payload.store && (payload.store.is_banned || payload.store.is_suspended !== undefined || payload.store.dormancy_status))
          )) {
            const eventSlug = (payload.store?.slug || payload.slug || '').toLowerCase();
            if (!eventSlug || !currentSlug || eventSlug === currentSlug) {
              const isBannedEvent = payload.store 
                ? (payload.store.is_banned === true || payload.store.dormancy_status === 'banned') 
                : (payload.is_banned === true || payload.dormancy_status === 'banned');
              if (isBannedEvent) {
                // REAL-TIME STORE BANNED HANDLER (INSTANT EVICTION TO CATALOG CHOOSER)
                const bannedMessage = payload.store?.message || `Profil katalog '${eventSlug || currentSlug}' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform.`;
                desktopLastStoreStatusToastTimeRef.current = Date.now();
                showToast(bannedMessage, 'error');

                setStoreChooserComplianceAlert({
                  type: 'banned',
                  message: bannedMessage,
                  bannedSlug: eventSlug || currentSlug
                });

                try {
                  const targetSlug = currentSlug || eventSlug;
                  if (targetSlug) {
                    sessionStorage.removeItem(`catavor_store_suspended_${targetSlug}`);
                    localStorage.removeItem(`catavor_store_${targetSlug}`);
                  }
                  sessionStorage.removeItem('catavor_active_slug_selected');
                  localStorage.removeItem('catavor_active_slug');
                } catch {}

                document.documentElement.setAttribute('data-theme', 'navy');
                document.body.setAttribute('data-theme', 'navy');
                setStoreSlug(null);
                fetchMyStores();

                window.history.pushState({ chooser: true }, '', '/catalogs');
                setShowStoreSwitcherModal(true);
                return;
              }

              const isSuspendedEvent = payload.store 
                ? (payload.store.is_suspended === true || payload.store.dormancy_status === 'suspended')
                : (payload.notification && (
                    payload.notification.category === 'PENANGGUHAN' ||
                    payload.notification.category === 'SUSPEND' ||
                    payload.notification.title?.includes('Ditangguhkan') ||
                    payload.notification.title?.includes('Penangguhan') ||
                    payload.notification.title?.includes('Dibekukan')
                  ));
              const isRestored = !isSuspendedEvent;

              if (isRestored) {
                desktopLastStoreStatusToastTimeRef.current = Date.now();
                showToast('Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.', 'success');
                try {
                  const targetSlug = currentSlug || eventSlug;
                  if (targetSlug) {
                    sessionStorage.removeItem(`catavor_store_suspended_${targetSlug}`);
                  }
                  sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                  sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                  sessionStorage.removeItem('catavor_active_appeal_ticket');
                  sessionStorage.removeItem('catavor_active_desktop_notification_id');
                  sessionStorage.removeItem('catavor_active_desktop_notification_data');
                } catch {}
                if (typeof window !== 'undefined') {
                  const p = window.location.pathname.toLowerCase();
                  if (p.endsWith('/appeal') || p.endsWith('/banding')) {
                    const cleanSlug = currentSlug || eventSlug;
                    window.history.replaceState({}, '', cleanSlug ? `/${cleanSlug}/admin` : '/admin');
                  }
                }
                setDesktopSuspendedView('hub');
                const targetSlug = currentSlug || eventSlug;
                if (targetSlug) {
                  loadData(targetSlug);
                }
                fetchMyStores();
              } else {
                // REAL-TIME STORE SUSPENSION HANDLER (INSTANT ISOLATION & CLEANUP)
                const reason = payload.store?.suspension_reason || 'moderation_violation';
                const suspendedMessage = payload.store?.message || payload.notification?.message || 'Akun toko Anda telah ditangguhkan sementara oleh Tim Kepatuhan platform.';
                desktopLastStoreStatusToastTimeRef.current = Date.now();
                showToast(suspendedMessage, 'error');

                // 1. Mutate settings state immediately
                setSettings(prev => ({
                  ...prev,
                  is_suspended: true,
                  dormancy_status: 'suspended',
                  suspension_reason: reason,
                  dormancy_suspended_at: payload.store?.dormancy_suspended_at || new Date().toISOString()
                }));

                // 2. Persist to storage & update userStores
                try {
                  const targetSlug = currentSlug || eventSlug;
                  if (targetSlug) {
                    sessionStorage.setItem(`catavor_store_suspended_${targetSlug}`, '1');
                    const cached = localStorage.getItem(`catavor_store_${targetSlug}`);
                    if (cached) {
                      const p = JSON.parse(cached);
                      p.is_suspended = true;
                      p.dormancy_status = 'suspended';
                      p.suspension_reason = reason;
                      localStorage.setItem(`catavor_store_${targetSlug}`, JSON.stringify(p));
                    }
                  }
                  const settingsRaw = localStorage.getItem('catavor_settings');
                  if (settingsRaw) {
                    const p = JSON.parse(settingsRaw);
                    p.is_suspended = true;
                    p.dormancy_status = 'suspended';
                    p.suspension_reason = reason;
                    localStorage.setItem('catavor_settings', JSON.stringify(p));
                  }
                } catch {}

                setUserStores(prev => prev.map(s => {
                  if (s.slug?.toLowerCase() === (currentSlug || eventSlug)) {
                    return { ...s, is_suspended: true, dormancy_status: 'suspended', suspension_reason: reason };
                  }
                  return s;
                }));

                // 3. Instant Overlays Cleanup - close all open modals/drawers
                setShowCrudModal(false);
                setEditId(null);
                setSelectedFauna(null);
                setShowQRModal(false);
                setArchiveConfirmModal(null);
                setShowStoreSwitcherModal(false);
                setShowCreateStoreModal(false);
                setShowRekberExplainerModal(false);
                setReportModalData(null);
                setActivePolicyModal(null);
                setShowQuickPolicyModal(null);
                setRenameMasterModalData(null);
                setShowStoreDropdown(false);

                // 4. Force view and tab into isolated suspension hub
                setAdminTab('items');
                setDesktopSuspendedView('hub');

                // 5. Update browser URL to standard admin path
                const slug = currentSlug || eventSlug;
                if (slug && typeof window !== 'undefined') {
                  window.history.replaceState({}, '', `/${slug}/admin`);
                }

                // 6. Refresh tickets to pull latest appeal tickets/messages
                if (desktopFetchSupportTicketsRef.current) {
                  desktopFetchSupportTicketsRef.current(true);
                }
                if (desktopFetchTicketsPingRef.current) {
                  desktopFetchTicketsPingRef.current();
                }
              }
            }
          } else if (payload && payload.event === 'notification_deleted' && payload.notification_id) {
            const delId = String(payload.notification_id);
            setNotifications(prev => {
              const existed = prev.find(n => String(n.id) === delId);
              if (existed) {
                if (!existed.read) setNotifUnreadCount(c => Math.max(0, c - 1));
                setNotifTotal(c => Math.max(0, c - 1));
              }
              return prev.filter(n => String(n.id) !== delId);
            });
            setPopoverNotifications(prev => prev.filter(n => String(n.id) !== delId));
            setSelectedNotificationDetail((prev: any) => (prev && String(prev.id) === delId ? null : prev));
          } else if (payload && payload.notification) {
            const newNotif = payload.notification;
            const notifIdStr = String(newNotif.id || '');

            // Deduplicate rapid re-broadcasts or multi-connection delivery
            if (notifIdStr && desktopRecentNotifEventsRef.current.has(notifIdStr)) {
              return;
            }
            if (notifIdStr) {
              if (desktopRecentNotifEventsRef.current.size >= 100) {
                const firstVal = desktopRecentNotifEventsRef.current.values().next().value;
                if (firstVal !== undefined) desktopRecentNotifEventsRef.current.delete(firstVal);
              }
              desktopRecentNotifEventsRef.current.add(notifIdStr);
              setTimeout(() => {
                desktopRecentNotifEventsRef.current.delete(notifIdStr);
              }, 15000);
            }

            const isTicketNotif = newNotif.type === 'ticket' || (newNotif.link_sub_tab || newNotif.linkSubTab) === 'help' || (newNotif.title && (newNotif.title.includes('CS Catavor') || newNotif.title.includes('Balasan Baru')));
            const isStoreStatusNotif = newNotif.category === 'KEAMANAN' && (
              newNotif.title?.includes('Ditangguhkan') || newNotif.title?.includes('Dibekukan') || newNotif.title?.includes('Permanen') || newNotif.title?.includes('Pemulihan')
            );
            const recentlyShowedStoreStatusToast = Date.now() - desktopLastStoreStatusToastTimeRef.current < 4000;

            if (!isTicketNotif && !(isStoreStatusNotif && recentlyShowedStoreStatusToast)) {
              showToast(`Notifikasi Baru: ${newNotif.title}`);
            }

            setNotifications(prev => {
              const isAlreadyPresent = prev.some(n => String(n.id) === notifIdStr || (
                Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
              ));
              const filtered = prev.filter(n => String(n.id) !== notifIdStr && !(
                Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
              ));
              if (!isAlreadyPresent) {
                setNotifUnreadCount(c => c + 1);
                setNotifTotal(c => c + 1);
              }
              return [newNotif, ...filtered];
            });
            setPopoverNotifications(prev => {
              const filtered = prev.filter(n => String(n.id) !== notifIdStr && !(
                Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
              ));
              return [newNotif, ...filtered].slice(0, 20);
            });
          } else if (payload && payload.event === 'quota_updated') {
            if (payload.quota) {
              desktopLastQuotaFetchTimeRef.current = Date.now();
              if (desktopApplyQuotaSnapshotRef.current) {
                desktopApplyQuotaSnapshotRef.current(payload.quota);
              } else {
                setStoreQuota(payload.quota);
              }
            }
          }
        } catch {}
      },
    });
    });

    return () => {
      cancelled = true;
      unsubscribeStream();
    };
  }, [storeSlug, portalTab, sseAuthEpoch]);

  // IntersectionObserver for Notifications Infinite Scroll (Desktop)
  useEffect(() => {
    const sentinel = notifSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver((entries) => {
      const [entry] = entries;
      if (entry.isIntersecting && notifHasMore && !notifLoadingMore && !notifInitialLoading) {
        loadMoreNotifications();
      }
    }, {
      root: null,
      rootMargin: '120px',
      threshold: 0.1
    });

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [loadMoreNotifications, notifHasMore, notifLoadingMore, notifInitialLoading]);

  const [showNotificationModal, setShowNotificationModal] = useState<boolean>(false);
  const [showQRModal, setShowQRModal] = useState<boolean>(false);
  const [heroEmailInput, setHeroEmailInput] = useState('');
  // Landing Page Interactive States
  const [landingCategory, setLandingCategory] = useState<ItemCategoryType>('physical');
  const [pricingBillingCycle, setPricingBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [previewProductModal, setPreviewProductModal] = useState<any | null>(null);
  const [simulatedOrderToast, setSimulatedOrderToast] = useState<string | null>(null);
  // Policy & Privacy System States
  const [policies, setPolicies] = useState<{ [key: string]: { type: string, version: string, title: string, content: string, published_at?: string, effective_date?: string, updated_at?: string } }>({
    terms: {
      type: 'terms',
      version: 'v1.0.0',
      title: 'Syarat & Ketentuan Layanan',
      content: '1. Ketentuan Umum Layanan Catavor\nCatavor adalah platform penyedia katalog digital dan biolink bisnis online bagi pemilik usaha (Merchant).\n\n2. Hak & Kewajiban Merchant\nMerchant bertanggung jawab penuh atas kebenaran informasi produk, stok, harga, dan foto yang diunggah.\n\n3. Batasan Tanggung Jawab Transaksi\nCatavor menyediakan sarana katalog digital & alat komunikasi pesanan (WhatsApp Direct/Rekber).\n\n4. Hak Cipta & Kekayaan Intelektual\nSeluruh desain platform, kode, dan merek dagang Catavor adalah milik PT Catavor Media Digital.'
    },
    privacy: {
      type: 'privacy',
      version: 'v1.0.0',
      title: 'Kebijakan Privasi & Perlindungan Data',
      content: '1. Pengumpulan & Penggunaan Data\nKami mengumpulkan informasi yang Anda berikan secara langsung saat mendaftar, seperti nama toko, alamat email, nomor WhatsApp bisnis.\n\n2. Keamanan & Enkripsi Data\nSeluruh data pengguna disimpan pada infrastruktur server terenkripsi sesuai Standar Keamanan & Privasi Data Global.\n\n3. Komitmen Kerahasiaan\nCatavor TIDAK AKAN PERNAH menjual, menyewakan, atau membagikan data pribadi atau data pelanggan toko Anda kepada pihak ketiga.\n\n4. Hak Pengguna Atas Data\nAnda berhak memperbarui, mengunduh, atau mengajukan penghapusan data toko Anda kapan saja.'
    },
    acceptable_use: {
      type: 'acceptable_use',
      version: 'v1.0.0',
      title: 'Ketentuan Penggunaan & Komunitas',
      content: '1. Larangan Konten & Barang Ilegal\nPengguna dilarang keras menampilkan, menawarkan, atau menjual narkotika, senjata api/tajam ilegal, satwa liar dilindungi, atau produk bajakan.\n\n2. Penangguhan & Pemblokiran Akun\nPelanggaran terhadap ketentuan penggunaan ini akan mengakibatkan penangguhan atau pemblokiran permanen.'
    }
  });

  const formatPolicyEffectiveDate = (dateStr?: string) => {
    if (!dateStr) return '1 Januari 2025';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '1 Januari 2025';
      return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return '1 Januari 2025';
    }
  };

  const [activePolicyModal, setActivePolicyModal] = useState<string | null>(null);
  const [policyAuditLogs, setPolicyAuditLogs] = useState<any[]>([]);
  const [editingPolicy, setEditingPolicy] = useState<{ type: string, version: string, title: string, content: string } | null>(null);
  const [policySaveLoading, setPolicySaveLoading] = useState(false);
  const [policySaveMsg, setPolicySaveMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const fetchPolicies = async () => {
    try {
      const res = await fetch(`${API_BASE}/policies`);
      const data = await res.json();
      if (data.success && data.data) {
        setPolicies(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch policies:', err);
    }
  };

  const fetchPolicyAuditLogs = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/settings/policy-audit-logs`, {
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success && data.data) {
        setPolicyAuditLogs(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch policy audit logs:', err);
    }
  };

  const [platformSettings, setPlatformSettings] = useState<Record<string, string>>({
    rekber_enabled: '1',
    rekber_partner_name: 'Rekber Syariah',
    rekber_website_url: 'https://rekbersyariah.com',
    rekber_wa_number: '62811220227',
    rekber_logo_url: '',
    rekber_template_physical: '',
    rekber_template_general: '',
    rekber_template_food: '',
    rekber_template_digital: '',
    rekber_template_service: '',
    rekber_template_plant: '',
    rekber_template_fauna: '',
  });
  const platformBranding = usePlatformBranding({
    syncHead: !storeSlug,
    isStorefront: Boolean(storeSlug),
    initialSettings: platformSettings,
  });
  const dynamicPlatformLightLogo = resolveBrandingAssetSrc(platformBranding, 'light');
  const dynamicPlatformLandingDesktopLogo = resolveBrandingAssetSrc(platformBranding, 'landing_desktop');
  const dynamicPlatformFavicon = resolveBrandingAssetSrc(platformBranding, 'favicon') || '/favicon.ico';

  const getCleanDomain = (rawUrl?: string) => {
    if (!rawUrl) return 'rekbersyariah.com';
    try {
      const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
      return u.hostname || 'rekbersyariah.com';
    } catch {
      return rawUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'rekbersyariah.com';
    }
  };

  const fetchPlatformSettings = async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const settingsData = data.data || data;
        if (settingsData) {
          setPlatformSettings(prev => ({
            ...prev,
            ...settingsData,
          }));
          seedPlatformBrandingCache(settingsData);
          if (!storeSlug) {
            syncDocumentBranding(settingsData, { isStorefront: false });
          }
          if (settingsData.ga_measurement_id) {
            const isGaEnabled = settingsData.ga_enabled === '1' || settingsData.ga_enabled === 'true';
            initGoogleAnalytics(settingsData.ga_measurement_id, isGaEnabled);
            trackPageView(window.location.pathname + window.location.search);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch platform settings for GA4 / AdSense:', err);
    }
  };

  useEffect(() => {
    fetchPolicies();
    fetchPlatformSettings();

    let lastFocusSettingsSync = 0;
    const handleSyncPlatformSettings = () => {
      fetchPlatformSettings();
    };
    const handleFocusSyncPlatformSettings = () => {
      const now = Date.now();
      if (now - lastFocusSettingsSync < 60000) return;
      lastFocusSettingsSync = now;
      fetchPlatformSettings();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'catavor_platform_settings_updated') {
        fetchPlatformSettings();
      }
    };
    window.addEventListener('focus', handleFocusSyncPlatformSettings);
    window.addEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
    window.addEventListener('catavor_settings_updated', handleSyncPlatformSettings);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('focus', handleFocusSyncPlatformSettings);
      window.removeEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('catavor_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Guarantee auto-scroll to top on page/tab navigation (Desktop & Tablet)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  }, [portalTab, storeSlug, registerStep]);

  // Theme Mode (Temporarily defaulted to 'dark')
  const [themeMode, setThemeMode] = useState<'dark' | 'cream'>('dark');

  useEffect(() => {
    document.body.setAttribute('data-theme', 'dark');
    localStorage.setItem('catavor_theme', 'dark');
  }, [themeMode]);

  const toggleTheme = () => {
    setThemeMode(prev => (prev === 'dark' ? 'cream' : 'dark'));
  };
  
  // Registration form state
  const [registerForm, setRegisterForm] = useState(initialRegState.form);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Reset top alert error & field errors when switching steps or tabs
  useEffect(() => {
    setRegisterError(null);
    setFieldErrors({});
  }, [registerStep, portalTab]);

  const [couponInput, setCouponInput] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string, type: 'free' | 'discount', discount: number, label: string } | null>(null);
  const [couponMsg, setCouponMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const validateStep1 = () => {
    const errors: Record<string, string> = {};
    if (!registerForm.name || !registerForm.name.trim()) {
      errors.name = 'Nama Lengkap Pemilik Usaha wajib diisi.';
    }
    if (!registerForm.email || !registerForm.email.trim()) {
      errors.email = 'Alamat Email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerForm.email.trim())) {
      errors.email = 'Format alamat email tidak valid (Contoh: nama@domain.com).';
    }
    // Bypass password validation if user registered via Google SSO
    if (!registerForm.google_id) {
      if (!registerForm.password || !registerForm.password.trim()) {
        errors.password = 'Kata Sandi wajib diisi.';
      } else if (registerForm.password.length < 10) {
        errors.password = 'Kata Sandi minimal 10 karakter.';
      } else if (new TextEncoder().encode(registerForm.password).length > 72) {
        errors.password = 'Kata Sandi maksimal 72 karakter/byte.';
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateStep2 = () => {
    if (!validateStep1()) {
      setRegisterStep(1);
      return false;
    }
    const errors: Record<string, string> = {};
    if (!registerForm.store_name || !registerForm.store_name.trim()) {
      errors.store_name = 'Nama Katalog / Bisnis wajib diisi.';
    }
    if (!registerForm.store_slug || !registerForm.store_slug.trim()) {
      errors.store_slug = 'Link Username Katalog wajib diisi.';
    } else if (registerForm.store_slug.length < 3) {
      errors.store_slug = 'Link Username Katalog minimal 3 karakter.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetRegisterFormState = () => {
    setRegisterForm({ name: '', email: '', password: '', store_name: '', store_slug: '', google_id: '', avatar: '' });
    setRegisterStep(1);
    setRegisterError(null);
    setFieldErrors({});
    setSlugStatus(null);
    setSlugChecking(false);
    sessionStorage.removeItem('catavor_register_form');
    sessionStorage.removeItem('catavor_register_plan');
  };

  // Store username (slug) real-time availability check state
  const [slugChecking, setSlugChecking] = useState<boolean>(false);
  const [slugStatus, setSlugStatus] = useState<{ available: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!registerForm.store_slug || registerForm.store_slug.length < 3) {
      setSlugStatus(null);
      setSlugChecking(false);
      return;
    }

    setSlugChecking(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/check-slug/${registerForm.store_slug.toLowerCase()}`);
        const data = await res.json();
        setSlugStatus({
          available: data.available,
          message: data.message || (data.available ? 'Username tersedia!' : 'Username sudah digunakan.')
        });
      } catch {
        setSlugStatus(null);
      } finally {
        setSlugChecking(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [registerForm.store_slug]);

  // Registration Email OTP Verification State (Desktop)
  const [showRegOTPModal, setShowRegOTPModal] = useState<boolean>(false);
  const [regOtpNotice, setRegOtpNotice] = useState<string | null>(null);
  const [regOtpNextAction, setRegOtpNextAction] = useState<'step2' | 'free_submit'>('step2');
  const [regOTPCooldown, setRegOTPCooldown] = useState<number>(60);
  const [verificationToken, setVerificationToken] = useState<string>(() => getStoredRegistrationToken(registerForm.email));

  // Forgot Password Recovery State (Desktop)
  const initialRecoveryEntry = (() => {
    if (typeof window === 'undefined') {
      return { isRecoveryRoute: false, initialStep: 1 as const, prefillEmail: '', prefillOtp: '' };
    }
    const curToken = getClientSessionMarker();
    if (curToken && !isTokenExpired(curToken)) {
      return { isRecoveryRoute: false, initialStep: 1 as const, prefillEmail: '', prefillOtp: '' };
    }
    return resolveForgotPasswordEntryRoute(window.location.pathname, window.location.search);
  })();
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState<boolean>(initialRecoveryEntry.isRecoveryRoute);
  const [forgotPasswordStep, setForgotPasswordStep] = useState<1 | 2>(initialRecoveryEntry.initialStep);
  const [forgotEmail, setForgotEmail] = useState<string>(initialRecoveryEntry.prefillEmail);
  const [forgotOtpPrefill, setForgotOtpPrefill] = useState<string>(initialRecoveryEntry.prefillOtp);
  const openForgotPasswordModal = (prefillEmail = '') => {
    setForgotPasswordStep(1);
    setForgotEmail(prefillEmail);
    setForgotOtpPrefill('');
    setShowForgotPasswordModal(true);
  };

  // Profile Backup Password State (Desktop)
  const [showBackupPasswordSection, setShowBackupPasswordSection] = useState<boolean>(false);
  const [backupPasswordForm, setBackupPasswordForm] = useState({ current_password: '', password: '', confirm_password: '' });
  const [showBackupCurrentPasswordText, setShowBackupCurrentPasswordText] = useState<boolean>(false);
  const [showBackupPasswordText, setShowBackupPasswordText] = useState<boolean>(false);
  const [showBackupConfirmPasswordText, setShowBackupConfirmPasswordText] = useState<boolean>(false);
  const [backupPasswordLoading, setBackupPasswordLoading] = useState<boolean>(false);
  const [backupPasswordSuccess, setBackupPasswordSuccess] = useState<string | null>(null);
  const [backupPasswordError, setBackupPasswordError] = useState<string | null>(null);

  // Profile In-Place OTP Recovery State (Desktop)
  const [profilePasswordMode, setProfilePasswordMode] = useState<'standard' | 'otp'>('standard');
  const [profileOtpSent, setProfileOtpSent] = useState<boolean>(false);
  const [profileOtpCode, setProfileOtpCode] = useState<string>('');
  const [profileOtpLoading, setProfileOtpLoading] = useState<boolean>(false);
  const [profileOtpCooldown, setProfileOtpCooldown] = useState<number>(0);
  const [profileOtpError, setProfileOtpError] = useState<string | null>(null);
  const [profileOtpSuccess, setProfileOtpSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (regOTPCooldown <= 0) return;
    const timer = setInterval(() => {
      setRegOTPCooldown(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [regOTPCooldown]);

  useEffect(() => {
    if (profileOtpCooldown <= 0) return;
    const timer = setInterval(() => {
      setProfileOtpCooldown(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [profileOtpCooldown]);

  useModalBackHandler({
    isOpen: showRegOTPModal,
    onClose: () => setShowRegOTPModal(false),
    modalId: 'desktop-reg-otp-modal'
  });

  useModalBackHandler({
    isOpen: showForgotPasswordModal,
    onClose: () => setShowForgotPasswordModal(false),
    modalId: 'desktop-forgot-password-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(activePolicyModal),
    onClose: () => setActivePolicyModal(null),
    modalId: 'desktop-active-policy-modal'
  });

  // Dedicated Full-Page Legal & Policy Renderer for Desktop
  // Single source of truth for the policy header title. The old inline ternary only
// knew 'terms' and 'privacy', so every other document was mislabelled
// "Ketentuan Penggunaan" in the header.
const POLICY_TAB_LABELS: Partial<Record<PolicyKey, string>> = {
  terms: 'Syarat & Ketentuan',
  privacy: 'Kebijakan Privasi',
  acceptable_use: 'Ketentuan Penggunaan',
  prohibited: 'Barang Terlarang',
  moderation: 'Standar Moderasi',
  transactions: 'Pedoman Transaksi',
  subscription: 'Langganan & Kuota'
};

const renderPolicyPage = (type: 'terms' | 'privacy' | 'acceptable_use' | 'prohibited' | 'subscription' | 'transactions' | 'moderation') => {
    // Each portal tab maps to ITS OWN document. 'acceptable_use' used to map to
    // 'prohibited', so /acceptable-use rendered Barang Terlarang instead.
    const keyMap: Record<string, PolicyKey> = {
      terms: 'terms',
      privacy: 'privacy',
      acceptable_use: 'acceptable_use',
      prohibited: 'prohibited',
      subscription: 'subscription',
      transactions: 'transactions',
      moderation: 'moderation'
    };
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().replace(/\/+$/, '') : '';
    const targetKey: PolicyKey =
      (curPath === '/subscription' || curPath === '/ketentuan-langganan') ? 'subscription' :
      (curPath === '/transactions' || curPath === '/pedoman-transaksi') ? 'transactions' :
      (curPath === '/moderation' || curPath === '/standar-moderasi') ? 'moderation' :
      (curPath === '/prohibited' || curPath === '/barang-terlarang') ? 'prohibited' :
      (keyMap[type] || 'terms');

    return (
      <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.5rem 1.5rem 4rem 1.5rem' }}>
        <ErrorBoundary sectionName="Kebijakan Platform">
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat dokumen kebijakan...</div>}>
          <PlatformPoliciesView
            initialKey={targetKey}
            onBack={() => {
              smartBack(() => {
                setPortalTab('home');
                window.history.replaceState({}, '', '/');
              });
            }}
            onOpenHelpdesk={() => {
              setPortalTab('login');
            }}
          />
          </React.Suspense>
        </ErrorBoundary>
      </div>
    );
  };

  const editorRef = useRef<HTMLDivElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const savedRangeRef = useRef<Range | null>(null)

  const saveSelection = () => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0)
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range
      }
    }
  }

  const restoreSelection = () => {
    if (savedRangeRef.current) {
      const sel = window.getSelection()
      if (sel) {
        sel.removeAllRanges()
        sel.addRange(savedRangeRef.current)
      }
    }
  }

  const [faunas, setFaunas] = useState<Fauna[]>([])
  const [isAppInitializing, setIsAppInitializing] = useState<boolean>(true)
  const [isFilterHidden, setIsFilterHidden] = useState<boolean>(false)
  const lastFilterScrollYRef = useRef<number>(0)

  // Stable gate logo ref to prevent mid-stream flickering/swapping during initialization
  const initialGateLogoRef = useRef<string | null>(null);
  if (!initialGateLogoRef.current) {
    const slug = getStoreSlug();
    if (slug) {
      const fastLogo = getFastStoreLogo(slug, '');
      if (fastLogo) {
        initialGateLogoRef.current = fastLogo;
      } else {
        try {
          const storeCached = localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
          if (storeCached) {
            const parsed = JSON.parse(storeCached);
            if (parsed?.store_logo_url) {
              initialGateLogoRef.current = parsed.store_logo_url;
            }
          }
        } catch {}
      }
    }

  }

  const [settings, setSettings] = useState<ShopSettings>(() => {
    try {
      const slug = getStoreSlug();
      if (slug) {
        const storeCached = localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
        if (storeCached) {
          const parsed = JSON.parse(storeCached);
          if (parsed && typeof parsed === 'object') {
            parsed.store_logo_url = getFastStoreLogo(slug, parsed.store_logo_url);
            return parsed;
          }
        }
      }
      const cached = localStorage.getItem('catavor_settings');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          parsed.store_logo_url = getFastStoreLogo(slug, parsed.store_logo_url);
          return parsed;
        }
      }
    } catch {}
    return {
      whatsapp_number: '',
      store_slogan: 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis. & Pengiriman Seluruh Indonesia',
      promo_banner: '',
      store_title: 'Catavor',
      store_logo_url: '',
      store_theme: 'navy',
      default_is_comments_enabled: '1',
      default_require_comment_approval: '0',
      default_require_comment_email: '0',
      default_verify_comment_email_domain: '0'
    };
  })
  const [selectedFauna, setSelectedFauna] = useState<Fauna | null>(null)
  const [activePublicTab, setActivePublicTab] = useState<'catalog' | 'about' | 'sightings'>('catalog')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ 
    message: string; 
    type: 'success' | 'error' | 'info';
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null)
  const [agreeTerms, setAgreeTerms] = useState<boolean>(false)
  const [agreeCheckoutTerms, setAgreeCheckoutTerms] = useState<boolean>(false)
  const [previousPortalTab, setPreviousPortalTab] = useState<'login' | 'register' | 'home' | 'terms' | 'privacy' | 'acceptable_use' | 'checkout'>('home')
  const [agreeTermsError, setAgreeTermsError] = useState<boolean>(false)
  const [agreeCheckoutTermsError, setAgreeCheckoutTermsError] = useState<boolean>(false)
  const [showQuickPolicyModal, setShowQuickPolicyModal] = useState<'terms' | 'privacy' | 'acceptable_use' | null>(null)

  useModalBackHandler({
    isOpen: Boolean(showQuickPolicyModal),
    onClose: () => setShowQuickPolicyModal(null),
    modalId: 'desktop-quick-policy-modal'
  })

  const showToast = (
    message: string, 
    type: 'success' | 'error' | 'info' = 'success',
    actionLabel?: string,
    onAction?: () => void
  ) => {
    setToast({ message, type, actionLabel, onAction });
  }

  // Navigation: 'catalog' or 'admin'
  const [view, setView] = useState<'catalog' | 'admin'>(() => {
    if (typeof window !== 'undefined') {
      const savedView = sessionStorage.getItem('catavor_desktop_view');
      if (savedView && ['catalog', 'admin'].includes(savedView)) {
        sessionStorage.removeItem('catavor_desktop_view');
        return savedView as any;
      }
      const path = window.location.pathname.toLowerCase();
      if (
        path.includes('/admin') ||
        (path.split('/').filter(Boolean).length === 2 && path.endsWith('/login')) ||
        (path.startsWith('/login/') && path.split('/').filter(Boolean).length >= 2)
      ) {
        return 'admin';
      }
    }
    return 'catalog';
  });

  const [adminTab, setAdminTab] = useState<'items' | 'categories' | 'analytics' | 'ads' | 'notifications' | 'settings' | 'profile' | 'policies' | 'help' | 'subscription' | 'audit_logs' | 'rbac' | 'portal' | 'share'>(() => {
    if (typeof window !== 'undefined') {
      const savedTab = sessionStorage.getItem('catavor_desktop_admin_tab');
      if (savedTab && ['items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads'] : []), 'notifications', 'settings', 'profile', 'policies', 'help', 'subscription', 'audit_logs', 'rbac', 'portal', 'share'].includes(savedTab)) {
        sessionStorage.removeItem('catavor_desktop_admin_tab');
        return savedTab as any;
      }
      const path = window.location.pathname.toLowerCase();
      const urlParams = new URLSearchParams(window.location.search);
      const parts = path.split('/').filter(Boolean);
      const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
      const hasStoredTicket = Boolean(sessionStorage.getItem('catavor_merchant_active_ticket'));
      if (
        ['help', 'bantuan', 'support', 'tickets', 'chat'].includes(rawTabParam) ||
        urlParams.get('ticket') ||
        hasStoredTicket ||
        (parts[0] === 'admin' && ['help', 'bantuan', 'support'].includes(parts[1])) ||
        (parts.length >= 3 && parts[1] === 'admin' && ['help', 'bantuan', 'support'].includes(parts[2]))
      ) {
        return 'help';
      }
      if (
        path.includes('/admin/subscription') ||
        ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing'].includes(rawTabParam) ||
        urlParams.get('view') === 'orders' ||
        Boolean(urlParams.get('order')) ||
        Boolean(urlParams.get('proof'))
      ) {
        return 'subscription';
      }
      if (
        path.includes('/admin/notifications') ||
        ['notifications', 'notifikasi'].includes(rawTabParam) ||
        urlParams.get('id') ||
        sessionStorage.getItem('catavor_active_desktop_notification_id')
      ) {
        return 'notifications';
      }
      if (
        ['categories', 'kategori', 'master'].includes(rawTabParam) ||
        (parts[0] === 'admin' && ['categories', 'kategori'].includes(parts[1])) ||
        (parts.length >= 3 && parts[1] === 'admin' && ['categories', 'kategori'].includes(parts[2]))
      ) {
        return 'categories';
      }
      if (
        ['share', 'bagikan', 'qrcode', 'qr'].includes(rawTabParam) ||
        (parts[0] === 'admin' && ['share', 'bagikan', 'qrcode', 'qr'].includes(parts[1])) ||
        (parts.length >= 3 && parts[1] === 'admin' && ['share', 'bagikan', 'qrcode', 'qr'].includes(parts[2]))
      ) {
        return 'share';
      }
      if (parts[0] === 'admin' && parts[1]) {
        const sub = parts[1];
        if (['items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads'] : []), 'settings', 'profile', 'policies', 'notifications', 'help', 'subscription', 'audit_logs', 'rbac', 'portal', 'share'].includes(sub)) {
          return sub as any;
        }
      }
      if (parts.length >= 3 && parts[1] === 'admin') {
        const sub = parts[2];
        if (['items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads'] : []), 'settings', 'profile', 'policies', 'notifications', 'help', 'subscription', 'audit_logs', 'rbac', 'portal', 'share'].includes(sub)) {
          return sub as any;
        }
      }
      if (['analytics', 'analisis'].includes(rawTabParam)) return 'analytics';
      if (FEATURE_MERCHANT_SPONSORED_ADS_ENABLED && ['ads', 'promotions', 'promosi', 'iklan'].includes(rawTabParam)) return 'ads';
      if (['settings', 'pengaturan'].includes(rawTabParam)) return 'settings';
      if (['profile', 'profil'].includes(rawTabParam)) return 'profile';
      if (['policies', 'kebijakan'].includes(rawTabParam)) return 'policies';
      if (['subscription', 'langganan', 'paket'].includes(rawTabParam)) return 'subscription';
      if (['audit_logs', 'audit'].includes(rawTabParam)) return 'audit_logs';
      if (['rbac', 'akses'].includes(rawTabParam)) return 'rbac';
      if (['portal', 'utama', 'overview'].includes(rawTabParam)) return 'portal';
      if (['share', 'bagikan'].includes(rawTabParam)) return 'share';
    }
    return 'items';
  });

  const [userStores, setUserStores] = useState<UserStoreSummary[]>(() => {
    try {
      const raw = localStorage.getItem('catavor_stores');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const isSuspendedAccount = useMemo(() => {
    if (checkIsStoreSuspended(storeSlug)) return true;
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) return true;
    let currentSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
    if (!currentSlug && typeof window !== 'undefined') {
      try {
        const userRaw = localStorage.getItem('catavor_user');
        if (userRaw) {
          const userObj = JSON.parse(userRaw);
          if (userObj?.store_slug) currentSlug = userObj.store_slug.toLowerCase();
        }
        if (!currentSlug) {
          const activeSlug = localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected');
          if (activeSlug) currentSlug = activeSlug.toLowerCase();
        }
      } catch {}
    }

    if (currentSlug) {
      if (userStores && userStores.length > 0) {
        const match = userStores.find(s => s.slug?.toLowerCase() === currentSlug);
        if (match && (Boolean(match.is_suspended) || match.dormancy_status === 'suspended')) return true;
      }
      if (typeof window !== 'undefined') {
        try {
          const rawStores = localStorage.getItem('catavor_stores');
          if (rawStores) {
            const parsedStores = JSON.parse(rawStores);
            if (Array.isArray(parsedStores)) {
              const match = parsedStores.find((s: any) => s.slug?.toLowerCase() === currentSlug);
              if (match && (Boolean(match.is_suspended) || match.dormancy_status === 'suspended')) return true;
            }
          }
          const cachedRaw = localStorage.getItem(`catavor_store_${currentSlug}`);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
          }
        } catch {}
      }
    } else {
      if (userStores && userStores.length > 0) {
        const firstStore = userStores[0];
        if (firstStore && (Boolean(firstStore.is_suspended) || firstStore.dormancy_status === 'suspended')) return true;
      }
      if (typeof window !== 'undefined') {
        try {
          const rawStores = localStorage.getItem('catavor_stores');
          if (rawStores) {
            const parsedStores = JSON.parse(rawStores);
            if (Array.isArray(parsedStores) && parsedStores.length > 0) {
              const first = parsedStores[0];
              if (first && (Boolean(first.is_suspended) || first.dormancy_status === 'suspended')) return true;
            }
          }
        } catch {}
      }
    }
    return false;
  }, [settings.dormancy_status, settings.is_suspended, storeSlug, userStores]);
  const [desktopSuspendedView, setDesktopSuspendedView] = useState<'hub' | 'chat'>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      if (p.endsWith('/appeal') || p.endsWith('/banding')) return 'chat';
    }
    return 'hub';
  });

  useEffect(() => {
    try {
      if (selectedNotificationDetail) {
        sessionStorage.setItem('catavor_active_desktop_notification_id', String(selectedNotificationDetail.id));
        sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(selectedNotificationDetail));
      } else {
        sessionStorage.removeItem('catavor_active_desktop_notification_id');
        sessionStorage.removeItem('catavor_active_desktop_notification_data');
      }
    } catch {}
  }, [selectedNotificationDetail]);

  // Helper: Bersihkan detail notifikasi aktif dari state, storage, dan URL (Desktop)
  const handleClearSelectedNotification = useCallback((updateUrl: boolean = true) => {
    setSelectedNotificationDetail(null);
    desktopFetchingNotifIdRef.current = null;
    try {
      sessionStorage.removeItem('catavor_active_desktop_notification_id');
      sessionStorage.removeItem('catavor_active_desktop_notification_data');
    } catch {}
    if (updateUrl && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('id')) {
        url.searchParams.delete('id');
        window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
      } else {
        const slug = storeSlug || getStoreSlug();
        if (slug && url.pathname.includes('/admin/notifications')) {
          window.history.pushState({}, '', `/${slug}/admin/notifications`);
        }
      }
    }
  }, [storeSlug]);

  const handleDismissNotification = useCallback(async (notifId: string | number) => {
    const targetId = String(notifId);
    const prevNotifications = notifications;
    const prevPopover = popoverNotifications;
    const prevUnread = notifUnreadCount;
    const prevTotal = notifTotal;
    const prevSelectedDetail = selectedNotificationDetail;
    const removed =
      prevNotifications.find(n => String(n.id) === targetId) ||
      prevPopover.find(n => String(n.id) === targetId);

    setNotifications(prev => prev.filter(n => String(n.id) !== targetId));
    setPopoverNotifications(prev => prev.filter(n => String(n.id) !== targetId));
    if (removed) {
      if (!removed.read) setNotifUnreadCount(c => Math.max(0, c - 1));
      setNotifTotal(c => Math.max(0, c - 1));
    }
    if (selectedNotificationDetail && String(selectedNotificationDetail.id) === targetId) {
      handleClearSelectedNotification(true);
    }
    try {
      const token = getClientSessionMarker();
      if (!token && !localStorage.getItem('catavor_user')) return;
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/dismiss`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      showToast('Notifikasi diabaikan dari daftar');
    } catch (err) {
      setNotifications(prevNotifications);
      setPopoverNotifications(prevPopover);
      setNotifUnreadCount(prevUnread);
      setNotifTotal(prevTotal);
      if (prevSelectedDetail && String(prevSelectedDetail.id) === targetId) {
        setSelectedNotificationDetail(prevSelectedDetail);
      }
      showToast('Gagal mengabaikan notifikasi', 'error');
      console.warn('Failed to dismiss notification on server:', err);
    }
  }, [selectedNotificationDetail, storeSlug, handleClearSelectedNotification, notifications, popoverNotifications, notifUnreadCount, notifTotal]);

  // Helper: Navigasi tab admin dengan pembersihan otomatis state detail notifikasi
  const handleSelectAdminTab = useCallback((tab: any) => {
    if (tab === 'notifications' || adminTab === 'notifications') {
      handleClearSelectedNotification(true);
    }
    setAdminTab(tab);
  }, [adminTab, handleClearSelectedNotification]);

  // Auto scroll to top saat membuka detail notifikasi (Desktop)
  useEffect(() => {
    if (selectedNotificationDetail) {
      const scrollDesktopToTop = () => {
        try {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        } catch {
          window.scrollTo(0, 0);
        }
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
        const mainEl = document.querySelector('main');
        if (mainEl) mainEl.scrollTop = 0;
        const notifDetailEl = document.getElementById('desktop-notification-detail-view');
        if (notifDetailEl) notifDetailEl.scrollTop = 0;
      };

      scrollDesktopToTop();
      const rafId = requestAnimationFrame(() => {
        scrollDesktopToTop();
        setTimeout(scrollDesktopToTop, 30);
        setTimeout(scrollDesktopToTop, 100);
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [selectedNotificationDetail?.id]);

  // Sync selectedNotificationDetail with URL ?id=... across hard page refreshes & direct URL access (Desktop)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const notifId = urlParams.get('id');
    const path = window.location.pathname.toLowerCase();
    const isNotifPage = path.includes('/admin/notifications') || adminTab === 'notifications' || urlParams.get('tab') === 'notifications' || (urlParams.get('tab') === 'admin' && urlParams.get('sub') === 'notifications');

    if (isNotifPage) {
      if (!notifId) {
        if (selectedNotificationDetail) {
          handleClearSelectedNotification(false);
        }
      } else if (!selectedNotificationDetail || String(selectedNotificationDetail.id) !== String(notifId)) {
        if (desktopFetchingNotifIdRef.current === notifId) return;
        const found = notifications.find(n => String(n.id) === String(notifId));
        if (found) {
          desktopFetchingNotifIdRef.current = null;
          setSelectedNotificationDetail(found);
        } else {
          // If not in first batch of state, attempt to fetch directly from backend API
          const token = getClientSessionMarker();
          if (!token) return;
          desktopFetchingNotifIdRef.current = notifId;
          const slug = storeSlug || getStoreSlug() || '';
          fetch(`/api/notifications/${encodeURIComponent(notifId)}`, {
            credentials: 'include',
            headers: {
              'Accept': 'application/json',
              ...(slug ? { 'X-Store-Slug': slug } : {})
            }
          })
            .then(res => res.ok ? res.json() : null)
            .then(resData => {
              desktopFetchingNotifIdRef.current = null;
              if (resData && (resData.data || resData.notification)) {
                setSelectedNotificationDetail(resData.data || resData.notification);
              }
            })
            .catch(() => {
              desktopFetchingNotifIdRef.current = null;
            });
        }
      }
    }
  }, [adminTab, notifications, storeSlug]);

  // Handle browser Back/Forward navigation for notification details (Desktop)
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined' && (window as any).__catavor_is_modal_popping) {
        return;
      }
      const path = window.location.pathname.toLowerCase();
      const urlParams = new URLSearchParams(window.location.search);
      const notifId = urlParams.get('id');
      const isNotifPage = path.includes('/admin/notifications') || urlParams.get('tab') === 'notifications' || (urlParams.get('tab') === 'admin' && urlParams.get('sub') === 'notifications') || adminTab === 'notifications';

      if (isNotifPage) {
        if (!notifId) {
          handleClearSelectedNotification(false);
        } else if (notifId) {
          const found = notifications.find(n => String(n.id) === String(notifId));
          if (found) {
            setSelectedNotificationDetail(found);
          } else {
            const savedData = sessionStorage.getItem('catavor_active_desktop_notification_data');
            const savedId = sessionStorage.getItem('catavor_active_desktop_notification_id');
            if (savedData && savedId === notifId) {
              try {
                setSelectedNotificationDetail(JSON.parse(savedData));
              } catch {}
            }
          }
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [notifications, adminTab, handleClearSelectedNotification]);

  const isStoreSuspended = isSuspendedAccount;

  const suspendedFilteredList = useMemo(() => {
    // Deduplicate notifications strictly by unique ID
    const seenIds = new Set<string>();
    const deduplicated = (notifications || []).filter(n => {
      const idKey = String(n.id || '');
      if (!idKey || seenIds.has(idKey)) return false;
      seenIds.add(idKey);
      return true;
    });

    if (isStoreSuspended) {
      let list = deduplicated.filter(n => {
        // In suspended mode, keep all compliance, security, moderation, ticket, and item notices visible
        const cat = (n.category || '').toUpperCase();
        const title = (n.title || '').toLowerCase();
        const msg = (n.message || '').toLowerCase();
        const subTab = (n.link_sub_tab || n.linkSubTab || '').toLowerCase();

        return (
          cat === 'MODERASI' ||
          cat === 'KEPATUHAN' ||
          cat === 'KEAMANAN' ||
          cat === 'SUSPEND' ||
          cat === 'TIKET' ||
          cat === 'PERBAIKAN' ||
          cat === 'PERINGATAN' ||
          cat === 'PEMULIHAN' ||
          n.type === 'ticket' ||
          n.type === 'danger' ||
          n.type === 'warning' ||
          subTab === 'help' ||
          subTab === 'support' ||
          title.includes('suspend') ||
          title.includes('dibekukan') ||
          title.includes('pelanggaran') ||
          title.includes('banding') ||
          title.includes('tiket') ||
          title.includes('moderasi') ||
          title.includes('peringatan') ||
          title.includes('perbaikan') ||
          title.includes('pemblokiran') ||
          msg.includes('suspend') ||
          msg.includes('dibekukan') ||
          msg.includes('pelanggaran') ||
          msg.includes('banding')
        );
      });

      if (list.length === 0) {
        list = [{
          id: 'system_suspended_notice',
          title: 'Operasional Katalog Sedang Dibekukan Sementara',
          category: 'KEPATUHAN',
          message: settings.suspension_reason === 'moderation_violation'
            ? 'Akses publik ke etalase Anda dinonaktifkan sementara oleh Tim Kepatuhan platform sehubungan dengan peninjauan kebijakan komunitas.'
            : 'Katalog toko ini dinonaktifkan sementara. Silakan pelajari rincian keputusan dan ajukan banding kepatuhan resmi.',
          detail_content: `### Pemberitahuan Resmi: Status Pembekuan Operasional Katalog\n\nPemberitahuan resmi ini diterbitkan untuk pengelola profil katalog **${settings.store_title || storeSlug || 'Katalog'}** sehubungan dengan kepatuhan kebijakan komunitas, integritas data, dan standar operasional Platform Catavor.\n\n#### 1. Ringkasan Status Akun\n- **Status Operasional:** Dibekukan Sementara (*Suspended*)\n- **Kategori Peninjauan:** ${settings.suspension_reason === 'moderation_violation' ? 'Pelanggaran Kebijakan Komunitas & Standar Konten' : 'Masa Aktif Operasional Katalog Memerlukan Pembaruan'}\n- **Tingkat Prioritas:** Kepatuhan Utama (*High Priority*)\n\n#### 2. Latar Belakang & Alasan Penangguhan\nPenonaktifan sementara dilakukan sebagai prosedur perlindungan ekosistem platform Catavor. Berdasarkan analisis kepatuhan terkini:\n- ${settings.suspension_reason === 'moderation_violation' ? 'Sistem mendeteksi materi visual atau data item yang memerlukan verifikasi kepatuhan terhadap pedoman komunitas platform.' : 'Katalog toko ini mencapai batas waktu keaktifan dan memerlukan konfirmasi pembaruan status pengelola.'}\n- Seluruh data produk, informasi toko, dan riwayat transaksi Anda **tetap tersimpan aman** di dalam basis data dan tidak dihapus.\n\n#### 3. Batasan Operasional yang Berlaku\nSelama masa pembekuan sementara berlangsung:\n1. **Etalase Publik:** Dinonaktifkan sementara dari akses pengunjung publik dan mesin pencari.\n2. **Manajemen Produk:** Penambahan produk baru, pengeditan item, atau perubahan harga ditangguhkan demi integritas data.\n3. **Pusat Bantuan & Komunikasi:** Tetap dibuka penuh bagi Anda untuk mengajukan klarifikasi dan berkonsultasi langsung dengan Tim Kepatuhan.\n\n#### 4. Panduan & Hak Pengajuan Banding\nAnda memiliki hak penuh untuk mengajukan permohonan peninjauan kembali (*Banding Kepatuhan*) tanpa dipungut biaya:\n- Klik tombol di bawah ini untuk membuka ruang permohonan banding.\n- Sampaikan klarifikasi secara jelas, disertai bukti kepatuhan atau komitmen perbaikan katalog bila relevan.\n- Tim Kepatuhan Catavor akan meninjau dan memberikan balasan resmi langsung di ruang pesan dukungan.`,
          type: 'warning',
          read: false,
          action_type: 'detail',
          link_sub_tab: 'help',
          action_label: 'Lihat Rincian Selengkapnya',
          timestamp: 'Hari ini'
        }];
      }
      return list;
    }

    // Active store: return all deduplicated notifications with full history
    return deduplicated;
  }, [notifications, isStoreSuspended, settings.suspension_reason, settings.store_title, storeSlug]);

  const isSecurityNotificationItem = useCallback((n: any) => {
    const norm = normalizeNotification(n);
    if (norm.isModerationNotif || norm.isTicketNotif) return true;
    const cat = (n.category || norm.category || '').toUpperCase();
    const title = (n.title || '').toLowerCase();
    return cat === 'KEAMANAN' || cat === 'MODERASI' || cat === 'KEPATUHAN' || cat === 'PEMULIHAN AKUN' || cat === 'BANTUAN CS' || title.includes('keamanan') || title.includes('moderasi') || title.includes('suspend') || title.includes('banding');
  }, []);

  const notifSecurityCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.filter(n => isSecurityNotificationItem(n)).length;
    return notifSecurityCountState > 0 ? notifSecurityCountState : suspendedFilteredList.filter(n => isSecurityNotificationItem(n)).length;
  }, [isStoreSuspended, suspendedFilteredList, isSecurityNotificationItem, notifSecurityCountState]);

  const notifSystemCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.filter(n => !isSecurityNotificationItem(n)).length;
    return notifSystemCountState > 0 ? notifSystemCountState : suspendedFilteredList.filter(n => !isSecurityNotificationItem(n)).length;
  }, [isStoreSuspended, suspendedFilteredList, isSecurityNotificationItem, notifSystemCountState]);

  const filteredNotifications = useMemo(() => {
    let list = suspendedFilteredList;
    if (notifFilter === 'unread' || notifCategoryFilter === 'unread') {
      list = list.filter(n => !n.read);
    } else if (notifFilter === 'read' || notifCategoryFilter === 'read') {
      list = list.filter(n => n.read);
    } else if (notifCategoryFilter === 'security') {
      list = list.filter(n => isSecurityNotificationItem(n));
    } else if (notifCategoryFilter === 'system') {
      list = list.filter(n => !isSecurityNotificationItem(n));
    }

    if (notifSearchQuery.trim()) {
      const q = notifSearchQuery.toLowerCase().trim();
      list = list.filter(n => {
        const title = (n.title || '').toLowerCase();
        const msg = (n.message || '').toLowerCase();
        const cat = (n.category || '').toLowerCase();
        return title.includes(q) || msg.includes(q) || cat.includes(q);
      });
    }
    return list;
  }, [suspendedFilteredList, notifFilter, notifCategoryFilter, notifSearchQuery, isSecurityNotificationItem]);

  const totalNotificationsCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.length;
    return notifTotal > 0 ? notifTotal : suspendedFilteredList.length;
  }, [isStoreSuspended, suspendedFilteredList.length, notifTotal]);

  const unreadCount = useMemo(() => {
    if (isStoreSuspended) {
      return suspendedFilteredList.filter(n => !n.read).length;
    }
    return notifUnreadCount;
  }, [notifUnreadCount, isStoreSuspended, suspendedFilteredList]);

  const readCount = useMemo(() => {
    if (isStoreSuspended) {
      return suspendedFilteredList.filter(n => n.read).length;
    }
    return Math.max(0, totalNotificationsCount - unreadCount);
  }, [isStoreSuspended, suspendedFilteredList, totalNotificationsCount, unreadCount]);

  // When navigating to notifications center, ensure view starts with clean 'all' tab consistently
  const prevAdminTabForNotifRef = useRef<string>(adminTab);
  useEffect(() => {
    if (adminTab === 'notifications' && prevAdminTabForNotifRef.current !== 'notifications') {
      setNotifFilter('all');
      setNotifCategoryFilter('all');
      setNotifPage(1);
      fetchNotificationsFromBackend(1, false, 'all', notifDebouncedSearch);
    }
    prevAdminTabForNotifRef.current = adminTab;
  }, [adminTab, fetchNotificationsFromBackend, notifDebouncedSearch]);

  // Strict lockdown guard: When suspended, lock desktop merchant admin view exclusively to hub or appeal chat
  useEffect(() => {
    if (isSuspendedAccount && view === 'admin') {
      if (adminTab !== 'help' && adminTab !== 'items') {
        setAdminTab('items');
      }
      const slug = storeSlug || getStoreSlug();
      if (slug && typeof window !== 'undefined') {
        const path = window.location.pathname.toLowerCase();
        if (desktopSuspendedView === 'chat') {
          if (!path.endsWith('/appeal')) {
            window.history.replaceState({}, '', `/${slug}/admin/appeal`);
          }
        } else {
          if (path !== `/${slug}/admin` && path !== `/${slug}/admin/`) {
            window.history.replaceState({}, '', `/${slug}/admin`);
          }
        }
      }
    }
  }, [isSuspendedAccount, view, adminTab, desktopSuspendedView, storeSlug]);

  // Search & Filters (Multi-Type Hybrid Catalog Support)
  const [search, setSearch] = useState<string>('')
  const [classFilter, setClassFilter] = useState<string>('all')
  const [habitatFilter, setHabitatFilter] = useState<string>('all')
  const [productTypeFilter, setProductTypeFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'name_asc'>('newest')

  // Desktop Smart Sticky Quick-Search & Filter Bar on Scroll-Up (Instant Reveal)
  const [showStickyQuickSearch, setShowStickyQuickSearch] = useState<boolean>(false);
  const desktopToolbarRef = useRef<HTMLElement | null>(null);
  const desktopQuickScrollStateRef = useRef(INITIAL_SMART_SCROLL_REVEAL_STATE);

  useEffect(() => {
    const canShow = !error && view === 'catalog' && activePublicTab === 'catalog' && !selectedFauna;
    if (!canShow) {
      desktopQuickScrollStateRef.current = { ...INITIAL_SMART_SCROLL_REVEAL_STATE };
      setShowStickyQuickSearch(false);
    }

    const handleSmartScroll = () => {
      const currentScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const previewOffset = (document.querySelector('.desktop-preview-bar') as HTMLElement | null)?.getBoundingClientRect().height || 0;
      const hasScrolledPastToolbar = desktopToolbarRef.current
        ? desktopToolbarRef.current.getBoundingClientRect().bottom <= (previewOffset + 8)
        : currentScrollY > 360;

      const nextState = stepSmartScrollReveal(desktopQuickScrollStateRef.current, {
        currentScrollY,
        maxScroll,
        canShowFloatingBar: canShow,
        hasScrolledPastTrigger: hasScrolledPastToolbar,
        hideDeltaPx: 10,
        revealDeltaPx: 6,
      });
      desktopQuickScrollStateRef.current = nextState;
      setShowStickyQuickSearch(nextState.visible);
    };

    window.addEventListener('scroll', handleSmartScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleSmartScroll);
  }, [error, view, activePublicTab, selectedFauna]);

  const getSubtypeLabel = (prodType: string) => {
    switch (prodType) {
      case 'food': return 'Semua Menu / Saji';
      case 'fauna': return 'Semua Asal / Habitat';
      case 'service': return 'Semua Model Layanan';
      case 'digital': return 'Semua Format / Lisensi';
      case 'property': return 'Semua Tipe Properti';
      default: return 'Semua Tipe / Variasi';
    }
  };

  // Catalog Metrics & Server-Side Public Catalog State (declared before memoized facet hooks)
  const [catalogMetrics, setCatalogMetrics] = useState<CatalogMetricsData | null>(null);
  const [catalogMetricsLoading, setCatalogMetricsLoading] = useState<boolean>(false);
  const [detailRecommendations, setDetailRecommendations] = useState<Fauna[] | null>(null);
  const [adminItemsRefreshKey, setAdminItemsRefreshKey] = useState<number>(0);
  const activeDetailRequestIdRef = useRef<number | null>(null);
  const activeEditHydrateIdRef = useRef<number | null>(null);

  const [serverCatalogItems, setServerCatalogItems] = useState<Fauna[]>([]);
  const [serverPagination, setServerPagination] = useState<{
    currentPage: number;
    totalPages: number;
    totalItems: number;
    hasNext: boolean;
  }>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    hasNext: false
  });
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(false);
  const [isFetchingMore, setIsFetchingMore] = useState<boolean>(false);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(search);

  // Desktop Server-Side State for Merchant Admin Items
  const [serverAdminItems, setServerAdminItems] = useState<Fauna[] | null>(null);
  const [serverAdminTotal, setServerAdminTotal] = useState<number | null>(null);
  const [serverAdminTotalPages, setServerAdminTotalPages] = useState<number | null>(null);
  const [isServerFiltering, setIsServerFiltering] = useState<boolean>(false);

  // Available Product Types in this store (SQL CatalogMetrics first, serverCatalogItems fallback)
  const availableProductTypes = useMemo(() => {
    if (catalogMetrics?.by_type && Object.keys(catalogMetrics.by_type).length > 0) {
      return Object.entries(catalogMetrics.by_type)
        .filter(([, count]) => Number(count) > 0)
        .map(([k]) => k as ItemCategoryType);
    }
    const types = serverCatalogItems.map(f => (f.product_type || 'physical') as ItemCategoryType).filter(Boolean);
    return Array.from(new Set(types));
  }, [catalogMetrics, serverCatalogItems]);

  const isHybridStore = availableProductTypes.length > 1;

  // Dynamically derived filter options scoped by active product type from SQL CatalogMetrics
  const availableCategories = useMemo(() => {
    if (productTypeFilter === 'all') {
      if (catalogMetrics?.by_category && Object.keys(catalogMetrics.by_category).length > 0) {
        return Object.keys(catalogMetrics.by_category).filter(k => k && k !== 'Lainnya');
      }
    } else if (catalogMetrics?.categories_by_type) {
      return Object.keys(catalogMetrics.categories_by_type[productTypeFilter] || {}).filter(Boolean);
    }
    const scoped = productTypeFilter === 'all'
      ? serverCatalogItems
      : serverCatalogItems.filter(f => (f.product_type || 'physical') === productTypeFilter);
    return Array.from(new Set(scoped.map(f => f.class).filter(Boolean)));
  }, [catalogMetrics, serverCatalogItems, productTypeFilter]);

  const availableSubTypes = useMemo(() => {
    if (productTypeFilter === 'all') {
      if (catalogMetrics?.by_subtype && Object.keys(catalogMetrics.by_subtype).length > 0) {
        return Object.keys(catalogMetrics.by_subtype).filter(Boolean);
      }
    } else if (catalogMetrics?.subtypes_by_type) {
      return Object.keys(catalogMetrics.subtypes_by_type[productTypeFilter] || {}).filter(Boolean);
    }
    const scoped = productTypeFilter === 'all'
      ? serverCatalogItems
      : serverCatalogItems.filter(f => (f.product_type || 'physical') === productTypeFilter);
    return Array.from(new Set(scoped.map(f => f.habitat).filter(Boolean)));
  }, [catalogMetrics, serverCatalogItems, productTypeFilter]);

  // Debounce search input (300ms) to ensure smooth performance without spamming Redis
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  // Fetch Server-Side Catalog with Redis Caching
  const fetchServerCatalog = useCallback(async (page: number, append: boolean = false) => {
    const slug = storeSlug || getStoreSlug();
    if (!slug || isReservedStoreSlug(slug) || view !== 'catalog') return;

    if (append) {
      setIsFetchingMore(true);
    } else {
      setIsCatalogLoading(true);
    }

    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '16');
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (productTypeFilter !== 'all') params.set('type', productTypeFilter);
      if (classFilter !== 'all') params.set('class', classFilter);
      if (habitatFilter !== 'all') params.set('habitat', habitatFilter);
      if (sortBy) params.set('sort', sortBy);

      const res = await fetch(`${API_BASE}/u/${slug}/products?${params.toString()}`, {
        headers: { 'Accept': 'application/json' }
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.success && Array.isArray(json.data)) {
          if (append) {
            setServerCatalogItems(prev => {
              const existingIds = new Set(prev.map(item => item.id));
              const newItems = json.data.filter((item: Fauna) => !existingIds.has(item.id));
              return [...prev, ...newItems];
            });
          } else {
            setServerCatalogItems(json.data);
          }

          if (json.pagination) {
            setServerPagination({
              currentPage: json.pagination.current_page || page,
              totalPages: json.pagination.total_pages || 1,
              totalItems: json.pagination.total_items ?? json.data.length,
              hasNext: Boolean(json.pagination.has_next)
            });
          }

          // Anonymous Search Telemetry & Demand Gap Ingestion (Zero PII & Honeypot Trap)
          const totalFound = json.pagination?.total_items ?? json.data.length;
          if (debouncedSearch.trim().length >= 2 && !append) {
            try {
              const sid = getAnonymousSessionId();
              fetch('/api/telemetry/search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  keyword: debouncedSearch.trim(),
                  store_slug: slug,
                  product_type: productTypeFilter,
                  category_slug: classFilter !== 'all' ? classFilter : '',
                  result_count: totalFound,
                  is_zero_result: totalFound === 0,
                  session_id: sid,
                  _hp_check: ''
                }),
                keepalive: true
              }).catch(() => {});
            } catch {}
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch server catalog:', err);
    } finally {
      setIsCatalogLoading(false);
      setIsFetchingMore(false);
    }
  }, [storeSlug, view, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy]);

  // Trigger server-side fetch on filter or search change
  useEffect(() => {
    if (view === 'catalog' && activePublicTab === 'catalog') {
      fetchServerCatalog(1, false);
    }
  }, [fetchServerCatalog, view, activePublicTab]);

  const filteredFaunas = useMemo(() => {
    if (view === 'catalog') {
      return serverCatalogItems;
    }

    let result = faunas.filter(item => {
      const itemType = item.product_type || 'physical';
      const matchesProductType = productTypeFilter === 'all' || itemType === productTypeFilter;
      const matchesSearch = !search.trim() || 
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.scientific_name && item.scientific_name.toLowerCase().includes(search.toLowerCase())) ||
        (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
      
      const matchesClass = classFilter === 'all' || item.class === classFilter;
      const matchesHabitat = habitatFilter === 'all' || item.habitat === habitatFilter;

      return matchesProductType && matchesSearch && matchesClass && matchesHabitat;
    });

    if (sortBy === 'price_asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name_asc') {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'oldest') {
      result.sort((a, b) => a.id - b.id);
    } else {
      // 'newest' default
      result.sort((a, b) => b.id - a.id);
    }

    return result;
  }, [view, serverCatalogItems, faunas, search, classFilter, habitatFilter, productTypeFilter, sortBy]);

  // Modals
  const [showCrudModal, setShowCrudModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.toLowerCase();
    const q = new URLSearchParams(window.location.search);
    const hasCreate = p.includes('/admin/items/create') || p.includes('/admin/items/new') || q.get('action') === 'create' || q.get('action') === 'new';
    const hasEdit = p.includes('/admin/items/edit') || Boolean(q.get('edit')) || (q.get('action') === 'edit' && Boolean(q.get('id')));
    return hasCreate || hasEdit;
  })
  const [isDetailActive, setIsDetailActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const initialItem = new URLSearchParams(window.location.search).get('item');
    return Boolean(initialItem);
  })
  const activeDetailItemIdRef = useRef<string | null>(
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('item') : null
  )
  // Reaktif sinkronkan Google AdSense di head hanya pada katalog publik paket Free yang aktif & berkonten
  const desktopAdItemCount = useMemo(() => {
    if (view !== 'catalog' || !storeSlug) return 0;
    if (isDetailActive && selectedFauna) return Math.max(filteredFaunas.length, 1);
    if (activePublicTab !== 'catalog') return 0;
    return filteredFaunas.length;
  }, [view, storeSlug, isDetailActive, selectedFauna, activePublicTab, filteredFaunas.length]);

  useEffect(() => {
    const isAdminOrSystemView = view === 'admin';
    syncGoogleAdSenseHead(platformSettings, {
      storePlan: settings?.plan,
      isAdminView: isAdminOrSystemView,
      isPublicCatalog: view === 'catalog' && Boolean(storeSlug) && (activePublicTab === 'catalog' || isDetailActive),
      pathname: typeof window !== 'undefined' ? window.location.pathname : '',
      itemCount: desktopAdItemCount,
      isSuspended: isStoreSuspended,
      dormancyStatus: settings?.dormancy_status,
      isBlacklisted: Boolean(settings?.is_blacklisted),
    });
  }, [platformSettings, settings?.plan, settings?.dormancy_status, settings?.is_blacklisted, view, storeSlug, activePublicTab, isDetailActive, desktopAdItemCount, isStoreSuspended]);

  const isDetailActiveRef = useRef<boolean>(false)
  useEffect(() => {
    isDetailActiveRef.current = isDetailActive;
    if (isDetailActive) {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
    }
  }, [isDetailActive]);

  const handleCloseDetail = useCallback(() => {
    setShowCrudModal(false);
    setShowDiscardConfirmModal(false);
    const wasDetail = isDetailActiveRef.current || !!activeDetailItemIdRef.current || isDetailActive;
    setIsDetailActive(false);
    setSelectedFauna(null);
    activeDetailItemIdRef.current = null;
    isDetailActiveRef.current = false;

    const slug = storeSlug || getStoreSlug() || '';
    if (slug) {
      const cleanUrl = view === 'admin' ? `/${slug}/admin/items` : `/${slug}`;
      window.history.replaceState({}, '', cleanUrl);
    }

    if (wasDetail) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      });
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      }, 50);
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      }, 150);
    }
  }, [isDetailActive, view, storeSlug])

  const [showPurchaseOptions, setShowPurchaseOptions] = useState<boolean>(false)
  const [showRekberExplainerModal, setShowRekberExplainerModal] = useState<boolean>(false)
  const [purchaseQty, setPurchaseQty] = useState<number>(1)
  const [showMarketplacesSubMenu, setShowMarketplacesSubMenu] = useState<boolean>(false)
  const [displayLimit, setDisplayLimit] = useState<number>(8)
  const [loadingMore, setLoadingMore] = useState<boolean>(false)

  // Context-Aware Action Menu (Three-Dots) & Report Modal State
  const [actionMenuData, setActionMenuData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportModalData, setReportModalData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportReason, setReportReason] = useState<string>('fraud')
  const [reportNotes, setReportNotes] = useState<string>('')
  const [reportEmail, setReportEmail] = useState<string>('')
  const [reportFormError, setReportFormError] = useState<string | null>(null)
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false)

  useModalBackHandler({
    isOpen: Boolean(actionMenuData),
    onClose: () => setActionMenuData(null),
    modalId: 'desktop-action-menu-modal'
  })

  useModalBackHandler({
    isOpen: Boolean(reportModalData),
    onClose: () => {
      setReportModalData(null);
      setReportFormError(null);
    },
    modalId: 'desktop-report-modal'
  })

  // Desktop Admin Inventory States & Filters
  const [adminSearch, setAdminSearch] = useState<string>('')
  const [adminProductTypeFilter, setAdminProductTypeFilter] = useState<'all' | 'physical' | 'food' | 'service' | 'digital' | 'fauna' | 'property' | 'plant'>('all')
  const [adminClassFilter, setAdminClassFilter] = useState<string>('all')
  const [adminActiveFilter, setAdminActiveFilter] = useState<'all' | 'active' | 'archived'>('all')
  const [adminSortBy, setAdminSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'price_asc' | 'price_desc'>('newest')
  const [adminPage, setAdminPage] = useState<number>(1)
  const [adminPerPage, setAdminPerPage] = useState<number>(10)

  // Subscription & Dynamic Quota State (Desktop)
  const [storeQuota, setStoreQuota] = useState<StoreQuotaData | null>(null)
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlanData[]>([])
  const [dynamicFaqs, setDynamicFaqs] = useState<PlatformFaqItem[]>([])
  const desktopIdentity = resolvePlatformIdentity(platformSettings);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState<boolean>(false)
  const [gatewayActivationSuccess, setGatewayActivationSuccess] = useState<GatewayActivationSuccessData | null>(null)
  const [gatewayOrderTerminal, setGatewayOrderTerminal] = useState<GatewayOrderTerminalData | null>(null)
  useModalBackHandler({
    isOpen: Boolean(gatewayActivationSuccess),
    onClose: () => setGatewayActivationSuccess(null),
    modalId: 'desktop-gateway-activation-success-modal'
  })
  useModalBackHandler({
    isOpen: Boolean(gatewayOrderTerminal),
    onClose: () => setGatewayOrderTerminal(null),
    modalId: 'desktop-gateway-order-terminal-modal'
  })
  const [initialSubscriptionOrders, setInitialSubscriptionOrders] = useState<any[] | null>(null);
  const [initialProofOrder, setInitialProofOrder] = useState<any | null>(null);
  const [initialProofUrl, setInitialProofUrl] = useState<string | null>(null);

  // Desktop Detail Action Popover Menu State
  const [showDetailActionDropdown, setShowDetailActionDropdown] = useState<boolean>(false)
  const detailActionDropdownRef = useRef<HTMLDivElement>(null)

  // Desktop Public Item Card Action Popover Menu State (Small 3-dots dropdown)
  const [openCardActionMenuId, setOpenCardActionMenuId] = useState<number | null>(null)

  // Dynamic Multi-Contact WhatsApp Resolution State (Desktop)
  const storeWAContacts = useMemo(() => parseWAContacts(settings.whatsapp_number), [settings.whatsapp_number])
  const storefrontWA = useMemo(() => getStorefrontDefaultWA(storeWAContacts, settings.whatsapp_number), [storeWAContacts, settings.whatsapp_number])

  const desktopCatalogMetricsInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const desktopCatalogMetricsLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchCatalogMetrics = useCallback(async (slugOverride?: string, forceRefresh: boolean = false) => {
    if (isSuspendedAccount || settings.dormancy_status === 'suspended' || settings.is_suspended) {
      setCatalogMetricsLoading(false);
      return;
    }
    const slug = slugOverride || storeSlug || getStoreSlug();
    if (!slug || isReservedStoreSlug(slug)) return;
    const curToken = getClientSessionMarker();
    const isMerchantAdmin = Boolean(curToken && (view === 'admin' || (typeof window !== 'undefined' && window.location.pathname.toLowerCase().includes('/admin'))));
    const reqKey = `${slug.toLowerCase()}:${isMerchantAdmin ? 'm' : 'p'}`;
    if (!forceRefresh) {
      if (desktopCatalogMetricsInFlightRef.current?.key === reqKey) {
        return desktopCatalogMetricsInFlightRef.current.promise;
      }
      const last = desktopCatalogMetricsLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    setCatalogMetricsLoading(true);
    const runFetch = (async () => {
      try {
        const res = await fetch(`${API_BASE}/u/${slug}/catalog-metrics${isMerchantAdmin ? '?view=merchant' : ''}`, {
          headers: {
            'Accept': 'application/json',
            'X-Store-Slug': slug
          }
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setCatalogMetrics(json.data);
            desktopCatalogMetricsLastFetchRef.current = { key: reqKey, ts: Date.now() };
          }
        }
      } catch (err) {
        console.warn('Failed to fetch catalog metrics from Redis:', err);
      } finally {
        if (desktopCatalogMetricsInFlightRef.current?.key === reqKey) {
          desktopCatalogMetricsInFlightRef.current = null;
        }
        setCatalogMetricsLoading(false);
      }
    })();
    desktopCatalogMetricsInFlightRef.current = { key: reqKey, promise: runFetch };
    return runFetch;
  }, [storeSlug, view, isSuspendedAccount, settings.dormancy_status, settings.is_suspended]);

  // Available Admin & Public Facets derived from SQL CatalogMetrics (zero 500-item unpaginated fetch)
  const adminFacets = useMemo(
    () => deriveCatalogFacets(catalogMetrics as any, serverAdminItems ?? [], adminProductTypeFilter),
    [catalogMetrics, serverAdminItems, adminProductTypeFilter]
  );
  const availableAdminCategories = adminFacets.availableCategories;
  const adminCategoryCounts = adminFacets.categoryCounts;

  const publicFacets = useMemo(
    () => deriveCatalogFacets(catalogMetrics as any, serverCatalogItems, productTypeFilter),
    [catalogMetrics, serverCatalogItems, productTypeFilter]
  );
  const totalCatalogItemsCount = publicFacets.totalItemsCount;
  const categoryCounts = publicFacets.categoryCounts;
  const productTypeCounts = publicFacets.productTypeCounts;
  const subTypeCounts = publicFacets.subTypeCounts;

  const displayedAdminItems = useMemo(() => {
    return serverAdminItems ?? [];
  }, [serverAdminItems]);

  const displayedTotalItems = serverAdminTotal !== null ? serverAdminTotal : (catalogMetrics?.total_items ?? displayedAdminItems.length);
  const displayedTotalPages = serverAdminTotalPages !== null ? serverAdminTotalPages : 1;

  // Authentication & History Traversal State
  const [token, setToken] = useState<string | null>(() => getClientSessionMarker())
  const isPopStateRef = useRef<boolean>(false)
  const isInitialLoadRef = useRef<boolean>(true)
  const isUserNavRef = useRef<boolean>(false)

  // Mark navigation initiated explicitly by user interaction
  const markUserNavigation = useCallback(() => {
    isPopStateRef.current = false;
    isInitialLoadRef.current = false;
    isUserNavRef.current = true;
  }, [])

  // Canonical User Interaction Tracker: marks user navigation intent on explicit interactive clicks
  useEffect(() => {
    const handleUserPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('button, a, .nav-item, .fauna-card, [role="button"], [data-nav]')) {
        if (!target.closest('[data-back], .back-btn, .btn-back, .btn-back-circle, [aria-label*="kembali" i], [aria-label*="back" i], [aria-label*="batal" i], [title*="kembali" i], [title*="batal" i]')) {
          markUserNavigation();
        }
      }
    };
    window.addEventListener('pointerdown', handleUserPointer, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUserPointer, { capture: true });
    };
  }, [markUserNavigation]);

  // Persistent device classification cookie for resilient form-factor retention across refreshes
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('view') === 'desktop' || (!urlParams.get('view') && window.innerWidth >= 1024)) {
          document.cookie = 'catavor_device=desktop; path=/; max-age=2592000; SameSite=Lax';
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (view !== 'admin' || adminTab !== 'items') return;
    const slug = storeSlug || getStoreSlug();
    if (!slug || isReservedStoreSlug(slug)) return;

    const timer = setTimeout(async () => {
      setIsServerFiltering(true);
      try {
        const queryParams = new URLSearchParams({
          view: 'merchant',
          page: String(adminPage),
          limit: String(adminPerPage),
          sort: adminSortBy,
        });
        if (adminSearch.trim()) queryParams.set('search', adminSearch.trim());
        if (adminProductTypeFilter !== 'all') queryParams.set('product_type', adminProductTypeFilter);
        if (adminClassFilter !== 'all') queryParams.set('class', adminClassFilter);
        if (adminActiveFilter !== 'all') queryParams.set('status', adminActiveFilter);

        const curToken = (getClientSessionMarker()) || token;
        const res = await fetch(`${API_BASE}/u/${slug}/products?${queryParams.toString()}`, {
          credentials: 'include', headers: { 'Accept': 'application/json' }
        });
        const data = await res.json();
        if (data && data.success && Array.isArray(data.data)) {
          setServerAdminItems(data.data);
          if (data.pagination) {
            setServerAdminTotal(data.pagination.total_items ?? data.data.length);
            setServerAdminTotalPages(data.pagination.total_pages ?? Math.max(1, Math.ceil((data.pagination.total_items ?? data.data.length) / adminPerPage)));
          }
        }
      } catch (err) {
        console.warn('Failed to fetch server-side admin items:', err);
      } finally {
        setIsServerFiltering(false);
      }
    }, 250);

    fetchCatalogMetrics(slug);
    return () => clearTimeout(timer);
  }, [view, adminTab, storeSlug, adminPage, adminPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, fetchCatalogMetrics]);
  const [adminUser, setAdminUser] = useState<{id?: number, name: string, email: string, payment_status?: string, store_slug?: string, store_title?: string, store_theme?: string, store_plan?: string, platform_role?: string, is_superadmin?: boolean, is_admin?: boolean, permissions?: string[], has_custom_password?: boolean, is_password_changed?: boolean} | null>(
    localStorage.getItem('catavor_user') ? JSON.parse(localStorage.getItem('catavor_user')!) : null
  )
  const adminUserRef = useRef(adminUser);
  adminUserRef.current = adminUser;
  useEffect(() => {
    if (!sseAuthInitRef.current) {
      sseAuthInitRef.current = true;
      return;
    }
    setSseAuthEpoch(v => v + 1);
  }, [token, adminUser?.id]);
  const [isPasswordChanged, setIsPasswordChanged] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const savedUser = localStorage.getItem('catavor_user');
      if (savedUser) {
        const u = JSON.parse(savedUser);
        if (u.email === 'admin@catavor.local' && u.is_password_changed === false) {
          return false;
        }
      }
    } catch {}
    const saved = localStorage.getItem('catavor_password_changed');
    if (saved !== null) return saved === 'true';
    return true;
  });

  const [showStoreDropdown, setShowStoreDropdown] = useState<boolean>(false);
  const [isFirstTimeLogin, setIsFirstTimeLogin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
    if (hasActiveSlug) return false;
    return isCatalogChooserRoute(window.location.pathname);
  });
  const [showStoreSwitcherModal, setShowStoreSwitcherModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const curToken = getClientSessionMarker();
    if (!curToken || isTokenExpired(curToken)) return false;
    if (!isCatalogChooserRoute(window.location.pathname)) return false;
    try {
      const rawStores = localStorage.getItem('catavor_stores');
      let parsed = rawStores ? JSON.parse(rawStores) : [];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const rawUser = localStorage.getItem('catavor_user');
        if (rawUser) {
          const u = JSON.parse(rawUser);
          if (Array.isArray(u?.stores)) parsed = u.stores;
        }
      }
      if (Array.isArray(parsed) && parsed.length === 1 && parsed[0]?.slug) {
        return false;
      }
    } catch {}
    return true;
  });
  const [storeChooserComplianceAlert, setStoreChooserComplianceAlert] = useState<{
    type: 'banned' | 'suspended' | 'info';
    message: string;
    bannedSlug?: string;
  } | null>(null);
  const [switchingStoreSlug, setSwitchingStoreSlug] = useState<string | null>(null);
  const [showCreateStoreModal, setShowCreateStoreModal] = useState<boolean>(false);
  const [createStoreForm, setCreateStoreForm] = useState({
    store_name: '',
    store_slug: '',
    store_slogan: '',
    whatsapp_number: '',
    store_theme: 'navy'
  });
  const [createStoreLoading, setCreateStoreLoading] = useState<boolean>(false);
  const [createStoreError, setCreateStoreError] = useState<string | null>(null);
  const [createStoreSlugChecking, setCreateStoreSlugChecking] = useState<boolean>(false);
  const [createStoreSlugStatus, setCreateStoreSlugStatus] = useState<{ available: boolean; message: string } | null>(null);

  const isStoreOwner = Boolean(
    token &&
    adminUser &&
    (
      isPlatformAdmin(adminUser) ||
      (
        storeSlug &&
        !isReservedStoreSlug(storeSlug) &&
        (
          (adminUser.store_slug && adminUser.store_slug.toLowerCase() === storeSlug.toLowerCase()) ||
          ((adminUser as any).username && (adminUser as any).username.toLowerCase() === storeSlug.toLowerCase()) ||
          (userStores && userStores.some(s => s.slug.toLowerCase() === storeSlug.toLowerCase()))
        )
      ) ||
      (
        (!storeSlug || isReservedStoreSlug(storeSlug || '')) &&
        Boolean(adminUser.store_slug || resolveActiveStoreSlug() || (userStores && userStores.length > 0))
      )
    )
  );

  const fetchMyStores = async () => {
    const currentToken = (getClientSessionMarker()) || token;
    if (!currentToken) return;
    try {
      const res = await fetch(`${API_BASE}/user/stores`, {
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.stores)) {
        const normalizedStores: UserStoreSummary[] = data.stores.map((st: any) => ({
          ...st,
          is_suspended: Boolean(st.is_suspended || st.dormancy_status === 'suspended'),
          item_count: typeof st.item_count === 'number' ? st.item_count : Number(st.products_count ?? st.product_count ?? st.total_items ?? st.total_products ?? 0)
        }));
        setUserStores(normalizedStores);
        try {
          localStorage.setItem('catavor_stores', JSON.stringify(normalizedStores));
        } catch {}

        const activeStores = normalizedStores.filter(s => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        if (isCatalogChooserRoute(curPath) && activeStores.length === 1 && activeStores[0]?.slug) {
          const singleSlug = activeStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch {}
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('admin');
          setAdminTab('items');
          window.history.replaceState({}, '', `/${singleSlug}/admin`);
          loadData(singleSlug);
          return;
        }

        const currentSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
        const activeMatch = normalizedStores.find(st => st.slug.toLowerCase() === currentSlug);
        if (activeMatch) {
          const isSusp = Boolean(activeMatch.is_suspended || activeMatch.dormancy_status === 'suspended');
          setSettings(prev => ({
            ...prev,
            dormancy_status: activeMatch.dormancy_status || (isSusp ? 'suspended' : 'active'),
            is_suspended: isSusp,
            suspension_reason: activeMatch.suspension_reason || prev.suspension_reason
          }));
        }
      }
    } catch (err) {
      console.error('Failed to fetch user stores:', err);
    }
  };

  // Route sync for /catalogs & Chooser (Desktop)
  useEffect(() => {
    const handleRouteSync = () => {
      const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      if (isCatalogChooserRoute(path)) {
        const curToken = token || getClientSessionMarker();
        if (!curToken || isTokenExpired(curToken)) {
          setShowStoreSwitcherModal(false);
          setStoreChooserComplianceAlert(null);
          return;
        }
        let parsedStores: any[] = [];
        try {
          const raw = localStorage.getItem('catavor_stores');
          if (raw) parsedStores = JSON.parse(raw);
        } catch {}
        if (!parsedStores.length && Array.isArray((adminUser as any)?.stores)) {
          parsedStores = (adminUser as any).stores;
        }
        parsedStores = parsedStores.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        if (parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch {}
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('admin');
          setAdminTab('items');
          window.history.replaceState({}, '', appendViewParam(`/${singleSlug}/admin`));
          loadData(singleSlug);
          return;
        }

        setShowStoreSwitcherModal(true);
        const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
        setIsFirstTimeLogin(!hasActiveSlug);
        fetchMyStores();
      } else {
        setShowStoreSwitcherModal(false);
        setStoreChooserComplianceAlert(null);
      }
    };
    handleRouteSync();
    window.addEventListener('popstate', handleRouteSync);
    return () => window.removeEventListener('popstate', handleRouteSync);
  }, [token, adminUser]);

  // Desktop Route Guard for Suspended Merchant Account (Strict URL Injection Protection)
  useEffect(() => {
    if (!isSuspendedAccount || view !== 'admin') return;

    const enforceSuspendedRoute = () => {
      if (typeof window === 'undefined') return;
      const path = window.location.pathname.toLowerCase();
      if (isCatalogChooserRoute(path)) return;

      const slug = (storeSlug || getStoreSlug() || '').toLowerCase();
      const allowedBase = slug ? `/${slug}/admin` : '/admin';
      const allowedAppeal = `${allowedBase}/appeal`;

      if (path === allowedAppeal || path.startsWith(`${allowedAppeal}/`)) {
        if (desktopSuspendedView !== 'chat') {
          setDesktopSuspendedView('chat');
        }
      } else {
        if (desktopSuspendedView !== 'hub') {
          setDesktopSuspendedView('hub');
        }
        if (path !== allowedBase && !path.endsWith('/admin')) {
          window.history.replaceState({}, '', allowedBase);
        }
      }
    };

    enforceSuspendedRoute();
    window.addEventListener('popstate', enforceSuspendedRoute);
    return () => window.removeEventListener('popstate', enforceSuspendedRoute);
  }, [isSuspendedAccount, view, storeSlug, desktopSuspendedView]);

  const openStoreChooserModal = () => {
    setIsFirstTimeLogin(false);
    if (!userStores || userStores.length === 0) {
      try {
        const raw = localStorage.getItem('catavor_stores');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUserStores(parsed);
          }
        }
      } catch {}
    }
    fetchMyStores();
    setShowStoreSwitcherModal(true);
  };

  const handleCloseStoreChooserModal = () => {
    setShowStoreSwitcherModal(false);
    setStoreChooserComplianceAlert(null);
    setIsFirstTimeLogin(false);
    const isChooserUrl = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);
    if (isChooserUrl) {
      const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
      const activeSlug = 
        (isValid(storeSlug) ? storeSlug : null) ||
        (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
        (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null) ||
        (userStores && userStores.find(s => isValid(s.slug))?.slug) ||
        null;

      if (activeSlug && isValid(activeSlug)) {
        setStoreSlug(activeSlug);
        try { localStorage.setItem('catavor_active_slug', activeSlug); } catch {}
        setView('admin');
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.history.pushState({}, '', appendViewParam(`/${activeSlug}/admin`));
        }
        loadData(activeSlug);
      } else {
        setView('catalog');
        setPortalTab('home');
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.history.pushState({}, '', '/');
        }
      }
    }
  };

  useModalBackHandler({
    isOpen: showStoreSwitcherModal,
    onClose: handleCloseStoreChooserModal,
    modalId: 'desktop-store-switcher'
  });

  useEffect(() => {
    if (token) {
      fetchMyStores();
    }
  }, [token, showStoreSwitcherModal]);

  // Analytics & Traffic Telemetry States (Desktop)
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'7d' | '30d' | '90d'>('7d');
  const [analyticsData, setAnalyticsData] = useState<DetailedAnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const analyticsCacheRef = useRef<Map<string, { data: DetailedAnalyticsData; timestamp: number }>>(new Map());

  const fetchAnalytics = async (period: '7d' | '30d' | '90d' = analyticsPeriod, forceRefresh: boolean = false) => {
    if (isSuspendedAccount || settings.dormancy_status === 'suspended' || settings.is_suspended) {
      setAnalyticsLoading(false);
      return;
    }
    const currentToken = token || getClientSessionMarker();
    const currentSlug = storeSlug || getStoreSlug() || (adminUser as any)?.store_slug;
    if (!currentToken || !currentSlug) return;

    const cacheKey = `${currentSlug}:${period}`;
    const cached = analyticsCacheRef.current.get(cacheKey);
    const now = Date.now();

    // SWR Pattern: Serve valid cache immediately (< 60 seconds) without network spinner
    if (!forceRefresh && cached && (now - cached.timestamp < 60_000)) {
      setAnalyticsData(cached.data);
      return;
    }

    setAnalyticsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/analytics?period=${period}`, {
        headers: {
          'X-Store-Slug': currentSlug,
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          analyticsCacheRef.current.set(cacheKey, { data: data.data, timestamp: Date.now() });
          setAnalyticsData(data.data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const getAnonymousSessionId = (): string => {
    if (typeof window === 'undefined') return '';
    try {
      let sid = sessionStorage.getItem('catavor_sid');
      if (!sid) {
        sid = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
        sessionStorage.setItem('catavor_sid', sid);
      }
      return sid;
    } catch {
      return '';
    }
  };

  const getTrafficAttribution = (): { source: string; medium: string; campaign: string } => {
    if (typeof window === 'undefined') return { source: 'direct', medium: 'direct', campaign: '' };
    try {
      const cached = sessionStorage.getItem('catavor_attribution');
      if (cached) {
        return JSON.parse(cached);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const utmSource = urlParams.get('utm_source');
      const utmMedium = urlParams.get('utm_medium') || 'referral';
      const utmCampaign = urlParams.get('utm_campaign') || '';

      let source = utmSource || '';
      if (!source && document.referrer) {
        try {
          const refHost = new URL(document.referrer).hostname.toLowerCase();
          if (refHost.includes('instagram.com')) source = 'instagram';
          else if (refHost.includes('tiktok.com')) source = 'tiktok';
          else if (refHost.includes('whatsapp.com') || refHost.includes('wa.me')) source = 'whatsapp';
          else if (refHost.includes('facebook.com') || refHost.includes('fb.com')) source = 'facebook';
          else if (refHost.includes('google.com')) source = 'google';
          else if (refHost.includes('shopee') || refHost.includes('tokopedia') || refHost.includes('lazada')) source = 'marketplace';
          else if (!refHost.includes(window.location.hostname)) source = refHost;
        } catch {}
      }

      if (!source) source = 'direct';

      const attribution = { source, medium: utmMedium, campaign: utmCampaign };
      sessionStorage.setItem('catavor_attribution', JSON.stringify(attribution));
      return attribution;
    } catch {
      return { source: 'direct', medium: 'direct', campaign: '' };
    }
  };

  const trackAnalytics = (
    eventType: 'store_view' | 'product_view' | 'direct_wa_click' | 'marketplace_click' | 'rekber_click' | 'video_view' | 'wa_click' | 'product_wa_click',
    productId?: number,
    productType?: string,
    metadata?: Record<string, any>
  ) => {
    const currentSlug = storeSlug || getStoreSlug();
    if (!currentSlug) return;
    if (isStoreOwner) return;
    const sid = getAnonymousSessionId();
    const attr = getTrafficAttribution();
    try {
      const resolvedProductName = metadata?.product_name || (productId && selectedFauna?.id === productId ? selectedFauna?.name : '') || '';
      const payload = {
        store_slug: currentSlug,
        event: eventType,
        product_id: productId || 0,
        product_name: resolvedProductName,
        product_type: productType,
        session_id: sid,
        source: attr.source,
        medium: attr.medium,
        campaign: attr.campaign,
        metadata: {
          ...metadata,
          product_name: resolvedProductName,
          referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
          timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '',
          screen_width: typeof window !== 'undefined' ? window.screen?.width : 0,
          utm_source: attr.source,
          utm_medium: attr.medium,
          utm_campaign: attr.campaign
        }
      };

      const jsonStr = JSON.stringify(payload);
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        navigator.sendBeacon(`${API_BASE}/analytics/track`, blob);
      } else {
        fetch(`${API_BASE}/analytics/track`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: jsonStr,
          keepalive: true
        }).catch(() => { });
      }
    } catch (err) {
      // Telemetry should be non-blocking
    }
  };

  // Telemetry, Analytics, and Catalog Metrics Triggers
  useEffect(() => {
    if (isSuspendedAccount) return;
    const currentToken = token || getClientSessionMarker();
    if (view === 'admin' && currentToken) {
      fetchAnalytics(analyticsPeriod);
      if (adminTab === 'items') {
        fetchCatalogMetrics();
      }
    }
  }, [view, adminTab, storeSlug, token, analyticsPeriod, fetchCatalogMetrics, isSuspendedAccount]);

  useEffect(() => {
    if (view === 'catalog' && storeSlug && !isStoreOwner) {
      trackAnalytics('store_view');
    }
  }, [view, storeSlug, isStoreOwner]);

  useEffect(() => {
    if (selectedFauna?.id && !isStoreOwner) {
      trackAnalytics('product_view', selectedFauna.id, selectedFauna.product_type);
    }
  }, [selectedFauna?.id, isStoreOwner]);

  const handleSwitchStore = async (targetSlug: string) => {
    if (!targetSlug) return;
    let activeAuthToken = (() => {
      try {
        return getClientSessionMarker();
      } catch {
        return null;
      }
    })() || token;
    if (!activeAuthToken || isTokenExpired(activeAuthToken)) {
      const refreshed = await trySilentCookieRefresh();
      if (refreshed) {
        activeAuthToken = refreshed;
        setToken(COOKIE_SESSION_MARKER);
      }
    }
    if (!activeAuthToken) {
      handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      return;
    }

    setIsFirstTimeLogin(false);
    if (storeSlug && targetSlug.toLowerCase() === storeSlug.toLowerCase() && !isFirstTimeLogin) {
      setShowStoreDropdown(false);
      setShowStoreSwitcherModal(false);
      setView('admin');
      if (typeof window !== 'undefined') {
        const path = window.location.pathname.toLowerCase();
        if (isCatalogChooserRoute(path) || path.includes('/catalogs') || !path.startsWith(`/${targetSlug.toLowerCase()}`)) {
          window.history.pushState({}, '', appendViewParam(`/${targetSlug}/admin`));
        }
      }
      return;
    }
    setSwitchingStoreSlug(targetSlug);
    try {
      const performSwitch = (bearer: string) => fetch(`${API_BASE}/user/stores/switch`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ slug: targetSlug })
      });

      let res = await performSwitch(activeAuthToken);
      if (res.status === 401) {
        const latestStored = (() => {
          try { return getClientSessionMarker(); } catch { return null; }
        })();
        if (latestStored && latestStored !== activeAuthToken && !isTokenExpired(latestStored)) {
          activeAuthToken = latestStored;
          setToken(latestStored);
          res = await performSwitch(latestStored);
        } else {
          const refreshed = await trySilentCookieRefresh();
          if (refreshed) {
            activeAuthToken = refreshed;
            setToken(COOKIE_SESSION_MARKER);
            res = await performSwitch(refreshed);
          }
        }
      }

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const nextToken = COOKIE_SESSION_MARKER;
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        if (data.user) {
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          setAdminUser(data.user);
        } else if (adminUser) {
          const updatedUser = {
            ...adminUser,
            store_slug: data.active_store?.slug || targetSlug,
            store_title: data.active_store?.store_title || adminUser.store_title,
            store_theme: data.active_store?.store_theme || adminUser.store_theme,
            store_plan: data.active_store?.plan || adminUser.store_plan,
            payment_status: data.active_store?.payment_status || adminUser.payment_status,
          };
          localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
          setAdminUser(updatedUser);
        }
        if (data.stores) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
          setUserStores(data.stores);
        }

        const newTheme = data.active_store?.store_theme || data.user?.store_theme || 'navy';
        document.documentElement.setAttribute('data-theme', newTheme);
        document.body.setAttribute('data-theme', newTheme);
        setSettingsForm(prev => ({ ...prev, store_theme: newTheme }));

        const currentUserId = data.user?.id || adminUser?.id;
        if (currentUserId) {
          saveUserActiveSlug(currentUserId, targetSlug);
          broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUserId, slug: targetSlug, token: nextToken });
        } else {
          try {
            localStorage.setItem('catavor_active_slug', targetSlug);
            sessionStorage.setItem('catavor_active_slug_selected', targetSlug);
          } catch {}
        }
        setStoreSlug(targetSlug);
        setShowStoreDropdown(false);
        setShowStoreSwitcherModal(false);
        setStoreChooserComplianceAlert(null);
        setView('admin');
        setAdminTab('items');
        setPortalTab('home');
        window.history.pushState({}, '', appendViewParam(`/${targetSlug}/admin/items`));
        await loadData(targetSlug);
        showToast(`Beralih ke profil katalog "${data.active_store?.store_title || targetSlug}"`, 'success');
      } else if (res.status === 401) {
        handleUnauthorized(data?.message || 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      } else {
        showToast(data.message || 'Gagal beralih profil katalog', 'error');
      }
    } catch (err) {
      showToast('Terjadi kesalahan koneksi saat beralih profil katalog', 'error');
    } finally {
      setSwitchingStoreSlug(null);
    }
  };

  const checkCreateStoreSlug = (slug: string) => {
    const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setCreateStoreForm(prev => ({ ...prev, store_slug: clean }));
    if (clean.length < 3) {
      setCreateStoreSlugStatus(null);
      setCreateStoreSlugChecking(false);
      return;
    }
    setCreateStoreSlugChecking(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/check-slug/${clean}`);
        const data = await res.json();
        setCreateStoreSlugStatus({
          available: data.available,
          message: data.message || (data.available ? 'Username tersedia' : 'Username sudah digunakan')
        });
      } catch {
        setCreateStoreSlugStatus(null);
      } finally {
        setCreateStoreSlugChecking(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  };

  const handleCreateStoreSubmit = async (e: React.FormEvent) => {
    const { runHandleCreateStoreSubmit } = await import('./actions/desktopDeferredActions');
    return runHandleCreateStoreSubmit(e, {
      createStoreForm,
      createStoreSlugStatus,
      adminUser,
      setCreateStoreFieldErrors,
      setCreateStoreError,
      setCreateStoreLoading,
      setToken,
      setAdminUser,
      setUserStores,
      setSettingsForm,
      setStoreSlug,
      setShowCreateStoreModal,
      setShowStoreDropdown,
      setShowStoreSwitcherModal,
      setCreateStoreForm,
      setCreateStoreSlugStatus,
      setPortalTab,
      setView,
      setAdminTab,
      loadData,
      showToast,
    });
  };

  // Support Ticket System State (Desktop)
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  // Best Practice: Default null saat membuka halaman bantuan untuk menghindari pesan otomatis terbaca langsung
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const ticketParam = urlParams.get('ticket');
        if (ticketParam) {
          const cached = sessionStorage.getItem('catavor_merchant_active_ticket_data');
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && (String(parsed.id) === String(ticketParam) || (parsed.ticket_number && parsed.ticket_number.toLowerCase() === String(ticketParam).toLowerCase()))) {
              return parsed;
            }
          }
        }
      } catch {}
    }
    return null;
  });
  // Track broken/failed image attachment URLs in chat for graceful fallback UI
  const [brokenImageUrls, setBrokenImageUrls] = useState<Set<string>>(new Set());
  const [loadingTickets, setLoadingTickets] = useState<boolean>(false);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState<string>('');
  const [ticketPage, setTicketPage] = useState<number>(1);
  const [ticketTotalPages, setTicketTotalPages] = useState<number>(1);
  const [ticketTotalItems, setTicketTotalItems] = useState<number>(0);
  const [ticketLimit, setTicketLimit] = useState<number>(15);
  const [ticketJumpPage, setTicketJumpPage] = useState<string>('');
  const [ticketMetrics, setTicketMetrics] = useState<{ total: number; active: number; resolved: number }>({ total: 0, active: 0, resolved: 0 });

  // Reset to page 1 on filter tab change
  useEffect(() => {
    setTicketPage(1);
  }, [ticketFilter]);

  // Debounce search query so keyword searches actually trigger server-side filtering
  useEffect(() => {
    const timer = setTimeout(() => {
      const nextQ = ticketSearch.trim();
      setDebouncedTicketSearch((prev) => {
        if (prev !== nextQ) {
          setTicketPage(1);
        }
        return nextQ;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [ticketSearch]);
  const [showCreateTicketModal, setShowCreateTicketModal] = useState<boolean>(false);
  const [showOfficialContactModal, setShowOfficialContactModal] = useState<boolean>(false);
  const [ticketReplyText, setTicketReplyText] = useState<string>('');
  const merchantTicketTextareaRef = useRef<HTMLTextAreaElement>(null);
  const desktopTicketChatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat stream to bottom with smooth animation when ticket is opened or new messages arrive
  useEffect(() => {
    if (selectedTicket) {
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
        } else if (desktopTicketChatContainerRef.current) {
          try {
            desktopTicketChatContainerRef.current.scrollTo({
              top: desktopTicketChatContainerRef.current.scrollHeight,
              behavior: 'smooth'
            });
          } catch {
            desktopTicketChatContainerRef.current.scrollTop = desktopTicketChatContainerRef.current.scrollHeight;
          }
        }
      }, 120);
    }
  }, [selectedTicket?.id, selectedTicket?.messages?.length]);

  // Auto-resize and reset textarea height when ticket reply is typed or sent/cleared
  useEffect(() => {
    if (merchantTicketTextareaRef.current) {
      if (!ticketReplyText) {
        merchantTicketTextareaRef.current.style.height = 'auto';
      } else {
        merchantTicketTextareaRef.current.style.height = 'auto';
        merchantTicketTextareaRef.current.style.height = `${Math.min(merchantTicketTextareaRef.current.scrollHeight, 140)}px`;
      }
    }
  }, [ticketReplyText]);

  // Screenshot Attachment Upload States
  const [ticketNewAttachments, setTicketNewAttachments] = useState<TicketAttachment[]>([]);
  const [ticketReplyAttachments, setTicketReplyAttachments] = useState<TicketAttachment[]>([]);
  const prevTicketNewAttachmentsRef = useRef<TicketAttachment[]>([]);
  const prevTicketReplyAttachmentsRef = useRef<TicketAttachment[]>([]);
  useEffect(() => {
    const prevNew = prevTicketNewAttachmentsRef.current;
    prevTicketNewAttachmentsRef.current = ticketNewAttachments;
    if (prevNew.length > 0) {
      void import('../../shared/upload/deferredImageUpload').then(({ revokeRemovedAttachmentBlobUrls }) => {
        revokeRemovedAttachmentBlobUrls(prevNew, ticketNewAttachments);
      });
    }
  }, [ticketNewAttachments]);
  useEffect(() => {
    const prevReply = prevTicketReplyAttachmentsRef.current;
    prevTicketReplyAttachmentsRef.current = ticketReplyAttachments;
    if (prevReply.length > 0) {
      void import('../../shared/upload/deferredImageUpload').then(({ revokeRemovedAttachmentBlobUrls }) => {
        revokeRemovedAttachmentBlobUrls(prevReply, ticketReplyAttachments);
      });
    }
  }, [ticketReplyAttachments]);
  useEffect(() => () => {
    const newAtts = prevTicketNewAttachmentsRef.current;
    const replyAtts = prevTicketReplyAttachmentsRef.current;
    if (newAtts.length > 0 || replyAtts.length > 0) {
      void import('../../shared/upload/deferredImageUpload').then(({ revokeAttachmentBlobUrls }) => {
        revokeAttachmentBlobUrls(newAtts);
        revokeAttachmentBlobUrls(replyAtts);
      });
    }
  }, []);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState<boolean>(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState<boolean>(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);

  // CSAT 1-Click Rating States (Fase 2)
  const [csatRating, setCsatRating] = useState<number>(5);
  const [csatComment, setCsatComment] = useState<string>('');
  const [isSubmittingCSAT, setIsSubmittingCSAT] = useState<boolean>(false);
  const [csatHoverRating, setCsatHoverRating] = useState<number>(0);

  useEffect(() => {
    if (selectedTicket) {
      setCsatRating(selectedTicket.rating || 5);
      setCsatComment(selectedTicket.rating_comment || '');
      setCsatHoverRating(0);
    }
  }, [selectedTicket?.id]);

  const handleSubmitCSAT = async (ticketId: string | number) => {
    if (!token || !ticketId) return;
    setIsSubmittingCSAT(true);
    try {
      const res = await fetch(`${API_BASE}/support/tickets/${ticketId}/rating`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          rating: csatRating,
          comment: csatComment.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Terima kasih! Ulasan kepuasan Anda berhasil disimpan.', 'success');
        setSelectedTicket(prev => prev ? { ...prev, rating: csatRating, rating_comment: csatComment.trim(), rated_at: new Date().toISOString() } : null);
        setTickets(prev => prev.map(t => (t.id === ticketId || String(t.id) === String(ticketId)) ? { ...t, rating: csatRating, rating_comment: csatComment.trim(), rated_at: new Date().toISOString() } : t));
      } else {
        showToast(data.message || 'Gagal mengirim rating CSAT.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setIsSubmittingCSAT(false);
    }
  };

  // In-App Document (PDF) Preview & Direct Download States (Desktop)
  const [docPreview, setDocPreview] = useState<DocumentPreviewData | null>(null);

  // URL tampilan lampiran tiket bantuan.
  //
  // Lampiran tiket bersifat privat: berkasnya tidak lagi punya URL publik dan
  // hanya dapat diambil lewat endpoint ber-otorisasi. Cookie sesi ikut terkirim
  // otomatis karena same-origin, sehingga <img>/<iframe> tetap bekerja tanpa
  // perlu menambahkan header Authorization manual. Record lama yang masih
  // menyimpan file_url publik tetap didukung sebagai fallback.
  const supportAttachmentSrc = (att: any): string => {
    if (!att) return '';
    if (att.blob_url || att.blobUrl) return att.blob_url || att.blobUrl;
    if (att.id) return `/api/support/attachments/${att.id}`;
    return att.file_url || '';
  };

  const openDocumentPreview = (att: any) => {
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) || 
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') || 
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const isPdf = (att.file_type || '').includes('pdf') || 
      (att.file_name || '').toLowerCase().endsWith('.pdf') || 
      (att.file_url || '').toLowerCase().endsWith('.pdf');

    setDocPreview({
      isOpen: true,
      id: att.id,
      url: supportAttachmentSrc(att),
      blobUrl: att.blob_url || att.blobUrl,
      fileName: att.file_name || (isPdf ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran'),
      fileSize: att.file_size,
      fileType: att.file_type || (isPdf ? 'application/pdf' : isImage ? 'image/jpeg' : 'application/octet-stream')
    });
  };

  const handleDownloadDocument = async (att: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) || 
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') || 
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const fileName = att.file_name || (isImage ? 'Lampiran_Gambar.jpg' : 'Dokumen.pdf');
    const authToken = token || getClientSessionMarker() || '';

    try {
      const targetUrl = att.id ? `/api/support/attachments/${att.id}?download=1` : att.file_url;
      const res = await fetch(targetUrl, {
        credentials: 'include'
      });
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
    } catch (err) {
      console.warn('Direct download blob error, falling back:', err);
    }

    const link = document.createElement('a');
    link.href = att.id ? `/api/support/attachments/${att.id}?download=1` : att.file_url;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Support Ticket In-App Lightbox Gallery State (Desktop)
  const [attachmentLightbox, setAttachmentLightbox] = useState<{
    isOpen: boolean;
    images: { file_url: string; file_name?: string }[];
    currentIndex: number;
  } | null>(null);

  const openAttachmentLightbox = (
    images?: any[],
    indexOrTarget: number | string | any = 0
  ) => {
    if (!images || images.length === 0) return;
    let selected: any = images[0];
    if (typeof indexOrTarget === 'number') {
      selected = images[indexOrTarget] || images[0];
    } else if (typeof indexOrTarget === 'string') {
      selected = images.find(img => img.file_url === indexOrTarget || String(img.id) === indexOrTarget) || images[0];
    } else if (indexOrTarget && typeof indexOrTarget === 'object') {
      selected = images.find(img => (indexOrTarget.id && img.id === indexOrTarget.id) || (indexOrTarget.file_url && img.file_url === indexOrTarget.file_url)) || indexOrTarget;
    }
    openDocumentPreview(selected);
  };

  const closeAttachmentLightbox = () => {
    setAttachmentLightbox(null);
  };

  const handleDownloadAttachmentImage = (url: string, filename?: string) => {
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'lampiran-tiket.jpg';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const supportCreateIdemRef = useRef<string>(generateSupportIdempotencyKey('tk'));
  const supportReplyIdemRef = useRef<string>(generateSupportIdempotencyKey('rp'));

  const [newTicketForm, setNewTicketForm] = useState<{
    subject: string;
    category: string;
    priority: string;
    message: string;
  }>({
    subject: '',
    category: 'technical',
    priority: 'medium',
    message: ''
  });

  // Auto-populate appeal draft template whenever create ticket modal is opened for a suspended store
  useEffect(() => {
    if (showCreateTicketModal && (settings.dormancy_status === 'suspended' || settings.is_suspended)) {
      const appealSub = `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Katalog'})`;
      const appealMsg = `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`;

      setNewTicketForm(prev => ({
        subject: (!prev.subject || !prev.subject.trim() || prev.subject.includes('Banding Kepatuhan')) ? appealSub : prev.subject,
        category: 'compliance',
        priority: 'high',
        message: (!prev.message || !prev.message.trim()) ? appealMsg : prev.message
      }));
    }
  }, [showCreateTicketModal, settings.dormancy_status, settings.is_suspended, settings.store_title, storeSlug]);

  const getTicketCategoryMeta = (val?: string) => {
    const c = (val || 'general').toLowerCase();
    switch (c) {
      case 'billing':
      case 'payment':
        return {
          label: 'Pembayaran & Paket Pro',
          shortLabel: 'Pembayaran',
          bg: 'rgba(16, 185, 129, 0.12)',
          color: '#059669',
          border: '1px solid rgba(16, 185, 129, 0.3)'
        };
      case 'technical':
        return {
          label: 'Kendala Teknis & Fitur',
          shortLabel: 'Teknis & Fitur',
          bg: 'rgba(99, 102, 241, 0.12)',
          color: '#4f46e5',
          border: '1px solid rgba(99, 102, 241, 0.3)'
        };
      case 'catalog_help':
      case 'catalog':
        return {
          label: 'Bantuan Pengelolaan Katalog',
          shortLabel: 'Bantuan Katalog',
          bg: 'rgba(245, 158, 11, 0.12)',
          color: '#d97706',
          border: '1px solid rgba(245, 158, 11, 0.3)'
        };
      case 'compliance':
      case 'suspension':
      case 'appeal':
        return {
          label: 'Banding Kepatuhan & Akun',
          shortLabel: 'Kepatuhan & Banding',
          bg: 'rgba(239, 68, 68, 0.12)',
          color: '#dc2626',
          border: '1px solid rgba(239, 68, 68, 0.3)'
        };
      case 'account':
        return {
          label: 'Kendala Akun & Profil',
          shortLabel: 'Akun & Profil',
          bg: 'rgba(236, 72, 153, 0.12)',
          color: '#db2777',
          border: '1px solid rgba(236, 72, 153, 0.3)'
        };
      case 'general':
      default:
        return {
          label: 'Pertanyaan Umum',
          shortLabel: 'Umum',
          bg: 'rgba(14, 165, 233, 0.12)',
          color: '#0284c7',
          border: '1px solid rgba(14, 165, 233, 0.3)'
        };
    }
  };

  const getTicketPriorityMeta = (priority?: string) => {
    const p = (priority || 'medium').toLowerCase();
    switch (p) {
      case 'urgent':
        return {
          label: 'Mendesak',
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.12)',
          border: 'rgba(239, 68, 68, 0.28)'
        };
      case 'high':
        return {
          label: 'Tinggi',
          color: '#ea580c',
          bg: 'rgba(249, 115, 22, 0.12)',
          border: 'rgba(249, 115, 22, 0.28)'
        };
      case 'low':
        return {
          label: 'Rendah',
          color: '#64748b',
          bg: 'rgba(100, 116, 139, 0.1)',
          border: 'rgba(100, 116, 139, 0.22)'
        };
      case 'medium':
      default:
        return {
          label: 'Sedang',
          color: '#0284c7',
          bg: 'rgba(2, 132, 199, 0.1)',
          border: 'rgba(2, 132, 199, 0.22)'
        };
    }
  };

  const getTicketStatusBadge = (status?: string) => {
    const s = (status || 'open').toLowerCase();
    switch (s) {
      case 'resolved':
      case 'closed':
        return {
          label: 'Selesai',
          icon: '✓',
          color: '#10b981',
          bg: 'rgba(16, 185, 129, 0.12)',
          border: 'rgba(16, 185, 129, 0.28)'
        };
      case 'in_progress':
        return {
          label: 'Sedang Diproses',
          icon: '●',
          color: '#f59e0b',
          bg: 'rgba(245, 158, 11, 0.12)',
          border: 'rgba(245, 158, 11, 0.28)'
        };
      case 'waiting_agent':
        return {
          label: 'Menunggu CS',
          icon: '●',
          color: '#8b5cf6',
          bg: 'rgba(139, 92, 246, 0.12)',
          border: 'rgba(139, 92, 246, 0.28)'
        };
      case 'waiting_user':
        return {
          label: 'Menunggu Balasan Anda',
          icon: '●',
          color: '#ec4899',
          bg: 'rgba(236, 72, 153, 0.12)',
          border: 'rgba(236, 72, 153, 0.28)'
        };
      case 'open':
      default:
        return {
          label: 'Tiket Terbuka',
          icon: '●',
          color: '#3b82f6',
          bg: 'rgba(59, 130, 246, 0.12)',
          border: 'rgba(59, 130, 246, 0.28)'
        };
    }
  };

  const prevTicketMessagesRef = useRef<Record<string, number>>({});
  const isFirstTicketLoadRef = useRef<boolean>(true);
  const readTicketIdsRef = useRef<Set<string | number>>(new Set());

  // Soft audio chime saat ada balasan baru dari CS
  const playSupportChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.33);
    } catch {}
  };

  // Fetch tickets from backend API dengan dukungan server-side search, filtering, dan paginasi
  const fetchSupportTickets = async (silent: boolean = false, pageToFetch: number = ticketPage) => {
    if (!token) return;
    const now = Date.now();
    // Guard: Hindari duplicate in-flight requests yang memicu request storm
    if (desktopIsFetchingTicketsRef.current) return;
    // Guard: Throttle silent re-fetches minimal 1200ms antar pemanggilan
    if (silent && now - desktopLastTicketsFetchTimeRef.current < 1200) return;

    desktopIsFetchingTicketsRef.current = true;
    desktopLastTicketsFetchTimeRef.current = now;

    try {
      if (!silent) setLoadingTickets(true);
      const queryParams = new URLSearchParams();
      queryParams.set('page', String(pageToFetch));
      queryParams.set('limit', String(ticketLimit));
      if (ticketFilter !== 'all') {
        queryParams.set('status', ticketFilter);
      }
      if (debouncedTicketSearch.trim()) {
        queryParams.set('q', debouncedTicketSearch.trim());
      }

      const activeSlug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
      if (activeSlug) {
        queryParams.set('store_slug', activeSlug);
      }

      const res = await fetch(`${API_BASE}/support/tickets?${queryParams.toString()}`, {
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        if (data.pagination) {
          setTicketTotalPages(data.pagination.total_pages || 1);
          setTicketTotalItems(data.pagination.total_items || data.data.length);
        }
        if (data.metrics) {
          setTicketMetrics({
            total: Number(data.metrics.total) || 0,
            active: Number(data.metrics.active) || 0,
            resolved: Number(data.metrics.resolved) || 0
          });
        } else {
          // Client-side fallback if server metrics is not yet provided:
          // Update only when fetching all without search filter to keep counts stable across tab switches
          if (ticketFilter === 'all' && !debouncedTicketSearch.trim()) {
            const allItems = data.data;
            const act = allItems.filter((t: any) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_agent' || t.status === 'waiting_user').length;
            const res = allItems.filter((t: any) => t.status === 'resolved' || t.status === 'closed').length;
            setTicketMetrics({
              total: data.pagination?.total_items || allItems.length,
              active: act,
              resolved: res
            });
          }
        }
        const mappedTickets: SupportTicket[] = data.data.map((t: any) => {
          const msgs = Array.isArray(t.messages) ? t.messages : [];
          const hasUnreadAgent = msgs.some((m: any) => (m.sender_type === 'agent' || m.sender_type === 'support') && !m.read_at);
          const isViewed = selectedTicket?.id === t.id || readTicketIdsRef.current.has(t.id) || readTicketIdsRef.current.has(String(t.id));
          const unreadCount = isViewed ? 0 : (t.unread_count !== undefined ? t.unread_count : (hasUnreadAgent ? msgs.filter((m: any) => (m.sender_type === 'agent' || m.sender_type === 'support') && !m.read_at).length : 0));
          const hasUnread = unreadCount > 0;

          return {
            id: t.id,
            ticket_number: t.ticket_number,
            store_id: t.store_id,
            store_slug: t.store_slug || t.store?.slug,
            store: t.store,
            subject: t.subject,
            category: t.category,
            priority: t.priority,
            status: t.status,
            raw_updated_at: t.updated_at,
            raw_last_message_at: t.last_message_at || t.updated_at,
            unread_count: unreadCount,
            has_unread: hasUnread,
            rating: t.rating,
            rating_comment: t.rating_comment,
            rated_at: t.rated_at,
            sla_due_at: t.sla_due_at,
            sla_breached: t.sla_breached,
            created_at: new Date(t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            updated_at: new Date(t.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            last_message_at: t.last_message_at ? new Date(t.last_message_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : undefined,
            messages: msgs.map((m: any) => ({
              id: m.id,
              sender: m.sender_type || 'user',
              sender_name: m.sender_type === 'agent' 
                ? 'Catavor Official Support' 
                : getChatFirstName(m.sender?.name || adminUser?.name || 'Pengelola'),
              message: m.message,
              timestamp: new Date(m.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
              read_at: m.read_at,
              attachments: Array.isArray(m.attachments) ? m.attachments : []
            }))
          };
        });

        // Deteksi balasan baru dari CS untuk memicu notifikasi toast & audio chime
        if (!isFirstTicketLoadRef.current) {
          let totalNewIncoming = 0;
          let latestTicket: any = null;
          let latestSnippet = '';

          mappedTickets.forEach(t => {
            const prevCount = prevTicketMessagesRef.current[String(t.id)] || 0;
            const curCount = t.messages.length;
            if (curCount > prevCount && prevCount > 0) {
              const newMsgs = t.messages.slice(prevCount);
              const agentMsgs = newMsgs.filter((m: any) => m.sender === 'agent' || m.sender === 'support');
              if (agentMsgs.length > 0) {
                totalNewIncoming += agentMsgs.length;
                latestTicket = t;
                const lastMsg = agentMsgs[agentMsgs.length - 1];
                latestSnippet = lastMsg?.message ? (lastMsg.message.length > 50 ? lastMsg.message.substring(0, 50) + '...' : lastMsg.message) : '';

                // Jika pengguna tidak sedang membuka chat tiket ini, lepas dari daftar tiket yang sudah dibaca
                if (selectedTicket?.id !== t.id) {
                  readTicketIdsRef.current.delete(t.id);
                  readTicketIdsRef.current.delete(String(t.id));
                }
              }
            }
          });

          if (totalNewIncoming > 0 && latestTicket) {
            const toastText = totalNewIncoming === 1 
              ? '1 pesan masuk' 
              : `${totalNewIncoming} pesan masuk`;

            const targetTicket = latestTicket;
            showToast(
              toastText,
              'info',
              undefined,
              () => {
                setSelectedTicket(targetTicket);
                fetchTicketDetails(targetTicket.id);
                setAdminTab('help');
                const slug = getStoreSlug();
                const tNum = (targetTicket as any).ticket_number || targetTicket.id;
                if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${tNum}`);
              }
            );
            playSupportChime();

            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification('Balasan Baru dari CS Catavor', {
                  body: `Tiket #${(targetTicket as any).ticket_number || targetTicket.id}: ${latestSnippet}`,
                  icon: dynamicPlatformFavicon
                });
              } catch {}
            }
          }
        }

        const counts: Record<string, number> = {};
        mappedTickets.forEach(t => {
          counts[String(t.id)] = t.messages.length;
        });
        prevTicketMessagesRef.current = counts;
        isFirstTicketLoadRef.current = false;

        setTickets(mappedTickets);

        // Auto-restore selected ticket on initial page reload ONLY if explicitly in URL query params
        const urlTicketId = (new URLSearchParams(window.location.search)).get('ticket');
        if (urlTicketId && !selectedTicket) {
          const matched = mappedTickets.find(t => String(t.id) === String(urlTicketId) || (t.ticket_number && t.ticket_number.toLowerCase() === String(urlTicketId).toLowerCase()));
          if (matched) {
            setSelectedTicket(matched);
            fetchTicketDetails(matched.id);
          }
        }

        // Sinkronisasi status tiket aktif jika status diupdate oleh CS (tanpa menimpa thread pesan lengkap)
        if (selectedTicket) {
          const updatedActive = mappedTickets.find(t => t.id === selectedTicket.id);
          if (updatedActive && updatedActive.status !== selectedTicket.status) {
            setSelectedTicket(prev => prev ? { ...prev, status: updatedActive.status } : prev);
          }
        }
      }
    } catch (e) {
      console.error("Gagal mengambil daftar tiket support:", e);
    } finally {
      desktopIsFetchingTicketsRef.current = false;
      if (!silent) setLoadingTickets(false);
    }
  };

  // Fetch single ticket details with preloaded messages & attachments
  const fetchTicketDetails = async (ticketId: number | string) => {
    if (!token) return;
    // Guard: hindari request paralel yang sama untuk ticketId yang sedang dimuat
    if (desktopIsFetchingTicketDetailsRef.current === ticketId || String(desktopIsFetchingTicketDetailsRef.current) === String(ticketId)) {
      return;
    }
    desktopIsFetchingTicketDetailsRef.current = ticketId;

    try {
      const res = await fetch(`${API_BASE}/support/tickets/${ticketId}`, {
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success && data.data) {
        const t = data.data.ticket || data.data;
        const msgList = Array.isArray(data.data.messages) ? data.data.messages : (Array.isArray(t.messages) ? t.messages : []);
        const mapped: SupportTicket = {
          id: t.id,
          ticket_number: t.ticket_number,
          store_id: t.store_id,
          store_slug: t.store_slug || t.store?.slug,
          store: t.store,
          subject: t.subject,
          category: t.category,
          priority: t.priority,
          status: t.status,
          raw_updated_at: t.updated_at,
          raw_last_message_at: t.last_message_at || t.updated_at,
          unread_count: 0,
          has_unread: false,
          rating: t.rating,
          rating_comment: t.rating_comment,
          rated_at: t.rated_at,
          sla_due_at: t.sla_due_at,
          sla_breached: t.sla_breached,
          created_at: new Date(t.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          updated_at: new Date(t.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          last_message_at: t.last_message_at ? new Date(t.last_message_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : undefined,
          messages: msgList.map((m: any) => ({
            id: m.id,
            sender: m.sender_type || 'user',
            sender_name: m.sender_type === 'agent' 
              ? 'Catavor Official Support' 
              : getChatFirstName(m.sender?.name || adminUser?.name || 'Pengelola'),
            message: m.message,
            timestamp: new Date(m.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            read_at: m.read_at,
            attachments: Array.isArray(m.attachments) ? m.attachments : []
          }))
        };
        setSelectedTicket(prev => {
          if (!prev || prev.id !== mapped.id) return mapped;
          if (
            prev.status === mapped.status &&
            prev.messages.length === mapped.messages.length &&
            prev.updated_at === mapped.updated_at &&
            prev.rating === mapped.rating &&
            prev.rating_comment === mapped.rating_comment
          ) {
            return prev;
          }
          return mapped;
        });

        sessionStorage.setItem('catavor_merchant_active_ticket', String(mapped.id));
        try {
          sessionStorage.setItem('catavor_merchant_active_ticket_data', JSON.stringify(mapped));
        } catch {}

        // Tandai tiket sebagai dibaca di referensi lokal & panggil API mark-read di backend
        readTicketIdsRef.current.add(t.id);
        readTicketIdsRef.current.add(String(t.id));
        readTicketIdsRef.current.add(ticketId);
        readTicketIdsRef.current.add(String(ticketId));

        setSupportUnreadCount(prev => Math.max(0, prev - 1));

        fetch(`${API_BASE}/support/tickets/${ticketId}/mark-read`, {
          method: 'POST',
          headers: getAuthHeaders()
        }).then(() => {
          if (desktopFetchTicketsPingRef.current) {
            desktopFetchTicketsPingRef.current();
          }
        }).catch(() => {});

        // Hapus efek belum dibaca di UI tiket lokal
        setTickets(prev => prev.map(item => (item.id === t.id || String(item.id) === String(t.id) || item.id === ticketId || String(item.id) === String(ticketId)) ? { ...item, unread_count: 0, has_unread: false, status: item.status === 'waiting_user' ? 'in_progress' : item.status } : item));
      }
    } catch (e) {
      console.error("Gagal memuat detail tiket:", e);
    } finally {
      desktopIsFetchingTicketDetailsRef.current = null;
    }
  };

  desktopActiveTicketRef.current = selectedTicket?.id || null;
  desktopFetchTicketDetailsRef.current = fetchTicketDetails;
  desktopFetchSupportTicketsRef.current = fetchSupportTickets;

  // Helper: Ekstrak nomor atau ID tiket dari item notifikasi untuk Contextual Deep Linking (Desktop)
  const extractTicketFromNotif = (item: any): string | null => {
    if (!item) return null;
    if (item.action_url) {
      const urlMatch = item.action_url.match(/(?:support_ticket|ticket)=([^&#]+)/i);
      if (urlMatch && urlMatch[1]) return decodeURIComponent(urlMatch[1]);
    }
    const combined = `${item.title || ''} ${item.message || ''} ${item.detail_content || ''}`;
    const codeMatch = combined.match(/#?(TCK-\d{8}-\d+)/i);
    if (codeMatch && codeMatch[1]) return codeMatch[1];
    if (item.ticket_number || item.ticket_id) return String(item.ticket_number || item.ticket_id);
    return null;
  };

  // Helper: Ekstraksi data komprehensif dari notifikasi kasus moderasi Trust & Safety (Desktop)
  

  // Helper: Buka formulir perbaikan / detail item dari notifikasi perbaikan item (Desktop)
  const handleOpenFixItem = async (notif: any) => {
    let targetItemId: number | null = null;
    const actionUrl = notif?.action_url || notif?.actionUrl || '';
    if (actionUrl) {
      try {
        const dummyBase = 'http://localhost';
        const parsed = new URL(actionUrl.startsWith('http') ? actionUrl : `${dummyBase}/${actionUrl.replace(/^\//, '')}`);
        const editVal = parsed.searchParams.get('item') || parsed.searchParams.get('item_id') || parsed.searchParams.get('edit');
        if (editVal) targetItemId = parseInt(editVal, 10);
      } catch {}
    }
    if (!targetItemId && (notif?.item_id || notif?.itemId || notif?.fauna_id || notif?.faunaId)) {
      targetItemId = Number(notif.item_id || notif.itemId || notif.fauna_id || notif.faunaId);
    }
    if (!targetItemId) {
      const modCase = parseModerationCase(notif);
      if (modCase.targetName) {
        const matched = faunas.find(f => (f.name || '').toLowerCase() === modCase.targetName.toLowerCase());
        if (matched) targetItemId = matched.id;
      }
    }

    handleClearSelectedNotification(false);

    setView('admin');
    setAdminTab('items');
    const slug = storeSlug || getStoreSlug();

    if (targetItemId) {
      let resolvedItem = faunas.find(f => f.id === targetItemId) || null;
      if (!resolvedItem) {
        try {
          const res = await apiClient.get<any>(`/products/${targetItemId}`, { slug: slug || '' });
          if (res?.success && res?.data) {
            resolvedItem = res.data;
          }
        } catch (err) {
          console.error('Failed to fetch item for fix view', err);
        }
      }

      if (resolvedItem) {
        setSelectedFauna(resolvedItem);
        setActiveImageIndex(0);
        if ((resolvedItem as any).moderation_status === 'needs_fix') {
          openEditModal(resolvedItem);
          showToast('Membuka formulir perbaikan item untuk diajukan tinjauan ulang.', 'info');
          return;
        }
        setIsDetailActive(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (slug) window.history.pushState({}, '', `/${slug}/admin/items?item=${targetItemId}`);
        return;
      }

      if (slug) window.history.pushState({}, '', `/${slug}/admin/items?item=${targetItemId}`);
      showToast('Item tidak ditemukan pada inventaris aktif. Silakan periksa daftar inventaris.', 'info');
    } else {
      if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
      showToast('Membuka inventaris. Silakan pilih item yang perlu diperbaiki.', 'info');
    }
  };

  // Helper: Buka modal tiket bantuan dengan template banding atau langsung ke ruang obrolan tiket aktif (Desktop)
  const handleOpenAppealTicket = (notif: any) => {
    const modCase = parseModerationCase(notif);
    if (!modCase.isAppealEligible) {
      showToast('Sanksi pemblokiran/penghapusan permanen bersifat final dan tidak menerima pengajuan banding.', 'error');
      return;
    }

    if (isSuspendedAccount) {
      handleClearSelectedNotification(false);
      handleStartOrOpenAppeal();
      return;
    }

    const slug = getStoreSlug();

    // SaaS Best Practice: Jika permohonan banding sudah diajukan dan sedang aktif, langsung arahkan ke ruang obrolan tiket tersebut
    const existingAppeal = tickets.find(t => 
      (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
      t.status !== 'closed' && t.status !== 'resolved'
    );

    if (existingAppeal) {
      setSelectedTicket(existingAppeal);
      fetchTicketDetails(existingAppeal.id);
      handleClearSelectedNotification(false);
      setAdminTab('help');
      setShowCreateTicketModal(false);
      showToast(`Permohonan banding Anda sedang aktif diproses (Tiket #${existingAppeal.id}).`, 'info');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/help?ticket=${existingAppeal.id}`);
      }
      return;
    }

    handleClearSelectedNotification(false);
    setAdminTab('help');
    setShowCreateTicketModal(true);

    const subject = `Banding Kepatuhan Moderasi - #${modCase.reportNumber || 'RPT-MODERASI'}`;
    const targetLabel = modCase.targetType === 'store' ? 'Profil Toko' : 'Item Katalog';
    const draftMessage = `Yth. Tim Kepatuhan & Trust & Safety Catavor,

Saya bermaksud mengajukan permohonan banding resmi dan klarifikasi atas tindakan moderasi yang diberlakukan terhadap:

• Nomor Laporan/Kasus: #${modCase.reportNumber || 'RPT-MODERASI'}
• Entitas Terdampak: ${modCase.targetName || 'Item Terkait'} (${targetLabel})
• Dugaan Pelanggaran: ${modCase.reason}
• Tindakan Moderasi: ${modCase.statusBadge}
• Catatan Peninjau: "${modCase.notes || 'Penonaktifan sementara atas dasar kepatuhan kebijakan'}"

--- ALASAN & FAKTA KLARIFIKASI BANDING ---
[Jelaskan mengapa produk/toko Anda telah sesuai dengan pedoman atau lampirkan perbaikan data yang telah Anda lakukan]

1. Penjelasan legalitas / keaslian / izin edar:
2. Perbaikan deskripsi / foto yang telah dilakukan:
3. Dokumen pendukung terlampir:

Mohon kiranya tim Trust & Safety dapat meninjau kembali kasus ini dan memulihkan visibilitas etalase kami.

Terima kasih atas perhatian dan kerja samanya.`;

    setNewTicketForm({
      subject,
      category: 'compliance',
      priority: 'high',
      message: draftMessage
    });

    if (slug) {
      window.history.pushState({}, '', `/${slug}/admin/help`);
    }
  };

  // Best Practice: Navigasi langsung (Deep-Link) dari notifikasi ke detail chat tiket bantuan (Desktop)
  const handleNavigateToTicketFromNotif = (notifItem: any) => {
    const ticketRef = extractTicketFromNotif(notifItem);
    setAdminTab('help');
    setShowCreateTicketModal(false);
    handleClearSelectedNotification(false);
    const slug = getStoreSlug();

    if (ticketRef) {
      const found = tickets.find(t => String(t.id) === String(ticketRef) || String(t.ticket_number) === String(ticketRef));
      if (found) {
        setSelectedTicket(found);
        fetchTicketDetails(found.id);
      } else {
        fetchTicketDetails(ticketRef);
      }
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/help?ticket=${ticketRef}`);
      }
    } else {
      setSelectedTicket(null);
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/help`);
      }
    }
  };

  // Trigger fetch ketika filter status, kata kunci debounced search, atau halaman paginasi berubah (HANYA saat tab bantuan aktif)
  useEffect(() => {
    if (!token || adminTab !== 'help') return;
    fetchSupportTickets(tickets.length > 0, ticketPage);
  }, [adminTab, token, debouncedTicketSearch, ticketFilter, storeSlug, ticketPage, ticketLimit]);

  // Polling fallback (45 detik saat tab bantuan biasa, 8 detik saat di ruang obrolan banding suspended)
  useEffect(() => {
    const isChatActive = adminTab === 'help' || (isSuspendedAccount && desktopSuspendedView === 'chat');
    if (!token || !isChatActive) return;

    const intervalMs = (isSuspendedAccount && desktopSuspendedView === 'chat') ? 8000 : 45000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (selectedTicket?.id) {
        fetchTicketDetails(selectedTicket.id);
      }
      fetchSupportTickets(true, ticketPage);
    }, intervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && (adminTab === 'help' || (isSuspendedAccount && desktopSuspendedView === 'chat'))) {
        if (selectedTicket?.id) {
          fetchTicketDetails(selectedTicket.id);
        }
        fetchSupportTickets(true, ticketPage);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [adminTab, token, isSuspendedAccount, desktopSuspendedView, selectedTicket?.id, ticketPage, debouncedTicketSearch, ticketFilter, storeSlug]);

  // Upload attachment helper for support files (images, PDFs)
  const handleUploadSupportAttachment = async (files: FileList | null, isReply: boolean = false) => {
    if (!files || files.length === 0) return;
    const currentAttachments = isReply ? ticketReplyAttachments : ticketNewAttachments;
    if (currentAttachments.length + files.length > 5) {
      showToast('Maksimum 5 file lampiran per pengiriman.', 'error');
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const uploaded: TicketAttachment[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) {
          showToast(`File ${file.name} melebihi batas 10MB.`, 'error');
          continue;
        }

        const formData = new FormData();
        formData.append('image', file);
        formData.append('category', 'support');

        const currentSlug = storeSlug || getStoreSlug() || '';
        const res = await fetch(`${API_BASE}/storage/upload?category=support`, {
          method: 'POST',
          headers: {
            ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {})
          },
          body: formData
        });
        const data = await res.json();
        if (res.ok && data.success) {
          const lowerName = (file.name || '').toLowerCase();
          let detectedType = file.type || '';
          if (!detectedType) {
            if (lowerName.endsWith('.pdf')) detectedType = 'application/pdf';
            else if (lowerName.endsWith('.png')) detectedType = 'image/png';
            else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) detectedType = 'image/jpeg';
            else if (lowerName.endsWith('.webp')) detectedType = 'image/webp';
            else if (lowerName.endsWith('.gif')) detectedType = 'image/gif';
            else detectedType = 'application/octet-stream';
          }
          const localBlobUrl = URL.createObjectURL(file);
          uploaded.push({
            file_url: data.file_url || data.url || localBlobUrl,
            storage_key: data.key || data.storage_key || '',
            file_name: file.name,
            file_size: file.size,
            file_type: detectedType,
            blob_url: localBlobUrl
          });
        } else {
          showToast(data.message || `Gagal mengunggah ${file.name}`, 'error');
        }
      }

      if (uploaded.length > 0) {
        if (isReply) {
          setTicketReplyAttachments(prev => [...prev, ...uploaded]);
        } else {
          setTicketNewAttachments(prev => [...prev, ...uploaded]);
        }
        showToast(`${uploaded.length} file berhasil dilampirkan!`);
      }
    } catch (err) {
      console.error("Error uploading attachment:", err);
      showToast('Terjadi kesalahan saat mengunggah berkas lampiran.', 'error');
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  // Data tiket telah disaring dan diurutkan secara server-side
  const filteredTickets = useMemo(() => {
    return tickets;
  }, [tickets]);

  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);

  const fetchTicketsPing = useCallback(async () => {
    // Only ping support tickets if user is logged in, is the store owner, and in admin view
    if (!token || !isStoreOwner || view !== 'admin') return;
    try {
      const slug = storeSlug || getStoreSlug() || '';
      const queryParams = new URLSearchParams();
      if (slug) {
        queryParams.set('store_slug', slug);
      }
      const res = await fetch(`${API_BASE}/support/tickets-ping?${queryParams.toString()}`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const d = await res.json();
        if (d.success && typeof d.unread_count === 'number') {
          setSupportUnreadCount(d.unread_count);
        }
      }
    } catch {}
  }, [token, isStoreOwner, view, storeSlug]);

  desktopFetchTicketsPingRef.current = fetchTicketsPing;

  // Sync tickets ping for lightweight global unread badge on merchant dashboard & menu (Store-Scoped)
  useEffect(() => {
    if (!token || !isStoreOwner || view !== 'admin') return;
    fetchTicketsPing();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchTicketsPing();
    }, 60000);

    return () => clearInterval(interval);
  }, [fetchTicketsPing, token, isStoreOwner, view]);

  const unreadTicketsCount = useMemo(() => {
    const activeSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
    const listCount = tickets.filter(t => {
      if (readTicketIdsRef.current.has(t.id) || readTicketIdsRef.current.has(String(t.id))) return false;
      if (activeSlug && t.store?.slug && t.store.slug.toLowerCase() !== activeSlug) return false;
      return Boolean(t.has_unread || (t.unread_count && t.unread_count > 0));
    }).length;
    return Math.max(listCount, supportUnreadCount);
  }, [tickets, supportUnreadCount, selectedTicket?.id, storeSlug]);

  const currentSuspensionCaseId = useMemo(() => {
    return getSuspensionCaseId(settings, userStores?.find(s => s.slug?.toLowerCase() === (storeSlug || getStoreSlug() || '').toLowerCase()));
  }, [settings, userStores, storeSlug]);

  const isRealHumanAdminMessage = (m: any): boolean => {
    if (!m) return false;
    const senderType = String(m.sender_type || m.sender || '').toLowerCase();
    const senderName = String(m.sender_name || m.sender?.name || '').toLowerCase();
    
    // Abaikan pesan bot, auto-reply, dan notifikasi sistem
    if (senderType === 'system' || senderType === 'bot' || m.is_bot === true) return false;
    if (senderName.includes('bot') || senderName.includes('sistem') || senderName.includes('auto-reply')) return false;

    // Pesan dari real human admin / staff kepatuhan
    return senderType === 'agent' || senderType === 'support' || senderType === 'admin';
  };

  const suspendedAppealInfo = useMemo(() => {
    if (!isSuspendedAccount) return { activeAppeal: null, hasAdminReply: false, unreadCount: 0, caseId: currentSuspensionCaseId };
    const currentStoreSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
    const currentStoreObj = userStores?.find(s => s.slug?.toLowerCase() === currentStoreSlug);
    const currentStoreId = currentStoreObj?.id;

    // 1. Prioritas utama: cari tiket yang secara spesifik mencantumkan ID kasus suspend saat ini
    let appeal = tickets.find(t => {
      const isCurrentStore = (!t.store_id && !currentStoreId) || 
        (currentStoreId && t.store_id === currentStoreId) || 
        (t.store?.slug || '').toLowerCase() === currentStoreSlug;
      if (!isCurrentStore) return false;
      return (t.subject || '').includes(currentSuspensionCaseId);
    });

    // 2. Jika tiket dengan tag ID kasus belum ada, cocokkan tiket kepatuhan aktif yang dibuat pada periode suspend saat ini
    // Jangan cocokkan tiket yang memiliki tag SUSP- lain (karena milik kasus suspend berbeda)
    if (!appeal) {
      appeal = tickets.find(t => {
        const isCurrentStore = (!t.store_id && !currentStoreId) || 
          (currentStoreId && t.store_id === currentStoreId) || 
          (t.store?.slug || '').toLowerCase() === currentStoreSlug;
        if (!isCurrentStore) return false;
        if (t.status === 'closed' || t.status === 'resolved') return false;

        const subj = t.subject || '';
        if (subj.includes('SUSP-') && !subj.includes(currentSuspensionCaseId)) return false;

        const isAppealTicket = t.category === 'catalog_help' || 
          t.category === 'compliance' ||
          subj.toLowerCase().includes('banding') || 
          subj.toLowerCase().includes('pembekuan') || 
          subj.toLowerCase().includes('suspend');
        if (!isAppealTicket) return false;

        if (settings.dormancy_suspended_at) {
          const suspendedTime = new Date(settings.dormancy_suspended_at).getTime();
          const ticketTime = new Date(t.created_at).getTime();
          if (ticketTime < suspendedTime - 2 * 60 * 1000) return false;
        }
        return true;
      });
    }

    if (!appeal) return { activeAppeal: null, hasAdminReply: false, unreadCount: 0, caseId: currentSuspensionCaseId };

    const isMarkedReadInSession = readTicketIdsRef.current.has(appeal.id) || readTicketIdsRef.current.has(String(appeal.id));
    const msgs = appeal.messages || [];
    
    // Status "Ada Tanggapan" hanya VALID jika ada pesan dari real admin manusia, bukan bot/sistem
    const hasAdminReply = msgs.some(m => isRealHumanAdminMessage(m));

    let unreadCount = 0;
    if (!isMarkedReadInSession && !(desktopSuspendedView === 'chat' && selectedTicket?.id === appeal.id)) {
      // Hitung hanya pesan belum dibaca yang berasal dari real admin manusia
      const unreadFromRealAdmin = msgs.filter(m => isRealHumanAdminMessage(m) && !m.read_at).length;
      if (unreadFromRealAdmin > 0) {
        unreadCount = unreadFromRealAdmin;
      } else if (hasAdminReply && typeof appeal.unread_count === 'number' && appeal.unread_count > 0) {
        unreadCount = appeal.unread_count;
      }
    }

    return { activeAppeal: appeal, hasAdminReply, unreadCount, caseId: currentSuspensionCaseId };
  }, [isSuspendedAccount, tickets, userStores, storeSlug, settings.dormancy_suspended_at, supportUnreadCount, currentSuspensionCaseId, desktopSuspendedView, selectedTicket?.id]);

  const [isStartingAppeal, setIsStartingAppeal] = useState(false);

  const handleStartOrOpenAppeal = async () => {
    const { runHandleStartOrOpenAppeal } = await import('./actions/desktopDeferredActions');
    return runHandleStartOrOpenAppeal({
      storeSlug,
      getStoreSlug,
      userStores,
      currentSuspensionCaseId,
      settings,
      suspendedAppealInfo,
      tickets,
      setSelectedTicket,
      fetchTicketDetails,
      setShowCreateTicketModal,
      setDesktopSuspendedView,
      setIsStartingAppeal,
      getAuthHeaders,
      showToast,
      setTickets,
    });
  };

  const [masterCategories, setMasterCategories] = useState<Record<ItemCategoryType, string[]>>(DEFAULT_MASTER_CATEGORIES)
  const [masterCategoryContextTab, setMasterCategoryContextTab] = useState<ItemCategoryType>('physical')
  const [masterClasses, setMasterClasses] = useState<string[]>(['Ikan Hias', 'Mamalia', 'Mamalia Kecil', 'Reptil'])
  const [masterHabitats, setMasterHabitats] = useState<string[]>(['Air Tawar', 'Air Laut', 'Darat'])
  const [masterStatuses, setMasterStatuses] = useState<string[]>(['Tersedia (For Sale)', 'Habis Terjual (Sold Out)', 'Terbatas (Limited)'])
  const [masterShippingCoverages, setMasterShippingCoverages] = useState<string[]>(['Bisa Kirim se-Indonesia', 'Pulau Jawa Saja', 'Ambil Sendiri di Toko (No Shipping)'])

  const [newClassInput, setNewClassInput] = useState('')
  const [newHabitatInput, setNewHabitatInput] = useState('')
  const [newStatusInput, setNewStatusInput] = useState('')
  const [newShippingInput, setNewShippingInput] = useState('')

  const [deleteMasterModalData, setDeleteMasterModalData] = useState<{
    field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage'
    value: string
    replacementOptions: string[]
    selectedReplacement: string
  } | null>(null)

  const [renameMasterModalData, setRenameMasterModalData] = useState<{
    field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage'
    fieldLabel: string
    oldValue: string
    newValue: string
  } | null>(null)

  // Enterprise Archive / Unarchive Confirmation Modal State
  const [archiveConfirmModal, setArchiveConfirmModal] = useState<{
    item: Fauna;
    targetActive: boolean;
  } | null>(null)

  useModalBackHandler({
    isOpen: Boolean(archiveConfirmModal),
    onClose: () => setArchiveConfirmModal(null),
    modalId: 'desktop-archive-confirmation-modal'
  })

  useModalBackHandler({
    isOpen: showCreateTicketModal,
    onClose: () => {
      setShowCreateTicketModal(false);
    },
    modalId: 'desktop-create-ticket-modal'
  })

  useModalBackHandler({
    isOpen: showOfficialContactModal,
    onClose: () => setShowOfficialContactModal(false),
    modalId: 'desktop-official-contact-modal'
  })

  // Enterprise Product Delete Confirmation Modal State
  const [itemToDelete, setItemToDelete] = useState<Fauna | null>(null)
  const [isDeletingItem, setIsDeletingItem] = useState<boolean>(false)

  useModalBackHandler({
    isOpen: Boolean(itemToDelete),
    onClose: () => {
      if (!isDeletingItem) setItemToDelete(null);
    },
    modalId: 'desktop-product-delete-confirmation-modal'
  })

  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginFieldErrors, setLoginFieldErrors] = useState<FieldErrors<'email' | 'password'>>({})
  const [createStoreFieldErrors, setCreateStoreFieldErrors] = useState<FieldErrors<'store_name' | 'store_slug'>>({})
  const [settingsFieldErrors, setSettingsFieldErrors] = useState<FieldErrors<string>>({})
  const [ticketFieldErrors, setTicketFieldErrors] = useState<FieldErrors<'subject' | 'message'>>({})
  const [profileFieldErrors, setProfileFieldErrors] = useState<FieldErrors<'name'>>({})
  const [mfaChallenge, setMfaChallenge] = useState<{ challenge: string; email: string; slug: string } | null>(null)
  const [mfaSetupPending, setMfaSetupPending] = useState<{ setupToken: string; email: string; slug: string } | null>(null)
  const [mfaStepUpAction, setMfaStepUpAction] = useState<{
    email: string;
    execute: (code: string, factorType: MFAChallengeFactor) => Promise<void>;
  } | null>(null)

  // First-time Password Change Form State
  const [firstPasswordForm, setFirstPasswordForm] = useState({
    name: 'Administrator',
    email: 'admin@catavor.com',
    password: '',
    confirm_password: ''
  })
  const [firstPasswordLoading, setFirstPasswordLoading] = useState(false)
  const [firstPasswordError, setFirstPasswordError] = useState<string | null>(null)
  const [firstPasswordFieldErrors, setFirstPasswordFieldErrors] = useState<FieldErrors<'name' | 'email' | 'password' | 'confirm_password'>>({})

  // CRUD Form State
  const [crudMode, setCrudMode] = useState<'create' | 'edit'>(() => {
    if (typeof window === 'undefined') return 'create';
    const p = window.location.pathname.toLowerCase();
    const q = new URLSearchParams(window.location.search);
    if (p.includes('/admin/items/edit') || Boolean(q.get('edit')) || (q.get('action') === 'edit' && Boolean(q.get('id')))) {
      return 'edit';
    }
    return 'create';
  });

  const [editId, setEditId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = window.location.pathname.toLowerCase();
    const q = new URLSearchParams(window.location.search);
    const qEdit = q.get('edit') || q.get('id');
    if (qEdit) {
      const parsed = parseInt(qEdit, 10);
      if (!isNaN(parsed)) return parsed;
    }
    const parts = p.split('/').filter(Boolean);
    const editIdx = parts.indexOf('edit');
    if (editIdx !== -1 && parts.length > editIdx + 1) {
      const lastPart = parts[parts.length - 1];
      const parsed = parseInt(lastPart, 10);
      if (!isNaN(parsed)) return parsed;
    }
    return null;
  });

  const [crudForm, setCrudForm] = useState(() => {
    let initialType: ItemCategoryType = 'physical';
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
      if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(qType)) {
        initialType = qType as ItemCategoryType;
      } else {
        const parts = p.split('/').filter(Boolean);
        const createIdx = parts.indexOf('create');
        if (createIdx !== -1 && parts[createIdx + 1]) {
          const typeCandidate = parts[createIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(typeCandidate)) {
            initialType = typeCandidate as ItemCategoryType;
          }
        }
        const editIdx = parts.indexOf('edit');
        if (editIdx !== -1 && parts[editIdx + 1]) {
          const typeCandidate = parts[editIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(typeCandidate)) {
            initialType = typeCandidate as ItemCategoryType;
          }
        }
      }
    }
    return getInitialCrudForm(initialType);
  });

  // Scoped Multi-Type Draft Buffer: preserves canonical item inputs & isolates per-type attributes across switches
  const typeDraftsRef = useRef<MultiTypeDraftBuffer>(createInitialTypeDrafts('physical'));

  // Multi-image management states (Deferred Upload Architecture)
  const [crudImages, setCrudImages] = useState<string[]>([''])
  const [crudImageFiles, setCrudImageFiles] = useState<(File | null)[]>([null])
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null)
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0)
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)
  const [isBatchUploading, setIsBatchUploading] = useState<boolean>(false)
  const [isModalShaking, setIsModalShaking] = useState<boolean>(false)
  const [isFreePrice, setIsFreePrice] = useState<boolean>(false)
  const lastPaidPriceRef = useRef<number>(0)
  const [crudFieldErrors, setCrudFieldErrors] = useState<Record<string, string>>({})

  const clearCrudFieldError = useCallback((key: string) => {
    setCrudFieldErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // Form dirty check: protects user input from accidental dismissal or automatic route resets
  const isFormDirty = useCallback((): boolean => {
    if (!crudForm) return false;
    if (crudForm.name && crudForm.name.trim() !== '') return true;
    if (isFreePrice) return true;
    if (crudForm.price && Number(crudForm.price) > 0) return true;
    if (crudForm.description && crudForm.description.trim() !== '') return true;
    if (crudImages && crudImages.some(img => img && img.trim() !== '')) return true;
    if (crudImageFiles && crudImageFiles.some(f => f !== null)) return true;
    if (crudForm.video_url && crudForm.video_url.trim() !== '') return true;
    if (crudForm.scientific_name && crudForm.scientific_name.trim() !== '') return true;
    return false;
  }, [crudForm, crudImages, crudImageFiles, isFreePrice]);

  // Industry-Standard Static Backdrop Click Guard: Resists accidental outside clicks when form is dirty
  const handleOverlayClick = () => {
    if (!isFormDirty()) {
      setShowCrudModal(false);
      resetCrudState('physical');
      const slug = storeSlug || getStoreSlug() || '';
      if (slug) {
        const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
        window.history.replaceState({}, '', cleanUrl);
      }
      return;
    }
    // Prevent accidental close: trigger visual resistance cue (shake animation) + alert
    setIsModalShaking(true);
    setTimeout(() => setIsModalShaking(false), 500);
    showToast('Form memiliki perubahan yang belum disimpan. Klik "Batal" atau tombol ✕ jika ingin keluar.', 'info');
  };

  // Discard Confirmation Modal State for Desktop
  const [showDiscardConfirmModal, setShowDiscardConfirmModal] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: showDiscardConfirmModal,
    onClose: () => setShowDiscardConfirmModal(false),
    modalId: 'desktop-discard-confirmation'
  });

  useModalBackHandler({
    isOpen: showCreateStoreModal,
    onClose: () => setShowCreateStoreModal(false),
    modalId: 'desktop-create-store-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(deleteMasterModalData),
    onClose: () => setDeleteMasterModalData(null),
    modalId: 'desktop-delete-master-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(renameMasterModalData),
    onClose: () => setRenameMasterModalData(null),
    modalId: 'desktop-rename-master-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(docPreview?.isOpen),
    onClose: () => setDocPreview(null),
    modalId: 'desktop-doc-preview-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(externalUrlWarning),
    onClose: () => setExternalUrlWarning(null),
    modalId: 'desktop-external-url-warning'
  });

  useModalBackHandler({
    isOpen: Boolean(mfaStepUpAction),
    onClose: () => setMfaStepUpAction(null),
    modalId: 'desktop-mfa-step-up-modal'
  });

  useModalBackHandler({
    isOpen: showPurchaseOptions,
    onClose: () => {
      setShowPurchaseOptions(false);
      setShowMarketplacesSubMenu(false);
    },
    modalId: 'desktop-purchase-options-modal'
  });

  useModalBackHandler({
    isOpen: showRekberExplainerModal,
    onClose: () => setShowRekberExplainerModal(false),
    modalId: 'desktop-rekber-explainer-modal'
  });

  useModalBackHandler({
    isOpen: showQRModal,
    onClose: () => setShowQRModal(false),
    modalId: 'desktop-qr-code-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(attachmentLightbox?.isOpen),
    onClose: closeAttachmentLightbox,
    modalId: 'desktop-attachment-lightbox'
  });

  useModalBackHandler({
    isOpen: showCrudModal,
    onClose: () => {
      if (isFormDirty()) {
        setShowDiscardConfirmModal(true);
      } else {
        setShowCrudModal(false);
        resetCrudState('physical');
        const slug = storeSlug || getStoreSlug() || '';
        if (slug) {
          const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
          window.history.replaceState({}, '', cleanUrl);
        }
      }
    },
    modalId: 'desktop-crud-modal'
  });

  // Safe Explicit Modal Close Handler with confirmation guard
  const handleCloseModal = () => {
    if (isFormDirty()) {
      setShowDiscardConfirmModal(true);
      return;
    }
    setShowCrudModal(false);
    resetCrudState('physical');
    const slug = storeSlug || getStoreSlug() || '';
    if (slug) {
      const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
      window.history.replaceState({}, '', cleanUrl);
    }
  };

  const handleDesktopConfirmSaveAndExit = () => {
    setShowDiscardConfirmModal(false);
    handleFaunaSubmit({ preventDefault: () => {} } as React.FormEvent);
  };

  const handleConfirmDiscardAndExit = () => {
    setShowDiscardConfirmModal(false);
    setShowCrudModal(false);
    resetCrudState('physical');
    showToast('Perubahan dibatalkan.', 'info');
    const slug = storeSlug || getStoreSlug() || '';
    if (slug) {
      const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
      window.history.replaceState({}, '', cleanUrl);
    }
  };

  const resetCrudState = (type: ItemCategoryType = 'physical') => {
    if (crudImages && Array.isArray(crudImages)) {
      crudImages.forEach(img => {
        if (img && img.startsWith('blob:')) {
          try { URL.revokeObjectURL(img); } catch (_) {}
        }
      });
    }
    const initialForm = getInitialCrudForm(type);
    typeDraftsRef.current = createInitialTypeDrafts(
      type,
      initialForm.class,
      initialForm.attributes,
      initialForm.shipping_coverage,
      initialForm.conservation_status
    );
    setCrudForm(initialForm);
    setCrudImages(['']);
    setCrudImageFiles([null]);
    setUploadProgressText(null);
    setCustomClass('');
    setShowCustomClassInput(false);
    setCustomHabitat('');
    setShowCustomHabitatInput(false);
    setCustomConservationStatus('');
    setShowCustomConservationStatusInput(false);
    setCustomShippingCoverage('');
    setShowCustomShippingCoverageInput(false);
    setCrudError(null);
    setEditId(null);
    setCrudMode('create');
    setIsFreePrice(false);
    lastPaidPriceRef.current = 0;
    setCrudFieldErrors({});
    setEditingModerationMeta(null);
  };

  const [editingModerationMeta, setEditingModerationMeta] = useState<{ status: string; reason: string } | null>(null)

  // Dynamic Master dropdown custom inputs
  const [customClass, setCustomClass] = useState<string>('')
  const [showCustomClassInput, setShowCustomClassInput] = useState<boolean>(false)
  const [customHabitat, setCustomHabitat] = useState<string>('')
  const [showCustomHabitatInput, setShowCustomHabitatInput] = useState<boolean>(false)
  const [customConservationStatus, setCustomConservationStatus] = useState<string>('')
  const [showCustomConservationStatusInput, setShowCustomConservationStatusInput] = useState<boolean>(false)
  const [customShippingCoverage, setCustomShippingCoverage] = useState<string>('')
  const [showCustomShippingCoverageInput, setShowCustomShippingCoverageInput] = useState<boolean>(false)

  // Lightbox Galeri Interaktif
  const [showLightbox, setShowLightbox] = useState<boolean>(false)
  const [lightboxIndex, setLightboxIndex] = useState<number>(0)

  useModalBackHandler({
    isOpen: showLightbox,
    onClose: () => setShowLightbox(false),
    modalId: 'desktop-product-lightbox'
  });

  // Settings Form State
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(() => ({
    slug: (settings as any)?.slug || storeSlug || '',
    whatsapp_number: '',
    store_slogan: '',
    promo_banner: '',
    about_title: '',
    about_slogan: '',
    about_description: '',
    about_cards: '',
    about_location: '',
    about_hours: '',
    about_disclaimer: '',
    store_title: '',
    store_logo_url: '',
    store_theme: (settings as any)?.store_theme || 'navy',
    default_is_comments_enabled: '1',
    default_require_comment_approval: '0',
    default_require_comment_email: '0',
    default_verify_comment_email_domain: '0'
  }))
  const [settingsLoading, setSettingsLoading] = useState<boolean>(false)
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null)
  const [settingsSubTab, setSettingsSubTabState] = useState<'general' | 'contact' | 'about' | 'theme' | 'domain'>('general')

  // Live Slug Settings State & Verification
  const [settingsSlug, setSettingsSlug] = useState<string>(() => ((settings as any)?.slug || storeSlug || '').toLowerCase());
  const [slugCheckStatus, setSlugCheckStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'current'>('idle');
  const [slugCheckMessage, setSlugCheckMessage] = useState<string>('');
  const [showSlugConfirmModal, setShowSlugConfirmModal] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: showSlugConfirmModal,
    onClose: () => setShowSlugConfirmModal(false),
    modalId: 'slug-confirm-desktop'
  });

  // Keep settingsSlug in sync when settings or storeSlug updates
  useEffect(() => {
    const effective = ((settings as any)?.slug || storeSlug || '').toLowerCase();
    if (effective && (!settingsSlug || slugCheckStatus === 'current')) {
      setSettingsSlug(effective);
    }
  }, [(settings as any)?.slug, storeSlug]);

  // Debounced live check for slug availability
  useEffect(() => {
    const currentNormalized = ((settings as any)?.slug || storeSlug || '').toLowerCase();
    const clean = settingsSlug.trim().toLowerCase();

    if (!clean || clean === currentNormalized) {
      setSlugCheckStatus('current');
      setSlugCheckMessage('Tautan saat ini');
      return;
    }

    if (clean.length < 3) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Minimal 3 karakter.');
      return;
    }

    if (!/^[a-z0-9-]+$/.test(clean)) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Hanya huruf kecil, angka, dan tanda hubung (-).');
      return;
    }

    if (clean.startsWith('-') || clean.endsWith('-')) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Tidak boleh diawali atau diakhiri tanda hubung.');
      return;
    }

    setSlugCheckStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/check-slug/${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (data.available) {
          setSlugCheckStatus('available');
          setSlugCheckMessage('Tautan tersedia!');
        } else {
          setSlugCheckStatus('taken');
          setSlugCheckMessage(data.message || 'Tautan sudah digunakan oleh katalog lain.');
        }
      } catch {
        setSlugCheckStatus('idle');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [settingsSlug, storeSlug, (settings as any)?.slug]);

  const setSettingsSubTab = (sub: 'general' | 'contact' | 'about' | 'theme' | 'domain') => {
    setSettingsSubTabState(sub);
    try { sessionStorage.setItem('catavor_last_settings_subtab', sub); } catch (e) {}
  };

  const [customDomainInput, setCustomDomainInput] = useState<string>('');
  const [customDomainLoading, setCustomDomainLoading] = useState<boolean>(false);

  useEffect(() => {
    if (storeQuota?.custom_domain) {
      setCustomDomainInput(storeQuota.custom_domain);
    }
  }, [storeQuota?.custom_domain]);

  const handleCustomDomainSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomDomainLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/subscription/custom-domain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ custom_domain: customDomainInput })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menyimpan custom domain');
      }
      showToast(data.message || 'Pengaturan custom domain berhasil disimpan!', 'success');
      fetchMyQuota();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan custom domain', 'error');
    } finally {
      setCustomDomainLoading(false);
    }
  };

  // First-time User Onboarding Notification for "Halaman Tentang Kami"
  const [dismissedAboutOnboarding, setDismissedAboutOnboarding] = useState<boolean>(() => {
    try {
      const slug = getStoreSlug() || 'default';
      return localStorage.getItem(`catavor_about_onboarding_dismissed_${slug}`) === 'true';
    } catch (e) {
      return false;
    }
  });

  const showAboutOnboarding = useMemo(() => {
    if (dismissedAboutOnboarding) return false;
    const loc = settingsForm.about_location || (settings as any)?.about_location || '';
    const desc = settingsForm.about_description || (settings as any)?.about_description || '';
    return !loc || !desc;
  }, [dismissedAboutOnboarding, settingsForm, settings]);

  const dismissAboutOnboarding = () => {
    setDismissedAboutOnboarding(true);
    try {
      const slug = getStoreSlug() || 'default';
      localStorage.setItem(`catavor_about_onboarding_dismissed_${slug}`, 'true');
    } catch (e) {}
  };

  // Admin Profile SubTab & State
  const [profileSubTab, setProfileSubTab] = useState<'info' | 'security' | 'logs' | 'danger'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = (urlParams.get('tab') || '').toLowerCase();
      const sub = (urlParams.get('sub') || '').toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (
        ['audit_logs', 'audit', 'logs', 'riwayat'].includes(tab) ||
        ['audit_logs', 'audit', 'logs', 'audit-logs'].includes(sub) ||
        path.includes('/admin/audit-logs') ||
        path.includes('/admin/audit_logs') ||
        path.endsWith('/admin/logs') ||
        path.includes('/admin/riwayat-log') ||
        path.includes('/admin/riwayat-aktivitas') ||
        path.includes('/admin/activity-logs') ||
        path.includes('/admin/profile/audit-logs') ||
        path.includes('/admin/profile/logs')
      ) {
        return 'logs';
      }
      if (
        ['security', 'keamanan', 'devices', 'sesi'].includes(sub) ||
        path.includes('/admin/security') ||
        path.includes('/admin/profile/security') ||
        path.includes('/admin/profile/devices')
      ) {
        return 'security';
      }
      if (
        ['danger', 'bahaya'].includes(sub) ||
        path.includes('/admin/danger') ||
        path.includes('/admin/profile/danger')
      ) {
        return 'danger';
      }
    }
    return 'info';
  });

  const isDesktopAuditLogsVisible = Boolean(
    token &&
    view === 'admin' &&
    !isSuspendedAccount &&
    !isPlatformAdminPathname() &&
    storeSlug &&
    !isReservedStoreSlug(storeSlug) &&
    (adminTab === 'audit_logs' || (adminTab === 'profile' && profileSubTab === 'logs'))
  );
  const prevDesktopAuditLogsKeyRef = useRef<string>('');

  useEffect(() => {
    if (!isDesktopAuditLogsVisible) {
      prevDesktopAuditLogsKeyRef.current = '';
      return;
    }
    const activeKey = `${storeSlug || ''}:${token || ''}`;
    if (prevDesktopAuditLogsKeyRef.current !== activeKey) {
      prevDesktopAuditLogsKeyRef.current = activeKey;
      fetchActivityLogs(1, false, activityCategory, activitySearch, activityLimit);
    }
  }, [isDesktopAuditLogsVisible, storeSlug, token, activityCategory, activitySearch, activityLimit, fetchActivityLogs]);

  const [profileForm, setProfileForm] = useState({
    name: adminUser?.name || 'Administrator',
    email: adminUser?.email || 'admin@catavor.com',
    password: ''
  })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)

  useEffect(() => {
    if (adminUser?.name) {
      setProfileForm(prev => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email || prev.email
      }));
    }
  }, [adminUser?.name, adminUser?.email]);

  const [crudLoading, setCrudLoading] = useState<boolean>(false)
  const [crudError, setCrudError] = useState<string | null>(null)
  const [inlineStoreWaNumber, setInlineStoreWaNumber] = useState<string>('')
  const [inlineStoreWaError, setInlineStoreWaError] = useState<string | null>(null)
  const inlineStoreWaInputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    setInlineStoreWaError(null)
    if (!showCrudModal) {
      setInlineStoreWaNumber('')
    }
  }, [showCrudModal, editId, crudMode])

  // Multi-Tenant Store Theme Syncing Engine (Strictly scoped to Unique Store Routes)
  useEffect(() => {
    const currentActiveSlug = storeSlug || getStoreSlug() || adminUser?.store_slug;
    if (currentActiveSlug) {
      const activeTheme = (settings as any)?.store_theme || (settingsForm as any)?.store_theme || adminUser?.store_theme || 'navy';
      document.documentElement.setAttribute('data-theme', activeTheme);
      document.body.setAttribute('data-theme', activeTheme);
    } else {
      document.documentElement.setAttribute('data-theme', 'navy');
      document.body.setAttribute('data-theme', 'navy');
    }
  }, [storeSlug, (settings as any)?.store_theme, (settingsForm as any)?.store_theme, adminUser?.store_theme]);

  // Detect & parse URL path on mount (Desktop)
  useEffect(() => {
    const path = window.location.pathname.toLowerCase();

    // Canonical redirect: /catavor or /catavor/ always routes cleanly to platform landing page (/)
    if (path === '/catavor' || path === '/catavor/') {
      window.history.replaceState({}, '', '/');
      setStoreSlug(null);
      setPortalTab('home');
      return;
    }

    if (path === '/checkout' || path.startsWith('/checkout/') || path.startsWith('/checkout?')) {
      const savedToken = token || getClientSessionMarker();
      const urlParams = new URLSearchParams(window.location.search);
      const urlPlan = urlParams.get('plan');
      const urlBilling = urlParams.get('billing');

      if (savedToken && !isTokenExpired(savedToken)) {
        clearRegistrationDrafts();
        const savedUserStr = localStorage.getItem('catavor_user');
        let u: any = adminUser;
        if (!u && savedUserStr) {
          try { u = JSON.parse(savedUserStr); } catch {}
        }
        const planQuery = (urlPlan === 'pro_starter' || urlPlan === 'pro_business') ? `?plan=${urlPlan}` : '';
        const dest = resolveAuthenticatedRedirect(u, storeSlug);
        const pathOnly = dest.split('?')[0];
        if (pathOnly === '/admin' && isPlatformAdmin(u)) {
          setView('admin');
          setStoreSlug(null);
          setPortalTab('home');
          window.history.replaceState({}, '', dest);
          return;
        } else if (pathOnly !== '/catalogs' && pathOnly !== '/admin' && pathOnly !== '/') {
          const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
          setStoreSlug(targetSlug);
          setView('admin');
          setAdminTab('subscription');
          setPortalTab('home');
          window.history.replaceState({}, '', `/${targetSlug}/admin/subscription${planQuery}`);
          loadData(targetSlug);
          return;
        } else {
          window.history.replaceState({}, '', dest);
          if (dest.includes('/catalogs')) {
            setShowStoreSwitcherModal(true);
          }
          return;
        }
      }

      // Show onboarding gate on /checkout cleanly without overwriting URL when Step 1 & 2 draft is missing
      setStoreSlug(null);
      setPortalTab('checkout');
      setRegisterStep(3);
      if (['free', 'pro_starter', 'pro_business', 'pro'].includes(urlPlan || '')) {
        setRegisterPlan(urlPlan === 'pro' ? 'pro_starter' : (urlPlan as any));
      }
      if (urlBilling === 'annual' || urlBilling === 'monthly') {
        setRegisterBillingCycle(urlBilling as any);
      }
      return;
    }

    if (path === '/register' || path.startsWith('/register/') || path.startsWith('/register?')) {
      const savedToken = token || getClientSessionMarker();
      if (savedToken && !isTokenExpired(savedToken)) {
        clearRegistrationDrafts();
        const urlParams = new URLSearchParams(window.location.search);
        const urlPlan = urlParams.get('plan');
        const planQuery = (urlPlan === 'pro_starter' || urlPlan === 'pro_business') ? `?plan=${urlPlan}` : '';
        const savedUserStr = localStorage.getItem('catavor_user');
        let u: any = adminUser;
        if (!u && savedUserStr) {
          try { u = JSON.parse(savedUserStr); } catch {}
        }
        const dest = resolveAuthenticatedRedirect(u, storeSlug);
        const pathOnly = dest.split('?')[0];
        if (pathOnly === '/admin' && isPlatformAdmin(u)) {
          setView('admin');
          setStoreSlug(null);
          setPortalTab('home');
          window.history.replaceState({}, '', dest);
          return;
        } else if (pathOnly !== '/catalogs' && pathOnly !== '/admin' && pathOnly !== '/') {
          const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
          setStoreSlug(targetSlug);
          setView('admin');
          if (urlPlan && (urlPlan === 'pro_starter' || urlPlan === 'pro_business')) {
            setAdminTab('subscription');
            window.history.replaceState({}, '', `/${targetSlug}/admin/subscription${planQuery}`);
          } else {
            setAdminTab('items');
            window.history.replaceState({}, '', `/${targetSlug}/admin`);
          }
          setPortalTab('home');
          loadData(targetSlug);
          return;
        } else {
          window.history.replaceState({}, '', dest);
          if (dest.includes('/catalogs')) {
            setShowStoreSwitcherModal(true);
          }
          return;
        }
      }
    }

    if (isCatalogChooserRoute(path)) {
      const savedToken = token || getClientSessionMarker();
      if (!savedToken || isTokenExpired(savedToken)) {
        setShowStoreSwitcherModal(false);
        setStoreChooserComplianceAlert(null);
        setStoreSlug(null);
        setPortalTab('login');
        try {
          sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: '/catalogs' }));
        } catch {}
        window.history.replaceState({ tab: 'login' }, '', '/login');
        return;
      }

      let parsedStores: any[] = [];
      try {
        const raw = localStorage.getItem('catavor_stores');
        if (raw) parsedStores = JSON.parse(raw);
      } catch {}
      if (!parsedStores.length && Array.isArray((adminUser as any)?.stores)) {
        parsedStores = (adminUser as any).stores;
      }
      parsedStores = parsedStores.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);

      if (parsedStores.length === 1 && parsedStores[0]?.slug) {
        const singleSlug = parsedStores[0].slug;
        try {
          sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
          localStorage.setItem('catavor_active_slug', singleSlug);
        } catch {}
        setShowStoreSwitcherModal(false);
        setIsFirstTimeLogin(false);
        setStoreSlug(singleSlug);
        setView('admin');
        setAdminTab('items');
        window.history.replaceState({}, '', `/${singleSlug}/admin`);
        loadData(singleSlug);
        return;
      }

      const hasSavedActive = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
      setStoreSlug(null);
      setIsFirstTimeLogin(!hasSavedActive);
      setShowStoreSwitcherModal(true);
      fetchMyStores();
      const resolvedTheme = (() => {
        if (!hasSavedActive) return 'navy';
        const activeSlug = resolveActiveStoreSlug();
        return userStores.find(s => s.slug?.toLowerCase() === activeSlug?.toLowerCase())?.store_theme || 'navy';
      })();
      document.documentElement.setAttribute('data-theme', resolvedTheme);
      document.body.setAttribute('data-theme', resolvedTheme);
      return;
    }

    const isPlatformAdminPath = !isCatalogChooserRoute(path) && (path === '/admin' || (path.startsWith('/admin/') && !isCatalogChooserRoute(path)) || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/'));

    if (isPlatformAdminPath) {
      if (token && isPlatformAdmin(adminUser)) {
        setView('admin');
        setStoreSlug(null);
        return;
      }
      if (token && adminUser && !isPlatformAdmin(adminUser)) {
        if (path === '/admin' || path.startsWith('/admin/')) {
          const dest = resolveAuthenticatedRedirect(adminUser, storeSlug);
          const pathOnly = dest.split('?')[0];
          if (pathOnly !== '/admin') {
            if (pathOnly === '/catalogs') {
              let userStoresList: any[] = [];
              try {
                const s = localStorage.getItem('catavor_stores');
                if (s) userStoresList = JSON.parse(s);
              } catch {}
              if (!userStoresList.length && Array.isArray((adminUser as any)?.stores)) {
                userStoresList = (adminUser as any).stores;
              }
              if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                const targetSlug = userStoresList[0].slug;
                setStoreSlug(targetSlug);
                setView('admin');
                setAdminTab('items');
                window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
                loadData(targetSlug);
                return;
              }
              setStoreSlug(null);
              setShowStoreSwitcherModal(true);
              window.history.replaceState({}, '', dest);
              return;
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              setStoreSlug(targetSlug);
              setView('admin');
              setAdminTab('items');
              window.history.replaceState({}, '', dest);
              loadData(targetSlug);
              return;
            }
          } else {
            const fallbackSlug = (adminUser as any)?.store_slug || (adminUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
            if (fallbackSlug) {
              setStoreSlug(fallbackSlug);
              setView('admin');
              setAdminTab('items');
              window.history.replaceState({}, '', appendViewParam(`/${fallbackSlug}/admin`));
              loadData(fallbackSlug);
              return;
            } else {
              setStoreSlug(null);
              setShowStoreSwitcherModal(true);
              window.history.replaceState({}, '', appendViewParam('/catalogs'));
              return;
            }
          }
        }
      }
    }

    const isLoginRoute = path === '/login' || (path.split('/').filter(Boolean).length === 2 && path.endsWith('/login') && !isReservedStoreSlug(path.split('/').filter(Boolean)[0]));
    if (isLoginRoute) {
      const savedToken = token || getClientSessionMarker();
      if (savedToken && !isTokenExpired(savedToken)) {
        const savedUserStr = localStorage.getItem('catavor_user');
        let u: any = adminUser;
        if (!u && savedUserStr) {
          try { u = JSON.parse(savedUserStr); } catch {}
        }
        const requestedSlug = path !== '/login' ? path.split('/').filter(Boolean)[0] : null;
        const redirectUrl = resolveAuthenticatedRedirect(u, requestedSlug);
        const pathOnly = redirectUrl.split('?')[0];
        if (pathOnly === '/admin') {
          if (isPlatformAdmin(u)) {
            setView('admin');
            setStoreSlug(null);
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
            return;
          } else {
            const fallbackSlug = (u as any)?.store_slug || (u as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
            if (fallbackSlug) {
              const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
              setStoreSlug(fallbackSlug);
              setView('admin');
              setAdminTab('items');
              setPortalTab('home');
              window.history.replaceState({}, '', targetUrl);
              loadData(fallbackSlug);
              return;
            } else {
              setStoreSlug(null);
              setShowStoreSwitcherModal(true);
              setPortalTab('home');
              window.history.replaceState({}, '', appendViewParam('/catalogs'));
              return;
            }
          }
        } else if (pathOnly === '/catalogs') {
          let userStoresList: any[] = [];
          try {
            const s = localStorage.getItem('catavor_stores');
            if (s) userStoresList = JSON.parse(s);
          } catch {}
          if (!userStoresList.length && Array.isArray(u?.stores)) {
            userStoresList = u.stores;
          }
          if (userStoresList.length === 1 && userStoresList[0]?.slug) {
            const targetSlug = userStoresList[0].slug;
            const targetUrl = appendViewParam(`/${targetSlug}/admin`);
            setStoreSlug(targetSlug);
            setView('admin');
            setAdminTab('items');
            setPortalTab('home');
            window.history.replaceState({}, '', targetUrl);
            loadData(targetSlug);
            return;
          }
          setStoreSlug(null);
          setShowStoreSwitcherModal(true);
          setPortalTab('home');
          window.history.replaceState({}, '', redirectUrl);
          return;
        } else {
          const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
          setStoreSlug(targetSlug);
          setView('admin');
          setAdminTab('items');
          setPortalTab('home');
          window.history.replaceState({}, '', redirectUrl);
          loadData(targetSlug);
          return;
        }
      }
    }

    const urlParams = new URLSearchParams(window.location.search);
    const hasTicketParam = Boolean(urlParams.get('ticket'));
    const isSupportTab = ['support', 'help', 'bantuan'].includes((urlParams.get('tab') || '').toLowerCase());

    let slug = getStoreSlug();
    if (!slug && (path.includes('/admin') || hasTicketParam || isSupportTab) && !isCatalogChooserRoute(path)) {
      const activeSaved = resolveActiveStoreSlug();
      if (activeSaved && !isReservedStoreSlug(activeSaved)) {
        slug = activeSaved;
      }
      const savedUserStr = localStorage.getItem('catavor_user');
      if (savedUserStr) {
        try {
          const u = JSON.parse(savedUserStr);
          if (isPlatformAdmin(u) && (hasTicketParam || isSupportTab)) {
            setView('admin');
            setStoreSlug(null);
            if (path === '/' || path === '') {
              window.history.replaceState({}, '', `/admin?${urlParams.toString()}`);
            }
            return;
          } else if (u.store_slug && !isReservedStoreSlug(u.store_slug) && !slug) {
            slug = u.store_slug;
            if ((path === '/' || path === '') && !isCatalogChooserRoute(path)) {
              const queryStr = urlParams.toString() ? `?${urlParams.toString()}` : '';
              window.history.replaceState({}, '', `/${slug}/admin${queryStr}`);
            }
          }
        } catch {}
      }
    }

    const savedToken = token || getClientSessionMarker();
    const savedUserStr = localStorage.getItem('catavor_user');
    const savedStoresRaw = localStorage.getItem('catavor_stores');
    let parsedStores: any[] = [];
    try {
      parsedStores = savedStoresRaw ? JSON.parse(savedStoresRaw) : [];
    } catch {}

    let isSuper = false;
    if (savedUserStr) {
      try {
        const u = JSON.parse(savedUserStr);
        if (isPlatformAdmin(u)) isSuper = true;
      } catch {}
    }

    // Access Guard for /{slug}/admin: Prevent accessing without prior catalog profile selection
    if (path.includes('/admin') && !isPlatformAdminPath) {
      if (!savedToken) {
        setPortalTab('login');
        try {
          sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: window.location.pathname + window.location.search }));
        } catch {}
        window.history.replaceState({ tab: 'login' }, '', '/login');
        return;
      }

      if (!isSuper) {
        if (parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch {}
          if (slug && slug.toLowerCase() !== singleSlug.toLowerCase()) {
            window.history.replaceState({}, '', `/${singleSlug}/admin`);
            slug = singleSlug;
          }
        } else if (parsedStores.length > 1) {
          const selectedSlug = sessionStorage.getItem('catavor_active_slug_selected');
          const activeSlug = localStorage.getItem('catavor_active_slug');
          const isMatch = Boolean(slug && parsedStores.some(s => s.slug.toLowerCase() === slug!.toLowerCase()));
          // Terima akses bila slug di URL valid & memang milik user. sessionStorage
          // ('selected') hanya penanda opsional — KOSONG setelah refresh/tab baru
          // dan TIDAK boleh memaksa redirect ke chooser (fix: refresh multi-store).
          const activeIsMatch = Boolean(activeSlug && parsedStores.some(s => s.slug.toLowerCase() === activeSlug!.toLowerCase()));

          if (!isMatch && !activeIsMatch) {
            // Benar-benar tidak ada slug valid -> block & arahkan ke chooser.
            setStoreSlug(null);
            setIsFirstTimeLogin(true);
            setShowStoreSwitcherModal(true);
            fetchMyStores();
            document.documentElement.setAttribute('data-theme', 'navy');
            document.body.setAttribute('data-theme', 'navy');
            window.history.replaceState({}, '', '/catalogs');
            showToast('Silakan pilih profil katalog yang ingin Anda kelola.', 'info');
            return;
          }

          // Slug valid: selaraskan penanda sesi agar konsisten (tanpa redirect).
          const resolvedSlug = isMatch ? slug! : activeSlug!;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', resolvedSlug);
            localStorage.setItem('catavor_active_slug', resolvedSlug);
          } catch {}
          if (!isMatch) {
            window.history.replaceState({}, '', `/${resolvedSlug}/admin`);
            slug = resolvedSlug;
          } else if (selectedSlug && selectedSlug.toLowerCase() !== slug!.toLowerCase()) {
            window.history.replaceState({}, '', `/${slug}/admin`);
          }
        }
      }
    }

    setStoreSlug(slug);

    if (slug) {
      setShowStoreSwitcherModal(false);
      setIsFirstTimeLogin(false);
      const path = window.location.pathname.toLowerCase();
      const parts = path.split('/').filter(Boolean);
      const urlParams = new URLSearchParams(window.location.search);

      if (parts.length >= 2 || path.includes('/admin') || Boolean(getCustomDomainMeta().slug)) {
        const cleanSlugLower = slug.toLowerCase();
        const isPrefixedSlug = parts.length >= 2 && parts[0] === cleanSlugLower;
        const parsedPub = parsePublicStoreSubroute(path, slug);
        const sub = (isPrefixedSlug ? parts[1] : parsedPub.sub) || (path.includes('/admin') ? 'admin' : '');
        const subArg = isPrefixedSlug ? parts[2] : parsedPub.subSub;
        if (sub === 'admin') {
          setView('admin');
          const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
          const isSupportQuery = ['support', 'help', 'bantuan', 'tickets', 'chat'].includes(rawTabParam) || Boolean(urlParams.get('ticket'));
          const isSubQuery = ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing'].includes(rawTabParam) || urlParams.get('view') === 'orders' || Boolean(urlParams.get('order')) || Boolean(urlParams.get('proof'));
          const pageSub = parts[2] || urlParams.get('sub') || (isSupportQuery ? 'help' : null) || (isSubQuery ? 'subscription' : null) || urlParams.get('tab');
          const subSub = parts[3];
          const paramId = parts[4];

          if (pageSub === 'items') {
            setAdminTab('items');
            if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
              const prodType = parts[4] || 'physical';
              if (!showCrudModal) {
                if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(prodType)) {
                  resetCrudState(prodType as any);
                }
                setCrudMode('create');
                setShowCrudModal(true);
              }
            } else if (subSub === 'edit' && paramId) {
              let actualId = paramId;
              let prodType = 'physical';
              if (parts.length >= 6) {
                prodType = parts[4];
                actualId = parts[5];
              } else if (parts.length >= 5) {
                actualId = parts[4];
              }
              setCrudForm(prev => ({ ...prev, product_type: (prodType as any) || 'physical' }));
              setCrudMode('edit');
              setEditId(parseInt(actualId, 10));
              setShowCrudModal(true);
            }
          } else if (pageSub === 'categories' || pageSub === 'kategori' || pageSub === 'master') {
            setAdminTab('categories');
            if (subSub && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(subSub)) {
              setMasterCategoryContextTab(subSub as any);
            }
          } else if (pageSub === 'settings') {
            const sec = subSub || urlParams.get('section');
            let mappedSec = sec ? sec.toLowerCase().trim() : '';
            if (mappedSec === 'social') mappedSec = 'contact';
            if (mappedSec === 'features') mappedSec = 'general';
            if (mappedSec === 'master') {
              setAdminTab('categories');
            } else {
              setAdminTab('settings');
              if (['general', 'contact', 'about', 'theme', 'domain'].includes(mappedSec)) {
                setSettingsSubTab(mappedSec as any);
              } else {
                const saved = sessionStorage.getItem('catavor_last_settings_subtab');
                if (saved && ['general', 'contact', 'about', 'theme', 'domain'].includes(saved)) {
                  setSettingsSubTab(saved as any);
                } else {
                  setSettingsSubTab('general');
                }
              }
            }
          } else if (pageSub === 'profile') {
            const pSub = (subSub || urlParams.get('sub') || '').toLowerCase();
            if (pSub === 'security' || pSub === 'keamanan' || pSub === 'devices' || pSub === 'sesi') {
              setProfileSubTab('security');
            } else if (pSub === 'logs' || pSub === 'audit_logs' || pSub === 'audit-logs' || pSub === 'audit') {
              setProfileSubTab('logs');
              fetchActivityLogs(1, false);
            } else if (pSub === 'danger' || pSub === 'bahaya') {
              setProfileSubTab('danger');
            } else {
              setProfileSubTab('info');
            }
            setAdminTab('profile');
          } else if (pageSub === 'security' || pageSub === 'keamanan') {
            setProfileSubTab('security');
            setAdminTab('profile');
          } else if (pageSub === 'danger' || pageSub === 'bahaya') {
            setProfileSubTab('danger');
            setAdminTab('profile');
          } else if (pageSub === 'policies') setAdminTab('policies');
          else if (pageSub === 'notifications') setAdminTab('notifications');
          else if (pageSub === 'analytics' || pageSub === 'analisis' || pageSub === 'statistik' || pageSub === 'trafik') {
            setAdminTab('analytics');
            fetchAnalytics(analyticsPeriod);
          }
          else if (pageSub === 'ads' || pageSub === 'promotions' || pageSub === 'promosi' || pageSub === 'iklan') {
            setAdminTab(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'items');
          }
          else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan') setAdminTab('subscription');
          else if (pageSub === 'help' || pageSub === 'bantuan' || pageSub === 'support') {
            setAdminTab('help');
            const ticketParam = urlParams.get('ticket');
            if (ticketParam) {
              const cachedStr = sessionStorage.getItem('catavor_merchant_active_ticket_data');
              if (cachedStr) {
                try {
                  const cached = JSON.parse(cachedStr);
                  if (cached && (String(cached.id) === String(ticketParam) || cached.ticket_number === ticketParam)) {
                    setSelectedTicket(cached);
                  }
                } catch {}
              }
              const savedTickets = (() => {
                try {
                  const s = localStorage.getItem('catavor_support_tickets');
                  return s ? JSON.parse(s) : INITIAL_TICKETS;
                } catch {
                  return INITIAL_TICKETS;
                }
              })();
              const found = savedTickets.find((t: any) => String(t.id).toLowerCase() === String(ticketParam).toLowerCase() || (t.ticket_number && t.ticket_number.toLowerCase() === String(ticketParam).toLowerCase()));
              if (found) {
                setSelectedTicket(found);
              }
              fetchTicketDetails(ticketParam);
            }
          } else if (pageSub === 'audit_logs' || pageSub === 'audit-logs' || pageSub === 'logs' || pageSub === 'riwayat-log' || pageSub === 'riwayat-aktivitas' || pageSub === 'activity-logs') {
            setAdminTab('audit_logs');
            fetchActivityLogs(1, false);
          } else if (pageSub === 'rbac' || pageSub === 'permissions' || pageSub === 'hak-akses' || pageSub === 'staf') {
            setAdminTab('rbac');
          } else if (pageSub === 'portal' || pageSub === 'utama' || pageSub === 'overview') {
            setAdminTab('portal');
          } else if (pageSub === 'share' || pageSub === 'qrcode' || pageSub === 'qr' || pageSub === 'bagikan') {
            setAdminTab('share');
          } else setAdminTab('items');
        } else if (sub === 'about') {
          setView('catalog');
          setActivePublicTab('about');
          if (subArg === 'share' || subArg === 'qrcode' || subArg === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
            setShowQRModal(true);
          } else {
            setShowQRModal(false);
          }
        } else if (sub === 'share' || sub === 'qrcode' || sub === 'qr') {
          setView('catalog');
          setActivePublicTab('about');
          setShowQRModal(true);
        } else if (sub === 'sightings') {
          setView('catalog');
          setActivePublicTab('sightings');
        }
      } else {
        const qTab = urlParams.get('tab');
        if (qTab === 'admin') {
          setView('admin');
          const pageSub = urlParams.get('sub');
          if (pageSub === 'items') setAdminTab('items');
          else if (pageSub === 'categories' || pageSub === 'kategori' || pageSub === 'master') setAdminTab('categories');
          else if (pageSub === 'settings') {
            const sec = urlParams.get('section');
            let mappedSec = sec ? sec.toLowerCase().trim() : '';
            if (mappedSec === 'social') mappedSec = 'contact';
            if (mappedSec === 'features') mappedSec = 'general';
            if (mappedSec === 'master') {
              setAdminTab('categories');
            } else {
              setAdminTab('settings');
              if (['general', 'contact', 'about', 'theme', 'domain'].includes(mappedSec)) {
                setSettingsSubTab(mappedSec as any);
              } else {
                const saved = sessionStorage.getItem('catavor_last_settings_subtab');
                if (saved && ['general', 'contact', 'about', 'theme', 'domain'].includes(saved)) {
                  setSettingsSubTab(saved as any);
                } else {
                  setSettingsSubTab('general');
                }
              }
            }
          } else if (pageSub === 'profile') {
            const pSub = (urlParams.get('section') || urlParams.get('profile_sub') || '').toLowerCase();
            if (pSub === 'security' || pSub === 'keamanan' || pSub === 'devices' || pSub === 'sesi') {
              setProfileSubTab('security');
            } else if (pSub === 'logs' || pSub === 'audit_logs' || pSub === 'audit-logs' || pSub === 'audit') {
              setProfileSubTab('logs');
              fetchActivityLogs(1, false);
            } else if (pSub === 'danger' || pSub === 'bahaya') {
              setProfileSubTab('danger');
            } else {
              setProfileSubTab('info');
            }
            setAdminTab('profile');
          } else if (pageSub === 'security' || pageSub === 'keamanan') {
            setProfileSubTab('security');
            setAdminTab('profile');
          } else if (pageSub === 'danger' || pageSub === 'bahaya') {
            setProfileSubTab('danger');
            setAdminTab('profile');
          } else if (pageSub === 'policies') setAdminTab('policies');
          else if (pageSub === 'notifications') setAdminTab('notifications');
          else if (pageSub === 'analytics' || pageSub === 'analisis' || pageSub === 'statistik' || pageSub === 'trafik') {
            setAdminTab('analytics');
            fetchAnalytics(analyticsPeriod);
          }
          else if (pageSub === 'ads' || pageSub === 'promotions' || pageSub === 'promosi' || pageSub === 'iklan') {
            setAdminTab(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'items');
          }
          else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan') setAdminTab('subscription');
          else if (pageSub === 'help' || pageSub === 'bantuan') {
            setAdminTab('help');
            const ticketParam = urlParams.get('ticket');
            if (ticketParam) {
              const savedTickets = (() => {
                try {
                  const s = localStorage.getItem('catavor_support_tickets');
                  return s ? JSON.parse(s) : INITIAL_TICKETS;
                } catch {
                  return INITIAL_TICKETS;
                }
              })();
              const found = savedTickets.find((t: any) => t.id.toLowerCase() === ticketParam.toLowerCase());
              if (found) setSelectedTicket(found);
            }
          } else if (pageSub === 'audit_logs' || pageSub === 'audit-logs' || pageSub === 'logs' || pageSub === 'riwayat-log' || pageSub === 'riwayat-aktivitas' || pageSub === 'activity-logs') {
            setAdminTab('audit_logs');
            fetchActivityLogs(1, false);
          } else if (pageSub === 'rbac' || pageSub === 'permissions' || pageSub === 'hak-akses' || pageSub === 'staf') {
            setAdminTab('rbac');
          }
        } else if (qTab === 'about') { setView('catalog'); setActivePublicTab('about'); }
        else if (qTab === 'sightings') { setView('catalog'); setActivePublicTab('sightings'); }
        else { setView('catalog'); setActivePublicTab('catalog'); }
      }
    }

    // STRICT FLOW: Only enforce re-login if the user is explicitly the default seeded system admin
    if (token && localStorage.getItem('catavor_password_changed') === 'false' && adminUser?.email === 'admin@catavor.local') {
      clearClientSessionMarker();
      localStorage.removeItem('catavor_user')
      localStorage.removeItem('catavor_password_changed')
      setToken(null)
      setAdminUser(null)
      setIsPasswordChanged(false)
    }
  }, [token])

  // Auto-open fauna item modal if ?item=ID is in URL or /admin/items/edit/ID
  useEffect(() => {
    const slug = storeSlug || getStoreSlug();
    if (!slug || loading) return;
    const localPool = [...(serverAdminItems || []), ...serverCatalogItems, ...faunas];
    const path = window.location.pathname.toLowerCase();
    const parts = path.split('/').filter(Boolean);
    if (parts.length >= 5 && parts[1] === 'admin' && parts[2] === 'items' && parts[3] === 'edit') {
      const targetId = parts.length >= 6 ? parseInt(parts[5], 10) : parseInt(parts[4], 10);
      if (!isNaN(targetId) && targetId > 0 && (!showCrudModal || editId !== targetId || !crudForm.name)) {
        const found = localPool.find(f => f && f.id === targetId);
        if (found) {
          openEditModal(found);
        } else {
          apiClient.get<any>(`/products/${targetId}`, { slug }).then((res) => {
            if (res?.success && res.data) openEditModal(res.data);
          }).catch(() => {});
        }
      }
      return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const editParam = urlParams.get('edit');
    if (editParam) {
      const targetId = parseInt(editParam, 10);
      if (!isNaN(targetId) && targetId > 0 && (!showCrudModal || editId !== targetId || !crudForm.name)) {
        const found = localPool.find(f => f && f.id === targetId);
        if (found) {
          openEditModal(found);
        } else {
          apiClient.get<any>(`/products/${targetId}`, { slug }).then((res) => {
            if (res?.success && res.data) openEditModal(res.data);
          }).catch(() => {});
        }
        return;
      }
    }

    const itemId = urlParams.get('item') || activeDetailItemIdRef.current;
    if (itemId && !selectedFauna) {
      const found = faunas.find(f => f && f.id !== undefined && String(f.id) === itemId);
      if (found) {
        setSelectedFauna(found);
        setIsDetailActive(true);
        activeDetailItemIdRef.current = String(found.id);
      }
    }
  }, [faunas]);

  // Lock scroll when modals are open
  useEffect(() => {
    if (showCrudModal) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [showCrudModal])

  // Auto-redirect merchant users who land on generic /admin directly to their store dashboard or /catalogs
  useEffect(() => {
    const currentP = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    if (token && adminUser && !isPlatformAdmin(adminUser) && (currentP === '/admin' || currentP.startsWith('/admin/'))) {
      const dest = resolveAuthenticatedRedirect(adminUser, storeSlug);
      const pathOnly = dest.split('?')[0];
      if (pathOnly !== '/admin') {
        if (pathOnly === '/catalogs') {
          let userStoresList: any[] = [];
          try {
            const s = localStorage.getItem('catavor_stores');
            if (s) userStoresList = JSON.parse(s);
          } catch {}
          if (!userStoresList.length && Array.isArray((adminUser as any)?.stores)) {
            userStoresList = (adminUser as any).stores;
          }
          userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
          if (userStoresList.length === 1 && userStoresList[0]?.slug) {
            const targetSlug = userStoresList[0].slug;
            setStoreSlug(targetSlug);
            setView('admin');
            setAdminTab('items');
            window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
            loadData(targetSlug);
            return;
          }
          setStoreSlug(null);
          setShowStoreSwitcherModal(true);
          window.history.replaceState({}, '', dest);
        } else {
          const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
          setStoreSlug(targetSlug);
          setView('admin');
          setAdminTab('items');
          window.history.replaceState({}, '', dest);
          loadData(targetSlug);
        }
      }
    }
  }, [token, adminUser, storeSlug]);

  // Listen to popstate for back navigation & gesture support across clean URL paths (/ , /login , /register/step-X)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      // 0. If this popstate was triggered by closing a modal/drawer, do NOT reset page routes!
      if (window.__catavor_is_modal_popping || (event.state && event.state.__catavor_modal)) {
        return;
      }

      isPopStateRef.current = true;
      const path = window.location.pathname.toLowerCase();
      const isPlatformAdminPath = !isCatalogChooserRoute(path) && (path === '/admin' || (path.startsWith('/admin/') && !isCatalogChooserRoute(path)) || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/'));
      if (isPlatformAdminPath) {
        if (token && isPlatformAdmin(adminUser)) {
          setView('admin');
          setStoreSlug(null);
          return;
        }
        if (token && !isPlatformAdmin(adminUser)) {
          if (path === '/admin' || path.startsWith('/admin/')) {
            const dest = resolveAuthenticatedRedirect(adminUser, storeSlug);
            const pathOnly = dest.split('?')[0];
            if (pathOnly !== '/admin') {
              if (pathOnly === '/catalogs') {
                let userStoresList: any[] = [];
                try {
                  const s = localStorage.getItem('catavor_stores');
                  if (s) userStoresList = JSON.parse(s);
                } catch {}
                if (!userStoresList.length && Array.isArray((adminUser as any)?.stores)) {
                  userStoresList = (adminUser as any).stores;
                }
                userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
                if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                  const targetSlug = userStoresList[0].slug;
                  setStoreSlug(targetSlug);
                  setView('admin');
                  setAdminTab('items');
                  window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
                  loadData(targetSlug);
                  return;
                }
                setStoreSlug(null);
                setShowStoreSwitcherModal(true);
                window.history.replaceState({}, '', dest);
                return;
              } else {
                const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
                setStoreSlug(targetSlug);
                setView('admin');
                setAdminTab('items');
                window.history.replaceState({}, '', dest);
                loadData(targetSlug);
                return;
              }
            }
          }
        }
      }

      if (isCatalogChooserRoute(path)) {
        const curToken = token || getClientSessionMarker();
        if (!curToken || isTokenExpired(curToken)) {
          setShowStoreSwitcherModal(false);
          setStoreChooserComplianceAlert(null);
          setStoreSlug(null);
          setPortalTab('login');
          try {
            sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: '/catalogs' }));
          } catch {}
          window.history.replaceState({ tab: 'login' }, '', '/login');
          return;
        }
        let parsedStores: any[] = userStores;
        if (!parsedStores.length) {
          try {
            const raw = localStorage.getItem('catavor_stores');
            if (raw) parsedStores = JSON.parse(raw);
          } catch {}
        }
        if (Array.isArray(parsedStores) && parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch {}
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('admin');
          setAdminTab('items');
          window.history.replaceState({}, '', `/${singleSlug}/admin`);
          loadData(singleSlug);
          return;
        }
        setShowStoreSwitcherModal(true);
        fetchMyStores();
        return;
      }

      const slug = getStoreSlug();
      setStoreSlug(slug);
      if (slug) {
        if (!showStoreSwitcherModal) {
          setStoreChooserComplianceAlert(null);
        }
        const parts = path.split('/').filter(Boolean);
        const urlParams = new URLSearchParams(window.location.search);
        const popItemId = urlParams.get('item');
        const wasClosingDetail = isDetailActiveRef.current || !!activeDetailItemIdRef.current;
        if (popItemId) {
          activeDetailItemIdRef.current = popItemId;
          const found = faunas.find(f => f && String(f.id) === popItemId);
          if (found) {
            setSelectedFauna(found);
            setIsDetailActive(true);
          } else {
            fetchDetails(parseInt(popItemId, 10));
          }
        } else if (isDetailActiveRef.current || activeDetailItemIdRef.current) {
          handleCloseDetail();
        }

        if (parts.length >= 2 || Boolean(getCustomDomainMeta().slug)) {
          const parsedPub = parsePublicStoreSubroute(path, slug);
          const sub = (parts.length >= 2 && parts[0] === slug.toLowerCase()) ? parts[1] : (parsedPub.sub || '');
          if (sub === 'admin' || sub === 'login' || parts[0] === 'login') {
            setView('admin');
            const pageSub = parts[2] || urlParams.get('sub');
            const subSub = parts[3];
            const paramId = parts[4];

            if (pageSub === 'items') {
              setAdminTab('items');
              if (wasClosingDetail) {
                setShowCrudModal(false);
                if (slug) {
                  window.history.replaceState({}, '', `/${slug}/admin/items`);
                }
              } else if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
                const prodType = parts[4] || 'physical';
                if (!showCrudModal) {
                  if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(prodType)) {
                    resetCrudState(prodType as any);
                  }
                  setCrudMode('create');
                  setShowCrudModal(true);
                }
              } else if (subSub === 'edit' && paramId) {
                let actualId = paramId;
                if (parts.length >= 6) {
                  actualId = parts[5];
                } else if (parts.length >= 5) {
                  actualId = parts[4];
                }
                const targetId = parseInt(actualId, 10);
                const found = faunas.find(f => f.id === targetId);
                if (found && (!showCrudModal || editId !== targetId)) {
                  openEditModal(found);
                } else if (!found) {
                  setShowCrudModal(false);
                }
              } else {
                setShowCrudModal(false);
              }
            } else if (pageSub === 'settings') {
              setView('admin');
              const sec = subSub || urlParams.get('section');
              let mappedSec = sec ? sec.toLowerCase().trim() : '';
              if (mappedSec === 'social') mappedSec = 'contact';
              if (mappedSec === 'features') mappedSec = 'general';
              if (mappedSec === 'master') {
                setAdminTab('categories');
              } else {
                setAdminTab('settings');
                if (['general', 'contact', 'about', 'theme', 'domain'].includes(mappedSec)) {
                  setSettingsSubTab(mappedSec as any);
                } else {
                  const saved = sessionStorage.getItem('catavor_last_settings_subtab');
                  if (saved && ['general', 'contact', 'about', 'theme', 'domain'].includes(saved)) {
                    setSettingsSubTab(saved as any);
                  } else {
                    setSettingsSubTab('general');
                  }
                }
              }
            } else if (pageSub === 'profile') {
              const pSub = (subSub || urlParams.get('sub') || '').toLowerCase();
              if (pSub === 'security' || pSub === 'keamanan' || pSub === 'devices' || pSub === 'sesi') {
                setProfileSubTab('security');
              } else if (pSub === 'logs' || pSub === 'audit_logs' || pSub === 'audit-logs' || pSub === 'audit') {
                setProfileSubTab('logs');
                fetchActivityLogs(1, false);
              } else if (pSub === 'danger' || pSub === 'bahaya') {
                setProfileSubTab('danger');
              } else {
                setProfileSubTab('info');
              }
              setAdminTab('profile');
              setView('admin');
            } else if (pageSub === 'security' || pageSub === 'keamanan') {
              setProfileSubTab('security');
              setAdminTab('profile');
              setView('admin');
            } else if (pageSub === 'danger' || pageSub === 'bahaya') {
              setProfileSubTab('danger');
              setAdminTab('profile');
              setView('admin');
            } else if (pageSub === 'policies') {
              setAdminTab('policies');
              setView('admin');
            } else if (pageSub === 'notifications') {
              setAdminTab('notifications');
              setView('admin');
            } else if (pageSub === 'analytics' || pageSub === 'statistik' || pageSub === 'trafik') {
              setAdminTab('analytics');
              setView('admin');
              fetchAnalytics(analyticsPeriod);
            } else if (pageSub === 'ads' || pageSub === 'promotions' || pageSub === 'promosi' || pageSub === 'iklan') {
              setAdminTab(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'items');
              setView('admin');
            } else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket') {
              setAdminTab('subscription');
              setView('admin');
            } else if (pageSub === 'help' || pageSub === 'bantuan') {
              setAdminTab('help');
              setView('admin');
              const ticketParam = urlParams.get('ticket');
              if (ticketParam) {
                const savedTickets = (() => {
                  try {
                    const s = localStorage.getItem('catavor_support_tickets');
                    return s ? JSON.parse(s) : INITIAL_TICKETS;
                  } catch {
                    return INITIAL_TICKETS;
                  }
                })();
                const found = savedTickets.find((t: any) => t.id.toLowerCase() === ticketParam.toLowerCase());
                if (found) setSelectedTicket(found);
              }
            } else if (pageSub === 'audit_logs' || pageSub === 'audit-logs' || pageSub === 'logs' || pageSub === 'riwayat-log' || pageSub === 'riwayat-aktivitas' || pageSub === 'activity-logs') {
              setProfileSubTab('logs');
              setAdminTab('audit_logs');
              setView('admin');
              fetchActivityLogs(1, false);
            } else if (pageSub === 'rbac' || pageSub === 'permissions' || pageSub === 'hak-akses' || pageSub === 'staf') {
              setAdminTab('rbac');
              setView('admin');
            } else if (pageSub === 'portal' || pageSub === 'compliance' || pageSub === 'support' || pageSub === 'finance' || pageSub === 'content') {
              setAdminTab('portal');
              setView('admin');
            } else if (pageSub === 'share' || pageSub === 'qrcode' || pageSub === 'qr' || pageSub === 'bagikan') {
              setAdminTab('share');
              setView('admin');
            } else {
              setAdminTab('items');
              setView('admin');
            }
          } else if (sub === 'about') { setView('catalog'); setActivePublicTab('about'); }
          else if (sub === 'sightings') { setView('catalog'); setActivePublicTab('sightings'); }
          else if (sub === 'login') { setView('admin'); setAdminTab('items'); }
          else { setView('catalog'); setActivePublicTab('catalog'); }
        } else {
          setView('catalog');
          setActivePublicTab('catalog');
        }
        return;
      }

      const urlParams = new URLSearchParams(window.location.search);
      const urlPlan = urlParams.get('plan');

      if (isCatalogChooserRoute(path)) {
        const curToken = token || getClientSessionMarker();
        if (!curToken || isTokenExpired(curToken)) {
          setShowStoreSwitcherModal(false);
          setStoreChooserComplianceAlert(null);
          setStoreSlug(null);
          setPortalTab('login');
          try {
            sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: '/catalogs' }));
          } catch {}
          window.history.replaceState({ tab: 'login' }, '', '/login');
          return;
        }
        let parsedStores: any[] = userStores;
        if (!parsedStores.length) {
          try {
            const raw = localStorage.getItem('catavor_stores');
            if (raw) parsedStores = JSON.parse(raw);
          } catch {}
        }
        if (Array.isArray(parsedStores) && parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch {}
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('admin');
          setAdminTab('items');
          window.history.replaceState({}, '', `/${singleSlug}/admin`);
          loadData(singleSlug);
          return;
        }
        setStoreSlug(null);
        setIsFirstTimeLogin(true);
        fetchMyStores();
        document.documentElement.setAttribute('data-theme', 'navy');
        document.body.setAttribute('data-theme', 'navy');
        setShowStoreSwitcherModal(true);
      } else if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
        const curToken = token || getClientSessionMarker();
        if (curToken && !isTokenExpired(curToken)) {
          const rawUser = localStorage.getItem('catavor_user');
          let u: any = adminUser;
          if (!u && rawUser) {
            try { u = JSON.parse(rawUser); } catch {}
          }
          const redirectUrl = resolveAuthenticatedRedirect(u);
          const pathOnly = redirectUrl.split('?')[0];
          if (pathOnly === '/admin') {
            setView('admin');
            setStoreSlug(null);
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
          } else if (pathOnly === '/catalogs') {
            setStoreSlug(null);
            setShowStoreSwitcherModal(true);
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
          } else {
            const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
            setStoreSlug(targetSlug);
            setView('admin');
            setAdminTab('items');
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
            loadData(targetSlug);
          }
        } else {
          setPortalTab('login');
          const recovery = resolveForgotPasswordEntryRoute(path, window.location.search);
          if (recovery.isRecoveryRoute) {
            setForgotEmail(recovery.prefillEmail);
            setForgotOtpPrefill(recovery.prefillOtp);
            setForgotPasswordStep(recovery.initialStep);
            setShowForgotPasswordModal(true);
          } else {
            setShowForgotPasswordModal(false);
          }
        }
      } else if (path === '/register' || path === '/register/step-1' || path === '/register/step-2' || path === '/register/step-3' || path === '/checkout') {
        const curToken = getClientSessionMarker();
        if (curToken && !isTokenExpired(curToken)) {
          clearRegistrationDrafts();
          const rawUser = localStorage.getItem('catavor_user');
          let u: any = adminUser;
          if (!u && rawUser) {
            try { u = JSON.parse(rawUser); } catch {}
          }
          const redirectUrl = resolveAuthenticatedRedirect(u, storeSlug);
          const pathOnly = redirectUrl.split('?')[0];
          if (pathOnly === '/admin' && isPlatformAdmin(u)) {
            setView('admin');
            setStoreSlug(null);
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
          } else if (pathOnly !== '/catalogs' && pathOnly !== '/admin' && pathOnly !== '/') {
            const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
            setStoreSlug(targetSlug);
            setView('admin');
            if (urlPlan && (urlPlan === 'pro_starter' || urlPlan === 'pro_business')) {
              setAdminTab('subscription');
              window.history.replaceState({}, '', `/${targetSlug}/admin/subscription?plan=${urlPlan}`);
            } else {
              setAdminTab('items');
              window.history.replaceState({}, '', `/${targetSlug}/admin`);
            }
            setPortalTab('home');
            loadData(targetSlug);
          } else {
            setStoreSlug(null);
            if (pathOnly === '/catalogs') setShowStoreSwitcherModal(true);
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
          }
          return;
        }

        if (path === '/checkout') {
          setPortalTab('checkout');
          setRegisterStep(3);
          if (['free', 'pro_starter', 'pro_business', 'pro'].includes(urlPlan || '')) {
            setRegisterPlan(urlPlan === 'pro' ? 'pro_starter' : (urlPlan as any));
          }
          const urlBilling = urlParams.get('billing');
          if (urlBilling === 'annual' || urlBilling === 'monthly') {
            setRegisterBillingCycle(urlBilling);
          }
      } else if (path === '/register/step-2') {
        const policyReturnStep = sessionStorage.getItem('catavor_policy_return_step');
        if (policyReturnStep === '3') {
          sessionStorage.removeItem('catavor_policy_return_step');
          sessionStorage.removeItem('catavor_policy_return_tab');
          goToRegisterStep(3);
          return;
        }
        setPortalTab('register');
        setRegisterStep(2);
      } else if (path === '/register/step-3') {
        sessionStorage.removeItem('catavor_policy_return_step');
        sessionStorage.removeItem('catavor_policy_return_tab');
        setPortalTab('register');
        setRegisterStep(3);
        if (['free', 'pro_starter', 'pro_business', 'pro'].includes(urlPlan || '')) {
          setRegisterPlan(urlPlan === 'pro' ? 'pro_starter' : (urlPlan as any));
        }
        } else {
          // /register or /register/step-1
          const policyReturnStep = sessionStorage.getItem('catavor_policy_return_step');
          if (policyReturnStep === '3') {
            sessionStorage.removeItem('catavor_policy_return_step');
            sessionStorage.removeItem('catavor_policy_return_tab');
            goToRegisterStep(3);
            return;
        }
          setPortalTab('register');
          setRegisterStep(1);
        }
      } else if (
        path === '/terms' || path === '/syarat-ketentuan' || path === '/policies' || path === '/kebijakan' || path === '/legal' ||
        path === '/subscription' || path === '/ketentuan-langganan' ||
        path === '/transactions' || path === '/pedoman-transaksi' ||
        path === '/moderation' || path === '/standar-moderasi'
      ) {
        setPortalTab('terms');
      } else if (path === '/privacy' || path === '/kebijakan-privasi') {
        setPortalTab('privacy');
      } else if (path === '/acceptable-use' || path === '/acceptable_use' || path === '/ketentuan-penggunaan' || path === '/prohibited' || path === '/barang-terlarang') {
        setPortalTab('acceptable_use');
      } else if (path === '/bantuan' || path === '/help' || path === '/support') {
        setPortalTab('help');
      } else if (path === '/tentang-kami' || path === '/tentang' || path === '/about') {
        setPortalTab('about');
      } else if (path === '/kontak' || path === '/contact') {
        setPortalTab('contact');
      } else if (path === '/' || path === '') {
        setPortalTab('home');
        setShowStoreSwitcherModal(false);
      } else if (event.state?.tab) {
        setPortalTab(event.state.tab);
        if (event.state.step) setRegisterStep(event.state.step);
      }

      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.body.scrollTop = 0;
      document.documentElement.scrollTop = 0;
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  }, [view, adminTab, settingsSubTab, selectedTicket]);

  // Dedicated Permanent Account Ban Force Logout Handler (Wipes all auth & redirects cleanly without redirect-loop)
  const handleAccountBanned = (msg = 'Akun dan profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan. Sesi login telah dicabut.') => {
    try {
      clearClientSessionMarker();
      localStorage.removeItem('catavor_user');
      localStorage.removeItem('catavor_stores');
      localStorage.removeItem('catavor_password_changed');
      localStorage.removeItem('catavor_settings');
      localStorage.removeItem('catavor_active_slug');
      sessionStorage.removeItem('catavor_active_slug_selected');
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('catavor_store_') || key.startsWith('catavor_auth') || key.startsWith('catavor_admin')) {
          localStorage.removeItem(key);
        }
      });
      sessionStorage.removeItem('catavor_auth_redirect');
      sessionStorage.removeItem('catavor_portal_tab');
    } catch (e) {}

    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setToken(null);
    setAdminUser(null);
    setUserStores([]);
    setStoreQuota(null);
    setStoreSlug(null);
    setIsPasswordChanged(true);
    setView('catalog');
    setActivePublicTab('catalog');
    setPortalTab('home');
    setLoginForm({ email: '', password: '' });
    window.history.pushState({}, '', '/');
    broadcastAuthEvent({ type: 'LOGOUT', explicit: true });
    showToast(msg, 'error');
  };

  // Reset Auth & Industry-standard session expiration handler
  const handleUnauthorized = (
    msg = 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.',
    preserveRedirect = true,
    shouldBroadcast = true,
    customRedirectUrl?: string
  ) => {
    if (preserveRedirect && typeof window !== 'undefined') {
      try {
        const currentPath = window.location.pathname + window.location.search;
        sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({
          path: currentPath,
          view: view,
          tab: adminTab,
          settingsSubTab: settingsSubTab
        }));
      } catch (e) {}
    } else {
      try {
        sessionStorage.removeItem('catavor_auth_redirect');
      } catch (e) {}
    }
    clearClientAuthStorage(adminUser?.id);
    clearUserActiveSlug(adminUser?.id);
    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setToken(null);
    setAdminUser(null);
    setUserStores([]);
    setStoreQuota(null);
    setIsPasswordChanged(true);
    setView('admin');
    setAdminTab('items');
    setLoginForm({ email: '', password: '' });
    setLoginError(msg);
    const targetUrl = customRedirectUrl || (storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}/admin` : '/login');
    if (typeof window !== 'undefined' && window.location.pathname !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    if (shouldBroadcast) {
      broadcastAuthEvent({ type: 'LOGOUT', explicit: false });
    }
    showToast(msg, 'error');
  };

  // Dedicated Store Banned Eviction Handler (Evicts active banned catalog profile immediately to Catalog Chooser)
  const handleStoreBannedEviction = (bannedSlug?: string, customMessage?: string) => {
    const slugToEvict = (bannedSlug || storeSlug || getStoreSlug() || '').toLowerCase();
    const message = customMessage || `Profil katalog '${slugToEvict}' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Anda dapat beralih ke profil katalog Anda yang lain di bawah ini.`;

    showToast(message, 'error');
    setStoreChooserComplianceAlert({
      type: 'banned',
      message: message,
      bannedSlug: slugToEvict
    });

    try {
      if (slugToEvict) {
        sessionStorage.removeItem(`catavor_store_suspended_${slugToEvict}`);
        localStorage.removeItem(`catavor_store_${slugToEvict}`);
      }
      sessionStorage.removeItem('catavor_active_slug_selected');
      localStorage.removeItem('catavor_active_slug');
    } catch {}

    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setStoreSlug(null);
    fetchMyStores();

    window.history.pushState({ chooser: true }, '', '/catalogs');
    setShowStoreSwitcherModal(true);
  };

  const checkAuthResponse = (res: Response, data?: any) => {
    if (res.status === 403 && data?.code === 'STORE_BANNED_SWITCH_REQUIRED') {
      handleStoreBannedEviction(data?.banned_slug, data?.message);
      return false;
    }
    if (res.status === 403 && (data?.code === 'ACCOUNT_BANNED' || data?.code === 'USER_BLACKLISTED' || data?.code === 'ALL_STORES_BANNED')) {
      handleAccountBanned(data?.message);
      return false;
    }
    if (res.status === 401 || (data && (data.message === 'Unauthenticated.' || data.message === 'Unauthenticated' || data.code === 'TOKEN_EXPIRED' || data.code === 'INVALID_TOKEN' || data.code === 'UNAUTHENTICATED'))) {
      const msg = data?.code === 'TOKEN_EXPIRED'
        ? 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.'
        : (data?.message || 'Sesi login tidak valid. Silakan login kembali.');
      handleUnauthorized(msg);
      return false;
    }
    return true;
  };

  // Fetch headers helper (always reads latest rotated token from localStorage first to avoid stale closure 401s)
  const getAuthHeaders = () => {
    const slug = getStoreSlug();
    const liveToken = (() => {
      try {
        return getClientSessionMarker();
      } catch {
        return null;
      }
    })() || token;
    return {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(slug ? { 'X-Store-Slug': slug } : {})
    };
  };

  // Subscription Plans & Merchant Quota Fetchers
  const applyDesktopQuotaSnapshot = (quotaData: any) => {
    if (!quotaData) return;
    const activeCtxSlug = storeSlugRef.current || getStoreSlug() || '';
    const { updatedPlanCode, syncedSlug } = syncQuotaToLocalStorageCaches(
      typeof localStorage !== 'undefined' ? localStorage : null,
      quotaData,
      activeCtxSlug
    );
    if (syncedSlug) {
      apiClient.invalidate(`/u/${syncedSlug}`);
    }
    setUserStores(prev => {
      const { nextStores, changed } = mergeQuotaIntoStoreList(prev, quotaData, syncedSlug);
      return changed ? nextStores : prev;
    });
    if (doesQuotaEventMatchActiveSlug(quotaData, activeCtxSlug)) {
      setStoreQuota(quotaData);
      if (updatedPlanCode) {
        setSettings(prev => (prev.plan === updatedPlanCode ? prev : { ...prev, plan: updatedPlanCode }));
        setSettingsForm(prev => (prev.plan === updatedPlanCode ? prev : { ...prev, plan: updatedPlanCode }));
        setAdminUser(prev => {
          if (!prev) return prev;
          const userSlug = String(prev.store_slug || '').toLowerCase();
          if ((!syncedSlug || !userSlug || userSlug === syncedSlug) && prev.store_plan !== updatedPlanCode) {
            return { ...prev, store_plan: updatedPlanCode };
          }
          return prev;
        });
      }
    }
  };
  desktopApplyQuotaSnapshotRef.current = applyDesktopQuotaSnapshot;

  const fetchMyQuota = async (force: boolean = false, overrideSlug?: string) => {
    // Only fetch quota when authenticated as active store owner with a valid store slug (NOT in platform admin console)
    const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');
    const effectiveSlug = (overrideSlug || storeSlug || getStoreSlug() || '').trim().toLowerCase();
    if (!token || !isStoreOwner || isSuspendedAccount || isPlatformAdminPath || !effectiveSlug || isReservedStoreSlug(effectiveSlug)) return;
    const now = Date.now();
    if (!force && now - desktopLastQuotaFetchTimeRef.current < 30000) return;
    desktopLastQuotaFetchTimeRef.current = now;
    try {
      const baseHeaders = getAuthHeaders();
      baseHeaders['X-Store-Slug'] = effectiveSlug;
      const res = await fetch(`${API_BASE}/subscription/my-quota`, {
        cache: 'no-store',
        headers: {
          ...baseHeaders,
          'Cache-Control': 'no-cache',
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          applyDesktopQuotaSnapshot(data.data);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch quota data:', err);
    }
  };
  desktopFetchMyQuotaRef.current = fetchMyQuota;

  const fetchSubscriptionPlans = async (forceFresh: boolean = false) => {
    try {
      const { data } = await apiClient.swr<any>('/subscription/plans', {
        ttlMs: 60 * 1000,
        forceFresh,
        onFresh: (freshData) => {
          if (freshData?.success && freshData.data) {
            setSubscriptionPlans(freshData.data);
          }
        }
      });
      if (data?.success && data.data) {
        setSubscriptionPlans(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch subscription plans:', err);
    }
  };

  const fetchPlatformFaqs = async () => {
    try {
      const res = await fetch('/api/faqs', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          setDynamicFaqs(json.data);
        }
      }
    } catch {
      // Graceful fallback to LANDING_FAQS
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPlansUpdated = () => {
      fetchSubscriptionPlans(true);
    };
    const onFaqsUpdated = () => {
      fetchPlatformFaqs();
    };
    window.addEventListener('catavor_plans_updated', onPlansUpdated);
    window.addEventListener('catavor_faqs_updated', onFaqsUpdated);
    return () => {
      window.removeEventListener('catavor_plans_updated', onPlansUpdated);
      window.removeEventListener('catavor_faqs_updated', onFaqsUpdated);
    };
  }, []);

  useEffect(() => {
    fetchSubscriptionPlans();
    fetchPlatformFaqs();
    const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');
    if (token && isStoreOwner && view === 'admin' && !isSuspendedAccount && !isPlatformAdminPath && storeSlug && !isReservedStoreSlug(storeSlug)) {
      fetchMyQuota(true);
      fetchMyStores();
    }
  }, [token, isStoreOwner, view, isSuspendedAccount, storeSlug]);

  // Window Focus & Visibility Passive Revalidation (Industry Best Practice)
  // Dua tingkat: >=5 detik segarkan kuota & status toko aktif (anti-stale lintas perangkat);
  // >5 menit resync penuh (tiket/support & notifikasi) bila SSE putus saat tab idle.
  useEffect(() => {
    let lastFocusSync = Date.now();

    const handleWindowFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      const away = now - lastFocusSync;
      if (!shouldTriggerQuotaRefreshOnFocus(lastFocusSync, now, FOCUS_QUOTA_SYNC_COOLDOWN_MS)) return;
      lastFocusSync = now;

      const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isPlatformAdminPath = currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');
      if (token && isStoreOwner && view === 'admin' && !isSuspendedAccount && !isPlatformAdminPath && storeSlug && !isReservedStoreSlug(storeSlug)) {
        fetchMyQuota(true);
        fetchMyStores();
      }

      if (away > FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS && token && !isSuspendedAccount) {
        if (typeof desktopCheckTokenValidityRef.current === 'function') {
          desktopCheckTokenValidityRef.current(true);
        }
        if (adminTab === 'help') {
          fetchSupportTickets(true);
        }
        fetchNotificationsFromBackend(1, false);
      }
    };
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleWindowFocus);
    return () => {
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleWindowFocus);
    };
  }, [token, isStoreOwner, view, isSuspendedAccount, adminTab]);

  // Global API Unauthorized session interception
  useEffect(() => {
    const unsub = onApiUnauthorized((msg) => {
      handleUnauthorized(msg);
    });
    return unsub;
  }, []);

  // Global API Store Banned session interception
  useEffect(() => {
    const unsub = onApiStoreBanned((payload) => {
      handleStoreBannedEviction(payload.bannedSlug, payload.message);
    });
    return unsub;
  }, []);

  // Industry-standard centralized authFetch wrapper with pre-flight check and 401 interception
  const authFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const epochAtRequest = getClientSessionEpoch();
    let currentToken = getClientSessionMarker();
    if (!currentToken || isTokenExpired(currentToken)) {
      const refreshed = await trySilentCookieRefresh();
      if (refreshed) {
        currentToken = refreshed;
        setToken(COOKIE_SESSION_MARKER);
      } else {
        handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
        throw new Error('TOKEN_EXPIRED');
      }
    }

    const headers = new Headers(init?.headers || {});
    headers.delete('Authorization');
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    const slug = getStoreSlug();
    if (slug && !headers.has('X-Store-Slug')) {
      headers.set('X-Store-Slug', slug);
    }

    const response = await fetch(input, {
      ...init,
      credentials: init?.credentials || 'include',
      headers
    });

    const refreshedToken = response.headers.get('X-Refreshed-Token');
    if (refreshedToken) {
      markClientSessionActive();
      setToken(COOKIE_SESSION_MARKER);
      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
    }

    if (response.status === 403) {
      try {
        const clone = response.clone();
        const data = await clone.json();
        if (data?.code === 'STORE_BANNED_SWITCH_REQUIRED') {
          handleStoreBannedEviction(data?.banned_slug, data?.message);
        } else if (data?.code === 'ACCOUNT_BANNED' || data?.code === 'USER_BLACKLISTED' || data?.code === 'ALL_STORES_BANNED') {
          handleAccountBanned(data?.message);
        }
      } catch {}
    } else if (response.status === 401) {
      if (getClientSessionEpoch() !== epochAtRequest) {
        setToken(COOKIE_SESSION_MARKER);
        return response;
      }
      try {
        const clone = response.clone();
        const data = await clone.json();
        const msg = data?.code === 'TOKEN_EXPIRED'
          ? 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.'
          : (data?.message || 'Sesi login tidak valid. Silakan login kembali.');
        handleUnauthorized(msg);
      } catch {
        handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      }
    }

    return response;
  };

  // Proactive token verification & expired session check (Throttled 60 detik untuk efisiensi resource)
  useEffect(() => {
    const THROTTLE_MS = 60000; // Minimal jeda 60 detik antar verifikasi token di background

    const checkTokenValidity = async (force: boolean = false) => {
      const now = Date.now();
      if (!force && now - desktopLastTokenCheckTimeRef.current < THROTTLE_MS) return;

      const epochAtVerify = getClientSessionEpoch();
      let currentToken = getClientSessionMarker() || token;
      if (!currentToken) return;

      // Anti-loop safeguard: Hindari verifikasi berulang pada token yang sama jika baru diverifikasi < THROTTLE_MS
      if (desktopVerifiedTokenRef.current === currentToken && !force && (now - desktopLastTokenCheckTimeRef.current < THROTTLE_MS)) {
        return;
      }

      if (isTokenExpired(currentToken)) {
        const refreshed = await trySilentCookieRefresh();
        if (!refreshed) {
          handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
          return;
        }
        currentToken = refreshed;
        setToken(COOKIE_SESSION_MARKER);
      }

      desktopLastTokenCheckTimeRef.current = now;
      desktopVerifiedTokenRef.current = currentToken;
      try {
        const res = await fetch(`${API_BASE}/auth/verify`, {
          credentials: 'include',
          headers: {
            'Accept': 'application/json'
          }
        });

        const refreshedToken = res.headers.get('X-Refreshed-Token');
        if (refreshedToken) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
          broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
        }

        if (res.status === 403) {
          const data = await res.json().catch(() => ({}));
          if (data?.code === 'ACCOUNT_BANNED' || data?.code === 'USER_BLACKLISTED' || data?.code === 'ALL_STORES_BANNED') {
            handleAccountBanned(data?.message);
            return;
          }
        }
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.success) {
            if (data.stores && Array.isArray(data.stores)) {
              setUserStores(prev => {
                const mapped = data.stores.map((st: any) => {
                  const existing = prev.find((p: any) => p.id === st.id || p.slug === st.slug);
                  return {
                    ...st,
                    item_count: st.item_count ?? existing?.item_count ?? 0
                  };
                });
                if (prev.length === mapped.length && prev.every((p: any, idx: number) => p.id === mapped[idx].id && p.slug === mapped[idx].slug && p.plan === mapped[idx].plan && p.payment_status === mapped[idx].payment_status && p.item_count === mapped[idx].item_count && p.is_suspended === mapped[idx].is_suspended)) {
                  return prev;
                }
                return mapped;
              });
              localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
            }
            if (data.user) {
              setAdminUser(prev => {
                const prevPerms = Array.isArray(prev?.permissions) ? [...prev.permissions].sort().join(',') : '';
                const nextPerms = Array.isArray(data.user.permissions) ? [...data.user.permissions].sort().join(',') : '';
                if (
                  prev &&
                  prev.id === data.user.id &&
                  prev.email === data.user.email &&
                  prev.platform_role === data.user.platform_role &&
                  Boolean(prev.is_admin) === Boolean(data.user.is_admin) &&
                  Boolean(prev.is_superadmin) === Boolean(data.user.is_superadmin) &&
                  prevPerms === nextPerms &&
                  prev.store_slug === data.user.store_slug &&
                  prev.store_plan === data.user.store_plan &&
                  prev.is_password_changed === data.user.is_password_changed
                ) {
                  return prev;
                }
                return data.user;
              });
              localStorage.setItem('catavor_user', JSON.stringify(data.user));
              const isPassChanged = Boolean(
                data.user?.email === 'admin@catavor.local' && data.user?.is_password_changed === false
                  ? false
                  : true
              );
              setIsPasswordChanged(isPassChanged);
              localStorage.setItem('catavor_password_changed', isPassChanged ? 'true' : 'false');
            }
          }
        } else if (res.status === 401) {
          if (getClientSessionEpoch() !== epochAtVerify) {
            setToken(COOKIE_SESSION_MARKER);
            return;
          }
          const data = await res.json().catch(() => ({}));
          const msg = data.code === 'TOKEN_EXPIRED'
            ? 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.'
            : 'Sesi login tidak valid. Silakan login kembali.';
          handleUnauthorized(msg);
        }
      } catch (err) {
        // Network offline or error - do not force logout on temporary network drop
      }
    };

    if (token) {
      const now = Date.now();
      if (desktopVerifiedTokenRef.current !== token || now - desktopLastTokenCheckTimeRef.current >= THROTTLE_MS) {
        checkTokenValidity(false);
      }
    }

    // Ekspos ke effect resync idle (>5 menit) yang dideklarasikan lebih awal.
    desktopCheckTokenValidityRef.current = (force?: boolean) => {
      void checkTokenValidity(force === true);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        const storedToken = getClientSessionMarker();
        if (storedToken && !isTokenExpired(storedToken)) {
          if (storedToken !== token) {
            setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch {}
            if (parsedUser) setAdminUser(parsedUser);
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try { setUserStores(JSON.parse(rawStores)); } catch {}
            }
          }
          const currentP = window.location.pathname.toLowerCase();
          const isCustomHost = Boolean(getCustomDomainMeta().slug);
          const isOnPlatformRoute = currentP === '/admin' || currentP.startsWith('/admin/') || currentP === '/platform' || currentP.startsWith('/platform/') || currentP === '/ops' || currentP.startsWith('/ops/');
          const isGenericAuthOrRoot = currentP === '/login' || currentP.endsWith('/login') || portalTabRef.current === 'login' || ((currentP === '/' || currentP === '') && !isCustomHost) || isOnPlatformRoute || currentP === '/catalogs' || currentP === '/register' || currentP.startsWith('/register/') || currentP === '/checkout' || currentP.startsWith('/checkout/') || portalTabRef.current === 'register' || portalTabRef.current === 'checkout';
          if (isGenericAuthOrRoot) {
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = adminUserRef.current;
            if (!parsedUser && rawUser) {
              try { parsedUser = JSON.parse(rawUser); } catch {}
            }
            if (isOnPlatformRoute && !parsedUser) {
              return;
            }
            if (!(isOnPlatformRoute && isPlatformAdmin(parsedUser))) {
              clearRegistrationDrafts();
            }
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser, storeSlug);
            const pathOnly = redirectUrl.split('?')[0];
            if (pathOnly === '/admin') {
              if (isPlatformAdmin(parsedUser)) {
                setView('admin');
                setStoreSlug(null);
                setPortalTab('home');
                if (!isOnPlatformRoute) {
                  window.history.replaceState({}, '', redirectUrl);
                }
              } else {
                const fallbackSlug = (parsedUser as any)?.store_slug || (parsedUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
                if (fallbackSlug) {
                  const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                  setStoreSlug(fallbackSlug);
                  setView('admin');
                  setAdminTab('items');
                  setPortalTab('home');
                  window.history.replaceState({}, '', targetUrl);
                  loadData(fallbackSlug);
                } else {
                  setStoreSlug(null);
                  setShowStoreSwitcherModal(true);
                  setPortalTab('home');
                  window.history.replaceState({}, '', appendViewParam('/catalogs'));
                }
              }
            } else if (pathOnly === '/catalogs') {
              let userStoresList: any[] = [];
              try {
                const s = localStorage.getItem('catavor_stores');
                if (s) userStoresList = JSON.parse(s);
              } catch {}
              if (!userStoresList.length && Array.isArray(parsedUser?.stores)) {
                userStoresList = parsedUser.stores;
              }
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                const targetSlug = userStoresList[0].slug;
                const targetUrl = appendViewParam(`/${targetSlug}/admin`);
                setStoreSlug(targetSlug);
                setView('admin');
                setAdminTab('items');
                setPortalTab('home');
                window.history.replaceState({}, '', targetUrl);
                loadData(targetSlug);
              } else {
                setStoreSlug(null);
                setShowStoreSwitcherModal(true);
                setPortalTab('home');
                window.history.replaceState({}, '', redirectUrl);
              }
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              setStoreSlug(targetSlug);
              setView('admin');
              setAdminTab('items');
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
              loadData(targetSlug);
            }
            return;
          }
          checkTokenValidity(false);
        }
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [token]);

  // Industry Best Practice: Cross-Tab Session & Store Synchronization
  useEffect(() => {
    const unsubscribe = subscribeAuthSync((event) => {
      if (event.type === 'LOGOUT') {
        if (token) {
          const isStaff = isPlatformAdmin(adminUser) || isSuperAdmin(adminUser);
          const targetUrl = event.explicit === true ? (isStaff ? '/admin' : '/login') : undefined;
          if (event.explicit === true && !isStaff) {
            setStoreSlug(null);
            setPortalTab('login');
          }
          handleUnauthorized('Sesi akun telah keluar dari tab lain.', false, false, targetUrl);
        }
      } else if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          if (storedToken !== token) {
            setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch {}
            if (parsedUser) setAdminUser(parsedUser);
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try { setUserStores(JSON.parse(rawStores)); } catch {}
            }
          }

          const currentP = window.location.pathname.toLowerCase();
          const isCustomHost = Boolean(getCustomDomainMeta().slug);
          const isOnPlatformRoute = currentP === '/admin' || currentP.startsWith('/admin/') || currentP === '/platform' || currentP.startsWith('/platform/') || currentP === '/ops' || currentP.startsWith('/ops/');
          const isGenericAuthOrRoot = currentP === '/login' || currentP.endsWith('/login') || portalTab === 'login' || ((currentP === '/' || currentP === '') && !isCustomHost) || isOnPlatformRoute || currentP === '/catalogs' || currentP === '/register' || currentP.startsWith('/register/') || currentP === '/checkout' || currentP.startsWith('/checkout/') || portalTab === 'register' || portalTab === 'checkout';
          if (isGenericAuthOrRoot) {
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = adminUser;
            if (!parsedUser && rawUser) {
              try { parsedUser = JSON.parse(rawUser); } catch {}
            }
            if (isOnPlatformRoute && !parsedUser) {
              return;
            }
            if (!(isOnPlatformRoute && isPlatformAdmin(parsedUser))) {
              clearRegistrationDrafts();
            }
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser, storeSlug);
            const pathOnly = redirectUrl.split('?')[0];
            if (pathOnly === '/admin') {
              if (isPlatformAdmin(parsedUser)) {
                setView('admin');
                setStoreSlug(null);
                setPortalTab('home');
                if (!isOnPlatformRoute) {
                  window.history.replaceState({}, '', redirectUrl);
                }
              } else {
                const fallbackSlug = (parsedUser as any)?.store_slug || (parsedUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
                if (fallbackSlug) {
                  const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                  setStoreSlug(fallbackSlug);
                  setView('admin');
                  setAdminTab('items');
                  setPortalTab('home');
                  window.history.replaceState({}, '', targetUrl);
                  loadData(fallbackSlug);
                } else {
                  setStoreSlug(null);
                  setShowStoreSwitcherModal(true);
                  setPortalTab('home');
                  window.history.replaceState({}, '', appendViewParam('/catalogs'));
                }
              }
            } else if (pathOnly === '/catalogs') {
              let userStoresList: any[] = [];
              try {
                const s = localStorage.getItem('catavor_stores');
                if (s) userStoresList = JSON.parse(s);
              } catch {}
              if (!userStoresList.length && Array.isArray(parsedUser?.stores)) {
                userStoresList = parsedUser.stores;
              }
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                const targetSlug = userStoresList[0].slug;
                const targetUrl = appendViewParam(`/${targetSlug}/admin`);
                setStoreSlug(targetSlug);
                setView('admin');
                setAdminTab('items');
                setPortalTab('home');
                window.history.replaceState({}, '', targetUrl);
                loadData(targetSlug);
              } else {
                setStoreSlug(null);
                setShowStoreSwitcherModal(true);
                setPortalTab('home');
                window.history.replaceState({}, '', redirectUrl);
              }
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              setStoreSlug(targetSlug);
              setView('admin');
              setAdminTab('items');
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
              loadData(targetSlug);
            }
            showToast('Sesi akun terhubung dari tab lain.', 'success');
          } else if (storedToken !== token) {
            showToast('Sesi akun telah diperbarui di tab lain.', 'info');
          }
          if (desktopFetchMyQuotaRef.current) {
            desktopFetchMyQuotaRef.current(true);
          }
          fetchMyStores();
        }
      } else if (event.type === 'STORE_CHANGED') {
        if ((event.token || hasClientSessionMarker()) && !token) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        if (event.slug && event.slug !== storeSlug) {
          const rawUser = localStorage.getItem('catavor_user');
          if (rawUser) {
            try {
              const u = JSON.parse(rawUser);
              if (String(u?.id) === String(event.userId)) {
                setAdminUser(u);
                setStoreSlug(event.slug);
                loadData(event.slug);
                showToast(`Profil katalog disinkronkan ke "${event.slug}" dari tab lain`, 'info');
              }
            } catch {}
          }
        }
      }
    });

    return () => unsubscribe();
  }, [token, storeSlug, portalTab]);

  const isInvalidRoute = () => {
    const path = window.location.pathname.toLowerCase();
    if (isCatalogChooserRoute(path)) return false;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) {
      return false;
    }
    const parts = path.split('/').filter(Boolean);
    const reservedPortal = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'];
    
    if (parts.length === 0) return false;
    if (parts.length === 1) return false;
    if (parts[0] === 'register' || parts[0] === 'checkout') return false;
    if (parts[0] === 'u' && parts.length >= 2 && !reservedPortal.includes(parts[1]) && parts[1] !== 'u') {
      if (parts.length === 2) return false;
      const validStoreSubs = ['admin', 'about', 'sightings', 'articles', 'login'];
      if (validStoreSubs.includes(parts[2])) {
        return false;
      }
    }

    if (!reservedPortal.includes(parts[0])) {
      const storeSub = parts[1];
      const validStoreSubs = ['admin', 'about', 'sightings', 'articles', 'login'];
      if (validStoreSubs.includes(storeSub)) {
        return false;
      }
    }
    
    return true;
  };

  // Load Initial Data
  const syncMasterOptionsFromStore = (storePayload: any) => {
    if (!storePayload) return;
    if (storePayload.master_categories) {
      setMasterCategories(() => {
        const merged: Record<ItemCategoryType, string[]> = { ...DEFAULT_MASTER_CATEGORIES };
        (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(type => {
          const storeList = storePayload.master_categories[type];
          if (Array.isArray(storeList) && storeList.length > 0) {
            merged[type] = Array.from(new Set([...(DEFAULT_MASTER_CATEGORIES[type] || []), ...storeList]));
          }
        });
        return merged;
      });
    }
    if (storePayload.master_classes) setMasterClasses(storePayload.master_classes);
    if (storePayload.master_habitats) setMasterHabitats(storePayload.master_habitats);
    if (storePayload.master_statuses) setMasterStatuses(storePayload.master_statuses);
    if (storePayload.master_shipping_coverages) setMasterShippingCoverages(storePayload.master_shipping_coverages);
  };

  const loadData = async (overrideSlug?: string) => {
    const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    if (isCatalogChooserRoute(path) || path === '/checkout' || path.startsWith('/checkout/') || path.startsWith('/checkout?')) {
      setLoading(false);
      setIsAppInitializing(false);
      return;
    }
    const isPlatformAdminPath = !isCatalogChooserRoute(path) && (path === '/admin' || (path.startsWith('/admin/') && !isCatalogChooserRoute(path)) || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/'));
    if (isPlatformAdminPath && isPlatformAdmin(adminUser)) {
      setLoading(false);
      setIsAppInitializing(false);
      return;
    }

    setLoading(true);
    setError(null);

    const slug = overrideSlug || getStoreSlug() || storeSlug || adminUser?.store_slug;
    
    // Deduplication guard: Hindari pemanggilan loadData berulang untuk slug yang sama dalam waktu singkat (< 1200ms)
    const now = Date.now();
    if (slug && slug.toLowerCase() === desktopLastLoadedSlugRef.current && (now - desktopLastLoadedTimeRef.current < 1200) && !overrideSlug) {
      return;
    }
    if (slug) {
      desktopLastLoadedSlugRef.current = slug.toLowerCase();
      desktopLastLoadedTimeRef.current = now;
    }

    try {
      if (slug && !isReservedStoreSlug(slug)) {
        try { localStorage.setItem('catavor_active_slug', slug); } catch {}
        const isMerchantAdmin = Boolean(token || window.location.pathname.toLowerCase().includes('/admin'));
        // Fetch store-specific profile: ALWAYS force fresh (ttlMs: 0, forceFresh: true) so public viewers immediately see suspension / compliance lockdown with ZERO delay!
        const { data: settingsData } = await apiClient.swr<any>(`/u/${slug}`, {
          ttlMs: 0,
          forceFresh: true,
          slug,
          onFresh: (freshSettings) => {
            if (freshSettings?.success && freshSettings.data) {
              const store = freshSettings.data;
              const isSuspended = Boolean(store.is_suspended || freshSettings.is_suspended || store.dormancy_status === 'suspended');
              const fetched = {
                plan: store.plan || 'free',
                enable_wa_direct: store.enable_wa_direct !== undefined ? store.enable_wa_direct : true,
                enable_wa_rekber: store.enable_wa_rekber !== undefined ? store.enable_wa_rekber : true,
                whatsapp_number: store.whatsapp_number || '',
                store_slogan: store.store_slogan || 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis.',
                promo_banner: store.promo_banner || '',
                about_title: store.about_title || '',
                about_slogan: store.about_slogan || '',
                about_description: store.about_description || '',
                about_cards: store.about_cards ? JSON.stringify(store.about_cards) : '',
                about_location: store.about_location || '',
                about_hours: store.about_hours || '',
                show_hours: store.show_hours !== undefined ? Boolean(store.show_hours) : false,
                about_disclaimer: store.about_disclaimer || '',
                social_links: store.social_links ? JSON.stringify(store.social_links) : '',
                official_website: store.official_website || '',
                store_title: store.store_title || 'Catavor',
                store_logo_url: store.store_logo_url || '',
                store_theme: store.store_theme || 'navy',
                timezone: store.timezone || DEFAULT_TIMEZONE,
                default_is_comments_enabled: '0',
                default_require_comment_approval: '0',
                default_require_comment_email: '0',
                default_verify_comment_email_domain: '0',
                dormancy_status: store.dormancy_status || (isSuspended ? 'suspended' : 'active'),
                is_suspended: isSuspended,
                suspension_reason: store.suspension_reason || 'none',
                dormancy_suspended_at: store.dormancy_suspended_at || ''
              };
              setSettings(fetched);
              setSettingsForm(fetched);
              try {
                localStorage.setItem(`catavor_store_${slug.toLowerCase()}`, JSON.stringify(fetched));
                localStorage.setItem('catavor_settings', JSON.stringify(fetched));
              } catch {}
              if (isSuspended) {
                apiClient.invalidate(`/u/${slug}`);
                setFaunas([]);
                if (adminTab !== 'help' && adminTab !== 'notifications') {
                  setAdminTab('items');
                }
              }
            }
          }
        });
        
        if (settingsData && settingsData.success && settingsData.data) {
          const store = settingsData.data;
          const isSuspended = Boolean(store.is_suspended || settingsData.is_suspended || store.dormancy_status === 'suspended');
          const fetchedSettings = {
            plan: store.plan || 'free',
            enable_wa_direct: store.enable_wa_direct !== undefined ? store.enable_wa_direct : true,
            enable_wa_rekber: store.enable_wa_rekber !== undefined ? store.enable_wa_rekber : true,
            whatsapp_number: store.whatsapp_number || '',
            store_slogan: store.store_slogan || 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis.',
            promo_banner: store.promo_banner || '',
            about_title: store.about_title || '',
            about_slogan: store.about_slogan || '',
            about_description: store.about_description || '',
            about_cards: store.about_cards ? JSON.stringify(store.about_cards) : '',
            about_location: store.about_location || '',
            about_hours: store.about_hours || '',
            show_hours: store.show_hours !== undefined ? Boolean(store.show_hours) : false,
            about_disclaimer: store.about_disclaimer || '',
            social_links: store.social_links ? JSON.stringify(store.social_links) : '',
            official_website: store.official_website || '',
            store_title: store.store_title || 'Catavor',
            store_logo_url: store.store_logo_url || '',
            store_theme: store.store_theme || 'navy',
            timezone: store.timezone || DEFAULT_TIMEZONE,
            default_is_comments_enabled: '0',
            default_require_comment_approval: '0',
            default_require_comment_email: '0',
            default_verify_comment_email_domain: '0',
            dormancy_status: store.dormancy_status || (isSuspended ? 'suspended' : 'active'),
            is_suspended: isSuspended,
            suspension_reason: store.suspension_reason || 'none',
            dormancy_suspended_at: store.dormancy_suspended_at || ''
          };
          
          // Preload and convert custom store logo to Base64 in RAM/Storage FIRST
          if (fetchedSettings.store_logo_url) {
            try {
              cacheLogoAsBase64(slug, fetchedSettings.store_logo_url);
              await new Promise<void>((resolve) => {
                const img = new window.Image();
                img.onload = () => resolve();
                img.onerror = () => resolve();
                img.src = fetchedSettings.store_logo_url;
                setTimeout(resolve, 300);
              });
            } catch {}
            // Use fast Base64 data URI if available
            fetchedSettings.store_logo_url = getFastStoreLogo(slug, fetchedSettings.store_logo_url);
          }
          
          setSettings(fetchedSettings);
          setSettingsForm(fetchedSettings);
          const currentTheme = fetchedSettings.store_theme || 'navy';
          document.documentElement.setAttribute('data-theme', currentTheme);
          document.body.setAttribute('data-theme', currentTheme);
          try {
            if (slug) {
              localStorage.setItem(`catavor_store_${slug.toLowerCase()}`, JSON.stringify(fetchedSettings));
            }
            localStorage.setItem('catavor_settings', JSON.stringify(fetchedSettings));
          } catch {}
          
          syncMasterOptionsFromStore(store);

          // Fetch store-scoped products catalog with SWR
          if (isSuspended) {
            setFaunas([]);
            setCatalogMetrics({ total_items: 0, active_items: 0, archived_items: 0, out_of_stock_items: 0, low_stock_items: 0, total_categories: 0, total_value: 0, by_type: {}, by_category: {} });
            if (adminTab !== 'help' && adminTab !== 'notifications') {
              setAdminTab('items');
            }
          } else {
            // Load lightweight SQL CatalogMetrics facets & trigger server-paginated tables (zero 500-item unpaginated fetch)
            fetchCatalogMetrics(slug);
            setAdminItemsRefreshKey((prev) => prev + 1);
          }
        } else {
          // If store is 404/not found, and currently logged in as this store owner, verify if account was banned
          const isStoreOwner = Boolean(token && adminUser && slug && !isReservedStoreSlug(slug) && (
            adminUser.store_slug?.toLowerCase() === slug.toLowerCase() ||
            (adminUser as any).username?.toLowerCase() === slug.toLowerCase() ||
            (userStores && userStores.some(s => s.slug?.toLowerCase() === slug.toLowerCase()))
          ));
          if (isStoreOwner) {
            try {
              const verifyRes = await fetch(`${API_BASE}/auth/verify`, {
                credentials: 'include', headers: { 'Accept': 'application/json' }
              });
              if (verifyRes.status === 403) {
                const vData = await verifyRes.json().catch(() => ({}));
                if (vData?.code === 'ACCOUNT_BANNED' || vData?.code === 'USER_BLACKLISTED' || vData?.code === 'ALL_STORES_BANNED') {
                  handleAccountBanned(vData?.message);
                  return;
                }
              } else if (verifyRes.ok) {
                const vData = await verifyRes.json().catch(() => ({}));
                if (vData?.success && Array.isArray(vData?.stores) && vData.stores.length > 0) {
                  setUserStores(vData.stores);
                  setStoreChooserComplianceAlert({
                    type: 'banned',
                    message: `Profil katalog '${slug}' tidak dapat diakses atau telah dinonaktifkan oleh Tim Kepatuhan. Rincian telah dikirimkan ke email akun Anda. Anda dapat melanjutkan pengelolaan profil katalog Anda yang lain di bawah ini.`,
                    bannedSlug: slug
                  });
                  // RULE: Toko sebelumnya dibanned -> reset tema ke default landing page navy & reset active slug
                  document.documentElement.setAttribute('data-theme', 'navy');
                  document.body.setAttribute('data-theme', 'navy');
                  setStoreSlug(null);
                  window.history.pushState({}, '', '/catalogs');
                  setShowStoreSwitcherModal(true);
                  return;
                }
              }
            } catch {}
          }
          const emptySettings: ShopSettings = {
            whatsapp_number: '',
            store_slogan: '',
            promo_banner: '',
            store_title: 'Catavor',
            store_logo_url: '',
            store_theme: 'navy',
            default_is_comments_enabled: '1',
            default_require_comment_approval: '0',
            default_require_comment_email: '0',
            default_verify_comment_email_domain: '0'
          };
          setSettings(emptySettings);
          setSettingsForm(emptySettings);
          setFaunas([]);
          try {
            if (slug) localStorage.removeItem(`catavor_store_${slug.toLowerCase()}`);
            localStorage.removeItem('catavor_settings');
            localStorage.removeItem('catavor_active_slug');
            sessionStorage.removeItem('catavor_active_slug_selected');
          } catch {}
          document.documentElement.setAttribute('data-theme', 'navy');
          document.body.setAttribute('data-theme', 'navy');
          setError(settingsData?.message || 'Katalog / Store tidak ditemukan.');
        }
      }
    } catch (err: any) {
      console.error(err);
      if (err?.status === 404 || err?.statusCode === 404 || err?.code === 'STORE_BANNED' || err?.message?.toLowerCase().includes('tidak ditemukan') || err?.message?.toLowerCase().includes('dinonaktifkan') || err?.message?.includes('404')) {
        const emptySettings: ShopSettings = {
          whatsapp_number: '',
          store_slogan: '',
          promo_banner: '',
          store_title: 'Catavor',
          store_logo_url: '',
          store_theme: 'navy',
          default_is_comments_enabled: '1',
          default_require_comment_approval: '0',
          default_require_comment_email: '0',
          default_verify_comment_email_domain: '0'
        };
        document.documentElement.setAttribute('data-theme', 'navy');
        document.body.setAttribute('data-theme', 'navy');
        setSettings(emptySettings);
        setSettingsForm(emptySettings);
        setFaunas([]);
        try {
          if (slug) localStorage.removeItem(`catavor_store_${slug.toLowerCase()}`);
          localStorage.removeItem('catavor_settings');
          localStorage.removeItem('catavor_active_slug');
          sessionStorage.removeItem('catavor_active_slug_selected');
        } catch {}
        setError(err?.message || 'Katalog / Store tidak ditemukan.');
      } else {
        setError('Koneksi terputus. Pastikan server backend Catavor berjalan di http://localhost:8000.');
      }
    } finally {
      // If hydrating proof photo on reload (?order=...&proof=1), do NOT dismiss the initial gate
      // until the order data is fetched AND the proof image is completely preloaded into browser memory!
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const orderParam = urlParams.get('order');
        const proofParam = urlParams.get('proof');
        if (orderParam && proofParam) {
          try {
            const effectiveToken = token || getClientSessionMarker();
            const res = await fetch(`${API_BASE}/subscription/orders`, {
              headers: {
                'Accept': 'application/json',
              }
            });
            const data = await res.json();
            if (res.ok && data.success) {
              const orderList = data.data || data.orders || [];
              setInitialSubscriptionOrders(orderList);
              const matched = orderList.find((o: any) =>
                String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
                String(o.id) === orderParam
              );
              if (matched) {
                setInitialProofOrder(matched);
                const rawUrl = resolveProofImageUrl(matched, effectiveToken);
                if (rawUrl) {
                  setInitialProofUrl(rawUrl);
                  // Preload the image into browser cache so it paints on frame 0
                  await new Promise<void>((resolve) => {
                    const img = new window.Image();
                    img.src = rawUrl;
                    img.onload = () => resolve();
                    img.onerror = () => resolve();
                    setTimeout(resolve, 3500);
                  });
                }
              }
            }
          } catch (err) {
            console.error('Failed to preload subscription proof image:', err);
          }
        }
      }

      setLoading(false);
      setTimeout(() => setIsAppInitializing(false), 200);
    }
  };

  // Share store link (direct to Share / QR modal)
  // Share store link (direct to Share / QR modal)
  const handleShareStore = () => {
    setShowQRModal(true);
    const slug = storeSlug || getStoreSlug();
    if (slug) {
      window.history.pushState({}, '', view === 'admin' ? `/${slug}/admin/share` : buildPublicStorePath(slug, '/about/share'));
    }
  };

  // Report store action (direct to Report modal from public header)
  const handleReportStore = () => {
    setReportReason('');
    setReportNotes('');
    setReportEmail('');
    setReportModalData({ type: 'store' });
    void import('../../shared/reporting/reportReasons').then(({ getCatalogReportReasons }) => {
      const initialReasons = getCatalogReportReasons('store', null);
      setReportReason(prev => prev || initialReasons[0]?.id || 'other');
    });
  };

  // Share specific fauna item link
  const handleShareItem = (item: any) => {
    const itemUrl = `${window.location.origin}${buildPublicStorePath(storeSlug)}?item=${item.id}`;
    navigator.clipboard.writeText(itemUrl).then(() => {
      showToast('Tautan produk berhasil disalin ke papan klip!');
    }).catch(err => {
      console.error('Failed to copy product link: ', err);
      showToast('Gagal menyalin tautan.', 'error');
    });
  };

  // Auto-open product detail from query params on load or refresh
  useEffect(() => {
    const rawItemId = activeDetailItemIdRef.current || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('item') : null);
    if (!rawItemId) return;
    const targetId = parseInt(rawItemId, 10);
    if (isNaN(targetId) || targetId <= 0) return;

    const localPool = [...serverCatalogItems, ...(serverAdminItems || []), ...faunas];
    const foundLocal = localPool.find(f => f && f.id === targetId);
    if (foundLocal) {
      setSelectedFauna(foundLocal);
      setIsDetailActive(true);
      activeDetailItemIdRef.current = String(foundLocal.id);
    }

    // Direct fetch detail + recommendations cleanly
    fetchDetails(targetId);
  }, [storeSlug]);

  // Trigger loading store data
  useEffect(() => {
    loadData()
  }, [storeSlug])
  // Sync view state, admin tab, sub-sub-paths, settings section, public tab & open modals to browser URL pathname
  useEffect(() => {
    if (!storeSlug || error || isInvalidRoute() || showStoreSwitcherModal) return;
    const path = window.location.pathname.toLowerCase();
    if (isCatalogChooserRoute(path)) return;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
    if (isPlatformAdmin(adminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;

    let targetPath = view === 'admin' ? `/${storeSlug}` : getPublicStorePathPrefix(storeSlug);
    const params = new URLSearchParams();

    if (view === 'admin') {
      if (isSuspendedAccount) {
        if (desktopSuspendedView === 'chat') {
          targetPath += `/admin/appeal`;
        } else {
          targetPath += `/admin`;
        }
      } else if (adminTab === 'items') {
        if (showCrudModal) {
          const prodType = crudForm.product_type || 'physical';
          if (crudMode === 'create') {
            targetPath += `/admin/items/create/${prodType}`;
          } else if (crudMode === 'edit' && editId) {
            targetPath += `/admin/items/edit/${prodType}/${editId}`;
          } else {
            targetPath += `/admin/items`;
          }
        } else {
          const curP = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
          const curQ = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
          const isInitialCrudUrl = isInitialLoadRef.current && (
            curP.includes('/admin/items/create') ||
            curP.includes('/admin/items/edit') ||
            curQ?.get('action') === 'create' ||
            curQ?.get('action') === 'new' ||
            curQ?.get('action') === 'edit' ||
            Boolean(curQ?.get('edit'))
          );
          if (isInitialCrudUrl) {
            return;
          }
          targetPath += `/admin/items`;
        }
      } else if (adminTab === 'categories') {
        targetPath += `/admin/categories`;
      } else if (adminTab === 'settings') {
        const sec = settingsSubTab || 'general';
        targetPath += `/admin/settings/${sec}`;
      } else if (adminTab === 'profile') {
        if (profileSubTab === 'security') {
          targetPath += `/admin/profile/security`;
        } else if (profileSubTab === 'logs') {
          targetPath += `/admin/profile/audit-logs`;
        } else if (profileSubTab === 'danger') {
          targetPath += `/admin/profile/danger`;
        } else {
          targetPath += `/admin/profile`;
        }
      } else if (adminTab === 'policies') {
        targetPath += `/admin/policies`;
      } else if (adminTab === 'rbac') {
        targetPath += `/admin/rbac`;
      } else if (adminTab === 'portal') {
        targetPath += `/admin/portal`;
      } else if (adminTab === 'notifications') {
        targetPath += `/admin/notifications`;
        const activeNotifId = selectedNotificationDetail?.id ?? (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('id') : null) ?? (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('catavor_active_desktop_notification_id') : null);
        if (selectedNotificationDetail && activeNotifId) {
          params.set('id', String(activeNotifId));
        }
      } else if (adminTab === 'analytics') {
        targetPath += `/admin/analytics`;
      } else if (adminTab === 'ads') {
        targetPath += `/admin/ads`;
      } else if (adminTab === 'subscription') {
        targetPath += `/admin/subscription`;
        const curQ = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const curV = (curQ?.get('view') || curQ?.get('sub') || '').toLowerCase();
        const curOrder = curQ?.get('order');
        const curProof = curQ?.get('proof');
        if (curV === 'orders' || curOrder || curProof) {
          params.set('view', 'orders');
          if (curOrder) params.set('order', curOrder);
          if (curProof) params.set('proof', curProof);
        } else if (curV === 'checkout') {
          params.set('view', 'checkout');
          if (curQ?.get('plan')) params.set('plan', curQ.get('plan')!);
          if (curQ?.get('type')) params.set('type', curQ.get('type')!);
        } else if (curV === 'downgrade' || curV === 'downgrade_confirm') {
          params.set('view', 'downgrade');
          if (curQ?.get('plan')) params.set('plan', curQ.get('plan')!);
        }
      } else if (adminTab === 'help') {
        targetPath += `/admin/help`;
        const activeTicketId = selectedTicket?.id ?? sessionStorage.getItem('catavor_merchant_active_ticket_id') ?? new URLSearchParams(window.location.search).get('ticket');
        if (activeTicketId !== undefined && activeTicketId !== null && activeTicketId !== '') {
          params.set('ticket', String(activeTicketId));
        }
      } else if (adminTab === 'audit_logs') {
        targetPath += `/admin/audit-logs`;
      } else if (adminTab === 'share' || showQRModal) {
        targetPath += `/admin/share`;
      } else {
        targetPath += `/admin/items`;
      }
    } else {
      if (activePublicTab === 'about') {
        if (showQRModal) {
          targetPath += `/about/share`;
        } else {
          targetPath += `/about`;
        }
      } else if (activePublicTab === 'sightings') {
        targetPath += `/sightings`;
      }
      if (!targetPath) {
        targetPath = '/';
      }
    }

    const activeItemId = (selectedFauna && selectedFauna.id !== undefined && selectedFauna.id !== null)
      ? String(selectedFauna.id)
      : (isDetailActive && activeDetailItemIdRef.current ? activeDetailItemIdRef.current : null);

    if (activeItemId && !showCrudModal) {
      params.set('item', activeItemId);
    }

    const curSearchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const curViewParam = curSearchParams?.get('view');
    if (curViewParam === 'desktop' && !params.has('view')) {
      params.set('view', 'desktop');
    }

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const fullTarget = `${targetPath}${queryString}`;

    if (window.location.pathname + window.location.search !== fullTarget) {
      const isModalTransition = Boolean(
        showCrudModal ||
        showQRModal ||
        window.location.pathname.includes('/create/') ||
        window.location.pathname.includes('/edit/') ||
        window.location.pathname.includes('/share')
      );
      const samePath = window.location.pathname.toLowerCase() === targetPath.toLowerCase();
      const samePrimaryQuery = (
        (curSearchParams?.get('item') || '') === (params.get('item') || '') &&
        (curSearchParams?.get('id') || '') === (params.get('id') || '') &&
        (curSearchParams?.get('ticket') || '') === (params.get('ticket') || '') &&
        (curSearchParams?.get('order') || '') === (params.get('order') || '') &&
        (curSearchParams?.get('proof') || '') === (params.get('proof') || '') &&
        ((curSearchParams?.get('view') === 'desktop' ? '' : (curSearchParams?.get('view') || '')) ===
          (params.get('view') === 'desktop' ? '' : (params.get('view') || '')))
      );

      // Canonical rule: pushState ONLY for explicit user-initiated navigation to a distinct route.
      // popstate traversal, initial mount, modal sync, and same-route query normalization must NEVER push.
      const isUserInitiated = isUserNavRef.current && !isPopStateRef.current && !isInitialLoadRef.current;
      if (isPopStateRef.current || isModalTransition || !isUserInitiated || (samePath && samePrimaryQuery)) {
        window.history.replaceState(
          { view, adminTab, settingsSubTab, profileSubTab, activePublicTab, item: selectedFauna?.id, ticket: selectedTicket?.id, notifId: selectedNotificationDetail?.id },
          '',
          fullTarget
        );
      } else {
        window.history.pushState(
          { view, adminTab, settingsSubTab, profileSubTab, activePublicTab, item: selectedFauna?.id, ticket: selectedTicket?.id, notifId: selectedNotificationDetail?.id },
          '',
          fullTarget
        );
      }
    }

    // Canonical reset after reconciliation: consume one-shot flags so the next
    // state-driven render does not mistakenly re-treat this as a user navigation.
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
    }
    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
    }
    isUserNavRef.current = false;
  }, [view, adminTab, isSuspendedAccount, desktopSuspendedView, settingsSubTab, profileSubTab, showQRModal, showCrudModal, crudMode, editId, activePublicTab, isDetailActive, selectedFauna, selectedTicket, selectedNotificationDetail, storeSlug, error, showStoreSwitcherModal]);

  // Sync Onboarding & Portal State to Industry Standard Clean URLs (/ , /login , /register/step-X)
  useEffect(() => {
    if (storeSlug || error || isInvalidRoute() || showStoreSwitcherModal) return;
    const path = window.location.pathname.toLowerCase();
    if (isCatalogChooserRoute(path)) return;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
    if (token && isPlatformAdmin(adminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;

    sessionStorage.setItem('catavor_portal_tab', portalTab);
    sessionStorage.setItem('catavor_register_step', String(registerStep ?? 1));
    sessionStorage.setItem('catavor_register_plan', registerPlan);
    persistSafeRegistrationDraft(registerForm);

    const targetPath = resolvePortalTabPath({
      portalTab,
      currentPath: path,
      registerStep,
      registerPlan,
      registerBillingCycle,
      hasCheckoutDraft: hasRegistrationCheckoutDraft(registerForm),
    });

    const currentFull = window.location.pathname + window.location.search;

    if (currentFull !== targetPath) {
      const isUserInitiated = isUserNavRef.current && !isPopStateRef.current && !isInitialLoadRef.current;
      if (isPopStateRef.current || !isUserInitiated) {
        window.history.replaceState(
          { tab: portalTab, step: registerStep, plan: registerPlan },
          '',
          targetPath
        );
      } else {
        window.history.pushState(
          { tab: portalTab, step: registerStep, plan: registerPlan },
          '',
          targetPath
        );
      }
    }

    // Canonical reset for onboarding/portal: consume one-shot flags after reconciliation
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
    }
    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
    }
    isUserNavRef.current = false;
  }, [portalTab, registerStep, registerPlan, registerBillingCycle, registerForm, storeSlug, error]);

  // Reset displayLimit on search or filter change
  useEffect(() => {
    setDisplayLimit(12)
  }, [search, classFilter, habitatFilter, productTypeFilter, sortBy])

  // Responsive Server-Side Infinite Scroll Event Listener (Auto-scroll for first 3 pages)
  useEffect(() => {
    const handleScroll = () => {
      if (isDetailActive || isFetchingMore || isCatalogLoading) return;
      if (!serverPagination.hasNext) return;
      // After page 3 (48 items), pause auto-scroll to allow access to footer, user can click "Muat Lebih Banyak"
      if (serverPagination.currentPage >= 4) return;

      const threshold = 350;
      const position = window.innerHeight + window.scrollY;
      const limit = document.documentElement.scrollHeight - threshold;
      if (position >= limit) {
        fetchServerCatalog(serverPagination.currentPage + 1, true);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isDetailActive, isFetchingMore, isCatalogLoading, serverPagination, fetchServerCatalog]);

  // Smart Sticky Filter & Preview Bar Auto-Hide on Scroll Down & Reveal on Scroll Up
  useEffect(() => {
    let accumulatedUp = 0;
    let accumulatedDown = 0;
    let rafId: number | null = null;

    const handleSmartFilterScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (isDetailActive || view === 'catalog') return;
        const currentScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;

        // Always visible when near top of page
        if (currentScrollY <= 30) {
          setIsFilterHidden(false);
          accumulatedUp = 0;
          accumulatedDown = 0;
          lastFilterScrollYRef.current = currentScrollY;
          return;
        }

        const delta = currentScrollY - lastFilterScrollYRef.current;

        if (delta > 0) {
          // User is scrolling DOWN
          accumulatedUp = 0;
          accumulatedDown += delta;
          if (accumulatedDown > 10) {
            setIsFilterHidden(true);
          }
        } else if (delta < 0) {
          // User is scrolling UP (instant reveal on slight scroll up)
          accumulatedDown = 0;
          accumulatedUp += Math.abs(delta);
          if (accumulatedUp > 5) {
            setIsFilterHidden(false);
          }
        }

        lastFilterScrollYRef.current = currentScrollY;
      });
    };

    window.addEventListener('scroll', handleSmartFilterScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleSmartFilterScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isDetailActive, view]);

  // Sync profile form when user state loads
  useEffect(() => {
    if (adminUser) {
      setProfileForm(prev => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email
      }))
      setFirstPasswordForm(prev => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email
      }))
    }
  }, [adminUser])

  // Real Google OAuth 2.0 SSO Handler (Google Accounts Popup Window & GSI API)
  const processGoogleUserPayload = async (googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) => {
    try {
      if (!googleUser.email && !googleUser.token && !googleUser.credential) {
        showToast('Gagal mendapatkan informasi email dari Google. Pastikan izin akses profil disetujui.', 'error');
        return;
      }

      const currentRequestedSlug = getStoreSlug();
      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
      const isPlatformAdminPortal = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
      const authPortal = isPlatformAdminPortal ? 'admin' : 'merchant';

      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Portal': authPortal,
          ...(currentRequestedSlug ? { 'X-Store-Slug': currentRequestedSlug } : {})
        },
        body: JSON.stringify({
          email: googleUser.email || '',
          name: googleUser.name || '',
          google_id: googleUser.google_id || '',
          avatar: googleUser.avatar || '',
          token: googleUser.token || '',
          credential: googleUser.credential || '',
          portal: authPortal,
          store_slug: currentRequestedSlug || '',
          plan: registerPlan,
          timezone: (await import('../../shared/timezone/timezoneHelpers')).detectBrowserTimezone()
        })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        if (data.mfa_required && data.challenge) {
          setMfaChallenge({
            challenge: data.challenge,
            email: data.user?.email || googleUser.email || 'akun Anda',
            slug: currentRequestedSlug || '',
          });
          return;
        }
        if ((data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
          setMfaSetupPending({
            setupToken: data.setup_token,
            email: data.user?.email || googleUser.email || 'staf pengelola',
            slug: currentRequestedSlug || '',
          });
          return;
        }
        if (data.success && !data.requires_store_info && data.user && (data.user.store_slug || data.active_store?.slug || isPlatformAdmin(data.user))) {
          // Existing User with complete store -> Immediate Auto Login to Admin Dashboard
          desktopLastTokenCheckTimeRef.current = Date.now();
          desktopVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
          markClientSessionActive();
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          if (data.stores) {
            localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
            setUserStores(data.stores);
          }
          localStorage.setItem('catavor_password_changed', 'true');
          const userTheme = data.active_store?.store_theme || data.user.store_theme || 'navy';
          document.documentElement.setAttribute('data-theme', userTheme);
          document.body.setAttribute('data-theme', userTheme);
          setToken(COOKIE_SESSION_MARKER);
          setAdminUser(data.user);
          setIsPasswordChanged(true);

          if (isPlatformAdmin(data.user)) {
            setStoreSlug(null);
            setPortalTab('home');
            setView('admin');
            window.history.pushState({}, '', '/admin');
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            showToast('Selamat datang di Platform Console!', 'success');
            return;
          }

          // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
          if (currentRequestedSlug) {
            sessionStorage.removeItem('catavor_auth_redirect');
            const targetSlug = currentRequestedSlug;
            saveUserActiveSlug(data.user.id, targetSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(targetSlug);
            setIsFirstTimeLogin(false);
            setShowStoreSwitcherModal(false);
            setPortalTab('home');
            setView('admin');
            setAdminTab('items');
            window.history.pushState({}, '', `/${targetSlug}/admin/items`);
            loadData(targetSlug);
            showToast(`Selamat datang di ${data.active_store?.store_title || targetSlug}!`, 'success');
            return;
          }

          // Case 2: General login from root /login
          const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
          if (availableStores.length === 1 && availableStores[0]?.slug) {
            const singleSlug = availableStores[0].slug;
            saveUserActiveSlug(data.user.id, singleSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(singleSlug);
            setIsFirstTimeLogin(false);
            setShowStoreSwitcherModal(false);
            setPortalTab('home');
            setView('admin');
            setAdminTab('items');
            window.history.pushState({}, '', `/${singleSlug}/admin/items`);
            loadData(singleSlug);
            showToast(`Selamat datang di ${availableStores[0].store_title || singleSlug}!`, 'success');
            return;
          }

          // Case 3: Merchant with >= 2 stores - Check if user has a remembered active store
          const rememberedSlug = getSavedUserSlug(data.user.id);
          if (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug)) {
            saveUserActiveSlug(data.user.id, rememberedSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            setStoreSlug(rememberedSlug);
            setIsFirstTimeLogin(false);
            setShowStoreSwitcherModal(false);
            setPortalTab('home');
            setView('admin');
            setAdminTab('items');
            window.history.pushState({}, '', `/${rememberedSlug}/admin/items`);
            loadData(rememberedSlug);
            const matchedStore = availableStores.find((s: any) => s.slug === rememberedSlug);
            showToast(`Selamat datang kembali di ${matchedStore?.store_title || rememberedSlug}!`, 'success');
            return;
          }

          let redirectRestored = false;
          try {
            const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
            if (savedRedirect) {
              sessionStorage.removeItem('catavor_auth_redirect');
              const parsed = JSON.parse(savedRedirect);
              if (parsed.path && parsed.path.includes('/admin')) {
                window.history.pushState({}, '', parsed.path);
                setView('admin');
                if (parsed.tab) setAdminTab(parsed.tab);
                if (parsed.settingsSubTab) setSettingsSubTab(parsed.settingsSubTab);
                redirectRestored = true;
                const pathSlug = parsed.path.split('/').filter(Boolean)[0];
                if (pathSlug && !isReservedStoreSlug(pathSlug)) {
                  saveUserActiveSlug(data.user.id, pathSlug);
                  broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
                  setStoreSlug(pathSlug);
                  loadData(pathSlug);
                }
              }
            }
          } catch (e) {}

          if (!redirectRestored) {
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            try {
              sessionStorage.removeItem('catavor_active_slug_selected');
            } catch {}
            setStoreSlug(null);
            setIsFirstTimeLogin(true);
            setShowStoreSwitcherModal(true);
            setStoreChooserComplianceAlert(null);
            document.documentElement.setAttribute('data-theme', 'navy');
            document.body.setAttribute('data-theme', 'navy');
            window.history.pushState({}, '', '/catalogs');
            fetchMyStores();
            showToast('Silakan pilih profil katalog yang ingin Anda kelola.', 'info');
          }
        } else {
          // New User OR User without completed store_slug -> Redirect to Store Setup Screen (Step 2)
          if (data.user) {
            markClientSessionActive();
            localStorage.setItem('catavor_user', JSON.stringify(data.user));
            setToken(COOKIE_SESSION_MARKER);
            setAdminUser(data.user);
          }
          const userEmail = data.google_data?.email || data.user?.email || googleUser.email;
          const userName = data.google_data?.name || data.user?.name || googleUser.name;
          const userGoogleId = data.google_data?.google_id || data.user?.google_id || googleUser.google_id;
          const userAvatar = data.google_data?.avatar || data.user?.avatar || googleUser.avatar;
          const googleRegToken = data.google_registration_token || data.google_data?.google_registration_token || '';

          const updatedForm = {
            name: userName,
            email: userEmail,
            password: '',
            google_id: userGoogleId,
            google_registration_token: googleRegToken,
            avatar: userAvatar,
            store_name: '',
            store_slug: ''
          };
          setRegisterForm(updatedForm);
          persistSafeRegistrationDraft(updatedForm);
          setStoreSlug('');
          setRegisterStep(2);
          setPortalTab('register');
          window.history.pushState({ tab: 'register', step: 2 }, '', '/register/step-2');
          showToast('Otentikasi Google Berhasil! Silakan lengkapi Informasi Katalog & Link Username Anda di Langkah 2.', 'info');
        }
      } else {
        showToast(data.message || 'Gagal otentikasi Google SSO.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Terjadi kesalahan saat otentikasi Google SSO.', 'error');
    }
  };

  const handleGoogleSSO = () => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || String(platformSettings?.google_client_id || '').trim() || (window as any).GOOGLE_CLIENT_ID || '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

    // 1. Try Google Identity Services GSI Token Client SDK
    if ((window as any).google?.accounts?.oauth2) {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: async (tokenResponse: any) => {
            if (tokenResponse.access_token) {
              try {
                const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                });
                if (userInfoRes.ok) {
                  const googleUser = await userInfoRes.json();
                  if (googleUser && googleUser.email) {
                    processGoogleUserPayload({
                      email: googleUser.email,
                      name: googleUser.name,
                      google_id: googleUser.sub,
                      avatar: googleUser.picture,
                      token: tokenResponse.access_token
                    });
                    return;
                  }
                }
                // Backend fallback using access token directly
                processGoogleUserPayload({
                  email: '',
                  name: '',
                  google_id: '',
                  token: tokenResponse.access_token
                });
              } catch (err) {
                console.error('UserInfo fetch failed:', err);
                processGoogleUserPayload({
                  email: '',
                  name: '',
                  google_id: '',
                  token: tokenResponse.access_token
                });
              }
            }
          }
        });
        client.requestAccessToken();
        return;
      } catch (err) {
        console.warn('GSI Token Client init error, switching to OAuth Popup:', err);
      }
    }

    // 2. Real Google OAuth 2.0 Popup Window with State Nonce (RFC 6749 CSRF Prevention)
    const redirectUri = encodeURIComponent(window.location.origin);
    const scope = encodeURIComponent('email profile openid');
    const oauthState = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem('catavor_oauth_state', oauthState); } catch (_) {}
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${googleClientId}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}&state=${oauthState}`;
    
    const width = 520;
    const height = 640;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    
    const popup = window.open(authUrl, 'google_oauth_popup', `width=${width},height=${height},left=${left},top=${top}`);

    if (!popup) {
      alert('Popup diblokir oleh browser Anda. Silakan izinkan popup untuk login dengan Google.');
      return;
    }

    const checkPopup = setInterval(() => {
      try {
        if (!popup) {
          clearInterval(checkPopup);
          return;
        }

        let isClosed = false;
        try {
          isClosed = popup.closed;
        } catch (_) {}

        if (isClosed) {
          clearInterval(checkPopup);
          return;
        }

        let currentHref = '';
        try {
          currentHref = popup.location?.href || '';
        } catch (_) {
          // Cross-origin restriction while on accounts.google.com is normal
        }

        if (currentHref && currentHref.includes('access_token=')) {
          const hash = popup.location.hash.substring(1);
          const params = new URLSearchParams(hash);
          const accessToken = params.get('access_token');
          const returnedState = params.get('state');
          try { popup.close(); } catch (_) {}
          clearInterval(checkPopup);

          if (!validateStrictOAuthState(returnedState)) {
            console.error('OAuth state CSRF validation failed');
            return;
          }

          if (accessToken) {
            fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${accessToken}` }
            })
            .then(async (res) => {
              if (res.ok) {
                const googleUser = await res.json();
                if (googleUser && googleUser.email) {
                  processGoogleUserPayload({
                    email: googleUser.email,
                    name: googleUser.name,
                    google_id: googleUser.sub,
                    avatar: googleUser.picture,
                    token: accessToken
                  });
                  return;
                }
              }
              // Backend fallback using access token directly
              processGoogleUserPayload({
                email: '',
                name: '',
                google_id: '',
                token: accessToken
              });
            })
            .catch(err => {
              console.error(err);
              processGoogleUserPayload({
                email: '',
                name: '',
                google_id: '',
                token: accessToken
              });
            });
          }
        }
      } catch (e) {
        // Cross-origin check before OAuth redirect is expected
      }
    }, 400);
  };

  // Listen for Google OAuth callback from popup message, BroadcastChannel, localStorage, or direct hash redirect
  useEffect(() => {
    let processedToken: string | null = null;

    const handleOAuthToken = async (accessToken: string) => {
      if (!accessToken || accessToken === processedToken) return;
      processedToken = accessToken;
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (res.ok) {
          const googleUser = await res.json();
          if (googleUser && googleUser.email) {
            processGoogleUserPayload({
              email: googleUser.email,
              name: googleUser.name,
              google_id: googleUser.sub,
              avatar: googleUser.picture,
              token: accessToken
            });
            return;
          }
        }
      } catch (err) {
        console.error('Failed to fetch userinfo from Google token:', err);
      }
      processGoogleUserPayload({
        email: '',
        name: '',
        google_id: '',
        token: accessToken
      });
    };

    const validateOAuthState = (returnedState: string | null): boolean => {
      const ok = validateStrictOAuthState(returnedState);
      if (!ok) {
        console.error('OAuth state CSRF validation failed');
      }
      return ok;
    };

    // 1. window message listener (from popup opener.postMessage)
    const handleAuthMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'CATAVOR_GOOGLE_AUTH_CALLBACK') {
        const hash = event.data.hash ? event.data.hash.replace(/^#/, '') : '';
        const search = event.data.search ? event.data.search.replace(/^\?/, '') : '';
        const params = new URLSearchParams(hash || search);
        const accessToken = params.get('access_token');
        const state = params.get('state') || event.data.state || null;
        if (accessToken) {
          if (!validateOAuthState(state)) return;
          handleOAuthToken(accessToken);
        }
      }
    };
    window.addEventListener('message', handleAuthMessage);

    // 2. BroadcastChannel listener (works across all windows/popups even without opener)
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('catavor_oauth_channel');
        bc.onmessage = (event) => {
          if (event.data?.type === 'CATAVOR_GOOGLE_AUTH_CALLBACK') {
            const hash = event.data.hash ? event.data.hash.replace(/^#/, '') : '';
            const search = event.data.search ? event.data.search.replace(/^\?/, '') : '';
            const params = new URLSearchParams(hash || search);
            const accessToken = params.get('access_token');
            const state = params.get('state') || event.data.state || null;
            if (accessToken) {
              if (!validateOAuthState(state)) return;
              handleOAuthToken(accessToken);
            }
          }
        };
      } catch (_) {}
    }

    // 3. localStorage storage event listener (cross-window fallback)
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'catavor_oauth_broadcast' && e.newValue) {
        purgeOAuthBroadcastStorage();
        try {
          const payload = JSON.parse(e.newValue);
          if (payload && (payload.hash || payload.search)) {
            const hash = payload.hash ? payload.hash.replace(/^#/, '') : '';
            const search = payload.search ? payload.search.replace(/^\?/, '') : '';
            const params = new URLSearchParams(hash || search);
            const accessToken = params.get('access_token');
            const state = params.get('state') || payload.state || null;
            if (accessToken) {
              if (!validateOAuthState(state)) return;
              handleOAuthToken(accessToken);
            }
          }
        } catch (_) {}
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // 4. Direct window hash redirect
    if (window.location.hash && window.location.hash.includes('access_token=')) {
      const hash = window.location.hash.replace(/^#/, '');
      const params = new URLSearchParams(hash);
      const accessToken = params.get('access_token');
      const state = params.get('state');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (accessToken) {
        if (!validateOAuthState(state)) return;
        handleOAuthToken(accessToken);
      }
    }

    return () => {
      window.removeEventListener('message', handleAuthMessage);
      window.removeEventListener('storage', handleStorageEvent);
      if (bc) {
        try { bc.close(); } catch (_) {}
      }
    };
  }, []);

  const handleRegisterSubmit = async (e?: React.FormEvent, vToken?: string) => {
    if (e) e.preventDefault();
    if (!agreeTerms) {
      setAgreeTermsError(true);
      showToast('Silakan centang persetujuan Syarat & Ketentuan serta Kebijakan Privasi terlebih dahulu.', 'error');
      return;
    }
    setAgreeTermsError(false);
    if (registerPlan === 'pro_starter' || registerPlan === 'pro_business') {
      // Defer API registration & token storage until checkout submission!
      setPortalTab('checkout');
      return;
    }

    const finalizeRegistration = async (resolvedToken?: string) => {
      setRegisterLoading(true);
      setRegisterError(null);

      try {
        let effectiveGoogleId = registerForm.google_id;
        if (!effectiveGoogleId) {
          try {
            const u = localStorage.getItem('catavor_user');
            if (u) {
              const parsedU = JSON.parse(u);
              if (parsedU.google_id) effectiveGoogleId = parsedU.google_id;
            }
          } catch {}
        }

        const candidateToken = !effectiveGoogleId
          ? (resolvedToken || getStoredRegistrationToken(registerForm.email) || (verificationToken && !getStoredRegistrationToken(registerForm.email) ? '' : verificationToken))
          : '';
        if (!effectiveGoogleId && !candidateToken) {
          const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
          if (!otpRes.ok && otpRes.status !== 429) {
            setRegisterError(otpRes.message);
            return;
          }
          setRegOtpNotice(otpRes.status === 429 ? otpRes.message : null);
          setRegOTPCooldown(otpRes.ok ? 60 : 30);
          setRegOtpNextAction('free_submit');
          setShowRegOTPModal(true);
          return;
        }

        const res = await fetch(`${API_BASE}/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            ...registerForm,
            google_id: effectiveGoogleId || undefined,
            plan: 'free',
            payment_status: 'none',
            verification_token: !effectiveGoogleId ? candidateToken : undefined,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setVerificationToken('');
          clearRegistrationDrafts();
          markClientSessionActive();
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          if (data.stores) {
            localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
            setUserStores(data.stores);
          }
          localStorage.setItem('catavor_password_changed', 'true');
          
          const initialTheme = data.user?.store_theme || 'navy';
          document.documentElement.setAttribute('data-theme', initialTheme);
          document.body.setAttribute('data-theme', initialTheme);
          setSettingsForm(prev => ({ ...prev, store_theme: initialTheme }));

          setToken(COOKIE_SESSION_MARKER);
          setAdminUser(data.user);
          setIsPasswordChanged(true);
          setRegisterForm({ name: '', email: '', password: '', store_name: '', store_slug: '' });
          if (data.user?.store_slug) {
            saveUserActiveSlug(data.user.id, data.user.store_slug);
            localStorage.setItem('catavor_active_slug', data.user.store_slug);
            try { sessionStorage.setItem('catavor_active_slug_selected', data.user.store_slug); } catch {}
          }
          setStoreSlug(data.user.store_slug);
          setPortalTab('home');
          setView('admin');
          setAdminTab('items');
          window.history.pushState({}, '', appendViewParam(`/${data.user.store_slug}/admin/items`));
          broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user?.id || '0', token: COOKIE_SESSION_MARKER });
          loadData(data.user.store_slug);
          fetchMyQuota();
          fetchNotificationsFromBackend(1, false);
          showToast('Selamat Datang! Akun dan katalog usaha Anda berhasil dibuat.');
        } else {
          if (!effectiveGoogleId && isVerificationTokenErrorResponse(res.status, data?.message)) {
            clearStoredRegistrationToken();
            setVerificationToken('');
            const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
            setRegOtpNotice(otpRes.ok ? data.message : otpRes.message);
            setRegOTPCooldown(otpRes.ok ? 60 : 30);
            setRegOtpNextAction('free_submit');
            setShowRegOTPModal(true);
            return;
          }
          if (data.errors) {
            const firstErr = Object.values(data.errors)[0] as string[];
            setRegisterError(firstErr[0] || 'Gagal mendaftar.');
          } else {
            setRegisterError(data.message || 'Registrasi gagal.');
          }
        }
      } catch (err) {
        console.error(err);
        setRegisterError('Koneksi terputus. Pastikan server backend Catavor aktif.');
      } finally {
        setRegisterLoading(false);
      }
    };

    await finalizeRegistration(vToken);
  };

  const processCheckoutSubmission = async (isFreeCoupon: boolean) => {
    setRegisterLoading(true);
    setRegisterError(null);
    try {
      let effectiveGoogleId = registerForm.google_id;
      if (!effectiveGoogleId) {
        try {
          const u = localStorage.getItem('catavor_user');
          if (u) {
            const parsedU = JSON.parse(u);
            if (parsedU.google_id) effectiveGoogleId = parsedU.google_id;
          }
        } catch {}
      }

      const payload = {
        ...registerForm,
        google_id: effectiveGoogleId || undefined,
        plan: registerPlan,
        billing_cycle: registerBillingCycle,
        coupon_code: appliedCoupon?.code || '',
        payment_method: paymentMethod,
        payment_status: isFreeCoupon ? 'approved' : 'pending_approval',
        payment_proof_url: isFreeCoupon ? null : paymentProofPreview,
        verification_token: verificationToken || undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };

      const res = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        markClientSessionActive();
        localStorage.setItem('catavor_user', JSON.stringify(data.user));
        if (data.stores && Array.isArray(data.stores)) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
        }
        if (data.user?.store_slug) {
          localStorage.setItem('catavor_active_slug', data.user.store_slug);
        }
        localStorage.setItem('catavor_password_changed', 'true');

        const initialTheme = data.user?.store_theme || 'navy';
        document.documentElement.setAttribute('data-theme', initialTheme);
        document.body.setAttribute('data-theme', initialTheme);
        setSettingsForm(prev => ({ ...prev, store_theme: initialTheme }));

        setToken(COOKIE_SESSION_MARKER);
        setAdminUser(data.user);
        setIsPasswordChanged(true);
        if (data.user?.store_slug) {
          setStoreSlug(data.user.store_slug);
          window.history.pushState({}, '', `/${data.user.store_slug}/admin/items`);
          loadData(data.user.store_slug);
        }

        if (data.payment_url) {
          window.location.href = data.payment_url;
          return;
        }
        if (data.requires_payment_action) {
          showToast('Tautan bayar belum siap. Cek menu Langganan', 'error');
          return;
        }

        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        setShowPaymentSuccessModal(true);
        fetchMyQuota();
        fetchNotificationsFromBackend(1, false);
      } else {
        if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[];
          showToast(firstErr[0] || 'Gagal memproses pendaftaran.', 'error');
        } else {
          showToast(data.message || 'Pendaftaran gagal.', 'error');
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Koneksi terputus. Pastikan server backend Catavor aktif.', 'error');
    } finally {
      setRegisterLoading(false);
    }
  };

  // Dedicated Navigation for Multi-Step Registration & Checkout Flow (Desktop)
  // Ensures deterministic step transitions (Checkout -> Step 3 -> Step 2 -> Step 1 -> Home)
  // without relying on unpredictable browser history stack traversal that could bounce back to Checkout.
  const goToRegisterStep = (targetStep: 1 | 2 | 3) => {
    setRegisterStep(targetStep);
    setPortalTab('register');
    const targetUrl = targetStep === 1 
      ? '/register' 
      : targetStep === 2 
        ? '/register/step-2' 
        : `/register/step-3${registerPlan !== 'free' ? '?plan=' + registerPlan : ''}`;
    
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        { tab: 'register', step: targetStep, plan: registerPlan, billing: registerBillingCycle },
        '',
        targetUrl
      );
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  };

  const handleBackToPlanSelect = () => {
    goToRegisterStep(3);
  };

  const handleOpenPolicy = (type: 'terms' | 'privacy' | 'acceptable_use') => {
    setPreviousPortalTab('register');
    sessionStorage.setItem('catavor_policy_return_tab', 'register');
    sessionStorage.setItem('catavor_policy_return_step', String(registerStep || 3));
    sessionStorage.setItem('catavor_policy_return_plan', registerPlan);
    isUserNavRef.current = true;

    const currentStepUrl = registerStep === 1 
      ? '/register' 
      : registerStep === 2 
        ? '/register/step-2' 
        : `/register/step-3${registerPlan !== 'free' ? '?plan=' + registerPlan : ''}`;

    if (typeof window !== 'undefined') {
      window.history.replaceState(
        { tab: 'register', step: registerStep || 3, plan: registerPlan, billing: registerBillingCycle },
        '',
        currentStepUrl
      );

      const targetPolicyUrl = type === 'terms' ? '/terms' : type === 'privacy' ? '/privacy' : '/acceptable-use';
      window.history.pushState(
        { tab: type, fromTab: 'register', fromStep: registerStep || 3, plan: registerPlan },
        '',
        targetPolicyUrl
      );
    }

    setPortalTab(type);
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  };

  const handlePolicyBack = () => {
    const returnTab = sessionStorage.getItem('catavor_policy_return_tab');
    const returnStep = sessionStorage.getItem('catavor_policy_return_step');

    if (returnTab === 'register') {
      sessionStorage.removeItem('catavor_policy_return_tab');
      sessionStorage.removeItem('catavor_policy_return_step');
      sessionStorage.removeItem('catavor_policy_return_plan');
      const targetStep = (Number(returnStep) === 1 ? 1 : Number(returnStep) === 2 ? 2 : 3) as 1 | 2 | 3;
      goToRegisterStep(targetStep);
      return;
    }

    smartBack(() => setPortalTab('home'));
  };

  const handleCancelCheckout = () => {
    try {
      sessionStorage.removeItem('catavor_register_form');
      sessionStorage.removeItem('catavor_register_plan');
      sessionStorage.removeItem('catavor_register_billing');
      sessionStorage.removeItem('catavor_applied_coupon');
      sessionStorage.removeItem('catavor_payment_method');
      sessionStorage.removeItem('catavor_portal_tab');
      sessionStorage.removeItem('catavor_register_step');
    } catch {}
    setRegisterForm({ name: '', email: '', password: '', store_name: '', store_slug: '' });
    setRegisterStep(1);
    setAppliedCoupon(null);
    setPaymentProofPreview(null);
    setPortalTab('home');
    window.history.pushState(null, '', '/');
  };

  // Menyelesaikan sesi login setelah kredensial valid: dipakai jalur password maupun MFA.
  const finalizeLogin = (data: any, currentRequestedSlug: string | null) => {
      desktopLastTokenCheckTimeRef.current = Date.now();
      desktopVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
      markClientSessionActive()
      localStorage.setItem('catavor_user', JSON.stringify(data.user))
      if (data.stores) {
        localStorage.setItem('catavor_stores', JSON.stringify(data.stores))
        setUserStores(data.stores)
      }
      const isPassChanged = Boolean(
        data.user?.email === 'admin@catavor.local' && (data.is_password_changed === false || data.user?.is_password_changed === false)
          ? false
          : true
      );
      localStorage.setItem('catavor_password_changed', isPassChanged ? 'true' : 'false');
      const loginTheme = data.active_store?.store_theme || data.user?.store_theme || 'navy';
      document.documentElement.setAttribute('data-theme', loginTheme);
      document.body.setAttribute('data-theme', loginTheme);
      setSettingsForm(prev => ({ ...prev, store_theme: loginTheme }));

      setToken(COOKIE_SESSION_MARKER)
      setAdminUser(data.user)
      setIsPasswordChanged(isPassChanged)
      setLoginForm({ email: '', password: '' })

      if (isPlatformAdmin(data.user)) {
        setStoreSlug(null);
        setPortalTab('home');
        setView('admin');
        window.history.pushState({}, '', '/admin');
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        showToast('Selamat datang di Platform Console!', 'success');
        return;
      }

      // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
      if (currentRequestedSlug) {
        sessionStorage.removeItem('catavor_auth_redirect');
        const targetSlug = currentRequestedSlug;
        saveUserActiveSlug(data.user.id, targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(targetSlug);
        setIsFirstTimeLogin(false);
        setShowStoreSwitcherModal(false);
        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        window.history.pushState({}, '', `/${targetSlug}/admin/items`);
        loadData(targetSlug);
        showToast(`Selamat datang di ${data.active_store?.store_title || targetSlug}!`, 'success');
        return;
      }

      // Case 2: General login from root /login
      const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
      if (availableStores.length === 1 && availableStores[0]?.slug) {
        const singleSlug = availableStores[0].slug;
        saveUserActiveSlug(data.user.id, singleSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(singleSlug);
        setIsFirstTimeLogin(false);
        setShowStoreSwitcherModal(false);
        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        window.history.pushState({}, '', `/${singleSlug}/admin/items`);
        loadData(singleSlug);
        showToast(`Selamat datang di ${availableStores[0].store_title || singleSlug}!`, 'success');
        return;
      }

      // Case 3: Merchant with >= 2 stores - Check if user has a remembered active store
      const rememberedSlug = getSavedUserSlug(data.user.id);
      if (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug)) {
        saveUserActiveSlug(data.user.id, rememberedSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(rememberedSlug);
        setIsFirstTimeLogin(false);
        setShowStoreSwitcherModal(false);
        setPortalTab('home');
        setView('admin');
        setAdminTab('items');
        window.history.pushState({}, '', `/${rememberedSlug}/admin/items`);
        loadData(rememberedSlug);
        const matchedStore = availableStores.find((s: any) => s.slug === rememberedSlug);
        showToast(`Selamat datang kembali di ${matchedStore?.store_title || rememberedSlug}!`, 'success');
        return;
      }

      let redirectRestored = false;
      try {
        const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
        if (savedRedirect) {
          sessionStorage.removeItem('catavor_auth_redirect');
          const parsed = JSON.parse(savedRedirect);
          if (parsed.path && parsed.path.includes('/admin')) {
            window.history.pushState({}, '', parsed.path);
            setView('admin');
            if (parsed.tab) setAdminTab(parsed.tab);
            if (parsed.settingsSubTab) setSettingsSubTab(parsed.settingsSubTab);
            redirectRestored = true;
            const pathSlug = parsed.path.split('/').filter(Boolean)[0];
            if (pathSlug && !isReservedStoreSlug(pathSlug)) {
              saveUserActiveSlug(data.user.id, pathSlug);
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
              setStoreSlug(pathSlug);
              loadData(pathSlug);
            }
          }
        }
      } catch (e) {}

      if (!redirectRestored) {
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        try {
          sessionStorage.removeItem('catavor_active_slug_selected');
        } catch {}
        setStoreSlug(null);
        setIsFirstTimeLogin(true);
        setShowStoreSwitcherModal(true);
        setStoreChooserComplianceAlert(null);
        document.documentElement.setAttribute('data-theme', 'navy');
        document.body.setAttribute('data-theme', 'navy');
        window.history.pushState({}, '', '/catalogs');
        fetchMyStores();
        showToast('Silakan pilih profil katalog yang ingin Anda kelola.', 'info');
      }
  }

  const handleMFAVerified = (data: any) => {
    const pending = mfaChallenge;
    setMfaChallenge(null);
    if (!pending || !data?.user) { setLoginError('Respons verifikasi tidak lengkap. Silakan login ulang.'); return; }
    finalizeLogin(data, pending.slug);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError(null)
    const { validateLoginFields, focusFieldByKey } = await import('../../shared/validation/commonFormValidation')
    const validation = validateLoginFields({
      email: loginForm.email,
      password: loginForm.password,
    })
    if (!validation.valid) {
      setLoginFieldErrors(validation.errors)
      if (validation.firstErrorKey) {
        focusFieldByKey(`login_${validation.firstErrorKey}`, document)
      }
      return
    }
    setLoginFieldErrors({})
    setLoginLoading(true)

    const currentRequestedSlug = getStoreSlug();
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformAdminPortal = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
    const authPortal = isPlatformAdminPortal ? 'admin' : 'merchant';

    try {
      const res = await fetch(`${API_BASE}/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Auth-Portal': authPortal,
          ...(currentRequestedSlug ? { 'X-Store-Slug': currentRequestedSlug } : {})
        },
        body: JSON.stringify({
          ...loginForm,
          portal: authPortal,
          store_slug: currentRequestedSlug || ''
        })
      })

      const data = await res.json()
      if (res.ok && data.success && data.mfa_required) {
        setMfaChallenge({ challenge: data.challenge, email: loginForm.email, slug: currentRequestedSlug || '' })
        return
      }
      if (res.ok && data.success && (data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
        setMfaSetupPending({ setupToken: data.setup_token, email: loginForm.email, slug: currentRequestedSlug || '' })
        return
      }
      if (res.ok && data.success && data.user) {
        finalizeLogin(data, currentRequestedSlug)
      } else {
        setLoginError(data.message || 'Email atau password salah.')
      }
    } catch (err) {
      console.error(err)
      setLoginError('Koneksi terputus ke server.')
    } finally {
      setLoginLoading(false)
    }
  }

  // Handle First-Time Password Submit
  const handleFirstPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFirstPasswordError(null)

    const { validateFirstPasswordFields, focusFieldByKey } = await import('../../shared/validation/commonFormValidation')
    const validation = validateFirstPasswordFields({
      name: firstPasswordForm.name,
      email: firstPasswordForm.email,
      password: firstPasswordForm.password,
      confirmPassword: firstPasswordForm.confirm_password,
    })
    if (!validation.valid) {
      setFirstPasswordFieldErrors(validation.errors)
      if (validation.firstErrorKey) {
        setFirstPasswordError(validation.errors[validation.firstErrorKey] || null)
        focusFieldByKey(`first_pwd_${validation.firstErrorKey}`, document)
      }
      return
    }
    setFirstPasswordFieldErrors({})

    const firstPayload = {
      name: firstPasswordForm.name,
      email: firstPasswordForm.email,
      password: firstPasswordForm.password
    }

    const applyFirstPwdSuccess = (resData: any) => {
      if (resData.token) {
        markClientSessionActive()
        setToken(COOKIE_SESSION_MARKER)
      }
      localStorage.setItem('catavor_user', JSON.stringify(resData.user))
      localStorage.setItem('catavor_password_changed', 'true')
      setAdminUser(resData.user)
      setIsPasswordChanged(true)
    }

    setFirstPasswordLoading(true)
    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(firstPayload)
      })

      const data = await res.json()
      if (res.ok && data.success) {
        applyFirstPwdSuccess(data)
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: firstPasswordForm.email || (adminUser as any)?.email || 'akun Anda',
          execute: async (mfaCode, factorType) => {
            const stepRes = await fetch(`${API_BASE}/profile`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
              },
              body: JSON.stringify({ ...firstPayload, mfa_code: mfaCode, factor_type: factorType })
            })
            const stepData = await stepRes.json()
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.')
            }
            setMfaStepUpAction(null)
            applyFirstPwdSuccess(stepData)
          }
        })
      } else {
        setFirstPasswordError(data.message || 'Gagal mengubah password.')
      }
    } catch (err) {
      console.error(err)
      setFirstPasswordError('Hubungan ke server terputus.')
    } finally {
      setFirstPasswordLoading(false)
    }
  }

  // Navigation helpers
  // Atomic transient overlay and modal cleanup helper (Task 1.4)
  const closeAllTransientOverlays = useCallback(() => {
    setShowLightbox(false)
    setSelectedFauna(null)
    setIsDetailActive(false)
    activeDetailItemIdRef.current = null
    isDetailActiveRef.current = false
    setActionMenuData(null)
    setShowStoreSwitcherModal(false)
    setShowCreateStoreModal(false)
    setSelectedTicket(null)
    setShowPurchaseOptions(false)
    setSelectedNotificationDetail(null)
  }, [])

  const goToCatalog = () => {
    closeAllTransientOverlays()
    setView('catalog')
  }

  // Handle Logout
  const handleLogout = async () => {
    const isStaff = isPlatformAdmin(adminUser) || isSuperAdmin(adminUser);
    const targetLoginUrl = isStaff ? '/admin' : '/login';
    try {
      await fetch(`${API_BASE}/logout`, {
        method: 'POST',
        headers: getAuthHeaders()
      })
    } catch (err) {
      console.error(err)
    } finally {
      setShowStoreSwitcherModal(false)
      setStoreSlug(null)
      broadcastAuthEvent({ type: 'LOGOUT', explicit: true })
      handleUnauthorized('Sesi telah ditutup.', false, false, targetLoginUrl)
      setPortalTab('login')
      if (typeof window !== 'undefined') {
        window.location.href = targetLoginUrl;
      }
    }
  }

  const handleLogoutRef = useRef(handleLogout);
  handleLogoutRef.current = handleLogout;
  const handleStableLogout = useCallback(() => {
    void handleLogoutRef.current();
  }, []);

  // Handle Upgrade Plan to Pro
  const handleUpgradeToPro = async () => {
    try {
      const res = await fetch(`${API_BASE}/stores/upgrade-plan`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ plan: 'pro' })
      })
      const data = await res.json()
      if (data.success) {
        showToast('Selamat! Toko Anda telah berhasil di-upgrade ke Plan Pro (Unlimited)!', 'success')
        loadData()
      } else {
        showToast(data.message || 'Gagal upgrade plan', 'error')
      }
    } catch (err) {
      showToast('Terjadi kesalahan saat upgrade plan', 'error')
    }
  }

  // Handle Admin Profile Update
  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileSuccess(null)
    setProfileError(null)
    const { validateProfileNameField, focusFieldByKey } = await import('../../shared/validation/commonFormValidation')
    const validation = validateProfileNameField(profileForm.name)
    if (!validation.valid) {
      setProfileFieldErrors(validation.errors)
      setProfileError(validation.errors.name || null)
      focusFieldByKey('profile_name', document)
      return
    }
    setProfileFieldErrors({})
    setProfileLoading(true)

    const applyProfileSuccess = (resData: any) => {
      if (resData.token) {
        markClientSessionActive()
        setToken(COOKIE_SESSION_MARKER)
      }
      localStorage.setItem('catavor_user', JSON.stringify(resData.user))
      localStorage.setItem('catavor_password_changed', 'true')
      setAdminUser(resData.user)
      setIsPasswordChanged(true)
      setProfileForm(prev => ({ ...prev, password: '' }))
      setProfileSuccess('Profil admin berhasil diperbarui!')
      showToast('Profil admin berhasil diperbarui!')
      setTimeout(() => setProfileSuccess(null), 2000)
    }

    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(profileForm)
      })

      const data = await res.json()
      if (res.ok && data.success) {
        applyProfileSuccess(data)
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: (adminUser as any)?.email || profileForm.email || 'akun Anda',
          execute: async (mfaCode, factorType) => {
            const stepRes = await fetch(`${API_BASE}/profile`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({ ...profileForm, mfa_code: mfaCode, factor_type: factorType })
            })
            const stepData = await stepRes.json()
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.')
            }
            setMfaStepUpAction(null)
            applyProfileSuccess(stepData)
          }
        })
      } else {
        if (res.status === 401 && data.code !== 'REAUTH_REQUIRED' && data.code !== 'MFA_CODE_INVALID' && data.code !== 'MFA_CODE_REUSED') {
          handleUnauthorized()
        } else if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[]
          setProfileError(firstErr[0])
          showToast(firstErr[0], 'error')
        } else {
          setProfileError(data.message || 'Gagal memperbarui profil.')
          showToast(data.message || 'Gagal memperbarui profil.', 'error')
        }
      }
    } catch (err) {
      console.error(err)
      setProfileError('Hubungan ke server terputus.')
      showToast('Koneksi internet terputus. Gagal memperbarui profil.', 'error')
    } finally {
      setProfileLoading(false)
    }
  }

  // Handle Backup Password Setting
  const handleSaveBackupPassword = async (e?: React.FormEvent) => {
    const { runHandleSaveBackupPassword } = await import('./actions/desktopDeferredActions');
    return runHandleSaveBackupPassword(e, {
      adminUser,
      backupPasswordForm,
      profileForm,
      getAuthHeaders,
      showToast,
      setToken,
      setAdminUser,
      setBackupPasswordError,
      setBackupPasswordLoading,
      setBackupPasswordSuccess,
      setBackupPasswordForm,
      setShowBackupCurrentPasswordText,
      setShowBackupPasswordText,
      setShowBackupConfirmPasswordText,
      setMfaStepUpAction,
    });
  };

  const handleSendProfileBackupOTP = async () => {
    const { runHandleSendProfileBackupOTP } = await import('./actions/desktopDeferredActions');
    return runHandleSendProfileBackupOTP({
      getAuthHeaders,
      showToast,
      setProfileOtpLoading,
      setProfileOtpError,
      setProfileOtpSuccess,
      setProfileOtpSent,
      setProfileOtpCooldown,
    });
  };

  const handleResetProfileBackupPassword = async (e?: React.FormEvent) => {
    const { runHandleResetProfileBackupPassword } = await import('./actions/desktopDeferredActions');
    return runHandleResetProfileBackupPassword(e, {
      adminUser,
      profileForm,
      profileOtpCode,
      backupPasswordForm,
      getAuthHeaders,
      showToast,
      setToken,
      setAdminUser,
      setBackupPasswordForm,
      setShowBackupCurrentPasswordText,
      setShowBackupPasswordText,
      setShowBackupConfirmPasswordText,
      setProfileOtpCode,
      setProfileOtpSent,
      setProfilePasswordMode,
      setProfileOtpError,
      setProfileOtpSuccess,
      setProfileOtpLoading,
      setBackupPasswordSuccess,
      setMfaStepUpAction,
    });
  };
  const getYoutubeEmbedUrl = (url: string | null) => {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) 
      ? `https://www.youtube.com/embed/${match[2]}` 
      : '';
  }

  // Format IDR
  const formatRupiah = (num: number | string | null | undefined) => {
    if (num === 0 || num === '0') return 'Gratis'
    if (typeof num === 'number') {
      if (!Number.isFinite(num) || num <= 0) return 'Gratis'
      return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num)
    }
    if (typeof num === 'string') {
      const trimmed = num.trim()
      if (!trimmed || /^gratis$/i.test(trimmed)) return 'Gratis'
      if (trimmed.startsWith('Rp')) {
        const numeric = parseInt(trimmed.replace(/\D/g, ''), 10)
        return numeric === 0 ? 'Gratis' : trimmed
      }
      const parsed = parseFloat(trimmed)
      if (!isNaN(parsed)) {
        if (parsed <= 0) return 'Gratis'
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(parsed)
      }
      return trimmed
    }
    return 'Gratis'
  }

  // Save Settings
  const handleSettingsSave = async (e?: React.FormEvent, forceConfirmSlug: boolean = false) => {
    const { runHandleSettingsSave } = await import('./actions/desktopDeferredActions');
    return runHandleSettingsSave(e, forceConfirmSlug, {
      settings,
      storeSlug,
      settingsSlug,
      settingsForm,
      slugCheckStatus,
      slugCheckMessage,
      settingsSubTab,
      pendingStoreLogo,
      getStoreSlug,
      getAuthHeaders,
      fetchMyQuota,
      handleUnauthorized,
      showToast,
      setSettingsFieldErrors,
      setSettingsSubTab,
      setShowSlugConfirmModal,
      setSettingsLoading,
      setSettingsSuccess,
      setPendingStoreLogo,
      setSettingsForm,
      setSettings,
      setToken,
      setStoreSlug,
      setUserStores,
    });
  };

  const handleThemeSelect = async (themeId: string, themeName: string) => {
    setSettingsForm((prev: any) => ({ ...prev, store_theme: themeId }));
    setSettings((prev: any) => ({ ...prev, store_theme: themeId }));
    document.documentElement.setAttribute('data-theme', themeId);
    document.body.setAttribute('data-theme', themeId);

    const slug = getStoreSlug();

    // 1. Immediately persist to LocalStorage for instant F5 refresh persistence
    try {
      if (slug) {
        const key = `catavor_store_${slug.toLowerCase()}`;
        const existing = localStorage.getItem(key);
        let parsed = existing ? JSON.parse(existing) : {};
        parsed.store_theme = themeId;
        localStorage.setItem(key, JSON.stringify(parsed));
        localStorage.setItem('catavor_settings', JSON.stringify({ ...settings, store_theme: themeId }));
      }
    } catch (e) {}

    // 2. Immediately persist to API Database in background
    if (token) {
      try {
        const payload = {
          store_theme: themeId
        };

        const res = await fetch(`${API_BASE}/stores/update`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload)
        });

        const resData = await res.json();
        if (res.ok && resData.success) {
          showToast(`Tema "${themeName}" berhasil diterapkan & disimpan!`, 'success');
        } else {
          console.warn('API store_theme update response:', resData);
          showToast(`Tema "${themeName}" diterapkan!`, 'success');
        }
      } catch (e) {
        console.error(e);
        showToast(`Tema "${themeName}" diterapkan secara lokal!`, 'info');
      }
    } else {
      showToast(`Tema "${themeName}" diterapkan!`, 'success');
    }
  };

  const [logoUploading, setLogoUploading] = useState<boolean>(false)
  const [pendingStoreLogo, setPendingStoreLogo] = useState<StagedImageSelection | null>(null)
  const pendingStoreLogoRef = useRef<StagedImageSelection | null>(null)
  pendingStoreLogoRef.current = pendingStoreLogo
  useEffect(() => {
    return () => {
      const url = pendingStoreLogoRef.current?.previewUrl
      if (url && url.startsWith('blob:')) {
        try { URL.revokeObjectURL(url) } catch {}
      }
    }
  }, [])

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setLogoUploading(true)
    try {
      const { stageDeferredImageFile } = await import('../../shared/upload/deferredImageUpload')
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 10 * 1024 * 1024,
        requireSquare: true,
        nonSquareMessage: 'Logo/Ikon harus berukuran persegi (rasio 1:1, contoh: 512x512px atau 200x200px)!',
        prevPreviewUrl: pendingStoreLogoRef.current?.previewUrl,
      })
      if (!staged.ok) {
        showToast(staged.error, 'error')
        return
      }
      setPendingStoreLogo(staged.selection)
      setSettingsForm(prev => ({ ...prev, store_logo_url: staged.selection.previewUrl }))
      showToast('Logo siap. Klik Simpan Pengaturan', 'info')
    } finally {
      setLogoUploading(false)
    }
  }

  // Close Detail Action Popover Menu on click-outside or Escape
  useEffect(() => {
    if (!showDetailActionDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (detailActionDropdownRef.current && !detailActionDropdownRef.current.contains(e.target as Node)) {
        setShowDetailActionDropdown(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDetailActionDropdown(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDetailActionDropdown]);

  // Close Desktop Public Item Card Action Popover Menu on click-outside or Escape
  useEffect(() => {
    if (openCardActionMenuId === null) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.card-action-popover-container')) {
        setOpenCardActionMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenCardActionMenuId(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openCardActionMenuId]);

  // Safe Open Archive Confirmation Modal
  const openArchiveConfirmModal = (item: Fauna, targetActive: boolean) => {
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Operasional toko sedang dibekukan sementara.', 'error');
      return;
    }
    setArchiveConfirmModal({ item, targetActive });
  };

  // Quick toggle active / archived for an item directly from detail header
  const handleToggleActiveStatus = async (item: Fauna, newActive: boolean) => {
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Operasional toko sedang dibekukan sementara.', 'error');
      return;
    }
    if (newActive) {
      const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
      const currentActive = storeQuota?.active_items_count ?? faunas.filter(f => (f as any).is_active !== false).length;
      if (maxActive !== -1 && currentActive >= maxActive) {
        showToast(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
        return;
      }
    }

    try {
      const res = await fetch(`${API_BASE}/products/${item.id}`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: item.name,
          scientific_name: item.scientific_name,
          class: item.class,
          price: item.price,
          description: item.description,
          is_active: newActive
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        apiClient.invalidate();
        showToast(newActive ? 'Produk berhasil diaktifkan kembali!' : 'Produk berhasil diarsipkan.');
        setSelectedFauna((prev: any) => prev ? { ...prev, is_active: newActive } : null);
        const activeSlug = storeSlug || getStoreSlug() || '';
        loadData(activeSlug);
      } else {
        showToast(data.message || 'Gagal memperbarui status produk.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Koneksi terputus. Gagal memperbarui status produk.', 'error');
    }
  };

  // Catalog Items Data Export Handler (CSV / JSON)
  const handleExportCatalog = useCallback(async (format: 'csv' | 'json' = 'csv') => {
    const slug = storeSlug || getStoreSlug() || '';
    if (!token) {
      showToast('Sesi autentikasi tidak ditemukan', 'error');
      return;
    }
    showToast(`Menyiapkan berkas ekspor data item ${format.toUpperCase()}...`);
    try {
      const queryParams = new URLSearchParams({ format });
      if (slug) queryParams.set('slug', slug);
      const res = await fetch(`${API_BASE}/products/export?${queryParams.toString()}`, {
        headers: {
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson.message || 'Gagal mengekspor data item katalog', 'error');
        return;
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get('Content-Disposition');
      let filename = `katalog-items-${slug}-${format === 'csv' ? 'data.csv' : 'items.json'}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Data item katalog (${format.toUpperCase()}) berhasil diunduh!`);
    } catch {
      showToast(`Gagal mengunduh berkas ekspor ${format.toUpperCase()}`, 'error');
    }
  }, [storeSlug, token]);

  // Open CRUD modal for create with dynamic quota guard
  const openCreateModal = (initialType: ItemCategoryType = 'physical') => {
    if (token && isStoreOwner) {
      fetchMyQuota();
    }
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Tambah item nonaktif: toko dibekukan', 'error');
      return;
    }
    const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
    const currentActive = storeQuota?.active_items_count ?? faunas.filter(f => (f as any).is_active !== false).length;
    if (maxActive !== -1 && currentActive >= maxActive) {
      showToast(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
      setView('admin');
      setAdminTab('subscription');
      const slug = getStoreSlug();
      if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
      return;
    }
    resetCrudState(initialType);
    setShowCrudModal(true);
  };

  // Open CRUD modal for edit with Anti-Cheat reactivate protection
  const openEditModal = async (rawItem: Fauna) => {
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Edit item nonaktif: toko dibekukan', 'error');
      return;
    }
    const itemModMeta = getItemModerationMeta((rawItem as any).moderation_status);
    if (itemModMeta && itemModMeta.isLocked) {
      showToast(itemModMeta.bannerDescription, 'error');
      return;
    }
    if ((rawItem as any).is_active === false && (rawItem as any).moderation_status !== 'needs_fix') {
      const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
      const currentActive = storeQuota?.active_items_count ?? catalogMetrics?.active_items ?? 0;
      if (maxActive !== -1 && currentActive >= maxActive) {
        showToast(`Kuota aktif penuh (${currentActive}/${maxActive}). Arsipkan item lain`, 'error');
        setView('admin');
        setAdminTab('subscription');
        const slug = getStoreSlug();
        if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
        return;
      }
    }

    let item = rawItem;
    if (rawItem?.id && !hasFullProductDetail(rawItem)) {
      activeEditHydrateIdRef.current = rawItem.id;
      try {
        const slug = storeSlug || getStoreSlug() || '';
        const res = await apiClient.get<any>(`/products/${rawItem.id}`, { slug });
        if (activeEditHydrateIdRef.current !== rawItem.id) return;
        if (res && res.success && res.data) {
          item = res.data;
        } else {
          showToast(res?.message || 'Gagal memuat detail lengkap item untuk diedit.', 'error');
          return;
        }
      } catch {
        showToast('Gagal memuat detail lengkap item untuk diedit.', 'error');
        return;
      }
    }
    setEditingModerationMeta(
      (item as any).moderation_status && (item as any).moderation_status !== 'none'
        ? { status: String((item as any).moderation_status), reason: String((item as any).moderation_reason || '') }
        : null
    );

    const itemType = (item.product_type || 'physical') as ItemCategoryType;
    const { getItemTypeFormConfig, getAvailabilityStatusOptions } = await import('./constants/catalogDomainConstants');
    const typeConfig = getItemTypeFormConfig(itemType);
    const minOrderVal = item.min_order ?? item.attributes?.min_order ?? 1;
    const maxOrderVal = (item.max_order !== null && item.max_order !== undefined) ? item.max_order : (item.attributes?.max_order ?? '');
    const isRekberEnabled = item.detailed_info?.enable_wa_rekber !== undefined
      ? Boolean(item.detailed_info.enable_wa_rekber)
      : (item.attributes?.enable_wa_rekber !== undefined ? Boolean(item.attributes.enable_wa_rekber) : true);
    const isDirectEnabled = item.detailed_info?.enable_wa_direct !== undefined
      ? Boolean(item.detailed_info.enable_wa_direct)
      : (item.attributes?.enable_wa_direct !== undefined ? Boolean(item.attributes.enable_wa_direct) : true);

    setCrudMode('edit')
    setEditId(item.id)
    setCrudForm({
      name: item.name,
      scientific_name: item.scientific_name || '',
      class: item.class || typeConfig.defaultCategory,
      habitat: item.attributes?.habitat || item.habitat || 'General',
      diet: item.attributes?.diet || item.diet || '',
      conservation_status: item.conservation_status || getAvailabilityStatusOptions(itemType)[0].value,
      price: item.price,
      min_order: minOrderVal,
      max_order: maxOrderVal,
      video_url: item.video_url || '',
      is_shipping_available: item.is_shipping_available,
      description: item.description,
      image_url: item.image_url,
      native_region: item.detailed_info?.native_region || '',
      lifespan: item.detailed_info?.lifespan || '',
      weight: item.detailed_info?.weight || '',
      shipping_terms: item.detailed_info?.shipping_terms || '',
      warranty_info: item.detailed_info?.warranty_info || '',
      shipping_coverage: item.detailed_info?.shipping_coverage || (item.is_shipping_available ? 'Bisa Kirim se-Indonesia' : 'Ambil Sendiri di Toko (No Shipping)'),
      purchase_links: item.detailed_info?.purchase_links || [
        ...(item.detailed_info?.shopee_url ? [{ platform: 'Shopee', url: item.detailed_info.shopee_url }] : []),
        ...(item.detailed_info?.tokopedia_url ? [{ platform: 'Tokopedia', url: item.detailed_info.tokopedia_url }] : []),
        ...(item.detailed_info?.lazada_url ? [{ platform: 'Lazada', url: item.detailed_info.lazada_url }] : []),
        ...(item.detailed_info?.bukalapak_url ? [{ platform: 'Bukalapak', url: item.detailed_info.bukalapak_url }] : []),
        ...(item.detailed_info?.custom_shop_url ? [{ platform: item.detailed_info.custom_shop_name || 'Marketplace', url: item.detailed_info.custom_shop_url }] : [])
      ],
      enable_wa_rekber: isRekberEnabled,
      enable_wa_direct: isDirectEnabled,
      whatsapp_contact_id: item.detailed_info?.whatsapp_contact_id || 'default',
      product_type: itemType,
      is_active: (item as any).is_active !== false,
      attributes: {
        condition: (item.attributes?.condition as any) ?? 'Baru',
        weight: item.attributes?.weight ?? 100,
        brand: item.attributes?.brand ?? '',
        variant: item.attributes?.variant ?? '',
        file_format: item.attributes?.file_format ?? 'PDF',
        file_size: item.attributes?.file_size ?? '10 MB',
        license_type: item.attributes?.license_type ?? 'Lisensi Personal',
        duration: item.attributes?.duration ?? '1 Sesi / 1 Jam',
        service_location: item.attributes?.service_location ?? 'Datang ke Toko',
        service_area: item.attributes?.service_area ?? '',
        transaction_type: (item.attributes?.transaction_type as any) ?? 'Dijual',
        certificate: item.attributes?.certificate ?? 'SHM (Sertifikat Hak Milik)',
        land_area: String(item.attributes?.land_area ?? '120'),
        building_area: String(item.attributes?.building_area ?? '90'),
        bedrooms: item.attributes?.bedrooms ?? 3,
        bathrooms: item.attributes?.bathrooms ?? 2,
        floors: String(item.attributes?.floors ?? '2 Lantai'),
        electricity: item.attributes?.electricity ?? '2200 VA',
        water_source: item.attributes?.water_source ?? 'PDAM & Sumur Bor',
        furnishing: item.attributes?.furnishing ?? 'Semi-Furnished',
        carport: item.attributes?.carport ?? '1 Mobil',
        facing: item.attributes?.facing ?? 'Timur',
        property_location: item.attributes?.property_location ?? 'BSD City, Tangerang Selatan',
        facilities: item.attributes?.facilities ?? 'One Gate System, Keamanan 24 Jam, Taman Bermain, Akses Jalan 2 Mobil',
        halal_status: item.attributes?.halal_status ?? 'Bersertifikat Halal Resmi (BPJPH / MUI)',
        portion_size: item.attributes?.portion_size ?? '',
        prep_time: item.attributes?.prep_time ?? '',
        storage_temp: item.attributes?.storage_temp === 'Suhu Ruang (Kering & Sejuk)' ? 'Suhu Ruang' : (item.attributes?.storage_temp || 'Suhu Ruang'),
        expired_info: item.attributes?.expired_info ?? '',
        sunlight: item.attributes?.sunlight ?? 'Partial Sun (Teduh Terang)',
        watering: item.attributes?.watering ?? 'Sedang (2-3 Hari Sekali)',
        planting_medium: item.attributes?.planting_medium ?? 'Campuran Tanah, Sekam & Kompos',
        plant_size: item.attributes?.plant_size ?? 'Sedang (30 - 60 cm)',
        protection_status: item.attributes?.protection_status ?? 'Non-Dilindungi (Aman Diperjualbelikan)',
        delivery_condition: item.attributes?.delivery_condition ?? 'Tanaman + Pot Asli & Media'
      }
    })
    typeDraftsRef.current = createInitialTypeDrafts(
      itemType,
      item.class || typeConfig.defaultCategory,
      item.attributes,
      item.detailed_info?.shipping_coverage || (item.is_shipping_available ? 'Bisa Kirim se-Indonesia' : 'Ambil Sendiri di Toko (No Shipping)'),
      item.conservation_status || getAvailabilityStatusOptions(itemType)[0].value
    );
    setCustomClass('')
    setShowCustomClassInput(false)
    setCustomHabitat('')
    setShowCustomHabitatInput(false)
    setCustomConservationStatus('')
    setShowCustomConservationStatusInput(false)
    setCustomShippingCoverage('')
    setShowCustomShippingCoverageInput(false)
    const initialImages = item.detailed_info?.images && Array.isArray(item.detailed_info.images) && item.detailed_info.images.length > 0
      ? item.detailed_info.images
      : [item.image_url];
    setCrudImages(initialImages)
    setCrudImageFiles(initialImages.map(() => null))
    setUploadProgressText(null)
    setCrudError(null)
    const itemPrice = Number(item.price || 0);
    setIsFreePrice(itemPrice === 0);
    lastPaidPriceRef.current = itemPrice > 0 ? itemPrice : 0;
    setCrudFieldErrors({});
    setShowCrudModal(true)
  }

  // Handle Fauna Submit (Create / Update) with Deferred Upload Architecture (Zero Storage Leak on Cancel/DC)
  const handleFaunaSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setCrudError(null)

    const [
      { getItemTypeFormConfig, getAvailabilityStatusOptions },
      { validateCatalogItemForm, focusCatalogFieldError },
      { validateQuickWANumber, isAnyWAChannelActive, saveQuickStoreWhatsApp }
    ] = await Promise.all([
      import('./constants/catalogDomainConstants'),
      import('../../shared/catalog/itemFormValidation'),
      import('../../shared/whatsapp/quickStoreWhatsApp')
    ]);

    const typeConfig = getItemTypeFormConfig(crudForm.product_type)

    const rawFilteredImages = crudImages.map(img => img.trim()).filter(Boolean)
    const selectedClass = showCustomClassInput ? customClass.trim() : crudForm.class
    const selectedHabitat = showCustomHabitatInput ? customHabitat.trim() : crudForm.habitat
    const selectedConservationStatus = showCustomConservationStatusInput ? customConservationStatus.trim() : crudForm.conservation_status
    const termsVal = (crudForm.shipping_terms || '').trim()
    const isNoShipping = termsVal.toLowerCase().includes('ambil sendiri') || termsVal.toLowerCase().includes('pickup only') || termsVal.toLowerCase().includes('dine-in') || termsVal.toLowerCase().includes('no shipping')

    const validation = validateCatalogItemForm({
      productType: crudForm.product_type,
      name: crudForm.name,
      category: selectedClass,
      price: isFreePrice ? 0 : crudForm.price,
      isFreePrice,
      minOrder: crudForm.min_order,
      conservationStatus: selectedConservationStatus || crudForm.conservation_status,
      photoCount: rawFilteredImages.length,
      maxPhotos: MAX_PRODUCT_PHOTOS,
      description: crudForm.description,
      habitat: selectedHabitat,
      diet: crudForm.diet,
      purchaseLinks: crudForm.purchase_links,
      attributes: crudForm.attributes
    });

    if (!validation.valid) {
      setCrudFieldErrors(validation.errors);
      showToast(validation.firstMessage || 'Mohon lengkapi kolom wajib yang ditandai merah.', 'error');
      focusCatalogFieldError(validation.firstField, document);
      return;
    }

    setCrudFieldErrors({});
    setCrudLoading(true)

    const currentSlug = getStoreSlug() || storeSlug || '';
    const hasConfiguredStoreWA = Boolean(storefrontWA?.cleanNumber);
    const itemNeedsWA = isAnyWAChannelActive(
      crudForm.product_type,
      crudForm.enable_wa_direct,
      crudForm.enable_wa_rekber,
      settings.enable_wa_direct !== false,
      settings.enable_wa_rekber !== false,
      platformSettings.rekber_enabled !== '0'
    );

    if (!hasConfiguredStoreWA && itemNeedsWA) {
      const waCheck = validateQuickWANumber(inlineStoreWaNumber);
      if (!waCheck.valid) {
        const msg = waCheck.message || 'Nomor WhatsApp toko wajib diisi terlebih dahulu.';
        setInlineStoreWaError(msg);
        setCrudError(msg);
        showToast(msg, 'error');
        setCrudLoading(false);
        try {
          inlineStoreWaInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inlineStoreWaInputRef.current?.focus();
        } catch {}
        return;
      }
    }

    const isNoMinMax = crudForm.product_type === 'service' || crudForm.product_type === 'property';
    const minOrderNum = isNoMinMax ? 1 : Math.max(1, parseInt(String(crudForm.min_order)) || 1);
    const maxOrderParsed = isNoMinMax ? null : (crudForm.max_order !== '' && crudForm.max_order !== null && crudForm.max_order !== undefined ? parseInt(String(crudForm.max_order)) : null);
    const maxOrderNum = isNoMinMax ? null : ((maxOrderParsed && maxOrderParsed > 0) ? Math.max(minOrderNum, maxOrderParsed) : null);

    try {
      if (!hasConfiguredStoreWA && itemNeedsWA) {
        setUploadProgressText('Menyimpan nomor WhatsApp toko ke profil...');
        const waSaveRes = await saveQuickStoreWhatsApp({
          apiBase: API_BASE,
          token,
          storeSlug: currentSlug,
          rawNumber: inlineStoreWaNumber
        });
        if (!waSaveRes.ok || !waSaveRes.whatsappNumber) {
          const msg = waSaveRes.message || 'Gagal menyimpan nomor WhatsApp toko.';
          setInlineStoreWaError(msg);
          setCrudError(msg);
          showToast(msg, 'error');
          setCrudLoading(false);
          setUploadProgressText(null);
          return;
        }
        setSettings(prev => {
          const next = { ...prev, whatsapp_number: waSaveRes.whatsappNumber! };
          try {
            if (currentSlug) localStorage.setItem(`catavor_store_${currentSlug.toLowerCase()}`, JSON.stringify(next));
            localStorage.setItem('catavor_settings', JSON.stringify(next));
          } catch {}
          return next;
        });
        setSettingsForm(prev => ({ ...prev, whatsapp_number: waSaveRes.whatsappNumber! }));
        setInlineStoreWaNumber('');
        setInlineStoreWaError(null);
      }

      // Step A: Deferred Upload Execution - upload any staged File objects right now
      const uploadedImages: string[] = [];

      for (let i = 0; i < crudImages.length; i++) {
        const imgVal = crudImages[i].trim();
        if (!imgVal) continue;

        const pendingFile = crudImageFiles[i];
        if (pendingFile && imgVal.startsWith('blob:')) {
          setUploadProgressText(`Mengunggah foto ${uploadedImages.length + 1}...`);
          const formData = new FormData();
          formData.append('image', pendingFile);

          const uploadRes = await fetch(`${API_BASE}/storage/upload?category=products${currentSlug ? `&slug=${encodeURIComponent(currentSlug)}` : ''}`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
              ...(currentSlug ? { 'X-Store-Slug': currentSlug } : {})
            },
            body: formData
          });

          const uploadData = await uploadRes.json();
          if (!uploadRes.ok || !uploadData.success || !uploadData.url) {
            throw new Error(uploadData.message || `Gagal mengunggah foto ke-${i + 1}`);
          }
          uploadedImages.push(normalizeUploadedUrl(uploadData.url));
        } else {
          uploadedImages.push(imgVal);
        }
      }

      setUploadProgressText('Menyimpan data item...');

      const isFauna = crudForm.product_type === 'fauna';
      const isPlant = crudForm.product_type === 'plant';
      const effectiveAvailabilityStatus = selectedConservationStatus || crudForm.conservation_status || getAvailabilityStatusOptions(crudForm.product_type)[0].value;

      const payload = {
        name: crudForm.name,
        scientific_name: (isFauna || isPlant) ? (crudForm.scientific_name || '') : '',
        class: selectedClass,
        habitat: isFauna ? (selectedHabitat || '') : '',
        diet: isFauna ? (crudForm.diet || '') : '',
        conservation_status: effectiveAvailabilityStatus,
        price: isFreePrice ? 0 : Number(crudForm.price),
        min_order: minOrderNum,
        max_order: maxOrderNum,
        video_url: crudForm.video_url || null,
        is_shipping_available: !isNoShipping,
        description: crudForm.description,
        image_url: uploadedImages[0],
        gallery_images: uploadedImages,
        product_type: crudForm.product_type,
        is_active: crudForm.is_active !== false,
        attributes: {
          ...crudForm.attributes,
          conservation_status: effectiveAvailabilityStatus,
          ...(isFauna ? { habitat: selectedHabitat || '', diet: crudForm.diet || '' } : {}),
          min_order: minOrderNum,
          max_order: maxOrderNum,
          file_format: crudForm.attributes.file_format || 'PDF',
          enable_wa_rekber: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_rekber !== false && platformSettings.rekber_enabled !== '0' && settings.enable_wa_rekber !== false) : false,
          enable_wa_direct: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_direct !== false && settings.enable_wa_direct !== false) : false,
          whatsapp_contact_id: crudForm.whatsapp_contact_id || 'default'
        },
        detailed_info: {
          conservation_status: effectiveAvailabilityStatus,
          native_region: crudForm.native_region,
          lifespan: crudForm.lifespan,
          weight: crudForm.weight,
          shipping_terms: termsVal,
          warranty_info: crudForm.product_type === 'service' ? '' : crudForm.warranty_info,
          shipping_coverage: termsVal || 'Bisa Kirim se-Indonesia',
          images: uploadedImages,
          purchase_links: crudForm.purchase_links.filter(link => link.platform.trim() !== '' && link.url.trim() !== ''),
          enable_wa_rekber: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_rekber !== false && platformSettings.rekber_enabled !== '0' && settings.enable_wa_rekber !== false) : false,
          enable_wa_direct: (hasConfiguredStoreWA || itemNeedsWA) ? (crudForm.enable_wa_direct !== false && settings.enable_wa_direct !== false) : false,
          whatsapp_contact_id: crudForm.whatsapp_contact_id || 'default'
        }
      }

      const url = crudMode === 'create' 
        ? `${API_BASE}/products` 
        : `${API_BASE}/products/${editId}`
      const method = crudMode === 'create' ? 'POST' : 'PUT'

      const res = await fetch(url, {
        method: method,
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      })

      const data = await res.json()
      if (res.ok && data.success) {
        if (crudImages && Array.isArray(crudImages)) {
          crudImages.forEach(img => {
            if (img && img.startsWith('blob:')) {
              try { URL.revokeObjectURL(img); } catch (_) {}
            }
          });
        }
        setShowCrudModal(false);
        resetCrudState('physical');

        const slug = storeSlug || getStoreSlug() || '';
        const targetCleanUrl = (isDetailActive && selectedFauna?.id)
          ? `/${slug}/admin/items?item=${selectedFauna.id}`
          : `/${slug}/admin/items`;
        if (slug) {
          window.history.replaceState({}, '', targetCleanUrl);
        }

        if (data.data && isDetailActive && selectedFauna) {
          setSelectedFauna(data.data);
        }

        apiClient.invalidate();
        desktopCatalogMetricsLastFetchRef.current = null;
        setAdminItemsRefreshKey((prev) => prev + 1);
        loadData();
        fetchMyQuota();
        showToast(crudMode === 'create' ? 'Item katalog berhasil ditambahkan!' : 'Item katalog berhasil diperbarui!');
        if (view === 'admin') {
          sessionStorage.setItem('catavor_desktop_view', 'admin');
          sessionStorage.setItem('catavor_desktop_admin_tab', adminTab || 'items');
        }
      } else {
        if (res.status === 401) {
          handleUnauthorized()
        } else if (data.errors) {
          const firstErr = Object.values(data.errors)[0] as string[]
          setCrudError(firstErr[0])
          showToast(firstErr[0], 'error')
        } else {
          setCrudError(data.message || 'Terjadi kesalahan sistem.')
          showToast(data.message || 'Gagal menyimpan item katalog.', 'error')
        }
      }
    } catch (err: any) {
      console.error(err)
      const errDetail = err?.message || 'Koneksi terputus ke server.'
      setCrudError(errDetail)
      showToast(errDetail, 'error')
    } finally {
      setCrudLoading(false)
      setUploadProgressText(null)
    }
  }

  // Helper to normalize storage URL to root-relative path for reliable loading & CSP compliance
  const normalizeUploadedUrl = (rawUrl?: string): string => {
    if (!rawUrl) return '';
    const idx = rawUrl.indexOf('/storage/');
    if (idx !== -1) {
      return rawUrl.substring(idx);
    }
    return rawUrl;
  };

  const BROKEN_IMG_FALLBACK = "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22100%22%20height%3D%22100%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%221.5%22%3E%3Crect%20width%3D%2218%22%20height%3D%2218%22%20x%3D%223%22%20y%3D%223%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Ccircle%20cx%3D%229%22%20cy%3D%229%22%20r%3D%222%22%2F%3E%3Cpath%20d%3D%22m21%2015-3.086-3.086a2%202%200%200%200-2.828%200L6%2021%22%2F%3E%3Cline%20x1%3D%222%22%20y1%3D%222%22%20x2%3D%2222%22%20y2%3D%2222%22%20stroke%3D%22%23ef4444%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E";

  // Handle File Upload from Device (Deferred: Instant Local Preview with 0 Storage Leak)
  const handleImageUpload = (index: number, file: File) => {
    setCrudError(null)
    const previewUrl = URL.createObjectURL(file)

    setCrudImages(prev => {
      const next = [...prev]
      if (next[index] && next[index].startsWith('blob:')) {
        try { URL.revokeObjectURL(next[index]) } catch (_) {}
      }
      next[index] = previewUrl
      return next
    })

    setCrudImageFiles(prev => {
      const next = [...prev]
      next[index] = file
      return next
    })
  }

  // Handle Multiple Files Upload at once from Device (Deferred: Instant Local Preview with 0 Storage Leak)
  const handleBatchImageUpload = (files: FileList) => {
    if (!files || files.length === 0) return
    setCrudError(null)

    const fileArray = Array.from(files)
    if (fileArray.length > MAX_PRODUCT_PHOTOS) {
      showToast(`Maksimal ${MAX_PRODUCT_PHOTOS} foto. Hanya ${MAX_PRODUCT_PHOTOS} foto pertama yang akan diproses.`, 'info')
    }
    const filesToAdd = fileArray.slice(0, MAX_PRODUCT_PHOTOS)

    const existingPairs: { url: string; file: File | null }[] = []
    crudImages.forEach((u, i) => {
      const trimmed = u.trim()
      if (trimmed) {
        existingPairs.push({ url: trimmed, file: crudImageFiles[i] || null })
      }
    })

    const newPairs = filesToAdd.map(file => ({
      url: URL.createObjectURL(file),
      file
    }))

    const combinedPairs = [...existingPairs, ...newPairs].slice(0, MAX_PRODUCT_PHOTOS)
    if (combinedPairs.length === 0) {
      setCrudImages([''])
      setCrudImageFiles([null])
    } else {
      setCrudImages(combinedPairs.map(p => p.url))
      setCrudImageFiles(combinedPairs.map(p => p.file))
    }
    showToast(`${filesToAdd.length} foto berhasil dipilih! Klik "Simpan Item" untuk mengunggah.`)
  }

  // Formatter helper for Rupiah with dots thousands separator
  const formatRupiahInput = (num?: number | string | null) => {
    if (num === undefined || num === null || num === '') return '0';
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const parseRupiahInput = (val: string) => {
    const clean = val.replace(/\D/g, '')
    return parseInt(clean) || 0
  }

  // Context-isolated Category Options per Product Type & User Master
  const getCategoryOptionsForType = (productType: ItemCategoryType = 'physical'): string[] => {
    const fromMaster = masterCategories[productType] || [];
    const fromDefaults = DEFAULT_MASTER_CATEGORIES[productType] || [];

    // Collect defaults from other product types so cross-industry defaults don't accidentally leak into this type
    const otherDefaults = new Set<string>();
    (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(otherType => {
      if (otherType !== productType) {
        (DEFAULT_MASTER_CATEGORIES[otherType] || []).forEach(c => otherDefaults.add(c));
      }
    });

    const customUsed = faunas
      .filter(f => (f.product_type || 'physical') === productType && f.class)
      .map(f => f.class)
      .filter(c => !otherDefaults.has(c));
    
    const merged = Array.from(new Set([...fromDefaults, ...fromMaster, ...customUsed])).filter(Boolean);
    return merged.length > 0 ? merged : ['Lainnya'];
  };

  // Get unique options for active master context
  const getUniqueClasses = () => {
    return getCategoryOptionsForType(masterCategoryContextTab);
  }

  const getUniqueHabitats = () => {
    return Array.isArray(masterHabitats) ? masterHabitats : []
  }

  const getUniqueConservationStatuses = () => {
    return Array.isArray(masterStatuses) ? masterStatuses : []
  }

  const getUniqueShippingCoverages = () => {
    return Array.isArray(masterShippingCoverages) ? masterShippingCoverages : []
  }

  const handleDeleteMasterOption = (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string) => {
    if (field === 'class' && (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab] || []).includes(value)) {
      showToast(`Kategori "${value}" adalah standar bawaan sistem dan tidak dapat dihapus.`, 'error')
      return
    }

    // Determine the list of available options for replacement
    let options: string[] = []
    if (field === 'class') options = getUniqueClasses()
    else if (field === 'habitat') options = getUniqueHabitats()
    else if (field === 'conservation_status') options = getUniqueConservationStatuses()
    else if (field === 'shipping_coverage') options = getUniqueShippingCoverages()

    // Filter out the value to delete and any "+ Tambah Baru..." or "__NEW__" items
    const replacementOptions = options.filter(opt => opt !== value && opt !== '+ Tambah Baru...' && opt !== '__NEW__')

    if (replacementOptions.length === 0) {
      showToast('Tidak ada opsi pengganti lain yang tersedia untuk menghapus opsi ini.', 'error')
      return
    }

    setDeleteMasterModalData({
      field,
      value,
      replacementOptions,
      selectedReplacement: replacementOptions[0]
    })
  }

  const handleAddMasterOption = async (
    field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage',
    value: string,
    resetInput: (val: string) => void,
    productTypeOverride?: ItemCategoryType
  ) => {
    const trimmed = value.trim()
    if (!trimmed) {
      showToast('Nilai opsi tidak boleh kosong.', 'error')
      return
    }

    const effectiveType = productTypeOverride || masterCategoryContextTab
    if (field === 'class') {
      const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[effectiveType] || []).some(
        c => c.toLowerCase() === trimmed.toLowerCase()
      )
      if (isAlreadyDefault) {
        showToast(`Kategori "${trimmed}" sudah tersedia sebagai standar bawaan sistem.`, 'error')
        return
      }
    }

    try {
      setCrudLoading(true)
      const res = await fetch(`${API_BASE}/stores/add-master-option`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ 
          field, 
          value: trimmed, 
          product_type: field === 'class' ? effectiveType : undefined 
        })
      })
      let data: any = {}
      try { data = await res.json() } catch {}
      if (!checkAuthResponse(res, data)) return
      if (res.ok && data.success) {
        syncMasterOptionsFromStore(data.data)
        apiClient.invalidate()
        showToast('Kategori/Opsi baru berhasil ditambahkan!')
        resetInput('')
        loadData()
      } else {
        showToast(data.message || 'Gagal menambahkan opsi baru.', 'error')
      }
    } catch (err) {
      showToast('Terjadi kesalahan koneksi saat menambah opsi baru.', 'error')
    } finally {
      setCrudLoading(false)
    }
  }

  const handleRenameMasterOption = async (
    field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage',
    oldValue: string,
    newValue: string
  ) => {
    if (field === 'class' && (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab] || []).includes(oldValue)) {
      showToast(`Kategori "${oldValue}" adalah standar bawaan sistem dan tidak dapat diubah namanya.`, 'error')
      setRenameMasterModalData(null)
      return
    }

    const trimmed = newValue.trim()
    if (!trimmed) {
      showToast('Nama opsi tidak boleh kosong.', 'error')
      return
    }
    if (trimmed === oldValue) {
      setRenameMasterModalData(null)
      return
    }

    if (field === 'class') {
      const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab] || []).some(
        c => c.toLowerCase() === trimmed.toLowerCase()
      )
      if (isAlreadyDefault) {
        showToast(`Kategori "${trimmed}" sudah merupakan standar bawaan sistem.`, 'error')
        return
      }
    }

    try {
      setCrudLoading(true)
      const res = await fetch(`${API_BASE}/stores/rename-master-option`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ field, old_value: oldValue, new_value: trimmed, product_type: field === 'class' ? masterCategoryContextTab : undefined })
      })
      let data: any = {}
      try { data = await res.json() } catch {}
      if (!checkAuthResponse(res, data)) return
      if (res.ok && data.success) {
        syncMasterOptionsFromStore(data.data)
        apiClient.invalidate()
        showToast('Nama kategori/opsi berhasil diubah dan disinkronkan!')
        setRenameMasterModalData(null)
        loadData()
      } else {
        showToast(data.message || 'Gagal mengubah nama opsi.', 'error')
      }
    } catch (err) {
      showToast('Terjadi kesalahan koneksi saat mengubah nama opsi.', 'error')
    } finally {
      setCrudLoading(false)
    }
  }

  // Execute Fauna/Product Delete from Centered Confirmation Modal
  const handleExecuteProductDelete = async () => {
    if (!itemToDelete) return;
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Hapus item nonaktif: toko dibekukan', 'error');
      setItemToDelete(null);
      return;
    }

    setIsDeletingItem(true);
    try {
      const res = await fetch(`${API_BASE}/products/${itemToDelete.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        apiClient.invalidate();
        desktopCatalogMetricsLastFetchRef.current = null;
        setAdminItemsRefreshKey((prev) => prev + 1);
        showToast('Data item berhasil dihapus permanen!');
        setItemToDelete(null);
        handleCloseDetail();
        loadData();
        fetchMyQuota();
        if (view === 'admin') {
          sessionStorage.setItem('catavor_desktop_view', 'admin');
          sessionStorage.setItem('catavor_desktop_admin_tab', adminTab || 'items');
        }
      } else {
        if (res.status === 401) {
          handleUnauthorized();
        } else {
          showToast(data.message || 'Gagal menghapus data item.', 'error');
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Koneksi terputus. Gagal menghapus data item.', 'error');
    } finally {
      setIsDeletingItem(false);
    }
  }

  // Fetch details with optimistic load and apiClient
  const fetchDetails = async (id: number) => {
    try {
      const currentSlug = storeSlug || getStoreSlug() || '';
      activeDetailItemIdRef.current = String(id);
      activeDetailRequestIdRef.current = id;
      setDetailRecommendations(null);
      const localItem = serverCatalogItems.find(f => f.id === id) || (serverAdminItems || []).find(f => f.id === id) || faunas.find(f => f.id === id);
      if (localItem) {
        setSelectedFauna(localItem);
        setActiveImageIndex(0);
        setIsDetailActive(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      const [res, recRes] = await Promise.all([
        apiClient.get<any>(`/products/${id}`, { slug: currentSlug }),
        apiClient.get<any>(`/products/${id}/recommendations`, { slug: currentSlug }).catch(() => null),
      ]);
      if (activeDetailRequestIdRef.current !== id) return;
      if (recRes && recRes.success && Array.isArray(recRes.data)) {
        setDetailRecommendations(recRes.data);
      }
      if (res && res.success && res.data) {
        if (!localItem) {
          setActiveImageIndex(0);
          setIsDetailActive(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        setSelectedFauna(res.data);
        activeDetailItemIdRef.current = String(res.data.id);
      } else if (!localItem) {
        showToast?.(res?.message || 'Item tidak ditemukan atau sedang dinonaktifkan.', 'error');
        handleCloseDetail();
      }
    } catch (err: any) {
      if (activeDetailRequestIdRef.current !== id) return;
      console.error(err);
      if (!serverCatalogItems.some(f => f.id === id) && !faunas.some(f => f.id === id)) {
        showToast?.(err?.message || 'Gagal mengambil data detail.', 'error');
        handleCloseDetail();
      }
    }
  }

  // Get recommendations for desktop (Server /recommendations API first, local fallback)
  const getRecommendations = (fauna: Fauna) => {
    return resolveRecommendationsList(detailRecommendations, fauna, serverCatalogItems);
  }

  // Dynamic Theme Style Resolver for Multi-Tenant Loading Gate Screen
  const getThemeGateStyles = (themeName?: string, isPortalMode: boolean = false) => {
    if (isPortalMode || themeName === 'portal') {
      return {
        bg: '#f8fafc',
        bgGradient: 'radial-gradient(circle at 50% 35%, #eff6ff 0%, #f8fafc 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid #e2e8f0',
        logoBoxShadow: '0 10px 30px rgba(37, 99, 235, 0.08)',
        titleColor: '#0f172a',
        subtitleColor: '#475569',
        trackBg: 'rgba(37, 99, 235, 0.15)',
        accent: '#2563eb'
      };
    }
    const theme = (themeName || 'navy').toLowerCase();
    switch (theme) {
      case 'nordic':
        return {
          bg: '#0f141a',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(91, 124, 153, 0.22) 0%, rgba(15, 20, 26, 0.98) 70%)',
          cardBg: '#17202a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(142, 176, 204, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(91, 124, 153, 0.25)',
          titleColor: '#f8fafc',
          subtitleColor: '#cbd5e1',
          trackBg: 'rgba(91, 124, 153, 0.18)',
          accent: '#5b7c99'
        };
      case 'cyberpunk':
        return {
          bg: '#0b0716',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(168, 85, 247, 0.22) 0%, rgba(11, 7, 22, 0.98) 70%)',
          cardBg: '#150d2a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(168, 85, 247, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(168, 85, 247, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#e9d5ff',
          trackBg: 'rgba(168, 85, 247, 0.18)',
          accent: '#a855f7'
        };
      case 'ocean':
        return {
          bg: '#081021',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(59, 130, 246, 0.22) 0%, rgba(8, 16, 33, 0.98) 70%)',
          cardBg: '#0f1c38',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(59, 130, 246, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(59, 130, 246, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#bfdbfe',
          trackBg: 'rgba(59, 130, 246, 0.18)',
          accent: '#3b82f6'
        };
      case 'pastel':
        return {
          bg: '#f8fafc',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(225, 29, 72, 0.12) 0%, #f8fafc 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(225, 29, 72, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(225, 29, 72, 0.15)',
          titleColor: '#0f172a',
          subtitleColor: '#475569',
          trackBg: 'rgba(225, 29, 72, 0.15)',
          accent: '#e11d48'
        };
      case 'sage':
        return {
          bg: '#f4f0e8',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(82, 120, 99, 0.14) 0%, #f4f0e8 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(82, 120, 99, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(82, 120, 99, 0.15)',
          titleColor: '#1e2922',
          subtitleColor: '#4a5b50',
          trackBg: 'rgba(82, 120, 99, 0.15)',
          accent: '#527863'
        };
      case 'navy':
      default:
        return {
          bg: '#f8fafc',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(30, 58, 138, 0.12) 0%, #f8fafc 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(30, 58, 138, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(30, 58, 138, 0.15)',
          titleColor: '#0f172a',
          subtitleColor: '#334155',
          trackBg: 'rgba(30, 58, 138, 0.14)',
          accent: '#1e3a8a'
        };
      case 'emerald':
        return {
          bg: '#080c14',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.22) 0%, rgba(8, 12, 20, 0.98) 70%)',
          cardBg: '#0f172a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(16, 185, 129, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(16, 185, 129, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#cbd5e1',
          trackBg: 'rgba(16, 185, 129, 0.18)',
          accent: '#10b981'
        };
    }
  };

  // Render App Readiness Loader Gate Screen
  if (isAppInitializing) {
    const currentSlug = getStoreSlug();
    const isPortalLanding = !currentSlug;
    let themeFromCache = 'navy';
    if (currentSlug) {
      try {
        const storeCached = localStorage.getItem(`catavor_store_${currentSlug.toLowerCase()}`);
        if (storeCached) {
          const parsed = JSON.parse(storeCached);
          if (parsed?.store_theme) {
            themeFromCache = parsed.store_theme;
          }
        }
      } catch {}
    }
    const activeTheme = isPortalLanding 
      ? 'portal' 
      : ((settings as any)?.store_theme || (settingsForm as any)?.store_theme || themeFromCache || 'navy');
    const themeStyles = getThemeGateStyles(activeTheme, isPortalLanding);
    const displayLogo = isPortalLanding ? dynamicPlatformLightLogo : (initialGateLogoRef.current || settings.store_logo_url || dynamicPlatformLightLogo || '');
    const displayTitle = (currentSlug && settings.store_title && settings.store_title !== 'Catavor')
      ? settings.store_title
      : (currentSlug ? currentSlug.charAt(0).toUpperCase() + currentSlug.slice(1) : 'Catavor');
    const displaySubtitle = isPortalLanding
      ? 'Platform Katalog Digital & Biolink Usaha'
      : 'Mempersiapkan Halaman...';

    return (
      <div style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: themeStyles.bg,
        backgroundImage: themeStyles.bgGradient,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        color: themeStyles.titleColor,
        fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
      }}>
        <style>{`
          @keyframes loaderSlide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(300%); }
          }
        `}</style>

        {/* Clean Logo Box */}
        {isPortalLanding ? (
          dynamicPlatformLightLogo ? (
            <div style={{
              width: '88px',
              height: '88px',
              borderRadius: '1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.75rem',
              boxShadow: '0 12px 30px rgba(15, 23, 42, 0.08)',
              marginBottom: '1.25rem'
            }}>
              <img
                src={dynamicPlatformLightLogo}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
          ) : null
        ) : displayLogo ? (
          <div style={{
            width: '88px',
            height: '88px',
            borderRadius: '1.25rem',
            backgroundColor: themeStyles.logoBoxBg,
            border: themeStyles.logoBoxBorder,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.75rem',
            boxShadow: themeStyles.logoBoxShadow,
            marginBottom: '1.35rem'
          }}>
            <img 
              src={displayLogo} 
              alt={displayTitle} 
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', borderRadius: '0.25rem' }} 
            />
          </div>
        ) : null}

        {/* Store / Platform Title */}
        <h3 style={{
          margin: '0 0 0.35rem 0',
          fontSize: '1.35rem',
          fontWeight: 800,
          color: themeStyles.titleColor,
          letterSpacing: '-0.02em'
        }}>
          {displayTitle}
        </h3>
        
        {/* Subtitle */}
        <p style={{
          margin: 0,
          fontSize: '0.84rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em'
        }}>
          {displaySubtitle}
        </p>

        {/* Minimalist Progress Line */}
        <div style={{
          width: '140px',
          height: '3px',
          backgroundColor: themeStyles.trackBg,
          borderRadius: '2px',
          marginTop: '1.35rem',
          overflow: 'hidden',
          position: 'relative'
        }}>
          <div style={{
            width: '40%',
            height: '100%',
            backgroundColor: themeStyles.accent,
            borderRadius: '2px',
            animation: 'loaderSlide 1.1s infinite ease-in-out'
          }} />
        </div>

        {isPortalLanding && (
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '0.35rem', 
            marginTop: '1.25rem', 
            padding: '0.25rem 0.75rem', 
            borderRadius: '999px', 
            background: '#eff6ff', 
            border: '1px solid #bfdbfe', 
            color: '#1d4ed8', 
            fontSize: '0.74rem', 
            fontWeight: 700 
          }}>
            <Sparkles size={13} />
            <span>Memuat Platform...</span>
          </div>
        )}
      </div>
    );
  }

  // Render Dedicated Platform Administration Console for Platform Admins (Superadmin, Compliance, Support, Finance, Content)
  const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const isPlatformAdminPath = !isCatalogChooserRoute(currentPath) && (currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/'));
  if (token && isPlatformAdmin(adminUser) && isPlatformAdminPath) {
    return (
      <>
        <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b0f19', color: '#94a3b8', fontSize: '0.9rem' }}>Memuat konsol platform...</div>}>
          <PlatformRolePortal
            token={token || ''}
            currentUser={adminUser}
            onLogout={handleStableLogout}
          />
        </React.Suspense>
        {externalUrlWarning && (
          <React.Suspense fallback={null}>
            <ExternalLinkWarningModal
              url={externalUrlWarning}
              onClose={() => setExternalUrlWarning(null)}
            />
          </React.Suspense>
        )}
      </>
    );
  }

  // Dedicated Platform Staff Login Screen for Unauthenticated Platform Routes (Desktop)
  if (isPlatformAdminPath && (!token || !isPlatformAdmin(adminUser))) {
    if (token && adminUser && !isPlatformAdmin(adminUser) && (currentPath === '/admin' || currentPath.startsWith('/admin/'))) {
      const redirectUrl = resolveAuthenticatedRedirect(adminUser, storeSlug);
      const pathOnly = redirectUrl.split('?')[0];
      const fallbackSlug = (adminUser as any)?.store_slug || (adminUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
      const targetUrl = (pathOnly !== '/admin') ? redirectUrl : (fallbackSlug ? appendViewParam(`/${fallbackSlug}/admin`) : appendViewParam('/catalogs'));
      window.location.replace(targetUrl);
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0b0f19',
          color: '#f8fafc'
        }}>
          <div style={{ color: '#94a3b8', fontSize: '0.95rem' }}>Mengarahkan ke dashboard katalog...</div>
        </div>
      );
    }
    return (
      <React.Suspense fallback={<main style={{ minHeight: '100vh', backgroundColor: '#0b0f19', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>Memuat portal pengelola...</main>}>
        <DesktopPlatformLoginGate
          finalizeLogin={finalizeLogin}
          handleLoginSubmit={handleLoginSubmit}
          handleMFAVerified={handleMFAVerified}
          loginError={loginError}
          loginFieldErrors={loginFieldErrors}
          loginForm={loginForm}
          loginLoading={loginLoading}
          mfaChallenge={mfaChallenge}
          mfaSetupPending={mfaSetupPending}
          platformBranding={platformBranding}
          setLoginError={setLoginError}
          setLoginFieldErrors={setLoginFieldErrors}
          setLoginForm={setLoginForm}
          setMfaChallenge={setMfaChallenge}
          setMfaSetupPending={setMfaSetupPending}
        />
      </React.Suspense>
    );
  }

  const renderRegOtpModal = () => (showRegOTPModal ? (
    <React.Suspense fallback={null}>
    <SharedRegistrationOtpModal
      isOpen={showRegOTPModal}
      email={registerForm.email}
      recipientName={registerForm.name}
      apiBase={API_BASE}
      device="desktop"
      initialCooldown={regOTPCooldown}
      initialNotice={regOtpNotice}
      submitLabel={regOtpNextAction === 'free_submit' ? 'Verifikasi & Buat Toko' : 'Verifikasi & Lanjutkan'}
      onClose={() => setShowRegOTPModal(false)}
      onVerified={(verifiedToken) => {
        setStoredRegistrationToken(registerForm.email, verifiedToken);
        setVerificationToken(verifiedToken);
        setShowRegOTPModal(false);
        showToast('Email berhasil diverifikasi!');
        if (regOtpNextAction === 'free_submit') {
          handleRegisterSubmit(undefined, verifiedToken);
        } else {
          goToRegisterStep(2);
        }
      }}
    />
    </React.Suspense>
  ) : null);

  const renderForgotPasswordModal = () => (showForgotPasswordModal ? (
    <React.Suspense fallback={null}>
    <SharedForgotPasswordModal
      isOpen={showForgotPasswordModal}
      onClose={() => setShowForgotPasswordModal(false)}
      apiBase={API_BASE}
      device="desktop"
      initialEmail={forgotEmail}
      initialOtp={forgotOtpPrefill}
      initialStep={forgotPasswordStep}
      onResetSuccess={(res) => {
        if (res.authenticated && !res.mfaRequired && !res.mfaSetupRequired) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        setLoginForm((prev) => ({ ...prev, email: res.email, password: res.newPassword }));
        showToast('Kata sandi berhasil diatur ulang! Silakan login.', 'success');
      }}
    />
    </React.Suspense>
  ) : null);

  // Render Landing Portal Page (Guarded strictly so admin routes NEVER render marketing landing page)
  const isAnyAdminPath = currentPath.includes('/admin') || currentPath.includes('/platform') || currentPath.includes('/ops');
  if (!storeSlug && !error && !isAnyAdminPath) {
    return (
      <React.Suspense fallback={<main style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '0.92rem' }}>Memuat Catavor...</main>}>
        <DesktopPublicPortalShell
          POLICY_TAB_LABELS={POLICY_TAB_LABELS}
          adminUser={adminUser}
          agreeTerms={agreeTerms}
          agreeTermsError={agreeTermsError}
          checkCreateStoreSlug={checkCreateStoreSlug}
          createStoreError={createStoreError}
          createStoreFieldErrors={createStoreFieldErrors}
          createStoreForm={createStoreForm}
          createStoreLoading={createStoreLoading}
          createStoreSlugChecking={createStoreSlugChecking}
          createStoreSlugStatus={createStoreSlugStatus}
          desktopIdentity={desktopIdentity}
          dynamicFaqs={dynamicFaqs}
          dynamicPlatformLandingDesktopLogo={dynamicPlatformLandingDesktopLogo}
          dynamicPlatformLightLogo={dynamicPlatformLightLogo}
          expandedFaq={expandedFaq}
          fetchMyQuota={fetchMyQuota}
          fetchMyStores={fetchMyStores}
          fetchNotificationsFromBackend={fetchNotificationsFromBackend}
          fieldErrors={fieldErrors}
          getCleanDomain={getCleanDomain}
          goToRegisterStep={goToRegisterStep}
          handleBackToPlanSelect={handleBackToPlanSelect}
          handleCancelCheckout={handleCancelCheckout}
          handleCloseStoreChooserModal={handleCloseStoreChooserModal}
          handleCreateStoreSubmit={handleCreateStoreSubmit}
          handleGoogleSSO={handleGoogleSSO}
          handleLoginSubmit={handleLoginSubmit}
          handleLogout={handleLogout}
          handleOpenPolicy={handleOpenPolicy}
          handlePolicyBack={handlePolicyBack}
          handleRegisterSubmit={handleRegisterSubmit}
          handleSwitchStore={handleSwitchStore}
          isFirstTimeLogin={isFirstTimeLogin}
          isReservedStoreSlug={isReservedStoreSlug}
          isUserNavRef={isUserNavRef}
          landingCategory={landingCategory}
          loadData={loadData}
          loginError={loginError}
          loginFieldErrors={loginFieldErrors}
          loginForm={loginForm}
          loginLoading={loginLoading}
          openForgotPasswordModal={openForgotPasswordModal}
          platformBranding={platformBranding}
          platformSettings={platformSettings}
          portalTab={portalTab}
          registerBillingCycle={registerBillingCycle}
          registerError={registerError}
          registerForm={registerForm}
          registerLoading={registerLoading}
          registerPlan={registerPlan}
          registerStep={registerStep}
          renderForgotPasswordModal={renderForgotPasswordModal}
          renderPolicyPage={renderPolicyPage}
          renderRegOtpModal={renderRegOtpModal}
          resetRegisterFormState={resetRegisterFormState}
          resolveActiveStoreSlug={resolveActiveStoreSlug}
          setActivePolicyModal={setActivePolicyModal}
          setAdminTab={setAdminTab}
          setAdminUser={setAdminUser}
          setAgreeTerms={setAgreeTerms}
          setAgreeTermsError={setAgreeTermsError}
          setCreateStoreFieldErrors={setCreateStoreFieldErrors}
          setCreateStoreForm={setCreateStoreForm}
          setExpandedFaq={setExpandedFaq}
          setFieldErrors={setFieldErrors}
          setIsFirstTimeLogin={setIsFirstTimeLogin}
          setIsPasswordChanged={setIsPasswordChanged}
          setLoginError={setLoginError}
          setLoginFieldErrors={setLoginFieldErrors}
          setLoginForm={setLoginForm}
          setPortalTab={setPortalTab}
          setRegOTPCooldown={setRegOTPCooldown}
          setRegOtpNextAction={setRegOtpNextAction}
          setRegOtpNotice={setRegOtpNotice}
          setRegisterBillingCycle={setRegisterBillingCycle}
          setRegisterError={setRegisterError}
          setRegisterForm={setRegisterForm}
          setRegisterLoading={setRegisterLoading}
          setRegisterPlan={setRegisterPlan}
          setRegisterStep={setRegisterStep}
          setSettingsForm={setSettingsForm}
          setShowCreateStoreModal={setShowCreateStoreModal}
          setShowRegOTPModal={setShowRegOTPModal}
          setShowStoreSwitcherModal={setShowStoreSwitcherModal}
          setSimulatedOrderToast={setSimulatedOrderToast}
          setSlugStatus={setSlugStatus}
          setStoreSlug={setStoreSlug}
          setToast={setToast}
          setToken={setToken}
          setUserStores={setUserStores}
          setVerificationToken={setVerificationToken}
          setView={setView}
          settings={settings}
          settingsForm={settingsForm}
          showCreateStoreModal={showCreateStoreModal}
          showStoreSwitcherModal={showStoreSwitcherModal}
          showToast={showToast}
          simulatedOrderToast={simulatedOrderToast}
          slugChecking={slugChecking}
          slugStatus={slugStatus}
          storeChooserComplianceAlert={storeChooserComplianceAlert}
          storeSlug={storeSlug}
          subscriptionPlans={subscriptionPlans}
          switchingStoreSlug={switchingStoreSlug}
          toast={toast}
          token={token}
          userStores={userStores}
          validateStep1={validateStep1}
          validateStep2={validateStep2}
          verificationToken={verificationToken}
        />
      </React.Suspense>
    );
  }

  const isPublicPreviewMode = Boolean(
    isStoreOwner &&
    (view === 'catalog' || !window.location.pathname.toLowerCase().includes('/admin'))
  );

  const renderStoreOwnerPreviewBar = (_options?: { isDetail?: boolean }) => {
    if (!isPublicPreviewMode) return null;
    return (
      <aside 
        aria-label="Mode Pratinjau Publik"
        className="desktop-preview-bar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1100,
          width: '100%',
        }}
      >
        <div className="desktop-preview-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--border-light)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Eye size={14} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Mode Pratinjau Katalog
              </span>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                — Tampilan langsung yang dilihat pengunjung &amp; pelanggan Anda
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                if (isDetailActive) {
                  handleCloseDetail();
                }
                setView('admin');
                const slug = getStoreSlug();
                if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
              }}
              style={{
                backgroundColor: 'var(--primary)',
                color: '#ffffff',
                border: 'none',
                padding: '0.35rem 0.95rem',
                borderRadius: '999px',
                fontWeight: 800,
                fontSize: '0.76rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                boxShadow: '0 2px 10px var(--primary-glow)',
                transition: 'all 0.15s ease'
              }}
              title="Kembali ke Dashboard Admin"
            >
              <LayoutDashboard size={13} />
              <span>Dashboard Admin</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>
      </aside>
    );
  };

  

  return (
    <>
      {isDetailActive ? (
        selectedFauna ? (
          <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-card)', color: 'var(--text-secondary)' }}>Memuat detail produk...</div>}>
            <DesktopProductDetailView
              activeImageIndex={activeImageIndex}
              detailActionDropdownRef={detailActionDropdownRef}
              fetchDetails={fetchDetails}
              formatRupiah={formatRupiah}
              getCatalogItemUnit={getCatalogItemUnit}
              getRecommendations={getRecommendations}
              getStoreSlug={getStoreSlug}
              handleCloseDetail={handleCloseDetail}
              handleShareItem={handleShareItem}
              isPublicPreviewMode={isPublicPreviewMode}
              isStoreOwner={isStoreOwner}
              isStoreSuspended={isStoreSuspended}
              openArchiveConfirmModal={openArchiveConfirmModal}
              openEditModal={openEditModal}
              platformSettings={platformSettings}
              renderStoreOwnerPreviewBar={renderStoreOwnerPreviewBar}
              selectedFauna={selectedFauna}
              setActiveImageIndex={setActiveImageIndex}
              setAdminTab={setAdminTab}
              setItemToDelete={setItemToDelete}
              setLightboxIndex={setLightboxIndex}
              setMasterCategoryContextTab={setMasterCategoryContextTab}
              setPurchaseQty={setPurchaseQty}
              setReportEmail={setReportEmail}
              setReportModalData={setReportModalData}
              setReportNotes={setReportNotes}
              setReportReason={setReportReason}
              setShowDetailActionDropdown={setShowDetailActionDropdown}
              setShowLightbox={setShowLightbox}
              setShowMarketplacesSubMenu={setShowMarketplacesSubMenu}
              setShowPurchaseOptions={setShowPurchaseOptions}
              setShowSubscriptionModal={setShowSubscriptionModal}
              settings={settings}
              showDetailActionDropdown={showDetailActionDropdown}
              showToast={showToast}
              storeSlug={storeSlug}
              storeWAContacts={storeWAContacts}
              trackAnalytics={trackAnalytics}
              view={view}
            />
          </React.Suspense>
        ) : (
          <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--bg-card)',
          }}>
            {renderStoreOwnerPreviewBar({ isDetail: true })}
            <div style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1rem'
            }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                border: '3px solid var(--border-light)',
                borderTopColor: 'var(--primary)',
                animation: 'spin 0.8s linear infinite'
              }} />
              <span style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Memuat detail produk...
              </span>
            </div>
          </div>
        )
      ) : (
        <div className="animate-fade-in" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Persistent Mode Pratinjau Banner at the Very Top for All Public Storefront Views */}
        {renderStoreOwnerPreviewBar()}

        {/* Unified Desktop Top Stack - Sticky only in Admin, Static in Public Catalog (leaving floating solely to smart quick-search) */}
        {view !== 'admin' && (
        <ErrorBoundary sectionName="Bilah Navigasi Atas (Desktop)">
        <div className="desktop-public-top-stack">

        {/* Header (Shows stylish Catavor brand header on 404 error pages, and store header on valid pages) */}
        {error ? (
          <header className="app-header">
            <div className="container header-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <a href="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
                <span style={{ 
                  fontSize: '1.45rem', 
                  fontWeight: 800, 
                  color: '#ffffff', 
                  letterSpacing: '-0.01em',
                  fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                }}>
                  Catavor
                </span>
              </a>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button 
                  type="button"
                  className="btn-primary" 
                  onClick={() => { window.location.href = window.location.origin; }}
                  style={{ 
                    padding: '0.5rem 1.15rem', 
                    fontSize: '0.82rem', 
                    fontWeight: 800, 
                    borderRadius: '0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer'
                  }}
                >
                  <Globe size={15} />
                  <span>Portal Utama</span>
                </button>
              </div>
            </div>
          </header>
        ) : (
          <header className="app-header public-storefront-header">
            <div className="container header-content">
              <div className="logo-area">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <a 
                      href="/" 
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        textDecoration: 'none',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s ease'
                      }}
                      title="Catavor - Platform Katalog Digital"
                    >
                      <span style={{
                        fontSize: '1.25rem',
                        fontWeight: 850,
                        color: 'var(--primary)',
                        letterSpacing: '-0.025em',
                        fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
                        textShadow: '0 0 16px var(--primary-glow)',
                        lineHeight: 1
                      }}>
                        Catavor
                      </span>
                    </a>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.18rem 0.6rem',
                      borderRadius: '999px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      border: '1px solid var(--border-light)',
                      whiteSpace: 'nowrap',
                      letterSpacing: '0.02em',
                      display: 'inline-flex',
                      alignItems: 'center'
                    }}>
                      Platform Katalog
                    </span>
                  </div>
              </div>
              {!error && settings && settings.dormancy_status !== 'suspended' && !settings.is_suspended && settings.dormancy_status !== 'banned' && (
                <div className="nav-actions" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  {view === 'catalog' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleShareStore}
                        className="btn-secondary"
                        style={{
                          padding: '0.45rem 0.95rem',
                          fontSize: '0.82rem',
                          borderRadius: '8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.38rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Bagikan Profil Katalog Ini"
                      >
                        <Share2 size={14} />
                        <span>Bagikan</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleReportStore}
                        className="btn-secondary"
                        style={{
                          padding: '0.45rem 0.95rem',
                          fontSize: '0.82rem',
                          borderRadius: '8px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.38rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Laporkan Profil / Katalog Toko Ini"
                      >
                        <Flag size={14} />
                        <span>Laporkan</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button 
                        className="btn-secondary" 
                        onClick={goToCatalog}
                        style={{ padding: '0.45rem 0.95rem', fontSize: '0.82rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
                      >
                        <Eye size={14} />
                        <span>Lihat Toko Publik</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionMenuData({ type: 'admin_menu' })}
                        className="header-menu-pill-btn"
                        title="Menu Pengelola"
                      >
                        <Menu size={15} />
                        <span>Menu Admin</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            {error && (
              <div className="nav-actions" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => { window.location.href = window.location.origin; }}
                  style={{ padding: '0.45rem 1rem', fontSize: '0.82rem', fontWeight: 700, borderRadius: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid var(--border-light)' }}
                >
                  <Globe size={14} />
                  Portal Utama
                </button>
              </div>
            )}
            </div>
          </header>
        )}
      </div>
      </ErrorBoundary>
      )}

      {/* DESKTOP SMART SCROLL QUICK-SEARCH & FILTER BAR (Reveal on slight scroll-up) */}
      {!error && view === 'catalog' && activePublicTab === 'catalog' && !selectedFauna && (
        <React.Suspense fallback={null}>
          <DesktopStorefrontQuickFilterBar
            availableCategories={availableCategories}
            availableProductTypes={availableProductTypes}
            availableSubTypes={availableSubTypes}
            catalogMetrics={catalogMetrics}
            categoryCounts={categoryCounts}
            classFilter={classFilter}
            faunas={faunas}
            filteredFaunas={filteredFaunas}
            getSubtypeLabel={getSubtypeLabel}
            habitatFilter={habitatFilter}
            isPublicPreviewMode={isPublicPreviewMode}
            productTypeCounts={productTypeCounts}
            productTypeFilter={productTypeFilter}
            search={search}
            serverPagination={serverPagination}
            setClassFilter={setClassFilter}
            setHabitatFilter={setHabitatFilter}
            setProductTypeFilter={setProductTypeFilter}
            setSearch={setSearch}
            setSortBy={setSortBy}
            settings={settings}
            showStickyQuickSearch={showStickyQuickSearch}
            sortBy={sortBy}
            storefrontWA={storefrontWA}
            subTypeCounts={subTypeCounts}
            totalCatalogItemsCount={totalCatalogItemsCount}
          />
        </React.Suspense>
      )}

      {/* Main Container - Full-bleed for Admin Workspace, Standard container for Public Views */}
      <ErrorBoundary sectionName="Konten Utama (Desktop)">
      <main 
        className={view === 'admin' && Boolean(token) && isStoreOwner && isPasswordChanged ? "admin-workspace-canvas" : "container"} 
        style={view === 'admin' && Boolean(token) && isStoreOwner && isPasswordChanged ? { padding: 0, width: '100%', maxWidth: 'none', margin: 0, minHeight: '100vh', display: 'flex', flexDirection: 'column' } : { paddingBottom: '4rem' }}
      >
        {error ? (
          <div 
            className="animate-fade-in" 
            style={{ 
              padding: '4rem 2.5rem 3rem 2.5rem', 
              textAlign: 'center', 
              borderRadius: '1.25rem',
              backgroundColor: 'var(--bg-card, #ffffff)',
              border: '1px solid var(--border-light, #e2e8f0)',
              boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.06), 0 4px 6px -2px rgba(15, 23, 42, 0.02)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1.35rem',
              position: 'relative',
              maxWidth: '620px',
              margin: '3rem auto'
            }}
          >
            {/* Status Badge */}
            {(() => {
              const notFoundCopy = getNotFoundCopy({
                storeSlug,
                host: typeof window !== 'undefined' ? window.location.host : 'catavor.com',
                pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
              });
              return (
                <>
                  <div style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.5rem', 
                    padding: '0.35rem 1rem', 
                    borderRadius: '9999px', 
                    backgroundColor: 'rgba(30, 58, 138, 0.06)', 
                    border: '1px solid rgba(30, 58, 138, 0.14)', 
                    color: 'var(--primary, #1e3a8a)', 
                    fontSize: '0.75rem', 
                    fontWeight: 700, 
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase'
                  }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--primary, #1e3a8a)' }} />
                    {notFoundCopy.badge}
                  </div>

                  {/* Premium Icon Badge */}
                  <div 
                    style={{ 
                      width: '88px', 
                      height: '88px', 
                      borderRadius: '1.5rem', 
                      backgroundColor: 'rgba(30, 58, 138, 0.05)', 
                      border: '1px solid rgba(30, 58, 138, 0.12)', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      color: 'var(--primary, #1e3a8a)',
                      boxShadow: 'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 6px 16px rgba(30, 58, 138, 0.06)'
                    }}
                  >
                    {notFoundCopy.isCatalogContext ? <Store size={44} strokeWidth={1.75} /> : <Compass size={44} strokeWidth={1.75} />}
                  </div>

                  {/* Text Content */}
                  <div style={{ maxWidth: '480px', margin: '0 auto' }}>
                    <h3 style={{ 
                      fontSize: '1.6rem', 
                      fontWeight: 800, 
                      color: 'var(--text-primary, #0f172a)', 
                      marginBottom: '0.5rem', 
                      letterSpacing: '-0.02em',
                      fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
                    }}>
                      {notFoundCopy.title}
                    </h3>
                    <p style={{ 
                      fontSize: '0.94rem', 
                      color: 'var(--text-muted, #64748b)', 
                      lineHeight: 1.65, 
                      margin: 0 
                    }}>
                      {notFoundCopy.prefix}
                      <strong style={{ color: 'var(--text-primary, #0f172a)', fontWeight: 700 }}>{notFoundCopy.highlightTarget}</strong>
                      {notFoundCopy.suffix}
                    </p>
                  </div>
                </>
              );
            })()}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '0.85rem', marginTop: '0.4rem', justifyContent: 'center' }}>
              <button 
                type="button"
                className="btn-primary" 
                onClick={() => { window.location.href = window.location.origin; }}
                style={{ 
                  padding: '0.82rem 1.6rem', 
                  fontSize: '0.88rem', 
                  fontWeight: 700, 
                  borderRadius: '0.75rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.5rem', 
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(30, 58, 138, 0.2)'
                }}
              >
                <Compass size={18} />
                Ke Halaman Utama Portal
              </button>
              <button 
                type="button"
                className="btn-secondary" 
                onClick={() => { window.location.href = `${window.location.origin}/register`; }}
                style={{ 
                  padding: '0.82rem 1.5rem', 
                  fontSize: '0.88rem', 
                  fontWeight: 700, 
                  borderRadius: '0.75rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.45rem', 
                  backgroundColor: 'var(--bg-card, #ffffff)', 
                  border: '1px solid var(--border-light, #cbd5e1)',
                  color: 'var(--text-primary, #0f172a)',
                  cursor: 'pointer'
                }}
              >
                <Plus size={17} />
                Buat Katalog Anda
              </button>
            </div>

            {/* Brand Platform Footer */}
            <div style={{ borderTop: '1px solid var(--border-light, #f1f5f9)', paddingTop: '1rem', width: '100%', marginTop: '0.5rem' }}>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted, #94a3b8)', margin: 0, fontWeight: 500 }}>
                Powered by <strong style={{ color: 'var(--text-secondary, #64748b)', fontWeight: 700 }}>Catavor</strong> • Multi-Tenant Digital Catalog Platform
              </p>
            </div>
          </div>
        ) : (
        view === 'catalog' ? (
          <React.Suspense fallback={<div style={{ padding: '2rem 0' }}><h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>{settings?.store_title || 'Catavor'}</h1></div>}>
            <DesktopStorefrontCatalogView
              activeDetailItemIdRef={activeDetailItemIdRef}
              activePublicTab={activePublicTab}
              availableCategories={availableCategories}
              availableProductTypes={availableProductTypes}
              availableSubTypes={availableSubTypes}
              catalogMetrics={catalogMetrics}
              categoryCounts={categoryCounts}
              classFilter={classFilter}
              debouncedSearch={debouncedSearch}
              desktopToolbarRef={desktopToolbarRef}
              error={error}
              fetchDetails={fetchDetails}
              fetchServerCatalog={fetchServerCatalog}
              filteredFaunas={filteredFaunas}
              formatRupiah={formatRupiah}
              getStoreSlug={getStoreSlug}
              getSubtypeLabel={getSubtypeLabel}
              habitatFilter={habitatFilter}
              handleSafeExternalRedirect={handleSafeExternalRedirect}
              handleShareItem={handleShareItem}
              handleShareStore={handleShareStore}
              isCatalogLoading={isCatalogLoading}
              isFetchingMore={isFetchingMore}
              isStoreOwner={isStoreOwner}
              isStoreSuspended={isStoreSuspended}
              loading={loading}
              openCardActionMenuId={openCardActionMenuId}
              openCreateModal={openCreateModal}
              platformSettings={platformSettings}
              productTypeCounts={productTypeCounts}
              productTypeFilter={productTypeFilter}
              search={search}
              serverCatalogItems={serverCatalogItems}
              serverPagination={serverPagination}
              setActivePublicTab={setActivePublicTab}
              setClassFilter={setClassFilter}
              setHabitatFilter={setHabitatFilter}
              setOpenCardActionMenuId={setOpenCardActionMenuId}
              setPortalTab={setPortalTab}
              setProductTypeFilter={setProductTypeFilter}
              setRegisterStep={setRegisterStep}
              setReportEmail={setReportEmail}
              setReportModalData={setReportModalData}
              setReportNotes={setReportNotes}
              setReportReason={setReportReason}
              setSearch={setSearch}
              setSelectedFauna={setSelectedFauna}
              setShowSubscriptionModal={setShowSubscriptionModal}
              setSortBy={setSortBy}
              setStoreSlug={setStoreSlug}
              settings={settings}
              sortBy={sortBy}
              storeSlug={storeSlug}
              storefrontWA={storefrontWA}
              subTypeCounts={subTypeCounts}
              totalCatalogItemsCount={totalCatalogItemsCount}
            />
          </React.Suspense>
        ) : view === 'admin' ? (
          <React.Suspense fallback={<div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Memuat dashboard toko...</div>}>
            <DesktopMerchantAdminView
              activityCategory={activityCategory}
              activityHasMore={activityHasMore}
              activityLimit={activityLimit}
              activityLoading={activityLoading}
              activityLogs={activityLogs}
              activityPage={activityPage}
              activitySearch={activitySearch}
              activitySearchInput={activitySearchInput}
              activitySearchTimerRef={activitySearchTimerRef}
              activitySelectedLog={activitySelectedLog}
              activityTotal={activityTotal}
              adminActiveFilter={adminActiveFilter}
              adminCategoryCounts={adminCategoryCounts}
              adminClassFilter={adminClassFilter}
              adminPage={adminPage}
              adminPerPage={adminPerPage}
              adminProductTypeFilter={adminProductTypeFilter}
              adminSearch={adminSearch}
              adminSortBy={adminSortBy}
              adminTab={adminTab}
              adminUser={adminUser}
              analyticsData={analyticsData}
              analyticsLoading={analyticsLoading}
              analyticsPeriod={analyticsPeriod}
              authFetch={authFetch}
              availableAdminCategories={availableAdminCategories}
              availableProductTypes={availableProductTypes}
              backupPasswordError={backupPasswordError}
              backupPasswordForm={backupPasswordForm}
              backupPasswordLoading={backupPasswordLoading}
              backupPasswordSuccess={backupPasswordSuccess}
              catalogMetrics={catalogMetrics}
              copiedActivityDiff={copiedActivityDiff}
              csatComment={csatComment}
              csatHoverRating={csatHoverRating}
              csatRating={csatRating}
              desktopSuspendedView={desktopSuspendedView}
              desktopTicketChatContainerRef={desktopTicketChatContainerRef}
              dismissAboutOnboarding={dismissAboutOnboarding}
              displayedAdminItems={displayedAdminItems}
              displayedTotalItems={displayedTotalItems}
              displayedTotalPages={displayedTotalPages}
              extendingActivity={extendingActivity}
              extractTicketFromNotif={extractTicketFromNotif}
              faunas={faunas}
              fetchActivityLogs={fetchActivityLogs}
              fetchAnalytics={fetchAnalytics}
              fetchDetails={fetchDetails}
              fetchMyQuota={fetchMyQuota}
              fetchNotificationsFromBackend={fetchNotificationsFromBackend}
              fetchSupportTickets={fetchSupportTickets}
              fetchTicketDetails={fetchTicketDetails}
              filteredNotifications={filteredNotifications}
              filteredTickets={filteredTickets}
              firstPasswordError={firstPasswordError}
              firstPasswordFieldErrors={firstPasswordFieldErrors}
              firstPasswordForm={firstPasswordForm}
              firstPasswordLoading={firstPasswordLoading}
              formatRupiah={formatRupiah}
              getAuthHeaders={getAuthHeaders}
              getCategoryOptionsForType={getCategoryOptionsForType}
              getStoreSlug={getStoreSlug}
              getTicketCategoryMeta={getTicketCategoryMeta}
              getTicketPriorityMeta={getTicketPriorityMeta}
              getTicketStatusBadge={getTicketStatusBadge}
              goToCatalog={goToCatalog}
              handleAddMasterOption={handleAddMasterOption}
              handleClearSelectedNotification={handleClearSelectedNotification}
              handleDeleteMasterOption={handleDeleteMasterOption}
              handleDownloadDocument={handleDownloadDocument}
              handleExportCatalog={handleExportCatalog}
              handleExtendStoreActivity={handleExtendStoreActivity}
              handleFirstPasswordSubmit={handleFirstPasswordSubmit}
              handleGoogleSSO={handleGoogleSSO}
              handleLoginSubmit={handleLoginSubmit}
              handleLogoUpload={handleLogoUpload}
              handleLogout={handleLogout}
              handleMarkAllAsRead={handleMarkAllAsRead}
              handleMarkAsRead={handleMarkAsRead}
              handleNavigateToTicketFromNotif={handleNavigateToTicketFromNotif}
              handleNotifFilterChange={handleNotifFilterChange}
              handleOpenAppealTicket={handleOpenAppealTicket}
              handleOpenFixItem={handleOpenFixItem}
              handleProfileUpdate={handleProfileUpdate}
              handleResetProfileBackupPassword={handleResetProfileBackupPassword}
              handleSafeExternalRedirect={handleSafeExternalRedirect}
              handleSaveBackupPassword={handleSaveBackupPassword}
              handleSelectAdminTab={handleSelectAdminTab}
              handleSendProfileBackupOTP={handleSendProfileBackupOTP}
              handleSettingsSave={handleSettingsSave}
              handleStableLogout={handleStableLogout}
              handleStartOrOpenAppeal={handleStartOrOpenAppeal}
              handleSubmitCSAT={handleSubmitCSAT}
              handleSwitchStore={handleSwitchStore}
              handleThemeSelect={handleThemeSelect}
              handleTrackNotifClick={handleTrackNotifClick}
              handleUploadSupportAttachment={handleUploadSupportAttachment}
              initialProofOrder={initialProofOrder}
              initialProofUrl={initialProofUrl}
              initialSubscriptionOrders={initialSubscriptionOrders}
              isExportingActivity={isExportingActivity}
              isHybridStore={isHybridStore}
              isPasswordChanged={isPasswordChanged}
              isRealHumanAdminMessage={isRealHumanAdminMessage}
              isReservedStoreSlug={isReservedStoreSlug}
              isServerFiltering={isServerFiltering}
              isStartingAppeal={isStartingAppeal}
              isStoreOwner={isStoreOwner}
              isSubmittingCSAT={isSubmittingCSAT}
              isSubmittingReply={isSubmittingReply}
              isSubmittingTicket={isSubmittingTicket}
              isSuspendedAccount={isSuspendedAccount}
              isUploadingAttachment={isUploadingAttachment}
              isUserNavRef={isUserNavRef}
              loadData={loadData}
              loadMoreNotifications={loadMoreNotifications}
              loading={loading}
              loadingTickets={loadingTickets}
              loginError={loginError}
              loginFieldErrors={loginFieldErrors}
              loginForm={loginForm}
              loginLoading={loginLoading}
              logoUploading={logoUploading}
              masterCategoryContextTab={masterCategoryContextTab}
              merchantTicketTextareaRef={merchantTicketTextareaRef}
              messagesEndRef={messagesEndRef}
              newClassInput={newClassInput}
              newTicketForm={newTicketForm}
              notifCategoryFilter={notifCategoryFilter}
              notifFilter={notifFilter}
              notifHasMore={notifHasMore}
              notifInitialLoading={notifInitialLoading}
              notifLoadingMore={notifLoadingMore}
              notifPage={notifPage}
              notifSearchQuery={notifSearchQuery}
              notifSecurityCount={notifSecurityCount}
              notifSentinelRef={notifSentinelRef}
              notifSystemCount={notifSystemCount}
              notifications={notifications}
              openArchiveConfirmModal={openArchiveConfirmModal}
              openAttachmentLightbox={openAttachmentLightbox}
              openCreateModal={openCreateModal}
              openDocumentPreview={openDocumentPreview}
              openEditModal={openEditModal}
              openForgotPasswordModal={openForgotPasswordModal}
              openStoreChooserModal={openStoreChooserModal}
              pendingStoreLogo={pendingStoreLogo}
              platformSettings={platformSettings}
              popoverNotifications={popoverNotifications}
              productTypeCounts={productTypeCounts}
              profileError={profileError}
              profileFieldErrors={profileFieldErrors}
              profileForm={profileForm}
              profileLoading={profileLoading}
              profileOtpCode={profileOtpCode}
              profileOtpCooldown={profileOtpCooldown}
              profileOtpError={profileOtpError}
              profileOtpLoading={profileOtpLoading}
              profileOtpSent={profileOtpSent}
              profileOtpSuccess={profileOtpSuccess}
              profilePasswordMode={profilePasswordMode}
              profileSubTab={profileSubTab}
              profileSuccess={profileSuccess}
              readCount={readCount}
              readTicketIdsRef={readTicketIdsRef}
              resolveActiveStoreSlug={resolveActiveStoreSlug}
              selectedNotificationDetail={selectedNotificationDetail}
              selectedTicket={selectedTicket}
              setActivityCategory={setActivityCategory}
              setActivityLimit={setActivityLimit}
              setActivityPage={setActivityPage}
              setActivitySearch={setActivitySearch}
              setActivitySearchInput={setActivitySearchInput}
              setActivitySelectedLog={setActivitySelectedLog}
              setAdminActiveFilter={setAdminActiveFilter}
              setAdminClassFilter={setAdminClassFilter}
              setAdminPage={setAdminPage}
              setAdminPerPage={setAdminPerPage}
              setAdminProductTypeFilter={setAdminProductTypeFilter}
              setAdminSearch={setAdminSearch}
              setAdminSortBy={setAdminSortBy}
              setAdminTab={setAdminTab}
              setAnalyticsPeriod={setAnalyticsPeriod}
              setBackupPasswordError={setBackupPasswordError}
              setBackupPasswordForm={setBackupPasswordForm}
              setBackupPasswordSuccess={setBackupPasswordSuccess}
              setCopiedActivityDiff={setCopiedActivityDiff}
              setCsatComment={setCsatComment}
              setCsatHoverRating={setCsatHoverRating}
              setCsatRating={setCsatRating}
              setDesktopSuspendedView={setDesktopSuspendedView}
              setFirstPasswordFieldErrors={setFirstPasswordFieldErrors}
              setFirstPasswordForm={setFirstPasswordForm}
              setIsExportingActivity={setIsExportingActivity}
              setIsSubmittingReply={setIsSubmittingReply}
              setIsSubmittingTicket={setIsSubmittingTicket}
              setLoginFieldErrors={setLoginFieldErrors}
              setLoginForm={setLoginForm}
              setMasterCategoryContextTab={setMasterCategoryContextTab}
              setNewClassInput={setNewClassInput}
              setNewTicketForm={setNewTicketForm}
              setNotifSearchQuery={setNotifSearchQuery}
              setPendingNotifDelete={setPendingNotifDelete}
              setPendingStoreLogo={setPendingStoreLogo}
              setProfileFieldErrors={setProfileFieldErrors}
              setProfileForm={setProfileForm}
              setProfileOtpCode={setProfileOtpCode}
              setProfileOtpError={setProfileOtpError}
              setProfileOtpSuccess={setProfileOtpSuccess}
              setProfilePasswordMode={setProfilePasswordMode}
              setProfileSubTab={setProfileSubTab}
              setRenameMasterModalData={setRenameMasterModalData}
              setSelectedNotificationDetail={setSelectedNotificationDetail}
              setSelectedTicket={setSelectedTicket}
              setServerAdminItems={setServerAdminItems}
              setSettingsFieldErrors={setSettingsFieldErrors}
              setSettingsForm={setSettingsForm}
              setSettingsSlug={setSettingsSlug}
              setSettingsSubTab={setSettingsSubTab}
              setShowBackupConfirmPasswordText={setShowBackupConfirmPasswordText}
              setShowBackupCurrentPasswordText={setShowBackupCurrentPasswordText}
              setShowBackupPasswordSection={setShowBackupPasswordSection}
              setShowBackupPasswordText={setShowBackupPasswordText}
              setShowCreateStoreModal={setShowCreateStoreModal}
              setShowCreateTicketModal={setShowCreateTicketModal}
              setShowOfficialContactModal={setShowOfficialContactModal}
              setShowSlugConfirmModal={setShowSlugConfirmModal}
              setShowStoreDropdown={setShowStoreDropdown}
              setShowSubscriptionModal={setShowSubscriptionModal}
              setTicketFieldErrors={setTicketFieldErrors}
              setTicketFilter={setTicketFilter}
              setTicketJumpPage={setTicketJumpPage}
              setTicketLimit={setTicketLimit}
              setTicketNewAttachments={setTicketNewAttachments}
              setTicketPage={setTicketPage}
              setTicketReplyAttachments={setTicketReplyAttachments}
              setTicketReplyText={setTicketReplyText}
              setTicketSearch={setTicketSearch}
              setTickets={setTickets}
              setToken={setToken}
              setUserStores={setUserStores}
              settings={settings}
              settingsFieldErrors={settingsFieldErrors}
              settingsForm={settingsForm}
              settingsLoading={settingsLoading}
              settingsSlug={settingsSlug}
              settingsSubTab={settingsSubTab}
              settingsSuccess={settingsSuccess}
              showAboutOnboarding={showAboutOnboarding}
              showBackupConfirmPasswordText={showBackupConfirmPasswordText}
              showBackupCurrentPasswordText={showBackupCurrentPasswordText}
              showBackupPasswordSection={showBackupPasswordSection}
              showBackupPasswordText={showBackupPasswordText}
              showCreateTicketModal={showCreateTicketModal}
              showOfficialContactModal={showOfficialContactModal}
              showSlugConfirmModal={showSlugConfirmModal}
              showStoreDropdown={showStoreDropdown}
              showToast={showToast}
              slugCheckMessage={slugCheckMessage}
              slugCheckStatus={slugCheckStatus}
              storeQuota={storeQuota}
              storeSlug={storeSlug}
              subscriptionPlans={subscriptionPlans}
              supportAttachmentSrc={supportAttachmentSrc}
              supportCreateIdemRef={supportCreateIdemRef}
              supportReplyIdemRef={supportReplyIdemRef}
              suspendedAppealInfo={suspendedAppealInfo}
              themeMode={themeMode}
              ticketFieldErrors={ticketFieldErrors}
              ticketFilter={ticketFilter}
              ticketJumpPage={ticketJumpPage}
              ticketLimit={ticketLimit}
              ticketMetrics={ticketMetrics}
              ticketNewAttachments={ticketNewAttachments}
              ticketPage={ticketPage}
              ticketReplyAttachments={ticketReplyAttachments}
              ticketReplyText={ticketReplyText}
              ticketSearch={ticketSearch}
              ticketTotalItems={ticketTotalItems}
              ticketTotalPages={ticketTotalPages}
              tickets={tickets}
              token={token}
              totalCatalogItemsCount={totalCatalogItemsCount}
              totalNotificationsCount={totalNotificationsCount}
              unreadCount={unreadCount}
              unreadTicketsCount={unreadTicketsCount}
              userStores={userStores}
            />
          </React.Suspense>
        ) : null
        )}
      </main>
      </ErrorBoundary>
    </div>
    )}
      {/* ENTERPRISE ARCHIVE / REACTIVATE CONFIRMATION MODAL */}
      {Boolean(archiveConfirmModal || itemToDelete || deleteMasterModalData || showDiscardConfirmModal || renameMasterModalData) && (
        <React.Suspense fallback={null}>
          <DesktopAdminConfirmModals
            archiveConfirmModal={archiveConfirmModal}
            checkAuthResponse={checkAuthResponse}
            crudLoading={crudLoading}
            deleteMasterModalData={deleteMasterModalData}
            faunas={faunas}
            getAuthHeaders={getAuthHeaders}
            getStoreSlug={getStoreSlug}
            handleConfirmDiscardAndExit={handleConfirmDiscardAndExit}
            handleDesktopConfirmSaveAndExit={handleDesktopConfirmSaveAndExit}
            handleExecuteProductDelete={handleExecuteProductDelete}
            handleRenameMasterOption={handleRenameMasterOption}
            handleToggleActiveStatus={handleToggleActiveStatus}
            isDeletingItem={isDeletingItem}
            itemToDelete={itemToDelete}
            loadData={loadData}
            masterCategoryContextTab={masterCategoryContextTab}
            renameMasterModalData={renameMasterModalData}
            setAdminTab={setAdminTab}
            setArchiveConfirmModal={setArchiveConfirmModal}
            setCrudLoading={setCrudLoading}
            setDeleteMasterModalData={setDeleteMasterModalData}
            setItemToDelete={setItemToDelete}
            setRenameMasterModalData={setRenameMasterModalData}
            setShowDiscardConfirmModal={setShowDiscardConfirmModal}
            settings={settings}
            showDiscardConfirmModal={showDiscardConfirmModal}
            showToast={showToast}
            storeQuota={storeQuota}
            syncMasterOptionsFromStore={syncMasterOptionsFromStore}
          />
        </React.Suspense>
      )}

      {/* ENTERPRISE PRODUCT DELETE CONFIRMATION MODAL */}
      

      {/* CUSTOM CONFIRMATION DIALOG FOR MASTER OPTION DELETION */}
      

      {/* ADMIN CRUD ADD/EDIT MODAL WITH UNIVERSAL MULTI-CATEGORY SUPPORT */}
      {showCrudModal && (
        <React.Suspense fallback={null}>
          <DesktopProductCrudModal
            BROKEN_IMG_FALLBACK={BROKEN_IMG_FALLBACK}
            clearCrudFieldError={clearCrudFieldError}
            crudError={crudError}
            crudFieldErrors={crudFieldErrors}
            crudForm={crudForm}
            crudImages={crudImages}
            crudLoading={crudLoading}
            crudMode={crudMode}
            customClass={customClass}
            customConservationStatus={customConservationStatus}
            customShippingCoverage={customShippingCoverage}
            editingModerationMeta={editingModerationMeta}
            getCategoryOptionsForType={getCategoryOptionsForType}
            getCleanDomain={getCleanDomain}
            handleAddMasterOption={handleAddMasterOption}
            handleBatchImageUpload={handleBatchImageUpload}
            handleCloseModal={handleCloseModal}
            handleFaunaSubmit={handleFaunaSubmit}
            handleImageUpload={handleImageUpload}
            handleOverlayClick={handleOverlayClick}
            inlineStoreWaError={inlineStoreWaError}
            inlineStoreWaInputRef={inlineStoreWaInputRef}
            inlineStoreWaNumber={inlineStoreWaNumber}
            isBatchUploading={isBatchUploading}
            isFreePrice={isFreePrice}
            isModalShaking={isModalShaking}
            lastPaidPriceRef={lastPaidPriceRef}
            normalizeUploadedUrl={normalizeUploadedUrl}
            parseRupiahInput={parseRupiahInput}
            platformSettings={platformSettings}
            setCrudError={setCrudError}
            setCrudFieldErrors={setCrudFieldErrors}
            setCrudForm={setCrudForm}
            setCrudImageFiles={setCrudImageFiles}
            setCrudImages={setCrudImages}
            setCustomClass={setCustomClass}
            setInlineStoreWaError={setInlineStoreWaError}
            setInlineStoreWaNumber={setInlineStoreWaNumber}
            setIsFreePrice={setIsFreePrice}
            setShowCustomClassInput={setShowCustomClassInput}
            setShowRekberExplainerModal={setShowRekberExplainerModal}
            settings={settings}
            showCustomClassInput={showCustomClassInput}
            showCustomConservationStatusInput={showCustomConservationStatusInput}
            showCustomShippingCoverageInput={showCustomShippingCoverageInput}
            showToast={showToast}
            storeWAContacts={storeWAContacts}
            storefrontWA={storefrontWA}
            typeDraftsRef={typeDraftsRef}
            uploadProgressText={uploadProgressText}
            uploadingIndex={uploadingIndex}
          />
        </React.Suspense>
      )}

      {/* DESKTOP PROFESSIONAL DISCARD CONFIRMATION MODAL */}
      

      {/* FLOATING BOTTOM-RIGHT BACK TO TOP BUTTON (DESKTOP PUBLIC CATALOG) */}
      <SharedBackToTopButton
        formFactor="desktop"
        visibleWhen={Boolean(
          !error &&
          view === 'catalog' &&
          !showLightbox &&
          !activePolicyModal &&
          !showQuickPolicyModal &&
          !showPurchaseOptions
        )}
      />

      {/* RESPONSIVE FULL-STAGE PRODUCT LIGHTBOX (DESKTOP) */}
      {Boolean(showLightbox && selectedFauna) && (
      <React.Suspense fallback={null}>
      <ResponsiveImageLightbox
        isOpen={Boolean(showLightbox && selectedFauna)}
        images={
          selectedFauna
            ? ((selectedFauna.detailed_info?.images && Array.isArray(selectedFauna.detailed_info.images) && selectedFauna.detailed_info.images.length > 0
                ? selectedFauna.detailed_info.images
                : (selectedFauna.image_url ? [selectedFauna.image_url] : [])
              ).map((src: string, idx: number) => ({
                src,
                alt: `${selectedFauna.name} - Foto ${idx + 1}`,
                title: selectedFauna.name,
              })))
            : []
        }
        currentIndex={lightboxIndex}
        onIndexChange={(idx) => setLightboxIndex(idx)}
        onClose={() => setShowLightbox(false)}
        formFactor="desktop"
        fallbackSrc="https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=600&q=80"
        zIndex={99999}
      />
      </React.Suspense>
      )}

      {/* SUPPORT TICKET ATTACHMENTS GALLERY LIGHTBOX MODAL (DESKTOP) */}
      {attachmentLightbox?.isOpen && attachmentLightbox.images.length > 0 && (() => {
        const currentIdx = attachmentLightbox.currentIndex;
        const currentImg = attachmentLightbox.images[currentIdx] || attachmentLightbox.images[0];
        return (
          <React.Suspense fallback={null}>
          <ResponsiveImageLightbox
            isOpen={true}
            images={attachmentLightbox.images.map((att, idx) => ({
              src: supportAttachmentSrc(att),
              alt: att.file_name || `Lampiran_${idx + 1}`,
              title: att.file_name || `Lampiran_${idx + 1}`,
            }))}
            currentIndex={currentIdx}
            onIndexChange={(idx) => setAttachmentLightbox(prev => (prev ? { ...prev, currentIndex: idx } : null))}
            onClose={closeAttachmentLightbox}
            formFactor="desktop"
            zIndex={99999}
            topActions={
              <>
                <button
                  type="button"
                  title="Download Foto Lampiran"
                  onClick={() => handleDownloadAttachmentImage(supportAttachmentSrc(currentImg), currentImg.file_name)}
                  style={{
                    padding: '0.45rem 0.95rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Download size={16} /> Unduh
                </button>
                <a
                  href={supportAttachmentSrc(currentImg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Buka File Asli di Tab Baru"
                  style={{
                    padding: '0.45rem 0.95rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <ExternalLink size={16} /> Tab Baru
                </a>
              </>
            }
          />
          </React.Suspense>
        );
      })()}
      {/* In-App Document (PDF) Preview Modal (Desktop) */}
      {docPreview && docPreview.isOpen && (
        <React.Suspense fallback={null}>
          <DocumentPreviewModal
            data={docPreview}
            onClose={() => setDocPreview(null)}
            token={token || undefined}
          />
        </React.Suspense>
      )}

      {/* Global Glassmorphism Policy Modal Popup */}
      {Boolean((activePolicyModal && policies[activePolicyModal]) || showQuickPolicyModal || (showPurchaseOptions && selectedFauna) || actionMenuData || reportModalData || showRekberExplainerModal) && (
        <React.Suspense fallback={null}>
          <DesktopPublicOverlayModals
            actionMenuData={actionMenuData}
            activePolicyModal={activePolicyModal}
            adminUser={adminUser}
            formatPolicyEffectiveDate={formatPolicyEffectiveDate}
            formatRupiah={formatRupiah}
            getCatalogItemUnit={getCatalogItemUnit}
            getCleanDomain={getCleanDomain}
            getStoreSlug={getStoreSlug}
            handleLogout={handleLogout}
            handleSafeExternalRedirect={handleSafeExternalRedirect}
            handleShareItem={handleShareItem}
            handleShareStore={handleShareStore}
            isStoreOwner={isStoreOwner}
            isSubmittingReport={isSubmittingReport}
            platformSettings={platformSettings}
            policies={policies}
            reportEmail={reportEmail}
            reportFormError={reportFormError}
            reportModalData={reportModalData}
            reportNotes={reportNotes}
            reportReason={reportReason}
            selectedFauna={selectedFauna}
            setActionMenuData={setActionMenuData}
            setActivePolicyModal={setActivePolicyModal}
            setIsSubmittingReport={setIsSubmittingReport}
            setReportEmail={setReportEmail}
            setReportFormError={setReportFormError}
            setReportModalData={setReportModalData}
            setReportNotes={setReportNotes}
            setReportReason={setReportReason}
            setShowMarketplacesSubMenu={setShowMarketplacesSubMenu}
            setShowPurchaseOptions={setShowPurchaseOptions}
            setShowQuickPolicyModal={setShowQuickPolicyModal}
            setShowRekberExplainerModal={setShowRekberExplainerModal}
            setView={setView}
            settings={settings}
            showMarketplacesSubMenu={showMarketplacesSubMenu}
            showPurchaseOptions={showPurchaseOptions}
            showQuickPolicyModal={showQuickPolicyModal}
            showRekberExplainerModal={showRekberExplainerModal}
            showToast={showToast}
            storeSlug={storeSlug}
            storeWAContacts={storeWAContacts}
            trackAnalytics={trackAnalytics}
          />
        </React.Suspense>
      )}

      {renderRegOtpModal()}

      {/* Forgot Password Recovery Modal (Desktop) */}
      {renderForgotPasswordModal()}

      {/* QUICK POLICY POPOVER MODAL FOR FORMS */}
      

      {/* RENAME MASTER OPTION MODAL */}
      

      {/* DESKTOP PURCHASE OPTIONS MODAL POPUP */}
      

      {/* CONTEXT-AWARE LUXURY ACTION MENU MODAL (Bagikan / Laporkan) - Desktop */}
      

      {/* CONTEXT-AWARE LUXURY REPORT MODAL - Desktop */}
      

      {/* REKBER SYARIAH EXPLAINER MODAL POPUP */}
      

      {/* Multi-Catalog Store Chooser Hub Modal */}
      {Boolean(token) && showStoreSwitcherModal && (
      <React.Suspense fallback={null}>
      <StoreChooserModal
        isOpen={Boolean(token) && showStoreSwitcherModal}
        onClose={handleCloseStoreChooserModal}
        user={adminUser}
        stores={userStores}
        activeSlug={(() => {
          if (storeChooserComplianceAlert) return null;
          const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
          const resolved = 
            (isValid(storeSlug) ? storeSlug : null) ||
            (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
            (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null);
          if (resolved && isValid(resolved)) return resolved;
          return null;
        })()}
        complianceAlert={storeChooserComplianceAlert}
        onSelectStore={(targetStore) => handleSwitchStore(targetStore.slug)}
        onCreateNewStore={() => {
          setShowCreateStoreModal(true);
        }}
        onLogout={handleLogout}
        switchingSlug={switchingStoreSlug}
        isFirstTimeLogin={isFirstTimeLogin}
        activeTheme={(() => {
          if (storeChooserComplianceAlert) return 'navy';
          const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
          const targetSlug = (isValid(storeSlug) ? storeSlug : null) || (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) || (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null);
          return userStores.find(s => s.slug?.toLowerCase() === targetSlug?.toLowerCase())?.store_theme || (settingsForm as any)?.store_theme || (settings as any)?.store_theme || (adminUser as any)?.store_theme || 'navy';
        })()}
      />
      </React.Suspense>
      )}

      {/* Create Store Modal */}
      {showCreateStoreModal && (
  <React.Suspense fallback={null}>
    <DesktopCreateStoreModal
      checkCreateStoreSlug={checkCreateStoreSlug}
      createStoreError={createStoreError}
      createStoreFieldErrors={createStoreFieldErrors}
      createStoreForm={createStoreForm}
      createStoreLoading={createStoreLoading}
      createStoreSlugChecking={createStoreSlugChecking}
      createStoreSlugStatus={createStoreSlugStatus}
      handleCreateStoreSubmit={handleCreateStoreSubmit}
      setCreateStoreFieldErrors={setCreateStoreFieldErrors}
      setCreateStoreForm={setCreateStoreForm}
      setShowCreateStoreModal={setShowCreateStoreModal}
    />
  </React.Suspense>
)}

      {showQRModal && (
      <React.Suspense fallback={null}>
      <QRCodeModal 
        isOpen={showQRModal} 
        onClose={() => {
          setShowQRModal(false);
          const slug = storeSlug || getStoreSlug();
          if (slug) {
            if (view === 'admin') {
              const suffix = adminTab === 'share' ? '/admin/share' : '/admin/items';
              window.history.replaceState({}, '', `/${slug}${suffix}`);
            } else {
              window.history.replaceState({}, '', buildPublicStorePath(slug, '/about'));
            }
          }
        }} 
        storeSlug={storeSlug || ''} 
        storeTitle={settings.store_title}
        storeLogoUrl={settings.store_logo_url}
        storeSlogan={settings.about_slogan || settings.store_slogan}
        customDomain={(settings as any).custom_domain || storeQuota?.custom_domain}
        customDomainStatus={(settings as any).custom_domain_status || storeQuota?.custom_domain_status}
        onToast={showToast} 
      />
      </React.Suspense>
      )}

      {gatewayActivationSuccess && (
      <React.Suspense fallback={null}>
      <GatewayActivationSuccessModal
        data={gatewayActivationSuccess}
        device="desktop"
        onClose={() => setGatewayActivationSuccess(null)}
        onManageSubscription={() => {
          setAdminTab('subscription');
          setShowSubscriptionModal(true);
        }}
      />
      </React.Suspense>
      )}
      {gatewayOrderTerminal && (
      <React.Suspense fallback={null}>
      <GatewayOrderTerminalModal
        data={gatewayOrderTerminal}
        device="desktop"
        onClose={() => setGatewayOrderTerminal(null)}
        onRetryUpgrade={() => {
          setAdminTab('subscription');
          setShowSubscriptionModal(true);
        }}
      />
      </React.Suspense>
      )}

      {/* Subscription Modal for Upgrade Triggers */}
      {showSubscriptionModal && (
        <React.Suspense fallback={null}>
        <SubscriptionModal
          isOpen={showSubscriptionModal}
          onClose={() => setShowSubscriptionModal(false)}
          currentQuota={storeQuota}
          plans={subscriptionPlans}
          settings={{ ...settings, ...platformSettings }}
          initialOrders={initialSubscriptionOrders || undefined}
          initialSelectedOrder={initialProofOrder || undefined}
          initialProofUrl={initialProofUrl || undefined}
          onSuccessUpgrade={() => {
            fetchMyQuota();
            loadData();
            showToast('Status langganan dan kuota berhasil diperbarui!', 'success');
          }}
          apiBase={API_BASE}
          token={token}
        />
        </React.Suspense>
      )}

      {/* External Link Safety Prompt Modal (Desktop) */}
      {externalUrlWarning && (
        <React.Suspense fallback={null}>
          <ExternalLinkWarningModal
            url={externalUrlWarning}
            onClose={() => setExternalUrlWarning(null)}
          />
        </React.Suspense>
      )}

      {/* Floating Toast Notification */}
      {mfaChallenge && (
        <React.Suspense fallback={null}>
        <MFAChallengeView
          challenge={mfaChallenge.challenge}
          email={mfaChallenge.email}
          apiBase={API_BASE}
          onCancel={() => { setMfaChallenge(null); setLoginError(null); }}
          onVerified={handleMFAVerified}
        />
        </React.Suspense>
      )}
      {mfaSetupPending && (
        <React.Suspense fallback={null}>
        <MFAOnboardingModal
          setupToken={mfaSetupPending.setupToken}
          email={mfaSetupPending.email}
          apiBase={API_BASE}
          onCancel={() => { setMfaSetupPending(null); setLoginError(null); }}
          onCompleted={(verifiedData) => {
            const pending = mfaSetupPending;
            setMfaSetupPending(null);
            finalizeLogin(verifiedData, pending?.slug || null);
          }}
        />
        </React.Suspense>
      )}
      {mfaStepUpAction && (
        <React.Suspense fallback={null}>
        <MFAChallengeView
          email={mfaStepUpAction.email}
          apiBase={API_BASE}
          title="Konfirmasi Perubahan Kredensial"
          subtitle="Akun Anda dilindungi MFA. Masukkan kode 6 digit authenticator atau kode cadangan untuk menyimpan perubahan kata sandi."
          submitLabel="Konfirmasi & Simpan"
          cancelLabel="Batal"
          onCancel={() => setMfaStepUpAction(null)}
          onStepUpVerify={mfaStepUpAction.execute}
        />
        </React.Suspense>
      )}
      <CookieConsentBanner
        settings={{ ...platformSettings, ...settings }}
        storePlan={settings?.plan}
        isAdminView={view === 'admin'}
        isPublicCatalog={view === 'catalog' && Boolean(storeSlug)}
        itemCount={desktopAdItemCount}
        isSuspended={isStoreSuspended}
        dormancyStatus={settings?.dormancy_status}
        isBlacklisted={Boolean(settings?.is_blacklisted)}
      />
      {pendingNotifDelete && (
      <React.Suspense fallback={null}>
      <SharedNotificationDeleteDialog
        action={pendingNotifDelete}
        onCancel={() => setPendingNotifDelete(null)}
        onConfirm={(act) => {
          setPendingNotifDelete(null);
          if (act.kind === 'single') {
            handleDismissNotification(act.id);
          } else {
            handleClearReadNotifications();
          }
        }}
      />
      </React.Suspense>
      )}
      <SwipeableToast toast={toast} onClose={() => setToast(null)} position="top" />
    </>
  )
}

export default App;
