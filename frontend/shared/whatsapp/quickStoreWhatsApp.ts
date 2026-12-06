export interface QuickSaveWAResult {
  ok: boolean;
  whatsappNumber?: string;
  store?: Record<string, unknown>;
  message?: string;
}

/** Normalize raw phone digits into Indonesian international format (62...). */
export function normalizeQuickWANumber(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

/** Validate inline WhatsApp number before saving store profile or product. */
export function validateQuickWANumber(raw: string): { valid: boolean; normalized: string; message?: string } {
  const normalized = normalizeQuickWANumber(raw);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      message: 'Nomor WhatsApp toko wajib diisi terlebih dahulu sebelum mengaktifkan opsi WhatsApp.'
    };
  }
  if (normalized.length < 9 || normalized.length > 16) {
    return {
      valid: false,
      normalized,
      message: 'Nomor WhatsApp belum valid. Masukkan 9–15 digit angka aktif (contoh: 081234567890).'
    };
  }
  return { valid: true, normalized };
}

/** Validate mandatory business WhatsApp number during registration or new catalog creation. */
export function validateStoreWhatsAppNumber(raw: string): { valid: boolean; normalized: string; message?: string } {
  const normalized = normalizeQuickWANumber(raw);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      message: 'Nomor WhatsApp bisnis wajib diisi agar katalog siap menerima pesanan.'
    };
  }
  if (normalized.length < 9 || normalized.length > 16) {
    return {
      valid: false,
      normalized,
      message: 'Nomor WhatsApp belum valid. Masukkan 9–15 digit angka aktif (contoh: 081234567890).'
    };
  }
  return { valid: true, normalized };
}

/** Format normalized international digits (e.g. 6281234567890) into clean readable preview (+62 812-3456-7890). */
export function formatWhatsAppPreview(rawOrNormalized: string): string {
  const normalized = normalizeQuickWANumber(rawOrNormalized);
  if (!normalized) return '';
  if (normalized.startsWith('62') && normalized.length >= 10) {
    const rest = normalized.slice(2);
    const p1 = rest.slice(0, 3);
    const p2 = rest.slice(3, 7);
    const p3 = rest.slice(7);
    return `+62 ${[p1, p2, p3].filter(Boolean).join('-')}`;
  }
  return `+${normalized.replace(/(\d{3,4})(?=\d)/g, '$1 ')}`.trim();
}

export interface ReusableStoreWhatsApp {
  cleanDigits: string;
  displayText: string;
  sourceTitle?: string;
}

export interface ReusableStoreWhatsAppCandidate {
  slug?: string | null;
  store_title?: string | null;
  whatsapp_number?: string | null;
}

/** Extract a reusable WhatsApp number from active store settings or existing user stores. */
export function extractReusableStoreWhatsApp(
  stores?: ReadonlyArray<ReusableStoreWhatsAppCandidate> | null,
  activeStoreSlug?: string | null,
  fallbackRaw?: string | null
): ReusableStoreWhatsApp | null {
  const direct = resolveStoreDisplayWhatsApp(fallbackRaw);
  if (direct) {
    const activeMatch = Array.isArray(stores)
      ? stores.find((s) => String(s?.slug || '').toLowerCase() === String(activeStoreSlug || '').toLowerCase())
      : undefined;
    return {
      cleanDigits: direct.cleanDigits,
      displayText: formatWhatsAppPreview(direct.cleanDigits),
      sourceTitle: typeof activeMatch?.store_title === 'string' ? activeMatch.store_title : undefined
    };
  }
  if (!Array.isArray(stores) || stores.length === 0) return null;
  const ordered = activeStoreSlug
    ? [
        ...stores.filter((s) => String(s?.slug || '').toLowerCase() === activeStoreSlug.toLowerCase()),
        ...stores.filter((s) => String(s?.slug || '').toLowerCase() !== activeStoreSlug.toLowerCase())
      ]
    : stores;
  for (const st of ordered) {
    const rawWa = typeof st?.whatsapp_number === 'string' ? st.whatsapp_number : '';
    const parsed = resolveStoreDisplayWhatsApp(rawWa);
    if (parsed) {
      return {
        cleanDigits: parsed.cleanDigits,
        displayText: formatWhatsAppPreview(parsed.cleanDigits),
        sourceTitle: typeof st?.store_title === 'string' && st.store_title.trim() ? st.store_title.trim() : undefined
      };
    }
  }
  return null;
}

export interface ActiveWAChannelParams {
  productType: string;
  enableWaDirect?: boolean;
  enableWaRekber?: boolean;
  storeEnableWaDirect?: boolean;
  storeEnableWaRekber?: boolean;
  platformRekberEnabled?: boolean;
}

