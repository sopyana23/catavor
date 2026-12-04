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

export type AulaaGatewayReadinessStatus = 'ready' | 'unconfigured' | 'unreachable' | 'loading';

export interface PublicAulaaMethodsResponse {
  source?: string;
  gateway_configured?: boolean;
  gateway_reachable?: boolean;
  gateway_ready?: boolean;
  gateway_status?: 'ready' | 'unconfigured' | 'unreachable';
  enabled_categories?: Record<string, boolean>;
  methods?: AulaaMethodOption[];
}

export function describeAulaaChannelLabel(channel?: string): string {
  const c = String(channel || '').trim().toLowerCase();
  if (!c || c === 'qris') return 'QRIS Dinamis Instan';
  if (c === 'va' || c.endsWith('_va') || c.startsWith('va_')) {
    if (c !== 'va') {
      return `Virtual Account (${c.replace(/_va$/i, '').replace(/^va_/i, '').toUpperCase()})`;
    }
    return 'Virtual Account / M-Banking';
  }
  if (c === 'ewallet' || ['dana', 'ovo', 'gopay', 'shopeepay', 'linkaja', 'astrapay'].includes(c)) {
    if (c !== 'ewallet') {
      return `E-Wallet (${c.toUpperCase()})`;
    }
    return 'E-Wallet / Dompet Digital';
  }
  if (c === 'cc' || c === 'credit_card' || c === 'card') return 'Kartu Kredit / Debit';
  return c.toUpperCase();
}

