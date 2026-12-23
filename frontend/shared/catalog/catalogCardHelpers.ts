import {
  formatFileSizeDisplay,
  formatMileageDisplay,
  formatPhysicalWeightDisplay,
  formatPropertyAreaDisplay,
  formatStorageTempDisplay,
  formatYearDisplay,
  hydrateLegacyFaunaMeasurements,
  hydrateLegacyPlantSize,
} from './measurementHelpers.ts';
import { getServiceLocationCardLabel } from './serviceOptions.ts';

export interface CatalogCardItemLike {
  id: number;
  name?: string;
  class?: string;
  product_type?: string;
  scientific_name?: string;
  habitat?: string;
  diet?: string;
  price?: number;
  compare_at_price?: number | null;
  is_featured?: boolean;
  image_url?: string;
  primary_image_focus?: string;
  images?: Array<{ image_url?: string; focal_point?: string; is_primary?: boolean }>;
  conservation_status?: string;
  is_active?: boolean;
  stock?: number;
  attributes?: Record<string, any>;
  detailed_info?: Record<string, any>;
}

/**
 * Formats the single-line domain specification subtitle for catalog cards
 * across all 8 Catavor product types (physical, food, digital, service, plant, fauna, property, automotive).
 */
export function formatCatalogCardSpecLine(item: CatalogCardItemLike | null | undefined): string {
  if (!item) return '';
  const attrs = item.attributes || {};
  const type = (item.product_type || '').toLowerCase();

  if (type === 'digital') {
    const parts: string[] = [];
    if (attrs.file_format) parts.push(String(attrs.file_format).trim());
    const size = formatFileSizeDisplay(attrs.file_size);
    if (size) parts.push(size);
    if (attrs.license_type) parts.push(String(attrs.license_type).trim());
    return parts.length > 0 ? parts.join(' \u2022 ') : 'Produk Digital';
  }

  if (type === 'physical') {
    const parts: string[] = [];
    if (attrs.brand) parts.push(String(attrs.brand).trim());
    const weight = formatPhysicalWeightDisplay(attrs.weight, true);
    if (weight) parts.push(weight);
    else if (attrs.material) parts.push(String(attrs.material).trim());
    if (parts.length === 0 && attrs.condition) parts.push(String(attrs.condition).trim());
    return parts.length > 0 ? parts.join(' \u2022 ') : 'Produk Fisik';
  }

  if (type === 'service') {
    const parts: string[] = [];
    const hours = String(attrs.service_hours || '').trim();
    const area = String(attrs.service_area || attrs.service_coverage || '').trim();
    const loc = getServiceLocationCardLabel(attrs.service_location);
    const dur = String(attrs.duration || '').trim();
    const resp = String(attrs.response_time || '').trim();
    if (hours) parts.push(hours);
    if (area) parts.push(area);
    if (loc) parts.push(loc);
    if (parts.length < 3 && dur) parts.push(dur);
    if (parts.length < 3 && resp) parts.push(resp);
    return parts.filter(Boolean).slice(0, 3).join(' \u2022 ');
  }

  if (type === 'food') {
    const parts: string[] = [];
    if (attrs.portion_size) parts.push(String(attrs.portion_size).trim());
    const expired = String(attrs.expired_info || '').trim();
    if (expired) parts.push(`Simpan: ${expired}`);
    const temp = formatStorageTempDisplay(attrs.storage_temp);
    if (temp) parts.push(temp.split(' (')[0]);
    if (parts.length === 0 && attrs.halal_status) {
      parts.push(String(attrs.halal_status).split(' (')[0]);
    }
    return parts.join(' \u2022 ');
  }

  if (type === 'property') {
    const parts: string[] = [];
    parts.push(String(attrs.transaction_type || 'Dijual').trim());
    if (attrs.certificate) parts.push(String(attrs.certificate).split(' (')[0].trim());
    const lt = formatPropertyAreaDisplay(attrs.land_area, true);
    const lb = formatPropertyAreaDisplay(attrs.building_area, true);
    if (lt) parts.push(`LT ${lt}`);
    if (lb) parts.push(`LB ${lb}`);
    return parts.filter(Boolean).join(' \u2022 ');
  }

  if (type === 'automotive') {
    const parts: string[] = [];
    const yr = formatYearDisplay(attrs.year);
    const km = formatMileageDisplay(attrs.mileage_km);
    const trans = String(attrs.transmission || '').split(' (')[0].trim();
    const fuel = String(attrs.fuel_type || '').split(' (')[0].trim();
    const cond = String(attrs.vehicle_condition || '').split(' (')[0].trim();
    const tx = String(attrs.transaction_type || '').trim();
    const rentalScheme = String(attrs.rental_scheme || '').split(' (')[0].trim();
    const isRental = tx.toLowerCase().includes('sewa');
    if (yr) parts.push(yr);
    if (isRental && rentalScheme) parts.push(rentalScheme);
    if (km && !isRental) parts.push(km);
    if (trans) parts.push(trans);
    if (parts.length < 3 && km && isRental) parts.push(km);
    if (parts.length < 3 && fuel) parts.push(fuel);
    if (parts.length < 3 && rentalScheme && !parts.includes(rentalScheme)) parts.push(rentalScheme);
    if (parts.length < 3 && cond) parts.push(cond);
    if (parts.length < 3 && tx) parts.push(tx);
    return parts.filter(Boolean).slice(0, 3).join(' \u2022 ');
  }

  if (type === 'plant') {
    const pm = hydrateLegacyPlantSize(attrs);
    const parts: string[] = [];
    if (attrs.sunlight) parts.push(String(attrs.sunlight).split(' (')[0].trim());
    if (pm.plant_height) parts.push(pm.plant_height);
    else if (attrs.watering) parts.push(String(attrs.watering).split(' (')[0].trim());
    if (item.scientific_name && item.scientific_name !== 'N/A') {
      parts.push(item.scientific_name.trim());
    } else if (item.class) {
      parts.push(item.class.trim());
    }
    return parts.filter(Boolean).join(' \u2022 ');
  }

  // Fauna / Hewan
  const fm = hydrateLegacyFaunaMeasurements(item);
  const parts: string[] = [];
  if (fm.length) parts.push(fm.length);
  if (fm.weight) parts.push(fm.weight);
  const habitat = String(attrs.habitat || item.habitat || '').trim();
  if (habitat && habitat.toLowerCase() !== 'general') parts.push(habitat);
  else if (item.diet || attrs.diet) parts.push(String(item.diet || attrs.diet).trim());
  if (fm.native_region && parts.length < 3) parts.push(fm.native_region);
  if (parts.length < 3) {
    if (item.scientific_name && item.scientific_name !== 'N/A') {
      parts.push(item.scientific_name.trim());
    } else if (item.class) {
      parts.push(item.class.trim());
    }
  }
  return parts.filter(Boolean).join(' \u2022 ');
}

