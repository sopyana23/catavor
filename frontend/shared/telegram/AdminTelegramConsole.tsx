import { PasswordInput } from '../auth/PasswordInput';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Edit3,
  Eye,
  Hash,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import './adminTelegramConsole.css';
import {
  cancelTelegramLog,
  createTelegramBot,
  createTelegramGroup,
  createTelegramTopic,
  deleteTelegramBot,
  deleteTelegramGroup,
  deleteTelegramTopic,
  fetchTelegramBackupRuns,
  fetchTelegramLogs,
  fetchTelegramOverview,
  importTelegramEnv,
  purgeTelegramLogs,
  retryFailedTelegramLogs,
  retryTelegramLog,
  sendTelegramTestMessage,
  triggerTelegramBackupCheck,
  updateTelegramBackupPolicy,
  updateTelegramBot,
  updateTelegramGroup,
  updateTelegramTopic,
  verifyTelegramBot,
} from './telegramAdminApi';
import {
  EMPTY_TELEGRAM_SUMMARY,
  formatBytes,
  formatIntervalSeconds,
  formatTelegramTimestamp,
  getBackupComplianceMeta,
  getBackupJobKindLabel,
  getBackupStatusMeta,
  getTelegramSeverityMeta,
  getTelegramStatusMeta,
  getTelegramTopicMinSeverityMeta,
  normalizeTelegramMinSeverity,
  TELEGRAM_TOPIC_MIN_SEVERITY_OPTIONS,
  validateBotTokenFormat,
  validateTelegramChatId,
  type DatabaseBackupCompliance,
  type DatabaseBackupRunItem,
  type TelegramBotItem,
  type TelegramChatType,
  type TelegramDispatchMode,
  type TelegramGroupItem,
  type TelegramLogFilterState,
  type TelegramOutboxLogItem,
  type TelegramOutboxStatus,
  type TelegramOverviewResponse,
  type TelegramScopeMode,
  type TelegramSeverity,
  type TelegramTopicItem,
  type TelegramWorkspaceTab,
} from './telegramAdminTypes';
import { TelegramOverlay } from './TelegramOverlay';

export interface MobileSelectOptionLike {
  value: string;
  label: string;
  description?: string;
}

export interface AdminTelegramConsoleProps {
  device: 'desktop' | 'tablet' | 'mobile';
  token: string;
  canManage: boolean;
  isDark: boolean;
  revision?: number;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  onUnauthorized?: () => void;
  useBackHandler?: (opts: { isOpen: boolean; onClose: () => void; modalId?: string }) => void;
  MobileSheetStackComponent?: React.ComponentType<{ isDark?: boolean; children: React.ReactNode }>;
  renderMobileSelect?: (props: {
    value: string;
    onChange: (value: string) => void;
    options: MobileSelectOptionLike[];
    title: string;
    placeholder?: string;
    ariaLabel?: string;
  }) => React.ReactNode;
}

const DEFAULT_FILTER_STATE: TelegramLogFilterState = {
  scopeMode: 'all',
  selectedBotId: null,
  selectedGroupId: null,
  selectedTopicId: null,
  status: 'all',
  eventCategory: 'all',
  q: '',
  page: 1,
  limit: 25,
};

interface BotFormState {
  id: number | null;
  name: string;
  botToken: string;
  botUsername: string;
  description: string;
  isActive: boolean;
  verifyOnline: boolean;
}

interface GroupFormState {
  id: number | null;
  defaultBotId: string;
  name: string;
  chatId: string;
  chatType: TelegramChatType;
  isForum: boolean;
  minIntervalMs: string;
  isActive: boolean;
  autoCreateGeneralTopic: boolean;
}

interface TopicFormState {
  id: number | null;
  groupId: string;
  botOverrideId: string;
  name: string;
  threadId: string;
  eventCategories: string[];
  dispatchMode: TelegramDispatchMode;
  burstWindowSec: string;
  minSeverity: TelegramSeverity;
  isActive: boolean;
}

interface ConfirmDeleteState {
  kind: 'bot' | 'group' | 'topic';
  id: number;
  name: string;
}

