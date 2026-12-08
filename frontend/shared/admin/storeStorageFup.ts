export type StoreStorageFupStatus = 'normal' | 'warning' | 'critical';

export interface StoreStorageFupInput {
  plan?: string | null;
  storage_used_bytes?: number | null;
  storage_limit_bytes?: number | null;
  storage_usage_percent?: number | null;
  storage_fup_status?: string | null;
}

export interface StoreStorageFupMetrics {
  usedBytes: number;
  limitBytes: number;
  usagePercent: number;
  clampedPercent: number;
  status: StoreStorageFupStatus;
  statusLabel: string;
  barColor: string;
  badgeBgDark: string;
  badgeBgLight: string;
  badgeBorder: string;
  badgeTextDark: string;
  badgeTextLight: string;
}

export interface StoreStorageFilterOption {
  value: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const STORAGE_FUP_WARNING_PCT = 70;
export const STORAGE_FUP_CRITICAL_PCT = 90;
export const HEAVY_STORAGE_THRESHOLD_BYTES = 50 * 1024 * 1024; // 50 MB

export const STORAGE_FUP_FILTER_OPTIONS: StoreStorageFilterOption[] = [
  {
    value: 'all',
    label: 'Semua FUP',
    shortLabel: 'Semua',
    description: 'Tampilkan seluruh tingkat pemakaian storage',
  },
  {
    value: 'alert',
    label: 'Waspada & Kritis (>= 70%)',
    shortLabel: 'Alert >=70%',
    description: 'Toko yang mendekati atau melewati ambang FUP',
  },
  {
    value: 'critical',
    label: 'Kritis FUP (>= 90%)',
    shortLabel: 'Kritis >=90%',
    description: 'Prioritas tinggi, mendekati batas FUP paket',
  },
  {
    value: 'warning',
    label: 'Waspada FUP (70-89%)',
    shortLabel: 'Waspada 70-89%',
    description: 'Perlu pemantauan pertumbuhan media toko',
  },
  {
    value: 'heavy',
    label: 'Storage Besar (>= 50 MB)',
    shortLabel: 'Besar >=50 MB',
    description: 'Konsumen byte absolut terbesar lintas paket',
  },
  {
    value: 'normal',
    label: 'Normal (< 70%)',
    shortLabel: 'Normal <70%',
    description: 'Pemakaian media masih dalam batas aman',
  },
];

export function defaultStorageFupLimitBytes(plan?: string | null): number {
  switch ((plan || '').trim().toLowerCase()) {
    case 'pro_business':
      return 10 * 1024 * 1024 * 1024; // 10 GB
    case 'pro_starter':
      return 2 * 1024 * 1024 * 1024; // 2 GB
    default:
      return 100 * 1024 * 1024; // 100 MB
  }
}

export function formatStorageBytes(bytes?: number | null): string {
  const safe = Number(bytes || 0);
  if (!Number.isFinite(safe) || safe <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(safe) / Math.log(k)));
  return `${parseFloat((safe / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function formatStoragePercent(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%';
  if (pct < 0.1) return '<0.1%';
  if (pct < 10) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function resolveStoreFupMetrics(item: StoreStorageFupInput): StoreStorageFupMetrics {
  const usedBytes = Math.max(0, Number(item.storage_used_bytes || 0));
  const backendLimit = Number(item.storage_limit_bytes || 0);
  const limitBytes = backendLimit > 0 ? backendLimit : defaultStorageFupLimitBytes(item.plan);

  const computedPct = limitBytes > 0 ? Math.round((usedBytes * 1000) / limitBytes) / 10 : 0;
  const backendPct =
    typeof item.storage_usage_percent === 'number' && Number.isFinite(item.storage_usage_percent)
      ? item.storage_usage_percent
      : null;
  const usagePercent = backendPct !== null ? Math.max(0, backendPct) : computedPct;
  const clampedPercent = Math.min(100, Math.max(0, usagePercent));

  let status: StoreStorageFupStatus = 'normal';
  const rawStatus = (item.storage_fup_status || '').trim().toLowerCase();
  if (rawStatus === 'critical' || rawStatus === 'warning' || rawStatus === 'normal') {
    status = rawStatus;
  } else if (usagePercent >= STORAGE_FUP_CRITICAL_PCT) {
    status = 'critical';
  } else if (usagePercent >= STORAGE_FUP_WARNING_PCT) {
    status = 'warning';
  }

  if (status === 'critical') {
    return {
      usedBytes,
      limitBytes,
      usagePercent,
      clampedPercent,
      status,
      statusLabel: 'Kritis FUP',
      barColor: '#ef4444',
      badgeBgDark: 'rgba(239, 68, 68, 0.16)',
      badgeBgLight: '#fef2f2',
      badgeBorder: 'rgba(239, 68, 68, 0.35)',
      badgeTextDark: '#fca5a5',
      badgeTextLight: '#b91c1c',
    };
  }
  if (status === 'warning') {
    return {
      usedBytes,
      limitBytes,
      usagePercent,
      clampedPercent,
      status,
      statusLabel: 'Waspada FUP',
      barColor: '#f59e0b',
      badgeBgDark: 'rgba(245, 158, 11, 0.16)',
      badgeBgLight: '#fffbeb',
      badgeBorder: 'rgba(245, 158, 11, 0.35)',
      badgeTextDark: '#fcd34d',
      badgeTextLight: '#b45309',
    };
  }
  return {
    usedBytes,
    limitBytes,
    usagePercent,
    clampedPercent,
    status,
    statusLabel: 'Normal',
    barColor: '#10b981',
    badgeBgDark: 'rgba(16, 185, 129, 0.14)',
    badgeBgLight: '#ecfdf5',
    badgeBorder: 'rgba(16, 185, 129, 0.3)',
    badgeTextDark: '#6ee7b7',
    badgeTextLight: '#047857',
  };
}

export function getStorageFilterLabel(value: string): string {
  const found = STORAGE_FUP_FILTER_OPTIONS.find((opt) => opt.value === value);
  return found ? found.label : value;
}

export function getStorageSortLabel(value: string): string | null {
  if (value === 'storage_desc') return 'Storage Terbesar';
  if (value === 'storage_pct_desc') return 'Rasio FUP Tertinggi';
  return null;
}
