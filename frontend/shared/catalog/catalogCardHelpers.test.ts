import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCatalogCardSpecLine,
  getCatalogDetailStatusTone,
  getCatalogStatusBadgeBg,
  getCatalogStatusBadgeTone,
} from './catalogCardHelpers.ts';

describe('catalogCardHelpers', () => {
  it('formats 1-line specification summaries across all 8 catalog types cleanly', () => {
    assert.equal(
      formatCatalogCardSpecLine({
        id: 1,
        product_type: 'physical',
        attributes: { brand: 'Sony', weight: 250 },
      }),
      'Sony \u2022 250 gr'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 10,
        product_type: 'physical',
        attributes: { brand: 'IKEA', weight: 1500 },
      }),
      'IKEA \u2022 1,5 kg'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 2,
        product_type: 'digital',
        attributes: { file_format: 'PDF', file_size: '12 MB', license_type: 'Komersial' },
      }),
      'PDF \u2022 12 MB \u2022 Komersial'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 3,
        product_type: 'service',
        attributes: { duration: '2 Jam', service_location: 'Online' },
      }),
      'Online \u2022 2 Jam'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 31,
        product_type: 'service',
        attributes: {
          service_hours: 'Siaga 24 Jam',
          service_area: 'Jabodetabek & Tol',
          service_location: 'Panggilan ke Lokasi Klien (On-Site)',
        },
      }),
      'Siaga 24 Jam \u2022 Jabodetabek & Tol \u2022 Panggilan On-Site'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 32,
        product_type: 'service',
        attributes: {},
      }),
      ''
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 4,
        product_type: 'food',
        attributes: { expired_info: '3 Hari', storage_temp: 'Chiller (2Â°C - 8Â°C)' },
      }),
      'Simpan: 3 Hari \u2022 Dingin'
    );

    // Must NOT fabricate a fake "Exp: 7 Hari" when expired_info is omitted!
    assert.equal(
      formatCatalogCardSpecLine({
        id: 41,
        product_type: 'food',
        attributes: { portion_size: '1 Porsi', storage_temp: 'Hangat' },
      }),
      '1 Porsi \u2022 Hangat'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 5,
        product_type: 'property',
        attributes: { transaction_type: 'Disewakan', certificate: 'HGB (Hak Guna Bangunan)', land_area: '120 m2', building_area: '90' },
      }),
      'Disewakan \u2022 HGB \u2022 LT 120 m\u00B2 \u2022 LB 90 m\u00B2'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 6,
        product_type: 'plant',
        class: 'Monstera',
        scientific_name: 'Monstera deliciosa',
        attributes: { sunlight: 'Partial Sun (Teduh Terang)', plant_height: '30-40 cm' },
      }),
      'Partial Sun \u2022 30-40 cm \u2022 Monstera deliciosa'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 7,
        product_type: 'fauna',
        class: 'Ikan Hias',
        habitat: 'Air Tawar',
        scientific_name: 'Betta splendens',
        attributes: { length: '15 cm', weight: '250 gram' },
        detailed_info: { native_region: 'Asia Tenggara' },
      }),
      '15 cm \u2022 250 gram \u2022 Air Tawar'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 8,
        product_type: 'automotive',
        attributes: { year: 2022, mileage_km: 28500, transmission: 'CVT', fuel_type: 'Bensin' },
      }),
      '2022 \u2022 28.500 km \u2022 CVT'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 9,
        product_type: 'automotive',
        attributes: {},
      }),
      ''
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 91,
        product_type: 'automotive',
        attributes: {
          transaction_type: 'Sewa / Rental',
          year: 2023,
          rental_scheme: 'Dengan Supir',
          transmission: 'Otomatis (AT)',
        },
      }),
      '2023 \u2022 Dengan Supir \u2022 Otomatis'
    );
  });

  it('maps operational status badges to dynamic theme tokens and semantic tones without hardcoded palette overrides', () => {
    assert.equal(getCatalogStatusBadgeTone(''), null);
    assert.equal(getCatalogStatusBadgeTone('Tersedia'), null);
    assert.equal(getCatalogStatusBadgeTone('Ready Stock'), 'accent');
    assert.equal(getCatalogStatusBadgeTone('Buka Jadwal'), 'accent');
    assert.equal(getCatalogStatusBadgeTone('Stok Terbatas'), 'accent');
    assert.equal(getCatalogStatusBadgeTone('Pre-Order'), 'pending');
    assert.equal(getCatalogStatusBadgeTone('Sedang Disewa'), 'pending');
    assert.equal(getCatalogStatusBadgeTone('Disewakan'), 'pending');
    assert.equal(getCatalogStatusBadgeTone('Ter-Booking'), 'pending');
    assert.equal(getCatalogStatusBadgeTone('Habis Terjual'), 'muted');
    assert.equal(getCatalogStatusBadgeTone('Terjual'), 'muted');
    assert.equal(getCatalogStatusBadgeTone('Slot Penuh'), 'muted');
    assert.equal(getCatalogStatusBadgeTone('Tutup Sementara'), 'muted');

    assert.equal(getCatalogDetailStatusTone('Ready Stock'), 'accent');
    assert.equal(getCatalogDetailStatusTone('Buka Jadwal'), 'accent');
    assert.equal(getCatalogDetailStatusTone('Pre-Order'), 'accent');
    assert.equal(getCatalogDetailStatusTone('Sedang Disewa'), 'muted');
    assert.equal(getCatalogDetailStatusTone('Disewakan'), 'muted');
    assert.equal(getCatalogDetailStatusTone('Ter-Booking'), 'muted');
    assert.equal(getCatalogDetailStatusTone('Slot Penuh'), 'muted');
    assert.equal(getCatalogDetailStatusTone('Tutup Sementara'), 'muted');
    assert.equal(getCatalogDetailStatusTone('Terjual'), 'muted');

    assert.equal(getCatalogStatusBadgeBg(''), null);
    assert.equal(getCatalogStatusBadgeBg('Tersedia'), null);
    for (const status of ['Habis Terjual', 'Pre-Order', 'Buka Jadwal', 'Ready Stock', 'Sedang Disewa', 'Slot Penuh', 'Tutup Sementara', 'Stok Terbatas', 'Terjual', 'Disewakan', 'Ter-Booking']) {
      const bg = getCatalogStatusBadgeBg(status)!;
      assert.match(bg, /var\(--(primary-strong|text-primary)/, `${status} must use dynamic theme CSS variables, got ${bg}`);
    }
  });
});
