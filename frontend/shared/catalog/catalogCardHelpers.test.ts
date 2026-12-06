import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCatalogCardSpecLine,
  getCatalogStatusBadgeBg,
} from './catalogCardHelpers.ts';

describe('catalogCardHelpers', () => {
  it('formats 1-line specification summaries across all 7 catalog types cleanly', () => {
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
      'Durasi: 2 Jam \u2022 Online'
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
  });

  it('maps operational status badge tones and omits default Tersedia status', () => {
    assert.equal(getCatalogStatusBadgeBg(''), null);
    assert.equal(getCatalogStatusBadgeBg('Tersedia'), null);
    assert.equal(getCatalogStatusBadgeBg('Habis Terjual'), 'rgba(239, 68, 68, 0.92)');
    assert.equal(getCatalogStatusBadgeBg('Pre-Order'), 'rgba(217, 119, 6, 0.92)');
    assert.equal(getCatalogStatusBadgeBg('Buka Jadwal'), 'rgba(124, 58, 237, 0.92)');
    assert.equal(getCatalogStatusBadgeBg('Stok Terbatas'), 'rgba(59, 130, 246, 0.92)');
  });
});
