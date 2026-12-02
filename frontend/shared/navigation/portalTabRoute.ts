export interface ResolvePortalTabPathOptions {
  portalTab: string;
  currentPath: string;
  registerStep?: number;
  registerPlan?: string;
  registerBillingCycle?: string;
  hasCheckoutDraft?: boolean;
}

const STATIC_PORTAL_TAB_ROUTES: Record<string, string> = {
  login: '/login',
  about: '/tentang-kami',
  contact: '/kontak',
  terms: '/terms',
  privacy: '/privacy',
  acceptable_use: '/acceptable-use',
  prohibited: '/barang-terlarang',
  subscription: '/ketentuan-langganan',
  transactions: '/pedoman-transaksi',
  moderation: '/standar-moderasi',
  help: '/bantuan',
};

const HELP_ALIAS_PRESERVATION: readonly string[] = ['/bantuan', '/help', '/support'];

export interface RegisterDraftLike {
  email?: string | null;
  store_slug?: string | null;
}

/**
 * Returns true when registration Step 1 & Step 2 draft data is ready for checkout.
 */
export function hasRegistrationCheckoutDraft(form?: RegisterDraftLike | null): boolean {
  if (!form) return false;
  return Boolean(String(form.email || '').trim() && String(form.store_slug || '').trim());
}

/**
 * Resolves the single canonical URL path (plus query string for checkout/register step 3)
 * corresponding to the active onboarding/portal tab. Legal aliases always normalize to
 * their single canonical path; help aliases stay intact.
 */
export function resolvePortalTabPath(options: ResolvePortalTabPathOptions): string {
  const {
    portalTab,
    currentPath,
    registerStep = 1,
    registerPlan = 'free',
    registerBillingCycle = 'monthly',
    hasCheckoutDraft = true,
  } = options;

  const normalizedPath = currentPath.toLowerCase().replace(/\/+$/, '') || '/';

  if (portalTab === 'checkout') {
    if (!hasCheckoutDraft) {
      return registerPlan && registerPlan !== 'free'
        ? `/checkout?plan=${registerPlan}`
        : '/checkout';
    }
    return `/checkout?plan=${registerPlan}&billing=${registerBillingCycle}`;
  }

  if (portalTab === 'register') {
    if (registerStep === 2) return '/register/step-2';
    if (registerStep === 3) {
      return `/register/step-3${registerPlan !== 'free' ? `?plan=${registerPlan}` : ''}`;
    }
    return '/register';
  }

  if (portalTab === 'help' && HELP_ALIAS_PRESERVATION.includes(normalizedPath)) {
    return normalizedPath;
  }

  return STATIC_PORTAL_TAB_ROUTES[portalTab] ?? '/';
}
