import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTimezoneSelectOptions,
  formatDateStampInTimezone,
  formatDateTimeInTimezone,
  normalizeIANATimezone,
  resolveTimezoneShortLabel,
} from './timezoneHelpers.ts';

describe('timezoneHelpers', () => {
  it('normalizes valid IANA timezones & Indonesian aliases safely', () => {
    assert.equal(normalizeIANATimezone(''), 'Asia/Jakarta');
    assert.equal(normalizeIANATimezone('Local'), 'Asia/Jakarta');
    assert.equal(normalizeIANATimezone('not/a_real_tz'), 'Asia/Jakarta');
    assert.equal(normalizeIANATimezone('WITA'), 'Asia/Makassar');
    assert.equal(normalizeIANATimezone('WIT'), 'Asia/Jayapura');
    assert.equal(normalizeIANATimezone('Asia/Tokyo'), 'Asia/Tokyo');
    assert.equal(normalizeIANATimezone('America/New_York'), 'America/New_York');
  });

  it('produces crisp Indonesian & international short labels', () => {
    const ref = new Date('2026-12-03T16:30:00Z');
    assert.equal(resolveTimezoneShortLabel('Asia/Jakarta', ref), 'WIB');
    assert.equal(resolveTimezoneShortLabel('Asia/Makassar', ref), 'WITA');
    assert.equal(resolveTimezoneShortLabel('Asia/Jayapura', ref), 'WIT');
    assert.equal(resolveTimezoneShortLabel('UTC', ref), 'UTC');
    const tokyoLabel = resolveTimezoneShortLabel('Asia/Tokyo', ref);
    assert.ok(tokyoLabel === 'JST' || tokyoLabel === 'UTC+9');
  });

  it('rolls calendar date boundaries cleanly per store timezone', () => {
    // 2026-12-03T16:30:00Z -> 23:30 WIB (Dec 3), 00:30 WITA (Dec 4), 01:30 WIT/JST (Dec 4)
    const utcSample = new Date('2026-12-03T16:30:00Z');
    assert.equal(formatDateStampInTimezone('Asia/Jakarta', utcSample), '2026-12-03');
    assert.equal(formatDateStampInTimezone('Asia/Makassar', utcSample), '2026-12-04');
    assert.equal(formatDateStampInTimezone('Asia/Jayapura', utcSample), '2026-12-04');
    assert.equal(formatDateStampInTimezone('Asia/Tokyo', utcSample), '2026-12-04');
  });

  it('formats timestamps with explicit timezone label', () => {
    const out = formatDateTimeInTimezone('2026-12-03T10:00:00Z', 'Asia/Makassar', { includeSeconds: true });
    assert.match(out, /WITA$/);
    assert.match(out, /18/);
  });

  it('includes unlisted custom browser timezone into select options', () => {
    const opts = buildTimezoneSelectOptions('Pacific/Auckland', 'Asia/Jakarta');
    assert.equal(opts[0].value, 'Pacific/Auckland');
  });
});
