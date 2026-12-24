import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { formatPriceWithUnit } from '../../../shared/catalog/measurementHelpers';
import { useMobileNotificationsAndAudit } from '../hooks/useMobileNotificationsAndAudit'
import { useMobileCatalogAndStores } from '../hooks/useMobileCatalogAndStores'
import { useMobileRouteAndPopstateSync } from '../hooks/useMobileRouteAndPopstateSync'
import { useMobileAuthAndBootSync } from '../hooks/useMobileAuthAndBootSync'
import { useMobileSsoAndDetailSync } from '../hooks/useMobileSsoAndDetailSync'
import { parseModerationCase, loadSavedRegistrationState, getThemeGateStyles, getTicketCategoryMeta, getTicketPriorityMeta, getTicketStatusBadge } from '../utils/mobileAppHelpers'
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react'

import { ExternalLink, Eye, LayoutDashboard } from 'lucide-react'
import '../App.css'
import '../styles/publicLanding.css'
import '../styles/mobileWorkspace.css'
import '../../../shared/theme/storefrontAboutLayouts.css'

import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton'
import { pushCategoryResults } from '../../../shared/storefront/catalogFilterUrl'
import { scrollPageToTop, useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop'

import type { ActiveCheckoutFamily, AulaaGatewayReadinessStatus, AulaaMethodOption, ManualMethodId } from '../../../shared/finance/checkoutPaymentUtils'
import type { GatewayActivationSuccessData, GatewayDisruptionState, GatewayFlowPhase, GatewayOrderTerminalData } from '../../../shared/finance/GatewayCheckoutExperience'

import { focusFieldByKey, validateRegistrationStep2Fields, type FieldErrors } from '../../../shared/validation/commonFormValidation'

import { resolveForgotPasswordEntryRoute } from '../../../shared/auth/forgotPassword'
import type { MerchantComplianceData } from '../../../shared/compliance/MerchantComplianceComponents'

import { getCustomDomainMeta } from '../../../shared/custom-domain/hostContext'
import { isBillingOrdersLocation } from '../../../shared/subscription/planHelpers'
import { usePlatformBranding, fetchPublicPlatformSettings, resolveBrandingAssetSrc, seedPlatformBrandingCache, syncDocumentBranding } from '../../../shared/branding/platformBranding'
import { applyMerchantAdminTheme, applyPublicStoreTheme, useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme'
import { readServerInjectedStoreLogo, readServerInjectedStoreTheme, readServerInjectedStoreTitle } from '../../../shared/theme/loadingGateTheme'
import { revokePendingBlobUrl, type StagedImageSelection } from '../../../shared/upload/deferredImageUpload'

import { SwipeableToast } from '../components/SwipeableToast'

const ExternalLinkWarningModal = React.lazy(() => import('../components/FormattedText').then((m) => ({ default: m.ExternalLinkWarningModal })))
import type { RichTextareaProps } from '../components/LazyRichTextarea'
export type { RichTextareaProps }

import { checkUrlSecurity } from '../utils/urlSecurity'
import { isPlatformAdmin } from '../utils/rbac'
import { initGoogleAnalytics } from '../utils/googleAnalytics'

const CookieConsentBanner = React.lazy(() => import('../../../shared/monetization/CookieConsentBanner').then((m) => ({ default: m.CookieConsentBanner })))

import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags'

import type { MFAChallengeFactor } from '../components/MFAChallengeView'

import apiClient, { API_BASE } from '../utils/apiClient'
import { smartBack, useModalBackHandler } from '../utils/navigation'
import { purgeDeletedCatalogClientState } from '../../../shared/store/catalogLifecycleSync'
import { fetchStorePreviewProfile, invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher'
import { sanitizeInternalNextPath, verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership'
import { buildPreviewStorePath, buildPublicStorePath, isPreviewPathname } from '../../../shared/custom-domain/hostContext'

import { ErrorBoundary } from '../components/ErrorBoundary'

import { generateSupportIdempotencyKey } from '../../../shared/support/supportHelpers'

import { clearStoredRegistrationToken, getStoredRegistrationToken, setStoredRegistrationToken } from '../../../shared/auth/registrationOtp'

import type { PolicyKey } from '../components/MobilePoliciesView'
const MobilePoliciesView = React.lazy(() => import('../components/MobilePoliciesView').then((m) => ({ default: m.MobilePoliciesView })))

import { appendViewParam, clearRegistrationDrafts, resolveAuthenticatedRedirect } from '../utils/authSync'
import {
  clearGoogleRegistrationOnServer,
  clearStorelessGoogleLocalSession,
  createEmptyRegistrationForm,
  hasGoogleRegistrationState,
} from '../../../shared/auth/ephemeralRegistrationCredentials'

import { COOKIE_SESSION_MARKER, getClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession'

import { createInitialTypeDrafts, type MultiTypeDraftBuffer } from '../utils/catalogDraftBuffer'

import { MerchantBannedLockView, type BannedStoreSummary } from '../../../shared/compliance/MerchantComplianceComponents'
import { type UserStoreSummary, isCatalogChooserRoute, isPlatformAdminPathname, checkIsStoreSuspended, getSuspensionCaseId, getFastStoreLogo, isTokenExpired, type ShopSettings, type ItemCategoryType, DEFAULT_MASTER_CATEGORIES, getInitialCrudForm, type Fauna, parseWAContacts, getStorefrontDefaultWA } from '../utils/mobileAppConstants'

import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry'
import { MobileSplashGate } from '../components/mobile/MobileSplashGate'

const PlatformRolePortal = lazyWithRetry(() => import('../components/PlatformRolePortal').then((m) => ({ default: m.PlatformRolePortal })))
const MobilePlatformLoginGate = lazyWithRetry(() => import('../components/mobile/MobilePlatformLoginGate').then((m) => ({ default: m.MobilePlatformLoginGate })))
const MobilePublicPortalShell = lazyWithRetry(() => import('../components/mobile/MobilePublicPortalShell').then((m) => ({ default: m.MobilePublicPortalShell })))
const MobileProductDetailView = lazyWithRetry(() => import('../components/mobile/MobileProductDetailView').then((m) => ({ default: m.MobileProductDetailView })))
const MobileProductCrudSheet = lazyWithRetry(() => import('../components/mobile/MobileProductCrudSheet').then((m) => ({ default: m.MobileProductCrudSheet })))
const MobileProductTypeSelectorView = lazyWithRetry(() => import('../components/mobile/MobileProductTypeSelectorView').then((m) => ({ default: m.MobileProductTypeSelectorView })))
const MobileStorefrontAppShell = lazyWithRetry(() => import('../components/mobile/MobileStorefrontAppShell').then((m) => ({ default: m.MobileStorefrontAppShell })))
const MobileOverlaySheets = lazyWithRetry(() => import('../components/mobile/MobileOverlaySheets').then((m) => ({ default: m.MobileOverlaySheets })))
const UnifiedShareModal = lazyWithRetry(() => import('../../../shared/share/UnifiedShareModal').then((m) => ({ default: m.UnifiedShareModal })))
const SharedRegistrationOtpModal = lazyWithRetry(() => import('../../../shared/auth/SharedRegistrationOtpModal').then((m) => ({ default: m.SharedRegistrationOtpModal })))
const SharedForgotPasswordModal = lazyWithRetry(() => import('../../../shared/auth/SharedForgotPasswordModal').then((m) => ({ default: m.SharedForgotPasswordModal })))

function App() {
  const actionCtxRef = useRef<Record<string, any>>({});
  const hookFwdRef = useRef<Record<string, any>>({});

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
  const {
    activityCategory, activityHasMore, activityLoading, activityLogs, activityPage, activitySearch,
    activitySearchInput, activitySearchTimerRef, activitySelectedLog, activityTotal, fetchActivityLogs, fetchNotificationsFromBackend,
    handleClearReadNotifications, handleDismissNotification, handleMarkAllAsRead, handleMarkAsRead, handleNotifFilterChange, handleTrackNotifClick,
    isExportingActivity, loadMoreNotifications, mobileActiveTicketRef, mobileApplyQuotaSnapshotRef, mobileCheckAuthResponseRef, mobileCheckTokenValidityRef,
    mobileFetchMyQuotaRef, mobileFetchSupportTicketsRef, mobileFetchTicketDetailsRef, mobileFetchTicketsPingRef, mobileHandleStoreBannedEvictionRef, mobileIsFetchingTicketDetailsRef,
    mobileIsFetchingTicketsRef, mobileLastLoadedSlugRef, mobileLastLoadedTimeRef, mobileLastQuotaFetchTimeRef, mobileLastStoresFetchTimeRef, mobileLastTicketsFetchTimeRef,
    mobileLastTicketsPingTimeRef, mobileLastTokenCheckTimeRef, mobileVerifiedTokenRef, notifCategoryFilter, notifDebouncedSearch, notifFilter,
    notifHasMore, notifInitialLoading, notifLoadingMore, notifPage, notifSearchQuery, notifSecurityCountState,
    notifSentinelRef, notifSupportCountState, notifBillingCountState, notifSystemCountState, notifTotal, notifUnreadCount, pendingNotifDelete, portalTabRef,
    setActivityCategory, setActivityPage, setActivitySearch, setActivitySearchInput, setActivitySelectedLog, setIsExportingActivity,
    setNotifCategoryFilter, setNotifFilter, setNotifPage, setNotifSearchQuery, setPendingNotifDelete, setSseAuthEpoch,
    sseAuthInitRef, storeSlugRef,
  } = useMobileNotificationsAndAudit({
    getStoreSlug, isReservedStoreSlug, portalTab, setNotifications, setSelectedNotification, storeSlug,
  }, hookFwdRef);

  // Landing Page Interactive States Mobile
  const [landingCategory] = useState<ItemCategoryType>('physical');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [showMobilePortalMenu, setShowMobilePortalMenu] = useState<boolean>(false);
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
    preloadUsage: !storeSlug ? 'landing_mobile' : 'none',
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
    const prodPrice = formatPriceWithUnit(product?.price || 0, product?.attributes?.price_unit, formatRupiah);
    const rekberUrl = pSettings?.rekber_website_url || 'https://rekbersyariah.com';
    const rekberDomain = getCleanDomain(rekberUrl);
    const rekberWA = (pSettings?.rekber_wa_number || '62811220227').trim();
    const cleanWA = normalizeQuickWANumber(rekberWA) || '62811220227';
    const waLink = `https://wa.me/${cleanWA}`;
    const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWA}* agar dapat dibuatkan grup transaksi bersama`;

    const typeLabels: Record<string, string> = {
      physical: 'Barang Fisik',
      food: 'Menu Kuliner',
      digital: 'Item Digital',
      service: 'Layanan Jasa',
      plant: 'Tanaman',
      fauna: 'Hewan',
      property: 'Properti',
      automotive: 'Otomotif',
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

*Hewan:* {item_name}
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

  const fetchPlatformSettings = async (force = false) => {
    try {
      const settingsData = await fetchPublicPlatformSettings(force);
      if (settingsData) {
        setPlatformSettings(prev => ({
          ...prev,
          ...settingsData,
        }));
        seedPlatformBrandingCache(settingsData);
        if (!storeSlug) {
          syncDocumentBranding(settingsData, { isStorefront: false, preloadUsage: 'landing_mobile' });
        }
        initGoogleAnalytics(settingsData);
      }
    } catch (err) {
      console.warn('Failed to fetch platform settings for GA4 / AdSense:', err);
    }
  };
  const fetchPlatformSettingsRef = useRef(fetchPlatformSettings);
  useLayoutEffect(() => {
    fetchPlatformSettingsRef.current = fetchPlatformSettings;
  });

  const syncMobileAulaaReadiness = useCallback(() => {
    void import('../../../shared/finance/checkoutPaymentUtils')
      .then(({ fetchPublicAulaaMethods }) => fetchPublicAulaaMethods())
      .then((res) => {
        if (!res) return;
        if (res.methods) setLiveAulaaMethods(res.methods);
        if (typeof res.gateway_ready === 'boolean') setAulaaGatewayReady(res.gateway_ready);
        if (res.gateway_status) {
          setAulaaGatewayStatus(res.gateway_status);
        } else if (typeof res.gateway_ready === 'boolean') {
          setAulaaGatewayStatus(res.gateway_ready ? 'ready' : 'unconfigured');
        }
      })
      .catch(() => {});
  }, []);

  const policiesFetchedRef = useRef(false);
  const aulaaFetchedRef = useRef(false);

  // Guarantee auto-scroll to top on page/tab navigation (Mobile)
  useEffect(() => {
    return scrollPageToTop({ respectHash: portalTab === 'home' && !storeSlug });
  }, [portalTab, storeSlug, registerStep]);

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
          <React.Suspense
            fallback={
              <MobileSplashGate
                ctx={{
                  activeTab: 'catalog',
                  dynamicPlatformLightLogo,
                  getStoreSlug: () => null,
                  initialGateLogo: null,
                  platformBranding,
                  settings: {},
                  settingsForm: {},
                  storeSlug: null,
                  themeMode: 'light',
                }}
              />
            }
          >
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
          </React.Suspense>
        </ErrorBoundary>
      </div>
    );
  };

  // Merchant Admin Light/Dark Mode (Default: 'light' = Platform Blue-White; strictly decoupled from Public Storefront theme)
  const {
    themeMode,
    isDarkAdmin,
    adminDataTheme: merchantAdminDataTheme,
    toggleThemeMode: toggleTheme,
  } = useMerchantAdminTheme(false);

  // Registration form state
  const [registerForm, setRegisterForm] = useState(initialRegState.form);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Reset top alert error & field errors when switching steps or tabs (Mobile)
  const [prevRegisterNav, setPrevRegisterNav] = useState({ registerStep, portalTab });
  if (
    prevRegisterNav.registerStep !== registerStep ||
    prevRegisterNav.portalTab !== portalTab
  ) {
    setPrevRegisterNav({ registerStep, portalTab });
    setRegisterError(null);
    setFieldErrors({});
  }

  useEffect(() => {
    void registerStep;
    if (portalTab !== 'checkout') return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchPlatformSettingsRef.current();
    });
    return () => {
      cancelled = true;
    };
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
  const [, setProfileOtpSent] = useState<boolean>(false);
  const [profileOtpCode, setProfileOtpCode] = useState<string>('');
  const [, setProfileOtpLoading] = useState<boolean>(false);
  const [profileOtpCooldown, setProfileOtpCooldown] = useState<number>(0);
  const [, setProfileOtpError] = useState<string | null>(null);
  const [, setProfileOtpSuccess] = useState<string | null>(null);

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
    const validation = validateRegistrationStep2Fields({
      storeName: registerForm.store_name || '',
      storeSlug: registerForm.store_slug || '',
      whatsappNumber: registerForm.whatsapp_number || '',
    });
    const nextErrors: Record<string, string> = {};
    if (validation.errors.store_name) nextErrors.store_name = validation.errors.store_name;
    if (validation.errors.store_slug) nextErrors.store_slug = validation.errors.store_slug;
    if (validation.errors.whatsapp_number) nextErrors.whatsapp_number = validation.errors.whatsapp_number;
    setFieldErrors(nextErrors);
    if (!validation.valid && validation.firstErrorKey) {
      focusFieldByKey(`mobile_register_${validation.firstErrorKey}`, document);
    }
    return validation.valid;
  };

  const resetRegisterFormState = () => {
    const hadGoogle = hasGoogleRegistrationState(registerForm);
    setRegisterForm(createEmptyRegistrationForm());
    setRegisterStep(1);
    setRegisterError(null);
    setFieldErrors({});
    setSlugStatus(null);
    setSlugChecking(false);
    setShowRegOTPModal(false);
    setRegOtpNotice(null);
    setVerificationToken(null);
    clearStoredRegistrationToken();
    clearRegistrationDrafts();
    if (clearStorelessGoogleLocalSession()) {
      setToken('');
      setAdminUser(null);
    }
    if (hadGoogle) {
      clearGoogleRegistrationOnServer(API_BASE);
    }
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
  const faunasRef = useRef<Fauna[]>(faunas)
  useLayoutEffect(() => {
    faunasRef.current = faunas
  })
  const [isAppInitializing, setIsAppInitializing] = useState<boolean>(true)

  // Stable gate logo state to prevent mid-stream flickering/swapping during initialization
  const [initialGateLogo] = useState<string | null>(() => {
    const slug = getStoreSlug();
    if (!slug) return null;
    const ssrLogo = readServerInjectedStoreLogo(slug);
    if (ssrLogo.found) {
      return ssrLogo.url;
    }
    const fastLogo = getFastStoreLogo(slug, undefined);
    if (fastLogo) {
      return fastLogo;
    }
    try {
      const storeCached = localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
      if (storeCached) {
        const parsed = JSON.parse(storeCached);
        if (parsed?.store_logo_url) {
          return parsed.store_logo_url;
        }
      }
    } catch { }
    return null;
  });

  const [settings, setSettings] = useState<ShopSettings>(() => {
    const slug = getStoreSlug();
    const ssrTheme = readServerInjectedStoreTheme(slug);
    const ssrLogo = readServerInjectedStoreLogo(slug);
    const ssrTitle = readServerInjectedStoreTitle(slug);
    try {
      if (slug) {
        const storeCached = localStorage.getItem(`catavor_store_${slug.toLowerCase()}`);
        if (storeCached) {
          const parsed = JSON.parse(storeCached);
          if (parsed && typeof parsed === 'object') {
            if (typeof parsed.store_logo_url === 'string' && /^data:image\//i.test(parsed.store_logo_url.trim())) {
              parsed.store_logo_url = '';
            }
            if (ssrTheme) parsed.store_theme = ssrTheme;
            if (ssrLogo.found) parsed.store_logo_url = ssrLogo.url || '';
            if (ssrTitle) parsed.store_title = ssrTitle;
            return parsed;
          }
        }
      }
      const cached = localStorage.getItem('catavor_settings');
      if (cached) {
        const parsed = JSON.parse(cached);
        const cachedSlug = typeof parsed?.slug === 'string' ? parsed.slug.toLowerCase() : '';
        if (parsed && typeof parsed === 'object' && (!slug || (cachedSlug && cachedSlug === slug.toLowerCase()))) {
          if (typeof parsed.store_logo_url === 'string' && /^data:image\//i.test(parsed.store_logo_url.trim())) {
            parsed.store_logo_url = '';
          }
          if (ssrTheme) parsed.store_theme = ssrTheme;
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
      store_theme: ssrTheme || 'navy',
      default_is_comments_enabled: '0',
      default_require_comment_approval: '0',
      default_require_comment_email: '0',
      default_verify_comment_email_domain: '0'
    };
  })
  const storeWAContacts = useMemo(() => parseWAContacts(settings.whatsapp_number), [settings.whatsapp_number])
  const storefrontWA = useMemo(() => getStorefrontDefaultWA(storeWAContacts, settings.whatsapp_number), [storeWAContacts, settings.whatsapp_number])
  const [selectedFauna, setSelectedFauna] = useState<Fauna | null>(null)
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
  const [readTicketIds, setReadTicketIds] = useState<Set<string>>(() => new Set());
  const markTicketIdRead = useCallback((id: string | number) => {
    const strId = String(id);
    readTicketIdsRef.current.add(id);
    readTicketIdsRef.current.add(strId);
    setReadTicketIds(prev => {
      if (prev.has(strId)) return prev;
      const next = new Set(prev);
      next.add(strId);
      return next;
    });
  }, []);
  const unmarkTicketIdRead = useCallback((id: string | number) => {
    const strId = String(id);
    readTicketIdsRef.current.delete(id);
    readTicketIdsRef.current.delete(strId);
    setReadTicketIds(prev => {
      if (!prev.has(strId)) return prev;
      const next = new Set(prev);
      next.delete(strId);
      return next;
    });
  }, []);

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
      const hasSpecificType = (createIdx !== -1 && parts[createIdx + 1] && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(parts[createIdx + 1].toLowerCase())) ||
        ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(qType);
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

  useEffect(() => {
    const needsPlatformPolicies = !storeSlug || activeTab === 'admin';
    if (needsPlatformPolicies && !policiesFetchedRef.current) {
      policiesFetchedRef.current = true;
      fetchPolicies();
    }
    if (needsPlatformPolicies && !aulaaFetchedRef.current) {
      aulaaFetchedRef.current = true;
      syncMobileAulaaReadiness();
    }
  }, [storeSlug, activeTab, syncMobileAulaaReadiness]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchPlatformSettingsRef.current(false);
    });

    const handleSyncPlatformSettings = () => {
      void fetchPlatformSettingsRef.current(true);
      if (!storeSlug || activeTab === 'admin') {
        syncMobileAulaaReadiness();
      }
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
      cancelled = true;
      window.removeEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('catavor_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncMobileAulaaReadiness, storeSlug, activeTab]);

  useEffect(() => {
    if (mobilePickedFamilyRef.current || aulaaGatewayReady !== false) return;
    if (storeSlug && activeTab !== 'admin') return;
    let active = true;
    void import('../../../shared/finance/checkoutPaymentUtils')
      .then(({ resolveEnabledPaymentFamilies }) => {
        if (!active || mobilePickedFamilyRef.current) return;
        const fam = resolveEnabledPaymentFamilies(platformSettings);
        if (fam.isCombined && fam.manualEnabled && aulaaGatewayReady === false) {
          setSelectedPaymentFamily('manual');
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [aulaaGatewayReady, platformSettings, storeSlug, activeTab]);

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
  const sseAuthSyncRef = useRef({ sseAuthInitRef, setSseAuthEpoch });
  useLayoutEffect(() => {
    adminUserRef.current = adminUser;
    sseAuthSyncRef.current = { sseAuthInitRef, setSseAuthEpoch };
  });
  useEffect(() => {
    void token;
    void adminUser?.id;
    if (!sseAuthSyncRef.current.sseAuthInitRef.current) {
      sseAuthSyncRef.current.sseAuthInitRef.current = true;
      return;
    }
    sseAuthSyncRef.current.setSseAuthEpoch((v: number) => v + 1);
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
  const [bannedStores, setBannedStores] = useState<BannedStoreSummary[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('catavor_banned_stores');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [canCreateStore, setCanCreateStore] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem('catavor_can_create_store') !== 'false';
    } catch {
      return true;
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
        ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(rawTabParam) ||
        ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(rawSubParam) ||
        isBillingOrdersLocation(window.location)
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

  const selectedNotificationRef = useRef(selectedNotification);
  const notifResetSettersRef = useRef({ setNotifFilter, setNotifCategoryFilter, setNotifPage });
  useLayoutEffect(() => {
    selectedNotificationRef.current = selectedNotification;
    notifResetSettersRef.current = { setNotifFilter, setNotifCategoryFilter, setNotifPage };
  });

  // Sync selectedNotification with URL ?id=... across hard page refreshes & direct URL access
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const notifId = urlParams.get('id') || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('catavor_active_notification_id') : null);
    const path = window.location.pathname.toLowerCase();

    if (!((path.includes('/admin/notifications') || adminSubTab === 'notifications') && notifId)) {
      return;
    }
    if (selectedNotificationRef.current && String(selectedNotificationRef.current.id) === String(notifId)) {
      return;
    }

    let cancelled = false;
    const found = notifications.find(n => String(n.id) === String(notifId));
    if (found) {
      void Promise.resolve().then(() => {
        if (!cancelled) setSelectedNotification(found);
      });
      return () => {
        cancelled = true;
      };
    }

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
        if (!cancelled && resData && (resData.data || resData.notification)) {
          setSelectedNotification(resData.data || resData.notification);
        }
      })
      .catch(() => { });

    return () => {
      cancelled = true;
    };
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

  const selectedNotificationId = selectedNotification?.id;

  // Auto scroll to top when opening notification detail (Mobile)
  useEffect(() => {
    if (selectedNotificationId) {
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
  }, [selectedNotificationId]);

  // When navigating to notifications center, ensure view starts with clean 'all' tab consistently (Mobile)
  const prevAdminSubTabForNotifRef = useRef<string>(adminSubTab);
  useEffect(() => {
    if (isSuspendedAccountState) return;
    if (adminSubTab === 'notifications' && prevAdminSubTabForNotifRef.current !== 'notifications') {
      notifResetSettersRef.current.setNotifFilter('all');
      notifResetSettersRef.current.setNotifCategoryFilter('all');
      notifResetSettersRef.current.setNotifPage(1);
      fetchNotificationsFromBackend(1, false, 'all', notifDebouncedSearch);
    }
    prevAdminSubTabForNotifRef.current = adminSubTab;
  }, [adminSubTab, fetchNotificationsFromBackend, notifDebouncedSearch, isSuspendedAccountState]);

  // Strict lockdown guard: When suspended, prevent any access to sub-tabs other than 'menu' (hub) and 'help' (appeal room)
  const [prevSuspendedGuard, setPrevSuspendedGuard] = useState<{
    isSuspendedAccountState: boolean;
    activeTab: string;
    adminSubTab: string;
  } | null>(null);
  if (
    !prevSuspendedGuard ||
    prevSuspendedGuard.isSuspendedAccountState !== isSuspendedAccountState ||
    prevSuspendedGuard.activeTab !== activeTab ||
    prevSuspendedGuard.adminSubTab !== adminSubTab
  ) {
    setPrevSuspendedGuard({ isSuspendedAccountState, activeTab, adminSubTab });
    if (isSuspendedAccountState && activeTab === 'admin' && adminSubTab !== 'menu' && adminSubTab !== 'help') {
      setAdminSubTab('menu');
    }
  }
  const [agreeTerms, setAgreeTerms] = useState<boolean>(false)
  const [, setPreviousPortalTab] = useState<'login' | 'register' | 'home' | 'terms' | 'privacy' | 'acceptable_use' | 'checkout'>('home')
  const [agreeTermsError, setAgreeTermsError] = useState<boolean>(false)
  const [showQuickPolicyModal, setShowQuickPolicyModal] = useState<'terms' | 'privacy' | 'acceptable_use' | null>(null)
  const [quickPolicyDragY, setQuickPolicyDragY] = useState<number>(0)
  const [isQuickPolicyDragging, setIsQuickPolicyDragging] = useState<boolean>(false)
  const [isClosingQuickPolicy, setIsClosingQuickPolicy] = useState<boolean>(false)
  const quickPolicyTouchStartY = useRef<number>(0)
  const quickPolicyDragYRef = useRef<number>(0)

  useEffect(() => {
    quickPolicyDragYRef.current = quickPolicyDragY
  }, [quickPolicyDragY])

  const closeQuickPolicySheet = () => {
    setIsClosingQuickPolicy(true)
    setIsQuickPolicyDragging(false)
    setTimeout(() => {
      setShowQuickPolicyModal(null)
      setIsClosingQuickPolicy(false)
      setQuickPolicyDragY(0)
    }, 280)
  }

  useModalBackHandler({
    isOpen: Boolean(showQuickPolicyModal),
    onClose: () => {
      setShowQuickPolicyModal(null)
      setIsClosingQuickPolicy(false)
      setQuickPolicyDragY(0)
    },
    modalId: 'mobile-quick-policy-sheet'
  })
  const [itemsPage, setItemsPage] = useState<number>(1)
  const [logoUploading, setLogoUploading] = useState<boolean>(false)
  const [pendingStoreLogo, setPendingStoreLogo] = useState<StagedImageSelection | null>(null)
  const pendingStoreLogoRef = useRef<StagedImageSelection | null>(pendingStoreLogo)
  const [coverUploading, setCoverUploading] = useState<boolean>(false)
  const [pendingStoreCover, setPendingStoreCover] = useState<StagedImageSelection | null>(null)
  const pendingStoreCoverRef = useRef<StagedImageSelection | null>(pendingStoreCover)
  useLayoutEffect(() => {
    pendingStoreLogoRef.current = pendingStoreLogo
    pendingStoreCoverRef.current = pendingStoreCover
  })
  useEffect(() => {
    return () => {
      revokePendingBlobUrl(pendingStoreLogoRef.current?.previewUrl)
      revokePendingBlobUrl(pendingStoreCoverRef.current?.previewUrl)
    }
  }, [])

  // Store Activity & Dormancy State (Mobile)
  const {
    TICKET_CATEGORIES, TICKET_PRIORITIES, actionMenuData, activeDetailItemIdRef, activeMobileDetailRequestIdRef, activeMobileEditHydrateIdRef,
    adminActiveFilter, adminCategoryCounts, adminCategorySearch, adminClassFilter, adminProductTypeFilter, adminSearch,
    adminSortBy, analyticsData, analyticsLoading, analyticsPeriod, attachmentLightbox, availableAdminCategories,
    availableCategories, availableProductTypes, catalogMetrics, catalogScrollYRef, catalogStickySentinelRef, categorySearch,
    checkCreateStoreSlug, classFilter, closeAttachmentLightbox, closeSheetWithAnimation, closingSheet, createStoreError,
    createStoreForm, createStoreLoading, createStoreSlugChecking, createStoreSlugStatus, crudDropdownPicker, csatComment,
    csatHoverRating, csatRating, debouncedSearch, debouncedTicketSearch, detailHeaderRef, detailRecommendations,
    displayLimit, docPreview, dynamicFaqs, extendingActivity, fetchAnalytics, fetchCatalogMetrics,
    fetchMyStores, fetchServerCatalog, filteredFaunas, filteredNotifications, formatPrice, getTicketCategoryLabel,
    getTicketPriorityLabel, habitatFilter, handleCloseStoreChooserModal, handleCreateStoreSubmit, handleDownloadAttachmentImage, handleDownloadDocument,
    handleExtendStoreActivity, handleSheetDragEnd, handleSheetDragMove, handleSheetDragStart, handleSubmitCSAT, handleSwitchStore,
    initialProofOrder, initialProofUrl, initialSubscriptionOrders, isCatalogLoading, isCreatingTicket, isDetailActive,
    isDetailActiveRef, isDetailHeaderHidden, isFetchingMore, isFilterHidden, isBottomNavScrollHidden, isFirstTimeLogin, isHybridStore,
    isServerAdminFiltering, isSheetDragging, isStoreOwner, isStoreSuspended, isSubmittingCSAT, isSubmittingReply,
    isSubmittingReport, isSubmittingTicket, isUploadingAttachment, lastDetailScrollYRef, lastFilterScrollYRef, loadingMore,
    loadingTickets, mobileAdItemCount, mobileAnalyticsCacheRef, mobileCatalogMetricsLastFetchRef, mobileIdentity, mobileSubPageView,
    mobileTopStackRef, notifBillingCount, notifSecurityCount, notifSupportCount, notifSystemCount, openDocumentPreview, openStoreChooserModal, paginatedAdminItems,
    productTypeCounts, productTypeFilter, publicCategoryCounts, readCount, reportEmail, reportFormError,
    reportModalData, reportNotes, reportReason, search, selectedTicket, serverAdminItems,
    serverAdminTotal, serverCatalogItems, serverPagination, setActionMenuData, setAdminActiveFilter, setAdminCategorySearch,
    setAdminClassFilter, setAdminItemsRefreshKey, setAdminProductTypeFilter, setAdminSearch, setAdminSortBy, setAnalyticsData,
    setAnalyticsLoading, setAnalyticsPeriod, setAttachmentLightbox, setCatalogMetrics, setCategorySearch, setClassFilter,
    setCreateStoreError, setCreateStoreForm, setCreateStoreLoading, setCreateStoreSlugStatus, setCrudDropdownPicker, setCsatComment,
    setCsatRating, setDetailRecommendations, setDisplayLimit, setDocPreview, setDynamicFaqs, setHabitatFilter,
    setInitialProofOrder, setInitialProofUrl, setInitialSubscriptionOrders, setIsCreatingTicket, setIsDetailActive, setIsDetailHeaderHidden,
    setIsFilterHidden, setIsBottomNavScrollHidden, setIsFirstTimeLogin, setIsSubmittingCSAT, setIsSubmittingReply, setIsSubmittingReport, setIsSubmittingTicket,
    setIsUploadingAttachment, setLoadingMore, setLoadingTickets, setMobileSubPageView, setProductTypeFilter, setReportEmail,
    setReportFormError, setReportModalData, setReportNotes, setReportReason, setSearch, setSelectedTicket,
    setServerAdminItems, setServerCatalogItems, setShowAdminFilterSheet, setShowCategorySheet, setShowCreateStoreModal, setShowCrudSheet,
    setShowFilterSheet, setShowOfficialContactSheet, setShowProductTypeSelector, setShowSortSheet, setShowStoreSwitcherModal, setSortBy,
    setStoreChooserComplianceAlert, setStoreQuota, setSubscriptionPlans, setSwitchingStoreSlug, setTicketFilter, setTicketMetrics,
    setTicketNewAttachments, setTicketPage, setTicketReplyAttachments, setTicketReplyText, setTicketSearch, setTicketTotalItems,
    setTicketTotalPages, setTickets, sheetDragY, showAdminFilterSheet, showCategorySheet, showCreateStoreModal,
    showFilterSheet, showOfficialContactSheet, showProductTypeSelector, showSortSheet, showStoreSwitcherModal, sortBy,
    storeChooserComplianceAlert, storeQuota, subscriptionPlans, supportAttachmentSrc, switchingStoreSlug, ticketFilter,
    ticketLimit, ticketMetrics, ticketNewAttachments, ticketPage, ticketReplyAttachments, ticketReplyText,
    ticketSearch, ticketTotalItems, ticketTotalPages, tickets, totalAdminPages, totalCatalogItemsCount,
    totalNotificationsCount, trackAnalytics, unreadCount,
  } = useMobileCatalogAndStores({
    actionCtxRef, activeTab, adminSubTab, adminUser, appliedCoupon, faunas,
    fetchNotificationsFromBackend, getAnonymousSessionId, getStoreSlug, isReservedStoreSlug, isSuspendedAccountState, itemsPage,
    mobileApplyQuotaSnapshotRef, mobileFetchMyQuotaRef, mobileLastStoresFetchTimeRef, notifCategoryFilter, notifFilter, notifSearchQuery,
    notifSecurityCountState, notifSupportCountState, notifBillingCountState, notifSystemCountState, notifTotal, notifUnreadCount, notifications, platformSettings,
    registerPlan, selectedFauna, setActiveTab, setAdminSubTab, setAppliedCoupon, setCouponMsg,
    setGatewayActivationSuccess, setGatewayOrderTerminal, setPortalTab, setSettings, setStoreSlug, setUserStores,
    setBannedStores, setCanCreateStore, setView, settings, showToast, storeSlug, token, userStores,
    view,
  }, hookFwdRef);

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
  const [prevAppealTemplateKey, setPrevAppealTemplateKey] = useState<{
    isCreatingTicket: boolean;
    dormancyStatus: any;
    isSuspended: any;
    storeTitle: any;
    storeSlug: any;
  } | null>(null);
  if (
    !prevAppealTemplateKey ||
    prevAppealTemplateKey.isCreatingTicket !== isCreatingTicket ||
    prevAppealTemplateKey.dormancyStatus !== settings.dormancy_status ||
    prevAppealTemplateKey.isSuspended !== settings.is_suspended ||
    prevAppealTemplateKey.storeTitle !== settings.store_title ||
    prevAppealTemplateKey.storeSlug !== storeSlug
  ) {
    setPrevAppealTemplateKey({
      isCreatingTicket,
      dormancyStatus: settings.dormancy_status,
      isSuspended: settings.is_suspended,
      storeTitle: settings.store_title,
      storeSlug,
    });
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
  }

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
    const { runFetchSupportTickets } = await import('../actions/mobileDeferredActions');
    return runFetchSupportTickets(actionCtxRef.current, silent, pageToFetch);
  };

  // Fetch single ticket details with preloaded messages & attachments
  const fetchTicketDetails = async (ticketId: number | string) => {
    const { runFetchTicketDetails } = await import('../actions/mobileDeferredActions');
    return runFetchTicketDetails(actionCtxRef.current, ticketId);
  };

  useLayoutEffect(() => {
    mobileActiveTicketRef.current = selectedTicket?.id || null;
    mobileFetchTicketDetailsRef.current = fetchTicketDetails;
    mobileFetchSupportTicketsRef.current = fetchSupportTickets;
  });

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
    const { runHandleOpenFixItem } = await import('../actions/mobileDeferredActions');
    return runHandleOpenFixItem(actionCtxRef.current, notif);
  };

  const handleOpenAppealTicket = async (notifItem: any) => {
    const { runHandleOpenAppealTicket } = await import('../actions/mobileDeferredActions');
    return runHandleOpenAppealTicket(actionCtxRef.current, notifItem);
  };

  const ticketSyncRef = useRef({
    setSelectedTicket,
    ticketsLength: tickets.length,
    mobileCheckAuthResponseRef,
    mobileLastTicketsPingTimeRef,
  });
  useLayoutEffect(() => {
    ticketSyncRef.current = {
      setSelectedTicket,
      ticketsLength: tickets.length,
      mobileCheckAuthResponseRef,
      mobileLastTicketsPingTimeRef,
    };
  });

  // Auto-select appeal ticket for suspended store when in help/appeal tab
  useEffect(() => {
    if (!isSuspendedAccountState || adminSubTab !== 'help' || selectedTicket || isCreatingTicket) return;
    if (tickets.length > 0) {
      const appealTck = tickets.find(t =>
        t.category === 'appeal' ||
        t.category === 'compliance' ||
        t.category === 'compliance_appeal' ||
        (t.subject || '').toLowerCase().includes('banding') ||
        (t.subject || '').toLowerCase().includes('suspend') ||
        (t.subject || '').toLowerCase().includes('pembekuan')
      ) || tickets[0];
      if (appealTck) {
        ticketSyncRef.current.setSelectedTicket(appealTck);
        fetchTicketDetails(appealTck.id);
      }
    }
  }, [isSuspendedAccountState, adminSubTab, selectedTicket, isCreatingTicket, tickets]);

  const complianceSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
  const complianceUserId = adminUser?.id;
  const [complianceSnapshot, setComplianceSnapshot] = useState<{ slug: string; userId?: number; data: MerchantComplianceData } | null>(null);
  const complianceData = isSuspendedAccountState && token && complianceSnapshot
    && complianceSnapshot.userId === complianceUserId && complianceSnapshot.slug === complianceSlug
    ? complianceSnapshot.data : null;
  if (complianceSnapshot && !complianceData) setComplianceSnapshot(null);

  useEffect(() => {
    void debouncedTicketSearch;
    void ticketFilter;
    if (!token) return;
    if (adminSubTab === 'help' || isSuspendedAccountState) {
      fetchSupportTickets(ticketSyncRef.current.ticketsLength > 0, ticketPage);
    }
  }, [adminSubTab, isSuspendedAccountState, token, debouncedTicketSearch, ticketFilter, ticketPage]);

  useEffect(() => {
    const cleanSlug = complianceSlug;
    if (!token || !isSuspendedAccountState || !cleanSlug) {
      return;
    }
    let active = true;
    fetch(`${API_BASE}/stores/compliance`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Store-Slug': cleanSlug,
      },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.success && json?.data) {
          setComplianceSnapshot({ userId: complianceUserId, slug: cleanSlug, data: json.data });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, isSuspendedAccountState, complianceSlug, complianceUserId, adminSubTab]);

  // Mobile Strict URL Guard: Suspended account can only access overview (/admin) or appeal chat (/admin/appeal)
  useEffect(() => {
    if (!isSuspendedAccountState || activeTab !== 'admin') return;

    let cancelled = false;
    const enforceSuspendedMobileRoute = () => {
      if (cancelled || typeof window === 'undefined') return;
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

    void Promise.resolve().then(() => {
      if (!cancelled) enforceSuspendedMobileRoute();
    });
    window.addEventListener('popstate', enforceSuspendedMobileRoute);
    return () => {
      cancelled = true;
      window.removeEventListener('popstate', enforceSuspendedMobileRoute);
    };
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

  const selectedTicketId = selectedTicket?.id;
  const selectedTicketMsgCount = selectedTicket?.messages?.length || 0;

  // Auto-scroll ke pesan percakapan terbaru saat tiket baru dibuka atau pesan baru tiba
  useEffect(() => {
    if (!selectedTicketId) {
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

    const isNewTicket = selectedTicketId !== lastViewedTicketIdRef.current;
    const isNewMessageAdded = selectedTicketMsgCount > lastMessagesCountRef.current;

    if (isNewTicket || isNewMessageAdded) {
      lastViewedTicketIdRef.current = selectedTicketId;
      lastMessagesCountRef.current = selectedTicketMsgCount;
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    }
  }, [selectedTicketId, selectedTicketMsgCount, adminSubTab]);

  // Upload attachment helper for screenshots
  const handleUploadSupportAttachment = async (files: FileList | null, isReply: boolean = false) => {
    const { runHandleUploadSupportAttachment } = await import('../actions/mobileDeferredActions');
    return runHandleUploadSupportAttachment(actionCtxRef.current, files, isReply);
  };

  // Data tiket telah disaring dan diurutkan secara server-side
  const filteredTickets = useMemo(() => {
    return tickets;
  }, [tickets]);

  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);

  const mobileGetAuthHeadersRef = useRef<(extra?: Record<string, string>) => Record<string, string>>((extra) => ({ ...extra }));

  const fetchTicketsPing = useCallback(async () => {
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
    if (!token || isPlatformAdmin(adminUserRef.current) || isPlatformAdminPath) return;
    const now = Date.now();
    if (now - ticketSyncRef.current.mobileLastTicketsPingTimeRef.current < 15000) {
      return;
    }
    ticketSyncRef.current.mobileLastTicketsPingTimeRef.current = now;
    try {
      const slug = storeSlug || getStoreSlug() || '';
      const queryParams = new URLSearchParams();
      if (slug) {
        queryParams.set('store_slug', slug);
      }
      const res = await fetch(`${API_BASE}/support/tickets-ping?${queryParams.toString()}`, {
        headers: mobileGetAuthHeadersRef.current()
      });
      if (res.ok) {
        const d = await res.json();
        if (d.success && typeof d.unread_count === 'number') {
          setSupportUnreadCount(d.unread_count);
        }
      } else if (res.status === 403) {
        const d = await res.json().catch(() => ({}));
        if (ticketSyncRef.current.mobileCheckAuthResponseRef.current) {
          ticketSyncRef.current.mobileCheckAuthResponseRef.current(res, d);
        }
      }
    } catch { }
  }, [token, storeSlug]);

  useLayoutEffect(() => {
    mobileFetchTicketsPingRef.current = fetchTicketsPing;
  });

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
      if (readTicketIds.has(String(t.id))) return false;
      if (activeSlug && t.store?.slug && t.store.slug.toLowerCase() !== activeSlug) return false;
      return Boolean(t.has_unread || (t.unread_count && t.unread_count > 0));
    }).length;
    return Math.max(listCount, supportUnreadCount);
  }, [tickets, supportUnreadCount, storeSlug, readTicketIds]);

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
    const policyFallback = complianceData?.appeal_policy || null;
    if (!isSuspendedAccountState) {
      return {
        activeAppeal: null,
        hasAdminReply: false,
        unreadCount: 0,
        caseId: currentSuspensionCaseId,
        appealDecision: '' as '' | 'approved' | 'rejected',
        decisionOfficialReason: '',
        isAppealResolved: false,
        isAppealRejected: false,
        appealPolicy: policyFallback,
        complianceData,
      };
    }
    const currentStoreSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
    const currentStoreObj = userStores?.find(s => s.slug?.toLowerCase() === currentStoreSlug);
    const currentStoreId = currentStoreObj?.id;

    // 1. Prioritas utama: cari tiket terbaru yang mencantumkan ID kasus suspend saat ini
    let appeal = tickets.find(t => {
      const isCurrentStore = (!t.store_id && !currentStoreId) ||
        (currentStoreId && t.store_id === currentStoreId) ||
        (t.store?.slug || '').toLowerCase() === currentStoreSlug;
      if (!isCurrentStore) return false;
      return (t.subject || '').includes(currentSuspensionCaseId);
    });

    // 2. Fallback: cocokkan tiket kepatuhan/banding terbaru pada periode suspend saat ini (termasuk resolved/rejected)
    if (!appeal) {
      appeal = tickets.find(t => {
        const isCurrentStore = (!t.store_id && !currentStoreId) ||
          (currentStoreId && t.store_id === currentStoreId) ||
          (t.store?.slug || '').toLowerCase() === currentStoreSlug;
        if (!isCurrentStore) return false;

        const subj = t.subject || '';
        if (subj.includes('SUSP-') && !subj.includes(currentSuspensionCaseId)) return false;

        const cat = (t.category || '').toLowerCase();
        const isAppealTicket = cat === 'appeal' ||
          cat === 'catalog_help' ||
          cat === 'compliance' ||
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

    const compAppeal = complianceData?.active_appeal;
    const effectiveAppeal: any = appeal || (compAppeal ? {
      id: compAppeal.id,
      ticket_number: compAppeal.ticket_number,
      subject: compAppeal.subject,
      category: 'compliance',
      priority: 'high',
      status: compAppeal.status,
      appeal_decision: compAppeal.decision,
      decision_official_reason: compAppeal.official_reason,
      decided_at: compAppeal.decided_at,
      decided_by: compAppeal.decided_by,
      resolved_at: compAppeal.resolved_at,
      created_at: compAppeal.created_at,
      updated_at: compAppeal.updated_at,
      messages: [],
    } : null);

    if (!effectiveAppeal) {
      return {
        activeAppeal: null,
        hasAdminReply: false,
        unreadCount: 0,
        caseId: currentSuspensionCaseId,
        appealDecision: '' as '' | 'approved' | 'rejected',
        decisionOfficialReason: '',
        isAppealResolved: false,
        isAppealRejected: false,
        appealPolicy: policyFallback,
        complianceData,
      };
    }

    const isMarkedReadInSession = readTicketIds.has(String(effectiveAppeal.id));
    const msgs = effectiveAppeal.messages || [];

    // Status "Ada Tanggapan" hanya VALID jika ada pesan dari real admin manusia, bukan bot/sistem
    const hasAdminReply = msgs.some((m: any) => isRealHumanAdminMessage(m));

    let unreadCount = 0;
    if (!isMarkedReadInSession && !(adminSubTab === 'help' && selectedTicket?.id === effectiveAppeal.id)) {
      const unreadFromRealAdmin = msgs.filter((m: any) => isRealHumanAdminMessage(m) && !m.read_at).length;
      if (unreadFromRealAdmin > 0) {
        unreadCount = unreadFromRealAdmin;
      } else if (hasAdminReply && typeof effectiveAppeal.unread_count === 'number' && effectiveAppeal.unread_count > 0) {
        unreadCount = effectiveAppeal.unread_count;
      }
    }

    const appealDecision = (effectiveAppeal.appeal_decision || compAppeal?.decision || '') as '' | 'approved' | 'rejected';
    const decisionOfficialReason = effectiveAppeal.decision_official_reason || compAppeal?.official_reason || '';
    const isAppealResolved = effectiveAppeal.status === 'resolved' || effectiveAppeal.status === 'closed';
    const isAppealRejected = isAppealResolved && appealDecision === 'rejected';

    return {
      activeAppeal: effectiveAppeal,
      hasAdminReply,
      unreadCount,
      caseId: currentSuspensionCaseId,
      appealDecision,
      decisionOfficialReason,
      isAppealResolved,
      isAppealRejected,
      appealPolicy: policyFallback,
      complianceData,
    };
  }, [isSuspendedAccountState, tickets, complianceData, userStores, storeSlug, settings.dormancy_suspended_at, currentSuspensionCaseId, adminSubTab, selectedTicket?.id, readTicketIds]);

  const [isStartingAppeal, setIsStartingAppeal] = useState(false);

  const handleStartOrOpenAppeal = async (forceNewReappeal: boolean = false) => {
    const { runHandleStartOrOpenAppeal } = await import('../actions/mobileDeferredActions');
    return runHandleStartOrOpenAppeal({ ...actionCtxRef.current, forceNewReappeal });
  };

  const activeAppealId = suspendedAppealInfo.activeAppeal?.id;
  const appealRedirectRef = useRef({
    setSelectedTicket,
    setIsCreatingTicket,
    activeAppeal: suspendedAppealInfo.activeAppeal,
    isAppealRejected: suspendedAppealInfo.isAppealRejected,
  });
  useLayoutEffect(() => {
    appealRedirectRef.current = {
      setSelectedTicket,
      setIsCreatingTicket,
      activeAppeal: suspendedAppealInfo.activeAppeal,
      isAppealRejected: suspendedAppealInfo.isAppealRejected,
    };
  });

  // Auto-redirect to active appeal chat if suspended store enters create ticket view (unless appeal was rejected & re-appeal is open)
  useEffect(() => {
    const { setSelectedTicket: setTck, setIsCreatingTicket: setCreating, activeAppeal, isAppealRejected } = appealRedirectRef.current;
    if (isSuspendedAccountState && isCreatingTicket && activeAppealId && activeAppeal && !isAppealRejected) {
      setTck(activeAppeal);
      fetchTicketDetails(activeAppealId);
      setCreating(false);
      const slug = storeSlug || getStoreSlug();
      if (slug) window.history.replaceState({}, '', `/${slug}/admin/appeal`);
    }
  }, [isSuspendedAccountState, isCreatingTicket, activeAppealId, storeSlug]);

  const [masterCategories, setMasterCategories] = useState<Record<ItemCategoryType, string[]>>(DEFAULT_MASTER_CATEGORIES)
  const [masterCategoryContextTab, setMasterCategoryContextTab] = useState<ItemCategoryType>('physical')
  const [, setMasterClasses] = useState<string[]>(['Ikan Hias', 'Mamalia', 'Mamalia Kecil', 'Reptil'])
  const [masterHabitats, setMasterHabitats] = useState<string[]>(['Air Tawar', 'Air Laut', 'Darat'])
  const [masterStatuses, setMasterStatuses] = useState<string[]>(['Tersedia (For Sale)', 'Habis Terjual (Sold Out)', 'Terbatas (Limited)'])
  const [masterShippingCoverages, setMasterShippingCoverages] = useState<string[]>(['Bisa Kirim se-Indonesia', 'Pulau Jawa Saja', 'Ambil Sendiri di Toko (No Shipping)'])

  const [newClassInput, setNewClassInput] = useState('')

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
      if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(qType)) {
        initialType = qType as ItemCategoryType;
      } else {
        const parts = p.split('/').filter(Boolean);
        const createIdx = parts.indexOf('create');
        if (createIdx !== -1 && parts[createIdx + 1]) {
          const typeCandidate = parts[createIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(typeCandidate)) {
            initialType = typeCandidate as ItemCategoryType;
          }
        }
        const editIdx = parts.indexOf('edit');
        if (editIdx !== -1 && parts[editIdx + 1]) {
          const typeCandidate = parts[editIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(typeCandidate)) {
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
    setCrudImageFocus(['50% 50%']);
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
  const [shareSheetTarget, setShareSheetTarget] = useState<{ kind: 'store' } | { kind: 'item'; item: any } | null>(null)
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
  const [crudImageFocus, setCrudImageFocus] = useState<string[]>(['50% 50%'])
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null)
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0)
  const [uploadingIndex] = useState<number | null>(null)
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
  const isFormDirty = (): boolean => {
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
  };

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
    } catch { }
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
  useModalBackHandler({ isOpen: Boolean(showPurchaseOptions && showMarketplacesSubMenu), onClose: () => setShowMarketplacesSubMenu(false), modalId: 'purchase-marketplaces-subview' });
  useModalBackHandler({ isOpen: Boolean(shareSheetTarget), onClose: () => setShareSheetTarget(null), modalId: 'mobile-unified-share-page', lockScroll: false });
  useModalBackHandler({ isOpen: Boolean(actionMenuData), onClose: () => setActionMenuData(null), modalId: 'action-menu' });
  useModalBackHandler({ isOpen: showStoreSwitcherModal, onClose: handleCloseStoreChooserModal, modalId: 'store-switcher' });
  useModalBackHandler({ isOpen: showCreateStoreModal, onClose: () => { if (!createStoreLoading) setShowCreateStoreModal(false); }, modalId: 'create-store' });
  useModalBackHandler({ isOpen: showCategorySheet, onClose: () => setShowCategorySheet(false), modalId: 'category-sheet' });
  useModalBackHandler({ isOpen: showSortSheet, onClose: () => setShowSortSheet(false), modalId: 'sort-sheet' });
  useModalBackHandler({ isOpen: showFilterSheet, onClose: () => setShowFilterSheet(false), modalId: 'filter-sheet' });
  useModalBackHandler({ isOpen: showAdminFilterSheet, onClose: () => setShowAdminFilterSheet(false), modalId: 'admin-filter-sheet' });
  const exitProductTypeSelectorRef = useRef<() => void>(() => {});
  useModalBackHandler({ isOpen: showProductTypeSelector, onClose: () => exitProductTypeSelectorRef.current(), modalId: 'product-type-selector', disabled: view !== 'fauna-editor' });
  useModalBackHandler({
    isOpen: showRegOTPModal && !(portalTab === 'register' && registerStep === 1 && regOtpNextAction === 'step2'),
    onClose: () => setShowRegOTPModal(false),
    modalId: 'mobile-reg-otp-modal',
  });
  useModalBackHandler({ isOpen: showForgotPasswordModal, onClose: () => setShowForgotPasswordModal(false), modalId: 'mobile-forgot-password-modal' });
  useModalBackHandler({ isOpen: Boolean(reportModalData), onClose: () => setReportModalData(null), modalId: 'report-modal' });
  useModalBackHandler({ isOpen: showRekberExplainerModal, onClose: () => setShowRekberExplainerModal(false), modalId: 'rekber-explainer' });
  useModalBackHandler({ isOpen: Boolean(crudDropdownPicker), onClose: () => setCrudDropdownPicker(null), modalId: 'crud-dropdown-picker' });
  useModalBackHandler({ isOpen: Boolean(faunaToDelete), onClose: () => setFaunaToDelete(null), modalId: 'mobile-fauna-delete-confirm' });
  useModalBackHandler({ isOpen: Boolean(deleteMasterModalData), onClose: () => setDeleteMasterModalData(null), modalId: 'mobile-master-delete-confirm' });
  useModalBackHandler({ isOpen: Boolean(renameMasterModalData), onClose: () => setRenameMasterModalData(null), modalId: 'mobile-master-rename-sheet' });
  useModalBackHandler({ isOpen: Boolean(presetModalData), onClose: () => setPresetModalData(null), modalId: 'mobile-master-preset-sheet' });
  useModalBackHandler({ isOpen: portalTab === 'home' && showMobilePortalMenu && !storeSlug, onClose: () => setShowMobilePortalMenu(false), modalId: 'mobile-portal-landing-drawer' });

  // Shared Mobile Bottom Sheet Drag State for Admin Confirmation Sheets
  const [adminSheetDragY, setAdminSheetDragY] = useState(0);
  const [isAdminSheetDragging, setIsAdminSheetDragging] = useState(false);
  const adminSheetStartYRef = useRef(0);
  const adminSheetDraggingRef = useRef(false);
  const adminSheetDragYRef = useRef(0);
  const adminSheetClosingRef = useRef(false);
  const createAdminSheetDragHandlers = (onDismiss: () => void) => {
    const startDrag = (clientY: number) => {
      if (adminSheetClosingRef.current) return;
      adminSheetStartYRef.current = clientY;
      adminSheetDraggingRef.current = true;
      adminSheetDragYRef.current = 0;
      setIsAdminSheetDragging(true);
    };
    const moveDrag = (clientY: number) => {
      if (!adminSheetDraggingRef.current || adminSheetClosingRef.current) return;
      const delta = clientY - adminSheetStartYRef.current;
      const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
      adminSheetDragYRef.current = nextY;
      setAdminSheetDragY(nextY);
    };
    const endDrag = () => {
      if (!adminSheetDraggingRef.current) return;
      adminSheetDraggingRef.current = false;
      setIsAdminSheetDragging(false);
      if (adminSheetDragYRef.current >= 70) {
        adminSheetClosingRef.current = true;
        const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight, 640) : 720;
        adminSheetDragYRef.current = exitY;
        setAdminSheetDragY(exitY);
        window.setTimeout(() => {
          onDismiss();
          adminSheetDragYRef.current = 0;
          setAdminSheetDragY(0);
          adminSheetClosingRef.current = false;
        }, 220);
        return;
      }
      adminSheetDragYRef.current = 0;
      setAdminSheetDragY(0);
    };
    return {
      onTouchStart: (e: React.TouchEvent) => {
        if (e.touches[0]) startDrag(e.touches[0].clientY);
      },
      onTouchMove: (e: React.TouchEvent) => {
        if (e.touches[0]) moveDrag(e.touches[0].clientY);
      },
      onTouchEnd: endDrag,
      onTouchCancel: endDrag,
      onMouseDown: (e: React.MouseEvent) => startDrag(e.clientY),
      onMouseMove: (e: React.MouseEvent) => moveDrag(e.clientY),
      onMouseUp: endDrag
    };
  };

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
    const { runHandleToggleActiveStatus } = await import('../actions/mobileDeferredActions');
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

  const [customDomainInput, setCustomDomainInput] = useState<string>(() => storeQuota?.custom_domain || '');
  const [, setCustomDomainLoading] = useState<boolean>(false);

  const [prevQuotaCustomDomain, setPrevQuotaCustomDomain] = useState(storeQuota?.custom_domain);
  if (prevQuotaCustomDomain !== storeQuota?.custom_domain) {
    setPrevQuotaCustomDomain(storeQuota?.custom_domain);
    setCustomDomainInput(storeQuota?.custom_domain || '');
  }

  const settingsStoreTheme = (settings as any)?.store_theme;
  const settingsFormStoreTheme = (settingsForm as any)?.store_theme;
  const adminStoreTheme = adminUser?.store_theme;
  const adminStoreSlug = adminUser?.store_slug;

  // Multi-Tenant Store Theme Syncing Engine (Strictly scoped to Unique Store Routes)
  useEffect(() => {
    const curPath = window.location.pathname.toLowerCase();
    const isPlatformStaffConsole =
      !isCatalogChooserRoute(curPath) &&
      (curPath === '/admin' ||
        curPath.startsWith('/admin/') ||
        curPath === '/platform' ||
        curPath.startsWith('/platform/') ||
        curPath === '/ops' ||
        curPath.startsWith('/ops/'));
    if (isPlatformStaffConsole) {
      const savedAdminMode = localStorage.getItem('catavor_admin_theme_mode') === 'light' ? 'admin-light' : 'admin-dark';
      document.documentElement.setAttribute('data-theme', savedAdminMode);
      document.body.setAttribute('data-theme', savedAdminMode);
      return;
    }
    const currentActiveSlug = getStoreSlug() || (curPath.includes('/admin') && !isPlatformAdmin(adminUserRef.current) ? (storeSlug || adminStoreSlug) : null);
    if (currentActiveSlug) {
      const activeTheme = settingsStoreTheme || settingsFormStoreTheme || adminStoreTheme || 'navy';
      document.documentElement.setAttribute('data-theme', activeTheme);
      document.body.setAttribute('data-theme', activeTheme);
    } else {
      // Non-store routes (Landing Portal, Login, Register, Terms & Policy Pages) enforce default platform theme
      document.documentElement.setAttribute('data-theme', 'navy');
      document.body.setAttribute('data-theme', 'navy');
    }
  }, [storeSlug, settingsStoreTheme, settingsFormStoreTheme, adminStoreTheme, adminStoreSlug]);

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

  const [prevAdminProfileKey, setPrevAdminProfileKey] = useState({
    name: adminUser?.name,
    email: adminUser?.email,
  });
  if (
    prevAdminProfileKey.name !== adminUser?.name ||
    prevAdminProfileKey.email !== adminUser?.email
  ) {
    setPrevAdminProfileKey({ name: adminUser?.name, email: adminUser?.email });
    if (adminUser?.name) {
      setProfileForm(prev => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email || prev.email
      }));
    }
  }

  // Store Slug Management & Validation State (Mobile)
  const currentNormalizedSlug = ((settings as any)?.slug || storeSlug || '').toLowerCase();
  const [settingsSlug, setSettingsSlug] = useState<string>(() => currentNormalizedSlug);
  const [slugCheckStatus, setSlugCheckStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'current'>(() => currentNormalizedSlug ? 'current' : 'idle');
  const [slugCheckMessage, setSlugCheckMessage] = useState<string>(() => currentNormalizedSlug ? 'Tautan saat ini' : '');
  const [showSlugConfirmModal, setShowSlugConfirmModal] = useState<boolean>(false);

  useModalBackHandler({ isOpen: showSlugConfirmModal, onClose: () => setShowSlugConfirmModal(false), modalId: 'mobile-slug-confirm-sheet' });

  const [prevActiveSlug, setPrevActiveSlug] = useState<string>(currentNormalizedSlug);
  if (prevActiveSlug !== currentNormalizedSlug) {
    setPrevActiveSlug(currentNormalizedSlug);
    setSettingsSlug(currentNormalizedSlug);
    setSlugCheckStatus(currentNormalizedSlug ? 'current' : 'idle');
    setSlugCheckMessage(currentNormalizedSlug ? 'Tautan saat ini' : '');
  }

  const rawSettingsSlug = settingsSlug.trim().toLowerCase();
  const isSlugLocallyValidForCheck =
    Boolean(rawSettingsSlug) &&
    rawSettingsSlug !== currentNormalizedSlug &&
    rawSettingsSlug.length >= 3 &&
    /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(rawSettingsSlug);

  const [prevSlugValidation, setPrevSlugValidation] = useState<{
    raw: string;
    currentSlug: string;
  } | null>(null);
  if (
    !prevSlugValidation ||
    prevSlugValidation.raw !== rawSettingsSlug ||
    prevSlugValidation.currentSlug !== currentNormalizedSlug
  ) {
    setPrevSlugValidation({ raw: rawSettingsSlug, currentSlug: currentNormalizedSlug });
    if (!rawSettingsSlug) {
      setSlugCheckStatus('idle');
      setSlugCheckMessage('');
    } else if (rawSettingsSlug === currentNormalizedSlug) {
      setSlugCheckStatus('current');
      setSlugCheckMessage('Tautan saat ini');
    } else if (rawSettingsSlug.length < 3) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Minimal 3 karakter');
    } else if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(rawSettingsSlug)) {
      setSlugCheckStatus('invalid');
      setSlugCheckMessage('Hanya huruf kecil, angka, & tanda hubung');
    }
  }

  useEffect(() => {
    if (!isSlugLocallyValidForCheck) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setSlugCheckStatus('checking');
      setSlugCheckMessage('Memeriksa ketersediaan...');
      try {
        const res = await fetch(`${API_BASE}/check-slug/${encodeURIComponent(rawSettingsSlug)}`);
        if (cancelled) return;
        if (!res.ok) {
          setSlugCheckStatus('idle');
          setSlugCheckMessage('');
          return;
        }
        const data = await res.json().catch(() => null);
        if (cancelled || !data) {
          if (!cancelled) {
            setSlugCheckStatus('idle');
            setSlugCheckMessage('');
          }
          return;
        }
        if (data.available) {
          setSlugCheckStatus('available');
          setSlugCheckMessage('Tersedia!');
        } else {
          setSlugCheckStatus('taken');
          setSlugCheckMessage(data.message || 'Tautan sudah digunakan');
        }
      } catch {
        if (!cancelled) {
          setSlugCheckStatus('idle');
          setSlugCheckMessage('');
        }
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isSlugLocallyValidForCheck, rawSettingsSlug]);

  const [crudLoading, setCrudLoading] = useState<boolean>(false)
  const [crudError, setCrudError] = useState<string | null>(null)
  const [inlineStoreWaNumber, setInlineStoreWaNumber] = useState<string>('')
  const [inlineStoreWaError, setInlineStoreWaError] = useState<string | null>(null)
  const inlineStoreWaInputRef = useRef<HTMLInputElement | null>(null)
  useMobileRouteAndPopstateSync({
    activeDetailItemIdRef, activeTab, adminSubTab, adminUser, analyticsPeriod, crudForm,
    crudMode, editId, faunas, faunasRef, fetchActivityLogs, fetchAnalytics,
    fetchMyStores, fetchTicketDetails, getStoreSlug, isDetailActive, isDetailActiveRef, isFormDirty,
    isPopStateRef, isReservedStoreSlug, isSuspendedAccountState, lastDetailScrollYRef, loading, mobileSettingsTab,
    notifications, resetCrudState, selectedFauna, serverAdminItems, serverCatalogItems, setAboutSubView,
    setActiveImageIndex, setActiveTab, setAdminSubTab, setCrudForm, setCrudMode, setEditId,
    setForgotEmail, setForgotOtpPrefill, setForgotPasswordStep, setInlineStoreWaError, setInlineStoreWaNumber, setIsCreatingTicket,
    setIsDetailActive, setIsDetailHeaderHidden, setIsFirstTimeLogin, setIsPasswordChanged, setMobileAccountSubTab, setMobileSettingsTab,
    setMobileSubPageView, setPortalTab, setRegisterBillingCycle, setRegisterPlan, setRegisterStep, setSelectedFauna,
    setSelectedNotification, setSelectedTicket, setShowDiscardConfirmSheet, setShowForgotPasswordModal, setShowProductTypeSelector, setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert, setStoreSlug, setView, showDiscardConfirmSheet, showStoreSwitcherModal, showToast,
    storeSlug, token, userStores, view,
  }, hookFwdRef);

  // Dedicated Permanent Account Ban Force Logout Handler (Wipes all auth & redirects cleanly without redirect-loop)
  const {
    checkAuthResponse, fetchMyQuota, getAuthHeaders, handleShareItem, handleShareStore, handleStoreBannedEviction,
    handleUnauthorized, loadData, syncMasterOptionsFromStore,
  } = useMobileAuthAndBootSync({
    aboutSubView, activeDetailItemIdRef, activeTab, adminSubTab, adminUser, adminUserRef,
    appliedCoupon, classFilter, crudForm, crudMode, displayLimit, editId,
    error, faunas, fetchCatalogMetrics, fetchMyStores, fetchNotificationsFromBackend, fetchServerCatalog,
    fetchSupportTickets, filteredFaunas, getStoreSlug, habitatFilter, isCatalogLoading, isCreatingTicket,
    isDetailActive, isFetchingMore, isInitialLoadRef, isPopStateRef, isReservedStoreSlug, isSuspendedAccountState,
    isUserNavRef, liveAulaaMethods, loadingMore, mobileAccountSubTab, mobileApplyQuotaSnapshotRef, mobileAulaaChannel,
    mobileCheckAuthResponseRef, mobileCheckTokenValidityRef, mobileFetchMyQuotaRef, mobileFetchSupportTicketsRef, mobileHandleStoreBannedEvictionRef, mobileLastLoadedSlugRef,
    mobileLastLoadedTimeRef, mobileLastQuotaFetchTimeRef, mobileLastTokenCheckTimeRef, mobileSettingsTab, mobileSubPageView, mobileVerifiedTokenRef,
    paymentMethod, platformSettings, portalTab, portalTabRef, productTypeFilter, registerBillingCycle,
    registerForm, registerPlan, registerStep, resetRegisterFormState, search, selectedFauna, selectedNotification,
    selectedTicket, serverAdminItems, serverCatalogItems, serverPagination, setAboutSubView, setActionMenuData,
    setActiveTab, setAdminItemsRefreshKey, setAdminSubTab, setAdminUser, setArchiveConfirmModal, setCatalogMetrics,
    setDisplayLimit, setDynamicFaqs, setError, setFaunas, setInitialProofOrder, setInitialProofUrl,
    setInitialSubscriptionOrders, setIsAppInitializing, setIsDetailActive, setIsFirstTimeLogin, setIsPasswordChanged, setLoading, setLoadingMore,
    setLoginError, setLoginForm, setMasterCategories, setMasterClasses, setMasterHabitats, setMasterShippingCoverages,
    setMasterStatuses, setMobileAulaaChannel, setPaymentMethod, setPortalTab, setSelectedFauna, setServerAdminItems, setServerCatalogItems, setSettings,
    setSettingsForm, setShowDiscardConfirmSheet, setShowLightbox, setShowPurchaseOptions, setShareSheetTarget, setShowStoreSwitcherModal, setStoreChooserComplianceAlert,
    setStoreQuota, setStoreSlug, setSubscriptionPlans, setToken, setUserStores, setBannedStores, setCanCreateStore, setView,
    settings, showStoreSwitcherModal, showToast, sortBy, storeSlug, storeSlugRef,
    ticketPage, token, userStores, view,
  }, hookFwdRef);

  useEffect(() => {
    mobileGetAuthHeadersRef.current = getAuthHeaders;
  });

  // Smart Sticky Header Auto-Hide on Scroll Down & Reveal on Scroll Up (Zero Blank Gap & Zero Layout Shift)
  // Never hides sticky/in-flow bars before scroll passes their natural layout slot so cards never show an empty hole above them.
  const {
    BROKEN_IMG_FALLBACK, closeAllTransientOverlays, finalizeLogin, formatRupiah, formatStorageValue, getCategoryOptionsForType,
    getRecommendations, goToAbout, goToCatalog, goToRegisterStep, handleAddMasterOption, handleApplyPreset,
    handleBackToPlanSelect, handleBatchImageUpload, handleCancelRegistration, handleCloseDetailSheet, handleConfirmMobileCancel, handleDeleteMasterOption,
    handleExitProductTypeSelector, handleFaunaDelete, handleFaunaSubmit, handleFirstPasswordSubmit, handleGoogleSSO, handleImageUpload,
    handleLandingPlanSelect, handleLoginSubmit, handleCoverUpload, handleLogoUpload, handleLogout, handleMFAVerified, handleOpenPolicy,
    handlePolicyBack, handleProfileUpdate, handleRegisterSubmit, handleRenameMasterOption, handleSaveBackupPassword, handleSelectProductType,
    handleSettingsSave, handleStableLogout, handleThemeSelect, normalizeUploadedUrl, openCreateSheet, openDetailsSheet,
    openEditSheet, parseRupiahInput, processCheckoutSubmission,
  } = useMobileSsoAndDetailSync({
    MAX_PRODUCT_PHOTOS, actionCtxRef, activeDetailItemIdRef, activeMobileDetailRequestIdRef, activeTab, adminUser,
    catalogScrollYRef, catalogStickySentinelRef, crudImageFiles, crudImageFocus, crudImages, detailHeaderRef, detailRecommendations,
    exitProductTypeSelectorRef, faunas, faunasRef, getAuthHeaders, getStoreSlug, handleUnauthorized,
    isChangingTypeInEditor, isDetailActive, isDetailActiveRef, isReservedStoreSlug, isStoreOwner, isUserNavRef,
    lastDetailScrollYRef, lastFilterScrollYRef, loadData, markUserNavigation, masterCategories, masterCategoryContextTab,
    masterHabitats, masterShippingCoverages, masterStatuses, mfaChallenge, mobileLastTokenCheckTimeRef, mobileTopStackRef,
    mobileVerifiedTokenRef, platformSettings, registerBillingCycle, registerForm, registerPlan, registerStep, resetCrudState,
    resetRegisterFormState, selectedFauna, serverAdminItems, serverCatalogItems, setActionMenuData, setActiveImageIndex,
    setActiveTab, setAdminSubTab, setAdminUser, setAppliedCoupon, setArchiveConfirmModal, setCrudError,
    setCrudFieldErrors, setCrudForm, setCrudImageFiles, setCrudImageFocus, setCrudImages, setCustomClass, setDeleteMasterModalData,
    setDetailRecommendations, setFirstPasswordForm, setIsChangingTypeInEditor, setIsCreatingTicket, setIsDetailActive, setIsDetailHeaderHidden,
    setIsFilterHidden, setIsBottomNavScrollHidden, setIsPasswordChanged, setLoginError, setLoginForm, setMfaChallenge, setNewTicketForm,
    setPaymentProofPreview, setPortalTab, setPreviousPortalTab, setProfileForm, setRegisterBillingCycle, setRegisterPlan,
    setRegisterStep, setReportModalData, setSelectedFauna, setSelectedNotification, setSelectedTicket, setSettings,
    setSettingsForm, setShowAdminFilterSheet, setShowCategorySheet, setShowCreateStoreModal, setShowCustomClassInput, setShowDiscardConfirmSheet,
    setShowFilterSheet, setShowLightbox, setShowMobileCancelModal, setShowProductTypeSelector, setShowPurchaseOptions, setShowSortSheet,
    setShowStoreSwitcherModal, setStoreSlug, setToken, setUserStores, setView, settings,
    showToast, storeQuota, storeSlug, typeDraftsRef,
  });

  // Dynamic Theme Style Resolver for Multi-Tenant Loading Gate Screen
  

  // Render App Readiness Loader Gate Screen
  const nextHookFwd = {
    goToRegisterStep, handleCloseDetailSheet, handleStoreBannedEviction, loadData, openDetailsSheet, openEditSheet,
    playSupportChime, registerForm, resetRegisterFormState, setArchiveConfirmModal, setSettings, setShowDiscardConfirmSheet, setShowExportSheet, setShowMarketplacesSubMenu,
    setShowPurchaseOptions, setShowRekberExplainerModal, setStoreQuota, setUserStores, settings, showToast,
  };

  const nextActionCtx = {
    MAX_PRODUCT_PHOTOS, activeDetailItemIdRef, activeMobileEditHydrateIdRef, activeTab, adminUser, agreeTerms, analyticsPeriod,
    appliedCoupon, backupPasswordForm, catalogMetrics, checkAuthResponse, createStoreForm, createStoreSlugStatus,
    crudForm, crudImageFiles, crudImageFocus, crudImages, crudMode, csatComment, csatRating,
    currentSuspensionCaseId, customClass, customConservationStatus, customDomainInput, customHabitat, debouncedTicketSearch,
    dynamicPlatformFavicon, editId, faunas, faunasRef, fetchMyQuota, fetchNotificationsFromBackend,
    fetchSupportTickets, fetchTicketDetails, finalizeLogin, firstPasswordForm, getAuthHeaders, getStoreSlug,
    handleStartOrOpenAppeal, handleUnauthorized, inlineStoreWaInputRef, inlineStoreWaNumber, isFirstTicketLoadRef, isFirstTimeLogin,
    isFreePrice, isReservedStoreSlug, isStoreOwner, isSuspendedAccountState, lastPaidPriceRef, loadData, loginForm,
    markTicketIdRead, masterCategoryContextTab, mobileAnalyticsCacheRef, mobileAulaaChannel, mobileCatalogMetricsLastFetchRef, mobileFetchTicketsPingRef, mobileIsFetchingTicketDetailsRef,
    mobileIsFetchingTicketsRef, mobileLastLoadedSlugRef, mobileLastTicketsFetchTimeRef, mobileLastTokenCheckTimeRef, mobileSettingsTab, mobileVerifiedTokenRef, normalizeUploadedUrl,
    openEditSheet, paymentMethod, paymentProofNote, paymentProofPreview, pendingStoreCover, pendingStoreCoverRef, pendingStoreLogo, pendingStoreLogoRef,
    platformSettings, playSupportChime, prevTicketMessagesRef, profileForm, profileOtpCode, profilePasswordMode,
    readTicketIdsRef, registerBillingCycle, registerForm, registerPlan, resetCrudState, selectedPaymentFamily,
    selectedTicket, setActiveImageIndex, setActiveTab, setAdminItemsRefreshKey, setAdminSubTab, setAdminUser,
    setAgreeTermsError, setAnalyticsData, setAnalyticsLoading, setBackupPasswordError, setBackupPasswordForm, setBackupPasswordLoading,
    setBackupPasswordSuccess, setCreateStoreError, setCreateStoreFieldErrors, setCreateStoreForm, setCreateStoreLoading, setCreateStoreSlugStatus,
    setCrudError, setCrudFieldErrors, setCrudForm, setCrudImageFiles, setCrudImageFocus, setCrudImages, setCrudLoading,
    setCrudMode, setCustomClass, setCustomConservationStatus, setCustomDomainLoading, setCustomHabitat, setCustomShippingCoverage,
    setEditId, setEditingModerationMeta, setError, setFaunas, setFirstPasswordError, setFirstPasswordFieldErrors, setFirstPasswordLoading,
    setInlineStoreWaError, setInlineStoreWaNumber, setIsBatchUploading, setIsCreatingTicket, setIsDetailActive, setIsFirstTimeLogin, setIsFreePrice,
    setIsPasswordChanged, setIsStartingAppeal, setIsSubmittingCSAT, setIsUploadingAttachment, setLoadingTickets, setLoginError,
    setLoginFieldErrors, setLoginLoading, setLoginRedirectPortal, setCoverUploading, setLogoUploading, setMfaChallenge, setMfaSetupPending,
    setMfaStepUpAction, setMobileGatewayDisruption, setMobileGatewayPhase, setMobileGatewayRedirectUrl, setMobileSettingsTab, setNewTicketForm,
    setPendingCheckoutIsFree, setPendingCheckoutPlanOverride, setPendingStoreCover, setPendingStoreLogo, setPortalTab, setPresetModalData, setProfileError,
    setProfileFieldErrors, setProfileForm, setProfileLoading, setProfileOtpCode, setProfileOtpCooldown, setProfileOtpError,
    setProfileOtpLoading, setProfileOtpSent, setProfileOtpSuccess, setProfilePasswordMode, setProfileSuccess, setRegOTPCooldown,
    setRegOtpNextAction, setRegOtpNotice, setRegisterError, setRegisterForm, setRegisterLoading, setRegisterPlan,
    setRegisterStep, setRenameMasterModalData, setSelectedFauna, setSelectedNotification, setSelectedTicket, setServerAdminItems,
    setServerCatalogItems, setSettings, setSettingsFieldErrors, setSettingsForm, setSettingsLoading, setSettingsSuccess,
    setShowBackupConfirmPasswordText, setShowBackupCurrentPasswordText, setShowBackupPasswordText, setShowCreateStoreModal, setShowCrudSheet, setShowCustomClassInput,
    setShowCustomConservationStatusInput, setShowCustomHabitatInput, setShowCustomShippingCoverageInput, setShowRegOTPModal, setShowSlugConfirmModal, setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert, setStoreQuota, setCatalogMetrics, setInitialProofOrder, setInitialProofUrl, setInitialSubscriptionOrders, setStoreSlug, setSupportUnreadCount, setSwitchingStoreSlug, setTicketMetrics, setTicketNewAttachments,
    setTicketReplyAttachments, setTicketTotalItems, setTicketTotalPages, setTickets, setToken, setUploadProgressText,
    setUserStores, setVerificationToken, setView, settings, settingsForm, settingsSlug,
    showCustomClassInput, showCustomConservationStatusInput, showCustomHabitatInput, showToast, slugCheckMessage, slugCheckStatus,
    storeQuota, storeSlug, storefrontWA, suspendedAppealInfo, syncMasterOptionsFromStore, ticketFilter,
    ticketLimit, ticketNewAttachments, ticketPage, ticketReplyAttachments, tickets, token,
    typeDraftsRef, unmarkTicketIdRead, userStores, verificationToken,
  };

  useLayoutEffect(() => {
    hookFwdRef.current = nextHookFwd;
    actionCtxRef.current = nextActionCtx;
  });

  // Guarantee every view/tab/sub-view/detail entry starts cleanly at top (0, 0)
  useScrollToTopOnNavigation(
    [
      view,
      activeTab,
      aboutSubView,
      adminSubTab,
      mobileSettingsTab,
      mobileAccountSubTab,
      profileSubTab,
      selectedNotification?.id,
      selectedTicket?.id,
    ],
    { skipInitial: true },
  );
  useScrollToTopOnNavigation([isDetailActive, selectedFauna?.id], {
    enabled: isDetailActive,
    skipInitial: false,
    respectHashOnInitial: false,
  });

  const catalogDeletedHelpersRef = useRef({
    setStoreChooserComplianceAlert,
    setIsDetailActive,
    setShowStoreSwitcherModal,
    setServerCatalogItems,
    setIsFirstTimeLogin,
    mobileLastLoadedSlugRef,
    setServerAdminItems,
  });
  useLayoutEffect(() => {
    catalogDeletedHelpersRef.current = {
      setStoreChooserComplianceAlert,
      setIsDetailActive,
      setShowStoreSwitcherModal,
      setServerCatalogItems,
      setIsFirstTimeLogin,
      mobileLastLoadedSlugRef,
      setServerAdminItems,
    };
  });

  const handleCatalogDeleted = useCallback((deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => {
    const h = catalogDeletedHelpersRef.current;
    const safeRemaining = Array.isArray(remainingStores) ? remainingStores : [];
    const deletedMeta = userStores.find((s: any) => s.slug?.toLowerCase() === deletedSlug.toLowerCase());
    const notice = purgeDeletedCatalogClientState({
      deletedSlug,
      deletedTitle: deletedMeta?.store_title || settings?.store_title,
      remainingStores: safeRemaining,
      userId: adminUser?.id,
      reason: 'deleted',
    });
    apiClient.invalidate();
    invalidateStoreProfileCache(deletedSlug);
    if (sessionRotated) {
      try {
        markClientSessionActive();
      } catch { }
      setToken(COOKIE_SESSION_MARKER);
    }
    setUserStores(safeRemaining);
    setAdminUser((prev: any) => (prev ? { ...prev, store_slug: '', stores: safeRemaining } : prev));
    setFaunas([]);
    h.setServerAdminItems(null);
    h.setServerCatalogItems([]);
    setSelectedFauna(null);
    h.setIsDetailActive(false);
    setError(null);
    h.mobileLastLoadedSlugRef.current = '';
    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setStoreSlug(null);
    setPortalTab('home');
    setView('tabs');
    setActiveTab('catalog');
    h.setIsFirstTimeLogin(true);
    h.setStoreChooserComplianceAlert(notice);
    window.history.replaceState({ chooser: true }, '', appendViewParam('/catalogs'));
    h.setShowStoreSwitcherModal(true);
  }, [adminUser?.id, settings?.store_title, userStores]);

  // Authoritative Mobile Theme Sync:
  // - Merchant Admin (activeTab === 'admin' && storeSlug, termasuk Detail Item Admin) -> strictly Light ('admin-light') or Dark ('admin-dark')
  // - Public Storefront (/:slug & public item detail) -> merchant's store_theme (default 'navy' = Platform Blue-White)
  // - Platform Portal / Landing / Catalog Chooser -> Platform Blue-White ('navy')
  // - Platform Staff Console (/admin, /platform, /ops) -> self-managed independently
  useEffect(() => {
    const curPath = window.location.pathname.toLowerCase();
    const isPlatformStaffConsole =
      !isCatalogChooserRoute(curPath) &&
      (curPath === '/admin' ||
        curPath.startsWith('/admin/') ||
        curPath === '/platform' ||
        curPath.startsWith('/platform/') ||
        curPath === '/ops' ||
        curPath.startsWith('/ops/'));
    if (isPlatformStaffConsole) return;

    const currentActiveSlug = storeSlug || getStoreSlug();
    const hasActiveAuthSession = Boolean(token);
    if (activeTab === 'admin' && currentActiveSlug && hasActiveAuthSession) {
      document.body.removeAttribute('data-login-surface');
      applyMerchantAdminTheme(themeMode);
      return;
    }
    if (currentActiveSlug) {
      if (activeTab === 'admin' && !hasActiveAuthSession) {
        document.body.setAttribute('data-login-surface', 'true');
      } else {
        document.body.removeAttribute('data-login-surface');
      }
      const publicTheme = (settings as any)?.store_theme || (adminUser as any)?.store_theme || 'navy';
      const publicThemeConfig = (settings as any)?.theme_config || null;
      applyPublicStoreTheme(publicTheme, { isAdminActive: false, forcePublic: true, themeConfig: publicThemeConfig });
    } else {
      document.body.removeAttribute('data-login-surface');
      applyPublicStoreTheme('navy', { isAdminActive: false, forcePublic: true, clearModular: true });
    }
  }, [activeTab, storeSlug, token, themeMode, (settings as any)?.store_theme, (settings as any)?.theme_config, (adminUser as any)?.store_theme]);

  const earlyAppViewCtx: Record<string, any> = {
    BROKEN_IMG_FALLBACK, MAX_PRODUCT_PHOTOS, POLICY_TAB_LABELS, TICKET_CATEGORIES, TICKET_PRIORITIES, aboutSubView,
    actionMenuData, activeImageIndex, activeLightboxImage, activeTab, activityCategory, activityHasMore,
    activityLoading, activityLogs, activityPage, activitySearch, activitySearchInput, activitySearchTimerRef,
    activitySelectedLog, activityTotal, adminActiveFilter, adminCategoryCounts, adminCategorySearch, adminClassFilter,
    adminProductTypeFilter, adminSearch, adminSheetDragY, adminSortBy, adminSubTab, adminUser,
    agreeTerms, agreeTermsError, analyticsData, analyticsLoading, analyticsPeriod, appliedCoupon,
    archiveConfirmModal, attachmentLightbox, aulaaGatewayReady, aulaaGatewayStatus, availableAdminCategories, availableCategories,
    availableProductTypes, backupPasswordError, backupPasswordForm, backupPasswordLoading, backupPasswordSuccess, bannedStores, canCreateStore, cancelDragY,
    catalogMetrics, catalogStickySentinelRef, categorySearch, checkAuthResponse, checkCreateStoreSlug, classFilter,
    clearCrudFieldError, closeAttachmentLightbox, closeCancelModalWithAnimation, closeQuickPolicySheet, closeSheetWithAnimation, closingSheet,
    couponInput, couponMsg, couponValidating, createAdminSheetDragHandlers, createStoreError, createStoreFieldErrors,
    createStoreForm, createStoreLoading, createStoreSlugChecking, createStoreSlugStatus, crudDropdownPicker, crudError,
    crudFieldErrors, crudForm, crudImageFocus, crudImages, crudLoading, crudMode, csatComment,
    csatHoverRating, csatRating, customClass, customConservationStatus, customShippingCoverage, debouncedSearch,
    deleteMasterModalData, detailHeaderRef, docPreview, dynamicFaqs, dynamicPlatformLandingMobileLogo, dynamicPlatformLightLogo,
    editingModerationMeta, error, expandedFaq, exportFormat, extendingActivity, externalUrlWarning,
    faunaToDelete, faunas, fetchActivityLogs, fetchAnalytics, fetchMyQuota, fetchMyStores,
    fetchNotificationsFromBackend, fetchSupportTickets, fetchTicketDetails, fieldErrors, filteredFaunas, filteredNotifications,
    filteredTickets, finalizeLogin, firstPasswordError, firstPasswordFieldErrors, firstPasswordForm, firstPasswordLoading,
    formatPrice, formatRupiah, formatStorageValue, gatewayActivationSuccess, gatewayOrderTerminal, generateRekberMessage,
    getAuthHeaders, getCategoryOptionsForType, getCleanDomain, getRecommendations, getStoreSlug, getThemeGateStyles,
    getTicketCategoryLabel, getTicketCategoryMeta, getTicketPriorityLabel, getTicketPriorityMeta, getTicketStatusBadge, goToRegisterStep,
    habitatFilter, handleAddMasterOption, handleApplyPreset, handleBackToPlanSelect, handleBatchImageUpload, handleCancelDragStart,
    handleCancelRegistration, handleCatalogDeleted, handleClearReadNotifications, handleCloseDetailSheet, handleCloseStoreChooserModal, handleConfirmMobileCancel, handleCreateStoreSubmit,
    handleDeleteMasterOption, handleDismissNotification, handleDownloadAttachmentImage, handleDownloadDocument, handleExitProductTypeSelector, handleExportCatalog,
    handleExtendStoreActivity, handleFaunaDelete, handleFaunaSubmit, handleFirstPasswordSubmit, handleGoogleSSO, handleImageUpload,
    handleLandingPlanSelect, handleLoginSubmit, handleCoverUpload, handleLogoUpload, handleLogout, handleMFAVerified, handleMarkAllAsRead,
    handleMarkAsRead, handleMobileConfirmDiscardAndExit, handleMobileConfirmSaveAndExit, handleNavigateToTicketFromNotif, handleNotifFilterChange, handleOpenAppealTicket,
    handleOpenFixItem, handleOpenPolicy, handlePolicyBack, handleProfileUpdate, handleRegisterSubmit, handleRenameMasterOption,
    handleSafeExternalRedirect, handleSaveBackupPassword, handleSelectMobilePaymentFamily, handleSelectProductType, handleSettingsSave, handleShareItem,
    handleShareStore, handleSheetDragEnd, handleSheetDragMove, handleSheetDragStart, handleStableLogout, handleStartOrOpenAppeal,
    handleSubmitCSAT, handleSwitchStore, handleThemeSelect, handleToggleActiveStatus, handleTrackNotifClick, handleUploadSupportAttachment,
    heroDragOffset, heroSwipedRef, heroTouchStartRef, initialGateLogo, initialProofOrder, initialProofUrl,
    initialSubscriptionOrders, inlineStoreWaError, inlineStoreWaInputRef, inlineStoreWaNumber, isAdminSheetDragging, isBatchUploading,
    isCancelDragging, isCatalogLoading, isClosingCancelModal, isClosingQuickPolicy, isCreatingTicket, isDetailActive,
    isDetailHeaderHidden, isExportingActivity, isExportingCatalog, isFetchingMore, isFilterHidden, isBottomNavScrollHidden, isFirstTimeLogin,
    isFormDirty, isFreePrice, isHeroDragging, isHybridStore, isPasswordChanged, isQuickPolicyDragging,
    isReservedStoreSlug, isServerAdminFiltering, isSheetDragging, isStartingAppeal, isStoreOwner, isStoreSuspended,
    isSubmittingCSAT, isSubmittingReply, isSubmittingReport, isSubmittingTicket, isSuspendedAccountState, isUploadingAttachment,
    isUserNavRef, itemsPage, landingCategory, lastPaidPriceRef, lightboxIndex, liveAulaaMethods,
    loadData, loadMoreNotifications, loading, loadingMore, loadingTickets, loginError,
    loginFieldErrors, loginForm, loginLoading, loginRedirectPortal, coverUploading, logoUploading, masterCategoryContextTab,
    messagesEndRef, mfaChallenge, mfaSetupPending, mfaStepUpAction, mobileAccountSubTab, mobileAulaaChannel,
    mobileGatewayDisruption, mobileGatewayPhase, mobileGatewayRedirectUrl, mobileIdentity, mobilePickedFamilyRef, mobileSettingsTab,
    mobileSubPageView, newClassInput, newTicketForm, normalizeUploadedUrl, notifCategoryFilter, notifFilter,
    notifHasMore, notifInitialLoading, notifLoadingMore, notifPage, notifSearchQuery, notifSecurityCount,
    notifSentinelRef, notifSupportCount, notifBillingCount, notifSystemCount, notifications, openArchiveConfirmModal, openCreateSheet, openDetailsSheet,
    openDocumentPreview, openEditSheet, openForgotPasswordModal, openStoreChooserModal, paginatedAdminItems, parseModerationCase,
    parseRupiahInput, paymentMethod, paymentProofError, paymentProofNote, paymentProofPreview, pendingNotifDelete,
    pendingStoreCover, pendingStoreLogo, platformBranding, platformSettings, policies, portalTab, presetModalData,
    processCheckoutSubmission, productTypeCounts, productTypeFilter, profileError, profileFieldErrors, profileForm,
    profileLoading, profileSuccess, publicCategoryCounts, quickPolicyDragY, quickPolicyDragYRef, quickPolicyTouchStartY,
    markTicketIdRead, readCount, readTicketIds, regOTPCooldown, regOtpNextAction, regOtpNotice, registerError, registerForm, registerLoading, registerPlan,
    onSelectPublicCategory: (cat: string) => {
      if (activeTab === 'admin') return;
      const cleanCat = String(cat || '').trim();
      if (!cleanCat) return;
      handleCloseDetailSheet();
      setSearch('');
      setProductTypeFilter('all');
      setHabitatFilter('all');
      setClassFilter(cleanCat);
      setActiveTab('catalog');
      pushCategoryResults(cleanCat, sortBy);
    },
    registerStep, renameMasterModalData, renderPolicyPage, reportEmail, reportFormError, reportModalData,
    reportNotes, reportReason, resetCrudState, resetRegisterFormState, resolveSafeRekberHref, search,
    selectedFauna, selectedNotification, selectedPaymentFamily, selectedTicket, serverAdminTotal, serverCatalogItems,
    serverPagination, setAboutSubView, setActionMenuData, setActiveImageIndex, setActiveLightboxImage, setActiveTab,
    setActivityCategory, setActivityPage, setActivitySearch, setActivitySearchInput, setActivitySelectedLog, setAdminActiveFilter,
    setAdminCategorySearch, setAdminClassFilter, setAdminProductTypeFilter, setAdminSearch, setAdminSheetDragY, setAdminSortBy,
    setAdminSubTab, setAgreeTerms, setAgreeTermsError, setAnalyticsPeriod, setAppliedCoupon, setArchiveConfirmModal,
    setAttachmentLightbox, setBackupPasswordForm, setCategorySearch, setClassFilter, setCouponInput, setCouponMsg,
    setCouponValidating, setCreateStoreFieldErrors, setCreateStoreForm, setCrudDropdownPicker, setCrudError, setCrudForm,
    setCrudImageFiles, setCrudImageFocus, setCrudImages, setCrudLoading, setCsatComment, setCsatRating, setCustomClass,
    setDeleteMasterModalData, setDocPreview, setExpandedFaq, setExportFormat, setExternalUrlWarning, setFaunaToDelete,
    setFieldErrors, setFirstPasswordFieldErrors, setFirstPasswordForm, setGatewayActivationSuccess, setGatewayOrderTerminal, setHabitatFilter,
    setHeroDragOffset, setInlineStoreWaError, setInlineStoreWaNumber, setIsChangingTypeInEditor, setIsCreatingTicket, setIsDetailActive,
    setIsExportingActivity, setIsFirstTimeLogin, setIsFreePrice, setIsHeroDragging, setIsQuickPolicyDragging, setIsSubmittingReply,
    setIsSubmittingReport, setIsSubmittingTicket, setItemsPage, setLightboxIndex, setLoginError, setLoginFieldErrors,
    setLoginForm, setMasterCategoryContextTab, setMfaChallenge, setMfaSetupPending, setMfaStepUpAction, setMobileAccountSubTab,
    setMobileAulaaChannel, setMobileGatewayDisruption, setMobileGatewayPhase, setMobileSettingsTab, setMobileSubPageView, setNewClassInput,
    setNewTicketForm, setNotifSearchQuery, setPaymentMethod, setPaymentProofError, setPaymentProofNote, setPaymentProofPreview,
    setPendingNotifDelete, setPendingStoreCover, setPendingStoreLogo, setPortalTab, setPresetModalData, setProductTypeFilter, setProfileFieldErrors,
    setProfileForm, setProfileSubTab, setQuickPolicyDragY, setRegOTPCooldown, setRegOtpNextAction, setRegOtpNotice,
    setRegisterError, setRegisterForm, setRegisterLoading, setRegisterPlan, setRegisterStep, setRenameMasterModalData,
    setReportEmail, setReportFormError, setReportModalData, setReportNotes, setReportReason, setSearch,
    setSelectedFauna, setSelectedNotification, setSelectedTicket, setSettingsFieldErrors, setSettingsForm, setSettingsSlug,
    setShowAdminFilterSheet, setShowBackupConfirmPasswordText, setShowBackupCurrentPasswordText, setShowBackupPasswordSection, setShowBackupPasswordText, setShowCategorySheet,
    setShowCreateStoreModal, setShowCustomClassInput, setShowDiscardConfirmSheet, setShowExportSheet, setShowFilterSheet, setShowLightbox,
    setShowMarketplacesSubMenu, setShowMobilePortalMenu, setShowOfficialContactSheet, setShowPaymentSuccessModal, setShowProductTypeSelector, setShowPurchaseOptions, setShareSheetTarget, shareSheetTarget,
    setShowRegOTPModal, setShowRekberExplainerModal, setShowSlugConfirmModal, setShowSortSheet, setShowStoreSwitcherModal, setSimulatedOrderToast,
    setSlugStatus, setSortBy, setStoreSlug, setTicketFieldErrors, setTicketFilter, setTicketNewAttachments,
    setTicketPage, setTicketReplyAttachments, setTicketReplyText, setTicketSearch, setTickets, setToast,
    setToken, setUserStores, setVerificationToken, setView, settings, settingsFieldErrors,
    settingsForm, settingsLoading, settingsSlug, settingsSuccess, sheetDragY, showAdminFilterSheet,
    showBackupConfirmPasswordText, showBackupCurrentPasswordText, showBackupPasswordSection, showBackupPasswordText, showCategorySheet, showCreateStoreModal,
    showCustomClassInput, showCustomConservationStatusInput, showCustomShippingCoverageInput, showDiscardConfirmSheet, showExportSheet, showFilterSheet,
    showLightbox, showMarketplacesSubMenu, showMobileCancelModal, showMobilePortalMenu, showOfficialContactSheet, showPaymentSuccessModal,
    showPurchaseOptions, showQuickPolicyModal, showRegOTPModal, showRekberExplainerModal, showSlugConfirmModal, showSortSheet, showStoreSwitcherModal,
    showToast, simulatedOrderToast, slugCheckMessage, slugCheckStatus, slugChecking, slugStatus,
    sortBy, storeChooserComplianceAlert, storeQuota, storeSlug, storeWAContacts, storefrontWA,
    subscriptionPlans, supportAttachmentSrc, supportCreateIdemRef, supportReplyIdemRef, suspendedAppealInfo, switchingStoreSlug,
    syncMasterOptionsFromStore, themeMode, isDarkAdmin, merchantAdminDataTheme, toggleTheme, ticketFieldErrors, ticketFilter, ticketMetrics, ticketNewAttachments,
    ticketPage, ticketReplyAttachments, ticketReplyText, ticketSearch, ticketTotalItems, ticketTotalPages,
    tickets, toast, token, totalAdminPages, totalCatalogItemsCount, totalNotificationsCount,
    trackAnalytics, typeDraftsRef, unreadCount, unreadTicketsCount, uploadProgressText, uploadingIndex,
    userStores, validateStep1, validateStep2, verificationToken,
  };

  const isMobilePreviewRoute = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
  const targetMobilePreviewSlug = (storeSlug || getStoreSlug() || '').trim().toLowerCase();

  // Only a response for the current route and session can unlock the preview.
  const previewStoreId = (settings as any)?.id;
  const previewScope = React.useMemo(
    () => ({ isMobilePreviewRoute, targetMobilePreviewSlug, isAppInitializing, token, adminUser, userStores, storeId: previewStoreId }),
    [isMobilePreviewRoute, targetMobilePreviewSlug, isAppInitializing, token, adminUser, userStores, previewStoreId],
  );
  const [approvedPreview, setApprovedPreview] = useState<typeof previewScope | null>(null);
  const previewAllowed = approvedPreview === previewScope;

  useEffect(() => {
    if (!isMobilePreviewRoute || !targetMobilePreviewSlug || isReservedStoreSlug(targetMobilePreviewSlug)) {
      return;
    }
    if (isAppInitializing) return;

    // A denied preview can leave a pending 403 in the current shell.
    // Load the login route with a clean store profile and preserve the return path.
    const openPreviewLogin = () => {
      const nextSafe = sanitizeInternalNextPath(window.location.pathname + window.location.search) || buildPreviewStorePath(targetMobilePreviewSlug);
      try {
        sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: nextSafe }));
      } catch {}
      window.location.replace(appendViewParam(`/${targetMobilePreviewSlug}/login?next=${encodeURIComponent(nextSafe)}`));
    };
    if (!token) {
      openPreviewLogin();
      return;
    }

    if (adminUser && !verifyStoreOwnershipForSlug({
      slug: targetMobilePreviewSlug,
      token,
      adminUser,
      userStores,
      settingsStoreId: previewStoreId,
    })) {
      window.location.replace(`${buildPublicStorePath(targetMobilePreviewSlug)}${window.location.search}`);
      return;
    }

    let cancelled = false;
    void fetchStorePreviewProfile(targetMobilePreviewSlug).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setApprovedPreview(previewScope);
      } else if (res.status === 401) {
        openPreviewLogin();
      } else if (res.status === 403 || res.status === 404) {
        setApprovedPreview(null);
        window.location.replace(`${buildPublicStorePath(targetMobilePreviewSlug)}${window.location.search}`);
      } else {
        setApprovedPreview(verifyStoreOwnershipForSlug({ slug: targetMobilePreviewSlug, token, adminUser, userStores, settingsStoreId: previewStoreId }) ? previewScope : null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [previewScope, isMobilePreviewRoute, targetMobilePreviewSlug, isAppInitializing, token, adminUser, userStores, previewStoreId]);

  if (isAppInitializing) {
    return <MobileSplashGate ctx={earlyAppViewCtx} />;
  }
  if (isMobilePreviewRoute && targetMobilePreviewSlug && !isReservedStoreSlug(targetMobilePreviewSlug) && !previewAllowed) {
    return <MobileSplashGate ctx={earlyAppViewCtx} />;
  }

  // Render Dedicated Platform Administration Console for Platform Admins (Mobile)
  const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const isPlatformAdminPath = !isCatalogChooserRoute(currentPath) && (currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/'));
  if (token && isPlatformAdmin(adminUser) && isPlatformAdminPath) {
    return (
      <div style={{ minHeight: '100vh', width: '100%', maxWidth: '100vw', padding: 0, margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", boxSizing: 'border-box', overflowX: 'clip' }}>
        <ErrorBoundary sectionName="Konsol Pengelola">
          <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
            <PlatformRolePortal
            token={token || ''}
            currentUser={adminUser}
            onLogout={handleStableLogout}
          />
          </React.Suspense>
        </ErrorBoundary>
        {externalUrlWarning && (
          <React.Suspense fallback={null}>
            <ExternalLinkWarningModal
              url={externalUrlWarning}
              onClose={() => setExternalUrlWarning(null)}
            />
          </React.Suspense>
        )}
      </div>
    );
  }

  // Dedicated Pre-flight check for /login when user has a valid active session token
  const isLoginRoute = portalTab === 'login' || currentPath === '/login' || currentPath.endsWith('/login');
  if (isLoginRoute) {
    const curToken = token || (getClientSessionMarker());
    if (curToken && !isTokenExpired(curToken) && adminUser) {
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
      <ErrorBoundary sectionName="Halaman Masuk Staf">
        <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
          <MobilePlatformLoginGate ctx={{ ...earlyAppViewCtx, currentPath }} />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  const isMobileStep1InlineOtpActive =
    portalTab === 'register' && registerStep === 1 && showRegOTPModal && regOtpNextAction === 'step2';

  const renderMobileRegOtpModal = () => (
    showRegOTPModal && !isMobileStep1InlineOtpActive ? (
      <React.Suspense fallback={null}>

    <SharedRegistrationOtpModal
      isOpen={showRegOTPModal && !isMobileStep1InlineOtpActive}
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
      <ErrorBoundary sectionName="Portal Catavor">
        <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
          <MobilePublicPortalShell ctx={{ ...earlyAppViewCtx, currentPath, renderMobileRegOtpModal, renderMobileForgotPasswordModal }} />
        </React.Suspense>
      </ErrorBoundary>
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
    isMobilePreviewRoute &&
    previewAllowed &&
    isStoreOwner &&
    !error &&
    activeTab !== 'admin' &&
    (view === 'tabs' || isDetailActive)
  );
  const effectiveMobileStoreOwner = Boolean(
    (activeTab === 'admin' || view === 'fauna-editor' || view === 'product-type-selector' || isPublicPreviewMode) &&
    isStoreOwner
  );

  const renderMobilePreviewBar = (options?: { isDetail?: boolean }) => {
    if (!isPublicPreviewMode) return null;
    const slug = storeSlug || getStoreSlug() || '';
    const publicHref = slug
      ? (isDetailActive && selectedFauna?.id ? `${buildPublicStorePath(slug)}?item=${selectedFauna.id}` : buildPublicStorePath(slug))
      : '/';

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: 'var(--primary-glow)',
            color: 'var(--primary-strong, var(--primary))',
            border: '1px solid var(--border-light)',
            flexShrink: 0
          }}>
            <Eye size={12} />
          </span>
          <span style={{
            fontSize: '0.73rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            {options?.isDetail ? 'Pratinjau' : 'Mode Pratinjau'}
          </span>
        </div>

        {/* Right: Buka Publik Asli + Kembali ke Admin */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
          {slug && (
            <a
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka Halaman Publik Asli"
              title="Buka halaman publik asli di tab baru"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '44px',
                minHeight: '44px',
                margin: '-10px 0',
                padding: '0 4px',
                textDecoration: 'none',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                  padding: '0.24rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--bg-card-hover)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-primary)',
                  fontSize: '0.67rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                <ExternalLink size={11} />
                <span>Publik</span>
              </span>
            </a>
          )}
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
              const targetSlug = storeSlug || getStoreSlug();
              if (targetSlug) window.history.pushState({}, '', appendViewParam(`/${targetSlug}/admin`));
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: '44px',
              minHeight: '44px',
              margin: '-10px -4px',
              padding: '0 4px',
              backgroundColor: 'transparent',
              border: 'none',
              cursor: 'pointer',
              flexShrink: 0,
            }}
            aria-label="Kembali ke Dashboard Admin"
            title="Kembali ke Dashboard Admin"
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.26rem 0.65rem',
                borderRadius: '999px',
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                fontSize: '0.68rem',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 8px var(--primary-glow)',
                transition: 'all 0.15s ease',
              }}
            >
              <LayoutDashboard size={11} />
              <span>Admin</span>
            </span>
          </button>
        </div>
      </aside>
    );
  };

  const appViewCtx: Record<string, any> = {
    ...earlyAppViewCtx,
    closeAllTransientOverlays,
    goToAbout,
    goToCatalog,
    isBottomNavVisible,
    isBottomNavScrollHidden: Boolean(activeTab !== 'admin' && isBottomNavScrollHidden),
    isPublicPreviewMode,
    isStoreOwner: effectiveMobileStoreOwner,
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

      {shareSheetTarget ? (
        <React.Suspense fallback={<MobileSplashGate ctx={earlyAppViewCtx} />}>
          <UnifiedShareModal
            isOpen={true}
            formFactor="mobile"
            onClose={() => setShareSheetTarget(null)}
            store={{
              storeSlug: storeSlug || '',
              storeTitle: settings?.store_title,
              storeLogoUrl: settings?.store_logo_url,
              storeCoverUrl: settings?.store_cover_url,
              storeCoverPosition: settings?.store_cover_position,
              storeSlogan: settings?.about_slogan || settings?.store_slogan,
              aboutDescription: settings?.about_description,
              storeTheme: settings?.store_theme,
              themeConfig: settings?.theme_config,
              plan: settings?.plan || storeQuota?.plan?.code,
              customDomain: (settings as any)?.custom_domain || storeQuota?.custom_domain,
              customDomainStatus: (settings as any)?.custom_domain_status || storeQuota?.custom_domain_status,
            }}
            target={shareSheetTarget}
            onToast={showToast}
          />
        </React.Suspense>
      ) : isDetailActive ? (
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
      ) : activeTab === 'admin' && Boolean(token) && Boolean(storeSlug) && bannedStores.some((bs) => String(bs.slug || '').toLowerCase() === String(storeSlug || '').toLowerCase()) ? (
        <MerchantBannedLockView
          store={bannedStores.find((bs) => String(bs.slug || '').toLowerCase() === String(storeSlug || '').toLowerCase())!}
          device="mobile"
          isDark={isDarkAdmin}
          hasOtherStores={userStores.length > 0}
          onBackToCatalogs={() => {
            setStoreSlug(null);
            window.history.pushState({ chooser: true }, '', appendViewParam('/catalogs'));
            setShowStoreSwitcherModal(true);
          }}
        />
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
        baseBottomPx={isBottomNavVisible && !isBottomNavScrollHidden ? 77 : 20}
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
          !actionMenuData &&
          !shareSheetTarget
        )}
      />
      <React.Suspense fallback={null}>
        <CookieConsentBanner
          settings={{ ...platformSettings, ...settings }}
          storeTitle={settings?.store_title}
          storePlan={settings?.plan}
          surfaceStyle={(settings as any)?.theme_config?.surface_style}
          isAdminView={activeTab === 'admin'}
          isPublicCatalog={view === 'tabs' && activeTab !== 'admin' && Boolean(storeSlug)}
          isPublicStorefront={activeTab !== 'admin' && Boolean(storeSlug)}
          itemCount={mobileAdItemCount}
          isSuspended={isStoreSuspended}
          dormancyStatus={settings?.dormancy_status}
          isBlacklisted={Boolean(settings?.is_blacklisted)}
        />
      </React.Suspense>
    </>
  )
}

export default App;