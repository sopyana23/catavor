import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AGE_UNITS,
  FILE_SIZE_UNITS,
  LENGTH_UNITS,
  WEIGHT_UNITS,
  buildFaunaLegacyWeightSummary,
  composePlantSizeSummary,
  finalizeMeasuredValue,
  formatFileSizeDisplay,
  formatMeasuredValue,
  formatPriceWithUnit,
  formatPhysicalDimensionsDisplay,
  formatPhysicalWeightDisplay,
  formatPropertyAreaDisplay,
  formatPropertyCountDisplay,
  formatPropertyElectricityDisplay,
  formatStorageTempDisplay,
  getPhysicalWeightInputParts,
  hydrateLegacyFaunaMeasurements,
  hydrateLegacyPlantSize,
  normalizeElectricityInput,
  normalizeOptionalCountInput,
  normalizePhysicalWeightToGrams,
  normalizePropertyAreaInput,
  normalizeStorageTempValue,
  parseMeasuredValue,
  sanitizeRangeOrNumberInput,
} from './measurementHelpers.ts';

describe('measurementHelpers', () => {
  it('parses and formats measured values across units and ranges cleanly', () => {
    assert.deepEqual(parseMeasuredValue('15-20 cm', LENGTH_UNITS, 'cm'), { amount: '15-20', unit: 'cm' });
    assert.deepEqual(parseMeasuredValue('Size 12.5cm', LENGTH_UNITS, 'cm'), { amount: '12.5', unit: 'cm' });
    assert.deepEqual(parseMeasuredValue('500gr', WEIGHT_UNITS, 'gram'), { amount: '500', unit: 'gram' });
    assert.deepEqual(parseMeasuredValue('1.5 kg', WEIGHT_UNITS, 'gram'), { amount: '1.5', unit: 'kg' });
    assert.deepEqual(parseMeasuredValue('3 bln', AGE_UNITS, 'Bulan'), { amount: '3', unit: 'Bulan' });
    assert.deepEqual(parseMeasuredValue('15 mb', FILE_SIZE_UNITS, 'MB'), { amount: '15', unit: 'MB' });

    assert.equal(formatMeasuredValue('15-20', 'cm'), '15-20 cm');
    assert.equal(formatMeasuredValue('12-', 'cm'), '12- cm');
    assert.equal(formatMeasuredValue('1.', 'kg'), '1. kg');
    assert.deepEqual(parseMeasuredValue('12- cm', LENGTH_UNITS, 'cm'), { amount: '12-', unit: 'cm' });
    assert.deepEqual(parseMeasuredValue('1. kg', WEIGHT_UNITS, 'gram'), { amount: '1.', unit: 'kg' });
    assert.equal(finalizeMeasuredValue('12- cm'), '12 cm');
    assert.equal(finalizeMeasuredValue('1. kg'), '1 kg');
    assert.equal(formatMeasuredValue('', 'cm'), '');
    assert.equal(formatMeasuredValue('Dewasa', 'cm'), 'Dewasa');
    assert.equal(sanitizeRangeOrNumberInput('12 - 15 cm abc'), '12-15 ');
  });

  it('converts and formats physical weights and P x L x T dimensions', () => {
    assert.equal(normalizePhysicalWeightToGrams('1.5', 'kg'), 1500);
    assert.equal(normalizePhysicalWeightToGrams('500', 'gram'), 500);
    assert.deepEqual(getPhysicalWeightInputParts(1500, 'kg'), { amount: '1.5', unit: 'kg' });
    assert.deepEqual(getPhysicalWeightInputParts(500, 'gram'), { amount: '500', unit: 'gram' });
    assert.deepEqual(getPhysicalWeightInputParts(0, 'gram'), { amount: '', unit: 'gram' });

    assert.equal(formatPhysicalWeightDisplay(500, false), '500 gram');
    assert.equal(formatPhysicalWeightDisplay(500, true), '500 gr');
    assert.equal(formatPhysicalWeightDisplay(1500, false), '1,5 kg');
    assert.equal(formatPhysicalWeightDisplay(25000, false), '25 kg');

    assert.equal(formatPhysicalDimensionsDisplay('120', '60', '75'), '120 \u00D7 60 \u00D7 75 cm');
    assert.equal(formatPhysicalDimensionsDisplay('120', '', '75'), 'P 120 cm \u00D7 T 75 cm');
    assert.equal(formatPhysicalDimensionsDisplay('', '', ''), '');
  });

  it('hydrates legacy fauna combined weight/size strings without data loss', () => {
    const split = hydrateLegacyFaunaMeasurements({
      detailed_info: { weight: 'Size 15 cm / 500 gram', lifespan: '10-15 Tahun', native_region: 'Kalimantan' },
    });
    assert.equal(split.length, '15 cm');
    assert.equal(split.weight, '500 gram');
    assert.equal(split.lifespan, '10-15 Tahun');
    assert.equal(split.native_region, 'Kalimantan');
    assert.equal(split.legacyCombinedNote, '');

    const lengthOnly = hydrateLegacyFaunaMeasurements({ detailed_info: { weight: '12-15 cm' } });
    assert.equal(lengthOnly.length, '12-15 cm');
    assert.equal(lengthOnly.weight, '');

    const freeText = hydrateLegacyFaunaMeasurements({ detailed_info: { weight: 'Indukan Jumbo' } });
    assert.equal(freeText.length, '');
    assert.equal(freeText.weight, '');
    assert.equal(freeText.legacyCombinedNote, 'Indukan Jumbo');

    assert.equal(buildFaunaLegacyWeightSummary('15 cm', '500 gram'), '15 cm / 500 gram');
  });

  it('hydrates legacy plant_size into plant_height and pot_size', () => {
    const hydrated = hydrateLegacyPlantSize({ plant_size: 'Tinggi 25-35 cm / Pot D17' });
    assert.equal(hydrated.plant_height, '25-35 cm');
    assert.equal(hydrated.pot_size, 'Pot D17');
    assert.equal(composePlantSizeSummary('25-35 cm', 'Pot D17'), '25-35 cm \u2022 Pot D17');
  });

  it('prevents duplicate units on property areas, counts, and electricity', () => {
    assert.equal(normalizePropertyAreaInput('120 m2'), '120');
    assert.equal(normalizePropertyAreaInput('120 m\u00B2'), '120');
    assert.equal(formatPropertyAreaDisplay('120 m2', true), '120 m\u00B2');
    assert.equal(formatPropertyAreaDisplay('0', true), '');
    assert.equal(normalizeOptionalCountInput(0), '');
    assert.equal(normalizeOptionalCountInput('3'), '3');
    assert.equal(formatPropertyCountDisplay(0, 'Kamar'), '');
    assert.equal(formatPropertyCountDisplay(3, 'Kamar'), '3 Kamar');
    assert.equal(formatPropertyCountDisplay('2 Lantai', 'Lantai'), '2 Lantai');
    assert.equal(normalizeElectricityInput('2200 VA'), '2200');
    assert.equal(formatPropertyElectricityDisplay('2200'), '2.200 VA');
    assert.equal(formatPropertyElectricityDisplay('2200 VA'), '2.200 VA');
  });

  it('repairs UTF-8 mojibake in culinary storage_temp and normalizes file size', () => {
    assert.equal(normalizeStorageTempValue('Chiller (2Â°C - 8Â°C)'), 'Chiller (2\u00B0C - 8\u00B0C)');
    assert.equal(normalizeStorageTempValue('Freezer (-18Â°C)'), 'Freezer (-18\u00B0C)');
    assert.equal(formatStorageTempDisplay('Chiller (2Â°C - 8Â°C)'), 'Dingin (Chiller 2\u20138\u00B0C)');
    assert.equal(formatFileSizeDisplay('15'), '15 MB');
    assert.equal(formatFileSizeDisplay('1.2 gb'), '1.2 GB');
  });

  it('formats prices with optional unit labels and keeps Gratis and plain prices clean', () => {
    assert.match(formatPriceWithUnit(450000, 'Per Hari'), /^Rp\s*450\.000 \/ hari$/);
    assert.match(formatPriceWithUnit(350000, 'Mulai Dari'), /^Mulai dari Rp\s*350\.000$/);
    assert.match(formatPriceWithUnit(300000, 'Per 12 Jam'), /^Rp\s*300\.000 \/ 12 jam$/);
    assert.match(formatPriceWithUnit(195000000, ''), /^Rp\s*195\.000\.000$/);
    assert.equal(formatPriceWithUnit(0, 'Per Hari'), 'Gratis');
    assert.equal(formatPriceWithUnit('Rp 450.000', 'Per Km'), 'Rp 450.000 / km');
    assert.equal(formatPriceWithUnit('Rp 450.000', 'Mulai Dari'), 'Mulai dari Rp 450.000');
    assert.equal(formatPriceWithUnit('Gratis', 'Per Sesi'), 'Gratis');
  });
});