export type CatalogStatusBadgeTone = 'accent' | 'pending' | 'muted';

const UNAVAILABLE_STATUS_RE = /habis|sold|tidak tersedia|terjual|slot penuh|tutup sementara/i;
const HOLD_STATUS_RE = /pre-order|sedang disewa|disewakan|ter-booking|terbooking|musiman/i;
const DETAIL_MUTED_STATUS_RE = /habis|sold|tidak tersedia|terjual|disewakan|sedang disewa|slot penuh|tutup sementara|ter-booking|terbooking/i;

/**
 * Maps operational status strings to theme-harmonized semantic tones so
 * storefront card pills always follow the merchant's selected dynamic theme.
 * Returns null when status is empty or 'Tersedia'.
 */
export function getCatalogStatusBadgeTone(status?: string | null): CatalogStatusBadgeTone | null {
  const normalized = (status || '').trim();
  if (!normalized || normalized === 'Tersedia') {
    return null;
  }
  if (UNAVAILABLE_STATUS_RE.test(normalized)) return 'muted';
  if (HOLD_STATUS_RE.test(normalized)) return 'pending';
  return 'accent';
}

/**
 * Maps item status strings to detail-page tag tones ('muted' | 'accent').
 */
export function getCatalogDetailStatusTone(status?: string | null): 'muted' | 'accent' {
  const normalized = (status || '').trim();
  if (!normalized) return 'accent';
  return DETAIL_MUTED_STATUS_RE.test(normalized) ? 'muted' : 'accent';
}

/**
 * Returns a theme-aware CSS background expression for non-default operational
 * statuses, or null when status is empty or 'Tersedia'.
 */
export function getCatalogStatusBadgeBg(status?: string | null): string | null {
  const tone = getCatalogStatusBadgeTone(status);
  if (!tone) return null;
  if (tone === 'muted') return 'color-mix(in srgb, var(--text-primary, #0f172a) 88%, transparent)';
  if (tone === 'pending') return 'color-mix(in srgb, var(--primary-strong, var(--primary, #2563eb)) 70%, var(--text-primary, #0f172a) 30%)';
  return 'var(--primary-strong, var(--primary, #2563eb))';
}
