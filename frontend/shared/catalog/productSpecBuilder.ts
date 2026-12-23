/**
 * Unified Public Product Specification Builder (Single Source of Truth)
 *
 * Powers DesktopProductDetailView, MobileProductDetailView, TabletProductDetailView,
 * and TabletStoreCatalog so buyers always see 100% consistent, clean, unambiguous
 * specifications with zero missing attributes and zero duplicate units.
 */

import {
  formatEngineCcDisplay,
  formatFileSizeDisplay,
  formatMileageDisplay,
  formatPhysicalDimensionsDisplay,
  formatPhysicalWeightDisplay,
  formatPropertyAreaDisplay,
  formatPropertyCountDisplay,
  formatPropertyElectricityDisplay,
  formatStorageTempDisplay,
  formatYearDisplay,
  hydrateLegacyFaunaMeasurements,
  hydrateLegacyPlantSize,
  isMeaningfulSpecValue,
} from './measurementHelpers.ts';
import { getServiceLocationDisplayLabel } from './serviceOptions.ts';

export interface ProductSpecHighlight {
  key: string;
  label: string;
  value: string;
  accent?: boolean;
}

export interface ProductSpecRow {
  key: string;
  label: string;
  value: string;
  highlight?: boolean;
}

export interface BuiltProductSpecifications {
  sectionTitle: string;
  highlights: ProductSpecHighlight[];
  rows: ProductSpecRow[];
}

export function getCanonicalItemUnit(item: any): string {
  const pType = String(item?.product_type || '').toLowerCase();
  switch (pType) {
    case 'food':
      return 'Porsi / Pack';
    case 'service':
      return 'Sesi';
    case 'digital':
      return 'Lisensi';
    case 'property':
      return 'Unit';
    case 'automotive':
      return 'Unit';
    case 'fauna':
      return 'Ekor';
    case 'plant':
      return 'Pot / Bibit';
    default:
      return 'Pcs';
  }
}

function pushRow(rows: ProductSpecRow[], key: string, label: string, value: unknown, highlight = false): void {
  if (!isMeaningfulSpecValue(value)) return;
  const text = String(value).trim();
  if (!text) return;
  rows.push({ key, label, value: text, highlight });
}

function pushHighlight(
  highlights: ProductSpecHighlight[],
  key: string,
  label: string,
  value: unknown,
  accent = false
): void {
  if (highlights.length >= 4) return;
  if (!isMeaningfulSpecValue(value)) return;
  const text = String(value).trim();
  if (!text) return;
  highlights.push({ key, label, value: text, accent });
}

