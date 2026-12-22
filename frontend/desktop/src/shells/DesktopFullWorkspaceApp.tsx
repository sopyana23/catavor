import { createPortal } from 'react-dom';
import { MerchantPageBoundary } from '../../../shared/navigation/MerchantPageBoundary';
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'

import { Download, ExternalLink } from 'lucide-react';
import '../styles/publicStorefront.css';
import '../styles/storefrontAbout.css';
import '../styles/publicLanding.css';
import '../../../shared/theme/storefrontAboutLayouts.css';
import '../App.css'
const SharedForgotPasswordModal = React.lazy(() => import('../../../shared/auth/SharedForgotPasswordModal').then(m => ({ default: m.SharedForgotPasswordModal })))
import { resolveForgotPasswordEntryRoute } from '../../../shared/auth/forgotPassword'
import { SharedBackToTopButton } from '../../../shared/navigation/SharedBackToTopButton'
import { pushCategoryResults } from '../../../shared/storefront/catalogFilterUrl'
import { scrollPageToTop, useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop'
import { extractReusableStoreWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp'
import { focusFieldByKey, validateRegistrationStep2Fields } from '../../../shared/validation/commonFormValidation'

import { hasRegistrationCheckoutDraft } from '../../../shared/navigation/portalTabRoute';

const ResponsiveImageLightbox = React.lazy(() => import('../../../shared/media/ResponsiveImageLightbox').then(m => ({ default: m.ResponsiveImageLightbox })))
import { buildPreviewStorePath, buildPublicStorePath, buildStorefrontNavigationPath, getCustomDomainMeta, isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { canManageDetailItem, sanitizeInternalNextPath, verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership';
import { fetchStorePreviewProfile } from '../../../shared/store/storeProfileFetcher';
import {
  usePlatformBranding,
  fetchPublicPlatformSettings,
  resolveBrandingAssetSrc,
  seedPlatformBrandingCache,
  syncDocumentBranding
} from '../../../shared/branding/platformBranding'
import { useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme'
import { readServerInjectedStoreLogo, readServerInjectedStoreTheme, readServerInjectedStoreTitle } from '../../../shared/theme/loadingGateTheme'
import type { StagedImageSelection } from '../../../shared/upload/deferredImageUpload';
const SubscriptionModal = React.lazy(() => import('../components/SubscriptionModal').then(m => ({ default: m.SubscriptionModal })))

const UnifiedShareModal = React.lazy(() => import('../../../shared/share/UnifiedShareModal').then(m => ({ default: m.UnifiedShareModal })))
import type { UserStoreSummary, ItemCategoryType, Fauna, ShopSettings } from '../constants/catalogCoreDefaults';
import { MerchantBannedLockView, type BannedStoreSummary } from '../../../shared/compliance/MerchantComplianceComponents';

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

const StoreChooserModal = lazyWithRetry(() => import('../components/StoreChooserModal').then(m => ({ default: m.StoreChooserModal })))
const MFAChallengeView = lazyWithRetry(() => import('../components/MFAChallengeView').then(m => ({ default: m.MFAChallengeView })))
const MFAOnboardingModal = lazyWithRetry(() => import('../components/MFAOnboardingModal').then(m => ({ default: m.MFAOnboardingModal })))

const PlatformRolePortal = lazyWithRetry(() => import('../components/PlatformRolePortal').then(m => ({ default: m.PlatformRolePortal })))
const DocumentPreviewModal = lazyWithRetry(() => import('../components/DocumentPreviewModal').then(m => ({ default: m.DocumentPreviewModal })))

const DesktopProductCrudModal = lazyWithRetry(() => import('../views/DesktopProductCrudModal').then(m => ({ default: m.DesktopProductCrudModal })))

import { DesktopCreateStoreModal } from '../views/DesktopCreateStoreModal';
const DesktopPlatformLoginGate = lazyWithRetry(() => import('../views/DesktopPlatformLoginGate').then(m => ({ default: m.DesktopPlatformLoginGate })))
const DesktopPublicPortalShell = lazyWithRetry(() => import('../views/DesktopPublicPortalShell').then(m => ({ default: m.DesktopPublicPortalShell })))
const DesktopProductDetailView = lazyWithRetry(() => import('../views/DesktopProductDetailView').then(m => ({ default: m.DesktopProductDetailView })))
const DesktopStorefrontQuickFilterBar = lazyWithRetry(() => import('../views/DesktopStorefrontQuickFilterBar').then(m => ({ default: m.DesktopStorefrontQuickFilterBar })))
const DesktopStorefrontCatalogView = lazyWithRetry(() => import('../views/DesktopStorefrontCatalogView').then(m => ({ default: m.DesktopStorefrontCatalogView })))
const DesktopMerchantAdminView = lazyWithRetry(() => import('../views/DesktopMerchantAdminView').then(m => ({ default: m.DesktopMerchantAdminView })))
const DesktopAdminConfirmModals = lazyWithRetry(() => import('../views/DesktopAdminConfirmModals').then(m => ({ default: m.DesktopAdminConfirmModals })))
const DesktopPublicOverlayModals = lazyWithRetry(() => import('../views/DesktopPublicOverlayModals').then(m => ({ default: m.DesktopPublicOverlayModals })))
import { isPlatformAdmin } from '../utils/rbac';
import { initGoogleAnalytics, trackPageView } from '../utils/googleAnalytics'
const CookieConsentBanner = React.lazy(() => import('../../../shared/monetization/CookieConsentBanner').then(m => ({ default: m.CookieConsentBanner })))

import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags'
const GatewayActivationSuccessModal = React.lazy(() => import('../../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayActivationSuccessModal })))
const GatewayOrderTerminalModal = React.lazy(() => import('../../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayOrderTerminalModal })))
import { SwipeableToast } from '../components/SwipeableToast'
const ExternalLinkWarningModal = React.lazy(() => import('../components/FormattedText').then(m => ({ default: m.ExternalLinkWarningModal })));

import apiClient, { API_BASE } from '../utils/apiClient';
import { purgeDeletedCatalogClientState } from '../../../shared/store/catalogLifecycleSync';
import { isBillingOrdersLocation } from '../../../shared/subscription/planHelpers';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import { smartBack, useModalBackHandler } from '../utils/navigation'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry'
import type { PolicyKey } from '../components/PlatformPoliciesView'
const PlatformPoliciesView = React.lazy(() => import('../components/PlatformPoliciesView').then(m => ({ default: m.PlatformPoliciesView })))

import { clearStoredRegistrationToken, getStoredRegistrationToken, setStoredRegistrationToken } from '../../../shared/auth/registrationOtp';
const SharedRegistrationOtpModal = React.lazy(() => import('../../../shared/auth/SharedRegistrationOtpModal').then(m => ({ default: m.SharedRegistrationOtpModal })))

const SharedNotificationDeleteDialog = React.lazy(() => import('../../../shared/broadcast/SharedNotificationDeleteDialog').then(m => ({ default: m.SharedNotificationDeleteDialog })))
import { appendViewParam, resolveAuthenticatedRedirect, clearRegistrationDrafts } from '../utils/authSync';
import {
  clearGoogleRegistrationOnServer,
  clearStorelessGoogleLocalSession,
  createEmptyRegistrationForm,
  hasGoogleRegistrationState,
  readSafeRegistrationDraft,
  resolveMatchingLocalGoogleId,
} from '../../../shared/auth/ephemeralRegistrationCredentials';
import { COOKIE_SESSION_MARKER, getClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';

import { isCatalogChooserRoute, isReservedStoreSlug, resolveActiveStoreSlug, getFastStoreLogo, getCatalogItemUnit, isTokenExpired } from '../utils/appRouteHelpers';
import { DesktopLoadingGate } from '../components/DesktopLoadingGate';
import { DesktopStorefrontHeader, DesktopStoreOwnerPreviewBar } from '../components/DesktopStorefrontHeader';
import { DesktopNotFoundCard } from '../components/DesktopNotFoundCard';

import { useMerchantNotifications, useMerchantNotificationDetail } from '../hooks/useMerchantNotifications';
import { useStorefrontCatalog } from '../hooks/useStorefrontCatalog';
import { useSupportTickets } from '../hooks/useSupportTickets';
import { useCatalogCrudState, useCatalogCrudActions } from '../hooks/useCatalogCrud';
import { useDesktopRouteSync } from '../hooks/useDesktopRouteSync';
import { useAuthSession } from '../hooks/useAuthSession';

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
          form: { name: '', email: '', password: '', store_name: '', store_slug: '', whatsapp_number: '' }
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
        pathTab = 'login';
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
        ? { ...createEmptyRegistrationForm(), ...savedFormDraft }
        : createEmptyRegistrationForm();

      const isPolicyReturningToRegister =
        ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(pathTab) &&
        sessionStorage.getItem('catavor_policy_return_tab') === 'register';
      const isActiveRegisterFlow = pathTab === 'register' || pathTab === 'checkout' || isPolicyReturningToRegister;
      const shouldPurgeGoogleOnBoot =
        hasGoogleRegistrationState(finalForm) &&
        (!isActiveRegisterFlow || (pathTab === 'register' && pathStep === 1));

      if (shouldPurgeGoogleOnBoot) {
        clearRegistrationDrafts();
        clearStoredRegistrationToken();
        clearStorelessGoogleLocalSession();
        clearGoogleRegistrationOnServer(API_BASE);
        finalForm = createEmptyRegistrationForm();
      } else if (isActiveRegisterFlow && !finalForm.google_id) {
        const matchedGid = resolveMatchingLocalGoogleId(finalForm);
        if (matchedGid) {
          finalForm.google_id = matchedGid;
        }
      }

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
        form: { name: '', email: '', password: '', store_name: '', store_slug: '', whatsapp_number: '' }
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
  const [paymentMethod] = useState<'bank' | 'qris'>('bank');
  const [paymentProofPreview, setPaymentProofPreview] = useState<string | null>(null);
  const [, setShowPaymentSuccessModal] = useState<boolean>(false);
  const [externalUrlWarning, setExternalUrlWarning] = useState<string | null>(null);

  const handleSafeExternalRedirect = (rawUrl?: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!rawUrl) return;
    void import('../utils/urlSecurity').then(({ checkUrlSecurity }) => {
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

    const desktopFetchMyQuotaRef = useRef<((force?: boolean, overrideSlug?: string) => void) | null>(null);

  const desktopApplyQuotaSnapshotRef = useRef<((quotaData: any) => void) | null>(null);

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
    } catch {}
    return {
      whatsapp_number: '',
      store_slogan: 'Memudahkan pelanggan menjelajahi produk dan informasi bisnis. & Pengiriman Seluruh Indonesia',
      promo_banner: '',
      store_title: 'Catavor',
      store_logo_url: '',
      store_cover_url: '',
      store_cover_position: 'center',
      store_theme: ssrTheme || 'navy',
      default_is_comments_enabled: '1',
      default_require_comment_approval: '0',
      default_require_comment_email: '0',
      default_verify_comment_email_domain: '0'
    };
  })

  const [token, setToken] = useState<string | null>(() => getClientSessionMarker())

  const [pendingStoreLogo, setPendingStoreLogo] = useState<StagedImageSelection | null>(null)
  const [pendingStoreCover, setPendingStoreCover] = useState<StagedImageSelection | null>(null)

  const fwdRef = useRef<any>({});

const {
    activityCategory,
    activityHasMore,
    activityLimit,
    activityLoading,
    activityLogs,
    activityPage,
    activitySearch,
    activitySearchInput,
    activitySearchTimerRef,
    activitySelectedLog,
    activityTotal,
    copiedActivityDiff,
    desktopActiveTicketRef,
    desktopCheckTokenValidityRef,
    desktopFetchSupportTicketsRef,
    desktopFetchTicketDetailsRef,
    desktopFetchTicketsPingRef,
    desktopFetchingNotifIdRef,
    desktopIsFetchingTicketDetailsRef,
    desktopIsFetchingTicketsRef,
    desktopLastLoadedSlugRef,
    desktopLastLoadedTimeRef,
    desktopLastQuotaFetchTimeRef,
    desktopLastTicketsFetchTimeRef,
    desktopLastTokenCheckTimeRef,
    desktopVerifiedTokenRef,
    extendingActivity,
    fetchActivityLogs,
    fetchNotificationsFromBackend,
    handleClearReadNotifications,
    handleExtendStoreActivity,
    handleMarkAllAsRead,
    handleMarkAsRead,
    handleNotifFilterChange,
    handleTrackNotifClick,
    isExportingActivity,
    loadMoreNotifications,
    notifCategoryFilter,
    notifDebouncedSearch,
    notifFilter,
    notifHasMore,
    notifInitialLoading,
    notifLoadingMore,
    notifPage,
    notifSearchQuery,
    notifSecurityCountState,
    notifSentinelRef,
    notifSupportCountState,
    notifBillingCountState,
    notifSystemCountState,
    notifTotal,
    notifUnreadCount,
    notifications,
    pendingNotifDelete,
    popoverNotifications,
    portalTabRef,
    selectedNotificationDetail,
    setActivityCategory,
    setActivityLimit,
    setActivityPage,
    setActivitySearch,
    setActivitySearchInput,
    setActivitySelectedLog,
    setCopiedActivityDiff,
    setIsExportingActivity,
    setNotifCategoryFilter,
    setNotifFilter,
    setNotifPage,
    setNotifSearchQuery,
    setNotifTotal,
    setNotifUnreadCount,
    setNotifications,
    setPendingNotifDelete,
    setPopoverNotifications,
    setSelectedNotificationDetail,
    setSseAuthEpoch,
    sseAuthInitRef,
    storeSlugRef,
  } = useMerchantNotifications({
    desktopApplyQuotaSnapshotRef,
    desktopFetchMyQuotaRef,
    getStoreSlug,
    platformSettings,
    portalTab,
    setSettings,
    setStoreSlug,
    settings,
    storeSlug,
  }, fwdRef);

  const [showQRModal, setShowQRModal] = useState<boolean>(false);
  const [shareItemTarget, setShareItemTarget] = useState<any | null>(null);
  // Landing Page Interactive States
  const [landingCategory] = useState<ItemCategoryType>('physical');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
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

  
  const platformBranding = usePlatformBranding({
    syncHead: !storeSlug,
    isStorefront: Boolean(storeSlug),
    preloadUsage: !storeSlug ? 'landing_desktop' : 'none',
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
          syncDocumentBranding(settingsData, { isStorefront: false, preloadUsage: 'landing_desktop' });
        }
        if (settingsData.ga_measurement_id) {
          const isGaEnabled = settingsData.ga_enabled === '1' || settingsData.ga_enabled === 'true';
          initGoogleAnalytics(settingsData.ga_measurement_id, isGaEnabled);
          trackPageView(window.location.pathname + window.location.search);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch platform settings for GA4 / AdSense:', err);
    }
  };

  const policiesFetchedRef = useRef(false);
  const fetchPlatformSettingsRef = useRef(fetchPlatformSettings);
  useLayoutEffect(() => {
    fetchPlatformSettingsRef.current = fetchPlatformSettings;
  });

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchPlatformSettingsRef.current(false);
    });

    let lastFocusSettingsSync = 0;
    const handleSyncPlatformSettings = () => {
      fetchPlatformSettingsRef.current(true);
    };
    const handleFocusSyncPlatformSettings = () => {
      const now = Date.now();
      if (now - lastFocusSettingsSync < 60000) return;
      lastFocusSettingsSync = now;
      fetchPlatformSettingsRef.current(true);
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'catavor_platform_settings_updated') {
        fetchPlatformSettingsRef.current(true);
      }
    };
    window.addEventListener('focus', handleFocusSyncPlatformSettings);
    window.addEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
    window.addEventListener('catavor_settings_updated', handleSyncPlatformSettings);
    window.addEventListener('storage', handleStorage);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocusSyncPlatformSettings);
      window.removeEventListener('catavor_platform_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('catavor_settings_updated', handleSyncPlatformSettings);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Guarantee auto-scroll to top on page/tab navigation (Desktop)
  useEffect(() => {
    return scrollPageToTop({ respectHash: portalTab === 'home' && !storeSlug });
  }, [portalTab, storeSlug, registerStep]);

  // Merchant Admin Light/Dark Mode (Default: 'light' = Platform Blue-White; strictly decoupled from Public Storefront theme)
  const {
    themeMode,
    adminDataTheme: merchantAdminDataTheme,
    toggleThemeMode: toggleTheme,
  } = useMerchantAdminTheme(false);
  
  // Registration form state
  const [registerForm, setRegisterForm] = useState(initialRegState.form);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Reset top alert error & field errors when switching steps or tabs
  const [prevRegErrorResetKey, setPrevRegErrorResetKey] = useState({ registerStep, portalTab });
  if (prevRegErrorResetKey.registerStep !== registerStep || prevRegErrorResetKey.portalTab !== portalTab) {
    setPrevRegErrorResetKey({ registerStep, portalTab });
    setRegisterError(null);
    setFieldErrors({});
  }

  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string, type: 'free' | 'discount', discount: number, label: string } | null>(null);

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
      focusFieldByKey(`register_${validation.firstErrorKey}`, document);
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
    setVerificationToken('');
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
    isOpen: showRegOTPModal && !(portalTab === 'register' && registerStep === 1 && regOtpNextAction === 'step2'),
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

  useModalBackHandler({
    isOpen: Boolean(shareItemTarget),
    onClose: () => setShareItemTarget(null),
    modalId: 'desktop-share-item-modal'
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
          <React.Suspense
            fallback={
              <DesktopLoadingGate
                storeSlug={null}
                settings={{}}
                settingsForm={{}}
                platformBranding={platformBranding}
                dynamicPlatformLightLogo={dynamicPlatformLightLogo}
                getStoreSlug={getStoreSlug}
                isMerchantAdmin={false}
              />
            }
          >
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

  const [faunas, setFaunas] = useState<Fauna[]>([])
  const [isAppInitializing, setIsAppInitializing] = useState<boolean>(true)
  const [, setIsFilterHidden] = useState<boolean>(false)
  const lastFilterScrollYRef = useRef<number>(0)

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
    } catch {}
    return null;
  });

  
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
  const [, setPreviousPortalTab] = useState<'login' | 'register' | 'home' | 'terms' | 'privacy' | 'acceptable_use' | 'checkout'>('home')
  const [agreeTermsError, setAgreeTermsError] = useState<boolean>(false)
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

  useEffect(() => {
    if (!policiesFetchedRef.current && (!storeSlug || Boolean(activePolicyModal) || view === 'admin')) {
      policiesFetchedRef.current = true;
      fetchPolicies();
    }
  }, [storeSlug, activePolicyModal, view]);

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
        ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(rawTabParam) ||
        isBillingOrdersLocation(window.location)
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
    } catch {}
    return true;
  });

  const {
    desktopSuspendedView,
    filteredNotifications,
    handleClearSelectedNotification,
    handleDismissNotification,
    handleSelectAdminTab,
    isStoreSuspended,
    isSuspendedAccount,
    notifBillingCount,
    notifSecurityCount,
    notifSupportCount,
    notifSystemCount,
    readCount,
    setDesktopSuspendedView,
    totalNotificationsCount,
    unreadCount,
  } = useMerchantNotificationDetail({
    adminTab,
    desktopFetchingNotifIdRef,
    fetchNotificationsFromBackend,
    getStoreSlug,
    notifCategoryFilter,
    notifDebouncedSearch,
    notifFilter,
    notifSearchQuery,
    notifSecurityCountState,
    notifSupportCountState,
    notifBillingCountState,
    notifSystemCountState,
    notifTotal,
    notifUnreadCount,
    notifications,
    popoverNotifications,
    selectedNotificationDetail,
    setAdminTab,
    setNotifCategoryFilter,
    setNotifFilter,
    setNotifPage,
    setNotifTotal,
    setNotifUnreadCount,
    setNotifications,
    setPopoverNotifications,
    setSelectedNotificationDetail,
    settings,
    showToast,
    storeSlug,
    userStores,
    view,
  }, fwdRef);

  // Search & Filters (Multi-Type Hybrid Catalog Support)
  const {
    actionMenuData,
    activeDetailItemIdRef,
    activeDetailRequestIdRef,
    activeEditHydrateIdRef,
    adminActiveFilter,
    adminCategoryCounts,
    adminClassFilter,
    adminPage,
    adminPerPage,
    adminProductTypeFilter,
    adminSearch,
    adminSortBy,
    adminUser,
    adminUserRef,
    analyticsData,
    analyticsLoading,
    analyticsPeriod,
    availableAdminCategories,
    availableCategories,
    availableProductTypes,
    availableSubTypes,
    catalogMetrics,
    categoryCounts,
    checkCreateStoreSlug,
    classFilter,
    createStoreError,
    createStoreForm,
    createStoreLoading,
    createStoreSlugChecking,
    createStoreSlugStatus,
    debouncedSearch,
    desktopAdItemCount,
    desktopCatalogMetricsLastFetchRef,
    desktopIdentity,
    desktopInlineSearchInputRef,
    desktopStickySearchInputRef,
    desktopToolbarRef,
    detailActionDropdownRef,
    detailRecommendations,
    displayedAdminItems,
    displayedTotalItems,
    displayedTotalPages,
    dynamicFaqs,
    fetchAnalytics,
    fetchCatalogMetrics,
    fetchMyStores,
    fetchServerCatalog,
    filteredFaunas,
    gatewayActivationSuccess,
    gatewayOrderTerminal,
    getSubtypeLabel,
    habitatFilter,
    handleCloseDetail,
    handleCloseStoreChooserModal,
    handleCreateStoreSubmit,
    handleSwitchStore,
    initialProofOrder,
    initialProofUrl,
    initialSubscriptionOrders,
    isCatalogLoading,
    isDetailActive,
    isDetailActiveRef,
    isFetchingMore,
    isFirstTimeLogin,
    isHybridStore,
    isInitialLoadRef,
    isPasswordChanged,
    isPopStateRef,
    isServerFiltering,
    isStoreOwner,
    isSubmittingReport,
    isUserNavRef,
    openCardActionMenuId,
    openStoreChooserModal,
    productTypeCounts,
    productTypeFilter,
    reportEmail,
    reportFormError,
    reportModalData,
    reportNotes,
    reportReason,
    search,
    serverAdminItems,
    serverCatalogItems,
    serverPagination,
    setActionMenuData,
    setAdminActiveFilter,
    setAdminClassFilter,
    setAdminItemsRefreshKey,
    setAdminPage,
    setAdminPerPage,
    setAdminProductTypeFilter,
    setAdminSearch,
    setAdminSortBy,
    setAdminUser,
    setAnalyticsPeriod,
    setCatalogMetrics,
    setClassFilter,
    setCreateStoreForm,
    setDetailRecommendations,
    setDisplayLimit,
    setDynamicFaqs,
    setGatewayActivationSuccess,
    setGatewayOrderTerminal,
    setHabitatFilter,
    setInitialProofOrder,
    setInitialProofUrl,
    setInitialSubscriptionOrders,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setIsPasswordChanged,
    setIsSubmittingReport,
    setOpenCardActionMenuId,
    setProductTypeFilter,
    setPurchaseQty,
    setReportEmail,
    setReportFormError,
    setReportModalData,
    setReportNotes,
    setReportReason,
    setSearch,
    setServerAdminItems,
    setServerCatalogItems,
    setShowCreateStoreModal,
    setShowCrudModal,
    setShowDetailActionDropdown,
    setShowMarketplacesSubMenu,
    setShowPurchaseOptions,
    setShowRekberExplainerModal,
    setShowStoreDropdown,
    setShowStoreSwitcherModal,
    setShowSubscriptionModal,
    setSortBy,
    setStoreChooserComplianceAlert,
    setStoreQuota,
    setSubscriptionPlans,
    showCreateStoreModal,
    showCrudModal,
    showDetailActionDropdown,
    showMarketplacesSubMenu,
    showPurchaseOptions,
    showRekberExplainerModal,
    showStickyQuickSearch,
    showStoreDropdown,
    showStoreSwitcherModal,
    showSubscriptionModal,
    sortBy,
    storeChooserComplianceAlert,
    storeQuota,
    storeWAContacts,
    storefrontWA,
    subTypeCounts,
    subscriptionPlans,
    switchingStoreSlug,
    totalCatalogItemsCount,
    trackAnalytics,
  } = useStorefrontCatalog({
    activePublicTab,
    adminTab,
    desktopSuspendedView,
    error,
    faunas,
    getStoreSlug,
    isStoreSuspended,
    isSuspendedAccount,
    platformSettings,
    selectedFauna,
    setAdminTab,
    setDesktopSuspendedView,
    setPortalTab,
    setSelectedFauna,
    setSettings,
    setSseAuthEpoch,
    setStoreSlug,
    setToken,
    setUserStores,
    setBannedStores,
    setCanCreateStore,
    setView,
    settings,
    showToast,
    sseAuthInitRef,
    storeSlug,
    token,
    userStores,
    view,
  }, fwdRef);

  useModalBackHandler({
    isOpen: Boolean(token) && showStoreSwitcherModal && !showCreateStoreModal && !isFirstTimeLogin && !storeChooserComplianceAlert && Boolean(storeSlug),
    onClose: handleCloseStoreChooserModal,
    modalId: 'desktop-store-switcher-modal'
  });

  useModalBackHandler({
    isOpen: Boolean(token) && showCreateStoreModal,
    onClose: () => {
      if (!createStoreLoading) setShowCreateStoreModal(false);
    },
    modalId: 'desktop-create-store-modal',
    disabled: Boolean(createStoreLoading)
  });

  // Support Ticket System State (Desktop)
  const {
    attachmentLightbox,
    closeAttachmentLightbox,
    csatComment,
    csatHoverRating,
    csatRating,
    desktopTicketChatContainerRef,
    docPreview,
    extractTicketFromNotif,
    fetchSupportTickets,
    fetchTicketDetails,
    filteredTickets,
    handleDownloadAttachmentImage,
    handleDownloadDocument,
    handleNavigateToTicketFromNotif,
    handleOpenAppealTicket,
    handleOpenFixItem,
    handleStartOrOpenAppeal,
    handleSubmitCSAT,
    handleUploadSupportAttachment,
    isRealHumanAdminMessage,
    isStartingAppeal,
    isSubmittingCSAT,
    isSubmittingReply,
    isSubmittingTicket,
    isUploadingAttachment,
    loadingTickets,
    markTicketIdRead,
    merchantTicketTextareaRef,
    messagesEndRef,
    newTicketForm,
    openAttachmentLightbox,
    openDocumentPreview,
    playSupportChime,
    readTicketIds,
    selectedTicket,
    setAttachmentLightbox,
    setCsatComment,
    setCsatHoverRating,
    setCsatRating,
    setDocPreview,
    setIsSubmittingReply,
    setIsSubmittingTicket,
    setNewTicketForm,
    setSelectedTicket,
    setShowCreateTicketModal,
    setShowOfficialContactModal,
    setTicketFilter,
    setTicketJumpPage,
    setTicketLimit,
    setTicketNewAttachments,
    setTicketPage,
    setTicketReplyAttachments,
    setTicketReplyText,
    setTicketSearch,
    setTickets,
    showCreateTicketModal,
    showOfficialContactModal,
    supportAttachmentSrc,
    supportCreateIdemRef,
    supportReplyIdemRef,
    suspendedAppealInfo,
    ticketFilter,
    ticketJumpPage,
    ticketLimit,
    ticketMetrics,
    ticketNewAttachments,
    ticketPage,
    ticketReplyAttachments,
    ticketReplyText,
    ticketSearch,
    ticketTotalItems,
    ticketTotalPages,
    tickets,
    unreadTicketsCount,
  } = useSupportTickets({
    adminTab,
    adminUser,
    desktopActiveTicketRef,
    desktopFetchSupportTicketsRef,
    desktopFetchTicketDetailsRef,
    desktopFetchTicketsPingRef,
    desktopIsFetchingTicketDetailsRef,
    desktopIsFetchingTicketsRef,
    desktopLastTicketsFetchTimeRef,
    desktopSuspendedView,
    dynamicPlatformFavicon,
    faunas,
    getStoreSlug,
    handleClearSelectedNotification,
    isStoreOwner,
    isSuspendedAccount,
    setAdminTab,
    setDesktopSuspendedView,
    setIsDetailActive,
    setSelectedFauna,
    setView,
    settings,
    showToast,
    storeSlug,
    token,
    userStores,
    view,
  }, fwdRef);

  const {
    activeImageIndex,
    archiveConfirmModal,
    clearCrudFieldError,
    createStoreFieldErrors,
    crudError,
    crudFieldErrors,
    crudForm,
    crudImageFiles,
    crudImageFocus,
    crudImages,
    crudLoading,
    crudMode,
    customClass,
    customConservationStatus,
    customHabitat,
    customShippingCoverage,
    deleteMasterModalData,
    dismissAboutOnboarding,
    editId,
    editingModerationMeta,
    firstPasswordError,
    firstPasswordFieldErrors,
    firstPasswordForm,
    firstPasswordLoading,
    handleCloseModal,
    handleConfirmDiscardAndExit,
    handleDesktopConfirmSaveAndExit,
    handleOverlayClick,
    inlineStoreWaError,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isBatchUploading,
    isDeletingItem,
    isFreePrice,
    isModalShaking,
    itemToDelete,
    lastPaidPriceRef,
    lightboxIndex,
    loginError,
    loginFieldErrors,
    loginForm,
    loginLoading,
    masterCategories,
    masterCategoryContextTab,
    masterHabitats,
    masterShippingCoverages,
    masterStatuses,
    mfaChallenge,
    mfaSetupPending,
    mfaStepUpAction,
    newClassInput,
    profileError,
    profileFieldErrors,
    profileForm,
    profileLoading,
    profileSubTab,
    profileSuccess,
    renameMasterModalData,
    resetCrudState,
    setActiveImageIndex,
    setArchiveConfirmModal,
    setCreateStoreFieldErrors,
    setCrudError,
    setCrudFieldErrors,
    setCrudForm,
    setCrudImageFiles,
    setCrudImageFocus,
    setCrudImages,
    setCrudLoading,
    setCrudMode,
    setCustomClass,
    setCustomConservationStatus,
    setCustomHabitat,
    setCustomShippingCoverage,
    setDeleteMasterModalData,
    setEditId,
    setEditingModerationMeta,
    setFirstPasswordError,
    setFirstPasswordFieldErrors,
    setFirstPasswordForm,
    setFirstPasswordLoading,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setIsBatchUploading,
    setIsDeletingItem,
    setIsFreePrice,
    setItemToDelete,
    setLightboxIndex,
    setLoginError,
    setLoginFieldErrors,
    setLoginForm,
    setLoginLoading,
    setMasterCategories,
    setMasterCategoryContextTab,
    setMasterClasses,
    setMasterHabitats,
    setMasterShippingCoverages,
    setMasterStatuses,
    setMfaChallenge,
    setMfaSetupPending,
    setMfaStepUpAction,
    setNewClassInput,
    setProfileError,
    setProfileFieldErrors,
    setProfileForm,
    setProfileLoading,
    setProfileSubTab,
    setProfileSuccess,
    setRenameMasterModalData,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsLoading,
    setSettingsSlug,
    setSettingsSubTab,
    setSettingsSuccess,
    setShowCustomClassInput,
    setShowCustomConservationStatusInput,
    setShowCustomHabitatInput,
    setShowCustomShippingCoverageInput,
    setShowDiscardConfirmModal,
    setShowLightbox,
    setShowSlugConfirmModal,
    setTicketFieldErrors,
    setUploadProgressText,
    settingsFieldErrors,
    settingsForm,
    settingsLoading,
    settingsSlug,
    settingsSubTab,
    settingsSuccess,
    showAboutOnboarding,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomHabitatInput,
    showCustomShippingCoverageInput,
    showDiscardConfirmModal,
    showLightbox,
    showSlugConfirmModal,
    slugCheckMessage,
    slugCheckStatus,
    ticketFieldErrors,
    typeDraftsRef,
    uploadProgressText,
    uploadingIndex,
  } = useCatalogCrudState({
    activityCategory,
    activityLimit,
    activitySearch,
    adminTab,
    adminUser,
    attachmentLightbox,
    closeAttachmentLightbox,
    createStoreLoading,
    docPreview,
    externalUrlWarning,
    fetchActivityLogs,
    getStoreSlug,
    isDetailActive,
    isSuspendedAccount,
    selectedFauna,
    setDocPreview,
    setExternalUrlWarning,
    setShowCreateStoreModal,
    setShowCreateTicketModal,
    setShowCrudModal,
    setShowMarketplacesSubMenu,
    setShowOfficialContactModal,
    setShowPurchaseOptions,
    setShowQRModal,
    setShowRekberExplainerModal,
    settings,
    showCreateStoreModal,
    showCreateTicketModal,
    showCrudModal,
    showOfficialContactModal,
    showPurchaseOptions,
    showQRModal,
    showRekberExplainerModal,
    showToast,
    storeQuota,
    storeSlug,
    token,
    view,
  }, fwdRef);

  // Multi-Tenant Store Theme Syncing Engine (Strictly scoped to Unique Store Routes)
  useDesktopRouteSync({
    activeDetailItemIdRef,
    adminTab,
    adminUser,
    analyticsPeriod,
    merchantAdminThemeMode: themeMode,
    crudForm,
    editId,
    faunas,
    fetchActivityLogs,
    fetchAnalytics,
    fetchMyStores,
    fetchTicketDetails,
    getStoreSlug,
    handleCloseDetail,
    isDetailActiveRef,
    isPopStateRef,
    loading,
    resetCrudState,
    selectedFauna,
    selectedTicket,
    serverAdminItems,
    serverCatalogItems,
    setActivePublicTab,
    setAdminTab,
    setAdminUser,
    setCrudForm,
    setCrudMode,
    setEditId,
    setForgotEmail,
    setForgotOtpPrefill,
    setForgotPasswordStep,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setIsPasswordChanged,
    setMasterCategoryContextTab,
    setPortalTab,
    setProfileSubTab,
    setRegisterBillingCycle,
    setRegisterPlan,
    setRegisterStep,
    setSelectedFauna,
    setSelectedTicket,
    setSettingsSubTab,
    setShowCrudModal,
    setShowForgotPasswordModal,
    setShowQRModal,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreSlug,
    setToken,
    setView,
    settings,
    settingsForm,
    settingsSubTab,
    showCrudModal,
    showStoreSwitcherModal,
    showToast,
    storeSlug,
    token,
    userStores,
    view,
  }, fwdRef);

  // Dedicated Permanent Account Ban Force Logout Handler (Wipes all auth & redirects cleanly without redirect-loop)
  const {
    authFetch,
    checkAuthResponse,
    fetchMyQuota,
    finalizeLogin,
    formatRupiah,
    getAuthHeaders,
    goToCatalog,
    goToRegisterStep,
    handleBackToPlanSelect,
    handleCancelCheckout,
    handleFirstPasswordSubmit,
    handleGoogleSSO,
    handleLoginSubmit,
    handleLogout,
    handleMFAVerified,
    handleOpenPolicy,
    handlePolicyBack,
    handleProfileUpdate,
    handleRegisterSubmit,
    handleReportStore,
    handleResetProfileBackupPassword,
    handleSaveBackupPassword,
    handleSendProfileBackupOTP,
    handleSettingsSave,
    handleShareItem,
    handleShareStore,
    handleStableLogout,
    handleUnauthorized,
    loadData,
    syncMasterOptionsFromStore,
  } = useAuthSession({
    activeDetailItemIdRef,
    activePublicTab,
    adminTab,
    adminUser,
    adminUserRef,
    agreeTerms,
    appliedCoupon,
    backupPasswordForm,
    classFilter,
    crudForm,
    crudMode,
    desktopApplyQuotaSnapshotRef,
    desktopCheckTokenValidityRef,
    desktopFetchMyQuotaRef,
    desktopLastLoadedSlugRef,
    desktopLastLoadedTimeRef,
    desktopLastQuotaFetchTimeRef,
    desktopLastTokenCheckTimeRef,
    desktopSuspendedView,
    desktopVerifiedTokenRef,
    editId,
    error,
    faunas,
    fetchCatalogMetrics,
    fetchMyStores,
    fetchNotificationsFromBackend,
    fetchServerCatalog,
    fetchSupportTickets,
    firstPasswordForm,
    getStoreSlug,
    habitatFilter,
    isCatalogLoading,
    isDetailActive,
    isDetailActiveRef,
    isFetchingMore,
    isInitialLoadRef,
    isPopStateRef,
    isStoreOwner,
    isSuspendedAccount,
    isUserNavRef,
    lastFilterScrollYRef,
    loginForm,
    mfaChallenge,
    paymentMethod,
    paymentProofPreview,
    pendingStoreCover,
    pendingStoreLogo,
    platformSettings,
    portalTab,
    portalTabRef,
    productTypeFilter,
    profileForm,
    profileOtpCode,
    profileSubTab,
    registerBillingCycle,
    registerForm,
    registerPlan,
    registerStep,
    resetRegisterFormState,
    search,
    selectedFauna,
    selectedNotificationDetail,
    selectedTicket,
    serverAdminItems,
    serverCatalogItems,
    serverPagination,
    setActionMenuData,
    setActivePublicTab,
    setAdminItemsRefreshKey,
    setAdminTab,
    setAdminUser,
    setAgreeTermsError,
    setAppliedCoupon,
    setBackupPasswordError,
    setBackupPasswordForm,
    setBackupPasswordLoading,
    setBackupPasswordSuccess,
    setCatalogMetrics,
    setDisplayLimit,
    setDynamicFaqs,
    setError,
    setFaunas,
    setFirstPasswordError,
    setFirstPasswordFieldErrors,
    setFirstPasswordForm,
    setFirstPasswordLoading,
    setInitialProofOrder,
    setInitialProofUrl,
    setInitialSubscriptionOrders,
    setIsAppInitializing,
    setIsDetailActive,
    setIsFilterHidden,
    setIsFirstTimeLogin,
    setIsPasswordChanged,
    setLoading,
    setLoginError,
    setLoginFieldErrors,
    setLoginForm,
    setLoginLoading,
    setMasterCategories,
    setMasterClasses,
    setMasterHabitats,
    setMasterShippingCoverages,
    setMasterStatuses,
    setMfaChallenge,
    setMfaSetupPending,
    setMfaStepUpAction,
    setPaymentProofPreview,
    setPendingStoreCover,
    setPendingStoreLogo,
    setPortalTab,
    setPreviousPortalTab,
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
    setRegisterStep,
    setReportEmail,
    setReportModalData,
    setReportNotes,
    setReportReason,
    setSelectedFauna,
    setSelectedNotificationDetail,
    setSelectedTicket,
    setSettings,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsLoading,
    setSettingsSubTab,
    setSettingsSuccess,
    setShowBackupConfirmPasswordText,
    setShowBackupCurrentPasswordText,
    setShowBackupPasswordText,
    setShowCreateStoreModal,
    setShowLightbox,
    setShowPaymentSuccessModal,
    setShowPurchaseOptions,
    setShowQRModal,
    setShareItemTarget,
    setShowRegOTPModal,
    setShowSlugConfirmModal,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreQuota,
    setStoreSlug,
    setSubscriptionPlans,
    setToken,
    setUserStores,
    setBannedStores,
    setCanCreateStore,
    setVerificationToken,
    setView,
    settings,
    settingsForm,
    settingsSlug,
    settingsSubTab,
    showCrudModal,
    showQRModal,
    showStoreSwitcherModal,
    showToast,
    slugCheckMessage,
    slugCheckStatus,
    sortBy,
    storeSlug,
    storeSlugRef,
    token,
    userStores,
    verificationToken,
    view,
  }, fwdRef);

  const {
    BROKEN_IMG_FALLBACK,
    coverUploading,
    fetchDetails,
    getCategoryOptionsForType,
    getRecommendations,
    handleAddMasterOption,
    handleBatchImageUpload,
    handleCoverUpload,
    handleDeleteMasterOption,
    handleExecuteProductDelete,
    handleExportCatalog,
    handleFaunaSubmit,
    handleImageUpload,
    handleLogoUpload,
    handleRenameMasterOption,
    handleThemeSelect,
    handleToggleActiveStatus,
    logoUploading,
    normalizeUploadedUrl,
    openArchiveConfirmModal,
    openCreateModal,
    openEditModal,
    parseRupiahInput,
  } = useCatalogCrudActions({
    activeDetailItemIdRef,
    activeDetailRequestIdRef,
    activeEditHydrateIdRef,
    adminTab,
    catalogMetrics,
    checkAuthResponse,
    crudForm,
    crudImageFiles,
    crudImageFocus,
    crudImages,
    crudMode,
    customClass,
    customConservationStatus,
    customHabitat,
    desktopCatalogMetricsLastFetchRef,
    detailActionDropdownRef,
    detailRecommendations,
    editId,
    faunas,
    fetchMyQuota,
    getAuthHeaders,
    getStoreSlug,
    handleCloseDetail,
    handleUnauthorized,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isDetailActive,
    isFreePrice,
    isStoreOwner,
    itemToDelete,
    lastPaidPriceRef,
    loadData,
    masterCategories,
    masterCategoryContextTab,
    masterHabitats,
    masterShippingCoverages,
    masterStatuses,
    openCardActionMenuId,
    pendingStoreCover,
    pendingStoreLogo,
    platformSettings,
    resetCrudState,
    selectedFauna,
    serverAdminItems,
    serverCatalogItems,
    setActiveImageIndex,
    setAdminItemsRefreshKey,
    setAdminTab,
    setArchiveConfirmModal,
    setCrudError,
    setCrudFieldErrors,
    setCrudForm,
    setCrudImageFiles,
    setCrudImageFocus,
    setCrudImages,
    setCrudLoading,
    setCrudMode,
    setCustomClass,
    setCustomConservationStatus,
    setCustomHabitat,
    setCustomShippingCoverage,
    setDeleteMasterModalData,
    setDetailRecommendations,
    setEditId,
    setEditingModerationMeta,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setIsBatchUploading,
    setIsDeletingItem,
    setIsDetailActive,
    setIsFreePrice,
    setItemToDelete,
    setOpenCardActionMenuId,
    setPendingStoreCover,
    setPendingStoreLogo,
    setRenameMasterModalData,
    setSelectedFauna,
    setSettings,
    setSettingsForm,
    setShowCrudModal,
    setShowCustomClassInput,
    setShowCustomConservationStatusInput,
    setShowCustomHabitatInput,
    setShowCustomShippingCoverageInput,
    setShowDetailActionDropdown,
    setUploadProgressText,
    setView,
    settings,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomHabitatInput,
    showDetailActionDropdown,
    showToast,
    storeQuota,
    storeSlug,
    storefrontWA,
    syncMasterOptionsFromStore,
    token,
    typeDraftsRef,
    view,
  }, fwdRef);
  const fwdSnapshot = {
    authFetch,
    desktopFetchMyQuotaRef,
    desktopLastLoadedSlugRef,
    fetchDetails,
    fetchMyQuota,
    fetchMyStores,
    getAuthHeaders,
    goToRegisterStep,
    handleFaunaSubmit,
    handleUnauthorized,
    loadData,
    openEditModal,
    registerForm,
    resetRegisterFormState,
    playSupportChime,
    setActiveImageIndex,
    setActivePolicyModal,
    setAdminTab,
    setArchiveConfirmModal,
    setCreateStoreFieldErrors,
    setDesktopSuspendedView,
    setEditId,
    setError,
    setFaunas,
    setGatewayActivationSuccess,
    setGatewayOrderTerminal,
    setIsDetailActive,
    setRenameMasterModalData,
    setReportModalData,
    setSelectedFauna,
    setServerAdminItems,
    setServerCatalogItems,
    setSettingsForm,
    setShowCreateStoreModal,
    setShowCrudModal,
    setShowDiscardConfirmModal,
    setShowQRModal,
    setShowQuickPolicyModal,
    setShowRekberExplainerModal,
    setShowStoreDropdown,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreQuota,
    setUserStores,
    showToast,
  };
  useLayoutEffect(() => {
    fwdRef.current = fwdSnapshot;
  });

  // Guarantee every view/tab/detail/subtab transition starts cleanly at top (0, 0)
  useScrollToTopOnNavigation(
    [
      view,
      adminTab,
      settingsSubTab,
      profileSubTab,
      activePublicTab,
      desktopSuspendedView,
      selectedNotificationDetail?.id,
      selectedTicket?.id,
    ],
    { skipInitial: true },
  );
  useScrollToTopOnNavigation([isDetailActive, selectedFauna?.id], {
    enabled: isDetailActive,
    skipInitial: false,
    respectHashOnInitial: false,
  });

  const catalogDeletedDepsRef = useRef({
    setServerCatalogItems,
    desktopLastLoadedSlugRef,
    setServerAdminItems,
    setStoreChooserComplianceAlert,
    setAdminUser,
    setShowStoreSwitcherModal,
    setShowStoreDropdown,
    setIsDetailActive,
    setIsFirstTimeLogin,
  });
  useLayoutEffect(() => {
    catalogDeletedDepsRef.current = {
      setServerCatalogItems,
      desktopLastLoadedSlugRef,
      setServerAdminItems,
      setStoreChooserComplianceAlert,
      setAdminUser,
      setShowStoreSwitcherModal,
      setShowStoreDropdown,
      setIsDetailActive,
      setIsFirstTimeLogin,
    };
  });

  const handleCatalogDeleted = useCallback((deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => {
    const {
      setServerCatalogItems: latestSetServerCatalogItems,
      desktopLastLoadedSlugRef: latestLastLoadedSlugRef,
      setServerAdminItems: latestSetServerAdminItems,
      setStoreChooserComplianceAlert: latestSetStoreChooserComplianceAlert,
      setAdminUser: latestSetAdminUser,
      setShowStoreSwitcherModal: latestSetShowStoreSwitcherModal,
      setShowStoreDropdown: latestSetShowStoreDropdown,
      setIsDetailActive: latestSetIsDetailActive,
      setIsFirstTimeLogin: latestSetIsFirstTimeLogin,
    } = catalogDeletedDepsRef.current;
    const safeRemaining = Array.isArray(remainingStores) ? remainingStores : [];
    const deletedStoreMeta = userStores.find(s => s.slug?.toLowerCase() === deletedSlug.toLowerCase());
    const notice = purgeDeletedCatalogClientState({
      deletedSlug,
      deletedTitle: deletedStoreMeta?.store_title || settings?.store_title,
      remainingStores: safeRemaining,
      userId: adminUser?.id,
      reason: 'deleted',
    });
    apiClient.invalidate();
    invalidateStoreProfileCache(deletedSlug);
    if (sessionRotated) {
      try {
        markClientSessionActive();
      } catch {}
      setToken(COOKIE_SESSION_MARKER);
    }
    setUserStores(safeRemaining);
    latestSetAdminUser((prev: any) => (prev ? { ...prev, store_slug: '', stores: safeRemaining } : prev));
    setFaunas([]);
    latestSetServerAdminItems([]);
    latestSetServerCatalogItems([]);
    setSelectedFauna(null);
    latestSetIsDetailActive(false);
    setError(null);
    latestLastLoadedSlugRef.current = '';
    document.documentElement.setAttribute('data-theme', 'navy');
    document.body.setAttribute('data-theme', 'navy');
    setStoreSlug(null);
    setPortalTab('home');
    latestSetIsFirstTimeLogin(true);
    latestSetStoreChooserComplianceAlert(notice);
    latestSetShowStoreDropdown(false);
    window.history.replaceState({}, '', appendViewParam('/catalogs'));
    latestSetShowStoreSwitcherModal(true);
  }, [adminUser?.id, settings?.store_title, userStores]);

  const [previewVerifyState, setPreviewVerifyState] = useState<{ slug: string | null; status: 'idle' | 'checking' | 'allowed' | 'forbidden' }>({
    slug: null,
    status: 'idle',
  });
  const currentPreviewRouteActive = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
  const targetPreviewSlug = (storeSlug || getStoreSlug() || '').trim().toLowerCase();

  useEffect(() => {
    if (!currentPreviewRouteActive || !targetPreviewSlug || isReservedStoreSlug(targetPreviewSlug)) {
      setPreviewVerifyState((prev) => (prev.status === 'idle' && prev.slug === null ? prev : { slug: null, status: 'idle' }));
      return;
    }
    if (isAppInitializing) return;

    if (!token) {
      const nextSafe = sanitizeInternalNextPath(window.location.pathname + window.location.search) || buildPreviewStorePath(targetPreviewSlug);
      try {
        sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: nextSafe }));
      } catch {}
      setPreviewVerifyState({ slug: targetPreviewSlug, status: 'forbidden' });
      window.history.replaceState({}, '', `/${targetPreviewSlug}/login?next=${encodeURIComponent(nextSafe)}`);
      setView('admin');
      return;
    }

    if (adminUser && !verifyStoreOwnershipForSlug({
      slug: targetPreviewSlug,
      token,
      adminUser,
      userStores,
      settingsStoreId: (settings as any)?.id,
    })) {
      setPreviewVerifyState({ slug: targetPreviewSlug, status: 'forbidden' });
      window.location.replace(`${buildPublicStorePath(targetPreviewSlug)}${window.location.search}`);
      return;
    }

    let cancelled = false;
    setPreviewVerifyState({ slug: targetPreviewSlug, status: 'checking' });
    void fetchStorePreviewProfile(targetPreviewSlug).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setPreviewVerifyState({ slug: targetPreviewSlug, status: 'allowed' });
      } else if (res.status === 401) {
        const nextSafe = sanitizeInternalNextPath(window.location.pathname + window.location.search) || buildPreviewStorePath(targetPreviewSlug);
        try {
          sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: nextSafe }));
        } catch {}
        setPreviewVerifyState({ slug: targetPreviewSlug, status: 'forbidden' });
        window.history.replaceState({}, '', `/${targetPreviewSlug}/login?next=${encodeURIComponent(nextSafe)}`);
        setView('admin');
      } else if (res.status === 403 || res.status === 404) {
        setPreviewVerifyState({ slug: targetPreviewSlug, status: 'forbidden' });
        window.location.replace(`${buildPublicStorePath(targetPreviewSlug)}${window.location.search}`);
      } else {
        setPreviewVerifyState({
          slug: targetPreviewSlug,
          status: verifyStoreOwnershipForSlug({ slug: targetPreviewSlug, token, adminUser, userStores, settingsStoreId: (settings as any)?.id })
            ? 'allowed'
            : 'forbidden',
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentPreviewRouteActive, targetPreviewSlug, isAppInitializing, token, adminUser, userStores, (settings as any)?.id]);

  // Dynamic Theme Style Resolver for Multi-Tenant Loading Gate Screen
  

  const desktopLoadingGateNode = (
    <DesktopLoadingGate
      storeSlug={storeSlug}
      settings={settings}
      settingsForm={settingsForm}
      platformBranding={platformBranding}
      dynamicPlatformLightLogo={dynamicPlatformLightLogo}
      initialFastLogo={initialGateLogo}
      getStoreSlug={getStoreSlug}
      isMerchantAdmin={view === 'admin' && Boolean(storeSlug || getStoreSlug())}
      merchantAdminThemeMode={themeMode}
    />
  );

  // Render App Readiness Loader Gate Screen (or Fail-Closed Preview Auth Barrier)
  if (isAppInitializing) {
    return desktopLoadingGateNode;
  }
  if (currentPreviewRouteActive && targetPreviewSlug && !isReservedStoreSlug(targetPreviewSlug) && previewVerifyState.status !== 'allowed') {
    return desktopLoadingGateNode;
  }

  // Render Dedicated Platform Administration Console for Platform Admins (Superadmin, Compliance, Support, Finance, Content)
  const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const isPlatformAdminPath = !isCatalogChooserRoute(currentPath) && (currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/'));
  if (token && isPlatformAdmin(adminUser) && isPlatformAdminPath) {
    return (
      <>
        <ErrorBoundary sectionName="Konsol Pengelola">
          <React.Suspense fallback={desktopLoadingGateNode}>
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
      <ErrorBoundary sectionName="Halaman Masuk Staf">
        <React.Suspense fallback={desktopLoadingGateNode}>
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
      </ErrorBoundary>
    );
  }

  const isPreviewPathActive = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
  const isPublicPreviewMode = Boolean(
    isPreviewPathActive &&
    previewVerifyState.status === 'allowed' &&
    isStoreOwner &&
    view === 'catalog' &&
    !error
  );
  const effectiveStoreOwner = Boolean((view === 'admin' || isPublicPreviewMode) && isStoreOwner);
  const canEditCurrentPreviewItem = canManageDetailItem({
    isPublicStorefront: view !== 'admin' && !isPublicPreviewMode,
    isAdminView: view === 'admin',
    isPreviewAuthorized: isPublicPreviewMode,
    isVerifiedStoreOwner: effectiveStoreOwner,
    item: selectedFauna,
    activeStoreId: (settings as any)?.id,
    activeStoreSlug: storeSlug || getStoreSlug() || '',
  });

  const isStep1InlineOtpActive =
    portalTab === 'register' && registerStep === 1 && showRegOTPModal && regOtpNextAction === 'step2';

  const renderRegOtpModal = () => (showRegOTPModal && !isStep1InlineOtpActive ? (
    <React.Suspense fallback={null}>
    <SharedRegistrationOtpModal
      isOpen={showRegOTPModal && !isStep1InlineOtpActive}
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
      <>
      <ErrorBoundary sectionName="Portal Catavor">
      <React.Suspense fallback={desktopLoadingGateNode}>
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
          regOTPCooldown={regOTPCooldown}
          regOtpNextAction={regOtpNextAction}
          regOtpNotice={regOtpNotice}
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
          showRegOTPModal={showRegOTPModal}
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
      </ErrorBoundary>
      {Boolean((activePolicyModal && policies[activePolicyModal]) || showQuickPolicyModal) && (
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
            isPublicPreviewMode={isPublicPreviewMode}
            isStoreOwner={effectiveStoreOwner}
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
      </>
    );
  }

  const renderStoreOwnerPreviewBar = (_options?: { isDetail?: boolean }) => (
    <DesktopStoreOwnerPreviewBar
      isPublicPreviewMode={isPublicPreviewMode}
      isDetailActive={isDetailActive}
      handleCloseDetail={handleCloseDetail}
      setView={setView}
      getStoreSlug={getStoreSlug}
      settings={settings}
      selectedFauna={selectedFauna}
      canEditCurrentItem={canEditCurrentPreviewItem}
      openEditModal={openEditModal}
      showToast={showToast}
    />
  );

  

  return (
    <>
      {isDetailActive ? (
        selectedFauna ? (
          <React.Suspense fallback={desktopLoadingGateNode}>
            <DesktopProductDetailView
              activeImageIndex={activeImageIndex}
              adminThemeMode={themeMode}
              detailActionDropdownRef={detailActionDropdownRef}
              fetchDetails={fetchDetails}
              formatRupiah={formatRupiah}
              getCatalogItemUnit={getCatalogItemUnit}
              getRecommendations={getRecommendations}
              getStoreSlug={getStoreSlug}
              handleCloseDetail={handleCloseDetail}
              handleShareItem={handleShareItem}
              isPublicPreviewMode={isPublicPreviewMode}
              isStoreOwner={effectiveStoreOwner}
              isStoreSuspended={isStoreSuspended}
              onToggleAdminTheme={toggleTheme}
              openArchiveConfirmModal={openArchiveConfirmModal}
              openEditModal={openEditModal}
              onSelectPublicCategory={!isPublicPreviewMode && view !== 'admin' ? (cat: string) => {
                const cleanCat = String(cat || '').trim();
                if (!cleanCat) return;
                handleCloseDetail();
                setSearch('');
                setProductTypeFilter('all');
                setHabitatFilter('all');
                setClassFilter(cleanCat);
                setActivePublicTab('catalog');
                pushCategoryResults(cleanCat, sortBy);
              } : undefined}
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
          desktopLoadingGateNode
        )
      ) : (
        <div className="animate-fade-in" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Persistent Mode Pratinjau Banner at the Very Top for All Public Storefront Views */}
        {renderStoreOwnerPreviewBar()}

        {/* Unified Desktop Top Stack - Sticky only in Admin, Static in Public Catalog (leaving floating solely to smart quick-search) */}
        <DesktopStorefrontHeader
          view={view}
          error={error}
          settings={settings}
          activePublicTab={activePublicTab}
          totalCatalogItemsCount={totalCatalogItemsCount}
          onSelectPublicTab={(nextTab) => {
            setSelectedFauna(null);
            activeDetailItemIdRef.current = null;
            React.startTransition(() => {
              setActivePublicTab(nextTab);
            });
            const activeSlug = storeSlug || getStoreSlug() || '';
            if (activeSlug) {
              const nextUrl = buildStorefrontNavigationPath(
                activeSlug,
                nextTab === 'about' ? '/about' : '',
                { isPreview: isPublicPreviewMode }
              );
              window.history.pushState({}, '', nextUrl);
            }
            scrollPageToTop();
          }}
          goToCatalog={goToCatalog}
          handleShareStore={handleShareStore}
          handleReportStore={handleReportStore}
          hideReportAction={Boolean(isPublicPreviewMode && isStoreOwner)}
          setActionMenuData={setActionMenuData}
        />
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
            debouncedSearch={debouncedSearch}
            faunas={faunas}
            filteredFaunas={filteredFaunas}
            getSubtypeLabel={getSubtypeLabel}
            habitatFilter={habitatFilter}
            isCatalogLoading={isCatalogLoading}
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
            stickySearchInputRef={desktopStickySearchInputRef}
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
          <DesktopNotFoundCard storeSlug={storeSlug} />
        ) : (
        view === 'catalog' ? (
          <React.Suspense fallback={desktopLoadingGateNode}>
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
              inlineSearchInputRef={desktopInlineSearchInputRef}
              isCatalogLoading={isCatalogLoading}
              isFetchingMore={isFetchingMore}
              isStoreOwner={effectiveStoreOwner && isPublicPreviewMode}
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
        ) : view === 'admin' && Boolean(token) && Boolean(storeSlug) && bannedStores.some((bs) => String(bs.slug || '').toLowerCase() === String(storeSlug || '').toLowerCase()) ? (
          <MerchantBannedLockView
            store={bannedStores.find((bs) => String(bs.slug || '').toLowerCase() === String(storeSlug || '').toLowerCase())!}
            device="desktop"
            isDark={themeMode === 'dark'}
            hasOtherStores={userStores.length > 0}
            onBackToCatalogs={() => {
              setStoreSlug(null);
              window.history.pushState({}, '', '/catalogs');
              setShowStoreSwitcherModal(true);
            }}
          />
        ) : view === 'admin' ? (
          <MerchantPageBoundary fallback={createPortal(desktopLoadingGateNode, document.body)}>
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
              goToCatalog={goToCatalog}
              handleAddMasterOption={handleAddMasterOption}
              handleCatalogDeleted={handleCatalogDeleted}
              handleClearSelectedNotification={handleClearSelectedNotification}
              handleDeleteMasterOption={handleDeleteMasterOption}
              handleDownloadDocument={handleDownloadDocument}
              handleExportCatalog={handleExportCatalog}
              handleExtendStoreActivity={handleExtendStoreActivity}
              handleFirstPasswordSubmit={handleFirstPasswordSubmit}
              handleGoogleSSO={handleGoogleSSO}
              handleLoginSubmit={handleLoginSubmit}
              handleCoverUpload={handleCoverUpload}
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
              coverUploading={coverUploading}
              logoUploading={logoUploading}
              markTicketIdRead={markTicketIdRead}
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
              notifSupportCount={notifSupportCount}
              notifBillingCount={notifBillingCount}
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
              pendingStoreCover={pendingStoreCover}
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
              readTicketIds={readTicketIds}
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
              setPendingStoreCover={setPendingStoreCover}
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
              onToggleTheme={toggleTheme}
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
          </MerchantPageBoundary>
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
            crudImageFocus={crudImageFocus}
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
            setCrudImageFocus={setCrudImageFocus}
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
            isPublicPreviewMode={isPublicPreviewMode}
            isStoreOwner={effectiveStoreOwner}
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
        bannedStores={bannedStores}
        canCreateStore={canCreateStore}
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
          if (!canCreateStore || bannedStores.length > 0) {
            showToast('Pembuatan katalog baru diblokir karena akun memiliki riwayat katalog diblokir permanen.', 'error');
            return;
          }
          setShowCreateStoreModal(true);
        }}
        onLogout={handleLogout}
        switchingSlug={switchingStoreSlug}
        isFirstTimeLogin={isFirstTimeLogin}
        activeTheme={merchantAdminDataTheme}
        isCreateStoreOpen={Boolean(showCreateStoreModal)}
        createStoreLoading={Boolean(createStoreLoading)}
        createStoreTitleId="desktop-create-store-title"
        onCancelCreateStore={() => {
          if (!createStoreLoading) setShowCreateStoreModal(false);
        }}
        createStoreContent={
          <DesktopCreateStoreModal
            embedded
            checkCreateStoreSlug={checkCreateStoreSlug}
            createStoreError={createStoreError}
            createStoreFieldErrors={createStoreFieldErrors}
            createStoreForm={createStoreForm}
            createStoreLoading={createStoreLoading}
            createStoreSlugChecking={createStoreSlugChecking}
            createStoreSlugStatus={createStoreSlugStatus}
            handleCreateStoreSubmit={handleCreateStoreSubmit}
            reusableStoreWA={extractReusableStoreWhatsApp(userStores, storeSlug, settings?.whatsapp_number || settingsForm?.whatsapp_number)}
            setCreateStoreFieldErrors={setCreateStoreFieldErrors}
            setCreateStoreForm={setCreateStoreForm}
            setShowCreateStoreModal={setShowCreateStoreModal}
          />
        }
      />
      </React.Suspense>
      )}

      {/* Create Store Modal (standalone fallback when chooser is closed) */}
      {showCreateStoreModal && !(Boolean(token) && showStoreSwitcherModal) && (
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
      reusableStoreWA={extractReusableStoreWhatsApp(userStores, storeSlug, settings?.whatsapp_number || settingsForm?.whatsapp_number)}
      setCreateStoreFieldErrors={setCreateStoreFieldErrors}
      setCreateStoreForm={setCreateStoreForm}
      setShowCreateStoreModal={setShowCreateStoreModal}
    />
  </React.Suspense>
)}

      {(showQRModal || Boolean(shareItemTarget)) && (
      <React.Suspense fallback={null}>
      <UnifiedShareModal
        isOpen={showQRModal || Boolean(shareItemTarget)}
        formFactor="desktop"
        onClose={() => {
          if (shareItemTarget) {
            setShareItemTarget(null);
            return;
          }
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
        store={{
          storeSlug: storeSlug || '',
          storeTitle: settings.store_title,
          storeLogoUrl: settings.store_logo_url,
          storeCoverUrl: settings.store_cover_url,
          storeCoverPosition: settings.store_cover_position,
          storeSlogan: settings.about_slogan || settings.store_slogan,
          aboutDescription: settings.about_description,
          storeTheme: settings.store_theme,
          themeConfig: settings.theme_config,
          plan: settings.plan || storeQuota?.plan?.code,
          customDomain: (settings as any).custom_domain || storeQuota?.custom_domain,
          customDomainStatus: (settings as any).custom_domain_status || storeQuota?.custom_domain_status,
        }}
        target={shareItemTarget ? { kind: 'item', item: shareItemTarget } : { kind: 'store' }}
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
          isOpen={Boolean(showSubscriptionModal)}
          initialPlan={showSubscriptionModal === 'pro_business' ? showSubscriptionModal : undefined}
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
      <React.Suspense fallback={null}>
      <CookieConsentBanner
        settings={{ ...platformSettings, ...settings }}
        storeTitle={settings?.store_title}
        storePlan={settings?.plan}
        surfaceStyle={(settings as any)?.theme_config?.surface_style}
        isAdminView={view === 'admin'}
        isPublicCatalog={view === 'catalog' && Boolean(storeSlug)}
        itemCount={desktopAdItemCount}
        isSuspended={isStoreSuspended}
        dormancyStatus={settings?.dormancy_status}
        isBlacklisted={Boolean(settings?.is_blacklisted)}
      />
      </React.Suspense>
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
