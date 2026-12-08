import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultStorageFupLimitBytes,
  formatStorageBytes,
  formatStoragePercent,
  getStorageFilterLabel,
  getStorageSortLabel,
  resolveStoreFupMetrics,
} from './storeStorageFup.ts';

test('defaultStorageFupLimitBytes matches canonical subscription_plans ceilings (100 MB, 2 GB, 10 GB)', () => {
  assert.equal(defaultStorageFupLimitBytes('free'), 100 * 1024 * 1024);
  assert.equal(defaultStorageFupLimitBytes('pro_starter'), 2 * 1024 * 1024 * 1024);
  assert.equal(defaultStorageFupLimitBytes('pro_business'), 10 * 1024 * 1024 * 1024);
});

test('resolveStoreFupMetrics prefers authoritative backend storage_limit_bytes and classifies thresholds', () => {
  const custom = resolveStoreFupMetrics({
    plan: 'free',
    storage_used_bytes: 95 * 1024 * 1024,
    storage_limit_bytes: 100 * 1024 * 1024,
    storage_usage_percent: 95,
    storage_fup_status: 'critical',
  });
  assert.equal(custom.status, 'critical');
  assert.equal(custom.statusLabel, 'Kritis FUP');
  assert.equal(custom.usagePercent, 95);
  assert.equal(custom.clampedPercent, 95);

  const warning = resolveStoreFupMetrics({
    plan: 'pro_starter',
    storage_used_bytes: Math.round(1.5 * 1024 * 1024 * 1024),
  });
  assert.equal(warning.limitBytes, 2 * 1024 * 1024 * 1024);
  assert.equal(warning.status, 'warning');
  assert.equal(warning.statusLabel, 'Waspada FUP');

  const overFup = resolveStoreFupMetrics({
    plan: 'free',
    storage_used_bytes: 120 * 1024 * 1024,
    storage_limit_bytes: 100 * 1024 * 1024,
    storage_usage_percent: 120,
    storage_fup_status: 'critical',
  });
  assert.equal(overFup.usagePercent, 120);
  assert.equal(overFup.clampedPercent, 100);
});

test('formatStorageBytes, formatStoragePercent, and label helpers format cleanly', () => {
  assert.equal(formatStorageBytes(0), '0 B');
  assert.equal(formatStorageBytes(6 * 1024 * 1024), '6 MB');
  assert.equal(formatStorageBytes(2 * 1024 * 1024 * 1024), '2 GB');
  assert.equal(formatStoragePercent(0), '0%');
  assert.equal(formatStoragePercent(0.04), '<0.1%');
  assert.equal(formatStoragePercent(6.1), '6.1%');
  assert.equal(formatStoragePercent(94.6), '95%');
  assert.equal(getStorageFilterLabel('critical'), 'Kritis FUP (>= 90%)');
  assert.equal(getStorageSortLabel('storage_desc'), 'Storage Terbesar');
  assert.equal(getStorageSortLabel('storage_pct_desc'), 'Rasio FUP Tertinggi');
  assert.equal(getStorageSortLabel('created_at_desc'), null);
});
