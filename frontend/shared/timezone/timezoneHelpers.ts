export interface TimezoneOption {
  value: string;
  label: string;
  shortLabel: string;
  region: 'ID' | 'GLOBAL';
  group: 'popular' | 'world';
  offsetMinutes: number;
  offsetLabel: string;
  searchText: string;
}

interface CuratedTimezoneSeed {
  value: string;
  label: string;
  shortLabel: string;
  region: 'ID' | 'GLOBAL';
}

export const DEFAULT_TIMEZONE = 'Asia/Jakarta';

export const CURATED_TIMEZONE_OPTIONS: CuratedTimezoneSeed[] = [
  { value: 'Asia/Jakarta', label: 'WIB — Indonesia Barat (Jakarta, Bandung, Surabaya, Medan)', shortLabel: 'WIB', region: 'ID' },
  { value: 'Asia/Pontianak', label: 'WIB — Kalimantan Barat & Tengah (Pontianak)', shortLabel: 'WIB', region: 'ID' },
  { value: 'Asia/Makassar', label: 'WITA — Indonesia Tengah (Bali, Makassar, Balikpapan)', shortLabel: 'WITA', region: 'ID' },
  { value: 'Asia/Jayapura', label: 'WIT — Indonesia Timur (Jayapura, Ambon, Ternate)', shortLabel: 'WIT', region: 'ID' },
  { value: 'Asia/Singapore', label: 'SGT — Singapura / Malaysia (UTC+08:00)', shortLabel: 'SGT', region: 'GLOBAL' },
  { value: 'Asia/Bangkok', label: 'ICT — Thailand / Vietnam (UTC+07:00)', shortLabel: 'ICT', region: 'GLOBAL' },
  { value: 'Asia/Tokyo', label: 'JST — Jepang / Korea (Tokyo, Seoul, UTC+09:00)', shortLabel: 'JST', region: 'GLOBAL' },
  { value: 'Asia/Dubai', label: 'GST — Uni Emirat Arab (Dubai, UTC+04:00)', shortLabel: 'GST', region: 'GLOBAL' },
  { value: 'Australia/Sydney', label: 'AEST/AEDT — Australia Timur (Sydney)', shortLabel: 'AEST', region: 'GLOBAL' },
  { value: 'Europe/London', label: 'GMT/BST — Inggris (London)', shortLabel: 'GMT', region: 'GLOBAL' },
  { value: 'Europe/Berlin', label: 'CET/CEST — Eropa Tengah (Berlin, Paris)', shortLabel: 'CET', region: 'GLOBAL' },
  { value: 'America/New_York', label: 'EST/EDT — Amerika Timur (New York)', shortLabel: 'EST', region: 'GLOBAL' },
  { value: 'America/Los_Angeles', label: 'PST/PDT — Amerika Barat (Los Angeles)', shortLabel: 'PST', region: 'GLOBAL' },
  { value: 'UTC', label: 'UTC — Waktu Universal Terkoordinasi', shortLabel: 'UTC', region: 'GLOBAL' },
];

export function normalizeIANATimezone(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean || lenExceeds64(clean) || clean.toLowerCase() === 'local') {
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

function lenExceeds64(value: string): boolean {
  return value.length > 64;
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

export function resolveTimezoneOffset(
  tz?: string | null,
  dateRef: Date = new Date()
): { offsetMinutes: number; offsetLabel: string } {
  return offsetForZone(normalizeIANATimezone(tz), dateRef);
}

function offsetForZone(norm: string, dateRef: Date) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: norm,
      timeZoneName: 'longOffset',
    }).formatToParts(dateRef);
    const rawOffset = parts.find((p) => p.type === 'timeZoneName')?.value?.trim() || '';
    if (rawOffset === 'GMT' || rawOffset === 'UTC') {
      return { offsetMinutes: 0, offsetLabel: 'UTC+00:00' };
    }
    const match = rawOffset.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/i);
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      const hours = Number.parseInt(match[2], 10);
      const mins = Number.parseInt(match[3] || '0', 10);
      const offsetMinutes = sign * (hours * 60 + mins);
      const hh = String(hours).padStart(2, '0');
      const mm = String(mins).padStart(2, '0');
      return { offsetMinutes, offsetLabel: `UTC${match[1]}${hh}:${mm}` };
    }
  } catch {}

  try {
    // Fallback via UTC vs wall-clock formatter difference for runtimes lacking longOffset.
    const utcDate = new Date(dateRef.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(dateRef.toLocaleString('en-US', { timeZone: norm }));
    const offsetMinutes = Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
    const sign = offsetMinutes < 0 ? '-' : '+';
    const abs = Math.abs(offsetMinutes);
    const hh = String(Math.floor(abs / 60)).padStart(2, '0');
    const mm = String(abs % 60).padStart(2, '0');
    return { offsetMinutes, offsetLabel: `UTC${sign}${hh}:${mm}` };
  } catch {
    return { offsetMinutes: 420, offsetLabel: 'UTC+07:00' };
  }
}

