import type { UserRBACInfo } from '../utils/rbac';
import { RESERVED_SLUGS, extractSlugFromPath, isCatalogChooserRoute } from '../utils/tabletRouteHelpers';
import { COOKIE_SESSION_MARKER, getClientSessionMarker, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import {
  REGISTER_FORM_STORAGE_KEY,
  clearGoogleRegistrationOnServer,
  clearStorelessGoogleLocalSession,
  hasGoogleRegistrationState,
} from '../../../shared/auth/ephemeralRegistrationCredentials';
import { clearStoredRegistrationToken } from '../../../shared/auth/registrationOtp';
import { resolveForgotPasswordEntryRoute } from '../../../shared/auth/forgotPassword';
import { fetchPublicPlatformSettings, resolveBrandingAssetSrc, seedPlatformBrandingCache, syncDocumentBranding, usePlatformBranding } from '../../../shared/branding/platformBranding';
import { fetchStoreProfileDeduped } from '../../../shared/store/storeProfileFetcher';
import { rewriteRenamedSlugInCurrentUrl } from '../../../shared/store/catalogLifecycleSync';
import type { TabletCatalogAdContext } from '../components/TabletStoreCatalog';
import { isTokenExpired } from '../utils/auth';
import { sanitizeInternalNextPath } from '../../../shared/auth/storeOwnership';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { broadcastAuthEvent, clearRegistrationDrafts, hasValidSessionToken, resolveAuthenticatedRedirect, trySilentCookieRefresh } from '../utils/authSync';
import { syncGoogleAdSenseHead } from '../utils/googleAdSense';
import { initGoogleAnalytics } from '../utils/googleAnalytics';
import { useModalBackHandler } from '../utils/navigation';
import { scrollPageToTop, useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { resolveProofImageUrl } from '../utils/proofImageUrl';
import { isPlatformAdmin } from '../utils/rbac';
import {
  applyMerchantAdminTheme,
  applyPublicStoreTheme,
  isMerchantAdminPathname,
} from '../../../shared/theme/merchantAdminTheme';
import {
  readCachedPublicStoreTheme,
  readServerInjectedStoreLogo,
  readServerInjectedStoreTheme,
  writeCachedPublicStoreTheme,
} from '../../../shared/theme/loadingGateTheme';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface UseTabletLifecycleAndRoutingCtx {
  token: string | null;
  setToken: React.Dispatch<React.SetStateAction<string | null>>;
  currentUser: UserRBACInfo | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<UserRBACInfo | null>>;
  handleUnauthorizedRef: React.MutableRefObject<(msg?: string, redirectUrl?: string) => void>;
}

export function useTabletLifecycleAndRouting(ctx: UseTabletLifecycleAndRoutingCtx) {
  const { token, setToken, currentUser, setCurrentUser, handleUnauthorizedRef } = ctx;

  const [activeSlug, setActiveSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return extractSlugFromPath(window.location.pathname);
  });

  const [storeTheme, setStoreTheme] = useState<string>(() => {
    if (typeof window === 'undefined') return 'navy';
    const initialSlug = extractSlugFromPath(window.location.pathname);
    if (!initialSlug) return 'navy';
    return readServerInjectedStoreTheme(initialSlug) || readCachedPublicStoreTheme(initialSlug) || 'navy';
  });

  const [isAppInitializing, setIsAppInitializing] = useState<boolean>(true);

  const [initialProofUrl, setInitialProofUrl] = useState<string | null>(null);

  const [initialSubscriptionOrders, setInitialSubscriptionOrders] = useState<any[]>([]);

  const [currentPath, setCurrentPath] = useState<string>(() => {
    return typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/';
  });

  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({});

  const platformBranding = usePlatformBranding({
    syncHead: !activeSlug,
    isStorefront: Boolean(activeSlug),
    preloadUsage: !activeSlug ? 'landing_tablet' : 'none',
    initialSettings: platformSettings,
  });

  const dynamicPlatformLightLogo = resolveBrandingAssetSrc(platformBranding, 'light');

  const dynamicPlatformDarkLogo = resolveBrandingAssetSrc(platformBranding, 'dark');

  const [tabletCatalogAdCtx, setTabletCatalogAdCtx] = useState<TabletCatalogAdContext>({
    itemCount: 0,
    isSuspended: false,
    dormancyStatus: undefined,
    isBlacklisted: false,
    isPublicCatalogTab: false,
  });

  const [storeInfo, setStoreInfo] = useState<{ title?: string; logo_url?: string; theme?: string; theme_config?: any; is_hydrated?: boolean; plan?: string; is_suspended?: boolean; dormancy_status?: string; is_blacklisted?: boolean } | null>(() => {
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        const initialSlug = extractSlugFromPath(window.location.pathname);
        if (initialSlug) {
          const ssrLogo = readServerInjectedStoreLogo(initialSlug);
          const perStoreRaw = localStorage.getItem(`catavor_store_${initialSlug.toLowerCase()}`);
          if (perStoreRaw) {
            const s = JSON.parse(perStoreRaw);
            return {
              title: s.store_title || s.name,
              logo_url: ssrLogo.found ? (ssrLogo.url || '') : (s.store_logo_url || s.logo_url),
              theme: s.store_theme || s.theme,
              theme_config: s.theme_config,
              is_hydrated: false,
            };
          }
          const raw = localStorage.getItem('catavor_settings');
          if (raw) {
            const s = JSON.parse(raw);
            if (typeof s?.slug === 'string' && s.slug.toLowerCase() === initialSlug.toLowerCase()) {
              return {
                title: s.store_title,
                logo_url: ssrLogo.found ? (ssrLogo.url || '') : s.store_logo_url,
                theme: s.store_theme,
                theme_config: s.theme_config,
                is_hydrated: false,
              };
            }
          }
        }
      } catch { }
    }
    return null;
  });

  const [rekberSettings, setRekberSettings] = useState<{ logoUrl: string; partnerName: string; websiteUrl: string; waNumber: string }>({
    logoUrl: '',
    partnerName: 'Rekber Syariah',
    websiteUrl: 'https://rekbersyariah.com',
    waNumber: '62811220227'
  });

  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);

  const [platformFaqs, setPlatformFaqs] = useState<any[]>([]);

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

  const clearRegistrationIfLeavingOrStep1 = useCallback((nextPath: string) => {
    const normalized = (nextPath || '/').split('?')[0].toLowerCase();
    const isRegStep1 = normalized === '/register' || normalized === '/register/step-1';
    const isRegFlow = normalized === '/register' || normalized.startsWith('/register/') || normalized === '/checkout' || normalized.startsWith('/checkout');
    const isPolicyPath = [
      '/terms', '/privacy', '/acceptable-use', '/acceptable_use',
      '/syarat-ketentuan', '/kebijakan-privasi', '/ketentuan-penggunaan',
      '/policies', '/kebijakan', '/legal', '/prohibited', '/barang-terlarang',
      '/subscription', '/ketentuan-langganan', '/transactions', '/pedoman-transaksi',
      '/moderation', '/standar-moderasi'
    ].includes(normalized);
    const isPolicyReturningToRegister = isPolicyPath && typeof sessionStorage !== 'undefined' && sessionStorage.getItem('catavor_policy_return_tab') === 'register';

    const hadGoogle = hasGoogleRegistrationState(null);
    let hasDraft = false;
    try {
      hasDraft = typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem(REGISTER_FORM_STORAGE_KEY));
    } catch {}

    if (isRegStep1) {
      if (hadGoogle) {
        clearRegistrationDrafts();
        clearStoredRegistrationToken();
        if (clearStorelessGoogleLocalSession()) {
          setToken('');
          setCurrentUser(null);
        }
        clearGoogleRegistrationOnServer('/api');
      }
      return;
    }

    if (!isRegFlow && !isPolicyReturningToRegister && (hadGoogle || hasDraft)) {
      clearRegistrationDrafts();
      clearStoredRegistrationToken();
      if (clearStorelessGoogleLocalSession()) {
        setToken('');
        setCurrentUser(null);
      }
      if (hadGoogle) {
        clearGoogleRegistrationOnServer('/api');
      }
    }
  }, [setCurrentUser, setToken]);

  const navigateTo = useCallback((path: string, options?: { replace?: boolean }) => {
    const [pathname, searchPart = ''] = path.split('?');
    const normalizedPath = pathname.toLowerCase();
    clearRegistrationIfLeavingOrStep1(normalizedPath);
    if (options?.replace) {
      window.history.replaceState({}, '', path);
    } else {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(normalizedPath);
    const slug = extractSlugFromPath(normalizedPath);
    setActiveSlug(slug);
    scrollPageToTop();
    const recovery = resolveForgotPasswordEntryRoute(normalizedPath, searchPart);
    if (recovery.isRecoveryRoute && !hasValidSessionToken()) {
      setForgotEmail(recovery.prefillEmail);
      setForgotOtpPrefill(recovery.prefillOtp);
      setForgotPasswordStep(recovery.initialStep);
      setShowForgotPasswordModal(true);
    }
  }, [clearRegistrationIfLeavingOrStep1]);

  const latestRef = useRef({
    token,
    activeSlug,
    currentUser,
    clearRegistrationIfLeavingOrStep1,
  });
  useLayoutEffect(() => {
    latestRef.current = {
      token,
      activeSlug,
      currentUser,
      clearRegistrationIfLeavingOrStep1,
    };
  });

  useModalBackHandler({
    isOpen: showForgotPasswordModal,
    onClose: () => setShowForgotPasswordModal(false),
    modalId: 'tablet-forgot-password-modal',
  });

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('view') === 'tablet' || (!urlParams.get('view') && window.innerWidth >= 768 && window.innerWidth < 1024)) {
          document.cookie = 'catavor_device=tablet; path=/; max-age=2592000; SameSite=Lax';
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    let isMounted = true;
    const initApp = async () => {
      const initialPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/';
      const initialSlug = typeof window !== 'undefined' ? extractSlugFromPath(window.location.pathname) : null;
      const isStorefrontInit =
        Boolean(initialSlug) &&
        !initialPath.includes('/admin') &&
        !initialPath.startsWith('/login') &&
        !initialPath.startsWith('/platform') &&
        !initialPath.startsWith('/ops');
      const preloadChunk = isStorefrontInit
        ? import('../components/TabletStoreCatalog').catch(() => {})
        : initialPath === '/'
          ? import('../components/TabletPublicLanding').catch(() => {})
          : Promise.resolve();
      const minSplashDelay = new Promise<void>((resolve) => setTimeout(resolve, 150));

      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const orderParam = urlParams.get('order');
        const proofParam = urlParams.get('proof');
        if (orderParam && proofParam) {
          try {
            const effectiveToken = latestRef.current.token || getClientSessionMarker();
            const res = await fetch('/api/subscription/orders', {
              headers: {
                'Accept': 'application/json',
                
              }
            });
            const data = await res.json();
            if (res.ok && data.success && isMounted) {
              const orderList = data.data || data.orders || [];
              setInitialSubscriptionOrders(orderList);
              const matched = orderList.find((o: any) =>
                String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
                String(o.id) === orderParam
              );
              if (matched) {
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
            console.error('Failed to preload tablet subscription proof image:', err);
          }
        }
      }
      await Promise.race([
        Promise.all([preloadChunk, minSplashDelay]),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
      if (isMounted) {
        setIsAppInitializing(false);
      }
    };
    initApp();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const normalizedPath = (currentPath || '/').toLowerCase();
    // Platform Staff Console (/admin, /platform, /ops) manages its own Light/Dark theme independently
    const isPlatformStaffConsole =
      !isCatalogChooserRoute(normalizedPath) &&
      (normalizedPath === '/admin' ||
        normalizedPath.startsWith('/admin/') ||
        normalizedPath === '/platform' ||
        normalizedPath.startsWith('/platform/') ||
        normalizedPath === '/ops' ||
        normalizedPath.startsWith('/ops/'));
    if (isPlatformStaffConsole) return;

    // Merchant Admin (/<slug>/admin...) strictly uses Merchant Admin Light/Dark mode (decoupled from storefront theme)
    if (isMerchantAdminPathname(normalizedPath)) {
      applyMerchantAdminTheme();
      return;
    }

    // Platform pages (public landing, login, register, policies, catalogs) always use Platform Blue-White ('navy')
    const isPlatformPage =
      normalizedPath === '/' || normalizedPath === '/login' || normalizedPath === '/forgot-password' || normalizedPath === '/reset-password' ||
      normalizedPath === '/bantuan' || normalizedPath === '/help' || normalizedPath === '/support' ||
      normalizedPath === '/tentang-kami' || normalizedPath === '/tentang' || normalizedPath === '/about' ||
      normalizedPath === '/kontak' || normalizedPath === '/contact' ||
      normalizedPath === '/register' || normalizedPath.startsWith('/register/') ||
      normalizedPath === '/checkout' || isCatalogChooserRoute(normalizedPath) ||
      normalizedPath === '/terms' || normalizedPath === '/privacy' || normalizedPath === '/syarat-ketentuan' || normalizedPath === '/kebijakan-privasi' ||
      normalizedPath === '/acceptable-use' || normalizedPath === '/acceptable_use' || normalizedPath === '/ketentuan-penggunaan' ||
      normalizedPath === '/policies' || normalizedPath === '/kebijakan' || normalizedPath === '/legal' ||
      normalizedPath === '/prohibited' || normalizedPath === '/barang-terlarang' ||
      normalizedPath === '/subscription' || normalizedPath === '/ketentuan-langganan' ||
      normalizedPath === '/transactions' || normalizedPath === '/pedoman-transaksi' ||
      normalizedPath === '/moderation' || normalizedPath === '/standar-moderasi';
    if (isPlatformPage) {
      applyPublicStoreTheme('navy', { isAdminActive: false, forcePublic: true, clearModular: true });
      return;
    }
    applyPublicStoreTheme(storeTheme || 'navy', {
      isAdminActive: false,
      forcePublic: true,
      themeConfig: storeInfo?.theme_config,
    });
  }, [storeTheme, storeInfo?.theme_config, currentPath]);

  const plansFetchedRef = useRef(false);
  const faqsFetchedRef = useRef(false);

  const fetchPlans = useCallback(async () => {
    try {
      const res = await fetch('/api/subscription/plans', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          setSubscriptionPlans(json.data);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch tablet subscription plans:', err);
    }
  }, []);

  const fetchFaqs = useCallback(async () => {
    try {
      const res = await fetch('/api/faqs', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          setPlatformFaqs(json.data);
        }
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  useEffect(() => {
    const fetchPlatformSettings = async (force = false) => {
      try {
        const s = await fetchPublicPlatformSettings(force);
        if (s) {
          setPlatformSettings(s);
          seedPlatformBrandingCache(s);
          if (!latestRef.current.activeSlug) {
            syncDocumentBranding(s, { isStorefront: false, preloadUsage: 'landing_tablet' });
          }
          // Identitas mitra escrow dipakai landing publik (kartu Rekber).
          // Desktop & mobile sudah memakainya; tablet belum, sehingga
          // landing tablet menampilkan ikon generik alih-alih logo mitra.
          setRekberSettings({
            logoUrl: (s.rekber_logo_url || '').trim(),
            partnerName: (s.rekber_partner_name || 'Rekber Syariah').trim(),
            websiteUrl: (s.rekber_website_url || 'https://rekbersyariah.com').trim(),
            waNumber: ((s.rekber_wa_number || '62811220227').trim().replace(/\D/g, '') || '62811220227')
          });
          initGoogleAnalytics(s);
        }
      } catch (err) {
        console.warn('Failed to fetch platform settings for GA4 / AdSense:', err);
      }
    };
    fetchPlatformSettings(false);
    const handleSyncSettings = () => {
      fetchPlatformSettings(true);
    };
    const handleSyncPlans = () => {
      fetchPlans();
    };
    const handleSyncFaqs = () => {
      fetchFaqs();
    };
    window.addEventListener('catavor_platform_settings_updated', handleSyncSettings);
    window.addEventListener('catavor_settings_updated', handleSyncSettings);
    window.addEventListener('catavor_plans_updated', handleSyncPlans);
    window.addEventListener('catavor_faqs_updated', handleSyncFaqs);
    return () => {
      window.removeEventListener('catavor_platform_settings_updated', handleSyncSettings);
      window.removeEventListener('catavor_settings_updated', handleSyncSettings);
      window.removeEventListener('catavor_plans_updated', handleSyncPlans);
      window.removeEventListener('catavor_faqs_updated', handleSyncFaqs);
    };
  }, [fetchPlans, fetchFaqs]);

  useEffect(() => {
    const lowPath = (currentPath || '/').toLowerCase();
    const isAdminOrPlatform = !activeSlug || lowPath.includes('/admin') || lowPath.startsWith('/platform') || lowPath.startsWith('/ops');
    if (isAdminOrPlatform && !plansFetchedRef.current) {
      plansFetchedRef.current = true;
      fetchPlans();
    }
    if (!activeSlug && !faqsFetchedRef.current) {
      faqsFetchedRef.current = true;
      fetchFaqs();
    }
  }, [activeSlug, currentPath, fetchPlans, fetchFaqs]);

  useEffect(() => {
    const isAdminRoute =
      currentPath === '/admin' ||
      currentPath.startsWith('/admin/') ||
      currentPath.includes('/admin') ||
      currentPath.startsWith('/platform') ||
      currentPath.startsWith('/ops');
    syncGoogleAdSenseHead(platformSettings, {
      storePlan: storeInfo?.plan,
      isAdminView: isAdminRoute,
      isPublicCatalog: Boolean(activeSlug) && !isAdminRoute && tabletCatalogAdCtx.isPublicCatalogTab,
      pathname: currentPath,
      itemCount: tabletCatalogAdCtx.itemCount,
      isSuspended: Boolean(storeInfo?.is_suspended || tabletCatalogAdCtx.isSuspended),
      dormancyStatus: tabletCatalogAdCtx.dormancyStatus ?? storeInfo?.dormancy_status,
      isBlacklisted: Boolean(storeInfo?.is_blacklisted || tabletCatalogAdCtx.isBlacklisted),
    });
  }, [platformSettings, storeInfo?.plan, storeInfo?.is_suspended, storeInfo?.dormancy_status, storeInfo?.is_blacklisted, activeSlug, currentPath, tabletCatalogAdCtx]);

  const [prevActiveSlug, setPrevActiveSlug] = useState(activeSlug);
  if (prevActiveSlug !== activeSlug) {
    setPrevActiveSlug(activeSlug);
    setTabletCatalogAdCtx({
      itemCount: 0,
      isSuspended: false,
      dormancyStatus: undefined,
      isBlacklisted: false,
      isPublicCatalogTab: false,
    });
    if (!activeSlug) {
      setStoreInfo(null);
    } else {
      let cachedStoreInfo: { title?: string; logo_url?: string; theme?: string; theme_config?: any } | null = null;
      try {
        const perStoreRaw = localStorage.getItem(`catavor_store_${activeSlug.toLowerCase()}`);
        if (perStoreRaw) {
          const parsed = JSON.parse(perStoreRaw);
          cachedStoreInfo = {
            title: parsed.store_title || parsed.name,
            logo_url: parsed.store_logo_url || parsed.logo_url,
            theme: parsed.store_theme || parsed.theme,
            theme_config: parsed.theme_config,
          };
        }
      } catch { }
      setStoreInfo(cachedStoreInfo);
      const instantPublicTheme = readServerInjectedStoreTheme(activeSlug) || readCachedPublicStoreTheme(activeSlug) || 'navy';
      setStoreTheme(instantPublicTheme);
    }
  }

  useEffect(() => {
    if (!activeSlug) {
      return;
    }
    let isMounted = true;
    const fetchStoreProfile = async () => {
      try {
        const st = await fetchStoreProfileDeduped(activeSlug);
        if (st && isMounted) {
          setStoreInfo({
            title: st.store_title || st.name,
            logo_url: st.store_logo_url || '',
            theme: st.store_theme,
            theme_config: st.theme_config,
            is_hydrated: true,
            plan: st.plan || 'free',
            is_suspended: Boolean(st.is_suspended),
            dormancy_status: st.dormancy_status,
            is_blacklisted: Boolean(st.is_blacklisted),
          });
          if (st.store_theme) {
            setStoreTheme(st.store_theme);
            writeCachedPublicStoreTheme(activeSlug, st.store_theme, {
              store_title: st.store_title || st.name,
              store_logo_url: st.store_logo_url || '',
              theme_config: st.theme_config,
            });
          }
        }
      } catch (err) {
        console.error('Failed to load store profile in tablet:', err);
      }
    };
    fetchStoreProfile();
    return () => { isMounted = false; };
  }, [activeSlug]);

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    const verifySession = async () => {
      if (!token) return;
      let activeToken = token;
      if (isTokenExpired(activeToken)) {
        const refreshed = await trySilentCookieRefresh();
        if (!refreshed) {
          handleUnauthorizedRef.current();
          return;
        }
        activeToken = refreshed;
        setToken(refreshed);
      }
      try {
        const res = await fetch('/api/auth/verify', {
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json'
          }
        });
        if (!isMounted) return;

        const refreshedToken = res.headers.get('X-Refreshed-Token');
        if (refreshedToken) {
          try {
            markClientSessionActive();
            setToken(COOKIE_SESSION_MARKER);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
          } catch {}
        }
        if (res.ok) {
          const data = await res.json();
          if (data.valid && data.user) {
            setCurrentUser(data.user);
            localStorage.setItem('catavor_user', JSON.stringify(data.user));
            if (data.stores && Array.isArray(data.stores)) {
              try {
                localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
              } catch { }
            }
            if (Array.isArray(data.banned_stores)) {
              try {
                localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
              } catch { }
            }
            if (typeof data.can_create_store === 'boolean') {
              try {
                localStorage.setItem('catavor_can_create_store', String(data.can_create_store));
              } catch { }
            }
            if (data.active_store?.store_theme || data.user?.store_theme) {
              setStoreTheme(data.active_store?.store_theme || data.user?.store_theme);
            }
            if (data.active_store?.slug) {
              localStorage.setItem('catavor_active_slug', data.active_store.slug);
            }
            const curPath = window.location.pathname.toLowerCase();
            const isGuestOnlyRoute = curPath === '/login' || curPath.endsWith('/login') || curPath === '/checkout' || curPath.startsWith('/checkout') || curPath === '/register' || curPath.startsWith('/register');
            if (isGuestOnlyRoute || ((curPath === '/admin' || isCatalogChooserRoute(curPath)) && !isPlatformAdmin(data.user))) {
              clearRegistrationDrafts();
              const nextSafe = sanitizeInternalNextPath(new URLSearchParams(window.location.search).get('next'));
              const nextSlug = nextSafe ? nextSafe.split('/').filter(Boolean)[0] : '';
              const storesArr: any[] = Array.isArray(data.stores) ? data.stores : [];
              const ownsNext = Boolean(
                nextSafe &&
                isPreviewPathname(nextSafe) &&
                nextSlug &&
                (storesArr.some((s: any) => s?.slug?.toLowerCase() === nextSlug.toLowerCase()) ||
                  data.user?.store_slug?.toLowerCase() === nextSlug.toLowerCase())
              );
              const destination = ownsNext && nextSafe ? nextSafe : resolveAuthenticatedRedirect(data.user);
              const destPath = destination.split('?')[0].toLowerCase();
              if (destPath !== curPath) {
                navigateTo(destination);
              }
            }
          } else {
            handleUnauthorizedRef.current();
          }
        } else if (res.status === 401 || res.status === 403) {
          if (res.status === 401) {
            if (hasClientSessionMarker()) {
              const refreshed = await trySilentCookieRefresh();
              if (refreshed) { setToken(COOKIE_SESSION_MARKER); return; }
            }
          }
          handleUnauthorizedRef.current();
        }
      } catch (err) {
        console.warn('Session verification error:', err);
      }
    };
    verifySession();
    return () => {
      isMounted = false;
    };
  }, [token, handleUnauthorizedRef, navigateTo, setCurrentUser, setToken]);

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined' && window.__catavor_is_modal_popping) return;
      const pathname = window.location.pathname.toLowerCase();

      // Intercept return from policies to registration step 3 if user came from register step 3
      const policyReturnStep = sessionStorage.getItem('catavor_policy_return_step');
      if (policyReturnStep === '3' && (pathname === '/register' || pathname === '/register/step-1' || pathname === '/register/step-2')) {
        sessionStorage.removeItem('catavor_policy_return_step');
        sessionStorage.removeItem('catavor_policy_return_tab');
        const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
        window.history.replaceState({}, '', `/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
        setCurrentPath('/register/step-3');
        return;
      }
      if (pathname === '/register/step-3') {
        sessionStorage.removeItem('catavor_policy_return_step');
        sessionStorage.removeItem('catavor_policy_return_tab');
      }

      clearRegistrationIfLeavingOrStep1(pathname);
      setCurrentPath(pathname);
      const parts = pathname.split('/').filter(Boolean);
      if (parts.length > 0 && !RESERVED_SLUGS.includes(parts[0])) {
        const resolved = rewriteRenamedSlugInCurrentUrl(parts[0]) || parts[0];
        if (resolved !== parts[0]) {
          setCurrentPath(window.location.pathname.toLowerCase());
        }
        setActiveSlug(resolved);
      } else {
        setActiveSlug(null);
      }

      const curToken = getClientSessionMarker() || token;
      if (curToken && !isTokenExpired(curToken)) {
        const rawUser = localStorage.getItem('catavor_user');
        let u: any = currentUser;
        if (!u && rawUser) {
          try { u = JSON.parse(rawUser); } catch { }
        }
        const isStaff = isPlatformAdmin(u);
        const shouldRedirect =
          pathname === '/login' ||
          pathname === '/forgot-password' ||
          pathname === '/reset-password' ||
          pathname.endsWith('/login') ||
          pathname === '/checkout' ||
          pathname.startsWith('/checkout') ||
          pathname === '/register' ||
          pathname.startsWith('/register') ||
          (pathname === '/admin' && !isStaff) ||
          isCatalogChooserRoute(pathname);

        if (shouldRedirect) {
          clearRegistrationDrafts();
          const destination = resolveAuthenticatedRedirect(u);
          const destPath = destination.split('?')[0].toLowerCase();
          if (destPath !== pathname) {
            window.history.replaceState({}, '', destination);
            setCurrentPath(destPath);
            const pParts = destPath.split('/').filter(Boolean);
            if (pParts.length > 0 && !RESERVED_SLUGS.includes(pParts[0])) {
              setActiveSlug(pParts[0]);
            }
          }
        }
      } else {
        const recovery = resolveForgotPasswordEntryRoute(pathname, window.location.search);
        if (recovery.isRecoveryRoute) {
          setForgotEmail(recovery.prefillEmail);
          setForgotOtpPrefill(recovery.prefillOtp);
          setForgotPasswordStep(recovery.initialStep);
          setShowForgotPasswordModal(true);
        } else {
          setShowForgotPasswordModal(false);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [token, currentUser, clearRegistrationIfLeavingOrStep1]);

  useEffect(() => {
    const pathname = window.location.pathname.toLowerCase();
    const {
      token: curTokenProp,
      currentUser: curUserProp,
      clearRegistrationIfLeavingOrStep1: clearRegFn,
    } = latestRef.current;
    clearRegFn(pathname);
    const curToken = getClientSessionMarker() || curTokenProp;
    if (!curToken || isTokenExpired(curToken)) return;

    const rawUser = localStorage.getItem('catavor_user');
    let u: any = curUserProp;
    if (!u && rawUser) {
      try { u = JSON.parse(rawUser); } catch { }
    }
    const isStaff = isPlatformAdmin(u);
    const shouldRedirect =
      pathname === '/login' ||
      pathname === '/forgot-password' ||
      pathname === '/reset-password' ||
      pathname.endsWith('/login') ||
      pathname === '/checkout' ||
      pathname.startsWith('/checkout') ||
      pathname === '/register' ||
      pathname.startsWith('/register') ||
      ((pathname === '/admin' || pathname.startsWith('/admin/')) && !isStaff) ||
      isCatalogChooserRoute(pathname);

    if (!shouldRedirect) return;

    clearRegistrationDrafts();
    const destination = resolveAuthenticatedRedirect(u);
    const destPath = destination.split('?')[0].toLowerCase();
    if (destPath === pathname) return;

    window.history.replaceState({}, '', destination);
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setCurrentPath(destPath);
      const parts = destPath.split('/').filter(Boolean);
      if (parts.length > 0 && !RESERVED_SLUGS.includes(parts[0])) {
        setActiveSlug(parts[0]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Guarantee every route transition on Tablet starts cleanly at the top
  useScrollToTopOnNavigation([currentPath, activeSlug], {
    skipInitial: false,
    respectHashOnInitial: true,
  });

  const isPlatformAdminPath = currentPath === '/admin' || currentPath.startsWith('/admin/') || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');

  const handleThemeChange = useCallback((newTheme: string, newThemeConfig?: Record<string, unknown> | null) => {
    setStoreTheme(prev => (prev === newTheme ? prev : newTheme));
    if (newThemeConfig !== undefined) {
      setStoreInfo(prev =>
        prev
          ? { ...prev, theme: newTheme, theme_config: newThemeConfig }
          : { theme: newTheme, theme_config: newThemeConfig },
      );
    }
    if (activeSlug) {
      writeCachedPublicStoreTheme(
        activeSlug,
        newTheme,
        newThemeConfig ? { theme_config: newThemeConfig } : undefined,
      );
    }
  }, [activeSlug]);

  return {
    activeSlug,
    currentPath,
    dynamicPlatformDarkLogo,
    dynamicPlatformLightLogo,
    forgotEmail,
    forgotOtpPrefill,
    forgotPasswordStep,
    handleThemeChange,
    initialProofUrl,
    initialRecoveryEntry,
    initialSubscriptionOrders,
    isAppInitializing,
    isPlatformAdminPath,
    navigateTo,
    openForgotPasswordModal,
    platformBranding,
    platformFaqs,
    platformSettings,
    rekberSettings,
    setActiveSlug,
    setCurrentPath,
    setForgotEmail,
    setForgotOtpPrefill,
    setForgotPasswordStep,
    setInitialProofUrl,
    setInitialSubscriptionOrders,
    setIsAppInitializing,
    setPlatformFaqs,
    setPlatformSettings,
    setRekberSettings,
    setShowForgotPasswordModal,
    setStoreInfo,
    setStoreTheme,
    setSubscriptionPlans,
    setTabletCatalogAdCtx,
    showForgotPasswordModal,
    storeInfo,
    storeTheme,
    subscriptionPlans,
    tabletCatalogAdCtx,
  };
}
