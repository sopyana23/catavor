import { parseModerationCase, loadSavedRegistrationState, getThemeGateStyles, getTicketCategoryMeta, getTicketPriorityMeta, getTicketStatusBadge, getMobileTrafficAttribution } from './utils/mobileAppHelpers'
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'

import { Eye, LayoutDashboard } from 'lucide-react'
import './App.css'

import { SharedBackToTopButton } from '../../shared/navigation/SharedBackToTopButton'
import { hasRegistrationCheckoutDraft, resolvePortalTabPath } from '../../shared/navigation/portalTabRoute'

import { fetchPublicAulaaMethods, pickFallbackAulaaChannel, resolveAvailableAulaaCategories, resolveAvailableManualMethods, describeActiveManualChannels, describeAulaaChannelLabel, resolveEnabledPaymentFamilies, type ActiveCheckoutFamily, type AulaaGatewayReadinessStatus, type AulaaMethodOption, type ManualMethodId } from '../../shared/finance/checkoutPaymentUtils'
import type { GatewayActivationSuccessData, GatewayDisruptionState, GatewayFlowPhase, GatewayOrderTerminalData } from '../../shared/finance/GatewayCheckoutExperience'

import { formatCouponPlanMismatchNotice, isCouponCompatibleWithPlan, type CouponPlanOption } from '../../shared/finance/couponPlanScope'

import { getCatalogReportReasons } from '../../shared/reporting/reportReasons'
export { getCatalogReportReasons }
import { formatCatalogPrice } from '../../shared/catalog/itemFormValidation'

import type { FieldErrors } from '../../shared/validation/commonFormValidation'

import { resolveForgotPasswordEntryRoute } from '../../shared/auth/forgotPassword'

import { buildPublicStorePath, getCustomDomainMeta, getPublicStorePathPrefix, parsePublicStoreSubroute } from '../../shared/custom-domain/hostContext'
import { usePlatformBranding, resolveBrandingAssetSrc, seedPlatformBrandingCache, syncDocumentBranding } from '../../shared/branding/platformBranding'
import { revokeAttachmentBlobUrls, revokePendingBlobUrl, revokeRemovedAttachmentBlobUrls, type StagedImageSelection } from '../../shared/upload/deferredImageUpload'

import { resolveProofImageUrl, type StoreQuotaData, type SubscriptionPlanData } from './components/MobileQuotaWidget'
import type { DetailedAnalyticsData } from './components/AnalyticsPage'

import { SwipeableToast } from './components/SwipeableToast'
import type { DocumentPreviewData } from './components/DocumentPreviewModal'

import { FormattedText, ExternalLinkWarningModal } from './components/FormattedText'
import type { RichTextareaProps } from './components/LazyRichTextarea'
export { FormattedText }
export type { RichTextareaProps }

import { checkUrlSecurity } from './utils/urlSecurity'
import { isSuperAdmin, isPlatformAdmin } from './utils/rbac'
import { initGoogleAnalytics, trackPageView } from './utils/googleAnalytics'
import { syncGoogleAdSenseHead } from './utils/googleAdSense'
import { CookieConsentBanner } from '../../shared/monetization/CookieConsentBanner'

import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../shared/monetization/featureFlags'

import type { MFAChallengeFactor } from './components/MFAChallengeView'

import apiClient, { API_BASE, onApiUnauthorized, onApiStoreBanned, notifyUnauthorized } from './utils/apiClient'
import { smartBack, useModalBackHandler, hasActiveModalOverlay } from './utils/navigation'
import { shouldDeferCatalogPopstateToModal } from '../../shared/navigation/itemDetailHistory'
import { deriveCatalogFacets, resolveRecommendationsList, type CatalogMetricsFacetsPayload } from '../../shared/catalog/catalogMetricsFacets'
import { ErrorBoundary } from './components/ErrorBoundary'

import { generateSupportIdempotencyKey } from '../../shared/support/SharedHelpKnowledgeBase'

import { resolvePlatformIdentity, type PlatformFaqItem } from '../../shared/platform/companyProfile'

import { DEFAULT_TIMEZONE } from '../../shared/timezone/timezoneHelpers'
import { FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS, FOCUS_QUOTA_SYNC_COOLDOWN_MS, doesQuotaEventMatchActiveSlug, mergeQuotaIntoStoreList, shouldTriggerQuotaRefreshOnFocus, syncQuotaToLocalStorageCaches } from '../../shared/subscription/quotaSync'

import { clearStoredRegistrationToken, getStoredRegistrationToken, setStoredRegistrationToken } from '../../shared/auth/registrationOtp'

import { MobilePoliciesView, type PolicyKey } from './components/MobilePoliciesView'
import { normalizeNotification } from './utils/notificationHelpers'

import type { PendingNotificationDeleteAction } from '../../shared/broadcast/notificationDeleteConfirm'
import { getSavedUserSlug, saveUserActiveSlug, clearUserActiveSlug, broadcastAuthEvent, subscribeAuthSync, resolveAuthenticatedRedirect, hasValidSessionToken, appendViewParam, clearRegistrationDrafts, trySilentCookieRefresh } from './utils/authSync'
import { clearClientAuthStorage } from '../../shared/auth/authSessionCleanup'
import { persistSafeRegistrationDraft, purgeOAuthBroadcastStorage, validateStrictOAuthState } from '../../shared/auth/ephemeralRegistrationCredentials'
import { COOKIE_SESSION_MARKER, clearClientSessionMarker, getClientSessionEpoch, getClientSessionMarker, hasClientSessionMarker, markClientSessionActive } from '../../shared/auth/cookieSession'
import { subscribeSharedNotificationStream } from '../../shared/realtime/sharedNotificationStream'
import { createInitialTypeDrafts, restoreTypeDraft, type MultiTypeDraftBuffer } from './utils/catalogDraftBuffer'

import { type UserStoreSummary, isCatalogChooserRoute, isReservedStoreSlug, isPlatformAdminPathname, getStoreSlug, resolveActiveStoreSlug, checkIsStoreSuspended, getSuspensionCaseId, getFastStoreLogo, cacheLogoAsBase64, isTokenExpired, type ShopSettings, type TicketAttachment, type SupportTicket, INITIAL_TICKETS, type ItemCategoryType, CULINARY_SMART_PRESETS, DEFAULT_MASTER_CATEGORIES, getItemTypeFormConfig, getAvailabilityStatusOptions, getInitialCrudForm, type Fauna, parseWAContacts, getStorefrontDefaultWA } from './utils/mobileAppConstants'

import { MobileSplashGate } from './components/mobile/MobileSplashGate'

const PlatformRolePortal = React.lazy(() => import('./components/PlatformRolePortal').then((m) => ({ default: m.PlatformRolePortal })))
const MobilePlatformLoginGate = React.lazy(() => import('./components/mobile/MobilePlatformLoginGate').then((m) => ({ default: m.MobilePlatformLoginGate })))
const MobilePublicPortalShell = React.lazy(() => import('./components/mobile/MobilePublicPortalShell').then((m) => ({ default: m.MobilePublicPortalShell })))
const MobileProductDetailView = React.lazy(() => import('./components/mobile/MobileProductDetailView').then((m) => ({ default: m.MobileProductDetailView })))
const MobileProductCrudSheet = React.lazy(() => import('./components/mobile/MobileProductCrudSheet').then((m) => ({ default: m.MobileProductCrudSheet })))
const MobileProductTypeSelectorView = React.lazy(() => import('./components/mobile/MobileProductTypeSelectorView').then((m) => ({ default: m.MobileProductTypeSelectorView })))
const MobileStorefrontAppShell = React.lazy(() => import('./components/mobile/MobileStorefrontAppShell').then((m) => ({ default: m.MobileStorefrontAppShell })))
const MobileOverlaySheets = React.lazy(() => import('./components/mobile/MobileOverlaySheets').then((m) => ({ default: m.MobileOverlaySheets })))
const SharedRegistrationOtpModal = React.lazy(() => import('../../shared/auth/SharedRegistrationOtpModal').then((m) => ({ default: m.SharedRegistrationOtpModal })))
const SharedForgotPasswordModal = React.lazy(() => import('../../shared/auth/SharedForgotPasswordModal').then((m) => ({ default: m.SharedForgotPasswordModal })))

// Preload initial route chunk in parallel with app boot to eliminate Suspense waterfall on first paint
if (typeof window !== 'undefined') {
  const bootPath = window.location.pathname.toLowerCase();
  const bootSlug = getStoreSlug();
  const isBootPlatformAdmin = !isCatalogChooserRoute(bootPath) && (
    bootPath === '/admin' || bootPath.startsWith('/admin/') ||
    bootPath === '/platform' || bootPath.startsWith('/platform/') ||
    bootPath === '/ops' || bootPath.startsWith('/ops/')
  );
  if (isBootPlatformAdmin) {
    void import('./components/PlatformRolePortal');
    void import('./components/mobile/MobilePlatformLoginGate');
  } else if (!bootSlug) {
    void import('./components/mobile/MobilePublicPortalShell');
    if (bootPath.includes('/checkout')) {
      void import('./components/mobile/MobileCheckoutView');
    } else if (bootPath.includes('/register')) {
      void import('./components/mobile/MobileRegisterWizardView');
    } else {
      void import('./components/mobile/MobileLandingHomeView');
    }
  } else if (bootPath.includes('/admin')) {
    void import('./components/mobile/MobileStorefrontAppShell');
    void import('./components/mobile/MobileMerchantAdminShell');
  } else {
    void import('./components/mobile/MobileStorefrontAppShell');
    void import('./components/mobile/MobileStorefrontCatalogView');
  }
}