export function buildProductSpecifications(item: any): BuiltProductSpecifications {
  if (!item) {
    return { sectionTitle: 'Spesifikasi Produk', highlights: [], rows: [] };
  }

  const pType = String(item.product_type || 'physical').toLowerCase();
  const attrs = (item.attributes && typeof item.attributes === 'object') ? item.attributes : {};
  const detailed = (item.detailed_info && typeof item.detailed_info === 'object') ? item.detailed_info : {};
  const unit = getCanonicalItemUnit(item);

  const minOrderRaw = item.min_order ?? attrs.min_order ?? 1;
  const minOrderVal = Number.isFinite(Number(minOrderRaw)) && Number(minOrderRaw) > 0 ? Number(minOrderRaw) : 1;
  const maxOrderRaw = item.max_order ?? attrs.max_order;
  const maxOrderVal = (maxOrderRaw !== null && maxOrderRaw !== undefined && maxOrderRaw !== '' && Number(maxOrderRaw) > 0)
    ? Number(maxOrderRaw)
    : null;

  const statusText = String(item.conservation_status || attrs.conservation_status || 'Tersedia').trim();
  const highlights: ProductSpecHighlight[] = [];
  const rows: ProductSpecRow[] = [];

  if (pType === 'fauna') {
    const fm = hydrateLegacyFaunaMeasurements(item);
    const habitat = String(attrs.habitat || item.habitat || detailed.habitat || '').trim();
    const diet = String(attrs.diet || item.diet || detailed.diet || '').trim();
    const cleanHabitat = habitat.toLowerCase() === 'general' ? '' : habitat;

    // Highlight cards: most important physical & biological facts for buyers (concise labels to prevent truncation)
    pushHighlight(highlights, 'length', 'Panjang', fm.length, true);
    pushHighlight(highlights, 'weight', 'Berat', fm.weight, false);
    if (!fm.length && !fm.weight && fm.legacyCombinedNote) {
      pushHighlight(highlights, 'legacy_size', 'Ukuran', fm.legacyCombinedNote, true);
    }
    pushHighlight(highlights, 'age', 'Usia', fm.age, false);
    pushHighlight(highlights, 'habitat', 'Habitat', cleanHabitat, false);
    if (highlights.length < 4) {
      pushHighlight(highlights, 'diet', 'Diet', diet, false);
    }

    pushRow(rows, 'category', 'Kategori Hewan', item.class);
    pushRow(rows, 'scientific_name', 'Nama Ilmiah (Latin)', item.scientific_name);
    pushRow(rows, 'status', 'Status Ketersediaan', statusText);
    pushRow(rows, 'habitat', 'Habitat Asli', cleanHabitat, true);
    pushRow(rows, 'diet', 'Makanan / Diet', diet);
    pushRow(rows, 'length', 'Panjang / Ukuran', fm.length, true);
    pushRow(rows, 'weight', 'Berat', fm.weight);
    if (!fm.length && !fm.weight && fm.legacyCombinedNote) {
      pushRow(rows, 'legacy_size', 'Ukuran / Berat', fm.legacyCombinedNote);
    }
    pushRow(rows, 'width', 'Lebar', fm.width);
    pushRow(rows, 'height', 'Tinggi', fm.height);
    pushRow(rows, 'age', 'Usia Saat Ini', fm.age);
    pushRow(rows, 'lifespan', 'Estimasi Masa Hidup', fm.lifespan);
    pushRow(rows, 'native_region', 'Asal Wilayah', fm.native_region);
    pushRow(rows, 'min_order', 'Minimal Pembelian', `${minOrderVal} ${unit}`);
    if (maxOrderVal) pushRow(rows, 'max_order', 'Maksimal per Kiriman', `${maxOrderVal} ${unit}`);

    return { sectionTitle: 'Spesifikasi Hewan', highlights, rows };
  }

  if (pType === 'property') {
    const txType = String(attrs.transaction_type || 'Dijual').trim();
    const cert = String(attrs.certificate || '').trim();
    const landArea = formatPropertyAreaDisplay(attrs.land_area, true);
    const buildingArea = formatPropertyAreaDisplay(attrs.building_area, true);
    const bedrooms = formatPropertyCountDisplay(attrs.bedrooms, 'Kamar');
    const bathrooms = formatPropertyCountDisplay(attrs.bathrooms, 'Kamar');
    const floors = formatPropertyCountDisplay(attrs.floors, 'Lantai');
    const carport = formatPropertyCountDisplay(attrs.carport, 'Mobil');
    const electricity = formatPropertyElectricityDisplay(attrs.electricity);
    const waterSource = String(attrs.water_source || '').trim();
    const furnishing = String(attrs.furnishing || '').trim();
    const facing = String(attrs.facing || '').trim();
    const location = String(attrs.property_location || (item.habitat && item.habitat !== 'General' ? item.habitat : '')).trim();

    pushHighlight(highlights, 'land_area', 'Luas Tanah', landArea, true);
    pushHighlight(highlights, 'building_area', 'Luas Bangunan', buildingArea, false);
    if (bedrooms || bathrooms) {
      const ktNum = String(attrs.bedrooms ?? '').replace(/\D/g, '');
      const kmNum = String(attrs.bathrooms ?? '').replace(/\D/g, '');
      const ktKmParts: string[] = [];
      if (ktNum && Number(ktNum) > 0) ktKmParts.push(`${ktNum} KT`);
      if (kmNum && Number(kmNum) > 0) ktKmParts.push(`${kmNum} KM`);
      if (ktKmParts.length > 0) {
        pushHighlight(highlights, 'rooms', 'Kamar', ktKmParts.join(' / '), false);
      }
    }
    pushHighlight(highlights, 'certificate', 'Sertifikat', cert.split(' (')[0], false);
    if (highlights.length < 4) {
      pushHighlight(highlights, 'electricity', 'Listrik', electricity, false);
    }

    pushRow(rows, 'tx', 'Tipe Transaksi', txType, true);
    pushRow(rows, 'type', 'Jenis Properti', item.class || attrs.property_type);
    pushRow(rows, 'status', 'Status Ketersediaan', statusText);
    pushRow(rows, 'certificate', 'Legalitas / Sertifikat', cert);
    pushRow(rows, 'land_area', 'Luas Tanah (LT)', landArea);
    pushRow(rows, 'building_area', 'Luas Bangunan (LB)', buildingArea);
    pushRow(rows, 'bedrooms', 'Kamar Tidur (KT)', bedrooms);
    pushRow(rows, 'bathrooms', 'Kamar Mandi (KM)', bathrooms);
    pushRow(rows, 'floors', 'Jumlah Lantai', floors);
    pushRow(rows, 'carport', 'Kapasitas Carport', carport);
    pushRow(rows, 'electricity', 'Daya Listrik', electricity);
    pushRow(rows, 'water_source', 'Sumber Air', waterSource);
    pushRow(rows, 'furnishing', 'Kondisi Perabotan', furnishing);
    pushRow(rows, 'facing', 'Arah Hadap', facing);
    pushRow(rows, 'location', 'Lokasi / Wilayah', location);

    return { sectionTitle: 'Spesifikasi Properti', highlights, rows };
  }

  if (pType === 'automotive') {
    const vehicleType = String(attrs.vehicle_type || '').trim();
    const txType = String(attrs.transaction_type || '').trim();
    const condition = String(attrs.vehicle_condition || '').trim();
    const brand = String(attrs.brand || '').trim();
    const modelName = String(attrs.model_name || '').trim();
    const variantTrim = String(attrs.variant_trim || '').trim();
    const yearDisplay = formatYearDisplay(attrs.year);
    const color = String(attrs.color || '').trim();
    const mileageDisplay = formatMileageDisplay(attrs.mileage_km);
    const transmission = String(attrs.transmission || '').trim();
    const fuelType = String(attrs.fuel_type || '').trim();
    const engineCcDisplay = formatEngineCcDisplay(attrs.engine_cc);
    const batteryKwh = String(attrs.battery_kwh || '').trim();
    const stnkStatus = String(attrs.stnk_status || '').trim();
    const taxExpiry = String(attrs.tax_expiry || '').trim();
    const bpkbStatus = String(attrs.bpkb_status || '').trim();
    const plateCode = String(attrs.plate_code || '').trim();
    const ownershipHistory = String(attrs.ownership_history || '').trim();
    const vehicleLocation = String(attrs.vehicle_location || '').trim();
    const warrantyInfo = String(attrs.warranty_info || detailed.warranty_info || '').trim();
    const creditInfo = String(attrs.credit_info || '').trim();
    const facilities = String(attrs.facilities || '').trim();
    const priceUnit = String(attrs.price_unit || '').trim();
    const rentalScheme = String(attrs.rental_scheme || '').trim();

    // Only meaningful values are pushed; empty optional fields stay completely hidden.
    pushHighlight(highlights, 'year', 'Tahun', yearDisplay, true);
    if (txType.toLowerCase().includes('sewa') && rentalScheme) {
      pushHighlight(highlights, 'rental_scheme', 'Skema Sewa', rentalScheme.split(' (')[0], false);
    }
    pushHighlight(highlights, 'mileage_km', 'Kilometer', mileageDisplay, false);
    pushHighlight(highlights, 'transmission', 'Transmisi', transmission.split(' (')[0], false);
    if (fuelType) {
      pushHighlight(highlights, 'fuel_type', 'Bahan Bakar', fuelType.split(' (')[0], false);
    } else if (batteryKwh) {
      pushHighlight(highlights, 'battery_kwh', 'Baterai', batteryKwh, false);
    }
    if (highlights.length < 4) {
      pushHighlight(highlights, 'vehicle_condition', 'Kondisi', condition.split(' (')[0], false);
    }

    pushRow(rows, 'vehicle_type', 'Jenis Kendaraan / Unit', vehicleType, true);
    pushRow(rows, 'transaction_type', 'Tipe Transaksi', txType);
    pushRow(rows, 'rental_scheme', 'Skema Sewa', rentalScheme);
    pushRow(rows, 'price_unit', 'Satuan Harga', priceUnit);
    pushRow(rows, 'vehicle_condition', 'Kondisi Unit', condition);
    pushRow(rows, 'brand', 'Merek / Brand', brand);
    pushRow(rows, 'model_name', 'Model / Seri', modelName);
    pushRow(rows, 'variant_trim', 'Varian / Trim', variantTrim);
    pushRow(rows, 'year', 'Tahun Produksi', yearDisplay);
    pushRow(rows, 'color', 'Warna', color);
    pushRow(rows, 'mileage_km', 'Kilometer / Odometer', mileageDisplay);
    pushRow(rows, 'transmission', 'Transmisi', transmission);
    pushRow(rows, 'fuel_type', 'Bahan Bakar / Penggerak', fuelType);
    pushRow(rows, 'engine_cc', 'Kapasitas Mesin', engineCcDisplay);
    pushRow(rows, 'battery_kwh', 'Kapasitas Baterai', batteryKwh);
    pushRow(rows, 'stnk_status', 'Status STNK', stnkStatus);
    pushRow(rows, 'tax_expiry', 'Masa Pajak', taxExpiry);
    pushRow(rows, 'bpkb_status', 'Status BPKB', bpkbStatus);
    pushRow(rows, 'plate_code', 'Wilayah Plat', plateCode);
    pushRow(rows, 'ownership_history', 'Riwayat Pemakaian', ownershipHistory);
    pushRow(rows, 'vehicle_location', 'Lokasi Unit / Showroom', vehicleLocation);
    pushRow(rows, 'warranty_info', 'Garansi', warrantyInfo);
    pushRow(rows, 'credit_info', 'Info Kredit / DP', creditInfo);
    pushRow(rows, 'facilities', 'Kelengkapan / Fitur', facilities);

    return { sectionTitle: 'Spesifikasi Otomotif', highlights, rows };
  }

  if (pType === 'plant') {
    const pm = hydrateLegacyPlantSize(attrs);
    const sunlight = String(attrs.sunlight || attrs.light_requirement || '').trim();
    const watering = String(attrs.watering || attrs.watering_frequency || '').trim();
    const medium = String(attrs.planting_medium || attrs.growing_media || '').trim();
    const legality = String(attrs.protection_status || attrs.plant_legality || '').trim();
    const deliveryCond = String(attrs.delivery_condition || attrs.ship_condition || '').trim();

    pushHighlight(highlights, 'sunlight', 'Cahaya', sunlight.split(' (')[0], true);
    pushHighlight(highlights, 'watering', 'Penyiraman', watering.split(' (')[0], false);
    pushHighlight(highlights, 'plant_height', 'Tinggi', pm.plant_height || pm.legacyPlantSize, false);
    pushHighlight(highlights, 'pot_size', 'Ukuran Pot', pm.pot_size, false);

    pushRow(rows, 'category', 'Kategori Tanaman', item.class);
    pushRow(rows, 'scientific_name', 'Nama Ilmiah / Botani', item.scientific_name);
    pushRow(rows, 'status', 'Status Ketersediaan', statusText);
    pushRow(rows, 'sunlight', 'Kebutuhan Sinar Matahari', sunlight, true);
    pushRow(rows, 'watering', 'Kebutuhan Penyiraman', watering);
    pushRow(rows, 'planting_medium', 'Media Tanam', medium);
    if (pm.plant_height) {
      pushRow(rows, 'plant_height', 'Tinggi Tanaman', pm.plant_height);
    } else if (pm.legacyPlantSize) {
      pushRow(rows, 'plant_size', 'Ukuran / Tinggi', pm.legacyPlantSize);
    }
    pushRow(rows, 'pot_size', 'Ukuran Pot / Polybag', pm.pot_size);
    pushRow(rows, 'legality', 'Status Legalitas', legality);
    pushRow(rows, 'delivery_condition', 'Kondisi Pengiriman', deliveryCond);
    pushRow(rows, 'min_order', 'Minimal Pembelian', `${minOrderVal} ${unit}`);
    if (maxOrderVal) pushRow(rows, 'max_order', 'Maksimal Pembelian', `${maxOrderVal} ${unit}`);

    return { sectionTitle: 'Spesifikasi Tanaman', highlights, rows };
  }

  if (pType === 'food') {
    const halal = String(attrs.halal_status || '').trim();
    const variant = String(attrs.variant || '').trim();
    const portion = String(attrs.portion_size || '').trim();
    const prepTime = String(attrs.prep_time || '').trim();
    const storageTemp = formatStorageTempDisplay(attrs.storage_temp);
    const expiredInfo = String(attrs.expired_info || attrs.shelf_life || '').trim();

    pushHighlight(highlights, 'halal', 'Status Halal', halal.includes('BPJPH') ? 'Halal Resmi (BPJPH/MUI)' : halal.split(' (')[0], true);
    pushHighlight(highlights, 'portion', 'Porsi / Isi', portion, false);
    pushHighlight(highlights, 'storage', 'Penyimpanan', storageTemp.split(' (')[0], false);
    pushHighlight(highlights, 'expired', 'Masa Simpan', expiredInfo, false);

    pushRow(rows, 'status', 'Status Ketersediaan', statusText);
    pushRow(rows, 'halal', 'Sertifikasi / Status Halal', halal, true);
    pushRow(rows, 'category', 'Kategori Menu', item.class);
    pushRow(rows, 'variant', 'Pilihan Varian / Rasa', variant);
    pushRow(rows, 'portion', 'Porsi / Takaran Saji', portion);
    pushRow(rows, 'prep_time', 'Estimasi Penyajian / PO', prepTime);
    pushRow(rows, 'storage', 'Suhu Penyimpanan', storageTemp);
    pushRow(rows, 'expired', 'Masa Simpan / Kadaluwarsa', expiredInfo);
    pushRow(rows, 'min_order', 'Minimal Pesanan', `${minOrderVal} ${unit}`);
    if (maxOrderVal) pushRow(rows, 'max_order', 'Maksimal Pesanan', `${maxOrderVal} ${unit}`);

    return { sectionTitle: 'Spesifikasi Kuliner', highlights, rows };
  }

  if (pType === 'service') {
    const duration = String(attrs.duration || '').trim();
    const location = getServiceLocationDisplayLabel(attrs.service_location);
    const area = String(attrs.service_area || attrs.service_coverage || '').trim();
    const priceUnit = String(attrs.price_unit || '').trim();
    const serviceHours = String(attrs.service_hours || '').trim();
    const responseTime = String(attrs.response_time || '').trim();
    const serviceNotes = String(attrs.service_notes || '').trim();
    const warrantyInfo = String(attrs.warranty_info || detailed.warranty_info || '').trim();

    pushHighlight(highlights, 'location', 'Metode', location ? location.split(' (')[0] : '', true);
    pushHighlight(highlights, 'area', 'Jangkauan', area, false);
    pushHighlight(highlights, 'service_hours', 'Jam Layanan', serviceHours, false);
    if (duration) {
      pushHighlight(highlights, 'duration', 'Estimasi Durasi', duration, false);
    } else {
      pushHighlight(highlights, 'response_time', 'Estimasi Respon', responseTime, false);
    }

    pushRow(rows, 'category', 'Kategori Bidang Jasa', item.class);
    pushRow(rows, 'status', 'Status Ketersediaan', statusText);
    pushRow(rows, 'location', 'Metode Layanan', location, true);
    pushRow(rows, 'area', 'Area Jangkauan', area);
    pushRow(rows, 'duration', 'Estimasi Durasi / Waktu Layanan', duration);
    pushRow(rows, 'service_hours', 'Jam Layanan / Ketersediaan', serviceHours);
    pushRow(rows, 'response_time', 'Estimasi Respon / Tiba', responseTime);
    pushRow(rows, 'price_unit', 'Satuan Tarif', priceUnit);
    pushRow(rows, 'service_notes', 'Ketentuan Singkat', serviceNotes);
    pushRow(rows, 'warranty_info', 'Garansi / Jaminan Layanan', warrantyInfo);
    if (maxOrderVal) pushRow(rows, 'max_order', 'Maksimal Pemesanan', `${maxOrderVal} ${unit}`);

    return { sectionTitle: 'Spesifikasi Layanan', highlights, rows };
  }

  if (pType === 'digital') {
    const fileFormat = String(attrs.file_format || '').trim();
    const fileSize = formatFileSizeDisplay(attrs.file_size);
    const license = String(attrs.license_type || '').trim();

    pushHighlight(highlights, 'format', 'Format', fileFormat, true);
    pushHighlight(highlights, 'size', 'Ukuran File', fileSize, false);
    pushHighlight(highlights, 'license', 'Lisensi', license, false);

    pushRow(rows, 'category', 'Kategori Item Digital', item.class);
    pushRow(rows, 'status', 'Status Ketersediaan', statusText);
    pushRow(rows, 'format', 'Format Berkas', fileFormat, true);
    pushRow(rows, 'size', 'Ukuran File', fileSize);
    pushRow(rows, 'license', 'Tipe Lisensi', license);
    pushRow(rows, 'min_order', 'Minimal Pembelian', `${minOrderVal} ${unit}`);
    if (maxOrderVal) pushRow(rows, 'max_order', 'Maksimal Pembelian', `${maxOrderVal} ${unit}`);

    return { sectionTitle: 'Spesifikasi Produk Digital', highlights, rows };
  }

  // Default: physical
  const condition = String(attrs.condition || '').trim();
  const weightDisplay = formatPhysicalWeightDisplay(attrs.weight, false);
  const dimensionsDisplay = formatPhysicalDimensionsDisplay(attrs.length_cm, attrs.width_cm, attrs.height_cm);
  const material = String(attrs.material || '').trim();
  const brand = String(attrs.brand || '').trim();
  const variant = String(attrs.variant || '').trim();

  pushHighlight(highlights, 'condition', 'Kondisi', condition, true);
  pushHighlight(highlights, 'weight', 'Berat', weightDisplay, false);
  pushHighlight(highlights, 'dimensions', 'Dimensi', dimensionsDisplay, false);
  pushHighlight(highlights, 'material', 'Material', material, false);
  if (highlights.length < 4) {
    pushHighlight(highlights, 'brand', 'Merek', brand, false);
  }

  pushRow(rows, 'status', 'Status Ketersediaan', statusText);
  pushRow(rows, 'condition', 'Kondisi Barang', condition);
  pushRow(rows, 'weight', 'Berat Produk', weightDisplay);
  pushRow(rows, 'dimensions', 'Dimensi (P \u00D7 L \u00D7 T)', dimensionsDisplay);
  pushRow(rows, 'material', 'Bahan / Material', material);
  pushRow(rows, 'brand', 'Merek / Brand', brand);
  pushRow(rows, 'variant', 'Varian / Pilihan', variant);
  pushRow(rows, 'min_order', 'Minimal Pembelian', `${minOrderVal} ${unit}`);
  if (maxOrderVal) pushRow(rows, 'max_order', 'Maksimal Pembelian', `${maxOrderVal} ${unit}`);

  return { sectionTitle: 'Spesifikasi Produk Fisik', highlights, rows };
}
