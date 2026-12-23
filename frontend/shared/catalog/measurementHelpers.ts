/**
 * Structured Measurement, Unit & Legacy Hydration Helpers for Catavor Catalog Forms & Public Detail
 *
 * Single source of truth across Desktop, Tablet, and Mobile to eliminate unit duplication,
 * ambiguous free-text fields, UTF-8 mojibake, and cross-device hydration drift while keeping
 * 100% backward compatibility with existing PostgreSQL records.
 */

export const LENGTH_UNITS = ['cm', 'mm', 'm'] as const;
export type LengthUnit = (typeof LENGTH_UNITS)[number];

export const WEIGHT_UNITS = ['gram', 'kg'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const PLANT_HEIGHT_UNITS = ['cm', 'm'] as const;
export type PlantHeightUnit = (typeof PLANT_HEIGHT_UNITS)[number];

export const AGE_UNITS = ['Hari', 'Minggu', 'Bulan', 'Tahun'] as const;
export type AgeUnit = (typeof AGE_UNITS)[number];

export const FILE_SIZE_UNITS = ['KB', 'MB', 'GB'] as const;
export type FileSizeUnit = (typeof FILE_SIZE_UNITS)[number];

export interface ParsedMeasuredValue<U extends string = string> {
  amount: string;
  unit: U;
  isLegacyFreeText?: boolean;
}

const UNIT_ALIAS_MAP: Record<string, string> = {
  cm: 'cm',
  centimeter: 'cm',
  sentimeter: 'cm',
  mm: 'mm',
  milimeter: 'mm',
  millimeter: 'mm',
  m: 'm',
  meter: 'm',
  mtr: 'm',
  g: 'gram',
  gr: 'gram',
  grm: 'gram',
  gram: 'gram',
  grams: 'gram',
  kg: 'kg',
  kilo: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  kb: 'KB',
  mb: 'MB',
  gb: 'GB',
  tb: 'GB',
  hari: 'Hari',
  hr: 'Hari',
  day: 'Hari',
  days: 'Hari',
  minggu: 'Minggu',
  mgg: 'Minggu',
  pekan: 'Minggu',
  week: 'Minggu',
  weeks: 'Minggu',
  bulan: 'Bulan',
  bln: 'Bulan',
  month: 'Bulan',
  months: 'Bulan',
  tahun: 'Tahun',
  thn: 'Tahun',
  year: 'Tahun',
  years: 'Tahun',
};

const EMPTY_SENTINELS = new Set(['', '-', 'null', 'undefined', 'none', 'n/a', 'tidak disebutkan', 'tidak berlaku']);

export function isMeaningfulSpecValue(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === 'boolean') return true;
  if (typeof val === 'number') return Number.isFinite(val);
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    return clean.length > 0 && !EMPTY_SENTINELS.has(clean);
  }
  return false;
}

/**
 * Normalizes number or range input such as "15", "1.5", "12-15", "12,5-15".
 * Rejects arbitrary letters while remaining smooth during live typing.
 */
export function sanitizeRangeOrNumberInput(raw: string): string {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/[^\d.,\-\s]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*/g, '-')
    .replace(/-{2,}/g, '-')
    .trimStart();
  return cleaned.slice(0, 24);
}

/**
 * Normalizes pure numeric input (integer or optional decimal) for areas, dimensions, electricity, counts.
 */
export function sanitizeNumericOnlyInput(raw: string, allowDecimal = false): string {
  if (!raw) return '';
  if (!allowDecimal) {
    return String(raw).replace(/\D/g, '').slice(0, 12);
  }
  const normalized = String(raw).replace(/,/g, '.').replace(/[^\d.]/g, '');
  const parts = normalized.split('.');
  if (parts.length <= 1) return parts[0].slice(0, 12);
  return `${parts[0].slice(0, 10)}.${parts.slice(1).join('').slice(0, 2)}`;
}

/**
 * Parses a stored measured string (e.g. "15-20 cm", "500 gr", "1.5 kg", "12 MB", "3 Bulan")
 * into `{ amount, unit }`. If the string is legacy non-numeric text (e.g. "Dewasa"), preserves it safely.
 */