export function getAllSupportedIANATimezones(): string[] {
  const seen = new Set<string>();
  const collected: string[] = [];

  const pushUnique = (raw: string) => {
    const clean = String(raw || '').trim();
    if (!clean || clean.length > 64) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(clean);
  };

  try {
    const intlWithSupported = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      for (const tz of intlWithSupported.supportedValuesOf('timeZone')) {
        pushUnique(tz);
      }
    }
  } catch {}

  for (const opt of CURATED_TIMEZONE_OPTIONS) {
    pushUnique(opt.value);
  }
  pushUnique('UTC');

  return collected;
}

const COMMON_CITY_SEARCH_ALIASES: Record<string, string> = {
  'Asia/Jakarta': 'Indonesia Jakarta Bandung Surabaya Medan Semarang',
  'Asia/Pontianak': 'Indonesia Kalimantan Pontianak',
  'Asia/Makassar': 'Indonesia Bali Makassar Balikpapan Manado Lombok',
  'Asia/Jayapura': 'Indonesia Papua Jayapura Ambon Ternate',
  'Asia/Singapore': 'Singapura Singapore SG',
  'Asia/Kuala_Lumpur': 'Malaysia Kuala Lumpur Penang Johor KL',
  'Asia/Bangkok': 'Thailand Bangkok',
  'Asia/Ho_Chi_Minh': 'Vietnam Saigon Ho Chi Minh Hanoi',
  'Asia/Manila': 'Filipina Philippines Manila',
  'Asia/Tokyo': 'Jepang Japan Tokyo Osaka Kyoto',
  'Asia/Seoul': 'Korea Selatan South Korea Seoul Busan',
  'Asia/Shanghai': 'China Tiongkok Beijing Shanghai Shenzhen',
  'Asia/Hong_Kong': 'Hong Kong HK',
  'Asia/Taipei': 'Taiwan Taipei',
  'Asia/Calcutta': 'India Kolkata Mumbai New Delhi Bangalore',
  'Asia/Riyadh': 'Arab Saudi Saudi Arabia Riyadh Makkah Mekkah Madinah Jeddah',
  'Asia/Dubai': 'UEA UAE Uni Emirat Arab Dubai Abu Dhabi',
  'Australia/Sydney': 'Australia Sydney Melbourne',
  'Australia/Perth': 'Australia Perth',
  'Europe/London': 'Inggris UK United Kingdom London',
  'Europe/Paris': 'Prancis France Paris',
  'Europe/Berlin': 'Jerman Germany Berlin Munich',
  'Europe/Amsterdam': 'Belanda Netherlands Amsterdam',
  'America/New_York': 'Amerika Serikat USA US New York EST EDT',
  'America/Los_Angeles': 'Amerika Serikat USA US Los Angeles San Francisco PST PDT',
};

