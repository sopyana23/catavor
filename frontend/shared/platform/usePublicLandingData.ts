import { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchPublicPlatformSettings,
  resolveBrandingAssetSrc,
  seedPlatformBrandingCache,
  syncDocumentBranding,
  usePlatformBranding,
} from '../branding/platformBranding';
import { resolvePlatformIdentity } from '../platform/companyProfile';
import type { PublicLandingTab } from '../storefront/publicStorefrontRoute';
import { resolvePortalTabPath } from '../navigation/portalTabRoute';
import { scrollPageToTop, useScrollToTopOnNavigation } from '../navigation/scrollToPageTop';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export const PUBLIC_LANDING_POLICY_LABELS: Record<string, string> = {
  terms: 'Syarat & Ketentuan',
  privacy: 'Kebijakan Privasi',
  acceptable_use: 'Ketentuan Penggunaan',
  prohibited: 'Barang & Layanan Dilarang',
  moderation: 'Standar Moderasi',
  transactions: 'Pedoman Transaksi',
  subscription: 'Langganan & Kuota',
};

export const PUBLIC_LANDING_POLICY_TABS = new Set<string>([
  'terms',
  'privacy',
  'acceptable_use',
  'prohibited',
  'subscription',
  'transactions',
  'moderation',
]);

export function sanitizePublicRekberHref(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return 'https://rekbersyariah.com';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {}
  return 'https://rekbersyariah.com';
}

export function extractCleanDomain(rawUrl?: string): string {
  if (!rawUrl) return 'rekbersyariah.com';
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return u.hostname || 'rekbersyariah.com';
  } catch {
    return rawUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'rekbersyariah.com';
  }
}

export interface UsePublicLandingDataOptions {
  device: 'desktop' | 'tablet' | 'mobile';
  initialTab: PublicLandingTab;
  onSwitchToFullWorkspace: () => void;
  onSyncAnalytics?: (measurementId: string, enabled: boolean) => void;
}

