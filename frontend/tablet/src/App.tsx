import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Lock,
  Mail,
  Store,
  ShieldCheck,
  ShieldAlert,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  Sparkles,
  Home
} from 'lucide-react';
const TabletPublicLanding = React.lazy(() => import('./components/TabletPublicLanding').then(m => ({ default: m.TabletPublicLanding })));
import type { TabletCatalogAdContext } from './components/TabletStoreCatalog';
const TabletStoreCatalog = React.lazy(() => import('./components/TabletStoreCatalog').then(m => ({ default: m.TabletStoreCatalog })));
import { resolveProofImageUrl } from './utils/proofImageUrl';
const TabletMerchantAdmin = React.lazy(() => import('./components/TabletMerchantAdmin').then(m => ({ default: m.TabletMerchantAdmin })));
const TabletPlatformConsole = React.lazy(() => import('./components/TabletPlatformConsole').then(m => ({ default: m.TabletPlatformConsole })));
const TabletCheckoutView = React.lazy(() => import('./components/TabletCheckoutView').then(m => ({ default: m.TabletCheckoutView })));
const TabletRegisterView = React.lazy(() => import('./components/TabletRegisterView').then(m => ({ default: m.TabletRegisterView })));
const TabletPoliciesView = React.lazy(() => import('./components/TabletPoliciesView').then(m => ({ default: m.TabletPoliciesView })));
import { type UserRBACInfo, isPlatformAdmin } from './utils/rbac';
import { isTokenExpired } from './utils/auth';
import {
  subscribeAuthSync,
  broadcastAuthEvent,
  saveUserActiveSlug,
  clearUserActiveSlug,
  resolveAuthenticatedRedirect,
  hasValidSessionToken,
  clearRegistrationDrafts,
  appendViewParam,
  trySilentCookieRefresh
} from './utils/authSync';
import { initGoogleAdSense, syncGoogleAdSenseHead } from './utils/googleAdSense';
import { initGoogleAnalytics, trackPageView } from './utils/googleAnalytics';
import { CookieConsentBanner } from '../../shared/monetization/CookieConsentBanner';
import { smartBack, useModalBackHandler } from './utils/navigation';
const SharedForgotPasswordModal = React.lazy(() => import('../../shared/auth/SharedForgotPasswordModal').then(m => ({ default: m.SharedForgotPasswordModal })));
import { resolveForgotPasswordEntryRoute } from '../../shared/auth/forgotPassword';
const SharedPublicHelpPage = React.lazy(() => import('../../shared/support/SharedPublicHelpPage').then(m => ({ default: m.SharedPublicHelpPage })));
const SharedPublicAboutContactPage = React.lazy(() => import('../../shared/platform/SharedPublicAboutContactPage').then(m => ({ default: m.SharedPublicAboutContactPage })));
import { SharedCheckoutOnboardingGate } from '../../shared/subscription/SharedCheckoutOnboardingGate';
import { hasRegistrationCheckoutDraft, resolvePortalTabPath } from '../../shared/navigation/portalTabRoute';
import { clearClientAuthStorage } from '../../shared/auth/authSessionCleanup';
import {
  persistSafeRegistrationDraft,
  purgeOAuthBroadcastStorage,
  readSafeRegistrationDraft,
  validateStrictOAuthState,
} from '../../shared/auth/ephemeralRegistrationCredentials';
import { COOKIE_SESSION_MARKER, getClientSessionMarker, hasClientSessionMarker, markClientSessionActive } from '../../shared/auth/cookieSession';
import { fetchStoreProfileDeduped, invalidateStoreProfileCache } from '../../shared/store/storeProfileFetcher';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExternalLinkWarningModal } from './components/ExternalLinkWarningModal';
import { buildPublicStorePath, getCustomDomainMeta } from '../../shared/custom-domain/hostContext';
import {
  usePlatformBranding,
  resolveBrandingAssetSrc,
  seedPlatformBrandingCache,
  syncDocumentBranding
} from '../../shared/branding/platformBranding';
const MFAChallengeView = React.lazy(() => import('./components/MFAChallengeView').then(m => ({ default: m.MFAChallengeView })));
const MFAOnboardingModal = React.lazy(() => import('./components/MFAOnboardingModal').then(m => ({ default: m.MFAOnboardingModal })));
import { CatalogFieldError, catalogInvalidInputStyle } from '../../shared/catalog/CatalogFieldValidationUI';
import {
  focusFieldByKey,
  validateLoginFields,
  type FieldErrors,
} from '../../shared/validation/commonFormValidation';

const RESERVED_SLUGS = [
  'api', 'sanctum', 'desktop', 'tablet', 'mobile', 'assets', 'login', 'forgot-password', 'reset-password', 'register', 'checkout', 'admin', 'platform', 'ops',
  'system', 'dashboard', 'settings', 'pengaturan', 'help', 'bantuan', 'support',
  'catalogs', 'select-catalog', 'stores', 'u',
  'tentang-kami', 'tentang', 'about', 'kontak', 'contact',
  'terms', 'privacy', 'syarat-ketentuan', 'kebijakan-privasi', 'acceptable-use', 'acceptable_use', 'ketentuan-penggunaan',
  'policies', 'kebijakan', 'legal', 'prohibited', 'barang-terlarang',
  'subscription', 'ketentuan-langganan', 'langganan', 'transactions', 'pedoman-transaksi', 'moderation', 'standar-moderasi'
];

export const isCatalogChooserRoute = (path: string): boolean => {
  const p = path.toLowerCase().replace(/\/$/, '');
  return p === '/catalogs' || p === '/select-catalog' || p === '/stores';
};

export const extractSlugFromPath = (pathname: string): string | null => {
  const customSlug = getCustomDomainMeta().slug;
  if (customSlug) return customSlug;
  if (!pathname) return null;
  const parts = pathname.split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return null;
  // Format /u/:slug atau /login/:slug atau /login/:slug/admin
  if ((parts[0].toLowerCase() === 'u' || parts[0].toLowerCase() === 'login') && parts.length > 1 && !RESERVED_SLUGS.includes(parts[1].toLowerCase())) {
    return parts[1].toLowerCase();
  }
  // Format /:slug or /:slug/admin or /:slug/login
  if (!RESERVED_SLUGS.includes(parts[0].toLowerCase())) {
    return parts[0].toLowerCase();
  }
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search).get('slug');
      if (q && !RESERVED_SLUGS.includes(q.toLowerCase())) return q.toLowerCase();
    } catch { }
  }
  return null;
};


