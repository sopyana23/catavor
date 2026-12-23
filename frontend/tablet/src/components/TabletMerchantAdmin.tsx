import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { Store as StoreIcon, Package, FolderTree, BarChart3, SlidersHorizontal, Bell, HelpCircle, LogOut, Plus, Search, RefreshCw, Clock, ChevronLeft, ChevronRight, ShieldCheck, Lock, Layers, ShieldAlert, Check, Archive, Eye, Receipt, Crown, RotateCcw, Edit3, X, Scale, CheckCircle2, HardDriveDownload, Loader, Megaphone, Star } from 'lucide-react';
import { useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme';
import { MerchantSidebarUtilityDock } from '../../../shared/theme/MerchantSidebarUtilityDock';
import { setupModalBackInterceptor } from '../utils/navigation';
import { useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { clearClientAuthStorage } from '../../../shared/auth/authSessionCleanup';
import { formatCatalogCardSpecLine } from '../../../shared/catalog/catalogCardHelpers';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../shared/media/productThumbnailUrl';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { fetchStoreProfileDeduped, getLastStoreProfileError, invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import {
  hasPendingCatalogChooserNotice,
  purgeDeletedCatalogClientState,
  readCatalogChooserNotice,
  recordRenamedSlugAlias,
  replaceUrlAfterModalClose,
  rewriteRenamedSlugInCurrentUrl,
  saveCatalogChooserNotice,
  type CatalogChooserNotice,
} from '../../../shared/store/catalogLifecycleSync';
import {
  MerchantBannedLockView,
  MerchantComplianceWidget,
  type BannedStoreSummary,
} from '../../../shared/compliance/MerchantComplianceComponents';
import { onApiStoreBanned } from '../utils/apiClient';
import { isCatalogChooserRoute, RESERVED_SLUGS } from '../utils/tabletRouteHelpers';
import { DEFAULT_PRODUCT_PLACEHOLDER } from '../constants';
import { DEFAULT_IMAGE_FOCUS, isProductFeatured, resolvePrimaryImageFocus, resolveProductPromoDisplay } from '../../../shared/catalog/productFocusAndPromo';
const TabletAnalyticsView = React.lazy(() => import('./TabletAnalyticsView').then(m => ({ default: m.TabletAnalyticsView })));
import type { StoreQuotaData } from './TabletSubscriptionModal';
import type { NotificationCategoryFilterKey } from '../../../shared/broadcast/notificationHelpers';
import { TabletQuotaWidget } from './TabletQuotaWidget';
import { isBillingOrdersLocation } from '../../../shared/subscription/planHelpers';
const MerchantAdsView = React.lazy(() => import('../../../shared/monetization/MerchantAdsView').then(m => ({ default: m.MerchantAdsView })));
import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags';
import type { MFAChallengeFactor } from './MFAChallengeView';
const TabletHelpdeskView = React.lazy(() => import('./TabletHelpdeskView').then(m => ({ default: m.TabletHelpdeskView })));
const TabletSuspendedLockView = React.lazy(() => import('./TabletSuspendedLockView').then(m => ({ default: m.TabletSuspendedLockView })));
import { SwipeableToast, type ToastItem } from './SwipeableToast';
const TabletPoliciesView = React.lazy(() => import('./TabletPoliciesView').then(m => ({ default: m.TabletPoliciesView })));
import { ErrorBoundary } from './ErrorBoundary';
import type { TabletProductFilterValues } from './TabletProductFilterSheet';
const TabletProductFilterSheet = React.lazy(() => import('./TabletProductFilterSheet').then(m => ({ default: m.TabletProductFilterSheet })));
import { TabletCustomSelect } from './TabletCustomSelect';
import { PendingPaymentBanner } from '../../../shared/finance/PendingPaymentBanner';
import { describeActiveManualChannels, describeAulaaChannelLabel, resolveEnabledPaymentFamilies } from '../../../shared/finance/checkoutPaymentUtils';
import type { GatewayActivationSuccessData, GatewayOrderTerminalData, GatewaySyncFeedback } from '../../../shared/finance/GatewayCheckoutExperience';
import { isPendingBlobUrl, revokePendingBlobUrl, stageDeferredImageFile } from '../../../shared/upload/deferredImageUpload';

const TabletStoreSettingsView = React.lazy(() => import('./TabletStoreSettingsView').then(m => ({ default: m.TabletStoreSettingsView })));
const TabletShareCatalogView = React.lazy(() => import('./TabletShareCatalogView').then(m => ({ default: m.TabletShareCatalogView })));
import type { CatalogStoreItem } from './StoreChooserModal';
import { TabletCreateStoreModal } from './TabletCreateStoreModal';
import { extractReusableStoreWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { appendViewParam, trySilentCookieRefresh } from '../utils/authSync';
import { hasActiveModalOverlay, useModalBackHandler } from '../utils/navigation';
import { shouldDeferCatalogPopstateToModal } from '../../../shared/navigation/itemDetailHistory';
import { createAuthFetch, isTokenExpired } from '../utils/auth';
import { isPlatformAdmin } from '../utils/rbac';
import { classifyMerchantNotificationBucket, parseModerationCase, extractTicketFromNotif } from '../utils/notificationHelpers';
import { SharedNotificationDeleteDialog } from '../../../shared/broadcast/SharedNotificationDeleteDialog';
import type { PendingNotificationDeleteAction } from '../../../shared/broadcast/notificationDeleteConfirm';
import { getItemTypeFormConfig, getAvailabilityStatusOptions, parseWAContacts } from '../utils/catalogConfig';
import {
  createInitialTypeDrafts,
  snapshotTypeDraft,
  restoreTypeDraft,
  type MultiTypeDraftBuffer
} from '../utils/catalogDraftBuffer';
import { getItemModerationMeta } from '../../../shared/moderation/itemModerationBadge';
import { formatCatalogPrice } from '../../../shared/catalog/itemFormValidation';
import type { FieldErrors } from '../../../shared/validation/commonFormValidation';
import {
  FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS,
  FOCUS_QUOTA_SYNC_COOLDOWN_MS,
  doesQuotaEventMatchActiveSlug,
  mergeQuotaIntoStoreList,
  shouldTriggerQuotaRefreshOnFocus,
  syncQuotaToLocalStorageCaches,
} from '../../../shared/subscription/quotaSync';

import {
  resolveProofImageUrl,
  DEFAULT_MASTER_CATEGORIES,
  CATALOG_TYPE_OPTIONS,
} from '../utils/tabletMerchantAdminHelpers';
import type { ItemCategoryType, CatalogTypeOption, TabletMerchantTab } from '../utils/tabletMerchantAdminHelpers';
export type { ItemCategoryType, CatalogTypeOption, TabletMerchantTab };
const TabletProductCrudModal = React.lazy(() => import('../views/merchant/TabletProductCrudModal').then(m => ({ default: m.TabletProductCrudModal })));
const TabletProductPreviewModal = React.lazy(() => import('../views/merchant/TabletProductPreviewModal').then(m => ({ default: m.TabletProductPreviewModal })));
const TabletMerchantCategoriesView = React.lazy(() => import('../views/merchant/TabletMerchantCategoriesView').then(m => ({ default: m.TabletMerchantCategoriesView })));
const TabletMerchantSubscriptionView = React.lazy(() => import('../views/merchant/TabletMerchantSubscriptionView').then(m => ({ default: m.TabletMerchantSubscriptionView })));
const TabletMerchantProfileView = React.lazy(() => import('../views/merchant/TabletMerchantProfileView').then(m => ({ default: m.TabletMerchantProfileView })));
const TabletMerchantNotificationsView = React.lazy(() => import('../views/merchant/TabletMerchantNotificationsView').then(m => ({ default: m.TabletMerchantNotificationsView })));
const TabletMerchantOverlayModals = React.lazy(() => import('../views/merchant/TabletMerchantOverlayModals').then(m => ({ default: m.TabletMerchantOverlayModals })));

export interface TabletMerchantAdminProps {
  token: string;
  currentUser: any;
  storeSlug: string;
  initialOpenStoreChooser?: boolean;
  onLogout: () => void;
  onUnauthorized?: (msg?: string) => void;
  onTokenUpdate?: (newToken: string) => void;
  onViewPublicCatalog: () => void;
  onThemeChange?: (newTheme: string, newThemeConfig?: Record<string, unknown> | null) => void;
  onSlugChanged?: (newSlug: string) => void;
  initialProofUrl?: string | null;
  initialOrders?: any[];
}

export const TabletMerchantAdmin: React.FC<TabletMerchantAdminProps> = ({
  token,
  currentUser,
  storeSlug: initialStoreSlug,
  initialOpenStoreChooser = false,
  onLogout,
  onUnauthorized,
  onTokenUpdate,
  onViewPublicCatalog,
  onThemeChange,
  onSlugChanged,
  initialProofUrl = null,
  initialOrders = []
}) => {
  // Resolve actual store slug defensively to avoid sending invalid fallback 'my-store' to backend
  const storeSlug = useMemo(() => {
    if (initialStoreSlug && initialStoreSlug !== 'my-store') return initialStoreSlug;
    if (
      initialOpenStoreChooser ||
      hasPendingCatalogChooserNotice() ||
      (typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname))
    ) {
      return '';
    }
    return (
      (currentUser as any)?.store_slug ||
      (currentUser as any)?.active_store?.slug ||
      (currentUser as any)?.stores?.[0]?.slug ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('catavor_active_slug') : '') ||
      initialStoreSlug ||
      ''
    );
  }, [initialStoreSlug, initialOpenStoreChooser, currentUser]);

  const storeSlugRef = useRef(storeSlug);
  const tabletProfileReqSeqRef = useRef(0);
  const tabletMetricsReqSeqRef = useRef(0);
  const tabletCategoriesReqSeqRef = useRef(0);
  const tabletSubOrdersReqSeqRef = useRef(0);
  const tabletTicketsReqSeqRef = useRef(0);
  const tabletTicketDetailReqSeqRef = useRef(0);
  useLayoutEffect(() => {
    storeSlugRef.current = storeSlug;
  });

  // Centralized authenticated fetch with automatic 401 session eviction (matching admin pengelola standard)
  const authFetchDepsRef = useRef({ token, onUnauthorized, onLogout });
  useLayoutEffect(() => {
    authFetchDepsRef.current = { token, onUnauthorized, onLogout };
  });
  const fetch = useCallback((input: RequestInfo | URL, init?: RequestInit) => {
    const authFetch = createAuthFetch({
      getToken: () => authFetchDepsRef.current.token,
      onUnauthorized: (msg) => {
        if (authFetchDepsRef.current.onUnauthorized) {
          authFetchDepsRef.current.onUnauthorized(msg);
        } else {
          authFetchDepsRef.current.onLogout();
        }
      }
    });
    return authFetch(input, init);
  }, []);

  // Proactive token expiration verification on mount and on idle focus/heartbeat
  useEffect(() => {
    const checkToken = async () => {
      const curToken = token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null);
      if (!curToken || isTokenExpired(curToken)) {
        const refreshed = await trySilentCookieRefresh();
        if (refreshed) {
          return;
        }
        if (onUnauthorized) {
          onUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
        } else {
          onLogout();
        }
      }
    };

    void checkToken();

    const handleFocus = () => { void checkToken(); };
    window.addEventListener('focus', handleFocus);
    const interval = setInterval(() => { void checkToken(); }, 30000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, [token, onUnauthorized, onLogout]);
  const onThemeChangeRef = useRef(onThemeChange);
  useEffect(() => {
    onThemeChangeRef.current = onThemeChange;
  }, [onThemeChange]);
  const appliedThemeRef = useRef<string>('');

  const [activeTab, setActiveTabState] = useState<TabletMerchantTab>(() => {
    if (typeof window !== 'undefined') {
      const pathnameLower = window.location.pathname.toLowerCase();
      const pathParts = pathnameLower.split('/').filter(Boolean);
      const pathSub = pathParts[0] === 'admin' ? pathParts[1] : (pathParts[1] === 'admin' ? pathParts[2] : '');
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const rawTab = (tabParam || pathSub || '').toLowerCase();
      if (rawTab === 'audit_logs') {
        return 'profile';
      }
      if (!tabParam && (pathnameLower.endsWith('/admin/help') || pathnameLower.includes('/admin/help/'))) {
        return 'help';
      }
      if (['ads', 'promotions', 'promosi', 'iklan'].includes(rawTab)) {
        return FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'items';
      }
      const v = (params.get('view') || params.get('sub') || '').toLowerCase();
      if (['orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(v) || params.get('order') || params.get('proof') || isBillingOrdersLocation(window.location)) {
        return 'subscription';
      }
      const validTabs: TabletMerchantTab[] = [
        'items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads' as TabletMerchantTab] : []), 'subscription', 'settings',
        'profile', 'notifications', 'help', 'policies', 'share'
      ];
      if (rawTab && validTabs.includes(rawTab as TabletMerchantTab)) {
        return rawTab as TabletMerchantTab;
      }
    }
    return 'items';
  });

  const [tabletSubView, setTabletSubView] = useState<'plans' | 'orders'>(() =>
    isBillingOrdersLocation() ? 'orders' : 'plans'
  );

  const handleTabletSubViewChange = useCallback((nextView: 'plans' | 'orders') => {
    setTabletSubView(nextView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextView === 'orders') {
        url.searchParams.set('view', 'orders');
        if (storeSlug) {
          url.pathname = `/${storeSlug}/admin/subscription`;
        }
      } else {
        url.searchParams.delete('view');
        url.searchParams.delete('order');
        url.searchParams.delete('proof');
      }
      window.history.pushState({ tab: 'subscription', subView: nextView }, '', url.pathname + url.search + url.hash);
    }
  }, [storeSlug]);

  const [profileSubTab, setProfileSubTabState] = useState<'info' | 'devices' | 'audit_logs' | 'danger'>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const sub = (params.get('sub') || '').toLowerCase();
      if (
        tabParam === 'audit_logs' ||
        sub === 'audit_logs' ||
        sub === 'logs' ||
        sub === 'audit-logs' ||
        path.includes('/admin/audit-logs') ||
        path.includes('/admin/profile/audit-logs')
      ) {
        return 'audit_logs';
      }
      if (
        sub === 'devices' ||
        sub === 'security' ||
        path.includes('/admin/security') ||
        path.includes('/admin/profile/security') ||
        path.includes('/admin/profile/devices')
      ) {
        return 'devices';
      }
      if (sub === 'danger' || path.includes('/admin/danger') || path.includes('/admin/profile/danger')) {
        return 'danger';
      }
    }
    return 'info';
  });

  const setActiveTab = useCallback((tab: TabletMerchantTab) => {
    if (tab === 'audit_logs') {
      setActiveTabState('profile');
      setProfileSubTabState('audit_logs');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', 'profile');
        url.searchParams.set('sub', 'audit_logs');
        url.searchParams.delete('action');
        url.searchParams.delete('id');
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
        url.searchParams.delete('item');
        window.history.pushState({ tab: 'profile', sub: 'audit_logs' }, '', url.toString());
      }
      return;
    }
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      url.searchParams.delete('action');
      url.searchParams.delete('id');
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      url.searchParams.delete('item');
      if (tab !== 'profile') {
        url.searchParams.delete('sub');
      }
      if (tab !== 'settings') {
        url.searchParams.delete('section');
      }
      window.history.pushState({ tab }, '', url.toString());
    }
  }, []);

  const setProfileSubTab = useCallback((sub: 'info' | 'devices' | 'audit_logs' | 'danger') => {
    setProfileSubTabState(sub);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'profile');
      url.searchParams.set('sub', sub);
      window.history.pushState({ tab: 'profile', sub }, '', url.toString());
    }
  }, []);

  // Reset viewport and internal scrollable panes on every admin tab/subtab switch
  useScrollToTopOnNavigation([activeTab, profileSubTab], { skipInitial: false });
  const [isNavExpanded, setIsNavExpanded] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const showToast = useCallback((msg: string, type: string = 'success') => {
    const normalizedType: ToastItem['type'] =
      type === 'error' ? 'error' : type === 'info' ? 'info' : 'success';
    setToast({ message: msg, type: normalizedType });
  }, []);

  const [, setSettingsTab] = useState<'general' | 'contact' | 'about' | 'domain' | 'danger'>('general');
  const [storeSettings, setStoreSettings] = useState(() => {
    let cachedLogo = '';
    let cachedName = '';
    let cachedTheme = 'navy';
    let cachedThemeConfig: Record<string, unknown> | null = null;
    if (typeof localStorage !== 'undefined') {
      try {
        const raw =
          (storeSlug && localStorage.getItem(`catavor_store_${storeSlug.toLowerCase()}`)) ||
          (() => {
            const fallback = localStorage.getItem('catavor_settings');
            if (!fallback) return null;
            try {
              const p = JSON.parse(fallback);
              const ps = typeof p?.slug === 'string' ? p.slug.toLowerCase() : '';
              return !storeSlug || !ps || ps === storeSlug.toLowerCase() ? fallback : null;
            } catch {
              return null;
            }
          })();
        if (raw) {
          const parsed = JSON.parse(raw);
          cachedLogo = parsed.store_logo_url || parsed.logo_url || '';
          cachedName = parsed.store_title || parsed.name || '';
          cachedTheme = parsed.store_theme || parsed.theme || 'navy';
          cachedThemeConfig = (parsed.theme_config && typeof parsed.theme_config === 'object') ? parsed.theme_config : null;
        }
      } catch {}
    }
    return {
      id: undefined as number | undefined,
      name: cachedName,
      slogan: '',
      whatsapp_number: '',
      address: '',
      operating_hours: 'Senin - Sabtu: 08:00 - 17:00 WIB',
      service_commitment: '',
      logo_url: cachedLogo,
      banner_url: '',
      store_theme: cachedTheme,
      theme_config: cachedThemeConfig,
      slug: storeSlug,
      official_website: '',
      instagram: '',
      custom_domain: '',
      custom_domain_status: 'none',
      show_hours: true,
      plan: 'free' as string,
      dormancy_status: 'active' as string,
      is_suspended: false,
      suspension_reason: '' as string,
      dormancy_suspended_at: null as string | null,
      is_paused: false
    };
  });
  const [quota, setQuota] = useState<StoreQuotaData | null>(null);
  const [subscriptionOrders, setSubscriptionOrders] = useState<any[]>(() => initialOrders || []);
  const [selectedTabletOrder, setSelectedTabletOrder] = useState<any | null>(null);
  const [previewTabletProofImg, setPreviewTabletProofImg] = useState<string | null>(() => initialProofUrl || null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<number | 'new' | null>(null);
  const [, setTicketForm] = useState({ subject: '', category: 'technical', message: '', priority: 'medium' });
  const [, setTicketDetails] = useState<any | null>(null);
  const [, setLoadingTicketDetail] = useState<boolean>(false);
  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);

  // Store Chooser & Switcher Modal State (Tablet Native)
  const [userStores, setUserStores] = useState<CatalogStoreItem[]>(() => {
    try {
      const saved = localStorage.getItem('catavor_stores');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const userStoresRef = useRef(userStores);
  useLayoutEffect(() => {
    userStoresRef.current = userStores;
  });
  const [isUserStoresLoading, setIsUserStoresLoading] = useState<boolean>(() => {
    const hasToken = Boolean((hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null) || token);
    if (!hasToken) return false;
    try {
      const saved = localStorage.getItem('catavor_stores');
      const parsed = saved ? JSON.parse(saved) : [];
      return !Array.isArray(parsed) || parsed.length === 0;
    } catch {
      return true;
    }
  });

  // Store Chooser & Switcher Modal State (Tablet Native)
  const [showStoreChooserModal, setShowStoreChooserModal] = useState<boolean>(() => {
    let hasBannedCached = false;
    try {
      const rawBanned = localStorage.getItem('catavor_banned_stores');
      const parsedBanned = rawBanned ? JSON.parse(rawBanned) : [];
      hasBannedCached = Array.isArray(parsedBanned) && parsedBanned.length > 0;
    } catch {}
    try {
      const saved = localStorage.getItem('catavor_stores');
      let parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        if (Array.isArray((currentUser as any)?.stores)) {
          parsed = (currentUser as any).stores;
        } else {
          const rawUser = localStorage.getItem('catavor_user');
          if (rawUser) {
            const u = JSON.parse(rawUser);
            if (Array.isArray(u?.stores)) parsed = u.stores;
          }
        }
      }
      if (!hasPendingCatalogChooserNotice() && !hasBannedCached && Array.isArray(parsed) && parsed.length === 1 && parsed[0]?.slug) return false;
    } catch {}
    if (initialOpenStoreChooser) {
      try {
        const saved = localStorage.getItem('catavor_stores');
        let parsed = saved ? JSON.parse(saved) : [];
        if (!Array.isArray(parsed) || parsed.length === 0) {
          if (Array.isArray((currentUser as any)?.stores)) {
            parsed = (currentUser as any).stores;
          }
        }
        if (!hasPendingCatalogChooserNotice() && !hasBannedCached && Array.isArray(parsed) && parsed.length === 1) return false;
      } catch {}
      return true;
    }
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase().replace(/\/$/, '');
      if (p === '/catalogs' || p === '/select-catalog' || p === '/stores') {
        try {
          const saved = localStorage.getItem('catavor_stores');
          let parsed = saved ? JSON.parse(saved) : [];
          if (!Array.isArray(parsed) || parsed.length === 0) {
            if (Array.isArray((currentUser as any)?.stores)) {
              parsed = (currentUser as any).stores;
            }
          }
          if (!hasPendingCatalogChooserNotice() && !hasBannedCached && Array.isArray(parsed) && parsed.length === 1) return false;
        } catch {}
        return true;
      }
    }
    return false;
  });
  const [storeChooserComplianceAlert, setStoreChooserComplianceAlert] = useState<CatalogChooserNotice | null>(() => readCatalogChooserNotice());
  const [bannedStores, setBannedStores] = useState<BannedStoreSummary[]>(() => {
    try {
      const raw = localStorage.getItem('catavor_banned_stores');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [canCreateStore, setCanCreateStore] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('catavor_can_create_store');
      if (raw === 'false') return false;
      return true;
    } catch {
      return true;
    }
  });
  const [bannedLockStore, setBannedLockStore] = useState<BannedStoreSummary | null>(null);
  const [isFirstTimeLogin, setIsFirstTimeLogin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hasNotice = hasPendingCatalogChooserNotice();
    const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
    return hasNotice || !hasActiveSlug;
  });
  const returnToChooserAfterCreateRef = useRef<boolean>(false);
  const missingStoreRecoveringRef = useRef<boolean>(false);
  const [switchingSlug, setSwitchingSlug] = useState<string | null>(null);
  const [showCreateStoreModal, setShowCreateStoreModal] = useState<boolean>(false);
  const [createStoreForm, setCreateStoreForm] = useState({
    store_name: '',
    store_slug: '',
    store_slogan: '',
    whatsapp_number: '',
    store_theme: 'navy'
  });
  const [createStoreSlugResult, setCreateStoreSlugResult] = useState<{
    slug: string;
    status: { available: boolean; message: string } | null;
  } | null>(null);
  const [createStoreLoading, setCreateStoreLoading] = useState<boolean>(false);
  const [createStoreError, setCreateStoreError] = useState<string | null>(null);
  const [createStoreFieldErrors, setCreateStoreFieldErrors] = useState<FieldErrors<'store_name' | 'store_slug'>>({});

  const [prevShowCreateStoreModal, setPrevShowCreateStoreModal] = useState(showCreateStoreModal);
  if (prevShowCreateStoreModal !== showCreateStoreModal) {
    setPrevShowCreateStoreModal(showCreateStoreModal);
    if (showCreateStoreModal) {
      setCreateStoreError(null);
      setCreateStoreFieldErrors({});
    }
  }

  const cleanCreateStoreSlug = createStoreForm.store_slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const shouldCheckCreateStoreSlug = showCreateStoreModal && cleanCreateStoreSlug.length >= 3;
  const createStoreSlugStatus = shouldCheckCreateStoreSlug && createStoreSlugResult?.slug === cleanCreateStoreSlug
    ? createStoreSlugResult.status
    : null;
  const createStoreSlugChecking = shouldCheckCreateStoreSlug && createStoreSlugResult?.slug !== cleanCreateStoreSlug;

  const handleOpenCreateStoreFromChooser = useCallback(() => {
    if (!canCreateStore) {
      showToast('Pembuatan katalog baru diblokir karena akun memiliki katalog yang diblokir permanen.', 'error');
      return;
    }
    returnToChooserAfterCreateRef.current = true;
    setCreateStoreError(null);
    setCreateStoreFieldErrors({});
    setShowCreateStoreModal(true);
  }, [canCreateStore, showToast]);

  const handleCloseCreateStoreModal = useCallback(() => {
    if (createStoreLoading) return;
    setShowCreateStoreModal(false);
    const onChooserPath = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);
    if (returnToChooserAfterCreateRef.current || (onChooserPath && !storeSlug)) {
      returnToChooserAfterCreateRef.current = false;
      setShowStoreChooserModal(true);
    }
  }, [createStoreLoading, storeSlug]);

  useModalBackHandler({
    isOpen: showCreateStoreModal,
    onClose: handleCloseCreateStoreModal,
    modalId: 'tablet-create-store-modal'
  });

  useEffect(() => {
    if (!shouldCheckCreateStoreSlug) return;
    const clean = cleanCreateStoreSlug;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/user/stores/check-slug?slug=${encodeURIComponent(clean)}`, {
          headers: { 'Accept': 'application/json' }
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        setCreateStoreSlugResult({
          slug: clean,
          status: {
            available: Boolean(data.available),
            message: data.message || (data.available ? 'Username link tersedia!' : 'Username link sudah digunakan.')
          }
        });
      } catch {
        if (!cancelled) {
          setCreateStoreSlugResult({ slug: clean, status: null });
        }
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shouldCheckCreateStoreSlug, cleanCreateStoreSlug, fetch, token]);

  const handleCreateStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { runHandleCreateStoreSubmit } = await import('../actions/tabletMerchantAdminActions');
    return runHandleCreateStoreSubmit(e, { createStoreForm, createStoreSlugStatus, currentUser, fetch, onTokenUpdate, setCreateStoreError, setCreateStoreFieldErrors, setCreateStoreLoading, setShowCreateStoreModal, setShowStoreChooserModal, setUserStores, showToast, token });
  };

  const currentUserId = currentUser?.id;
  const recoverMissingTabletAdminStore = useCallback(async (missingSlug: string, explicitBannedMessage?: string) => {
    const cleanMissing = (missingSlug || '').trim();
    if (!cleanMissing || RESERVED_SLUGS.includes(cleanMissing.toLowerCase())) return;
    if (missingStoreRecoveringRef.current) return;
    if (typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname)) return;
    missingStoreRecoveringRef.current = true;
    try {
      const verifyRes = await window.fetch('/api/auth/verify', {
        credentials: 'include',
        headers: { 'Accept': 'application/json' },
      });
      if (verifyRes.status === 401) {
        onUnauthorized?.('Sesi Anda telah berakhir. Silakan login kembali.');
        return;
      }
      if (verifyRes.ok) {
        const vData = await verifyRes.json().catch(() => ({}));
        if (vData?.success && !isPlatformAdmin(vData?.user)) {
          const remaining = Array.isArray(vData.stores) ? vData.stores : [];
          const bannedList: BannedStoreSummary[] = Array.isArray(vData.banned_stores) ? vData.banned_stores : [];
          const canCreate = typeof vData.can_create_store === 'boolean' ? vData.can_create_store : bannedList.length === 0;
          setBannedStores(bannedList);
          setCanCreateStore(canCreate);
          try {
            localStorage.setItem('catavor_banned_stores', JSON.stringify(bannedList));
            localStorage.setItem('catavor_can_create_store', String(canCreate));
          } catch {}

          const matchedBanned = bannedList.find(
            (b) => String(b?.slug || '').toLowerCase() === cleanMissing.toLowerCase()
          );
          if (matchedBanned) {
            setUserStores(remaining);
            setBannedLockStore(matchedBanned);
            invalidateStoreProfileCache(cleanMissing);
            missingStoreRecoveringRef.current = false;
            return;
          }
          const lastErr = getLastStoreProfileError(cleanMissing);
          const isBannedStore = Boolean(explicitBannedMessage || lastErr?.code === 'STORE_BANNED');
          if (!isBannedStore) {
            const renamedSlug = rewriteRenamedSlugInCurrentUrl(cleanMissing);
            if (renamedSlug && renamedSlug !== cleanMissing) {
              missingStoreRecoveringRef.current = false;
              window.location.replace(window.location.pathname + window.location.search + window.location.hash);
              return;
            }
          }

          purgeDeletedCatalogClientState({
            deletedSlug: cleanMissing,
            remainingStores: remaining,
            userId: vData?.user?.id || currentUserId,
            reason: 'not_found',
          });
          if (isBannedStore) {
            const officialMsg =
              explicitBannedMessage ||
              lastErr?.message ||
              `Profil katalog @${cleanMissing} telah dinonaktifkan permanen oleh Tim Kepatuhan platform.`;
            saveCatalogChooserNotice({
              type: 'banned',
              bannedSlug: cleanMissing,
              message: officialMsg,
            });
          }
          invalidateStoreProfileCache(cleanMissing);
          window.location.replace(appendViewParam('/catalogs'));
          return;
        }
      }
    } catch {}
    missingStoreRecoveringRef.current = false;
  }, [currentUserId, onUnauthorized]);

  useEffect(() => {
    const unsubscribe = onApiStoreBanned((payload) => {
      const bannedSlug = (payload?.bannedSlug || storeSlug || '').trim();
      const bannedMsg =
        payload?.message ||
        `Profil katalog ${bannedSlug ? `@${bannedSlug}` : 'Anda'} telah dinonaktifkan permanen oleh Tim Kepatuhan platform.`;
      if (bannedSlug && !RESERVED_SLUGS.includes(bannedSlug.toLowerCase())) {
        void recoverMissingTabletAdminStore(bannedSlug, bannedMsg);
      } else {
        const notice: CatalogChooserNotice = {
          type: 'banned',
          bannedSlug: bannedSlug || undefined,
          message: bannedMsg,
        };
        saveCatalogChooserNotice(notice);
        setStoreChooserComplianceAlert(notice);
        setShowStoreChooserModal(true);
      }
    });
    return () => unsubscribe();
  }, [storeSlug, recoverMissingTabletAdminStore]);

  const tabletUserStoresInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletUserStoresLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchUserStores = useCallback(async (forceRefresh: boolean = false) => {
    const liveToken = (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null) || token;
    if (!liveToken) {
      setIsUserStoresLoading(false);
      return;
    }
    const reqKey = storeSlug.toLowerCase();
    if (!forceRefresh) {
      const inFlight = tabletUserStoresInFlightRef.current;
      if (inFlight && inFlight.key === reqKey) {
        return inFlight.promise;
      }
      const last = tabletUserStoresLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 3000) {
        setIsUserStoresLoading(false);
        return;
      }
    }
    if (userStoresRef.current.length === 0) {
      setIsUserStoresLoading(true);
    }
    const runStoresFetch = (async () => {
    try {
      const res = await fetch('/api/user/stores', {
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.stores)) {
          const mapped: CatalogStoreItem[] = data.stores.map((st: any) => ({
            id: st.id,
            slug: st.slug,
            store_title: st.store_title || st.store_name || st.name || st.slug,
            store_slogan: st.store_slogan || st.slogan,
            store_theme: st.store_theme || st.theme || 'navy',
            store_logo_url: st.store_logo_url || st.logo_url,
            plan: st.plan,
            payment_status: st.payment_status,
            whatsapp_number: st.whatsapp_number,
            item_count: typeof st.item_count === 'number' ? st.item_count : Number(st.products_count ?? st.product_count ?? st.total_items ?? 0),
            dormancy_status: st.dormancy_status,
            is_suspended: Boolean(st.is_suspended || st.dormancy_status === 'suspended'),
            suspension_reason: st.suspension_reason,
            is_blacklisted: Boolean(st.is_blacklisted),
            last_activity_at: st.last_activity_at,
            created_at: st.created_at
          }));
          setUserStores(mapped);
          const nextBanned: BannedStoreSummary[] = Array.isArray(data.banned_stores) ? data.banned_stores : [];
          const nextCanCreate = typeof data.can_create_store === 'boolean' ? data.can_create_store : nextBanned.length === 0;
          setBannedStores(nextBanned);
          setCanCreateStore(nextCanCreate);
          try {
            localStorage.setItem('catavor_stores', JSON.stringify(mapped));
            localStorage.setItem('catavor_banned_stores', JSON.stringify(nextBanned));
            localStorage.setItem('catavor_can_create_store', String(nextCanCreate));
          } catch {}
          const currentStore = mapped.find((s: CatalogStoreItem) => s.slug.toLowerCase() === storeSlug.toLowerCase());
          if (currentStore) {
            setStoreSettings(prev => ({
              ...prev,
              id: prev.id || currentStore.id,
              logo_url: prev.logo_url || currentStore.store_logo_url || '',
              name: prev.name || currentStore.store_title || '',
              dormancy_status: currentStore.dormancy_status || prev.dormancy_status || 'active',
              plan: currentStore.plan || prev.plan || 'free',
              is_suspended: Boolean(currentStore.is_suspended || currentStore.dormancy_status === 'suspended'),
              suspension_reason: currentStore.suspension_reason || prev.suspension_reason || '',
              is_paused: Boolean(currentStore.is_suspended || currentStore.dormancy_status === 'suspended' || prev.is_paused)
            }));
          } else if (storeSlug && !RESERVED_SLUGS.includes(storeSlug.toLowerCase()) && !isPlatformAdmin(currentUser)) {
            void recoverMissingTabletAdminStore(storeSlug);
          }
        }
        tabletUserStoresLastFetchRef.current = { key: reqKey, ts: Date.now() };
      }
    } catch (err) {
      console.warn('Failed to fetch user stores for tablet:', err);
    } finally {
      if (tabletUserStoresInFlightRef.current?.key === reqKey) {
        tabletUserStoresInFlightRef.current = null;
      }
      setIsUserStoresLoading(false);
    }
    })();
    tabletUserStoresInFlightRef.current = { key: reqKey, promise: runStoresFetch };
    return runStoresFetch;
  }, [fetch, token, storeSlug, currentUser, recoverMissingTabletAdminStore]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void fetchUserStores();
    });
    return () => { cancelled = true; };
  }, [fetchUserStores]);

  const openStoreChooserModal = useCallback(() => {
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
    fetchUserStores();
    setShowStoreChooserModal(true);
  }, [fetchUserStores, userStores]);

  const handleCloseStoreChooserModal = useCallback(() => {
    const onChooserPath = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);
    if ((storeChooserComplianceAlert || hasPendingCatalogChooserNotice()) && (!storeSlug || onChooserPath)) {
      return;
    }
    setShowStoreChooserModal(false);
  }, [storeChooserComplianceAlert, storeSlug]);

  useModalBackHandler({
    isOpen: showStoreChooserModal,
    onClose: handleCloseStoreChooserModal,
    modalId: 'tablet-store-chooser'
  });

  const handleSwitchStore = useCallback(async (targetStore: CatalogStoreItem) => {
    const { runHandleSwitchStore } = await import('../actions/tabletMerchantAdminActions');
    return runHandleSwitchStore(targetStore, { currentUser, handleCloseStoreChooserModal, onThemeChange, onTokenUpdate, onUnauthorized, setSwitchingSlug, setUserStores, showToast, storeChooserComplianceAlert, storeSlug, token });
  }, [storeSlug, token, currentUser, onThemeChange, onTokenUpdate, onUnauthorized, handleCloseStoreChooserModal, storeChooserComplianceAlert, showToast]);

  const tabletFetchQuotaRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletFetchSubscriptionOrdersRef = useRef<(() => void) | null>(null);
  const tabletFetchTicketsRef = useRef<(() => void) | null>(null);
  const tabletFetchTicketDetailsRef = useRef<((ticketId: number) => void) | null>(null);
  const tabletFetchTicketsPingRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletFetchStoreProfileRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletFetchUserStoresRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletApplyQuotaSnapshotRef = useRef<((quotaData: any) => void) | null>(null);
  const tabletActiveTicketIdRef = useRef<number | 'new' | null>(null);
  const tabletTicketDebounceRef = useRef<any>(null);

  const [tabletPlatformSettings, setTabletPlatformSettings] = useState<Record<string, any>>({});
  const tabletPlatformSettingsRef = useRef(tabletPlatformSettings);
  const showToastRef = useRef(showToast);
  useLayoutEffect(() => {
    tabletPlatformSettingsRef.current = tabletPlatformSettings;
    showToastRef.current = showToast;
  });
  const [gatewayActivationSuccess, setGatewayActivationSuccess] = useState<GatewayActivationSuccessData | null>(null);
  const [gatewayOrderTerminal, setGatewayOrderTerminal] = useState<GatewayOrderTerminalData | null>(null);
  const tabletFetchNotificationsRef = useRef<(() => void) | null>(null);
  useModalBackHandler({
    isOpen: Boolean(gatewayActivationSuccess),
    onClose: () => setGatewayActivationSuccess(null),
    modalId: 'tablet-gateway-activation-success-modal'
  });
  useModalBackHandler({
    isOpen: Boolean(gatewayOrderTerminal),
    onClose: () => setGatewayOrderTerminal(null),
    modalId: 'tablet-gateway-order-terminal-modal'
  });

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(json => {
        const d = json?.data || json;
        if (d && typeof d === 'object') setTabletPlatformSettings(d);
      })
      .catch(() => {});
  }, [fetch]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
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
                if (tabletApplyQuotaSnapshotRef.current) {
                  tabletApplyQuotaSnapshotRef.current(data.quota);
                } else {
                  setQuota(data.quota);
                }
              }
              if (tabletFetchQuotaRef.current) tabletFetchQuotaRef.current(true);
              if (tabletFetchSubscriptionOrdersRef.current) tabletFetchSubscriptionOrdersRef.current();
              const resolvedPlanName = data?.plan_name || data?.quota?.plan?.name || (ordObj?.plan_code === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter');
              if (isPaid) {
                tabletFetchNotificationsRef.current?.();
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
                tabletFetchNotificationsRef.current?.();
                let liveSettings: Record<string, any> = { ...tabletPlatformSettingsRef.current };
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
                tabletFetchNotificationsRef.current?.();
                showToastRef.current(`Tagihan ${ord} telah dibatalkan`, 'info');
              } else {
                showToastRef.current(`Tagihan ${ord} menunggu pembayaran`, 'info');
              }
            })
            .catch(() => {
              showToastRef.current(`Memeriksa status tagihan ${ord}...`, 'info');
            });
        }
        params.delete('payment');
        params.delete('order_number');
        const newQuery = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
      }
    } catch {}
  }, [token, fetch]);

  const getHeaders = useCallback(() => ({
    'Content-Type': 'application/json'
  }), []);

  // Utility formatBytes
  const formatBytes = (bytes: number) => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // =========================================================================
  // FILE UPLOAD HELPER (Direct Multi-tenant Cloud Storage)
  // =========================================================================
  const handleUploadImage = async (file: File, category: 'products' | 'branding' = 'products'): Promise<string | null> => {
    if (!token) return null;
    if (file.size > 10 * 1024 * 1024) {
      showToast('Ukuran file maksimal 10MB', 'error');
      return null;
    }
    const formData = new FormData();
    formData.append('image', file);
    formData.append('category', category);
    setSaving(true);
    try {
      const res = await fetch('/api/storage/upload', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug
        },
        body: formData
      });
      const json = await res.json();
      if (res.ok && (json.url || json.data?.url)) {
        const uploadedUrl = json.url || json.data?.url;
        showToast('Foto berhasil diunggah!');
        return uploadedUrl;
      } else {
        showToast(json.message || 'Gagal mengunggah foto', 'error');
        return null;
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat mengunggah foto', 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 1. STORE SETTINGS STATE (core storeSettings declared above for early sync)
  // =========================================================================
  const [extendingActivity, setExtendingActivity] = useState<boolean>(false);
  const [suspendedViewMode, setSuspendedViewMode] = useState<'summary' | 'appeal'>(() => {
    if (typeof window !== 'undefined') {
      const pName = window.location.pathname.toLowerCase();
      const sp = new URLSearchParams(window.location.search);
      if (pName.endsWith('/help') || sp.get('tab') === 'help' || sp.get('action') === 'appeal') {
        return 'appeal';
      }
    }
    return 'summary';
  });

  // Master Categories State (Two-Tier Architecture matching Mobile & Desktop)
  const [masterCategories, setMasterCategories] = useState<Record<ItemCategoryType, string[]>>(DEFAULT_MASTER_CATEGORIES);
  const [masterCategoryContextTab, setMasterCategoryContextTab] = useState<ItemCategoryType>('physical');
  const [newCustomCategoryInput, setNewCustomCategoryInput] = useState<string>('');
  const [renameMasterModalData, setRenameMasterModalData] = useState<{
    field: 'class';
    fieldLabel?: string;
    oldValue: string;
    newValue: string;
    productType: ItemCategoryType;
  } | null>(null);
  const [deleteMasterModalData, setDeleteMasterModalData] = useState<{
    field: 'class';
    value: string;
    replacementOptions: string[];
    selectedReplacement: string;
    productType: ItemCategoryType;
  } | null>(null);

  // Product Form inline custom category input state
  const [showCustomClassInput, setShowCustomClassInput] = useState<boolean>(false);
  const [customClass, setCustomClass] = useState<string>('');
  const [isFreePrice, setIsFreePrice] = useState<boolean>(false);
  const lastPaidPriceRef = useRef<number>(0);
  const [productFieldErrors, setProductFieldErrors] = useState<Record<string, string>>({});

  const clearProductFieldError = useCallback((key: string) => {
    setProductFieldErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const fetchStoreProfile = useCallback(async (forceRefresh: boolean = false) => {
    if (!storeSlug) return;
    const reqSlug = storeSlug;
    const reqSeq = ++tabletProfileReqSeqRef.current;
    try {
      const data = await fetchStoreProfileDeduped(reqSlug, token, forceRefresh);
      if (reqSeq !== tabletProfileReqSeqRef.current || reqSlug !== storeSlugRef.current) return;
      if (data) {
        const newTheme = data.store_theme || 'navy';
        setStoreSettings({
          id: data.id,
          name: data.store_title || data.name || '',
          slogan: data.store_slogan || data.slogan || '',
          whatsapp_number: data.whatsapp_number || data.phone || '',
          address: data.about_location || data.address || '',
          operating_hours: data.about_hours || data.operating_hours || 'Senin - Sabtu: 08:00 - 17:00 WIB',
          service_commitment: '',
          logo_url: data.store_logo_url || data.logo_url || '',
          banner_url: data.promo_banner || data.banner_url || '',
          store_theme: newTheme,
          theme_config: (data.theme_config && typeof data.theme_config === 'object') ? data.theme_config : null,
          slug: data.slug || storeSlug,
          official_website: data.official_website || '',
          instagram: data.social_links?.instagram || '',
          custom_domain: data.custom_domain || '',
          custom_domain_status: data.custom_domain_status || 'none',
          show_hours: data.show_hours !== undefined ? data.show_hours : true,
          plan: data.plan || 'free',
          dormancy_status: data.dormancy_status || (data.is_suspended ? 'suspended' : 'active'),
          is_suspended: Boolean(data.is_suspended || data.dormancy_status === 'suspended'),
          suspension_reason: data.suspension_reason || '',
          dormancy_suspended_at: data.dormancy_suspended_at || null,
          is_paused: Boolean(data.is_suspended || data.dormancy_status === 'suspended' || data.is_dormant)
        });
        if (data.master_categories) {
          setMasterCategories(() => {
            const merged: Record<ItemCategoryType, string[]> = { ...DEFAULT_MASTER_CATEGORIES };
            (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(type => {
              const storeList = data.master_categories[type];
              if (Array.isArray(storeList) && storeList.length > 0) {
                merged[type] = Array.from(new Set([...(DEFAULT_MASTER_CATEGORIES[type] || []), ...storeList]));
              }
            });
            return merged;
          });
        }
        if (newTheme && newTheme !== appliedThemeRef.current) {
          appliedThemeRef.current = newTheme;
          if (onThemeChangeRef.current) {
            onThemeChangeRef.current(
              newTheme,
              (data.theme_config && typeof data.theme_config === 'object') ? data.theme_config : null,
            );
          }
        }
      } else if (storeSlug && !RESERVED_SLUGS.includes(storeSlug.toLowerCase()) && !isPlatformAdmin(currentUser)) {
        void recoverMissingTabletAdminStore(storeSlug);
      }
    } catch {
      // safe fallback
    }
  }, [storeSlug, token, currentUser, recoverMissingTabletAdminStore]);

  const handleExtendStoreActivity = useCallback(async () => {
    const { runHandleExtendStoreActivity } = await import('../actions/tabletMerchantAdminActions');
    return runHandleExtendStoreActivity({ fetch, setExtendingActivity, setStoreSettings, setUserStores, showToast, storeSlug });
  }, [fetch, storeSlug, showToast]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('reactivated') === 'true') {
          showToast('Selamat! Katalog Anda berhasil diaktifkan kembali. Masa aktif diperpanjang 45 hari.');
          params.delete('reactivated');
          const newQuery = params.toString() ? `?${params.toString()}` : '';
          window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
          setStoreSettings(prev => ({
            ...prev,
            dormancy_status: 'active',
            is_suspended: false,
            suspension_reason: 'none',
            dormancy_suspended_at: null,
            is_paused: false
          }));
        }
      } catch {}
    });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  // Export Catalog Data (CSV Excel or JSON Lossless Backup)
  const [isExportingCatalog, setIsExportingCatalog] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);

  useEffect(() => {
    if (showExportModal) {
      return setupModalBackInterceptor(() => setShowExportModal(false));
    }
  }, [showExportModal]);

  const currentStoreObj = useMemo(() => {
    const matched = userStores.find(s => s.slug?.toLowerCase() === storeSlug.toLowerCase());
    if (matched) return matched;
    return {
      id: (storeSettings as any).id || (currentUser as any)?.store_id || 0,
      slug: storeSlug,
      store_title: storeSettings.name || storeSlug
    };
  }, [userStores, storeSlug, storeSettings, currentUser]);

  const handleExportCatalog = async (format: 'csv' | 'json' = 'csv') => {
    const { runHandleExportCatalog } = await import('../actions/tabletMerchantAdminActions');
    return runHandleExportCatalog(format, { currentStoreObj, fetch, isExportingCatalog, setIsExportingCatalog, setShowExportModal, showToast, storeSlug });
  };

  const handleExportCatalogJSON = () => handleExportCatalog('json');

  // =========================================================================
  // 2. PRODUCT MANAGEMENT STATE (Server-Side Filtered & Paginated)
  // =========================================================================
  const [categories, setCategories] = useState<any[]>([]);
  const categoriesRef = useRef(categories);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);
  const [products, setProducts] = useState<any[]>([]);
  const productsRef = useRef<any[]>(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  // Helper to retrieve category options for a specific product type (Two-Tier Master Data)
  const getCategoryOptionsForType = useCallback((productType: string = 'physical'): string[] => {
    const pType = (productType || 'physical') as ItemCategoryType;
    const fromMaster = masterCategories[pType] || [];
    const fromDefaults = DEFAULT_MASTER_CATEGORIES[pType] || [];

    // Collect defaults from other product types so cross-industry defaults don't leak into this type
    const otherDefaults = new Set<string>();
    (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(otherType => {
      if (otherType !== pType) {
        (DEFAULT_MASTER_CATEGORIES[otherType] || []).forEach(c => otherDefaults.add(c));
      }
    });

    const customUsed = (productsRef.current || [])
      .filter(p => (p.product_type || 'physical') === pType && p.class)
      .map(p => p.class)
      .filter(c => !otherDefaults.has(c));

    const merged = Array.from(new Set([...fromDefaults, ...fromMaster, ...customUsed])).filter(Boolean);
    return merged.length > 0 ? merged : ['Lainnya'];
  }, [masterCategories]);

  const getDefaultCategoryForType = useCallback((productType: string = 'physical'): string => {
    const options = getCategoryOptionsForType(productType);
    return options[0] || 'Lainnya';
  }, [getCategoryOptionsForType]);

  const [selectedProductId, setSelectedProductId] = useState<number | string | null>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const isActionNew = q.get('action') === 'new' || q.get('action') === 'create' || p.includes('/admin/items/create') || p.includes('/admin/items/new');
      if (isActionNew) {
        return 'new';
      }
      const qEdit = q.get('edit') || q.get('id');
      const isActionEdit = q.get('action') === 'edit' || Boolean(q.get('edit')) || p.includes('/admin/items/edit');
      if (isActionEdit) {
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
      }
    }
    return null;
  });
  const [isSelectingProductType, setIsSelectingProductType] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const isActionNew = q.get('action') === 'new' || q.get('action') === 'create' || p.includes('/admin/items/create') || p.includes('/admin/items/new');
      if (isActionNew) {
        const parts = p.split('/').filter(Boolean);
        const createIdx = parts.indexOf('create');
        const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
        const hasSpecificType = (createIdx !== -1 && parts[createIdx + 1] && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(parts[createIdx + 1].toLowerCase())) ||
          ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(qType);
        return !hasSpecificType;
      }
    }
    return false;
  });

  // Responsive Tablet Form-Factor Tracking (Tablet Mini < 880px vs Tablet Lebar >= 880px)
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth < 880);

  useEffect(() => {
    const handleResize = () => {
      setIsNarrowScreen(window.innerWidth < 880);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Narrow screen and single-pane back interceptions are managed natively by TabletMasterDetailView

  // Adaptive compact workspace detection: activates when screen is narrow OR sidebar is expanded (taking 250px)
  const isNarrowFilterBar = useMemo(() => {
    if (isNarrowScreen) return true;
    if (isNavExpanded) return true;
    if (typeof window !== 'undefined' && window.innerWidth < 1140) return true;
    return false;
  }, [isNarrowScreen, isNavExpanded]);

  const [productSearch, setProductSearch] = useState<string>('');
  const [productStatusFilter, setProductStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productTypeFilter, setProductTypeFilter] = useState<string>('all');
  const [productSortFilter, setProductSortFilter] = useState<string>('newest');
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'in_stock' | 'low' | 'out' | 'out_of_stock'>('all');
  const [isProductFilterOpen, setIsProductFilterOpen] = useState<boolean>(false);
  const [productPage, setProductPage] = useState<number>(1);
  const [productPerPage, setProductPerPage] = useState<number>(10);
  const [productTotalPages, setProductTotalPages] = useState<number>(1);
  const [productTotalRecords, setProductTotalRecords] = useState<number>(0);
  const [archiveConfirmModal, setArchiveConfirmModal] = useState<{
    item: any;
    targetActive: boolean;
  } | null>(null);
  const [previewProduct, setPreviewProduct] = useState<any | null>(null);
  const [previewImageIndex, setPreviewImageIndex] = useState<number>(0);
  const [showPreviewLightbox, setShowPreviewLightbox] = useState<boolean>(false);
  const [adminDetailDragOffset, setAdminDetailDragOffset] = useState<number>(0);
  const [isAdminDetailDragging, setIsAdminDetailDragging] = useState<boolean>(false);
  const adminDetailTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const adminDetailSwipedRef = useRef<boolean>(false);
  const [catalogMetrics, setCatalogMetrics] = useState<{
    total_items?: number;
    active_items?: number;
    archived_items?: number;
    out_of_stock_items?: number;
    low_stock_items?: number;
    total_categories?: number;
    total_value?: number;
    by_type?: Record<string, number>;
    by_category?: Record<string, number>;
  } | null>(null);
  const [hasEverLoadedProducts, setHasEverLoadedProducts] = useState<boolean>(false);

  // Active filter count for badge indicator
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (productStatusFilter !== 'all') count++;
    if (productCategoryFilter !== 'all') count++;
    if (productTypeFilter !== 'all') count++;
    if (productSortFilter !== 'newest') count++;
    if (productStockFilter !== 'all') count++;
    return count;
  }, [productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter]);

  // When catalog has 0 items ever, hide filter bar, metrics, and pagination per user requirement
  const isCatalogCompletelyEmpty = useMemo(() => {
    if (!hasEverLoadedProducts) return false;
    if (catalogMetrics && typeof catalogMetrics.total_items === 'number') {
      return catalogMetrics.total_items === 0;
    }
    return (
      productTotalRecords === 0 &&
      !productSearch.trim() &&
      activeFilterCount === 0
    );
  }, [hasEverLoadedProducts, catalogMetrics, productTotalRecords, productSearch, activeFilterCount]);

  // Distinct catalog types present in the store's inventory
  const availableCatalogTypes = useMemo(() => {
    // 1. Check catalogMetrics.by_type
    if (catalogMetrics?.by_type) {
      const typesFromMetrics = Object.keys(catalogMetrics.by_type).filter(
        k => (catalogMetrics.by_type?.[k] || 0) > 0
      );
      if (typesFromMetrics.length > 0) return typesFromMetrics;
    }
    // 2. Fallback to products array
    const safeProducts = Array.isArray(products) ? products : [];
    const typesFromProducts = safeProducts
      .map(p => p?.product_type || 'physical')
      .filter(Boolean);
    return Array.from(new Set(typesFromProducts));
  }, [catalogMetrics, products]);

  // Hybrid store flag: true only if there are 2 or more distinct catalog types in the items
  const isHybridStore = availableCatalogTypes.length > 1;

  // Auto-reset productTypeFilter to 'all' if store only has 1 catalog type
  if (!isHybridStore && productTypeFilter !== 'all') {
    setProductTypeFilter('all');
  }

  const handleApplyProductFilters = (filters: TabletProductFilterValues) => {
    setProductStatusFilter(filters.status);
    setProductSortFilter(filters.sort);
    setProductTypeFilter(filters.productType);
    setProductCategoryFilter(filters.categoryId);
    setProductStockFilter(filters.stockStatus);
    setProductPage(1);
  };

  const handleResetAllFilters = () => {
    setProductSearch('');
    setProductStatusFilter('all');
    setProductCategoryFilter('all');
    setProductTypeFilter('all');
    setProductSortFilter('newest');
    setProductStockFilter('all');
    setProductPage(1);
  };

  const [productPhotos, setProductPhotos] = useState<string[]>(['']);
  const [productImageFocus, setProductImageFocus] = useState<string[]>([DEFAULT_IMAGE_FOCUS]);
  const [pendingProductPhotoFiles, setPendingProductPhotoFiles] = useState<Record<string, File>>({});
  const pendingProductPhotoFilesRef = useRef<Record<string, File>>({});
  useLayoutEffect(() => {
    pendingProductPhotoFilesRef.current = pendingProductPhotoFiles;
  });
  const [isBatchUploading, setIsBatchUploading] = useState<boolean>(false);
  const [uploadingPhotoIndex, setUploadingPhotoIndex] = useState<number | null>(null);

  const clearAllPendingProductPhotos = useCallback(() => {
    const map = pendingProductPhotoFilesRef.current;
    Object.keys(map).forEach((blobUrl) => revokePendingBlobUrl(blobUrl));
    setPendingProductPhotoFiles({});
  }, []);

  useEffect(() => {
    return () => {
      Object.keys(pendingProductPhotoFilesRef.current).forEach((blobUrl) => revokePendingBlobUrl(blobUrl));
    };
  }, []);
  const [editingModerationMeta, setEditingModerationMeta] = useState<{ status: string; reason: string } | null>(null);

  const [productForm, setProductForm] = useState(() => {
    let initialType = '';
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
      if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(qType)) {
        initialType = qType;
      } else {
        const parts = p.split('/').filter(Boolean);
        const createIdx = parts.indexOf('create');
        if (createIdx !== -1 && parts[createIdx + 1]) {
          const cand = parts[createIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(cand)) {
            initialType = cand;
          }
        }
        const editIdx = parts.indexOf('edit');
        if (editIdx !== -1 && parts[editIdx + 1]) {
          const cand = parts[editIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(cand)) {
            initialType = cand;
          }
        }
      }
    }
    const defaultAttrs: Record<string, any> = {};
    if (initialType) {
      if (initialType === 'physical') {
        defaultAttrs.condition = 'Baru';
        defaultAttrs.weight = 100;
      } else if (initialType === 'food') {
        defaultAttrs.halal_status = 'Bersertifikat Halal Resmi (BPJPH / MUI)';
        defaultAttrs.storage_temp = 'Suhu Ruang';
      } else if (initialType === 'digital') {
        defaultAttrs.file_format = 'PDF';
        defaultAttrs.file_size = '10 MB';
        defaultAttrs.license_type = 'Lisensi Personal';
      }
      defaultAttrs.conservation_status = getAvailabilityStatusOptions(initialType as ItemCategoryType)[0].value;
    }
    return {
      id: 0,
      name: '',
      price: 0,
      compare_at_price: '' as string | number,
      is_featured: false,
      stock: 1,
      category_id: '',
      class: '',
      product_type: initialType,
      conservation_status: initialType ? getAvailabilityStatusOptions(initialType as ItemCategoryType)[0].value : 'Tersedia',
      scientific_name: '',
      unit: 'Pcs',
      description: '',
      image_url: '',
      video_url: '',
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      max_order: '' as string | number,
      shipping_terms: '',
      warranty_info: '',
      shipping_coverage: 'Bisa Kirim se-Indonesia',
      purchase_links: [] as Array<{ platform: string; url: string }>,
      enable_wa_rekber: true,
      enable_wa_direct: true,
      whatsapp_contact_id: 'default',
      gallery_images: [] as string[],
      attributes: defaultAttrs
    };
  });

  // Scoped Multi-Type Draft Buffer: preserves canonical item inputs & isolates per-type attributes across switches
  const typeDraftsRef = useRef<MultiTypeDraftBuffer>(createInitialTypeDrafts('physical'));

  const storeWAContacts = useMemo(() => {
    return parseWAContacts(storeSettings.whatsapp_number);
  }, [storeSettings.whatsapp_number]);

  const storefrontWA = useMemo(() => {
    return storeWAContacts.find(c => c.is_default || c.use_for_storefront) || storeWAContacts[0] || null;
  }, [storeWAContacts]);
  const [inlineStoreWaNumber, setInlineStoreWaNumber] = useState<string>('');
  const [inlineStoreWaError, setInlineStoreWaError] = useState<string | null>(null);
  const inlineStoreWaInputRef = useRef<HTMLInputElement | null>(null);
  const [prevSelectedProductIdForWa, setPrevSelectedProductIdForWa] = useState(selectedProductId);
  if (prevSelectedProductIdForWa !== selectedProductId) {
    setPrevSelectedProductIdForWa(selectedProductId);
    setInlineStoreWaError(null);
    setInlineStoreWaNumber('');
  }

  const releasePendingBlobAt = (candidateUrl?: string) => {
    if (candidateUrl && isPendingBlobUrl(candidateUrl)) {
      revokePendingBlobUrl(candidateUrl);
      setPendingProductPhotoFiles(prev => {
        if (!prev[candidateUrl]) return prev;
        const next = { ...prev };
        delete next[candidateUrl];
        return next;
      });
    }
  };

  const handleUpdateProductPhoto = (index: number, val: string) => {
    const prevAtIdx = productPhotos[index];
    if (prevAtIdx && prevAtIdx !== val) {
      releasePendingBlobAt(prevAtIdx);
    }
    setProductPhotos(prev => {
      const next = [...prev];
      next[index] = val;
      if (next.some(p => p && p.trim() !== '')) {
        clearProductFieldError('photos');
      }
      return next;
    });
    setProductImageFocus(prev => {
      const next = [...prev];
      next[index] = DEFAULT_IMAGE_FOCUS;
      return next;
    });
  };

  const handleAddPhotoRow = () => {
    if (productPhotos.length < 10) {
      setProductPhotos(prev => [...prev, '']);
      setProductImageFocus(prev => [...prev, DEFAULT_IMAGE_FOCUS]);
    }
  };

  const handleRemovePhotoRow = (index: number) => {
    releasePendingBlobAt(productPhotos[index]);
    setProductPhotos(prev => {
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : [''];
    });
    setProductImageFocus(prev => {
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : [DEFAULT_IMAGE_FOCUS];
    });
  };

  const handleUploadPhotoAtIndex = async (index: number, file: File) => {
    setUploadingPhotoIndex(index);
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 10 * 1024 * 1024,
        maxSizeLabel: 'Ukuran file maksimal 10MB',
      });
      if (!staged.ok) {
        showToast(staged.error, 'error');
        return;
      }
      releasePendingBlobAt(productPhotos[index]);
      setPendingProductPhotoFiles(prev => ({
        ...prev,
        [staged.selection.previewUrl]: staged.selection.file,
      }));
      setProductPhotos(prev => {
        const next = [...prev];
        next[index] = staged.selection.previewUrl;
        return next;
      });
      setProductImageFocus(prev => {
        const next = [...prev];
        next[index] = DEFAULT_IMAGE_FOCUS;
        return next;
      });
      clearProductFieldError('photos');
      showToast('Foto siap. Klik Simpan Item', 'info');
    } finally {
      setUploadingPhotoIndex(null);
    }
  };

  const handleBatchPhotoUpload = async (files: FileList) => {
    const { runHandleBatchPhotoUpload } = await import('../actions/tabletMerchantAdminActions');
    return runHandleBatchPhotoUpload(files, { clearProductFieldError, productImageFocus, productPhotos, setIsBatchUploading, setPendingProductPhotoFiles, setProductImageFocus, setProductPhotos, showToast });
  };

  const handleAddPurchaseLink = () => {
    setProductForm(prev => ({
      ...prev,
      purchase_links: [...prev.purchase_links, { platform: '', url: '' }]
    }));
  };

  const handleUpdatePurchaseLink = (index: number, field: 'platform' | 'url', val: string) => {
    setProductForm(prev => {
      const next = [...prev.purchase_links];
      next[index] = { ...next[index], [field]: val };
      return { ...prev, purchase_links: next };
    });
  };

  const handleRemovePurchaseLink = (index: number) => {
    setProductForm(prev => ({
      ...prev,
      purchase_links: prev.purchase_links.filter((_, i) => i !== index)
    }));
    setProductFieldErrors(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        if (k.startsWith('purchase_link_')) delete next[k];
      });
      return next;
    });
  };

  const handleCancelToProductTypeSelection = useCallback(async () => {
    const { runHandleCancelToProductTypeSelection } = await import('../actions/tabletMerchantAdminActions');
    return runHandleCancelToProductTypeSelection({ categoriesRef, clearAllPendingProductPhotos, lastPaidPriceRef, setCustomClass, setEditingModerationMeta, setIsFreePrice, setIsSelectingProductType, setProductFieldErrors, setProductForm, setProductImageFocus, setProductPhotos, setSelectedProductId, setShowCustomClassInput });
  }, [clearAllPendingProductPhotos]);

  const activeHydratingProductIdRef = useRef<number | null>(null);
  const selectedProductIdRef = useRef(selectedProductId);
  const handleSelectProduct = async (prod: any) => {
    const { runHandleSelectProduct } = await import('../actions/tabletMerchantAdminActions');
    return runHandleSelectProduct(prod, { activeHydratingProductIdRef, categories, clearAllPendingProductPhotos, fetch, getDefaultCategoryForType, lastPaidPriceRef, setCustomClass, setEditingModerationMeta, setIsFreePrice, setIsSelectingProductType, setProductFieldErrors, setProductForm, setProductImageFocus, setProductPhotos, setSelectedProductId, setShowCustomClassInput, showToast, storeSlug, typeDraftsRef });
  };
  const handleSelectProductRef = useRef(handleSelectProduct);
  useLayoutEffect(() => {
    selectedProductIdRef.current = selectedProductId;
    handleSelectProductRef.current = handleSelectProduct;
  });

  const tabletProductsAbortRef = useRef<AbortController | null>(null);
  const tabletProductsReqSeqRef = useRef<number>(0);

  const fetchProducts = useCallback(async (
    page: number,
    search: string = '',
    status: string = 'all',
    catId: string = 'all',
    pType: string = 'all',
    sort: string = 'newest',
    stock: string = 'all',
    perPage: number = 10
  ) => {
    const reqSeq = ++tabletProductsReqSeqRef.current;
    tabletProductsAbortRef.current?.abort();
    const controller = new AbortController();
    tabletProductsAbortRef.current = controller;

    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(perPage),
        search: search,
        status: status
      });
      if (catId && catId !== 'all') {
        query.set('category_id', catId);
      }
      if (pType && pType !== 'all') {
        query.set('product_type', pType);
      }
      if (sort && sort !== 'newest') {
        query.set('sort', sort);
      }
      if (stock && stock !== 'all') {
        query.set('stock', stock);
      }

      const endpoint = storeSlug
        ? `/api/u/${encodeURIComponent(storeSlug)}/products?view=merchant&${query.toString()}`
        : `/api/products?${query.toString()}`;

      const res = await fetch(endpoint, {
        headers: {
          'X-Store-Slug': storeSlug,
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      if (reqSeq !== tabletProductsReqSeqRef.current) return;

      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== tabletProductsReqSeqRef.current) return;
        const rawList = json.data ?? json.products;
        const list = Array.isArray(rawList) ? rawList : Array.isArray(rawList?.items) ? rawList.items : [];
        const pagination = json.pagination;
        const totalItems = pagination?.total_items ?? json.total ?? list.length;
        const totalPages = pagination?.total_pages ?? json.totalPages ?? Math.max(1, Math.ceil(totalItems / perPage));
        setProducts(list);
        setProductPage(page);
        setProductTotalPages(totalPages);
        setProductTotalRecords(totalItems);
        setHasEverLoadedProducts(true);

        const activeSelectedId = selectedProductIdRef.current;
        if (activeSelectedId && activeSelectedId !== 'new') {
          const targetId = typeof activeSelectedId === 'number' ? activeSelectedId : parseInt(String(activeSelectedId), 10);
          const found = list.find((p: any) => p && p.id === targetId);
          if (found) {
            void handleSelectProductRef.current(found);
          } else {
            try {
              const singleRes = await fetch(`/api/products/${targetId}`, {
                headers: {
                  'X-Store-Slug': storeSlug,
                  'Accept': 'application/json'
                },
                signal: controller.signal
              });
              if (singleRes.ok) {
                const sJson = await singleRes.json();
                const singleProd = sJson.data || sJson.product;
                if (singleProd && reqSeq === tabletProductsReqSeqRef.current) {
                  void handleSelectProductRef.current(singleProd);
                }
              }
            } catch {}
          }
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      // safe fallback
    } finally {
      if (reqSeq === tabletProductsReqSeqRef.current) {
        setLoading(false);
      }
    }
  }, [fetch, storeSlug]);

  const fetchCatalogMetrics = useCallback(async () => {
    if (!storeSlug) return;
    const reqSlug = storeSlug;
    const reqSeq = ++tabletMetricsReqSeqRef.current;
    try {
      const res = await fetch(`/api/u/${encodeURIComponent(reqSlug)}/catalog-metrics?view=merchant`, {
        headers: {
          'X-Store-Slug': reqSlug,
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== tabletMetricsReqSeqRef.current || reqSlug !== storeSlugRef.current) return;
        if (json.success && json.data) {
          setCatalogMetrics(json.data);
        }
      }
    } catch {}
  }, [fetch, storeSlug]);

  const handleSelectProductType = (typeId: string) => {
    const targetType = typeId as ItemCategoryType;
    const typeDef = CATALOG_TYPE_OPTIONS.find(t => t.id === typeId);
    const typeConfig = getItemTypeFormConfig(targetType);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'new');
      url.searchParams.set('type', typeId);
      window.history.replaceState({ tab: 'items', action: 'new', type: typeId }, '', url.toString());
    } catch {}

    const targetDraft = restoreTypeDraft(targetType, typeDraftsRef.current);
    const statusOpts = getAvailabilityStatusOptions(targetType);

    setProductForm(prev => {
      const isDefaultUnit = !prev.unit || prev.unit === 'Pcs' || CATALOG_TYPE_OPTIONS.some(o => o.defaultUnit === prev.unit);
      const shouldUpdateUnit = prev.id === 0 && isDefaultUnit;

      return {
        ...prev,
        product_type: typeId,
        conservation_status: targetDraft.conservation_status || statusOpts[0].value,
        class: targetDraft.class || (typeConfig.categoryOptions[0] || 'Lainnya'),
        unit: shouldUpdateUnit ? (typeDef?.defaultUnit || 'Pcs') : prev.unit,
        shipping_coverage: targetDraft.shipping_coverage || typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
        enable_wa_rekber: (typeId === 'property' || typeId === 'automotive') ? false : (prev.enable_wa_rekber !== undefined ? prev.enable_wa_rekber : true),
        attributes: {
          ...prev.attributes,
          ...targetDraft.attributes
        }
      };
    });

    if (targetDraft.customClass) {
      setCustomClass(targetDraft.customClass);
      setShowCustomClassInput(true);
    } else {
      setCustomClass('');
      setShowCustomClassInput(false);
    }

    setIsSelectingProductType(false);
    setProductFieldErrors({});
    showToast(`Format katalog beralih ke ${typeDef?.name || typeId}. Data umum & foto dipertahankan.`, 'success');
  };

  const handleBackToTypeSelection = () => {
    if (productForm.product_type) {
      typeDraftsRef.current = snapshotTypeDraft(
        productForm.product_type as ItemCategoryType,
        showCustomClassInput ? customClass.trim() : productForm.class,
        productForm.shipping_coverage,
        productForm.conservation_status,
        productForm.attributes,
        showCustomClassInput ? customClass.trim() : '',
        typeDraftsRef.current
      );
    }
    setIsSelectingProductType(true);
    setProductForm(prev => ({ ...prev, product_type: '' }));
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      window.history.replaceState({ tab: 'items', action: 'new' }, '', url.toString());
    } catch {}
  };

  const handleCloseProductDetail = () => {
    setPreviewProduct(null);
    setShowPreviewLightbox(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('item');
      window.history.replaceState({ tab: 'items' }, '', url.toString());
    } catch {}
  };

  // Sub-workflow Back Interceptor 1 (Step 2 -> Step 1):
  // When merchant is in Step 2 (Product Input Form) during new product creation,
  // pressing hardware/browser Back or swipe gesture reverts back to Step 1 (Pilih Tipe Katalog)
  useModalBackHandler({
    isOpen: activeTab === 'items' && selectedProductId === 'new' && !isSelectingProductType && Boolean(productForm.product_type),
    onClose: handleBackToTypeSelection,
    modalId: 'tablet_new_item_form_step'
  });

  // Sub-workflow Back Interceptor 2 (Step 1 -> Cancel creation):
  // When merchant is in Step 1 (Pilih Tipe) during new product creation,
  // pressing hardware/browser Back cancels creation and restores previous view
  useModalBackHandler({
    isOpen: activeTab === 'items' && selectedProductId === 'new' && isSelectingProductType,
    onClose: () => {
      setSelectedProductId(null);
      setIsSelectingProductType(false);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('action');
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
        window.history.replaceState({ tab: 'items' }, '', url.toString());
      } catch {}
    },
    modalId: 'tablet_new_item_type_step'
  });

  // Sub-workflow Back Interceptor for Edit Product Form:
  useModalBackHandler({
    isOpen: activeTab === 'items' && typeof selectedProductId === 'number',
    onClose: () => {
      setSelectedProductId(null);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('action');
        url.searchParams.delete('id');
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
        window.history.replaceState({ tab: 'items' }, '', url.toString());
      } catch {}
    },
    modalId: 'tablet_edit_item_modal'
  });

  // Sub-workflow Back Interceptor for Archive Confirm Modal:
  useModalBackHandler({
    isOpen: activeTab === 'items' && Boolean(archiveConfirmModal),
    onClose: () => {
      setArchiveConfirmModal(null);
    },
    modalId: 'tablet_archive_confirm_modal'
  });

  // Sub-workflow Back Interceptor for Product Detail Preview Modal:
  useModalBackHandler({
    isOpen: activeTab === 'items' && Boolean(previewProduct),
    onClose: () => {
      handleCloseProductDetail();
    },
    modalId: 'tablet_preview_item_modal'
  });

  // Sub-workflow Back Interceptor for Rename Master Category Modal
  useModalBackHandler({
    isOpen: Boolean(renameMasterModalData),
    onClose: () => setRenameMasterModalData(null),
    modalId: 'tablet_rename_master_modal'
  });

  // Sub-workflow Back Interceptor for Delete & Reassign Master Category Modal
  useModalBackHandler({
    isOpen: Boolean(deleteMasterModalData),
    onClose: () => setDeleteMasterModalData(null),
    modalId: 'tablet_delete_master_modal'
  });

  const [pendingNotifDelete, setPendingNotifDelete] = useState<PendingNotificationDeleteAction | null>(null);
  useModalBackHandler({
    isOpen: Boolean(pendingNotifDelete),
    onClose: () => setPendingNotifDelete(null),
    modalId: 'tablet_notif_delete_confirm'
  });

  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<{ id: number; name?: string } | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState<boolean>(false);
  useModalBackHandler({
    isOpen: Boolean(confirmDeleteProduct),
    onClose: () => { if (!isDeletingProduct) setConfirmDeleteProduct(null); },
    modalId: 'tablet_product_delete_confirm'
  });

  const [helpInitialTicketId, setHelpInitialTicketId] = useState<string | number | null>(null);
  const [helpInitialDraft, setHelpInitialDraft] = useState<{
    subject: string;
    category: string;
    priority: string;
    message: string;
  } | null>(null);


  // Comprehensive browser history listener (activeTab + sub-view query state)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (typeof window === 'undefined' || shouldDeferCatalogPopstateToModal(event.state, hasActiveModalOverlay())) return;
      const path = window.location.pathname.toLowerCase().replace(/\/$/, '');
      if (path === '/catalogs' || path === '/select-catalog' || path === '/stores') {
        const pendingNotice = readCatalogChooserNotice();
        if (pendingNotice) {
          setStoreChooserComplianceAlert(pendingNotice);
          setIsFirstTimeLogin(true);
        }
        let storesList: CatalogStoreItem[] = userStoresRef.current;
        if (!storesList || storesList.length === 0) {
          try {
            const raw = localStorage.getItem('catavor_stores');
            if (raw) storesList = JSON.parse(raw);
          } catch {}
        }
        let hasBannedCached = false;
        try {
          const rawBanned = localStorage.getItem('catavor_banned_stores');
          const parsedBanned = rawBanned ? JSON.parse(rawBanned) : [];
          hasBannedCached = Array.isArray(parsedBanned) && parsedBanned.length > 0;
        } catch {}
        if (!pendingNotice && !hasPendingCatalogChooserNotice() && !hasBannedCached && Array.isArray(storesList) && storesList.length === 1 && storesList[0]?.slug) {
          const singleSlug = storesList[0].slug;
          try {
            localStorage.setItem('catavor_active_slug', singleSlug);
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
          } catch {}
          window.location.replace(appendViewParam(`/${singleSlug}/admin`));
          setShowStoreChooserModal(false);
          return;
        }
        setShowStoreChooserModal(true);
        fetchUserStores();
        return;
      }
      const params = new URLSearchParams(window.location.search);
      let tabParam = params.get('tab') as TabletMerchantTab;
      if (tabParam === 'audit_logs') {
        tabParam = 'profile';
        setProfileSubTabState('audit_logs');
      }
      const v = (params.get('view') || params.get('sub') || '').toLowerCase();
      const isOrdersLoc = ['orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(v) || Boolean(params.get('order')) || Boolean(params.get('proof')) || isBillingOrdersLocation(window.location);
      if (isOrdersLoc) {
        tabParam = 'subscription';
        setTabletSubView('orders');
      } else if (tabParam === 'subscription') {
        setTabletSubView('plans');
      }
      const validTabs: TabletMerchantTab[] = [
        'items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads' as TabletMerchantTab] : []), 'subscription', 'settings',
        'profile', 'notifications', 'help', 'policies', 'share'
      ];
      const activeT = (tabParam && validTabs.includes(tabParam)) ? tabParam : 'items';
      setActiveTabState(activeT);

      if (activeT === 'subscription') {
        const orderParam = params.get('order');
        const proofParam = params.get('proof');
        if (!orderParam) {
          setSelectedTabletOrder(null);
          setPreviewTabletProofImg(null);
        } else if (!proofParam) {
          setPreviewTabletProofImg(null);
        }
      }

      if (activeT === 'items') {
        const actionParam = params.get('action');
        const typeParam = params.get('type') || params.get('catalog_type');
        if (actionParam === 'new') {
          setSelectedProductId('new');
          if (typeParam) {
            setIsSelectingProductType(false);
            setProductForm(prev => ({ ...prev, product_type: typeParam }));
          } else {
            setIsSelectingProductType(true);
            setProductForm(prev => ({ ...prev, product_type: '' }));
          }
        }
      } else if (activeT === 'profile') {
        const subParam = params.get('sub');
        if (params.get('tab') === 'audit_logs' || subParam === 'audit_logs' || subParam === 'logs') setProfileSubTabState('audit_logs');
        else if (subParam === 'devices' || subParam === 'security') setProfileSubTabState('devices');
        else if (subParam === 'danger') setProfileSubTabState('danger');
        else setProfileSubTabState('info');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [fetchUserStores]);

  const updateProductAttribute = (field: string, value: any) => {
    setProductForm(prev => ({
      ...prev,
      attributes: {
        ...prev.attributes,
        [field]: value
      }
    }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const { runHandleSaveProduct } = await import('../actions/tabletMerchantAdminActions');
    return runHandleSaveProduct(e, { categories, clearAllPendingProductPhotos, customClass, fetch, fetchCatalogMetrics, fetchProducts, fetchQuota: (forceRefresh?: boolean) => tabletFetchQuotaRef.current?.(forceRefresh), getCategoryOptionsForType, getDefaultCategoryForType, inlineStoreWaInputRef, inlineStoreWaNumber, isFreePrice, pendingProductPhotoFilesRef, productCategoryFilter, productForm, productImageFocus, productPage, productPhotos, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, selectedProductId, setInlineStoreWaError, setInlineStoreWaNumber, setIsSelectingProductType, setMasterCategories, setProductFieldErrors, setSaving, setSelectedProductId, setStoreSettings, showCustomClassInput, showToast, storeSlug, storefrontWA, token });
  };

  const executeDeleteProduct = async (id: number) => {
    setIsDeletingProduct(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          'X-Store-Slug': storeSlug
        }
      });
      if (res.ok) {
        showToast('Item berhasil dihapus');
        setConfirmDeleteProduct(null);
        setSelectedProductId(null);
        await fetchProducts(
          1,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter,
          productPerPage
        );
        fetchCatalogMetrics();
      } else {
        showToast('Gagal menghapus item', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleDeleteProduct = (id: number, name?: string) => {
    const matched = products.find((p) => Number(p.id) === Number(id));
    setConfirmDeleteProduct({ id, name: name || matched?.name });
  };

  const openArchiveConfirmModal = (item: any, targetActive: boolean) => {
    setArchiveConfirmModal({ item, targetActive });
  };

  const handleConfirmArchiveToggle = async () => {
    const { runHandleConfirmArchiveToggle } = await import('../actions/tabletMerchantAdminActions');
    return runHandleConfirmArchiveToggle({ archiveConfirmModal, fetch, fetchCatalogMetrics, fetchProducts, getHeaders, productCategoryFilter, productPage, productPerPage, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, setArchiveConfirmModal, setPreviewProduct, showToast });
  };

  const handleOpenProductDetail = async (item: any) => {
    setPreviewProduct(item);
    setPreviewImageIndex(0);
    setShowPreviewLightbox(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('item', String(item.id));
      url.searchParams.delete('action');
      url.searchParams.delete('id');
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      window.history.pushState({ tab: 'items', item: item.id }, '', url.toString());
    } catch {}
    try {
      const res = await fetch(`/api/products/${item.id}`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        const fullItem = json.data || json.product || json;
        if (fullItem && fullItem.id) {
          setPreviewProduct(fullItem);
        }
      }
    } catch {
      // optimistic item remains
    }
  };

  const previewProductRef = useRef(previewProduct);
  const handleOpenProductDetailRef = useRef(handleOpenProductDetail);
  useLayoutEffect(() => {
    previewProductRef.current = previewProduct;
    handleOpenProductDetailRef.current = handleOpenProductDetail;
  });

  // Auto-open product detail preview modal if ?item=ID is in URL or across refresh
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const detailParam = new URLSearchParams(window.location.search).get('item');
    if (!detailParam || previewProductRef.current) return;
    const detailId = parseInt(detailParam, 10);
    if (isNaN(detailId)) return;

    let cancelled = false;
    const foundDetail = products.find((p: any) => p && p.id === detailId);
    if (foundDetail) {
      void Promise.resolve().then(() => {
        if (!cancelled) void handleOpenProductDetailRef.current(foundDetail);
      });
    } else {
      void (async () => {
        try {
          const res = await fetch(`/api/products/${detailId}`, {
            headers: getHeaders()
          });
          if (!cancelled && res.ok) {
            const json = await res.json();
            const fullItem = json.data || json.product || json;
            if (fullItem && fullItem.id) {
              setPreviewProduct(fullItem);
              setPreviewImageIndex(0);
              setShowPreviewLightbox(false);
            }
          }
        } catch {}
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [products, fetch, getHeaders]);

  // =========================================================================
  // 3. MASTER CATEGORIES ACTIONS (Two-Tier Data Architecture)
  // =========================================================================
  const fetchCategories = useCallback(async () => {
    const reqSlug = storeSlug;
    const reqSeq = ++tabletCategoriesReqSeqRef.current;
    try {
      const endpoint = reqSlug ? `/api/u/${reqSlug}/categories` : '/api/categories';
      const res = await fetch(endpoint, { headers: getHeaders() });
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== tabletCategoriesReqSeqRef.current || reqSlug !== storeSlugRef.current) return;
        const rawList = json.data ?? json.categories;
        const list = Array.isArray(rawList) ? rawList : [];
        setCategories(list);
      }
    } catch {
      // safe fallback
    }
  }, [fetch, storeSlug, getHeaders]);

  const handleAddMasterOption = async (value: string, productType: ItemCategoryType, resetInput?: (val: string) => void) => {
    const { runHandleAddMasterOption } = await import('../actions/tabletMerchantAdminActions');
    return runHandleAddMasterOption(value, productType, resetInput, { fetch, fetchCategories, fetchStoreProfile, setMasterCategories, setSaving, showToast, storeSlug });
  };

  const handleRenameMasterOption = async (oldValue: string, newValue: string, productType: ItemCategoryType) => {
    const { runHandleRenameMasterOption } = await import('../actions/tabletMerchantAdminActions');
    return runHandleRenameMasterOption(oldValue, newValue, productType, { fetch, fetchProducts, fetchStoreProfile, productCategoryFilter, productPage, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, setMasterCategories, setRenameMasterModalData, setSaving, showToast, storeSlug });
  };

  const handleOpenDeleteMasterOption = (value: string, productType: ItemCategoryType) => {
    if ((DEFAULT_MASTER_CATEGORIES[productType] || []).includes(value)) {
      showToast(`Kategori "${value}" adalah standar bawaan sistem dan tidak dapat dihapus.`, 'error');
      return;
    }

    const options = getCategoryOptionsForType(productType);
    const replacementOptions = options.filter(opt => opt !== value && opt !== '+ Tambah Baru...' && opt !== '__NEW__' && opt !== '__ADD_NEW__');

    if (replacementOptions.length === 0) {
      showToast('Tidak ada opsi kategori pengganti lain yang tersedia untuk menghapus kategori ini.', 'error');
      return;
    }

    setDeleteMasterModalData({
      field: 'class',
      value,
      replacementOptions,
      selectedReplacement: replacementOptions[0],
      productType
    });
  };

  const handleConfirmDeleteMasterOption = async () => {
    const { runHandleConfirmDeleteMasterOption } = await import('../actions/tabletMerchantAdminActions');
    return runHandleConfirmDeleteMasterOption({ deleteMasterModalData, fetch, fetchProducts, fetchStoreProfile, productCategoryFilter, productPage, productSearch, productSortFilter, productStatusFilter, productStockFilter, productTypeFilter, setDeleteMasterModalData, setMasterCategories, setSaving, showToast, storeSlug });
  };

  // =========================================================================
  // 4. NOTIFICATIONS STATE & REALTIME HANDLERS (TABLET)
  // =========================================================================
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [notifReadCount, setNotifReadCount] = useState<number>(0);
  const [notifSecurityCount, setNotifSecurityCount] = useState<number>(0);
  const [notifSupportCount, setNotifSupportCount] = useState<number>(0);
  const [notifBillingCount, setNotifBillingCount] = useState<number>(0);
  const [notifSystemCount, setNotifSystemCount] = useState<number>(0);
  const [notifTotal, setNotifTotal] = useState<number>(0);
  const [notifFilteredTotal, setNotifFilteredTotal] = useState<number>(0);
  const [notifPage, setNotifPage] = useState<number>(1);
  const [notifLimit] = useState<number>(15);
  const [notifLoading, setNotifLoading] = useState<boolean>(false);
  const [notifFilter, setNotifFilter] = useState<NotificationCategoryFilterKey>('all');
  const [notifSearchQuery, setNotifSearchQuery] = useState<string>('');
  const [notifDebouncedSearch, setNotifDebouncedSearch] = useState<string>('');
  const [selectedNotif, setSelectedNotif] = useState<any | null>(null);

  // Debounce search query (300ms) for server-side search
  useEffect(() => {
    const timer = setTimeout(() => {
      setNotifDebouncedSearch(notifSearchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [notifSearchQuery]);

  const tabletNotifInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletNotifLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchNotifications = useCallback(async (
    pageToFetch: number = 1,
    categoryToUse: NotificationCategoryFilterKey = notifFilter,
    searchToUse: string = notifDebouncedSearch,
    forceRefresh: boolean = false
  ) => {
    const reqKey = `${storeSlug.toLowerCase()}:${pageToFetch}:${categoryToUse}:${searchToUse.trim()}`;
    if (!forceRefresh) {
      const inFlightNotif = tabletNotifInFlightRef.current;
      if (inFlightNotif && inFlightNotif.key === reqKey) {
        return inFlightNotif.promise;
      }
      const last = tabletNotifLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    const runFetch = (async () => {
    try {
      setNotifLoading(true);
      const query = new URLSearchParams({
        page: String(pageToFetch),
        limit: '15',
        filter: (categoryToUse === 'unread' || categoryToUse === 'read') ? categoryToUse : 'all',
        category: categoryToUse,
        slug: storeSlug
      });
      if (searchToUse.trim()) {
        query.set('q', searchToUse.trim());
      }
      const res = await fetch(`/api/notifications?${query.toString()}`, {
        credentials: 'include',
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        const dataList = Array.isArray(json.data) ? json.data : [];
        setNotifications(dataList);
        setNotifPage(pageToFetch);
        if (typeof json.total_all === 'number') {
          setNotifTotal(json.total_all);
        } else if (typeof json.total === 'number') {
          setNotifTotal(json.total);
        }
        if (typeof json.total_filtered === 'number') {
          setNotifFilteredTotal(json.total_filtered);
        } else if (typeof json.total_all === 'number') {
          setNotifFilteredTotal(json.total_all);
        } else {
          setNotifFilteredTotal(dataList.length);
        }
        if (typeof json.unread_count === 'number') {
          setNotifUnreadCount(json.unread_count);
        }
        if (typeof json.read_count === 'number') {
          setNotifReadCount(json.read_count);
        } else if (typeof json.total_all === 'number' && typeof json.unread_count === 'number') {
          setNotifReadCount(Math.max(0, json.total_all - json.unread_count));
        }
        if (typeof json.security_count === 'number') {
          setNotifSecurityCount(json.security_count);
        }
        if (typeof json.support_count === 'number') {
          setNotifSupportCount(json.support_count);
        }
        if (typeof json.billing_count === 'number') {
          setNotifBillingCount(json.billing_count);
        }
        if (typeof json.system_count === 'number') {
          setNotifSystemCount(json.system_count);
        }
        setSelectedNotif((prev: any) => {
          const urlParams = new URLSearchParams(window.location.search);
          const urlId = urlParams.get('id');
          if (urlId) {
            const foundFromUrl = dataList.find((n: any) => String(n.id) === String(urlId));
            if (foundFromUrl) return foundFromUrl;
          }
          if (!prev) return null;
          const updated = dataList.find((n: any) => n.id === prev.id);
          return updated || prev;
        });
      }
      tabletNotifLastFetchRef.current = { key: reqKey, ts: Date.now() };
    } catch {
      // safe fallback
    } finally {
      if (tabletNotifInFlightRef.current?.key === reqKey) {
        tabletNotifInFlightRef.current = null;
      }
      setNotifLoading(false);
    }
    })();
    tabletNotifInFlightRef.current = { key: reqKey, promise: runFetch };
    return runFetch;
  }, [fetch, notifFilter, notifDebouncedSearch, storeSlug, getHeaders]);

  // Sync debounced search to backend
  const notifSearchLatestRef = useRef({ notifFilter, fetchNotifications });
  useLayoutEffect(() => {
    notifSearchLatestRef.current = { notifFilter, fetchNotifications };
  });
  const notifSearchInitialMount = useRef<boolean>(true);
  useEffect(() => {
    if (notifSearchInitialMount.current) {
      notifSearchInitialMount.current = false;
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setNotifPage(1);
        void notifSearchLatestRef.current.fetchNotifications(
          1,
          notifSearchLatestRef.current.notifFilter,
          notifDebouncedSearch
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [notifDebouncedSearch]);

  const notifPrevSlugRef = useRef<string>(storeSlug);
  useEffect(() => {
    if (notifPrevSlugRef.current === storeSlug) return;
    notifPrevSlugRef.current = storeSlug;
    tabletNotifLastFetchRef.current = null;
    setNotifications([]);
    setNotifUnreadCount(0);
    setSelectedNotif(null);
    setNotifPage(1);
    if (storeSlug && token) {
      void notifSearchLatestRef.current.fetchNotifications(
        1,
        notifSearchLatestRef.current.notifFilter,
        notifDebouncedSearch
      );
    }
  }, [storeSlug, token, notifDebouncedSearch]);

  const handleNotifFilterChange = (f: NotificationCategoryFilterKey) => {
    setNotifFilter(f);
    setNotifPage(1);
    fetchNotifications(1, f, notifDebouncedSearch);
  };

  const handleMarkNotifRead = async (id: number | string) => {
    let prevSnapshot: any[] = [];
    let wasUnread = false;
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        const item = prev.find(n => n.id === id);
        if (item && !item.read) {
          wasUnread = true;
          setNotifUnreadCount(c => Math.max(0, c - 1));
          setNotifReadCount(c => c + 1);
        }
        return prev.map(n => n.id === id ? { ...n, read: true } : n);
      });
      setSelectedNotif((prev: any) => (prev && prev.id === id ? { ...prev, read: true } : prev));
      const res = await fetch(`/api/notifications/${encodeURIComponent(String(id))}/read${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      setNotifications(prevSnapshot);
      if (wasUnread) {
        setNotifUnreadCount(c => c + 1);
        setNotifReadCount(c => Math.max(0, c - 1));
      }
      setSelectedNotif((prev: any) => (prev && prev.id === id && wasUnread ? { ...prev, read: false } : prev));
      showToast('Gagal menandai notifikasi dibaca', 'error');
    }
  };

  const handleTrackNotifClick = async (id: number | string) => {
    try {
      await fetch(`/api/notifications/${encodeURIComponent(String(id))}/click${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
    } catch {}
  };

  const handleDismissNotif = async (id: number | string) => {
    const targetId = String(id);
    let prevSnapshot: any[] = [];
    let removedTarget: any = null;
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        const target = prev.find(n => String(n.id) === targetId);
        if (target) {
          removedTarget = target;
          if (target.read) {
            setNotifReadCount(c => Math.max(0, c - 1));
          } else {
            setNotifUnreadCount(c => Math.max(0, c - 1));
          }
          setNotifTotal(c => Math.max(0, c - 1));
          setNotifFilteredTotal(c => Math.max(0, c - 1));
        }
        return prev.filter(n => String(n.id) !== targetId);
      });
      setSelectedNotif((prev: any) => (prev && String(prev.id) === targetId ? null : prev));
      const res = await fetch(`/api/notifications/${encodeURIComponent(targetId)}/dismiss${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Notifikasi diabaikan dari daftar');
    } catch {
      setNotifications(prevSnapshot);
      if (removedTarget) {
        if (removedTarget.read) {
          setNotifReadCount(c => c + 1);
        } else {
          setNotifUnreadCount(c => c + 1);
        }
        setNotifTotal(c => c + 1);
        setNotifFilteredTotal(c => c + 1);
      }
      showToast('Gagal mengabaikan notifikasi', 'error');
    }
  };

  const handleMarkAllNotifsRead = async () => {
    let prevSnapshot: any[] = [];
    const prevUnread = notifUnreadCount;
    const prevRead = notifReadCount;
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        return prev.map(n => ({ ...n, read: true }));
      });
      setSelectedNotif((prev: any) => (prev ? { ...prev, read: true } : null));
      setNotifReadCount(prev => prev + prevUnread);
      setNotifUnreadCount(0);
      const res = await fetch(`/api/notifications/read-all${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Semua notifikasi ditandai telah dibaca');
    } catch {
      setNotifications(prevSnapshot);
      setNotifUnreadCount(prevUnread);
      setNotifReadCount(prevRead);
      showToast('Gagal menandai semua notifikasi', 'error');
    }
  };

  const handleClearReadNotifications = async () => {
    let prevSnapshot: any[] = [];
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        return prev.filter(n => !n.read);
      });
      if (selectedNotif && selectedNotif.read) {
        setSelectedNotif(null);
      }
      const res = await fetch(`/api/notifications/clear-read${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Riwayat notifikasi terbaca telah dibersihkan');
      fetchNotifications(1, notifFilter, notifDebouncedSearch);
    } catch {
      setNotifications(prevSnapshot);
      showToast('Gagal membersihkan riwayat notifikasi terbaca', 'error');
    }
  };

  const handleOpenFixItemFromNotif = async (item: any) => {
    const { runHandleOpenFixItemFromNotif } = await import('../actions/tabletMerchantAdminActions');
    return runHandleOpenFixItemFromNotif(item, { fetch, getHeaders, handleMarkNotifRead, handleSelectProduct, products, setActiveTab, setProductSearch, showToast, storeSlug });
  };

  const handleOpenAppealFromNotif = (item: any) => {
    handleMarkNotifRead(item.id);
    const modCase = parseModerationCase(item);
    setActiveTab('help');
    setSelectedTicketId('new');
    const draft = {
      subject: modCase.targetName ? `Banding Kepatuhan: ${modCase.targetName}` : 'Banding Kepatuhan Item Katalog',
      category: 'compliance',
      message: `Kepada Tim Kepatuhan Catavor,\n\nSaya mengajukan permohonan banding kepatuhan resmi atas evaluasi nomor laporan #${modCase.reportNumber || '-'}${modCase.targetName ? ` terkait item "${modCase.targetName}"` : ''}.\n\nAlasan & Klarifikasi:\n`,
      priority: 'high'
    };
    setTicketForm(draft);
    setHelpInitialDraft(draft);
    showToast('Beralih ke formulir pengajuan banding kepatuhan');
  };

  const handleNavigateTicketFromNotif = (item: any) => {
    handleMarkNotifRead(item.id);
    const ticketRef = extractTicketFromNotif(item);
    setActiveTab('help');
    if (ticketRef) {
      const matched = tickets.find(t => String(t.ticket_number || t.id) === ticketRef);
      const resolvedId = matched ? matched.id : ticketRef;
      setSelectedTicketId(matched ? matched.id : null);
      setHelpInitialTicketId(resolvedId);
    }
  };

  const handleNavigateSubTabFromNotif = (subTab: string, item: any) => {
    handleMarkNotifRead(item.id);
    if (subTab === 'audit_logs' || subTab === 'logs') {
      setActiveTab('profile');
      setProfileSubTab('audit_logs');
      return;
    }
    const validTabs: TabletMerchantTab[] = [
      'items', 'categories', 'analytics', 'subscription', 'settings',
      'profile', 'notifications', 'help', 'policies', 'share'
    ];
    let targetTab = subTab as TabletMerchantTab;
    if (subTab === 'products') targetTab = 'items';
    if (subTab === 'support') targetTab = 'help';
    if (validTabs.includes(targetTab)) {
      setActiveTab(targetTab);
      const st = item.link_settings_sub_tab || item.linkSettingsSubTab || item.link_mobile_settings_tab || item.linkMobileSettingsTab;
      if (st && targetTab === 'settings') {
        setSettingsTab(st);
      }
      if (storeSlug) {
        window.history.pushState({}, '', `/${storeSlug}/admin/${targetTab}`);
      }
    }
  };

  // =========================================================================
  // 5. SUBSCRIPTIONS & QUOTA STATE (core state declared above for early sync)
  // =========================================================================
  const [isSubModalOpen, setIsSubModalOpen] = useState<boolean | 'pro_business'>(false);
  const [cancellingPendingOrderId, setCancellingPendingOrderId] = useState<number | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<number | string | null>(null);
  const [tabletSyncFeedback, setTabletSyncFeedback] = useState<GatewaySyncFeedback | null>(null);
  const [copiedTabletRefToast, setCopiedTabletRefToast] = useState(false);
  const [isHydratingProof, setIsHydratingProof] = useState<boolean>(() => {
    if (initialProofUrl) return false;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('order') && params.get('proof') && !initialProofUrl);
    }
    return false;
  });

  // Clean standalone ?order= param on reload/mount if not viewing proof,
  // and eagerly preload image if viewing proof
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const orderParam = params.get('order');
      const proofParam = params.get('proof');
      if (orderParam && !proofParam) {
        params.delete('order');
        const q = params.toString();
        window.history.replaceState(
          { ...window.history.state, subView: 'subscription' },
          '',
          `${window.location.pathname}${q ? '?' + q : ''}`
        );
      } else if (orderParam && proofParam) {
        (async () => {
          try {
            const effectiveToken = token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null);
            const res = await fetch('/api/subscription/orders', {
              headers: {
                'Accept': 'application/json',
              }
            });
            const data = await res.json();
            if (res.ok && data.success) {
              const list = data.data || data.orders || [];
              setSubscriptionOrders(list);
              const matched = list.find((o: any) =>
                String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
                String(o.id) === orderParam
              );
              if (matched) {
                const rawUrl = resolveProofImageUrl(matched, effectiveToken);
                if (rawUrl) {
                  const img = new window.Image();
                  img.src = rawUrl;
                  img.onload = () => {
                    setPreviewTabletProofImg(rawUrl);
                    setIsHydratingProof(false);
                  };
                  img.onerror = () => {
                    setPreviewTabletProofImg(rawUrl);
                    setIsHydratingProof(false);
                  };
                  return;
                }
              }
            }
          } catch (err) {
            console.error('Tablet proof preload failed:', err);
          } finally {
            setIsHydratingProof(false);
          }
        })();
      }
    }
  }, [token, fetch]);

  const handleOpenTabletOrder = useCallback((ord: any) => {
    setSelectedTabletOrder(ord);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'subscription');
      url.searchParams.set('view', 'orders');
      url.searchParams.delete('order');
      url.searchParams.delete('proof');
      window.history.pushState({ subView: 'order_detail', orderId: ord.order_number || ord.id }, '', url.toString());
    }
  }, []);

  const handleCloseTabletOrder = useCallback(() => {
    setSelectedTabletOrder(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('order');
      url.searchParams.delete('proof');
      if (window.history.state?.subView === 'order_detail' && window.history.length > 1) {
        window.history.back();
        return;
      }
      window.history.pushState({}, '', url.toString());
    }
  }, []);

  const handleOpenTabletProof = (rawUrl?: string, order?: any) => {
    const targetOrd = order || selectedTabletOrder;
    const finalUrl = resolveProofImageUrl(targetOrd, token) || rawUrl || '';
    if (!finalUrl) return;

    setPreviewTabletProofImg(finalUrl);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'subscription');
      url.searchParams.set('view', 'orders');
      if (targetOrd) {
        url.searchParams.set('order', String(targetOrd.order_number || targetOrd.id));
      }
      url.searchParams.set('proof', '1');
      window.history.pushState({ subView: 'order_proof', orderId: targetOrd?.order_number || targetOrd?.id }, '', url.toString());
    }
  };

  const handleCloseTabletProof = useCallback(() => {
    setPreviewTabletProofImg(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (window.history.state?.subView === 'order_proof' && window.history.length > 1) {
        window.history.back();
        return;
      }
      url.searchParams.delete('proof');
      url.searchParams.delete('order');
      window.history.pushState({}, '', url.toString());
    }
  }, []);

  useEffect(() => {
    if (previewTabletProofImg) {
      return setupModalBackInterceptor(() => handleCloseTabletProof());
    }
  }, [previewTabletProofImg, handleCloseTabletProof]);

  useEffect(() => {
    if (selectedTabletOrder && !previewTabletProofImg) {
      return setupModalBackInterceptor(() => handleCloseTabletOrder());
    }
  }, [selectedTabletOrder, previewTabletProofImg, handleCloseTabletOrder]);

  const applyTabletQuotaSnapshot = useCallback((quotaData: any) => {
    if (!quotaData) return;
    const { updatedPlanCode, syncedSlug } = syncQuotaToLocalStorageCaches(
      typeof localStorage !== 'undefined' ? localStorage : null,
      quotaData,
      storeSlug
    );
    setUserStores(prev => {
      const { nextStores, changed } = mergeQuotaIntoStoreList(prev, quotaData, syncedSlug);
      return changed ? nextStores : prev;
    });
    if (doesQuotaEventMatchActiveSlug(quotaData, storeSlug)) {
      setQuota(quotaData);
      if (updatedPlanCode) {
        setStoreSettings(prev => (prev.plan === updatedPlanCode ? prev : { ...prev, plan: updatedPlanCode }));
      }
    }
  }, [storeSlug]);

  const tabletQuotaInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletQuotaLastFetchRef = useRef<{ key: string; ts: number } | null>(null);
  const isStaffAdminUser = isPlatformAdmin(currentUser);

  const fetchQuota = useCallback(async (forceRefresh: boolean = false) => {
    if (!token || isStaffAdminUser) return;
    const reqKey = storeSlug.toLowerCase();
    if (!forceRefresh) {
      const inFlight = tabletQuotaInFlightRef.current;
      if (inFlight && inFlight.key === reqKey) {
        return inFlight.promise;
      }
      const last = tabletQuotaLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 3000) {
        return;
      }
    }
    const runQuotaFetch = (async () => {
      try {
        const res = await fetch('/api/subscription/my-quota', {
          cache: 'no-store',
          headers: {
            'X-Store-Slug': storeSlug,
            'Cache-Control': 'no-cache',
          }
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            applyTabletQuotaSnapshot(json.data);
          }
          tabletQuotaLastFetchRef.current = { key: reqKey, ts: Date.now() };
        }
      } catch {} finally {
        if (tabletQuotaInFlightRef.current?.key === reqKey) {
          tabletQuotaInFlightRef.current = null;
        }
      }
    })();
    tabletQuotaInFlightRef.current = { key: reqKey, promise: runQuotaFetch };
    return runQuotaFetch;
  }, [fetch, token, storeSlug, isStaffAdminUser, applyTabletQuotaSnapshot]);

  const fetchSubscriptionOrders = useCallback(async () => {
    if (!token || isPlatformAdmin(currentUser)) return;
    const reqSlug = storeSlug;
    const reqSeq = ++tabletSubOrdersReqSeqRef.current;
    try {
      const res = await fetch('/api/subscription/orders', {
        headers: {
          'X-Store-Slug': reqSlug
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== tabletSubOrdersReqSeqRef.current || reqSlug !== storeSlugRef.current) return;
        if (json.success && Array.isArray(json.data)) {
          const list = json.data;
          setSubscriptionOrders(list);
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const orderParam = params.get('order');
            const proofParam = params.get('proof');
            if (orderParam && list.length > 0) {
              const matched = list.find((o: any) =>
                String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
                String(o.id) === orderParam
              );
              if (matched) {
                if (proofParam) {
                  setPreviewTabletProofImg(resolveProofImageUrl(matched, token));
                }
              }
            }
          }
        }
      }
    } catch {}
  }, [fetch, token, storeSlug, currentUser]);

  const handleCancelPendingOrder = async (orderId: number) => {
    setCancellingPendingOrderId(orderId);
    try {
      const res = await fetch(`/api/subscription/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal membatalkan tagihan langganan.');
      }
      showToast(data.message || 'Tagihan berhasil dibatalkan. Anda kini dapat memilih paket lain.', 'success');
      setTabletSyncFeedback(null);
      if (selectedTabletOrder && selectedTabletOrder.id === orderId) {
        setSelectedTabletOrder(null);
      }
      fetchQuota(true);
      fetchSubscriptionOrders();
    } catch (err: any) {
      showToast(err.message || 'Gagal membatalkan tagihan.', 'error');
    } finally {
      setCancellingPendingOrderId(null);
    }
  };

  const handleSyncOrder = async (orderId: number | string) => {
    const { runHandleSyncOrder } = await import('../actions/tabletMerchantAdminActions');
    return runHandleSyncOrder(orderId, { applyTabletQuotaSnapshot, fetch, fetchNotifications, fetchQuota, fetchSubscriptionOrders, fetchUserStores, selectedTabletOrder, setSelectedTabletOrder, setSyncingOrderId, setTabletSyncFeedback, showToast, storeSlug });
  };

  useLayoutEffect(() => {
    tabletApplyQuotaSnapshotRef.current = applyTabletQuotaSnapshot;
    tabletFetchQuotaRef.current = fetchQuota;
    tabletFetchSubscriptionOrdersRef.current = fetchSubscriptionOrders;
    tabletFetchNotificationsRef.current = () => { void fetchNotifications(); };
  });

  // SSE Real-Time Quota Listener for Tablet
  useEffect(() => {
    if (!token) return;

    const recentNotifIds = new Set<string>();
    let unsubscribeStream: () => void = () => {};
    unsubscribeStream = subscribeSharedNotificationStream({
      slug: storeSlug,
      onUnauthorized: (msg) => {
        authFetchDepsRef.current.onUnauthorized?.(msg || 'Sesi Anda telah dicabut atau berakhir.');
      },
      onMessage: (_raw, payload) => {
        try {
            if (payload && payload.event === 'session_revoked') {
              unsubscribeStream();
              authFetchDepsRef.current.onUnauthorized?.('Sesi Anda telah dicabut dari perangkat lain.');
              return;
            }
            const currentSlug = (storeSlug || '').toLowerCase();
            if (payload && (payload.event === 'ticket_reply_from_staff' || payload.event === 'ticket_reply_from_user')) {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              const incomingTicketId = payload.ticket?.ticket_id || payload.ticket?.id;
              const isViewingThisTicket = tabletActiveTicketIdRef.current && String(tabletActiveTicketIdRef.current) === String(incomingTicketId);
              if (!isViewingThisTicket) {
                showToastRef.current('1 pesan masuk pada tiket bantuan', 'success');
              }
              if (tabletTicketDebounceRef.current) {
                clearTimeout(tabletTicketDebounceRef.current);
              }
              window.dispatchEvent(new CustomEvent('catavor:tablet-ticket-event', { detail: payload }));
              tabletTicketDebounceRef.current = setTimeout(() => {
                if (typeof tabletActiveTicketIdRef.current === 'number' && tabletFetchTicketDetailsRef.current) {
                  tabletFetchTicketDetailsRef.current(tabletActiveTicketIdRef.current);
                }
                if (tabletFetchTicketsRef.current) tabletFetchTicketsRef.current();
                if (tabletFetchTicketsPingRef.current) tabletFetchTicketsPingRef.current(true);
              }, 350);
            } else if (payload && payload.event === 'ticket_status_updated') {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              showToastRef.current('Status tiket bantuan telah diperbarui', 'success');
              window.dispatchEvent(new CustomEvent('catavor:tablet-ticket-event', { detail: payload }));
              if (tabletTicketDebounceRef.current) {
                clearTimeout(tabletTicketDebounceRef.current);
              }
              tabletTicketDebounceRef.current = setTimeout(() => {
                if (typeof tabletActiveTicketIdRef.current === 'number' && tabletFetchTicketDetailsRef.current) {
                  tabletFetchTicketDetailsRef.current(tabletActiveTicketIdRef.current);
                }
                if (tabletFetchTicketsRef.current) tabletFetchTicketsRef.current();
                if (tabletFetchTicketsPingRef.current) tabletFetchTicketsPingRef.current(true);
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
                const isSuspendedEvent = payload.store
                  ? (payload.store.is_suspended === true || payload.store.dormancy_status === 'suspended')
                  : Boolean(payload.notification && (
                      payload.notification.category === 'PENANGGUHAN' ||
                      payload.notification.category === 'SUSPEND' ||
                      payload.notification.title?.includes('Ditangguhkan') ||
                      payload.notification.title?.includes('Dibekukan')
                    ));
                if (isBannedEvent) {
                  const bannedMsg = payload.store?.message || `Profil katalog '${eventSlug || currentSlug}' telah dinonaktifkan permanen oleh Tim Kepatuhan platform.`;
                  showToastRef.current(bannedMsg, 'error');
                  if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
                  setShowStoreChooserModal(true);
                } else if (isSuspendedEvent) {
                  const reason = payload.store?.suspension_reason || 'moderation_violation';
                  const suspendedMsg = payload.store?.message || payload.notification?.message || 'Akun toko Anda telah ditangguhkan sementara oleh Tim Kepatuhan platform.';
                  showToastRef.current(suspendedMsg, 'error');
                  setStoreSettings(prev => ({
                    ...prev,
                    is_suspended: true,
                    dormancy_status: 'suspended',
                    suspension_reason: reason,
                    is_paused: true,
                    dormancy_suspended_at: payload.store?.dormancy_suspended_at || new Date().toISOString()
                  }));
                  if (tabletFetchStoreProfileRef.current) tabletFetchStoreProfileRef.current();
                  if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
                  if (tabletFetchTicketsRef.current) tabletFetchTicketsRef.current();
                } else {
                  showToastRef.current('Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.', 'success');
                  setStoreSettings(prev => ({
                    ...prev,
                    is_suspended: false,
                    dormancy_status: 'active',
                    suspension_reason: '',
                    is_paused: false,
                    dormancy_suspended_at: null
                  }));
                  if (tabletFetchStoreProfileRef.current) tabletFetchStoreProfileRef.current();
                  if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
                }
              }
            } else if (payload && payload.event === 'notification_deleted' && payload.notification_id) {
              const delId = String(payload.notification_id);
              setNotifications(prev => {
                const existed = prev.find(n => String(n.id) === delId);
                if (existed) {
                  if (!existed.read) setNotifUnreadCount(c => Math.max(0, c - 1));
                  else setNotifReadCount(c => Math.max(0, c - 1));
                  setNotifTotal(c => Math.max(0, c - 1));
                  const delBucket = classifyMerchantNotificationBucket(existed);
                  if (delBucket === 'security') setNotifSecurityCount(c => Math.max(0, c - 1));
                  else if (delBucket === 'support') setNotifSupportCount(c => Math.max(0, c - 1));
                  else if (delBucket === 'billing') setNotifBillingCount(c => Math.max(0, c - 1));
                  else setNotifSystemCount(c => Math.max(0, c - 1));
                }
                return prev.filter(n => String(n.id) !== delId);
              });
              setSelectedNotif((prev: any) => (prev && String(prev.id) === delId ? null : prev));
            } else if (payload && payload.notification) {
              const newNotif = payload.notification;
              const notifStoreSlug = String(newNotif.store_slug || newNotif.store?.slug || payload.store_slug || '').trim().toLowerCase();
              if (notifStoreSlug && currentSlug && notifStoreSlug !== currentSlug) {
                return;
              }
              const notifIdStr = String(newNotif.id || '');
              if (notifIdStr && recentNotifIds.has(notifIdStr)) {
                return;
              }
              if (notifIdStr) {
                recentNotifIds.add(notifIdStr);
                setTimeout(() => recentNotifIds.delete(notifIdStr), 15000);
              }
              const isTicketNotif = newNotif.type === 'ticket' || (newNotif.link_sub_tab || newNotif.linkSubTab) === 'help' || (newNotif.title && (newNotif.title.includes('CS Catavor') || newNotif.title.includes('Balasan Baru')));
              if (!isTicketNotif && newNotif.title) {
                showToastRef.current(`Notifikasi Baru: ${newNotif.title}`);
              }
              setNotifications(prev => {
                const isAlreadyPresent = prev.some(n => String(n.id) === notifIdStr);
                const filtered = prev.filter(n => String(n.id) !== notifIdStr);
                if (!isAlreadyPresent) {
                  setNotifUnreadCount(c => c + 1);
                  setNotifTotal(c => c + 1);
                  const bucket = classifyMerchantNotificationBucket(newNotif);
                  if (bucket === 'security') setNotifSecurityCount(c => c + 1);
                  else if (bucket === 'support') setNotifSupportCount(c => c + 1);
                  else if (bucket === 'billing') setNotifBillingCount(c => c + 1);
                  else setNotifSystemCount(c => c + 1);
                }
                return [newNotif, ...filtered];
              });
            } else if (payload && payload.event === 'quota_updated') {
              if (payload.quota) {
                if (tabletApplyQuotaSnapshotRef.current) {
                  tabletApplyQuotaSnapshotRef.current(payload.quota);
                } else {
                  setQuota(payload.quota);
                }
              }
              if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
              if (tabletFetchQuotaRef.current) tabletFetchQuotaRef.current(true);
              if (tabletFetchSubscriptionOrdersRef.current) tabletFetchSubscriptionOrdersRef.current();
            }
        } catch {}
      },
    });

    return () => {
      unsubscribeStream();
    };
  }, [token, storeSlug]);

  // =========================================================================
  // 6. SUPPORT TICKETS & REAL-TIME REPLIES (core state declared above)
  // =========================================================================
  const fetchTickets = useCallback(async () => {
    const reqSlug = storeSlug;
    const reqSeq = ++tabletTicketsReqSeqRef.current;
    try {
      const res = await fetch('/api/support/tickets', {
        headers: {
          'X-Store-Slug': reqSlug
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== tabletTicketsReqSeqRef.current || reqSlug !== storeSlugRef.current) return;
        const list = json.data || json.tickets || [];
        setTickets(list);
        if (list.length > 0 && !isNarrowScreen) {
          setSelectedTicketId(prev => (prev === null ? list[0].id : prev));
        }
      }
    } catch {
      // safe fallback
    }
  }, [fetch, storeSlug, isNarrowScreen]);

  const fetchTicketDetails = useCallback(async (ticketId: number) => {
    if (!token || !ticketId) return;
    const reqSlug = storeSlug;
    const reqSeq = ++tabletTicketDetailReqSeqRef.current;
    setLoadingTicketDetail(true);
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        headers: {
          'X-Store-Slug': reqSlug
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== tabletTicketDetailReqSeqRef.current || reqSlug !== storeSlugRef.current) return;
        setTicketDetails(json.data || json.ticket || null);
        // Automatically clear unread status for this ticket in local list & support ping count
        setTickets(prev => prev.map(t => t.id === ticketId ? { ...t, unread_count: 0, has_unread: false } : t));
        setSupportUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch {}
    finally {
      setLoadingTicketDetail(false);
    }
  }, [fetch, token, storeSlug]);

  const tabletTicketsPingInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletTicketsPingLastRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchTicketsPing = useCallback(async (forceRefresh: boolean = false) => {
    if (!token) return;
    const reqKey = (storeSlug || '').toLowerCase();
    if (!forceRefresh) {
      const inFlightPing = tabletTicketsPingInFlightRef.current;
      if (inFlightPing && inFlightPing.key === reqKey) {
        return inFlightPing.promise;
      }
      const last = tabletTicketsPingLastRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    const runPing = (async () => {
      try {
        const queryParams = new URLSearchParams();
        if (storeSlug) {
          queryParams.set('store_slug', storeSlug);
        }
        const res = await fetch(`/api/support/tickets-ping?${queryParams.toString()}`, {
          headers: {
            ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {}),
            'Accept': 'application/json'
          }
        });
        if (res.ok) {
          const d = await res.json();
          if (d.success && typeof d.unread_count === 'number') {
            setSupportUnreadCount(d.unread_count);
          }
          tabletTicketsPingLastRef.current = { key: reqKey, ts: Date.now() };
        }
      } catch {} finally {
        if (tabletTicketsPingInFlightRef.current?.key === reqKey) {
          tabletTicketsPingInFlightRef.current = null;
        }
      }
    })();
    tabletTicketsPingInFlightRef.current = { key: reqKey, promise: runPing };
    return runPing;
  }, [fetch, token, storeSlug]);

  useLayoutEffect(() => {
    tabletFetchTicketsRef.current = fetchTickets;
    tabletFetchTicketDetailsRef.current = fetchTicketDetails;
    tabletFetchTicketsPingRef.current = fetchTicketsPing;
    tabletFetchStoreProfileRef.current = fetchStoreProfile;
    tabletFetchUserStoresRef.current = fetchUserStores;
    tabletActiveTicketIdRef.current = selectedTicketId;
  });

  // =========================================================================
  // 7. USER PROFILE & PASSWORD (Dual-Mode: SSO Backup vs Standard Change)
  // =========================================================================
  const [hasCustomPassword, setHasCustomPassword] = useState<boolean>(() => {
    if (currentUser?.has_custom_password !== undefined) {
      return Boolean(currentUser.has_custom_password);
    }
    try {
      const saved = localStorage.getItem('catavor_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.has_custom_password !== undefined) {
          return Boolean(parsed.has_custom_password);
        }
      }
    } catch {
      // ignore JSON parse error
    }
    return true;
  });

  const [prevHasCustomPasswordProp, setPrevHasCustomPasswordProp] = useState(currentUser?.has_custom_password);
  if (prevHasCustomPasswordProp !== currentUser?.has_custom_password) {
    setPrevHasCustomPasswordProp(currentUser?.has_custom_password);
    if (currentUser?.has_custom_password !== undefined) {
      setHasCustomPassword(Boolean(currentUser.has_custom_password));
    }
  }

  const [passwordForm, setPasswordForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [showOldPassword, setShowOldPassword] = useState<boolean>(false);
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
  const [showBackupPasswordSection, setShowBackupPasswordSection] = useState<boolean>(false);
  const [backupPasswordSuccess, setBackupPasswordSuccess] = useState<string | null>(null);
  const [backupPasswordError, setBackupPasswordError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<FieldErrors<'name'>>({});
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<FieldErrors<'old_password' | 'otp' | 'new_password' | 'confirm_password'>>({});

  // OTP Password Recovery States
  const [profilePasswordMode, setProfilePasswordMode] = useState<'standard' | 'otp'>('standard');
  const [profileOtpCode, setProfileOtpCode] = useState<string>('');
  const [profileOtpLoading, setProfileOtpLoading] = useState<boolean>(false);
  const [profileOtpSent, setProfileOtpSent] = useState<boolean>(false);
  const [profileOtpCooldown, setProfileOtpCooldown] = useState<number>(0);
  const [profileOtpSuccess, setProfileOtpSuccess] = useState<string | null>(null);
  const [profileOtpError, setProfileOtpError] = useState<string | null>(null);

  // Cooldown countdown effect
  useEffect(() => {
    if (profileOtpCooldown <= 0) return;
    const timer = setInterval(() => {
      setProfileOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [profileOtpCooldown]);

  const handleSendProfileBackupOTP = async () => {
    setProfileOtpLoading(true);
    setProfileOtpError(null);
    setProfileOtpSuccess(null);
    try {
      const res = await fetch('/api/profile/request-password-otp', {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setProfileOtpSent(true);
        setProfileOtpCooldown(60);
        const msg = data.message || 'Kode verifikasi telah dikirim ke WhatsApp / Email akun Anda.';
        setProfileOtpSuccess(msg);
        showToast(msg, 'success');
      } else {
        const errMsg = data.message || 'Gagal mengirim kode verifikasi.';
        setProfileOtpError(errMsg);
        showToast(errMsg, 'error');
      }
    } catch {
      const netMsg = 'Gagal menghubungi server. Periksa koneksi internet Anda.';
      setProfileOtpError(netMsg);
      showToast(netMsg, 'error');
    } finally {
      setProfileOtpLoading(false);
    }
  };

  // User profile state and name updater
  const [mfaStepUpAction, setMfaStepUpAction] = useState<{
    email: string;
    execute: (code: string, factorType: MFAChallengeFactor) => Promise<void>;
  } | null>(null);
  const [adminUser, setAdminUser] = useState<any>(currentUser);
  const [prevCurrentUserProp, setPrevCurrentUserProp] = useState(currentUser);
  if (prevCurrentUserProp !== currentUser) {
    setPrevCurrentUserProp(currentUser);
    if (currentUser) setAdminUser(currentUser);
  }

  const [profileName, setProfileName] = useState<string>(() => currentUser?.name || '');
  const [prevCurrentUserNameProp, setPrevCurrentUserNameProp] = useState(currentUser?.name);
  if (prevCurrentUserNameProp !== currentUser?.name) {
    setPrevCurrentUserNameProp(currentUser?.name);
    if (currentUser?.name) setProfileName(currentUser.name);
  }

  const [updatingProfileName, setUpdatingProfileName] = useState<boolean>(false);

  const handleChangePassword = async (e?: React.FormEvent, googleReauthToken?: string) => {
    if (e) e.preventDefault();
    const { runHandleChangePassword } = await import('../actions/tabletMerchantAdminActions');
    return runHandleChangePassword(e, { adminUser, currentUser, fetch, getHeaders, googleReauthToken, hasCustomPassword, onTokenUpdate, passwordForm, profileName, profileOtpCode, profilePasswordMode, setAdminUser, setBackupPasswordError, setBackupPasswordSuccess, setHasCustomPassword, setMfaStepUpAction, setPasswordFieldErrors, setPasswordForm, setProfileOtpCode, setProfileOtpError, setProfileOtpSent, setProfileOtpSuccess, setProfilePasswordMode, setSaving, setShowConfirmPassword, setShowNewPassword, setShowOldPassword, showToast });
  };

  const handleUpdateProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    const { runHandleUpdateProfileName } = await import('../actions/tabletMerchantAdminActions');
    return runHandleUpdateProfileName(e, { adminUser, fetch, getHeaders, profileName, setAdminUser, setProfileError, setProfileFieldErrors, setProfileSuccess, setUpdatingProfileName, showToast });
  };

  // User stores list for Danger Zone multi-store coordination (uses state declared at top)
  const handleStoreDeleted = (deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => {
    const safeRemaining = Array.isArray(remainingStores) ? remainingStores : [];
    const deletedMeta = userStores.find(s => s.slug?.toLowerCase() === deletedSlug.toLowerCase());
    const notice = purgeDeletedCatalogClientState({
      deletedSlug,
      deletedTitle: deletedMeta?.store_title || storeSettings?.name,
      remainingStores: safeRemaining,
      userId: currentUser?.id,
      reason: 'deleted',
    });
    invalidateStoreProfileCache(deletedSlug);
    if (sessionRotated) {
      try {
        markClientSessionActive();
      } catch {}
      onTokenUpdate?.(COOKIE_SESSION_MARKER);
    }
    setUserStores(safeRemaining);
    setStoreChooserComplianceAlert(notice);
    setIsFirstTimeLogin(true);
    if (onThemeChange) {
      onThemeChange('navy');
    }
    window.location.replace(appendViewParam('/catalogs'));
  };

  const handleAccountDeleted = () => {
    clearClientAuthStorage(currentUser?.id);
    onLogout();
  };

  // 1. Initial Core Data Fetching (Run ONCE per store/token mount - Essential store profile, categories, products, notifications & tickets ping)
  const initialLoadedKeyRef = useRef<string>('');
  useEffect(() => {
    const key = `${storeSlug}_${token}`;
    if (!storeSlug || initialLoadedKeyRef.current === key) return;
    initialLoadedKeyRef.current = key;

    fetchStoreProfile();
    fetchCategories();
    fetchProducts(1, '', 'all', 'all', 'all', 'newest', 'all');
    fetchCatalogMetrics();
    fetchTicketsPing();
    fetchNotifications();
  }, [storeSlug, token, fetchStoreProfile, fetchCategories, fetchProducts, fetchCatalogMetrics, fetchTicketsPing, fetchNotifications]);

  // 2. Debounced Search & Filter Effect for Products (Only triggers fetchProducts, never refetches profile/other tabs)
  const [debouncedProductSearch, setDebouncedProductSearch] = useState<string>(productSearch);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedProductSearch(productSearch);
    }, 180);
    return () => clearTimeout(timer);
  }, [productSearch]);
  const isAdminProductsFiltering = loading || productSearch.trim() !== debouncedProductSearch.trim();

  const fetchProductsRef = useRef(fetchProducts);
  useEffect(() => {
    fetchProductsRef.current = fetchProducts;
  }, [fetchProducts]);

  const isInitialFilterMountRef = useRef<boolean>(true);
  useEffect(() => {
    if (isInitialFilterMountRef.current) {
      isInitialFilterMountRef.current = false;
      return;
    }
    fetchProductsRef.current(
      1,
      debouncedProductSearch,
      productStatusFilter,
      productCategoryFilter,
      productTypeFilter,
      productSortFilter,
      productStockFilter,
      productPerPage
    );
  }, [
    debouncedProductSearch,
    productStatusFilter,
    productCategoryFilter,
    productTypeFilter,
    productSortFilter,
    productStockFilter,
    productPerPage
  ]);

  // Initial Quota Fetch for Live Quota Widget
  useEffect(() => {
    if (token && storeSlug) {
      fetchQuota();
    }
  }, [token, storeSlug, fetchQuota]);

  // 3. Lazy Tab Loading (Only fetch on-demand when switching to the relevant tab)
  const loadedTabsRef = useRef<Set<string>>(new Set(['items']));
  useEffect(() => {
    if (loadedTabsRef.current.has(activeTab)) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled || loadedTabsRef.current.has(activeTab)) return;
      loadedTabsRef.current.add(activeTab);
      if (activeTab === 'notifications') {
        void fetchNotifications();
      } else if (activeTab === 'subscription') {
        void fetchQuota();
        void fetchSubscriptionOrders();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab, fetchNotifications, fetchQuota, fetchSubscriptionOrders]);

  // 4. Ticket Details Fetching: dikelola penuh oleh TabletHelpdeskView saat activeTab === 'help'
  // (dihapus legacy polling/auto-select agar tidak memicu side-effect mark-read dan double fetch)

  // 5. Periodic Background Ping (Tickets Ping & Notifications Badge Sync every 60s with visibility guard)
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchTicketsPing();
      fetchNotifications();
    }, 60000);

    let lastFocusQuotaSync = Date.now();
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      const away = now - lastFocusQuotaSync;
      if (!shouldTriggerQuotaRefreshOnFocus(lastFocusQuotaSync, now, FOCUS_QUOTA_SYNC_COOLDOWN_MS)) return;
      lastFocusQuotaSync = now;
      fetchQuota();
      fetchUserStores();
      if (away > FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS) {
        void fetch('/api/auth/verify', { method: 'GET' }).catch(() => {});
        fetchTicketsPing();
        fetchNotifications();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [token, fetch, fetchTicketsPing, fetchNotifications, fetchQuota, fetchUserStores]);

  // Real-time unread notifications count combining server unread_count and local items
  const totalNotifUnread = useMemo(() => {
    const localUnread = (Array.isArray(notifications) ? notifications : []).filter(n => !n.read).length;
    return Math.max(notifUnreadCount, localUnread);
  }, [notifUnreadCount, notifications]);

  // Real-time unread support count combining active tickets and ping
  const totalHelpUnread = useMemo(() => {
    const listCount = (Array.isArray(tickets) ? tickets : []).filter(t => Boolean(t.has_unread || (t.unread_count && t.unread_count > 0))).length;
    return Math.max(listCount, supportUnreadCount);
  }, [tickets, supportUnreadCount]);

  // =========================================================================
  // NAVIGATION MENU GROUPS (Desktop Parity Structure & Positioning)
  // =========================================================================
  interface TabletNavItem {
    key: string;
    label: string;
    shortLabel?: string;
    icon: any;
    badge?: string;
    badgeColor?: string;
    badgeTextColor?: string;
    showDotInRail?: boolean;
  }

  const navGroups: { title: string; items: TabletNavItem[] }[] = [
    {
      title: 'Katalog & Inventaris',
      items: [
        { key: 'items', label: 'Daftar Item Katalog', shortLabel: 'Item', icon: Package },
        { key: 'categories', label: 'Kategori Etalase', shortLabel: 'Kategori', icon: FolderTree }
      ]
    },
    {
      title: 'Performa & Bisnis',
      items: [
        { key: 'analytics', label: 'Statistik & Trafik', shortLabel: 'Statistik', icon: BarChart3 },
        ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? [{ key: 'ads', label: 'Promosi & Iklan', shortLabel: 'Iklan', icon: Megaphone }] : [])
      ]
    },
    {
      title: 'Pengaturan & Akun',
      items: [
        { key: 'settings', label: 'Pengaturan Katalog', shortLabel: 'Toko', icon: SlidersHorizontal },
        {
          key: 'subscription',
          label: 'Paket & Kuota',
          shortLabel: 'Paket',
          icon: Crown,
          badge: quota?.plan?.badge_label || (quota?.plan?.code === 'pro_business' ? 'PRO BISNIS' : quota?.plan?.code === 'pro_starter' ? 'STARTER' : quota?.plan ? 'GRATIS' : undefined),
          badgeColor: (quota?.plan?.code === 'free' || !quota?.plan) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
          badgeTextColor: (quota?.plan?.code === 'free' || !quota?.plan) ? 'var(--status-warning-text, #92400e)' : 'var(--primary-strong, var(--primary))',
          showDotInRail: false
        },
        { key: 'profile', label: 'Akun & Keamanan', shortLabel: 'Akun', icon: ShieldCheck }
      ]
    },
    {
      title: 'Bantuan & Layanan',
      items: [
        {
          key: 'help',
          label: 'Pusat Bantuan & Tiket',
          shortLabel: 'Bantuan',
          icon: HelpCircle,
          badge: totalHelpUnread > 0 ? `${totalHelpUnread} Baru` : undefined,
          badgeColor: 'rgba(239, 68, 68, 0.2)',
          badgeTextColor: 'var(--status-danger-text, var(--status-closed-text, #991b1b))',
          showDotInRail: totalHelpUnread > 0
        },
        {
          key: 'policies',
          label: 'Ketentuan & Kebijakan',
          shortLabel: 'Aturan',
          icon: Scale
        },
        {
          key: 'notifications',
          label: 'Pusat Notifikasi',
          shortLabel: 'Notif',
          icon: Bell,
          badge: totalNotifUnread > 0 ? String(totalNotifUnread) : undefined,
          badgeColor: '#ef4444',
          badgeTextColor: '#ffffff',
          showDotInRail: totalNotifUnread > 0
        }
      ]
    }
  ];

  const isStoreSuspended = storeSettings.dormancy_status === 'suspended' || Boolean(storeSettings.is_suspended);

  const {
    isDarkAdmin,
    adminDataTheme,
    toggleThemeMode: toggleAdminTheme,
  } = useMerchantAdminTheme(true);

  const [prevStoreSlugForSuspended, setPrevStoreSlugForSuspended] = useState(storeSlug);
  if (prevStoreSlugForSuspended !== storeSlug) {
    setPrevStoreSlugForSuspended(storeSlug);
    setSuspendedViewMode('summary');
  }

  const activeBannedLockStore =
    bannedLockStore ||
    (storeSlug
      ? bannedStores.find((b) => String(b?.slug || '').toLowerCase() === String(storeSlug).toLowerCase()) || null
      : null);

  if (activeBannedLockStore) {
    return (
      <MerchantBannedLockView
        store={activeBannedLockStore}
        device="tablet"
        isDark={isDarkAdmin}
        hasOtherStores={userStores.length > 0}
        onBackToCatalogs={() => {
          setBannedLockStore(null);
          window.location.assign(appendViewParam('/catalogs'));
        }}
      />
    );
  }

  if (isStoreSuspended) {
    return (
        <>
          <TabletSuspendedLockView
            token={token}
            storeSlug={storeSlug}
            storeSettings={storeSettings}
            currentUser={currentUser}
            userStores={userStores}
            suspendedViewMode={suspendedViewMode}
            setSuspendedViewMode={setSuspendedViewMode}
            showToast={showToast}
            toast={toast}
            onCloseToast={() => setToast(null)}
            openStoreChooserModal={openStoreChooserModal}
            showStoreChooserModal={showStoreChooserModal}
            handleCloseStoreChooserModal={handleCloseStoreChooserModal}
            handleSwitchStore={handleSwitchStore}
            onCreateNewStore={handleOpenCreateStoreFromChooser}
            switchingSlug={switchingSlug}
            onLogout={onLogout}
            isDarkAdmin={isDarkAdmin}
            adminDataTheme={adminDataTheme}
            onToggleAdminTheme={toggleAdminTheme}
            onRefreshStatus={() => {
              fetchStoreProfile(true);
              fetchUserStores(true);
              showToast('Memperbarui status katalog...');
            }}
            onExtendActivity={handleExtendStoreActivity}
            extendingActivity={extendingActivity}
            onUpdateUnreadCount={(cnt) => setSupportUnreadCount(cnt)}
            isUserStoresLoading={isUserStoresLoading}
            bannedStores={bannedStores}
            canCreateStore={canCreateStore}
            isCreateStoreOpen={Boolean(showCreateStoreModal)}
            createStoreLoading={Boolean(createStoreLoading)}
            createStoreTitleId="tablet-create-store-title"
            onCancelCreateStore={handleCloseCreateStoreModal}
            createStoreContent={
              <TabletCreateStoreModal
                embedded
                adminDataTheme={adminDataTheme}
                createStoreError={createStoreError}
                createStoreFieldErrors={createStoreFieldErrors}
                createStoreForm={createStoreForm}
                createStoreLoading={Boolean(createStoreLoading)}
                createStoreSlugChecking={Boolean(createStoreSlugChecking)}
                createStoreSlugStatus={createStoreSlugStatus}
                handleCloseCreateStoreModal={handleCloseCreateStoreModal}
                handleCreateStoreSubmit={handleCreateStoreSubmit}
                setCreateStoreFieldErrors={setCreateStoreFieldErrors}
                setCreateStoreForm={setCreateStoreForm}
                reusableStoreWA={extractReusableStoreWhatsApp(userStores, storeSlug, storeSettings?.whatsapp_number)}
              />
            }
          />
          {showCreateStoreModal && !showStoreChooserModal && (
            <TabletMerchantOverlayModals
              adminDataTheme={adminDataTheme}
              bannedStores={bannedStores}
              canCreateStore={canCreateStore}
              confirmDeleteProduct={null}
              createStoreError={createStoreError}
              createStoreFieldErrors={createStoreFieldErrors}
              createStoreForm={createStoreForm}
              createStoreLoading={createStoreLoading}
              createStoreSlugChecking={createStoreSlugChecking}
              createStoreSlugStatus={createStoreSlugStatus}
              currentUser={currentUser}
              deleteMasterModalData={null}
              executeDeleteProduct={executeDeleteProduct}
              fetchQuota={fetchQuota}
              fetchSubscriptionOrders={fetchSubscriptionOrders}
              gatewayActivationSuccess={null}
              gatewayOrderTerminal={null}
              handleCloseCreateStoreModal={handleCloseCreateStoreModal}
              handleCloseStoreChooserModal={handleCloseStoreChooserModal}
              handleConfirmDeleteMasterOption={handleConfirmDeleteMasterOption}
              handleCreateStoreSubmit={handleCreateStoreSubmit}
              handleExportCatalog={handleExportCatalog}
              handleOpenCreateStoreFromChooser={handleOpenCreateStoreFromChooser}
              handleRenameMasterOption={handleRenameMasterOption}
              handleSwitchStore={handleSwitchStore}
              isDeletingProduct={false}
              isExportingCatalog={false}
              isFirstTimeLogin={isFirstTimeLogin}
              isSubModalOpen={false}
              mfaStepUpAction={null}
              onLogout={onLogout}
              onUnauthorized={onUnauthorized}
              quota={quota}
              renameMasterModalData={null}
              saving={saving}
              setActiveTab={setActiveTab}
              setConfirmDeleteProduct={setConfirmDeleteProduct}
              setCreateStoreError={setCreateStoreError}
              setCreateStoreFieldErrors={setCreateStoreFieldErrors}
              setCreateStoreForm={setCreateStoreForm}
              setDeleteMasterModalData={setDeleteMasterModalData}
              setGatewayActivationSuccess={setGatewayActivationSuccess}
              setGatewayOrderTerminal={setGatewayOrderTerminal}
              setIsSubModalOpen={setIsSubModalOpen}
              setMfaStepUpAction={setMfaStepUpAction}
              setRenameMasterModalData={setRenameMasterModalData}
              setShowCreateStoreModal={setShowCreateStoreModal}
              setShowExportModal={setShowExportModal}
              setShowStoreChooserModal={setShowStoreChooserModal}
              showCreateStoreModal={showCreateStoreModal}
              showExportModal={false}
              showStoreChooserModal={false}
              showToast={showToast}
              storeChooserComplianceAlert={storeChooserComplianceAlert}
              storeSettings={storeSettings}
              storeSlug={storeSlug}
              switchingSlug={switchingSlug}
              token={token}
              userStores={userStores}
            />
          )}
        </>
    );
  }

  return (
    <div style={{
      display: 'flex',
      width: '100%',
      height: '100dvh',
      overflow: 'hidden',
      backgroundColor: 'var(--bg-deep)',
      color: 'var(--text-primary)'
    }}>
      {/* Proof Lightbox Hydration Overlay (Zero-Flicker Gate) */}
      {isHydratingProof && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 999999,
          backgroundColor: '#050811',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          color: '#f8fafc',
          fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
        }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '1rem',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.16) 0%, rgba(56, 189, 248, 0.16) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
          }}>
            <Receipt size={26} className="animate-pulse" style={{ color: '#10b981' }} />
          </div>
          <span style={{ fontSize: '0.88rem', fontWeight: 600, letterSpacing: '0.02em', color: '#94a3b8' }}>
            Mempersiapkan bukti transaksi...
          </span>
        </div>
      )}

      {/* Toast Alert */}
      <SwipeableToast toast={toast} onClose={() => setToast(null)} position="top" />

      {/* 1. ADAPTIVE TABLET ICON-RAIL (76px collapsed with micro-labels or 250px expanded) */}
      <aside style={{
        width: isNavExpanded ? '250px' : '76px',
        height: '100%',
        backgroundColor: 'var(--bg-card)',
        borderRight: '1px solid var(--border-light)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        zIndex: 100,
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          {/* Header */}
          <div style={{
            height: '64px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isNavExpanded ? 'space-between' : 'center',
            padding: isNavExpanded ? '0 1rem' : 0,
            borderBottom: '1px solid var(--border-light)',
            flexShrink: 0
          }}>
            {isNavExpanded ? (
              <>
                <button
                  type="button"
                  onClick={openStoreChooserModal}
                  title="Buka Pusat Pengelolaan Katalog (Ganti Profil)"
                  aria-label="Buka Pusat Pengelolaan Katalog"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden', cursor: 'pointer', background: 'none', border: 'none', padding: 0, textAlign: 'left', minHeight: '44px', flex: 1, minWidth: 0 }}
                >
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.65rem',
                    backgroundColor: storeSettings.logo_url ? 'transparent' : 'rgba(30, 58, 138, 0.12)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--primary-strong, var(--primary))',
                    flexShrink: 0,
                    overflow: 'hidden'
                  }}>
                    {storeSettings.logo_url ? (
                      <img
                        src={storeSettings.logo_url}
                        alt={storeSettings.name || 'Logo'}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const parent = e.currentTarget.parentElement;
                          if (parent) parent.style.backgroundColor = 'rgba(30, 58, 138, 0.12)';
                        }}
                      />
                    ) : (
                      <StoreIcon size={20} />
                    )}
                  </div>
                  <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', minWidth: 0 }}>
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{storeSettings.name || 'Admin Toko'}</span>
                      <Layers size={13} color="var(--primary-strong, var(--primary))" style={{ flexShrink: 0 }} />
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--primary-strong, var(--primary))', fontWeight: 600 }}>
                      <span>Pusat Katalog</span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsNavExpanded(false)}
                  title="Ciutkan Menu"
                  aria-label="Ciutkan menu navigasi"
                  style={{
                    width: '44px',
                    height: '44px',
                    minWidth: '44px',
                    minHeight: '44px',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsNavExpanded(true)}
                title="Perluas Menu Navigasi"
                aria-label="Perluas menu navigasi"
                style={{
                  width: '44px',
                  height: '44px',
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '0.65rem',
                  backgroundColor: storeSettings.logo_url ? 'transparent' : 'rgba(30, 58, 138, 0.12)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  padding: 0
                }}
              >
                {storeSettings.logo_url ? (
                  <img
                    src={storeSettings.logo_url}
                    alt={storeSettings.name || 'Logo'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) parent.style.backgroundColor = 'rgba(30, 58, 138, 0.12)';
                    }}
                  />
                ) : (
                  <StoreIcon size={20} />
                )}
                <span style={{
                  position: 'absolute',
                  bottom: '-2px',
                  right: '-2px',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '50%',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '14px',
                  height: '14px',
                  color: 'var(--text-muted)'
                }}>
                  <ChevronRight size={10} />
                </span>
              </button>
            )}
          </div>

          {/* Navigation Items (Scrollable in Rail) */}
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0.65rem 0.45rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {navGroups.map((group, gIdx) => (
              <div key={gIdx} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {isNavExpanded && (
                  <div style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: 'var(--text-muted, #94a3b8)',
                    padding: '0.35rem 0.5rem',
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    opacity: 0.85
                  }}>
                    {group.title}
                  </div>
                )}
                {group.items.map(item => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveTab(item.key as TabletMerchantTab)}
                      title={item.label}
                      aria-label={item.label}
                      style={{
                        width: '100%',
                        height: isNavExpanded ? '44px' : 'auto',
                        minHeight: isNavExpanded ? '44px' : '52px',
                        display: 'flex',
                        flexDirection: isNavExpanded ? 'row' : 'column',
                        alignItems: 'center',
                        gap: isNavExpanded ? '0.75rem' : '0.18rem',
                        padding: isNavExpanded ? '0 0.75rem' : '0.35rem 0.2rem',
                        justifyContent: isNavExpanded ? 'flex-start' : 'center',
                        borderRadius: '0.6rem',
                        border: isActive ? '1px solid var(--primary)' : '1px solid transparent',
                        backgroundColor: isActive ? 'rgba(30, 58, 138, 0.12)' : 'transparent',
                        color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                        fontWeight: isActive ? 700 : 500,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        position: 'relative'
                      }}
                    >
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon size={isNavExpanded ? 20 : 19} strokeWidth={isActive ? 2.2 : 1.75} style={{ flexShrink: 0 }} />
                        {!isNavExpanded && (item.showDotInRail ?? Boolean(item.badge)) && (
                          <span
                            id={`indicator-dot-${item.key}`}
                            data-testid={`indicator-dot-${item.key}`}
                            style={{
                              position: 'absolute',
                              top: '-3px',
                              right: '-4px',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: item.badgeColor || 'var(--primary)',
                              border: '1.5px solid var(--bg-card)',
                              boxShadow: '0 0 4px rgba(0,0,0,0.15)',
                              flexShrink: 0
                            }}
                            title={`${item.label}: ${item.badge} data aktif`}
                          />
                        )}
                      </div>

                      {!isNavExpanded && (
                        <span style={{
                          fontSize: '0.6rem',
                          fontWeight: 700,
                          lineHeight: 1.1,
                          textAlign: 'center',
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          letterSpacing: '-0.01em'
                        }}>
                          {item.shortLabel || item.label}
                        </span>
                      )}

                      {isNavExpanded && (
                        <>
                          <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.label}
                          </span>
                          {item.badge && (
                            <span
                              id={`badge-detail-${item.key}`}
                              data-testid={`badge-detail-${item.key}`}
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '0.12rem 0.5rem',
                                borderRadius: '999px',
                                backgroundColor: item.badgeColor || 'var(--primary)',
                                color: item.badgeTextColor || '#ffffff',
                                flexShrink: 0,
                                marginLeft: 'auto'
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Bottom Actions */}
          <div style={{
            padding: '0.65rem 0.45rem',
            borderTop: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            flexShrink: 0
          }}>
            <button
              type="button"
              onClick={openStoreChooserModal}
              title="Pusat Pengelolaan Katalog (Ganti Profil)"
              aria-label="Pusat Pengelolaan Katalog"
              style={{
                width: '100%',
                minHeight: isNavExpanded ? '44px' : '48px',
                display: 'flex',
                flexDirection: isNavExpanded ? 'row' : 'column',
                alignItems: 'center',
                gap: isNavExpanded ? '0.75rem' : '0.16rem',
                padding: isNavExpanded ? '0 0.75rem' : '0.3rem 0.2rem',
                justifyContent: isNavExpanded ? 'flex-start' : 'center',
                borderRadius: '0.6rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'rgba(30, 58, 138, 0.08)',
                color: 'var(--primary-strong, var(--primary))',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.85rem'
              }}
            >
              <Layers size={18} style={{ flexShrink: 0 }} />
              {isNavExpanded ? (
                <span>Pusat Katalog</span>
              ) : (
                <span style={{ fontSize: '0.6rem', fontWeight: 700, lineHeight: 1.1, textAlign: 'center' }}>
                  Katalog
                </span>
              )}
            </button>

            <MerchantSidebarUtilityDock
              compact={!isNavExpanded}
              density="tablet"
              isShareActive={activeTab === 'share'}
              isDarkAdmin={isDarkAdmin}
              onOpenShare={() => setActiveTab('share')}
              onOpenPublicCatalog={onViewPublicCatalog}
              onToggleAdminTheme={toggleAdminTheme}
            />

            <button
              type="button"
              onClick={onLogout}
              title="Keluar Akun"
              aria-label="Keluar Akun"
              style={{
                width: '100%',
                minHeight: isNavExpanded ? '44px' : '48px',
                height: isNavExpanded ? '44px' : 'auto',
                display: 'flex',
                flexDirection: isNavExpanded ? 'row' : 'column',
                alignItems: 'center',
                gap: isNavExpanded ? '0.75rem' : '0.16rem',
                padding: isNavExpanded ? '0 0.75rem' : '0.3rem 0.2rem',
                justifyContent: isNavExpanded ? 'flex-start' : 'center',
                borderRadius: '0.6rem',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                color: 'var(--status-danger-text, #b91c1c)',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              <LogOut size={18} style={{ flexShrink: 0 }} />
              {isNavExpanded ? (
                <span>Keluar</span>
              ) : (
                <span style={{ fontSize: '0.6rem', fontWeight: 700, lineHeight: 1.1, textAlign: 'center' }}>
                  Keluar
                </span>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE */}
      <main style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Persistent Strike Compliance Banner (#8) */}
        <div style={{ flexShrink: 0, paddingLeft: '1.25rem', paddingRight: '1.25rem' }}>
          <MerchantComplianceWidget
            storeSlug={storeSlug}
            device="tablet"
            isDark={isDarkAdmin}
            mode="banner"
            onToast={(msg, type) => showToast(msg, type === 'error' ? 'error' : type === 'info' ? 'info' : 'success')}
          />
        </div>

        {/* ===================================================================
            TAB 1: DAFTAR ITEM KATALOG (Master-Detail Split View)
            =================================================================== */}
        {activeTab === 'items' && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            padding: isNarrowScreen || isNavExpanded ? '1rem 0.85rem 3.5rem 0.85rem' : '1.25rem 1.5rem 3.5rem 1.5rem',
            maxWidth: '100%',
            width: '100%',
            margin: '0 auto',
            boxSizing: 'border-box',
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            height: '100%',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain'
          }}>
            {/* Page Header Bar: Title & Desktop-style Action Buttons */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              paddingBottom: '0.65rem',
              borderBottom: '1px solid var(--border-light)',
              flexShrink: 0
            }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                  Katalog Item &amp; Inventaris
                </h2>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Kelola seluruh item, harga, dan inventaris toko Anda
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <button
                  id="btn-ekspor-katalog"
                  data-testid="btn-ekspor-katalog"
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 1rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-light)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  title="Ekspor Data Katalog (CSV / JSON)"
                >
                  <HardDriveDownload size={16} style={{ color: 'var(--primary)' }} />
                  <span>Ekspor</span>
                </button>

                <button
                  id="btn-tambah-item"
                  data-testid="btn-tambah-item"
                  type="button"
                  onClick={() => handleCancelToProductTypeSelection()}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 1.15rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--on-primary, #ffffff)',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px var(--primary-glow)'
                  }}
                >
                  <Plus size={17} />
                  <span>Tambah Item</span>
                </button>
              </div>
            </div>

            {/* Dormancy Inactivity Warning Banner (Free Tier Tablet) */}
            {!isStoreSuspended && storeSettings.plan === 'free' && (storeSettings.dormancy_status === 'warning_1' || storeSettings.dormancy_status === 'warning_2') && (
              <div
                data-testid="tablet-dormancy-warning-banner"
                style={{
                  padding: '1rem 1.25rem',
                  borderRadius: '0.9rem',
                  backgroundColor: 'var(--bg-card)',
                  border: storeSettings.dormancy_status === 'warning_2'
                    ? '1.5px solid rgba(239, 68, 68, 0.45)'
                    : '1.5px solid rgba(245, 158, 11, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  flexShrink: 0
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 280px', minWidth: 0 }}>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '0.75rem',
                    backgroundColor: storeSettings.dormancy_status === 'warning_2' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                    color: storeSettings.dormancy_status === 'warning_2' ? 'var(--status-danger-text, var(--status-closed-text, #991b1b))' : 'var(--status-warning-text, #92400e)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Clock size={20} strokeWidth={1.75} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: storeSettings.dormancy_status === 'warning_2' ? 'var(--status-danger-text, var(--status-closed-text, #991b1b))' : 'var(--status-warning-text, #92400e)',
                      marginBottom: '0.2rem'
                    }}>
                      {storeSettings.dormancy_status === 'warning_2' ? 'Peringatan Akhir (Hari ke-38)' : 'Pemberitahuan Inaktivitas (Hari ke-30)'}
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {storeSettings.dormancy_status === 'warning_2'
                        ? 'Katalog akan dinonaktifkan sementara dalam beberapa hari'
                        : 'Katalog terdeteksi tidak aktif selama 30 hari'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem', lineHeight: 1.4 }}>
                      Perpanjang masa aktif gratis agar etalase tetap tampil di publik dan data produk aman.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="btn-tablet-extend-activity"
                  onClick={handleExtendStoreActivity}
                  disabled={extendingActivity}
                  style={{
                    minHeight: '44px',
                    padding: '0.6rem 1.2rem',
                    borderRadius: '0.7rem',
                    border: 'none',
                    backgroundColor: storeSettings.dormancy_status === 'warning_2' ? '#dc2626' : 'var(--primary)',
                    color: storeSettings.dormancy_status === 'warning_2' ? '#ffffff' : 'var(--on-primary, #ffffff)',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: extendingActivity ? 'not-allowed' : 'pointer',
                    opacity: extendingActivity ? 0.7 : 1,
                    flexShrink: 0
                  }}
                >
                  <RefreshCw size={16} className={extendingActivity ? 'animate-spin' : undefined} />
                  <span>{extendingActivity ? 'Memperpanjang...' : 'Perpanjang Masa Aktif'}</span>
                </button>
              </div>
            )}

            {/* Pending Payment Status Banner (Tablet Dashboard) */}
            {quota?.pending_order && (
              <div style={{ flexShrink: 0 }}>
                <PendingPaymentBanner
                  device="tablet"
                  compact={isNarrowScreen || isNavExpanded}
                  manualFallbackAvailable={resolveEnabledPaymentFamilies(tabletPlatformSettings).manualEnabled}
                  pendingOrder={quota.pending_order}
                  currentPlanCode={quota?.plan?.code || 'free'}
                  onOpenSubscription={() => {
                    setActiveTab('subscription');
                    if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/subscription`);
                  }}
                />
              </div>
            )}

            {/* Live Quota Dashboard Widget */}
            <TabletQuotaWidget
              quota={quota}
              onOpenUpgrade={() => setIsSubModalOpen(true)}
              isNavExpanded={isNavExpanded}
            />

            {/* Top Control Bar: Search & Active/Archived Filter (Desktop Concept Adaptive for Tablet) */}
            <div style={{
              backgroundColor: 'var(--bg-card)',
              padding: '0.85rem 1rem',
              borderRadius: '0.85rem',
              border: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
              flexShrink: 0
            }}>
              {/* Search Bar + Secondary Dropdowns: adapts between wide (grid) and compact tablet */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: isNarrowFilterBar ? '1fr' : 'minmax(0, 2fr) minmax(0, 1.2fr) minmax(0, 1fr)',
                gap: '0.65rem',
                alignItems: 'center',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                {/* Search Input */}
                <div style={{ position: 'relative', width: '100%', minWidth: 0 }}>
                  {isAdminProductsFiltering ? (
                    <Loader size={16} className="animate-spin" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)' }} aria-hidden="true" />
                  ) : (
                    <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  )}
                  <input
                    type="text"
                    aria-label="Cari produk katalog"
                    placeholder="Cari nama item, ilmiah, kategori, atau deskripsi..."
                    value={productSearch}
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setProductPage(1);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 2.2rem 0.55rem 2.35rem',
                      borderRadius: '0.55rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  {productSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setProductSearch('');
                        setProductPage(1);
                      }}
                      aria-label="Hapus pencarian"
                      style={{
                        position: 'absolute',
                        right: '0.45rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'var(--border-light)',
                        border: 'none',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        borderRadius: '50%',
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Dropdowns Row on Compact or Grid on Wide Tablet */}
                {isNarrowFilterBar ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    flexWrap: 'wrap',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}>
                    <div style={{ flex: '1 1 140px', minWidth: '120px' }}>
                      <TabletCustomSelect
                        value={productCategoryFilter}
                        onChange={(val) => {
                          setProductCategoryFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          {
                            value: 'all',
                            label: 'Semua Kategori',
                            count: productTypeFilter === 'all'
                              ? (catalogMetrics?.total_items ?? productTotalRecords)
                              : (catalogMetrics?.by_type?.[productTypeFilter] ?? products.filter(p => (p.product_type || 'physical') === productTypeFilter).length)
                          },
                          ...categories.map(c => ({
                            value: String(c.id),
                            label: c.name,
                            count: catalogMetrics?.by_category?.[c.name] ?? catalogMetrics?.by_category?.[String(c.id)]
                          }))
                        ]}
                        placeholder="Semua Kategori"
                        ariaLabel="Filter Kategori Item"
                      />
                    </div>

                    <div style={{ flex: '1 1 130px', minWidth: '110px' }}>
                      <TabletCustomSelect
                        value={productSortFilter}
                        onChange={(val) => {
                          setProductSortFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          { value: 'newest', label: 'Terbaru' },
                          { value: 'oldest', label: 'Terlama' },
                          { value: 'name_asc', label: 'Nama (A-Z)' },
                          { value: 'price_asc', label: 'Harga Terendah' },
                          { value: 'price_desc', label: 'Harga Tertinggi' }
                        ]}
                        placeholder="Urutan Item"
                        ariaLabel="Urutan Item"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ minWidth: 0 }}>
                      <TabletCustomSelect
                        value={productCategoryFilter}
                        onChange={(val) => {
                          setProductCategoryFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          {
                            value: 'all',
                            label: 'Semua Kategori',
                            count: productTypeFilter === 'all'
                              ? (catalogMetrics?.total_items ?? productTotalRecords)
                              : (catalogMetrics?.by_type?.[productTypeFilter] ?? products.filter(p => (p.product_type || 'physical') === productTypeFilter).length)
                          },
                          ...categories.map(c => ({
                            value: String(c.id),
                            label: c.name,
                            count: catalogMetrics?.by_category?.[c.name] ?? catalogMetrics?.by_category?.[String(c.id)]
                          }))
                        ]}
                        placeholder="Semua Kategori"
                        ariaLabel="Filter Kategori Item"
                      />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <TabletCustomSelect
                        value={productSortFilter}
                        onChange={(val) => {
                          setProductSortFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          { value: 'newest', label: 'Terbaru' },
                          { value: 'oldest', label: 'Terlama' },
                          { value: 'name_asc', label: 'Nama (A-Z)' },
                          { value: 'price_asc', label: 'Harga Terendah' },
                          { value: 'price_desc', label: 'Harga Tertinggi' }
                        ]}
                        placeholder="Urutan Item"
                        ariaLabel="Urutan Item"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Status & Type Filter Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem' }}>
                {/* Row 1: Status Filter & Reset Action */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Status:
                    </span>
                    <div style={{ display: 'inline-flex', gap: '0.25rem', padding: '0.18rem', backgroundColor: 'var(--bg-deep)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                      <button
                        type="button"
                        onClick={() => { setProductStatusFilter('all'); setProductPage(1); }}
                        style={{
                          padding: '0.35rem 0.75rem',
                          minHeight: '44px',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: 'none',
                          backgroundColor: productStatusFilter === 'all' ? 'var(--primary)' : 'transparent',
                          color: productStatusFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        Semua ({catalogMetrics?.total_items ?? productTotalRecords})
                      </button>
                      <button
                        type="button"
                        onClick={() => { setProductStatusFilter('active'); setProductPage(1); }}
                        style={{
                          padding: '0.35rem 0.75rem',
                          minHeight: '44px',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: 'none',
                          backgroundColor: productStatusFilter === 'active' ? '#047857' : 'transparent',
                          color: productStatusFilter === 'active' ? '#ffffff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Check size={13} strokeWidth={2.5} />
                        <span>Aktif ({catalogMetrics?.active_items ?? (products.filter(p => p.is_active !== false).length)})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setProductStatusFilter('archived'); setProductPage(1); }}
                        style={{
                          padding: '0.35rem 0.75rem',
                          minHeight: '44px',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: 'none',
                          backgroundColor: productStatusFilter === 'archived' ? '#b91c1c' : 'transparent',
                          color: productStatusFilter === 'archived' ? '#ffffff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Lock size={12} />
                        <span>Diarsipkan ({catalogMetrics?.archived_items ?? (products.filter(p => p.is_active === false).length)})</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter Sheet Trigger & Reset Action */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      data-testid="btn-tablet-product-filter-sheet"
                      onClick={() => setIsProductFilterOpen(true)}
                      style={{
                        minHeight: '44px',
                        padding: '0.4rem 0.85rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <SlidersHorizontal size={14} style={{ color: 'var(--primary)' }} />
                      <span>Filter Lanjutan</span>
                    </button>

                    {(productSearch || productTypeFilter !== 'all' || productCategoryFilter !== 'all' || productStatusFilter !== 'all' || productSortFilter !== 'newest' || productStockFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={handleResetAllFilters}
                        style={{
                          minHeight: '44px',
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '6px'
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>Reset Filter</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 2: Product Type Chips Carousel / Pills (when isHybridStore) */}
                {isHybridStore && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    overflowX: 'auto',
                    paddingTop: '0.55rem',
                    borderTop: '1px dashed var(--border-light)',
                    WebkitOverflowScrolling: 'touch',
                    scrollbarWidth: 'none'
                  }}>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      marginRight: '0.15rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      flexShrink: 0
                    }}>
                      <Layers size={13} />
                      Tipe:
                    </span>

                    <button
                      type="button"
                      onClick={() => { setProductTypeFilter('all'); setProductCategoryFilter('all'); setProductPage(1); }}
                      style={{
                        minHeight: '44px',
                        padding: '0.4rem 0.9rem',
                        borderRadius: '20px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        border: productTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                        cursor: 'pointer',
                        backgroundColor: productTypeFilter === 'all' ? 'var(--primary-glow)' : 'transparent',
                        color: productTypeFilter === 'all' ? 'var(--primary)' : 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        flexShrink: 0,
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>Semua</span>
                      <span style={{
                        padding: '0.08rem 0.45rem',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        backgroundColor: productTypeFilter === 'all' ? 'var(--primary)' : 'rgba(148, 163, 184, 0.15)',
                        color: productTypeFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                        flexShrink: 0
                      }}>
                        {catalogMetrics?.total_items ?? productTotalRecords}
                      </span>
                    </button>

                    {CATALOG_TYPE_OPTIONS.map((opt) => {
                      if (!availableCatalogTypes.includes(opt.id)) return null;
                      const count = catalogMetrics?.by_type?.[opt.id] ?? products.filter(p => (p.product_type || 'physical') === opt.id).length;
                      if (count <= 0 && productTypeFilter !== opt.id) return null;

                      const isSelected = productTypeFilter === opt.id;
                      const Icon = opt.icon;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { setProductTypeFilter(opt.id); setProductCategoryFilter('all'); setProductPage(1); }}
                          style={{
                            minHeight: '44px',
                            padding: '0.4rem 0.9rem',
                            borderRadius: '20px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            border: isSelected ? `1.5px solid ${opt.color}` : '1px solid var(--border-light)',
                            cursor: 'pointer',
                            backgroundColor: isSelected ? opt.bgColor : 'transparent',
                            color: isSelected ? opt.color : 'var(--text-secondary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <Icon size={14} style={{ color: isSelected ? opt.color : undefined, flexShrink: 0 }} />
                          <span style={{ whiteSpace: 'nowrap' }}>{opt.name}</span>
                          <span style={{
                            padding: '0.08rem 0.45rem',
                            borderRadius: '999px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: isSelected ? opt.color : 'rgba(148, 163, 184, 0.15)',
                            color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                            flexShrink: 0
                          }}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Item Presentation: Responsive Card List on Tablet Mini (<880px, prevents AKSI column clipping) & Sticky Table on Wide Tablet (>=880px) */}
            {isNarrowScreen ? (
              <div
                className={`catavor-catalog-results-stage${isAdminProductsFiltering && products.length > 0 ? ' is-refining' : ''}`}
                style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', width: '100%' }}
              >
                {isAdminProductsFiltering && products.length > 0 && (
                  <div className="catavor-catalog-loading-track" aria-hidden="true" />
                )}
                {isAdminProductsFiltering && products.length === 0 ? (
                  <div style={{ padding: '2.5rem 1.25rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                    <Loader size={18} className="animate-spin" style={{ color: 'var(--primary)' }} />
                    <span>Memuat data katalog...</span>
                  </div>
                ) : products.length === 0 ? (
                  <div style={{ padding: '2.5rem 1.25rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
                    <Package size={26} style={{ color: 'var(--primary)' }} />
                    <div style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--text-primary)' }}>
                      {isCatalogCompletelyEmpty ? 'Belum Ada Item Terdaftar' : 'Item Tidak Ditemukan'}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: '340px', lineHeight: 1.5 }}>
                      {isCatalogCompletelyEmpty
                        ? 'Katalog toko Anda masih kosong. Mulai tambahkan produk, layanan, atau item pertama Anda.'
                        : 'Tidak ada item yang sesuai dengan kata kunci atau filter yang Anda pilih.'}
                    </div>
                    {isCatalogCompletelyEmpty ? (
                      <button
                        type="button"
                        id="btn-tambah-item-pertama"
                        onClick={() => handleCancelToProductTypeSelection()}
                        style={{ minHeight: '44px', padding: '0.55rem 1.25rem', borderRadius: '0.55rem', backgroundColor: 'var(--primary)', color: 'var(--on-primary, #ffffff)', border: 'none', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                      >
                        Tambah Item Pertama
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResetAllFilters}
                        style={{ minHeight: '44px', padding: '0.45rem 1rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', color: 'var(--primary)', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>
                ) : (
                  products.map((item) => {
                    const itemType = (item.product_type || 'physical') as ItemCategoryType;
                    const typeOpt = CATALOG_TYPE_OPTIONS.find(t => t.id === itemType) || CATALOG_TYPE_OPTIONS[0];
                    const rawAttrs = typeof item.attributes === 'string' ? JSON.parse(item.attributes || '{}') : (item.attributes || {});
                    const modMeta = getItemModerationMeta((item as any).moderation_status);
                    const isItemActive = (item as any).is_active !== false;
                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: '0.85rem',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.75rem',
                          width: '100%',
                          boxSizing: 'border-box',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                          <div style={{ width: '54px', height: '54px', borderRadius: '0.55rem', overflow: 'hidden', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {item.image_url ? (
                              <img
                                src={toProductCardThumbnailUrl(item.image_url)}
                                alt={item.name}
                                loading="lazy"
                                decoding="async"
                                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: resolvePrimaryImageFocus(item) }}
                                onError={(e) => applyThumbnailErrorFallback(e.currentTarget, item.image_url, DEFAULT_PRODUCT_PLACEHOLDER)}
                              />
                            ) : (
                              <Package size={22} color="var(--text-muted)" />
                            )}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</span>
                              {isProductFeatured(item) && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.62rem', fontWeight: 800, padding: '0.1rem 0.38rem', borderRadius: '5px', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: 'var(--status-warning-text, #d97706)', border: '1px solid rgba(245, 158, 11, 0.35)', flexShrink: 0 }}>
                                  <Star size={9} fill="currentColor" />
                                  <span>Unggulan</span>
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.12rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {formatCatalogCardSpecLine({ ...item, attributes: rawAttrs }) || item.class || '-'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                              {(() => {
                                const promo = resolveProductPromoDisplay(item.price, item.compare_at_price);
                                return (
                                  <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.3rem', flexWrap: 'wrap' }}>
                                    <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.86rem' }}>
                                      {formatCatalogPrice(item.price)}
                                    </span>
                                    {promo.hasDiscount && promo.compareAtPrice !== null && (
                                      <>
                                        <del style={{ fontSize: '0.7rem', color: 'var(--text-muted, #94a3b8)' }}>
                                          {formatCatalogPrice(promo.compareAtPrice)}
                                        </del>
                                        <span style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--status-danger-text, #dc2626)' }}>
                                          -{promo.discountPercent}%
                                        </span>
                                      </>
                                    )}
                                  </span>
                                );
                              })()}
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.14rem 0.48rem', borderRadius: '6px', backgroundColor: typeOpt.bgColor, color: typeOpt.color, border: `1px solid ${typeOpt.borderColor}` }}>
                                {item.class || item.category_name || typeOpt.name}
                              </span>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '0.14rem 0.48rem',
                                  borderRadius: '6px',
                                  backgroundColor: modMeta ? modMeta.bg : (isItemActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)'),
                                  color: modMeta ? modMeta.color : (isItemActive ? 'var(--status-success-text, #047857)' : 'var(--status-warning-text, #b45309)'),
                                  border: `1px solid ${modMeta ? modMeta.border : (isItemActive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)')}`,
                                }}
                              >
                                {modMeta ? modMeta.label : (isItemActive ? 'Aktif' : 'Diarsipkan')}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', borderTop: '1px solid var(--border-light)', paddingTop: '0.65rem' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenProductDetail(item)}
                            style={{ minHeight: '44px', flex: '1 1 110px', padding: '0.4rem 0.75rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', color: 'var(--text-primary)', fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                          >
                            <Eye size={14} />
                            <span>Detail</span>
                          </button>
                          {isItemActive ? (
                            <button
                              type="button"
                              onClick={() => openArchiveConfirmModal(item, false)}
                              style={{ minHeight: '44px', flex: '1 1 110px', padding: '0.4rem 0.75rem', borderRadius: '0.5rem', border: '1px solid rgba(245, 158, 11, 0.3)', backgroundColor: 'rgba(245, 158, 11, 0.08)', color: 'var(--status-warning-text, #b45309)', fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                            >
                              <Archive size={14} />
                              <span>Arsipkan</span>
                            </button>
                          ) : modMeta && modMeta.status === 'needs_fix' ? (
                            <button
                              type="button"
                              onClick={() => handleSelectProduct(item)}
                              style={{ minHeight: '44px', flex: '1 1 110px', padding: '0.4rem 0.75rem', borderRadius: '0.5rem', border: `1px solid ${modMeta.border}`, backgroundColor: modMeta.bg, color: modMeta.color, fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                            >
                              <Edit3 size={14} />
                              <span>Perbaiki</span>
                            </button>
                          ) : modMeta && modMeta.isLocked ? (
                            <button
                              type="button"
                              disabled
                              aria-disabled="true"
                              style={{ minHeight: '44px', flex: '1 1 110px', padding: '0.4rem 0.75rem', borderRadius: '0.5rem', border: `1px solid ${modMeta.border}`, backgroundColor: modMeta.bg, color: modMeta.color, fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'not-allowed', opacity: 0.65 }}
                            >
                              <Lock size={14} />
                              <span>{modMeta.shortLabel}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openArchiveConfirmModal(item, true)}
                              style={{ minHeight: '44px', flex: '1 1 110px', padding: '0.4rem 0.75rem', borderRadius: '0.5rem', border: '1px solid rgba(16, 185, 129, 0.3)', backgroundColor: 'rgba(16, 185, 129, 0.08)', color: 'var(--status-open-text, #065f46)', fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                            >
                              <CheckCircle2 size={14} />
                              <span>Aktifkan</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
            /* Table Container with sticky first column freeze panes for tablet wide (>=880px) */
            <div
              className={`tablet-sticky-table-container catavor-table-scrollbar catavor-catalog-results-stage${isAdminProductsFiltering && products.length > 0 ? ' is-refining' : ''}`}
              style={{
                width: '100%',
                maxWidth: '100%',
                maxHeight: 'none',
                overflowY: 'hidden',
                overflowX: 'auto',
                flexShrink: 0,
                WebkitOverflowScrolling: 'touch',
                borderRadius: '0.85rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
              }}
            >
              {isAdminProductsFiltering && products.length > 0 && (
                <div className="catavor-catalog-loading-track" aria-hidden="true" />
              )}
              <table
                className="tablet-sticky-table"
                style={{
                  width: '100%',
                  minWidth: '720px',
                  borderCollapse: 'separate',
                  borderSpacing: 0,
                  textAlign: 'left'
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-deep)' }}>
                    <th
                      className="sticky-col"
                      style={{
                        width: '58px',
                        minWidth: '58px',
                        maxWidth: '58px',
                        padding: '0.85rem 0.65rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        left: 0,
                        top: 0,
                        zIndex: 20,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        borderRight: '1px solid var(--border-light)',
                        boxShadow: '3px 0 8px rgba(0,0,0,0.04)'
                      }}
                    >
                      Foto
                    </th>
                    <th
                      style={{
                        padding: '0.85rem 0.85rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Nama Item &amp; Spesifikasi
                    </th>
                    <th
                      style={{
                        width: '126px',
                        minWidth: '116px',
                        padding: '0.85rem 0.65rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Kategori &amp; Tipe
                    </th>
                    <th
                      style={{
                        width: '104px',
                        minWidth: '96px',
                        padding: '0.85rem 0.65rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Harga
                    </th>
                    <th
                      style={{
                        width: '92px',
                        minWidth: '86px',
                        padding: '0.85rem 0.65rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Status
                    </th>
                    <th
                      style={{
                        width: '196px',
                        minWidth: '188px',
                        padding: '0.85rem 0.85rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        right: 0,
                        top: 0,
                        zIndex: 20,
                        backgroundColor: 'var(--bg-deep)',
                        borderLeft: '1px solid var(--border-light)',
                        borderBottom: '1px solid var(--border-light)',
                        boxShadow: '-4px 0 10px rgba(0, 0, 0, 0.06)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {isAdminProductsFiltering && products.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '3.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                          <Loader size={18} className="animate-spin" style={{ color: 'var(--primary)' }} />
                          <span>Memuat data katalog...</span>
                        </div>
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '3.5rem 1.5rem' }}>
                        <div style={{ maxWidth: '380px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ width: '56px', height: '56px', borderRadius: '18px', backgroundColor: 'rgba(30, 58, 138, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                            <Package size={28} />
                          </div>
                          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                            {isCatalogCompletelyEmpty ? 'Belum Ada Item Terdaftar' : 'Item Tidak Ditemukan'}
                          </div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                            {isCatalogCompletelyEmpty
                              ? 'Katalog toko Anda masih kosong. Mulai tambahkan produk, layanan, atau item pertama Anda.'
                              : 'Tidak ada item yang sesuai dengan kata kunci atau filter yang Anda pilih.'}
                          </div>
                          {isCatalogCompletelyEmpty ? (
                            <button
                              type="button"
                              id="btn-tambah-item-pertama"
                              onClick={() => handleCancelToProductTypeSelection()}
                              style={{
                                minHeight: '44px',
                                padding: '0.55rem 1.35rem',
                                borderRadius: '0.55rem',
                                backgroundColor: 'var(--primary)',
                                color: 'var(--on-primary, #ffffff)',
                                border: 'none',
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                marginTop: '0.25rem',
                                boxShadow: '0 2px 8px var(--primary-glow)'
                              }}
                            >
                              <Plus size={16} />
                              <span>Tambah Item Pertama</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleResetAllFilters}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 1rem',
                                borderRadius: '0.5rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                marginTop: '0.25rem'
                              }}
                            >
                              Reset Filter
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    products.map((item) => {
                      const itemType = (item.product_type || 'physical') as ItemCategoryType;
                      const typeOpt = CATALOG_TYPE_OPTIONS.find(t => t.id === itemType) || CATALOG_TYPE_OPTIONS[0];
                      const rawAttrs = typeof item.attributes === 'string' ? JSON.parse(item.attributes || '{}') : (item.attributes || {});

                      return (
                        <tr
                          key={item.id}
                          style={{
                            transition: 'background-color 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--bg-card-hover, rgba(255,255,255,0.02))';
                            const stickyTd = e.currentTarget.querySelector('.sticky-col') as HTMLElement;
                            if (stickyTd) stickyTd.style.backgroundColor = 'var(--bg-card-hover, rgba(255,255,255,0.02))';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            const stickyTd = e.currentTarget.querySelector('.sticky-col') as HTMLElement;
                            if (stickyTd) stickyTd.style.backgroundColor = 'var(--bg-card)';
                          }}
                        >
                          {/* Foto (Sticky Left First Column) */}
                          <td
                            className="sticky-col"
                            style={{
                              width: '58px',
                              minWidth: '58px',
                              maxWidth: '58px',
                              padding: '0.65rem 0.65rem',
                              verticalAlign: 'middle',
                              position: 'sticky',
                              left: 0,
                              zIndex: 5,
                              backgroundColor: 'var(--bg-card)',
                              borderBottom: '1px solid var(--border-light)',
                              borderRight: '1px solid var(--border-light)',
                              boxShadow: '3px 0 8px rgba(0,0,0,0.04)'
                            }}
                          >
                            <div style={{ width: '46px', height: '40px', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {item.image_url ? (
                                <img
                                  src={toProductCardThumbnailUrl(item.image_url)}
                                  alt={item.name}
                                  loading="lazy"
                                  decoding="async"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: resolvePrimaryImageFocus(item) }}
                                  onError={(e) => {
                                    applyThumbnailErrorFallback(e.currentTarget, item.image_url, DEFAULT_PRODUCT_PLACEHOLDER);
                                  }}
                                />
                              ) : (
                                <Package size={20} color="var(--text-muted)" />
                              )}
                            </div>
                          </td>

                          {/* Nama Item & Spesifikasi */}
                          <td style={{ padding: '0.75rem 0.85rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <span>{item.name}</span>
                              {isProductFeatured(item) && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.64rem', fontWeight: 800, padding: '0.1rem 0.4rem', borderRadius: '5px', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: 'var(--status-warning-text, #d97706)', border: '1px solid rgba(245, 158, 11, 0.35)' }}>
                                  <Star size={10} fill="currentColor" />
                                  <span>Unggulan</span>
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                              <span>{formatCatalogCardSpecLine({ ...item, attributes: rawAttrs }) || item.class || '-'}</span>
                            </div>
                          </td>

                          {/* Kategori & Tipe */}
                          <td style={{ padding: '0.75rem 0.75rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '0.22rem 0.55rem',
                                borderRadius: '6px',
                                backgroundColor: typeOpt.bgColor,
                                color: typeOpt.color,
                                border: `1px solid ${typeOpt.borderColor}`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                maxWidth: '160px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                              title={item.class || item.category_name || typeOpt.name}
                            >
                              <typeOpt.icon size={12} />
                              <span>{item.class || item.category_name || typeOpt.name}</span>
                            </span>
                          </td>

                          {/* Harga */}
                          <td style={{ padding: '0.75rem 0.75rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            {(() => {
                              const promo = resolveProductPromoDisplay(item.price, item.compare_at_price);
                              return (
                                <div>
                                  <div style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>
                                    {formatCatalogPrice(item.price)}
                                  </div>
                                  {promo.hasDiscount && promo.compareAtPrice !== null && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', marginTop: '0.12rem', whiteSpace: 'nowrap' }}>
                                      <del style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)' }}>
                                        {formatCatalogPrice(promo.compareAtPrice)}
                                      </del>
                                      <span style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--status-danger-text, #dc2626)' }}>
                                        -{promo.discountPercent}%
                                      </span>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </td>

                          {/* Status */}
                          <td style={{ padding: '0.75rem 0.75rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            {(() => {
                              const modMeta = getItemModerationMeta((item as any).moderation_status);
                              if (modMeta) {
                                return (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      padding: '0.2rem 0.55rem',
                                      borderRadius: '6px',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      backgroundColor: modMeta.bg,
                                      color: modMeta.color,
                                      border: `1px solid ${modMeta.border}`,
                                      whiteSpace: 'nowrap'
                                    }}
                                    title={modMeta.title}
                                  >
                                    <ShieldAlert size={12} strokeWidth={2.5} />
                                    <span>{modMeta.label}</span>
                                  </span>
                                );
                              }
                              return (item as any).is_active !== false ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                  color: 'var(--status-success-text, #047857)',
                                  border: '1px solid rgba(16, 185, 129, 0.3)',
                                  whiteSpace: 'nowrap'
                                }}
                                title="Aktif di etalase publik"
                              >
                                <CheckCircle2 size={12} strokeWidth={2.5} />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                  color: 'var(--status-warning-text, #b45309)',
                                  border: '1px solid rgba(245, 158, 11, 0.3)',
                                  whiteSpace: 'nowrap'
                                }}
                                title="Diarsipkan (disembunyikan)"
                              >
                                <Archive size={12} strokeWidth={2.5} />
                                <span>Diarsipkan</span>
                              </span>
                            );
                            })()}
                          </td>

                          {/* Aksi (Sticky Right so buttons never clip at 880-1023px) */}
                          <td style={{
                            position: 'sticky',
                            right: 0,
                            zIndex: 10,
                            width: '196px',
                            minWidth: '188px',
                            padding: '0.75rem 0.85rem',
                            verticalAlign: 'middle',
                            backgroundColor: 'var(--bg-card)',
                            borderLeft: '1px solid var(--border-light)',
                            borderBottom: '1px solid var(--border-light)',
                            boxShadow: '-4px 0 10px rgba(0, 0, 0, 0.06)',
                            whiteSpace: 'nowrap'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.4rem', flexWrap: 'nowrap' }}>
                              <button
                                type="button"
                                onClick={() => handleOpenProductDetail(item)}
                                title="Lihat Detail Item"
                                style={{
                                  minHeight: '44px',
                                  padding: '0.35rem 0.6rem',
                                  borderRadius: '0.5rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.28rem',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <Eye size={13} />
                                <span>Detail</span>
                              </button>

                              {(item as any).is_active !== false ? (
                                <button
                                  type="button"
                                  onClick={() => openArchiveConfirmModal(item, false)}
                                  title="Arsipkan Item (Sembunyikan dari pembeli)"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.35rem 0.6rem',
                                    borderRadius: '0.5rem',
                                    border: '1px solid rgba(245, 158, 11, 0.3)',
                                    backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                    color: 'var(--status-warning-text, #b45309)',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.28rem',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0,
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <Archive size={13} />
                                  <span>Arsipkan</span>
                                </button>
                              ) : (() => {
                                const rowModMeta = getItemModerationMeta((item as any).moderation_status);
                                if (rowModMeta && rowModMeta.status === 'needs_fix') {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => handleSelectProduct(item)}
                                      title={rowModMeta.title}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.35rem 0.6rem',
                                        borderRadius: '0.5rem',
                                        border: `1px solid ${rowModMeta.border}`,
                                        backgroundColor: rowModMeta.bg,
                                        color: rowModMeta.color,
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.28rem',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0,
                                        transition: 'all 0.15s ease'
                                      }}
                                    >
                                      <Edit3 size={13} />
                                      <span>Perbaiki</span>
                                    </button>
                                  );
                                }
                                if (rowModMeta && rowModMeta.isLocked) {
                                  return (
                                    <button
                                      type="button"
                                      disabled
                                      aria-disabled="true"
                                      title={rowModMeta.title}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.35rem 0.6rem',
                                        borderRadius: '0.5rem',
                                        border: `1px solid ${rowModMeta.border}`,
                                        backgroundColor: rowModMeta.bg,
                                        color: rowModMeta.color,
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.28rem',
                                        cursor: 'not-allowed',
                                        opacity: 0.65,
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0,
                                        transition: 'all 0.15s ease'
                                      }}
                                    >
                                      <Lock size={13} />
                                      <span>{rowModMeta.shortLabel}</span>
                                    </button>
                                  );
                                }
                                return (
                                  <button
                                    type="button"
                                    onClick={() => openArchiveConfirmModal(item, true)}
                                    title="Aktifkan Kembali ke Katalog"
                                    style={{
                                      minHeight: '44px',
                                      padding: '0.35rem 0.6rem',
                                      borderRadius: '0.5rem',
                                      border: '1px solid rgba(16, 185, 129, 0.3)',
                                      backgroundColor: 'rgba(16, 185, 129, 0.08)',
                                      color: 'var(--status-open-text, #065f46)',
                                      fontSize: '0.75rem',
                                      fontWeight: 700,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.28rem',
                                      cursor: 'pointer',
                                      whiteSpace: 'nowrap',
                                      flexShrink: 0,
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>Aktifkan</span>
                                  </button>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            )}

            {/* Pagination Bar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.85rem 0.25rem',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              flexWrap: 'wrap',
              gap: '0.75rem',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <div>
                  Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{products.length}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{productTotalRecords}</strong> total item
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Baris:</span>
                  <TabletCustomSelect
                    value={String(productPerPage)}
                    onChange={(val) => {
                      const n = Number(val);
                      setProductPerPage(n);
                      setProductPage(1);
                      fetchProducts(1, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, n);
                    }}
                    options={[
                      { value: '10', label: '10' },
                      { value: '25', label: '25' },
                      { value: '50', label: '50' }
                    ]}
                    placeholder="10"
                    variant="compact"
                    style={{ width: '70px', minWidth: '65px' }}
                    triggerStyle={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                    ariaLabel="Jumlah Baris per Halaman"
                  />
                </div>
                {loading && (
                  <Loader size={14} className="animate-spin" style={{ color: 'var(--primary)', opacity: 0.8 }} />
                )}
              </div>

              {productTotalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <button
                    type="button"
                    disabled={productPage === 1 || loading}
                    onClick={() => {
                      const prev = Math.max(productPage - 1, 1);
                      setProductPage(prev);
                      fetchProducts(prev, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, productPerPage);
                    }}
                    style={{
                      minHeight: '36px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: productPage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                      cursor: productPage === 1 || loading ? 'not-allowed' : 'pointer',
                      fontWeight: 700,
                      fontSize: '0.78rem'
                    }}
                    title="Halaman Sebelumnya"
                  >
                    &larr; Prev
                  </button>

                  {Array.from({ length: productTotalPages }).map((_, idx) => {
                    const pageNum = idx + 1;
                    if (
                      productTotalPages > 7 &&
                      pageNum !== 1 &&
                      pageNum !== productTotalPages &&
                      Math.abs(pageNum - productPage) > 2
                    ) {
                      if (pageNum === 2 && productPage > 4) {
                        return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                      }
                      if (pageNum === productTotalPages - 1 && productPage < productTotalPages - 3) {
                        return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                      }
                      return null;
                    }

                    const isActive = pageNum === productPage;
                    return (
                      <button
                        type="button"
                        key={pageNum}
                        disabled={loading}
                        onClick={() => {
                          setProductPage(pageNum);
                          fetchProducts(pageNum, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, productPerPage);
                        }}
                        style={{
                          minHeight: '36px',
                          minWidth: '36px',
                          padding: '0 0.5rem',
                          borderRadius: '0.5rem',
                          border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-card)',
                          color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)',
                          cursor: loading ? 'not-allowed' : 'pointer',
                          fontWeight: isActive ? 800 : 600,
                          fontSize: '0.78rem'
                        }}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={productPage === productTotalPages || loading}
                    onClick={() => {
                      const next = Math.min(productPage + 1, productTotalPages);
                      setProductPage(next);
                      fetchProducts(next, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, productPerPage);
                    }}
                    style={{
                      minHeight: '36px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: productPage === productTotalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                      cursor: productPage === productTotalPages || loading ? 'not-allowed' : 'pointer',
                      fontWeight: 700,
                      fontSize: '0.78rem'
                    }}
                    title="Halaman Berikutnya"
                  >
                    Next &rarr;
                  </button>
                </div>
              )}
            </div>

            {/* PRODUCT FORM MODAL (Step 1: Choose Type or Step 2: Edit/Create Form) */}
            {selectedProductId !== null && (
        <React.Suspense fallback={null}>
          <TabletProductCrudModal clearProductFieldError={clearProductFieldError} customClass={customClass} editingModerationMeta={editingModerationMeta} getCategoryOptionsForType={getCategoryOptionsForType} getDefaultCategoryForType={getDefaultCategoryForType} handleAddMasterOption={handleAddMasterOption} handleAddPhotoRow={handleAddPhotoRow} handleAddPurchaseLink={handleAddPurchaseLink} handleBackToTypeSelection={handleBackToTypeSelection} handleBatchPhotoUpload={handleBatchPhotoUpload} handleDeleteProduct={handleDeleteProduct} handleRemovePhotoRow={handleRemovePhotoRow} handleRemovePurchaseLink={handleRemovePurchaseLink} handleSaveProduct={handleSaveProduct} handleSelectProductType={handleSelectProductType} handleUpdateProductPhoto={handleUpdateProductPhoto} handleUpdatePurchaseLink={handleUpdatePurchaseLink} handleUploadPhotoAtIndex={handleUploadPhotoAtIndex} inlineStoreWaError={inlineStoreWaError} inlineStoreWaInputRef={inlineStoreWaInputRef} inlineStoreWaNumber={inlineStoreWaNumber} isBatchUploading={isBatchUploading} isFreePrice={isFreePrice} isSelectingProductType={isSelectingProductType} lastPaidPriceRef={lastPaidPriceRef} productFieldErrors={productFieldErrors} productForm={productForm} productImageFocus={productImageFocus} productPhotos={productPhotos} saving={saving} selectedProductId={selectedProductId} setCustomClass={setCustomClass} setInlineStoreWaError={setInlineStoreWaError} setInlineStoreWaNumber={setInlineStoreWaNumber} setIsFreePrice={setIsFreePrice} setIsSelectingProductType={setIsSelectingProductType} setProductForm={setProductForm} setProductImageFocus={setProductImageFocus} setSelectedProductId={setSelectedProductId} setShowCustomClassInput={setShowCustomClassInput} showCustomClassInput={showCustomClassInput} storeSettings={storeSettings} storeWAContacts={storeWAContacts} storefrontWA={storefrontWA} updateProductAttribute={updateProductAttribute} uploadingPhotoIndex={uploadingPhotoIndex} />
        </React.Suspense>
      )}

      {/* =========================================================================
          PRODUCT DETAIL PREVIEW MODAL (PUBLIC-LIKE PREVIEW CARD FOR TABLET)
          ========================================================================= */}
      {(Boolean(previewProduct) || Boolean(archiveConfirmModal)) && (
        <React.Suspense fallback={null}>
          <TabletProductPreviewModal adminDetailDragOffset={adminDetailDragOffset} adminDetailSwipedRef={adminDetailSwipedRef} adminDetailTouchStartRef={adminDetailTouchStartRef} archiveConfirmModal={archiveConfirmModal} handleCloseProductDetail={handleCloseProductDetail} handleConfirmArchiveToggle={handleConfirmArchiveToggle} handleDeleteProduct={handleDeleteProduct} handleSelectProduct={handleSelectProduct} isAdminDetailDragging={isAdminDetailDragging} openArchiveConfirmModal={openArchiveConfirmModal} previewImageIndex={previewImageIndex} previewProduct={previewProduct} products={products} quota={quota} setAdminDetailDragOffset={setAdminDetailDragOffset} setArchiveConfirmModal={setArchiveConfirmModal} setIsAdminDetailDragging={setIsAdminDetailDragging} setIsSubModalOpen={setIsSubModalOpen} setPreviewImageIndex={setPreviewImageIndex} setShowPreviewLightbox={setShowPreviewLightbox} showPreviewLightbox={showPreviewLightbox} storeSettings={storeSettings} storeSlug={storeSlug} storeWAContacts={storeWAContacts} storefrontWA={storefrontWA} />
        </React.Suspense>
      )}

      {/* DEDICATED PRODUCT IMAGE FULLSCREEN LIGHTBOX (Interactive Zoom & Pan) */}
      

      {/* ARCHIVE / ACTIVATE CONFIRMATION MODAL */}
      
    </div>
  )}

        {/* ===================================================================
            TAB 2: KATEGORI ETALASE (Category Taxonomy Manager - Desktop Parity)
            =================================================================== */}
        {activeTab === 'categories' && (
          <TabletMerchantCategoriesView key={storeSlug || 'none'} storeSlug={storeSlug} getCategoryOptionsForType={getCategoryOptionsForType} handleAddMasterOption={handleAddMasterOption} handleOpenDeleteMasterOption={handleOpenDeleteMasterOption} isNarrowScreen={isNarrowScreen} isNavExpanded={isNavExpanded} masterCategoryContextTab={masterCategoryContextTab} newCustomCategoryInput={newCustomCategoryInput} products={products} saving={saving} setMasterCategoryContextTab={setMasterCategoryContextTab} setNewCustomCategoryInput={setNewCustomCategoryInput} setRenameMasterModalData={setRenameMasterModalData} />
      )}

        {/* ===================================================================
            TAB 3: STATISTIK & TRAFIK BISNIS
            =================================================================== */}
        {/* ===================================================================
            TAB 3: STATISTIK & TRAFIK BISNIS
            =================================================================== */}
        {activeTab === 'analytics' && (
          <TabletAnalyticsView
            token={token}
            storeSlug={storeSlug}
            storeTitle={storeSettings.name}
            showToast={showToast}
            onLogout={onLogout}
            onUnauthorized={onUnauthorized}
            onViewProduct={(pId) => {
              setSelectedProductId(pId);
              setIsSelectingProductType(false);
              setActiveTab('items');
            }}
          />
        )}

        {FEATURE_MERCHANT_SPONSORED_ADS_ENABLED && activeTab === 'ads' && (
          <div style={{ flex: 1, minHeight: 0, height: '100%', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ padding: isNarrowScreen ? '1.15rem 1.15rem 3.5rem 1.15rem' : '2rem 2rem 3.5rem 2rem', maxWidth: '1040px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
              <MerchantAdsView
                device="tablet"
                compact={isNarrowScreen || isNavExpanded}
                isDark={isDarkAdmin}
                token={token}
                storeSlug={storeSlug}
                settings={storeSettings}
                onToast={(msg, type) => showToast(msg, type)}
              />
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 4: PAKET & KUOTA (Subscription)
            =================================================================== */}
        {activeTab === 'subscription' && (
          <TabletMerchantSubscriptionView activeSubView={tabletSubView} cancellingPendingOrderId={cancellingPendingOrderId} categories={categories} copiedTabletRefToast={copiedTabletRefToast} fetchQuota={fetchQuota} fetchSubscriptionOrders={fetchSubscriptionOrders} formatBytes={formatBytes} handleCancelPendingOrder={handleCancelPendingOrder} handleCloseTabletOrder={handleCloseTabletOrder} handleCloseTabletProof={handleCloseTabletProof} handleOpenTabletOrder={handleOpenTabletOrder} handleOpenTabletProof={handleOpenTabletProof} handleSyncOrder={handleSyncOrder} isNarrowScreen={isNarrowScreen} isNavExpanded={isNavExpanded} onSubViewChange={handleTabletSubViewChange} previewTabletProofImg={previewTabletProofImg} productTotalRecords={productTotalRecords} quota={quota} selectedTabletOrder={selectedTabletOrder} setActiveTab={setActiveTab} setCopiedTabletRefToast={setCopiedTabletRefToast} setIsSubModalOpen={setIsSubModalOpen} setTabletSyncFeedback={setTabletSyncFeedback} showToast={showToast} storeSettings={storeSettings} storeSlug={storeSlug} subscriptionOrders={subscriptionOrders} syncingOrderId={syncingOrderId} tabletPlatformSettings={tabletPlatformSettings} tabletSyncFeedback={tabletSyncFeedback} token={token} />
      )}

        {/* ===================================================================
            TAB 5: PENGATURAN KATALOG (Settings dengan Tema Dinamis & Parity Desktop)
            =================================================================== */}
        {activeTab === 'settings' && (
          <TabletStoreSettingsView
            key={String(storeSettings?.id || storeSlug || 'none')}
            storeSlug={storeSlug}
            token={token}
            quota={quota}
            isNavExpanded={isNavExpanded}
            onThemeChange={(newTheme, newThemeConfig) => {
              if (onThemeChange) onThemeChange(newTheme, newThemeConfig);
              setStoreSettings(prev => ({
                ...prev,
                store_theme: newTheme,
                ...(newThemeConfig !== undefined ? { theme_config: newThemeConfig } : {}),
              }));
            }}
            showToast={showToast}
            onOpenSubscriptionModal={plan => setIsSubModalOpen(plan ?? true)}
            onRefreshQuota={() => fetchQuota(true)}
            onViewPublicCatalog={onViewPublicCatalog}
            onUnauthorized={onUnauthorized}
            onSlugChanged={(newSlug) => {
              const cleanNew = (newSlug || '').trim().toLowerCase();
              const cleanOld = (storeSlug || '').trim().toLowerCase();
              if (cleanNew && cleanNew !== cleanOld) {
                recordRenamedSlugAlias(cleanOld, cleanNew);
                invalidateStoreProfileCache(cleanOld);
                invalidateStoreProfileCache(cleanNew);
                setStoreSettings(prev => ({ ...prev, slug: cleanNew }));
                const nextStores = userStoresRef.current.map(s =>
                  s.slug?.toLowerCase() === cleanOld ? { ...s, slug: cleanNew } : s
                );
                setUserStores(nextStores);
                try {
                  localStorage.setItem('catavor_stores', JSON.stringify(nextStores));
                  localStorage.setItem('catavor_active_slug', cleanNew);
                  sessionStorage.setItem('catavor_active_slug_selected', cleanNew);
                  const rawUser = localStorage.getItem('catavor_user');
                  if (rawUser) {
                    const parsedUser = JSON.parse(rawUser);
                    const updatedUser = { ...parsedUser, store_slug: cleanNew };
                    localStorage.setItem('catavor_user', JSON.stringify(updatedUser));
                    if (parsedUser?.id) {
                      localStorage.setItem(`catavor_active_slug_${parsedUser.id}`, cleanNew);
                    }
                  }
                  const currentPath = window.location.pathname;
                  const updatedPath = currentPath.replace(new RegExp(`^/${cleanOld}\\b`, 'i'), `/${cleanNew}`);
                  replaceUrlAfterModalClose(updatedPath && updatedPath !== currentPath ? `${updatedPath}${window.location.search}` : `/${cleanNew}/admin?tab=settings`);
                } catch {}
                if (onSlugChanged) {
                  onSlugChanged(cleanNew);
                  return;
                }
              }
              fetchStoreProfile(true);
            }}
            onTokenUpdate={onTokenUpdate}
            onStoreUpdated={(updated) => {
              const updatedSlug = (updated?.slug || '').trim().toLowerCase();
              const isSlugRename = Boolean(updatedSlug && updatedSlug !== (storeSlug || '').toLowerCase());
              setStoreSettings(prev => ({
                ...prev,
                ...(updatedSlug ? { slug: updatedSlug } : {}),
                ...(updated.store_logo_url || updated.logo_url ? { logo_url: updated.store_logo_url || updated.logo_url } : {}),
                ...(updated.name || updated.store_title ? { name: updated.name || updated.store_title } : {}),
                ...(updated.store_theme ? { store_theme: updated.store_theme } : {}),
                ...(updated.theme_config !== undefined ? { theme_config: updated.theme_config } : {}),
              }));
              if (!isSlugRename) {
                fetchStoreProfile(true);
                fetchUserStores(true);
              }
            }}
            handleUploadImage={handleUploadImage}
          />
        )}

        {/* ===================================================================
            TAB 6: AKUN & KEAMANAN (Profile, Password, Sessions, Danger Zone)
            =================================================================== */}
        {activeTab === 'profile' && (
          <TabletMerchantProfileView adminUser={adminUser} backupPasswordError={backupPasswordError} backupPasswordSuccess={backupPasswordSuccess} currentStoreObj={currentStoreObj} currentUser={currentUser} handleAccountDeleted={handleAccountDeleted} handleChangePassword={handleChangePassword} handleExportCatalog={handleExportCatalog} handleExportCatalogJSON={handleExportCatalogJSON} handleSendProfileBackupOTP={handleSendProfileBackupOTP} handleStoreDeleted={handleStoreDeleted} handleUpdateProfileName={handleUpdateProfileName} hasCustomPassword={hasCustomPassword} onLogout={onLogout} onTokenUpdate={onTokenUpdate} onUnauthorized={onUnauthorized} passwordFieldErrors={passwordFieldErrors} passwordForm={passwordForm} profileError={profileError} profileFieldErrors={profileFieldErrors} profileName={profileName} profileOtpCode={profileOtpCode} profileOtpCooldown={profileOtpCooldown} profileOtpError={profileOtpError} profileOtpLoading={profileOtpLoading} profileOtpSent={profileOtpSent} profileOtpSuccess={profileOtpSuccess} profilePasswordMode={profilePasswordMode} profileSubTab={profileSubTab} profileSuccess={profileSuccess} saving={saving} setBackupPasswordError={setBackupPasswordError} setBackupPasswordSuccess={setBackupPasswordSuccess} setPasswordFieldErrors={setPasswordFieldErrors} setPasswordForm={setPasswordForm} setProfileFieldErrors={setProfileFieldErrors} setProfileName={setProfileName} setProfileOtpCode={setProfileOtpCode} setProfileOtpError={setProfileOtpError} setProfileOtpSuccess={setProfileOtpSuccess} setProfilePasswordMode={setProfilePasswordMode} setProfileSubTab={setProfileSubTab} setShowBackupPasswordSection={setShowBackupPasswordSection} setShowConfirmPassword={setShowConfirmPassword} setShowNewPassword={setShowNewPassword} setShowOldPassword={setShowOldPassword} showBackupPasswordSection={showBackupPasswordSection} showConfirmPassword={showConfirmPassword} showNewPassword={showNewPassword} showOldPassword={showOldPassword} showToast={showToast} storeSlug={storeSlug} token={token} updatingProfileName={updatingProfileName} userStores={userStores} />
      )}

        {/* ===================================================================
            TAB 7: PUSAT NOTIFIKASI TOKO (Redesigned Single-Flow Full-Width Feed)
            =================================================================== */}
        {activeTab === 'notifications' && (
          <TabletMerchantNotificationsView fetchNotifications={fetchNotifications} handleMarkAllNotifsRead={handleMarkAllNotifsRead} handleMarkNotifRead={handleMarkNotifRead} handleNavigateSubTabFromNotif={handleNavigateSubTabFromNotif} handleNavigateTicketFromNotif={handleNavigateTicketFromNotif} handleNotifFilterChange={handleNotifFilterChange} handleOpenAppealFromNotif={handleOpenAppealFromNotif} handleOpenFixItemFromNotif={handleOpenFixItemFromNotif} handleTrackNotifClick={handleTrackNotifClick} notifBillingCount={notifBillingCount} notifDebouncedSearch={notifDebouncedSearch} notifFilter={notifFilter} notifFilteredTotal={notifFilteredTotal} notifLimit={notifLimit} notifLoading={notifLoading} notifPage={notifPage} notifReadCount={notifReadCount} notifSearchQuery={notifSearchQuery} notifSecurityCount={notifSecurityCount} notifSupportCount={notifSupportCount} notifSystemCount={notifSystemCount} notifTotal={notifTotal} notifUnreadCount={notifUnreadCount} notifications={notifications} selectedNotif={selectedNotif} setNotifSearchQuery={setNotifSearchQuery} setPendingNotifDelete={setPendingNotifDelete} setSelectedNotif={setSelectedNotif} storeSlug={storeSlug} totalNotifUnread={totalNotifUnread} />
      )}

        {/* ===================================================================
            TAB 8: PUSAT BANTUAN & TIKET CS (Master-Detail Split View)
            =================================================================== */}
        {activeTab === 'help' && (
          <ErrorBoundary sectionName="Pusat Bantuan & Tiket">
            <TabletHelpdeskView
              token={token}
              storeSlug={storeSlug}
              settings={storeSettings}
              currentUser={currentUser}
              userStores={userStores}
              showToast={showToast}
              onUpdateUnreadCount={setSupportUnreadCount}
              initialSelectedTicketId={helpInitialTicketId}
              initialCreateDraft={helpInitialDraft}
              onConsumeInitialTicket={() => {
                setHelpInitialTicketId(null);
                setHelpInitialDraft(null);
              }}
              externalSseManaged={true}
              isNavExpanded={isNavExpanded}
            />
          </ErrorBoundary>
        )}

        {/* ===================================================================
            TAB 9: KEBIJAKAN & KETENTUAN PLATFORM (TABLET NATIVE VIEW)
            =================================================================== */}
        {activeTab === 'policies' && (
          <div style={{
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            <ErrorBoundary sectionName="Kebijakan Platform">
              <TabletPoliciesView
                onOpenHelpdesk={() => setActiveTab('help')}
              />
            </ErrorBoundary>
          </div>
        )}

        {/* ===================================================================
            TAB 10: BAGIKAN KATALOG & QR CODE
            =================================================================== */}
        {activeTab === 'share' && (
          <TabletShareCatalogView
            storeSlug={storeSlug || ''}
            storeTitle={storeSettings.name}
            storeLogoUrl={storeSettings.logo_url}
            storeCoverUrl={(storeSettings as any).store_cover_url || storeSettings.banner_url}
            storeCoverPosition={(storeSettings as any).store_cover_position}
            storeSlogan={storeSettings.slogan}
            aboutDescription={(storeSettings as any).about_description}
            storeTheme={storeSettings.store_theme}
            themeConfig={(storeSettings as any).theme_config}
            plan={(quota as any)?.plan?.code || storeSettings.plan}
            whatsappNumber={storeSettings.whatsapp_number}
            customDomain={storeSettings.custom_domain || quota?.custom_domain}
            customDomainStatus={storeSettings.custom_domain_status !== 'none' ? storeSettings.custom_domain_status : quota?.custom_domain_status}
            onToast={showToast}
          />
        )}
      </main>

      {/* Product Filter Side Sheet (Tablet Native Standard) */}
      {isProductFilterOpen && (
        <React.Suspense fallback={null}>
          <TabletProductFilterSheet
        isOpen={isProductFilterOpen}
        onClose={() => setIsProductFilterOpen(false)}
        status={productStatusFilter}
        sort={productSortFilter}
        productType={productTypeFilter}
        categoryId={productCategoryFilter}
        stockStatus={productStockFilter === 'low' || productStockFilter === 'out' ? 'all' : (productStockFilter as 'all' | 'in_stock' | 'out_of_stock')}
        categories={categories}
        catalogMetrics={catalogMetrics || undefined}
        isHybridStore={isHybridStore}
        availableProductTypes={availableCatalogTypes}
        onApply={handleApplyProductFilters}
        onReset={handleResetAllFilters}
      />
        </React.Suspense>
      )}

      {/* ===================================================================
          RENAME MASTER CATEGORY MODAL (Tablet Native Standard)
          =================================================================== */}
      {(Boolean(renameMasterModalData) || Boolean(deleteMasterModalData) || Boolean(isSubModalOpen) || Boolean(showStoreChooserModal) || showCreateStoreModal || showExportModal || Boolean(mfaStepUpAction) || Boolean(confirmDeleteProduct) || Boolean(gatewayActivationSuccess) || Boolean(gatewayOrderTerminal)) && (
        <React.Suspense fallback={null}>
          <TabletMerchantOverlayModals adminDataTheme={adminDataTheme} bannedStores={bannedStores} canCreateStore={canCreateStore} confirmDeleteProduct={confirmDeleteProduct} createStoreError={createStoreError} createStoreFieldErrors={createStoreFieldErrors} createStoreForm={createStoreForm} createStoreLoading={createStoreLoading} createStoreSlugChecking={createStoreSlugChecking} createStoreSlugStatus={createStoreSlugStatus} currentUser={currentUser} deleteMasterModalData={deleteMasterModalData} executeDeleteProduct={executeDeleteProduct} fetchQuota={fetchQuota} fetchSubscriptionOrders={fetchSubscriptionOrders} gatewayActivationSuccess={gatewayActivationSuccess} gatewayOrderTerminal={gatewayOrderTerminal} handleCloseCreateStoreModal={handleCloseCreateStoreModal} handleCloseStoreChooserModal={handleCloseStoreChooserModal} handleConfirmDeleteMasterOption={handleConfirmDeleteMasterOption} handleCreateStoreSubmit={handleCreateStoreSubmit} handleExportCatalog={handleExportCatalog} handleOpenCreateStoreFromChooser={handleOpenCreateStoreFromChooser} handleRenameMasterOption={handleRenameMasterOption} handleSwitchStore={handleSwitchStore} isDeletingProduct={isDeletingProduct} isExportingCatalog={isExportingCatalog} isFirstTimeLogin={isFirstTimeLogin} isSubModalOpen={isSubModalOpen} isUserStoresLoading={isUserStoresLoading} mfaStepUpAction={mfaStepUpAction} onLogout={onLogout} onUnauthorized={onUnauthorized} quota={quota} renameMasterModalData={renameMasterModalData} saving={saving} setActiveTab={setActiveTab} setConfirmDeleteProduct={setConfirmDeleteProduct} setCreateStoreError={setCreateStoreError} setCreateStoreFieldErrors={setCreateStoreFieldErrors} setCreateStoreForm={setCreateStoreForm} setDeleteMasterModalData={setDeleteMasterModalData} setGatewayActivationSuccess={setGatewayActivationSuccess} setGatewayOrderTerminal={setGatewayOrderTerminal} setIsSubModalOpen={setIsSubModalOpen} setMfaStepUpAction={setMfaStepUpAction} setRenameMasterModalData={setRenameMasterModalData} setShowCreateStoreModal={setShowCreateStoreModal} setShowExportModal={setShowExportModal} setShowStoreChooserModal={setShowStoreChooserModal} showCreateStoreModal={showCreateStoreModal} showExportModal={showExportModal} showStoreChooserModal={showStoreChooserModal} showToast={showToast} storeChooserComplianceAlert={storeChooserComplianceAlert} storeSettings={storeSettings} storeSlug={storeSlug} switchingSlug={switchingSlug} token={token} userStores={userStores} />
        </React.Suspense>
      )}

      {/* ===================================================================
          DELETE & REASSIGN MASTER CATEGORY MODAL (Tablet Native Standard)
          =================================================================== */}
      

      {/* ==========================================================
          TABLET SUBSCRIPTION & UPGRADE MODAL (GLOBAL MOUNT)
          ========================================================== */}
      

      {/* ==========================================================
          STORE CHOOSER & SWITCHER MODAL (TABLET NATIVE)
          ========================================================== */}
      

      

      {/* ==========================================================
          CATALOG DATA EXPORT MODAL (TABLET NATIVE)
          ========================================================== */}
      
      
      
      
      
      <SharedNotificationDeleteDialog
        action={pendingNotifDelete}
        touchFriendly
        onCancel={() => setPendingNotifDelete(null)}
        onConfirm={(act) => {
          setPendingNotifDelete(null);
          if (act.kind === 'single') {
            handleDismissNotif(act.id);
          } else {
            handleClearReadNotifications();
          }
        }}
      />
    </div>
  );
};
