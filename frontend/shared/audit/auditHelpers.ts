import {
  detectBrowserTimezone,
  formatDateTimeInTimezone,
} from '../timezone/timezoneHelpers';

export interface AuditCategoryOption {
  key: string;
  label: string;
  shortLabel?: string;
}

export interface AuditRoleOption {
  value: string;
  label: string;
}

export const PLATFORM_AUDIT_CATEGORIES: AuditCategoryOption[] = [
  { key: 'all', label: 'Semua Kategori', shortLabel: 'Semua' },
  { key: 'security', label: 'Keamanan & Akses', shortLabel: 'Keamanan' },
  { key: 'catalog', label: 'Katalog & Produk', shortLabel: 'Katalog' },
  { key: 'store', label: 'Toko & Merchant', shortLabel: 'Toko' },
  { key: 'billing', label: 'Finansial & Billing', shortLabel: 'Finansial' },
  { key: 'moderation', label: 'Moderasi & Laporan', shortLabel: 'Moderasi' },
  { key: 'superadmin', label: 'Aksi Superadmin', shortLabel: 'Superadmin' },
  { key: 'market_intel', label: 'Riset Pasar B2B', shortLabel: 'Riset Pasar' },
  { key: 'system', label: 'Sistem & Otomasi', shortLabel: 'Sistem' },
];

export const PLATFORM_AUDIT_ROLES: AuditRoleOption[] = [
  { value: 'all', label: 'Semua Aktor' },
  { value: 'superadmin', label: 'Superadmin' },
  { value: 'staff', label: 'Staf Platform' },
  { value: 'merchant', label: 'Merchant' },
  { value: 'system', label: 'Sistem Otomatis' },
];

export const MERCHANT_AUDIT_CATEGORIES: AuditCategoryOption[] = [
  { key: 'all', label: 'Semua Kategori', shortLabel: 'Semua' },
  { key: 'security', label: 'Autentikasi', shortLabel: 'Autentikasi' },
  { key: 'catalog', label: 'Item Katalog', shortLabel: 'Produk' },
  { key: 'store', label: 'Profil & Katalog', shortLabel: 'Katalog' },
  { key: 'billing', label: 'Paket & Langganan', shortLabel: 'Paket' },
  { key: 'moderation', label: 'Moderasi & Kepatuhan', shortLabel: 'Moderasi' },
];

export interface AuditChainVerifyReport {
  intact: boolean;
  checked_count: number;
  chained_count: number;
  unchained_legacy_count: number;
  last_chain_seq: number;
  head_hash?: string;
  broken_at_id?: number;
  reason: string;
}

export function formatAuditDateTimeLocal(dateStr?: string, tz?: string): string {
  return formatDateTimeInTimezone(dateStr, tz, { includeSeconds: true });
}

export function formatAuditShortDateTimeLocal(dateStr?: string, tz?: string): string {
  return formatDateTimeInTimezone(dateStr, tz, { shortDateOnly: true });
}

export function formatAuditDateTimeWIB(dateStr?: string): string {
  return formatAuditDateTimeLocal(dateStr);
}

export function formatAuditShortDateTimeWIB(dateStr?: string): string {
  return formatAuditShortDateTimeLocal(dateStr);
}

export async function verifyAuditChainApi(
  _token: string,
  fetcher: typeof fetch = window.fetch.bind(window)
): Promise<AuditChainVerifyReport> {
  const res = await fetcher('/api/admin/audit-logs/verify', {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json?.data || typeof json.data.intact !== 'boolean') {
    throw new Error(json?.message || `Gagal memverifikasi rantai audit (HTTP ${res.status})`);
  }
  const raw = json.data as Partial<AuditChainVerifyReport>;
  return {
    intact: Boolean(raw.intact),
    checked_count: Number(raw.checked_count ?? 0),
    chained_count: Number(raw.chained_count ?? 0),
    unchained_legacy_count: Number(raw.unchained_legacy_count ?? 0),
    last_chain_seq: Number(raw.last_chain_seq ?? 0),
    head_hash: raw.head_hash ? String(raw.head_hash) : undefined,
    broken_at_id: typeof raw.broken_at_id === 'number' ? raw.broken_at_id : undefined,
    reason: String(
      raw.reason ||
      (raw.intact
        ? 'Seluruh rantai hash SHA-256 terverifikasi utuh.'
        : 'Terdeteksi anomali pada verifikasi integritas rantai audit.')
    ),
  };
}

export interface ExportAuditLogsOptions {
  endpoint: string;
  token: string;
  format?: 'csv' | 'json';
  category?: string;
  role?: string;
  q?: string;
  storeSlug?: string;
  timezone?: string;
  fetcher?: typeof fetch;
}

export async function exportAuditLogsFile({
  endpoint,
  format = 'csv',
  category = 'all',
  role = 'all',
  q = '',
  storeSlug = '',
  timezone,
  fetcher = window.fetch.bind(window),
}: ExportAuditLogsOptions): Promise<string> {
  const viewerTz = timezone || detectBrowserTimezone();
  const params = new URLSearchParams({ format, tz: viewerTz });
  if (category && category !== 'all') params.set('category', category);
  if (role && role !== 'all') params.set('role', role);
  if (q && q.trim()) params.set('q', q.trim());

  const headers: Record<string, string> = {
    'X-Timezone': viewerTz,
  };
  if (storeSlug) {
    headers['X-Store-Slug'] = storeSlug;
  }

  const res = await fetcher(`${endpoint}?${params.toString()}`, { credentials: 'include', headers });
  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.message || `Gagal mengekspor audit log (HTTP ${res.status})`);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";\n]+)"?/i);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const fallbackName = `catavor-audit-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.${format}`;
  const filename = match?.[1]?.trim() || fallbackName;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  return filename;
}
