import { resolveStorefrontBrandingPolicy } from './storefrontBrandingTier.ts';

export interface FreePromoBannerEligibilityInput {
  plan?: string | null;
  isCustomDomain?: boolean;
  isPreviewMode?: boolean;
  isSuspended?: boolean;
  dormancyStatus?: string | null;
  isBlacklisted?: boolean;
}

/**
 * Menentukan kelayakan tampilan banner promo paket Free di etalase publik.
 * Banner hanya tampil untuk etalase publik aktif paket Free (bukan custom domain
 * dan bukan mode pratinjau pemilik toko).
 */
export function shouldShowFreePromoBanner(input: FreePromoBannerEligibilityInput): boolean {
  const policy = resolveStorefrontBrandingPolicy({
    plan: input.plan,
    isCustomDomain: input.isCustomDomain,
  });
  if (!policy.showFreePromoBanner) return false;
  if (input.isPreviewMode) return false;
  if (input.isSuspended) return false;
  if (input.isBlacklisted) return false;
  const status = String(input.dormancyStatus || '').trim().toLowerCase();
  if (status === 'suspended' || status === 'banned') return false;
  return true;
}
