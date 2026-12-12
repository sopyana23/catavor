export interface PlanFeatureItem {
  label: string;
  highlight: boolean;
  included: boolean;
}

export interface DynamicSubscriptionPlan {
  id?: number;
  code: string;
  name: string;
  badge_label?: string;
  description?: string;
  price_monthly: number;
  price_annual?: number;
  promo_price_monthly?: number | null;
  promo_label?: string;
  promo_starts_at?: string | null;
  promo_ends_at?: string | null;
  effective_price_monthly?: number;
  compare_at_price_monthly?: number;
  is_promo_active?: boolean;
  discount_percent?: number;
  is_highlighted?: boolean;
  version?: number;
  storage_limit_bytes: number;
  max_items: number;
  max_images_per_item: number;
  has_custom_domain: boolean;
  has_verified_badge: boolean;
  has_priority_search: boolean;
  has_priority_support: boolean;
  is_active?: boolean;
  sort_order?: number;
  features?: PlanFeatureItem[];
}

export interface ResolvedPlanPricing {
  effectivePrice: number;
  compareAtPrice: number;
  hasActivePromo: boolean;
  discountPercent: number;
  savingsAmount: number;
  promoBadge: string;
  promoEndsAt: string | null;
}

export interface ResolvedPlanHighlight {
  isHighlighted: boolean;
  accentColor: string;
  badgeText: string;
  badgeBg: string;
  badgeTextColor: string;
  borderStyle: string;
  surfaceBg: string;
  glowShadow: string;
}

export function resolvePlanHighlight(
  plan?: Partial<DynamicSubscriptionPlan> | null,
  options?: { isDark?: boolean }
): ResolvedPlanHighlight {
  const code = String(plan?.code || '').trim().toLowerCase();
  const isHighlighted = Boolean(plan?.is_highlighted);
  const rawBadge = String(plan?.badge_label || '').trim();
  const isDark = Boolean(options?.isDark);

  let accentColor = '#0369a1';
  let badgeBg = '#0369a1';
  let badgeTextColor = '#ffffff';
  let tintBg = isDark ? 'rgba(2, 132, 199, 0.08)' : '#f8fbff';
  let glowShadow = '0 20px 40px -10px rgba(2, 132, 199, 0.22)';

  if (code === 'pro_business') {
    accentColor = '#b45309';
    badgeBg = '#f59e0b';
    badgeTextColor = '#000000';
    tintBg = isDark ? 'rgba(245, 158, 11, 0.08)' : '#fffdf7';
    glowShadow = '0 20px 40px -10px rgba(245, 158, 11, 0.24)';
  } else if (code === 'free') {
    accentColor = '#16a34a';
    badgeBg = '#15803d';
    badgeTextColor = '#ffffff';
    tintBg = isDark ? 'rgba(22, 163, 74, 0.08)' : '#f7fdf9';
    glowShadow = '0 18px 36px -10px rgba(22, 163, 74, 0.2)';
  }

  return {
    isHighlighted,
    accentColor,
    badgeText: rawBadge || (isHighlighted ? 'PAKET UNGGULAN' : ''),
    badgeBg,
    badgeTextColor,
    borderStyle: isHighlighted
      ? `2px solid ${accentColor}`
      : (isDark ? '1px solid var(--border-light)' : '1px solid #e2e8f0'),
    surfaceBg: isHighlighted ? tintBg : (isDark ? 'var(--bg-card)' : '#ffffff'),
    glowShadow: isHighlighted ? glowShadow : '0 4px 16px -4px rgba(15, 23, 42, 0.05)',
  };
}

export const MIN_PAID_PLAN_PRICE_RP = 10000;

