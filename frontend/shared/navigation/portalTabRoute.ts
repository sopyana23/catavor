export interface ResolvePortalTabPathOptions {
  portalTab: string;
  currentPath: string;
  registerStep?: number;
  registerPlan?: string;
  registerBillingCycle?: string;
}

const STATIC_PORTAL_TAB_ROUTES: Record<string, string> = {
  login: '/login',
  terms: '/terms',
  privacy: '/privacy',
  acceptable_use: '/acceptable-use',
  prohibited: '/barang-terlarang',
  subscription: '/ketentuan-langganan',
  transactions: '/pedoman-transaksi',
  moderation: '/standar-moderasi',
  help: '/bantuan',
};

const ALIAS_PRESERVATION_MAP: Record<string, readonly string[]> = {
  prohibited: ['/prohibited', '/barang-terlarang'],
  subscription: ['/subscription', '/ketentuan-langganan'],
  transactions: ['/transactions', '/pedoman-transaksi'],
  moderation: ['/moderation', '/standar-moderasi'],
  help: ['/bantuan', '/help', '/support'],
};

/**
 * Resolves the canonical URL path (plus query string for register step-3/checkout)
 * corresponding to the active onboarding/portal tab without overwriting valid
 * legal or help routes back to '/'.
 */
export function resolvePortalTabPath(options: ResolvePortalTabPathOptions): string {
  const {
    portalTab,
    currentPath,
    registerStep = 1,
    registerPlan = 'free',
    registerBillingCycle = 'monthly',
  } = options;

  const normalizedPath = currentPath.toLowerCase().replace(/\/+$/, '') || '/';

  if (portalTab === 'checkout') {
    return `/checkout?plan=${registerPlan}&billing=${registerBillingCycle}`;
  }

  if (portalTab === 'register') {
    if (registerStep === 2) return '/register/step-2';
    if (registerStep === 3) {
      return `/register/step-3${registerPlan !== 'free' ? `?plan=${registerPlan}` : ''}`;
    }
    return '/register';
  }

  const preservedAliases = ALIAS_PRESERVATION_MAP[portalTab];
  if (preservedAliases && preservedAliases.includes(normalizedPath)) {
    return normalizedPath;
  }

  return STATIC_PORTAL_TAB_ROUTES[portalTab] ?? '/';
}
