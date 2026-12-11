export type TelegramScopeMode = 'all' | 'group' | 'topic' | 'bot';
export type TelegramWorkspaceTab = 'monitoring' | 'routing' | 'bots' | 'backups';
export type TelegramDispatchMode = 'smart_digest' | 'instant_paced';
export type TelegramChatType = 'supergroup' | 'group' | 'channel';
export type TelegramOutboxStatus =
  | 'queued'
  | 'processing'
  | 'sent'
  | 'rate_limited'
  | 'failed'
  | 'cancelled';
export type TelegramSeverity = 'info' | 'warning' | 'critical';

export interface TelegramBotItem {
  id: number;
  name: string;
  bot_username: string;
  token_masked: string;
  description: string;
  is_active: boolean;
  last_verified_at?: string | null;
  last_error: string;
  created_at: string;
  updated_at: string;
  groups_count: number;
  topics_count: number;
  sent_24h: number;
  queued_count: number;
  failed_24h: number;
}

export interface TelegramGroupItem {
  id: number;
  default_bot_id: number;
  default_bot_name: string;
  name: string;
  chat_id: string;
  chat_type: TelegramChatType;
  is_forum: boolean;
  min_interval_ms: number;
  rate_limited_until?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  topics_count: number;
  sent_24h: number;
  queued_count: number;
  failed_24h: number;
}

export interface TelegramTopicItem {
  id: number;
  group_id: number;
  group_name: string;
  chat_id: string;
  bot_override_id?: number | null;
  effective_bot_id: number;
  effective_bot_name: string;
  name: string;
  thread_id: number;
  event_categories: string[];
  dispatch_mode: TelegramDispatchMode;
  burst_window_sec: number;
  min_severity: TelegramSeverity;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  sent_24h: number;
  queued_count: number;
  failed_24h: number;
}

export interface TelegramBatchItem {
  at: string;
  title: string;
  summary: string;
}

