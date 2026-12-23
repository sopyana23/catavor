import { validateCompareAtPrice } from './productFocusAndPromo.ts';

/**
 * Shared Catalog Item Form Validation & Free-Price Formatting Helpers
 *
 * Single source of truth used across Mobile, Tablet, and Desktop item forms
 * so required (`*`) validation, "Item Gratis (Rp 0)" behavior, and Indonesian
 * inline error messages stay 100% consistent without native English popups.
 */

export interface CatalogPurchaseLinkInput {
  platform?: string | null;
  url?: string | null;
}

export interface CatalogItemValidationInput {
  productType?: string | null;
  name?: string | null;
  category?: string | null;
  price?: number | string | null;
  compareAtPrice?: number | string | null;
  isFreePrice?: boolean;
  minOrder?: number | string | null;
  conservationStatus?: string | null;
  photoCount: number;
  maxPhotos?: number;
  description?: string | null;
  habitat?: string | null;
  diet?: string | null;
  purchaseLinks?: CatalogPurchaseLinkInput[];
  attributes?: Record<string, any> | null;
}

export interface CatalogItemValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  firstField: string | null;
  firstMessage: string | null;
}

/**
 * Extracts readable plain text from RichTextarea content (HTML or Markdown)
 * so whitespace-only or empty tag markup like "<p><br></p>" fails required checks.
 */
export function stripRichTextToPlain(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats catalog item prices consistently for buyer & merchant views.
 * Returns "Gratis" when nominal price is 0, and formatted IDR otherwise.
 */
export function formatCatalogPrice(val?: number | string | null): string {
  if (val === 0 || val === '0') return 'Gratis';
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return 'Gratis';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(val);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 'Gratis';
    if (/^gratis$/i.test(trimmed)) return 'Gratis';
    if (trimmed.startsWith('Rp')) {
      const numeric = parseInt(trimmed.replace(/\D/g, ''), 10);
      return numeric === 0 ? 'Gratis' : trimmed;
    }
    const parsed = parseFloat(trimmed);
    if (!isNaN(parsed)) {
      if (parsed <= 0) return 'Gratis';
      return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
      }).format(parsed);
    }
    return trimmed;
  }
  return 'Gratis';
}

/**
 * Formats numeric price for the editable Rupiah input field.
 * Paid items with 0/empty value render empty string so the placeholder guides users
 * instead of silently pre-filling "0".
 */