export function parseMeasuredValue<U extends string>(
  raw: unknown,
  allowedUnits: readonly U[],
  defaultUnit: U
): ParsedMeasuredValue<U> {
  if (raw === null || raw === undefined) {
    return { amount: '', unit: defaultUnit };
  }
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) {
    return { amount: '', unit: defaultUnit };
  }

  // Strip common decorative prefixes like "Size ", "Ukuran ", "Tinggi ", "Sekitar "
  const stripped = str.replace(/^(?:size|ukuran|panjang|tinggi|lebar|berat|bobot|usia|umur|sekitar|~)\s*:?\s*/i, '').trim();

  // Match numeric or numeric-range (including partial live typing like "1." or "12-") followed by optional unit token
  const match = stripped.match(/^(\d+(?:[.,]\d*)?(?:\s*[-–]\s*\d*(?:[.,]\d*)?)?)\s*([a-zA-Z]+)?$/);
  if (match) {
    const amount = match[1].replace(/\s*[-–]\s*/g, '-').trim();
    const rawUnitToken = (match[2] || '').toLowerCase();
    const mapped = UNIT_ALIAS_MAP[rawUnitToken];
    if (mapped && (allowedUnits as readonly string[]).includes(mapped)) {
      return { amount, unit: mapped as U };
    }
    return { amount, unit: defaultUnit };
  }

  // Pure text fallback (legacy free text)
  return { amount: str, unit: defaultUnit, isLegacyFreeText: true };
}

/**
 * Combines `{ amount, unit }` into a clean storage string like "15-20 cm" or "" when amount is empty.
 * Preserves live intermediate characters like "1." or "12-" during typing; call `finalizeMeasuredValue` on save.
 */
export function formatMeasuredValue(amount: string, unit: string): string {
  const cleanAmount = String(amount || '').trim().replace(/\s*[-–]\s*/g, '-');
  if (!cleanAmount) return '';

  // If legacy text already contains alphabetic characters, do not double-append a unit
  if (/[a-zA-Z]/.test(cleanAmount)) {
    return cleanAmount;
  }

  return `${cleanAmount} ${unit}`.trim();
}

/**
 * Cleans trailing partial separators ("12- cm" -> "12 cm", "1. kg" -> "1 kg") before saving or displaying.
 */
export function finalizeMeasuredValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str) return '';
  return str.replace(/(\d+)[.,-]+\s+([a-zA-Z]+)$/, '$1 $2').replace(/[.,-]+$/, '').trim();
}

/**
 * Converts physical product weight input (`amount` + `gram`|`kg`) to integer grams for backend storage.
 */
export function normalizePhysicalWeightToGrams(amountStr: string, unit: WeightUnit): number {
  const cleaned = sanitizeNumericOnlyInput(amountStr, unit === 'kg');
  if (!cleaned) return 0;
  const parsed = parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  if (unit === 'kg') {
    return Math.max(1, Math.round(parsed * 1000));
  }
  return Math.max(1, Math.round(parsed));
}

/**
 * Hydrates stored integer grams into editable `{ amount, unit }` for physical products.
 */
export function getPhysicalWeightInputParts(
  gramsRaw: unknown,
  preferredUnitRaw?: unknown
): { amount: string; unit: WeightUnit } {
  const preferredUnit: WeightUnit | null =
    preferredUnitRaw === 'kg' || preferredUnitRaw === 'gram' ? preferredUnitRaw : null;

  const grams = typeof gramsRaw === 'number'
    ? gramsRaw
    : parseFloat(String(gramsRaw ?? '').replace(/[^\d.]/g, ''));

  if (!Number.isFinite(grams) || grams <= 0) {
    return { amount: '', unit: preferredUnit || 'gram' };
  }

  if (preferredUnit === 'kg' || (!preferredUnit && grams >= 1000 && grams % 100 === 0)) {
    const kgVal = Number((grams / 1000).toFixed(2));
    return { amount: String(kgVal), unit: 'kg' };
  }

  return { amount: String(Math.round(grams)), unit: 'gram' };
}