export interface TelegramOutboxLogItem {
  id: number;
  bot_id?: number | null;
  bot_name_snapshot: string;
  bot_username_snapshot: string;
  group_id?: number | null;
  group_name_snapshot: string;
  chat_id_snapshot: string;
  topic_id?: number | null;
  topic_name_snapshot: string;
  thread_id_snapshot: number;
  event_category: string;
  event_category_label: string;
  event_key: string;
  severity: TelegramSeverity;
  dedup_key?: string;
  title: string;
  message_text: string;
  batch_count: number;
  batch_items: TelegramBatchItem[];
  status: TelegramOutboxStatus;
  attempts: number;
  max_attempts: number;
  http_status: number;
  telegram_message_id: number;
  retry_after_sec: number;
  last_error: string;
  scheduled_at: string;
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TelegramOverviewMetrics {
  total_bots: number;
  active_bots: number;
  total_groups: number;
  total_topics: number;
  queued_now: number;
  rate_limited_now: number;
  sent_24h: number;
  coalesced_events_24h: number;
  failed_24h: number;
  retention_days: number;
  failed_retention_days: number;
}

export interface TelegramEventCategoryMeta {
  code: string;
  label: string;
  description: string;
}

export interface DatabaseBackupPolicy {
  id: number;
  expected_interval_hours: number;
  grace_minutes: number;
  pitr_basebackup_interval_hours: number;
  notify_on_success: boolean;
  notify_on_failure: boolean;
  watchdog_enabled: boolean;
  last_overdue_alert_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DatabaseBackupRunItem {
  id: number;
  job_kind: 'pg_dump' | 'pitr_basebackup' | 'pitr_restore_drill' | 'watchdog_sla' | string;
  status: 'success' | 'failed' | 'overdue' | string;
  trigger_source: string;
  artifact_name: string;
  size_bytes: number;
  checksum_sha256: string;
  duration_ms: number;
  encrypted_gpg: boolean;
  r2_synced: boolean;
  error_message: string;
  finished_at: string;
  created_at: string;
}

export interface DatabaseBackupCompliance {
  state: 'healthy' | 'overdue' | 'failed' | 'awaiting_first_run' | string;
  policy: DatabaseBackupPolicy;
  max_allowed_minutes: number;
  age_minutes?: number | null;
  last_success_at?: string | null;
  next_deadline_at?: string | null;
  last_run?: DatabaseBackupRunItem | null;
  success_count_7d: number;
  failed_count_7d: number;
  subscribed_topics_count: number;
}

export interface DatabaseBackupRunsResponse {
  data: DatabaseBackupRunItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
  compliance: DatabaseBackupCompliance | null;
}

export interface TelegramOverviewResponse {
  bots: TelegramBotItem[];
  groups: TelegramGroupItem[];
  topics: TelegramTopicItem[];
  metrics: TelegramOverviewMetrics;
  event_catalog: TelegramEventCategoryMeta[];
  env_import_available: boolean;
  backup_compliance?: DatabaseBackupCompliance | null;
}

export interface TelegramLogsStatusSummary {
  total: number;
  queued: number;
  processing: number;
  sent: number;
  rate_limited: number;
  failed: number;
  cancelled: number;
}

export interface TelegramOutboxLogsResponse {
  data: TelegramOutboxLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
  summary_by_status: TelegramLogsStatusSummary;
}

export interface TelegramLogFilterState {
  scopeMode: TelegramScopeMode;
  selectedBotId: number | null;
  selectedGroupId: number | null;
  selectedTopicId: number | null;
  status: TelegramOutboxStatus | 'all';
  eventCategory: string;
  q: string;
  page: number;
  limit: number;
}

export interface TelegramBadgeMeta {
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}

const BOT_TOKEN_PATTERN = /^[0-9]{5,20}:[A-Za-z0-9_-]{20,120}$/;
const CHAT_ID_PATTERN = /^(-[0-9]{5,25}|@[A-Za-z0-9_]{5,64})$/;

export function validateBotTokenFormat(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) {
    return 'Token bot Telegram wajib diisi.';
  }
  if (!BOT_TOKEN_PATTERN.test(cleaned)) {
    return 'Format token tidak valid. Gunakan token dari @BotFather (contoh: 123456789:AAH...).';
  }
  return null;
}

export function validateTelegramChatId(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) {
    return 'Chat ID grup/channel wajib diisi.';
  }
  if (!CHAT_ID_PATTERN.test(cleaned)) {
    return 'Format Chat ID tidak valid. Gunakan ID negatif (-100xxxxxxxxxx) atau @username_channel.';
  }
  return null;
}