/** List human-readable names of item checkout options that require a store WhatsApp number. */
export function getActiveWAChannelLabels(params: ActiveWAChannelParams): string[] {
  const active: string[] = [];
  const rekberActive =
    params.productType !== 'property' &&
    params.enableWaRekber !== false &&
    params.storeEnableWaRekber !== false &&
    params.platformRekberEnabled !== false;
  const directActive =
    params.enableWaDirect !== false &&
    params.storeEnableWaDirect !== false;

  if (rekberActive) active.push('Rekber Syariah (konfirmasi via WA toko)');
  if (directActive) active.push('Chat WA Langsung');
  return active;
}

/** Report whether any WhatsApp-based checkout channel is enabled on the item. */
export function isAnyWAChannelActive(
  productType: string,
  enableWaDirect?: boolean,
  enableWaRekber?: boolean,
  storeEnableWaDirect?: boolean,
  storeEnableWaRekber?: boolean,
  platformRekberEnabled?: boolean
): boolean {
  return (
    getActiveWAChannelLabels({
      productType,
      enableWaDirect,
      enableWaRekber,
      storeEnableWaDirect,
      storeEnableWaRekber,
      platformRekberEnabled
    }).length > 0
  );
}

export function buildSingleStorefrontWAContactsJSON(normalizedNumber: string): string {
  return JSON.stringify([
    {
      id: 'wa_main',
      label: 'WhatsApp Utama',
      number: normalizedNumber,
      is_default: true,
      use_for_storefront: true
    }
  ]);
}

/** Persist store storefront WhatsApp contact atomically via /api/stores/update. */
export async function saveQuickStoreWhatsApp(params: {
  apiBase: string;
  token?: string | null;
  storeSlug?: string | null;
  rawNumber: string;
}): Promise<QuickSaveWAResult> {
  const check = validateQuickWANumber(params.rawNumber);
  if (!check.valid) {
    return { ok: false, message: check.message };
  }

  const contactsJson = buildSingleStorefrontWAContactsJSON(check.normalized);
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'Content-Type': 'application/json'
  };
  if (params.storeSlug) {
    headers['X-Store-Slug'] = params.storeSlug;
  }

  const res = await fetch(`${params.apiBase}/stores/update`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({
      whatsapp_contacts: contactsJson,
      whatsapp_number: check.normalized
    })
  });

  const data = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok || data?.success === false) {
    return {
      ok: false,
      message: typeof data?.message === 'string' && data.message
        ? data.message
        : 'Gagal menyimpan nomor WhatsApp toko ke pengaturan profil.'
    };
  }

  const storeData = (data?.data && typeof data.data === 'object') ? (data.data as Record<string, unknown>) : undefined;
  const persistedNumber = (typeof storeData?.whatsapp_number === 'string' && storeData.whatsapp_number.trim())
    ? storeData.whatsapp_number
    : contactsJson;

  return {
    ok: true,
    whatsappNumber: persistedNumber,
    store: storeData
  };
}

export interface StoreDisplayWhatsApp {
  cleanDigits: string;
  displayText: string;
  label: string;
  totalContacts: number;
  extraCount: number;
}

/**
 * Parse store `whatsapp_number` (JSON contact array, comma-separated, or plain phone string)
 * into a clean single primary WhatsApp target for directory/admin UI rendering.
 */
export function resolveStoreDisplayWhatsApp(raw: string | null | undefined): StoreDisplayWhatsApp | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parseCandidates = (): Array<{ number: string; label: string; preferred: boolean }> => {
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((entry, idx) => {
              const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
              const num = String(obj.number ?? obj.phone ?? obj.whatsapp ?? '').trim();
              const lbl = String(obj.label ?? obj.name ?? (idx === 0 ? 'WhatsApp Utama' : `WhatsApp ${idx + 1}`)).trim();
              const preferred = Boolean(obj.use_for_storefront || obj.is_default || idx === 0);
              return { number: num, label: lbl || 'WhatsApp Utama', preferred };
            })
            .filter((c) => normalizeQuickWANumber(c.number).length >= 7);
        }
      } catch {
        // Fall through to delimiter/plain parsing below if JSON is malformed.
      }
    }

    const parts = trimmed.includes(',')
      ? trimmed.split(',').map((p) => p.trim()).filter(Boolean)
      : [trimmed];
    return parts
      .map((part, idx) => ({
        number: part,
        label: idx === 0 ? 'WhatsApp Utama' : `WhatsApp ${idx + 1}`,
        preferred: idx === 0,
      }))
      .filter((c) => normalizeQuickWANumber(c.number).length >= 7);
  };

  const candidates = parseCandidates();
  if (candidates.length === 0) return null;

  const primary = candidates.find((c) => c.preferred) || candidates[0];
  const cleanDigits = normalizeQuickWANumber(primary.number);
  if (!cleanDigits) return null;

  return {
    cleanDigits,
    displayText: `+${cleanDigits}`,
    label: primary.label,
    totalContacts: candidates.length,
    extraCount: Math.max(0, candidates.length - 1),
  };
}
