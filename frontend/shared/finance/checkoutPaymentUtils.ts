export type ManualMethodId = 'bank' | 'qris' | 'ewallet';
export type AulaaCategoryId = 'qris' | 'va' | 'ewallet' | 'cc';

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

export function normalizeSystemPaymentFamily(
  settings?: Record<string, any> | null,
): 'gateway_aulaa' | 'manual' | 'maintenance' {
  const mode = String(settings?.payment_system_mode || 'gateway_aulaa')
    .trim()
    .toLowerCase();
  if (mode === 'maintenance') return 'maintenance';
  if (mode === 'manual_qris' || mode === 'manual_bank' || mode === 'manual_ewallet' || mode === 'manual') {
    return 'manual';
  }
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