export function resolvePlanPricing(
  plan?: Partial<DynamicSubscriptionPlan> | null,
  nowMs: number = Date.now()
): ResolvedPlanPricing {
  if (!plan) {
    return {
      effectivePrice: 0,
      compareAtPrice: 0,
      hasActivePromo: false,
      discountPercent: 0,
      savingsAmount: 0,
      promoBadge: '',
      promoEndsAt: null,
    };
  }

  const code = String(plan.code || '').trim().toLowerCase();
  const basePrice = Math.max(0, Number(plan.price_monthly || 0));
  if (code === 'free' || basePrice <= 0) {
    return {
      effectivePrice: 0,
      compareAtPrice: 0,
      hasActivePromo: false,
      discountPercent: 0,
      savingsAmount: 0,
      promoBadge: '',
      promoEndsAt: null,
    };
  }

  const promoRaw = plan.promo_price_monthly != null ? Number(plan.promo_price_monthly) : 0;
  const startsMs = plan.promo_starts_at ? Date.parse(plan.promo_starts_at) : NaN;
  const endsMs = plan.promo_ends_at ? Date.parse(plan.promo_ends_at) : NaN;
  const startsOk = Number.isNaN(startsMs) || nowMs >= startsMs;
  const endsOk = Number.isNaN(endsMs) || nowMs <= endsMs;

  if (promoRaw > 0 && promoRaw < basePrice && startsOk && endsOk) {
    const pct = Math.max(1, Math.min(99, Math.round(((basePrice - promoRaw) / basePrice) * 100)));
    const customLabel = String(plan.promo_label || '').trim();
    return {
      effectivePrice: promoRaw,
      compareAtPrice: basePrice,
      hasActivePromo: true,
      discountPercent: pct,
      savingsAmount: Math.max(0, basePrice - promoRaw),
      promoBadge: customLabel || `Hemat ${pct}%`,
      promoEndsAt: plan.promo_ends_at || null,
    };
  }

  // Fallback to server-computed fields only when no conflicting local schedule expired
  if (
    plan.is_promo_active &&
    Number(plan.effective_price_monthly || 0) > 0 &&
    Number(plan.compare_at_price_monthly || 0) > Number(plan.effective_price_monthly || 0) &&
    startsOk &&
    endsOk
  ) {
    const eff = Number(plan.effective_price_monthly);
    const cmp = Number(plan.compare_at_price_monthly);
    const pct = Number(plan.discount_percent || Math.round(((cmp - eff) / cmp) * 100));
    const customLabel = String(plan.promo_label || '').trim();
    return {
      effectivePrice: eff,
      compareAtPrice: cmp,
      hasActivePromo: true,
      discountPercent: pct,
      savingsAmount: Math.max(0, cmp - eff),
      promoBadge: customLabel || `Hemat ${pct}%`,
      promoEndsAt: plan.promo_ends_at || null,
    };
  }

  return {
    effectivePrice: basePrice,
    compareAtPrice: 0,
    hasActivePromo: false,
    discountPercent: 0,
    savingsAmount: 0,
    promoBadge: '',
    promoEndsAt: null,
  };
}

