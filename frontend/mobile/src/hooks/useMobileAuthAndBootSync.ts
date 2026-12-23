import { clearClientSessionMarker, formatUnauthorizedSessionMessage, getClientSessionMarker, getClientSessionEpoch, COOKIE_SESSION_MARKER, isPublicAuthOrEntryPathname, markClientSessionActive, hasClientSessionMarker } from '../../../shared/auth/cookieSession';
import { broadcastAuthEvent, clearUserActiveSlug, trySilentCookieRefresh, clearRegistrationDrafts, resolveAuthenticatedRedirect, appendViewParam, subscribeAuthSync } from '../utils/authSync';
import { clearClientAuthStorage } from '../../../shared/auth/authSessionCleanup';
import { isPlatformAdmin, isSuperAdmin } from '../utils/rbac';
import { syncQuotaToLocalStorageCaches, mergeQuotaIntoStoreList, doesQuotaEventMatchActiveSlug, shouldTriggerQuotaRefreshOnFocus, FOCUS_QUOTA_SYNC_COOLDOWN_MS, FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS } from '../../../shared/subscription/quotaSync';
import apiClient, { API_BASE, onApiUnauthorized, onApiStoreBanned } from '../utils/apiClient';
import { isCatalogChooserRoute, resolveActiveStoreSlug, checkIsStoreSuspended, isTokenExpired, type ItemCategoryType, DEFAULT_MASTER_CATEGORIES, cacheLogoAsBase64, type ShopSettings } from '../utils/mobileAppConstants';
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { buildStorefrontNavigationPath, getCustomDomainMeta, isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership';
import { DEFAULT_TIMEZONE } from '../../../shared/timezone/timezoneHelpers';
import { resolveProofImageUrl } from '../utils/mobileSubscriptionHelpers';
import {
  REGISTER_FORM_STORAGE_KEY,
  clearEphemeralRegistrationCredentials,
  hasGoogleRegistrationState,
  hasNonEmptyRegistrationDraft,
  persistSafeRegistrationDraft,
} from '../../../shared/auth/ephemeralRegistrationCredentials';
import { resolvePortalTabPath, hasRegistrationCheckoutDraft } from '../../../shared/navigation/portalTabRoute';
import { resolveSubscriptionSubViewFromLocation } from '../../../shared/subscription/planHelpers';
import { resolveAvailableManualMethods, resolveAvailableAulaaCategories, pickFallbackAulaaChannel } from '../../../shared/finance/checkoutPaymentUtils';
import {
  hasPendingCatalogChooserNotice,
  purgeDeletedCatalogClientState,
  rewriteRenamedSlugInCurrentUrl,
} from '../../../shared/store/catalogLifecycleSync';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import { writeCachedPublicStoreTheme } from '../../../shared/theme/loadingGateTheme';

export function useMobileAuthAndBootSync(ctx: Record<string, any>, fwdRef: React.MutableRefObject<Record<string, any>>) {
  const {
    aboutSubView,
    activeTab,
    adminSubTab,
    adminUser,
    appliedCoupon,
    classFilter,
    crudMode,
    displayLimit,
    editId,
    error,
    fetchCatalogMetrics,
    fetchMyStores,
    fetchServerCatalog,
    filteredFaunas,
    getStoreSlug,
    habitatFilter,
    isCatalogLoading,
    isCreatingTicket,
    isDetailActive,
    isFetchingMore,
    isReservedStoreSlug,
    isSuspendedAccountState,
    liveAulaaMethods,
    loadingMore,
    mobileAccountSubTab,
    mobileApplyQuotaSnapshotRef,
    mobileCheckAuthResponseRef,
    mobileFetchMyQuotaRef,
    mobileFetchSupportTicketsRef,
    mobileHandleStoreBannedEvictionRef,
    mobileLastLoadedSlugRef,
    mobileLastLoadedTimeRef,
    mobileLastQuotaFetchTimeRef,
    mobileSettingsTab,
    mobileSubPageView,
    paymentMethod,
    platformSettings,
    portalTab,
    productTypeFilter,
    registerBillingCycle,
    registerForm,
    registerPlan,
    registerStep,
    search,
    selectedFauna,
    selectedNotification,
    selectedTicket,
    serverPagination,
    setAboutSubView,
    setActionMenuData,
    setActiveTab,
    setAdminItemsRefreshKey,
    setAdminSubTab,
    setAdminUser,
    setArchiveConfirmModal,
    setCatalogMetrics,
    setDynamicFaqs,
    setError,
    setFaunas,
    setInitialProofOrder,
    setInitialProofUrl,
    setInitialSubscriptionOrders,
    setIsAppInitializing,
    setIsDetailActive,
    setIsFirstTimeLogin,
    setIsPasswordChanged,
    setLoading,
    setLoginError,
    setLoginForm,
    setMasterCategories,
    setMasterClasses,
    setMasterHabitats,
    setMasterShippingCoverages,
    setMasterStatuses,
    setPortalTab,
    setSelectedFauna,
    setServerAdminItems,
    setServerCatalogItems,
    setSettings,
    setSettingsForm,
    setShowDiscardConfirmSheet,
    setShowLightbox,
    setShowPurchaseOptions,
    setShareSheetTarget,
    setShowStoreSwitcherModal,
    setStoreChooserComplianceAlert,
    setStoreQuota,
    setStoreSlug,
    setSubscriptionPlans,
    setToken,
    setUserStores,
    setView,
    settings,
    showStoreSwitcherModal,
    showToast,
    sortBy,
    storeSlug,
    storeSlugRef,
    token,
    userStores,
    view,
  } = ctx;
  const latestCtxRef = useRef({ ctx, fwdRef });
  useLayoutEffect(() => {
    latestCtxRef.current = { ctx, fwdRef };
  });

const handleAccountBanned = (msg = 'Akun dan profil katalog Anda telah dinonaktifkan secara permanen oleh platform karena pelanggaran kepatuhan. Sesi login telah dicabut.') => {
    try {
      clearClientSessionMarker();
      localStorage.removeItem('catavor_user');
      localStorage.removeItem('catavor_stores');
      localStorage.removeItem('catavor_banned_stores');
      localStorage.removeItem('catavor_can_create_store');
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
    } catch { }

    applyPublicStoreTheme('navy', { forcePublic: true });
    setToken(null);
    setAdminUser(null);
    setUserStores([]);
    ctx.setBannedStores?.([]);
    ctx.setCanCreateStore?.(true);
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

  const enteredOnPublicAuthPathRef = useRef<boolean>(
    typeof window !== 'undefined' && isPublicAuthOrEntryPathname(window.location.pathname)
  );
  const hasVerifiedSessionOnceRef = useRef<boolean>(false);

  // Reset Auth & Industry-standard session expiration handler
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
          tab: activeTab,
          subTab: adminSubTab,
          settingsTab: mobileSettingsTab
        }));
      } catch { }
    } else {
      try {
        sessionStorage.removeItem('catavor_auth_redirect');
      } catch { }
    }
    clearClientAuthStorage(adminUser?.id);
    clearUserActiveSlug(adminUser?.id);
    applyPublicStoreTheme('navy', { forcePublic: true });
    setToken(null);
    setAdminUser(null);
    setUserStores([]);
    ctx.setBannedStores?.([]);
    ctx.setCanCreateStore?.(true);
    try {
      localStorage.removeItem('catavor_banned_stores');
      localStorage.removeItem('catavor_can_create_store');
    } catch { }
    setStoreQuota(null);
    setIsPasswordChanged(true);
    setActiveTab('admin');
    setAdminSubTab('menu');
    setLoginForm({ email: '', password: '' });
    setLoginError(silentPublicBootUnauth ? null : safeMsg);
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformAdminPath = curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath === '/ops';
    const targetUrl = customRedirectUrl || (isPlatformAdminPath ? '/admin' : (storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}/admin` : '/login'));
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

  // Dedicated Store Banned Eviction Handler (Shows dedicated explanation lock page when viewing /:bannedSlug/admin, else evicts to Catalog Chooser)
  const handleStoreBannedEviction = (bannedSlug?: string, customMessage?: string) => {
    const slugToEvict = (bannedSlug || storeSlug || getStoreSlug() || '').toLowerCase();
    const message = customMessage || `Profil katalog '${slugToEvict}' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform. Anda dapat beralih ke profil katalog Anda yang lain di bawah ini.`;
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isViewingBannedAdmin = Boolean(
      slugToEvict && (curPath.startsWith(`/${slugToEvict}/admin`) || (activeTab === 'admin' && String(storeSlug || '').toLowerCase() === slugToEvict))
    );

    if (isViewingBannedAdmin) {
      ctx.setBannedStores?.((prev: any[]) => {
        const list = Array.isArray(prev) ? prev : [];
        if (list.some((bs: any) => String(bs?.slug || '').toLowerCase() === slugToEvict)) return list;
        return [
          ...list,
          {
            slug: slugToEvict,
            store_title: slugToEvict,
            official_reason: message,
          },
        ];
      });
      setError(null);
      setStoreSlug(slugToEvict);
      setView('tabs');
      setActiveTab('admin');
      setShowStoreSwitcherModal(false);
      fetchMyStores();
      return;
    }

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

    applyPublicStoreTheme('navy', { forcePublic: true });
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

  // Get headers helper (always reads latest rotated token from localStorage first to avoid stale closure 401s)
  const getAuthHeaders = () => {
    const slug = getStoreSlug() || (window.location.pathname.toLowerCase().includes('/admin') && !isPlatformAdmin(adminUser) ? (storeSlug || adminUser?.store_slug) : null);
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
    setUserStores((prev: any) => {
      const { nextStores, changed } = mergeQuotaIntoStoreList(prev, quotaData, syncedSlug);
      return changed ? nextStores : prev;
    });
    if (doesQuotaEventMatchActiveSlug(quotaData, activeCtxSlug)) {
      setStoreQuota(quotaData);
      if (updatedPlanCode) {
        setSettings((prev: any) => (prev.plan === updatedPlanCode ? prev : { ...prev, plan: updatedPlanCode }));
        setSettingsForm((prev: any) => (prev.plan === updatedPlanCode ? prev : { ...prev, plan: updatedPlanCode }));
        setAdminUser((prev: any) => {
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
  useLayoutEffect(() => {
    mobileHandleStoreBannedEvictionRef.current = handleStoreBannedEviction;
    mobileCheckAuthResponseRef.current = checkAuthResponse;
    mobileApplyQuotaSnapshotRef.current = applyMobileQuotaSnapshot;
    mobileFetchMyQuotaRef.current = fetchMyQuota;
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

  const latestAuthHelpersRef = useRef({
    fetchSubscriptionPlans,
    fetchPlatformFaqs,
    fetchMyQuota,
    handleUnauthorized,
    handleStoreBannedEviction,
    handleAccountBanned,
  });
  useLayoutEffect(() => {
    latestAuthHelpersRef.current = {
      fetchSubscriptionPlans,
      fetchPlatformFaqs,
      fetchMyQuota,
      handleUnauthorized,
      handleStoreBannedEviction,
      handleAccountBanned,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPlansUpdated = () => {
      void latestAuthHelpersRef.current.fetchSubscriptionPlans(true);
    };
    const onFaqsUpdated = () => {
      void latestAuthHelpersRef.current.fetchPlatformFaqs();
    };
    window.addEventListener('catavor_plans_updated', onPlansUpdated);
    window.addEventListener('catavor_faqs_updated', onFaqsUpdated);
    return () => {
      window.removeEventListener('catavor_plans_updated', onPlansUpdated);
      window.removeEventListener('catavor_faqs_updated', onFaqsUpdated);
    };
  }, []);

  useEffect(() => {
    void adminUser?.id;
    const c = latestCtxRef.current.ctx;
    const h = latestAuthHelpersRef.current;
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
    const isPublicStorefrontOnly = Boolean(storeSlug) && activeTab !== 'admin' && !isPlatformAdminPath;
    if (!isPublicStorefrontOnly) {
      void h.fetchSubscriptionPlans();
      if (!storeSlug) {
        void h.fetchPlatformFaqs();
      }
    }
    if (token && !isPlatformAdmin(c.adminUser) && !isPlatformAdminPath && !isSuspendedAccountState) {
      void h.fetchMyQuota(true);
      if (activeTab === 'admin') {
        void c.fetchMyStores(true);
      }
    }
  }, [token, storeSlug, activeTab, adminUser?.id, isSuspendedAccountState]);

  // Window Focus & Visibility Passive Revalidation (Mobile)
  // Dua tingkat: >=5 detik segarkan kuota & status toko aktif (anti-stale lintas perangkat);
  // >5 menit resync penuh (tiket/support & notifikasi) bila SSE putus saat tab idle.
  useEffect(() => {
    void activeTab;
    let lastFocusSync = Date.now();

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      const away = now - lastFocusSync;
      if (!shouldTriggerQuotaRefreshOnFocus(lastFocusSync, now, FOCUS_QUOTA_SYNC_COOLDOWN_MS)) return;
      lastFocusSync = now;

      const c = latestCtxRef.current.ctx;
      const h = latestAuthHelpersRef.current;
      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isPlatformAdminPath = !isCatalogChooserRoute(curPath) && (curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath.startsWith('/platform/') || curPath === '/ops' || curPath.startsWith('/ops/'));
      const liveToken = token || (getClientSessionMarker());
      const canSync = liveToken && !isPlatformAdmin(c.adminUser) && !isPlatformAdminPath && !isSuspendedAccountState && !checkIsStoreSuspended(storeSlug);
      if (!canSync) return;

      void h.fetchMyQuota(true);
      void c.fetchMyStores(true);

      if (away > FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS) {
        if (typeof c.mobileCheckTokenValidityRef.current === 'function') {
          c.mobileCheckTokenValidityRef.current(true);
        }
        if (c.adminSubTab === 'help') {
          void c.fetchSupportTickets(true, c.ticketPage);
        }
        void c.fetchNotificationsFromBackend(1, false);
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
      latestAuthHelpersRef.current.handleUnauthorized(msg);
    });
    return unsub;
  }, []);

  // Global API Store Banned session interception
  useEffect(() => {
    const unsub = onApiStoreBanned((payload) => {
      latestAuthHelpersRef.current.handleStoreBannedEviction(payload.bannedSlug, payload.message);
    });
    return unsub;
  }, []);

  const loadDataRef = useRef<(overrideSlug?: string) => Promise<void> | void>(() => {});

  // Proactive token verification & expired session check (Throttled 60 detik untuk efisiensi resource)
  useEffect(() => {
    const THROTTLE_MS = 60000; // Minimal jeda 60 detik antar verifikasi token di background

    const checkTokenValidity = async (force: boolean = false) => {
      const c = latestCtxRef.current.ctx;
      const h = latestAuthHelpersRef.current;
      const now = Date.now();
      if (!force && now - c.mobileLastTokenCheckTimeRef.current < THROTTLE_MS) return;

      const epochAtVerify = getClientSessionEpoch();
      let currentToken = getClientSessionMarker() || token;
      if (!currentToken) return;

      // Anti-loop safeguard: Hindari verifikasi berulang pada token yang sama jika baru diverifikasi < THROTTLE_MS
      if (c.mobileVerifiedTokenRef.current === currentToken && !force && (now - c.mobileLastTokenCheckTimeRef.current < THROTTLE_MS)) {
        return;
      }

      if (isTokenExpired(currentToken)) {
        const refreshed = await trySilentCookieRefresh();
        if (!refreshed) {
          h.handleUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
          return;
        }
        currentToken = refreshed;
        c.setToken(COOKIE_SESSION_MARKER);
      }

      c.mobileLastTokenCheckTimeRef.current = now;
      c.mobileVerifiedTokenRef.current = currentToken;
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
          c.setToken(COOKIE_SESSION_MARKER);
          broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
        }

        if (res.status === 403) {
          const data = await res.json().catch(() => ({}));
          if (data?.code === 'ACCOUNT_BANNED' || data?.code === 'USER_BLACKLISTED' || data?.code === 'ALL_STORES_BANNED') {
            h.handleAccountBanned(data?.message);
            return;
          }
        } else if (res.status === 401) {
          if (getClientSessionEpoch() !== epochAtVerify) {
            c.setToken(COOKIE_SESSION_MARKER);
            return;
          }
          const data = await res.json().catch(() => ({}));
          const msg = data.code === 'TOKEN_EXPIRED'
            ? 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.'
            : 'Sesi login tidak valid. Silakan login kembali.';
          h.handleUnauthorized(msg);
        } else if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.success) {
            hasVerifiedSessionOnceRef.current = true;
            if (data.stores && Array.isArray(data.stores)) {
              c.setUserStores((prev: any) => {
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

              if (Array.isArray(data.banned_stores)) {
                c.setBannedStores?.(data.banned_stores);
                try {
                  localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
                } catch { }
              }
              if (typeof data.can_create_store === 'boolean') {
                c.setCanCreateStore?.(data.can_create_store);
                try {
                  localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false');
                } catch { }
              }

              // Active store eviction check: If current active store was banned/removed
              const activeSlug = (c.storeSlugRef.current || resolveActiveStoreSlug() || c.getStoreSlug() || '').toLowerCase();
              if (activeSlug && !c.isReservedStoreSlug(activeSlug)) {
                const stillExists = data.stores.some((s: any) => s.slug?.toLowerCase() === activeSlug);
                const isKnownBanned = Array.isArray(data.banned_stores) && data.banned_stores.some((bs: any) => String(bs?.slug || '').toLowerCase() === activeSlug);
                const curPathNow = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
                const viewingBannedAdmin = isKnownBanned && (curPathNow.startsWith(`/${activeSlug}/admin`) || c.activeTab === 'admin');
                if (!stillExists && !viewingBannedAdmin) {
                  h.handleStoreBannedEviction(activeSlug);
                  return;
                }
              }
            }
            if (Array.isArray(data.banned_stores)) {
              c.setBannedStores?.(data.banned_stores);
              try {
                localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
              } catch { }
            }
            if (typeof data.can_create_store === 'boolean') {
              c.setCanCreateStore?.(data.can_create_store);
              try {
                localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false');
              } catch { }
            }
            if (data.user) {
              c.setAdminUser((prev: any) => {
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
              c.setIsPasswordChanged(isPassChanged);
              localStorage.setItem('catavor_password_changed', isPassChanged ? 'true' : 'false');
            }
          }
        }
      } catch {
        // Network offline or error - do not force logout on temporary network drop
      }
    };

    const initCtx = latestCtxRef.current.ctx;
    if (token) {
      const now = Date.now();
      if (initCtx.mobileVerifiedTokenRef.current !== token || now - initCtx.mobileLastTokenCheckTimeRef.current >= THROTTLE_MS) {
        void checkTokenValidity(false);
      }
    }

    // Ekspos ke effect resync idle (>5 menit) yang dideklarasikan lebih awal.
    initCtx.mobileCheckTokenValidityRef.current = (force?: boolean) => {
      void checkTokenValidity(force === true);
    };

    const handleVisibilityOrFocus = () => {
      const c = latestCtxRef.current.ctx;
      if (document.visibilityState === 'visible') {
        const storedToken = getClientSessionMarker();
        if (storedToken && !isTokenExpired(storedToken)) {
          if (storedToken !== token) {
            c.setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) c.setAdminUser(parsedUser);
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try { c.setUserStores(JSON.parse(rawStores)); } catch { }
            }
          }
          const currentP = window.location.pathname.toLowerCase();
          const isCustomHost = Boolean(getCustomDomainMeta().slug);
          const isOnPlatformRoute = currentP === '/admin' || currentP.startsWith('/admin/') || currentP === '/platform' || currentP.startsWith('/platform/') || currentP === '/ops' || currentP.startsWith('/ops/');
          const isGenericAuthOrRoot = currentP === '/login' || currentP.endsWith('/login') || c.portalTabRef.current === 'login' || ((currentP === '/' || currentP === '') && !isCustomHost) || isOnPlatformRoute || currentP === '/catalogs' || currentP === '/register' || currentP.startsWith('/register/') || currentP === '/checkout' || currentP.startsWith('/checkout/') || c.portalTabRef.current === 'register' || c.portalTabRef.current === 'checkout';
          if (isGenericAuthOrRoot) {
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = c.adminUserRef.current;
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
                c.setView('tabs');
                c.setActiveTab('admin');
                c.setStoreSlug(null);
                c.setPortalTab('home');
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
                userStoresList = userStoresList.filter((s: any) => s && s.slug && !c.isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
                const fallbackSlug = userStoresList[0]?.slug || (parsedUser as any)?.store_slug || localStorage.getItem('catavor_active_slug');
                if (fallbackSlug) {
                  const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                  c.setStoreSlug(fallbackSlug);
                  c.setView('tabs');
                  c.setActiveTab('admin');
                  c.setAdminSubTab('menu');
                  c.setPortalTab('home');
                  window.history.replaceState({}, '', targetUrl);
                  loadDataRef.current(fallbackSlug);
                } else {
                  c.setStoreSlug(null);
                  c.setShowStoreSwitcherModal(true);
                  c.setPortalTab('home');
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
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !c.isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
                const singleSlug = userStoresList[0].slug;
                const targetUrl = appendViewParam(`/${singleSlug}/admin`);
                c.setStoreSlug(singleSlug);
                c.setView('tabs');
                c.setActiveTab('admin');
                c.setAdminSubTab('menu');
                c.setPortalTab('home');
                window.history.replaceState({}, '', targetUrl);
                loadDataRef.current(singleSlug);
              } else {
                c.setStoreSlug(null);
                c.setShowStoreSwitcherModal(true);
                c.setPortalTab('home');
                window.history.replaceState({}, '', appendViewParam('/catalogs'));
              }
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              c.setStoreSlug(targetSlug);
              c.setView('tabs');
              c.setActiveTab('admin');
              c.setAdminSubTab('menu');
              c.setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
              loadDataRef.current(targetSlug);
            }
            return;
          }
          void checkTokenValidity(false);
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
      const c = latestCtxRef.current.ctx;
      const h = latestAuthHelpersRef.current;
      if (event.type === 'LOGOUT') {
        if (token) {
          const isStaff = isPlatformAdmin(c.adminUser) || isSuperAdmin(c.adminUser);
          const targetUrl = event.explicit === true ? (isStaff ? '/admin' : '/login') : undefined;
          if (event.explicit === true && !isStaff) {
            c.setStoreSlug(null);
            c.setPortalTab('login');
          }
          // Pass shouldBroadcast = false so this tab DOES NOT re-broadcast LOGOUT back to other tabs!
          h.handleUnauthorized('Sesi akun telah keluar dari tab lain.', false, false, targetUrl);
        }
      } else if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          if (storedToken !== token) {
            c.setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) c.setAdminUser(parsedUser);
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try { c.setUserStores(JSON.parse(rawStores)); } catch { }
            }
          }

          const currentP = window.location.pathname.toLowerCase();
          const isCustomHost = Boolean(getCustomDomainMeta().slug);
          const isOnPlatformRoute = currentP === '/admin' || currentP.startsWith('/admin/') || currentP === '/platform' || currentP.startsWith('/platform/') || currentP === '/ops' || currentP.startsWith('/ops/');
          const isGenericAuthOrRoot = currentP === '/login' || currentP.endsWith('/login') || portalTab === 'login' || ((currentP === '/' || currentP === '') && !isCustomHost) || isOnPlatformRoute || currentP === '/catalogs' || currentP === '/register' || currentP.startsWith('/register/') || currentP === '/checkout' || currentP.startsWith('/checkout/') || portalTab === 'register' || portalTab === 'checkout';
          if (isGenericAuthOrRoot) {
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = c.adminUser;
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
                c.setView('tabs');
                c.setActiveTab('admin');
                c.setStoreSlug(null);
                c.setPortalTab('home');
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
                userStoresList = userStoresList.filter((s: any) => s && s.slug && !c.isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
                const fallbackSlug = userStoresList[0]?.slug || (parsedUser as any)?.store_slug || localStorage.getItem('catavor_active_slug');
                if (fallbackSlug) {
                  const targetUrl = appendViewParam(`/${fallbackSlug}/admin`);
                  c.setStoreSlug(fallbackSlug);
                  c.setView('tabs');
                  c.setActiveTab('admin');
                  c.setAdminSubTab('menu');
                  c.setPortalTab('home');
                  window.history.replaceState({}, '', targetUrl);
                  loadDataRef.current(fallbackSlug);
                } else {
                  c.setStoreSlug(null);
                  c.setShowStoreSwitcherModal(true);
                  c.setPortalTab('home');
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
              userStoresList = userStoresList.filter((s: any) => s && s.slug && !c.isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
              if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
                const singleSlug = userStoresList[0].slug;
                const targetUrl = appendViewParam(`/${singleSlug}/admin`);
                c.setStoreSlug(singleSlug);
                c.setView('tabs');
                c.setActiveTab('admin');
                c.setAdminSubTab('menu');
                c.setPortalTab('home');
                window.history.replaceState({}, '', targetUrl);
                loadDataRef.current(singleSlug);
              } else {
                c.setStoreSlug(null);
                c.setShowStoreSwitcherModal(true);
                c.setPortalTab('home');
                window.history.replaceState({}, '', appendViewParam('/catalogs'));
              }
            } else {
              const targetSlug = pathOnly.replace(/^\//, '').replace(/\/admin.*$/, '');
              c.setStoreSlug(targetSlug);
              c.setView('tabs');
              c.setActiveTab('admin');
              c.setAdminSubTab('menu');
              c.setPortalTab('home');
              window.history.replaceState({}, '', redirectUrl);
              loadDataRef.current(targetSlug);
            }
            c.showToast('Sesi akun terhubung dari tab lain.', 'success');
          } else if (storedToken !== token) {
            c.showToast('Sesi akun telah diperbarui di tab lain.', 'info');
          }
          const rawToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
          if (c.mobileFetchMyQuotaRef.current) {
            c.mobileFetchMyQuotaRef.current(true);
          }
          if (rawToken) {
            void c.fetchMyStores(true);
          }
        }
      } else if (event.type === 'STORE_CHANGED') {
        if ((event.token || hasClientSessionMarker()) && !token) {
          markClientSessionActive();
          c.setToken(COOKIE_SESSION_MARKER);
        }
        if (event.slug && event.slug !== storeSlug) {
          const rawUser = localStorage.getItem('catavor_user');
          if (rawUser) {
            try {
              const u = JSON.parse(rawUser);
              if (String(u?.id) === String(event.userId)) {
                apiClient.invalidate();
                invalidateStoreProfileCache();
                mobileLastLoadedSlugRef.current = '';
                try {
                  sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                  sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                  sessionStorage.removeItem('catavor_active_notification_id');
                  sessionStorage.removeItem('catavor_active_notification_data');
                } catch { }
                c.setAdminUser(u);
                c.setFaunas?.([]);
                c.setServerAdminItems?.(null);
                c.setServerCatalogItems?.([]);
                c.setSelectedFauna?.(null);
                c.setIsDetailActive?.(false);
                c.setStoreQuota?.(null);
                c.setCatalogMetrics?.(null);
                c.setPendingStoreLogo?.(null);
                c.setPendingStoreCover?.(null);
                c.setSettingsFieldErrors?.({});
                c.setSettingsSuccess?.(null);
                c.setShowSlugConfirmModal?.(false);
                c.setAnalyticsData?.(null);
                c.setTickets?.([]);
                c.setSelectedTicket?.(null);
                c.resetCrudState?.();
                c.setStoreSlug(event.slug);
                loadDataRef.current(event.slug);
                c.showToast(`Profil katalog disinkronkan ke "${event.slug}" dari tab lain`, 'info');
              }
            } catch { }
          }
        }
      }
    });

    return () => unsubscribe();
  }, [token, storeSlug, portalTab, mobileLastLoadedSlugRef]);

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
    setMasterCategories(() => {
      const merged: Record<ItemCategoryType, string[]> = { ...DEFAULT_MASTER_CATEGORIES };
      const rawMap = storePayload.master_categories;
      if (rawMap && typeof rawMap === 'object') {
        (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(type => {
          const storeList = rawMap[type];
          if (Array.isArray(storeList) && storeList.length > 0) {
            merged[type] = Array.from(new Set([...(DEFAULT_MASTER_CATEGORIES[type as ItemCategoryType] || []), ...storeList]));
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

    const recoverMissingMobileAdminStore = async (missingSlug?: string | null, errCode?: string): Promise<boolean> => {
      if (!missingSlug || isReservedStoreSlug(missingSlug)) return false;
      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      const isOnAdminRoute = curPath.includes('/admin') || (view === 'tabs' && activeTab === 'admin');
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
              ctx.setBannedStores?.(vData.banned_stores);
              try {
                localStorage.setItem('catavor_banned_stores', JSON.stringify(vData.banned_stores));
              } catch { }
            }
            if (typeof vData.can_create_store === 'boolean') {
              ctx.setCanCreateStore?.(vData.can_create_store);
              try {
                localStorage.setItem('catavor_can_create_store', vData.can_create_store ? 'true' : 'false');
              } catch { }
            }
            if (matchedBanned) {
              if (vData.user) {
                setAdminUser({ ...vData.user, store_slug: matchedBanned.slug, stores: remaining });
              }
              setError(null);
              setFaunas([]);
              setServerAdminItems?.(null);
              setServerCatalogItems?.([]);
              setSelectedFauna(null);
              setIsDetailActive(false);
              mobileLastLoadedSlugRef.current = String(matchedBanned.slug || '').toLowerCase();
              setStoreSlug(matchedBanned.slug);
              setPortalTab('home');
              setView('tabs');
              setActiveTab('admin');
              setShowStoreSwitcherModal(false);
              setLoading(false);
              return true;
            }
            if (errCode !== 'STORE_BANNED') {
              const renamedSlug = rewriteRenamedSlugInCurrentUrl(missingSlug);
              if (renamedSlug && renamedSlug.toLowerCase() !== String(missingSlug || '').toLowerCase()) {
                setError(null);
                mobileLastLoadedSlugRef.current = renamedSlug.toLowerCase();
                setStoreSlug(renamedSlug);
                setShowStoreSwitcherModal(false);
                setLoading(false);
                await loadData(renamedSlug);
                return true;
              }
            }
            const notice = purgeDeletedCatalogClientState({
              deletedSlug: missingSlug,
              remainingStores: remaining,
              userId: vData?.user?.id || adminUser?.id,
              reason: 'not_found',
            });
            if (vData.user) {
              setAdminUser({ ...vData.user, store_slug: '', stores: remaining });
            }
            setError(null);
            setFaunas([]);
            setServerAdminItems?.(null);
            setServerCatalogItems?.([]);
            setSelectedFauna(null);
            setIsDetailActive(false);
            mobileLastLoadedSlugRef.current = '';
            applyPublicStoreTheme('navy', { forcePublic: true });
            setStoreSlug(null);
            setPortalTab('home');
            setView('tabs');
            setActiveTab('catalog');
            setIsFirstTimeLogin?.(true);
            setStoreChooserComplianceAlert(
              errCode === 'STORE_BANNED'
                ? {
                    type: 'banned',
                    message: `Profil katalog '${missingSlug}' tidak dapat diakses atau telah dinonaktifkan oleh Tim Kepatuhan. Rincian telah dikirimkan ke email akun Anda. Anda dapat melanjutkan pengelolaan profil katalog Anda yang lain di bawah ini.`,
                    bannedSlug: missingSlug,
                  }
                : notice
            );
            window.history.replaceState({ chooser: true }, '', appendViewParam('/catalogs'));
            setShowStoreSwitcherModal(true);
            return true;
          }
        }
      } catch { }
      return false;
    };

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
        const curBootPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        const isBootPreview = isPreviewPathname(curBootPath);
        const isBootAdmin = curBootPath.includes('/admin') || activeTab === 'admin';
        if (isBootAdmin && verifyStoreOwnershipForSlug({ slug, token, adminUser, userStores })) {
          try { localStorage.setItem('catavor_active_slug', slug); } catch { }
        }
        const profileScopeParam = isBootPreview ? '?scope=preview' : (!isBootAdmin ? '?scope=public' : '');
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
                store_cover_url: store.store_cover_url || '',
                store_cover_position: store.store_cover_position || 'center',
                store_theme: store.store_theme || 'navy',
                theme_config: store.theme_config || null,
                custom_domain: store.custom_domain || null,
                custom_domain_status: store.custom_domain_status || '',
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
            id: store.id,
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
            store_cover_url: store.store_cover_url || '',
            store_cover_position: store.store_cover_position || 'center',
            store_theme: store.store_theme || 'navy',
            theme_config: store.theme_config || null,
            custom_domain: store.custom_domain || null,
            custom_domain_status: store.custom_domain_status || '',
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

          // Keep canonical /storage/... URL in settings & settingsForm while priming 0ms base64 cache for Loading Gate only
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
            setAdminItemsRefreshKey((prev: any) => prev + 1);
          }
        } else {
          const recovered = await recoverMissingMobileAdminStore(slug, settingsData?.code);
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
          } catch { }
          applyPublicStoreTheme('navy', { forcePublic: true });
          setError(settingsData?.message || 'Katalog / Store tidak ditemukan.');
        }
      }
    } catch (err: any) {
      console.error(err);
      if (err?.status === 404 || err?.statusCode === 404 || err?.code === 'STORE_BANNED' || err?.message?.toLowerCase().includes('tidak ditemukan') || err?.message?.toLowerCase().includes('dinonaktifkan') || err?.message?.includes('404')) {
        const recovered = await recoverMissingMobileAdminStore(slug, err?.code);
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

  // Share store link (opens Unified Share Bottom Sheet on public storefront; Admin Share page in admin)
  const handleShareStore = () => {
    const slug = storeSlug || getStoreSlug();
    if (activeTab === 'admin') {
      setAdminSubTab('share');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/admin/share`);
      }
    } else if (setShareSheetTarget) {
      setShareSheetTarget({ kind: 'store' });
    } else {
      setActiveTab('about');
      setAboutSubView('qrcode');
      if (slug) {
        window.history.pushState({}, '', `/${slug}/about/share`);
      }
    }
  };

  // Share specific catalog item via Unified Share Bottom Sheet
  const handleShareItem = (item: any) => {
    if (!item) return;
    if (setShareSheetTarget) {
      setShareSheetTarget({ kind: 'item', item });
      return;
    }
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
    void storeSlug;
    const { ctx: c, fwdRef: f } = latestCtxRef.current;
    const rawItemId = c.activeDetailItemIdRef.current || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('item') : null);
    if (!rawItemId) return;
    const targetId = parseInt(rawItemId, 10);
    if (isNaN(targetId) || targetId <= 0) return;

    const localPool = [...c.serverCatalogItems, ...(c.serverAdminItems || []), ...c.faunas];
    const foundLocal = localPool.find(item => item && item.id === targetId);
    if (foundLocal) {
      c.setSelectedFauna(foundLocal);
      c.setIsDetailActive(true);
      c.activeDetailItemIdRef.current = String(foundLocal.id);
    }

    // Direct fetch detail + recommendations cleanly
    f.current.openDetailsSheet(targetId);
  }, [storeSlug]);

  useLayoutEffect(() => {
    loadDataRef.current = loadData;
  });

  // Trigger loading store data
  useEffect(() => {
    void storeSlug;
    void loadDataRef.current();
  }, [storeSlug])

  // Sync activeTab state, admin sub-tab, sub-sub-paths, settings section, and open views/modals to browser URL
  useEffect(() => {
    const c = latestCtxRef.current.ctx;
    if (!storeSlug || error || isInvalidRoute() || showStoreSwitcherModal) return;
    const path = window.location.pathname.toLowerCase();
    if (isCatalogChooserRoute(path)) return;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
    if (isPlatformAdmin(c.adminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;

    const isAdminFlow = view === 'product-type-selector' || view === 'fauna-editor' || activeTab === 'admin';
    const inPreviewRoute = isPreviewPathname(path);
    let targetPath = isAdminFlow
      ? `/${storeSlug}`
      : buildStorefrontNavigationPath(storeSlug, '', { isPreview: inPreviewRoute });
    const params = new URLSearchParams();

    if (view === 'product-type-selector') {
      targetPath += `/admin/items/create`;
    } else if (view === 'fauna-editor') {
      const prodType = c.crudForm.product_type || 'physical';
      if (crudMode === 'edit' && editId) {
        targetPath += `/admin/items/edit/${prodType}/${editId}`;
      } else {
        targetPath += `/admin/items/create/${prodType}`;
      }
    } else if (activeTab === 'admin') {
      if (!c.token) {
        if (path.endsWith('/login') || path.startsWith('/login/')) {
          return;
        }
        targetPath += `/login`;
      } else if (isSuspendedAccountState) {
        if (adminSubTab === 'help') {
          targetPath += `/admin/appeal`;
        } else {
          targetPath += `/admin`;
        }
      } else if (adminSubTab === 'items') {
        const curP = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        const curQ = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const isInitialCrudUrl = c.isInitialLoadRef.current && (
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
        const resolvedLocView = typeof window !== 'undefined' ? resolveSubscriptionSubViewFromLocation(window.location) : 'plans';
        const curOrder = curQ?.get('order');
        const curProof = curQ?.get('proof');
        if (mobileSubPageView === 'orders' || resolvedLocView === 'orders' || curOrder || curProof) {
          params.set('view', 'orders');
          if (curOrder) params.set('order', curOrder);
          if (curProof) params.set('proof', curProof);
        } else if (mobileSubPageView === 'checkout' || resolvedLocView === 'checkout') {
          params.set('view', 'checkout');
          if (curQ?.get('plan')) params.set('plan', curQ.get('plan')!);
          if (curQ?.get('type')) params.set('type', curQ.get('type')!);
        } else if (mobileSubPageView === 'downgrade_confirm' || resolvedLocView === 'downgrade_confirm') {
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
        targetPath = buildStorefrontNavigationPath(storeSlug, '/about/share', { isPreview: inPreviewRoute });
      } else {
        targetPath = buildStorefrontNavigationPath(storeSlug, '/about', { isPreview: inPreviewRoute });
      }
    } else if (activeTab === 'sightings') {
      targetPath = buildStorefrontNavigationPath(storeSlug, '/sightings', { isPreview: inPreviewRoute });
    }
    if (!isAdminFlow && !targetPath) {
      targetPath = '/';
    }

    const activeItemId = (selectedFauna && selectedFauna.id !== undefined && selectedFauna.id !== null)
      ? String(selectedFauna.id)
      : (isDetailActive && c.activeDetailItemIdRef.current ? c.activeDetailItemIdRef.current : null);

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
      const isUserInitiated = c.isUserNavRef.current && !c.isPopStateRef.current && !c.isInitialLoadRef.current;
      if (c.isPopStateRef.current || !isUserInitiated || (samePath && samePrimaryQuery)) {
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
    if (c.isPopStateRef.current) {
      c.isPopStateRef.current = false;
    }
    if (c.isInitialLoadRef.current) {
      c.isInitialLoadRef.current = false;
    }
    c.isUserNavRef.current = false;
  }, [activeTab, aboutSubView, isSuspendedAccountState, adminSubTab, isCreatingTicket, mobileSettingsTab, mobileAccountSubTab, crudMode, editId, view, isDetailActive, selectedFauna, selectedTicket, selectedNotification, storeSlug, error, showStoreSwitcherModal, mobileSubPageView]);

  // Auto-redirect or recovery if authenticated user lands on /login (Mobile)
  useEffect(() => {
    if (portalTab === 'login' && token) {
      const dest = resolveAuthenticatedRedirect(adminUser);
      window.location.replace(dest);
    }
  }, [portalTab, token, adminUser]);

  // Sync Onboarding & Portal State to Industry Standard Clean URLs in Mobile (/ , /login , /register/step-X)
  const prevPortalTabForRegResetRef = useRef(portalTab);
  useEffect(() => {
    const c = latestCtxRef.current.ctx;
    const path = window.location.pathname.toLowerCase();
    if (storeSlug || error || isInvalidRoute() || isCatalogChooserRoute(path) || c.showStoreSwitcherModal) return;
    if (c.token && (c.activeTab === 'admin' || path.includes('/admin'))) return;
    if (path === '/admin' || path.startsWith('/admin/') || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/')) return;
    if (c.token && isPlatformAdmin(c.adminUser) && (!storeSlug || path === '/admin' || path.startsWith('/admin/'))) return;

    const prevTab = prevPortalTabForRegResetRef.current;
    prevPortalTabForRegResetRef.current = portalTab;
    const isPolicyTab = ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab);
    const isPolicyReturningToRegister = isPolicyTab && sessionStorage.getItem('catavor_policy_return_tab') === 'register';
    const inRegisterFlow = portalTab === 'register' || portalTab === 'checkout' || isPolicyReturningToRegister;
    const wasInRegisterFlow = prevTab === 'register' || prevTab === 'checkout';

    if (wasInRegisterFlow && !inRegisterFlow && (hasNonEmptyRegistrationDraft(registerForm) || hasGoogleRegistrationState(registerForm))) {
      c.resetRegisterFormState?.();
    } else if (inRegisterFlow) {
      sessionStorage.setItem('catavor_portal_tab', portalTab);
      sessionStorage.setItem('catavor_register_step', String(registerStep ?? 1));
      sessionStorage.setItem('catavor_register_plan', registerPlan);
      sessionStorage.setItem('catavor_register_billing', registerBillingCycle);
      if (hasNonEmptyRegistrationDraft(registerForm)) {
        persistSafeRegistrationDraft(registerForm);
      } else {
        try {
          sessionStorage.removeItem(REGISTER_FORM_STORAGE_KEY);
        } catch {}
        clearEphemeralRegistrationCredentials();
      }
      if (appliedCoupon) {
        sessionStorage.setItem('catavor_applied_coupon', JSON.stringify(appliedCoupon));
      } else {
        sessionStorage.removeItem('catavor_applied_coupon');
      }
      sessionStorage.setItem('catavor_payment_method', paymentMethod);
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
      const isUserInitiated = c.isUserNavRef.current && !c.isPopStateRef.current && !c.isInitialLoadRef.current;
      if (c.isPopStateRef.current || !isUserInitiated) {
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
    if (c.isPopStateRef.current) {
      c.isPopStateRef.current = false;
    }
    if (c.isInitialLoadRef.current) {
      c.isInitialLoadRef.current = false;
    }
    c.isUserNavRef.current = false;
  }, [portalTab, registerStep, registerPlan, registerBillingCycle, appliedCoupon, paymentMethod, registerForm, storeSlug, error]);

  useEffect(() => {
    const c = latestCtxRef.current.ctx;
    const mergedSettings = { ...(settings || {}), ...platformSettings };
    const availableManual = resolveAvailableManualMethods(mergedSettings);
    if (!availableManual.includes(c.paymentMethod)) {
      c.setPaymentMethod(availableManual[0]);
    }
    const availability = resolveAvailableAulaaCategories(mergedSettings, liveAulaaMethods);
    const nextChannel = pickFallbackAulaaChannel(c.mobileAulaaChannel, availability, liveAulaaMethods);
    if (nextChannel !== c.mobileAulaaChannel) {
      c.setMobileAulaaChannel(nextChannel);
    }
  }, [settings, platformSettings, liveAulaaMethods]);

  // Reset displayLimit on search or filter change
  useEffect(() => {
    void search;
    void classFilter;
    void habitatFilter;
    void productTypeFilter;
    void sortBy;
    latestCtxRef.current.ctx.setDisplayLimit(10);
  }, [search, classFilter, habitatFilter, productTypeFilter, sortBy])

  // Responsive Infinite scroll event listener (Server-Side for public catalog, Client-Side for fallback)
  useEffect(() => {
    const handleScroll = () => {
      const c = latestCtxRef.current.ctx;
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
        c.setLoadingMore(true);
        setTimeout(() => {
          latestCtxRef.current.ctx.setDisplayLimit((prev: any) => Math.min(prev + 10, filteredFaunas.length));
          latestCtxRef.current.ctx.setLoadingMore(false);
        }, 350);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [view, activeTab, isDetailActive, isFetchingMore, isCatalogLoading, serverPagination, fetchServerCatalog, loadingMore, displayLimit, filteredFaunas.length]);

  return {
    checkAuthResponse,
    fetchMyQuota,
    getAuthHeaders,
    handleShareItem,
    handleShareStore,
    handleStoreBannedEviction,
    handleUnauthorized,
    loadData,
    syncMasterOptionsFromStore,
  };
}
