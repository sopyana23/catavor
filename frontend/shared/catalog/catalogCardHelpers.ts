export interface CatalogCardItemLike {
  id: number;
  name?: string;
  class?: string;
  product_type?: string;
  scientific_name?: string;
  habitat?: string;
  diet?: string;
  price?: number;
  image_url?: string;
  conservation_status?: string;
  is_active?: boolean;
  stock?: number;
  attributes?: Record<string, any>;
  detailed_info?: Record<string, any>;
}

/**
 * Formats the single-line domain specification subtitle for catalog cards
 * across all 7 Catavor product types (physical, food, digital, service, plant, fauna, property).
 */
export function formatCatalogCardSpecLine(item: CatalogCardItemLike | null | undefined): string {
  if (!item) return '';
  const attrs = item.attributes || {};
  const detailed = item.detailed_info || {};
  const type = (item.product_type || '').toLowerCase();

  if (type === 'digital') {
    const format = attrs.file_format ? `${attrs.file_format} \u2022 ` : '';
    const size = attrs.file_size || 'Digital File';
    const license = attrs.license_type ? ` \u2022 ${attrs.license_type}` : '';
    return `${format}${size}${license}`.trim();
  }

  if (type === 'physical') {
    const brand = attrs.brand ? `${attrs.brand} \u2022 ` : '';
    const weightOrMat = attrs.weight ? `${attrs.weight}g` : (attrs.material || 'Produk Fisik');
    return `${brand}${weightOrMat}`.trim();
  }

  if (type === 'service') {
    const duration = attrs.duration || '1 Sesi';
    const location = attrs.service_location ? ` \u2022 ${attrs.service_location}` : '';
    return `Durasi: ${duration}${location}`.trim();
  }

  if (type === 'food') {
    const exp = attrs.expired_info || '7 Hari';
    const temp = attrs.storage_temp ? ` \u2022 ${attrs.storage_temp}` : '';
    return `Exp: ${exp}${temp}`.trim();
  }

  if (type === 'property') {
    const tx = attrs.transaction_type || 'Dijual';
    const cert = attrs.certificate || 'SHM';
    const lt = attrs.land_area ? ` \u2022 LT ${attrs.land_area}m\u00B2` : '';
    const lb = attrs.building_area ? ` \u2022 LB ${attrs.building_area}m\u00B2` : '';
    return `${tx} \u2022 ${cert}${lt}${lb}`.trim();
  }

  if (type === 'plant') {
    const sun = attrs.sunlight ? `${attrs.sunlight} \u2022 ` : '';
    const water = attrs.watering ? `${attrs.watering} \u2022 ` : '';
    const tail = item.scientific_name && item.scientific_name !== 'N/A' ? item.scientific_name : (item.class || '');
    return `${sun}${water}${tail}`.replace(/\s*\u2022\s*$/, '').trim();
  }

  // Fauna / legacy fallback
  const parts: string[] = [];
  if (item.habitat) parts.push(item.habitat);
  else if (item.diet || attrs.diet) parts.push(String(item.diet || attrs.diet));
  if (detailed.native_region) parts.push(String(detailed.native_region));
  if (item.scientific_name && item.scientific_name !== 'N/A') {
    parts.push(item.scientific_name);
  } else if (item.class) {
    parts.push(item.class);
  }
  return parts.filter(Boolean).join(' \u2022 ');
}

/**
 * Returns the calibrated translucent badge background color for non-default
 * operational statuses, or null when status is empty or 'Tersedia'.
 */
export function getCatalogStatusBadgeBg(status?: string | null): string | null {
  const normalized = (status || '').trim();
  if (!normalized || normalized === 'Tersedia') {
    return null;
  }
  if (normalized === 'Habis Terjual') return 'rgba(239, 68, 68, 0.92)';
  if (normalized === 'Pre-Order') return 'rgba(217, 119, 6, 0.92)';
  if (normalized === 'Buka Jadwal') return 'rgba(124, 58, 237, 0.92)';
  return 'rgba(59, 130, 246, 0.92)';
}
