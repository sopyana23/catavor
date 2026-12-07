export type StorefrontBrandingTier = 'free' | 'pro_starter' | 'pro_business';

export interface StorefrontBrandingPolicy {
  tier: StorefrontBrandingTier;
  /**
   * True only on Free plan (when not on a custom domain): Desktop/Tablet header
   * displays the "Catavor | Platform Katalog" brand bar.
   * On Pro Starter & Pro Business, header becomes clean store-owned navigation.
   */
  showPlatformHeaderBrand: boolean;
  /**
   * True on Free and Pro Starter (when not on a custom domain): shows subtle muted
   * footer attribution ("Dibuat dengan Catavor" / "Ditenagai oleh Catavor").
   * False on Pro Business (100% white-label).
   */
  showFooterPlatformAttribution: boolean;
  /**
   * Human-readable subtle footer attribution prefix for non-white-label tiers.
   */
  footerAttributionPrefix: 'Dibuat dengan' | 'Ditenagai oleh' | '';
  /**
   * True only on Free plan: renders the promotional "Buat katalog seperti ini" banner.
   */
  showFreePromoBanner: boolean;
}

export interface ResolveBrandingTierInput {
  plan?: string | null;
  isCustomDomain?: boolean;
}

export function normalizeStorefrontBrandingTier(plan?: string | null): StorefrontBrandingTier {
  const normalized = String(plan || '').trim().toLowerCase();
  if (normalized === 'pro_business' || normalized === 'business' || normalized === 'enterprise') {
    return 'pro_business';
  }
  if (normalized === 'pro_starter' || normalized === 'starter' || normalized === 'pro') {
    return 'pro_starter';
  }
  return 'free';
}

export function resolveStorefrontBrandingPolicy(
  input: string | null | undefined | ResolveBrandingTierInput
): StorefrontBrandingPolicy {
  const plan = typeof input === 'object' && input !== null ? input.plan : input;
  const isCustomDomain = typeof input === 'object' && input !== null ? Boolean(input.isCustomDomain) : false;

  const tier = normalizeStorefrontBrandingTier(plan);

  // Active custom domain always gets 100% white-label header & footer.
  if (isCustomDomain || tier === 'pro_business') {
    return {
      tier: isCustomDomain ? 'pro_business' : tier,
      showPlatformHeaderBrand: false,
      showFooterPlatformAttribution: false,
      footerAttributionPrefix: '',
      showFreePromoBanner: false,
    };
  }

  if (tier === 'pro_starter') {
    return {
      tier: 'pro_starter',
      showPlatformHeaderBrand: false,
      showFooterPlatformAttribution: true,
      footerAttributionPrefix: 'Ditenagai oleh',
      showFreePromoBanner: false,
    };
  }

  return {
    tier: 'free',
    showPlatformHeaderBrand: true,
    showFooterPlatformAttribution: true,
    footerAttributionPrefix: 'Dibuat dengan',
    showFreePromoBanner: true,
  };
}
