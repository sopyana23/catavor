import assert from 'node:assert/strict';
import test from 'node:test';
import { derivePortalCapabilities, isViewPermitted } from '../rbac/model.ts';
import {
  buildTelegramLogsQueryString,
  formatBytes,
  formatIntervalSeconds,
  getBackupComplianceMeta,
  getBackupJobKindLabel,
  getBackupStatusMeta,
  getTelegramSeverityMeta,
  getTelegramStatusMeta,
  getTelegramTopicMinSeverityMeta,
  normalizeTelegramMinSeverity,
  validateBotTokenFormat,
  validateTelegramChatId,
} from './telegramAdminTypes.ts';

test('RBAC capabilities grant Telegram console access according to platform permissions', () => {
  const superAdminCaps = derivePortalCapabilities({ is_superadmin: true, platform_role: 'superadmin' });
  assert.equal(superAdminCaps.canAccessTelegram, true);
  assert.equal(superAdminCaps.canManageTelegram, true);
  assert.equal(isViewPermitted('telegram', superAdminCaps), true);

  const settingsAdminCaps = derivePortalCapabilities({
    platform_role: 'ops',
    permissions: ['system:settings:manage'],
  });
  assert.equal(settingsAdminCaps.canAccessTelegram, true);
  assert.equal(settingsAdminCaps.canManageTelegram, true);
  assert.equal(isViewPermitted('telegram', settingsAdminCaps), true);

  const viewerCaps = derivePortalCapabilities({
    platform_role: 'auditor',
    permissions: ['system:automation:view'],
  });
  assert.equal(viewerCaps.canAccessTelegram, true);
  assert.equal(viewerCaps.canManageTelegram, false);
  assert.equal(isViewPermitted('telegram', viewerCaps), true);

  const supportCaps = derivePortalCapabilities({
    platform_role: 'support',
    permissions: ['support:tickets:read'],
  });
  assert.equal(supportCaps.canAccessTelegram, false);
  assert.equal(supportCaps.canManageTelegram, false);
  assert.equal(isViewPermitted('telegram', supportCaps), false);
});

test('validateBotTokenFormat and validateTelegramChatId accept valid inputs and reject invalid ones', () => {
  assert.equal(validateBotTokenFormat('7654321098:AAH1234567890abcdefghijkLMNOPQRSTUV'), null);
  assert.notEqual(validateBotTokenFormat(''), null);
  assert.notEqual(validateBotTokenFormat('not-a-valid-token'), null);

  assert.equal(validateTelegramChatId('-1001999000111'), null);
  assert.equal(validateTelegramChatId('@catavor_alerts'), null);
  assert.notEqual(validateTelegramChatId('1001999000111'), null);
  assert.notEqual(validateTelegramChatId('abc'), null);
});

test('buildTelegramLogsQueryString scopes dynamically by group, topic, bot, status, category, and search query', () => {
  const groupQs = buildTelegramLogsQueryString({
    scopeMode: 'group',
    selectedBotId: 1,
    selectedGroupId: 42,
    selectedTopicId: 7,
    status: 'failed',
    eventCategory: 'system_error',
    q: 'timeout',
    page: 2,
    limit: 25,
  });
  assert.equal(
    groupQs,
    'page=2&limit=25&group_id=42&status=failed&event_category=system_error&q=timeout'
  );

  const topicQs = buildTelegramLogsQueryString({
    scopeMode: 'topic',
    selectedBotId: 1,
    selectedGroupId: 42,
    selectedTopicId: 9,
    status: 'all',
    eventCategory: 'all',
    q: '   ',
    page: 0,
    limit: 5,
  });
  assert.equal(topicQs, 'page=1&limit=10&topic_id=9');

  const botQs = buildTelegramLogsQueryString({
    scopeMode: 'bot',
    selectedBotId: 3,
    selectedGroupId: null,
    selectedTopicId: null,
    status: 'rate_limited',
    eventCategory: 'all',
    q: '',
    page: 1,
    limit: 200,
  });
  assert.equal(botQs, 'page=1&limit=100&bot_id=3&status=rate_limited');
});

test('status, severity, and interval helpers produce deterministic Indonesian UI labels', () => {
  assert.deepEqual(getTelegramStatusMeta('rate_limited'), { label: 'Cooldown 429', tone: 'warning' });
  assert.deepEqual(getTelegramStatusMeta('sent'), { label: 'Terkirim', tone: 'success' });
  assert.deepEqual(getTelegramSeverityMeta('critical'), { label: 'Kritis', tone: 'danger' });
  assert.equal(formatIntervalSeconds(3500), '3.5 dtk/pesan · maks 17/mnt');
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(283545), '276.90 KB');
  assert.deepEqual(getBackupStatusMeta('success'), { label: 'Sukses', tone: 'success' });
  assert.deepEqual(getBackupStatusMeta('overdue'), { label: 'Terlambat SLA', tone: 'warning' });
  assert.deepEqual(getBackupStatusMeta('failed'), { label: 'Gagal', tone: 'danger' });
  assert.deepEqual(getBackupComplianceMeta('healthy'), { label: 'Sesuai Jadwal', tone: 'success' });
  assert.equal(getBackupJobKindLabel('pg_dump'), 'Backup Rutin PostgreSQL (pg_dump)');
  assert.equal(normalizeTelegramMinSeverity('warning'), 'warning');
  assert.equal(normalizeTelegramMinSeverity('critical_only'), 'critical');
  assert.equal(normalizeTelegramMinSeverity('unknown'), 'info');
  assert.equal(getTelegramTopicMinSeverityMeta('critical').tone, 'danger');
  assert.equal(getTelegramTopicMinSeverityMeta('warning').label, 'Min: Peringatan');
  assert.equal(getTelegramTopicMinSeverityMeta('info').label, 'Semua Level');
});
