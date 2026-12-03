export interface CouponPlanOption {
  code: string;
  name: string;
  price_monthly?: number;
  effective_price_monthly?: number;
  sort_order?: number;
  is_active?: boolean;
}

const PLAN_ALIAS_MAP: Record<string, string> = {
  pro: 'pro_starter',
  business: 'pro_business',
};

const FALLBACK_PLAN_NAMES: Record<string, string> = {
  pro_starter: 'Pro Starter',
  pro_business: 'Pro Bisnis',
};

export function normalizeSinglePlanCode(raw: unknown): string {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return '';
  return PLAN_ALIAS_MAP[clean] || clean;
}

export function normalizeCouponPlanCodes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const code = normalizeSinglePlanCode(item);
    if (!code || code === 'free' || seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}

export function extractPaidPlanOptions(rawPlans: unknown[]): CouponPlanOption[] {
  if (!Array.isArray(rawPlans)) return [];
  const out: CouponPlanOption[] = [];
  const seen = new Set<string>();
  for (const item of rawPlans) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const code = String(p.code || '').trim().toLowerCase();
    if (!code || code === 'free' || seen.has(code)) continue;
    seen.add(code);
    out.push({
      code,
      name: String(p.name || FALLBACK_PLAN_NAMES[code] || code).trim(),
      price_monthly: Number(p.price_monthly || 0),
      effective_price_monthly: Number(p.effective_price_monthly ?? p.price_monthly ?? 0),
      sort_order: Number(p.sort_order ?? 999),
      is_active: p.is_active !== false,
    });
  }
  return out.sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
}

export function resolvePlanDisplayLabel(code: string, plans: CouponPlanOption[]): string {
  const norm = normalizeSinglePlanCode(code);
  const matched = plans.find((p) => p.code.toLowerCase() === norm || p.code.toLowerCase() === code.toLowerCase());
  if (matched?.name) return matched.name;
  if (FALLBACK_PLAN_NAMES[norm]) return FALLBACK_PLAN_NAMES[norm];
  return code
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatCouponPlanNames(applicablePlans: unknown, plans: CouponPlanOption[]): string[] {
  const codes = normalizeCouponPlanCodes(applicablePlans);
  return codes.map((code) => resolvePlanDisplayLabel(code, plans));
}

export function formatIndonesianOrList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} atau ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, atau ${items[items.length - 1]}`;
}

export function isCouponCompatibleWithPlan(
  coupon: { applicable_plans?: unknown } | null | undefined,
  targetPlanCode: string
): boolean {
  if (!coupon) return true;
  const target = normalizeSinglePlanCode(targetPlanCode);
  if (!target || target === 'free') return false;
  const allowed = normalizeCouponPlanCodes(coupon.applicable_plans);
  if (allowed.length === 0) return true;
  return allowed.includes(target);
}

export function formatCouponPlanMismatchNotice(
  coupon: { code?: string; applicable_plans?: unknown } | null | undefined,
  plans: CouponPlanOption[]
): string {
  const names = formatCouponPlanNames(coupon?.applicable_plans, plans);
  const code = String(coupon?.code || '').trim().toUpperCase();
  const label = formatIndonesianOrList(names);
  if (!label) {
    return code
      ? `Kupon "${code}" tidak berlaku untuk paket yang dipilih.`
      : 'Kupon tidak berlaku untuk paket yang dipilih.';
  }
  return code
    ? `Kupon "${code}" hanya berlaku untuk paket ${label}.`
    : `Kupon ini hanya berlaku untuk paket ${label}.`;
}

export async function fetchDynamicCouponPlanOptions(token?: string | null): Promise<CouponPlanOption[]> {
  try {
    const endpoint = token ? '/api/admin/subscription/plans' : '/api/subscription/plans';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(endpoint, { headers, cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      const rows = Array.isArray(json?.plans) ? json.plans : Array.isArray(json?.data) ? json.data : [];
      const parsed = extractPaidPlanOptions(rows);
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // Fall back to public endpoint below
  }

  try {
    const res = await fetch('/api/subscription/plans', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      const rows = Array.isArray(json?.plans) ? json.plans : Array.isArray(json?.data) ? json.data : [];
      return extractPaidPlanOptions(rows);
    }
  } catch {
    // Graceful empty list
  }
  return [];
}