export function usePublicLandingData({
  device,
  initialTab,
  onSwitchToFullWorkspace,
  onSyncAnalytics,
}: UsePublicLandingDataOptions) {
  const [portalTab, setPortalTabState] = useState<PublicLandingTab>(initialTab);
  const [platformSettings, setPlatformSettings] = useState<Record<string, any>>({
    rekber_enabled: 'true',
    rekber_partner_name: 'Rekber Syariah',
    rekber_website_url: 'https://rekbersyariah.com',
    rekber_wa_number: '62811220227',
  });
  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);
  const [dynamicFaqs, setDynamicFaqs] = useState<any[]>([]);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [landingCategory, setLandingCategory] = useState<string>('physical');

  const preloadUsage =
    device === 'desktop'
      ? 'landing_desktop'
      : device === 'tablet'
        ? 'landing_tablet'
        : 'landing_mobile';

  const platformBranding = usePlatformBranding({
    syncHead: true,
    isStorefront: false,
    preloadUsage,
    initialSettings: platformSettings,
  });

  const identity = useMemo(
    () => resolvePlatformIdentity(platformSettings),
    [platformSettings],
  );

  const dynamicPlatformLightLogo = resolveBrandingAssetSrc(platformBranding, 'light');
  const dynamicPlatformLandingLogo = resolveBrandingAssetSrc(platformBranding, preloadUsage);
  const safeRekberHref = useMemo(
    () => sanitizePublicRekberHref(platformSettings.rekber_website_url),
    [platformSettings.rekber_website_url],
  );

  // Sync light platform document theme on root landing
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.removeAttribute('data-theme');
    document.body.removeAttribute('data-theme');
  }, []);

  // Fetch ONLY the 3 lightweight public landing endpoints (no /api/safe-domains, no /api/payments/aulaa/methods, no /api/policies on initial load)
  useEffect(() => {
    let active = true;

    void fetchPublicPlatformSettings(false)
      .then((data) => {
        if (!active || !data) return;
        setPlatformSettings((prev) => ({ ...prev, ...data }));
        seedPlatformBrandingCache(data);
        syncDocumentBranding(data, { isStorefront: false, preloadUsage });
        if (data.ga_measurement_id && onSyncAnalytics) {
          const isGaEnabled = data.ga_enabled === '1' || data.ga_enabled === 'true';
          onSyncAnalytics(data.ga_measurement_id, isGaEnabled);
        }
      })
      .catch(() => {});

    void fetch(`${API_BASE}/subscription/plans`, { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        if (rows.length > 0) setSubscriptionPlans(rows);
      })
      .catch(() => {});

    void fetch(`${API_BASE}/faqs`, { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        if (rows.length > 0) setDynamicFaqs(rows);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [preloadUsage, onSyncAnalytics]);

  // Escalate smoothly to FullWorkspaceApp for auth / register / checkout
  const escalateToWorkspace = useCallback(
    (targetPath: string) => {
      if (typeof window !== 'undefined') {
        try {
          window.history.pushState({}, '', targetPath);
        } catch {}
      }
      scrollPageToTop();
      onSwitchToFullWorkspace();
    },
    [onSwitchToFullWorkspace],
  );

  const handleLandingPlanSelect = useCallback(
    (plan: 'free' | 'pro_starter' | 'pro_business', billing: 'monthly' | 'annual' = 'monthly') => {
      try {
        sessionStorage.setItem('catavor_register_plan', plan);
        sessionStorage.setItem('catavor_register_billing', billing);
      } catch {}
      const target =
        plan && plan !== 'free'
          ? `/register?plan=${encodeURIComponent(plan)}&billing=${encodeURIComponent(billing)}`
          : '/register';
      escalateToWorkspace(target);
    },
    [escalateToWorkspace],
  );

  const setPortalTab = useCallback(
    (next: any) => {
      const target = typeof next === 'function' ? next(portalTab) : next;
      if (target === 'login') {
        escalateToWorkspace('/login');
        return;
      }
      if (target === 'register') {
        handleLandingPlanSelect('free');
        return;
      }
      if (target === 'checkout') {
        escalateToWorkspace('/checkout');
        return;
      }
      const nextTab = (target || 'home') as PublicLandingTab;
      startTransition(() => {
        setPortalTabState(nextTab);
      });
      if (typeof window !== 'undefined') {
        const nextUrl = resolvePortalTabPath({
          portalTab: nextTab,
          currentPath: window.location.pathname,
        });
        if (window.location.pathname !== nextUrl) {
          window.history.pushState({ tab: nextTab }, '', nextUrl);
        }
        scrollPageToTop();
      }
    },
    [portalTab, escalateToWorkspace, handleLandingPlanSelect],
  );

  const handlePolicyBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
      return;
    }
    setPortalTab('home');
  }, [setPortalTab]);

  // Keep thin landing tab synced with browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const p = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
      if (p === '/login' || p === '/register' || p.startsWith('/register/') || p === '/checkout' || p === '/forgot-password') {
        onSwitchToFullWorkspace();
        return;
      }
      startTransition(() => {
        if (p === '/' || p === '') setPortalTabState('home');
        else if (p === '/tentang-kami' || p === '/tentang' || p === '/about') setPortalTabState('about');
        else if (p === '/kontak' || p === '/contact') setPortalTabState('contact');
        else if (p === '/bantuan' || p === '/help' || p === '/support') setPortalTabState('help');
        else if (p === '/privacy' || p === '/kebijakan-privasi') setPortalTabState('privacy');
        else if (p === '/acceptable-use' || p === '/acceptable_use' || p === '/ketentuan-penggunaan') setPortalTabState('acceptable_use');
        else if (p === '/prohibited' || p === '/barang-terlarang') setPortalTabState('prohibited');
        else if (p === '/subscription' || p === '/ketentuan-langganan' || p === '/langganan') setPortalTabState('subscription');
        else if (p === '/transactions' || p === '/pedoman-transaksi') setPortalTabState('transactions');
        else if (p === '/moderation' || p === '/standar-moderasi') setPortalTabState('moderation');
        else if (p === '/terms' || p === '/syarat-ketentuan' || p === '/policies' || p === '/kebijakan' || p === '/legal') setPortalTabState('terms');
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [onSwitchToFullWorkspace]);

  // Guarantee landing/policy/about/contact/help pages always open at the top
  useScrollToTopOnNavigation([portalTab], {
    skipInitial: false,
    respectHashOnInitial: true,
  });

  return {
    portalTab,
    setPortalTab,
    platformSettings,
    platformBranding,
    identity,
    dynamicPlatformLightLogo,
    dynamicPlatformLandingLogo,
    safeRekberHref,
    subscriptionPlans,
    dynamicFaqs,
    expandedFaq,
    setExpandedFaq,
    landingCategory,
    setLandingCategory,
    handleLandingPlanSelect,
    handlePolicyBack,
    escalateToWorkspace,
    getCleanDomain: extractCleanDomain,
  };
}