export const TabletGlobalSecurityModal: React.FC = () => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const handlePrompt = (e: any) => {
      if (e.detail?.url) {
        setUrl(e.detail.url);
      }
    };
    window.addEventListener('catavor_prompt_external_url', handlePrompt);
    return () => window.removeEventListener('catavor_prompt_external_url', handlePrompt);
  }, []);

  if (!url) return null;
  return <ExternalLinkWarningModal url={url} onClose={() => setUrl(null)} />;
};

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
  }
};

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => getClientSessionMarker() || '');
  const [currentUser, setCurrentUser] = useState<UserRBACInfo | null>(() => {
    try {
      const saved = localStorage.getItem('catavor_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [storeTheme, setStoreTheme] = useState<string>(() => {
    return localStorage.getItem('catavor_theme') || 'navy';
  });

  const [isAppInitializing, setIsAppInitializing] = useState<boolean>(true);
  const [initialProofUrl, setInitialProofUrl] = useState<string | null>(null);
  const [initialSubscriptionOrders, setInitialSubscriptionOrders] = useState<any[]>([]);

  // Routing State
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/';
  });

  // Active Store Slug
  const [activeSlug, setActiveSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return extractSlugFromPath(window.location.pathname);
  });

  // Store Profile & Settings (Cached / Live)
  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({});
  const platformBranding = usePlatformBranding({
    syncHead: !activeSlug,
    isStorefront: Boolean(activeSlug),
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
  const [storeInfo, setStoreInfo] = useState<{ title?: string; logo_url?: string; theme?: string; plan?: string; is_suspended?: boolean; dormancy_status?: string; is_blacklisted?: boolean } | null>(() => {
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem('catavor_settings');
        if (raw) {
          const s = JSON.parse(raw);
          return { title: s.store_title, logo_url: s.store_logo_url, theme: s.store_theme };
        }
      } catch { }
    }
    return null;
  });

  // Identitas mitra escrow dari /api/settings, untuk kartu Rekber di landing.
  const [rekberSettings, setRekberSettings] = useState<{ logoUrl: string; partnerName: string; websiteUrl: string; waNumber: string }>({
    logoUrl: '',
    partnerName: 'Rekber Syariah',
    websiteUrl: 'https://rekbersyariah.com',
    waNumber: '62811220227'
  });
  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);
  const [platformFaqs, setPlatformFaqs] = useState<any[]>([]);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginFieldErrors, setLoginFieldErrors] = useState<FieldErrors<'email' | 'password'>>({});
  const [mfaChallenge, setMfaChallenge] = useState<{ challenge: string; email: string; slug: string } | null>(null);
  const [mfaSetupPending, setMfaSetupPending] = useState<{ setupToken: string; email: string; slug: string } | null>(null);
  const [loginRedirectPortal, setLoginRedirectPortal] = useState<string | null>(null);

  // Forgot Password Modal State (Tablet)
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

  useModalBackHandler({
    isOpen: showForgotPasswordModal,
    onClose: () => setShowForgotPasswordModal(false),
    modalId: 'tablet-forgot-password-modal',
  });

  // Persistent device classification cookie for resilient form-factor retention across refreshes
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

  // Preload and hydrate proof photo on reload (?order=...&proof=1) and manage App Readiness Gate
  useEffect(() => {
    let isMounted = true;
    const initApp = async () => {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const orderParam = urlParams.get('order');
        const proofParam = urlParams.get('proof');
        if (orderParam && proofParam) {
          try {
            const effectiveToken = token || getClientSessionMarker();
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
      if (isMounted) {
        setTimeout(() => setIsAppInitializing(false), 150);
      }
    };
    initApp();
    return () => {
      isMounted = false;
    };
  }, []);

  // Dynamic Theme Sync (navy, emerald, cyberpunk, ocean, pastel, sage, nordic, cream)
  useEffect(() => {
    // Platform pages (public landing, login, register, platform admin, policies) always use the platform default theme ('navy')
    const isPlatformPage =
      currentPath === '/' || currentPath === '/login' || currentPath === '/forgot-password' || currentPath === '/reset-password' ||
      currentPath === '/bantuan' || currentPath === '/help' || currentPath === '/support' ||
      currentPath === '/tentang-kami' || currentPath === '/tentang' || currentPath === '/about' ||
      currentPath === '/kontak' || currentPath === '/contact' ||
      currentPath === '/register' || currentPath.startsWith('/register/') ||
      currentPath === '/checkout' || currentPath.startsWith('/admin') ||
      currentPath === '/terms' || currentPath === '/privacy' || currentPath === '/syarat-ketentuan' || currentPath === '/kebijakan-privasi' ||
      currentPath === '/acceptable-use' || currentPath === '/acceptable_use' || currentPath === '/ketentuan-penggunaan' ||
      currentPath === '/policies' || currentPath === '/kebijakan' || currentPath === '/legal' ||
      currentPath === '/prohibited' || currentPath === '/barang-terlarang' ||
      currentPath === '/subscription' || currentPath === '/ketentuan-langganan' ||
      currentPath === '/transactions' || currentPath === '/pedoman-transaksi' ||
      currentPath === '/moderation' || currentPath === '/standar-moderasi';
    const resolvedTheme = isPlatformPage ? 'navy' : (storeTheme || 'navy');
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.body.setAttribute('data-theme', resolvedTheme);
    if (!isPlatformPage) {
      localStorage.setItem('catavor_theme', resolvedTheme);
    }
  }, [storeTheme, currentPath]);

  // Dynamic Google AdSense & GA4 Runtime Initialization
  useEffect(() => {
    const fetchPlatformSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          const s = data.data || data;
          if (s) {
            setPlatformSettings(s);
            seedPlatformBrandingCache(s);
            if (!activeSlug) {
              syncDocumentBranding(s, { isStorefront: false });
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
            if (s.ga_measurement_id) {
              const isGaEnabled = s.ga_enabled === '1' || s.ga_enabled === 'true';
              initGoogleAnalytics(s.ga_measurement_id, isGaEnabled);
              trackPageView(window.location.pathname + window.location.search);
            }
          }
        }
      } catch (err) {
        console.warn('Failed to fetch platform settings for GA4 / AdSense:', err);
      }
    };
    fetchPlatformSettings();
    const fetchPlans = async () => {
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
    };
    const fetchFaqs = async () => {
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
    };
    fetchPlans();
    fetchFaqs();
    const handleSyncSettings = () => {
      fetchPlatformSettings();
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
  }, []);

  // Reaktif sinkronkan Google AdSense di head hanya pada katalog publik paket Free yang aktif & berkonten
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

  // Fetch store profile and dynamic theme when activeSlug is available
  useEffect(() => {
    setTabletCatalogAdCtx({
      itemCount: 0,
      isSuspended: false,
      dormancyStatus: undefined,
      isBlacklisted: false,
      isPublicCatalogTab: false,
    });
    if (!activeSlug) {
      setStoreInfo(null);
      return;
    }
    setStoreInfo(null);
    let isMounted = true;
    const fetchStoreProfile = async () => {
      try {
        const st = await fetchStoreProfileDeduped(activeSlug);
        if (st && isMounted) {
          setStoreInfo({
            title: st.store_title || st.name,
            logo_url: st.store_logo_url,
            theme: st.store_theme,
            plan: st.plan || 'free',
            is_suspended: Boolean(st.is_suspended),
            dormancy_status: st.dormancy_status,
            is_blacklisted: Boolean(st.is_blacklisted),
          });
          if (st.store_theme) {
            setStoreTheme(st.store_theme);
          }
        }
      } catch (err) {
        console.error('Failed to load store profile in tablet:', err);
      }
    };
    fetchStoreProfile();
    return () => { isMounted = false; };
  }, [activeSlug]);

  // Session Token & RBAC Verification Hook on Mount
  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    const verifySession = async () => {
      if (!token) return;
      let activeToken = token;
      if (isTokenExpired(activeToken)) {
        const refreshed = await trySilentCookieRefresh();
        if (!refreshed) {
          handleUnauthorized();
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
              const destination = resolveAuthenticatedRedirect(data.user);
              const destPath = destination.split('?')[0].toLowerCase();
              if (destPath !== curPath) {
                navigateTo(destination);
              }
            }
          } else {
            handleUnauthorized();
          }
        } else if (res.status === 401 || res.status === 403) {
          if (res.status === 401) {
            if (hasClientSessionMarker()) {
              const refreshed = await trySilentCookieRefresh();
              if (refreshed) { setToken(COOKIE_SESSION_MARKER); return; }
            }
          }
          handleUnauthorized();
        }
      } catch (err) {
        console.warn('Session verification error:', err);
      }
    };
    verifySession();
    return () => {
      isMounted = false;
    };
  }, [token]);

  // Handle URL change & proactive /login redirect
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

      setCurrentPath(pathname);
      const parts = pathname.split('/').filter(Boolean);
      if (parts.length > 0 && !RESERVED_SLUGS.includes(parts[0])) {
        setActiveSlug(parts[0]);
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
  }, [token, currentUser]);

  // Initial mount route check: if at /login, /admin (non-staff), /checkout, /register, or /catalogs with active token, immediately redirect to admin dashboard
  useEffect(() => {
    const pathname = window.location.pathname.toLowerCase();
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
        ((pathname === '/admin' || pathname.startsWith('/admin/')) && !isStaff) ||
        isCatalogChooserRoute(pathname);

      if (shouldRedirect) {
        clearRegistrationDrafts();
        const destination = resolveAuthenticatedRedirect(u);
        const destPath = destination.split('?')[0].toLowerCase();
        if (destPath !== pathname) {
          window.history.replaceState({}, '', destination);
          setCurrentPath(destPath);
          const parts = destPath.split('/').filter(Boolean);
          if (parts.length > 0 && !RESERVED_SLUGS.includes(parts[0])) {
            setActiveSlug(parts[0]);
          }
        }
      }
    }
  }, []);

  const navigateTo = (path: string, options?: { replace?: boolean }) => {
    if (options?.replace) {
      window.history.replaceState({}, '', path);
    } else {
      window.history.pushState({}, '', path);
    }
    const [pathname, searchPart = ''] = path.split('?');
    const normalizedPath = pathname.toLowerCase();
    setCurrentPath(normalizedPath);
    const slug = extractSlugFromPath(normalizedPath);
    setActiveSlug(slug);
    const recovery = resolveForgotPasswordEntryRoute(normalizedPath, searchPart);
    if (recovery.isRecoveryRoute && !hasValidSessionToken()) {
      setForgotEmail(recovery.prefillEmail);
      setForgotOtpPrefill(recovery.prefillOtp);
      setForgotPasswordStep(recovery.initialStep);
      setShowForgotPasswordModal(true);
    }
  };

  const isPlatformAdminPath = currentPath === '/admin' || currentPath.startsWith('/admin/') || currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/');

  // Industry-standard centralized 401/unauthorized session eviction handler
  const handleUnauthorized = (
    msg = 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.',
    customRedirectUrl?: string,
    shouldBroadcast: boolean = true
  ) => {
    const isStaff = isPlatformAdmin(currentUser);
    const targetLoginUrl = customRedirectUrl || (isStaff || isPlatformAdminPath ? '/admin' : (activeSlug ? `/${activeSlug}/admin` : '/login'));
    clearClientAuthStorage(currentUser?.id);
    clearUserActiveSlug(currentUser?.id);
    invalidateStoreProfileCache();
    setToken(null);
    setCurrentUser(null);
    setLoginError(msg);
    if (shouldBroadcast) {
      broadcastAuthEvent({ type: 'LOGOUT', explicit: false });
    }
    navigateTo(targetLoginUrl);
  };

  // Safe logout with smart redirect to dedicated admin portal (/admin) or merchant login (/login)
  const handleLogout = async (customRedirectUrl?: string) => {
    const isStaff = isPlatformAdmin(currentUser);
    const targetLoginUrl = customRedirectUrl || (isStaff || isPlatformAdminPath ? '/admin' : '/login');
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });
    } catch {
      // Ignore network errors during logout
    }
    broadcastAuthEvent({ type: 'LOGOUT', explicit: true });
    clearClientAuthStorage(currentUser?.id);
    clearUserActiveSlug(currentUser?.id);
    invalidateStoreProfileCache();
    setToken(null);
    setCurrentUser(null);
    setLoginError(null);
    navigateTo(targetLoginUrl);
  };

  const handleLogoutRef = useRef(handleLogout);
  handleLogoutRef.current = handleLogout;
  const handleAdminLogout = useCallback(() => {
    void handleLogoutRef.current('/admin');
  }, []);

  // Industry Best Practice: Cross-Tab Session & Store Synchronization
  useEffect(() => {
    const unsubscribe = subscribeAuthSync((event) => {
      if (event.type === 'LOGOUT') {
        if (token) {
          const isStaff = isPlatformAdmin(currentUser);
          const redirectUrl = event.explicit === true ? (isStaff || isPlatformAdminPath ? '/admin' : '/login') : undefined;
          handleUnauthorized('Sesi akun telah keluar dari tab lain.', redirectUrl, false);
        }
      } else if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          setToken(storedToken);
          const rawUser = localStorage.getItem('catavor_user');
          let parsedUser: any = null;
          if (rawUser) {
            try {
              parsedUser = JSON.parse(rawUser);
              setCurrentUser(parsedUser);
            } catch { }
          }
          if (isPlatformAdminPath && isPlatformAdmin(parsedUser || currentUser)) {
            const currentTab = new URLSearchParams(window.location.search).get('tab');
            if (!currentTab || currentTab === 'login') {
              navigateTo('/admin?tab=dashboard');
            }
          }
        }
      }
    });
    return () => unsubscribe();
  }, [token, isPlatformAdminPath, currentUser]);

  const handleThemeChange = useCallback((newTheme: string) => {
    setStoreTheme(prev => (prev === newTheme ? prev : newTheme));
  }, []);

  // Perform Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginRedirectPortal(null);
    const validation = validateLoginFields({
      email: loginEmail,
      password: loginPassword,
    });
    if (!validation.valid) {
      setLoginFieldErrors(validation.errors);
      if (validation.firstErrorKey) {
        focusFieldByKey(`login_${validation.firstErrorKey}`, document);
      }
      return;
    }
    setLoginFieldErrors({});
    setLoginLoading(true);
    const authPortal = isPlatformAdminPath ? 'admin' : 'merchant';
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Auth-Portal': authPortal,
        },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          portal: authPortal,
        })
      });
      const json = await res.json();
      if (res.ok && json.success && json.mfa_required) {
        setMfaChallenge({ challenge: json.challenge, email: loginEmail, slug: activeSlug || '' });
        return;
      }
      if (res.ok && json.success && (json.mfa_setup_required || json.requires_2fa_setup) && json.setup_token) {
        setMfaSetupPending({ setupToken: json.setup_token, email: loginEmail, slug: activeSlug || '' });
        return;
      }
      if (res.ok && json.success && json.user) {
        markClientSessionActive();
        localStorage.setItem('catavor_user', JSON.stringify(json.user || {}));
        const rawStoresList = Array.isArray(json.stores) ? json.stores : [];
        const availableStores = rawStoresList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        localStorage.setItem('catavor_stores', JSON.stringify(availableStores));

        setToken(COOKIE_SESSION_MARKER);
        setCurrentUser(json.user);
        if (json.active_store?.store_theme || json.user?.store_theme) {
          setStoreTheme(json.active_store?.store_theme || json.user?.store_theme);
        }

        let targetSlug: string | null = null;
        if (availableStores.length === 1 && availableStores[0]?.slug) {
          const singleSlug = String(availableStores[0].slug);
          targetSlug = singleSlug;
          localStorage.setItem('catavor_active_slug', singleSlug);
          try { sessionStorage.setItem('catavor_active_slug_selected', singleSlug); } catch { }
          if (json.user?.id) saveUserActiveSlug(json.user.id, singleSlug);
        } else {
          localStorage.removeItem('catavor_active_slug');
          try { sessionStorage.removeItem('catavor_active_slug_selected'); } catch { }
        }

        setLoginEmail('');
        setLoginPassword('');
        const destination = resolveAuthenticatedRedirect(json.user, targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: json.user?.id || '0', token: COOKIE_SESSION_MARKER });
        navigateTo(destination);
      } else {
        setLoginError(json.message || 'Email atau password tidak sesuai.');
        if (json.redirect_portal) {
          setLoginRedirectPortal(json.redirect_portal);
        } else {
          setLoginRedirectPortal(null);
        }
      }
    } catch {
      setLoginError('Gagal menghubungi server. Periksa koneksi internet Anda.');
      setLoginRedirectPortal(null);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleMFAVerified = (json: any) => {
    const pending = mfaChallenge;
    setMfaChallenge(null);
    if (!pending || !json?.user) {
      setLoginError('Respons verifikasi tidak lengkap. Silakan login ulang.');
      return;
    }
    markClientSessionActive();
    localStorage.setItem('catavor_user', JSON.stringify(json.user));
    const stores = Array.isArray(json.stores) ? json.stores.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted) : [];
    localStorage.setItem('catavor_stores', JSON.stringify(stores));
    setToken(COOKIE_SESSION_MARKER);
    setCurrentUser(json.user);
    if (json.active_store?.store_theme || json.user?.store_theme) setStoreTheme(json.active_store?.store_theme || json.user?.store_theme);
    const targetSlug = pending.slug || (stores.length === 1 ? stores[0].slug : null);
    if (targetSlug) {
      localStorage.setItem('catavor_active_slug', targetSlug);
      try { sessionStorage.setItem('catavor_active_slug_selected', targetSlug); } catch { }
      if (json.user?.id) saveUserActiveSlug(json.user.id, targetSlug);
    } else {
      localStorage.removeItem('catavor_active_slug');
      try { sessionStorage.removeItem('catavor_active_slug_selected'); } catch { }
    }
    setLoginEmail('');
    setLoginPassword('');
    const destination = resolveAuthenticatedRedirect(json.user, targetSlug);
    broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: json.user?.id || '0', token: COOKIE_SESSION_MARKER });
    navigateTo(destination);
  };

  // Google OAuth SSO Handler
  const processGoogleUserPayload = async (googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) => {
    setLoginLoading(true);
    setLoginError(null);
    const authPortal = isPlatformAdminPath ? 'admin' : 'merchant';
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Portal': authPortal,
        },
        body: JSON.stringify({
          email: googleUser.email || '',
          name: googleUser.name || '',
          google_id: googleUser.google_id || '',
          avatar: googleUser.avatar || '',
          token: googleUser.token || '',
          credential: googleUser.credential || '',
          portal: authPortal,
          store_slug: activeSlug || '',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
        })
      });

      const data = await res.json();
      const isRegisterFlow = currentPath.startsWith('/register') || (typeof window !== 'undefined' && window.location.pathname.startsWith('/register'));

      if (!res.ok || !data.success) {
        const errMsg = data?.message || 'Gagal otentikasi Google SSO.';
        if (isRegisterFlow) {
          window.dispatchEvent(new CustomEvent('catavor:register-error', {
            detail: { message: errMsg, email: data?.google_data?.email || googleUser.email || '', name: data?.google_data?.name || googleUser.name || '' }
          }));
        } else {
          setLoginError(errMsg);
        }
        return;
      }

      if (data.success && data.mfa_required && data.challenge) {
        setMfaChallenge({
          challenge: data.challenge,
          email: data.user?.email || googleUser.email || 'akun Anda',
          slug: activeSlug || '',
        });
        return;
      }
      if (data.success && (data.mfa_setup_required || data.requires_2fa_setup) && data.setup_token) {
        setMfaSetupPending({
          setupToken: data.setup_token,
          email: data.user?.email || googleUser.email || 'staf pengelola',
          slug: activeSlug || '',
        });
        return;
      }
      if (data.success && !data.requires_store_info && data.user && (data.user.store_slug || data.active_store?.slug || isPlatformAdmin(data.user) || (Array.isArray(data.stores) && data.stores.length > 0))) {
        markClientSessionActive();
        if (data.user) {
          localStorage.setItem('catavor_user', JSON.stringify(data.user));
          setCurrentUser(data.user);
        }
        const rawStoresList = Array.isArray(data.stores) ? data.stores : [];
        const availableStores = rawStoresList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        localStorage.setItem('catavor_stores', JSON.stringify(availableStores));

        setToken(COOKIE_SESSION_MARKER);
        if (data.active_store?.store_theme || data.user?.store_theme) {
          setStoreTheme(data.active_store?.store_theme || data.user?.store_theme);
        }
        let targetSlug: string | null = null;
        if (availableStores.length === 1 && availableStores[0]?.slug) {
          const singleSlug = String(availableStores[0].slug);
          targetSlug = singleSlug;
          localStorage.setItem('catavor_active_slug', singleSlug);
          try { sessionStorage.setItem('catavor_active_slug_selected', singleSlug); } catch { }
          if (data.user?.id) saveUserActiveSlug(data.user.id, singleSlug);
        } else {
          localStorage.removeItem('catavor_active_slug');
          try { sessionStorage.removeItem('catavor_active_slug_selected'); } catch { }
        }

        const destination = resolveAuthenticatedRedirect(data.user, targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user?.id || '0', token: COOKIE_SESSION_MARKER });
        navigateTo(destination);
      } else if (data.success && (data.requires_store_info || data.is_new_user || !data.user)) {
        const userEmail = (data.google_data?.email || data.user?.email || googleUser.email || '').toLowerCase().trim();
        const userName = data.google_data?.name || data.user?.name || googleUser.name || 'Pemilik Toko';
        const userGoogleId = data.google_data?.google_id || data.user?.google_id || googleUser.google_id || '';
        const userAvatar = data.google_data?.avatar || data.user?.avatar || googleUser.avatar || '';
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
        persistSafeRegistrationDraft(updatedForm);
        window.dispatchEvent(new CustomEvent('catavor:register-form-updated', { detail: updatedForm }));
        navigateTo('/register/step-2');
      } else {
        setLoginError(data.message || 'Otentikasi Google gagal diproses.');
      }
    } catch {
      setLoginError('Terjadi kesalahan saat otentikasi Google SSO.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleOAuthToken = async (accessToken: string) => {
    try {
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (userInfoRes.ok) {
        const googleUser = await userInfoRes.json();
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
    } catch (_) { }
    processGoogleUserPayload({ token: accessToken });
  };

  const handleGoogleSSO = () => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || String(platformSettings?.google_client_id || '').trim() || (window as any).GOOGLE_CLIENT_ID || '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

    // 1. Google Identity Services GSI SDK
    if ((window as any).google?.accounts?.oauth2) {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: async (tokenResponse: any) => {
            if (tokenResponse.access_token) {
              handleOAuthToken(tokenResponse.access_token);
            }
          }
        });
        client.requestAccessToken();
        return;
      } catch (err) {
        console.warn('GSI init error, switching to OAuth popup:', err);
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

    if (popup) {
      const checkPopup = setInterval(() => {
        try {
          if (!popup || popup.closed) {
            clearInterval(checkPopup);
            return;
          }
          let currentHref = '';
          try { currentHref = popup.location?.href || ''; } catch (_) { }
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
              handleOAuthToken(accessToken);
            }
          }
        } catch (_) { }
      }, 500);
    }
  };

  // Google OAuth Cross-Window Listener
  useEffect(() => {
    const validateOAuthState = (returnedState: string | null): boolean => {
      const ok = validateStrictOAuthState(returnedState);
      if (!ok) {
        console.error('OAuth state CSRF validation failed');
      }
      return ok;
    };

    const handleAuthMessage = (event: MessageEvent) => {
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

    const handleStorage = (e: StorageEvent) => {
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
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('message', handleAuthMessage);
      window.removeEventListener('storage', handleStorage);
      if (bc) bc.close();
    };
  }, []);

  // Industry Best Practice: Cross-Tab Session & Store Synchronization for Tablet
  useEffect(() => {
    const unsubscribe = subscribeAuthSync((event) => {
      if (event.type === 'LOGIN_SUCCESS') {
        const storedToken = getClientSessionMarker() || (event.token ? COOKIE_SESSION_MARKER : null);
        if (storedToken) {
          if (storedToken !== token) {
            setToken(storedToken);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) setCurrentUser(parsedUser);

            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try {
                const parsedStores = JSON.parse(rawStores);
                if (Array.isArray(parsedStores) && parsedStores.length > 0 && parsedStores[0]?.slug) {
                  setActiveSlug(parsedStores[0].slug);
                }
              } catch { }
            }
          }

          const currentP = window.location.pathname.toLowerCase();
          let parsedUser: any = null;
          try {
            const rawUser = localStorage.getItem('catavor_user');
            if (rawUser) parsedUser = JSON.parse(rawUser);
          } catch { }
          if (!parsedUser) parsedUser = currentUser;

          const isStaff = isPlatformAdmin(parsedUser);
          const isGenericAdmin = currentP === '/admin' || currentP.startsWith('/admin/');
          const isLogin = currentP === '/login' || currentP.endsWith('/login');
          const isChooser = currentP === '/catalogs' || isCatalogChooserRoute(currentP);
          const isHome = (currentP === '/' || currentP === '') && !getCustomDomainMeta().slug;

          if (isLogin || isHome || isChooser || (isGenericAdmin && !isStaff)) {
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser);
            navigateTo(redirectUrl);
          }
        }
      } else if (event.type === 'STORE_CHANGED') {
        if ((event.token || hasClientSessionMarker()) && !token) {
          markClientSessionActive();
          setToken(COOKIE_SESSION_MARKER);
        }
        const rawUser = localStorage.getItem('catavor_user');
        if (rawUser) {
          try { setCurrentUser(JSON.parse(rawUser)); } catch {}
        }
        if (event.slug && event.slug !== activeSlug) {
          setActiveSlug(event.slug);
        }
      }
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        const storedToken = getClientSessionMarker();
        if (storedToken && !isTokenExpired(storedToken)) {
          if (storedToken !== token) {
            setToken(COOKIE_SESSION_MARKER);
            const rawUser = localStorage.getItem('catavor_user');
            let parsedUser: any = null;
            try { parsedUser = rawUser ? JSON.parse(rawUser) : null; } catch { }
            if (parsedUser) setCurrentUser(parsedUser);

            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              try {
                const parsedStores = JSON.parse(rawStores);
                if (Array.isArray(parsedStores) && parsedStores.length > 0 && parsedStores[0]?.slug) {
                  setActiveSlug(parsedStores[0].slug);
                }
              } catch { }
            }
          }
          const currentP = window.location.pathname.toLowerCase();
          let parsedUser: any = null;
          try {
            const rawUser = localStorage.getItem('catavor_user');
            if (rawUser) parsedUser = JSON.parse(rawUser);
          } catch { }
          if (!parsedUser) parsedUser = currentUser;

          const isStaff = isPlatformAdmin(parsedUser);
          const isGenericAdmin = currentP === '/admin' || currentP.startsWith('/admin/');
          const isLogin = currentP === '/login' || currentP.endsWith('/login');
          const isChooser = currentP === '/catalogs' || isCatalogChooserRoute(currentP);
          const isHome = (currentP === '/' || currentP === '') && !getCustomDomainMeta().slug;

          if (isLogin || isHome || isChooser || (isGenericAdmin && !isStaff)) {
            const redirectUrl = resolveAuthenticatedRedirect(parsedUser);
            navigateTo(redirectUrl);
          }
        }
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      unsubscribe();
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [token, currentUser, activeSlug, currentPath]);

  const isLoginRoute = currentPath === '/login' || currentPath === '/forgot-password' || currentPath === '/reset-password';
  const isCheckoutRoute = currentPath === '/checkout' || currentPath.startsWith('/checkout/');
  const isRegisterRoute = currentPath === '/register' || currentPath.startsWith('/register/');
  const isPolicyRoute =
    currentPath === '/terms' || currentPath === '/syarat-ketentuan' ||
    currentPath === '/privacy' || currentPath === '/kebijakan-privasi' ||
    currentPath === '/acceptable-use' || currentPath === '/acceptable_use' || currentPath === '/ketentuan-penggunaan' ||
    currentPath === '/prohibited' || currentPath === '/barang-terlarang' ||
    currentPath === '/policies' || currentPath === '/kebijakan' || currentPath === '/legal' ||
    currentPath === '/subscription' || currentPath === '/ketentuan-langganan' ||
    currentPath === '/transactions' || currentPath === '/pedoman-transaksi' ||
    currentPath === '/moderation' || currentPath === '/standar-moderasi';
  const isHelpRoute = currentPath === '/bantuan' || currentPath === '/help' || currentPath === '/support';
  const isAboutRoute = currentPath === '/tentang-kami' || currentPath === '/tentang' || currentPath === '/about';
  const isContactRoute = currentPath === '/kontak' || currentPath === '/contact';
  const isCatalogChooser = isCatalogChooserRoute(currentPath);
  const isStoreAdminRoute = Boolean(activeSlug) && (
    currentPath === `/${activeSlug}/admin` ||
    currentPath.startsWith(`/${activeSlug}/admin/`) ||
    currentPath === `/${activeSlug}/login` ||
    currentPath === `/login/${activeSlug}` ||
    currentPath === `/login/${activeSlug}/admin`
  );
  const merchantSlug = (() => {
    if ((currentUser as any)?.store_slug) return (currentUser as any).store_slug;
    if ((currentUser as any)?.active_store?.slug) return (currentUser as any).active_store.slug;
    if (Array.isArray((currentUser as any)?.stores) && (currentUser as any).stores[0]?.slug) {
      return (currentUser as any).stores[0].slug;
    }
    if (typeof localStorage !== 'undefined') {
      const active = localStorage.getItem('catavor_active_slug');
      if (active) return active;
      try {
        const rawStores = localStorage.getItem('catavor_stores');
        if (rawStores) {
          const parsed = JSON.parse(rawStores);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.slug) {
            return parsed[0].slug;
          }
        }
      } catch { }
    }
    return activeSlug || '';
  })();

  useEffect(() => {
    if (token && currentUser && !isPlatformAdmin(currentUser) && (currentPath === '/admin' || currentPath.startsWith('/admin/'))) {
      const destination = resolveAuthenticatedRedirect(currentUser, merchantSlug);
      const destPath = destination.split('?')[0].toLowerCase();
      if (destPath !== '/admin') {
        navigateTo(destination);
      } else {
        navigateTo('/catalogs');
      }
    }
  }, [token, currentUser, currentPath, merchantSlug]);

  const renderContent = () => {
  // 1. PUBLIC STORE CATALOG ROUTE (e.g. /:slug and not admin, platform, ops, or login)

  if (activeSlug && !isStoreAdminRoute && !isLoginRoute && !isPlatformAdminPath) {
    return (
      <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: getThemeGateStyles(storeTheme, !activeSlug).bg, color: getThemeGateStyles(storeTheme, !activeSlug).titleColor, fontSize: '0.92rem', fontWeight: 600 }}>Memuat tampilan...</div>}>