export function buildTelegramLogsQueryString(filters: TelegramLogFilterState): string {
  const params = new URLSearchParams();
  params.set('page', String(Math.max(1, filters.page)));
  params.set('limit', String(Math.min(100, Math.max(10, filters.limit))));

  if (filters.scopeMode === 'bot' && filters.selectedBotId && filters.selectedBotId > 0) {
    params.set('bot_id', String(filters.selectedBotId));
  } else if (filters.scopeMode === 'group' && filters.selectedGroupId && filters.selectedGroupId > 0) {
    params.set('group_id', String(filters.selectedGroupId));
  } else if (filters.scopeMode === 'topic' && filters.selectedTopicId && filters.selectedTopicId > 0) {
    params.set('topic_id', String(filters.selectedTopicId));
  }

  if (filters.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  if (filters.eventCategory && filters.eventCategory !== 'all') {
    params.set('event_category', filters.eventCategory);
  }
  const q = filters.q.trim();
  if (q) {
    params.set('q', q);
  }
  return params.toString();
}

export function getTelegramStatusMeta(status: string): TelegramBadgeMeta {
  switch (status) {
    case 'queued':
      return { label: 'Dalam Antrean', tone: 'info' };
    case 'processing':
      return { label: 'Sedang Dikirim', tone: 'info' };
    case 'sent':
      return { label: 'Terkirim', tone: 'success' };
    case 'rate_limited':
      return { label: 'Cooldown 429', tone: 'warning' };
    case 'failed':
      return { label: 'Gagal', tone: 'danger' };
    case 'cancelled':
      return { label: 'Dibatalkan', tone: 'neutral' };
    default:
      return { label: status || 'Tidak Diketahui', tone: 'neutral' };
  }
}

export function getTelegramSeverityMeta(severity: string): TelegramBadgeMeta {
  switch (severity) {
    case 'critical':
      return { label: 'Kritis', tone: 'danger' };
    case 'warning':
      return { label: 'Peringatan', tone: 'warning' };
    default:
      return { label: 'Info', tone: 'neutral' };
  }
}

export function normalizeTelegramMinSeverity(raw?: string | null): TelegramSeverity {
  switch ((raw || '').trim().toLowerCase()) {
    case 'critical':
    case 'critical_only':
    case 'error':
      return 'critical';
    case 'warning':
    case 'warn':
    case 'warning_critical':
      return 'warning';
    default:
      return 'info';
  }
}

export const TELEGRAM_TOPIC_MIN_SEVERITY_OPTIONS: Array<{
  value: TelegramSeverity;
  label: string;
  description: string;
}> = [
  {
    value: 'info',
    label: 'Semua Level (Info+)',
    description: 'Terima semua event kategori terpilih (Info, Peringatan, dan Kritis).',
  },
  {
    value: 'warning',
    label: 'Peringatan & Kritis',
    description: 'Saring info rutin; hanya kirim event Peringatan dan Kritis.',
  },
  {
    value: 'critical',
    label: 'Hanya Kritis / Darurat',
    description: 'Hanya kirim insiden kritis (lockout, error sistem, backup gagal).',
  },
];

export function getTelegramTopicMinSeverityMeta(
  minSeverity?: string | null
): TelegramBadgeMeta & { description: string } {
  switch (normalizeTelegramMinSeverity(minSeverity)) {
    case 'critical':
      return {
        label: 'Min: Kritis',
        tone: 'danger',
        description: TELEGRAM_TOPIC_MIN_SEVERITY_OPTIONS[2].description,
      };
    case 'warning':
      return {
        label: 'Min: Peringatan',
        tone: 'warning',
        description: TELEGRAM_TOPIC_MIN_SEVERITY_OPTIONS[1].description,
      };
    default:
      return {
        label: 'Semua Level',
        tone: 'neutral',
        description: TELEGRAM_TOPIC_MIN_SEVERITY_OPTIONS[0].description,
      };
  }
}

export function formatIntervalSeconds(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 3500;
  const sec = safe / 1000;
  const maxPerMin = Math.floor(60000 / safe);
  return `${sec.toFixed(sec % 1 === 0 ? 0 : 1)} dtk/pesan · maks ${maxPerMin}/mnt`;
}

export function formatTelegramTimestamp(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return idx === 0 ? `${Math.round(val)} B` : `${val.toFixed(2)} ${units[idx]}`;
}

export function getBackupStatusMeta(status: string): TelegramBadgeMeta {
  switch (status) {
    case 'success':
      return { label: 'Sukses', tone: 'success' };
    case 'overdue':
      return { label: 'Terlambat SLA', tone: 'warning' };
    case 'failed':
      return { label: 'Gagal', tone: 'danger' };
    default:
      return { label: status || 'Tidak Diketahui', tone: 'neutral' };
  }
}

export function getBackupComplianceMeta(state: string): TelegramBadgeMeta {
  switch (state) {
    case 'healthy':
      return { label: 'Sesuai Jadwal', tone: 'success' };
    case 'overdue':
      return { label: 'Terlambat / Melewati Batas', tone: 'warning' };
    case 'failed':
      return { label: 'Backup Terakhir Gagal', tone: 'danger' };
    default:
      return { label: 'Menunggu Eksekusi Pertama', tone: 'info' };
  }
}

export function getBackupJobKindLabel(kind: string): string {
  switch (kind) {
    case 'pg_dump':
      return 'Backup Rutin PostgreSQL (pg_dump)';
    case 'pitr_basebackup':
      return 'Basebackup Fisik PITR (pg_basebackup)';
    case 'pitr_restore_drill':
      return 'Uji Restore PITR Offsite (R2)';
    case 'watchdog_sla':
      return 'Watchdog Jadwal Backup';
    default:
      return kind || '-';
  }
}

export const EMPTY_TELEGRAM_SUMMARY: TelegramLogsStatusSummary = {
  total: 0,
  queued: 0,
  processing: 0,
  sent: 0,
  rate_limited: 0,
  failed: 0,
  cancelled: 0,
};