function buildSearchText(
  value: string,
  label: string,
  shortLabel: string,
  offsetLabel: string,
  offsetMinutes: number
): string {
  const compactSign = offsetMinutes < 0 ? '-' : '+';
  const absMins = Math.abs(offsetMinutes);
  const compactHours = String(Math.floor(absMins / 60));
  const compactOffset = absMins % 60 === 0 ? `utc${compactSign}${compactHours}` : '';
  const alias = COMMON_CITY_SEARCH_ALIASES[value] || '';
  return [
    value,
    value.replace(/_/g, ' ').replace(/\//g, ' '),
    label,
    shortLabel,
    offsetLabel,
    compactOffset,
    alias,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function makeWorldwideOption(
  ianaValue: string,
  seed: CuratedTimezoneSeed | undefined,
  group: 'popular' | 'world',
  dateRef: Date
): TimezoneOption {
  // Catalog entries come from Intl or a normalized, pinned IANA identifier.
  const { offsetMinutes, offsetLabel } = offsetForZone(ianaValue, dateRef);
  const shortLabel = seed?.shortLabel || shortLabelForZone(ianaValue, dateRef);
  const prettyZone = ianaValue === 'UTC' ? 'UTC — Waktu Universal Terkoordinasi' : ianaValue.replace(/_/g, ' ').replace(/\//g, ' / ');
  const label = seed ? seed.label : `${prettyZone} (${offsetLabel})`;
  return {
    value: ianaValue,
    label,
    shortLabel,
    region: seed?.region || 'GLOBAL',
    group,
    offsetMinutes,
    offsetLabel,
    searchText: buildSearchText(ianaValue, label, shortLabel, offsetLabel, offsetMinutes),
  };
}

let cachedWorldCatalog: { bucket: number; popular: TimezoneOption[]; world: TimezoneOption[] } | null = null;

function* getBaseCatalog(dateRef?: Date, popularOnly = false) {
  const effectiveDate = dateRef || new Date();
  const currentBucket = Math.floor(Date.now() / (15 * 60 * 1000));
  if (!dateRef && cachedWorldCatalog && cachedWorldCatalog.bucket === currentBucket) {
    return popularOnly ? { popular: cachedWorldCatalog.popular, world: [] } : cachedWorldCatalog;
  }

  const seen = new Set<string>();
  const popular: TimezoneOption[] = [];
  for (const seed of CURATED_TIMEZONE_OPTIONS) {
    const key = seed.value.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      popular.push(makeWorldwideOption(seed.value, seed, 'popular', effectiveDate));
    }
  }

  const world: TimezoneOption[] = [];
  if (popularOnly) return { popular, world };
  for (const tz of getAllSupportedIANATimezones()) {
    const key = tz.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    world.push(makeWorldwideOption(tz, undefined, 'world', effectiveDate));
    yield;
  }

  world.sort((a, b) => {
    if (a.offsetMinutes !== b.offsetMinutes) {
      return a.offsetMinutes - b.offsetMinutes;
    }
    return a.value.localeCompare(b.value);
  });

  if (!dateRef) {
    cachedWorldCatalog = { bucket: currentBucket, popular, world };
  }
  return { popular, world };
}

export function* prepareTimezoneOptions(
  currentTz?: string | null,
  browserTz?: string | null,
  dateRef?: Date,
  popularOnly = false
): Generator<void, TimezoneOption[]> {
  const { popular: basePopular, world: baseWorld } = yield* getBaseCatalog(dateRef, popularOnly);
  const effectiveDate = dateRef || new Date();
  const curatedMap = new Map<string, CuratedTimezoneSeed>(
    CURATED_TIMEZONE_OPTIONS.map((item) => [item.value.toLowerCase(), item])
  );
  const pinnedKeys = new Set<string>();
  const pinned: TimezoneOption[] = [];

  // Pin active or auto-detected non-curated timezone first so merchants immediately spot it.
  const priorityInputs = [currentTz, browserTz]
    .map((v) => String(v || '').trim())
    .filter((v) => Boolean(v));

  for (const raw of priorityInputs) {
    const norm = normalizeIANATimezone(raw);
    const key = norm.toLowerCase();
    if (!curatedMap.has(key) && !pinnedKeys.has(key)) {
      pinnedKeys.add(key);
      pinned.push(makeWorldwideOption(norm, undefined, 'popular', effectiveDate));
    }
  }

  const remainingWorld = pinnedKeys.size === 0
    ? baseWorld
    : baseWorld.filter((opt) => !pinnedKeys.has(opt.value.toLowerCase()));

  return [...pinned, ...basePopular, ...remainingWorld];
}

export function buildTimezoneSelectOptions(
  currentTz?: string | null,
  browserTz?: string | null,
  dateRef?: Date,
  popularOnly = false
): TimezoneOption[] {
  const catalog = prepareTimezoneOptions(currentTz, browserTz, dateRef, popularOnly);
  let result = catalog.next();
  while (!result.done) result = catalog.next();
  return result.value;
}

export function selectedTimezoneOption(value: string): TimezoneOption {
  const zone = normalizeIANATimezone(value);
  return makeWorldwideOption(zone, CURATED_TIMEZONE_OPTIONS.find(o => o.value === zone), 'popular', new Date());
}

export function filterTimezoneOptions(options: TimezoneOption[], query: string): TimezoneOption[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return options;
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return options.filter((opt) => tokens.every((token) => opt.searchText.includes(token)));
}

export function resolveTimezoneShortLabel(tz?: string | null, dateRef: Date = new Date()): string {
  return shortLabelForZone(normalizeIANATimezone(tz), dateRef);
}

function shortLabelForZone(norm: string, dateRef: Date) {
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