export function formatStorageQuota(bytes?: number | null): string {
  const safe = Math.max(0, Number(bytes || 0));
  if (safe === 0) return '100 MB';
  const gb = safe / (1024 * 1024 * 1024);
  if (gb >= 1) {
    const rounded = Math.round(gb * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)} GB`;
  }
  const mb = Math.max(1, Math.round(safe / (1024 * 1024)));
  return `${mb} MB`;
}

export function formatRupiahPlain(amount?: number | null): string {
  const num = Math.max(0, Math.round(Number(amount || 0)));
  if (num === 0) return 'Rp 0';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export function buildDefaultFeaturesFromQuotas(plan: Partial<DynamicSubscriptionPlan>): PlanFeatureItem[] {
  const maxItems = Number(plan.max_items ?? 15);
  const maxImages = Math.max(1, Number(plan.max_images_per_item ?? 10));
  const code = String(plan.code || '').toLowerCase();

  const items: PlanFeatureItem[] = [
    {
      label: maxItems === -1 ? 'Unlimited Produk & Jasa' : `Maksimal ${maxItems} item produk aktif`,
      highlight: maxItems === -1 || code === 'pro_starter',
      included: true,
    },
    {
      label: `Hingga ${maxImages} foto HD/item (WebP otomatis)`,
      highlight: code !== 'free',
      included: true,
    },
  ];

  if (plan.has_custom_domain) {
    items.push({ label: 'Custom Domain (toko.com)', highlight: true, included: true });
  }
  if (plan.has_verified_badge) {
    items.push({ label: 'Lencana Toko Terverifikasi', highlight: false, included: true });
  }
  if (plan.has_priority_search) {
    items.push({ label: 'Prioritas Pencarian Platform', highlight: false, included: true });
  }
  if (plan.has_priority_support) {
    items.push({ label: 'Prioritas VIP Support 24/7', highlight: false, included: true });
  }

  if (code === 'free') {
    items.push({ label: 'Halaman profil bisnis Tentang Kami', highlight: false, included: true });
    items.push({ label: 'WhatsApp Direct Order & QR Code', highlight: false, included: true });
    items.push({ label: 'Watermark Catavor aktif', highlight: false, included: false });
  } else {
    items.push({ label: '100% Bebas Watermark & Iklan', highlight: true, included: true });
  }

  return items;
}

export function getPlanFeaturesList(plan?: Partial<DynamicSubscriptionPlan> | null): PlanFeatureItem[] {
  if (!plan) return [];
  if (Array.isArray(plan.features) && plan.features.length > 0) {
    const cleaned = plan.features
      .map((item) => ({
        label: String(item?.label || '').trim(),
        highlight: Boolean(item?.highlight),
        included: item?.included !== false,
      }))
      .filter((item) => item.label.length > 0);
    if (cleaned.length > 0) return cleaned;
  }
  return buildDefaultFeaturesFromQuotas(plan);
}

export function validatePlanEditorDraft(draft: {
  code: string;
  name: string;
  description: string;
  priceMonthly: number;
  promoEnabled: boolean;
  promoPriceMonthly: number;
  promoStartsAt?: string;
  promoEndsAt?: string;
  isUnlimitedItems: boolean;
  maxItems: number;
  storageMB: number;
  maxImagesPerItem: number;
  features: PlanFeatureItem[];
}): string | null {
  const name = draft.name.trim();
  if (name.length < 3) {
    return 'Nama paket wajib diisi minimal 3 karakter.';
  }
  if (draft.description.trim().length < 10) {
    return 'Deskripsi paket wajib diisi minimal 10 karakter.';
  }

  const isFree = draft.code.toLowerCase() === 'free';
  if (isFree) {
    if (draft.priceMonthly > 0) {
      return 'Paket gratis wajib memiliki harga normal Rp 0.';
    }
    if (draft.promoEnabled && draft.promoPriceMonthly > 0) {
      return 'Paket gratis tidak dapat menggunakan harga promo coret.';
    }
  } else {
    if (!Number.isFinite(draft.priceMonthly) || draft.priceMonthly < MIN_PAID_PLAN_PRICE_RP) {
      return `Harga normal paket berbayar minimal Rp ${MIN_PAID_PLAN_PRICE_RP.toLocaleString('id-ID')}.`;
    }
    if (draft.promoEnabled) {
      if (!Number.isFinite(draft.promoPriceMonthly) || draft.promoPriceMonthly < MIN_PAID_PLAN_PRICE_RP) {
        return `Harga promo minimal Rp ${MIN_PAID_PLAN_PRICE_RP.toLocaleString('id-ID')}.`;
      }
      if (draft.promoPriceMonthly >= draft.priceMonthly) {
        return 'Harga promo harus lebih rendah dari harga normal agar diskon coret sah.';
      }
      if (draft.promoStartsAt && draft.promoEndsAt) {
        const s = Date.parse(draft.promoStartsAt);
        const e = Date.parse(draft.promoEndsAt);
        if (!Number.isNaN(s) && !Number.isNaN(e) && e <= s) {
          return 'Waktu selesai promo harus lebih akhir dari waktu mulai promo.';
        }
      }
    }
  }

  if (!draft.isUnlimitedItems && (!Number.isFinite(draft.maxItems) || draft.maxItems < 1 || draft.maxItems > 1000000)) {
    return 'Batas item katalog harus antara 1 dan 1.000.000 (atau aktifkan Unlimited).';
  }
  if (!Number.isFinite(draft.storageMB) || draft.storageMB < 10 || draft.storageMB > 1048576) {
    return 'Kapasitas storage harus antara 10 MB dan 1 TB.';
  }
  if (!Number.isFinite(draft.maxImagesPerItem) || draft.maxImagesPerItem < 1 || draft.maxImagesPerItem > 30) {
    return 'Maksimal foto per item harus antara 1 dan 30.';
  }

  const validFeatures = draft.features.filter((f) => f.label.trim().length > 0);
  if (validFeatures.length === 0) {
    return 'Tambahkan minimal 1 poin keuntungan paket.';
  }
  if (validFeatures.length > 12) {
    return 'Maksimal 12 poin keuntungan per paket.';
  }

  return null;
}

export type SubscriptionSubView = 'plans' | 'checkout' | 'downgrade_confirm' | 'orders';

const BILLING_ORDERS_ROUTE_TOKENS = new Set([
  'orders',
  'riwayat',
  'tagihan',
  'billing',
  'invoices',
  'riwayat-tagihan',
]);

export function resolveSubscriptionSubViewFromLocation(
  loc?: { pathname?: string; search?: string } | null
): SubscriptionSubView {
  const source = loc ?? (typeof window !== 'undefined' ? window.location : null);
  if (!source) return 'plans';

  const pathname = String(source.pathname || '').toLowerCase();
  const params = new URLSearchParams(String(source.search || ''));
  const rawView = (params.get('view') || params.get('sub') || '').trim().toLowerCase();
  const rawTab = (params.get('tab') || '').trim().toLowerCase();

  if (
    BILLING_ORDERS_ROUTE_TOKENS.has(rawView) ||
    BILLING_ORDERS_ROUTE_TOKENS.has(rawTab) ||
    params.has('order') ||
    params.has('proof')
  ) {
    return 'orders';
  }
  if (rawView === 'checkout' || rawView === 'bayar') {
    return 'checkout';
  }
  if (rawView === 'downgrade' || rawView === 'downgrade_confirm') {
    return 'downgrade_confirm';
  }

  const parts = pathname.split('/').filter(Boolean);
  const matchesAdminOrdersPath =
    (parts[0] === 'admin' && BILLING_ORDERS_ROUTE_TOKENS.has(parts[1] || '')) ||
    (parts[0] === 'admin' && parts[1] === 'subscription' && BILLING_ORDERS_ROUTE_TOKENS.has(parts[2] || '')) ||
    (parts[1] === 'admin' && BILLING_ORDERS_ROUTE_TOKENS.has(parts[2] || '')) ||
    (parts[1] === 'admin' && parts[2] === 'subscription' && BILLING_ORDERS_ROUTE_TOKENS.has(parts[3] || '')) ||
    (parts[0] === 'subscription' && BILLING_ORDERS_ROUTE_TOKENS.has(parts[1] || ''));

  return matchesAdminOrdersPath ? 'orders' : 'plans';
}

export function isBillingOrdersLocation(
  loc?: { pathname?: string; search?: string } | null
): boolean {
  return resolveSubscriptionSubViewFromLocation(loc) === 'orders';
}