<TabletStoreCatalog
        slug={activeSlug}
        onBackToExplore={() => smartBack('/')}
        onAdContextChange={setTabletCatalogAdCtx}
      />
</React.Suspense>
    );
  }

  // 2. DEDICATED PLATFORM ADMIN CONSOLE & LOGIN (/admin, /platform, /ops)
  if (isPlatformAdminPath) {
    // 2A. Authenticated Platform Staff
    if (token && isPlatformAdmin(currentUser)) {
      return (
        <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-deep)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Memuat konsol platform...</div>}>
          <TabletPlatformConsole
            token={token}
            currentUser={currentUser}
            onLogout={handleAdminLogout}
          />
        </React.Suspense>
      );
    }

    // 2B. Authenticated but NON-PLATFORM STAFF (Merchant logged in attempting /admin access)
    if (token && currentUser && !isPlatformAdmin(currentUser)) {
      const merchantSlug = currentUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
      // Pure ops & internal platform admin paths require platform staff privileges
      if (currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/')) {
        return (
          <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'var(--bg-deep)',
            color: 'var(--text-primary)',
            padding: '2rem'
          }}>
            <div style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              padding: '2.5rem',
              boxShadow: 'var(--shadow-premium)',
              textAlign: 'center'
            }}>
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '1.15rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: '#ef4444',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem'
              }}>
                <ShieldAlert size={30} />
              </div>
              <h1 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.5rem 0' }}>
                Akses Dibatasi — Staf Platform
              </h1>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '0 0 1.5rem 0', lineHeight: 1.6 }}>
                Akun Anda saat ini (<strong>{currentUser?.email || 'Merchant'}</strong>) terdaftar sebagai merchant/penjual, bukan staf pengelola platform Catavor.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => navigateTo(merchantSlug ? `/${merchantSlug}/admin` : '/')}
                  style={{
                    minHeight: '48px',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    cursor: 'pointer'
                  }}
                >
                  Buka Dashboard Toko Saya
                </button>
                <button
                  type="button"
                  onClick={() => handleLogout('/admin')}
                  style={{
                    minHeight: '44px',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-light)',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  Keluar &amp; Masuk Akun Pengelola
                </button>
                <button
                  type="button"
                  onClick={() => smartBack('/')}
                  style={{
                    minHeight: '38px',
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    border: 'none',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    marginTop: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <Home size={16} />
                  <span>Kembali ke Halaman Utama</span>
                </button>
              </div>
            </div>
          </div>
        );
      }

      // Seamless Merchant Experience: When merchant visits generic /admin, auto-redirect directly to their dashboard!
      const redirectUrl = resolveAuthenticatedRedirect(currentUser, merchantSlug);
      const pathOnly = redirectUrl.split('?')[0].toLowerCase();
      if (pathOnly !== '/admin') {
        window.location.replace(redirectUrl);
      } else {
        window.location.replace(appendViewParam(merchantSlug ? `/${merchantSlug}/admin` : '/catalogs'));
      }
      return (
        <div style={{
          minHeight: '100vh',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--bg-deep)',
          color: 'var(--text-primary)'
        }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Mengarahkan ke dashboard katalog...</div>
        </div>
      );
    }

    // 2C. Unauthenticated on Platform Admin Route -> Dedicated Platform Staff Login Screen
    return (
      <main style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#0b0f19',
        color: '#f8fafc',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1.5rem',
        boxSizing: 'border-box'
      }}>
        <div style={{
          width: '100%',
          maxWidth: '460px',
          background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.75) 0%, rgba(15, 23, 42, 0.95) 100%)',
          border: '1px solid rgba(148, 163, 184, 0.18)',
          borderRadius: '1.5rem',
          padding: '2.5rem 2.25rem',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(16px)',
          boxSizing: 'border-box'
        }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            {dynamicPlatformDarkLogo ? (
              <img
                src={dynamicPlatformDarkLogo}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ height: '52px', maxWidth: '220px', objectFit: 'contain', display: 'block', margin: '0 auto 1.25rem auto' }}
              />
            ) : (
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '1.15rem',
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 10px 25px rgba(37, 99, 235, 0.35)',
                marginBottom: '1.25rem'
              }}>
                <ShieldCheck size={32} />
              </div>
            )}
            <div>
              <span style={{
                display: 'inline-block',
                padding: '0.25rem 0.75rem',
                borderRadius: '999px',
                backgroundColor: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                color: '#60a5fa',
                fontSize: '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                marginBottom: '0.75rem'
              }}>
                Portal Staf Pengelola
              </span>
            </div>
            <h1 style={{ fontSize: '1.55rem', fontWeight: 900, color: '#f8fafc', margin: 0 }}>
              Catavor Enterprise
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: '0.4rem', lineHeight: 1.5 }}>
              Konsol operasional terpusat, RBAC, dan tata kelola ekosistem Catavor
            </p>
          </div>

          {loginError && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#fca5a5',
              padding: '0.85rem 1rem',
              borderRadius: '0.75rem',
              fontSize: '0.82rem',
              marginBottom: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ lineHeight: 1.45 }}>{loginError}</span>
              </div>
              {loginRedirectPortal && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      navigateTo(loginRedirectPortal);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer'
                    }}
                  >
                    <span>{loginRedirectPortal === '/admin' ? 'Buka Portal Konsol Pengelola (/admin)' : 'Buka Portal Merchant (/login)'}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div data-field-key="login_email">
              <label htmlFor="tablet-staff-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                Email Akun Pengelola
              </label>
              <input
                id="tablet-staff-login-email"
                type="email"
                autoComplete="email"
                placeholder="staf@catavor.com"
                value={loginEmail}
                onChange={(e) => {
                  setLoginEmail(e.target.value);
                  if (loginFieldErrors.email) setLoginFieldErrors(prev => ({ ...prev, email: undefined }));
                }}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#ffffff',
                  fontSize: '0.9rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  ...catalogInvalidInputStyle(loginFieldErrors.email)
                }}
              />
              <CatalogFieldError message={loginFieldErrors.email} />
            </div>
            <div data-field-key="login_password">
              <label htmlFor="tablet-staff-login-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                Kata Sandi
              </label>
              <input
                id="tablet-staff-login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => {
                  setLoginPassword(e.target.value);
                  if (loginFieldErrors.password) setLoginFieldErrors(prev => ({ ...prev, password: undefined }));
                }}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#ffffff',
                  fontSize: '0.9rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  ...catalogInvalidInputStyle(loginFieldErrors.password)
                }}
              />
              <CatalogFieldError message={loginFieldErrors.password} />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                width: '100%',
                marginTop: '0.65rem',
                padding: '0.9rem',
                borderRadius: '0.75rem',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.92rem',
                cursor: loginLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.65rem',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
                transition: 'all 0.2s ease'
              }}
            >
              {loginLoading ? <Sparkles size={18} /> : <Lock size={18} />}
              <span>{loginLoading ? 'Mengautentikasi...' : 'Masuk Konsol Pengelola'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLoginError(null);
                smartBack('/');
              }}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '0.75rem',
                background: 'transparent',
                color: '#94a3b8',
                border: '1px solid rgba(148, 163, 184, 0.15)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginTop: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem'
              }}
            >
              <Home size={16} />
              <span>Kembali ke Halaman Utama</span>
            </button>
          </form>
        </div>
      </main>
    );
  }

  // 3. STORE ADMIN ROUTE (/:slug/admin) & CATALOG CHOOSER (/catalogs)
  if (isStoreAdminRoute || isCatalogChooser) {
    if (!token) {
      if (isCatalogChooser) {
        navigateTo('/login');
        return null;
      }
      return (
        <main style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--bg-deep)',
          color: 'var(--text-primary)',
          padding: '2rem 1.5rem',
          boxSizing: 'border-box'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '440px',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '1.25rem',
            border: '1px solid var(--border-light)',
            padding: '2.5rem 2.25rem',
            boxShadow: 'var(--shadow-premium)',
            boxSizing: 'border-box'
          }}>
            <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '1rem',
                backgroundColor: 'var(--primary-glow)',
                border: '1.5px solid var(--border-light)',
                color: 'var(--primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.85rem auto',
                overflow: 'hidden'
              }}>
                {storeInfo?.logo_url ? (
                  <img src={storeInfo.logo_url} alt={storeInfo.title || activeSlug || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <Store size={28} />
                )}
              </div>
              <h1 style={{
                fontSize: '1.35rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                margin: '0 0 0.35rem 0',
                letterSpacing: '-0.02em',
                fontFamily: 'var(--font-heading)'
              }}>
                Login Administrator
              </h1>
              <p style={{
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
                margin: 0,
                lineHeight: 1.5
              }}>
                Kelola etalase katalog &amp; pesanan {storeInfo?.title ? `"${storeInfo.title}"` : activeSlug ? `"${activeSlug}"` : 'bisnis Anda'}
              </p>
              <div style={{ marginTop: '0.65rem' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.2rem 0.65rem',
                  borderRadius: '999px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  border: '1px solid var(--border-light)',
                  fontSize: '0.72rem',
                  fontWeight: 700
                }}>
                  <ShieldCheck size={13} />
                  <span>Panel Pengelola Toko</span>
                </span>
              </div>
            </div>

            {loginError && (
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: 'var(--danger, #ef4444)',
                fontSize: '0.82rem',
                fontWeight: 600,
                marginBottom: '1.25rem',
                lineHeight: 1.45
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{loginError}</span>
                </div>
                {loginRedirectPortal && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                    <button
                      type="button"
                      onClick={() => navigateTo(loginRedirectPortal)}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.55rem 0.85rem',
                        borderRadius: '0.5rem',
                        backgroundColor: '#ef4444',
                        color: '#ffffff',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        cursor: 'pointer'
                      }}
                    >
                      <span>{loginRedirectPortal === '/admin' ? 'Buka Portal Konsol Pengelola (/admin)' : 'Buka Portal Merchant (/login)'}</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}

            <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <button
                type="button"
                onClick={handleGoogleSSO}
                disabled={loginLoading}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1.5px solid var(--border-light)',
                  color: 'var(--text-primary)',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.65rem',
                  cursor: loginLoading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  transition: 'all 0.15s ease'
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Masuk dengan Google</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', margin: '0.2rem 0', gap: '0.75rem' }}>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU MASUK MANUAL</span>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
              </div>

              <div data-field-key="login_email">
                <label htmlFor="tablet-merchant-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                  Email Administrator
                </label>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0.72rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1.5px solid var(--border-light)',
                  minHeight: '44px',
                  ...catalogInvalidInputStyle(loginFieldErrors.email)
                }}>
                  <Mail size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <input
                    id="tablet-merchant-login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="admin@catavor.com"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      if (loginFieldErrors.email) setLoginFieldErrors(prev => ({ ...prev, email: undefined }));
                    }}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      width: '100%'
                    }}
                  />
                </div>
                <CatalogFieldError message={loginFieldErrors.email} />
              </div>

              <div data-field-key="login_password">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label htmlFor="tablet-merchant-login-password" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => openForgotPasswordModal(loginEmail || '')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: '0.25rem 0',
                      minHeight: '44px'
                    }}
                  >
                    Lupa Kata Sandi?
                  </button>
                </div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0.72rem 0.95rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1.5px solid var(--border-light)',
                  minHeight: '44px',
                  ...catalogInvalidInputStyle(loginFieldErrors.password)
                }}>
                  <Lock size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <input
                    id="tablet-merchant-login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (loginFieldErrors.password) setLoginFieldErrors(prev => ({ ...prev, password: undefined }));
                    }}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      width: '100%'
                    }}
                  />
                </div>
                <CatalogFieldError message={loginFieldErrors.password} />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0.8rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  cursor: loginLoading ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 14px var(--primary-glow)',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginTop: '0.25rem'
                }}
              >
                {loginLoading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
              </button>

              <button
                type="button"
                onClick={() => navigateTo(activeSlug ? buildPublicStorePath(activeSlug) : '/')}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  marginTop: '0.25rem'
                }}
              >
                <ArrowLeft size={15} />
                <span>Kembali ke Katalog Publik {activeSlug ? `(${activeSlug})` : ''}</span>
              </button>
            </form>
          </div>
        </main>
      );
    }

    if (isCatalogChooser) {
      let storesList: any[] = [];
      try {
        const raw = localStorage.getItem('catavor_stores');
        if (raw) storesList = JSON.parse(raw);
      } catch { }
      if (!storesList.length && Array.isArray((currentUser as any)?.stores)) {
        storesList = (currentUser as any).stores;
      }
      storesList = storesList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
      if (storesList.length === 1) {
        const singleSlug = storesList[0].slug;
        try {
          sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
          localStorage.setItem('catavor_active_slug', singleSlug);
        } catch { }
        navigateTo(`/${singleSlug}/admin`);
        return null;
      }
    }

    return (
      <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-deep)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Memuat dashboard katalog...</div>}>
        <TabletMerchantAdmin
          token={token}
          currentUser={currentUser}
          storeSlug={activeSlug || merchantSlug || 'my-store'}
          initialOpenStoreChooser={isCatalogChooser}
          onLogout={() => handleLogout('/login')}
          onUnauthorized={(msg) => handleUnauthorized(msg, '/login')}
          onTokenUpdate={(newTok) => {
            markClientSessionActive();
            setToken(COOKIE_SESSION_MARKER);
          }}
          onViewPublicCatalog={() => navigateTo(activeSlug ? buildPublicStorePath(activeSlug) : '/')}
          onThemeChange={handleThemeChange}
          initialProofUrl={initialProofUrl}
          initialOrders={initialSubscriptionOrders}
        />
      </React.Suspense>
    );
  }

  // 3B. DEDICATED CHECKOUT ROUTE (/checkout)
  if (isCheckoutRoute) {
    if (hasValidSessionToken()) {
      clearRegistrationDrafts();
      navigateTo(resolveAuthenticatedRedirect(currentUser));
      return null;
    }
    const registerForm: any = readSafeRegistrationDraft() || {};
    const qPlan = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('plan') : null;
    const qBilling = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('billing') : null;
    const resolvedPlan = (qPlan === 'pro_business' || qPlan === 'pro_starter' || qPlan === 'free')
      ? qPlan
      : ((sessionStorage.getItem('catavor_register_plan') as any) || 'free');
    const resolvedBilling = (qBilling === 'annual' || qBilling === 'monthly')
      ? qBilling
      : ((sessionStorage.getItem('catavor_register_billing') as any) || 'monthly');

    if (!hasRegistrationCheckoutDraft(registerForm)) {
      const regTarget = resolvedPlan && resolvedPlan !== 'free'
        ? `/register?plan=${resolvedPlan}`
        : '/register';
      return (
        <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-deep, #f8fafc)', color: 'var(--text-primary, #0f172a)' }}>
          <SharedCheckoutOnboardingGate
            formFactor="tablet"
            selectedPlan={resolvedPlan}
            onStartRegister={() => navigateTo(regTarget)}
            onGoToLogin={() => navigateTo('/login')}
            onBackHome={() => navigateTo('/')}
          />
        </div>
      );
    }

    return (
      <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-deep)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Memuat halaman pembayaran...</div>}>
        <TabletCheckoutView
          initialPlan={resolvedPlan}
          initialBilling={resolvedBilling}
          onBack={() => {
            navigateTo(`/register/step-3?plan=${resolvedPlan}`);
          }}
          onNavigateToLogin={() => navigateTo('/login')}
          onCancel={() => {
            clearRegistrationDrafts();
            navigateTo('/');
          }}
          onSuccess={(regUser) => {
            const savedToken = getClientSessionMarker() || '';
            if (savedToken) setToken(savedToken);
            if (regUser) setCurrentUser(regUser);
            setStoreTheme(regUser?.store_theme || 'navy');
            clearRegistrationDrafts();
            const targetSlug = regUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
            if (targetSlug) {
              if (regUser?.id) saveUserActiveSlug(regUser.id, targetSlug);
              localStorage.setItem('catavor_active_slug', targetSlug);
              try { sessionStorage.setItem('catavor_active_slug_selected', targetSlug); } catch {}
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: regUser?.id || '0', token: savedToken });
              navigateTo(appendViewParam(`/${targetSlug}/admin`));
            } else {
              navigateTo(appendViewParam('/login'));
            }
          }}
        />
      </React.Suspense>
    );
  }

  // 3C. DEDICATED MULTI-STEP REGISTRATION ROUTE (/register, /register/step-2, /register/step-3)
  if (isRegisterRoute) {
    if (hasValidSessionToken()) {
      clearRegistrationDrafts();
      navigateTo(resolveAuthenticatedRedirect(currentUser));
      return null;
    }

    let regStep: 1 | 2 | 3 = 1;
    if (currentPath === '/register/step-2') regStep = 2;
    else if (currentPath === '/register/step-3') regStep = 3;

    return (
      <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-deep)', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Memuat pendaftaran...</div>}>
        <TabletRegisterView
          initialStep={regStep}
          onNavigateStep={(step) => {
            if (step === 1) navigateTo('/register');
            else if (step === 2) navigateTo('/register/step-2');
            else if (step === 3) {
              const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
              navigateTo(`/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
            }
          }}
          onProceedToCheckout={(plan) => {
            navigateTo(`/checkout?plan=${plan}&billing=monthly`);
          }}
          onCancel={() => {
            clearRegistrationDrafts();
            navigateTo('/');
          }}
          onLoginClick={(email) => {
            if (email) setLoginEmail(email);
            navigateTo('/login');
          }}
          onSuccess={(regUser) => {
            const savedToken = getClientSessionMarker() || '';
            if (savedToken) setToken(savedToken);
            if (regUser) setCurrentUser(regUser);
            setStoreTheme(regUser?.store_theme || 'navy');
            clearRegistrationDrafts();
            const targetSlug = regUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
            if (targetSlug) {
              if (regUser?.id) saveUserActiveSlug(regUser.id, targetSlug);
              localStorage.setItem('catavor_active_slug', targetSlug);
              try { sessionStorage.setItem('catavor_active_slug_selected', targetSlug); } catch {}
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: regUser?.id || '0', token: savedToken });
              navigateTo(appendViewParam(`/${targetSlug}/admin`));
            } else {
              navigateTo(appendViewParam('/login'));
            }
          }}
          onGoogleSSO={handleGoogleSSO}
          onOpenPolicy={(type) => {
            sessionStorage.setItem('catavor_policy_return_tab', 'register');
            sessionStorage.setItem('catavor_policy_return_step', String(regStep || 3));
            const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
            window.history.replaceState({}, '', `/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
            const targetUrl = type === 'terms' ? '/terms' : '/privacy';
            navigateTo(targetUrl);
          }}
        />
      </React.Suspense>
    );
  }

  // 3D. DEDICATED LEGAL & POLICY ROUTE (/terms, /privacy, /syarat-ketentuan, /kebijakan-privasi, /acceptable-use)
  if (isPolicyRoute) {
    const policyKey: 'terms' | 'prohibited' | 'privacy' | 'moderation' | 'transactions' | 'subscription' | 'acceptable_use' =
      (currentPath === '/privacy' || currentPath === '/kebijakan-privasi') ? 'privacy' :
      // /acceptable-use and /barang-terlarang are DIFFERENT documents. They used to
      // share one branch, so clicking Ketentuan Penggunaan rendered Barang Terlarang.
      (currentPath === '/acceptable-use' || currentPath === '/acceptable_use' || currentPath === '/ketentuan-penggunaan') ? 'acceptable_use' :
      (currentPath === '/prohibited' || currentPath === '/barang-terlarang') ? 'prohibited' :
      (currentPath === '/subscription' || currentPath === '/ketentuan-langganan') ? 'subscription' :
      (currentPath === '/transactions' || currentPath === '/pedoman-transaksi') ? 'transactions' :
      (currentPath === '/moderation' || currentPath === '/standar-moderasi') ? 'moderation' : 'terms';
    const isFromRegister = typeof window !== 'undefined' && sessionStorage.getItem('catavor_policy_return_tab') === 'register';

    const handlePolicyBack = () => {
      const returnTab = sessionStorage.getItem('catavor_policy_return_tab');
      const returnStep = sessionStorage.getItem('catavor_policy_return_step');

      if (returnTab === 'register') {
        sessionStorage.removeItem('catavor_policy_return_tab');
        sessionStorage.removeItem('catavor_policy_return_step');
        sessionStorage.removeItem('catavor_policy_return_plan');
        const targetStep = (Number(returnStep) === 1 ? 1 : Number(returnStep) === 2 ? 2 : 3);
        if (targetStep === 1) navigateTo('/register');
        else if (targetStep === 2) navigateTo('/register/step-2');
        else {
          const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
          navigateTo(`/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
        }
        return;
      }

      smartBack('/');
    };

    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-deep)', color: 'var(--text-primary)' }}>
        {/* Tablet Policy Header */}
        <header style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          backgroundColor: 'var(--bg-card, #0f172a)',
          borderBottom: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backdropFilter: 'blur(8px)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={handlePolicyBack}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.5rem 0.85rem',
                minHeight: '44px',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid var(--border-light, rgba(255, 255, 255, 0.15))',
                color: 'var(--text-primary, #ffffff)',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Kembali"
            >
              <ChevronLeft size={18} />
              <span>{isFromRegister ? 'Kembali ke Pilih Paket' : 'Kembali ke Beranda'}</span>
            </button>
            <span style={{ color: 'var(--text-muted, #64748b)' }}>|</span>
            <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)' }}>
              {policyKey === 'privacy' ? 'Kebijakan Privasi' :
               policyKey === 'acceptable_use' ? 'Ketentuan Penggunaan' :
               policyKey === 'prohibited' ? 'Komoditas Terlarang' :
               policyKey === 'subscription' ? 'Ketentuan Langganan' :
               policyKey === 'transactions' ? 'Pedoman Transaksi' :
               policyKey === 'moderation' ? 'Standar Moderasi' : 'Syarat & Ketentuan'}
            </span>
          </div>
        </header>

        <main style={{ padding: '1rem 0 3rem 0' }}>
          <ErrorBoundary sectionName="Kebijakan Platform">
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat kebijakan...</div>}>
              <TabletPoliciesView
                initialKey={policyKey}
                onSelectKey={(nextKey) => {
                  const canonicalTarget = resolvePortalTabPath({ portalTab: nextKey, currentPath });
                  if (canonicalTarget && canonicalTarget !== currentPath) {
                    navigateTo(appendViewParam(canonicalTarget), { replace: true });
                  }
                }}
              />
            </React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    );
  }

  // 3E. DEDICATED PUBLIC HELP CENTER ROUTE (/bantuan, /help, /support)
  if (isHelpRoute) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a' }}>
        <header style={{
          borderBottom: '1px solid #e2e8f0',
          padding: '0.85rem 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          WebkitBackdropFilter: 'blur(16px)',
          backdropFilter: 'blur(16px)'
        }}>
          <div style={{ maxWidth: '1024px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => smartBack('/')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.9rem',
                minHeight: '44px',
                borderRadius: '0.6rem',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Kembali"
            >
              <ChevronLeft size={18} />
              <span>Kembali ke Beranda</span>
            </button>
            <span style={{ color: '#cbd5e1' }}>|</span>
            <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              Pusat Bantuan
            </span>
          </div>
        </header>

        <main style={{ padding: '0.5rem 0 3rem 0' }}>
          <ErrorBoundary sectionName="Pusat Bantuan">
            <React.Suspense fallback={<div style={{ padding: '3rem', textAlign: 'center', color: '#475569' }}>Memuat pusat bantuan...</div>}>
<SharedPublicHelpPage
              formFactor="tablet"
              platformSettings={platformSettings}
              faqs={platformFaqs}
              onNavigate={(targetPath) => navigateTo(targetPath)}
            />
</React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    );
  }

  // 3F. DEDICATED ABOUT & CONTACT ROUTE (/tentang-kami, /kontak)
  if (isAboutRoute || isContactRoute) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a' }}>
        <header style={{
          borderBottom: '1px solid #e2e8f0',
          padding: '0.85rem 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          WebkitBackdropFilter: 'blur(16px)',
          backdropFilter: 'blur(16px)'
        }}>
          <div style={{ maxWidth: '1024px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => smartBack('/')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.9rem',
                minHeight: '44px',
                borderRadius: '0.6rem',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Kembali"
            >
              <ChevronLeft size={18} />
              <span>Kembali ke Beranda</span>
            </button>
            <span style={{ color: '#cbd5e1' }}>|</span>
            <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              {isContactRoute ? 'Kontak Resmi' : 'Tentang Kami'}
            </span>
          </div>
        </header>

        <div style={{ padding: '0.5rem 0 3rem 0' }}>
          <ErrorBoundary sectionName={isContactRoute ? 'Kontak Resmi' : 'Tentang Kami'}>
            <React.Suspense fallback={<div style={{ padding: '3rem', textAlign: 'center', color: '#475569' }}>Memuat halaman...</div>}>
<SharedPublicAboutContactPage
              mode={isContactRoute ? 'contact' : 'about'}
              formFactor="tablet"
              platformSettings={platformSettings}
              onNavigate={(targetPath) => navigateTo(targetPath)}
            />
</React.Suspense>
          </ErrorBoundary>
        </div>
      </div>
    );
  }

  // 4. GENERAL LOGIN ROUTE (/login)
  if (isLoginRoute) {
    const curToken = token || getClientSessionMarker();
    if (curToken && !isTokenExpired(curToken)) {
      const destination = resolveAuthenticatedRedirect(currentUser);
      navigateTo(destination);
      return null;
    }

    return (
      <main style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg-deep)',
        color: 'var(--text-primary)',
        padding: '2rem'
      }}>
        <div style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: 'var(--bg-card)',
          borderRadius: '1.25rem',
          border: '1px solid var(--border-light)',
          padding: '2.5rem',
          boxShadow: 'var(--shadow-premium)'
        }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            {dynamicPlatformLightLogo ? (
              <img
                src={dynamicPlatformLightLogo}
                alt={platformBranding.siteTitle || 'Catavor'}
                style={{ height: '48px', maxWidth: '210px', objectFit: 'contain', display: 'block', margin: '0 auto 1rem auto' }}
              />
            ) : (
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '1rem',
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#2563eb',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)'
              }}>
                <Store size={28} />
              </div>
            )}
            <h1 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.5rem 0' }}>
              Masuk Dashboard Toko
            </h1>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
              Kelola katalog produk, pesanan WhatsApp, dan profil usaha Anda
            </p>
          </div>

          {loginError && (
            <div style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.5rem',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#ef4444',
              fontSize: '0.85rem',
              marginBottom: '1.25rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ lineHeight: 1.45 }}>{loginError}</span>
              </div>
              {loginRedirectPortal && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(239, 68, 68, 0.3)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      navigateTo(loginRedirectPortal);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.5rem',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      cursor: 'pointer'
                    }}
                  >
                    <span>{loginRedirectPortal === '/admin' ? 'Buka Portal Konsol Pengelola (/admin)' : 'Buka Portal Merchant (/login)'}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <button
              type="button"
              onClick={handleGoogleSSO}
              disabled={loginLoading}
              style={{
                minHeight: '48px',
                padding: '0.75rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                color: 'var(--text-primary)',
                fontSize: '0.92rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.75rem',
                cursor: loginLoading ? 'not-allowed' : 'pointer'
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              Masuk dengan Akun Google
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.25rem 0' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>atau email &amp; sandi</span>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
            </div>

            <div data-field-key="login_email">
              <label htmlFor="tablet-general-login-email" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Alamat Email
              </label>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.75rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                minHeight: '44px',
                ...catalogInvalidInputStyle(loginFieldErrors.email)
              }}>
                <Mail size={18} color="var(--text-muted)" />
                <input
                  id="tablet-general-login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="merchant@email.com"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    if (loginFieldErrors.email) setLoginFieldErrors(prev => ({ ...prev, email: undefined }));
                  }}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                />
              </div>
              <CatalogFieldError message={loginFieldErrors.email} />
            </div>

            <div data-field-key="login_password">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label htmlFor="tablet-general-login-password" style={{ fontSize: '0.82rem', fontWeight: 600, margin: 0 }}>
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => openForgotPasswordModal(loginEmail || '')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: '0.25rem 0',
                    minHeight: '44px'
                  }}
                >
                  Lupa Kata Sandi?
                </button>
              </div>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.75rem 1rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                minHeight: '44px',
                ...catalogInvalidInputStyle(loginFieldErrors.password)
              }}>
                <Lock size={18} color="var(--text-muted)" />
                <input
                  id="tablet-general-login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    if (loginFieldErrors.password) setLoginFieldErrors(prev => ({ ...prev, password: undefined }));
                  }}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                />
              </div>
              <CatalogFieldError message={loginFieldErrors.password} />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              style={{
                minHeight: '48px',
                padding: '0.75rem',
                borderRadius: '0.65rem',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: loginLoading ? 'not-allowed' : 'pointer',
                marginTop: '0.5rem',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease'
              }}
            >
              {loginLoading ? 'Memproses...' : 'Masuk ke Dashboard'}
            </button>

            <button
              type="button"
              onClick={() => smartBack('/')}
              style={{
                minHeight: '44px',
                background: 'transparent',
                color: 'var(--text-muted)',
                border: 'none',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              &larr; Kembali ke Halaman Utama
            </button>

            <div style={{ textAlign: 'center', marginTop: '0.85rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Belum punya akun katalog?{' '}
              <button
                type="button"
                onClick={() => navigateTo('/register')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontWeight: 800,
                  cursor: 'pointer',
                  padding: '0.25rem 0',
                  minHeight: '44px',
                  fontSize: '0.84rem'
                }}
              >
                Daftar Toko Baru
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  // 5. PUBLIC LANDING PAGE ROUTE FOR TABLET (Default)
  const tabletStoresList: any[] = (() => {
    try {
      const raw = localStorage.getItem('catavor_stores');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  })();
  const tabletSelectedSlug = typeof window !== 'undefined' ? sessionStorage.getItem('catavor_active_slug_selected') : null;
  const tabletHasValidSelectedSlug = Boolean(
    tabletSelectedSlug && tabletStoresList.some((s: any) => s?.slug?.toLowerCase() === tabletSelectedSlug.toLowerCase())
  );
  const tabletDashboardLabel = currentUser
    ? isPlatformAdmin(currentUser)
      ? 'Konsol Pengelola'
      : tabletStoresList.length > 1 && !tabletHasValidSelectedSlug
        ? 'Pilih Profil Katalog'
        : tabletStoresList.length === 0
          ? 'Buat Katalog'
          : 'Kelola Toko'
    : 'Dashboard Toko';

  return (
    <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: getThemeGateStyles(storeTheme, !activeSlug).bg, color: getThemeGateStyles(storeTheme, !activeSlug).titleColor, fontSize: '0.92rem', fontWeight: 600 }}>Memuat tampilan...</div>}>
<TabletPublicLanding
      rekberEnabled={platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false'}
      rekberLogoUrl={rekberSettings.logoUrl}
      rekberPartnerName={rekberSettings.partnerName}
      rekberWebsiteUrl={rekberSettings.websiteUrl}
      rekberWaNumber={rekberSettings.waNumber}
      subscriptionPlans={subscriptionPlans}
      platformSettings={platformSettings}
      faqs={platformFaqs}
      dashboardLabel={tabletDashboardLabel}
      onOpenDashboard={() => navigateTo(resolveAuthenticatedRedirect(currentUser))}
      onSelectStore={(slug) => navigateTo(`/${slug}`)}
      onOpenLogin={() => navigateTo('/login')}
      onRegister={() => {
        if (hasValidSessionToken()) {
          clearRegistrationDrafts();
          navigateTo(resolveAuthenticatedRedirect(currentUser));
        } else {
          navigateTo('/register');
        }
      }}
      onSelectPlan={(plan) => {
        if (hasValidSessionToken()) {
          clearRegistrationDrafts();
          const destination = resolveAuthenticatedRedirect(currentUser);
          if (plan === 'free') {
            navigateTo(destination);
          } else {
            const rawStores = localStorage.getItem('catavor_stores');
            let storesList: any[] = [];
            if (rawStores) {
              try { storesList = JSON.parse(rawStores); } catch {}
            }
            const selectedSessionSlug = typeof window !== 'undefined' ? sessionStorage.getItem('catavor_active_slug_selected') : null;
            const targetSlug = (selectedSessionSlug && storesList.some(s => s.slug?.toLowerCase() === selectedSessionSlug?.toLowerCase()))
              ? selectedSessionSlug
              : (storesList[0]?.slug || '');

            if (targetSlug) {
              navigateTo(`/${targetSlug}/admin/subscription?plan=${plan}`);
            } else {
              navigateTo(destination);
            }
          }
          return;
        }

        try {
          sessionStorage.setItem('catavor_register_plan', plan);
          sessionStorage.setItem('catavor_register_billing', 'monthly');
        } catch { }
        navigateTo(`/register?plan=${plan}`);
      }}
      currentUser={currentUser}
    />
</React.Suspense>
  );
  };

  if (isAppInitializing) {
    const isPortalLanding = !activeSlug;
    const themeStyles = getThemeGateStyles(storeTheme, isPortalLanding);
    const displayTitle = (storeInfo?.title && storeInfo.title !== 'Catavor')
      ? storeInfo.title
      : (activeSlug ? activeSlug.charAt(0).toUpperCase() + activeSlug.slice(1) : 'Catavor');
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

        {isPortalLanding ? (
          dynamicPlatformLightLogo ? (
            <div style={{
              width: '84px',
              height: '84px',
              borderRadius: '1.25rem',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.7rem',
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
        ) : (() => {
          const merchantGateLogo = storeInfo?.logo_url || dynamicPlatformLightLogo || '';
          if (!merchantGateLogo) return null;
          return (
            <div style={{
              width: '84px',
              height: '84px',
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
                src={merchantGateLogo}
                alt={displayTitle}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', borderRadius: '0.25rem' }}
              />
            </div>
          );
        })()}

        <h3 style={{
          margin: '0 0 0.35rem 0',
          fontSize: '1.35rem',
          fontWeight: 800,
          color: themeStyles.titleColor,
          letterSpacing: '-0.02em'
        }}>
          {displayTitle}
        </h3>

        <p style={{
          margin: 0,
          fontSize: '0.84rem',
          color: themeStyles.subtitleColor,
          fontWeight: 500,
          letterSpacing: '0.01em'
        }}>
          {displaySubtitle}
        </p>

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
      </div>
    );
  }

  return (
    <>
      {renderContent()}
      {Boolean(showForgotPasswordModal) && (
<React.Suspense fallback={null}>
<SharedForgotPasswordModal
        isOpen={showForgotPasswordModal}
        onClose={() => setShowForgotPasswordModal(false)}
        apiBase="/api"
        device="tablet"
        initialEmail={forgotEmail}
        initialOtp={forgotOtpPrefill}
        initialStep={forgotPasswordStep}
        onResetSuccess={(res) => {
          setLoginEmail(res.email);
          setLoginPassword(res.newPassword);
          setLoginError(null);
          if (res.authenticated && !res.mfaRequired && !res.mfaSetupRequired) {
            markClientSessionActive();
            setToken(COOKIE_SESSION_MARKER);
          }
        }}
      />
</React.Suspense>
)}
      {mfaChallenge && (
        <React.Suspense fallback={null}>
<MFAChallengeView
          challenge={mfaChallenge.challenge}
          email={mfaChallenge.email}
          apiBase="/api"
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
          apiBase="/api"
          onCancel={() => { setMfaSetupPending(null); setLoginError(null); }}
          onCompleted={(verifiedJson) => {
            const pending = mfaSetupPending;
            setMfaSetupPending(null);
            if (!verifiedJson?.user) {
              setLoginError('Respons aktivasi MFA tidak lengkap. Silakan login ulang.');
              return;
            }
            markClientSessionActive();
            localStorage.setItem('catavor_user', JSON.stringify(verifiedJson.user));
            const stores = Array.isArray(verifiedJson.stores)
              ? verifiedJson.stores.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted)
              : [];
            localStorage.setItem('catavor_stores', JSON.stringify(stores));
            setToken(COOKIE_SESSION_MARKER);
            setCurrentUser(verifiedJson.user);
            const targetSlug = pending?.slug || (stores.length === 1 ? stores[0].slug : null);
            const destination = resolveAuthenticatedRedirect(verifiedJson.user, targetSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: verifiedJson.user?.id || '0', token: COOKIE_SESSION_MARKER });
            navigateTo(destination);
          }}
        />
</React.Suspense>
      )}
      <CookieConsentBanner
        settings={platformSettings}
        storePlan={storeInfo?.plan}
        isAdminView={
          currentPath === '/admin' ||
          currentPath.startsWith('/admin/') ||
          currentPath.includes('/admin') ||
          currentPath.startsWith('/platform') ||
          currentPath.startsWith('/ops')
        }
        isPublicCatalog={
          Boolean(activeSlug) &&
          !currentPath.includes('/admin') &&
          !currentPath.startsWith('/platform') &&
          !currentPath.startsWith('/ops') &&
          tabletCatalogAdCtx.isPublicCatalogTab
        }
        itemCount={tabletCatalogAdCtx.itemCount}
        isSuspended={Boolean(storeInfo?.is_suspended || tabletCatalogAdCtx.isSuspended)}
        dormancyStatus={tabletCatalogAdCtx.dormancyStatus ?? storeInfo?.dormancy_status}
        isBlacklisted={Boolean(storeInfo?.is_blacklisted || tabletCatalogAdCtx.isBlacklisted)}
      />
      <TabletGlobalSecurityModal />
    </>
  );
};

export default App;