export function isGatewayOrderSessionMissing(order?: Record<string, any> | null): boolean {
  if (!order) return false;
  const status = String(order.payment_status || order.status || '').trim().toLowerCase();
  if (status !== 'pending') return false;
  const mode = String(order.payment_mode || '').trim().toLowerCase();
  const provider = String(order.gateway_provider || '').trim().toLowerCase();
  const isGateway = mode === 'gateway_aulaa' || mode === 'aulaa' || provider === 'aulaa';
  if (!isGateway) return false;
  const ref = String(order.gateway_reference || '').trim();
  const link = String(order.gateway_payment_link || '').trim();
  return !ref && !link;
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

export function describeActiveManualChannels(settings?: Record<string, any> | null): string {
  const { manualEnabled } = resolveEnabledPaymentFamilies(settings);
  if (!manualEnabled) return '';
  const active = resolveAvailableManualMethods(settings);
  const labels = active.map((m) => {
    if (m === 'qris') return 'QRIS Manual';
    if (m === 'bank') return 'Transfer Bank';
    return 'E-Wallet Manual';
  });
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} atau ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, atau ${labels[labels.length - 1]}`;
}

export type GatewayIssueVariant = 'advisory' | 'disruption' | 'network' | 'link_missing' | 'uninitialized';

/**
 * Generates policy-aware Indonesian copy for external payment gateway issues.
 * Mentions Manual Payment ONLY when Admin Pengelola actually enabled Manual Payment.
 */
export function buildGatewayIssueCopy(
  settings: Record<string, any> | null | undefined,
  variant: GatewayIssueVariant,
  opts?: { allowFreePlan?: boolean; serverManualFallback?: boolean }
): { message: string; manualAvailable: boolean; manualChannelsLabel: string } {
  const families = resolveEnabledPaymentFamilies(settings);
  const manualAvailable =
    typeof opts?.serverManualFallback === 'boolean'
      ? opts.serverManualFallback && families.manualEnabled
      : families.manualEnabled;
  const manualChannelsLabel = manualAvailable ? describeActiveManualChannels(settings) : '';
  const manualDirective = manualAvailable
    ? manualChannelsLabel
      ? `silakan gunakan metode Pembayaran Manual yang tersedia (${manualChannelsLabel})`
      : 'silakan gunakan metode Pembayaran Manual yang tersedia'
    : '';
  const freeClause = opts?.allowFreePlan ? ', atau lanjutkan dengan Paket Gratis terlebih dahulu' : '';

  switch (variant) {
    case 'advisory':
      if (manualAvailable) {
        return {
          manualAvailable: true,
          manualChannelsLabel,
          message: `Koneksi gerbang pembayaran otomatis sedang mengalami kendala sementara. Jika transaksi tidak dapat diproses, ${manualDirective} agar pembayaran tetap dapat dilanjutkan.`,
        };
      }
      return {
        manualAvailable: false,
        manualChannelsLabel: '',
        message: 'Koneksi gerbang pembayaran otomatis sedang mengalami gangguan sementara. Apabila sesi gagal diterbitkan, saldo Anda tidak akan terpotong; silakan coba beberapa saat lagi.',
      };

    case 'link_missing':
      if (manualAvailable) {
        return {
          manualAvailable: true,
          manualChannelsLabel,
          message: `Tautan tujuan pembayaran dari gerbang otomatis tidak dapat diterbitkan. Saldo Anda belum terpotong; ${manualDirective} atau coba kembali${freeClause}.`,
        };
      }
      return {
        manualAvailable: false,
        manualChannelsLabel: '',
        message: `Tautan tujuan pembayaran dari gerbang otomatis tidak dapat diterbitkan. Saldo Anda belum terpotong; silakan coba kembali beberapa saat lagi${freeClause}.`,
      };

    case 'network':
      if (manualAvailable) {
        return {
          manualAvailable: true,
          manualChannelsLabel,
          message: `Koneksi ke server pembayaran terputus sebelum sesi diterbitkan. Saldo Anda belum terpotong; ${manualDirective} atau coba kembali${freeClause}.`,
        };
      }
      return {
        manualAvailable: false,
        manualChannelsLabel: '',
        message: `Koneksi ke server pembayaran terputus sebelum sesi diterbitkan. Saldo Anda belum terpotong; silakan coba kembali beberapa saat lagi${freeClause}.`,
      };

    case 'uninitialized':
      if (manualAvailable) {
        return {
          manualAvailable: true,
          manualChannelsLabel,
          message: `Sesi tujuan pembayaran gerbang otomatis gagal diterbitkan saat pengajuan. Saldo Anda belum terpotong; batalkan tagihan ini lalu ${manualDirective}.`,
        };
      }
      return {
        manualAvailable: false,
        manualChannelsLabel: '',
        message: 'Sesi tujuan pembayaran gerbang otomatis gagal diterbitkan saat pengajuan. Saldo Anda belum terpotong; silakan batalkan tagihan ini lalu coba ajukan ulang beberapa saat lagi.',
      };

    default: // 'disruption'
      if (manualAvailable) {
        return {
          manualAvailable: true,
          manualChannelsLabel,
          message: `Saluran pembayaran otomatis sedang mengalami kendala sementara. Saldo Anda belum terpotong; ${manualDirective}${freeClause}.`,
        };
      }
      return {
        manualAvailable: false,
        manualChannelsLabel: '',
        message: `Saluran pembayaran otomatis sedang mengalami kendala sementara. Saldo Anda belum terpotong; silakan coba beberapa saat lagi atau hubungi tim dukungan${freeClause}.`,
      };
  }
}

export async function fetchPublicAulaaMethods(): Promise<PublicAulaaMethodsResponse | null> {
  try {
    const res = await fetch('/api/payments/aulaa/methods', { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.success) return null;
    return {
      source: json.source,
      gateway_configured: typeof json.gateway_configured === 'boolean' ? json.gateway_configured : undefined,
      gateway_reachable: typeof json.gateway_reachable === 'boolean' ? json.gateway_reachable : undefined,
      gateway_ready: typeof json.gateway_ready === 'boolean' ? json.gateway_ready : undefined,
      gateway_status: json.gateway_status,
      enabled_categories: json.enabled_categories,
      methods: Array.isArray(json.methods) ? json.methods : [],
    };
  } catch {
    return null;
  }
}