function formatIndonesianDecimal(num: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(num);
}

/**
 * Formats physical product weight cleanly for public display.
 * E.g. 500 -> "500 gram", 1500 -> "1,5 kg", 25000 -> "25 kg".
 */
export function formatPhysicalWeightDisplay(gramsRaw: unknown, compact = false): string {
  if (gramsRaw === null || gramsRaw === undefined || gramsRaw === '') return '';
  const str = String(gramsRaw).trim();
  if (!str) return '';

  // Handle legacy string that already includes kg/gram
  const parsedStr = parseMeasuredValue(str, WEIGHT_UNITS, 'gram');
  if (parsedStr.isLegacyFreeText) return str;

  const num = parseFloat(parsedStr.amount.replace(',', '.'));
  if (!Number.isFinite(num) || num <= 0) return '';

  const grams = parsedStr.unit === 'kg' ? num * 1000 : num;
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${formatIndonesianDecimal(kg, 2)} kg`;
  }
  const rounded = Math.round(grams);
  return compact ? `${formatIndonesianDecimal(rounded, 0)} gr` : `${formatIndonesianDecimal(rounded, 0)} gram`;
}

/**
 * Formats physical P x L x T dimensions cleanly (e.g. "120 × 60 × 75 cm").
 */
export function formatPhysicalDimensionsDisplay(
  lengthCm: unknown,
  widthCm: unknown,
  heightCm: unknown
): string {
  const l = sanitizeNumericOnlyInput(String(lengthCm ?? ''), true);
  const w = sanitizeNumericOnlyInput(String(widthCm ?? ''), true);
  const h = sanitizeNumericOnlyInput(String(heightCm ?? ''), true);

  const filledCount = [l, w, h].filter(Boolean).length;
  if (filledCount === 0) return '';

  if (l && w && h) {
    return `${l} \u00D7 ${w} \u00D7 ${h} cm`;
  }

  const labeled: string[] = [];
  if (l) labeled.push(`P ${l} cm`);
  if (w) labeled.push(`L ${w} cm`);
  if (h) labeled.push(`T ${h} cm`);
  return labeled.join(' \u00D7 ');
}

export interface HydratedFaunaMeasurements {
  length: string;
  weight: string;
  width: string;
  height: string;
  age: string;
  lifespan: string;
  native_region: string;
  legacyCombinedNote: string;
}

/**
 * Extracts structured fauna fields from both modern `attributes` and legacy `detailed_info`.
 * Safely splits legacy strings such as "Size 15 cm / 500 gram" into `length: "15 cm"` and `weight: "500 gram"`.
 */
export function hydrateLegacyFaunaMeasurements(item: any): HydratedFaunaMeasurements {
  const attrs = (item?.attributes && typeof item.attributes === 'object') ? item.attributes : {};
  const detailed = (item?.detailed_info && typeof item.detailed_info === 'object') ? item.detailed_info : {};

  let length = String(attrs.length || detailed.length || '').trim();
  let weight = String(attrs.weight || '').trim();
  const width = String(attrs.width || detailed.width || '').trim();
  const height = String(attrs.height || detailed.height || '').trim();
  const age = String(attrs.age || detailed.age || '').trim();
  const lifespan = String(attrs.lifespan || detailed.lifespan || item?.lifespan || '').trim();
  const native_region = String(attrs.native_region || detailed.native_region || item?.native_region || '').trim();
  let legacyCombinedNote = '';

  const legacyRawWeight = String(detailed.weight || item?.weight || '').trim();

  if (!length && !weight && legacyRawWeight && !EMPTY_SENTINELS.has(legacyRawWeight.toLowerCase())) {
    const lengthRegex = /(?:size|ukuran|panjang)?\s*(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(cm|mm|m)\b/i;
    const weightRegex = /(?:berat|bobot)?\s*(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(kg|kilogram|gram|gr|g)\b/i;

    const lMatch = legacyRawWeight.match(lengthRegex);
    const wMatch = legacyRawWeight.match(weightRegex);

    if (lMatch) {
      const amt = lMatch[1].replace(/\s*[-–]\s*/g, '-').trim();
      const unit = UNIT_ALIAS_MAP[lMatch[2].toLowerCase()] || 'cm';
      length = `${amt} ${unit}`;
    }
    if (wMatch) {
      const amt = wMatch[1].replace(/\s*[-–]\s*/g, '-').trim();
      const unit = UNIT_ALIAS_MAP[wMatch[2].toLowerCase()] || 'gram';
      weight = `${amt} ${unit}`;
    }

    if (!lMatch && !wMatch) {
      legacyCombinedNote = legacyRawWeight;
    }
  } else if (!weight && legacyRawWeight && !length) {
    weight = legacyRawWeight;
  }

  return {
    length: finalizeMeasuredValue(length),
    weight: finalizeMeasuredValue(weight),
    width: finalizeMeasuredValue(width),
    height: finalizeMeasuredValue(height),
    age: finalizeMeasuredValue(age),
    lifespan,
    native_region,
    legacyCombinedNote,
  };
}

/**
 * Formats a clean combined legacy-friendly string for `detailed_info.weight` when saving fauna items,
 * so older consumers or search queries still see meaningful info.
 */
export function buildFaunaLegacyWeightSummary(length: string, weight: string): string {
  const parts = [length.trim(), weight.trim()].filter(Boolean);
  return parts.join(' / ');
}

export interface HydratedPlantMeasurements {
  plant_height: string;
  pot_size: string;
  legacyPlantSize: string;
}

/**
 * Extracts `plant_height` and `pot_size` from structured attributes or legacy `plant_size`
 * (e.g. "Tinggi 25-35 cm / Pot D17", "25-35 cm, Pot D15").
 */
export function hydrateLegacyPlantSize(attrs: Record<string, any> | null | undefined): HydratedPlantMeasurements {
  const a = attrs || {};
  let plant_height = String(a.plant_height || '').trim();
  let pot_size = String(a.pot_size || '').trim();
  const rawLegacy = String(a.plant_size || '').trim();
  let legacyPlantSize = '';

  if (!plant_height && !pot_size && rawLegacy && !EMPTY_SENTINELS.has(rawLegacy.toLowerCase())) {
    const heightMatch = rawLegacy.match(/(?:tinggi)?\s*(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(cm|m)\b/i);
    const potMatch = rawLegacy.match(/\b((?:pot|polybag|polibag)\s*[a-zA-Z0-9.,\-+\s]{1,20})/i);

    if (heightMatch) {
      const amt = heightMatch[1].replace(/\s*[-–]\s*/g, '-').trim();
      const unit = UNIT_ALIAS_MAP[heightMatch[2].toLowerCase()] || 'cm';
      plant_height = `${amt} ${unit}`;
    }
    if (potMatch) {
      pot_size = potMatch[1].replace(/[/,;]+$/, '').trim();
    }
    if (!heightMatch && !potMatch) {
      legacyPlantSize = rawLegacy;
    }
  }

  return { plant_height: finalizeMeasuredValue(plant_height), pot_size, legacyPlantSize };
}

export function composePlantSizeSummary(plantHeight: string, potSize: string): string {
  return [plantHeight.trim(), potSize.trim()].filter(Boolean).join(' \u2022 ');
}

/**
 * Strips duplicate unit strings (m2, m², meter) from property area inputs so the input holds clean numbers.
 */
export function normalizePropertyAreaInput(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  const withoutUnit = str.replace(/\s*(?:m\s*[2²]|meter\s*persegi|sqm)\s*/gi, '').trim();
  return sanitizeNumericOnlyInput(withoutUnit, true);
}

/**
 * Formats property area with anti-duplication `m²` suffix.
 * Hides `0` when `hideZero` is true (e.g. building_area for empty land lots).
 */
export function formatPropertyAreaDisplay(raw: unknown, hideZero = false): string {
  const numStr = normalizePropertyAreaInput(raw);
  if (!numStr) {
    // Fallback if legacy text had non-numeric description
    const str = String(raw ?? '').trim();
    if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
    if (/m[2²]/i.test(str)) return str.replace(/m2/gi, 'm\u00B2');
    return `${str} m\u00B2`;
  }
  const num = parseFloat(numStr);
  if (!Number.isFinite(num)) return '';
  if (hideZero && num <= 0) return '';
  return `${formatIndonesianDecimal(num, 2)} m\u00B2`;
}

/**
 * Parses an optional positive integer count (bedrooms, bathrooms, floors, carport) from raw input/stored data.
 * Returns "" when empty or 0 so land listings don't render "0 Kamar Tidur".
 */
export function normalizeOptionalCountInput(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  const n = parseInt(digits, 10);
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(n);
}

/**
 * Formats optional property counts with anti-duplication unit (e.g., "3 Kamar", "2 Lantai", "2 Mobil").
 */
export function formatPropertyCountDisplay(raw: unknown, unitLabel: string): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';

  const pureNumberMatch = str.match(/^(\d+)$/);
  if (pureNumberMatch) {
    const n = parseInt(pureNumberMatch[1], 10);
    if (!Number.isFinite(n) || n <= 0) return '';
    return `${n} ${unitLabel}`;
  }

  // Already contains unit text like "2 Lantai" or "2 Mobil"
  const zeroCheck = str.match(/^0\b/);
  if (zeroCheck) return '';
  return str;
}

/**
 * Extracts clean numeric VA value from electricity strings like "2200 VA", "2.200 Watt", "2200".
 */
export function normalizeElectricityInput(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  return str.replace(/\D/g, '').slice(0, 6);
}

/**
 * Formats property electrical power cleanly (e.g. "2200" or "2200 VA" -> "2.200 VA").
 */
export function formatPropertyElectricityDisplay(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';

  const digits = str.replace(/[^\d]/g, '');
  // If string is pure number or "<number> VA/Watt", standardize cleanly
  if (digits && /^[\d.,\s]+(?:va|watt|w)?$/i.test(str)) {
    const n = parseInt(digits, 10);
    if (!Number.isFinite(n) || n <= 0) return '';
    return `${formatIndonesianDecimal(n, 0)} VA`;
  }
  return str;
}

/**
 * Repairs legacy UTF-8 mojibake in culinary storage temperature values (e.g. "Chiller (2Â°C - 8Â°C)")
 * and normalizes legacy aliases to canonical option values.
 */
export function normalizeStorageTempValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw).trim();
  if (!str) return '';

  // Repair mojibake degrees symbol
  str = str.replace(/Â°/g, '\u00B0').replace(/â€¢/g, '\u2022');

  const lower = str.toLowerCase();
  if (lower.startsWith('suhu ruang')) return 'Suhu Ruang';
  if (lower.includes('chiller') || lower.includes('kulkas') || lower.startsWith('dingin')) {
    return 'Chiller (2\u00B0C - 8\u00B0C)';
  }
  if (lower.includes('freezer') || lower.startsWith('beku')) {
    return 'Freezer (-18\u00B0C)';
  }
  if (lower.startsWith('hangat') || lower.includes('warmer')) {
    return 'Hangat';
  }
  return str;
}

/**
 * Formats storage temperature for buyer-friendly display.
 */
export function formatStorageTempDisplay(raw: unknown): string {
  const norm = normalizeStorageTempValue(raw);
  if (!norm) return '';
  if (norm === 'Suhu Ruang') return 'Suhu Ruang (Kering & Sejuk)';
  if (norm === 'Chiller (2\u00B0C - 8\u00B0C)') return 'Dingin (Chiller 2\u20138\u00B0C)';
  if (norm === 'Freezer (-18\u00B0C)') return 'Beku (Freezer -18\u00B0C)';
  if (norm === 'Hangat') return 'Hangat (Siap Santap)';
  return norm;
}

/**
 * Formats digital file size cleanly (ensures unit is preserved without duplication).
 */
export function formatFileSizeDisplay(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  const parsed = parseMeasuredValue(str, FILE_SIZE_UNITS, 'MB');
  if (parsed.isLegacyFreeText) return str;
  if (!parsed.amount) return '';
  return finalizeMeasuredValue(`${parsed.amount} ${parsed.unit}`);
}

/**
 * Formats automotive odometer/mileage cleanly (e.g. 28500 -> "28.500 km", "0" -> "0 km").
 */
export function formatMileageDisplay(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  if (/[a-zA-Z]/.test(str.replace(/\bkm\b/gi, ''))) return str;
  const digits = str.replace(/[^\d]/g, '');
  if (!digits) return '';
  const n = parseInt(digits, 10);
  if (!Number.isFinite(n) || n < 0) return '';
  return `${formatIndonesianDecimal(n, 0)} km`;
}

/**
 * Formats automotive engine displacement cleanly (e.g. 1496 -> "1.496 cc").
 */
export function formatEngineCcDisplay(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  if (/[a-zA-Z]/.test(str.replace(/\bcc\b/gi, ''))) return str;
  const digits = str.replace(/[^\d]/g, '');
  if (!digits) return '';
  const n = parseInt(digits, 10);
  if (!Number.isFinite(n) || n <= 0) return '';
  return `${formatIndonesianDecimal(n, 0)} cc`;
}

/**
 * Formats automotive production year cleanly (4-digit year string or empty).
 */
export function formatYearDisplay(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).trim();
  if (!str || EMPTY_SENTINELS.has(str.toLowerCase())) return '';
  const match = str.match(/\b(19\d{2}|20\d{2}|21\d{2})\b/);
  return match ? match[1] : str;
}

/**
 * Formats a catalog price together with an optional unit/prefix label (`price_unit`).
 * Examples:
 * - (450000, "Per Hari") -> "Rp 450.000 / hari"
 * - (350000, "Mulai Dari") -> "Mulai dari Rp 350.000"
 * - (195000000, "") -> "Rp 195.000.000"
 * - (0, "Per Hari") -> "Gratis"
 */
export function formatPriceWithUnit(
  priceOrFormatted: number | string | null | undefined,
  priceUnit?: string | null,
  baseFormatter?: (val: number) => string
): string {
  let baseText = '';
  let isFree = false;

  if (typeof priceOrFormatted === 'number') {
    if (!Number.isFinite(priceOrFormatted) || priceOrFormatted <= 0) {
      baseText = 'Gratis';
      isFree = true;
    } else if (baseFormatter) {
      baseText = baseFormatter(priceOrFormatted);
    } else {
      baseText = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
      }).format(priceOrFormatted);
    }
  } else {
    const rawStr = String(priceOrFormatted ?? '').trim();
    if (!rawStr || /^gratis$/i.test(rawStr)) {
      baseText = 'Gratis';
      isFree = true;
    } else if (/^rp/i.test(rawStr)) {
      const digits = parseInt(rawStr.replace(/\D/g, ''), 10);
      if (digits === 0) {
        baseText = 'Gratis';
        isFree = true;
      } else {
        baseText = rawStr;
      }
    } else {
      const num = parseFloat(rawStr);
      if (Number.isFinite(num)) {
        if (num <= 0) {
          baseText = 'Gratis';
          isFree = true;
        } else if (baseFormatter) {
          baseText = baseFormatter(num);
        } else {
          baseText = new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
          }).format(num);
        }
      } else {
        baseText = rawStr;
      }
    }
  }

  if (isFree) return 'Gratis';

  const unit = String(priceUnit ?? '').trim();
  if (!unit || !isMeaningfulSpecValue(unit)) return baseText;

  if (/^mulai\s+dari$/i.test(unit)) {
    return `Mulai dari ${baseText}`;
  }

  const perMatch = unit.match(/^per\s+(.+)$/i);
  if (perMatch) {
    const suffix = perMatch[1].trim().toLowerCase();
    return suffix ? `${baseText} / ${suffix}` : baseText;
  }

  return `${baseText} / ${unit.toLowerCase()}`;
}
