import { buildCookieSessionHeaders } from '../auth/cookieSession';
import {
  buildTelegramLogsQueryString,
  type DatabaseBackupCompliance,
  type DatabaseBackupPolicy,
  type DatabaseBackupRunsResponse,
  type TelegramBotItem,
  type TelegramChatType,
  type TelegramDispatchMode,
  type TelegramGroupItem,
  type TelegramLogFilterState,
  type TelegramOutboxLogsResponse,
  type TelegramOverviewResponse,
  type TelegramSeverity,
  type TelegramTopicItem,
} from './telegramAdminTypes';

export interface TelegramApiClientOptions {
  token?: string;
  onUnauthorized?: () => void;
  signal?: AbortSignal;
}

async function telegramRequest<T>(
  path: string,
  init: RequestInit,
  opts: TelegramApiClientOptions = {}
): Promise<T> {
  const headers = buildCookieSessionHeaders(
    {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
    opts.token
  );

  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    signal: opts.signal,
    headers,
  });

  if (res.status === 401) {
    opts.onUnauthorized?.();
    throw new Error('Sesi berakhir. Silakan masuk kembali.');
  }

  const payload = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: unknown;
  };

  if (!res.ok || payload.success === false) {
    throw new Error(payload.message || `Permintaan gagal (HTTP ${res.status}).`);
  }

  return payload as unknown as T;
}

export async function fetchTelegramOverview(
  opts: TelegramApiClientOptions
): Promise<TelegramOverviewResponse> {
  const res = await telegramRequest<{ data: TelegramOverviewResponse }>(
    '/api/admin/telegram/overview',
    { method: 'GET' },
    opts
  );
  return res.data;
}

export async function fetchTelegramLogs(
  filters: TelegramLogFilterState,
  opts: TelegramApiClientOptions
): Promise<TelegramOutboxLogsResponse> {
  const qs = buildTelegramLogsQueryString(filters);
  return telegramRequest<TelegramOutboxLogsResponse>(
    `/api/admin/telegram/logs?${qs}`,
    { method: 'GET' },
    opts
  );
}

export interface UpsertTelegramBotPayload {
  name: string;
  bot_token?: string;
  bot_username?: string;
  description?: string;
  is_active: boolean;
  verify_online?: boolean;
}

export async function createTelegramBot(
  payload: UpsertTelegramBotPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string; data: TelegramBotItem }> {
  return telegramRequest('/api/admin/telegram/bots', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, opts);
}

export async function updateTelegramBot(
  id: number,
  payload: UpsertTelegramBotPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string; data: TelegramBotItem }> {
  return telegramRequest(`/api/admin/telegram/bots/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, opts);
}

export async function verifyTelegramBot(
  id: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/bots/${id}/verify`, {
    method: 'POST',
  }, opts);
}

export async function deleteTelegramBot(
  id: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/bots/${id}`, {
    method: 'DELETE',
  }, opts);
}

export interface UpsertTelegramGroupPayload {
  default_bot_id: number;
  name: string;
  chat_id: string;
  chat_type: TelegramChatType;
  is_forum: boolean;
  min_interval_ms: number;
  is_active: boolean;
  auto_create_general_topic?: boolean;
  initial_event_categories?: string[];
}

export async function createTelegramGroup(
  payload: UpsertTelegramGroupPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string; data: TelegramGroupItem }> {
  return telegramRequest('/api/admin/telegram/groups', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, opts);
}

export async function updateTelegramGroup(
  id: number,
  payload: UpsertTelegramGroupPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/groups/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, opts);
}

export async function deleteTelegramGroup(
  id: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/groups/${id}`, {
    method: 'DELETE',
  }, opts);
}

export interface UpsertTelegramTopicPayload {
  group_id: number;
  bot_override_id?: number | null;
  clear_bot_override?: boolean;
  name: string;
  thread_id: number;
  event_categories: string[];
  dispatch_mode: TelegramDispatchMode;
  burst_window_sec: number;
  min_severity?: TelegramSeverity;
  is_active: boolean;
}

export async function createTelegramTopic(
  payload: UpsertTelegramTopicPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string; data: TelegramTopicItem }> {
  return telegramRequest('/api/admin/telegram/topics', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, opts);
}

export async function updateTelegramTopic(
  id: number,
  payload: UpsertTelegramTopicPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/topics/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, opts);
}

export async function deleteTelegramTopic(
  id: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/topics/${id}`, {
    method: 'DELETE',
  }, opts);
}

export async function sendTelegramTestMessage(
  payload: { topic_id: number; message: string },
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest('/api/admin/telegram/test-send', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, opts);
}

export async function importTelegramEnv(
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest('/api/admin/telegram/import-env', {
    method: 'POST',
  }, opts);
}

export async function retryTelegramLog(
  id: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/logs/${id}/retry`, {
    method: 'POST',
  }, opts);
}

export async function retryFailedTelegramLogs(
  scope: { bot_id?: number; group_id?: number; topic_id?: number },
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest('/api/admin/telegram/logs/retry-failed', {
    method: 'POST',
    body: JSON.stringify(scope),
  }, opts);
}

export async function cancelTelegramLog(
  id: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest(`/api/admin/telegram/logs/${id}/cancel`, {
    method: 'POST',
  }, opts);
}

export async function purgeTelegramLogs(
  olderThanDays: number,
  opts: TelegramApiClientOptions
): Promise<{ message: string }> {
  return telegramRequest('/api/admin/telegram/logs/purge', {
    method: 'POST',
    body: JSON.stringify({ older_than_days: olderThanDays }),
  }, opts);
}

export async function fetchTelegramBackupRuns(
  params: { page?: number; limit?: number; status?: string; jobKind?: string },
  opts: TelegramApiClientOptions
): Promise<DatabaseBackupRunsResponse> {
  const qs = new URLSearchParams();
  qs.set('page', String(Math.max(1, params.page ?? 1)));
  qs.set('limit', String(Math.min(100, Math.max(10, params.limit ?? 20))));
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.jobKind && params.jobKind !== 'all') qs.set('job_kind', params.jobKind);
  return telegramRequest<DatabaseBackupRunsResponse>(
    `/api/admin/telegram/backup-runs?${qs.toString()}`,
    { method: 'GET' },
    opts
  );
}

export interface UpdateBackupPolicyPayload {
  expected_interval_hours: number;
  grace_minutes: number;
  pitr_basebackup_interval_hours: number;
  notify_on_success: boolean;
  notify_on_failure: boolean;
  watchdog_enabled: boolean;
}

export async function updateTelegramBackupPolicy(
  payload: UpdateBackupPolicyPayload,
  opts: TelegramApiClientOptions
): Promise<{ message: string; data: DatabaseBackupPolicy; compliance: DatabaseBackupCompliance | null }> {
  return telegramRequest('/api/admin/telegram/backup-policy', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }, opts);
}

export async function triggerTelegramBackupCheck(
  sendReport: boolean,
  opts: TelegramApiClientOptions
): Promise<{ message: string; dispatched?: boolean; compliance: DatabaseBackupCompliance | null }> {
  return telegramRequest('/api/admin/telegram/backup-check', {
    method: 'POST',
    body: JSON.stringify({ send_report: sendReport }),
  }, opts);
}
