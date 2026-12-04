export type ManualMethodId = 'bank' | 'qris' | 'ewallet';
export type AulaaCategoryId = 'qris' | 'va' | 'ewallet' | 'cc';
export type ActiveCheckoutFamily = 'gateway_aulaa' | 'manual';

export function resolveEffectiveCheckoutFamily(
  selectedFamily: ActiveCheckoutFamily,
  settings?: Record<string, any> | null,
): ActiveCheckoutFamily {
  const { gatewayAulaaEnabled, manualEnabled, isCombined } =
    resolveEnabledPaymentFamilies(settings);
  if (isCombined) return selectedFamily;
  if (manualEnabled && !gatewayAulaaEnabled) return 'manual';
  return 'gateway_aulaa';
}

export interface AulaaMethodOption {
  code: string;
  name: string;
  type: string;
  category?: string;
  min_amount?: number;
  max_amount?: number;
}

export interface PublicAulaaMethodsResponse {
  source?: string;
  enabled_categories?: Record<string, boolean>;
  methods?: AulaaMethodOption[];
}

export interface EnabledPaymentFamilies {
  isMaintenance: boolean;
  gatewayAulaaEnabled: boolean;
  manualEnabled: boolean;
  isCombined: boolean;
}

export function resolveEnabledPaymentFamilies(
  settings?: Record<string, any> | null,
): EnabledPaymentFamilies {
  const mode = String(settings?.payment_system_mode || 'gateway_aulaa')
    .trim()
    .toLowerCase();
  if (mode === 'maintenance') {
    return {
      isMaintenance: true,
      gatewayAulaaEnabled: false,
      manualEnabled: false,
      isCombined: false,
    };
  }
  if (mode === 'combined' || mode === 'hybrid' || mode === 'all') {
    const gatewayAulaaEnabled = settings?.payment_gateway_aulaa_enabled !== '0';
    const manualEnabled = settings?.payment_manual_enabled !== '0';
    return {
      isMaintenance: false,
      gatewayAulaaEnabled,
      manualEnabled,
      isCombined: gatewayAulaaEnabled && manualEnabled,
    };
  }
  if (
    mode === 'manual_qris' ||
    mode === 'manual_bank' ||
    mode === 'manual_ewallet' ||
    mode === 'manual'
  ) {
    return {
      isMaintenance: false,
      gatewayAulaaEnabled: false,
      manualEnabled: true,
      isCombined: false,
    };
  }
  return {
    isMaintenance: false,
    gatewayAulaaEnabled: true,
    manualEnabled: false,
    isCombined: false,
  };
}

export function normalizeSystemPaymentFamily(
  settings?: Record<string, any> | null,
): 'gateway_aulaa' | 'manual' | 'combined' | 'maintenance' {
  const fam = resolveEnabledPaymentFamilies(settings);
  if (fam.isMaintenance) return 'maintenance';
  if (fam.isCombined) return 'combined';
  if (fam.manualEnabled && !fam.gatewayAulaaEnabled) return 'manual';
  return 'gateway_aulaa';
}

export function resolveAvailableManualMethods(
  settings?: Record<string, any> | null,
): ManualMethodId[] {
  const methods: ManualMethodId[] = [];
  if (settings?.payment_manual_bank_enabled !== '0') methods.push('bank');
  if (settings?.payment_manual_qris_enabled !== '0') methods.push('qris');
  if (settings?.payment_manual_ewallet_enabled === '1') methods.push('ewallet');
  // Safety fallback if stale cache reports all off
  if (methods.length === 0) methods.push('bank', 'qris');
  return methods;
}

export function manualMethodNeedsUniqueCode(method?: string): boolean {
  const m = String(method || '').trim().toLowerCase();
  return m === 'bank' || m === 'bank_transfer' || m === 'ewallet' || m === 'e-wallet';
}

export function resolveAvailableAulaaCategories(
  settings?: Record<string, any> | null,
  liveMethods?: AulaaMethodOption[] | null,
): Record<AulaaCategoryId, boolean> {
  const base: Record<AulaaCategoryId, boolean> = {
    qris: settings?.payment_aulaa_channel_qris !== '0',
    va: settings?.payment_aulaa_channel_va !== '0',
    ewallet: settings?.payment_aulaa_channel_ewallet !== '0',
    cc: settings?.payment_aulaa_channel_cc === '1',
  };
  if (Array.isArray(liveMethods) && liveMethods.length > 0) {
    const hasCat: Record<AulaaCategoryId, boolean> = {
      qris: false,
      va: false,
      ewallet: false,
      cc: false,
    };
    for (const item of liveMethods) {
      const cat = String(item.category || '').toLowerCase() as AulaaCategoryId;
      if (cat in hasCat) {
        hasCat[cat] = true;
      }
    }
    return {
      qris: base.qris && hasCat.qris,
      va: base.va && hasCat.va,
      ewallet: base.ewallet && hasCat.ewallet,
      cc: base.cc && hasCat.cc,
    };
  }
  return base;
}

export function pickFallbackAulaaChannel(
  current: string,
  availability: Record<AulaaCategoryId, boolean>,
  liveMethods?: AulaaMethodOption[] | null,
): string {
  const clean = String(current || '').trim().toLowerCase();
  if (clean === 'qris' && availability.qris) return 'qris';
  if ((clean === 'cc' || clean === 'credit_card') && availability.cc) return 'credit_card';
  if (clean === 'va' && availability.va) return 'va';
  if (clean === 'ewallet' && availability.ewallet) return 'ewallet';
  if (Array.isArray(liveMethods) && liveMethods.some((m) => m.code.toLowerCase() === clean)) {
    return clean;
  }
  if (availability.qris) return 'qris';
  if (availability.va) return 'va';
  if (availability.ewallet) return 'ewallet';
  if (availability.cc) return 'credit_card';
  return 'qris';
}

export function resolveOrderPaymentModeForManual(method: string): string {
  const m = String(method || '').trim().toLowerCase();
  if (m === 'bank' || m === 'bank_transfer') return 'manual_bank';
  if (m === 'ewallet' || m === 'e-wallet') return 'manual_ewallet';
  return 'manual_qris';
}

export async function fetchPublicAulaaMethods(): Promise<PublicAulaaMethodsResponse | null> {
  try {
    const res = await fetch('/api/payments/aulaa/methods', { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.success) return null;
    return {
      source: json.source,
      enabled_categories: json.enabled_categories,
      methods: Array.isArray(json.methods) ? json.methods : [],
    };
  } catch {
    return null;
  }
}
