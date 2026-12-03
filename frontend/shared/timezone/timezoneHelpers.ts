export interface TimezoneOption {
  value: string;
  label: string;
  shortLabel: string;
  region: 'ID' | 'GLOBAL';
}

export const DEFAULT_TIMEZONE = 'Asia/Jakarta';

export const CURATED_TIMEZONE_OPTIONS: TimezoneOption[] = [
  { value: 'Asia/Jakarta', label: 'WIB — Indonesia Barat (Jakarta, Bandung, Surabaya, Medan)', shortLabel: 'WIB', region: 'ID' },
  { value: 'Asia/Pontianak', label: 'WIB — Kalimantan Barat & Tengah (Pontianak)', shortLabel: 'WIB', region: 'ID' },
  { value: 'Asia/Makassar', label: 'WITA — Indonesia Tengah (Bali, Makassar, Balikpapan)', shortLabel: 'WITA', region: 'ID' },
  { value: 'Asia/Jayapura', label: 'WIT — Indonesia Timur (Jayapura, Ambon, Ternate)', shortLabel: 'WIT', region: 'ID' },
  { value: 'Asia/Singapore', label: 'SGT — Singapura / Malaysia (UTC+8)', shortLabel: 'UTC+8', region: 'GLOBAL' },
  { value: 'Asia/Bangkok', label: 'ICT — Thailand / Vietnam (UTC+7)', shortLabel: 'UTC+7', region: 'GLOBAL' },
  { value: 'Asia/Tokyo', label: 'JST — Jepang / Korea (Tokyo, Seoul, UTC+9)', shortLabel: 'JST', region: 'GLOBAL' },
  { value: 'Asia/Dubai', label: 'GST — Uni Emirat Arab (Dubai, UTC+4)', shortLabel: 'UTC+4', region: 'GLOBAL' },
  { value: 'Australia/Sydney', label: 'AEST/AEDT — Australia Timur (Sydney)', shortLabel: 'AEST', region: 'GLOBAL' },
  { value: 'Europe/London', label: 'GMT/BST — Inggris (London)', shortLabel: 'GMT', region: 'GLOBAL' },
  { value: 'Europe/Berlin', label: 'CET/CEST — Eropa Tengah (Berlin, Paris)', shortLabel: 'CET', region: 'GLOBAL' },
  { value: 'America/New_York', label: 'EST/EDT — Amerika Timur (New York)', shortLabel: 'EST', region: 'GLOBAL' },
  { value: 'America/Los_Angeles', label: 'PST/PDT — Amerika Barat (Los Angeles)', shortLabel: 'PST', region: 'GLOBAL' },
  { value: 'UTC', label: 'UTC — Waktu Universal Terkoordinasi', shortLabel: 'UTC', region: 'GLOBAL' },
];

export function normalizeIANATimezone(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.length > 64 || clean.toLowerCase() === 'local') {
    return DEFAULT_TIMEZONE;
  }
  const upper = clean.toUpperCase();
  if (upper === 'WIB') return 'Asia/Jakarta';
  if (upper === 'WITA') return 'Asia/Makassar';
  if (upper === 'WIT') return 'Asia/Jayapura';
  if (upper === 'UTC' || upper === 'GMT') return 'UTC';

  try {
    const resolved = new Intl.DateTimeFormat('en-US', { timeZone: clean }).resolvedOptions().timeZone;
    return resolved || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function detectBrowserTimezone(): string {
  try {
    if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) return normalizeIANATimezone(tz);
    }
  } catch {}
  return DEFAULT_TIMEZONE;
}

export function buildTimezoneSelectOptions(currentTz?: string | null, browserTz?: string | null): TimezoneOption[] {
  const list = [...CURATED_TIMEZONE_OPTIONS];
  const extras = [currentTz, browserTz]
    .map((v) => String(v || '').trim())
    .filter((v) => Boolean(v) && normalizeIANATimezone(v) === v || (v && v !== ''));

  const seen = new Set(list.map((o) => o.value.toLowerCase()));
  for (const raw of extras) {
    const norm = normalizeIANATimezone(raw);
    if (!seen.has(norm.toLowerCase())) {
      seen.add(norm.toLowerCase());
      const short = resolveTimezoneShortLabel(norm);
      list.unshift({
        value: norm,
        label: `${short} — ${norm.replace(/_/g, ' ')}`,
        shortLabel: short,
        region: 'GLOBAL',
      });
    }
  }
  return list;
}

export function resolveTimezoneShortLabel(tz?: string | null, dateRef: Date = new Date()): string {
  const norm = normalizeIANATimezone(tz);
  if (norm === 'Asia/Jakarta' || norm === 'Asia/Pontianak') return 'WIB';
  if (norm === 'Asia/Makassar' || norm === 'Asia/Ujung_Pandang') return 'WITA';
  if (norm === 'Asia/Jayapura') return 'WIT';
  if (norm === 'UTC' || norm === 'Etc/UTC') return 'UTC';

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: norm,
      timeZoneName: 'short',
    }).formatToParts(dateRef);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value?.trim();
    if (tzPart) {
      return tzPart.replace('GMT', 'UTC');
    }
  } catch {}
  return norm;
}

export function formatDateStampInTimezone(tz?: string | null, dateRef: Date = new Date()): string {
  const norm = normalizeIANATimezone(tz);
  try {
    return dateRef.toLocaleDateString('en-CA', { timeZone: norm });
  } catch {
    return dateRef.toLocaleDateString('en-CA', { timeZone: DEFAULT_TIMEZONE });
  }
}

export function formatDateTimeInTimezone(
  dateInput?: string | Date | null,
  tz?: string | null,
  options?: { includeSeconds?: boolean; shortDateOnly?: boolean }
): string {
  if (!dateInput) return '-';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return typeof dateInput === 'string' ? dateInput : '-';

  const targetTz = tz ? normalizeIANATimezone(tz) : detectBrowserTimezone();
  const shortTz = resolveTimezoneShortLabel(targetTz, d);

  if (options?.shortDateOnly) {
    const base = d.toLocaleString('id-ID', {
      timeZone: targetTz,
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${base} ${shortTz}`;
  }

  const base = d.toLocaleString('id-ID', {
    timeZone: targetTz,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(options?.includeSeconds ? { second: '2-digit' } : {}),
  });
  return `${base} ${shortTz}`;
}
