import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTimezoneSelectOptions,
  filterTimezoneOptions,
  formatDateStampInTimezone,
  formatDateTimeInTimezone,
  getAllSupportedIANATimezones,
  normalizeIANATimezone,
  prepareTimezoneOptions,
  selectedTimezoneOption,
  resolveTimezoneOffset,
  resolveTimezoneShortLabel,
} from './timezoneHelpers.ts';

describe('timezoneHelpers', () => {
  it('keeps the selected zone and browser zone available before the world index is ready', () => {
    const ref = new Date('2026-07-01T00:00:00Z');
    const initial = buildTimezoneSelectOptions('Pacific/Auckland', 'Asia/Riyadh', ref, true);
    assert.equal(selectedTimezoneOption('WITA').value, 'Asia/Makassar');
    assert.equal(initial[0].value, 'Pacific/Auckland');
    assert.equal(initial[1].value, 'Asia/Riyadh');
    assert.ok(initial.every(zone => zone.group === 'popular'));
    const pending = prepareTimezoneOptions('Pacific/Auckland', 'Asia/Riyadh', ref);
    let result = pending.next();
    assert.equal(result.done, false);
    while (!result.done) result = pending.next();
    assert.deepEqual(result.value.slice(0, initial.length), initial);
    assert.equal(new Set(result.value.map(zone => zone.value)).size, result.value.length);
    assert.ok(filterTimezoneOptions(result.value, 'los angeles').some(zone => zone.value === 'America/Los_Angeles'));
  });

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

  it('resolves exact UTC offset minutes & formatted labels including half-hour zones', () => {
    const ref = new Date('2026-12-03T10:00:00Z');
    assert.deepEqual(resolveTimezoneOffset('Asia/Jakarta', ref), { offsetMinutes: 420, offsetLabel: 'UTC+07:00' });
    assert.deepEqual(resolveTimezoneOffset('Asia/Kolkata', ref), { offsetMinutes: 330, offsetLabel: 'UTC+05:30' });
    assert.deepEqual(resolveTimezoneOffset('UTC', ref), { offsetMinutes: 0, offsetLabel: 'UTC+00:00' });
  });

  it('rolls calendar date boundaries cleanly per store timezone', () => {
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

  it('exposes complete worldwide IANA timezones grouped cleanly and pins custom current timezone', () => {
    const supported = getAllSupportedIANATimezones();
    assert.ok(supported.length > 200, `expected >200 worldwide zones, got ${supported.length}`);

    const opts = buildTimezoneSelectOptions('Pacific/Auckland', 'Asia/Jakarta', new Date('2026-12-03T10:00:00Z'));
    assert.equal(opts[0].value, 'Pacific/Auckland');
    assert.equal(opts[0].group, 'popular');
    assert.ok(opts.some((o) => o.value === 'Asia/Riyadh' && o.group === 'world'));
    assert.ok(opts.some((o) => o.value === 'Asia/Seoul' && o.group === 'world'));
  });

  it('filters worldwide options accurately across city names, Indonesian aliases, and UTC offsets', () => {
    const opts = buildTimezoneSelectOptions('Asia/Jakarta', 'Asia/Jakarta', new Date('2026-12-03T10:00:00Z'));
    assert.ok(filterTimezoneOptions(opts, 'riyadh').some((o) => o.value === 'Asia/Riyadh'));
    assert.ok(filterTimezoneOptions(opts, 'wita').some((o) => o.value === 'Asia/Makassar'));
    assert.ok(filterTimezoneOptions(opts, 'utc+05:30').some((o) => o.value === 'Asia/Calcutta'));
    assert.ok(filterTimezoneOptions(opts, 'kolkata').some((o) => o.value === 'Asia/Calcutta'));
    assert.ok(filterTimezoneOptions(opts, 'america los angeles').some((o) => o.value === 'America/Los_Angeles'));
  });
});
