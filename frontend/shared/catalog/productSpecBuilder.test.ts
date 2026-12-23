import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildProductSpecifications } from './productSpecBuilder.ts';

describe('buildProductSpecifications', () => {
  it('builds complete unambiguous fauna specifications with separate length, weight, dimensions, age, and lifespan', () => {
    const spec = buildProductSpecifications({
      product_type: 'fauna',
      class: 'Ikan Hias',
      scientific_name: 'Scleropages formosus',
      conservation_status: 'Tersedia',
      habitat: 'Air Tawar',
      diet: 'Udang & Jangkrik',
      min_order: 1,
      attributes: {
        length: '18-20 cm',
        weight: '350 gram',
        width: '4 cm',
        height: '7 cm',
        age: '8 Bulan',
        lifespan: '15-20 Tahun',
        native_region: 'Kalimantan Barat',
      },
    });

    assert.equal(spec.sectionTitle, 'Spesifikasi Hewan');
    assert.deepEqual(
      spec.highlights.map((h) => [h.label, h.value]),
      [
        ['Panjang', '18-20 cm'],
        ['Berat', '350 gram'],
        ['Usia', '8 Bulan'],
        ['Habitat', 'Air Tawar'],
      ]
    );
    const byKey = Object.fromEntries(spec.rows.map((r) => [r.key, r]));
    assert.equal(byKey.habitat.label, 'Habitat Asli');
    assert.equal(byKey.habitat.value, 'Air Tawar');
    assert.equal(byKey.length.label, 'Panjang / Ukuran');
    assert.equal(byKey.length.value, '18-20 cm');
    assert.equal(byKey.weight.value, '350 gram');
    assert.equal(byKey.width.value, '4 cm');
    assert.equal(byKey.height.value, '7 cm');
    assert.equal(byKey.age.label, 'Usia Saat Ini');
    assert.equal(byKey.age.value, '8 Bulan');
    assert.equal(byKey.lifespan.value, '15-20 Tahun');
    assert.equal(byKey.native_region.value, 'Kalimantan Barat');
  });

  it('renders all 4 previously-missing food attributes and repairs mojibake', () => {
    const spec = buildProductSpecifications({
      product_type: 'food',
      class: 'Makanan Beku (Frozen)',
      conservation_status: 'Tersedia',
      min_order: 2,
      attributes: {
        halal_status: 'Bersertifikat Halal Resmi (BPJPH / MUI)',
        variant: 'Pedas Sedang, Original',
        portion_size: '500 gram (Isi 10 Pcs)',
        prep_time: '15 Menit / PO 1 Hari',
        storage_temp: 'Freezer (-18Â°C)',
        expired_info: '3 Bulan di Freezer',
      },
    });

    const byKey = Object.fromEntries(spec.rows.map((r) => [r.key, r.value]));
    assert.equal(byKey.portion, '500 gram (Isi 10 Pcs)');
    assert.equal(byKey.prep_time, '15 Menit / PO 1 Hari');
    assert.equal(byKey.storage, 'Beku (Freezer -18\u00B0C)');
    assert.equal(byKey.expired, '3 Bulan di Freezer');
  });

  it('hides zero bedrooms/bathrooms/building_area for empty land property and retains water_source without m² duplication', () => {
    const spec = buildProductSpecifications({
      product_type: 'property',
      class: 'Tanah & Kavling',
      conservation_status: 'Tersedia',
      attributes: {
        transaction_type: 'Dijual',
        certificate: 'SHM (Sertifikat Hak Milik)',
        land_area: '250 m2',
        building_area: '0',
        bedrooms: 0,
        bathrooms: 0,
        electricity: '2200',
        water_source: 'Sumur Bor',
        furnishing: 'Tidak Disebutkan',
        facing: 'Tidak Disebutkan',
        property_location: 'Bogor Kota',
      },
    });

    const byKey = Object.fromEntries(spec.rows.map((r) => [r.key, r.value]));
    assert.equal(byKey.land_area, '250 m\u00B2');
    assert.equal(byKey.building_area, undefined);
    assert.equal(byKey.bedrooms, undefined);
    assert.equal(byKey.bathrooms, undefined);
    assert.equal(byKey.electricity, '2.200 VA');
    assert.equal(byKey.water_source, 'Sumur Bor');
    assert.equal(byKey.furnishing, undefined);
    assert.equal(byKey.facing, undefined);
  });

  it('formats physical kg weights, dimensions, material, service area, plant height/pot, and digital file size', () => {
    const phys = buildProductSpecifications({
      product_type: 'physical',
      attributes: { condition: 'Baru', weight: 1500, material: 'Kayu Jati', length_cm: '120', width_cm: '60', height_cm: '75' },
    });
    const physMap = Object.fromEntries(phys.rows.map((r) => [r.key, r.value]));
    assert.equal(physMap.weight, '1,5 kg');
    assert.equal(physMap.dimensions, '120 \u00D7 60 \u00D7 75 cm');
    assert.equal(physMap.material, 'Kayu Jati');

    const svc = buildProductSpecifications({
      product_type: 'service',
      class: 'Desain Grafis',
      attributes: { duration: '3 Hari Kerja', service_location: 'Online', service_area: 'Seluruh Indonesia' },
    });
    const svcMap = Object.fromEntries(svc.rows.map((r) => [r.key, r.value]));
    assert.equal(svcMap.area, 'Seluruh Indonesia');
    assert.equal(svcMap.location, 'Online');

    const plant = buildProductSpecifications({
      product_type: 'plant',
      class: 'Tanaman Hias Daun',
      attributes: {
        sunlight: 'Partial Sun (Teduh Terang)',
        watering: 'Sedang (2-3 Hari Sekali)',
        planting_medium: 'Sekam Bakar',
        plant_height: '30-40 cm',
        pot_size: 'Pot D17',
        protection_status: 'Non-Dilindungi (Aman Diperjualbelikan)',
        delivery_condition: 'Kirim Bersama Pot & Media Tanam',
      },
    });
    const plantMap = Object.fromEntries(plant.rows.map((r) => [r.key, r.value]));
    assert.equal(plantMap.plant_height, '30-40 cm');
    assert.equal(plantMap.pot_size, 'Pot D17');
    assert.equal(plantMap.legality, 'Non-Dilindungi (Aman Diperjualbelikan)');
  });

  it('omits empty optional automotive fields cleanly and formats filled vehicle specs', () => {
    const minimal = buildProductSpecifications({
      id: 90,
      product_type: 'automotive',
      name: 'Vespa Sprint S 150',
      attributes: {},
    });
    assert.equal(minimal.sectionTitle, 'Spesifikasi Otomotif');
    assert.deepEqual(minimal.highlights, []);
    assert.deepEqual(minimal.rows, []);

    const full = buildProductSpecifications({
      id: 91,
      product_type: 'automotive',
      name: 'Toyota Avanza 1.5 G CVT',
      attributes: {
        vehicle_type: 'Mobil',
        transaction_type: 'Jual & Kredit',
        vehicle_condition: 'Bekas (Used)',
        year: 2022,
        mileage_km: 28500,
        transmission: 'CVT',
        fuel_type: 'Bensin',
        engine_cc: 1496,
        stnk_status: 'Hidup / Aktif',
        bpkb_status: 'Tangan Pertama (Asli)',
        plate_code: 'B',
        vehicle_location: 'Bekasi Barat',
      },
    });
    assert.equal(full.highlights.length, 4);
    assert.equal(full.highlights[0].value, '2022');
    assert.equal(full.highlights[1].value, '28.500 km');
    assert.equal(full.highlights[2].value, 'CVT');
    assert.equal(full.highlights[3].value, 'Bensin');
    assert.ok(full.rows.some((r) => r.key === 'engine_cc' && r.value === '1.496 cc'));
    assert.ok(!full.rows.some((r) => r.key === 'battery_kwh'));
  });

  it('builds global service specs (towing 24h, minimal service, legacy location) and automotive rental fields', () => {
    const towing = buildProductSpecifications({
      id: 101,
      product_type: 'service',
      class: 'Transportasi, Towing & Logistik',
      conservation_status: 'Buka Jadwal',
      attributes: {
        service_location: 'Panggilan ke Lokasi Klien (On-Site)',
        service_hours: 'Siaga 24 Jam',
        service_area: 'Jabodetabek & Tol',
        response_time: '±30–45 Menit',
        price_unit: 'Mulai Dari',
        service_notes: 'Tarif dasar dalam kota',
        warranty_info: 'Asuransi muatan selama angkut',
      },
    });
    assert.deepEqual(
      towing.highlights.map((h) => [h.label, h.value]),
      [
        ['Metode', 'Panggilan ke Lokasi Klien'],
        ['Jangkauan', 'Jabodetabek & Tol'],
        ['Jam Layanan', 'Siaga 24 Jam'],
        ['Estimasi Respon', '±30–45 Menit'],
      ]
    );
    const towingMap = Object.fromEntries(towing.rows.map((r) => [r.key, r.value]));
    assert.equal(towingMap.price_unit, 'Mulai Dari');
    assert.equal(towingMap.service_notes, 'Tarif dasar dalam kota');
    assert.equal(towingMap.warranty_info, 'Asuransi muatan selama angkut');
    assert.equal(towingMap.duration, undefined);

    const minimalService = buildProductSpecifications({
      id: 102,
      product_type: 'service',
      class: 'Konsultasi & Jasa Ahli',
      attributes: {},
    });
    assert.deepEqual(minimalService.highlights, []);
    const minMap = Object.fromEntries(minimalService.rows.map((r) => [r.key, r.value]));
    assert.equal(minMap.location, undefined);
    assert.equal(minMap.area, undefined);
    assert.equal(minMap.duration, undefined);
    assert.equal(minMap.service_hours, undefined);
    assert.equal(minMap.response_time, undefined);
    assert.equal(minMap.price_unit, undefined);
    assert.equal(minMap.service_notes, undefined);
    assert.equal(minMap.warranty_info, undefined);

    const legacyService = buildProductSpecifications({
      id: 103,
      product_type: 'service',
      class: 'Perawatan & Grooming',
      attributes: { service_location: 'Home Visit (Ke Rumah)', duration: '2 Jam' },
    });
    const legacyMap = Object.fromEntries(legacyService.rows.map((r) => [r.key, r.value]));
    assert.equal(legacyMap.location, 'Home Visit (Ke Rumah)');
    assert.equal(legacyMap.duration, '2 Jam');

    const rentalAuto = buildProductSpecifications({
      id: 104,
      product_type: 'automotive',
      class: 'Mobil Bekas',
      attributes: {
        transaction_type: 'Sewa / Rental',
        year: 2023,
        transmission: 'Otomatis (AT)',
        price_unit: 'Per Hari',
        rental_scheme: 'Dengan Supir',
      },
    });
    assert.deepEqual(
      rentalAuto.highlights.map((h) => [h.label, h.value]),
      [
        ['Tahun', '2023'],
        ['Skema Sewa', 'Dengan Supir'],
        ['Transmisi', 'Otomatis'],
      ]
    );
    const rentalMap = Object.fromEntries(rentalAuto.rows.map((r) => [r.key, r.value]));
    assert.equal(rentalMap.price_unit, 'Per Hari');
    assert.equal(rentalMap.rental_scheme, 'Dengan Supir');
  });
});
