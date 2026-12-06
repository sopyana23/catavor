import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCatalogCardSpecLine,
  getCatalogStatusBadgeBg,
} from './catalogCardHelpers.ts';

describe('catalogCardHelpers', () => {
  it('formats 1-line specification summaries across all 7 catalog types', () => {
    assert.equal(
      formatCatalogCardSpecLine({
        id: 1,
        product_type: 'physical',
        attributes: { brand: 'Sony', weight: 250 },
      }),
      'Sony \u2022 250g'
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
        attributes: { expired_info: '3 Hari', storage_temp: 'Chiller' },
      }),
      'Exp: 3 Hari \u2022 Chiller'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 5,
        product_type: 'property',
        attributes: { transaction_type: 'Disewakan', certificate: 'HGB', land_area: 120, building_area: 90 },
      }),
      'Disewakan \u2022 HGB \u2022 LT 120m\u00B2 \u2022 LB 90m\u00B2'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 6,
        product_type: 'plant',
        class: 'Monstera',
        scientific_name: 'Monstera deliciosa',
        attributes: { sunlight: 'Teduh', watering: '2x Seminggu' },
      }),
      'Teduh \u2022 2x Seminggu \u2022 Monstera deliciosa'
    );

    assert.equal(
      formatCatalogCardSpecLine({
        id: 7,
        product_type: 'fauna',
        class: 'Ikan Hias',
        habitat: 'Air Tawar',
        scientific_name: 'Betta splendens',
        detailed_info: { native_region: 'Asia Tenggara' },
      }),
      'Air Tawar \u2022 Asia Tenggara \u2022 Betta splendens'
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
