import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { clearClientAuthStorage } from '../../../shared/auth/authSessionCleanup';
import { ensureGoogleIdentityClient } from '../../../shared/auth/googleIdentityLoader';
import { COOKIE_SESSION_MARKER, formatUnauthorizedSessionMessage, getClientSessionEpoch, getClientSessionMarker, hasClientSessionMarker, isPublicAuthOrEntryPathname, markClientSessionActive } from '../../../shared/auth/cookieSession';
import {
  REGISTER_FORM_STORAGE_KEY,
  clearEphemeralRegistrationCredentials,
  hasGoogleRegistrationState,
  hasNonEmptyRegistrationDraft,
  persistSafeRegistrationDraft,
  purgeOAuthBroadcastStorage,
  validateStrictOAuthState,
} from '../../../shared/auth/ephemeralRegistrationCredentials';
import { buildPreviewStorePath, buildPublicStorePath, buildStorefrontNavigationPath, getCustomDomainMeta, isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership';
import { hasRegistrationCheckoutDraft, resolvePortalTabPath } from '../../../shared/navigation/portalTabRoute';
import { doesQuotaEventMatchActiveSlug, FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS, FOCUS_QUOTA_SYNC_COOLDOWN_MS, mergeQuotaIntoStoreList, shouldTriggerQuotaRefreshOnFocus, syncQuotaToLocalStorageCaches } from '../../../shared/subscription/quotaSync';
import {
  hasPendingCatalogChooserNotice,
  purgeDeletedCatalogClientState,
  rewriteRenamedSlugInCurrentUrl,
} from '../../../shared/store/catalogLifecycleSync';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import { resolveSubscriptionSubViewFromLocation } from '../../../shared/subscription/planHelpers';
import { resolveLoggedInReporterEmail } from '../../../shared/reporting/submitReport';
import { DEFAULT_MASTER_CATEGORIES, type ItemCategoryType, type ShopSettings } from '../constants/catalogCoreDefaults';
import apiClient, { API_BASE, onApiStoreBanned, onApiUnauthorized } from '../utils/apiClient';
import { cacheLogoAsBase64, isCatalogChooserRoute, isReservedStoreSlug, isTokenExpired } from '../utils/appRouteHelpers';
import { appendViewParam, broadcastAuthEvent, clearRegistrationDrafts, clearUserActiveSlug, resolveAuthenticatedRedirect, subscribeAuthSync, trySilentCookieRefresh } from '../utils/authSync';
import { smartBack } from '../utils/navigation';
import { resolveProofImageUrl } from '../utils/proofImageUrl';
import { isPlatformAdmin, isSuperAdmin } from '../utils/rbac';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import { writeCachedPublicStoreTheme } from '../../../shared/theme/loadingGateTheme';

const DEFAULT_TIMEZONE = 'Asia/Jakarta';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export function useAuthSession(ctx: {
  activeDetailItemIdRef: React.MutableRefObject<any>;
  activePublicTab: any;
  adminTab: any;
  adminUser: any;
  adminUserRef: React.MutableRefObject<any>;
  agreeTerms: any;
  appliedCoupon: any;
  backupPasswordForm: any;
  classFilter: any;
  crudForm: any;
  crudMode: any;
  desktopApplyQuotaSnapshotRef: React.MutableRefObject<any>;
  desktopCheckTokenValidityRef: React.MutableRefObject<any>;
  desktopFetchMyQuotaRef: React.MutableRefObject<any>;
  desktopLastLoadedSlugRef: React.MutableRefObject<any>;
  desktopLastLoadedTimeRef: React.MutableRefObject<any>;
  desktopLastQuotaFetchTimeRef: React.MutableRefObject<any>;
  desktopLastTokenCheckTimeRef: React.MutableRefObject<any>;
  desktopSuspendedView: any;
  desktopVerifiedTokenRef: React.MutableRefObject<any>;
  editId: any;
  error: any;
  faunas: any[];
  fetchCatalogMetrics: (...args: any[]) => any;
  fetchMyStores: (...args: any[]) => any;
  fetchNotificationsFromBackend: (...args: any[]) => any;
  fetchServerCatalog: (...args: any[]) => any;
  fetchSupportTickets: (...args: any[]) => any;
  firstPasswordForm: any;
  getStoreSlug: (...args: any[]) => any;
  habitatFilter: any;
  isCatalogLoading: any;
  isDetailActive: any;
  isDetailActiveRef: React.MutableRefObject<any>;
  isFetchingMore: any;
  isInitialLoadRef: React.MutableRefObject<any>;
  isPopStateRef: React.MutableRefObject<any>;
  isStoreOwner: any;
  isSuspendedAccount: any;
  isUserNavRef: React.MutableRefObject<any>;
  lastFilterScrollYRef: React.MutableRefObject<any>;
  loginForm: any;
  mfaChallenge: any;
  paymentMethod: any;
  paymentProofPreview: any;
  pendingStoreCover: any;
  pendingStoreLogo: any;
  platformSettings: any;
  portalTab: any;
  portalTabRef: React.MutableRefObject<any>;
  productTypeFilter: any;
  profileForm: any;
  profileOtpCode: any;
  profileSubTab: any;
  registerBillingCycle: any;
  registerForm: any;
  registerPlan: any;
  registerStep: any;
  resetRegisterFormState: () => void;
  search: any;
  selectedFauna: any;
  selectedNotificationDetail: any;
  selectedTicket: any;
  serverAdminItems: any;
  serverCatalogItems: any[];
  serverPagination: any;
  setActionMenuData: FlexibleSetter;
  setActivePublicTab: FlexibleSetter;
  setAdminItemsRefreshKey: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setAdminUser: FlexibleSetter;
  setAgreeTermsError: FlexibleSetter;
  setAppliedCoupon: FlexibleSetter;
  setBackupPasswordError: FlexibleSetter;
  setBackupPasswordForm: FlexibleSetter;
  setBackupPasswordLoading: FlexibleSetter;
  setBackupPasswordSuccess: FlexibleSetter;
  setCatalogMetrics: FlexibleSetter;
  setDisplayLimit: FlexibleSetter;
  setDynamicFaqs: FlexibleSetter;
  setError: FlexibleSetter;
  setFaunas: FlexibleSetter;
  setFirstPasswordError: FlexibleSetter;
  setFirstPasswordFieldErrors: FlexibleSetter;
  setFirstPasswordForm: FlexibleSetter;
  setFirstPasswordLoading: FlexibleSetter;
  setInitialProofOrder: FlexibleSetter;
  setInitialProofUrl: FlexibleSetter;
  setInitialSubscriptionOrders: FlexibleSetter;
  setIsAppInitializing: FlexibleSetter;
  setIsDetailActive: FlexibleSetter;
  setIsFilterHidden: FlexibleSetter;
  setIsFirstTimeLogin: FlexibleSetter;
  setIsPasswordChanged: FlexibleSetter;
  setLoading: FlexibleSetter;
  setLoginError: FlexibleSetter;
  setLoginFieldErrors: FlexibleSetter;
  setLoginForm: FlexibleSetter;
  setLoginLoading: FlexibleSetter;
  setMasterCategories: FlexibleSetter;
  setMasterClasses: FlexibleSetter;
  setMasterHabitats: FlexibleSetter;
  setMasterShippingCoverages: FlexibleSetter;
  setMasterStatuses: FlexibleSetter;
  setMfaChallenge: FlexibleSetter;
  setMfaSetupPending: FlexibleSetter;
  setMfaStepUpAction: FlexibleSetter;
  setPaymentProofPreview: FlexibleSetter;
  setPendingStoreCover: FlexibleSetter;
  setPendingStoreLogo: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  setPreviousPortalTab: FlexibleSetter;
  setProfileError: FlexibleSetter;
  setProfileFieldErrors: FlexibleSetter;
  setProfileForm: FlexibleSetter;
  setProfileLoading: FlexibleSetter;
  setProfileOtpCode: FlexibleSetter;
  setProfileOtpCooldown: FlexibleSetter;
  setProfileOtpError: FlexibleSetter;
  setProfileOtpLoading: FlexibleSetter;
  setProfileOtpSent: FlexibleSetter;
  setProfileOtpSuccess: FlexibleSetter;
  setProfilePasswordMode: FlexibleSetter;
  setProfileSuccess: FlexibleSetter;
  setRegOTPCooldown: FlexibleSetter;
  setRegOtpNextAction: FlexibleSetter;
  setRegOtpNotice: FlexibleSetter;
  setRegisterError: FlexibleSetter;
  setRegisterForm: FlexibleSetter;
  setRegisterLoading: FlexibleSetter;
  setRegisterStep: FlexibleSetter;
  setReportEmail: FlexibleSetter;
  setReportModalData: FlexibleSetter;
  setReportNotes: FlexibleSetter;
  setReportReason: FlexibleSetter;
  setSelectedFauna: FlexibleSetter;
  setSelectedNotificationDetail: FlexibleSetter;
  setSelectedTicket: FlexibleSetter;
  setSettings: FlexibleSetter;
  setSettingsFieldErrors: FlexibleSetter;
  setSettingsForm: FlexibleSetter;
  setSettingsLoading: FlexibleSetter;
  setSettingsSubTab: (...args: any[]) => any;
  setSettingsSuccess: FlexibleSetter;
  setShowBackupConfirmPasswordText: FlexibleSetter;
  setShowBackupCurrentPasswordText: FlexibleSetter;
  setShowBackupPasswordText: FlexibleSetter;
  setShowCreateStoreModal: FlexibleSetter;
  setShowLightbox: FlexibleSetter;
  setShowPaymentSuccessModal: FlexibleSetter;
  setShowPurchaseOptions: FlexibleSetter;
  setShowQRModal: FlexibleSetter;
  setShareItemTarget?: FlexibleSetter;
  setShowRegOTPModal: FlexibleSetter;
  setShowSlugConfirmModal: FlexibleSetter;
  setShowStoreSwitcherModal: FlexibleSetter;
  setStoreChooserComplianceAlert: FlexibleSetter;
  setStoreQuota: FlexibleSetter;
  setStoreSlug: FlexibleSetter;
  setSubscriptionPlans: FlexibleSetter;
  setToken: FlexibleSetter;
  setUserStores: FlexibleSetter;
  setBannedStores?: FlexibleSetter;
  setCanCreateStore?: FlexibleSetter;
  setVerificationToken: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  settingsForm: any;
  settingsSlug: any;
  settingsSubTab: any;
  showCrudModal: any;
  showQRModal: any;
  showStoreSwitcherModal: any;
  showToast: (...args: any[]) => any;
  slugCheckMessage: any;
  slugCheckStatus: any;
  sortBy: any;
  storeSlug: any;
  storeSlugRef: React.MutableRefObject<any>;
  token: any;
  userStores: any[];
  verificationToken: any;
  view: any;
}, fwdRef: React.MutableRefObject<any>) {
  const { activePublicTab, adminTab, adminUser, agreeTerms, backupPasswordForm, classFilter, crudMode, desktopApplyQuotaSnapshotRef, desktopFetchMyQuotaRef, desktopLastLoadedSlugRef, desktopLastLoadedTimeRef, desktopLastQuotaFetchTimeRef, desktopLastTokenCheckTimeRef, desktopSuspendedView, desktopVerifiedTokenRef, editId, error, fetchCatalogMetrics, fetchMyStores, fetchNotificationsFromBackend, fetchServerCatalog, firstPasswordForm, getStoreSlug, habitatFilter, isCatalogLoading, isDetailActive, isFetchingMore, isStoreOwner, isSuspendedAccount, isUserNavRef, loginForm, mfaChallenge, pendingStoreCover, pendingStoreLogo, platformSettings, portalTab, productTypeFilter, profileForm, profileOtpCode, profileSubTab, registerBillingCycle, registerForm, registerPlan, registerStep, resetRegisterFormState, search, selectedFauna, selectedNotificationDetail, selectedTicket, serverPagination, setActivePublicTab, setAdminItemsRefreshKey, setAdminTab, setAdminUser, setAgreeTermsError, setAppliedCoupon, setBackupPasswordError, setBackupPasswordForm, setBackupPasswordLoading, setBackupPasswordSuccess, setBannedStores, setCanCreateStore, setCatalogMetrics, setDynamicFaqs, setError, setFaunas, setFirstPasswordError, setFirstPasswordFieldErrors, setFirstPasswordLoading, setInitialProofOrder, setInitialProofUrl, setInitialSubscriptionOrders, setIsAppInitializing, setIsFirstTimeLogin, setIsPasswordChanged, setLoading, setLoginError, setLoginFieldErrors, setLoginForm, setLoginLoading, setMasterCategories, setMasterClasses, setMasterHabitats, setMasterShippingCoverages, setMasterStatuses, setMfaChallenge, setMfaSetupPending, setMfaStepUpAction, setPaymentProofPreview, setPendingStoreCover, setPendingStoreLogo, setPortalTab, setPreviousPortalTab, setProfileError, setProfileFieldErrors, setProfileForm, setProfileLoading, setProfileOtpCode, setProfileOtpCooldown, setProfileOtpError, setProfileOtpLoading, setProfileOtpSent, setProfileOtpSuccess, setProfilePasswordMode, setProfileSuccess, setRegOTPCooldown, setRegOtpNextAction, setRegOtpNotice, setRegisterError, setRegisterForm, setRegisterLoading, setRegisterStep, setReportEmail, setReportModalData, setReportNotes, setReportReason, setSettings, setSettingsFieldErrors, setSettingsForm, setSettingsLoading, setSettingsSubTab, setSettingsSuccess, setShowBackupConfirmPasswordText, setShowBackupCurrentPasswordText, setShowBackupPasswordText, setShowQRModal, setShareItemTarget, setShowRegOTPModal, setShowSlugConfirmModal, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreQuota, setStoreSlug, setSubscriptionPlans, setToken, setUserStores, setVerificationToken, setView, settings, settingsForm, settingsSlug, settingsSubTab, showCrudModal, showQRModal, showStoreSwitcherModal, showToast, slugCheckMessage, slugCheckStatus, sortBy, storeSlug, storeSlugRef, token, verificationToken, view } = ctx;
  const enteredOnPublicAuthPathRef = useRef<boolean>(
    typeof window !== 'undefined' && isPublicAuthOrEntryPathname(window.location.pathname)
  );
  const hasVerifiedSessionOnceRef = useRef<boolean>(false);
  const authLatestRef = useRef({
    ctx,
    fwdRef,
    handleUnauthorized: (..._args: any[]) => {},
    handleAccountBanned: async (..._args: any[]) => {},
    handleStoreBannedEviction: async (..._args: any[]) => {},
    fetchMyQuota: async (..._args: any[]) => {},
    fetchSubscriptionPlans: async (..._args: any[]) => {},
    fetchPlatformFaqs: async (..._args: any[]) => {},
    processGoogleUserPayload: async (..._args: any[]) => {},
  });
  const prevPortalTabForRegResetRef = useRef(portalTab);

  const handleAccountBanned = async (msg = 'Akun dan profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan. Sesi login telah dicabut.') => {
      const { runHandleAccountBanned } = await import('../actions/desktopDeferredActions');
      return runHandleAccountBanned(msg, { setActivePublicTab, setAdminUser, setBannedStores, setCanCreateStore, setIsPasswordChanged, setLoginForm, setPortalTab, setStoreQuota, setStoreSlug, setToken, setUserStores, setView, showToast });
    };
  const handleUnauthorized = (
      msg = 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.',
      preserveRedirect = true,
      shouldBroadcast = true,
      customRedirectUrl?: string
    ) => {
      const safeMsg = formatUnauthorizedSessionMessage(msg);
      const isAlreadyOnPublicAuthEntry =
        typeof window !== 'undefined' && isPublicAuthOrEntryPathname(window.location.pathname);
      const silentPublicBootUnauth =
        isAlreadyOnPublicAuthEntry ||
        (enteredOnPublicAuthPathRef.current && !hasVerifiedSessionOnceRef.current);
      if (preserveRedirect && typeof window !== 'undefined' && !silentPublicBootUnauth) {
        try {
          const currentPath = window.location.pathname + window.location.search;
          sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({
            path: currentPath,
            view: view,
            tab: adminTab,
            settingsSubTab: settingsSubTab
          }));
        } catch {}
      } else {
        try {
          sessionStorage.removeItem('catavor_auth_redirect');
        } catch {}
      }
      clearClientAuthStorage(adminUser?.id);
      clearUserActiveSlug(adminUser?.id);
      applyPublicStoreTheme('navy', { forcePublic: true });
      setToken(null);
      setAdminUser(null);
      setUserStores([]);
      setBannedStores?.([]);
      setCanCreateStore?.(true);
      try {
        localStorage.removeItem('catavor_banned_stores');
        localStorage.removeItem('catavor_can_create_store');
      } catch {}
      setStoreQuota(null);
      setIsPasswordChanged(true);
      setView('admin');
      setAdminTab('items');
      setLoginForm({ email: '', password: '' });
      setLoginError(silentPublicBootUnauth ? null : safeMsg);
      const targetUrl = customRedirectUrl || (storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}/admin` : '/login');
      if (targetUrl === '/login' || isAlreadyOnPublicAuthEntry) {
        if (targetUrl === '/login') {
          setStoreSlug(null);
        }
        setPortalTab('login');
      }
      if (typeof window !== 'undefined' && window.location.pathname !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }
      if (shouldBroadcast && !silentPublicBootUnauth) {
        broadcastAuthEvent({ type: 'LOGOUT', explicit: false });
      }
      if (!silentPublicBootUnauth) {
        showToast(safeMsg, 'error');
      }
    };
  const handleStoreBannedEviction = async (bannedSlug?: string, customMessage?: string) => {
      const { runHandleStoreBannedEviction } = await import('../actions/desktopDeferredActions');
      return runHandleStoreBannedEviction(bannedSlug, customMessage, { fetchMyStores, getStoreSlug, setBannedStores, setError, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setView, showToast, storeSlug, view });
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
        const msg = formatUnauthorizedSessionMessage(data?.message, data?.code);
        handleUnauthorized(msg);
        return false;
      }
      return true;
    };
  const getAuthHeaders = () => {
      const slug = getStoreSlug();
      return {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...(slug ? { 'X-Store-Slug': slug } : {})
      };
    };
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
  useLayoutEffect(() => {
    desktopApplyQuotaSnapshotRef.current = applyDesktopQuotaSnapshot;
  });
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
  useLayoutEffect(() => {
    desktopFetchMyQuotaRef.current = fetchMyQuota;
  });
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
        authLatestRef.current.fetchSubscriptionPlans(true);
      };
      const onFaqsUpdated = () => {
        authLatestRef.current.fetchPlatformFaqs();
      };
      window.addEventListener('catavor_plans_updated', onPlansUpdated);
      window.addEventListener('catavor_faqs_updated', onFaqsUpdated);
      return () => {
        window.removeEventListener('catavor_plans_updated', onPlansUpdated);
        window.removeEventListener('catavor_faqs_updated', onFaqsUpdated);
      };
    }, []);
  useEffect(() => {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isPlatformAdminPath = currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');
      const isPublicStorefrontOnly = Boolean(storeSlug) && !isReservedStoreSlug(storeSlug) && view !== 'admin' && !isPlatformAdminPath;
      if (!isPublicStorefrontOnly) {
        authLatestRef.current.fetchSubscriptionPlans();
        if (!storeSlug) {
          authLatestRef.current.fetchPlatformFaqs();
        }
        // Preload Google Identity SDK only on platform/login/register/admin routes, never on public storefronts
        if (!token && (currentPath === '/login' || currentPath.startsWith('/register') || isPlatformAdminPath || currentPath === '/')) {
          void ensureGoogleIdentityClient();
        }
      }
      if (token && isStoreOwner && view === 'admin' && !isSuspendedAccount && !isPlatformAdminPath && storeSlug && !isReservedStoreSlug(storeSlug)) {
        authLatestRef.current.fetchMyQuota(true);
        authLatestRef.current.ctx.fetchMyStores();
      }
    }, [token, isStoreOwner, view, isSuspendedAccount, storeSlug]);
  useEffect(() => {
      let lastFocusSync = Date.now();
  
      const handleWindowFocus = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        const now = Date.now();
        const away = now - lastFocusSync;
        if (!shouldTriggerQuotaRefreshOnFocus(lastFocusSync, now, FOCUS_QUOTA_SYNC_COOLDOWN_MS)) return;
        lastFocusSync = now;
  
        const { desktopCheckTokenValidityRef, fetchMyStores: latestFetchMyStores, fetchNotificationsFromBackend: latestFetchNotifs, fetchSupportTickets: latestFetchSupportTickets, storeSlug: latestStoreSlug } = authLatestRef.current.ctx;
        const currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        const isPlatformAdminPath = currentPath === '/admin' || (currentPath.startsWith('/admin/') && !isCatalogChooserRoute(currentPath)) || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');
        if (token && isStoreOwner && view === 'admin' && !isSuspendedAccount && !isPlatformAdminPath && latestStoreSlug && !isReservedStoreSlug(latestStoreSlug)) {
          authLatestRef.current.fetchMyQuota(true);
          latestFetchMyStores();
        }
  
        if (away > FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS && token && !isSuspendedAccount) {
          if (typeof desktopCheckTokenValidityRef.current === 'function') {
            desktopCheckTokenValidityRef.current(true);
          }
          if (adminTab === 'help') {
            latestFetchSupportTickets(true);
          }
          latestFetchNotifs(1, false);
        }
      };
      window.addEventListener('focus', handleWindowFocus);
      document.addEventListener('visibilitychange', handleWindowFocus);
      return () => {
        window.removeEventListener('focus', handleWindowFocus);
        document.removeEventListener('visibilitychange', handleWindowFocus);
      };
    }, [token, isStoreOwner, view, isSuspendedAccount, adminTab]);
  useEffect(() => {
      const unsub = onApiUnauthorized((msg) => {
        authLatestRef.current.handleUnauthorized(msg);
      });
      return unsub;
    }, []);
  useEffect(() => {
      const unsub = onApiStoreBanned((payload) => {
        authLatestRef.current.handleStoreBannedEviction(payload.bannedSlug, payload.message);
      });
      return unsub;
    }, []);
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
          const msg = formatUnauthorizedSessionMessage(data?.message, data?.code);
          handleUnauthorized(msg);
        } catch {
          handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
        }
      }
  
      return response;
    };
  const loadDataRef = useRef<(overrideSlug?: string) => Promise<void> | void>(() => {});
  useEffect(() => {
      const THROTTLE_MS = 60000; // Minimal jeda 60 detik antar verifikasi token di background
  
      const checkTokenValidity = async (force: boolean = false) => {
        const {
          desktopLastTokenCheckTimeRef,
          desktopVerifiedTokenRef,
          setAdminUser,
          setBannedStores: latestSetBannedStores,
          setCanCreateStore: latestSetCanCreateStore,
          setIsPasswordChanged,
          setToken,
          setUserStores,
        } = authLatestRef.current.ctx;
        const { handleAccountBanned, handleUnauthorized } = authLatestRef.current;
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
              hasVerifiedSessionOnceRef.current = true;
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
              if (Array.isArray(data.banned_stores)) {
                latestSetBannedStores?.(data.banned_stores);
                try {
                  localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
                } catch {}
              }
              if (typeof data.can_create_store === 'boolean') {
                latestSetCanCreateStore?.(data.can_create_store);
                try {
                  localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false');
                } catch {}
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
                    prev.is_password_changed === data.user.is_password_changed &&
                    Boolean(prev.has_custom_password) === Boolean(data.user.has_custom_password)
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
            const msg = formatUnauthorizedSessionMessage(data?.message, data?.code);
            handleUnauthorized(msg);
          }
        } catch {
          // Network offline or error - do not force logout on temporary network drop
        }
      };
  
      if (token) {
        const { desktopLastTokenCheckTimeRef, desktopVerifiedTokenRef } = authLatestRef.current.ctx;
        const now = Date.now();
        if (desktopVerifiedTokenRef.current !== token || now - desktopLastTokenCheckTimeRef.current >= THROTTLE_MS) {
          checkTokenValidity(false);
        }
      }
  
      // Ekspos ke effect resync idle (>5 menit) yang dideklarasikan lebih awal.
      authLatestRef.current.ctx.desktopCheckTokenValidityRef.current = (force?: boolean) => {
        void checkTokenValidity(force === true);
      };
  
      const handleVisibilityOrFocus = () => {
        if (document.visibilityState === 'visible') {
          const {
            adminUserRef,
            portalTabRef,
            setAdminTab,
            setAdminUser,
            setPortalTab,
            setShowStoreSwitcherModal,
            setStoreSlug,
            setToken,
            setUserStores,
            setView,
            storeSlug: latestStoreSlug,
          } = authLatestRef.current.ctx;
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
              const redirectUrl = resolveAuthenticatedRedirect(parsedUser, latestStoreSlug);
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
                    loadDataRef.current(fallbackSlug);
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
                if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
                  const targetSlug = userStoresList[0].slug;
                  const targetUrl = appendViewParam(`/${targetSlug}/admin`);
                  setStoreSlug(targetSlug);
                  setView('admin');
                  setAdminTab('items');
                  setPortalTab('home');
                  window.history.replaceState({}, '', targetUrl);
                  loadDataRef.current(targetSlug);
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
                loadDataRef.current(targetSlug);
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
  useEffect(() => {
      const unsubscribe = subscribeAuthSync((event) => {
        const {
          adminUser: latestAdminUser,
          desktopFetchMyQuotaRef,
          fetchMyStores,
          setAdminTab,
          setAdminUser,
          setPortalTab,
          setShowStoreSwitcherModal,
          setStoreSlug,
          setToken,
          setUserStores,
          setView,
          showToast,
        } = authLatestRef.current.ctx;
        const { handleUnauthorized } = authLatestRef.current;
        if (event.type === 'LOGOUT') {
          if (token) {
            const isStaff = isPlatformAdmin(latestAdminUser) || isSuperAdmin(latestAdminUser);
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
              let parsedUser: any = latestAdminUser;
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
                    loadDataRef.current(fallbackSlug);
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
                if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
                  const targetSlug = userStoresList[0].slug;
                  const targetUrl = appendViewParam(`/${targetSlug}/admin`);
                  setStoreSlug(targetSlug);
                  setView('admin');
                  setAdminTab('items');
                  setPortalTab('home');
                  window.history.replaceState({}, '', targetUrl);
                  loadDataRef.current(targetSlug);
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
                loadDataRef.current(targetSlug);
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
                  const latestCtx = authLatestRef.current.ctx;
                  apiClient.invalidate();
                  invalidateStoreProfileCache();
                  desktopLastLoadedSlugRef.current = '';
                  try {
                    sessionStorage.removeItem('catavor_merchant_active_ticket');
                    sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                    sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                    sessionStorage.removeItem('catavor_active_desktop_notification_id');
                    sessionStorage.removeItem('catavor_active_desktop_notification_data');
                  } catch {}
                  setAdminUser(u);
                  latestCtx.setFaunas?.([]);
                  fwdRef.current?.setServerAdminItems?.([]);
                  fwdRef.current?.setServerCatalogItems?.([]);
                  latestCtx.setSelectedFauna?.(null);
                  latestCtx.setIsDetailActive?.(false);
                  latestCtx.setStoreQuota?.(null);
                  latestCtx.setCatalogMetrics?.(null);
                  latestCtx.setPendingStoreLogo?.(null);
                  latestCtx.setPendingStoreCover?.(null);
                  latestCtx.setSettingsFieldErrors?.({});
                  latestCtx.setSettingsSuccess?.(null);
                  latestCtx.setShowSlugConfirmModal?.(false);
                  setStoreSlug(event.slug);
                  loadDataRef.current(event.slug);
                  showToast(`Profil katalog disinkronkan ke "${event.slug}" dari tab lain`, 'info');
                }
              } catch {}
            }
          }
        }
      });
  
      return () => unsubscribe();
    }, [token, storeSlug, portalTab, desktopLastLoadedSlugRef, fwdRef]);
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
  const syncMasterOptionsFromStore = (storePayload: any) => {
      if (!storePayload) return;
      setMasterCategories(() => {
        const merged: Record<ItemCategoryType, string[]> = { ...DEFAULT_MASTER_CATEGORIES };
        const rawMap = storePayload.master_categories;
        if (rawMap && typeof rawMap === 'object') {
          (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(type => {
            const storeList = rawMap[type];
            if (Array.isArray(storeList) && storeList.length > 0) {
              merged[type] = Array.from(new Set([...(DEFAULT_MASTER_CATEGORIES[type] || []), ...storeList]));
            }
          });
        }
        return merged;
      });
      setMasterClasses(Array.isArray(storePayload.master_classes) && storePayload.master_classes.length > 0 ? storePayload.master_classes : ['Ikan Hias', 'Mamalia', 'Mamalia Kecil', 'Reptil']);
      setMasterHabitats(Array.isArray(storePayload.master_habitats) && storePayload.master_habitats.length > 0 ? storePayload.master_habitats : ['Air Tawar', 'Air Laut', 'Darat']);
      setMasterStatuses(Array.isArray(storePayload.master_statuses) && storePayload.master_statuses.length > 0 ? storePayload.master_statuses : ['Tersedia (For Sale)', 'Habis Terjual (Sold Out)', 'Terbatas (Limited)']);
      setMasterShippingCoverages(Array.isArray(storePayload.master_shipping_coverages) && storePayload.master_shipping_coverages.length > 0 ? storePayload.master_shipping_coverages : ['Bisa Kirim se-Indonesia', 'Pulau Jawa Saja', 'Ambil Sendiri di Toko (No Shipping)']);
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

      const recoverMissingAdminStore = async (missingSlug?: string | null, errCode?: string): Promise<boolean> => {
        if (!missingSlug || isReservedStoreSlug(missingSlug)) return false;
        const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        const isOnAdminRoute = curPath.includes('/admin') || view === 'admin';
        const hasAuthSession = Boolean(token || getClientSessionMarker() || hasClientSessionMarker());
        if (!hasAuthSession || !isOnAdminRoute) return false;
        try {
          const verifyRes = await fetch(`${API_BASE}/auth/verify`, {
            credentials: 'include',
            headers: { 'Accept': 'application/json' },
          });
          if (verifyRes.status === 403) {
            const vData = await verifyRes.json().catch(() => ({}));
            if (vData?.code === 'ACCOUNT_BANNED' || vData?.code === 'USER_BLACKLISTED' || vData?.code === 'ALL_STORES_BANNED') {
              handleAccountBanned(vData?.message);
              return true;
            }
            return false;
          }
          if (verifyRes.status === 401) {
            handleUnauthorized('Sesi Anda telah berakhir. Silakan login kembali.');
            return true;
          }
          if (verifyRes.ok) {
            const vData = await verifyRes.json().catch(() => ({}));
            if (vData?.success && !isPlatformAdmin(vData?.user)) {
              const remaining = Array.isArray(vData.stores) ? vData.stores : [];
              const bannedList = Array.isArray(vData.banned_stores) ? vData.banned_stores : [];
              const matchedBanned = bannedList.find(
                (bs: any) => String(bs?.slug || '').toLowerCase() === String(missingSlug || '').toLowerCase()
              );
              apiClient.invalidate();
              invalidateStoreProfileCache(missingSlug);
              setUserStores(remaining);
              if (Array.isArray(vData.banned_stores)) {
                setBannedStores?.(vData.banned_stores);
                try {
                  localStorage.setItem('catavor_banned_stores', JSON.stringify(vData.banned_stores));
                } catch {}
              }
              if (typeof vData.can_create_store === 'boolean') {
                setCanCreateStore?.(vData.can_create_store);
                try {
                  localStorage.setItem('catavor_can_create_store', vData.can_create_store ? 'true' : 'false');
                } catch {}
              }
              if (matchedBanned) {
                if (vData.user) {
                  setAdminUser({ ...vData.user, store_slug: matchedBanned.slug, stores: remaining });
                }
                setError(null);
                setFaunas([]);
                fwdRef.current?.setServerAdminItems?.([]);
                fwdRef.current?.setServerCatalogItems?.([]);
                ctx.setSelectedFauna(null);
                ctx.setIsDetailActive(false);
                desktopLastLoadedSlugRef.current = String(matchedBanned.slug || '').toLowerCase();
                setStoreSlug(matchedBanned.slug);
                setView('admin');
                setShowStoreSwitcherModal(false);
                setLoading(false);
                setIsAppInitializing(false);
                return true;
              }
              if (errCode !== 'STORE_BANNED') {
                const renamedSlug = rewriteRenamedSlugInCurrentUrl(missingSlug);
                if (renamedSlug && renamedSlug.toLowerCase() !== String(missingSlug || '').toLowerCase()) {
                  setError(null);
                  desktopLastLoadedSlugRef.current = renamedSlug.toLowerCase();
                  setStoreSlug(renamedSlug);
                  setShowStoreSwitcherModal(false);
                  setLoading(false);
                  setIsAppInitializing(false);
                  await loadData(renamedSlug);
                  return true;
                }
              }
              const reason: 'not_found' | 'deleted' = errCode === 'STORE_BANNED' ? 'not_found' : 'not_found';
              const notice = purgeDeletedCatalogClientState({
                deletedSlug: missingSlug,
                remainingStores: remaining,
                userId: vData?.user?.id || adminUser?.id,
                reason,
              });
              if (vData.user) {
                setAdminUser({ ...vData.user, store_slug: '', stores: remaining });
              }
              setError(null);
              setFaunas([]);
              fwdRef.current?.setServerAdminItems?.([]);
              fwdRef.current?.setServerCatalogItems?.([]);
              ctx.setSelectedFauna(null);
              ctx.setIsDetailActive(false);
              desktopLastLoadedSlugRef.current = '';
              applyPublicStoreTheme('navy', { forcePublic: true });
              setStoreSlug(null);
              setIsFirstTimeLogin(true);
              setStoreChooserComplianceAlert(
                errCode === 'STORE_BANNED'
                  ? {
                      type: 'banned',
                      message: `Profil katalog '${missingSlug}' tidak dapat diakses atau telah dinonaktifkan oleh Tim Kepatuhan. Rincian telah dikirimkan ke email akun Anda. Anda dapat melanjutkan pengelolaan profil katalog Anda yang lain di bawah ini.`,
                      bannedSlug: missingSlug,
                    }
                  : notice
              );
              window.history.replaceState({}, '', appendViewParam('/catalogs'));
              setShowStoreSwitcherModal(true);
              return true;
            }
          }
        } catch {}
        return false;
      };
      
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
          const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
          const isPreviewRoute = isPreviewPathname(curPath);
          const isAdminContext = curPath.includes('/admin') || view === 'admin';
          if (isAdminContext && verifyStoreOwnershipForSlug({ slug, token, adminUser, userStores: authLatestRef.current.ctx.userStores })) {
            try { localStorage.setItem('catavor_active_slug', slug); } catch {}
          }
          const profileScopeParam = isPreviewRoute ? '?scope=preview' : (!isAdminContext ? '?scope=public' : '');
          // Fetch store-specific profile: ALWAYS force fresh (ttlMs: 0, forceFresh: true) so public viewers immediately see suspension / compliance lockdown with ZERO delay!
          const { data: settingsData } = await apiClient.swr<any>(`/u/${slug}${profileScopeParam}`, {
            ttlMs: 0,
            forceFresh: true,
            slug,
            onFresh: (freshSettings) => {
              if (freshSettings?.success && freshSettings.data) {
                const store = freshSettings.data;
                const isSuspended = Boolean(store.is_suspended || freshSettings.is_suspended || store.dormancy_status === 'suspended');
                const fetched = {
                  id: store.id,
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
                  store_cover_url: store.store_cover_url || '',
                  store_cover_position: store.store_cover_position || 'center',
                  store_theme: store.store_theme || 'navy',
                  theme_config: store.theme_config || null,
                  custom_domain: store.custom_domain || null,
                  custom_domain_status: store.custom_domain_status || '',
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
              id: store.id,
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
              store_cover_url: store.store_cover_url || '',
              store_cover_position: store.store_cover_position || 'center',
              store_theme: store.store_theme || 'navy',
              theme_config: store.theme_config || null,
              custom_domain: store.custom_domain || null,
              custom_domain_status: store.custom_domain_status || '',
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
            
            // Keep clean canonical /storage/... URL in settings & settingsForm while priming 0ms base64 cache for Loading Gate only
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
            } else {
              cacheLogoAsBase64(slug, '');
            }
            
            setSettings(fetchedSettings);
            setSettingsForm(fetchedSettings);
            const currentTheme = fetchedSettings.store_theme || 'navy';
            applyPublicStoreTheme(currentTheme, { themeConfig: fetchedSettings.theme_config });
            try {
              if (slug) {
                localStorage.setItem(`catavor_store_${slug.toLowerCase()}`, JSON.stringify(fetchedSettings));
                writeCachedPublicStoreTheme(slug, currentTheme, {
                  store_title: fetchedSettings.store_title,
                  store_logo_url: fetchedSettings.store_logo_url,
                  theme_config: fetchedSettings.theme_config,
                });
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
            const recovered = await recoverMissingAdminStore(slug, settingsData?.code);
            if (recovered) return;
            const emptySettings: ShopSettings = {
              whatsapp_number: '',
              store_slogan: '',
              promo_banner: '',
              store_title: 'Catavor',
              store_logo_url: '',
              store_cover_url: '',
              store_cover_position: 'center',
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
            applyPublicStoreTheme('navy', { forcePublic: true });
            setError(settingsData?.message || 'Katalog / Store tidak ditemukan.');
          }
        }
      } catch (err: any) {
        console.error(err);
        if (err?.status === 404 || err?.statusCode === 404 || err?.code === 'STORE_BANNED' || err?.message?.toLowerCase().includes('tidak ditemukan') || err?.message?.toLowerCase().includes('dinonaktifkan') || err?.message?.includes('404')) {
          const recovered = await recoverMissingAdminStore(slug, err?.code);
          if (recovered) return;
          const emptySettings: ShopSettings = {
            whatsapp_number: '',
            store_slogan: '',
            promo_banner: '',
            store_title: 'Catavor',
            store_logo_url: '',
            store_cover_url: '',
            store_cover_position: 'center',
            store_theme: 'navy',
            default_is_comments_enabled: '1',
            default_require_comment_approval: '0',
            default_require_comment_email: '0',
            default_verify_comment_email_domain: '0'
          };
          applyPublicStoreTheme('navy', { forcePublic: true });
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
  const handleShareStore = () => {
      setShowQRModal(true);
      const slug = storeSlug || getStoreSlug();
      if (slug) {
        window.history.pushState({}, '', view === 'admin' ? `/${slug}/admin/share` : buildPublicStorePath(slug, '/about/share'));
      }
    };
  const handleReportStore = () => {
      setReportReason('');
      setReportNotes('');
      setReportEmail(resolveLoggedInReporterEmail(adminUser));
      setReportModalData({ type: 'store' });
      void import('../../../shared/reporting/reportReasons').then(({ getCatalogReportReasons }) => {
        const initialReasons = getCatalogReportReasons('store', null);
        setReportReason(prev => prev || initialReasons[0]?.id || 'other');
      });
    };
  const handleShareItem = (item: any) => {
      if (!item) return;
      if (setShareItemTarget) {
        setShareItemTarget(item);
        return;
      }
      const itemUrl = `${window.location.origin}${buildPublicStorePath(storeSlug)}?item=${item.id}`;
      navigator.clipboard.writeText(itemUrl).then(() => {
        showToast('Tautan produk berhasil disalin ke papan klip!');
      }).catch(err => {
        console.error('Failed to copy product link: ', err);
        showToast('Gagal menyalin tautan.', 'error');
      });
    };
  useEffect(() => {
      void storeSlug;
      const {
        activeDetailItemIdRef,
        faunas,
        serverAdminItems,
        serverCatalogItems,
        setIsDetailActive,
        setSelectedFauna,
      } = authLatestRef.current.ctx;
      const latestFwdRef = authLatestRef.current.fwdRef;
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
      latestFwdRef.current.fetchDetails(targetId);
    }, [storeSlug]);
  useLayoutEffect(() => {
      loadDataRef.current = loadData;
    });
  useEffect(() => {
      void storeSlug;
      loadDataRef.current();
    }, [storeSlug])
  useEffect(() => {
      const {
        activeDetailItemIdRef,
        adminUser: latestAdminUser,
        crudForm,
        isInitialLoadRef,
        isPopStateRef,
        isUserNavRef: latestIsUserNavRef,
      } = authLatestRef.current.ctx;
      if (!storeSlug || error || isInvalidRoute() || showStoreSwitcherModal) return;
      const path = window.location.pathname.toLowerCase();
      if (isCatalogChooserRoute(path)) return;
      if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
      if (isPlatformAdmin(latestAdminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;
  
      const isPreviewMode = isPreviewPathname(path);
      let targetPath = view === 'admin'
        ? `/${storeSlug}`
        : buildStorefrontNavigationPath(storeSlug, '', { isPreview: isPreviewMode });
      const params = new URLSearchParams();
  
      if (view === 'admin') {
        if (!token) {
          // Keep unauthenticated store-scoped login cleanly at /:slug/login instead of rewriting to /admin/items
          if (path.endsWith('/login') || path.startsWith('/login/')) {
            return;
          }
          targetPath += `/login`;
        } else if (isSuspendedAccount) {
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
          const resolvedSubView = typeof window !== 'undefined' ? resolveSubscriptionSubViewFromLocation(window.location) : 'plans';
          const curOrder = curQ?.get('order');
          const curProof = curQ?.get('proof');
          if (resolvedSubView === 'orders' || curOrder || curProof) {
            params.set('view', 'orders');
            if (curOrder) params.set('order', curOrder);
            if (curProof) params.set('proof', curProof);
          } else if (resolvedSubView === 'checkout') {
            params.set('view', 'checkout');
            if (curQ?.get('plan')) params.set('plan', curQ.get('plan')!);
            if (curQ?.get('type')) params.set('type', curQ.get('type')!);
          } else if (resolvedSubView === 'downgrade_confirm') {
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
            targetPath = buildStorefrontNavigationPath(storeSlug, '/about/share', { isPreview: isPreviewMode });
          } else {
            targetPath = buildStorefrontNavigationPath(storeSlug, '/about', { isPreview: isPreviewMode });
          }
        } else if (activePublicTab === 'sightings') {
          targetPath = buildStorefrontNavigationPath(storeSlug, '/sightings', { isPreview: isPreviewMode });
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
        const isUserInitiated = latestIsUserNavRef.current && !isPopStateRef.current && !isInitialLoadRef.current;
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
      latestIsUserNavRef.current = false;
    }, [view, token, adminTab, isSuspendedAccount, desktopSuspendedView, settingsSubTab, profileSubTab, showQRModal, showCrudModal, crudMode, editId, activePublicTab, isDetailActive, selectedFauna, selectedTicket, selectedNotificationDetail, storeSlug, error, showStoreSwitcherModal]);
  useEffect(() => {
      const {
        adminUser: latestAdminUser,
        isInitialLoadRef,
        isPopStateRef,
        isUserNavRef: latestIsUserNavRef,
        resetRegisterFormState: latestResetRegisterFormState,
        showStoreSwitcherModal: latestShowStoreSwitcherModal,
        token: latestToken,
      } = authLatestRef.current.ctx;
      if (storeSlug || error || isInvalidRoute() || latestShowStoreSwitcherModal) return;
      const path = window.location.pathname.toLowerCase();
      if (isCatalogChooserRoute(path)) return;
      if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
      if (latestToken && isPlatformAdmin(latestAdminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;
  
      const prevTab = prevPortalTabForRegResetRef.current;
      prevPortalTabForRegResetRef.current = portalTab;
      const isPolicyTab = ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab);
      const isPolicyReturningToRegister = isPolicyTab && sessionStorage.getItem('catavor_policy_return_tab') === 'register';
      const inRegisterFlow = portalTab === 'register' || portalTab === 'checkout' || isPolicyReturningToRegister;
      const wasInRegisterFlow = prevTab === 'register' || prevTab === 'checkout';

      if (wasInRegisterFlow && !inRegisterFlow && (hasNonEmptyRegistrationDraft(registerForm) || hasGoogleRegistrationState(registerForm))) {
        latestResetRegisterFormState();
      } else if (inRegisterFlow) {
        sessionStorage.setItem('catavor_portal_tab', portalTab);
        sessionStorage.setItem('catavor_register_step', String(registerStep ?? 1));
        sessionStorage.setItem('catavor_register_plan', registerPlan);
        if (hasNonEmptyRegistrationDraft(registerForm)) {
          persistSafeRegistrationDraft(registerForm);
        } else {
          try {
            sessionStorage.removeItem(REGISTER_FORM_STORAGE_KEY);
          } catch {}
          clearEphemeralRegistrationCredentials();
        }
      } else {
        sessionStorage.setItem('catavor_portal_tab', portalTab);
      }
  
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
        const isUserInitiated = latestIsUserNavRef.current && !isPopStateRef.current && !isInitialLoadRef.current;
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
      latestIsUserNavRef.current = false;
    }, [portalTab, registerStep, registerPlan, registerBillingCycle, registerForm, storeSlug, error]);
  useEffect(() => {
      void search;
      void classFilter;
      void habitatFilter;
      void productTypeFilter;
      void sortBy;
      authLatestRef.current.ctx.setDisplayLimit(12);
    }, [search, classFilter, habitatFilter, productTypeFilter, sortBy])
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
  useEffect(() => {
      let accumulatedUp = 0;
      let accumulatedDown = 0;
      let rafId: number | null = null;
  
      const handleSmartFilterScroll = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          if (isDetailActive || view === 'catalog') return;
          const { lastFilterScrollYRef, setIsFilterHidden } = authLatestRef.current.ctx;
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
  useEffect(() => {
      if (adminUser) {
        const { setFirstPasswordForm, setProfileForm: latestSetProfileForm } = authLatestRef.current.ctx;
        latestSetProfileForm(prev => ({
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
  const processGoogleUserPayload = async (googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) => {
      const { runProcessGoogleUserPayload } = await import('../actions/desktopDeferredActions');
      return runProcessGoogleUserPayload(googleUser, { desktopLastTokenCheckTimeRef, desktopVerifiedTokenRef, fetchMyStores, getStoreSlug, loadData, registerPlan, setAdminTab, setAdminUser, setIsFirstTimeLogin, setIsPasswordChanged, setMfaChallenge, setMfaSetupPending, setPortalTab, setRegisterForm, setRegisterStep, setSettingsSubTab, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setToken, setUserStores, setView, showToast, token });
    };
  useLayoutEffect(() => {
    authLatestRef.current = {
      ctx,
      fwdRef,
      handleUnauthorized,
      handleAccountBanned,
      handleStoreBannedEviction,
      fetchMyQuota,
      fetchSubscriptionPlans,
      fetchPlatformFaqs,
      processGoogleUserPayload,
    };
  });
  const handleGoogleSSO = () => {
      const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || String(platformSettings?.google_client_id || '').trim() || (window as any).GOOGLE_CLIENT_ID || '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

      // Kick off lazy GSI SDK load in background for subsequent clicks if not yet loaded
      if (!(window as any).google?.accounts?.oauth2) {
        void ensureGoogleIdentityClient();
      }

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
      try { sessionStorage.setItem('catavor_oauth_state', oauthState); } catch {}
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
          } catch {}
  
          if (isClosed) {
            clearInterval(checkPopup);
            return;
          }
  
          let currentHref = '';
          try {
            currentHref = popup.location?.href || '';
          } catch {
            // Cross-origin restriction while on accounts.google.com is normal
          }
  
          if (currentHref && currentHref.includes('access_token=')) {
            const hash = popup.location.hash.substring(1);
            const params = new URLSearchParams(hash);
            const accessToken = params.get('access_token');
            const returnedState = params.get('state');
            try { popup.close(); } catch {}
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
        } catch {
          // Cross-origin check before OAuth redirect is expected
        }
      }, 400);
    };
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
              authLatestRef.current.processGoogleUserPayload({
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
        authLatestRef.current.processGoogleUserPayload({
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
        } catch {}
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
          } catch {}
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
          try { bc.close(); } catch {}
        }
      };
    }, []);
  const handleRegisterSubmit = async (e?: React.FormEvent, vToken?: string) => {
      if (e) e.preventDefault();
      const { runHandleRegisterSubmit } = await import('../actions/desktopDeferredActions');
      return runHandleRegisterSubmit(e, vToken, { agreeTerms, fetchMyQuota, fetchNotificationsFromBackend, loadData, registerForm, registerPlan, setAdminTab, setAdminUser, setAgreeTermsError, setIsPasswordChanged, setPortalTab, setRegOTPCooldown, setRegOtpNextAction, setRegOtpNotice, setRegisterError, setRegisterForm, setRegisterLoading, setSettingsForm, setShowRegOTPModal, setStoreSlug, setToken, setUserStores, setVerificationToken, setView, showToast, verificationToken });
    };
  const goToRegisterStep = (targetStep: 1 | 2 | 3) => {
      if (targetStep === 1 && hasGoogleRegistrationState(registerForm)) {
        resetRegisterFormState();
      }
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
  const handleOpenPolicy = async (type: 'terms' | 'privacy' | 'acceptable_use') => {
      const { runHandleOpenPolicy } = await import('../actions/desktopDeferredActions');
      return runHandleOpenPolicy(type, { isUserNavRef, registerBillingCycle, registerPlan, registerStep, setPortalTab, setPreviousPortalTab });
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
      resetRegisterFormState();
      setAppliedCoupon(null);
      setPaymentProofPreview(null);
      setPortalTab('home');
      window.history.pushState(null, '', '/');
    };
  const finalizeLogin = async (data: any, currentRequestedSlug: string | null) => {
      const { runFinalizeLogin } = await import('../actions/desktopDeferredActions');
      return runFinalizeLogin(data, currentRequestedSlug, { desktopLastTokenCheckTimeRef, desktopVerifiedTokenRef, fetchMyStores, loadData, setAdminTab, setAdminUser, setBannedStores, setCanCreateStore, setIsFirstTimeLogin, setIsPasswordChanged, setLoginForm, setPortalTab, setSettingsForm, setSettingsSubTab, setShowStoreSwitcherModal, setStoreChooserComplianceAlert, setStoreSlug, setToken, setUserStores, setView, showToast });
    };
  const handleMFAVerified = (data: any) => {
      const pending = mfaChallenge;
      setMfaChallenge(null);
      if (!pending || !data?.user) { setLoginError('Respons verifikasi tidak lengkap. Silakan login ulang.'); return; }
      finalizeLogin(data, pending.slug);
    };
  const handleLoginSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const { runHandleLoginSubmit } = await import('../actions/desktopDeferredActions');
      return runHandleLoginSubmit(e, { finalizeLogin, getStoreSlug, loginForm, setLoginError, setLoginFieldErrors, setLoginLoading, setMfaChallenge, setMfaSetupPending });
    };
  const handleFirstPasswordSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const { runHandleFirstPasswordSubmit } = await import('../actions/desktopDeferredActions');
      return runHandleFirstPasswordSubmit(e, { adminUser, firstPasswordForm, setAdminUser, setFirstPasswordError, setFirstPasswordFieldErrors, setFirstPasswordLoading, setIsPasswordChanged, setMfaStepUpAction, setToken });
    };
  const closeAllTransientOverlays = useCallback(() => {
      const {
        activeDetailItemIdRef,
        isDetailActiveRef,
        setActionMenuData,
        setIsDetailActive,
        setSelectedFauna,
        setSelectedNotificationDetail,
        setSelectedTicket,
        setShowCreateStoreModal,
        setShowLightbox,
        setShowPurchaseOptions,
        setShowStoreSwitcherModal,
      } = authLatestRef.current.ctx;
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
      const activeSlug = authLatestRef.current.ctx.storeSlug || getStoreSlug() || '';
      const fromAdmin = authLatestRef.current.ctx.view === 'admin';
      const inPreview = fromAdmin || (typeof window !== 'undefined' && isPreviewPathname(window.location.pathname));
      setView('catalog')
      if (activeSlug && typeof window !== 'undefined') {
        const destPath = inPreview ? buildPreviewStorePath(activeSlug) : buildPublicStorePath(activeSlug);
        window.history.pushState({}, '', destPath);
      }
    }
  const handleLogout = async () => {
      const { runHandleLogout } = await import('../actions/desktopDeferredActions');
      return runHandleLogout({ adminUser, getAuthHeaders, handleUnauthorized, setPortalTab, setShowStoreSwitcherModal, setStoreSlug });
    };
  const handleLogoutRef = useRef(handleLogout);
  useLayoutEffect(() => {
    handleLogoutRef.current = handleLogout;
  });
  const handleStableLogout = useCallback(() => {
      void handleLogoutRef.current();
    }, []);
  const handleProfileUpdate = async (e: React.FormEvent) => {
      e.preventDefault();
      const { runHandleProfileUpdate } = await import('../actions/desktopDeferredActions');
      return runHandleProfileUpdate(e, { adminUser, getAuthHeaders, handleUnauthorized, profileForm, setAdminUser, setIsPasswordChanged, setMfaStepUpAction, setProfileError, setProfileFieldErrors, setProfileForm, setProfileLoading, setProfileSuccess, setToken, showToast });
    };
  const handleSaveBackupPassword = async (e?: React.FormEvent, googleReauthToken?: string) => {
      if (e) e.preventDefault();
      const { runHandleSaveBackupPassword } = await import('../actions/desktopDeferredActions');
      return runHandleSaveBackupPassword(e, {
        adminUser,
        backupPasswordForm,
        profileForm,
        googleReauthToken,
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
      const { runHandleSendProfileBackupOTP } = await import('../actions/desktopDeferredActions');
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
      if (e) e.preventDefault();
      const { runHandleResetProfileBackupPassword } = await import('../actions/desktopDeferredActions');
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
  const handleSettingsSave = async (e?: React.FormEvent, forceConfirmSlug: boolean = false) => {
      if (e) e.preventDefault();
      const { runHandleSettingsSave } = await import('../actions/desktopDeferredActions');
      return runHandleSettingsSave(e, forceConfirmSlug, {
        settings,
        storeSlug,
        settingsSlug,
        settingsForm,
        slugCheckStatus,
        slugCheckMessage,
        settingsSubTab,
        pendingStoreCover,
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
        setPendingStoreCover,
        setPendingStoreLogo,
        setSettingsForm,
        setSettings,
        setToken,
        setStoreSlug,
        setUserStores,
        setAdminUser,
        adminUser,
        desktopLastLoadedSlugRef,
      });
    };

  return {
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
  };
}
