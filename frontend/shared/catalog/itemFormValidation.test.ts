import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatCatalogPrice,
  formatCatalogPriceInput,
  stripRichTextToPlain,
  validateCatalogItemForm
} from './itemFormValidation.ts';

test('stripRichTextToPlain ignores empty HTML tags and entities', () => {
  assert.equal(stripRichTextToPlain('<p><br></p>&nbsp;   '), '');
  assert.equal(stripRichTextToPlain('<p>  Kondisi <strong>mulus</strong> siap pakai </p>'), 'Kondisi mulus siap pakai');
});

test('formatCatalogPrice returns Gratis for 0 and IDR currency for positive amounts', () => {
  assert.equal(formatCatalogPrice(0), 'Gratis');
  assert.equal(formatCatalogPrice('0'), 'Gratis');
  assert.equal(formatCatalogPrice(null), 'Gratis');
  assert.match(formatCatalogPrice(150000), /^Rp\s*150\.000$/);
  assert.equal(formatCatalogPrice('Rp 0'), 'Gratis');
});

test('formatCatalogPriceInput hides confusing 0 when paid mode is active', () => {
  assert.equal(formatCatalogPriceInput(0, false), '');
  assert.equal(formatCatalogPriceInput(0, true), '');
  assert.equal(formatCatalogPriceInput(75000, false), '75.000');
  assert.equal(formatCatalogPriceInput(75000, true), '');
});

test('validateCatalogItemForm rejects paid item with price 0 and allows explicit isFreePrice', () => {
  const missingPrice = validateCatalogItemForm({
    productType: 'digital',
    name: 'Ebook Panduan Bisnis',
    category: 'E-Book & Publikasi',
    price: 0,
    isFreePrice: false,
    minOrder: 1,
    conservationStatus: 'Tersedia',
    photoCount: 1,
    description: '<p>Panduan lengkap PDF</p>',
    attributes: {
      file_format: 'PDF',
      file_size: '12 MB',
      license_type: 'Lisensi Personal'
    }
  });
  assert.equal(missingPrice.valid, false);
  assert.ok(missingPrice.errors.price);
  assert.match(missingPrice.errors.price, /Gratis/i);

  const explicitFree = validateCatalogItemForm({
    productType: 'digital',
    name: 'Ebook Panduan Bisnis',
    category: 'E-Book & Publikasi',
    price: 0,
    isFreePrice: true,
    minOrder: 1,
    conservationStatus: 'Tersedia',
    photoCount: 1,
    description: '<p>Panduan lengkap PDF</p>',
    attributes: {
      file_format: 'PDF',
      file_size: '12 MB',
      license_type: 'Lisensi Personal'
    }
  });
  assert.equal(explicitFree.valid, true);
  assert.deepEqual(explicitFree.errors, {});
});

test('validateCatalogItemForm catches empty food RichTextarea description marked with star and all type required attrs', () => {
  const emptyFood = validateCatalogItemForm({
    productType: 'food',
    name: '',
    category: '',
    price: 35000,
    isFreePrice: false,
    minOrder: 0,
    conservationStatus: '',
    photoCount: 0,
    description: '<p><br></p>',
    attributes: { halal_status: '' }
  });
  assert.equal(emptyFood.valid, false);
  assert.ok(emptyFood.errors.name);
  assert.ok(emptyFood.errors.min_order);
  assert.ok(emptyFood.errors.category);
  assert.ok(emptyFood.errors.conservation_status);
  assert.ok(emptyFood.errors.attr_halal_status);
  assert.ok(emptyFood.errors.photos);
  assert.ok(emptyFood.errors.description);
  assert.equal(emptyFood.firstField, 'name');
});

test('validateCatalogItemForm validates property, service, plant, fauna, physical required attributes and purchaseLinks', () => {
  const invalidPhysical = validateCatalogItemForm({
    productType: 'physical',
    name: 'Tas Kulit',
    category: 'Aksesoris & Gadget',
    price: 200000,
    isFreePrice: false,
    minOrder: 1,
    conservationStatus: 'Tersedia',
    photoCount: 1,
    description: 'Tas asli kulit sapi',
    purchaseLinks: [{ platform: '', url: 'not-a-url' }],
    attributes: { condition: 'Baru', weight: 0 }
  });
  assert.equal(invalidPhysical.valid, false);
  assert.ok(invalidPhysical.errors.attr_weight);
  assert.ok(invalidPhysical.errors.purchase_link_platform_0);
  assert.ok(invalidPhysical.errors.purchase_link_url_0);

  const validPlant = validateCatalogItemForm({
    productType: 'plant',
    name: 'Monstera Variegata',
    category: 'Tanaman Hias Daun',
    price: 250000,
    isFreePrice: false,
    minOrder: 1,
    conservationStatus: 'Ready Stock',
    photoCount: 2,
    description: '<p>Sehat berakar mapan</p>',
    attributes: {
      sunlight: 'Partial Sun (Teduh Terang)',
      watering: 'Sedang (2-3 Hari Sekali)',
      planting_medium: 'Sekam Bakar',
      protection_status: 'Hasil Budidaya Nursery',
      delivery_condition: 'Kirim Bersama Pot & Media Tanam'
    }
  });
  assert.equal(validPlant.valid, true);
});

test('validateCatalogItemForm treats automotive specs as optional while validating filled formats', () => {
  const minimalAuto = validateCatalogItemForm({
    productType: 'automotive',
    name: 'Yamaha NMAX Turbo 2025',
    category: 'Motor Baru',
    price: 38000000,
    isFreePrice: false,
    conservationStatus: 'Tersedia',
    photoCount: 1,
    description: 'Unit baru siap kirim.',
    attributes: {},
  });
  assert.equal(minimalAuto.valid, true);

  const badAuto = validateCatalogItemForm({
    productType: 'automotive',
    name: 'Mobil Uji',
    category: 'Mobil Bekas',
    price: 150000000,
    isFreePrice: false,
    conservationStatus: 'Tersedia',
    photoCount: 1,
    description: 'Deskripsi uji.',
    attributes: { year: '22', mileage_km: '-5', engine_cc: 'abc' },
  });
  assert.equal(badAuto.valid, false);
  assert.ok(badAuto.errors.attr_year);
  assert.ok(badAuto.errors.attr_mileage_km);
  assert.ok(badAuto.errors.attr_engine_cc);
});

test('validateCatalogItemForm treats global service fields as optional while keeping description required', () => {
  const minimalService = validateCatalogItemForm({
    productType: 'service',
    name: 'Towing & Derek Darurat 24 Jam',
    category: 'Transportasi, Towing & Logistik',
    price: 350000,
    isFreePrice: false,
    conservationStatus: 'Buka Jadwal',
    photoCount: 1,
    description: '<p>Siaga 24 jam seluruh Jabodetabek dan tol.</p>',
    attributes: {},
  });
  assert.equal(minimalService.valid, true);
  assert.deepEqual(minimalService.errors, {});

  const missingDesc = validateCatalogItemForm({
    productType: 'service',
    name: 'Jasa Konsultasi Awal',
    category: 'Konsultasi & Jasa Ahli',
    price: 150000,
    isFreePrice: false,
    conservationStatus: 'Tersedia',
    photoCount: 1,
    description: '<p><br></p>',
    attributes: { service_location: 'Online / Jarak Jauh' },
  });
  assert.equal(missingDesc.valid, false);
  assert.ok(missingDesc.errors.description);
});