export function formatCatalogPriceInput(
  val?: number | string | null,
  isFreePrice: boolean = false
): string {
  if (isFreePrice) return '';
  if (val === undefined || val === null || val === '') return '';
  const digits = typeof val === 'number'
    ? (Number.isFinite(val) ? Math.floor(val) : 0)
    : parseInt(String(val).replace(/\D/g, ''), 10);
  if (!Number.isFinite(digits) || digits <= 0) return '';
  return String(digits).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function isNonEmptyText(val: unknown): boolean {
  return typeof val === 'string' ? val.trim().length > 0 : String(val ?? '').trim().length > 0;
}

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates every required (`*`) field in the catalog item form across all 7 catalog types.
 * Returns field-keyed Indonesian error messages matching UI order so focus & scroll target
 * the first offending field cleanly without redundant duplicate banners.
 */
export function validateCatalogItemForm(input: CatalogItemValidationInput): CatalogItemValidationResult {
  const errors: Record<string, string> = {};
  const pType = String(input.productType || '').trim().toLowerCase();
  const attrs = input.attributes || {};
  const maxPhotos = input.maxPhotos ?? 10;

  const setErr = (key: string, msg: string) => {
    if (!errors[key]) errors[key] = msg;
  };

  if (!pType) {
    setErr('product_type', 'Tipe item katalog wajib dipilih.');
  }

  if (!isNonEmptyText(input.name)) {
    setErr('name', 'Nama item katalog wajib diisi.');
  }

  if (!input.isFreePrice) {
    const numericPrice = typeof input.price === 'number'
      ? input.price
      : parseInt(String(input.price ?? '').replace(/\D/g, ''), 10);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErr('price', 'Harga wajib diisi minimal Rp 1, atau aktifkan opsi Gratis.');
    }
  }

  const compareAtErr = validateCompareAtPrice(input.price, input.compareAtPrice, Boolean(input.isFreePrice));
  if (compareAtErr) {
    setErr('compare_at_price', compareAtErr);
  }

  if (pType !== 'service' && pType !== 'property' && pType !== 'automotive') {
    const minOrd = parseInt(String(input.minOrder ?? ''), 10);
    if (!Number.isFinite(minOrd) || minOrd < 1) {
      setErr('min_order', 'Minimal pesanan wajib diisi minimal 1.');
    }
  }

  if (!isNonEmptyText(input.category)) {
    setErr('category', 'Kategori item wajib dipilih atau diisi.');
  }

  if (!isNonEmptyText(input.conservationStatus)) {
    setErr('conservation_status', 'Status ketersediaan & pemesanan wajib dipilih.');
  }

  // Type-specific required (`*`) attribute checks matching UI labels across Mobile, Tablet, Desktop
  if (pType === 'physical') {
    if (!isNonEmptyText(attrs.condition)) {
      setErr('attr_condition', 'Kondisi barang wajib dipilih.');
    }
    const weightNum = Number(attrs.weight);
    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      setErr('attr_weight', 'Berat barang wajib diisi lebih dari 0 gram.');
    }
  } else if (pType === 'digital') {
    if (!isNonEmptyText(attrs.file_format)) {
      setErr('attr_file_format', 'Format file wajib diisi (misal: PDF, ZIP).');
    }
    if (!isNonEmptyText(attrs.file_size)) {
      setErr('attr_file_size', 'Ukuran file wajib diisi (misal: 15 MB).');
    }
    if (!isNonEmptyText(attrs.license_type)) {
      setErr('attr_license_type', 'Tipe lisensi wajib dipilih.');
    }
  } else if (pType === 'fauna') {
    if (!isNonEmptyText(input.habitat ?? attrs.habitat)) {
      setErr('habitat', 'Habitat asli wajib diisi.');
    }
    if (!isNonEmptyText(input.diet ?? attrs.diet)) {
      setErr('diet', 'Makanan atau diet wajib diisi.');
    }
  } else if (pType === 'service') {
    if (!isNonEmptyText(attrs.duration)) {
      setErr('attr_duration', 'Durasi layanan wajib diisi.');
    }
    if (!isNonEmptyText(attrs.service_location)) {
      setErr('attr_service_location', 'Metode layanan wajib dipilih.');
    }
    if (!isNonEmptyText(attrs.service_area)) {
      setErr('attr_service_area', 'Area jangkauan layanan wajib diisi.');
    }
  } else if (pType === 'property') {
    if (!isNonEmptyText(attrs.transaction_type)) {
      setErr('attr_transaction_type', 'Tipe transaksi properti wajib dipilih.');
    }
    if (!isNonEmptyText(attrs.certificate)) {
      setErr('attr_certificate', 'Status legalitas / sertifikat wajib dipilih.');
    }
    if (!isNonEmptyText(attrs.land_area)) {
      setErr('attr_land_area', 'Luas tanah wajib diisi.');
    }
    if (!isNonEmptyText(attrs.property_location)) {
      setErr('attr_property_location', 'Lokasi atau wilayah properti wajib diisi.');
    }
  } else if (pType === 'automotive') {
    // All automotive specification fields are optional; validate format only when provided.
    const rawYear = attrs.year;
    if (rawYear !== undefined && rawYear !== null && String(rawYear).trim() !== '') {
      const yearText = String(rawYear).trim();
      const maxYear = new Date().getFullYear() + 1;
      const yearNum = Number(yearText);
      if (!/^\d{4}$/.test(yearText) || !Number.isInteger(yearNum) || yearNum < 1900 || yearNum > maxYear) {
        setErr('attr_year', `Tahun produksi harus 4 digit antara 1900 dan ${maxYear}.`);
      }
    }
    const rawMileage = attrs.mileage_km;
    if (rawMileage !== undefined && rawMileage !== null && String(rawMileage).trim() !== '') {
      const mText = String(rawMileage).trim();
      const digits = mText.replace(/[.\s]/g, '');
      const mileageNum = Number(digits);
      if (mText.startsWith('-') || !/^\d+$/.test(digits) || !Number.isFinite(mileageNum) || mileageNum < 0) {
        setErr('attr_mileage_km', 'Kilometer harus berupa angka 0 atau lebih.');
      }
    }
    const rawCc = attrs.engine_cc;
    if (rawCc !== undefined && rawCc !== null && String(rawCc).trim() !== '') {
      const cText = String(rawCc).trim();
      const digits = cText.replace(/[.\s]/g, '');
      const ccNum = Number(digits);
      if (cText.startsWith('-') || !/^\d+$/.test(digits) || !Number.isFinite(ccNum) || ccNum < 0) {
        setErr('attr_engine_cc', 'Kapasitas mesin (cc) harus berupa angka 0 atau lebih.');
      }
    }
  } else if (pType === 'food') {
    if (!isNonEmptyText(attrs.halal_status)) {
      setErr('attr_halal_status', 'Status sertifikasi halal wajib dipilih.');
    }
  } else if (pType === 'plant') {
    if (!isNonEmptyText(attrs.sunlight)) {
      setErr('attr_sunlight', 'Kebutuhan sinar matahari wajib dipilih.');
    }
    if (!isNonEmptyText(attrs.watering)) {
      setErr('attr_watering', 'Kebutuhan penyiraman wajib dipilih.');
    }
    if (!isNonEmptyText(attrs.planting_medium)) {
      setErr('attr_planting_medium', 'Media tanam wajib diisi.');
    }
    if (!isNonEmptyText(attrs.protection_status)) {
      setErr('attr_protection_status', 'Status legalitas bibit wajib dipilih.');
    }
    if (!isNonEmptyText(attrs.delivery_condition)) {
      setErr('attr_delivery_condition', 'Kondisi pengiriman tanaman wajib dipilih.');
    }
  }

  if (input.photoCount <= 0) {
    setErr('photos', 'Minimal wajib mengunggah 1 foto item sebagai sampul utama.');
  } else if (input.photoCount > maxPhotos) {
    setErr('photos', `Maksimal hanya dapat mengunggah ${maxPhotos} foto item.`);
  }

  if (pType !== 'automotive' && Array.isArray(input.purchaseLinks)) {
    input.purchaseLinks.forEach((link, idx) => {
      const plat = String(link?.platform ?? '').trim();
      const url = String(link?.url ?? '').trim();
      if (!plat) {
        setErr(`purchase_link_platform_${idx}`, 'Nama platform / toko wajib diisi.');
      }
      if (!url) {
        setErr(`purchase_link_url_${idx}`, 'URL tautan pembelian wajib diisi.');
      } else if (!isValidHttpUrl(url)) {
        setErr(`purchase_link_url_${idx}`, 'URL harus diawali http:// atau https:// yang valid.');
      }
    });
  }

  if (!stripRichTextToPlain(input.description)) {
    setErr('description', 'Deskripsi lengkap item wajib diisi.');
  }

  const keys = Object.keys(errors);
  const firstField = keys.length > 0 ? keys[0] : null;
  const firstMessage = firstField ? errors[firstField] : null;

  return {
    valid: keys.length === 0,
    errors,
    firstField,
    firstMessage
  };
}

/**
 * Smoothly scrolls the first invalid form field into view and focuses its primary input control.
 */
export function focusCatalogFieldError(
  fieldKey: string | null | undefined,
  root: ParentNode | null = typeof document !== 'undefined' ? document : null
): void {
  if (!fieldKey || !root) return;
  try {
    const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(fieldKey)
      : fieldKey.replace(/"/g, '\\"');
    const container = root.querySelector(`[data-field-key="${escaped}"]`) as HTMLElement | null;
    if (!container) return;
    container.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const focusable = container.querySelector(
      'input:not([type="hidden"]):not([disabled]):not([readonly]), textarea:not([disabled]), button:not([disabled]), [contenteditable="true"]'
    ) as HTMLElement | null;
    if (focusable) {
      setTimeout(() => {
        try {
          focusable.focus({ preventScroll: true });
        } catch {}
      }, 180);
    }
  } catch {}
}