export const AdminTelegramConsole: React.FC<AdminTelegramConsoleProps> = ({
  device,
  token,
  canManage,
  isDark,
  revision = 0,
  onToast,
  onUnauthorized,
  useBackHandler,
  MobileSheetStackComponent,
  renderMobileSelect,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<TelegramWorkspaceTab>('monitoring');
  const [overview, setOverview] = useState<TelegramOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [nowSnapshotMs, setNowSnapshotMs] = useState(() => Date.now());

  const [filters, setFilters] = useState<TelegramLogFilterState>(DEFAULT_FILTER_STATE);
  const [searchInput, setSearchInput] = useState('');
  const [jumpPageInput, setJumpPageInput] = useState('');

  const [logs, setLogs] = useState<TelegramOutboxLogItem[]>([]);
  const [logsPagination, setLogsPagination] = useState({ page: 1, limit: 25, total: 0, total_pages: 1 });
  const [logsSummary, setLogsSummary] = useState(EMPTY_TELEGRAM_SUMMARY);
  const [manualLogsLoading, setLogsLoading] = useState(false);

  const [selectedLog, setSelectedLog] = useState<TelegramOutboxLogItem | null>(null);
  const [isTabletWide, setIsTabletWide] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 880 : true
  );

  // Action states
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Database Backup Monitoring & Policy states
  const [backupRuns, setBackupRuns] = useState<DatabaseBackupRunItem[]>([]);
  const [backupRunsPagination, setBackupRunsPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [backupCompliance, setBackupCompliance] = useState<DatabaseBackupCompliance | null>(null);
  const [backupRunsLoading, setBackupRunsLoading] = useState(false);
  const [backupFilterStatus, setBackupFilterStatus] = useState<string>('all');
  const [backupFilterKind, setBackupFilterKind] = useState<string>('all');
  const [backupPage, setBackupPage] = useState(1);
  const [backupPolicyDraft, setBackupPolicyDraft] = useState({
    expected_interval_hours: '6',
    grace_minutes: '60',
    pitr_basebackup_interval_hours: '24',
    notify_on_success: true,
    notify_on_failure: true,
    watchdog_enabled: true,
  });

  // Modals / Bottom Sheets
  const [botForm, setBotForm] = useState<BotFormState | null>(null);
  const [groupForm, setGroupForm] = useState<GroupFormState | null>(null);
  const [topicForm, setTopicForm] = useState<TopicFormState | null>(null);
  const [testModal, setTestModal] = useState<{ topicId: string; message: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const onToastRef = useRef(onToast);
  const onUnauthorizedRef = useRef(onUnauthorized);
  useEffect(() => {
    onToastRef.current = onToast;
    onUnauthorizedRef.current = onUnauthorized;
  });

  useEffect(() => {
    if (device !== 'tablet' || typeof window === 'undefined') return;
    const onResize = () => setIsTabletWide(window.innerWidth >= 880);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [device]);

  const toast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    onToastRef.current?.(msg, type);
  }, []);

  const apiOpts = useCallback(
    (signal?: AbortSignal) => ({
      token,
      signal,
      onUnauthorized: () => onUnauthorizedRef.current?.(),
    }),
    [token]
  );

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      setOverviewLoading(true);
      setOverviewError(null);
      try {
        const data = await fetchTelegramOverview(apiOpts(signal));
        setOverview(data);
        setNowSnapshotMs(Date.now());
        if (data.backup_compliance) {
          setBackupCompliance(data.backup_compliance);
          const pol = data.backup_compliance.policy;
          setBackupPolicyDraft({
            expected_interval_hours: String(pol.expected_interval_hours),
            grace_minutes: String(pol.grace_minutes),
            pitr_basebackup_interval_hours: String(pol.pitr_basebackup_interval_hours),
            notify_on_success: Boolean(pol.notify_on_success),
            notify_on_failure: Boolean(pol.notify_on_failure),
            watchdog_enabled: Boolean(pol.watchdog_enabled),
          });
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Gagal memuat konfigurasi Bot Telegram.';
        setOverviewError(msg);
      } finally {
        setOverviewLoading(false);
      }
    },
    [apiOpts]
  );

  const loadLogs = useCallback(
    async (activeFilters: TelegramLogFilterState, signal?: AbortSignal) => {
      setLogsLoading(true);
      try {
        const res = await fetchTelegramLogs(activeFilters, apiOpts(signal));
        setLogs(Array.isArray(res.data) ? res.data : []);
        setLogsPagination(res.pagination || { page: 1, limit: activeFilters.limit, total: 0, total_pages: 1 });
        setLogsSummary(res.summary_by_status || EMPTY_TELEGRAM_SUMMARY);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        toast(err instanceof Error ? err.message : 'Gagal memuat log antrean Telegram.', 'error');
      } finally {
        setLogsLoading(false);
      }
    },
    [apiOpts, toast]
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    fetchTelegramOverview(apiOpts(controller.signal))
      .then((data) => {
        if (!active) return;
        setOverview(data);
        setOverviewError(null);
        setNowSnapshotMs(Date.now());
        if (data.backup_compliance) {
          setBackupCompliance(data.backup_compliance);
          const pol = data.backup_compliance.policy;
          setBackupPolicyDraft({
            expected_interval_hours: String(pol.expected_interval_hours),
            grace_minutes: String(pol.grace_minutes),
            pitr_basebackup_interval_hours: String(pol.pitr_basebackup_interval_hours),
            notify_on_success: Boolean(pol.notify_on_success),
            notify_on_failure: Boolean(pol.notify_on_failure),
            watchdog_enabled: Boolean(pol.watchdog_enabled),
          });
        }
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setOverviewError(err instanceof Error ? err.message : 'Gagal memuat konfigurasi Bot Telegram.');
      })
      .finally(() => {
        if (active) setOverviewLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [apiOpts, revision]);

  // Debounce search query into filter state
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) => (prev.q === searchInput ? prev : { ...prev, q: searchInput, page: 1 }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Compute effective entity filter with automatic first-entity fallback when scopeMode is group/topic/bot
  const effectiveFilters = useMemo<TelegramLogFilterState>(() => {
    const groups = overview?.groups ?? [];
    const topics = overview?.topics ?? [];
    const bots = overview?.bots ?? [];
    if (filters.scopeMode === 'group') {
      const valid = groups.some((g) => g.id === filters.selectedGroupId);
      return {
        ...filters,
        selectedGroupId: valid ? filters.selectedGroupId : (groups[0]?.id ?? null),
      };
    }
    if (filters.scopeMode === 'topic') {
      const valid = topics.some((t) => t.id === filters.selectedTopicId);
      return {
        ...filters,
        selectedTopicId: valid ? filters.selectedTopicId : (topics[0]?.id ?? null),
      };
    }
    if (filters.scopeMode === 'bot') {
      const valid = bots.some((b) => b.id === filters.selectedBotId);
      return {
        ...filters,
        selectedBotId: valid ? filters.selectedBotId : (bots[0]?.id ?? null),
      };
    }
    return filters;
  }, [filters, overview]);

  const logRequest = useMemo(() => ({ effectiveFilters, revision }), [effectiveFilters, revision]);
  const [settledRequest, setSettledRequest] = useState<typeof logRequest | null>(null);
  const logsLoading = manualLogsLoading || settledRequest !== logRequest;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    fetchTelegramLogs(effectiveFilters, apiOpts(controller.signal))
      .then((res) => {
        if (!active) return;
        setLogs(Array.isArray(res.data) ? res.data : []);
        setLogsPagination(res.pagination || { page: 1, limit: effectiveFilters.limit, total: 0, total_pages: 1 });
        setLogsSummary(res.summary_by_status || EMPTY_TELEGRAM_SUMMARY);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        toast(err instanceof Error ? err.message : 'Gagal memuat log antrean Telegram.', 'error');
      })
      .finally(() => {
        if (active) setSettledRequest(logRequest);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [logRequest, apiOpts, effectiveFilters, revision, toast]);

  const loadBackupRuns = useCallback(
    async (pageNum: number, statusVal: string, kindVal: string, signal?: AbortSignal) => {
      setBackupRunsLoading(true);
      try {
        const res = await fetchTelegramBackupRuns(
          { page: pageNum, limit: 20, status: statusVal, jobKind: kindVal },
          apiOpts(signal)
        );
        setBackupRuns(Array.isArray(res.data) ? res.data : []);
        setBackupRunsPagination(res.pagination || { page: pageNum, limit: 20, total: 0, total_pages: 1 });
        if (res.compliance) {
          setBackupCompliance(res.compliance);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        toast(err instanceof Error ? err.message : 'Gagal memuat riwayat backup database.', 'error');
      } finally {
        setBackupRunsLoading(false);
      }
    },
    [apiOpts, toast]
  );

  useEffect(() => {
    if (workspaceTab !== 'backups') return;
    const controller = new AbortController();
    let active = true;
    fetchTelegramBackupRuns(
      { page: backupPage, limit: 20, status: backupFilterStatus, jobKind: backupFilterKind },
      apiOpts(controller.signal)
    )
      .then((res) => {
        if (!active) return;
        setBackupRuns(Array.isArray(res.data) ? res.data : []);
        setBackupRunsPagination(res.pagination || { page: backupPage, limit: 20, total: 0, total_pages: 1 });
        if (res.compliance) {
          setBackupCompliance(res.compliance);
        }
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        toast(err instanceof Error ? err.message : 'Gagal memuat riwayat backup database.', 'error');
      })
      .finally(() => {
        if (active) setBackupRunsLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [apiOpts, backupFilterKind, backupFilterStatus, backupPage, revision, toast, workspaceTab]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadOverview(),
      loadLogs(effectiveFilters),
      ...(workspaceTab === 'backups' ? [loadBackupRuns(backupPage, backupFilterStatus, backupFilterKind)] : []),
    ]);
  }, [backupFilterKind, backupFilterStatus, backupPage, effectiveFilters, loadBackupRuns, loadLogs, loadOverview, workspaceTab]);

  const bots = useMemo(() => overview?.bots ?? [], [overview]);
  const groups = useMemo(() => overview?.groups ?? [], [overview]);
  const topics = useMemo(() => overview?.topics ?? [], [overview]);
  const eventCatalog = useMemo(() => overview?.event_catalog ?? [], [overview]);
  const metrics = overview?.metrics;

  const topicsByGroup = useMemo(() => {
    const map = new Map<number, TelegramTopicItem[]>();
    for (const t of topics) {
      const list = map.get(t.group_id) ?? [];
      list.push(t);
      map.set(t.group_id, list);
    }
    return map;
  }, [topics]);

  // For Tablet Wide master-detail, default right pane to the first log item if nothing explicitly chosen
  const activeTabletInspectorLog = useMemo(() => {
    if (selectedLog && logs.some((l) => l.id === selectedLog.id)) {
      return logs.find((l) => l.id === selectedLog.id) ?? selectedLog;
    }
    return logs[0] ?? null;
  }, [logs, selectedLog]);

  // Accessible arrow-key navigation for single-row [role="tablist"]
  const handleTablistKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const tabButtons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])')
    );
    if (tabButtons.length === 0) return;
    const currentIdx = tabButtons.findIndex((btn) => btn === document.activeElement);
    if (currentIdx === -1) return;

    e.preventDefault();
    let nextIdx = currentIdx;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabButtons.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabButtons.length) % tabButtons.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabButtons.length - 1;

    tabButtons[nextIdx]?.focus();
    tabButtons[nextIdx]?.click();
  };

  // --- Form Openers ---
  const openCreateBot = () => {
    setFormError(null);
    setBotForm({
      id: null,
      name: '',
      botToken: '',
      botUsername: '',
      description: '',
      isActive: true,
      verifyOnline: false,
    });
  };

  const openEditBot = (bot: TelegramBotItem) => {
    setFormError(null);
    setBotForm({
      id: bot.id,
      name: bot.name,
      botToken: '',
      botUsername: bot.bot_username,
      description: bot.description,
      isActive: bot.is_active,
      verifyOnline: false,
    });
  };

  const openCreateGroup = () => {
    if (bots.length === 0) {
      toast('Tambahkan minimal 1 Bot Telegram terlebih dahulu sebelum menambahkan grup.', 'info');
      setWorkspaceTab('bots');
      openCreateBot();
      return;
    }
    setFormError(null);
    setGroupForm({
      id: null,
      defaultBotId: String(bots[0].id),
      name: '',
      chatId: '',
      chatType: 'supergroup',
      isForum: true,
      minIntervalMs: '3500',
      isActive: true,
      autoCreateGeneralTopic: true,
    });
  };

  const openEditGroup = (grp: TelegramGroupItem) => {
    setFormError(null);
    setGroupForm({
      id: grp.id,
      defaultBotId: String(grp.default_bot_id),
      name: grp.name,
      chatId: grp.chat_id,
      chatType: grp.chat_type || 'supergroup',
      isForum: grp.is_forum,
      minIntervalMs: String(grp.min_interval_ms || 3500),
      isActive: grp.is_active,
      autoCreateGeneralTopic: false,
    });
  };

  const openCreateTopic = (presetGroupId?: number, presetBackupOnly = false) => {
    if (groups.length === 0) {
      toast('Tambahkan minimal 1 Grup Telegram terlebih dahulu sebelum menambahkan topik.', 'info');
      openCreateGroup();
      return;
    }
    setFormError(null);
    setTopicForm({
      id: null,
      groupId: String(presetGroupId ?? groups[0].id),
      botOverrideId: '0',
      name: presetBackupOnly ? 'Backup Database' : '',
      threadId: '0',
      eventCategories: presetBackupOnly ? ['database_backup'] : ['transaction', 'system_error'],
      dispatchMode: presetBackupOnly ? 'instant_paced' : 'smart_digest',
      burstWindowSec: '20',
      minSeverity: 'info',
      isActive: true,
    });
  };

  const openEditTopic = (topic: TelegramTopicItem) => {
    setFormError(null);
    setTopicForm({
      id: topic.id,
      groupId: String(topic.group_id),
      botOverrideId: topic.bot_override_id ? String(topic.bot_override_id) : '0',
      name: topic.name,
      threadId: String(topic.thread_id),
      eventCategories: [...topic.event_categories],
      dispatchMode: topic.dispatch_mode || 'smart_digest',
      burstWindowSec: String(topic.burst_window_sec || 20),
      minSeverity: normalizeTelegramMinSeverity(topic.min_severity),
      isActive: topic.is_active,
    });
  };

  const openTestSend = (presetTopicId?: number) => {
    if (topics.length === 0) {
      toast('Buat minimal 1 Topik routing sebelum mengirim pesan uji coba.', 'info');
      setWorkspaceTab('routing');
      return;
    }
    setFormError(null);
    setTestModal({
      topicId: String(presetTopicId ?? topics[0].id),
      message: '',
    });
  };

  // --- Mutations ---
  const handleSaveBot = async () => {
    if (!botForm) return;
    if (!botForm.name.trim()) {
      setFormError('Nama bot wajib diisi.');
      return;
    }
    if (botForm.id === null || botForm.botToken.trim() !== '') {
      const tokenErr = validateBotTokenFormat(botForm.botToken);
      if (tokenErr) {
        setFormError(tokenErr);
        return;
      }
    }
    setFormError(null);
    setBusyAction('save-bot');
    try {
      const payload = {
        name: botForm.name.trim(),
        bot_token: botForm.botToken.trim() || undefined,
        bot_username: botForm.botUsername.trim().replace(/^@/, ''),
        description: botForm.description.trim(),
        is_active: botForm.isActive,
        verify_online: botForm.verifyOnline,
      };
      const res =
        botForm.id === null
          ? await createTelegramBot(payload, apiOpts())
          : await updateTelegramBot(botForm.id, payload, apiOpts());
      toast(res.message, 'success');
      setBotForm(null);
      await refreshAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan bot Telegram.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyBot = async (botId: number) => {
    setBusyAction(`verify-bot-${botId}`);
    try {
      const res = await verifyTelegramBot(botId, apiOpts());
      toast(res.message, 'success');
      await loadOverview();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Verifikasi token gagal.', 'error');
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveGroup = async () => {
    if (!groupForm) return;
    if (!groupForm.name.trim()) {
      setFormError('Nama grup wajib diisi.');
      return;
    }
    const chatErr = validateTelegramChatId(groupForm.chatId);
    if (chatErr) {
      setFormError(chatErr);
      return;
    }
    const defaultBotId = Number(groupForm.defaultBotId);
    if (!defaultBotId) {
      setFormError('Pilih bot default untuk grup ini.');
      return;
    }
    const minIntervalMs = Number(groupForm.minIntervalMs) || 3500;
    setFormError(null);
    setBusyAction('save-group');
    try {
      const payload = {
        default_bot_id: defaultBotId,
        name: groupForm.name.trim(),
        chat_id: groupForm.chatId.trim(),
        chat_type: groupForm.chatType,
        is_forum: groupForm.isForum,
        min_interval_ms: Math.min(60000, Math.max(1500, minIntervalMs)),
        is_active: groupForm.isActive,
        auto_create_general_topic: groupForm.id === null ? groupForm.autoCreateGeneralTopic : false,
      };
      const res =
        groupForm.id === null
          ? await createTelegramGroup(payload, apiOpts())
          : await updateTelegramGroup(groupForm.id, payload, apiOpts());
      toast(res.message, 'success');
      setGroupForm(null);
      await refreshAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan grup Telegram.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveTopic = async () => {
    if (!topicForm) return;
    if (!topicForm.name.trim()) {
      setFormError('Nama topik wajib diisi.');
      return;
    }
    const groupId = Number(topicForm.groupId);
    if (!groupId) {
      setFormError('Pilih grup induk untuk topik ini.');
      return;
    }
    const threadId = Math.max(0, Number.parseInt(topicForm.threadId || '0', 10) || 0);
    const burstWindowSec = Math.min(300, Math.max(5, Number.parseInt(topicForm.burstWindowSec || '20', 10) || 20));
    const overrideNum = Number(topicForm.botOverrideId || '0');

    setFormError(null);
    setBusyAction('save-topic');
    try {
      const payload = {
        group_id: groupId,
        bot_override_id: overrideNum > 0 ? overrideNum : null,
        clear_bot_override: overrideNum === 0,
        name: topicForm.name.trim(),
        thread_id: threadId,
        event_categories: topicForm.eventCategories,
        dispatch_mode: topicForm.dispatchMode,
        burst_window_sec: burstWindowSec,
        min_severity: topicForm.minSeverity,
        is_active: topicForm.isActive,
      };
      const res =
        topicForm.id === null
          ? await createTelegramTopic(payload, apiOpts())
          : await updateTelegramTopic(topicForm.id, payload, apiOpts());
      toast(res.message, 'success');
      setTopicForm(null);
      await refreshAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan topik Telegram.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyAction('confirm-delete');
    try {
      let res: { message: string };
      if (confirmDelete.kind === 'bot') {
        res = await deleteTelegramBot(confirmDelete.id, apiOpts());
      } else if (confirmDelete.kind === 'group') {
        res = await deleteTelegramGroup(confirmDelete.id, apiOpts());
      } else {
        res = await deleteTelegramTopic(confirmDelete.id, apiOpts());
      }
      toast(res.message, 'success');
      setConfirmDelete(null);
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendTest = async () => {
    if (!testModal) return;
    const tid = Number(testModal.topicId);
    if (!tid) {
      setFormError('Pilih topik tujuan terlebih dahulu.');
      return;
    }
    setFormError(null);
    setBusyAction('test-send');
    try {
      const res = await sendTelegramTestMessage({ topic_id: tid, message: testModal.message.trim() }, apiOpts());
      toast(res.message, 'success');
      setTestModal(null);
      setWorkspaceTab('monitoring');
      await refreshAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengirim pesan tes.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportEnv = async () => {
    setBusyAction('import-env');
    try {
      const res = await importTelegramEnv(apiOpts());
      toast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengimpor konfigurasi .env.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRetryLog = async (logId: number) => {
    setBusyAction(`retry-${logId}`);
    try {
      const res = await retryTelegramLog(logId, apiOpts());
      toast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menjadwalkan ulang log.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelLog = async (logId: number) => {
    setBusyAction(`cancel-${logId}`);
    try {
      const res = await cancelTelegramLog(logId, apiOpts());
      toast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal membatalkan log.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRetryFailedScoped = async () => {
    setBusyAction('retry-failed');
    try {
      const scope: { bot_id?: number; group_id?: number; topic_id?: number } = {};
      if (effectiveFilters.scopeMode === 'bot' && effectiveFilters.selectedBotId) {
        scope.bot_id = effectiveFilters.selectedBotId;
      } else if (effectiveFilters.scopeMode === 'group' && effectiveFilters.selectedGroupId) {
        scope.group_id = effectiveFilters.selectedGroupId;
      } else if (effectiveFilters.scopeMode === 'topic' && effectiveFilters.selectedTopicId) {
        scope.topic_id = effectiveFilters.selectedTopicId;
      }
      const res = await retryFailedTelegramLogs(scope, apiOpts());
      toast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengulang log gagal.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePurgeOld = async () => {
    setBusyAction('purge-logs');
    try {
      const res = await purgeTelegramLogs(metrics?.retention_days || 30, apiOpts());
      toast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal membersihkan log lama.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveBackupPolicy = async () => {
    setBusyAction('save-backup-policy');
    try {
      const res = await updateTelegramBackupPolicy(
        {
          expected_interval_hours: Math.min(168, Math.max(1, Number.parseInt(backupPolicyDraft.expected_interval_hours, 10) || 6)),
          grace_minutes: Math.min(720, Math.max(5, Number.parseInt(backupPolicyDraft.grace_minutes, 10) || 60)),
          pitr_basebackup_interval_hours: Math.min(336, Math.max(6, Number.parseInt(backupPolicyDraft.pitr_basebackup_interval_hours, 10) || 24)),
          notify_on_success: backupPolicyDraft.notify_on_success,
          notify_on_failure: backupPolicyDraft.notify_on_failure,
          watchdog_enabled: backupPolicyDraft.watchdog_enabled,
        },
        apiOpts()
      );
      if (res.compliance) {
        setBackupCompliance(res.compliance);
      }
      toast(res.message, 'success');
      await loadOverview();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan aturan pemantauan backup.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTriggerBackupCheck = async (sendReport: boolean) => {
    const key = sendReport ? 'backup-report' : 'backup-check';
    setBusyAction(key);
    try {
      const res = await triggerTelegramBackupCheck(sendReport, apiOpts());
      if (res.compliance) {
        setBackupCompliance(res.compliance);
      }
      toast(res.message, 'success');
      await refreshAll();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal memeriksa kepatuhan backup database.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  // --- Adaptive Select Renderer (ZERO native <select> on Mobile!) ---
  const renderAdaptiveSelect = (opts: {
    value: string;
    onChange: (val: string) => void;
    options: MobileSelectOptionLike[];
    title: string;
    placeholder?: string;
    ariaLabel: string;
    id?: string;
  }) => {
    if (device === 'mobile' && renderMobileSelect) {
      return renderMobileSelect({
        value: opts.value,
        onChange: opts.onChange,
        options: opts.options,
        title: opts.title,
        placeholder: opts.placeholder,
        ariaLabel: opts.ariaLabel,
      });
    }
    if (device === 'mobile') {
      // Touch-friendly pill list fallback (still zero native <select>)
      return (
        <div className="tg-pills-row" role="group" aria-label={opts.ariaLabel}>
          {opts.options.map((o) => (
            <button
              key={o.value}
              type="button"
              className="tg-pill"
              aria-pressed={opts.value === o.value}
              onClick={() => opts.onChange(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      );
    }
    return (
      <select
        id={opts.id}
        className="tg-select"
        aria-label={opts.ariaLabel}
        value={opts.value}
        onChange={(e) => opts.onChange(e.target.value)}
      >
        {opts.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  };

  // --- Reusable Log Detail Body (for Desktop/Mobile modal & Tablet Right Inspector) ---
  const renderLogDetailBody = (item: TelegramOutboxLogItem) => {
    const statusMeta = getTelegramStatusMeta(item.status);
    const sevMeta = getTelegramSeverityMeta(item.severity);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
          <span className={`tg-badge tg-badge-${statusMeta.tone}`}>{statusMeta.label}</span>
          <span className={`tg-badge tg-badge-${sevMeta.tone}`}>{sevMeta.label}</span>
          <span className="tg-badge tg-badge-neutral">{item.event_category_label}</span>
          {item.batch_count > 1 && (
            <span className="tg-badge tg-badge-info">Digest Anti-Spam x{item.batch_count}</span>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: device === 'mobile' ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            gap: '0.55rem',
            fontSize: '0.78rem',
            background: 'var(--tg-surface-alt)',
            border: '1px solid var(--tg-border)',
            borderRadius: '0.7rem',
            padding: '0.75rem',
          }}
        >
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>ID & Event Key</div>
            <div className="tg-mono" style={{ fontWeight: 700 }}>
              #{item.id} · {item.event_key || '-'}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>Bot Pengirim</div>
            <div style={{ fontWeight: 600 }}>
              {item.bot_name_snapshot || '-'}
              {item.bot_username_snapshot ? ` (@${item.bot_username_snapshot})` : ''}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>Grup & Chat ID</div>
            <div style={{ fontWeight: 600 }}>
              {item.group_name_snapshot || '-'} <span className="tg-mono">({item.chat_id_snapshot})</span>
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>Topik & Thread</div>
            <div style={{ fontWeight: 600 }}>
              {item.topic_name_snapshot || 'General'} · Thread #{item.thread_id_snapshot}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>Tercatat di DB</div>
            <div>{formatTelegramTimestamp(item.created_at)}</div>
          </div>
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>
              {item.sent_at ? 'Terkirim ke Telegram' : 'Jadwal Kirim (Anti-Spam)'}
            </div>
            <div>{formatTelegramTimestamp(item.sent_at || item.scheduled_at)}</div>
          </div>
          <div>
            <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>Percobaan & HTTP</div>
            <div className="tg-mono">
              {item.attempts}/{item.max_attempts} · HTTP {item.http_status || '-'}
              {item.telegram_message_id > 0 ? ` · msg #${item.telegram_message_id}` : ''}
            </div>
          </div>
          {item.retry_after_sec > 0 && (
            <div>
              <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.7rem' }}>Cooldown Telegram 429</div>
              <div style={{ fontWeight: 700, color: 'var(--tg-warning-fg)' }}>
                Tunggu {item.retry_after_sec} detik
              </div>
            </div>
          )}
        </div>

        {item.last_error && (
          <div
            style={{
              padding: '0.7rem 0.85rem',
              borderRadius: '0.65rem',
              background: 'var(--tg-danger-bg)',
              color: 'var(--tg-danger-fg)',
              fontSize: '0.78rem',
              lineHeight: 1.45,
            }}
          >
            <strong>Catatan Error Terakhir:</strong> {item.last_error}
          </div>
        )}

        <div>
          <div className="tg-field-label" style={{ marginBottom: '0.35rem' }}>
            Isi Pesan Outbox
          </div>
          <pre className="tg-message-pre">{item.message_text}</pre>
        </div>

        {Array.isArray(item.batch_items) && item.batch_items.length > 0 && (
          <div>
            <div className="tg-field-label" style={{ marginBottom: '0.35rem' }}>
              Rincian Kejadian Diringkas ({item.batch_count} kejadian)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {item.batch_items.map((bi, idx) => (
                <div
                  key={`${bi.at}-${idx}`}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.55rem',
                    background: 'var(--tg-surface)',
                    border: '1px solid var(--tg-border)',
                    fontSize: '0.77rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontWeight: 700 }}>
                    <span>{bi.title}</span>
                    <span className="tg-mono" style={{ color: 'var(--tg-text-muted)' }}>
                      {bi.at}
                    </span>
                  </div>
                  <div style={{ color: 'var(--tg-text-secondary)', marginTop: '0.18rem' }}>{bi.summary}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- Dynamic Entity Filter Tabs for Monitoring ---
  const renderDynamicEntityTabs = () => {
    if (effectiveFilters.scopeMode === 'all') return null;

    if (effectiveFilters.scopeMode === 'group') {
      if (groups.length === 0) {
        return (
          <div className="tg-field-help">
            Belum ada grup Telegram terdaftar. Tambahkan grup di tab Grup &amp; Topik Routing.
          </div>
        );
      }
      return (
        <div
          className="tg-tablist"
          role="tablist"
          aria-label="Filter log berdasarkan grup Telegram"
          onKeyDown={handleTablistKeyDown}
        >
          {groups.map((grp) => {
            const selected = effectiveFilters.selectedGroupId === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                role="tab"
                className="tg-tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, scopeMode: 'group', selectedGroupId: grp.id, page: 1 }))
                }
              >
                <Users size={15} strokeWidth={1.75} />
                <span>{grp.name}</span>
                <span className="tg-tab-count">{grp.queued_count > 0 ? `${grp.queued_count} antri` : grp.sent_24h}</span>
              </button>
            );
          })}
        </div>
      );
    }

    if (effectiveFilters.scopeMode === 'topic') {
      if (topics.length === 0) {
        return (
          <div className="tg-field-help">
            Belum ada topik Telegram terdaftar. Tambahkan topik di tab Grup &amp; Topik Routing.
          </div>
        );
      }
      return (
        <div
          className="tg-tablist"
          role="tablist"
          aria-label="Filter log berdasarkan topik Telegram"
          onKeyDown={handleTablistKeyDown}
        >
          {topics.map((topic) => {
            const selected = effectiveFilters.selectedTopicId === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                role="tab"
                className="tg-tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, scopeMode: 'topic', selectedTopicId: topic.id, page: 1 }))
                }
              >
                <Hash size={15} strokeWidth={1.75} />
                <span>
                  {topic.name} · {topic.group_name}
                </span>
                <span className="tg-tab-count">
                  {topic.queued_count > 0 ? `${topic.queued_count} antri` : topic.sent_24h}
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (bots.length === 0) {
      return (
        <div className="tg-field-help">
          Belum ada bot Telegram terdaftar. Daftarkan bot di tab Daftar Bot Telegram.
        </div>
      );
    }
    return (
      <div
        className="tg-tablist"
        role="tablist"
        aria-label="Filter log berdasarkan bot Telegram"
        onKeyDown={handleTablistKeyDown}
      >
        {bots.map((bot) => {
          const selected = effectiveFilters.selectedBotId === bot.id;
          return (
            <button
              key={bot.id}
              type="button"
              role="tab"
              className="tg-tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() =>
                setFilters((prev) => ({ ...prev, scopeMode: 'bot', selectedBotId: bot.id, page: 1 }))
              }
            >
              <Bot size={15} strokeWidth={1.75} />
              <span>{bot.name}</span>
              <span className="tg-tab-count">{bot.queued_count > 0 ? `${bot.queued_count} antri` : bot.sent_24h}</span>
            </button>
          );
        })}
      </div>
    );
  };

  // --- Pagination Renderers (Device-Native per AGENTS.md 7C) ---
  const renderPagination = () => {
    const { page, limit, total, total_pages: totalPages } = logsPagination;
    const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(total, page * limit);

    if (device === 'desktop') {
      const pageNumbers: number[] = [];
      const from = Math.max(1, page - 2);
      const to = Math.min(totalPages, page + 2);
      for (let i = from; i <= to; i++) pageNumbers.push(i);

      return (
        <div className="tg-pagination">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span>
              Menampilkan <strong>{startItem}</strong> – <strong>{endItem}</strong> dari{' '}
              <strong>{total}</strong> log
            </span>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span>Baris:</span>
              <select
                className="tg-select"
                aria-label="Jumlah baris per halaman"
                value={String(limit)}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, limit: Number(e.target.value), page: 1 }))
                }
                style={{ width: 'auto', minHeight: 34, padding: '0.25rem 0.55rem' }}
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tg-btn tg-btn-sm"
              disabled={page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: 1 }))}
            >
              Awal
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-sm"
              disabled={page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
            >
              Sebelumnya
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                className={`tg-btn tg-btn-sm ${num === page ? 'tg-btn-primary' : ''}`}
                aria-current={num === page ? 'page' : undefined}
                onClick={() => setFilters((prev) => ({ ...prev, page: num }))}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              className="tg-btn tg-btn-sm"
              disabled={page >= totalPages}
              onClick={() => setFilters((prev) => ({ ...prev, page: Math.min(totalPages, prev.page + 1) }))}
            >
              Selanjutnya
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-sm"
              disabled={page >= totalPages}
              onClick={() => setFilters((prev) => ({ ...prev, page: totalPages }))}
            >
              Akhir
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number.parseInt(jumpPageInput, 10);
                if (Number.isFinite(parsed) && parsed >= 1 && parsed <= totalPages) {
                  setFilters((prev) => ({ ...prev, page: parsed }));
                  setJumpPageInput('');
                }
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginLeft: '0.25rem' }}
            >
              <input
                type="number"
                min={1}
                max={totalPages}
                className="tg-input"
                aria-label="Lompat ke halaman"
                placeholder="Hal..."
                value={jumpPageInput}
                onChange={(e) => setJumpPageInput(e.target.value)}
                style={{ width: 68, minHeight: 34, padding: '0.25rem 0.45rem' }}
              />
              <button type="submit" className="tg-btn tg-btn-sm">
                Buka
              </button>
            </form>
          </div>
        </div>
      );
    }

    // Tablet & Mobile: Touch-friendly compact 1-line pager (>= 44px touch targets)
    return (
      <div className="tg-pagination">
        <button
          type="button"
          className="tg-btn"
          disabled={page <= 1}
          onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
        >
          Sebelumnya
        </button>
        <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          Hal {page} / {totalPages} ({total})
        </span>
        <button
          type="button"
          className="tg-btn"
          disabled={page >= totalPages}
          onClick={() => setFilters((prev) => ({ ...prev, page: Math.min(totalPages, prev.page + 1) }))}
        >
          Berikutnya
        </button>
      </div>
    );
  };

  const categoryFilterOptions: MobileSelectOptionLike[] = useMemo(
    () => [
      { value: 'all', label: 'Semua Kategori Kejadian' },
      ...eventCatalog.map((c) => ({ value: c.code, label: c.label, description: c.description })),
      { value: 'test', label: 'Pesan Uji Coba' },
    ],
    [eventCatalog]
  );

  const statusPills: Array<{ key: TelegramOutboxStatus | 'all'; label: string; count: number }> = [
    { key: 'all', label: 'Semua', count: logsSummary.total },
    { key: 'queued', label: 'Dalam Antrean', count: logsSummary.queued + logsSummary.processing },
    { key: 'sent', label: 'Terkirim', count: logsSummary.sent },
    { key: 'rate_limited', label: 'Cooldown 429', count: logsSummary.rate_limited },
    { key: 'failed', label: 'Gagal', count: logsSummary.failed },
    { key: 'cancelled', label: 'Dibatalkan', count: logsSummary.cancelled },
  ];

  const botSelectOptions: MobileSelectOptionLike[] = useMemo(
    () =>
      bots.map((b) => ({
        value: String(b.id),
        label: b.bot_username ? `${b.name} (@${b.bot_username})` : b.name,
        description: b.token_masked,
      })),
    [bots]
  );

  const botOverrideOptions: MobileSelectOptionLike[] = useMemo(
    () => [
      { value: '0', label: 'Ikuti Bot Default Grup', description: 'Gunakan bot utama milik grup induk' },
      ...botSelectOptions,
    ],
    [botSelectOptions]
  );

  const groupSelectOptions: MobileSelectOptionLike[] = useMemo(
    () =>
      groups.map((g) => ({
        value: String(g.id),
        label: `${g.name} (${g.chat_id})`,
        description: `Bot default: ${g.default_bot_name || '-'}`,
      })),
    [groups]
  );

  const topicSelectOptions: MobileSelectOptionLike[] = useMemo(
    () =>
      topics.map((t) => ({
        value: String(t.id),
        label: `${t.group_name} · ${t.name} (#${t.thread_id})`,
        description: `Bot: ${t.effective_bot_name || '-'}`,
      })),
    [topics]
  );

  return (
    <section
      className="tg-console"
      data-tg-theme={isDark ? 'dark' : 'light'}
      data-tg-device={device}
      aria-label="Konsol Bot Telegram dan Antrean Anti-Spam"
    >
      {/* Top 4 KPI Summary Cards */}
      <div className="tg-kpi-grid">
        <div className="tg-kpi-card">
          <div className="tg-kpi-head">
            <span>Bot &amp; Kanal Aktif</span>
            <Bot size={16} strokeWidth={1.75} />
          </div>
          <div className="tg-kpi-value">
            {metrics ? `${metrics.active_bots}/${metrics.total_bots}` : '0/0'}
          </div>
          <div className="tg-kpi-sub">
            {metrics?.total_groups ?? 0} grup · {metrics?.total_topics ?? 0} topik routing aktif
          </div>
        </div>

        <div className="tg-kpi-card">
          <div className="tg-kpi-head">
            <span>Antrean &amp; Pacing</span>
            <Clock size={16} strokeWidth={1.75} />
          </div>
          <div className="tg-kpi-value">{metrics?.queued_now ?? 0}</div>
          <div className="tg-kpi-sub">
            {(metrics?.rate_limited_now ?? 0) > 0
              ? `${metrics?.rate_limited_now} sedang cooldown HTTP 429`
              : 'Pacing 3.5 dtk/grup stabil (anti-spam)'}
          </div>
        </div>

        <div className="tg-kpi-card">
          <div className="tg-kpi-head">
            <span>Terkirim 24 Jam</span>
            <CheckCircle2 size={16} strokeWidth={1.75} />
          </div>
          <div className="tg-kpi-value">{metrics?.sent_24h ?? 0}</div>
          <div className="tg-kpi-sub">
            {metrics?.coalesced_events_24h ?? 0} lonjakan diringkas otomatis (Smart Digest)
          </div>
        </div>

        <div className="tg-kpi-card">
          <div className="tg-kpi-head">
            <span>Gagal 24 Jam &amp; Retensi</span>
            <AlertTriangle size={16} strokeWidth={1.75} />
          </div>
          <div className="tg-kpi-value">{metrics?.failed_24h ?? 0}</div>
          <div className="tg-kpi-sub">
            Tercatat di DB sebelum kirim · retensi {metrics?.retention_days ?? 30} hari
          </div>
        </div>
      </div>

      {overviewError && (
        <div
          className="tg-panel"
          style={{
            borderColor: 'var(--tg-danger-fg)',
            background: 'var(--tg-danger-bg)',
            color: 'var(--tg-danger-fg)',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{overviewError}</span>
          <button type="button" className="tg-btn tg-btn-sm" onClick={() => void refreshAll()}>
            Muat Ulang
          </button>
        </div>
      )}

      {/* Primary Workspace Tabs (Single-Row, Accessible, No aria-controls) */}
      <div
        className="tg-tablist"
        role="tablist"
        aria-label="Navigasi modul Bot Telegram"
        onKeyDown={handleTablistKeyDown}
      >
        <button
          type="button"
          role="tab"
          className="tg-tab"
          aria-selected={workspaceTab === 'monitoring'}
          tabIndex={workspaceTab === 'monitoring' ? 0 : -1}
          onClick={() => setWorkspaceTab('monitoring')}
        >
          <Activity size={16} strokeWidth={1.75} />
          <span>Monitoring &amp; Log Antrean</span>
          <span className="tg-tab-count">{logsSummary.total}</span>
        </button>

        <button
          type="button"
          role="tab"
          className="tg-tab"
          aria-selected={workspaceTab === 'routing'}
          tabIndex={workspaceTab === 'routing' ? 0 : -1}
          onClick={() => setWorkspaceTab('routing')}
        >
          <Layers size={16} strokeWidth={1.75} />
          <span>Grup &amp; Topik Routing</span>
          <span className="tg-tab-count">
            {groups.length} / {topics.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          className="tg-tab"
          aria-selected={workspaceTab === 'bots'}
          tabIndex={workspaceTab === 'bots' ? 0 : -1}
          onClick={() => setWorkspaceTab('bots')}
        >
          <Bot size={16} strokeWidth={1.75} />
          <span>Daftar Bot Telegram</span>
          <span className="tg-tab-count">{bots.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          className="tg-tab"
          aria-selected={workspaceTab === 'backups'}
          tabIndex={workspaceTab === 'backups' ? 0 : -1}
          onClick={() => setWorkspaceTab('backups')}
        >
          <Database size={16} strokeWidth={1.75} />
          <span>Aturan &amp; Backup DB</span>
          <span className="tg-tab-count">
            {backupCompliance ? `${backupCompliance.success_count_7d}/${backupCompliance.failed_count_7d}` : '0/0'}
          </span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: MONITORING & LOG ANTREAN (DYNAMIC PER-GROUP/TOPIC/BOT TABS)   */}
      {/* ==================================================================== */}
      {workspaceTab === 'monitoring' && (
        <div className="tg-panel" role="tabpanel" aria-label="Monitoring dan Log Antrean Telegram">
          <div className="tg-toolbar">
            <div className="tg-segmented" role="group" aria-label="Mode kelompok tab monitoring">
              {(
                [
                  { id: 'all', label: 'Semua Log' },
                  { id: 'group', label: `Per Grup (${groups.length})` },
                  { id: 'topic', label: `Per Topik (${topics.length})` },
                  { id: 'bot', label: `Per Bot (${bots.length})` },
                ] as Array<{ id: TelegramScopeMode; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="tg-seg-btn"
                  aria-pressed={effectiveFilters.scopeMode === item.id}
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      scopeMode: item.id,
                      page: 1,
                    }))
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {canManage && (
                <button
                  type="button"
                  className="tg-btn tg-btn-primary tg-btn-sm"
                  onClick={() => openTestSend()}
                  disabled={topics.length === 0}
                >
                  <Send size={14} strokeWidth={1.75} />
                  <span>Kirim Pesan Tes</span>
                </button>
              )}
              {canManage && logsSummary.failed + logsSummary.rate_limited > 0 && (
                <button
                  type="button"
                  className="tg-btn tg-btn-sm"
                  disabled={busyAction === 'retry-failed'}
                  onClick={() => void handleRetryFailedScoped()}
                >
                  <RotateCcw size={14} strokeWidth={1.75} />
                  <span>Ulangi Gagal ({logsSummary.failed + logsSummary.rate_limited})</span>
                </button>
              )}
              {canManage && (
                <button
                  type="button"
                  className="tg-btn tg-btn-sm"
                  disabled={busyAction === 'purge-logs'}
                  onClick={() => void handlePurgeOld()}
                >
                  <Trash2 size={14} strokeWidth={1.75} />
                  <span>Bersihkan &gt;{metrics?.retention_days ?? 30}h</span>
                </button>
              )}
              <button
                type="button"
                className="tg-btn tg-btn-sm"
                disabled={logsLoading || overviewLoading}
                onClick={() => void refreshAll()}
              >
                <RefreshCw size={14} strokeWidth={1.75} />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {/* Dynamic Entity Filter Tabs generated from DB Groups / Topics / Bots */}
          {renderDynamicEntityTabs()}

          {/* Status filter pills */}
          <div className="tg-pills-row" role="group" aria-label="Filter status pengiriman">
            {statusPills.map((sp) => (
              <button
                key={sp.key}
                type="button"
                className="tg-pill"
                aria-pressed={effectiveFilters.status === sp.key}
                onClick={() => setFilters((prev) => ({ ...prev, status: sp.key, page: 1 }))}
              >
                <span>{sp.label}</span>
                <span className="tg-tab-count">{sp.count}</span>
              </button>
            ))}
          </div>

          {/* Search & Category filters */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: device === 'mobile' ? '1fr' : 'minmax(0, 1.4fr) minmax(220px, 0.8fr)',
              gap: '0.6rem',
            }}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '0.75rem',
                  color: 'var(--tg-text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                className="tg-input"
                aria-label="Cari isi pesan, event key, grup, topik, atau error"
                placeholder="Cari isi log, event key, nama grup, topik, atau pesan error..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                style={{ paddingLeft: '2.25rem' }}
              />
            </div>
            <div>
              {renderAdaptiveSelect({
                value: effectiveFilters.eventCategory,
                onChange: (val) => setFilters((prev) => ({ ...prev, eventCategory: val, page: 1 })),
                options: categoryFilterOptions,
                title: 'Filter Kategori Kejadian',
                placeholder: 'Semua Kategori Kejadian',
                ariaLabel: 'Filter kategori kejadian',
              })}
            </div>
          </div>

          {/* Log List Presentation: Desktop Table | Tablet Split/Cards | Mobile Card List */}
          {logsLoading && logs.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--tg-text-muted)', fontSize: '0.84rem' }}>
              Memuat rekaman antrean outbox dari database...
            </div>
          ) : logs.length === 0 ? (
            <div
              style={{
                padding: '2.25rem 1rem',
                textAlign: 'center',
                border: '1px dashed var(--tg-border-strong)',
                borderRadius: '0.8rem',
                color: 'var(--tg-text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <MessageSquare size={26} strokeWidth={1.5} style={{ color: 'var(--tg-text-muted)' }} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--tg-text)' }}>
                Belum ada log untuk filter ini
              </div>
              <div style={{ fontSize: '0.8rem', maxWidth: 440 }}>
                Setiap notifikasi sistem tercatat terlebih dahulu ke tabel outbox database sebelum dikirim oleh worker anti-spam ke Telegram.
              </div>
            </div>
          ) : device === 'desktop' ? (
            <div
              className="tg-table-region"
              role="region"
              tabIndex={0}
              aria-label="Tabel antrean dan riwayat pengiriman Telegram"
            >
              <table className="tg-table">
                <thead>
                  <tr>
                    <th scope="col">ID &amp; Waktu</th>
                    <th scope="col">Kategori &amp; Kejadian</th>
                    <th scope="col">Grup &amp; Topik</th>
                    <th scope="col">Bot Pengirim</th>
                    <th scope="col">Mode &amp; Digest</th>
                    <th scope="col">Status</th>
                    <th scope="col">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((row) => {
                    const st = getTelegramStatusMeta(row.status);
                    const sv = getTelegramSeverityMeta(row.severity);
                    return (
                      <tr key={row.id}>
                        <th scope="row">
                          <div className="tg-mono">#{row.id}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)', fontWeight: 500 }}>
                            {formatTelegramTimestamp(row.created_at)}
                          </div>
                        </th>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <span className={`tg-badge tg-badge-${sv.tone}`}>{sv.label}</span>
                            <span style={{ fontWeight: 700 }}>{row.title || row.event_category_label}</span>
                          </div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)', marginTop: '0.2rem' }}>
                            {row.event_category_label} · <span className="tg-mono">{row.event_key || '-'}</span>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{row.group_name_snapshot || '-'}</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                            {row.topic_name_snapshot || 'General'} · #{row.thread_id_snapshot}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{row.bot_name_snapshot || '-'}</div>
                          {row.bot_username_snapshot && (
                            <div className="tg-mono" style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)' }}>
                              @{row.bot_username_snapshot}
                            </div>
                          )}
                        </td>
                        <td>
                          {row.batch_count > 1 ? (
                            <span className="tg-badge tg-badge-info">Digest x{row.batch_count}</span>
                          ) : (
                            <span className="tg-badge tg-badge-neutral">Tunggal</span>
                          )}
                          <div style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)', marginTop: '0.2rem' }}>
                            Coba {row.attempts}/{row.max_attempts}
                          </div>
                        </td>
                        <td>
                          <span className={`tg-badge tg-badge-${st.tone}`}>{st.label}</span>
                          {row.http_status > 0 && (
                            <div className="tg-mono" style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)', marginTop: '0.2rem' }}>
                              HTTP {row.http_status}
                              {row.telegram_message_id > 0 ? ` · msg #${row.telegram_message_id}` : ''}
                            </div>
                          )}
                          {row.last_error && (
                            <div
                              style={{
                                fontSize: '0.72rem',
                                color: 'var(--tg-danger-fg)',
                                marginTop: '0.18rem',
                                maxWidth: 210,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={row.last_error}
                            >
                              {row.last_error}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className="tg-btn tg-btn-sm"
                              onClick={() => setSelectedLog(row)}
                            >
                              <Eye size={13} strokeWidth={1.75} />
                              <span>Detail</span>
                            </button>
                            {canManage && ['failed', 'rate_limited', 'cancelled'].includes(row.status) && (
                              <button
                                type="button"
                                className="tg-btn tg-btn-sm"
                                disabled={busyAction === `retry-${row.id}`}
                                onClick={() => void handleRetryLog(row.id)}
                                aria-label={`Ulangi log #${row.id}`}
                              >
                                <RotateCcw size={13} strokeWidth={1.75} />
                              </button>
                            )}
                            {canManage && ['queued', 'rate_limited'].includes(row.status) && (
                              <button
                                type="button"
                                className="tg-btn tg-btn-danger tg-btn-sm"
                                disabled={busyAction === `cancel-${row.id}`}
                                onClick={() => void handleCancelLog(row.id)}
                                aria-label={`Batalkan log #${row.id}`}
                              >
                                <XCircle size={13} strokeWidth={1.75} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : device === 'tablet' && isTabletWide ? (
            <div className="tg-split-layout">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div className="tg-split-list">
                  {logs.map((row) => {
                    const st = getTelegramStatusMeta(row.status);
                    const isSelected = activeTabletInspectorLog?.id === row.id;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className="tg-log-card"
                        data-selected={isSelected ? 'true' : 'false'}
                        onClick={() => setSelectedLog(row)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                          <span className="tg-mono" style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                            #{row.id} · {row.topic_name_snapshot || 'General'}
                          </span>
                          <span className={`tg-badge tg-badge-${st.tone}`}>{st.label}</span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                          {row.title || row.event_category_label}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                          <span>{row.group_name_snapshot || '-'}</span>
                          <span>{row.batch_count > 1 ? `Digest x${row.batch_count}` : formatTelegramTimestamp(row.created_at)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {renderPagination()}
              </div>

              <div className="tg-split-inspector">
                {activeTabletInspectorLog ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>
                        Inspeksi Log #{activeTabletInspectorLog.id}
                      </h3>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        {canManage && ['failed', 'rate_limited', 'cancelled'].includes(activeTabletInspectorLog.status) && (
                          <button
                            type="button"
                            className="tg-btn tg-btn-primary tg-btn-sm"
                            disabled={busyAction === `retry-${activeTabletInspectorLog.id}`}
                            onClick={() => void handleRetryLog(activeTabletInspectorLog.id)}
                          >
                            <RotateCcw size={14} strokeWidth={1.75} />
                            <span>Ulangi Kirim</span>
                          </button>
                        )}
                        {canManage && ['queued', 'rate_limited'].includes(activeTabletInspectorLog.status) && (
                          <button
                            type="button"
                            className="tg-btn tg-btn-danger tg-btn-sm"
                            disabled={busyAction === `cancel-${activeTabletInspectorLog.id}`}
                            onClick={() => void handleCancelLog(activeTabletInspectorLog.id)}
                          >
                            <XCircle size={14} strokeWidth={1.75} />
                            <span>Batalkan</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {renderLogDetailBody(activeTabletInspectorLog)}
                  </>
                ) : (
                  <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.84rem' }}>
                    Pilih salah satu log di sebelah kiri untuk melihat isi pesan dan rincian digest.
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Mobile & Tablet Mini (< 880px): Single-Column Touch Cards */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {logs.map((row) => {
                const st = getTelegramStatusMeta(row.status);
                return (
                  <button
                    key={row.id}
                    type="button"
                    className="tg-log-card"
                    onClick={() => setSelectedLog(row)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <span className="tg-mono" style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                        #{row.id} · {formatTelegramTimestamp(row.created_at)}
                      </span>
                      <span className={`tg-badge tg-badge-${st.tone}`}>{st.label}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                      {row.title || row.event_category_label}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--tg-text-secondary)' }}>
                      {row.group_name_snapshot || '-'} · {row.topic_name_snapshot || 'General'} (#{row.thread_id_snapshot})
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                        Bot: {row.bot_name_snapshot || '-'}
                      </span>
                      {row.batch_count > 1 && (
                        <span className="tg-badge tg-badge-info">Digest x{row.batch_count}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Render outer pagination unless Tablet Wide already rendered isolated left-pane pager */}
          {logs.length > 0 && !(device === 'tablet' && isTabletWide) && renderPagination()}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: GRUP & TOPIK ROUTING DINAMIS                                  */}
      {/* ==================================================================== */}
      {workspaceTab === 'routing' && (
        <div className="tg-panel" role="tabpanel" aria-label="Konfigurasi Grup dan Topik Telegram">
          <div className="tg-toolbar">
            <div>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>
                Grup, Supergroup &amp; Topik Routing
              </h3>
              <div className="tg-field-help">
                Atur Chat ID grup, jeda pacing per grup (default 3.5 detik sesuai batas Telegram 20 pesan/menit), dan kategori notifikasi per topik.
              </div>
            </div>
            {canManage && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="tg-btn tg-btn-primary" onClick={openCreateGroup}>
                  <Plus size={15} strokeWidth={2} />
                  <span>Tambah Grup</span>
                </button>
                <button
                  type="button"
                  className="tg-btn"
                  disabled={groups.length === 0}
                  onClick={() => openCreateTopic()}
                >
                  <Hash size={15} strokeWidth={2} />
                  <span>Tambah Topik</span>
                </button>
              </div>
            )}
          </div>

          {groups.length === 0 ? (
            <div
              style={{
                padding: '2rem 1rem',
                textAlign: 'center',
                border: '1px dashed var(--tg-border-strong)',
                borderRadius: '0.8rem',
                color: 'var(--tg-text-secondary)',
              }}
            >
              Belum ada grup Telegram yang ditambahkan. Tambahkan grup (Chat ID negatif atau @channel) lalu petakan topiknya.
            </div>
          ) : (
            <div className="tg-entity-grid">
              {groups.map((grp) => {
                const grpTopics = topicsByGroup.get(grp.id) ?? [];
                const isCoolingDown =
                  Boolean(grp.rate_limited_until) &&
                  new Date(grp.rate_limited_until as string).getTime() > nowSnapshotMs;
                return (
                  <div key={grp.id} className="tg-entity-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>{grp.name}</span>
                          <span className={`tg-badge ${grp.is_active ? 'tg-badge-success' : 'tg-badge-neutral'}`}>
                            {grp.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                          {isCoolingDown && <span className="tg-badge tg-badge-warning">Cooldown 429</span>}
                        </div>
                        <div className="tg-mono" style={{ color: 'var(--tg-text-muted)', marginTop: '0.2rem' }}>
                          {grp.chat_id} · {grp.chat_type} {grp.is_forum ? '· Forum Topik' : ''}
                        </div>
                      </div>
                      {canManage && (
                        <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                          <button
                            type="button"
                            className="tg-btn tg-btn-sm"
                            aria-label={`Ubah grup ${grp.name}`}
                            onClick={() => openEditGroup(grp)}
                          >
                            <Edit3 size={14} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            className="tg-btn tg-btn-danger tg-btn-sm"
                            aria-label={`Hapus grup ${grp.name}`}
                            onClick={() => setConfirmDelete({ kind: 'group', id: grp.id, name: grp.name })}
                          >
                            <Trash2 size={14} strokeWidth={1.75} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.75rem' }}>
                      <span className="tg-badge tg-badge-neutral">Bot Default: {grp.default_bot_name || '-'}</span>
                      <span className="tg-badge tg-badge-info">{formatIntervalSeconds(grp.min_interval_ms)}</span>
                      <span className="tg-badge tg-badge-neutral">
                        24j: {grp.sent_24h} terkirim · {grp.queued_count} antri
                      </span>
                    </div>

                    {/* Nested Topics inside this Group */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span className="tg-field-label">Daftar Topik ({grpTopics.length})</span>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="tg-btn tg-btn-sm"
                            onClick={() => {
                              setFilters((prev) => ({
                                ...prev,
                                scopeMode: 'group',
                                selectedGroupId: grp.id,
                                page: 1,
                              }));
                              setWorkspaceTab('monitoring');
                            }}
                          >
                            <Activity size={13} strokeWidth={1.75} />
                            <span>Log Grup</span>
                          </button>
                          {canManage && (
                            <button
                              type="button"
                              className="tg-btn tg-btn-sm"
                              onClick={() => openCreateTopic(grp.id)}
                            >
                              <Plus size={13} strokeWidth={1.75} />
                              <span>Topik</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {grpTopics.length === 0 ? (
                        <div className="tg-field-help">
                          Belum ada topik pada grup ini. Tambahkan topik (Thread ID 0 untuk General) agar event sistem dapat dikirim.
                        </div>
                      ) : (
                        grpTopics.map((topic) => (
                          <div key={topic.id} className="tg-topic-row">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>{topic.name}</span>
                                  <span className="tg-mono" style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                                    {topic.thread_id === 0 ? 'General (#0)' : `Thread #${topic.thread_id}`}
                                  </span>
                                  <span className={`tg-badge ${topic.is_active ? 'tg-badge-success' : 'tg-badge-neutral'}`}>
                                    {topic.is_active ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                  {(() => {
                                    const sevMeta = getTelegramTopicMinSeverityMeta(topic.min_severity);
                                    return (
                                      <span className={`tg-badge tg-badge-${sevMeta.tone}`} title={sevMeta.description}>
                                        {sevMeta.label}
                                      </span>
                                    );
                                  })()}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--tg-text-secondary)', marginTop: '0.18rem' }}>
                                  Bot: <strong>{topic.effective_bot_name || '-'}</strong> ·{' '}
                                  {topic.dispatch_mode === 'smart_digest'
                                    ? `Smart Digest (${topic.burst_window_sec} dtk)`
                                    : 'Antrean 1-per-1'}
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="tg-btn tg-btn-sm"
                                  onClick={() => {
                                    setFilters((prev) => ({
                                      ...prev,
                                      scopeMode: 'topic',
                                      selectedTopicId: topic.id,
                                      page: 1,
                                    }));
                                    setWorkspaceTab('monitoring');
                                  }}
                                >
                                  Log
                                </button>
                                {canManage && (
                                  <>
                                    <button
                                      type="button"
                                      className="tg-btn tg-btn-sm"
                                      onClick={() => openTestSend(topic.id)}
                                    >
                                      <Send size={13} strokeWidth={1.75} />
                                      <span>Tes</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="tg-btn tg-btn-sm"
                                      aria-label={`Ubah topik ${topic.name}`}
                                      onClick={() => openEditTopic(topic)}
                                    >
                                      <Edit3 size={13} strokeWidth={1.75} />
                                    </button>
                                    <button
                                      type="button"
                                      className="tg-btn tg-btn-danger tg-btn-sm"
                                      aria-label={`Hapus topik ${topic.name}`}
                                      onClick={() =>
                                        setConfirmDelete({ kind: 'topic', id: topic.id, name: topic.name })
                                      }
                                    >
                                      <Trash2 size={13} strokeWidth={1.75} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                              {topic.event_categories.length === 0 ? (
                                <span className="tg-badge tg-badge-warning">Belum ada kategori event dipilih</span>
                              ) : (
                                topic.event_categories.map((code) => {
                                  const meta = eventCatalog.find((c) => c.code === code);
                                  return (
                                    <span key={code} className="tg-badge tg-badge-info">
                                      {meta?.label || code}
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: DAFTAR BOT TELEGRAM (TERENKRIPSI AES-256-GCM)                 */}
      {/* ==================================================================== */}
      {workspaceTab === 'bots' && (
        <div className="tg-panel" role="tabpanel" aria-label="Daftar Bot Telegram">
          <div className="tg-toolbar">
            <div>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>
                Daftar Bot Telegram Terdaftar
              </h3>
              <div className="tg-field-help">
                Token bot disimpan terenkripsi AES-256-GCM di database dan tidak pernah dikirim ulang dalam bentuk plaintext ke browser.
              </div>
            </div>
            {canManage && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {overview?.env_import_available && (
                  <button
                    type="button"
                    className="tg-btn"
                    disabled={busyAction === 'import-env'}
                    onClick={() => void handleImportEnv()}
                  >
                    <Download size={15} strokeWidth={1.75} />
                    <span>Impor dari .env Server</span>
                  </button>
                )}
                <button type="button" className="tg-btn tg-btn-primary" onClick={openCreateBot}>
                  <Plus size={15} strokeWidth={2} />
                  <span>Tambah Bot</span>
                </button>
              </div>
            )}
          </div>

          {bots.length === 0 ? (
            <div
              style={{
                padding: '2rem 1rem',
                textAlign: 'center',
                border: '1px dashed var(--tg-border-strong)',
                borderRadius: '0.8rem',
                color: 'var(--tg-text-secondary)',
              }}
            >
              Belum ada bot Telegram di database. Klik <strong>Tambah Bot</strong> untuk mendaftarkan token dari @BotFather
              {overview?.env_import_available ? ' atau impor otomatis dari konfigurasi .env server.' : '.'}
            </div>
          ) : (
            <div className="tg-entity-grid">
              {bots.map((bot) => (
                <div key={bot.id} className="tg-entity-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>{bot.name}</span>
                        <span className={`tg-badge ${bot.is_active ? 'tg-badge-success' : 'tg-badge-neutral'}`}>
                          {bot.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <div className="tg-mono" style={{ color: 'var(--tg-text-muted)', marginTop: '0.2rem' }}>
                        {bot.bot_username ? `@${bot.bot_username} · ` : ''}
                        {bot.token_masked}
                      </div>
                    </div>
                    {canManage && (
                      <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                        <button
                          type="button"
                          className="tg-btn tg-btn-sm"
                          aria-label={`Ubah bot ${bot.name}`}
                          onClick={() => openEditBot(bot)}
                        >
                          <Edit3 size={14} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          className="tg-btn tg-btn-danger tg-btn-sm"
                          aria-label={`Hapus bot ${bot.name}`}
                          onClick={() => setConfirmDelete({ kind: 'bot', id: bot.id, name: bot.name })}
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </button>
                      </div>
                    )}
                  </div>

                  {bot.description && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--tg-text-secondary)' }}>{bot.description}</div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span className="tg-badge tg-badge-neutral">{bot.groups_count} grup default</span>
                    <span className="tg-badge tg-badge-neutral">{bot.topics_count} topik</span>
                    <span className="tg-badge tg-badge-success">24j terkirim: {bot.sent_24h}</span>
                    {bot.failed_24h > 0 && (
                      <span className="tg-badge tg-badge-danger">24j gagal: {bot.failed_24h}</span>
                    )}
                  </div>

                  {bot.last_verified_at && (
                    <div style={{ fontSize: '0.74rem', color: 'var(--tg-success-fg)' }}>
                      Terverifikasi getMe: {formatTelegramTimestamp(bot.last_verified_at)}
                    </div>
                  )}

                  {bot.last_error && (
                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--tg-danger-fg)',
                        background: 'var(--tg-danger-bg)',
                        padding: '0.5rem 0.65rem',
                        borderRadius: '0.55rem',
                      }}
                    >
                      Error terakhir: {bot.last_error}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: 'auto' }}>
                    <button
                      type="button"
                      className="tg-btn tg-btn-sm"
                      onClick={() => {
                        setFilters((prev) => ({ ...prev, scopeMode: 'bot', selectedBotId: bot.id, page: 1 }));
                        setWorkspaceTab('monitoring');
                      }}
                    >
                      <Activity size={13} strokeWidth={1.75} />
                      <span>Lihat Log Bot</span>
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        className="tg-btn tg-btn-sm"
                        disabled={busyAction === `verify-bot-${bot.id}`}
                        onClick={() => void handleVerifyBot(bot.id)}
                      >
                        <ShieldCheck size={13} strokeWidth={1.75} />
                        <span>
                          {busyAction === `verify-bot-${bot.id}` ? 'Memverifikasi...' : 'Verifikasi API (getMe)'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: ATURAN & RIWAYAT BACKUP DATABASE (KRITIS TERPISAH)            */}
      {/* ==================================================================== */}
      {workspaceTab === 'backups' && (() => {
        const comp = backupCompliance ?? overview?.backup_compliance ?? null;
        const compMeta = getBackupComplianceMeta(comp?.state || 'awaiting_first_run');
        const subscribedCount = comp?.subscribed_topics_count ?? 0;
        const backupJobOptions: MobileSelectOptionLike[] = [
          { value: 'all', label: 'Semua Jenis Backup' },
          { value: 'pg_dump', label: 'Backup Rutin PostgreSQL (pg_dump)' },
          { value: 'pitr_basebackup', label: 'Basebackup Fisik PITR (pg_basebackup)' },
          { value: 'pitr_restore_drill', label: 'Uji Restore PITR Offsite (R2)' },
          { value: 'watchdog_sla', label: 'Watchdog Jadwal Backup' },
        ];

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} role="tabpanel" aria-label="Aturan dan Riwayat Backup Database">
            {/* Isolation Banner: Encourage dedicated topic for Backup Database */}
            <div
              className="tg-panel"
              style={{
                borderColor: subscribedCount === 0 ? 'var(--tg-warning-fg)' : 'var(--tg-border)',
                background: subscribedCount === 0 ? 'var(--tg-warning-bg)' : 'var(--tg-surface)',
              }}
            >
              <div className="tg-toolbar">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Database size={17} strokeWidth={1.75} />
                    <strong style={{ fontSize: '0.94rem' }}>Pemantauan Backup Database (Kategori Kritis Terpisah)</strong>
                    <span className={`tg-badge tg-badge-${compMeta.tone}`}>{compMeta.label}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--tg-text-secondary)' }}>
                    {subscribedCount > 0
                      ? `${subscribedCount} topik Telegram aktif berlangganan kategori Backup Database. Setiap eksekusi sukses, gagal, maupun keterlambatan jadwal dicatat ke DB dan dikirim terpisah tanpa dilebur ke digest.`
                      : 'Belum ada topik Telegram yang berlangganan kategori Backup Database. Pisahkan ke topik khusus agar bukti backup sukses & alert kegagalan tidak tercampur dengan notifikasi rutin.'}
                  </div>
                </div>
                {canManage && (
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {subscribedCount === 0 && (
                      <button
                        type="button"
                        className="tg-btn tg-btn-primary tg-btn-sm"
                        onClick={() => openCreateTopic(undefined, true)}
                      >
                        <Plus size={14} strokeWidth={2} />
                        <span>Buat Topik Khusus Backup Database</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="tg-btn tg-btn-sm"
                      disabled={busyAction === 'backup-check'}
                      onClick={() => void handleTriggerBackupCheck(false)}
                    >
                      <RefreshCw size={14} strokeWidth={1.75} />
                      <span>{busyAction === 'backup-check' ? 'Memeriksa...' : 'Periksa Kepatuhan'}</span>
                    </button>
                    <button
                      type="button"
                      className="tg-btn tg-btn-sm"
                      disabled={busyAction === 'backup-report'}
                      onClick={() => void handleTriggerBackupCheck(true)}
                    >
                      <Send size={14} strokeWidth={1.75} />
                      <span>{busyAction === 'backup-report' ? 'Mengirim...' : 'Kirim Laporan Status'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: device === 'mobile' ? '1fr' : 'repeat(4, minmax(0, 1fr))',
                  gap: '0.65rem',
                  fontSize: '0.78rem',
                }}
              >
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.65rem', background: 'var(--tg-surface-alt)', border: '1px solid var(--tg-border)' }}>
                  <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.71rem' }}>Backup Sukses Terakhir</div>
                  <div style={{ fontWeight: 700, marginTop: '0.15rem' }}>
                    {formatTelegramTimestamp(comp?.last_success_at)}
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.65rem', background: 'var(--tg-surface-alt)', border: '1px solid var(--tg-border)' }}>
                  <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.71rem' }}>Batas Jadwal Berikutnya</div>
                  <div style={{ fontWeight: 700, marginTop: '0.15rem' }}>
                    {formatTelegramTimestamp(comp?.next_deadline_at)}
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.65rem', background: 'var(--tg-surface-alt)', border: '1px solid var(--tg-border)' }}>
                  <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.71rem' }}>Statistik 7 Hari Terakhir</div>
                  <div style={{ fontWeight: 700, marginTop: '0.15rem' }}>
                    {comp?.success_count_7d ?? 0} sukses · {comp?.failed_count_7d ?? 0} gagal/terlambat
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.65rem', background: 'var(--tg-surface-alt)', border: '1px solid var(--tg-border)' }}>
                  <div style={{ color: 'var(--tg-text-muted)', fontSize: '0.71rem' }}>Topik Backup Terhubung</div>
                  <div style={{ fontWeight: 700, marginTop: '0.15rem' }}>
                    {subscribedCount} topik aktif
                  </div>
                </div>
              </div>
            </div>

            {/* Backup Rules / SLA Configuration Panel */}
            <div className="tg-panel">
              <div>
                <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>
                  Aturan Pengaturan &amp; Watchdog Backup Database
                </h3>
                <div className="tg-field-help">
                  Selaraskan dengan cron VPS (bawaan: pg_dump tiap 6 jam + toleransi 60 menit, PITR basebackup tiap 24 jam). Jika backup melampaui batas waktu atau gagal, Watchdog otomatis mencatat dan mengirim peringatan kritis.
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: device === 'mobile' ? '1fr' : 'repeat(3, minmax(0, 1fr))',
                  gap: '0.75rem',
                }}
              >
                <div className="tg-field">
                  <label className="tg-field-label" htmlFor="tg-bkp-interval">
                    Interval Backup Rutin pg_dump (Jam)
                  </label>
                  <input
                    id="tg-bkp-interval"
                    type="number"
                    min={1}
                    max={168}
                    disabled={!canManage}
                    className="tg-input tg-mono"
                    value={backupPolicyDraft.expected_interval_hours}
                    onChange={(e) => setBackupPolicyDraft((p) => ({ ...p, expected_interval_hours: e.target.value }))}
                  />
                </div>
                <div className="tg-field">
                  <label className="tg-field-label" htmlFor="tg-bkp-grace">
                    Toleransi Keterlambatan / Grace (Menit)
                  </label>
                  <input
                    id="tg-bkp-grace"
                    type="number"
                    min={5}
                    max={720}
                    disabled={!canManage}
                    className="tg-input tg-mono"
                    value={backupPolicyDraft.grace_minutes}
                    onChange={(e) => setBackupPolicyDraft((p) => ({ ...p, grace_minutes: e.target.value }))}
                  />
                </div>
                <div className="tg-field">
                  <label className="tg-field-label" htmlFor="tg-bkp-pitr">
                    Interval Basebackup Fisik PITR (Jam)
                  </label>
                  <input
                    id="tg-bkp-pitr"
                    type="number"
                    min={6}
                    max={336}
                    disabled={!canManage}
                    className="tg-input tg-mono"
                    value={backupPolicyDraft.pitr_basebackup_interval_hours}
                    onChange={(e) => setBackupPolicyDraft((p) => ({ ...p, pitr_basebackup_interval_hours: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={backupPolicyDraft.notify_on_success}
                    onChange={(e) => setBackupPolicyDraft((p) => ({ ...p, notify_on_success: e.target.checked }))}
                  />
                  <span>Catat &amp; kirim ke topik saat backup SUKSES</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={backupPolicyDraft.notify_on_failure}
                    onChange={(e) => setBackupPolicyDraft((p) => ({ ...p, notify_on_failure: e.target.checked }))}
                  />
                  <span>Catat &amp; kirim ke topik saat backup GAGAL / TERLAMBAT</span>
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={backupPolicyDraft.watchdog_enabled}
                    onChange={(e) => setBackupPolicyDraft((p) => ({ ...p, watchdog_enabled: e.target.checked }))}
                  />
                  <span>Aktifkan Watchdog pendeteksi keterlambatan jadwal</span>
                </label>
              </div>

              {canManage && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="tg-btn tg-btn-primary"
                    disabled={busyAction === 'save-backup-policy'}
                    onClick={() => void handleSaveBackupPolicy()}
                  >
                    {busyAction === 'save-backup-policy' ? 'Menyimpan...' : 'Simpan Aturan Backup'}
                  </button>
                </div>
              )}
            </div>

            {/* Backup Execution Runs Table / Cards */}
            <div className="tg-panel">
              <div className="tg-toolbar">
                <div className="tg-pills-row" role="group" aria-label="Filter status eksekusi backup database">
                  {[
                    { key: 'all', label: 'Semua Status' },
                    { key: 'success', label: 'Sukses' },
                    { key: 'failed', label: 'Gagal' },
                    { key: 'overdue', label: 'Terlambat SLA' },
                  ].map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      className="tg-pill"
                      aria-pressed={backupFilterStatus === st.key}
                      onClick={() => {
                        setBackupFilterStatus(st.key);
                        setBackupPage(1);
                      }}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div style={{ minWidth: device === 'mobile' ? '100%' : 250 }}>
                  {renderAdaptiveSelect({
                    value: backupFilterKind,
                    onChange: (val) => {
                      setBackupFilterKind(val);
                      setBackupPage(1);
                    },
                    options: backupJobOptions,
                    title: 'Filter Jenis Backup Database',
                    ariaLabel: 'Filter jenis backup database',
                  })}
                </div>
              </div>

              {backupRunsLoading && backupRuns.length === 0 ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--tg-text-muted)', fontSize: '0.84rem' }}>
                  Memuat riwayat backup database...
                </div>
              ) : backupRuns.length === 0 ? (
                <div
                  style={{
                    padding: '1.75rem 1rem',
                    textAlign: 'center',
                    border: '1px dashed var(--tg-border-strong)',
                    borderRadius: '0.8rem',
                    color: 'var(--tg-text-secondary)',
                    fontSize: '0.82rem',
                  }}
                >
                  Belum ada rekaman eksekusi backup database di tabel ini. Klik <strong>Periksa Kepatuhan</strong> untuk menyinkronkan state server atau tunggu siklus cron berikutnya.
                </div>
              ) : device === 'desktop' ? (
                <div
                  className="tg-table-region"
                  role="region"
                  tabIndex={0}
                  aria-label="Tabel riwayat eksekusi backup database"
                >
                  <table className="tg-table">
                    <thead>
                      <tr>
                        <th scope="col">ID &amp; Waktu</th>
                        <th scope="col">Jenis Backup</th>
                        <th scope="col">Status</th>
                        <th scope="col">Berkas &amp; Ukuran</th>
                        <th scope="col">Keamanan &amp; Offsite</th>
                        <th scope="col">Catatan / Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {backupRuns.map((run) => {
                        const st = getBackupStatusMeta(run.status);
                        return (
                          <tr key={run.id}>
                            <th scope="row">
                              <div className="tg-mono">#{run.id}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)', fontWeight: 500 }}>
                                {formatTelegramTimestamp(run.finished_at)}
                              </div>
                            </th>
                            <td>
                              <div style={{ fontWeight: 700 }}>{getBackupJobKindLabel(run.job_kind)}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)' }}>
                                Sumber: {run.trigger_source || '-'} · Durasi: {run.duration_ms > 0 ? `${(run.duration_ms / 1000).toFixed(1)} dtk` : '-'}
                              </div>
                            </td>
                            <td>
                              <span className={`tg-badge tg-badge-${st.tone}`}>{st.label}</span>
                            </td>
                            <td>
                              <div className="tg-mono" style={{ fontWeight: 600 }}>{run.artifact_name || '-'}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--tg-text-muted)' }}>
                                {formatBytes(run.size_bytes)}
                                {run.checksum_sha256 ? ` · SHA ${run.checksum_sha256.slice(0, 12)}...` : ''}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                                <span className={`tg-badge ${run.encrypted_gpg ? 'tg-badge-success' : 'tg-badge-neutral'}`}>
                                  GPG: {run.encrypted_gpg ? 'AES-256' : 'Tidak'}
                                </span>
                                <span className={`tg-badge ${run.r2_synced ? 'tg-badge-info' : 'tg-badge-neutral'}`}>
                                  R2: {run.r2_synced ? 'Tersinkron' : 'Belum'}
                                </span>
                              </div>
                            </td>
                            <td>
                              {run.error_message ? (
                                <span style={{ color: 'var(--tg-danger-fg)', fontSize: '0.76rem' }}>{run.error_message}</span>
                              ) : (
                                <span style={{ color: 'var(--tg-text-muted)', fontSize: '0.76rem' }}>Terverifikasi normal</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {backupRuns.map((run) => {
                    const st = getBackupStatusMeta(run.status);
                    return (
                      <div key={run.id} className="tg-topic-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span className="tg-mono" style={{ fontSize: '0.73rem', color: 'var(--tg-text-muted)' }}>
                            #{run.id} · {formatTelegramTimestamp(run.finished_at)}
                          </span>
                          <span className={`tg-badge tg-badge-${st.tone}`}>{st.label}</span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{getBackupJobKindLabel(run.job_kind)}</div>
                        <div className="tg-mono" style={{ fontSize: '0.74rem', color: 'var(--tg-text-secondary)' }}>
                          {run.artifact_name || '-'} ({formatBytes(run.size_bytes)})
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span className={`tg-badge ${run.encrypted_gpg ? 'tg-badge-success' : 'tg-badge-neutral'}`}>
                            GPG: {run.encrypted_gpg ? 'AES-256' : 'Tidak'}
                          </span>
                          <span className={`tg-badge ${run.r2_synced ? 'tg-badge-info' : 'tg-badge-neutral'}`}>
                            R2: {run.r2_synced ? 'Tersinkron' : 'Belum'}
                          </span>
                        </div>
                        {run.error_message && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--tg-danger-fg)' }}>{run.error_message}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {backupRunsPagination.total_pages > 1 && (
                <div className="tg-pagination">
                  <button
                    type="button"
                    className="tg-btn tg-btn-sm"
                    disabled={backupPage <= 1}
                    onClick={() => setBackupPage((p) => Math.max(1, p - 1))}
                  >
                    Sebelumnya
                  </button>
                  <span style={{ fontWeight: 700 }}>
                    Hal {backupPage} / {backupRunsPagination.total_pages} ({backupRunsPagination.total})
                  </span>
                  <button
                    type="button"
                    className="tg-btn tg-btn-sm"
                    disabled={backupPage >= backupRunsPagination.total_pages}
                    onClick={() => setBackupPage((p) => Math.min(backupRunsPagination.total_pages, p + 1))}
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ==================================================================== */}
      {/* OVERLAYS: LOG DETAIL (Desktop, Tablet Mini, Mobile)                  */}
      {/* ==================================================================== */}
      <TelegramOverlay
        open={Boolean(selectedLog) && !(device === 'tablet' && isTabletWide)}
        onClose={() => setSelectedLog(null)}
        device={device}
        isDark={isDark}
        title={selectedLog ? `Detail Log Antrean #${selectedLog.id}` : 'Detail Log'}
        subtitle={selectedLog?.title || selectedLog?.event_category_label}
        icon={<Activity size={18} strokeWidth={1.75} />}
        modalId="telegram-log-detail"
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
        footer={
          selectedLog ? (
            <>
              {canManage && ['failed', 'rate_limited', 'cancelled'].includes(selectedLog.status) && (
                <button
                  type="button"
                  className="tg-btn tg-btn-primary"
                  disabled={busyAction === `retry-${selectedLog.id}`}
                  onClick={() => {
                    void handleRetryLog(selectedLog.id);
                    setSelectedLog(null);
                  }}
                >
                  <RotateCcw size={15} strokeWidth={1.75} />
                  <span>Ulangi Kirim</span>
                </button>
              )}
              {canManage && ['queued', 'rate_limited'].includes(selectedLog.status) && (
                <button
                  type="button"
                  className="tg-btn tg-btn-danger"
                  disabled={busyAction === `cancel-${selectedLog.id}`}
                  onClick={() => {
                    void handleCancelLog(selectedLog.id);
                    setSelectedLog(null);
                  }}
                >
                  <XCircle size={15} strokeWidth={1.75} />
                  <span>Batalkan Antrean</span>
                </button>
              )}
              <button type="button" className="tg-btn" onClick={() => setSelectedLog(null)}>
                Tutup
              </button>
            </>
          ) : null
        }
      >
        {selectedLog && renderLogDetailBody(selectedLog)}
      </TelegramOverlay>

      {/* ==================================================================== */}
      {/* OVERLAY: BOT CREATE / EDIT                                           */}
      {/* ==================================================================== */}
      <TelegramOverlay
        open={Boolean(botForm)}
        onClose={() => setBotForm(null)}
        device={device}
        isDark={isDark}
        title={botForm?.id ? 'Ubah Konfigurasi Bot Telegram' : 'Tambah Bot Telegram Baru'}
        subtitle="Token dienkripsi AES-256-GCM sebelum disimpan ke database"
        icon={<Bot size={18} strokeWidth={1.75} />}
        modalId="telegram-bot-form"
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
        footer={
          <>
            <button type="button" className="tg-btn" onClick={() => setBotForm(null)}>
              Batal
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-primary"
              disabled={busyAction === 'save-bot'}
              onClick={() => void handleSaveBot()}
            >
              {busyAction === 'save-bot' ? 'Menyimpan...' : 'Simpan Bot'}
            </button>
          </>
        }
      >
        {botForm && (
          <>
            {formError && (
              <div
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.6rem',
                  background: 'var(--tg-danger-bg)',
                  color: 'var(--tg-danger-fg)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {formError}
              </div>
            )}
            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-bot-name">
                Nama Bot
              </label>
              <input
                id="tg-bot-name"
                type="text"
                className="tg-input"
                placeholder="Contoh: Bot Operasional Utama"
                value={botForm.name}
                onChange={(e) => setBotForm({ ...botForm, name: e.target.value })}
              />
            </div>

            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-bot-token">
                {botForm.id ? 'Rotasi Token Baru (Opsional)' : 'Token Bot dari @BotFather'}
              </label>
              <PasswordInput
                id="tg-bot-token"
                secretLabel="token bot"
                autoComplete="off"
                className="tg-input tg-mono"
                placeholder={botForm.id ? 'Kosongkan jika tidak ingin mengganti token' : '123456789:AAHxxxxxxxxxxxxxxxxxxxx'}
                value={botForm.botToken}
                onChange={(e) => setBotForm({ ...botForm, botToken: e.target.value })}
              />
              <span className="tg-field-help">
                Setelah disimpan, token hanya ditampilkan dalam bentuk tersamar.
              </span>
            </div>

            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-bot-username">
                Username Bot (Opsional)
              </label>
              <input
                id="tg-bot-username"
                type="text"
                className="tg-input"
                placeholder="catavor_ops_bot (tanpa @)"
                value={botForm.botUsername}
                onChange={(e) => setBotForm({ ...botForm, botUsername: e.target.value })}
              />
            </div>

            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-bot-desc">
                Catatan / Peran Bot
              </label>
              <textarea
                id="tg-bot-desc"
                className="tg-textarea"
                placeholder="Contoh: Khusus pengiriman alert transaksi dan billing"
                value={botForm.description}
                onChange={(e) => setBotForm({ ...botForm, description: e.target.value })}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={botForm.isActive}
                onChange={(e) => setBotForm({ ...botForm, isActive: e.target.checked })}
              />
              <span>Aktifkan bot untuk pengiriman notifikasi</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={botForm.verifyOnline}
                onChange={(e) => setBotForm({ ...botForm, verifyOnline: e.target.checked })}
              />
              <span>Verifikasi langsung ke Telegram API (getMe) saat menyimpan</span>
            </label>
          </>
        )}
      </TelegramOverlay>

      {/* ==================================================================== */}
      {/* OVERLAY: GROUP CREATE / EDIT                                         */}
      {/* ==================================================================== */}
      <TelegramOverlay
        open={Boolean(groupForm)}
        onClose={() => setGroupForm(null)}
        device={device}
        isDark={isDark}
        title={groupForm?.id ? 'Ubah Grup Telegram' : 'Tambah Grup / Channel Telegram'}
        subtitle="Atur Chat ID tujuan, bot default, dan batas jeda anti-spam per grup"
        icon={<Users size={18} strokeWidth={1.75} />}
        modalId="telegram-group-form"
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
        footer={
          <>
            <button type="button" className="tg-btn" onClick={() => setGroupForm(null)}>
              Batal
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-primary"
              disabled={busyAction === 'save-group'}
              onClick={() => void handleSaveGroup()}
            >
              {busyAction === 'save-group' ? 'Menyimpan...' : 'Simpan Grup'}
            </button>
          </>
        }
      >
        {groupForm && (
          <>
            {formError && (
              <div
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.6rem',
                  background: 'var(--tg-danger-bg)',
                  color: 'var(--tg-danger-fg)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {formError}
              </div>
            )}

            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-group-name">
                Nama Grup
              </label>
              <input
                id="tg-group-name"
                type="text"
                className="tg-input"
                placeholder="Contoh: Command Center Catavor"
                value={groupForm.name}
                onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
              />
            </div>

            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-group-chatid">
                Chat ID Grup / Channel
              </label>
              <input
                id="tg-group-chatid"
                type="text"
                className="tg-input tg-mono"
                placeholder="-1001234567890 atau @username_channel"
                value={groupForm.chatId}
                onChange={(e) => setGroupForm({ ...groupForm, chatId: e.target.value })}
              />
              <span className="tg-field-help">
                Supergroup Telegram selalu diawali angka negatif -100...
              </span>
            </div>

            <div className="tg-field">
              <span className="tg-field-label">Bot Default Grup</span>
              {renderAdaptiveSelect({
                id: 'tg-group-bot',
                value: groupForm.defaultBotId,
                onChange: (val) => setGroupForm({ ...groupForm, defaultBotId: val }),
                options: botSelectOptions,
                title: 'Pilih Bot Default Grup',
                ariaLabel: 'Bot default grup',
              })}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: device === 'mobile' ? '1fr' : '1fr 1fr',
                gap: '0.75rem',
              }}
            >
              <div className="tg-field">
                <span className="tg-field-label">Tipe Ruang</span>
                {renderAdaptiveSelect({
                  id: 'tg-group-type',
                  value: groupForm.chatType,
                  onChange: (val) => setGroupForm({ ...groupForm, chatType: val as TelegramChatType }),
                  options: [
                    { value: 'supergroup', label: 'Supergroup (Mendukung Topik)' },
                    { value: 'group', label: 'Grup Reguler' },
                    { value: 'channel', label: 'Channel' },
                  ],
                  title: 'Pilih Tipe Ruang Telegram',
                  ariaLabel: 'Tipe ruang Telegram',
                })}
              </div>

              <div className="tg-field">
                <label className="tg-field-label" htmlFor="tg-group-interval">
                  Jeda Anti-Spam per Pesan (ms)
                </label>
                <input
                  id="tg-group-interval"
                  type="number"
                  min={1500}
                  max={60000}
                  step={500}
                  className="tg-input tg-mono"
                  value={groupForm.minIntervalMs}
                  onChange={(e) => setGroupForm({ ...groupForm, minIntervalMs: e.target.value })}
                />
                <span className="tg-field-help">
                  Rekomendasi 3500 ms (aman di bawah batas 20 pesan/menit grup Telegram).
                </span>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={groupForm.isForum}
                onChange={(e) => setGroupForm({ ...groupForm, isForum: e.target.checked })}
              />
              <span>Grup mengaktifkan fitur Forum / Topik (message_thread_id)</span>
            </label>

            {groupForm.id === null && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={groupForm.autoCreateGeneralTopic}
                  onChange={(e) => setGroupForm({ ...groupForm, autoCreateGeneralTopic: e.target.checked })}
                />
                <span>Otomatis buat topik General (#0) siap pakai setelah grup disimpan</span>
              </label>
            )}

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={groupForm.isActive}
                onChange={(e) => setGroupForm({ ...groupForm, isActive: e.target.checked })}
              />
              <span>Grup aktif menerima pengiriman</span>
            </label>
          </>
        )}
      </TelegramOverlay>

      {/* ==================================================================== */}
      {/* OVERLAY: TOPIC CREATE / EDIT                                         */}
      {/* ==================================================================== */}
      <TelegramOverlay
        open={Boolean(topicForm)}
        onClose={() => setTopicForm(null)}
        device={device}
        isDark={isDark}
        title={topicForm?.id ? 'Ubah Topik Routing Telegram' : 'Tambah Topik Routing Telegram'}
        subtitle="Petakan Thread ID, kategori kejadian, dan strategi anti-spam Smart Digest"
        icon={<Hash size={18} strokeWidth={1.75} />}
        modalId="telegram-topic-form"
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
        footer={
          <>
            <button type="button" className="tg-btn" onClick={() => setTopicForm(null)}>
              Batal
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-primary"
              disabled={busyAction === 'save-topic'}
              onClick={() => void handleSaveTopic()}
            >
              {busyAction === 'save-topic' ? 'Menyimpan...' : 'Simpan Topik'}
            </button>
          </>
        }
      >
        {topicForm && (
          <>
            {formError && (
              <div
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.6rem',
                  background: 'var(--tg-danger-bg)',
                  color: 'var(--tg-danger-fg)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {formError}
              </div>
            )}

            <div className="tg-field">
              <span className="tg-field-label">Grup Induk</span>
              {renderAdaptiveSelect({
                id: 'tg-topic-group',
                value: topicForm.groupId,
                onChange: (val) => setTopicForm({ ...topicForm, groupId: val }),
                options: groupSelectOptions,
                title: 'Pilih Grup Induk',
                ariaLabel: 'Grup induk topik',
              })}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: device === 'mobile' ? '1fr' : '1.4fr 0.8fr',
                gap: '0.75rem',
              }}
            >
              <div className="tg-field">
                <label className="tg-field-label" htmlFor="tg-topic-name">
                  Nama Topik
                </label>
                <input
                  id="tg-topic-name"
                  type="text"
                  className="tg-input"
                  placeholder="Contoh: Alert Error & Keamanan"
                  value={topicForm.name}
                  onChange={(e) => setTopicForm({ ...topicForm, name: e.target.value })}
                />
              </div>

              <div className="tg-field">
                <label className="tg-field-label" htmlFor="tg-topic-thread">
                  Thread ID (0 = General)
                </label>
                <input
                  id="tg-topic-thread"
                  type="number"
                  min={0}
                  className="tg-input tg-mono"
                  value={topicForm.threadId}
                  onChange={(e) => setTopicForm({ ...topicForm, threadId: e.target.value })}
                />
              </div>
            </div>

            <div className="tg-field">
              <span className="tg-field-label">Bot Pengirim Khusus (Override)</span>
              {renderAdaptiveSelect({
                id: 'tg-topic-bot',
                value: topicForm.botOverrideId,
                onChange: (val) => setTopicForm({ ...topicForm, botOverrideId: val }),
                options: botOverrideOptions,
                title: 'Pilih Bot Pengirim Topik',
                ariaLabel: 'Bot pengirim topik',
              })}
            </div>

            <div className="tg-field">
              <span className="tg-field-label">Kategori Kejadian yang Masuk ke Topik Ini</span>
              <div className="tg-cat-grid">
                {eventCatalog.map((cat) => {
                  const selected = topicForm.eventCategories.includes(cat.code);
                  return (
                    <button
                      key={cat.code}
                      type="button"
                      className="tg-cat-chip"
                      aria-pressed={selected}
                      onClick={() => {
                        const next = selected
                          ? topicForm.eventCategories.filter((c) => c !== cat.code)
                          : [...topicForm.eventCategories, cat.code];
                        setTopicForm({ ...topicForm, eventCategories: next });
                      }}
                    >
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '0.35rem',
                          border: selected ? '1px solid var(--tg-accent)' : '1px solid var(--tg-border-strong)',
                          background: selected ? 'var(--tg-accent)' : 'transparent',
                          color: 'var(--tg-on-accent)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: 1,
                        }}
                      >
                        {selected && <Check size={13} strokeWidth={3} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{cat.label}</div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--tg-text-muted)', marginTop: '0.1rem' }}>
                          {cat.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: device === 'mobile' ? '1fr' : '1.2fr 0.8fr',
                gap: '0.75rem',
              }}
            >
              <div className="tg-field">
                <span className="tg-field-label">Mode Anti-Spam</span>
                {renderAdaptiveSelect({
                  id: 'tg-topic-mode',
                  value: topicForm.dispatchMode,
                  onChange: (val) => setTopicForm({ ...topicForm, dispatchMode: val as TelegramDispatchMode }),
                  options: [
                    {
                      value: 'smart_digest',
                      label: 'Smart Burst Digest (Disarankan)',
                      description: 'Kejadian pertama langsung dikirim, lonjakan berikutnya diringkas otomatis',
                    },
                    {
                      value: 'instant_paced',
                      label: 'Antrean 1-per-1 Berjeda',
                      description: 'Semua pesan dikirim terpisah sesuai jeda pacing grup',
                    },
                  ],
                  title: 'Pilih Mode Anti-Spam',
                  ariaLabel: 'Mode anti-spam topik',
                })}
              </div>

              <div className="tg-field">
                <label className="tg-field-label" htmlFor="tg-topic-burst">
                  Jendela Digest (detik)
                </label>
                <input
                  id="tg-topic-burst"
                  type="number"
                  min={5}
                  max={300}
                  className="tg-input tg-mono"
                  disabled={topicForm.dispatchMode !== 'smart_digest'}
                  value={topicForm.burstWindowSec}
                  onChange={(e) => setTopicForm({ ...topicForm, burstWindowSec: e.target.value })}
                />
              </div>
            </div>

            <div className="tg-field">
              <span className="tg-field-label">Ambang Keparahan Minimum</span>
              {renderAdaptiveSelect({
                id: 'tg-topic-min-severity',
                value: topicForm.minSeverity,
                onChange: (val) => setTopicForm({ ...topicForm, minSeverity: normalizeTelegramMinSeverity(val) }),
                options: TELEGRAM_TOPIC_MIN_SEVERITY_OPTIONS,
                title: 'Pilih Filter Keparahan Topik',
                ariaLabel: 'Ambang keparahan notifikasi topik',
              })}
              <span className="tg-field-help">
                Audit rutin seperti login sukses tetap dicatat di database platform, sedangkan topik ini hanya menerima notifikasi Telegram sesuai ambang keparahan yang dipilih.
              </span>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={topicForm.isActive}
                onChange={(e) => setTopicForm({ ...topicForm, isActive: e.target.checked })}
              />
              <span>Aktifkan routing untuk topik ini</span>
            </label>
          </>
        )}
      </TelegramOverlay>

      {/* ==================================================================== */}
      {/* OVERLAY: TEST SEND                                                   */}
      {/* ==================================================================== */}
      <TelegramOverlay
        open={Boolean(testModal)}
        onClose={() => setTestModal(null)}
        device={device}
        isDark={isDark}
        title="Kirim Pesan Uji Coba Telegram"
        subtitle="Pesan tercatat dulu di tabel outbox lalu dikirim oleh worker anti-spam"
        icon={<Send size={18} strokeWidth={1.75} />}
        modalId="telegram-test-send"
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
        footer={
          <>
            <button type="button" className="tg-btn" onClick={() => setTestModal(null)}>
              Batal
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-primary"
              disabled={busyAction === 'test-send'}
              onClick={() => void handleSendTest()}
            >
              <Send size={14} strokeWidth={1.75} />
              <span>{busyAction === 'test-send' ? 'Mengirim...' : 'Masukkan ke Antrean'}</span>
            </button>
          </>
        }
      >
        {testModal && (
          <>
            {formError && (
              <div
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.6rem',
                  background: 'var(--tg-danger-bg)',
                  color: 'var(--tg-danger-fg)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {formError}
              </div>
            )}

            <div className="tg-field">
              <span className="tg-field-label">Topik Tujuan</span>
              {renderAdaptiveSelect({
                id: 'tg-test-topic',
                value: testModal.topicId,
                onChange: (val) => setTestModal({ ...testModal, topicId: val }),
                options: topicSelectOptions,
                title: 'Pilih Topik Tujuan Tes',
                ariaLabel: 'Topik tujuan pesan tes',
              })}
            </div>

            <div className="tg-field">
              <label className="tg-field-label" htmlFor="tg-test-msg">
                Isi Pesan Kustom (Opsional)
              </label>
              <textarea
                id="tg-test-msg"
                className="tg-textarea"
                placeholder="Kosongkan untuk memakai template uji koneksi standar Catavor..."
                value={testModal.message}
                onChange={(e) => setTestModal({ ...testModal, message: e.target.value })}
              />
            </div>
          </>
        )}
      </TelegramOverlay>

      {/* ==================================================================== */}
      {/* OVERLAY: DELETE CONFIRMATION                                         */}
      {/* ==================================================================== */}
      <TelegramOverlay
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        device={device}
        isDark={isDark}
        title="Konfirmasi Penghapusan"
        subtitle="Riwayat log antrean lama tetap tersimpan secara historis"
        icon={<AlertTriangle size={18} strokeWidth={1.75} />}
        modalId="telegram-confirm-delete"
        useBackHandler={useBackHandler}
        MobileSheetStackComponent={MobileSheetStackComponent}
        footer={
          <>
            <button type="button" className="tg-btn" onClick={() => setConfirmDelete(null)}>
              Batal
            </button>
            <button
              type="button"
              className="tg-btn tg-btn-danger"
              disabled={busyAction === 'confirm-delete'}
              onClick={() => void handleConfirmDelete()}
            >
              {busyAction === 'confirm-delete' ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
          </>
        }
      >
        {confirmDelete && (
          <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--tg-text-secondary)' }}>
            Anda yakin ingin menghapus{' '}
            <strong>
              {confirmDelete.kind === 'bot' ? 'Bot' : confirmDelete.kind === 'group' ? 'Grup' : 'Topik'}{' '}
              {confirmDelete.name}
            </strong>
            ?{' '}
            {confirmDelete.kind === 'group'
              ? 'Semua topik di bawah grup ini juga akan dihapus, tetapi rekaman log outbox historis tetap utuh.'
              : 'Rekaman log outbox sebelumnya tetap terjaga di database.'}
          </p>
        )}
      </TelegramOverlay>
    </section>
  );
};

export default AdminTelegramConsole;