function App() {
  const actionCtxRef = useRef<Record<string, any>>({});

  const isReservedStoreSlug = (slug: string): boolean => {
    if (!slug) return true;
    const clean = slug.toLowerCase().trim();
    const reserved = [
      'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
      'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy',
      'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan',
      'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
      'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
      'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan',
      'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan',
      'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'superadmin', 'compliance', 'finance', 'billing', 'official',
      'catalogs', 'select-catalog', 'stores', 'u'
    ];
    if (reserved.includes(clean)) return true;

    return false;
  };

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
    } catch { }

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
    return null;
  });

  // Persistent Onboarding Registration State across Page Refreshes (Mobile) & Industry Standard Clean URLs
  

  const initialRegState = loadSavedRegistrationState();

  const [portalTab, setPortalTab] = useState<'home' | 'login' | 'register' | 'checkout' | 'terms' | 'privacy' | 'acceptable_use' | 'prohibited' | 'subscription' | 'transactions' | 'moderation' | 'help' | 'about' | 'contact'>(initialRegState.tab as any);
  const [registerPlan, setRegisterPlan] = useState<'free' | 'pro_starter' | 'pro_business'>(
    (initialRegState.plan as any) === 'pro' ? 'pro_starter' : (initialRegState.plan as any) || 'free'
  );
  const [registerBillingCycle, setRegisterBillingCycle] = useState<'monthly' | 'annual'>(initialRegState.billing || 'monthly');
  const [registerStep, setRegisterStep] = useState<1 | 2 | 3>(initialRegState.step);
  const [paymentMethod, setPaymentMethod] = useState<ManualMethodId>(initialRegState.paymentMethod || 'bank');
  const [mobileAulaaChannel, setMobileAulaaChannel] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem('catavor_aulaa_channel');
      if (saved) return saved === 'cc' ? 'credit_card' : saved;
    } catch {}
    return 'qris';
  });
  const [liveAulaaMethods, setLiveAulaaMethods] = useState<AulaaMethodOption[] | null>(null);
  const [aulaaGatewayReady, setAulaaGatewayReady] = useState<boolean | undefined>(undefined);
  const [aulaaGatewayStatus, setAulaaGatewayStatus] = useState<AulaaGatewayReadinessStatus>('loading');
  const [selectedPaymentFamily, setSelectedPaymentFamily] = useState<ActiveCheckoutFamily>('gateway_aulaa');
  const mobilePickedFamilyRef = useRef(false);
  const [mobileGatewayPhase, setMobileGatewayPhase] = useState<GatewayFlowPhase>('idle');
  const [mobileGatewayRedirectUrl, setMobileGatewayRedirectUrl] = useState<string | null>(null);
  const [mobileGatewayDisruption, setMobileGatewayDisruption] = useState<GatewayDisruptionState | null>(null);
  const [gatewayActivationSuccess, setGatewayActivationSuccess] = useState<GatewayActivationSuccessData | null>(null);
  const [gatewayOrderTerminal, setGatewayOrderTerminal] = useState<GatewayOrderTerminalData | null>(null);
  useModalBackHandler({
    isOpen: Boolean(gatewayActivationSuccess),
    onClose: () => setGatewayActivationSuccess(null),
    modalId: 'mobile-gateway-activation-success-sheet'
  });
  useModalBackHandler({
    isOpen: Boolean(gatewayOrderTerminal),
    onClose: () => setGatewayOrderTerminal(null),
    modalId: 'mobile-gateway-order-terminal-sheet'
  });

  const handleSelectMobilePaymentFamily = (next: ActiveCheckoutFamily) => {
    mobilePickedFamilyRef.current = true;
    setSelectedPaymentFamily(next);
    setMobileGatewayDisruption(null);
    setMobileGatewayPhase('idle');
    setRegisterError(null);
  };
  const [paymentProofPreview, setPaymentProofPreview] = useState<string | null>(null);
  const [paymentProofNote, setPaymentProofNote] = useState<string>('');
  const [showPaymentSuccessModal, setShowPaymentSuccessModal] = useState<boolean>(false);
  const [externalUrlWarning, setExternalUrlWarning] = useState<string | null>(null);

  const resolveSafeRekberHref = (rawUrl?: string): string => {
    const sec = checkUrlSecurity(rawUrl || 'https://rekbersyariah.com');
    return sec.isSafe && sec.sanitizedUrl !== '#' ? sec.sanitizedUrl : 'https://rekbersyariah.com';
  };

  const getAnonymousSessionId = (): string => {
    if (typeof window === 'undefined') return '';
    try {
      let sid = sessionStorage.getItem('catavor_sid');
      if (!sid) {
        sid = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : Math.random().toString(36).substring(2) + Date.now().toString(36);
        sessionStorage.setItem('catavor_sid', sid);
      }
      return sid;
    } catch {
      return '';
    }
  };

  const handleSafeExternalRedirect = (rawUrl?: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!rawUrl) return;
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

  const [notifications, setNotifications] = useState<Array<{
    id: number | string;
    title: string;
    category?: string;
    message: string;
    detail_content?: string;
    detailContent?: string;
    type: 'order' | 'comment' | 'system' | 'stock' | 'info' | 'success' | 'warning' | 'ticket';
    timestamp?: string;
    time?: string;
    read: boolean;
    action_enabled?: boolean;
    action_type?: 'detail' | 'navigate' | 'none' | 'external_link' | string;
    actionType?: 'detail' | 'navigate' | 'none' | 'external_link' | string;
    link_sub_tab?: string;
    linkSubTab?: string;
    link_mobile_settings_tab?: string;
    linkMobileSettingsTab?: string;
    link_settings_sub_tab?: string;
    linkSettingsSubTab?: string;
    action_label?: string;
    actionLabel?: string;
    action_url?: string;
    actionUrl?: string;
    [key: string]: any;
  }>>([]);
  const [selectedNotification, setSelectedNotification] = useState<{
    id: number | string;
    title: string;
    category?: string;
    message: string;
    detail_content?: string;
    detailContent?: string;
    type: 'order' | 'comment' | 'system' | 'stock' | 'info' | 'success' | 'warning' | 'ticket';
    timestamp?: string;
    time?: string;
    read: boolean;
    action_enabled?: boolean;
    action_type?: 'detail' | 'navigate' | 'none' | 'external_link' | string;
    actionType?: 'detail' | 'navigate' | 'none' | 'external_link' | string;
    link_sub_tab?: string;
    linkSubTab?: string;
    link_mobile_settings_tab?: string;
    linkMobileSettingsTab?: string;
    link_settings_sub_tab?: string;
    linkSettingsSubTab?: string;
    action_label?: string;
    actionLabel?: string;
    action_url?: string;
    actionUrl?: string;
    [key: string]: any;
  } | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const urlId = urlParams.get('id');
        const path = window.location.pathname.toLowerCase();
        if (urlId || path.includes('/admin/notifications')) {
          const savedId = sessionStorage.getItem('catavor_active_notification_id');
          const savedData = sessionStorage.getItem('catavor_active_notification_data');
          if (savedData && (!urlId || savedId === urlId)) {
            return JSON.parse(savedData);
          }
        }
      }
    } catch { }
    return null;
  });

  // Notifications Pagination & Infinite Scroll State (Mobile)
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [notifPage, setNotifPage] = useState<number>(1);
  const [notifHasMore, setNotifHasMore] = useState<boolean>(true);
  const [notifLoadingMore, setNotifLoadingMore] = useState<boolean>(false);
  const [notifInitialLoading, setNotifInitialLoading] = useState<boolean>(false);
  const [notifTotal, setNotifTotal] = useState<number>(0);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [notifSecurityCountState, setNotifSecurityCountState] = useState<number>(0);
  const [notifSystemCountState, setNotifSystemCountState] = useState<number>(0);
  const [notifSearchQuery, setNotifSearchQuery] = useState<string>('');
  const [notifDebouncedSearch, setNotifDebouncedSearch] = useState<string>('');
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<'all' | 'unread' | 'read' | 'security' | 'system'>('all');
  const notifSentinelRef = useRef<HTMLDivElement | null>(null);
  const notifSearchInitialMount = useRef<boolean>(true);

  // Debounce search query (300ms) for server-side search (Mobile)
  useEffect(() => {
    const timer = setTimeout(() => {
      setNotifDebouncedSearch(notifSearchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [notifSearchQuery]);

  // Realtime Notifications Synchronizer & API Handlers (Mobile)
  const fetchNotificationsFromBackend = useCallback(async (
    pageToFetch: number = 1,
    append: boolean = false,
    categoryToUse: 'all' | 'unread' | 'read' | 'security' | 'system' = notifCategoryFilter,
    searchToUse: string = notifDebouncedSearch
  ) => {
    try {
      const token = getClientSessionMarker();
      if (!token) {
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

      const res = await fetch(`/api/notifications?page=${pageToFetch}&limit=15&filter=${filterParam}&category=${categoryParam}${searchParam ? `&q=${searchParam}` : ''}${slug ? `&slug=${encodeURIComponent(slug)}` : ''}`, {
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

  const handleNotifFilterChange = useCallback((newFilter: 'all' | 'unread' | 'read' | 'security' | 'system') => {
    if (newFilter === 'all' || newFilter === 'unread' || newFilter === 'read') {
      setNotifFilter(newFilter);
      setNotifCategoryFilter(newFilter);
    } else {
      setNotifFilter('all');
      setNotifCategoryFilter(newFilter);
    }
    setNotifPage(1);
    fetchNotificationsFromBackend(1, false, newFilter, notifDebouncedSearch);
  }, [fetchNotificationsFromBackend, notifDebouncedSearch]);

  // Sync debounced search to backend (Mobile)
  useEffect(() => {
    if (notifSearchInitialMount.current) {
      notifSearchInitialMount.current = false;
      return;
    }
    setNotifPage(1);
    fetchNotificationsFromBackend(1, false, notifCategoryFilter, notifDebouncedSearch);
  }, [notifDebouncedSearch]);

  const handleMarkAsRead = useCallback(async (notifId: string | number) => {
    let prevListSnapshot: any[] = [];
    let wasUnread = false;
    setNotifications(prev => {
      prevListSnapshot = prev;
      wasUnread = Boolean(prev.find(n => n.id === notifId && !n.read));
      return prev.map(n => n.id === notifId ? { ...n, read: true } : n);
    });
    if (wasUnread) {
      setNotifUnreadCount(prev => Math.max(0, prev - 1));
    }
    try {
      const token = getClientSessionMarker();
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      setNotifications(prevListSnapshot);
      if (wasUnread) setNotifUnreadCount(prev => prev + 1);
      showToast('Gagal menandai notifikasi dibaca', 'error');
      console.warn('Failed to mark read on server:', err);
    }
  }, [storeSlug]);

  const handleTrackNotifClick = useCallback(async (notifId: string | number) => {
    try {
      const token = getClientSessionMarker();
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

  const handleDismissNotification = useCallback(async (notifId: string | number) => {
    const targetId = String(notifId);
    let prevSnapshot: any[] = [];
    let removedItem: any = null;
    setNotifications(prev => {
      prevSnapshot = prev;
      removedItem = prev.find(n => String(n.id) === targetId);
      if (removedItem) {
        if (!removedItem.read) setNotifUnreadCount(c => Math.max(0, c - 1));
        setNotifTotal(c => Math.max(0, c - 1));
      }
      return prev.filter(n => String(n.id) !== targetId);
    });
    setSelectedNotification(prev => (prev && String(prev.id) === targetId ? null : prev));
    try {
      const token = getClientSessionMarker();
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/dismiss`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Notifikasi diabaikan');
    } catch (err) {
      setNotifications(prevSnapshot);
      if (removedItem) {
        if (!removedItem.read) setNotifUnreadCount(c => c + 1);
        setNotifTotal(c => c + 1);
      }
      showToast('Gagal mengabaikan notifikasi', 'error');
      console.warn('Failed to dismiss notification on server:', err);
    }
  }, [storeSlug]);

  const handleMarkAllAsRead = useCallback(async () => {
    let prevSnapshot: any[] = [];
    const prevUnread = notifUnreadCount;
    setNotifications(prev => {
      prevSnapshot = prev;
      return prev.map(n => ({ ...n, read: true }));
    });
    setNotifUnreadCount(0);
    try {
      const token = getClientSessionMarker();
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch('/api/notifications/read-all', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Semua notifikasi telah ditandai dibaca!');
    } catch (err) {
      setNotifications(prevSnapshot);
      setNotifUnreadCount(prevUnread);
      showToast('Gagal menandai semua notifikasi', 'error');
      console.warn('Failed to mark all read on server:', err);
    }
  }, [storeSlug, notifUnreadCount]);

  const handleClearReadNotifications = useCallback(async () => {
    let prevSnapshot: any[] = [];
    setNotifications(prev => {
      prevSnapshot = prev;
      return prev.filter(n => !n.read);
    });
    try {
      const token = getClientSessionMarker();
      const slug = storeSlug || getStoreSlug() || '';
      const res = await fetch('/api/notifications/clear-read', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Riwayat notifikasi terbaca telah dibersihkan!');
      fetchNotificationsFromBackend(1, false);
    } catch (err) {
      setNotifications(prevSnapshot);
      showToast('Gagal membersihkan riwayat notifikasi terbaca', 'error');
      console.warn('Failed to clear read notifications on server:', err);
    }
  }, [storeSlug, fetchNotificationsFromBackend]);

  const [pendingNotifDelete, setPendingNotifDelete] = useState<PendingNotificationDeleteAction | null>(null);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityTotal, setActivityTotal] = useState<number>(0);
  const [activityPage, setActivityPage] = useState<number>(1);
  const [activityHasMore, setActivityHasMore] = useState<boolean>(true);
  const [activityLoading, setActivityLoading] = useState<boolean>(false);
  const [activityCategory, setActivityCategory] = useState<string>('all');
  const [activitySearch, setActivitySearch] = useState<string>('');
  const [activitySearchInput, setActivitySearchInput] = useState<string>('');
  const [activitySelectedLog, setActivitySelectedLog] = useState<any | null>(null);
  const [isExportingActivity, setIsExportingActivity] = useState<boolean>(false);
  const activitySentinelRef = useRef<HTMLDivElement | null>(null);
  const activitySearchTimerRef = useRef<number | null>(null);
  const activityRequestSeqRef = useRef<number>(0);

  useModalBackHandler({
    isOpen: Boolean(activitySelectedLog),
    onClose: () => setActivitySelectedLog(null),
    modalId: 'mobile-merchant-audit-diff-sheet',
  });

  const fetchActivityLogs = useCallback(async (pageToFetch: number = 1, append: boolean = false, category: string = activityCategory, search: string = activitySearch) => {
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
        limit: '15',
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
  }, [storeSlug, activityCategory, activitySearch]);

  const mobileActiveTicketRef = useRef<string | number | null>(null);
  const mobileFetchTicketDetailsRef = useRef<((id: string | number) => void) | null>(null);
  const mobileFetchSupportTicketsRef = useRef<((silent?: boolean) => void) | null>(null);
  const mobileFetchTicketsPingRef = useRef<(() => void) | null>(null);
  const mobileIsFetchingTicketsRef = useRef<boolean>(false);
  const mobileLastTicketsFetchTimeRef = useRef<number>(0);
  const mobileIsFetchingTicketDetailsRef = useRef<boolean>(false);
  const mobileCheckAuthResponseRef = useRef<((res: Response, data?: any) => boolean) | null>(null);
  const mobileHandleStoreBannedEvictionRef = useRef<((bannedSlug?: string, customMessage?: string) => void) | null>(null);
  // checkTokenValidity dideklarasikan setelah effect resync, jadi aksesnya via ref
  const mobileCheckTokenValidityRef = useRef<((force?: boolean) => void) | null>(null);
  const mobileFetchMyQuotaRef = useRef<((force?: boolean, overrideSlug?: string) => void) | null>(null);
  const mobileApplyQuotaSnapshotRef = useRef<((quotaData: any) => void) | null>(null);
  const mobileVerifiedTokenRef = useRef<string | null>(null);
  const mobileLastTokenCheckTimeRef = useRef<number>(0);
  const mobileLastQuotaFetchTimeRef = useRef<number>(0);
  const mobileLastTicketsPingTimeRef = useRef<number>(0);
  const mobileLastLoadedSlugRef = useRef<string | null>(null);
  const mobileLastLoadedTimeRef = useRef<number>(0);
  const portalTabRef = useRef(portalTab);
  portalTabRef.current = portalTab;
  const storeSlugRef = useRef(storeSlug);
  storeSlugRef.current = storeSlug;
  const mobileLastStoresFetchTimeRef = useRef<number>(0);
  const mobileTicketReplyDebounceRef = useRef<any>(null);
  const mobileRecentNotifEventsRef = useRef<Set<string>>(new Set());
  const mobileLastStoreStatusToastTimeRef = useRef<number>(0);
  const [sseAuthEpoch, setSseAuthEpoch] = useState<number>(0);
  const sseAuthInitRef = useRef<boolean>(false);

  // Hook for initial load and SSE real-time stream subscription (Mobile)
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
    if (!token) return;

    fetchNotificationsFromBackend(1, false);

    const slug = storeSlug || getStoreSlug() || '';
    if (!token) return;

    let unsubscribeStream: () => void = () => {};
    unsubscribeStream = subscribeSharedNotificationStream({
      slug,
      onMessage: (_raw, payload) => {
        try {
            if (payload && payload.event === 'session_revoked') {
              unsubscribeStream();
              notifyUnauthorized('Sesi Anda telah dicabut dari perangkat lain.');
              return;
            }
            const currentSlug = (storeSlug || resolveActiveStoreSlug() || '').toLowerCase();

            if (payload && (payload.event === 'ticket_reply_from_staff' || payload.event === 'ticket_reply_from_user')) {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              // If the reply belongs to another store, do NOT alert or increment unread badge on this store's screen
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }

              const incomingTicketId = payload.ticket?.ticket_id || payload.ticket?.id;
              const isViewingThisTicket = mobileActiveTicketRef.current && (
                String(mobileActiveTicketRef.current) === String(incomingTicketId)
              );

              // Alert user only if not actively viewing this exact ticket thread
              if (!isViewingThisTicket) {
                if (typeof playSupportChime === 'function') {
                  playSupportChime();
                }
                showToast('1 pesan masuk', 'info');
              }

              // Event-Driven Instant Reactivity: Debounce refresh to eliminate request storms across multi-event streams
              if (mobileTicketReplyDebounceRef.current) {
                clearTimeout(mobileTicketReplyDebounceRef.current);
              }
              mobileTicketReplyDebounceRef.current = setTimeout(() => {
                if (mobileActiveTicketRef.current && mobileFetchTicketDetailsRef.current) {
                  mobileFetchTicketDetailsRef.current(mobileActiveTicketRef.current);
                }
                if (mobileFetchSupportTicketsRef.current) {
                  mobileFetchSupportTicketsRef.current(true);
                }
                if (mobileFetchTicketsPingRef.current) {
                  mobileFetchTicketsPingRef.current();
                }
              }, 350);
            } else if (payload && payload.event === 'ticket_status_updated') {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              showToast('Status tiket bantuan telah diperbarui', 'info');
              if (mobileActiveTicketRef.current && mobileFetchTicketDetailsRef.current) {
                mobileFetchTicketDetailsRef.current(mobileActiveTicketRef.current);
              }
              if (mobileFetchSupportTicketsRef.current) {
                mobileFetchSupportTicketsRef.current(true);
              }
              if (mobileFetchTicketsPingRef.current) {
                mobileFetchTicketsPingRef.current();
              }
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
                  const bannedMsg = payload.store?.message || payload.message;
                  mobileLastStoreStatusToastTimeRef.current = Date.now();
                  if (mobileHandleStoreBannedEvictionRef.current) {
                    mobileHandleStoreBannedEvictionRef.current(eventSlug || currentSlug, bannedMsg);
                  } else {
                    handleStoreBannedEviction(eventSlug || currentSlug, bannedMsg);
                  }
                  return;
                }

                const isRestored = payload.store ? (payload.store.is_suspended === false || payload.store.dormancy_status === 'active') : true;
                if (isRestored) {
                  mobileLastStoreStatusToastTimeRef.current = Date.now();
                  showToast('Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.', 'info');
                  try {
                    sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                    sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                    sessionStorage.removeItem('catavor_active_appeal_ticket');
                    sessionStorage.removeItem('catavor_active_desktop_notification_id');
                    sessionStorage.removeItem('catavor_active_desktop_notification_data');
                  } catch { }
                  if (typeof window !== 'undefined') {
                    const p = window.location.pathname.toLowerCase();
                    if (p.endsWith('/appeal') || p.endsWith('/banding')) {
                      const cleanSlug = currentSlug || eventSlug;
                      window.location.href = cleanSlug ? `/${cleanSlug}/admin` : '/admin';
                    } else {
                      window.location.reload();
                    }
                  }
                } else {
                  // REAL-TIME STORE SUSPENSION HANDLER (INSTANT ISOLATION)
                  const reason = payload.store?.suspension_reason || 'moderation_violation';
                  const suspendedMessage = payload.store?.message || 'Akun profil katalog Anda ditangguhkan sementara oleh Tim Kepatuhan platform.';
                  mobileLastStoreStatusToastTimeRef.current = Date.now();
                  showToast(suspendedMessage, 'error');

                  setSettings(prev => ({
                    ...prev,
                    is_suspended: true,
                    dormancy_status: 'suspended',
                    suspension_reason: reason,
                    dormancy_suspended_at: payload.store?.dormancy_suspended_at || new Date().toISOString()
                  }));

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
                  } catch { }

                  setUserStores(prev => prev.map(s => {
                    if (s.slug?.toLowerCase() === (currentSlug || eventSlug)) {
                      return { ...s, is_suspended: true, dormancy_status: 'suspended', suspension_reason: reason };
                    }
                    return s;
                  }));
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
              setSelectedNotification(prev => (prev && String(prev.id) === delId ? null : prev));
            } else if (payload && payload.notification) {
              const newNotif = payload.notification;
              const notifIdStr = String(newNotif.id || '');

              // Deduplicate rapid re-broadcasts or multi-connection delivery
              if (notifIdStr && mobileRecentNotifEventsRef.current.has(notifIdStr)) {
                return;
              }
              if (notifIdStr) {
                if (mobileRecentNotifEventsRef.current.size >= 100) {
                  const oldest = mobileRecentNotifEventsRef.current.values().next().value;
                  if (oldest) mobileRecentNotifEventsRef.current.delete(oldest);
                }
                mobileRecentNotifEventsRef.current.add(notifIdStr);
                setTimeout(() => {
                  mobileRecentNotifEventsRef.current.delete(notifIdStr);
                }, 15000);
              }

              const isTicketNotif = newNotif.type === 'ticket' || (newNotif.link_sub_tab || newNotif.linkSubTab) === 'help' || (newNotif.title && (newNotif.title.includes('CS Catavor') || newNotif.title.includes('Balasan Baru')));
              const isStoreStatusNotif = newNotif.category === 'KEAMANAN' && (
                newNotif.title?.includes('Ditangguhkan') || newNotif.title?.includes('Dibekukan') || newNotif.title?.includes('Permanen') || newNotif.title?.includes('Pemulihan')
              );
              const recentlyShowedStoreStatusToast = Date.now() - mobileLastStoreStatusToastTimeRef.current < 4000;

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
            } else if (payload && payload.event === 'quota_updated') {
              if (payload.quota) {
                mobileLastQuotaFetchTimeRef.current = Date.now();
                if (mobileApplyQuotaSnapshotRef.current) {
                  mobileApplyQuotaSnapshotRef.current(payload.quota);
                } else {
                  setStoreQuota(payload.quota);
                }
              }
            }
        } catch { }
      },
    });

    return () => {
      unsubscribeStream();
    };
  }, [storeSlug, sseAuthEpoch]);

  // IntersectionObserver for Notifications Infinite Scroll (Mobile)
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

  const [heroEmailInput, setHeroEmailInput] = useState('');
  // Landing Page Interactive States Mobile
  const [landingCategory, setLandingCategory] = useState<ItemCategoryType>('physical');
  const [pricingBillingCycle, setPricingBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [showMobilePortalMenu, setShowMobilePortalMenu] = useState<boolean>(false);
  const [previewProductModal, setPreviewProductModal] = useState<any | null>(null);
  const [simulatedOrderToast, setSimulatedOrderToast] = useState<string | null>(null);
  // Policy & Privacy System States
  const [policies, setPolicies] = useState<{ [key: string]: { type: string, version: string, title: string, content: string, published_at?: string, effective_date?: string, updated_at?: string } }>({
    terms: {
      type: 'terms',
      version: 'v1.0.0',
      title: 'Syarat & Ketentuan Layanan',
      content: '### 1. Ketentuan Umum Layanan Catavor\nCatavor adalah platform penyedia katalog digital dan biolink bisnis online bagi pemilik usaha (Merchant).\n\n### 2. Hak & Kewajiban Merchant\n- Merchant bertanggung jawab penuh atas kebenaran informasi produk, stok, harga, dan foto yang diunggah.\n- Dilarang menjual barang atau jasa ilegal yang melanggar hukum Republik Indonesia.\n\n### 3. Batasan Tanggung Jawab Transaksi\nCatavor menyediakan sarana katalog digital & alat komunikasi pesanan (WhatsApp Direct/Rekber).\n\n### 4. Hak Cipta & Kekayaan Intelektual\nSeluruh desain platform, kode, dan merek dagang Catavor adalah milik PT Catavor Media Digital.'
    },
    privacy: {
      type: 'privacy',
      version: 'v1.0.0',
      title: 'Kebijakan Privasi & Perlindungan Data',
      content: '### 1. Pengumpulan & Penggunaan Data\nKami mengumpulkan informasi yang Anda berikan secara langsung saat mendaftar, seperti nama toko, alamat email, nomor WhatsApp bisnis.\n\n### 2. Keamanan & Enkripsi Data\nSeluruh data pengguna disimpan pada infrastruktur server terenkripsi sesuai Standar Keamanan & Privasi Data Global.\n\n### 3. Komitmen Kerahasiaan\nCatavor TIDAK AKAN PERNAH menjual, menyewakan, atau membagikan data pribadi atau data pelanggan toko Anda kepada pihak ketiga.\n\n### 4. Hak Pengguna Atas Data\nAnda berhak memperbarui, mengunduh, atau mengajukan penghapusan data toko Anda kapan saja.'
    },
    acceptable_use: {
      type: 'acceptable_use',
      version: 'v1.0.0',
      title: 'Ketentuan Penggunaan & Komunitas',
      content: '### 1. Larangan Konten & Barang Ilegal\nPengguna dilarang keras menampilkan, menawarkan, atau menjual narkotika, senjata api/tajam ilegal, satwa liar dilindungi, atau produk bajakan.\n\n### 2. Penangguhan & Pemblokiran Akun\nPelanggaran terhadap ketentuan penggunaan ini akan mengakibatkan penangguhan atau pemblokiran permanen.'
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
  const dynamicPlatformLandingMobileLogo = resolveBrandingAssetSrc(platformBranding, 'landing_mobile');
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

  const generateRekberMessage = (
    product: any,
    shopSettings: any,
    pSettings: Record<string, string>
  ) => {
    const pType = (product?.product_type || 'physical') as string;
    const storeTitle = shopSettings?.store_title || 'Catavor';
    const prodName = product?.name || 'Item';
    const prodPrice = formatRupiah(product?.price || 0);
    const rekberUrl = pSettings?.rekber_website_url || 'https://rekbersyariah.com';
    const rekberDomain = getCleanDomain(rekberUrl);
    const rekberWA = (pSettings?.rekber_wa_number || '62811220227').trim();
    const cleanWA = rekberWA.replace(/\D/g, '') || '62811220227';
    const waLink = `https://wa.me/${cleanWA}`;
    const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWA}* agar dapat dibuatkan grup transaksi bersama`;

    const typeLabels: Record<string, string> = {
      physical: 'Barang Fisik',
      food: 'Menu Kuliner',
      digital: 'Item Digital',
      service: 'Layanan Jasa',
      plant: 'Tanaman',
      fauna: 'Satwa / Hewan',
      property: 'Properti',
    };
    const itemTypeLabel = typeLabels[pType] || 'Item';

    let template = '';
    if (pType === 'food') {
      template = pSettings?.rekber_template_food || '';
    } else if (pType === 'digital') {
      template = pSettings?.rekber_template_digital || '';
    } else if (pType === 'service') {
      template = pSettings?.rekber_template_service || '';
    } else if (pType === 'plant') {
      template = pSettings?.rekber_template_plant || '';
    } else if (pType === 'fauna') {
      template = pSettings?.rekber_template_fauna || '';
    } else {
      template = pSettings?.rekber_template_physical || pSettings?.rekber_template_general || '';
    }

    if (!template) {
      if (pType === 'food') {
        template = `Halo *{store_title}*, saya ingin memesan menu kuliner berikut:

*Menu:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'digital') {
        template = `Halo *{store_title}*, saya ingin membeli item digital berikut:

*Item:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* agar file dan lisensi terlindungi secara aman.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'service') {
        template = `Halo *{store_title}*, saya ingin memesan layanan jasa berikut:

*Layanan:* {item_name}
*Tarif:* {item_price}

Saya ingin bertransaksi menggunakan perlindungan escrow *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman selama masa pengerjaan.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'plant') {
        template = `Halo *{store_title}*, saya ingin membeli tanaman berikut:

*Tanaman:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan perlindungan *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman hingga tanaman tiba dalam kondisi segar.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else if (pType === 'fauna') {
        template = `Halo *{store_title}*, saya berminat membeli / mengadopsi hewan berikut:

*Satwa/Hewan:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* dengan proteksi garansi hidup & kesehatan saat tiba.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      } else {
        template = `Halo *{store_title}*, saya berminat membeli produk berikut:

*Produk:* {item_name}
*Harga:* {item_price}

Saya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.

Mohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.

Terima kasih.`;
      }
    }

    // Clean any legacy emoji icons from template
    const cleanTemplate = template
      .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
      .replace(/^[ \t]+/gm, '');

    return cleanTemplate
      .replace(/{store_title}/g, storeTitle)
      .replace(/{item_name}/g, prodName)
      .replace(/{product_name}/g, prodName)
      .replace(/{item_price}/g, prodPrice)
      .replace(/{product_price}/g, prodPrice)
      .replace(/{item_type_label}/g, itemTypeLabel)
      .replace(/{rekber_website_url}/g, rekberUrl)
      .replace(/{rekber_website_domain}/g, rekberDomain)
      .replace(/{rekber_wa_number}/g, cleanWA)
      .replace(/{rekber_wa_link}/g, waLink)
      .replace(/{rekber_wa_section}/g, waSection);
  };

  const fetchPlatformSettings = async () => {
    try {
      const res = await fetch('/api/settings');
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
    const syncMobileAulaaReadiness = () => {
      fetchPublicAulaaMethods().then((res) => {
        if (!res) return;
        if (res.methods) setLiveAulaaMethods(res.methods);
        if (typeof res.gateway_ready === 'boolean') setAulaaGatewayReady(res.gateway_ready);
        if (res.gateway_status) {
          setAulaaGatewayStatus(res.gateway_status);
        } else if (typeof res.gateway_ready === 'boolean') {
          setAulaaGatewayStatus(res.gateway_ready ? 'ready' : 'unconfigured');
        }
      });
    };
    syncMobileAulaaReadiness();

    const handleSyncPlatformSettings = () => {
      fetchPlatformSettings();
      syncMobileAulaaReadiness();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'catavor_platform_settings_updated') {
        handleSyncPlatformSettings();
      }
    };
    window.addEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
    window.addEventListener('catavor_settings_updated', handleSyncPlatformSettings);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('catavor_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (mobilePickedFamilyRef.current) return;
    const fam = resolveEnabledPaymentFamilies(platformSettings);
    if (fam.isCombined && fam.manualEnabled && aulaaGatewayReady === false) {
      setSelectedPaymentFamily('manual');
    }
  }, [aulaaGatewayReady, platformSettings]);

  // Guarantee auto-scroll to top on page/tab navigation (Mobile & Tablet)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  }, [portalTab, storeSlug, registerStep]);

  // Helper to cleanly format Markdown policy content into React Elements
  const renderFormattedPolicyContent = (text: string) => {
    if (!text) return null;
    return <FormattedText text={text} />;
  };

  // Universal Mobile Footer with Clean Modern Commerce Styling
  

  // Dedicated Full-Page Legal & Policy Renderer for Mobile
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

const renderPolicyPage = (type: 'terms' | 'privacy' | 'acceptable_use') => {
    // Each portal tab maps to ITS OWN document. 'acceptable_use' used to map to
    // 'prohibited', so /ketentuan-penggunaan rendered Barang Terlarang instead.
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
      <div style={{ maxWidth: '850px', margin: '0 auto', padding: '1rem 0.75rem 4rem 0.75rem' }}>
        <ErrorBoundary sectionName="Kebijakan Platform">
          <MobilePoliciesView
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
        </ErrorBoundary>
      </div>
    );
  };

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

  // Reset top alert error & field errors when switching steps or tabs (Mobile)
  useEffect(() => {
    setRegisterError(null);
    setFieldErrors({});
    if (portalTab === 'checkout') {
      fetchPlatformSettings();
    }
  }, [registerStep, portalTab]);

  const [couponInput, setCouponInput] = useState<string>('');
  const [couponValidating, setCouponValidating] = useState<boolean>(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string, type: 'free' | 'discount', discount: number, label: string, applicable_plans?: string[] } | null>(initialRegState.coupon || null);
  const [couponMsg, setCouponMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Registration OTP & Email Verification State (Mobile)
  const [verificationToken, setVerificationToken] = useState<string | null>(() => {
    const t = getStoredRegistrationToken(registerForm.email);
    return t || null;
  });
  const [showRegOTPModal, setShowRegOTPModal] = useState(false);
  const [regOtpNotice, setRegOtpNotice] = useState<string | null>(null);
  const [regOtpNextAction, setRegOtpNextAction] = useState<'step2' | 'free_submit' | 'checkout_submit'>('step2');
  const [regOTPCooldown, setRegOTPCooldown] = useState(60);
  const [pendingCheckoutIsFree, setPendingCheckoutIsFree] = useState<boolean>(false);
  const [pendingCheckoutPlanOverride, setPendingCheckoutPlanOverride] = useState<string | undefined>(undefined);

  // Forgot Password State (Mobile)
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
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(initialRecoveryEntry.isRecoveryRoute);
  const [forgotPasswordStep, setForgotPasswordStep] = useState<1 | 2>(initialRecoveryEntry.initialStep);
  const [forgotEmail, setForgotEmail] = useState(initialRecoveryEntry.prefillEmail);
  const [forgotOtpPrefill, setForgotOtpPrefill] = useState(initialRecoveryEntry.prefillOtp);
  const openForgotPasswordModal = (prefillEmail = '') => {
    setForgotPasswordStep(1);
    setForgotEmail(prefillEmail);
    setForgotOtpPrefill('');
    setShowForgotPasswordModal(true);
  };

  // Backup Password State (Mobile)
  const [showBackupPasswordSection, setShowBackupPasswordSection] = useState(false);
  const [backupPasswordForm, setBackupPasswordForm] = useState({ current_password: '', password: '', confirm_password: '' });
  const [showBackupCurrentPasswordText, setShowBackupCurrentPasswordText] = useState(false);
  const [showBackupPasswordText, setShowBackupPasswordText] = useState(false);
  const [showBackupConfirmPasswordText, setShowBackupConfirmPasswordText] = useState(false);
  const [backupPasswordLoading, setBackupPasswordLoading] = useState(false);
  const [backupPasswordError, setBackupPasswordError] = useState<string | null>(null);
  const [backupPasswordSuccess, setBackupPasswordSuccess] = useState<string | null>(null);

  // Profile In-Place OTP Recovery State (Mobile)
  const [profilePasswordMode, setProfilePasswordMode] = useState<'standard' | 'otp'>('standard');
  const [profileOtpSent, setProfileOtpSent] = useState<boolean>(false);
  const [profileOtpCode, setProfileOtpCode] = useState<string>('');
  const [profileOtpLoading, setProfileOtpLoading] = useState<boolean>(false);
  const [profileOtpCooldown, setProfileOtpCooldown] = useState<number>(0);
  const [profileOtpError, setProfileOtpError] = useState<string | null>(null);
  const [profileOtpSuccess, setProfileOtpSuccess] = useState<string | null>(null);

  useEffect(() => {
    let timer: any;
    if (regOTPCooldown > 0) {
      timer = setInterval(() => setRegOTPCooldown(c => Math.max(0, c - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [regOTPCooldown]);

  useEffect(() => {
    let timer: any;
    if (profileOtpCooldown > 0) {
      timer = setInterval(() => setProfileOtpCooldown(c => Math.max(0, c - 1)), 1000);
    }
    return () => clearInterval(timer);
  }, [profileOtpCooldown]);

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

  // Store username (slug) real-time availability check state (Mobile)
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

  const [faunas, setFaunas] = useState<Fauna[]>([])
  const faunasRef = useRef<Fauna[]>([])
  faunasRef.current = faunas
  const [isAppInitializing, setIsAppInitializing] = useState<boolean>(true)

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
        } catch { }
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
    } catch { }
    return {
      whatsapp_number: '',
      store_slogan: 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis. & Pengiriman Seluruh Indonesia',
      promo_banner: '',
      store_title: 'Catavor',
      store_logo_url: '',
      store_theme: 'navy',
      default_is_comments_enabled: '0',
      default_require_comment_approval: '0',
      default_require_comment_email: '0',
      default_verify_comment_email_domain: '0'
    };
  })
  const storeWAContacts = useMemo(() => parseWAContacts(settings.whatsapp_number), [settings.whatsapp_number])
  const storefrontWA = useMemo(() => getStorefrontDefaultWA(storeWAContacts, settings.whatsapp_number), [storeWAContacts, settings.whatsapp_number])
  const [selectedFauna, setSelectedFauna] = useState<Fauna | null>(null)
  const [purchaseQty, setPurchaseQty] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null)

  const showToast = (
    message: string,
    type: 'success' | 'error' | 'info' = 'success',
    actionLabel?: string,
    onAction?: () => void
  ) => {
    setToast({ message, type, actionLabel, onAction });
  }

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastViewedTicketIdRef = useRef<number | string | null>(null);
  const lastMessagesCountRef = useRef<number>(0);
  const readTicketIdsRef = useRef<Set<string | number>>(new Set());

  // Mobile navigation views: 'tabs' | 'article-editor' | 'fauna-editor' | 'product-type-selector'
  const isPopStateRef = useRef<boolean>(false)
  const isInitialLoadRef = useRef<boolean>(true)
  const isUserNavRef = useRef<boolean>(false)

  // Mark navigation initiated explicitly by user interaction
  const markUserNavigation = useCallback(() => {
    isPopStateRef.current = false;
    isInitialLoadRef.current = false;
    isUserNavRef.current = true;
  }, [])

  // Canonical User Interaction Tracker: marks user navigation intent on explicit interactive taps
  useEffect(() => {
    const handleUserPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('button, a, .nav-item, .bottom-nav-item, .fauna-card, [role="button"], [data-nav]')) {
        if (!target.closest('[data-back], .back-btn, .btn-back, .btn-back-circle, [aria-label*="kembali" i], [aria-label*="back" i], [aria-label*="batal" i], [title*="kembali" i], [title*="batal" i]')) {
          markUserNavigation();
        }
      }
    };
    window.addEventListener('pointerdown', handleUserPointer, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUserPointer, { capture: true });
    };
  }, [markUserNavigation])

  // Persistent device classification cookie for resilient form-factor retention across refreshes
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('view') === 'mobile' || window.innerWidth < 768) {
          document.cookie = 'catavor_device=mobile; path=/; max-age=2592000; SameSite=Lax';
        }
      }
    } catch { }
  }, []);

  const [view, setView] = useState<'tabs' | 'fauna-editor' | 'product-type-selector'>(() => {
    if (typeof window === 'undefined') return 'tabs';
    const p = window.location.pathname.toLowerCase();
    const q = new URLSearchParams(window.location.search);
    const hasCreate = p.includes('/admin/items/create') || p.includes('/admin/items/new') || q.get('action') === 'create' || q.get('action') === 'new';
    const hasEdit = p.includes('/admin/items/edit') || Boolean(q.get('edit')) || (q.get('action') === 'edit' && Boolean(q.get('id')));
    if (hasCreate) {
      const parts = p.split('/').filter(Boolean);
      const createIdx = parts.indexOf('create');
      const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
      const hasSpecificType = (createIdx !== -1 && parts[createIdx + 1] && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(parts[createIdx + 1].toLowerCase())) ||
        ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(qType);
      return hasSpecificType ? 'fauna-editor' : 'product-type-selector';
    }
    if (hasEdit) {
      return 'fauna-editor';
    }
    return 'tabs';
  })
  const [activeTab, setActiveTab] = useState<'catalog' | 'about' | 'sightings' | 'admin'>(() => {
    if (typeof window !== 'undefined') {
      const savedTab = sessionStorage.getItem('catavor_mobile_active_tab');
      if (savedTab && ['catalog', 'about', 'sightings', 'admin'].includes(savedTab)) {
        sessionStorage.removeItem('catavor_mobile_active_tab');
        return savedTab as any;
      }
      const path = window.location.pathname.toLowerCase();
      const urlParams = new URLSearchParams(window.location.search);
      const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
      if (
        path.includes('/admin') ||
        (path.split('/').filter(Boolean).length === 2 && path.endsWith('/login') && !isReservedStoreSlug(path.split('/').filter(Boolean)[0])) ||
        (path.startsWith('/login/') && path.split('/').filter(Boolean).length >= 2) ||
        rawTabParam === 'admin' ||
        rawTabParam === 'help' ||
        rawTabParam === 'support' ||
        rawTabParam === 'bantuan' ||
        rawTabParam === 'notifications' ||
        rawTabParam === 'notifikasi' ||
        rawTabParam === 'settings' ||
        rawTabParam === 'analytics' ||
        Boolean(urlParams.get('ticket')) ||
        Boolean(urlParams.get('id')) ||
        Boolean(sessionStorage.getItem('catavor_merchant_active_ticket_id')) ||
        Boolean(sessionStorage.getItem('catavor_active_notification_id'))
      ) {
        return 'admin';
      }
      const pathParts = path.split('/').filter(Boolean);
      const isStoreScopedAbout = pathParts[0] === 'u'
        ? pathParts.length >= 3 && pathParts[2] === 'about'
        : pathParts.length >= 2 && pathParts[1] === 'about';
      const isStoreScopedSightings = pathParts[0] === 'u'
        ? pathParts.length >= 3 && pathParts[2] === 'sightings'
        : pathParts.length >= 2 && pathParts[1] === 'sightings';
      if (rawTabParam === 'about' || isStoreScopedAbout) return 'about';
      if (rawTabParam === 'sightings' || isStoreScopedSightings) return 'sightings';
    }
    return 'catalog';
  })
  const [aboutSubView, setAboutSubView] = useState<'main' | 'qrcode'>('main')

  // Authentication & Multi-Store State (Declared early for suspended guards)
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return getClientSessionMarker();
  })
  const [adminUser, setAdminUser] = useState<{ id?: number, name: string, email: string, payment_status?: string, store_slug?: string, store_title?: string, store_theme?: string, store_plan?: string, platform_role?: string, is_superadmin?: boolean, is_admin?: boolean, permissions?: string[], has_custom_password?: boolean, is_password_changed?: boolean } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem('catavor_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })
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
    } catch { }
    const saved = localStorage.getItem('catavor_password_changed');
    if (saved !== null) return saved === 'true';
    return true;
  });
  const [userStores, setUserStores] = useState<UserStoreSummary[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('catavor_stores');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const isSuspendedAccountState = useMemo(() => {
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
      } catch { }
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
        } catch { }
      }
    } else {
      if (userStores && userStores.length > 0) {
        const firstStore = userStores[0];
        if (firstStore && (Boolean(firstStore.is_suspended) || firstStore.dormancy_status === 'suspended')) return true;
      }
    }
    return false;
  }, [storeSlug, settings.dormancy_status, settings.is_suspended, userStores]);

  const [mobileSuspendedView, setMobileSuspendedView] = useState<'hub' | 'chat'>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/admin/appeal') || path.includes('/admin/banding')) {
        return 'chat';
      }
    }
    return 'hub';
  })
  const [adminSubTab, setAdminSubTab] = useState<'menu' | 'items' | 'analytics' | 'ads' | 'settings' | 'profile' | 'policies' | 'notifications' | 'help' | 'subscription' | 'share' | 'audit_logs' | 'rbac' | 'portal'>(() => {
    if (typeof window !== 'undefined') {
      const savedSub = sessionStorage.getItem('catavor_mobile_admin_subtab');
      if (savedSub && ['menu', 'items', 'analytics', 'ads', 'settings', 'profile', 'policies', 'notifications', 'help', 'subscription', 'share', 'audit_logs', 'rbac', 'portal'].includes(savedSub)) {
        sessionStorage.removeItem('catavor_mobile_admin_subtab');
        return savedSub as any;
      }
      const path = window.location.pathname.toLowerCase();
      const urlParams = new URLSearchParams(window.location.search);
      const parts = path.split('/').filter(Boolean);
      const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
      const rawSubParam = (urlParams.get('sub') || '').toLowerCase();
      if (
        ['help', 'bantuan', 'support', 'tickets', 'chat'].includes(rawTabParam) ||
        ['help', 'bantuan', 'support', 'tickets', 'chat'].includes(rawSubParam) ||
        urlParams.get('ticket') ||
        sessionStorage.getItem('catavor_merchant_active_ticket_id') ||
        (parts.length >= 3 && parts[1] === 'admin' && ['help', 'bantuan', 'support'].includes(parts[2])) ||
        (parts.length === 2 && parts[0] === 'admin' && ['help', 'bantuan', 'support'].includes(parts[1]))
      ) {
        return 'help';
      }
      if (
        path.includes('/admin/notifications') ||
        ['notifications', 'notifikasi'].includes(rawTabParam) ||
        ['notifications', 'notifikasi'].includes(rawSubParam) ||
        Boolean(urlParams.get('id')) ||
        Boolean(sessionStorage.getItem('catavor_active_notification_id'))
      ) {
        return 'notifications';
      }
      if (path.includes('/admin/settings') || ['settings', 'pengaturan'].includes(rawTabParam) || ['settings', 'pengaturan'].includes(rawSubParam)) {
        return 'settings';
      }
      if (path.includes('/admin/analytics') || ['analytics', 'analitik', 'analisis'].includes(rawTabParam) || ['analytics', 'analitik', 'analisis'].includes(rawSubParam)) {
        return 'analytics';
      }
      if (path.includes('/admin/profile') || ['profile', 'profil'].includes(rawTabParam) || ['profile', 'profil'].includes(rawSubParam)) {
        return 'profile';
      }
      if (path.includes('/admin/policies') || ['policies', 'kebijakan'].includes(rawTabParam) || ['policies', 'kebijakan'].includes(rawSubParam)) {
        return 'policies';
      }
      if (
        path.includes('/admin/subscription') ||
        ['subscription', 'langganan', 'paket'].includes(rawTabParam) ||
        ['subscription', 'langganan', 'paket'].includes(rawSubParam) ||
        ['orders', 'riwayat', 'tagihan', 'billing'].includes(rawTabParam) ||
        ['orders', 'riwayat', 'tagihan', 'billing'].includes(rawSubParam) ||
        urlParams.get('view') === 'orders' ||
        urlParams.get('view') === 'riwayat' ||
        urlParams.has('order') ||
        urlParams.has('proof')
      ) {
        return 'subscription';
      }
      if (path.includes('/admin/audit-logs') || ['audit_logs', 'audit'].includes(rawTabParam) || ['audit_logs', 'audit'].includes(rawSubParam)) {
        return 'audit_logs';
      }
      if (path.includes('/admin/rbac') || ['rbac', 'akses'].includes(rawTabParam) || ['rbac', 'akses'].includes(rawSubParam)) {
        return 'rbac';
      }
      if (path.includes('/admin/ads') || ['ads', 'promotions', 'promosi', 'iklan'].includes(rawTabParam) || ['ads', 'promotions', 'promosi', 'iklan'].includes(rawSubParam)) {
        return FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'menu';
      }
      if (path.includes('/admin/items') || ['items', 'produk', 'katalog'].includes(rawTabParam) || ['items', 'produk', 'katalog'].includes(rawSubParam)) {
        return 'items';
      }
      if (parts.length >= 3 && parts[1] === 'admin') {
        const sub = parts[2];
        if (['items', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads'] : []), 'settings', 'profile', 'policies', 'notifications', 'help', 'subscription', 'share', 'audit_logs', 'rbac', 'portal'].includes(sub)) {
          return sub as any;
        }
      }
      if (parts.length === 2 && parts[0] === 'admin') {
        const sub = parts[1];
        if (['items', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads'] : []), 'settings', 'profile', 'policies', 'notifications', 'help', 'subscription', 'share', 'audit_logs', 'rbac', 'portal'].includes(sub)) {
          return sub as any;
        }
      }
      if (rawSubParam && ['items', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads'] : []), 'settings', 'profile', 'policies', 'notifications', 'help', 'subscription', 'share', 'audit_logs', 'rbac', 'portal'].includes(rawSubParam)) {
        return rawSubParam as any;
      }
    }
    return 'menu';
  })

  // Persist selectedNotification state to sessionStorage for 0ms restoration across page reloads
  useEffect(() => {
    try {
      if (selectedNotification) {
        sessionStorage.setItem('catavor_active_notification_id', String(selectedNotification.id));
        sessionStorage.setItem('catavor_active_notification_data', JSON.stringify(selectedNotification));
      } else {
        sessionStorage.removeItem('catavor_active_notification_id');
        sessionStorage.removeItem('catavor_active_notification_data');
      }
    } catch { }
  }, [selectedNotification]);

  // Sync selectedNotification with URL ?id=... across hard page refreshes & direct URL access
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const notifId = urlParams.get('id') || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('catavor_active_notification_id') : null);
    const path = window.location.pathname.toLowerCase();

    if ((path.includes('/admin/notifications') || adminSubTab === 'notifications') && notifId) {
      if (!selectedNotification || String(selectedNotification.id) !== String(notifId)) {
        const found = notifications.find(n => String(n.id) === String(notifId));
        if (found) {
          setSelectedNotification(found);
        } else {
          // If not in first batch of state, attempt to fetch directly from backend API
          const token = getClientSessionMarker();
          if (!token) return;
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
              if (resData && (resData.data || resData.notification)) {
                setSelectedNotification(resData.data || resData.notification);
              }
            })
            .catch(() => { });
        }
      }
    }
  }, [adminSubTab, notifications, storeSlug]);

  // Handle browser Back/Forward navigation for notification details
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      const urlParams = new URLSearchParams(window.location.search);
      const notifId = urlParams.get('id');

      if (path.includes('/admin/notifications')) {
        if (!notifId) {
          setSelectedNotification(null);
        } else if (notifId) {
          const found = notifications.find(n => String(n.id) === String(notifId));
          if (found) {
            setSelectedNotification(found);
          } else {
            const savedData = sessionStorage.getItem('catavor_active_notification_data');
            const savedId = sessionStorage.getItem('catavor_active_notification_id');
            if (savedData && savedId === notifId) {
              try {
                setSelectedNotification(JSON.parse(savedData));
              } catch { }
            }
          }
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [notifications]);

  // Auto scroll to top when opening notification detail (Mobile)
  useEffect(() => {
    if (selectedNotification) {
      const scrollMobileToTop = () => {
        try {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        } catch {
          window.scrollTo(0, 0);
        }
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
        const mainEl = document.querySelector('main');
        if (mainEl) mainEl.scrollTop = 0;
        const notifDetailEl = document.getElementById('mobile-notification-detail-view');
        if (notifDetailEl) notifDetailEl.scrollTop = 0;
        const appEl = document.getElementById('root');
        if (appEl) appEl.scrollTop = 0;
      };

      scrollMobileToTop();
      const rafId = requestAnimationFrame(() => {
        scrollMobileToTop();
        setTimeout(scrollMobileToTop, 30);
        setTimeout(scrollMobileToTop, 100);
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [selectedNotification?.id]);

  // When navigating to notifications center, ensure view starts with clean 'all' tab consistently (Mobile)
  const prevAdminSubTabForNotifRef = useRef<string>(adminSubTab);
  useEffect(() => {
    if (isSuspendedAccountState) return;
    if (adminSubTab === 'notifications' && prevAdminSubTabForNotifRef.current !== 'notifications') {
      setNotifFilter('all');
      setNotifCategoryFilter('all');
      setNotifPage(1);
      fetchNotificationsFromBackend(1, false, 'all', notifDebouncedSearch);
    }
    prevAdminSubTabForNotifRef.current = adminSubTab;
  }, [adminSubTab, fetchNotificationsFromBackend, notifDebouncedSearch, isSuspendedAccountState]);

  // Strict lockdown guard: When suspended, prevent any access to sub-tabs other than 'menu' (hub) and 'help' (appeal room)
  useEffect(() => {
    if (isSuspendedAccountState && activeTab === 'admin') {
      if (adminSubTab !== 'menu' && adminSubTab !== 'help') {
        setAdminSubTab('menu');
        const slug = storeSlug || getStoreSlug();
        if (slug && typeof window !== 'undefined') {
          window.history.replaceState({}, '', `/${slug}/admin`);
        }
      }
    }
  }, [isSuspendedAccountState, activeTab, adminSubTab, storeSlug]);
  const [mobilePolicyTab, setMobilePolicyTab] = useState<'terms' | 'privacy' | 'acceptable_use'>('terms')
  const [agreeTerms, setAgreeTerms] = useState<boolean>(false)
  const [agreeCheckoutTerms, setAgreeCheckoutTerms] = useState<boolean>(false)
  const [previousPortalTab, setPreviousPortalTab] = useState<'login' | 'register' | 'home' | 'terms' | 'privacy' | 'acceptable_use' | 'checkout'>('home')
  const [agreeTermsError, setAgreeTermsError] = useState<boolean>(false)
  const [agreeCheckoutTermsError, setAgreeCheckoutTermsError] = useState<boolean>(false)
  const [showQuickPolicyModal, setShowQuickPolicyModal] = useState<'terms' | 'privacy' | 'acceptable_use' | null>(null)
  const [quickPolicyDragY, setQuickPolicyDragY] = useState<number>(0)
  const [isQuickPolicyDragging, setIsQuickPolicyDragging] = useState<boolean>(false)
  const [isClosingQuickPolicy, setIsClosingQuickPolicy] = useState<boolean>(false)
  const quickPolicyTouchStartY = useRef<number>(0)
  const quickPolicyDragYRef = useRef<number>(0)

  useEffect(() => {
    quickPolicyDragYRef.current = quickPolicyDragY
  }, [quickPolicyDragY])

  const closeQuickPolicySheet = useCallback(() => {
    setIsClosingQuickPolicy(true)
    setIsQuickPolicyDragging(false)
    setTimeout(() => {
      setShowQuickPolicyModal(null)
      setIsClosingQuickPolicy(false)
      setQuickPolicyDragY(0)
    }, 280)
  }, [])

  useModalBackHandler({
    isOpen: Boolean(showQuickPolicyModal),
    onClose: () => {
      setShowQuickPolicyModal(null)
      setIsClosingQuickPolicy(false)
      setQuickPolicyDragY(0)
    },
    modalId: 'mobile-quick-policy-sheet'
  })
  const [faunasPage, setFaunasPage] = useState(1)
  const [itemsPage, setItemsPage] = useState<number>(1)
  const [logoUploading, setLogoUploading] = useState<boolean>(false)
  const [pendingStoreLogo, setPendingStoreLogo] = useState<StagedImageSelection | null>(null)
  const pendingStoreLogoRef = useRef<StagedImageSelection | null>(null)
  pendingStoreLogoRef.current = pendingStoreLogo
  useEffect(() => {
    return () => {
      revokePendingBlobUrl(pendingStoreLogoRef.current?.previewUrl)
    }
  }, [])

  // Store Activity & Dormancy State (Mobile)
  const [extendingActivity, setExtendingActivity] = useState<boolean>(false)
  const handleExtendStoreActivity = useCallback(async () => {
    try {
      setExtendingActivity(true)
      const token = getClientSessionMarker()
      const slug = storeSlug || getStoreSlug() || ''
      const res = await fetch('/api/stores/extend-activity', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      })
      const data = await res.json()
      if (res.ok) {
        showToast('Masa aktif katalog berhasil diperpanjang 45 hari!')
        const nextAct = data.last_activity_at || new Date().toISOString()
        setSettings(prev => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: undefined,
          last_activity_at: nextAct
        }))
        setUserStores(prev => {
          const updated = prev.map(s =>
            s.slug?.toLowerCase() === slug.toLowerCase()
              ? { ...s, dormancy_status: 'active', is_suspended: false, suspension_reason: 'none', last_activity_at: nextAct }
              : s
          )
          try { localStorage.setItem('catavor_stores', JSON.stringify(updated)) } catch {}
          return updated
        })
      } else {
        showToast(data.message || 'Gagal memperpanjang masa aktif', 'error')
      }
    } catch (err) {
      showToast('Gagal menghubungi server', 'error')
    } finally {
      setExtendingActivity(false)
    }
  }, [storeSlug])

  // Check 1-Click Reactivation URL Parameter (?reactivated=true) & Gateway Return (?payment=success)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.get('reactivated') === 'true') {
        showToast('Selamat! Katalog Anda berhasil diaktifkan kembali. Masa aktif diperpanjang 45 hari.')
        params.delete('reactivated')
        const newQuery = params.toString() ? `?${params.toString()}` : ''
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`)
        setSettings(prev => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: undefined,
          last_activity_at: new Date().toISOString()
        }))
      }
      const paymentReturnParam = (params.get('payment') || '').toLowerCase()
      if (['success', 'failed', 'expired', 'cancelled', 'canceled'].includes(paymentReturnParam)) {
        const ord = params.get('order_number')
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
                if (mobileApplyQuotaSnapshotRef.current) {
                  mobileApplyQuotaSnapshotRef.current(data.quota)
                } else {
                  setStoreQuota(data.quota)
                }
              }
              if (mobileFetchMyQuotaRef.current) {
                mobileFetchMyQuotaRef.current(true)
              }
              const resolvedPlanName = data?.plan_name || data?.quota?.plan?.name || (ordObj?.plan_code === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter');
              if (isPaid) {
                fetchNotificationsFromBackend(1, false);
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
            })
        }
        params.delete('payment')
        params.delete('order_number')
        const newQuery = params.toString() ? `?${params.toString()}` : ''
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`)
      }
    } catch {}
  }, [])

  // Notifications Count & Filtered View (Mobile)
  const isStoreSuspended = Boolean(settings.is_suspended || settings.dormancy_status === 'suspended');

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
          (n.type as string) === 'ticket' ||
          (n.type as string) === 'danger' ||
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
      list = list.filter(n =>
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.message && n.message.toLowerCase().includes(q)) ||
        (n.category && n.category.toLowerCase().includes(q))
      );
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

  // Search & Filters (Multi-Type Hybrid Catalog Support)
  const [search, setSearch] = useState<string>('')
  const [classFilter, setClassFilter] = useState<string>('all')
  const [habitatFilter, setHabitatFilter] = useState<string>('all')
  const [commentFilter, setCommentFilter] = useState<'all' | 'pending' | 'approved'>('all')
  const [productTypeFilter, setProductTypeFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'name_asc'>('newest')
  const [showCategorySheet, setShowCategorySheet] = useState<boolean>(false)
  const [showSortSheet, setShowSortSheet] = useState<boolean>(false)
  const [showFilterSheet, setShowFilterSheet] = useState<boolean>(false)
  const [categorySearch, setCategorySearch] = useState<string>('')
  const [showProductTypeSelector, setShowProductTypeSelector] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.toLowerCase();
    const q = new URLSearchParams(window.location.search);
    const hasCreate = p.includes('/admin/items/create') || p.includes('/admin/items/new') || q.get('action') === 'create' || q.get('action') === 'new';
    if (hasCreate) {
      const parts = p.split('/').filter(Boolean);
      const createIdx = parts.indexOf('create');
      const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
      const hasSpecificType = (createIdx !== -1 && parts[createIdx + 1] && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(parts[createIdx + 1].toLowerCase())) ||
        ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(qType);
      return !hasSpecificType;
    }
    return false;
  })

  // Context-Aware Action Menu (Three-Dots) & Report Sheet State
  const [actionMenuData, setActionMenuData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportModalData, setReportModalData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportReason, setReportReason] = useState<string>('fraud')
  const [reportNotes, setReportNotes] = useState<string>('')
  const [reportEmail, setReportEmail] = useState<string>('')
  const [reportFormError, setReportFormError] = useState<string | null>(null)
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false)

  // Dynamic Mobile Bottom Sheet Generic Form Dropdown Picker State
  const [crudDropdownPicker, setCrudDropdownPicker] = useState<{
    title: string;
    icon?: any;
    options: { value: string; label: string; desc?: string; badge?: string; isAction?: boolean }[];
    selectedValue: string;
    onSelect: (value: string) => void;
  } | null>(null);

  // Mobile Drag-to-Dismiss Gesture for Bottom Sheets
  const [sheetDragY, setSheetDragY] = useState<number>(0)
  const [isSheetDragging, setIsSheetDragging] = useState<boolean>(false)
  const touchStartY = useRef<number>(0)

  const handleSheetDragStart = (clientY: number) => {
    touchStartY.current = clientY;
    setIsSheetDragging(true);
  };

  const handleSheetDragMove = (clientY: number) => {
    if (!isSheetDragging) return;
    const delta = clientY - touchStartY.current;
    // Anchor bottom sheets flush at resting top (0) when dragged upward so the bottom edge never detaches from viewport
    setSheetDragY(delta > 0 ? delta : 0);
  };

  type BottomSheetType = 'category' | 'sort' | 'filter' | 'action_menu' | 'report' | 'rekber_explainer' | 'purchase_options' | 'crud_dropdown' | 'stores' | 'create_store' | 'discard_confirm' | 'archive_confirm' | 'export_catalog';
  const [closingSheet, setClosingSheet] = useState<BottomSheetType | null>(null);

  const closeSheetWithAnimation = (type: BottomSheetType) => {
    setClosingSheet(type);
    setIsSheetDragging(false);
    setTimeout(() => {
      if (type === 'archive_confirm') setArchiveConfirmModal(null);
      if (type === 'discard_confirm') setShowDiscardConfirmSheet(false);
      if (type === 'category') setShowCategorySheet(false);
      if (type === 'sort') setShowSortSheet(false);
      if (type === 'filter') {
        setShowFilterSheet(false);
        setShowAdminFilterSheet(false);
      }
      if (type === 'action_menu') setActionMenuData(null);
      if (type === 'report') setReportModalData(null);
      if (type === 'rekber_explainer') setShowRekberExplainerModal(false);
      if (type === 'crud_dropdown') setCrudDropdownPicker(null);
      if (type === 'stores') setShowStoreSwitcherModal(false);
      if (type === 'create_store') setShowCreateStoreModal(false);
      if (type === 'purchase_options') {
        setShowPurchaseOptions(false);
        setShowMarketplacesSubMenu(false);
      }
      if (type === 'export_catalog') setShowExportSheet(false);
      setClosingSheet(null);
      setSheetDragY(0);
    }, 240);
  };

  const handleSheetDragEnd = (type: BottomSheetType) => {
    if (!isSheetDragging) return;
    setIsSheetDragging(false);
    if (sheetDragY > 70) {
      closeSheetWithAnimation(type);
      return;
    }
    setSheetDragY(0);
  };

  const getSubtypeLabel = (prodType: string) => {
    switch (prodType) {
      case 'food': return 'Semua Menu / Saji';
      case 'fauna': return 'Semua Asal / Habitat';
      case 'plant': return 'Semua Tipe Tanaman';
      case 'service': return 'Semua Model Layanan';
      case 'digital': return 'Semua Format / Lisensi';
      case 'property': return 'Semua Tipe Properti';
      default: return 'Semua Tipe / Variasi';
    }
  };

  const formatPrice = (num?: number | string | null) => {
    if (num === undefined || num === null || num === '') return 'Rp 0';
    return 'Rp ' + String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  // Lightweight SQL Catalog Metrics & Facets (replaces 500-item unpaginated fetch)
  const [catalogMetrics, setCatalogMetrics] = useState<CatalogMetricsFacetsPayload | null>(null);
  const [detailRecommendations, setDetailRecommendations] = useState<Fauna[] | null>(null);
  const [adminItemsRefreshKey, setAdminItemsRefreshKey] = useState<number>(0);
  const activeMobileDetailRequestIdRef = useRef<number | null>(null);
  const activeMobileEditHydrateIdRef = useRef<number | null>(null);

  const mobileCatalogMetricsInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const mobileCatalogMetricsLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchCatalogMetrics = useCallback(async (slugOverride?: string, forceRefresh: boolean = false) => {
    const slug = slugOverride || storeSlug || getStoreSlug();
    if (!slug || isReservedStoreSlug(slug)) return;
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
    const curToken = getClientSessionMarker();
    const isMerchantAdmin = Boolean(curToken && (activeTab === 'admin' || (typeof window !== 'undefined' && window.location.pathname.toLowerCase().includes('/admin'))));
    const reqKey = `${slug.toLowerCase()}:${isMerchantAdmin ? 'm' : 'p'}`;
    if (!forceRefresh) {
      if (mobileCatalogMetricsInFlightRef.current?.key === reqKey) {
        return mobileCatalogMetricsInFlightRef.current.promise;
      }
      const last = mobileCatalogMetricsLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    const runFetch = (async () => {
      try {
        const res = await fetch(`${API_BASE}/u/${slug}/catalog-metrics${isMerchantAdmin ? '?view=merchant' : ''}`, {
          headers: {
            'Accept': 'application/json',
            'X-Store-Slug': slug,
          }
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json.data) {
            setCatalogMetrics(json.data);
            mobileCatalogMetricsLastFetchRef.current = { key: reqKey, ts: Date.now() };
          }
        }
      } catch (err) {
        console.warn('Failed to fetch mobile catalog metrics:', err);
      } finally {
        if (mobileCatalogMetricsInFlightRef.current?.key === reqKey) {
          mobileCatalogMetricsInFlightRef.current = null;
        }
      }
    })();
    mobileCatalogMetricsInFlightRef.current = { key: reqKey, promise: runFetch };
    return runFetch;
  }, [storeSlug, activeTab, settings.dormancy_status, settings.is_suspended]);

  // Server-Side Public Catalog State (Redis Cached & Server-Side Paginated)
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

  // Public filter options & counts from SQL CatalogMetrics (serverCatalogItems fallback)
  const publicFacets = useMemo(
    () => deriveCatalogFacets(catalogMetrics, serverCatalogItems, productTypeFilter),
    [catalogMetrics, serverCatalogItems, productTypeFilter]
  );
  const totalCatalogItemsCount = publicFacets.totalItemsCount;
  const availableProductTypes = useMemo(
    () => publicFacets.availableProductTypes as ItemCategoryType[],
    [publicFacets.availableProductTypes]
  );
  const isHybridStore = availableProductTypes.length > 1;
  const availableCategories = publicFacets.availableCategories;
  const publicCategoryCounts = publicFacets.categoryCounts;
  const productTypeCounts = publicFacets.productTypeCounts;
  const availableSubTypes = publicFacets.availableSubTypes;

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
    if (!slug || isReservedStoreSlug(slug)) return;
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      setIsCatalogLoading(false);
      setIsFetchingMore(false);
      return;
    }

    if (append) {
      setIsFetchingMore(true);
    } else {
      setIsCatalogLoading(true);
    }

    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '12'); // Mobile 2-column friendly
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

          // Anonymous Search Telemetry & Demand Gap Ingestion (Zero PII)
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
              }).catch(() => { });
            } catch { }
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch mobile server catalog:', err);
    } finally {
      setIsCatalogLoading(false);
      setIsFetchingMore(false);
    }
  }, [storeSlug, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy]);

  // Trigger server-side fetch on filter, search, or tab change
  useEffect(() => {
    if (view === 'tabs' && activeTab === 'catalog') {
      fetchServerCatalog(1, false);
    }
  }, [fetchServerCatalog, view, activeTab]);

  const filteredFaunas = useMemo(() => {
    if (view === 'tabs' && activeTab === 'catalog') {
      return serverCatalogItems;
    }

    let result = faunas.filter(item => {
      const itemType = item.product_type || 'physical';
      const matchesSearch = !search.trim() ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.scientific_name && item.scientific_name.toLowerCase().includes(search.toLowerCase())) ||
        (item.description && item.description.toLowerCase().includes(search.toLowerCase()));

      const matchesClass = classFilter === 'all' || item.class === classFilter;
      const matchesHabitat = habitatFilter === 'all' || item.habitat === habitatFilter;
      const matchesProductType = productTypeFilter === 'all' || itemType === productTypeFilter;

      return matchesSearch && matchesClass && matchesHabitat && matchesProductType;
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
  }, [view, activeTab, serverCatalogItems, faunas, search, classFilter, habitatFilter, productTypeFilter, sortBy]);

  // Bottom Sheets & Navigation
  const [showCrudSheet, setShowCrudSheet] = useState<boolean>(false)
  const [isDetailActive, setIsDetailActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const initialItem = new URLSearchParams(window.location.search).get('item');
    return Boolean(initialItem);
  })
  const activeDetailItemIdRef = useRef<string | null>(
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('item') : null
  )
  const mobileAdItemCount = useMemo(() => {
    if (view !== 'tabs' || activeTab === 'admin' || !storeSlug) return 0;
    if (isDetailActive && selectedFauna) return Math.max(filteredFaunas.length, 1);
    if (activeTab !== 'catalog') return 0;
    return filteredFaunas.length;
  }, [view, activeTab, storeSlug, isDetailActive, selectedFauna, filteredFaunas.length]);

  useEffect(() => {
    syncGoogleAdSenseHead(platformSettings, {
      storePlan: settings?.plan,
      isAdminView: activeTab === 'admin',
      isPublicCatalog: view === 'tabs' && activeTab !== 'admin' && Boolean(storeSlug) && (activeTab === 'catalog' || isDetailActive),
      pathname: typeof window !== 'undefined' ? window.location.pathname : '',
      itemCount: mobileAdItemCount,
      isSuspended: isStoreSuspended,
      dormancyStatus: settings?.dormancy_status,
      isBlacklisted: Boolean(settings?.is_blacklisted),
    });
  }, [platformSettings, settings?.plan, settings?.dormancy_status, settings?.is_blacklisted, view, activeTab, storeSlug, isDetailActive, mobileAdItemCount, isStoreSuspended]);

  const isDetailActiveRef = useRef<boolean>(false)
  useEffect(() => {
    isDetailActiveRef.current = isDetailActive;
    if (isDetailActive) {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
    }
  }, [isDetailActive]);
  const [displayLimit, setDisplayLimit] = useState<number>(10)
  const catalogScrollYRef = useRef<number>(0)
  const [isFilterHidden, setIsFilterHidden] = useState<boolean>(false)
  const lastFilterScrollYRef = useRef<number>(0)
  const [isDetailHeaderHidden, setIsDetailHeaderHidden] = useState<boolean>(false)
  const lastDetailScrollYRef = useRef<number>(0)
  const mobileTopStackRef = useRef<HTMLDivElement>(null)
  const catalogStickySentinelRef = useRef<HTMLDivElement>(null)
  const detailHeaderRef = useRef<HTMLElement>(null)

  // Admin Inventory State & Server/Client-Side Filtering
  const [adminSearch, setAdminSearch] = useState<string>('')
  const [adminProductTypeFilter, setAdminProductTypeFilter] = useState<'all' | 'physical' | 'food' | 'service' | 'digital' | 'fauna' | 'property' | 'plant'>('all')
  const [adminClassFilter, setAdminClassFilter] = useState<string>('all')
  const [adminActiveFilter, setAdminActiveFilter] = useState<'all' | 'active' | 'archived'>('all')
  const [adminSortBy, setAdminSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'price_asc' | 'price_desc'>('newest')
  const [adminItemsPerPage, setAdminItemsPerPage] = useState<number>(10)
  const [showAdminFilterSheet, setShowAdminFilterSheet] = useState<boolean>(false)
  const [adminCategorySearch, setAdminCategorySearch] = useState<string>('')

  // Subscription & Dynamic Quota State (Mobile)
  const [storeQuota, setStoreQuota] = useState<StoreQuotaData | null>(null)
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlanData[]>([])
  useEffect(() => {
    if (!appliedCoupon) return;
    if (isCouponCompatibleWithPlan(appliedCoupon, registerPlan)) return;
    const notice = formatCouponPlanMismatchNotice(appliedCoupon, subscriptionPlans as CouponPlanOption[]);
    setAppliedCoupon(null);
    setCouponMsg(registerPlan === 'free' ? null : { type: 'error', text: notice });
    try {
      sessionStorage.removeItem('catavor_applied_coupon');
    } catch {}
  }, [registerPlan, appliedCoupon, subscriptionPlans]);
  const [dynamicFaqs, setDynamicFaqs] = useState<PlatformFaqItem[]>([])
  const mobileIdentity = resolvePlatformIdentity(platformSettings);
  const [initialSubscriptionOrders, setInitialSubscriptionOrders] = useState<any[] | null>(null);
  const [initialProofOrder, setInitialProofOrder] = useState<any | null>(null);
  const [initialProofUrl, setInitialProofUrl] = useState<string | null>(null);
  const [mobileSubPageView, setMobileSubPageView] = useState<'plans' | 'checkout' | 'downgrade_confirm' | 'orders'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const rawView = (urlParams.get('view') || urlParams.get('sub') || '').toLowerCase();
      if (['orders', 'riwayat', 'tagihan', 'billing'].includes(rawView) || urlParams.has('order') || urlParams.has('proof')) {
        return 'orders';
      }
      if (['checkout', 'bayar'].includes(rawView)) {
        return 'checkout';
      }
      if (['downgrade', 'downgrade_confirm'].includes(rawView)) {
        return 'downgrade_confirm';
      }
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/admin/subscription/orders') || path.includes('/subscription/orders') || path.includes('/orders')) {
        return 'orders';
      }
    }
    return 'plans';
  })

  // Server-Side Mobile Merchant Admin Inventory Fetching (parity with Desktop & Tablet)
  const [serverAdminItems, setServerAdminItems] = useState<Fauna[] | null>(null);
  const [serverAdminTotal, setServerAdminTotal] = useState<number>(0);
  const [serverAdminTotalPages, setServerAdminTotalPages] = useState<number>(1);
  const [isServerAdminFiltering, setIsServerAdminFiltering] = useState<boolean>(false);

  useEffect(() => {
    if (view !== 'tabs' || activeTab !== 'admin' || adminSubTab !== 'items') return;
    const slug = storeSlug || getStoreSlug();
    if (!slug || isReservedStoreSlug(slug)) return;
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;

    const timer = setTimeout(async () => {
      setIsServerAdminFiltering(true);
      try {
        const queryParams = new URLSearchParams({
          view: 'merchant',
          page: String(itemsPage),
          limit: String(adminItemsPerPage),
          sort: adminSortBy,
        });
        if (adminSearch.trim()) queryParams.set('search', adminSearch.trim());
        if (adminProductTypeFilter !== 'all') queryParams.set('product_type', adminProductTypeFilter);
        if (adminClassFilter !== 'all') queryParams.set('class', adminClassFilter);
        if (adminActiveFilter !== 'all') queryParams.set('status', adminActiveFilter);

        const curToken = getClientSessionMarker() || token;
        const res = await fetch(`${API_BASE}/u/${slug}/products?${queryParams.toString()}`, {
          credentials: 'include', headers: { 'Accept': 'application/json' }
        });
        const data = await res.json();
        if (data && data.success && Array.isArray(data.data)) {
          setServerAdminItems(data.data);
          if (data.pagination) {
            const total = Number(data.pagination.total_items ?? data.data.length);
            setServerAdminTotal(total);
            setServerAdminTotalPages(Math.max(1, Number(data.pagination.total_pages ?? Math.ceil(total / adminItemsPerPage))));
          } else {
            setServerAdminTotal(data.data.length);
            setServerAdminTotalPages(1);
          }
        }
      } catch (err) {
        console.warn('Failed to fetch mobile server-side admin items:', err);
      } finally {
        setIsServerAdminFiltering(false);
      }
    }, 220);

    fetchCatalogMetrics(slug);
    return () => clearTimeout(timer);
  }, [view, activeTab, adminSubTab, storeSlug, itemsPage, adminItemsPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, settings.dormancy_status, settings.is_suspended, fetchCatalogMetrics]);

  // Admin category options & counts from SQL CatalogMetrics
  const adminFacets = useMemo(
    () => deriveCatalogFacets(catalogMetrics, serverAdminItems ?? [], adminProductTypeFilter),
    [catalogMetrics, serverAdminItems, adminProductTypeFilter]
  );
  const availableAdminCategories = adminFacets.availableCategories;
  const adminCategoryCounts = adminFacets.categoryCounts;

  const paginatedAdminItems = serverAdminItems ?? [];
  const totalAdminPages = serverAdminTotalPages;
  const totalItemsPages = totalAdminPages;
  const paginatedItems = paginatedAdminItems;

  const [loadingMore, setLoadingMore] = useState<boolean>(false)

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
    return isCatalogChooserRoute(window.location.pathname);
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
          (userStores && userStores.some(s => s.slug.toLowerCase() === storeSlug.toLowerCase())) ||
          (Array.isArray((adminUser as any).stores) && (adminUser as any).stores.some((s: any) => s.slug?.toLowerCase() === storeSlug.toLowerCase()))
        )
      ) ||
      (
        (!storeSlug || isReservedStoreSlug(storeSlug || '')) &&
        Boolean(adminUser.store_slug || resolveActiveStoreSlug() || (userStores && userStores.length > 0) || (Array.isArray((adminUser as any).stores) && (adminUser as any).stores.length > 0))
      )
    )
  );

  // Analytics & Visitor Telemetry State (Mobile)
  const [analyticsData, setAnalyticsData] = useState<DetailedAnalyticsData | null>(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'7d' | '30d' | '90d'>('7d');
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const mobileAnalyticsCacheRef = useRef<Map<string, { data: DetailedAnalyticsData; timestamp: number }>>(new Map());

  const fetchAnalytics = async (period: '7d' | '30d' | '90d' = analyticsPeriod, forceRefresh: boolean = false) => {
    const { runFetchAnalytics } = await import('./actions/mobileDeferredActions');
    return runFetchAnalytics(actionCtxRef.current, period, forceRefresh);
  };

  const getMobileAnonymousSessionId = (): string => {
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

  

  const trackAnalytics = (
    event: 'store_view' | 'product_view' | 'direct_wa_click' | 'marketplace_click' | 'rekber_click' | 'video_view' | 'wa_click' | 'product_wa_click',
    productId?: number,
    productType?: string,
    metadata?: Record<string, any>
  ) => {
    try {
      const slug = storeSlug || getStoreSlug();
      if (!slug) return;

      // Don't track store owner's own preview activity
      if (isStoreOwner) return;

      const sid = getMobileAnonymousSessionId();
      const attr = getMobileTrafficAttribution();
      const resolvedProductName = metadata?.product_name || (productId && selectedFauna?.id === productId ? selectedFauna.name : undefined) || (productId ? faunas.find(f => f.id === productId)?.name : undefined) || '';

      const payload = {
        store_slug: slug,
        event,
        product_id: productId,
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
          headers: { 'Content-Type': 'application/json' },
          body: jsonStr,
          keepalive: true
        }).catch(() => { });
      }
    } catch (_) { }
  };

  const fetchMyStores = async (force: boolean = false) => {
    const currentToken = (getClientSessionMarker()) || token;
    if (!currentToken) return;
    const now = Date.now();
    if (!force && now - mobileLastStoresFetchTimeRef.current < 5000) {
      return;
    }
    mobileLastStoresFetchTimeRef.current = now;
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
        } catch { }

        const activeStores = normalizedStores.filter(s => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        if (isCatalogChooserRoute(curPath) && activeStores.length === 1 && activeStores[0]?.slug) {
          const singleSlug = activeStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch { }
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
          window.history.replaceState({}, '', appendViewParam(`/${singleSlug}/admin`));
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
        } else if (currentSlug && !isReservedStoreSlug(currentSlug) && token && normalizedStores.length > 0) {
          // If the currently viewed catalog is no longer in active stores, it was permanently banned
          setStoreChooserComplianceAlert({
            type: 'banned',
            message: `Profil katalog '${currentSlug}' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Anda dapat melanjutkan pengelolaan profil katalog Anda yang lain di bawah ini.`,
            bannedSlug: currentSlug
          });
          document.documentElement.setAttribute('data-theme', 'navy');
          document.body.setAttribute('data-theme', 'navy');
          setStoreSlug(null);
          try {
            sessionStorage.removeItem(`catavor_store_suspended_${currentSlug}`);
            localStorage.removeItem(`catavor_store_${currentSlug}`);
            sessionStorage.removeItem('catavor_active_slug_selected');
            localStorage.removeItem('catavor_active_slug');
          } catch { }
          window.history.pushState({ chooser: true }, '', '/catalogs');
          setShowStoreSwitcherModal(true);
        }
      }
    } catch (err) {
      console.error('Failed to fetch user stores:', err);
    }
  };

  // Route sync for /catalogs & Chooser (Mobile)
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
        let userStoresList: any[] = [];
        try {
          const s = localStorage.getItem('catavor_stores');
          if (s) userStoresList = JSON.parse(s);
        } catch { }
        if (!userStoresList.length && Array.isArray((adminUser as any)?.stores)) {
          userStoresList = (adminUser as any).stores;
        }
        userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        if (userStoresList.length === 1 && userStoresList[0]?.slug) {
          const targetSlug = userStoresList[0].slug;
          setShowStoreSwitcherModal(false);
          setStoreSlug(targetSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
          window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
          loadData(targetSlug);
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
  }, [token]);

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
      } catch { }
    }
    fetchMyStores();
    setShowStoreSwitcherModal(true);
  };

  const handleCloseStoreChooserModal = () => {
    setShowStoreSwitcherModal(false);
    setStoreChooserComplianceAlert(null);
    setIsFirstTimeLogin(false);
    const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
    const activeSlug =
      (isValid(storeSlug) ? storeSlug : null) ||
      (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
      (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null) ||
      (userStores && userStores.find(s => isValid(s.slug))?.slug) ||
      null;

    const isChooserUrl = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);

    if (activeSlug && isValid(activeSlug)) {
      setStoreSlug(activeSlug);
      try { localStorage.setItem('catavor_active_slug', activeSlug); } catch { }
      setView('tabs');
      setActiveTab('admin');
      if (typeof window !== 'undefined') {
        if (isChooserUrl && window.history.length > 1) {
          window.history.back();
        } else {
          window.history.pushState({}, '', `/${activeSlug}/admin`);
        }
      }
      loadData(activeSlug);
    } else {
      setView('tabs');
      setActiveTab('catalog');
      setPortalTab('home');
      if (typeof window !== 'undefined') {
        if (isChooserUrl && window.history.length > 1) {
          window.history.back();
        } else {
          window.history.pushState({}, '', '/');
        }
      }
    }
  };

  useEffect(() => {
    if (token) {
      fetchMyStores();
    }
  }, [token, showStoreSwitcherModal]);

  // Analytics triggers & telemetry
  useEffect(() => {
    if (isSuspendedAccountState) return;
    if (activeTab === 'admin' && adminSubTab === 'menu' && token) {
      fetchAnalytics(analyticsPeriod);
    }
  }, [activeTab, adminSubTab, storeSlug, token, isSuspendedAccountState]);

  useEffect(() => {
    if ((activeTab === 'catalog' || activeTab === 'about') && storeSlug && !isStoreOwner) {
      trackAnalytics('store_view');
    }
  }, [activeTab, storeSlug, isStoreOwner]);

  useEffect(() => {
    if (selectedFauna?.id && !isStoreOwner) {
      trackAnalytics('product_view', selectedFauna.id, selectedFauna.product_type);
    }
  }, [selectedFauna?.id, isStoreOwner]);

  const handleSwitchStore = async (targetSlug: string, overrideToken?: string) => {
    const { runHandleSwitchStore } = await import('./actions/mobileDeferredActions');
    return runHandleSwitchStore(actionCtxRef.current, targetSlug, overrideToken);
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
    if (e) e.preventDefault();
    const { runHandleCreateStoreSubmit } = await import('./actions/mobileDeferredActions');
    return runHandleCreateStoreSubmit(actionCtxRef.current, e);
  };

  const TICKET_CATEGORIES = [
    { value: 'compliance', label: 'Banding Kepatuhan & Akun', desc: 'Permohonan peninjauan kembali atas penangguhan atau pembekuan etalase', badge: 'Kepatuhan' },
    { value: 'billing', label: 'Pembayaran & Paket Pro', desc: 'Konfirmasi transfer, kupon promo, invoice, aktivasi paket', badge: 'Billing' },
    { value: 'technical', label: 'Kendala Teknis & Fitur', desc: 'Kendala upload, bug tampilan, masalah link katalog atau gambar', badge: 'Teknis' },
    { value: 'catalog_help', label: 'Bantuan Pengelolaan Katalog', desc: 'Panduan entri item (barang, jasa, digital, flora/fauna), varian, dan kategori', badge: 'Katalog' },
    { value: 'account', label: 'Kendala Akun & Profil', desc: 'Ubah password, Google login, profil katalog, atau username link', badge: 'Akun' },
    { value: 'general', label: 'Lainnya / Pertanyaan Umum', desc: 'Saran fitur, pertanyaan umum seputar platform Catavor', badge: 'Umum' },
  ];

  const TICKET_PRIORITIES = [
    { value: 'low', label: 'Rendah', desc: 'Informasi umum / bukan kendala mendesak', color: '#64748b' },
    { value: 'medium', label: 'Sedang', desc: 'Kendala standar yang perlu ditangani tim support', color: '#3b82f6' },
    { value: 'high', label: 'Tinggi', desc: 'Menghambat aktivitas atau akses halaman katalog', color: '#f59e0b' },
    { value: 'urgent', label: 'Mendesak', desc: 'Katalog tidak dapat diakses atau masalah darurat', color: '#ef4444' },
  ];

  const getTicketCategoryLabel = (val: string) => {
    const found = TICKET_CATEGORIES.find(c => c.value === val);
    return found ? found.label : (val === 'compliance' ? 'Banding Kepatuhan & Akun' : val === 'payment' ? 'Pembayaran & Paket Pro' : 'Kendala Teknis & Fitur');
  };

  

  const getTicketPriorityLabel = (val: string) => {
    const found = TICKET_PRIORITIES.find(p => p.value === val);
    return found ? found.label : 'Sedang';
  };

  

  

  // Support Ticket System State (Mobile)
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState<boolean>(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const ticketParam = urlParams.get('ticket') || sessionStorage.getItem('catavor_merchant_active_ticket_id');
        const cached = sessionStorage.getItem('catavor_merchant_active_ticket_data');
        if (ticketParam && cached) {
          const parsed = JSON.parse(cached);
          if (parsed && (String(parsed.id) === String(ticketParam) || (parsed.ticket_number && parsed.ticket_number.toLowerCase() === String(ticketParam).toLowerCase()))) {
            return parsed;
          }
        }
      } catch { }
    }
    return null;
  });
  const [isCreatingTicket, setIsCreatingTicket] = useState<boolean>(false);
  const [showOfficialContactSheet, setShowOfficialContactSheet] = useState<boolean>(false);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState<string>('');
  const [ticketPage, setTicketPage] = useState<number>(1);
  const [ticketTotalPages, setTicketTotalPages] = useState<number>(1);
  const [ticketTotalItems, setTicketTotalItems] = useState<number>(0);
  const [ticketLimit] = useState<number>(15);
  const [ticketMetrics, setTicketMetrics] = useState<{ total: number; active: number; resolved: number }>({ total: 0, active: 0, resolved: 0 });

  // Debounce ticketSearch input by 350ms to prevent mobile network spam
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTicketSearch(ticketSearch);
      setTicketPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [ticketSearch]);

  // Reset to page 1 on filter tab change
  useEffect(() => {
    setTicketPage(1);
  }, [ticketFilter]);
  const [ticketReplyText, setTicketReplyText] = useState<string>('');

  // Screenshot Attachment Upload States (Mobile)
  const [ticketNewAttachments, setTicketNewAttachments] = useState<TicketAttachment[]>([]);
  const [ticketReplyAttachments, setTicketReplyAttachments] = useState<TicketAttachment[]>([]);
  const prevTicketNewAttachmentsRef = useRef<TicketAttachment[]>([]);
  const prevTicketReplyAttachmentsRef = useRef<TicketAttachment[]>([]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketNewAttachmentsRef.current, ticketNewAttachments);
    prevTicketNewAttachmentsRef.current = ticketNewAttachments;
  }, [ticketNewAttachments]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current, ticketReplyAttachments);
    prevTicketReplyAttachmentsRef.current = ticketReplyAttachments;
  }, [ticketReplyAttachments]);
  useEffect(() => () => {
    revokeAttachmentBlobUrls(prevTicketNewAttachmentsRef.current);
    revokeAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current);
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
    const { runHandleSubmitCSAT } = await import('./actions/mobileDeferredActions');
    return runHandleSubmitCSAT(actionCtxRef.current, ticketId);
  };

  // In-App Document (PDF) Preview & Direct Download States (Best Practice)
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
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const { runHandleDownloadDocument } = await import('./actions/mobileDeferredActions');
    return runHandleDownloadDocument(actionCtxRef.current, att, e);
  };

  // In-App Support Attachment Lightbox State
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

  // Auto-populate appeal draft template whenever create ticket form is opened for a suspended store
  useEffect(() => {
    if (isCreatingTicket && (settings.dormancy_status === 'suspended' || settings.is_suspended)) {
      const appealSub = `Banding Kepatuhan: Peninjauan Pembekuan Profil Katalog (${settings.store_title || storeSlug || 'Profil Katalog'})`;
      const appealMsg = `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola profil katalog mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada profil katalog kami:\n- Nama Profil Katalog: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`;

      setNewTicketForm(prev => ({
        subject: (!prev.subject || !prev.subject.trim() || prev.subject.includes('Banding Kepatuhan')) ? appealSub : prev.subject,
        category: 'compliance',
        priority: 'high',
        message: (!prev.message || !prev.message.trim()) ? appealMsg : prev.message
      }));
    }
  }, [isCreatingTicket, settings.dormancy_status, settings.is_suspended, settings.store_title, storeSlug]);

  const prevTicketMessagesRef = useRef<Record<string, number>>({});
  const isFirstTicketLoadRef = useRef<boolean>(true);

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
    } catch { }
  };

  // Fetch tickets from backend API dengan mode silent untuk live background polling
  // Fetch tickets from backend API dengan dukungan server-side search, filtering, dan paginasi
  const fetchSupportTickets = async (silent: boolean = false, pageToFetch: number = ticketPage) => {
    const { runFetchSupportTickets } = await import('./actions/mobileDeferredActions');
    return runFetchSupportTickets(actionCtxRef.current, silent, pageToFetch);
  };

  // Fetch single ticket details with preloaded messages & attachments
  const fetchTicketDetails = async (ticketId: number | string) => {
    const { runFetchTicketDetails } = await import('./actions/mobileDeferredActions');
    return runFetchTicketDetails(actionCtxRef.current, ticketId);
  };

  mobileActiveTicketRef.current = selectedTicket?.id || null;
  mobileFetchTicketDetailsRef.current = fetchTicketDetails;
  mobileFetchSupportTicketsRef.current = fetchSupportTickets;

  // Helper: Ekstrak nomor atau ID tiket dari item notifikasi untuk Contextual Deep Linking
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

  // Best Practice: Navigasi langsung (Deep-Link) dari notifikasi ke detail chat tiket bantuan
  const handleNavigateToTicketFromNotif = (notifItem: any) => {
    const ticketRef = extractTicketFromNotif(notifItem);
    setAdminSubTab('help');
    setIsCreatingTicket(false);
    setSelectedNotification(null);
    const slug = getStoreSlug();

    if (ticketRef) {
      try {
        sessionStorage.setItem('catavor_merchant_active_ticket_id', String(ticketRef));
      } catch { }
      const found = tickets.find(t => String(t.id) === String(ticketRef) || String(t.ticket_number) === String(ticketRef));
      if (found) {
        setSelectedTicket(found);
        try {
          sessionStorage.setItem('catavor_merchant_active_ticket_data', JSON.stringify(found));
        } catch { }
        fetchTicketDetails(found.id);
      } else {
        fetchTicketDetails(ticketRef);
      }
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/help?ticket=${ticketRef}`);
      }
    } else {
      setSelectedTicket(null);
      try {
        sessionStorage.removeItem('catavor_merchant_active_ticket_id');
        sessionStorage.removeItem('catavor_merchant_active_ticket_data');
      } catch { }
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/help`);
      }
    }
  };

  // Helper: Parsing data komprehensif dari notifikasi moderasi kepatuhan (Trust & Safety Case Sheet)
  

  // Handler: Buka formulir edit / detail item dari notifikasi perbaikan item
  const handleOpenFixItem = async (notif: any) => {
    const { runHandleOpenFixItem } = await import('./actions/mobileDeferredActions');
    return runHandleOpenFixItem(actionCtxRef.current, notif);
  };

  const handleOpenAppealTicket = async (notifItem: any) => {
    const { runHandleOpenAppealTicket } = await import('./actions/mobileDeferredActions');
    return runHandleOpenAppealTicket(actionCtxRef.current, notifItem);
  };

  // Auto-select appeal ticket for suspended store when in help/appeal tab
  useEffect(() => {
    if (!isSuspendedAccountState || adminSubTab !== 'help' || selectedTicket || isCreatingTicket) return;
    if (tickets.length > 0) {
      const appealTck = tickets.find(t =>
        t.category === 'compliance' ||
        t.category === 'compliance_appeal' ||
        (t.subject || '').toLowerCase().includes('banding') ||
        (t.subject || '').toLowerCase().includes('suspend') ||
        (t.subject || '').toLowerCase().includes('pembekuan')
      ) || tickets[0];
      if (appealTck) {
        setSelectedTicket(appealTck);
        fetchTicketDetails(appealTck.id);
      }
    }
  }, [isSuspendedAccountState, adminSubTab, selectedTicket, isCreatingTicket, tickets]);

  useEffect(() => {
    if (!token) return;
    if (adminSubTab === 'help' || isSuspendedAccountState) {
      fetchSupportTickets(tickets.length > 0, ticketPage);
    }
  }, [adminSubTab, isSuspendedAccountState, token, debouncedTicketSearch, ticketFilter, ticketPage]);

  // Mobile Strict URL Guard: Suspended account can only access overview (/admin) or appeal chat (/admin/appeal)
  useEffect(() => {
    if (!isSuspendedAccountState || activeTab !== 'admin') return;

    if (adminSubTab !== 'menu' && adminSubTab !== 'help') {
      setAdminSubTab('menu');
    }

    const enforceSuspendedMobileRoute = () => {
      if (typeof window === 'undefined') return;
      const path = window.location.pathname.toLowerCase();
      if (isCatalogChooserRoute(path)) return;

      const slug = (storeSlug || getStoreSlug() || '').toLowerCase();
      const allowedBase = slug ? `/${slug}/admin` : '/admin';
      const allowedAppeal = `${allowedBase}/appeal`;

      const isAppealRoute = path === allowedAppeal || path.startsWith(`${allowedAppeal}/`) ||
        path.includes('/admin/appeal') || path.includes('/admin/banding') || path.includes('/admin/help');

      if (isAppealRoute) {
        setAdminSubTab(prev => (prev === 'help' ? prev : 'help'));
      } else {
        setAdminSubTab(prev => (prev === 'menu' ? prev : 'menu'));
        if (path !== allowedBase && !path.endsWith('/admin')) {
          window.history.replaceState({}, '', allowedBase);
        }
      }
    };

    enforceSuspendedMobileRoute();
    window.addEventListener('popstate', enforceSuspendedMobileRoute);
    return () => window.removeEventListener('popstate', enforceSuspendedMobileRoute);
  }, [isSuspendedAccountState, activeTab, adminSubTab, storeSlug]);

  // Polling santai fallback (45 detik saat tab bantuan aktif, data utama di-push secara instan via SSE)
  useEffect(() => {
    if (!token || adminSubTab !== 'help') return;

    const intervalMs = 45000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (selectedTicket?.id) {
        fetchTicketDetails(selectedTicket.id);
      }
      fetchSupportTickets(true, ticketPage);
    }, intervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && adminSubTab === 'help') {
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
  }, [adminSubTab, token, selectedTicket?.id, ticketPage, debouncedTicketSearch, ticketFilter]);

  // Auto-scroll ke pesan percakapan terbaru saat tiket baru dibuka atau pesan baru tiba
  useEffect(() => {
    if (!selectedTicket) {
      lastViewedTicketIdRef.current = null;
      lastMessagesCountRef.current = 0;
      if (adminSubTab === 'help') {
        try {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        } catch {
          window.scrollTo(0, 0);
        }
      }
      return;
    }

    const isNewTicket = selectedTicket.id !== lastViewedTicketIdRef.current;
    const isNewMessageAdded = (selectedTicket.messages?.length || 0) > lastMessagesCountRef.current;

    if (isNewTicket || isNewMessageAdded) {
      lastViewedTicketIdRef.current = selectedTicket.id;
      lastMessagesCountRef.current = selectedTicket.messages?.length || 0;
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    }
  }, [selectedTicket?.id, selectedTicket?.messages?.length, adminSubTab]);

  // Upload attachment helper for screenshots
  const handleUploadSupportAttachment = async (files: FileList | null, isReply: boolean = false) => {
    const { runHandleUploadSupportAttachment } = await import('./actions/mobileDeferredActions');
    return runHandleUploadSupportAttachment(actionCtxRef.current, files, isReply);
  };

  // Data tiket telah disaring dan diurutkan secara server-side
  const filteredTickets = useMemo(() => {
    return tickets;
  }, [tickets]);

  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);

  const fetchTicketsPing = useCallback(async () => {
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
    if (!token || isPlatformAdmin(adminUser) || isPlatformAdminPath) return;
    const now = Date.now();
    if (now - mobileLastTicketsPingTimeRef.current < 15000) {
      return;
    }
    mobileLastTicketsPingTimeRef.current = now;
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
      } else if (res.status === 403) {
        const d = await res.json().catch(() => ({}));
        if (mobileCheckAuthResponseRef.current) {
          mobileCheckAuthResponseRef.current(res, d);
        }
      }
    } catch { }
  }, [token, storeSlug]);

  mobileFetchTicketsPingRef.current = fetchTicketsPing;

  // Sync tickets ping for lightweight global unread badge on merchant dashboard & menu (Store-Scoped)
  useEffect(() => {
    fetchTicketsPing();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchTicketsPing();
    }, 60000);

    return () => clearInterval(interval);
  }, [fetchTicketsPing]);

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
    if (!isSuspendedAccountState) return { activeAppeal: null, hasAdminReply: false, unreadCount: 0, caseId: currentSuspensionCaseId };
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
    if (!isMarkedReadInSession && !(adminSubTab === 'help' && selectedTicket?.id === appeal.id)) {
      // Hitung hanya pesan belum dibaca yang berasal dari real admin manusia
      const unreadFromRealAdmin = msgs.filter(m => isRealHumanAdminMessage(m) && !m.read_at).length;
      if (unreadFromRealAdmin > 0) {
        unreadCount = unreadFromRealAdmin;
      } else if (hasAdminReply && typeof appeal.unread_count === 'number' && appeal.unread_count > 0) {
        unreadCount = appeal.unread_count;
      }
    }

    return { activeAppeal: appeal, hasAdminReply, unreadCount, caseId: currentSuspensionCaseId };
  }, [isSuspendedAccountState, tickets, userStores, storeSlug, settings.dormancy_suspended_at, supportUnreadCount, currentSuspensionCaseId, adminSubTab, selectedTicket?.id]);

  const [isStartingAppeal, setIsStartingAppeal] = useState(false);

  const handleStartOrOpenAppeal = async () => {
    const { runHandleStartOrOpenAppeal } = await import('./actions/mobileDeferredActions');
    return runHandleStartOrOpenAppeal(actionCtxRef.current);
  };

  // Auto-redirect to active appeal chat if suspended store enters create ticket view
  useEffect(() => {
    if (isSuspendedAccountState && isCreatingTicket && suspendedAppealInfo.activeAppeal) {
      setSelectedTicket(suspendedAppealInfo.activeAppeal);
      fetchTicketDetails(suspendedAppealInfo.activeAppeal.id);
      setIsCreatingTicket(false);
      const slug = storeSlug || getStoreSlug();
      if (slug) window.history.replaceState({}, '', `/${slug}/admin/appeal`);
    }
  }, [isSuspendedAccountState, isCreatingTicket, suspendedAppealInfo.activeAppeal?.id]);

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

  const [presetModalData, setPresetModalData] = useState<{
    key: 'physical' | 'digital' | 'fauna' | 'service' | 'food' | 'property' | 'general'
    title: string
    desc: string
    sampleCategories: string[]
  } | null>(null)

  const [faunaToDelete, setFaunaToDelete] = useState<Fauna | null>(null)

  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginFieldErrors, setLoginFieldErrors] = useState<FieldErrors<'email' | 'password'>>({})
  const [createStoreFieldErrors, setCreateStoreFieldErrors] = useState<FieldErrors<'store_name' | 'store_slug'>>({})
  const [settingsFieldErrors, setSettingsFieldErrors] = useState<FieldErrors<string>>({})
  const [ticketFieldErrors, setTicketFieldErrors] = useState<FieldErrors<'subject' | 'message'>>({})
  const [profileFieldErrors, setProfileFieldErrors] = useState<FieldErrors<'name'>>({})
  const [paymentProofError, setPaymentProofError] = useState<string | null>(null)
  const [mfaChallenge, setMfaChallenge] = useState<{ challenge: string; email: string; slug: string } | null>(null)
  const [mfaSetupPending, setMfaSetupPending] = useState<{ setupToken: string; email: string; slug: string } | null>(null)
  const [mfaStepUpAction, setMfaStepUpAction] = useState<{
    email: string;
    execute: (code: string, factorType: MFAChallengeFactor) => Promise<void>;
  } | null>(null)
  const [loginRedirectPortal, setLoginRedirectPortal] = useState<string | null>(null)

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

  const [isChangingTypeInEditor, setIsChangingTypeInEditor] = useState<boolean>(false)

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

  const resetCrudState = (type: ItemCategoryType = 'physical') => {
    // Revoke any pending ObjectURLs to prevent browser memory leaks
    if (crudImages && Array.isArray(crudImages)) {
      crudImages.forEach(img => {
        if (img && img.startsWith('blob:')) {
          try { URL.revokeObjectURL(img); } catch { }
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
    setIsChangingTypeInEditor(false);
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
  const [activeLightboxImage, setActiveLightboxImage] = useState<string | null>(null)
  const [showPurchaseOptions, setShowPurchaseOptions] = useState<boolean>(false)
  const [showRekberExplainerModal, setShowRekberExplainerModal] = useState<boolean>(false)
  const [showMarketplacesSubMenu, setShowMarketplacesSubMenu] = useState<boolean>(false)
  const [lightboxIndex, setLightboxIndex] = useState<number>(0)

  // Gesture swipe states for hero gallery
  const heroTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const heroSwipedRef = useRef<boolean>(false);
  const [heroDragOffset, setHeroDragOffset] = useState<number>(0);
  const [isHeroDragging, setIsHeroDragging] = useState<boolean>(false);

  // Multi-image management states (Deferred Upload with Instant Blob Previews)
  const MAX_PRODUCT_PHOTOS = 10
  const [crudImages, setCrudImages] = useState<string[]>([''])
  const [crudImageFiles, setCrudImageFiles] = useState<(File | null)[]>([null])
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null)
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0)
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)
  const [isBatchUploading, setIsBatchUploading] = useState<boolean>(false)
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

  // Settings Form State
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(() => ({
    whatsapp_number: '',
    store_slogan: '',
    promo_banner: '',
    articles_enabled: '1',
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
  const [mobileSettingsTab, setMobileSettingsTabState] = useState<'menu' | 'general' | 'contact' | 'about' | 'theme' | 'master' | 'domain' | 'security' | 'danger' | 'account'>('menu')

  const setMobileSettingsTab = (tab: 'menu' | 'general' | 'contact' | 'about' | 'theme' | 'master' | 'domain' | 'security' | 'danger' | 'account') => {
    setMobileSettingsTabState(tab);
    try {
      if (tab === 'menu') {
        sessionStorage.removeItem('catavor_last_mobile_settings_tab');
      } else {
        sessionStorage.setItem('catavor_last_mobile_settings_tab', tab);
      }
    } catch (e) { }
  };

  const [mobileAccountSubTab, setMobileAccountSubTab] = useState<'menu' | 'profile' | 'devices' | 'audit_logs' | 'danger'>('menu');

  const isMobileAuditLogsVisible = Boolean(
    token &&
    activeTab === 'admin' &&
    !isSuspendedAccountState &&
    !isPlatformAdminPathname() &&
    storeSlug &&
    !isReservedStoreSlug(storeSlug) &&
    (adminSubTab === 'audit_logs' ||
      (adminSubTab === 'settings' && mobileSettingsTab === 'account' && mobileAccountSubTab === 'audit_logs'))
  );
  const prevMobileAuditLogsKeyRef = useRef<string>('');

  useEffect(() => {
    if (!isMobileAuditLogsVisible) {
      prevMobileAuditLogsKeyRef.current = '';
      return;
    }
    const activeKey = `${storeSlug || ''}:${token || ''}`;
    if (prevMobileAuditLogsKeyRef.current !== activeKey) {
      prevMobileAuditLogsKeyRef.current = activeKey;
      fetchActivityLogs(1, false, activityCategory, activitySearch);
    }
  }, [isMobileAuditLogsVisible, storeSlug, token, activityCategory, activitySearch, fetchActivityLogs]);

  // Intercept back actions for open overlays/modals (conforming to AGENTS.md Rule 2)
  useModalBackHandler({ isOpen: showLightbox, onClose: () => setShowLightbox(false), modalId: 'lightbox' });
  useModalBackHandler({ isOpen: Boolean(activeLightboxImage), onClose: () => setActiveLightboxImage(null), modalId: 'single-image-lightbox' });
  useModalBackHandler({ isOpen: Boolean(attachmentLightbox?.isOpen), onClose: closeAttachmentLightbox, modalId: 'support-attachment-lightbox' });
  useModalBackHandler({ isOpen: showPurchaseOptions, onClose: () => setShowPurchaseOptions(false), modalId: 'purchase-options' });
  useModalBackHandler({ isOpen: Boolean(actionMenuData), onClose: () => setActionMenuData(null), modalId: 'action-menu' });
  useModalBackHandler({ isOpen: showStoreSwitcherModal, onClose: handleCloseStoreChooserModal, modalId: 'store-switcher' });
  useModalBackHandler({ isOpen: showCreateStoreModal, onClose: () => setShowCreateStoreModal(false), modalId: 'create-store' });
  useModalBackHandler({ isOpen: showCategorySheet, onClose: () => setShowCategorySheet(false), modalId: 'category-sheet' });
  useModalBackHandler({ isOpen: showSortSheet, onClose: () => setShowSortSheet(false), modalId: 'sort-sheet' });
  useModalBackHandler({ isOpen: showFilterSheet, onClose: () => setShowFilterSheet(false), modalId: 'filter-sheet' });
  useModalBackHandler({ isOpen: showAdminFilterSheet, onClose: () => setShowAdminFilterSheet(false), modalId: 'admin-filter-sheet' });
  const exitProductTypeSelectorRef = useRef<() => void>(() => {});
  useModalBackHandler({ isOpen: showProductTypeSelector, onClose: () => exitProductTypeSelectorRef.current(), modalId: 'product-type-selector', disabled: view !== 'fauna-editor' });
  useModalBackHandler({ isOpen: showRegOTPModal, onClose: () => setShowRegOTPModal(false), modalId: 'mobile-reg-otp-modal' });
  useModalBackHandler({ isOpen: showForgotPasswordModal, onClose: () => setShowForgotPasswordModal(false), modalId: 'mobile-forgot-password-modal' });
  useModalBackHandler({ isOpen: Boolean(reportModalData), onClose: () => setReportModalData(null), modalId: 'report-modal' });
  useModalBackHandler({ isOpen: showRekberExplainerModal, onClose: () => setShowRekberExplainerModal(false), modalId: 'rekber-explainer' });
  useModalBackHandler({ isOpen: Boolean(crudDropdownPicker), onClose: () => setCrudDropdownPicker(null), modalId: 'crud-dropdown-picker' });
  useModalBackHandler({ isOpen: Boolean(faunaToDelete), onClose: () => setFaunaToDelete(null), modalId: 'mobile-fauna-delete-confirm' });
  useModalBackHandler({ isOpen: Boolean(deleteMasterModalData), onClose: () => setDeleteMasterModalData(null), modalId: 'mobile-master-delete-confirm' });
  useModalBackHandler({ isOpen: Boolean(renameMasterModalData), onClose: () => setRenameMasterModalData(null), modalId: 'mobile-master-rename-sheet' });
  useModalBackHandler({ isOpen: Boolean(presetModalData), onClose: () => setPresetModalData(null), modalId: 'mobile-master-preset-sheet' });

  // Shared Mobile Bottom Sheet Drag State for Admin Confirmation Sheets
  const [adminSheetDragY, setAdminSheetDragY] = useState(0);
  const [isAdminSheetDragging, setIsAdminSheetDragging] = useState(false);
  const adminSheetStartYRef = useRef(0);
  const createAdminSheetDragHandlers = (onDismiss: () => void) => ({
    onTouchStart: (e: React.TouchEvent) => {
      adminSheetStartYRef.current = e.touches[0].clientY;
      setIsAdminSheetDragging(true);
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (!isAdminSheetDragging) return;
      const delta = e.touches[0].clientY - adminSheetStartYRef.current;
      setAdminSheetDragY(delta);
    },
    onTouchEnd: () => {
      if (!isAdminSheetDragging) return;
      setIsAdminSheetDragging(false);
      if (adminSheetDragY > 70) {
        onDismiss();
      }
      setAdminSheetDragY(0);
    }
  });

  // Mobile Discard Confirmation Sheet State
  const [showDiscardConfirmSheet, setShowDiscardConfirmSheet] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: showDiscardConfirmSheet,
    onClose: () => setShowDiscardConfirmSheet(false),
    modalId: 'mobile-discard-confirmation'
  });

  // Mobile Checkout Cancel Registration Confirmation Bottom Sheet
  const [showMobileCancelModal, setShowMobileCancelModal] = useState<boolean>(false);
  const [cancelDragY, setCancelDragY] = useState(0);
  const [isCancelDragging, setIsCancelDragging] = useState(false);
  const [isClosingCancelModal, setIsClosingCancelModal] = useState(false);
  const cancelTouchStartY = useRef(0);
  const cancelDragYRef = useRef(0);

  useEffect(() => {
    cancelDragYRef.current = cancelDragY;
  }, [cancelDragY]);

  const closeCancelModalWithAnimation = useCallback(() => {
    setIsClosingCancelModal(true);
    setIsCancelDragging(false);
    setTimeout(() => {
      setShowMobileCancelModal(false);
      setIsClosingCancelModal(false);
      setCancelDragY(0);
      cancelDragYRef.current = 0;
    }, 230);
  }, []);

  const handleCancelDragStart = (clientY: number) => {
    if (isClosingCancelModal) return;
    cancelTouchStartY.current = clientY;
    setIsCancelDragging(true);
  };

  const handleCancelDragMove = useCallback((clientY: number) => {
    const delta = clientY - cancelTouchStartY.current;
    // Clamp upward drag at 0 so the sheet never detaches from the bottom of the screen
    setCancelDragY(delta > 0 ? delta : 0);
  }, []);

  const handleCancelDragEnd = useCallback(() => {
    setIsCancelDragging(false);
    if (cancelDragYRef.current > 70) {
      closeCancelModalWithAnimation();
    } else {
      setCancelDragY(0);
      cancelDragYRef.current = 0;
    }
  }, [closeCancelModalWithAnimation]);

  // Window-level listeners during active drag to guarantee fluid gesture tracking across viewport
  useEffect(() => {
    if (!isCancelDragging) return;

    const onWindowMouseMove = (e: MouseEvent) => {
      handleCancelDragMove(e.clientY);
    };
    const onWindowMouseUp = () => {
      handleCancelDragEnd();
    };
    const onWindowTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        handleCancelDragMove(e.touches[0].clientY);
      }
    };
    const onWindowTouchEnd = () => {
      handleCancelDragEnd();
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('touchmove', onWindowTouchMove, { passive: true });
    window.addEventListener('touchend', onWindowTouchEnd);
    window.addEventListener('touchcancel', onWindowTouchEnd);

    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('touchmove', onWindowTouchMove);
      window.removeEventListener('touchend', onWindowTouchEnd);
      window.removeEventListener('touchcancel', onWindowTouchEnd);
    };
  }, [isCancelDragging, handleCancelDragMove, handleCancelDragEnd]);

  useModalBackHandler({
    isOpen: showMobileCancelModal,
    onClose: closeCancelModalWithAnimation,
    modalId: 'mobile-cancel-registration'
  });

  // Mobile Archive / Unarchive Confirmation Modal State
  const [archiveConfirmModal, setArchiveConfirmModal] = useState<{
    item: Fauna;
    targetActive: boolean;
  } | null>(null);

  useModalBackHandler({
    isOpen: Boolean(archiveConfirmModal),
    onClose: () => setArchiveConfirmModal(null),
    modalId: 'mobile-archive-confirmation'
  });

  // Mobile Catalog Data Export Sheet State & Gesture
  const [showExportSheet, setShowExportSheet] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');
  const [isExportingCatalog, setIsExportingCatalog] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: showExportSheet,
    onClose: () => {
      closeSheetWithAnimation('export_catalog');
    },
    modalId: 'mobile-catalog-export-sheet'
  });

  const handleExportCatalog = useCallback(async (format: 'csv' | 'json' = 'csv') => {
    const slug = storeSlug || getStoreSlug() || '';
    if (!token) {
      showToast('Sesi login tidak ditemukan', 'error');
      return;
    }
    if (isExportingCatalog) return;
    setIsExportingCatalog(true);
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
      setShowExportSheet(false);
      showToast(`Data item katalog (${format.toUpperCase()}) berhasil diunduh!`);
    } catch {
      showToast(`Gagal mengunduh berkas ekspor ${format.toUpperCase()}`, 'error');
    } finally {
      setIsExportingCatalog(false);
    }
  }, [storeSlug, token, isExportingCatalog]);

  const openArchiveConfirmModal = (item: Fauna, targetActive: boolean) => {
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast?.('Operasional toko sedang dibekukan sementara.', 'error');
      return;
    }
    setArchiveConfirmModal({ item, targetActive });
  };

  const handleToggleActiveStatus = async (item: Fauna, newActive: boolean) => {
    const { runHandleToggleActiveStatus } = await import('./actions/mobileDeferredActions');
    return runHandleToggleActiveStatus(actionCtxRef.current, item, newActive);
  };

  const handleMobileConfirmSaveAndExit = () => {
    setShowDiscardConfirmSheet(false);
    handleFaunaSubmit({ preventDefault: () => { } } as React.FormEvent);
  };

  const handleMobileConfirmDiscardAndExit = () => {
    setShowDiscardConfirmSheet(false);
    resetCrudState('physical');
    setView('tabs');
    setActiveTab('admin');
    setAdminSubTab('items');
    setShowProductTypeSelector(false);
    showToast('Perubahan dibatalkan.', 'info');
    const slug = storeSlug || getStoreSlug() || '';
    if (slug) {
      window.history.replaceState({}, '', `/${slug}/admin/items`);
    }
  };

  const [customDomainInput, setCustomDomainInput] = useState<string>('');
  const [customDomainLoading, setCustomDomainLoading] = useState<boolean>(false);

  useEffect(() => {
    if (storeQuota?.custom_domain) {
      setCustomDomainInput(storeQuota.custom_domain);
    }
  }, [storeQuota?.custom_domain]);

  const handleCustomDomainSave = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleCustomDomainSave } = await import('./actions/mobileDeferredActions');
    return runHandleCustomDomainSave(actionCtxRef.current, e);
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
    } catch (e) { }
  };

  // Multi-Tenant Store Theme Syncing Engine (Strictly scoped to Unique Store Routes)
  useEffect(() => {
    const currentActiveSlug = getStoreSlug() || (window.location.pathname.toLowerCase().includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : null);
    if (currentActiveSlug) {
      const activeTheme = (settings as any)?.store_theme || (settingsForm as any)?.store_theme || adminUser?.store_theme || 'navy';
      document.documentElement.setAttribute('data-theme', activeTheme);
      document.body.setAttribute('data-theme', activeTheme);
    } else {
      // Non-store routes (Landing Portal, Login, Register, Terms & Policy Pages) enforce default platform theme
      document.documentElement.setAttribute('data-theme', 'navy');
      document.body.setAttribute('data-theme', 'navy');
    }
  }, [storeSlug, (settings as any)?.store_theme, (settingsForm as any)?.store_theme, adminUser?.store_theme]);

  // Admin Profile SubTab & State (Mobile)
  const [profileSubTab, setProfileSubTab] = useState<'info' | 'logs'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = (urlParams.get('tab') || '').toLowerCase();
      const sub = (urlParams.get('sub') || '').toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (['audit_logs', 'audit', 'logs', 'riwayat'].includes(tab) || ['audit_logs', 'audit', 'logs'].includes(sub) || path.includes('/admin/audit-logs')) {
        return 'logs';
      }
    }
    return 'info';
  });

  // Profile Form State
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

  // Store Slug Management & Validation State (Mobile)
  const [settingsSlug, setSettingsSlug] = useState<string>('');
  const [slugCheckStatus, setSlugCheckStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'current'>('idle');
  const [slugCheckMessage, setSlugCheckMessage] = useState<string>('');
  const [showSlugConfirmModal, setShowSlugConfirmModal] = useState<boolean>(false);

  useModalBackHandler({ isOpen: showSlugConfirmModal, onClose: () => setShowSlugConfirmModal(false), modalId: 'mobile-slug-confirm-sheet' });

  useEffect(() => {
    const initialSlug = (settings as any)?.slug || storeSlug || '';
    if (initialSlug && !settingsSlug) {
      setSettingsSlug(initialSlug);
    }
  }, [settings, storeSlug]);

  useEffect(() => {
    const raw = settingsSlug.trim().toLowerCase();
    const currentSlug = ((settings as any)?.slug || storeSlug || '').toLowerCase();

    if (!raw) {
      setSlugCheckStatus('idle');
      setSlugCheckMessage('');
      return;
    }

    if (raw === currentSlug) {
      setSlugCheckStatus('current');
      setSlugCheckMessage('Tautan saat ini');
      return;
    }

    if (raw.length < 3) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Minimal 3 karakter');
      return;
    }

    if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(raw)) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Hanya huruf kecil, angka, & tanda hubung');
      return;
    }

    const timer = setTimeout(async () => {
      setSlugCheckStatus('checking');
      setSlugCheckMessage('Memeriksa ketersediaan...');
      try {
        const res = await fetch(`${API_BASE}/stores/check-slug/${encodeURIComponent(raw)}`);
        const data = await res.json();
        if (data.available) {
          setSlugCheckStatus('available');
          setSlugCheckMessage('Tersedia!');
        } else {
          setSlugCheckStatus('taken');
          setSlugCheckMessage(data.message || 'Tautan sudah digunakan');
        }
      } catch (err) {
        setSlugCheckStatus('idle');
        setSlugCheckMessage('');
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [settingsSlug, (settings as any)?.slug, storeSlug]);

  const [crudLoading, setCrudLoading] = useState<boolean>(false)
  const [crudError, setCrudError] = useState<string | null>(null)
  const [inlineStoreWaNumber, setInlineStoreWaNumber] = useState<string>('')
  const [inlineStoreWaError, setInlineStoreWaError] = useState<string | null>(null)
  const inlineStoreWaInputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    setInlineStoreWaError(null)
    if (view !== 'fauna-editor') {
      setInlineStoreWaNumber('')
    }
  }, [view, editId, crudMode])

  // Detect URL path on mount
  // Detect & parse URL path on mount (Mobile)
  useEffect(() => {
    const path = window.location.pathname.toLowerCase();

    // Canonical redirect: /catavor or /catavor/ always routes cleanly to platform landing page (/)
    if (path === '/catavor' || path === '/catavor/') {
      window.history.replaceState({}, '', '/');
      setStoreSlug(null);
      setPortalTab('home');
      return;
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
        } catch { }
        window.history.replaceState({ tab: 'login' }, '', '/login');
        return;
      }

      let parsedStores: any[] = [];
      try {
        const raw = localStorage.getItem('catavor_stores');
        if (raw) parsedStores = JSON.parse(raw);
      } catch { }
      if (!parsedStores.length && (adminUser as any)?.stores?.length) {
        parsedStores = (adminUser as any).stores;
      }
      parsedStores = parsedStores.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);

      if (parsedStores.length === 1 && parsedStores[0]?.slug) {
        const singleSlug = parsedStores[0].slug;
        try {
          sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
          localStorage.setItem('catavor_active_slug', singleSlug);
        } catch { }
        setShowStoreSwitcherModal(false);
        setIsFirstTimeLogin(false);
        setStoreSlug(singleSlug);
        setView('tabs');
        setActiveTab('admin');
        setAdminSubTab('menu');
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

    if (path === '/login') {
      const savedToken = token || getClientSessionMarker();
      if (savedToken) {
        const savedUserStr = localStorage.getItem('catavor_user');
        let u: any = adminUser;
        if (!u && savedUserStr) {
          try { u = JSON.parse(savedUserStr); } catch { }
        }
        if (isPlatformAdmin(u)) {
          setActiveTab('admin');
          setStoreSlug(null);
          setPortalTab('home');
          window.history.replaceState({}, '', '/admin?tab=dashboard');
          return;
        }
        const targetSlug = resolveActiveStoreSlug() || u?.store_slug || localStorage.getItem('catavor_active_slug');
        if (targetSlug && !isReservedStoreSlug(targetSlug)) {
          setStoreSlug(targetSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
          setPortalTab('home');
          window.history.replaceState({}, '', `/${targetSlug}/admin`);
          loadData(targetSlug);
          return;
        } else {
          setPortalTab('home');
          window.history.replaceState({}, '', '/catalogs');
          return;
        }
      }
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
          setView('tabs');
          setActiveTab('admin');
          setStoreSlug(null);
          setPortalTab('home');
          window.history.replaceState({}, '', dest);
          return;
        } else if (pathOnly !== '/catalogs' && pathOnly !== '/admin' && pathOnly !== '/') {
          const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
          setStoreSlug(targetSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('subscription');
          setPortalTab('home');
          window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin/subscription${planQuery}`));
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

      // Render onboarding gate on /checkout cleanly without overwriting URL when Step 1 & 2 draft is missing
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
          setView('tabs');
          setActiveTab('admin');
          setStoreSlug(null);
          setPortalTab('home');
          window.history.replaceState({}, '', dest);
          return;
        } else if (pathOnly !== '/catalogs' && pathOnly !== '/admin' && pathOnly !== '/') {
          const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
          setStoreSlug(targetSlug);
          setView('tabs');
          setActiveTab('admin');
          if (urlPlan && (urlPlan === 'pro_starter' || urlPlan === 'pro_business')) {
            setAdminSubTab('subscription');
            window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin/subscription${planQuery}`));
          } else {
            setAdminSubTab('menu');
            window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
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

    const cleanPath = (path || '').split('?')[0].toLowerCase().trim().replace(/\/+$/, '') || '/';
    const isPlatformAdminPath = !isCatalogChooserRoute(cleanPath) && (cleanPath === '/admin' || cleanPath.startsWith('/admin/') || cleanPath === '/platform' || cleanPath.startsWith('/platform/') || cleanPath === '/ops' || cleanPath.startsWith('/ops/'));

    if (isPlatformAdminPath) {
      setStoreSlug(null);
      if (token && isPlatformAdmin(adminUser)) {
        setView('tabs');
        setActiveTab('admin');
        setPortalTab('home');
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
              } catch { }
              if (!userStoresList.length && Array.isArray((adminUser as any)?.stores)) {
                userStoresList = (adminUser as any).stores;
              }
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                const targetSlug = userStoresList[0].slug;
                setStoreSlug(targetSlug);
                setView('tabs');
                setActiveTab('admin');
                setAdminSubTab('menu');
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
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
              window.history.replaceState({}, '', dest);
              loadData(targetSlug);
              return;
            }
          } else {
            const fallbackSlug = (adminUser as any)?.store_slug || (adminUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
            if (fallbackSlug) {
              setStoreSlug(fallbackSlug);
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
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
          try { u = JSON.parse(savedUserStr); } catch { }
        }
        const requestedSlug = path !== '/login' ? path.split('/').filter(Boolean)[0] : null;
        const redirectUrl = resolveAuthenticatedRedirect(u, requestedSlug);
        const pathOnly = redirectUrl.split('?')[0];
        if (pathOnly === '/admin') {
          if (isPlatformAdmin(u)) {
            setView('tabs');
            setActiveTab('admin');
            setStoreSlug(null);
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
            return;
          } else {
            const fallbackSlug = (u as any)?.store_slug || (u as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
            if (fallbackSlug) {
              const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
              setStoreSlug(fallbackSlug);
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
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
          } catch { }
          if (!userStoresList.length && Array.isArray(u?.stores)) {
            userStoresList = u.stores;
          }
          userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
          if (userStoresList.length === 1 && userStoresList[0]?.slug) {
            const targetSlug = userStoresList[0].slug;
            const targetUrl = appendViewParam(`/${targetSlug}/admin`);
            setStoreSlug(targetSlug);
            setView('tabs');
            setActiveTab('admin');
            setAdminSubTab('menu');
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
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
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
            setActiveTab('admin');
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
        } catch { }
      }
    }

    const savedToken = token || getClientSessionMarker();
    const savedUserStr = localStorage.getItem('catavor_user');
    const savedStoresRaw = localStorage.getItem('catavor_stores');
    let parsedStores: any[] = [];
    try {
      parsedStores = savedStoresRaw ? JSON.parse(savedStoresRaw) : [];
    } catch { }

    let isSuper = false;
    if (savedUserStr) {
      try {
        const u = JSON.parse(savedUserStr);
        if (isPlatformAdmin(u)) isSuper = true;
      } catch { }
    }

    // Access Guard for /{slug}/admin: Prevent accessing without prior catalog profile selection
    if (path.includes('/admin') && !isPlatformAdminPath) {
      if (!savedToken) {
        setPortalTab('login');
        try {
          sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: window.location.pathname + window.location.search }));
        } catch { }
        window.history.replaceState({ tab: 'login' }, '', '/login');
        return;
      }

      if (!isSuper) {
        if (parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch { }
          if (slug && slug.toLowerCase() !== singleSlug.toLowerCase()) {
            window.history.replaceState({}, '', `/${singleSlug}/admin`);
            slug = singleSlug;
          }
        } else if (parsedStores.length > 1) {
          const selectedSlug = sessionStorage.getItem('catavor_active_slug_selected');
          const activeSlug = localStorage.getItem('catavor_active_slug');
          const isMatch = Boolean(slug && parsedStores.some(s => s.slug.toLowerCase() === slug!.toLowerCase()));
          // Terima akses bila slug URL valid & milik user. sessionStorage ('selected')
          // hanya penanda opsional — KOSONG setelah refresh/tab baru dan TIDAK boleh
          // memaksa redirect (fix: refresh multi-store).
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
          } catch { }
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
          setActiveTab('admin');
          const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
          const isSupportQuery = ['support', 'help', 'bantuan', 'tickets', 'chat'].includes(rawTabParam) || Boolean(urlParams.get('ticket'));
          const isSubQuery = ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing'].includes(rawTabParam) || urlParams.get('view') === 'orders' || urlParams.has('order') || urlParams.has('proof');
          const pageSub = parts[2] || urlParams.get('sub') || (isSupportQuery ? 'help' : null) || (isSubQuery ? 'subscription' : null) || urlParams.get('tab');
          const subSub = parts[3];
          const paramId = parts[4];

          if (pageSub === 'items') {
            setAdminSubTab('items');
            if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
              const prodType = parts[4];
              if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(prodType)) {
                if (view !== 'fauna-editor') {
                  resetCrudState(prodType as any);
                  setCrudMode('create');
                  setView('fauna-editor');
                }
                setShowProductTypeSelector(false);
              } else {
                setShowProductTypeSelector(true);
                setView('product-type-selector');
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
              setView('fauna-editor');
              setShowProductTypeSelector(false);
            } else {
              setView('tabs');
              setShowProductTypeSelector(false);
            }
          } else if (pageSub === 'settings') {
            setAdminSubTab('settings');
            setView('tabs');
            const sec = subSub || urlParams.get('section');
            let mappedSec = sec ? sec.toLowerCase().trim() : '';
            if (mappedSec === 'social') mappedSec = 'contact';
            if (mappedSec === 'features') mappedSec = 'general';
            if (['general', 'contact', 'about', 'theme', 'master', 'domain'].includes(mappedSec)) {
              setMobileSettingsTab(mappedSec as any);
            } else if (['account', 'akun', 'keamanan', 'security', 'danger', 'profile', 'devices', 'audit-logs'].includes(mappedSec)) {
              setMobileSettingsTab('account');
              const fourth = parts[4]?.toLowerCase();
              if (fourth === 'profile' || mappedSec === 'profile') setMobileAccountSubTab('profile');
              else if (fourth === 'devices' || mappedSec === 'security' || mappedSec === 'devices') setMobileAccountSubTab('devices');
              else if (fourth === 'audit-logs' || fourth === 'logs' || mappedSec === 'audit-logs') { setMobileAccountSubTab('audit_logs'); fetchActivityLogs(1, false); }
              else if (fourth === 'danger' || mappedSec === 'danger') setMobileAccountSubTab('danger');
              else setMobileAccountSubTab('menu');
            } else {
              setMobileSettingsTab('menu');
              setMobileAccountSubTab('menu');
            }
          } else if (pageSub === 'analytics' || pageSub === 'analisis' || pageSub === 'statistik') {
            setAdminSubTab('analytics');
            setView('tabs');
          } else if (pageSub === 'ads' || pageSub === 'promotions' || pageSub === 'promosi' || pageSub === 'iklan') {
            setAdminSubTab(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'menu');
            setView('tabs');
          } else if (pageSub === 'profile') {
            const profileSub = (subSub || urlParams.get('sub') || '').toLowerCase();
            if (profileSub === 'security' || profileSub === 'devices' || profileSub === 'keamanan') {
              setAdminSubTab('settings');
              setMobileSettingsTab('account');
              setMobileAccountSubTab('devices');
            } else if (profileSub === 'logs' || profileSub === 'audit_logs' || profileSub === 'audit-logs') {
              setAdminSubTab('settings');
              setMobileSettingsTab('account');
              setMobileAccountSubTab('audit_logs');
              fetchActivityLogs(1, false);
            } else if (profileSub === 'danger' || profileSub === 'bahaya') {
              setAdminSubTab('settings');
              setMobileSettingsTab('account');
              setMobileAccountSubTab('danger');
            } else {
              setAdminSubTab('profile');
            }
            setView('tabs');
          } else if (pageSub === 'policies') {
            setAdminSubTab('policies');
            setView('tabs');
          } else if (pageSub === 'notifications') {
            setAdminSubTab('notifications');
            setView('tabs');
          } else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan') {
            setAdminSubTab('subscription');
            setView('tabs');
            const viewParam = (urlParams.get('view') || urlParams.get('sub') || (subSub ? subSub.toLowerCase() : null) || '').toLowerCase();
            if (viewParam === 'checkout') {
              setMobileSubPageView('checkout');
            } else if (viewParam === 'downgrade' || viewParam === 'downgrade_confirm') {
              setMobileSubPageView('downgrade_confirm');
            } else if (['orders', 'history', 'tagihan', 'riwayat', 'billing'].includes(viewParam) || ['orders', 'riwayat', 'tagihan'].includes(pageSub) || urlParams.has('order') || urlParams.has('proof')) {
              setMobileSubPageView('orders');
            } else {
              setMobileSubPageView('plans');
            }
          } else if (pageSub === 'help' || pageSub === 'bantuan' || pageSub === 'support') {
            setAdminSubTab('help');
            setView('tabs');
            if (subSub === 'new' || subSub === 'create' || urlParams.get('action') === 'new' || urlParams.get('ticket') === 'new') {
              setIsCreatingTicket(true);
              setSelectedTicket(null);
            } else {
              setIsCreatingTicket(false);
              const ticketParam = urlParams.get('ticket') || sessionStorage.getItem('catavor_merchant_active_ticket_id') || (subSub && subSub !== 'new' && subSub !== 'create' ? subSub : null);
              if (ticketParam) {
                const savedTickets = (() => {
                  try {
                    const s = localStorage.getItem('catavor_support_tickets');
                    return s ? JSON.parse(s) : INITIAL_TICKETS;
                  } catch {
                    return INITIAL_TICKETS;
                  }
                })();
                const found = savedTickets.find((t: any) => String(t.id).toLowerCase() === ticketParam.toLowerCase() || (t.ticket_number && t.ticket_number.toLowerCase() === ticketParam.toLowerCase()));
                if (found) {
                  setSelectedTicket(found);
                }
                fetchTicketDetails(ticketParam);
              } else {
                setSelectedTicket(null);
              }
            }
          } else if (pageSub === 'audit_logs' || pageSub === 'audit-logs' || pageSub === 'logs' || pageSub === 'riwayat-log' || pageSub === 'riwayat-aktivitas' || pageSub === 'activity-logs') {
            setAdminSubTab('audit_logs');
            setView('tabs');
            fetchActivityLogs(1, false);
          } else if (pageSub === 'rbac' || pageSub === 'permissions' || pageSub === 'hak-akses' || pageSub === 'staf') {
            setAdminSubTab('rbac');
            setView('tabs');
          } else if (pageSub === 'share' || pageSub === 'qrcode' || pageSub === 'qr') {
            setAdminSubTab('share');
            setView('tabs');
          } else {
            setAdminSubTab('menu');
            setView('tabs');
          }
        } else if (sub === 'about') {
          setActiveTab('about');
          if (subArg === 'share' || subArg === 'qrcode' || subArg === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
            setAboutSubView('qrcode');
          } else {
            setAboutSubView('main');
          }
        } else if (sub === 'share' || sub === 'qrcode' || sub === 'qr') {
          setActiveTab('about');
          setAboutSubView('qrcode');
        } else if (sub === 'sightings') setActiveTab('sightings');
      } else {
        const qTab = urlParams.get('tab');
        if (qTab === 'admin') {
          setActiveTab('admin');
          const pageSub = urlParams.get('sub');
          if (pageSub === 'items') setAdminSubTab('items');
          else if (pageSub === 'settings') {
            setAdminSubTab('settings');
            const sec = urlParams.get('section');
            let mappedSec = sec ? sec.toLowerCase().trim() : '';
            if (mappedSec === 'social') mappedSec = 'contact';
            if (mappedSec === 'features') mappedSec = 'general';
            if (['general', 'contact', 'about', 'theme', 'master', 'domain'].includes(mappedSec)) {
              setMobileSettingsTab(mappedSec as any);
            } else if (['account', 'akun', 'keamanan', 'security', 'danger', 'profile', 'devices', 'audit-logs'].includes(mappedSec)) {
              setMobileSettingsTab('account');
              const subParam = (urlParams.get('sub') || '').toLowerCase();
              if (subParam === 'profile' || mappedSec === 'profile') setMobileAccountSubTab('profile');
              else if (subParam === 'devices' || mappedSec === 'security' || mappedSec === 'devices') setMobileAccountSubTab('devices');
              else if (subParam === 'audit-logs' || subParam === 'logs' || mappedSec === 'audit-logs') { setMobileAccountSubTab('audit_logs'); fetchActivityLogs(1, false); }
              else if (subParam === 'danger' || mappedSec === 'danger') setMobileAccountSubTab('danger');
              else setMobileAccountSubTab('menu');
            } else {
              setMobileSettingsTab('menu');
              setMobileAccountSubTab('menu');
            }
          } else if (pageSub === 'profile') setAdminSubTab('profile');
          else if (pageSub === 'policies') setAdminSubTab('policies');
          else if (pageSub === 'notifications') setAdminSubTab('notifications');
          else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan') {
            setAdminSubTab('subscription');
            const viewParam = (urlParams.get('view') || urlParams.get('action') || '').toLowerCase();
            if (viewParam === 'checkout') {
              setMobileSubPageView('checkout');
            } else if (viewParam === 'downgrade' || viewParam === 'downgrade_confirm') {
              setMobileSubPageView('downgrade_confirm');
            } else if (['orders', 'history', 'tagihan', 'riwayat', 'billing'].includes(viewParam) || ['orders', 'riwayat', 'tagihan'].includes(pageSub || '')) {
              setMobileSubPageView('orders');
            } else {
              setMobileSubPageView('plans');
            }
          }
          else if (pageSub === 'help') {
            setAdminSubTab('help');
            if (urlParams.get('action') === 'new' || urlParams.get('ticket') === 'new') {
              setIsCreatingTicket(true);
              setSelectedTicket(null);
            } else {
              setIsCreatingTicket(false);
              const ticketParam = urlParams.get('ticket') || sessionStorage.getItem('catavor_merchant_active_ticket_id');
              if (ticketParam) {
                const savedTickets = (() => {
                  try {
                    const s = localStorage.getItem('catavor_support_tickets');
                    return s ? JSON.parse(s) : INITIAL_TICKETS;
                  } catch {
                    return INITIAL_TICKETS;
                  }
                })();
                const found = savedTickets.find((t: any) => String(t.id).toLowerCase() === ticketParam.toLowerCase() || (t.ticket_number && t.ticket_number.toLowerCase() === ticketParam.toLowerCase()));
                if (found) setSelectedTicket(found);
                fetchTicketDetails(ticketParam);
              } else {
                setSelectedTicket(null);
              }
            }
          } else if (pageSub === 'audit_logs' || pageSub === 'audit-logs' || pageSub === 'logs' || pageSub === 'riwayat-log' || pageSub === 'riwayat-aktivitas' || pageSub === 'activity-logs') {
            setAdminSubTab('audit_logs');
            fetchActivityLogs(1, false);
          } else if (pageSub === 'rbac' || pageSub === 'permissions' || pageSub === 'hak-akses' || pageSub === 'staf') {
            setAdminSubTab('rbac');
          } else if (pageSub === 'portal' || pageSub === 'compliance' || pageSub === 'support' || pageSub === 'finance' || pageSub === 'content') {
            setAdminSubTab('portal');
          }
        } else if (qTab === 'about') setActiveTab('about');
        else if (qTab === 'sightings') setActiveTab('sightings');
      }
    }

    // STRICT FLOW: Flag password change requirement if the user is the default seeded admin
    if (token && localStorage.getItem('catavor_password_changed') === 'false' && adminUser?.email === 'admin@catavor.local') {
      setIsPasswordChanged(false)
    }
  }, [token])

  // Auto-open fauna item sheet if ?item=ID is in URL or /admin/items/edit/ID
  useEffect(() => {
    const slug = storeSlug || getStoreSlug();
    if (!slug || loading) return;
    const localPool = [...(serverAdminItems || []), ...serverCatalogItems, ...faunas];
    const path = window.location.pathname.toLowerCase();
    const parts = path.split('/').filter(Boolean);
    const editIdx = parts.indexOf('edit');
    let targetId: number | null = null;
    if (editIdx !== -1 && parts.length > editIdx + 1) {
      const candidate = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(candidate)) targetId = candidate;
    }
    const urlParams = new URLSearchParams(window.location.search);
    const editParam = urlParams.get('edit') || urlParams.get('id');
    if (!targetId && editParam) {
      const candidate = parseInt(editParam, 10);
      if (!isNaN(candidate)) targetId = candidate;
    }

    if (targetId) {
      if (view !== 'fauna-editor' || editId !== targetId || !crudForm.name) {
        const found = localPool.find(f => f && f.id === targetId);
        if (found) {
          openEditSheet(found);
        } else {
          apiClient.get<any>(`/products/${targetId}`, { slug }).then((res) => {
            if (res?.success && res.data) openEditSheet(res.data);
          }).catch(() => {});
        }
      }
      return;
    }

    const itemId = urlParams.get('item') || activeDetailItemIdRef.current;
    if (itemId && !selectedFauna) {
      const found = localPool.find(f => f && f.id !== undefined && String(f.id) === itemId);
      if (found) {
        setSelectedFauna(found);
        setIsDetailActive(true);
        activeDetailItemIdRef.current = String(found.id);
      }
    }
  }, [storeSlug, loading]);

  // Article feature disabled/unused
  /*
  useEffect(() => {
    if (!articles || articles.length === 0) return;
    ...
  }, [articles]);
  */

  // Body scroll lock when modals/sheets are open is managed globally and LIFO-safely by navigation.ts (lockBodyScroll/unlockBodyScroll)

  // Nilai terbaru untuk listener popstate yang dipasang sekali (deps []). Tanpa ref,
  // guard di bawah akan membaca state basi dari render pertama.
  const viewRef = useRef(view);
  viewRef.current = view;
  const isFormDirtyRef = useRef(isFormDirty);
  isFormDirtyRef.current = isFormDirty;
  const showDiscardRef = useRef(showDiscardConfirmSheet);
  showDiscardRef.current = showDiscardConfirmSheet;
  const formActiveUrlRef = useRef<string>('');

  // Simpan URL saat form produk aktif, agar guard back dapat memulihkan alamat yang
  // sesuai dengan tampilan (mencegah URL desync ketika back dicegah).
  useEffect(() => {
    if (view === 'fauna-editor') {
      formActiveUrlRef.current = window.location.href;
    }
  }, [view]);

  // Unified Browser Back/Forward PopState Event Listener for Mobile Navigation
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      // 0. If this popstate was triggered by closing a modal/drawer, do NOT reset page routes!
      if (shouldDeferCatalogPopstateToModal(event.state, hasActiveModalOverlay())) {
        return;
      }

      // 0b. Guard (AGENTS.md §2): form produk terbuka dan masih ada isian belum disimpan.
      // Back tidak boleh membuang input diam-diam. Selama form kotor, logika rute di bawah
      // TIDAK dijalankan agar tampilan tidak berubah di bawah sheet konfirmasi.
      if (viewRef.current === 'fauna-editor' && isFormDirtyRef.current()) {
        if (!showDiscardRef.current) {
          setShowDiscardConfirmSheet(true);
          // Pulihkan URL form agar alamat tetap sesuai dengan tampilan (anti desync).
          const formUrl = formActiveUrlRef.current;
          if (formUrl && window.location.href !== formUrl) {
            window.history.pushState({}, '', formUrl);
          }
        }
        return;
      }

      isPopStateRef.current = true;

      const path = window.location.pathname.toLowerCase();
      const parts = path.split('/').filter(Boolean);
      const urlParams = new URLSearchParams(window.location.search);

      // Check Platform Admin paths first
      const cleanPath = (path || '').split('?')[0].toLowerCase().trim().replace(/\/+$/, '') || '/';
      const isPlatformAdminPath = !isCatalogChooserRoute(cleanPath) && (cleanPath === '/admin' || cleanPath.startsWith('/admin/') || cleanPath === '/platform' || cleanPath.startsWith('/platform/') || cleanPath === '/ops' || cleanPath.startsWith('/ops/'));
      if (isPlatformAdminPath) {
        setStoreSlug(null);
        if (token && isPlatformAdmin(adminUser)) {
          setActiveTab('admin');
          setView('tabs');
        }
        return;
      }

      if (isCatalogChooserRoute(path)) {
        let parsedStores: any[] = userStores;
        if (!parsedStores.length) {
          try {
            const raw = localStorage.getItem('catavor_stores');
            if (raw) parsedStores = JSON.parse(raw);
          } catch { }
        }
        if (Array.isArray(parsedStores) && parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch { }
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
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

        // Check if item detail query exists
        const popItemId = urlParams.get('item');
        if (popItemId) {
          activeDetailItemIdRef.current = popItemId;
          const currentList = faunasRef.current && faunasRef.current.length > 0 ? faunasRef.current : faunas;
          const found = currentList.find(f => f && String(f.id) === popItemId);
          if (found) {
            setSelectedFauna(found);
            setIsDetailActive(true);
            setActiveImageIndex(0);
            setIsDetailHeaderHidden(false);
            lastDetailScrollYRef.current = 0;
            window.scrollTo({ top: 0, behavior: 'instant' });
          } else {
            openDetailsSheet(parseInt(popItemId, 10), { fromPopState: true });
          }
        } else if (isDetailActive || activeDetailItemIdRef.current || isDetailActiveRef.current) {
          handleCloseDetailSheet();
        }

        if (parts.length >= 2 || Boolean(getCustomDomainMeta().slug)) {
          const parsedPub = parsePublicStoreSubroute(path, slug);
          const sub = (parts.length >= 2 && parts[0] === slug.toLowerCase()) ? parts[1] : (parsedPub.sub || '');
          if (sub === 'admin' || sub === 'login' || parts[0] === 'login') {
            setActiveTab('admin');
            const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
            const isSupportQuery = ['support', 'help', 'bantuan', 'tickets', 'chat'].includes(rawTabParam) || Boolean(urlParams.get('ticket'));
            const pageSub = parts[2] || urlParams.get('sub') || (isSupportQuery ? 'help' : null) || urlParams.get('tab');
            const subSub = parts[3];
            const paramId = parts[4];

            if (pageSub === 'items') {
              setAdminSubTab('items');
              if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
                const prodType = parts[4];
                if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(prodType)) {
                  if (view !== 'fauna-editor') {
                    resetCrudState(prodType as any);
                    setCrudMode('create');
                    setView('fauna-editor');
                  }
                  setShowProductTypeSelector(false);
                } else {
                  setShowProductTypeSelector(true);
                  setView('product-type-selector');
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
                setView('fauna-editor');
                setShowProductTypeSelector(false);
              } else {
                setView('tabs');
                setShowProductTypeSelector(false);
              }
            } else if (pageSub === 'settings') {
              setAdminSubTab('settings');
              setView('tabs');
              const sec = subSub || urlParams.get('section');
              let mappedSec = sec ? sec.toLowerCase().trim() : '';
              if (mappedSec === 'social') mappedSec = 'contact';
              if (mappedSec === 'features') mappedSec = 'general';
              if (['general', 'contact', 'about', 'theme', 'master', 'domain'].includes(mappedSec)) {
                setMobileSettingsTab(mappedSec as any);
              } else if (['account', 'akun', 'keamanan', 'security', 'danger', 'profile', 'devices', 'audit-logs'].includes(mappedSec)) {
                setMobileSettingsTab('account');
                const fourth = parts[4]?.toLowerCase();
                if (fourth === 'profile' || mappedSec === 'profile') setMobileAccountSubTab('profile');
                else if (fourth === 'devices' || mappedSec === 'security' || mappedSec === 'devices') setMobileAccountSubTab('devices');
                else if (fourth === 'audit-logs' || fourth === 'logs' || mappedSec === 'audit-logs') { setMobileAccountSubTab('audit_logs'); fetchActivityLogs(1, false); }
                else if (fourth === 'danger' || mappedSec === 'danger') setMobileAccountSubTab('danger');
                else setMobileAccountSubTab('menu');
              } else {
                setMobileSettingsTab('menu');
                setMobileAccountSubTab('menu');
              }
            } else if (pageSub === 'analytics' || pageSub === 'analisis' || pageSub === 'statistik' || pageSub === 'trafik') {
              setAdminSubTab('analytics');
              setView('tabs');
              fetchAnalytics(analyticsPeriod);
            } else if (pageSub === 'ads' || pageSub === 'promotions' || pageSub === 'promosi' || pageSub === 'iklan') {
              setAdminSubTab(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'menu');
              setView('tabs');
            } else if (pageSub === 'profile') {
              const profileSub = (subSub || urlParams.get('sub') || '').toLowerCase();
              if (profileSub === 'security' || profileSub === 'devices' || profileSub === 'keamanan') {
                setAdminSubTab('settings');
                setMobileSettingsTab('account');
                setMobileAccountSubTab('devices');
              } else if (profileSub === 'logs' || profileSub === 'audit_logs' || profileSub === 'audit-logs') {
                setAdminSubTab('settings');
                setMobileSettingsTab('account');
                setMobileAccountSubTab('audit_logs');
                fetchActivityLogs(1, false);
              } else if (profileSub === 'danger' || profileSub === 'bahaya') {
                setAdminSubTab('settings');
                setMobileSettingsTab('account');
                setMobileAccountSubTab('danger');
              } else {
                setAdminSubTab('profile');
              }
              setView('tabs');
            } else if (pageSub === 'policies') {
              setAdminSubTab('menu');
              setView('tabs');
            } else if (pageSub === 'notifications') {
              setAdminSubTab('notifications');
              setView('tabs');
              const notifId = urlParams.get('id');
              if (notifId) {
                const found = notifications.find(n => String(n.id) === String(notifId));
                if (found) setSelectedNotification(found);
              }
            } else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan') {
              setAdminSubTab('subscription');
              setView('tabs');
              const viewParam = (urlParams.get('view') || urlParams.get('sub') || (subSub ? subSub.toLowerCase() : null) || '').toLowerCase();
              if (viewParam === 'checkout') {
                setMobileSubPageView('checkout');
              } else if (viewParam === 'downgrade' || viewParam === 'downgrade_confirm') {
                setMobileSubPageView('downgrade_confirm');
              } else if (['orders', 'history', 'tagihan', 'riwayat', 'billing'].includes(viewParam) || ['orders', 'riwayat', 'tagihan'].includes(pageSub)) {
                setMobileSubPageView('orders');
              } else {
                setMobileSubPageView('plans');
              }
            } else if (pageSub === 'help' || pageSub === 'bantuan' || pageSub === 'support' || pageSub === 'appeal' || pageSub === 'banding') {
              setAdminSubTab('help');
              setView('tabs');
              const ticketParam = urlParams.get('ticket') || (subSub && subSub !== 'new' && subSub !== 'create' ? subSub : null);
              if (subSub === 'new' || subSub === 'create' || urlParams.get('action') === 'new') {
                setIsCreatingTicket(true);
                setSelectedTicket(null);
              } else if (ticketParam) {
                setIsCreatingTicket(false);
                const savedTickets = (() => {
                  try {
                    const s = localStorage.getItem('catavor_support_tickets');
                    return s ? JSON.parse(s) : INITIAL_TICKETS;
                  } catch {
                    return INITIAL_TICKETS;
                  }
                })();
                const found = savedTickets.find((t: any) => String(t.id).toLowerCase() === ticketParam.toLowerCase() || (t.ticket_number && t.ticket_number.toLowerCase() === ticketParam.toLowerCase()));
                if (found) setSelectedTicket(found);
                fetchTicketDetails(ticketParam);
              } else if (isSuspendedAccountState) {
                setIsCreatingTicket(false);
              } else {
                setIsCreatingTicket(false);
                setSelectedTicket(null);
              }
            } else if (pageSub === 'share' || pageSub === 'qrcode' || pageSub === 'qr') {
              setAdminSubTab('share');
              setView('tabs');
            } else if (pageSub === 'audit_logs' || pageSub === 'audit-logs' || pageSub === 'logs' || pageSub === 'riwayat-log' || pageSub === 'riwayat-aktivitas' || pageSub === 'activity-logs') {
              setAdminSubTab('audit_logs');
              setView('tabs');
              fetchActivityLogs(1, false);
            } else if (pageSub === 'rbac' || pageSub === 'permissions' || pageSub === 'hak-akses' || pageSub === 'staf') {
              setAdminSubTab('rbac');
              setView('tabs');
            } else if (pageSub === 'portal') {
              setAdminSubTab('portal');
              setView('tabs');
            } else {
              setAdminSubTab('menu');
              setMobileSettingsTab('menu');
              setView('tabs');
            }
          } else if (sub === 'about') {
            setView('tabs');
            setActiveTab('about');
            const subSub = parts[2];
            if (subSub === 'share' || subSub === 'qrcode' || subSub === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
              setAboutSubView('qrcode');
            } else {
              setAboutSubView('main');
            }
          } else if (sub === 'sightings') {
            setView('tabs');
            setActiveTab('sightings');
          } else {
            setView('tabs');
            setActiveTab('catalog');
          }
        } else {
          setView('tabs');
          setActiveTab('catalog');
        }
        return;
      }

      // Non-store platform routes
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
          } catch { }
          window.history.replaceState({ tab: 'login' }, '', '/login');
          return;
        }
        let parsedStores: any[] = [];
        try {
          const raw = localStorage.getItem('catavor_stores');
          if (raw) parsedStores = JSON.parse(raw);
        } catch { }
        if (!parsedStores.length && (adminUser as any)?.stores?.length) {
          parsedStores = (adminUser as any).stores;
        }
        parsedStores = parsedStores.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        if (parsedStores.length === 1 && parsedStores[0]?.slug) {
          const singleSlug = parsedStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch { }
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
          window.history.replaceState({}, '', `/${singleSlug}/admin`);
          loadData(singleSlug);
          return;
        }
        setStoreSlug(null);
        setIsFirstTimeLogin(true);
        fetchMyStores();
        setShowStoreSwitcherModal(true);
      } else if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
        const curToken = token || getClientSessionMarker();
        if (curToken && !isTokenExpired(curToken)) {
          const rawUser = localStorage.getItem('catavor_user');
          let u: any = adminUser;
          if (!u && rawUser) {
            try { u = JSON.parse(rawUser); } catch { }
          }
          const redirectUrl = resolveAuthenticatedRedirect(u);
          const pathOnly = redirectUrl.split('?')[0];
          if (pathOnly === '/admin') {
            if (isPlatformAdmin(u)) {
              setView('tabs');
              setActiveTab('admin');
              setStoreSlug(null);
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
            } else {
              const fallbackSlug = (u as any)?.store_slug || (u as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
              if (fallbackSlug) {
                const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                setStoreSlug(fallbackSlug);
                setView('tabs');
                setActiveTab('admin');
                setAdminSubTab('menu');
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
            } catch { }
            if (!userStoresList.length && Array.isArray(u?.stores)) {
              userStoresList = u.stores;
            }
            userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
            if (userStoresList.length === 1 && userStoresList[0]?.slug) {
              const singleSlug = userStoresList[0].slug;
              const targetUrl = appendViewParam(`/${singleSlug}/admin`);
              setStoreSlug(singleSlug);
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
              setPortalTab('home');
              window.history.replaceState({}, '', targetUrl);
              loadData(singleSlug);
            } else {
              setStoreSlug(null);
              setShowStoreSwitcherModal(true);
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
            }
          } else {
            const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
            setStoreSlug(targetSlug);
            setView('tabs');
            setActiveTab('admin');
            setAdminSubTab('menu');
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
            loadData(targetSlug);
          }
          return;
        }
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
      } else if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) {
        setStoreSlug(null);
        setPortalTab('home');
        if (token && isPlatformAdmin(adminUser)) {
          setActiveTab('admin');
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
          const redirectUrl = resolveAuthenticatedRedirect(u);
          const pathOnly = redirectUrl.split('?')[0];
          if (pathOnly === '/admin') {
            if (isPlatformAdmin(u)) {
              setView('tabs');
              setActiveTab('admin');
              setStoreSlug(null);
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
            } else {
              const fallbackSlug = (u as any)?.store_slug || (u as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
              if (fallbackSlug) {
                const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                setStoreSlug(fallbackSlug);
                setView('tabs');
                setActiveTab('admin');
                setAdminSubTab('menu');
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
            if (!userStoresList.length && Array.isArray(u?.stores)) {
              userStoresList = u.stores;
            }
            userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
            if (userStoresList.length === 1 && userStoresList[0]?.slug) {
              const singleSlug = userStoresList[0].slug;
              const targetUrl = appendViewParam(`/${singleSlug}/admin`);
              setStoreSlug(singleSlug);
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
              setPortalTab('home');
              window.history.replaceState({}, '', targetUrl);
              loadData(singleSlug);
            } else {
              setStoreSlug(null);
              setShowStoreSwitcherModal(true);
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
            }
          } else {
            const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
            setStoreSlug(targetSlug);
            setView('tabs');
            setActiveTab('admin');
            setAdminSubTab('menu');
            setPortalTab('home');
            window.history.replaceState({}, '', redirectUrl);
            loadData(targetSlug);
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
          return;
        }

        if (path === '/register' || path === '/register/step-1') {
        const policyReturnStep = sessionStorage.getItem('catavor_policy_return_step');
        if (policyReturnStep === '3') {
          sessionStorage.removeItem('catavor_policy_return_step');
          sessionStorage.removeItem('catavor_policy_return_tab');
          goToRegisterStep(3);
          return;
        }
        setPortalTab('register');
        setRegisterStep(1);
          if (['free', 'pro_starter', 'pro_business', 'pro'].includes(urlPlan || '')) {
            setRegisterPlan(urlPlan === 'pro' ? 'pro_starter' : (urlPlan as any));
          }
          return;
        }

        if (path === '/register/step-2') {
        const policyReturnStep = sessionStorage.getItem('catavor_policy_return_step');
        if (policyReturnStep === '3') {
          sessionStorage.removeItem('catavor_policy_return_step');
          sessionStorage.removeItem('catavor_policy_return_tab');
          goToRegisterStep(3);
          return;
        }
        setPortalTab('register');
        setRegisterStep(2);
          if (['free', 'pro_starter', 'pro_business', 'pro'].includes(urlPlan || '')) {
            setRegisterPlan(urlPlan === 'pro' ? 'pro_starter' : (urlPlan as any));
          }
          return;
        }

        if (path === '/register/step-3') {
        sessionStorage.removeItem('catavor_policy_return_step');
        sessionStorage.removeItem('catavor_policy_return_tab');
        setPortalTab('register');
        setRegisterStep(3);
        if (['free', 'pro_starter', 'pro_business', 'pro'].includes(urlPlan || '')) {
          setRegisterPlan(urlPlan === 'pro' ? 'pro_starter' : (urlPlan as any));
        }
          return;
        }
      } else if (
        path === '/terms' || path === '/syarat-ketentuan' || path === '/policies' || path === '/kebijakan' || path === '/legal'
      ) {
        setPortalTab('terms');
      } else if (path === '/subscription' || path === '/ketentuan-langganan') {
        setPortalTab('subscription');
      } else if (path === '/transactions' || path === '/pedoman-transaksi') {
        setPortalTab('transactions');
      } else if (path === '/moderation' || path === '/standar-moderasi') {
        setPortalTab('moderation');
      } else if (path === '/prohibited' || path === '/barang-terlarang') {
        setPortalTab('prohibited');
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

  // Scroll ke atas saat berpindah tab utama / sub-halaman admin (TIDAK saat chat tiket aktif)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  }, [activeTab, adminSubTab, mobileSettingsTab]);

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
    } catch (e) { }

    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setToken(null);
    setAdminUser(null);
    setUserStores([]);
    setStoreQuota(null);
    setStoreSlug(null);
    setIsPasswordChanged(true);
    setActiveTab('catalog');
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
          tab: activeTab,
          subTab: adminSubTab,
          settingsTab: mobileSettingsTab
        }));
      } catch (e) { }
    } else {
      try {
        sessionStorage.removeItem('catavor_auth_redirect');
      } catch (e) { }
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
    setActiveTab('admin');
    setAdminSubTab('menu');
    setLoginForm({ email: '', password: '' });
    setLoginError(msg);
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformAdminPath = curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath === '/ops';
    const targetUrl = customRedirectUrl || (isPlatformAdminPath ? '/admin' : (storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}/admin` : '/login'));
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
    } catch { }

    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setStoreSlug(null);
    fetchMyStores();

    // Dismiss overlays
    setShowDiscardConfirmSheet(false);
    setArchiveConfirmModal(null);
    setActionMenuData(null);
    setShowPurchaseOptions(false);
    setShowLightbox(false);

    setView('tabs');
    setActiveTab('admin');
    setAdminSubTab('menu');

    window.history.pushState({ chooser: true }, '', '/catalogs');
    setShowStoreSwitcherModal(true);
  };
  mobileHandleStoreBannedEvictionRef.current = handleStoreBannedEviction;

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
  mobileCheckAuthResponseRef.current = checkAuthResponse;

  // Get headers helper (always reads latest rotated token from localStorage first to avoid stale closure 401s)
  const getAuthHeaders = () => {
    const slug = getStoreSlug() || (window.location.pathname.toLowerCase().includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : null);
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

  // Subscription Plans & Merchant Quota Fetchers (Mobile)
  const applyMobileQuotaSnapshot = (quotaData: any) => {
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
  mobileApplyQuotaSnapshotRef.current = applyMobileQuotaSnapshot;

  const fetchMyQuota = async (force: boolean = false, overrideSlug?: string) => {
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
    if (!token || isPlatformAdmin(adminUser) || isPlatformAdminPath || isSuspendedAccountState) return;
    const effectiveSlug = (
      overrideSlug ||
      storeSlug ||
      getStoreSlug() ||
      adminUser?.store_slug ||
      userStores.find((s: any) => s && s.slug && !isReservedStoreSlug(s.slug))?.slug ||
      resolveActiveStoreSlug() ||
      ''
    ).trim().toLowerCase();
    if (effectiveSlug && checkIsStoreSuspended(effectiveSlug)) return;

    const now = Date.now();
    if (!force && now - mobileLastQuotaFetchTimeRef.current < 30000) return;
    mobileLastQuotaFetchTimeRef.current = now;
    try {
      const baseHeaders = getAuthHeaders();
      if (effectiveSlug) {
        baseHeaders['X-Store-Slug'] = effectiveSlug;
      }
      const res = await fetch(`${API_BASE}/subscription/my-quota`, {
        cache: 'no-store',
        headers: {
          ...baseHeaders,
          'Cache-Control': 'no-cache',
        }
      });
      if (res.status === 403) return;
      const data = await res.json();
      if (data.success && data.data) {
        applyMobileQuotaSnapshot(data.data);
      }
    } catch (err) {
      console.warn('Failed to fetch quota data:', err);
    }
  };
  mobileFetchMyQuotaRef.current = fetchMyQuota;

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
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
    if (token && !isPlatformAdmin(adminUser) && !isPlatformAdminPath && !isSuspendedAccountState) {
      fetchMyQuota(true);
      if (activeTab === 'admin') {
        fetchMyStores(true);
      }
    }
  }, [token, storeSlug, activeTab, adminUser?.id, isSuspendedAccountState]);

  // Window Focus & Visibility Passive Revalidation (Mobile)
  // Dua tingkat: >=5 detik segarkan kuota & status toko aktif (anti-stale lintas perangkat);
  // >5 menit resync penuh (tiket/support & notifikasi) bila SSE putus saat tab idle.
  useEffect(() => {
    let lastFocusSync = Date.now();

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      const away = now - lastFocusSync;
      if (!shouldTriggerQuotaRefreshOnFocus(lastFocusSync, now, FOCUS_QUOTA_SYNC_COOLDOWN_MS)) return;
      lastFocusSync = now;

      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
      const liveToken = token || (getClientSessionMarker());
      const canSync = liveToken && !isPlatformAdmin(adminUser) && !isPlatformAdminPath && !isSuspendedAccountState && !checkIsStoreSuspended(storeSlug);
      if (!canSync) return;

      fetchMyQuota(true);
      fetchMyStores(true);

      if (away > FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS) {
        if (typeof mobileCheckTokenValidityRef.current === 'function') {
          mobileCheckTokenValidityRef.current(true);
        }
        if (adminSubTab === 'help') {
          fetchSupportTickets(true, ticketPage);
        }
        fetchNotificationsFromBackend(1, false);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [token, isSuspendedAccountState, storeSlug, activeTab]);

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
    const slug = getStoreSlug() || (window.location.pathname.toLowerCase().includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : null);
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
          throw new Error('STORE_BANNED_SWITCH_REQUIRED');
        } else if (data?.code === 'ACCOUNT_BANNED' || data?.code === 'USER_BLACKLISTED' || data?.code === 'ALL_STORES_BANNED') {
          handleAccountBanned(data?.message);
          throw new Error('ACCOUNT_BANNED');
        }
      } catch (e: any) {
        if (e?.message === 'ACCOUNT_BANNED' || e?.message === 'STORE_BANNED_SWITCH_REQUIRED') throw e;
      }
    }

    if (response.status === 401) {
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
      throw new Error('UNAUTHORIZED');
    }

    return response;
  };

  const isStorePublicRouteValid = () => {
    const path = window.location.pathname.toLowerCase();
    const parts = path.split('/').filter(Boolean);
    if (parts.length <= 1) return true;

    const reservedPortal = [
      'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin',
      'catavor', 'catafor', 'katavor', 'katafor', 'catabor', 'katabor',
      'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy',
      'acceptable_use', 'acceptable-use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan',
      'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
      'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi',
      'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan',
      'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan',
      'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'
    ];

    if (!reservedPortal.includes(parts[0])) {
      const storeSub = parts[1];
      const validStoreSubs = ['admin', 'about', 'sightings', 'articles'];
      if (validStoreSubs.includes(storeSub)) {
        return false;
      }
    }

    return true;
  };

  // Proactive token verification & expired session check (Throttled 60 detik untuk efisiensi resource)
  useEffect(() => {
    const THROTTLE_MS = 60000; // Minimal jeda 60 detik antar verifikasi token di background

    const checkTokenValidity = async (force: boolean = false) => {
      const now = Date.now();
      if (!force && now - mobileLastTokenCheckTimeRef.current < THROTTLE_MS) return;

      const epochAtVerify = getClientSessionEpoch();
      let currentToken = getClientSessionMarker() || token;
      if (!currentToken) return;

      // Anti-loop safeguard: Hindari verifikasi berulang pada token yang sama jika baru diverifikasi < THROTTLE_MS
      if (mobileVerifiedTokenRef.current === currentToken && !force && (now - mobileLastTokenCheckTimeRef.current < THROTTLE_MS)) {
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

      mobileLastTokenCheckTimeRef.current = now;
      mobileVerifiedTokenRef.current = currentToken;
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
        } else if (res.ok) {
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

              // Active store eviction check: If current active store was banned/removed
              const activeSlug = (storeSlugRef.current || resolveActiveStoreSlug() || getStoreSlug() || '').toLowerCase();
              if (activeSlug && !isReservedStoreSlug(activeSlug)) {
                const stillExists = data.stores.some((s: any) => s.slug?.toLowerCase() === activeSlug);
                if (!stillExists) {
                  handleStoreBannedEviction(activeSlug);
                  return;
                }
              }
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
        }
      } catch (err) {
        // Network offline or error - do not force logout on temporary network drop
      }
    };

    if (token) {
      const now = Date.now();
      if (mobileVerifiedTokenRef.current !== token || now - mobileLastTokenCheckTimeRef.current >= THROTTLE_MS) {
        checkTokenValidity(false);
      }
    }

    // Ekspos ke effect resync idle (>5 menit) yang dideklarasikan lebih awal.
    mobileCheckTokenValidityRef.current = (force?: boolean) => {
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
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) setAdminUser(parsedUser);
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try { setUserStores(JSON.parse(rawStores)); } catch { }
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
              try { parsedUser = JSON.parse(rawUser); } catch { }
            }
            if (isOnPlatformRoute && !parsedUser) {
              return;
            }
            if (!(isOnPlatformRoute && isPlatformAdmin(parsedUser))) {
              clearRegistrationDrafts();
            }
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser);
            const pathOnly = redirectUrl.split('?')[0];
            if (pathOnly === '/admin') {
              if (isPlatformAdmin(parsedUser)) {
                setView('tabs');
                setActiveTab('admin');
                setStoreSlug(null);
                setPortalTab('home');
                if (!isOnPlatformRoute) {
                  window.history.replaceState({}, '', redirectUrl);
                }
              } else {
                let userStoresList: any[] = [];
                try {
                  const s = localStorage.getItem('catavor_stores');
                  if (s) userStoresList = JSON.parse(s);
                } catch { }
                if (!userStoresList.length && Array.isArray((parsedUser as any)?.stores)) {
                  userStoresList = (parsedUser as any).stores;
                }
                userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
                const fallbackSlug = userStoresList[0]?.slug || (parsedUser as any)?.store_slug || localStorage.getItem('catavor_active_slug');
                if (fallbackSlug) {
                  const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                  setStoreSlug(fallbackSlug);
                  setView('tabs');
                  setActiveTab('admin');
                  setAdminSubTab('menu');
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
              } catch { }
              if (!userStoresList.length && Array.isArray((parsedUser as any)?.stores)) {
                userStoresList = (parsedUser as any).stores;
              }
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                const singleSlug = userStoresList[0].slug;
                const targetUrl = appendViewParam(`/${singleSlug}/admin`);
                setStoreSlug(singleSlug);
                setView('tabs');
                setActiveTab('admin');
                setAdminSubTab('menu');
                setPortalTab('home');
                window.history.replaceState({}, '', targetUrl);
                loadData(singleSlug);
              } else {
                setStoreSlug(null);
                setShowStoreSwitcherModal(true);
                setPortalTab('home');
                window.history.replaceState({}, '', appendViewParam('/catalogs'));
              }
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              setStoreSlug(targetSlug);
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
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
          // Pass shouldBroadcast = false so this tab DOES NOT re-broadcast LOGOUT back to other tabs!
          handleUnauthorized('Sesi akun telah keluar dari tab lain.', false, false, targetUrl);
        }
      } else if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          if (storedToken !== token) {
            setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) setAdminUser(parsedUser);
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try { setUserStores(JSON.parse(rawStores)); } catch { }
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
              try { parsedUser = JSON.parse(rawUser); } catch { }
            }
            if (isOnPlatformRoute && !parsedUser) {
              return;
            }
            if (!(isOnPlatformRoute && isPlatformAdmin(parsedUser))) {
              clearRegistrationDrafts();
            }
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser);
            const pathOnly = redirectUrl.split('?')[0];
            if (pathOnly === '/admin') {
              if (isPlatformAdmin(parsedUser)) {
                setView('tabs');
                setActiveTab('admin');
                setStoreSlug(null);
                setPortalTab('home');
                if (!isOnPlatformRoute) {
                  window.history.replaceState({}, '', redirectUrl);
                }
              } else {
                let userStoresList: any[] = [];
                try {
                  const s = localStorage.getItem('catavor_stores');
                  if (s) userStoresList = JSON.parse(s);
                } catch { }
                if (!userStoresList.length && Array.isArray((parsedUser as any)?.stores)) {
                  userStoresList = (parsedUser as any).stores;
                }
                userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
                const fallbackSlug = userStoresList[0]?.slug || (parsedUser as any)?.store_slug || localStorage.getItem('catavor_active_slug');
                if (fallbackSlug) {
                  const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                  setStoreSlug(fallbackSlug);
                  setView('tabs');
                  setActiveTab('admin');
                  setAdminSubTab('menu');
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
              } catch { }
              if (!userStoresList.length && Array.isArray((parsedUser as any)?.stores)) {
                userStoresList = (parsedUser as any).stores;
              }
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (userStoresList.length === 1 && userStoresList[0]?.slug) {
                const singleSlug = userStoresList[0].slug;
                const targetUrl = appendViewParam(`/${singleSlug}/admin`);
                setStoreSlug(singleSlug);
                setView('tabs');
                setActiveTab('admin');
                setAdminSubTab('menu');
                setPortalTab('home');
                window.history.replaceState({}, '', targetUrl);
                loadData(singleSlug);
              } else {
                setStoreSlug(null);
                setShowStoreSwitcherModal(true);
                setPortalTab('home');
                window.history.replaceState({}, '', appendViewParam('/catalogs'));
              }
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              setStoreSlug(targetSlug);
              setView('tabs');
              setActiveTab('admin');
              setAdminSubTab('menu');
              setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
              loadData(targetSlug);
            }
            showToast('Sesi akun terhubung dari tab lain.', 'success');
          } else if (storedToken !== token) {
            showToast('Sesi akun telah diperbarui di tab lain.', 'info');
          }
          const rawToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
          if (mobileFetchMyQuotaRef.current) {
            mobileFetchMyQuotaRef.current(true);
          }
          if (rawToken) {
            fetchMyStores(true);
          }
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
            } catch { }
          }
        }
      }
    });

    return () => unsubscribe();
  }, [token, storeSlug, portalTab]);

  const isInvalidRoute = () => {
    const path = window.location.pathname.toLowerCase();
    if (isCatalogChooserRoute(path) || path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) {
      return false;
    }
    const parts = path.split('/').filter(Boolean);
    const reservedPortal = ['api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'system', 'ops', 'dashboard', 'terms', 'privacy', 'acceptable-use', 'acceptable_use', 'syarat-ketentuan', 'kebijakan-privasi', 'ketentuan-penggunaan', 'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang', 'ketentuan-langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi', 'explore', 'directory', 'internal', 'staff', 'settings', 'pengaturan', 'notifications', 'notifikasi', 'articles', 'artikel', 'subscription', 'langganan', 'help', 'bantuan', 'support', 'tentang-kami', 'tentang', 'about', 'kontak', 'contact', 'catalogs', 'select-catalog', 'stores'];

    if (parts.length === 0) return false;
    if (parts.length === 1) return false;
    if (parts[0] === 'register') return false;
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

  // Load Data
  const loadData = async (overrideSlug?: string) => {
    const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    if (isCatalogChooserRoute(path)) {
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
    const slug = isCatalogChooserRoute(path) ? null : (overrideSlug || getStoreSlug() || (path.includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : null));

    // Deduplication guard: Hindari pemanggilan loadData berulang untuk slug yang sama dalam waktu singkat (< 1200ms)
    const now = Date.now();
    if (slug && slug.toLowerCase() === mobileLastLoadedSlugRef.current && (now - mobileLastLoadedTimeRef.current < 1200) && !overrideSlug) {
      return;
    }
    if (slug) {
      mobileLastLoadedSlugRef.current = slug.toLowerCase();
      mobileLastLoadedTimeRef.current = now;
    }

    try {
      if (slug && !isReservedStoreSlug(slug)) {
        try { localStorage.setItem('catavor_active_slug', slug); } catch { }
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
                articles_enabled: '0',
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
                dormancy_status: store.dormancy_status || (isSuspended ? 'suspended' : 'active'),
                is_suspended: isSuspended,
                suspension_reason: store.suspension_reason || 'none',
                dormancy_suspended_at: store.dormancy_suspended_at || '',
                last_activity_at: store.last_activity_at || '',
                default_is_comments_enabled: '0',
                default_require_comment_approval: '0',
                default_require_comment_email: '0',
                default_verify_comment_email_domain: '0'
              };
              setSettings(fetched);
              setSettingsForm(fetched);
              try {
                localStorage.setItem(`catavor_store_${slug.toLowerCase()}`, JSON.stringify(fetched));
                localStorage.setItem('catavor_settings', JSON.stringify(fetched));
              } catch { }
              if (isSuspended) {
                apiClient.invalidate(`/u/${slug}`);
                setFaunas([]);
                if (adminSubTab !== 'help' && adminSubTab !== 'notifications') {
                  setAdminSubTab('menu');
                }
                // Eagerly fetch support tickets so dashboard immediately knows if an appeal ticket exists
                mobileFetchSupportTicketsRef.current?.(true);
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
            articles_enabled: '0', // force articles module hidden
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
            dormancy_status: store.dormancy_status || (isSuspended ? 'suspended' : 'active'),
            is_suspended: isSuspended,
            suspension_reason: store.suspension_reason || 'none',
            dormancy_suspended_at: store.dormancy_suspended_at || '',
            last_activity_at: store.last_activity_at || '',
            default_is_comments_enabled: '0',
            default_require_comment_approval: '0',
            default_require_comment_email: '0',
            default_verify_comment_email_domain: '0'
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
            } catch { }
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
          } catch { }

          syncMasterOptionsFromStore(store);

          // Fetch store-scoped products catalog with SWR
          if (isSuspended) {
            setFaunas([]);
            setCatalogMetrics({ total_items: 0, active_items: 0, archived_items: 0, out_of_stock_items: 0, low_stock_items: 0, by_type: {}, by_category: {}, by_subtype: {} });
            if (adminSubTab !== 'help' && adminSubTab !== 'notifications') {
              setAdminSubTab('menu');
            }
            // Eagerly fetch support tickets so dashboard immediately knows if an appeal ticket exists
            mobileFetchSupportTicketsRef.current?.(true);
          } else {
            // Load lightweight SQL CatalogMetrics & trigger server-paginated admin/public fetches (zero 500-item unpaginated fetch)
            fetchCatalogMetrics(slug);
            setAdminItemsRefreshKey((prev) => prev + 1);
          }
        } else {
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
          } catch { }
          document.documentElement.setAttribute('data-theme', 'navy');
          document.body.setAttribute('data-theme', 'navy');
          setError(settingsData?.message || 'Katalog / Store tidak ditemukan.');
          // If 404 and user is logged in, proactively check if account was banned or offer store switch
          if (token && slug && !isReservedStoreSlug(slug)) {
            const isStoreOwner = Boolean(
              adminUser?.store_slug?.toLowerCase() === slug.toLowerCase() ||
              (adminUser as any)?.username?.toLowerCase() === slug.toLowerCase() ||
              (userStores && userStores.some(s => s.slug?.toLowerCase() === slug.toLowerCase()))
            );
            if (isStoreOwner) {
              try {
                const verifyRes = await fetch(`${API_BASE}/auth/verify`, {
                  headers: {
                    'Accept': 'application/json'
                  }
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
                      bannedSlug: slug || undefined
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
              } catch (e) { }
            }
          }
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
        } catch { }
        setError(err?.message || 'Katalog tidak ditemukan.');
      } else {
        setError('Koneksi terputus. Pastikan server backend aktif.');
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

  // Share store link (direct to Share / QR page)
  const handleShareStore = () => {
    const slug = storeSlug || getStoreSlug();
    if (activeTab === 'admin') {
      setAdminSubTab('share');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/share`);
      }
    } else {
      setActiveTab('about');
      setAboutSubView('qrcode');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/about/share`);
      }
    }
  };

  // Share specific fauna item link
  const handleShareItem = (item: any) => {
    const itemUrl = `${window.location.origin}/${storeSlug}?item=${item.id}`;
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
    openDetailsSheet(targetId);
  }, [storeSlug]);

  // Trigger loading store data
  useEffect(() => {
    loadData()
  }, [storeSlug])

  // Sync activeTab state, admin sub-tab, sub-sub-paths, settings section, and open views/modals to browser URL
  useEffect(() => {
    if (!storeSlug || error || isInvalidRoute() || showStoreSwitcherModal) return;
    const path = window.location.pathname.toLowerCase();
    if (isCatalogChooserRoute(path)) return;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
    if (isPlatformAdmin(adminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;

    const isAdminFlow = view === 'product-type-selector' || view === 'fauna-editor' || activeTab === 'admin';
    let targetPath = isAdminFlow ? `/${storeSlug}` : getPublicStorePathPrefix(storeSlug);
    const params = new URLSearchParams();

    if (view === 'product-type-selector') {
      targetPath += `/admin/items/create`;
    } else if (view === 'fauna-editor') {
      const prodType = crudForm.product_type || 'physical';
      if (crudMode === 'edit' && editId) {
        targetPath += `/admin/items/edit/${prodType}/${editId}`;
      } else {
        targetPath += `/admin/items/create/${prodType}`;
      }
    } else if (activeTab === 'admin') {
      if (isSuspendedAccountState) {
        if (adminSubTab === 'help') {
          targetPath += `/admin/appeal`;
        } else {
          targetPath += `/admin`;
        }
      } else if (adminSubTab === 'items') {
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
      } else if (adminSubTab === 'analytics') {
        targetPath += `/admin/analytics`;
      } else if (adminSubTab === 'ads') {
        targetPath += `/admin/ads`;
      } else if (adminSubTab === 'settings') {
        if (mobileSettingsTab && mobileSettingsTab !== 'menu') {
          if (mobileSettingsTab === 'account') {
            if (mobileAccountSubTab && mobileAccountSubTab !== 'menu') {
              const subPath = mobileAccountSubTab === 'audit_logs' ? 'audit-logs' : mobileAccountSubTab;
              targetPath += `/admin/settings/account/${subPath}`;
            } else {
              targetPath += `/admin/settings/account`;
            }
          } else {
            targetPath += `/admin/settings/${mobileSettingsTab}`;
          }
        } else {
          targetPath += `/admin/settings`;
        }
      } else if (adminSubTab === 'profile') {
        targetPath += `/admin/profile`;
      } else if (adminSubTab === 'policies') {
        targetPath += `/admin/policies`;
      } else if (adminSubTab === 'notifications') {
        targetPath += `/admin/notifications`;
        const activeNotifId = selectedNotification?.id ?? (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('id') : null) ?? (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('catavor_active_notification_id') : null);
        if (selectedNotification && activeNotifId) {
          params.set('id', String(activeNotifId));
        }
      } else if (adminSubTab === 'subscription') {
        targetPath += `/admin/subscription`;
        const curQ = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const curView = (curQ?.get('view') || curQ?.get('sub') || '').toLowerCase();
        const curOrder = curQ?.get('order');
        const curProof = curQ?.get('proof');
        if (mobileSubPageView === 'orders' || ['orders', 'riwayat', 'tagihan', 'billing'].includes(curView) || curOrder || curProof) {
          params.set('view', 'orders');
          if (curOrder) params.set('order', curOrder);
          if (curProof) params.set('proof', curProof);
        } else if (mobileSubPageView === 'checkout' || ['checkout', 'bayar'].includes(curView)) {
          params.set('view', 'checkout');
          if (curQ?.get('plan')) params.set('plan', curQ.get('plan')!);
          if (curQ?.get('type')) params.set('type', curQ.get('type')!);
        } else if (mobileSubPageView === 'downgrade_confirm' || ['downgrade', 'downgrade_confirm'].includes(curView)) {
          params.set('view', 'downgrade');
          if (curQ?.get('plan')) params.set('plan', curQ.get('plan')!);
        }
      } else if (adminSubTab === 'help') {
        if (isCreatingTicket) {
          targetPath += `/admin/help/new`;
        } else {
          targetPath += `/admin/help`;
          const activeTckId = selectedTicket?.id ?? sessionStorage.getItem('catavor_merchant_active_ticket_id') ?? new URLSearchParams(window.location.search).get('ticket');
          if (activeTckId) {
            params.set('ticket', String(activeTckId));
          }
        }
      } else if (adminSubTab === 'share') {
        targetPath += `/admin/share`;
      } else if (adminSubTab === 'audit_logs') {
        targetPath += `/admin/audit-logs`;
      } else if (adminSubTab === 'rbac') {
        targetPath += `/admin/rbac`;
      } else {
        targetPath += `/admin`;
      }
    } else if (activeTab === 'about') {
      if (aboutSubView === 'qrcode') {
        targetPath += `/about/share`;
      } else {
        targetPath += `/about`;
      }
    } else if (activeTab === 'sightings') {
      targetPath += `/sightings`;
    }
    if (!isAdminFlow && !targetPath) {
      targetPath = '/';
    }

    const activeItemId = (selectedFauna && selectedFauna.id !== undefined && selectedFauna.id !== null)
      ? String(selectedFauna.id)
      : (isDetailActive && activeDetailItemIdRef.current ? activeDetailItemIdRef.current : null);

    if (activeItemId && view !== 'fauna-editor') {
      params.set('item', activeItemId);
    }

    const curSearchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const curViewParam = curSearchParams?.get('view');
    if (curViewParam === 'mobile' && !params.has('view')) {
      params.set('view', 'mobile');
    }

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const fullTarget = `${targetPath}${queryString}`;

    if (window.location.pathname + window.location.search !== fullTarget) {
      // Canonical rule: pushState ONLY for explicit user-initiated navigation to a distinct route.
      // popstate traversal, initial mount, and same-pathname query normalization (after direct pushState)
      // must replace rather than push duplicate history entries.
      const samePath = window.location.pathname.toLowerCase() === targetPath.toLowerCase();
      const samePrimaryQuery = (
        (curSearchParams?.get('item') || '') === (params.get('item') || '') &&
        (curSearchParams?.get('id') || '') === (params.get('id') || '') &&
        (curSearchParams?.get('ticket') || '') === (params.get('ticket') || '') &&
        (curSearchParams?.get('order') || '') === (params.get('order') || '') &&
        (curSearchParams?.get('proof') || '') === (params.get('proof') || '') &&
        ((curSearchParams?.get('view') === 'mobile' ? '' : (curSearchParams?.get('view') || '')) ===
          (params.get('view') === 'mobile' ? '' : (params.get('view') || '')))
      );
      const isUserInitiated = isUserNavRef.current && !isPopStateRef.current && !isInitialLoadRef.current;
      if (isPopStateRef.current || !isUserInitiated || (samePath && samePrimaryQuery)) {
        window.history.replaceState(
          { tab: activeTab, subTab: adminSubTab, isCreatingTicket, section: mobileSettingsTab, accountSubTab: mobileAccountSubTab, view, item: selectedFauna?.id, ticket: selectedTicket?.id, notifId: selectedNotification?.id },
          '',
          fullTarget
        );
      } else {
        window.history.pushState(
          { tab: activeTab, subTab: adminSubTab, isCreatingTicket, section: mobileSettingsTab, accountSubTab: mobileAccountSubTab, view, item: selectedFauna?.id, ticket: selectedTicket?.id, notifId: selectedNotification?.id },
          '',
          fullTarget
        );
      }
    }

    // Canonical reset after reconciliation: consume one-shot flags
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
    }
    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
    }
    isUserNavRef.current = false;
  }, [activeTab, aboutSubView, isSuspendedAccountState, adminSubTab, isCreatingTicket, mobileSettingsTab, mobileAccountSubTab, crudMode, editId, view, isDetailActive, selectedFauna, selectedTicket, selectedNotification, storeSlug, error, showStoreSwitcherModal, mobileSubPageView]);

  // Auto-redirect or recovery if authenticated user lands on /login (Mobile)
  useEffect(() => {
    if (portalTab === 'login' && token) {
      const dest = resolveAuthenticatedRedirect(adminUser);
      window.location.replace(dest);
    }
  }, [portalTab, token, adminUser]);

  // Sync Onboarding & Portal State to Industry Standard Clean URLs in Mobile (/ , /login , /register/step-X)
  useEffect(() => {
    const path = window.location.pathname.toLowerCase();
    if (storeSlug || error || isInvalidRoute() || isCatalogChooserRoute(path) || showStoreSwitcherModal) return;
    if (token && (activeTab === 'admin' || path.includes('/admin'))) return;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
    if (token && isPlatformAdmin(adminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;

    sessionStorage.setItem('catavor_portal_tab', portalTab);
    sessionStorage.setItem('catavor_register_step', String(registerStep ?? 1));
    sessionStorage.setItem('catavor_register_plan', registerPlan);
    sessionStorage.setItem('catavor_register_billing', registerBillingCycle);
    persistSafeRegistrationDraft(registerForm);
    if (appliedCoupon) {
      sessionStorage.setItem('catavor_applied_coupon', JSON.stringify(appliedCoupon));
    } else {
      sessionStorage.removeItem('catavor_applied_coupon');
    }
    sessionStorage.setItem('catavor_payment_method', paymentMethod);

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
          { tab: portalTab, step: registerStep, plan: registerPlan, billing: registerBillingCycle },
          '',
          targetPath
        );
      } else {
        window.history.pushState(
          { tab: portalTab, step: registerStep, plan: registerPlan, billing: registerBillingCycle },
          '',
          targetPath
        );
      }
    }

    // Canonical reset for onboarding/portal: consume one-shot flags
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
    }
    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
    }
    isUserNavRef.current = false;
  }, [portalTab, registerStep, registerPlan, registerBillingCycle, appliedCoupon, paymentMethod, registerForm, storeSlug, error]);

  useEffect(() => {
    const mergedSettings = { ...(settings || {}), ...platformSettings };
    const availableManual = resolveAvailableManualMethods(mergedSettings);
    if (!availableManual.includes(paymentMethod)) {
      setPaymentMethod(availableManual[0]);
    }
    const availability = resolveAvailableAulaaCategories(mergedSettings, liveAulaaMethods);
    const nextChannel = pickFallbackAulaaChannel(mobileAulaaChannel, availability, liveAulaaMethods);
    if (nextChannel !== mobileAulaaChannel) {
      setMobileAulaaChannel(nextChannel);
    }
  }, [settings, platformSettings, liveAulaaMethods]);

  // Reset displayLimit on search or filter change
  useEffect(() => {
    setDisplayLimit(10)
  }, [search, classFilter, habitatFilter, productTypeFilter, sortBy])

  // Responsive Infinite scroll event listener (Server-Side for public catalog, Client-Side for fallback)
  useEffect(() => {
    const handleScroll = () => {
      if (isDetailActive) return;

      if (view === 'tabs' && activeTab === 'catalog') {
        if (isFetchingMore || isCatalogLoading) return;
        if (!serverPagination.hasNext) return;
        const threshold = 250;
        const position = window.innerHeight + window.scrollY;
        const limit = document.documentElement.scrollHeight - threshold;
        if (position >= limit) {
          fetchServerCatalog(serverPagination.currentPage + 1, true);
        }
        return;
      }

      if (loadingMore) return;
      if (displayLimit >= filteredFaunas.length) return;
      const threshold = 150;
      const position = window.innerHeight + window.scrollY;
      const limit = document.documentElement.scrollHeight - threshold;
      if (position >= limit) {
        setLoadingMore(true);
        setTimeout(() => {
          setDisplayLimit(prev => Math.min(prev + 10, filteredFaunas.length));
          setLoadingMore(false);
        }, 350);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [view, activeTab, isDetailActive, isFetchingMore, isCatalogLoading, serverPagination, fetchServerCatalog, loadingMore, displayLimit, filteredFaunas.length]);

  // Smart Sticky Header Auto-Hide on Scroll Down & Reveal on Scroll Up (Zero Blank Gap & Zero Layout Shift)
  // Never hides sticky/in-flow bars before scroll passes their natural layout slot so cards never show an empty hole above them.
  useEffect(() => {
    let accumulatedUp = 0;
    let accumulatedDown = 0;
    let rafId: number | null = null;

    if (isDetailActive) {
      const initialY = Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0);
      lastDetailScrollYRef.current = initialY;
      if (initialY <= 36) {
        setIsDetailHeaderHidden(false);
      }
    } else {
      const initialY = Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0);
      lastFilterScrollYRef.current = initialY;
      if (initialY <= 30) {
        setIsFilterHidden(false);
      }
    }

    const handleSmartFilterScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const currentScrollY = Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0);
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

        if (isDetailActive) {
          const hasPreviewOffset = Boolean(isStoreOwner && activeTab !== 'admin' && !window.location.pathname.toLowerCase().includes('/admin'));
          const detailHdrH = detailHeaderRef.current?.offsetHeight || 68;
          const minDetailHideY = detailHdrH + (hasPreviewOffset ? 34 : 0) + 12;

          if (currentScrollY <= minDetailHideY || maxScroll <= minDetailHideY + 24) {
            setIsDetailHeaderHidden(false);
            accumulatedUp = 0;
            accumulatedDown = 0;
            lastDetailScrollYRef.current = currentScrollY;
            return;
          }

          const delta = currentScrollY - lastDetailScrollYRef.current;
          if (delta > 0) {
            accumulatedUp = 0;
            accumulatedDown += delta;
            if (accumulatedDown > 12) {
              setIsDetailHeaderHidden(true);
            }
          } else if (delta < 0) {
            accumulatedDown = 0;
            accumulatedUp += Math.abs(delta);
            const isNearBottomBounce = maxScroll > 48 && currentScrollY >= maxScroll - 24;
            const revealThreshold = isNearBottomBounce ? 24 : 6;
            if (accumulatedUp > revealThreshold) {
              setIsDetailHeaderHidden(false);
            }
          }

          lastDetailScrollYRef.current = currentScrollY;
          return;
        }

        // Prevent hiding sticky header/search while still sitting in-flow above the catalog items
        // (avoids an empty gap between the CTA banner and the product grid on short scroll or 1-item catalogs).
        const previewOffset = isStoreOwner ? ((document.querySelector('.mobile-preview-bar') as HTMLElement | null)?.offsetHeight || 0) : 0;
        let hasScrolledPastStickySlot = false;
        if (catalogStickySentinelRef.current) {
          const sentinelTop = catalogStickySentinelRef.current.getBoundingClientRect().top;
          hasScrolledPastStickySlot = sentinelTop <= (previewOffset + 12);
        } else {
          const topStackH = mobileTopStackRef.current?.offsetHeight || 64;
          hasScrolledPastStickySlot = currentScrollY > (topStackH + previewOffset + 16);
        }

        if (currentScrollY <= 30 || !hasScrolledPastStickySlot) {
          setIsFilterHidden(false);
          accumulatedUp = 0;
          accumulatedDown = 0;
          lastFilterScrollYRef.current = currentScrollY;
          return;
        }

        const delta = currentScrollY - lastFilterScrollYRef.current;

        if (delta > 0) {
          // User is scrolling DOWN past the sticky slot
          accumulatedUp = 0;
          accumulatedDown += delta;
          if (accumulatedDown > 10) {
            setIsFilterHidden(true);
          }
        } else if (delta < 0) {
          // User is scrolling UP (instant reveal on slight scroll up, ignoring bottom overscroll bounce)
          accumulatedDown = 0;
          accumulatedUp += Math.abs(delta);
          const isNearBottomBounce = maxScroll > 48 && currentScrollY >= maxScroll - 24;
          const revealThreshold = isNearBottomBounce ? 24 : 5;
          if (accumulatedUp > revealThreshold) {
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
  }, [isDetailActive, selectedFauna?.id, activeTab, isStoreOwner]);

  // Sync profile when adminUser loads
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

  // Real Google OAuth 2.0 SSO Handler Mobile (Google Accounts Popup Window & GSI API)
  const processGoogleUserPayload = async (googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) => {
    const { runProcessGoogleUserPayload } = await import('./actions/mobileDeferredActions');
    return runProcessGoogleUserPayload(actionCtxRef.current, googleUser);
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
      showToast('Popup diblokir oleh browser Anda. Silakan izinkan popup untuk login dengan Google.', 'error');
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
        } catch (_) { }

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
          try { popup.close(); } catch (_) { }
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
      } catch (_) { }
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
        } catch (_) { }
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
        try { bc.close(); } catch (_) { }
      }
    };
  }, []);

  // Handle Login Submit

  const handleRegisterSubmit = async (e?: React.FormEvent, overrideToken?: string) => {
    if (e) e.preventDefault();
    const { runHandleRegisterSubmit } = await import('./actions/mobileDeferredActions');
    return runHandleRegisterSubmit(actionCtxRef.current, e, overrideToken);
  };

  const processCheckoutSubmission = async (isFreeCoupon: boolean, overrideToken?: string, planOverride?: string) => {
    const { runProcessCheckoutSubmission } = await import('./actions/mobileDeferredActions');
    return runProcessCheckoutSubmission(actionCtxRef.current, isFreeCoupon, overrideToken, planOverride);
  };

  // Profile In-Place OTP Handler (Mobile)
  const handleRequestProfileOtp = async () => {
    const { runHandleRequestProfileOtp } = await import('./actions/mobileDeferredActions');
    return runHandleRequestProfileOtp(actionCtxRef.current);
  };

  // Mobile Backup Password Handler
  const handleSaveBackupPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleSaveBackupPassword } = await import('./actions/mobileDeferredActions');
    return runHandleSaveBackupPassword(actionCtxRef.current, e);
  };

  // Dedicated Navigation for Multi-Step Registration & Checkout Flow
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
      // Use replaceState specifically when stepping backward in the onboarding wizard
      // so that forward steps (like /checkout) are completely superseded and never trapped in history.back()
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
    // Preserve user inputs! Navigate back to Step 3 so user can change plan or edit info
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

    smartBack('/');
  };

  const handleCancelRegistration = () => {
    setShowMobileCancelModal(true);
  };

  const handleConfirmMobileCancel = () => {
    setShowMobileCancelModal(false);
    resetRegisterFormState();
    setAppliedCoupon(null);
    setPaymentProofPreview(null);
    clearStoredRegistrationToken();
    clearRegistrationDrafts();
    setPortalTab('home');
    window.history.pushState(null, '', '/');
  };

  const handleCancelCheckout = handleBackToPlanSelect;

  const handleLandingPlanSelect = (plan: 'free' | 'pro_starter' | 'pro_business') => {
    const isAuth = hasValidSessionToken();
    if (isAuth) {
      clearRegistrationDrafts();
      const destination = resolveAuthenticatedRedirect(adminUser);
      if (plan === 'free') {
        window.location.replace(destination);
      } else {
        const rawStores = localStorage.getItem('catavor_stores');
        let storesList: any[] = [];
        if (rawStores) {
          try { storesList = JSON.parse(rawStores); } catch {}
        }
        if (!storesList.length && (adminUser as any)?.stores?.length) {
          storesList = (adminUser as any).stores;
        }
        const activeSlug = resolveActiveStoreSlug() || (adminUser as any)?.store_slug || storesList[0]?.slug;
        if (activeSlug && !isReservedStoreSlug(activeSlug)) {
          window.location.replace(appendViewParam(`/${activeSlug}/admin/subscription?plan=${plan}`));
        } else {
          window.location.replace(destination);
        }
      }
    } else {
      setRegisterStep(1);
      setRegisterPlan(plan);
      setRegisterBillingCycle('monthly');
      setPortalTab('register');
      window.history.pushState({ tab: 'register', step: 1 }, '', `/register?plan=${plan}`);
    }
  };

  // Menyelesaikan sesi login setelah kredensial valid: dipakai jalur password maupun MFA.
  const finalizeLogin = (data: any, currentRequestedSlug: string | null) => {
      mobileLastTokenCheckTimeRef.current = Date.now();
      mobileVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
      markClientSessionActive()
      localStorage.setItem('catavor_user', JSON.stringify(data.user))
      if (data.stores && Array.isArray(data.stores)) {
        localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
        setUserStores(data.stores);
      }
      const actSlug = (data.active_store?.slug || data.user?.store_slug || currentRequestedSlug || '').toLowerCase();
      const isLoginStoreSusp = Boolean(
        data.active_store?.is_suspended ||
        data.active_store?.dormancy_status === 'suspended' ||
        (data.stores && Array.isArray(data.stores) && data.stores.some((s: any) => (actSlug ? s.slug?.toLowerCase() === actSlug : true) && (s.is_suspended || s.dormancy_status === 'suspended')))
      );
      if (isLoginStoreSusp) {
        if (actSlug) {
          try { sessionStorage.setItem(`catavor_store_suspended_${actSlug}`, '1'); } catch { }
        }
        setSettings(prev => ({
          ...prev,
          is_suspended: true,
          dormancy_status: 'suspended'
        }));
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
        localStorage.removeItem('catavor_active_slug');
        sessionStorage.removeItem('catavor_active_slug_selected');
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(null);
        setPortalTab('home');
        setView('tabs');
        setActiveTab('admin');
        window.history.pushState({}, '', '/admin?tab=dashboard');
        showToast('Selamat datang di Platform Console!', 'success');
        return;
      }

      // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
      if (currentRequestedSlug) {
        sessionStorage.removeItem('catavor_auth_redirect');
        const targetSlug = currentRequestedSlug;
        saveUserActiveSlug(data.user.id, targetSlug);
        localStorage.setItem('catavor_active_slug', targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        window.location.href = `/${targetSlug}/admin`;
        return;
      }

      // Case 2: Restored redirect
      try {
        const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
        if (savedRedirect) {
          sessionStorage.removeItem('catavor_auth_redirect');
          const parsed = JSON.parse(savedRedirect);
          if (parsed.path && parsed.path.includes('/admin')) {
            const pathSlug = parsed.path.split('/').filter(Boolean)[0];
            if (pathSlug && !isReservedStoreSlug(pathSlug)) {
              saveUserActiveSlug(data.user.id, pathSlug);
              localStorage.setItem('catavor_active_slug', pathSlug);
            }
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            window.location.href = parsed.path;
            return;
          }
        }
      } catch (e) { }

      // Case 3: Target Store Resolution for Merchants (single, remembered, active, or user store_slug)
      const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
      const rememberedSlug = getSavedUserSlug(data.user.id);
      const resolvedTargetSlug =
        data.active_store?.slug ||
        data.user?.store_slug ||
        (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug) ? rememberedSlug : null) ||
        (availableStores.length > 0 ? availableStores[0]?.slug : null) ||
        localStorage.getItem('catavor_active_slug');

      if (resolvedTargetSlug && !isReservedStoreSlug(resolvedTargetSlug)) {
        saveUserActiveSlug(data.user.id, resolvedTargetSlug);
        localStorage.setItem('catavor_active_slug', resolvedTargetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        window.location.href = `/${resolvedTargetSlug}/admin`;
        return;
      }

      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
      window.location.href = '/catalogs';
      return;
  }

  const handleMFAVerified = (data: any) => {
    const pending = mfaChallenge;
    setMfaChallenge(null);
    if (!pending || !data?.user) { setLoginError('Respons verifikasi tidak lengkap. Silakan login ulang.'); return; }
    finalizeLogin(data, pending.slug);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleLoginSubmit } = await import('./actions/mobileDeferredActions');
    return runHandleLoginSubmit(actionCtxRef.current, e);
  };

  // Handle First Time Password change
  const handleFirstPasswordSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleFirstPasswordSubmit } = await import('./actions/mobileDeferredActions');
    return runHandleFirstPasswordSubmit(actionCtxRef.current, e);
  };

  // Atomic transient overlay and modal cleanup helper (Task 1.4)
  const closeAllTransientOverlays = useCallback(() => {
    setShowLightbox(false);
    setSelectedFauna(null);
    setIsDetailActive(false);
    setIsDetailHeaderHidden(false);
    lastDetailScrollYRef.current = 0;
    activeDetailItemIdRef.current = null;
    isDetailActiveRef.current = false;
    setActionMenuData(null);
    setShowStoreSwitcherModal(false);
    setShowCreateStoreModal(false);
    setIsCreatingTicket(false);
    setSelectedTicket(null);
    setSelectedNotification(null);
    try {
      sessionStorage.removeItem('catavor_merchant_active_ticket_id');
      sessionStorage.removeItem('catavor_merchant_active_ticket_data');
      sessionStorage.removeItem('catavor_active_notification_id');
      sessionStorage.removeItem('catavor_active_notification_data');
    } catch { }
    setShowCategorySheet(false);
    setShowSortSheet(false);
    setShowFilterSheet(false);
    setShowAdminFilterSheet(false);
    setShowProductTypeSelector(false);
    setReportModalData(null);
    setShowPurchaseOptions(false);
    setShowDiscardConfirmSheet(false);
    setArchiveConfirmModal(null);
  }, []);

  // Navigation helpers
  const goToCatalog = () => {
    closeAllTransientOverlays()
    setActiveTab('catalog')
    const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
    if (slug) window.history.pushState({}, '', appendViewParam(buildPublicStorePath(slug)));
  }

  const goToAbout = () => {
    closeAllTransientOverlays()
    setActiveTab('about')
    const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
    if (slug) window.history.pushState({}, '', appendViewParam(buildPublicStorePath(slug, '/about')));
  }

  // Handle Logout
  const handleLogout = async (customRedirectUrl?: string | React.MouseEvent) => {
    const isStaff = isPlatformAdmin(adminUser) || isSuperAdmin(adminUser);
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformAdminPath = curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath === '/ops';
    const redirectUrlStr = typeof customRedirectUrl === 'string' ? customRedirectUrl : undefined;
    const targetLoginUrl = redirectUrlStr || (isStaff || isPlatformAdminPath ? '/admin' : '/login');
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
        showToast('Selamat! Katalog Anda telah berhasil di-upgrade ke Plan Pro (Unlimited)!')
        loadData()
      } else {
        showToast(data.message || 'Gagal upgrade plan', 'error')
      }
    } catch (err) {
      showToast('Terjadi kesalahan saat upgrade plan', 'error')
    }
  }

  // Handle Profile Update
  const handleProfileUpdate = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleProfileUpdate } = await import('./actions/mobileDeferredActions');
    return runHandleProfileUpdate(actionCtxRef.current, e);
  };

  // Extract YouTube ID
  const getYoutubeEmbedUrl = (url: string | null) => {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11)
      ? `https://www.youtube.com/embed/${match[2]}`
      : '';
  }

  // Rupiah Formatter
  const formatRupiah = (num: number) => {
    return formatCatalogPrice(num)
  }

  // Save Settings
  const handleSettingsSave = async (e?: React.FormEvent, forceConfirmSlug: boolean = false) => {
    if (e) e.preventDefault();
    const { runHandleSettingsSave } = await import('./actions/mobileDeferredActions');
    return runHandleSettingsSave(actionCtxRef.current, e, forceConfirmSlug);
  };

  const handleThemeSelect = async (themeId: string, themeName: string) => {
    const { runHandleThemeSelect } = await import('./actions/mobileDeferredActions');
    return runHandleThemeSelect(actionCtxRef.current, themeId, themeName);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const { runHandleLogoUpload } = await import('./actions/mobileDeferredActions');
    return runHandleLogoUpload(actionCtxRef.current, e);
  };

  // Open Add Form
  // Open Create Form with Dynamic Quota Guard
  const openCreateSheet = () => {
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Tambah item nonaktif: toko dibekukan', 'error');
      return;
    }
    const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
    const currentActive = storeQuota?.active_items_count ?? faunas.filter(f => (f as any).is_active !== false).length;
    if (maxActive !== -1 && currentActive >= maxActive) {
      showToast(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
      setActiveTab('admin');
      setAdminSubTab('subscription');
      const slug = getStoreSlug();
      if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
      return;
    }
    resetCrudState('physical')
    setShowProductTypeSelector(true)
    setView('product-type-selector')
  }

  const handleSelectProductType = (type: ItemCategoryType) => {
    setShowProductTypeSelector(false)
    const typeConfig = getItemTypeFormConfig(type);
    const foodPreset = type === 'food' ? CULINARY_SMART_PRESETS['Makanan Siap Santap'] : null;

    // If changing type from within an active form session, adapt type & defaults while preserving user input
    if (isChangingTypeInEditor) {
      const targetDraft = restoreTypeDraft(type, typeDraftsRef.current);
      setCrudForm(prev => {
        return {
          ...prev,
          product_type: type,
          class: targetDraft.class || typeConfig.defaultCategory,
          shipping_coverage: targetDraft.shipping_coverage || typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
          conservation_status: targetDraft.conservation_status || getAvailabilityStatusOptions(type)[0].value,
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

      setIsChangingTypeInEditor(false);
      setCrudFieldErrors({});
      setView('fauna-editor');
      showToast(`Format katalog beralih ke ${typeConfig.typeName}. Data umum & foto dipertahankan.`, 'info');
      return;
    }

    // New item creation: completely fresh reset for the selected type
    markUserNavigation()
    resetCrudState(type)
    setView('fauna-editor')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleExitProductTypeSelector = () => {
    setShowProductTypeSelector(false)
    if (isChangingTypeInEditor) {
      setView('fauna-editor')
      setIsChangingTypeInEditor(false)
    } else {
      resetCrudState('physical')
      setView('tabs')
      setActiveTab('admin')
      setAdminSubTab('items')
    }
  }
  exitProductTypeSelectorRef.current = handleExitProductTypeSelector

  // Open Item Clarification Ticket for Moderated/Hidden Items
  const handleOpenItemClarificationTicket = (item: any) => {
    const slug = getStoreSlug();
    const itemId = item.id;
    const itemName = item.name;
    const reason = item.moderation_reason || 'Penonaktifan oleh Tim Kepatuhan Platform';
    const reportCode = `ITM-${itemId}`;

    const appealSubject = `[Klarifikasi Produk] Penonaktifan Item ${itemName} (#${itemId})`;
    const appealMessage = `Yth. Tim Kepatuhan & Dukungan Catavor,

Saya bermaksud mengajukan permohonan klarifikasi / peninjauan kembali terkait produk katalog kami yang dinonaktifkan oleh moderasi:
• ID Produk: #${itemId}
• Nama Produk: ${itemName}
• Alasan Moderasi: "${reason}"

---
Penjelasan / Klarifikasi dari Pengelola Toko:
[Silakan tuliskan penjelasan, kepemilikan izin resmi, atau klarifikasi Anda di sini...]

Dokumen Pendukung:
[Saya bersedia melampirkan foto fisik produk asli / bukti sertifikasi resmi pada tiket ini jika diperlukan]

Mohon bantuan untuk meninjau kembali produk kami. Terima kasih atas pengertian dan kerjasamanya.`;

    setNewTicketForm({
      subject: appealSubject,
      category: 'compliance',
      priority: 'high',
      message: appealMessage
    });

    setIsDetailActive(false);
    setActiveTab('admin');
    setAdminSubTab('help');
    setIsCreatingTicket(true);
    setSelectedTicket(null);
    setSelectedNotification(null);
    showToast('Formulir klarifikasi produk telah disiapkan.', 'success');
    if (slug) {
      window.history.pushState({}, '', `/${slug}/admin/help?action=appeal&report=${reportCode}`);
    }
  };

  // Open Edit Form with Anti-Cheat Protection + On-Demand Single-Item Hydration
  const openEditSheet = async (rawItem: Fauna) => {
    const { runOpenEditSheet } = await import('./actions/mobileDeferredActions');
    return runOpenEditSheet(actionCtxRef.current, rawItem);
  };

  // Save Item with Deferred Upload Architecture (Zero Storage Leak on Cancel/DC)
  const handleFaunaSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleFaunaSubmit } = await import('./actions/mobileDeferredActions');
    return runHandleFaunaSubmit(actionCtxRef.current, e);
  };

  // Format storage helper for UI
  const formatStorageValue = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    const mb = bytes / (1024 * 1024);
    if (mb < 1024) return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(1)} GB`;
  };

  // Helper to normalize storage URL to root-relative path for reliable loading & CSP compliance
  const normalizeUploadedUrl = (rawUrl?: string): string => {
    if (!rawUrl) return '';
    const idx = rawUrl.indexOf('/storage/');
    if (idx !== -1) {
      return rawUrl.substring(idx);
    }
    return rawUrl;
  };

  const BROKEN_IMG_FALLBACK = "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2264%22%20height%3D%2264%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%221.5%22%3E%3Crect%20width%3D%2218%22%20height%3D%2218%22%20x%3D%223%22%20y%3D%223%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Ccircle%20cx%3D%229%22%20cy%3D%229%22%20r%3D%222%22%2F%3E%3Cpath%20d%3D%22m21%2015-3.086-3.086a2%202%200%200%200-2.828%200L6%2021%22%2F%3E%3Cline%20x1%3D%222%22%20y1%3D%222%22%20x2%3D%2222%22%20y2%3D%2222%22%20stroke%3D%22%23ef4444%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E";

  // Handle Single File Selection with Instant Local Preview (Deferred Upload: 0 Network, 0 Storage Leak)
  const handleImageUpload = (index: number, file: File) => {
    setCrudError(null)
    const localUrl = URL.createObjectURL(file)
    const newImages = [...crudImages]
    const oldUrl = newImages[index]
    if (oldUrl && oldUrl.startsWith('blob:')) {
      try { URL.revokeObjectURL(oldUrl); } catch { }
    }
    newImages[index] = localUrl
    setCrudImages(newImages)

    const newFiles = [...crudImageFiles]
    newFiles[index] = file
    setCrudImageFiles(newFiles)
  }

  // Handle Multiple Files Selection at once with Instant Local Previews (Deferred Upload: 0 Network, 0 Storage Leak)
  const handleBatchImageUpload = (files: FileList) => {
    if (!files || files.length === 0) return
    setCrudError(null)

    const fileArray = Array.from(files)
    if (fileArray.length > MAX_PRODUCT_PHOTOS) {
      showToast(`Maksimal ${MAX_PRODUCT_PHOTOS} foto. Hanya ${MAX_PRODUCT_PHOTOS} foto pertama yang akan diproses.`, 'info')
    }
    const filesToUpload = fileArray.slice(0, MAX_PRODUCT_PHOTOS)

    const newBlobUrls: string[] = []
    const newFiles: File[] = []
    filesToUpload.forEach(f => {
      newBlobUrls.push(URL.createObjectURL(f))
      newFiles.push(f)
    })

    // Combine with existing non-empty images
    const existingPairs: { url: string; file: File | null }[] = []
    crudImages.forEach((u, i) => {
      if (u.trim()) {
        existingPairs.push({ url: u, file: crudImageFiles[i] || null })
      }
    })

    const combinedPairs = [...existingPairs, ...newBlobUrls.map((u, i) => ({ url: u, file: newFiles[i] }))].slice(0, MAX_PRODUCT_PHOTOS)
    if (combinedPairs.length === 0) {
      setCrudImages([''])
      setCrudImageFiles([null])
    } else {
      setCrudImages(combinedPairs.map(p => p.url))
      setCrudImageFiles(combinedPairs.map(p => p.file))
    }

    showToast(`${filesToUpload.length} foto dipilih (preview instan, siap disimpan saat Anda klik Simpan Item)!`, 'info')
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

  const handleAddMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string, resetInput: (val: string) => void) => {
    const { runHandleAddMasterOption } = await import('./actions/mobileDeferredActions');
    return runHandleAddMasterOption(actionCtxRef.current, field, value, resetInput);
  };

  const handleRenameMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', oldValue: string, newValue: string) => {
    const { runHandleRenameMasterOption } = await import('./actions/mobileDeferredActions');
    return runHandleRenameMasterOption(actionCtxRef.current, field, oldValue, newValue);
  };

  const handleApplyPreset = async (presetKey: string) => {
    const { runHandleApplyPreset } = await import('./actions/mobileDeferredActions');
    return runHandleApplyPreset(actionCtxRef.current, presetKey);
  };

  // Delete Item
  const handleFaunaDelete = async (id: number) => {
    const { runHandleFaunaDelete } = await import('./actions/mobileDeferredActions');
    return runHandleFaunaDelete(actionCtxRef.current, id);
  };

  // Open Details Sheet with Scroll Position Memory
  const openDetailsSheet = async (id: number, options?: { fromPopState?: boolean; initialItem?: Fauna }) => {
    try {
      // Explicit user navigation intent: opening an item detail must PUSH a history
      // entry (unless hydrating via popstate), preserving multi-item recommendation back navigation.
      if (!options?.fromPopState) {
        markUserNavigation();
      }
      activeDetailItemIdRef.current = String(id);
      activeMobileDetailRequestIdRef.current = id;
      setDetailRecommendations(null);
      // Only capture catalog scroll position when entering detail from the catalog grid/list
      const enteringFromList = !isDetailActiveRef.current;
      // 1. Instant optimistic load from explicit item or already-loaded server catalog items
      const listSnapshot = [...serverCatalogItems, ...(serverAdminItems || []), ...(faunasRef.current || [])];
      const localItem = options?.initialItem || listSnapshot.find(f => f && f.id === id);
      if (localItem) {
        if (enteringFromList) {
          catalogScrollYRef.current = window.scrollY;
        }
        setSelectedFauna(localItem);
        setActiveImageIndex(0);
        setIsDetailHeaderHidden(false);
        lastDetailScrollYRef.current = 0;
        setIsDetailActive(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
      }

      // 2. Fetch fresh detailed item + recommendations in parallel via apiClient
      const currentSlug = storeSlug || getStoreSlug() || '';
      const [res, recRes] = await Promise.all([
        apiClient.get<any>(`/products/${id}`, { slug: currentSlug }),
        apiClient.get<any>(`/products/${id}/recommendations`, { slug: currentSlug }).catch(() => null),
      ]);
      if (activeMobileDetailRequestIdRef.current !== id) return;
      if (recRes && recRes.success && Array.isArray(recRes.data)) {
        setDetailRecommendations(recRes.data);
      }
      if (res && res.success && res.data) {
        if (!localItem) {
          if (enteringFromList) {
            catalogScrollYRef.current = window.scrollY;
          }
          setActiveImageIndex(0);
          setIsDetailHeaderHidden(false);
          lastDetailScrollYRef.current = 0;
          setIsDetailActive(true);
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        setSelectedFauna(res.data);
        activeDetailItemIdRef.current = String(res.data.id);
      } else if (!localItem) {
        showToast?.(res?.message || 'Item tidak ditemukan atau sedang dinonaktifkan.', 'error');
        handleCloseDetailSheet();
      }
    } catch (err: any) {
      if (activeMobileDetailRequestIdRef.current !== id) return;
      console.error(err);
      if (!serverCatalogItems.some(f => f.id === id) && !faunas.some(f => f.id === id)) {
        showToast?.(err?.message || 'Gagal memuat detail item.', 'error');
        handleCloseDetailSheet();
      }
    }
  }

  // Close Details Sheet with Clean Scroll to Top (Specifically when returning from item detail page)
  const handleCloseDetailSheet = () => {
    const wasDetail = isDetailActiveRef.current || !!activeDetailItemIdRef.current || isDetailActive;
    closeAllTransientOverlays();
    setIsFilterHidden(false)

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
  }

  // Get recommendations for mobile (Server /recommendations API first, local fallback)
  const getRecommendations = (fauna: Fauna) => {
    return resolveRecommendationsList(detailRecommendations, fauna, serverCatalogItems);
  }

  // Dynamic Theme Style Resolver for Multi-Tenant Loading Gate Screen
  

  // Render App Readiness Loader Gate Screen
    actionCtxRef.current = {
    MAX_PRODUCT_PHOTOS,
    activeDetailItemIdRef,
    activeMobileEditHydrateIdRef,
    adminUser,
    agreeTerms,
    analyticsPeriod,
    appliedCoupon,
    backupPasswordForm,
    catalogMetrics,
    checkAuthResponse,
    createStoreForm,
    createStoreSlugStatus,
    crudForm,
    crudImageFiles,
    crudImages,
    crudMode,
    csatComment,
    csatRating,
    currentSuspensionCaseId,
    customClass,
    customConservationStatus,
    customDomainInput,
    customHabitat,
    debouncedTicketSearch,
    dynamicPlatformFavicon,
    editId,
    faunas,
    faunasRef,
    fetchMyQuota,
    fetchNotificationsFromBackend,
    fetchSupportTickets,
    fetchTicketDetails,
    finalizeLogin,
    firstPasswordForm,
    getAuthHeaders,
    getStoreSlug,
    handleStartOrOpenAppeal,
    handleUnauthorized,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isFirstTicketLoadRef,
    isFirstTimeLogin,
    isFreePrice,
    isReservedStoreSlug,
    isSuspendedAccountState,
    lastPaidPriceRef,
    loadData,
    loginForm,
    masterCategoryContextTab,
    mobileAnalyticsCacheRef,
    mobileAulaaChannel,
    mobileCatalogMetricsLastFetchRef,
    mobileFetchTicketsPingRef,
    mobileIsFetchingTicketDetailsRef,
    mobileIsFetchingTicketsRef,
    mobileLastTicketsFetchTimeRef,
    mobileLastTokenCheckTimeRef,
    mobileSettingsTab,
    mobileVerifiedTokenRef,
    normalizeUploadedUrl,
    openEditSheet,
    paymentMethod,
    paymentProofNote,
    paymentProofPreview,
    pendingStoreLogo,
    pendingStoreLogoRef,
    platformSettings,
    playSupportChime,
    prevTicketMessagesRef,
    profileForm,
    profileOtpCode,
    profilePasswordMode,
    readTicketIdsRef,
    registerBillingCycle,
    registerForm,
    registerPlan,
    resetCrudState,
    selectedPaymentFamily,
    selectedTicket,
    setActiveImageIndex,
    setActiveTab,
    setAdminItemsRefreshKey,
    setAdminSubTab,
    setAdminUser,
    setAgreeTermsError,
    setAnalyticsData,
    setAnalyticsLoading,
    setBackupPasswordError,
    setBackupPasswordForm,
    setBackupPasswordLoading,
    setBackupPasswordSuccess,
    setCreateStoreError,
    setCreateStoreFieldErrors,
    setCreateStoreForm,
    setCreateStoreLoading,
    setCreateStoreSlugStatus,
    setCrudError,
    setCrudFieldErrors,
    setCrudForm,
    setCrudImageFiles,
    setCrudImages,
    setCrudLoading,
    setCrudMode,
    setCustomClass,
    setCustomConservationStatus,
    setCustomDomainLoading,
    setCustomHabitat,
    setCustomShippingCoverage,
    setEditId,
    setEditingModerationMeta,
    setFaunas,
    setFirstPasswordError,
    setFirstPasswordFieldErrors,
    setFirstPasswordLoading,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setIsCreatingTicket,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setIsFreePrice,
    setIsPasswordChanged,
    setIsStartingAppeal,
    setIsSubmittingCSAT,
    setIsUploadingAttachment,
    setLoadingTickets,
    setLoginError,
    setLoginFieldErrors,
    setLoginLoading,
    setLoginRedirectPortal,
    setLogoUploading,
    setMfaChallenge,
    setMfaSetupPending,
    setMfaStepUpAction,
    setMobileGatewayDisruption,
    setMobileGatewayPhase,
    setMobileGatewayRedirectUrl,
    setMobileSettingsTab,
    setNewTicketForm,
    setPendingCheckoutIsFree,
    setPendingCheckoutPlanOverride,
    setPendingStoreLogo,
    setPortalTab,
    setPresetModalData,
    setProfileError,
    setProfileFieldErrors,
    setProfileForm,
    setProfileLoading,
    setProfileOtpCode,
    setProfileOtpCooldown,
    setProfileOtpError,
    setProfileOtpLoading,
    setProfileOtpSent,
    setProfileOtpSuccess,
    setProfilePasswordMode,
    setProfileSuccess,
    setRegOTPCooldown,
    setRegOtpNextAction,
    setRegOtpNotice,
    setRegisterError,
    setRegisterForm,
    setRegisterLoading,
    setRegisterPlan,
    setRegisterStep,
    setRenameMasterModalData,
    setSelectedFauna,
    setSelectedNotification,
    setSelectedTicket,
    setServerAdminItems,
    setServerCatalogItems,
    setSettings,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsLoading,
    setSettingsSuccess,
    setShowBackupConfirmPasswordText,
    setShowBackupCurrentPasswordText,
    setShowBackupPasswordText,
    setShowCreateStoreModal,
    setShowCrudSheet,
    setShowCustomClassInput,
    setShowCustomConservationStatusInput,
    setShowCustomHabitatInput,
    setShowCustomShippingCoverageInput,
    setShowRegOTPModal,
    setShowSlugConfirmModal,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreSlug,
    setSupportUnreadCount,
    setSwitchingStoreSlug,
    setTicketMetrics,
    setTicketNewAttachments,
    setTicketReplyAttachments,
    setTicketTotalItems,
    setTicketTotalPages,
    setTickets,
    setToken,
    setUploadProgressText,
    setUserStores,
    setVerificationToken,
    setView,
    settings,
    settingsForm,
    settingsSlug,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomHabitatInput,
    showToast,
    slugCheckMessage,
    slugCheckStatus,
    storeQuota,
    storeSlug,
    storefrontWA,
    suspendedAppealInfo,
    syncMasterOptionsFromStore,
    ticketFilter,
    ticketLimit,
    ticketNewAttachments,
    ticketPage,
    ticketReplyAttachments,
    tickets,
    token,
    typeDraftsRef,
    userStores,
    verificationToken,
  };

  const earlyAppViewCtx: Record<string, any> = {
    BROKEN_IMG_FALLBACK,
    MAX_PRODUCT_PHOTOS,
    POLICY_TAB_LABELS,
    TICKET_CATEGORIES,
    TICKET_PRIORITIES,
    aboutSubView,
    actionMenuData,
    activeImageIndex,
    activeLightboxImage,
    activeTab,
    activityCategory,
    activityHasMore,
    activityLoading,
    activityLogs,
    activityPage,
    activitySearch,
    activitySearchInput,
    activitySearchTimerRef,
    activitySelectedLog,
    activityTotal,
    adminActiveFilter,
    adminCategoryCounts,
    adminCategorySearch,
    adminClassFilter,
    adminProductTypeFilter,
    adminSearch,
    adminSheetDragY,
    adminSortBy,
    adminSubTab,
    adminUser,
    agreeTerms,
    agreeTermsError,
    analyticsData,
    analyticsLoading,
    analyticsPeriod,
    appliedCoupon,
    archiveConfirmModal,
    attachmentLightbox,
    aulaaGatewayReady,
    aulaaGatewayStatus,
    availableAdminCategories,
    availableCategories,
    availableProductTypes,
    backupPasswordError,
    backupPasswordForm,
    backupPasswordLoading,
    backupPasswordSuccess,
    cancelDragY,
    catalogMetrics,
    catalogStickySentinelRef,
    categorySearch,
    checkAuthResponse,
    checkCreateStoreSlug,
    classFilter,
    clearCrudFieldError,
    closeAttachmentLightbox,
    closeCancelModalWithAnimation,
    closeQuickPolicySheet,
    closeSheetWithAnimation,
    closingSheet,
    couponInput,
    couponMsg,
    couponValidating,
    createAdminSheetDragHandlers,
    createStoreError,
    createStoreFieldErrors,
    createStoreForm,
    createStoreLoading,
    createStoreSlugChecking,
    createStoreSlugStatus,
    crudDropdownPicker,
    crudError,
    crudFieldErrors,
    crudForm,
    crudImages,
    crudLoading,
    crudMode,
    csatComment,
    csatHoverRating,
    csatRating,
    customClass,
    customConservationStatus,
    customShippingCoverage,
    debouncedSearch,
    deleteMasterModalData,
    detailHeaderRef,
    docPreview,
    dynamicFaqs,
    dynamicPlatformLandingMobileLogo,
    dynamicPlatformLightLogo,
    editingModerationMeta,
    error,
    expandedFaq,
    exportFormat,
    extendingActivity,
    externalUrlWarning,
    faunaToDelete,
    faunas,
    fetchActivityLogs,
    fetchAnalytics,
    fetchMyQuota,
    fetchMyStores,
    fetchNotificationsFromBackend,
    fetchSupportTickets,
    fetchTicketDetails,
    fieldErrors,
    filteredFaunas,
    filteredNotifications,
    filteredTickets,
    finalizeLogin,
    firstPasswordError,
    firstPasswordFieldErrors,
    firstPasswordForm,
    firstPasswordLoading,
    formatPrice,
    formatRupiah,
    formatStorageValue,
    gatewayActivationSuccess,
    gatewayOrderTerminal,
    generateRekberMessage,
    getAuthHeaders,
    getCategoryOptionsForType,
    getCleanDomain,
    getRecommendations,
    getStoreSlug,
    getThemeGateStyles,
    getTicketCategoryLabel,
    getTicketCategoryMeta,
    getTicketPriorityLabel,
    getTicketPriorityMeta,
    getTicketStatusBadge,
    goToRegisterStep,
    habitatFilter,
    handleAddMasterOption,
    handleApplyPreset,
    handleBackToPlanSelect,
    handleBatchImageUpload,
    handleCancelDragStart,
    handleCancelRegistration,
    handleClearReadNotifications,
    handleCloseDetailSheet,
    handleCloseStoreChooserModal,
    handleConfirmMobileCancel,
    handleCreateStoreSubmit,
    handleDeleteMasterOption,
    handleDismissNotification,
    handleDownloadAttachmentImage,
    handleDownloadDocument,
    handleExitProductTypeSelector,
    handleExportCatalog,
    handleExtendStoreActivity,
    handleFaunaDelete,
    handleFaunaSubmit,
    handleFirstPasswordSubmit,
    handleGoogleSSO,
    handleImageUpload,
    handleLandingPlanSelect,
    handleLoginSubmit,
    handleLogoUpload,
    handleLogout,
    handleMFAVerified,
    handleMarkAllAsRead,
    handleMarkAsRead,
    handleMobileConfirmDiscardAndExit,
    handleMobileConfirmSaveAndExit,
    handleNavigateToTicketFromNotif,
    handleNotifFilterChange,
    handleOpenAppealTicket,
    handleOpenFixItem,
    handleOpenPolicy,
    handlePolicyBack,
    handleProfileUpdate,
    handleRegisterSubmit,
    handleRenameMasterOption,
    handleSafeExternalRedirect,
    handleSaveBackupPassword,
    handleSelectMobilePaymentFamily,
    handleSelectProductType,
    handleSettingsSave,
    handleShareItem,
    handleShareStore,
    handleSheetDragEnd,
    handleSheetDragMove,
    handleSheetDragStart,
    handleStableLogout,
    handleStartOrOpenAppeal,
    handleSubmitCSAT,
    handleSwitchStore,
    handleThemeSelect,
    handleToggleActiveStatus,
    handleTrackNotifClick,
    handleUploadSupportAttachment,
    heroDragOffset,
    heroSwipedRef,
    heroTouchStartRef,
    initialGateLogoRef,
    initialProofOrder,
    initialProofUrl,
    initialSubscriptionOrders,
    inlineStoreWaError,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isAdminSheetDragging,
    isBatchUploading,
    isCancelDragging,
    isCatalogLoading,
    isClosingCancelModal,
    isClosingQuickPolicy,
    isCreatingTicket,
    isDetailActive,
    isDetailHeaderHidden,
    isExportingActivity,
    isExportingCatalog,
    isFetchingMore,
    isFilterHidden,
    isFirstTimeLogin,
    isFormDirty,
    isFreePrice,
    isHeroDragging,
    isHybridStore,
    isPasswordChanged,
    isQuickPolicyDragging,
    isReservedStoreSlug,
    isServerAdminFiltering,
    isSheetDragging,
    isStartingAppeal,
    isStoreOwner,
    isStoreSuspended,
    isSubmittingCSAT,
    isSubmittingReply,
    isSubmittingReport,
    isSubmittingTicket,
    isSuspendedAccountState,
    isUploadingAttachment,
    isUserNavRef,
    itemsPage,
    landingCategory,
    lastPaidPriceRef,
    lightboxIndex,
    liveAulaaMethods,
    loadData,
    loadMoreNotifications,
    loading,
    loadingMore,
    loadingTickets,
    loginError,
    loginFieldErrors,
    loginForm,
    loginLoading,
    loginRedirectPortal,
    logoUploading,
    masterCategoryContextTab,
    messagesEndRef,
    mfaChallenge,
    mfaSetupPending,
    mfaStepUpAction,
    mobileAccountSubTab,
    mobileAulaaChannel,
    mobileGatewayDisruption,
    mobileGatewayPhase,
    mobileGatewayRedirectUrl,
    mobileIdentity,
    mobilePickedFamilyRef,
    mobileSettingsTab,
    mobileSubPageView,
    newClassInput,
    newTicketForm,
    normalizeUploadedUrl,
    notifCategoryFilter,
    notifFilter,
    notifHasMore,
    notifInitialLoading,
    notifLoadingMore,
    notifPage,
    notifSearchQuery,
    notifSecurityCount,
    notifSentinelRef,
    notifSystemCount,
    notifications,
    openArchiveConfirmModal,
    openCreateSheet,
    openDetailsSheet,
    openDocumentPreview,
    openEditSheet,
    openForgotPasswordModal,
    openStoreChooserModal,
    paginatedAdminItems,
    parseModerationCase,
    parseRupiahInput,
    paymentMethod,
    paymentProofError,
    paymentProofNote,
    paymentProofPreview,
    pendingNotifDelete,
    pendingStoreLogo,
    platformBranding,
    platformSettings,
    policies,
    portalTab,
    presetModalData,
    processCheckoutSubmission,
    productTypeCounts,
    productTypeFilter,
    profileError,
    profileFieldErrors,
    profileForm,
    profileLoading,
    profileSuccess,
    publicCategoryCounts,
    quickPolicyDragY,
    quickPolicyDragYRef,
    quickPolicyTouchStartY,
    readCount,
    readTicketIdsRef,
    registerError,
    registerForm,
    registerLoading,
    registerPlan,
    registerStep,
    renameMasterModalData,
    renderPolicyPage,
    reportEmail,
    reportFormError,
    reportModalData,
    reportNotes,
    reportReason,
    resetCrudState,
    resetRegisterFormState,
    resolveSafeRekberHref,
    search,
    selectedFauna,
    selectedNotification,
    selectedPaymentFamily,
    selectedTicket,
    serverAdminTotal,
    serverCatalogItems,
    serverPagination,
    setAboutSubView,
    setActionMenuData,
    setActiveImageIndex,
    setActiveLightboxImage,
    setActiveTab,
    setActivityCategory,
    setActivityPage,
    setActivitySearch,
    setActivitySearchInput,
    setActivitySelectedLog,
    setAdminActiveFilter,
    setAdminCategorySearch,
    setAdminClassFilter,
    setAdminProductTypeFilter,
    setAdminSearch,
    setAdminSheetDragY,
    setAdminSortBy,
    setAdminSubTab,
    setAgreeTerms,
    setAgreeTermsError,
    setAnalyticsPeriod,
    setAppliedCoupon,
    setArchiveConfirmModal,
    setAttachmentLightbox,
    setBackupPasswordForm,
    setCategorySearch,
    setClassFilter,
    setCouponInput,
    setCouponMsg,
    setCouponValidating,
    setCreateStoreFieldErrors,
    setCreateStoreForm,
    setCrudDropdownPicker,
    setCrudError,
    setCrudForm,
    setCrudImageFiles,
    setCrudImages,
    setCrudLoading,
    setCsatComment,
    setCsatRating,
    setCustomClass,
    setDeleteMasterModalData,
    setDocPreview,
    setExpandedFaq,
    setExportFormat,
    setExternalUrlWarning,
    setFaunaToDelete,
    setFieldErrors,
    setFirstPasswordFieldErrors,
    setFirstPasswordForm,
    setGatewayActivationSuccess,
    setGatewayOrderTerminal,
    setHabitatFilter,
    setHeroDragOffset,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setIsChangingTypeInEditor,
    setIsCreatingTicket,
    setIsDetailActive,
    setIsExportingActivity,
    setIsFirstTimeLogin,
    setIsFreePrice,
    setIsHeroDragging,
    setIsQuickPolicyDragging,
    setIsSubmittingReply,
    setIsSubmittingReport,
    setIsSubmittingTicket,
    setItemsPage,
    setLightboxIndex,
    setLoginError,
    setLoginFieldErrors,
    setLoginForm,
    setMasterCategoryContextTab,
    setMfaChallenge,
    setMfaSetupPending,
    setMfaStepUpAction,
    setMobileAccountSubTab,
    setMobileAulaaChannel,
    setMobileGatewayDisruption,
    setMobileGatewayPhase,
    setMobileSettingsTab,
    setMobileSubPageView,
    setNewClassInput,
    setNewTicketForm,
    setNotifSearchQuery,
    setPaymentMethod,
    setPaymentProofError,
    setPaymentProofNote,
    setPaymentProofPreview,
    setPendingNotifDelete,
    setPendingStoreLogo,
    setPortalTab,
    setPresetModalData,
    setProductTypeFilter,
    setProfileFieldErrors,
    setProfileForm,
    setProfileSubTab,
    setQuickPolicyDragY,
    setRegOTPCooldown,
    setRegOtpNextAction,
    setRegOtpNotice,
    setRegisterError,
    setRegisterForm,
    setRegisterLoading,
    setRegisterPlan,
    setRegisterStep,
    setRenameMasterModalData,
    setReportEmail,
    setReportFormError,
    setReportModalData,
    setReportNotes,
    setReportReason,
    setSearch,
    setSelectedFauna,
    setSelectedNotification,
    setSelectedTicket,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsSlug,
    setShowAdminFilterSheet,
    setShowBackupConfirmPasswordText,
    setShowBackupCurrentPasswordText,
    setShowBackupPasswordSection,
    setShowBackupPasswordText,
    setShowCategorySheet,
    setShowCreateStoreModal,
    setShowCustomClassInput,
    setShowDiscardConfirmSheet,
    setShowExportSheet,
    setShowFilterSheet,
    setShowLightbox,
    setShowMarketplacesSubMenu,
    setShowMobilePortalMenu,
    setShowOfficialContactSheet,
    setShowPaymentSuccessModal,
    setShowProductTypeSelector,
    setShowPurchaseOptions,
    setShowRegOTPModal,
    setShowRekberExplainerModal,
    setShowSlugConfirmModal,
    setShowSortSheet,
    setShowStoreSwitcherModal,
    setSimulatedOrderToast,
    setSlugStatus,
    setSortBy,
    setStoreSlug,
    setTicketFieldErrors,
    setTicketFilter,
    setTicketNewAttachments,
    setTicketPage,
    setTicketReplyAttachments,
    setTicketReplyText,
    setTicketSearch,
    setTickets,
    setToast,
    setToken,
    setUserStores,
    setVerificationToken,
    setView,
    settings,
    settingsFieldErrors,
    settingsForm,
    settingsLoading,
    settingsSlug,
    settingsSuccess,
    sheetDragY,
    showAdminFilterSheet,
    showBackupConfirmPasswordText,
    showBackupCurrentPasswordText,
    showBackupPasswordSection,
    showBackupPasswordText,
    showCategorySheet,
    showCreateStoreModal,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomShippingCoverageInput,
    showDiscardConfirmSheet,
    showExportSheet,
    showFilterSheet,
    showLightbox,
    showMarketplacesSubMenu,
    showMobileCancelModal,
    showMobilePortalMenu,
    showOfficialContactSheet,
    showPaymentSuccessModal,
    showPurchaseOptions,
    showQuickPolicyModal,
    showRekberExplainerModal,
    showSlugConfirmModal,
    showSortSheet,
    showStoreSwitcherModal,
    showToast,
    simulatedOrderToast,
    slugCheckMessage,
    slugCheckStatus,
    slugChecking,
    slugStatus,
    sortBy,
    storeChooserComplianceAlert,
    storeQuota,
    storeSlug,
    storeWAContacts,
    storefrontWA,
    subscriptionPlans,
    supportAttachmentSrc,
    supportCreateIdemRef,
    supportReplyIdemRef,
    suspendedAppealInfo,
    switchingStoreSlug,
    syncMasterOptionsFromStore,
    themeMode,
    ticketFieldErrors,
    ticketFilter,
    ticketMetrics,
    ticketNewAttachments,
    ticketPage,
    ticketReplyAttachments,
    ticketReplyText,
    ticketSearch,
    ticketTotalItems,
    ticketTotalPages,
    tickets,
    toast,
    token,
    totalAdminPages,
    totalCatalogItemsCount,
    totalNotificationsCount,
    trackAnalytics,
    typeDraftsRef,
    unreadCount,
    unreadTicketsCount,
    uploadProgressText,
    uploadingIndex,
    userStores,
    validateStep1,
    validateStep2,
    verificationToken,
  };

  if (isAppInitializing) {
    return <MobileSplashGate ctx={earlyAppViewCtx} />;
  }

  // Render Dedicated Platform Administration Console for Platform Admins (Mobile)
  const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const isPlatformAdminPath = !isCatalogChooserRoute(currentPath) && (currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/'));
  if (token && isPlatformAdmin(adminUser) && isPlatformAdminPath) {
    return (
      <div style={{ minHeight: '100vh', width: '100%', maxWidth: '100vw', padding: 0, margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", boxSizing: 'border-box', overflowX: 'clip' }}>
        <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
          <PlatformRolePortal
          token={token || ''}
          currentUser={adminUser}
          onLogout={handleStableLogout}
        />
        </React.Suspense>
        {externalUrlWarning && (
          <ExternalLinkWarningModal
            url={externalUrlWarning}
            onClose={() => setExternalUrlWarning(null)}
          />
        )}
      </div>
    );
  }

  // Dedicated Pre-flight check for /login when user has a valid active session token
  const isLoginRoute = portalTab === 'login' || currentPath === '/login' || currentPath.endsWith('/login');
  if (isLoginRoute) {
    const curToken = token || (getClientSessionMarker());
    if (curToken && !isTokenExpired(curToken)) {
      const redirectUrl = resolveAuthenticatedRedirect(adminUser, storeSlug);
      window.location.replace(redirectUrl);
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-deep)', color: 'var(--text-muted)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          <p style={{ fontSize: '0.85rem' }}>Mengarahkan ke Dashboard...</p>
        </div>
      );
    }
  }

  // Dedicated Platform Staff Login Screen for Unauthenticated Platform Routes (Mobile)
  if (isPlatformAdminPath && (!token || !isPlatformAdmin(adminUser))) {
    return (
      <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
        <MobilePlatformLoginGate ctx={{ ...earlyAppViewCtx, currentPath }} />
      </React.Suspense>
    );
  }

  const renderMobileRegOtpModal = () => (
    showRegOTPModal ? (
      <React.Suspense fallback={null}>

    <SharedRegistrationOtpModal
      isOpen={showRegOTPModal}
      email={registerForm.email}
      recipientName={registerForm.name}
      apiBase={API_BASE}
      device="mobile"
      initialCooldown={regOTPCooldown}
      initialNotice={regOtpNotice}
      submitLabel={regOtpNextAction === 'step2' ? 'Verifikasi & Lanjutkan' : 'Verifikasi & Selesaikan'}
      onClose={() => setShowRegOTPModal(false)}
      onVerified={(verifiedToken) => {
        setStoredRegistrationToken(registerForm.email, verifiedToken);
        setVerificationToken(verifiedToken);
        setShowRegOTPModal(false);
        showToast('Email berhasil diverifikasi!');
        if (regOtpNextAction === 'checkout_submit') {
          processCheckoutSubmission(pendingCheckoutIsFree, verifiedToken, pendingCheckoutPlanOverride);
        } else if (regOtpNextAction === 'free_submit') {
          handleRegisterSubmit(undefined, verifiedToken);
        } else {
          goToRegisterStep(2);
        }
      }}
    />
  
      </React.Suspense>
    ) : null
  );

  const renderMobileForgotPasswordModal = () => (
    showForgotPasswordModal ? (
      <React.Suspense fallback={null}>

    <SharedForgotPasswordModal
      isOpen={showForgotPasswordModal}
      onClose={() => setShowForgotPasswordModal(false)}
      apiBase={API_BASE}
      device="mobile"
      initialEmail={forgotEmail}
      initialOtp={forgotOtpPrefill}
      initialStep={forgotPasswordStep}
      onResetSuccess={(res) => {
        if (res.authenticated && !res.mfaRequired && !res.mfaSetupRequired) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        setLoginForm({ email: res.email, password: res.newPassword });
        showToast('Kata sandi berhasil diperbarui! Silakan login.');
      }}
    />
  
      </React.Suspense>
    ) : null
  );

  // Render Landing Portal Page (Mobile Responsive Layout - strictly guarded so admin routes NEVER render landing page)
  const isAnyAdminPath = currentPath.includes('/admin') || currentPath.includes('/platform') || currentPath.includes('/ops');
  if (!storeSlug && !error && !isAnyAdminPath) {
    return (
      <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
        <MobilePublicPortalShell ctx={{ ...earlyAppViewCtx, currentPath, renderMobileRegOtpModal, renderMobileForgotPasswordModal }} />
      </React.Suspense>
    );
  }

  // Helper renderer: User Profile Form Content for Mobile
  

  // Helper renderer: Activity / Audit Logs Content for Mobile
  

  // Native App Standard: Show bottom nav across all primary merchant admin & storefront tabs, hide on modal/detail views
  const isBottomNavVisible = Boolean(
    settings?.dormancy_status !== 'suspended' &&
    !settings?.is_suspended &&
    settings?.dormancy_status !== 'banned' &&
    !showLightbox &&
    !actionMenuData &&
    !showStoreSwitcherModal &&
    !showCreateStoreModal &&
    view === 'tabs' &&
    (
      // 1. In Admin Mode: Show bottom bar ONLY across primary root merchant screens
      // (Menu dashboard, Inventaris items list, Settings root menu).
      // Automatically hide on all feature sub-pages / deep drill-downs:
      // (Analitik, Langganan, Profil Akun, Bantuan, Bagikan, Riwayat Log, RBAC, Kebijakan, Notifikasi, serta sub-halaman Pengaturan seperti Tema, Master, Profil, Kontak, Domain, dll.)
      (
        activeTab === 'admin' &&
        token &&
        (
          adminSubTab === 'menu' ||
          adminSubTab === 'items' ||
          (adminSubTab === 'settings' && (!mobileSettingsTab || mobileSettingsTab === 'menu'))
        )
      ) ||
      // 2. In Public Storefront Mode: Show bottom bar on root tabs (catalog, about), hide on item detail modal and QR code view
      (
        activeTab !== 'admin' &&
        !selectedFauna &&
        !isDetailActive &&
        !(activeTab === 'about' && aboutSubView === 'qrcode')
      )
    )
  );

  const isPublicPreviewMode = Boolean(
    isStoreOwner &&
    !error &&
    activeTab !== 'admin' &&
    (view === 'tabs' || isDetailActive) &&
    !window.location.pathname.toLowerCase().includes('/admin')
  );

  const renderMobilePreviewBar = (options?: { isDetail?: boolean }) => {
    if (!isPublicPreviewMode && !options?.isDetail) return null;
    if (options?.isDetail && (!isStoreOwner || activeTab === 'admin' || window.location.pathname.toLowerCase().includes('/admin'))) return null;

    const isMainRootPublicPage = (
      (activeTab === 'catalog' && !isDetailActive && !selectedFauna) ||
      (activeTab === 'about' && aboutSubView === 'main' && !isDetailActive && !selectedFauna)
    );
    const showAdminButton = Boolean(options?.isDetail || !isMainRootPublicPage);

    return (
      <aside
        aria-label="Mode Pratinjau Publik"
        className="mobile-preview-bar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 1100,
          width: '100%',
        }}
      >
        {/* Left: Refined Live Preview Indicator Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0, flexShrink: 0 }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: 'var(--primary-glow)',
            color: 'var(--primary)',
            border: '1px solid var(--border-light)',
            flexShrink: 0
          }}>
            <Eye size={12} />
          </span>
          <span style={{
            fontSize: '0.74rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap'
          }}>
            {showAdminButton ? 'Pratinjau' : 'Mode Pratinjau Katalog'}
          </span>
          {!showAdminButton && (
            <span style={{
              fontSize: '0.67rem',
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}>
              — Tampilan Pengunjung
            </span>
          )}
        </div>

        {/* Right: Elegant Pill Action Button (Shown on sub-pages where bottom nav is absent) */}
        {showAdminButton && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                if (isDetailActive) {
                  handleCloseDetailSheet();
                }
                if (activeTab === 'about' && aboutSubView !== 'main') {
                  setAboutSubView('main');
                }
                setActiveTab('admin');
                setAdminSubTab('menu');
                const slug = storeSlug || getStoreSlug();
                if (slug) window.history.pushState({}, '', `/${slug}/admin`);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.26rem 0.65rem',
                borderRadius: '999px',
                backgroundColor: 'var(--primary)',
                color: '#ffffff',
                border: 'none',
                fontSize: '0.68rem',
                fontWeight: 800,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                boxShadow: '0 2px 8px var(--primary-glow)',
                transition: 'all 0.15s ease'
              }}
              title="Kembali ke Dashboard Admin"
            >
              <LayoutDashboard size={11} />
              <span>Admin</span>
            </button>
          </div>
        )}
      </aside>
    );
  };

    const appViewCtx: Record<string, any> = {
    ...earlyAppViewCtx,
    closeAllTransientOverlays,
    goToAbout,
    goToCatalog,
    isBottomNavVisible,
    isPublicPreviewMode,
    mobileTopStackRef,
    setEditId,
    currentPath,
    renderMobileForgotPasswordModal,
    renderMobilePreviewBar,
    renderMobileRegOtpModal,
  };

  const hasAnyMobileOverlayOpen = Boolean(
    (activeTab === 'admin' && !isDetailActive && faunaToDelete) ||
    (activeTab === 'admin' && deleteMasterModalData) ||
    (showLightbox && selectedFauna) ||
    activeLightboxImage ||
    docPreview ||
    (attachmentLightbox?.isOpen && attachmentLightbox.images.length > 0) ||
    showQuickPolicyModal ||
    renameMasterModalData ||
    presetModalData ||
    showFilterSheet ||
    showAdminFilterSheet ||
    actionMenuData ||
    reportModalData ||
    showCategorySheet ||
    showSortSheet ||
    crudDropdownPicker ||
    mfaChallenge ||
    mfaSetupPending ||
    mfaStepUpAction ||
    showRekberExplainerModal ||
    (token && showStoreSwitcherModal) ||
    showCreateStoreModal ||
    externalUrlWarning ||
    archiveConfirmModal ||
    showDiscardConfirmSheet ||
    showExportSheet ||
    gatewayActivationSuccess ||
    gatewayOrderTerminal ||
    pendingNotifDelete
  );

return (
    <>

      {isDetailActive ? (
        <React.Suspense fallback={<MobileSplashGate ctx={appViewCtx} />}>
          <MobileProductDetailView ctx={appViewCtx} />
        </React.Suspense>
      ) : view === 'fauna-editor' ? (
        <React.Suspense fallback={<MobileSplashGate ctx={appViewCtx} />}>
          <MobileProductCrudSheet ctx={appViewCtx} />
        </React.Suspense>
      ) : (view === 'product-type-selector' || showProductTypeSelector) ? (
        <React.Suspense fallback={<MobileSplashGate ctx={appViewCtx} />}>
          <MobileProductTypeSelectorView ctx={appViewCtx} />
        </React.Suspense>
      ) : (
        <React.Suspense fallback={<MobileSplashGate ctx={appViewCtx} />}>
          <MobileStorefrontAppShell ctx={appViewCtx} />
        </React.Suspense>
      )}

      {hasAnyMobileOverlayOpen && (
        <React.Suspense fallback={null}>
          <MobileOverlaySheets ctx={appViewCtx} />
        </React.Suspense>
      )}
      <SwipeableToast toast={toast} onClose={() => setToast(null)} position="top" />
      {renderMobileRegOtpModal()}
      {renderMobileForgotPasswordModal()}
      <SharedBackToTopButton
        formFactor="mobile"
        baseBottomPx={isBottomNavVisible ? 78 : 20}
        visibleWhen={Boolean(
          !error &&
          storeSlug &&
          activeTab !== 'admin' &&
          (view === 'tabs' || isDetailActive) &&
          !isStoreSuspended &&
          !showLightbox &&
          !activeLightboxImage &&
          !showFilterSheet &&
          !showPurchaseOptions &&
          !actionMenuData
        )}
      />
      <CookieConsentBanner
        settings={{ ...platformSettings, ...settings }}
        storePlan={settings?.plan}
        isAdminView={activeTab === 'admin'}
        isPublicCatalog={view === 'tabs' && activeTab !== 'admin' && Boolean(storeSlug)}
        itemCount={mobileAdItemCount}
        isSuspended={isStoreSuspended}
        dormancyStatus={settings?.dormancy_status}
        isBlacklisted={Boolean(settings?.is_blacklisted)}
      />
    </>
  )
}

export default App;