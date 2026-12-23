import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { isCatalogChooserRoute, isTokenExpired, resolveActiveStoreSlug, INITIAL_TICKETS } from '../utils/mobileAppConstants';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { hasGoogleRegistrationState } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { isPlatformAdmin } from '../utils/rbac';
import { clearRegistrationDrafts, resolveAuthenticatedRedirect, appendViewParam } from '../utils/authSync';
import { getCustomDomainMeta, isPreviewPathname, parsePublicStoreSubroute } from '../../../shared/custom-domain/hostContext';
import { isBillingOrdersLocation, resolveSubscriptionSubViewFromLocation } from '../../../shared/subscription/planHelpers';
import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags';
import apiClient from '../utils/apiClient';
import { shouldDeferCatalogPopstateToModal } from '../../../shared/navigation/itemDetailHistory';
import { hasActiveModalOverlay } from '../utils/navigation';
import { resolveForgotPasswordEntryRoute } from '../../../shared/auth/forgotPassword';
import { hasPendingCatalogChooserNotice, readCatalogChooserNotice, rewriteRenamedSlugInCurrentUrl } from '../../../shared/store/catalogLifecycleSync';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';

export function useMobileRouteAndPopstateSync(ctx: Record<string, any>, fwdRef: React.MutableRefObject<Record<string, any>>) {
  const {
    activeTab,
    adminSubTab,
    crudMode,
    editId,
    isFormDirty,
    loading,
    mobileSettingsTab,
    showDiscardConfirmSheet,
    storeSlug,
    token,
    view,
  } = ctx;

  const latestRef = useRef({ ctx, fwdRef });
  useLayoutEffect(() => {
    latestRef.current = { ctx, fwdRef };
  });

useEffect(() => {
    void editId;
    void crudMode;
    latestRef.current.ctx.setInlineStoreWaError(null)
    if (view !== 'fauna-editor') {
      latestRef.current.ctx.setInlineStoreWaNumber('')
    }
  }, [view, editId, crudMode])

  // Detect URL path on mount
  // Detect & parse URL path on mount (Mobile)
  useEffect(() => {
    const {
      adminUser,
      fetchActivityLogs,
      fetchMyStores,
      fetchTicketDetails,
      getStoreSlug,
      isReservedStoreSlug,
      resetCrudState,
      setAboutSubView,
      setActiveTab,
      setAdminSubTab,
      setCrudForm,
      setCrudMode,
      setEditId,
      setIsCreatingTicket,
      setIsFirstTimeLogin,
      setIsPasswordChanged,
      setMobileAccountSubTab,
      setMobileSettingsTab,
      setMobileSubPageView,
      setPortalTab,
      setRegisterBillingCycle,
      setRegisterPlan,
      setRegisterStep,
      setSelectedTicket,
      setShowProductTypeSelector,
      setShowStoreSwitcherModal,
      setStoreChooserComplianceAlert,
      setStoreSlug,
      setView,
      showToast,
      storeSlug: latestStoreSlug,
      view: latestView,
    } = latestRef.current.ctx;
    const { loadData } = latestRef.current.fwdRef.current;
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

      if (!hasPendingCatalogChooserNotice() && parsedStores.length === 1 && parsedStores[0]?.slug) {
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

      const pendingNotice = readCatalogChooserNotice();
      if (pendingNotice) {
        setStoreChooserComplianceAlert(pendingNotice);
      }
      const hasSavedActive = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
      setStoreSlug(null);
      setIsFirstTimeLogin(!hasSavedActive || Boolean(pendingNotice));
      setShowStoreSwitcherModal(true);
      fetchMyStores();
      applyPublicStoreTheme('navy', { forcePublic: true });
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
        const dest = resolveAuthenticatedRedirect(u, latestStoreSlug);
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
        const dest = resolveAuthenticatedRedirect(u, latestStoreSlug);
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
          const dest = resolveAuthenticatedRedirect(adminUser, latestStoreSlug);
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
              if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
                const targetSlug = userStoresList[0].slug;
                setStoreSlug(targetSlug);
                setView('tabs');
                setActiveTab('admin');
                setAdminSubTab('menu');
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
          if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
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
          if (!slug || slug.toLowerCase() === singleSlug.toLowerCase()) {
            try {
              sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
              localStorage.setItem('catavor_active_slug', singleSlug);
            } catch { }
            if (!slug) {
              window.history.replaceState({}, '', `/${singleSlug}/admin`);
              slug = singleSlug;
            }
          }
          // When URL explicitly names another slug (e.g. deleted catalog), let loadData(slug)
          // verify server truth (404 -> recoverMissingAdminStore -> /catalogs notice).
        } else if (parsedStores.length > 1) {
          const selectedSlug = sessionStorage.getItem('catavor_active_slug_selected');
          const activeSlug = localStorage.getItem('catavor_active_slug');
          const isMatch = Boolean(slug && parsedStores.some(s => s.slug.toLowerCase() === slug!.toLowerCase()));
          // Terima akses bila slug URL valid & milik user. sessionStorage ('selected')
          // hanya penanda opsional — KOSONG setelah refresh/tab baru dan TIDAK boleh
          // memaksa redirect (fix: refresh multi-store).
          const activeIsMatch = Boolean(activeSlug && parsedStores.some(s => s.slug.toLowerCase() === activeSlug!.toLowerCase()));

          if (!slug && !activeIsMatch) {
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

          if (isMatch) {
            try {
              sessionStorage.setItem('catavor_active_slug_selected', slug!);
              localStorage.setItem('catavor_active_slug', slug!);
            } catch { }
            if (selectedSlug && selectedSlug.toLowerCase() !== slug!.toLowerCase() && (path === `/${slug!.toLowerCase()}/admin` || path === `/${slug!.toLowerCase()}/admin/`)) {
              window.history.replaceState({}, '', `/${slug}/admin`);
            }
          } else if (!slug && activeIsMatch) {
            try {
              sessionStorage.setItem('catavor_active_slug_selected', activeSlug!);
              localStorage.setItem('catavor_active_slug', activeSlug!);
            } catch { }
            window.history.replaceState({}, '', `/${activeSlug}/admin`);
            slug = activeSlug!;
          }
          // When URL explicitly names an unknown/deleted slug, pass through to loadData(slug)
          // so 404 server recovery routes cleanly to /catalogs with contextual guidance.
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
          setActiveTab('admin');
          const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
          const isSupportQuery = ['support', 'help', 'bantuan', 'tickets', 'chat'].includes(rawTabParam) || Boolean(urlParams.get('ticket'));
          const isSubQuery = ['subscription', 'langganan', 'paket', 'orders', 'riwayat', 'tagihan', 'billing', 'invoices'].includes(rawTabParam) || isBillingOrdersLocation(window.location);
          const pageSub = parts[2] || urlParams.get('sub') || (isSupportQuery ? 'help' : null) || (isSubQuery ? 'subscription' : null) || urlParams.get('tab');
          const subSub = parts[3];
          const paramId = parts[4];

          if (pageSub === 'items') {
            setAdminSubTab('items');
            if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
              const prodType = parts[4];
              if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(prodType)) {
                if (latestView !== 'fauna-editor') {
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
              setCrudForm((prev: any) => ({ ...prev, product_type: (prodType as any) || 'physical' }));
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
          } else if (pageSub === 'subscription' || pageSub === 'langganan' || pageSub === 'paket' || pageSub === 'orders' || pageSub === 'riwayat' || pageSub === 'tagihan' || pageSub === 'billing' || pageSub === 'invoices') {
            setAdminSubTab('subscription');
            setView('tabs');
            setMobileSubPageView(resolveSubscriptionSubViewFromLocation(window.location));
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
        } else if (sub === 'preview') {
          const previewSub = parsedPub.sub || '';
          if (previewSub === 'about') {
            setActiveTab('about');
            if (parsedPub.subSub === 'share' || parsedPub.subSub === 'qrcode' || parsedPub.subSub === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
              setAboutSubView('qrcode');
            } else {
              setAboutSubView('main');
            }
          } else if (previewSub === 'share' || previewSub === 'qrcode' || previewSub === 'qr') {
            setActiveTab('about');
            setAboutSubView('qrcode');
          } else if (previewSub === 'sightings') {
            setActiveTab('sightings');
          } else {
            setActiveTab('catalog');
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
    const {
      activeDetailItemIdRef,
      crudForm,
      editId: latestEditId,
      faunas,
      getStoreSlug,
      selectedFauna,
      serverAdminItems,
      serverCatalogItems,
      setIsDetailActive,
      setSelectedFauna,
      view: latestView,
    } = latestRef.current.ctx;
    const { openEditSheet } = latestRef.current.fwdRef.current;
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
      if (latestView !== 'fauna-editor' || latestEditId !== targetId || !crudForm.name) {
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
  const isFormDirtyRef = useRef(isFormDirty);
  const showDiscardRef = useRef(showDiscardConfirmSheet);
  useLayoutEffect(() => {
    viewRef.current = view;
    isFormDirtyRef.current = isFormDirty;
    showDiscardRef.current = showDiscardConfirmSheet;
  });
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
      const {
        activeDetailItemIdRef,
        adminUser,
        analyticsPeriod,
        faunas,
        faunasRef,
        fetchActivityLogs,
        fetchAnalytics,
        fetchMyStores,
        fetchTicketDetails,
        getStoreSlug,
        isDetailActive,
        isDetailActiveRef,
        isPopStateRef,
        isReservedStoreSlug,
        isSuspendedAccountState,
        lastDetailScrollYRef,
        notifications,
        resetCrudState,
        setAboutSubView,
        setActiveImageIndex,
        setActiveTab,
        setAdminSubTab,
        setCrudForm,
        setCrudMode,
        setEditId,
        setForgotEmail,
        setForgotOtpPrefill,
        setForgotPasswordStep,
        setIsCreatingTicket,
        setIsDetailActive,
        setIsDetailHeaderHidden,
        setIsFirstTimeLogin,
        setMobileAccountSubTab,
        setMobileSettingsTab,
        setMobileSubPageView,
        setPortalTab,
        setRegisterBillingCycle,
        setRegisterPlan,
        setRegisterStep,
        setSelectedFauna,
        setSelectedNotification,
        setSelectedTicket,
        setShowDiscardConfirmSheet,
        setShowForgotPasswordModal,
        setShowProductTypeSelector,
        setShowStoreSwitcherModal,
        setStoreChooserComplianceAlert,
        setStoreSlug,
        setView,
        showStoreSwitcherModal,
        token: latestToken,
        userStores,
        view: latestView,
      } = latestRef.current.ctx;
      const fwd = latestRef.current.fwdRef.current;
      const goToRegisterStep = (...args: any[]) => fwd.goToRegisterStep(...args);
      const handleCloseDetailSheet = (...args: any[]) => fwd.handleCloseDetailSheet(...args);
      const loadData = (...args: any[]) => fwd.loadData(...args);
      const openDetailsSheet = (...args: any[]) => fwd.openDetailsSheet(...args);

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
        if (latestToken && isPlatformAdmin(adminUser)) {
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

      const rawSlug = getStoreSlug();
      const slug = rewriteRenamedSlugInCurrentUrl(rawSlug);
      const effectivePath = slug !== rawSlug ? window.location.pathname.toLowerCase() : path;
      const effectiveParts = slug !== rawSlug ? effectivePath.split('/').filter(Boolean) : parts;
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
          const found = currentList.find((f: any) => f && String(f.id) === popItemId);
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

        if (effectiveParts.length >= 2 || Boolean(getCustomDomainMeta().slug)) {
          const parsedPub = parsePublicStoreSubroute(effectivePath, slug);
          const sub = (effectiveParts.length >= 2 && effectiveParts[0] === slug.toLowerCase()) ? effectiveParts[1] : (parsedPub.sub || '');
          if (sub === 'admin' || sub === 'login' || effectiveParts[0] === 'login') {
            setActiveTab('admin');
            const rawTabParam = (urlParams.get('tab') || '').toLowerCase();
            const isSupportQuery = ['support', 'help', 'bantuan', 'tickets', 'chat'].includes(rawTabParam) || Boolean(urlParams.get('ticket'));
            const pageSub = effectiveParts[2] || urlParams.get('sub') || (isSupportQuery ? 'help' : null) || urlParams.get('tab');
            const subSub = effectiveParts[3];
            const paramId = effectiveParts[4];

            if (pageSub === 'items') {
              setAdminSubTab('items');
              if (subSub === 'create' || subSub === 'new' || subSub === 'create-type' || subSub === 'select-type') {
                const prodType = parts[4];
                if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(prodType)) {
                  if (latestView !== 'fauna-editor') {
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
                setCrudForm((prev: any) => ({ ...prev, product_type: (prodType as any) || 'physical' }));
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
                const found = notifications.find((n: any) => String(n.id) === String(notifId));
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
          } else if (sub === 'preview') {
            setView('tabs');
            const previewSub = parsedPub.sub || '';
            if (previewSub === 'about') {
              setActiveTab('about');
              if (parsedPub.subSub === 'share' || parsedPub.subSub === 'qrcode' || parsedPub.subSub === 'qr' || urlParams.get('sub') === 'share' || urlParams.get('sub') === 'qrcode') {
                setAboutSubView('qrcode');
              } else {
                setAboutSubView('main');
              }
            } else if (previewSub === 'share' || previewSub === 'qrcode' || previewSub === 'qr') {
              setActiveTab('about');
              setAboutSubView('qrcode');
            } else if (previewSub === 'sightings') {
              setActiveTab('sightings');
            } else {
              setActiveTab('catalog');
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
        const curToken = latestToken || getClientSessionMarker();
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
        const pendingNotice = readCatalogChooserNotice();
        if (pendingNotice) {
          setStoreChooserComplianceAlert(pendingNotice);
        }
        if (!pendingNotice && !hasPendingCatalogChooserNotice() && parsedStores.length === 1 && parsedStores[0]?.slug) {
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
          window.history.replaceState({}, '', appendViewParam(`/${singleSlug}/admin`));
          loadData(singleSlug);
          return;
        }
        setStoreSlug(null);
        setIsFirstTimeLogin(true);
        fetchMyStores();
        setShowStoreSwitcherModal(true);
      } else if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
        const curToken = latestToken || getClientSessionMarker();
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
            if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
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
              const pendingNotice = readCatalogChooserNotice();
              if (pendingNotice) setStoreChooserComplianceAlert(pendingNotice);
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
        if (latestToken && isPlatformAdmin(adminUser)) {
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
            if (!hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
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
              const pendingNotice = readCatalogChooserNotice();
              if (pendingNotice) setStoreChooserComplianceAlert(pendingNotice);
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
        if (hasGoogleRegistrationState(fwd?.registerForm)) {
          fwd?.resetRegisterFormState?.();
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
        if (event.state.tab === 'register' && event.state.step === 1 && hasGoogleRegistrationState(fwd?.registerForm)) {
          fwd?.resetRegisterFormState?.();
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

  // Scroll ke atas saat berpindah tab utama / sub-halaman admin (TIDAK saat chat tiket aktif)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  }, [activeTab, adminSubTab, mobileSettingsTab]);
}
