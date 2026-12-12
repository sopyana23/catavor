import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { clearClientSessionMarker, getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { hasGoogleRegistrationState } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { resolveForgotPasswordEntryRoute } from '../../../shared/auth/forgotPassword';
import { getCustomDomainMeta, isPreviewPathname, parsePublicStoreSubroute } from '../../../shared/custom-domain/hostContext';
import { isBillingOrdersLocation } from '../../../shared/subscription/planHelpers';
import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags';
import { hasPendingCatalogChooserNotice, readCatalogChooserNotice } from '../../../shared/store/catalogLifecycleSync';
import apiClient from '../utils/apiClient';
import { INITIAL_TICKETS, isCatalogChooserRoute, isReservedStoreSlug, isTokenExpired, resolveActiveStoreSlug } from '../utils/appRouteHelpers';
import { appendViewParam, clearRegistrationDrafts, resolveAuthenticatedRedirect } from '../utils/authSync';
import { isPlatformAdmin } from '../utils/rbac';
import {
  applyMerchantAdminTheme,
  applyPublicStoreTheme,
  type MerchantAdminThemeMode,
} from '../../../shared/theme/merchantAdminTheme';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export function useDesktopRouteSync(ctx: {
  activeDetailItemIdRef: React.MutableRefObject<any>;
  adminTab: any;
  adminUser: any;
  analyticsPeriod: any;
  merchantAdminThemeMode?: MerchantAdminThemeMode;
  crudForm: any;
  editId: any;
  faunas: any[];
  fetchActivityLogs: (...args: any[]) => any;
  fetchAnalytics: (...args: any[]) => any;
  fetchMyStores: (...args: any[]) => any;
  fetchTicketDetails: (...args: any[]) => any;
  getStoreSlug: (...args: any[]) => any;
  handleCloseDetail: (...args: any[]) => any;
  isDetailActiveRef: React.MutableRefObject<any>;
  isPopStateRef: React.MutableRefObject<any>;
  loading: any;
  resetCrudState: (...args: any[]) => any;
  selectedFauna: any;
  selectedTicket: any;
  serverAdminItems: any;
  serverCatalogItems: any[];
  setActivePublicTab: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setAdminUser: FlexibleSetter;
  setCrudForm: FlexibleSetter;
  setCrudMode: FlexibleSetter;
  setEditId: FlexibleSetter;
  setForgotEmail: FlexibleSetter;
  setForgotOtpPrefill: FlexibleSetter;
  setForgotPasswordStep: FlexibleSetter;
  setIsDetailActive: FlexibleSetter;
  setIsFirstTimeLogin: FlexibleSetter;
  setIsPasswordChanged: FlexibleSetter;
  setMasterCategoryContextTab: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  setProfileSubTab: FlexibleSetter;
  setRegisterBillingCycle: FlexibleSetter;
  setRegisterPlan: FlexibleSetter;
  setRegisterStep: FlexibleSetter;
  setSelectedFauna: FlexibleSetter;
  setSelectedTicket: FlexibleSetter;
  setSettingsSubTab: (...args: any[]) => any;
  setShowCrudModal: FlexibleSetter;
  setShowForgotPasswordModal: FlexibleSetter;
  setShowQRModal: FlexibleSetter;
  setShowStoreSwitcherModal: FlexibleSetter;
  setStoreChooserComplianceAlert: FlexibleSetter;
  setStoreSlug: FlexibleSetter;
  setToken: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  settingsForm: any;
  settingsSubTab: any;
  showCrudModal: any;
  showStoreSwitcherModal: any;
  showToast: (...args: any[]) => any;
  storeSlug: any;
  token: any;
  userStores: any[];
  view: any;
}, fwdRef: React.MutableRefObject<any>) {
  const { adminTab, adminUser, faunas, merchantAdminThemeMode, selectedTicket, settings, settingsSubTab, showCrudModal, storeSlug, token, view } = ctx;
  const latestRef = useRef({ ctx, fwdRef });
  useLayoutEffect(() => {
    latestRef.current = { ctx, fwdRef };
  });

  useEffect(() => {
      const currentPath = window.location.pathname.toLowerCase();
      const isPlatformRoute =
        !isCatalogChooserRoute(currentPath) &&
        (currentPath === '/admin' ||
          currentPath.startsWith('/admin/') ||
          currentPath === '/platform' ||
          currentPath.startsWith('/platform/') ||
          currentPath === '/ops' ||
          currentPath.startsWith('/ops/'));
      if (isPlatformRoute) return;

      const currentActiveSlug = storeSlug || latestRef.current.ctx.getStoreSlug();
      const hasActiveAuthSession = Boolean(token);
      if (view === 'admin' && currentActiveSlug && hasActiveAuthSession) {
        document.body.removeAttribute('data-login-surface');
        applyMerchantAdminTheme(merchantAdminThemeMode);
        return;
      }
      if (currentActiveSlug) {
        if (view === 'admin' && !hasActiveAuthSession) {
          document.body.setAttribute('data-login-surface', 'true');
        } else {
          document.body.removeAttribute('data-login-surface');
        }
        const activeTheme = (settings as any)?.store_theme || adminUser?.store_theme || 'navy';
        const activeThemeConfig = (settings as any)?.theme_config || null;
        applyPublicStoreTheme(activeTheme, { isAdminActive: false, forcePublic: true, themeConfig: activeThemeConfig });
      } else {
        document.body.removeAttribute('data-login-surface');
        applyPublicStoreTheme('navy', { isAdminActive: false, forcePublic: true, clearModular: true });
      }
    }, [view, storeSlug, token, merchantAdminThemeMode, (settings as any)?.store_theme, (settings as any)?.theme_config, adminUser?.store_theme]);
  useEffect(() => {
      const {
        adminUser: latestAdminUser,
        analyticsPeriod,
        fetchActivityLogs,
        fetchAnalytics,
        fetchMyStores,
        fetchTicketDetails,
        getStoreSlug,
        resetCrudState,
        setActivePublicTab,
        setAdminTab,
        setAdminUser,
        setCrudForm,
        setCrudMode,
        setEditId,
        setIsFirstTimeLogin,
        setIsPasswordChanged,
        setMasterCategoryContextTab,
        setPortalTab,
        setProfileSubTab,
        setRegisterBillingCycle,
        setRegisterPlan,
        setRegisterStep,
        setSelectedTicket,
        setSettingsSubTab,
        setShowCrudModal,
        setShowQRModal,
        setShowStoreSwitcherModal,
        setStoreChooserComplianceAlert,
        setStoreSlug,
        setToken,
        setView,
        showCrudModal: latestShowCrudModal,
        showToast,
        storeSlug: latestStoreSlug,
      } = latestRef.current.ctx;
      const latestFwdRef = latestRef.current.fwdRef;
      const loadData = (...args: any[]) => latestFwdRef.current.loadData(...args);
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
          let u: any = latestAdminUser;
          if (!u && savedUserStr) {
            try { u = JSON.parse(savedUserStr); } catch {}
          }
          const planQuery = (urlPlan === 'pro_starter' || urlPlan === 'pro_business') ? `?plan=${urlPlan}` : '';
          const dest = resolveAuthenticatedRedirect(u, latestStoreSlug);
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
          let u: any = latestAdminUser;
          if (!u && savedUserStr) {
            try { u = JSON.parse(savedUserStr); } catch {}
          }
          const dest = resolveAuthenticatedRedirect(u, latestStoreSlug);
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
        if (!parsedStores.length && Array.isArray((latestAdminUser as any)?.stores)) {
          parsedStores = (latestAdminUser as any).stores;
        }
        parsedStores = parsedStores.filter((s: any) => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        const pendingNotice = readCatalogChooserNotice();
        if (pendingNotice) {
          setStoreChooserComplianceAlert(pendingNotice);
        }

        if (!pendingNotice && !hasPendingCatalogChooserNotice() && parsedStores.length === 1 && parsedStores[0]?.slug) {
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
  
        const hasSavedActive = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
        setStoreSlug(null);
        setIsFirstTimeLogin(!hasSavedActive || Boolean(pendingNotice));
        setShowStoreSwitcherModal(true);
        fetchMyStores();
        applyPublicStoreTheme('navy', { forcePublic: true });
        return;
      }
  
      const isPlatformAdminPath = !isCatalogChooserRoute(path) && (path === '/admin' || (path.startsWith('/admin/') && !isCatalogChooserRoute(path)) || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/'));
  
      if (isPlatformAdminPath) {
        if (token && isPlatformAdmin(latestAdminUser)) {
          setView('admin');
          setStoreSlug(null);
          return;
        }
        if (token && latestAdminUser && !isPlatformAdmin(latestAdminUser)) {
          if (path === '/admin' || path.startsWith('/admin/')) {
            const dest = resolveAuthenticatedRedirect(latestAdminUser, latestStoreSlug);
            const pathOnly = dest.split('?')[0];
            if (pathOnly !== '/admin') {
              if (pathOnly === '/catalogs') {
                let userStoresList: any[] = [];
                try {
                  const s = localStorage.getItem('catavor_stores');
                  if (s) userStoresList = JSON.parse(s);
                } catch {}
                if (!userStoresList.length && Array.isArray((latestAdminUser as any)?.stores)) {
                  userStoresList = (latestAdminUser as any).stores;
                }
                if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
                  const targetSlug = userStoresList[0].slug;
                  setStoreSlug(targetSlug);
                  setView('admin');
                  setAdminTab('items');
                  window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
                  loadData(targetSlug);
                  return;
                }
                const pendingNotice = readCatalogChooserNotice();
                if (pendingNotice) setStoreChooserComplianceAlert(pendingNotice);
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
              const fallbackSlug = (latestAdminUser as any)?.store_slug || (latestAdminUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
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
          let u: any = latestAdminUser;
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
            if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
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
            const pendingNotice = readCatalogChooserNotice();
            if (pendingNotice) setStoreChooserComplianceAlert(pendingNotice);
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
              applyPublicStoreTheme('navy', { forcePublic: true });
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
            } else if (selectedSlug && selectedSlug.toLowerCase() !== slug!.toLowerCase() && (path === `/${slug!.toLowerCase()}/admin` || path === `/${slug!.toLowerCase()}/admin/`)) {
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
          const subArg = isPrefixedSlug && !isPreviewPathname(path) ? parts[2] : parsedPub.subSub;
          if (sub === 'admin') {
            setView('admin');
            const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
            const isSupportQuery = ['support', 'help', 'bantuan', 'tickets', 'chat'].includes(rawTabParam) || Boolean(urlParams.get('ticket'));
            const isSubQuery = ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(rawTabParam) || isBillingOrdersLocation(window.location);
            const pageSub = parts[2] || urlParams.get('sub') || (isSupportQuery ? 'help' : null) || (isSubQuery ? 'subscription' : null) || urlParams.get('tab');
            const subSub = parts[3];
            const paramId = parts[4];
  
            if (pageSub === 'items') {
              setAdminTab('items');
              if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
                const prodType = parts[4] || 'physical';
                if (!latestShowCrudModal) {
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
            else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan' || pageSub === 'billing' || pageSub === 'invoices') setAdminTab('subscription');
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
          } else if (sub === 'preview') {
            setView('catalog');
            const previewSub = parsedPub.sub || '';
            if (previewSub === 'about') {
              setActivePublicTab('about');
              if (parsedPub.subSub === 'share' || parsedPub.subSub === 'qrcode' || parsedPub.subSub === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
                setShowQRModal(true);
              } else {
                setShowQRModal(false);
              }
            } else if (previewSub === 'share' || previewSub === 'qrcode' || previewSub === 'qr') {
              setActivePublicTab('about');
              setShowQRModal(true);
            } else if (previewSub === 'sightings') {
              setActivePublicTab('sightings');
            } else {
              setActivePublicTab('catalog');
            }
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
            else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan' || pageSub === 'billing' || pageSub === 'invoices') setAdminTab('subscription');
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
      if (token && localStorage.getItem('catavor_password_changed') === 'false' && latestAdminUser?.email === 'admin@catavor.local') {
        clearClientSessionMarker();
        localStorage.removeItem('catavor_user')
        localStorage.removeItem('catavor_password_changed')
        setToken(null)
        setAdminUser(null)
        setIsPasswordChanged(false)
      }
    }, [token])
  useEffect(() => {
      const {
        activeDetailItemIdRef,
        crudForm,
        editId,
        getStoreSlug,
        loading,
        selectedFauna,
        serverAdminItems,
        serverCatalogItems,
        setIsDetailActive,
        setSelectedFauna,
        showCrudModal: latestShowCrudModal,
        storeSlug: latestStoreSlug,
      } = latestRef.current.ctx;
      const latestFwdRef = latestRef.current.fwdRef;
      const openEditModal = (...args: any[]) => latestFwdRef.current.openEditModal(...args);
      const slug = latestStoreSlug || getStoreSlug();
      if (!slug || loading) return;
      const localPool = [...(serverAdminItems || []), ...serverCatalogItems, ...faunas];
      const path = window.location.pathname.toLowerCase();
      const parts = path.split('/').filter(Boolean);
      if (parts.length >= 5 && parts[1] === 'admin' && parts[2] === 'items' && parts[3] === 'edit') {
        const targetId = parts.length >= 6 ? parseInt(parts[5], 10) : parseInt(parts[4], 10);
        if (!isNaN(targetId) && targetId > 0 && (!latestShowCrudModal || editId !== targetId || !crudForm.name)) {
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
      const editParam = urlParams.get('edit') || (urlParams.get('action') === 'edit' ? urlParams.get('id') : null);
      if (editParam) {
        const targetId = parseInt(editParam, 10);
        if (!isNaN(targetId) && targetId > 0 && (!latestShowCrudModal || editId !== targetId || !crudForm.name)) {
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
    }, [faunas, ctx.loading, ctx.storeSlug]);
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
  useEffect(() => {
      const { setAdminTab, setShowStoreSwitcherModal, setStoreSlug, setView } = latestRef.current.ctx;
      const latestFwdRef = latestRef.current.fwdRef;
      const loadData = (...args: any[]) => latestFwdRef.current.loadData(...args);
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
  useEffect(() => {
      const handlePopState = (event: PopStateEvent) => {
        // 0. If this popstate was triggered by closing a modal/drawer, do NOT reset page routes!
        if (window.__catavor_is_modal_popping || (event.state && event.state.__catavor_modal)) {
          return;
        }

        const {
          activeDetailItemIdRef,
          adminUser: latestAdminUser,
          analyticsPeriod,
          editId,
          faunas: latestFaunas,
          fetchActivityLogs,
          fetchAnalytics,
          fetchMyStores,
          getStoreSlug,
          handleCloseDetail,
          isDetailActiveRef,
          isPopStateRef,
          resetCrudState,
          setActivePublicTab,
          setAdminTab,
          setCrudMode,
          setForgotEmail,
          setForgotOtpPrefill,
          setForgotPasswordStep,
          setIsDetailActive,
          setIsFirstTimeLogin,
          setPortalTab,
          setProfileSubTab,
          setRegisterBillingCycle,
          setRegisterPlan,
          setRegisterStep,
          setSelectedFauna,
          setShowQRModal,
          setSelectedTicket,
          setSettingsSubTab,
          setShowCrudModal,
          setShowForgotPasswordModal,
          setShowStoreSwitcherModal,
          setStoreChooserComplianceAlert,
          setStoreSlug,
          setView,
          showCrudModal: latestShowCrudModal,
          showStoreSwitcherModal,
          storeSlug: latestStoreSlug,
          token: latestToken,
          userStores,
        } = latestRef.current.ctx;
        const latestFwdRef = latestRef.current.fwdRef;
        const fetchDetails = (...args: any[]) => latestFwdRef.current.fetchDetails(...args);
        const goToRegisterStep = (...args: any[]) => latestFwdRef.current.goToRegisterStep(...args);
        const loadData = (...args: any[]) => latestFwdRef.current.loadData(...args);
        const openEditModal = (...args: any[]) => latestFwdRef.current.openEditModal(...args);
  
        isPopStateRef.current = true;
        const path = window.location.pathname.toLowerCase();
        const isPlatformAdminPath = !isCatalogChooserRoute(path) && (path === '/admin' || (path.startsWith('/admin/') && !isCatalogChooserRoute(path)) || path === '/platform' || path.startsWith('/platform/') || path === '/ops' || path.startsWith('/ops/'));
        if (isPlatformAdminPath) {
          if (latestToken && isPlatformAdmin(latestAdminUser)) {
            setView('admin');
            setStoreSlug(null);
            return;
          }
          if (latestToken && !isPlatformAdmin(latestAdminUser)) {
            if (path === '/admin' || path.startsWith('/admin/')) {
              const dest = resolveAuthenticatedRedirect(latestAdminUser, latestStoreSlug);
              const pathOnly = dest.split('?')[0];
              if (pathOnly !== '/admin') {
                if (pathOnly === '/catalogs') {
                  let userStoresList: any[] = [];
                  try {
                    const s = localStorage.getItem('catavor_stores');
                    if (s) userStoresList = JSON.parse(s);
                  } catch {}
                  if (!userStoresList.length && Array.isArray((latestAdminUser as any)?.stores)) {
                    userStoresList = (latestAdminUser as any).stores;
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
          const curToken = latestToken || getClientSessionMarker();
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
            const found = latestFaunas.find(f => f && String(f.id) === popItemId);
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
                  if (!latestShowCrudModal) {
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
                  const found = latestFaunas.find(f => f.id === targetId);
                  if (found && (!latestShowCrudModal || editId !== targetId)) {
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
            } else if (sub === 'preview') {
              setView('catalog');
              const previewSub = parsedPub.sub || '';
              if (previewSub === 'about') {
                setActivePublicTab('about');
                if (parsedPub.subSub === 'share' || parsedPub.subSub === 'qrcode' || parsedPub.subSub === 'qr' || urlParams.get('sub') === 'share') {
                  setShowQRModal(true);
                } else {
                  setShowQRModal(false);
                }
              } else if (previewSub === 'sightings') {
                setView('catalog');
                setActivePublicTab('sightings');
              } else {
                setActivePublicTab('catalog');
              }
            } else if (sub === 'preview') {
            setView('catalog');
            const previewSub = parsedPub.sub || '';
            if (previewSub === 'about') {
              setActivePublicTab('about');
              if (parsedPub.subSub === 'share' || parsedPub.subSub === 'qrcode' || parsedPub.subSub === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
                setShowQRModal(true);
              } else {
                setShowQRModal(false);
              }
            } else if (previewSub === 'share' || previewSub === 'qrcode' || previewSub === 'qr') {
              setActivePublicTab('about');
              setShowQRModal(true);
            } else if (previewSub === 'sightings') {
              setActivePublicTab('sightings');
            } else {
              setActivePublicTab('catalog');
            }
          } else if (sub === 'about') { setView('catalog'); setActivePublicTab('about'); }
            else if (sub === 'sightings') { setView('catalog'); setActivePublicTab('sightings'); }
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
          const curToken = latestToken || getClientSessionMarker();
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
          applyPublicStoreTheme('navy', { forcePublic: true });
          setShowStoreSwitcherModal(true);
        } else if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
          const curToken = latestToken || getClientSessionMarker();
          if (curToken && !isTokenExpired(curToken)) {
            const rawUser = localStorage.getItem('catavor_user');
            let u: any = latestAdminUser;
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
            let u: any = latestAdminUser;
            if (!u && rawUser) {
              try { u = JSON.parse(rawUser); } catch {}
            }
            const redirectUrl = resolveAuthenticatedRedirect(u, latestStoreSlug);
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
            if (hasGoogleRegistrationState(latestFwdRef.current?.registerForm)) {
              latestFwdRef.current?.resetRegisterFormState?.();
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
          if (event.state.tab === 'register' && event.state.step === 1 && hasGoogleRegistrationState(latestFwdRef.current?.registerForm)) {
            latestFwdRef.current?.resetRegisterFormState?.();
          }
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

  return {
  };
}
