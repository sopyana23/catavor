import { useFinancePage } from '../../../shared/finance/useFinancePage';
import type { GatewaySyncFeedback } from '../../../shared/finance/GatewayCheckoutExperience';
import { useFinanceSection } from '../../../shared/finance/financeControlsHelpers';
import { fetchDynamicCouponPlanOptions, normalizeCouponPlanCodes, type CouponPlanOption } from '../../../shared/finance/couponPlanScope';
import { buildPaymentSettingsPayload } from '../../../shared/finance/paymentSettingsHelper';







import { usePlatformBranding } from '../../../shared/branding/platformBranding';
import { resolveOrUploadDeferredImage, revokeAttachmentBlobUrls, revokePendingBlobUrl, revokeRemovedAttachmentBlobUrls, rollbackUploadedStorageObject, stageDeferredImageFile } from '../../../shared/upload/deferredImageUpload';
import type { StagedImageSelection } from '../../../shared/upload/deferredImageUpload';
import type { AuditChainVerifyReport } from '../../../shared/audit/auditHelpers';
import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { Store as StoreIcon, AlertOctagon, LifeBuoy, CreditCard, Radio, Cpu, Send, Layers, History, ShieldCheck, CheckCircle2, AlertTriangle, RefreshCw, Lock, TrendingUp, DollarSign } from 'lucide-react';
const TabletPolicyManager = React.lazy(() => import('./TabletPolicyManager').then(m => ({ default: m.TabletPolicyManager })));
import { ErrorBoundary } from './ErrorBoundary';
import { FormattedText } from './FormattedText';
import { LazyRichTextarea as RichTextarea } from './LazyRichTextarea';
import { checkUrlSecurity, cleanDomainString } from '../utils/urlSecurity';
import { TabletRailNav } from './TabletRailNav';
const TabletMarketIntelView = React.lazy(() => import('./TabletMarketIntelView').then(m => ({ default: m.TabletMarketIntelView })));
const TabletPlatformStoresView = React.lazy(() => import('./TabletPlatformStoresView').then(m => ({ default: m.TabletPlatformStoresView })));
const AdminRBACManagement = React.lazy(() => import('./AdminRBACManagement').then(m => ({ default: m.AdminRBACManagement })));
const MFASettingsView = React.lazy(() => import('./MFASettingsView').then(m => ({ default: m.MFASettingsView })));
const TabletConnectedDevicesView = React.lazy(() => import('./TabletConnectedDevicesView').then(m => ({ default: m.TabletConnectedDevicesView })));
const TabletAutomationConsole = React.lazy(() => import('./AutomationCatalog').then(m => ({ default: m.TabletAutomationConsole })));
const AdminTelegramConsole = React.lazy(() => import('../../../shared/telegram/AdminTelegramConsole').then(m => ({ default: m.AdminTelegramConsole })));
const AdminMonetizationConsole = React.lazy(() => import('../../../shared/monetization/AdminMonetizationConsole').then(m => ({ default: m.AdminMonetizationConsole })));
const AdminBroadcastConsole = React.lazy(() => import('../../../shared/broadcast/AdminBroadcastConsole').then(m => ({ default: m.AdminBroadcastConsole })));
const PlatformBrandingConsole = React.lazy(() => import('../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
import type { DocumentPreviewData } from './DocumentPreviewModal';
const DocumentPreviewModal = React.lazy(() => import('./DocumentPreviewModal').then(m => ({ default: m.DocumentPreviewModal })));
import { TabletCustomSelect, type TabletSelectOption } from './TabletCustomSelect';
import {
  type UserRBACInfo,
  getRoleBadge,
  isSuperAdmin,
  hasPermission,
  derivePortalCapabilities,
  isViewPermitted,
  getDefaultViewForCapabilities,
} from '../utils/rbac';
import { AccessDeniedPanel } from '../../../shared/rbac/AccessDeniedPanel';
import { smartBack, useModalBackHandler } from '../utils/navigation';
import { useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { broadcastAuthEvent } from '../utils/authSync';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { PlatformNotificationBell } from '../../../shared/finance/PlatformNotificationBell';
import { interpolateCannedTemplate, resolveTicketStoreTitle } from '../../../shared/support/supportHelpers';
import {
  formatTicketPriorityLabel,
  getModerationActionLabel,
  requiresMandatoryOfficialReason,
} from '../../../shared/admin/humanLabels';
import { formatReportStatusLabel } from '../../../shared/moderation/itemModerationBadge';

import {
  REKBER_FACTORY_DEFAULTS,
  TICKET_CATEGORY_OPTIONS,
  TICKET_PRIORITY_FILTER_OPTIONS,
  describeSubscriptionOrderHelper,
} from '../utils/tabletPlatformConsoleHelpers';
export { REKBER_FACTORY_DEFAULTS };
const TabletPlatformReportsView = React.lazy(() => import('../views/platform/TabletPlatformReportsView').then(m => ({ default: m.TabletPlatformReportsView })));
const TabletPlatformSupportView = React.lazy(() => import('../views/platform/TabletPlatformSupportView').then(m => ({ default: m.TabletPlatformSupportView })));
const TabletPlatformFinanceView = React.lazy(() => import('../views/platform/TabletPlatformFinanceView').then(m => ({ default: m.TabletPlatformFinanceView })));
const TabletPlatformMasterDataView = React.lazy(() => import('../views/platform/TabletPlatformMasterDataView').then(m => ({ default: m.TabletPlatformMasterDataView })));
const TabletPlatformAuditView = React.lazy(() => import('../views/platform/TabletPlatformAuditView').then(m => ({ default: m.TabletPlatformAuditView })));
const TabletPlatformOverlayModals = React.lazy(() => import('../views/platform/TabletPlatformOverlayModals').then(m => ({ default: m.TabletPlatformOverlayModals })));

export interface TabletPlatformConsoleProps {
  token: string;
  currentUser: UserRBACInfo | null;
  onLogout: () => void;
}

export const TabletPlatformConsole: React.FC<TabletPlatformConsoleProps> = ({
  token,
  currentUser,
  onLogout
}) => {
  // Theme Mode: Strictly Light and Dark Mode only for Platform Admin
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('catavor_admin_theme_mode') as 'dark' | 'light') || 'dark';
    }
    return 'dark';
  });

  const toggleTheme = () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('catavor_admin_theme_mode', next);
    }
  };

  const isDark = themeMode === 'dark';
  usePlatformBranding({ syncHead: true });

  useLayoutEffect(() => {
    const attr = isDark ? 'admin-dark' : 'admin-light';
    document.documentElement.setAttribute('data-theme', attr);
    document.body.setAttribute('data-theme', attr);
  }, [isDark]);

  const theme = useMemo(() => ({
    surface: isDark ? '#111827' : '#ffffff',
    card: isDark ? '#1e293b' : '#ffffff',
    cardAlt: isDark ? '#0f172a' : '#f8fafc',
    border: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
    inputBg: isDark ? '#0f172a' : '#ffffff',
    modalBg: isDark ? '#111827' : '#ffffff',
    modalOverlay: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
    textPrimary: isDark ? '#f8fafc' : '#0f172a',
    textSecondary: isDark ? '#94a3b8' : '#475569',
    textMuted: isDark ? '#94a3b8' : '#475569',
    primary: isDark ? '#38bdf8' : '#0369a1',
    chipActiveBg: isDark ? '#6ee7b7' : '#047857'
  }), [isDark]);

  // Responsive Tablet Form-Factor Tracking (Tablet Mini < 880px vs Tablet Lebar >= 880px)
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 880;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsNarrowScreen(window.innerWidth < 880);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Navigation View State synced with URL (?tab=...)
  const normalizeTabletTab = useCallback((raw: string | null): string => {
    if (!raw) return 'dashboard';
    const t = raw.toLowerCase().trim();
    if (['dashboard', 'overview', 'home'].includes(t)) return 'dashboard';
    if (['staff', 'rbac', 'roles', 'users'].includes(t)) return 'staff';
    if (['stores', 'merchants', 'toko'].includes(t)) return 'stores';
    if (['reports', 'compliance', 'laporan'].includes(t)) return 'reports';
    if (['support', 'helpdesk', 'help', 'bantuan', 'tickets', 'chat'].includes(t)) return 'support';
    if (['finance', 'keuangan', 'billing', 'orders'].includes(t)) return 'finance';
    if (['broadcast', 'siaran', 'notifikasi'].includes(t)) return 'broadcast';
    if (['automation', 'bot', 'bots', 'otomatisasi', 'cron', 'engine', 'workers'].includes(t)) return 'automation';
    if (['telegram', 'telegram_bots', 'telegram-bot', 'tg'].includes(t)) return 'telegram';
    if (['market_intel', 'market-intel', 'intel', 'intelligence', 'riset', 'b2b'].includes(t)) return 'market_intel';
    if (['monetization', 'iklan', 'ads', 'google'].includes(t)) return 'monetization';
    if (['policies', 'policy', 'kebijakan', 'legal', 'settings', 'setting', 'terms', 'aturan'].includes(t)) return 'policies';
    if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(t)) return 'branding';
    if (['master-data', 'master_data', 'domains', 'safe_domains', 'whitelist', 'domain', 'master', 'masters', 'templates', 'canned', 'faq', 'faqs', 'company', 'perusahaan', 'contact', 'kontak'].includes(t)) return 'master-data';
    if (['audit', 'logs', 'activity', 'jejak'].includes(t)) return 'audit';
    if (['security', 'sessions', 'devices', 'account', 'keamanan', 'perangkat'].includes(t)) return 'security';
    return 'dashboard';
  }, []);

  const caps = useMemo(() => derivePortalCapabilities(currentUser), [currentUser]);
  const canAccessRBAC = Boolean(caps.canAccessRBAC);
  const canAccessCompliance = Boolean(caps.canAccessCompliance);
  const canSuspendStores = Boolean(caps.canSuspendStores);
  const canAccessSupport = Boolean(caps.canAccessSupport);
  const canManageSupportTemplates = Boolean(caps.canManageSupportTemplates);
  const canAccessFinance = Boolean(caps.canAccessFinance);
  const canReadOrders = Boolean(caps.canReadOrders);
  const canReadRevenue = Boolean(caps.canReadRevenue);
  const canAccessBroadcast = Boolean(caps.canAccessBroadcast);
  const canAccessAutomation = Boolean(caps.canAccessAutomation);
  const canAccessTelegram = Boolean(caps.canAccessTelegram);
  const canManageTelegram = Boolean(caps.canManageTelegram);
  const canAccessMonetization = Boolean(caps.canAccessMonetization);
  const canManageSystemSettings = Boolean(caps.canManageSystemSettings);
  const canAccessMasterData = Boolean(caps.canAccessMasterData);
  const canAccessSettingsRead = Boolean(caps.canAccessSettingsRead);
  const canAccessAudit = Boolean(caps.canAccessAudit);
  const canAccessMarketIntel = Boolean(caps.canAccessMarketIntel);
  const canReplySupport = Boolean(caps.canReplySupport);
  const canManageFinance = Boolean(caps.canManageOrders);
  const canManagePaymentSettings = Boolean(caps.canManagePaymentSettings);
  const canManageCoupons = Boolean(caps.canManageCoupons);
  const canManageReports = canAccessCompliance && (Boolean(caps.isSuperAdmin) || hasPermission(currentUser, 'compliance:reports:manage'));

  const [activeView, setActiveView] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const bId = params.get('broadcast_id') || params.get('broadcast') || params.get('notif_id');
      if (bId) return 'broadcast';
      const tab = params.get('tab') || params.get('view') || params.get('division');
      if (tab) return normalizeTabletTab(tab);
    }
    return normalizeTabletTab(getDefaultViewForCapabilities(caps, currentUser?.platform_role));
  });

  // Synchronize on browser history popstate (Back/Forward navigation)
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === 'undefined' || window.__catavor_is_modal_popping) return;
      if ((window as unknown as { __catavor_broadcast_dirty_guard?: (cb?: () => void) => boolean }).__catavor_broadcast_dirty_guard?.()) {
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const bId = params.get('broadcast_id') || params.get('broadcast') || params.get('notif_id');
      if (bId) {
        setActiveView('broadcast');
        return;
      }
      const tab = params.get('tab') || params.get('view') || params.get('division');
      setActiveView(normalizeTabletTab(tab));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [normalizeTabletTab]);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [broadcastSubView, setBroadcastSubView] = useState<string>('list');

  // Reset viewport and internal scrollable console panes whenever switching views
  useScrollToTopOnNavigation([activeView, broadcastSubView], { skipInitial: false });

  const showToast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const performSwitchView = (newView: string) => {
    const target = normalizeTabletTab(newView);
    setActiveView(target);
    if (target === 'broadcast') {
      setBroadcastSubView('list');
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      // Canonical tab name across ecosystem: 'rbac' for staff, 'master_data' for master-data
      const canonicalTab = target === 'staff' ? 'rbac' : (target === 'master-data' ? 'master_data' : target);
      url.searchParams.set('tab', canonicalTab);
      url.searchParams.delete('subview');
      url.searchParams.delete('subtab');
      if (target !== 'finance') {
        url.searchParams.delete('sub');
      }
      url.searchParams.delete('broadcast_id');
      window.history.pushState({ tab: canonicalTab }, '', url.toString());
    }
  };

  // Switch View & sync canonical URL (?tab=...)
  const handleSwitchView = (newView: string) => {
    const target = normalizeTabletTab(newView);
    if (activeView === 'broadcast' && target !== 'broadcast' && typeof window !== 'undefined') {
      const guard = (window as unknown as { __catavor_broadcast_dirty_guard?: (cb?: () => void) => boolean }).__catavor_broadcast_dirty_guard;
      if (guard && guard(() => performSwitchView(newView))) {
        return;
      }
    }
    performSwitchView(newView);
  };

  // RBAC gates derived above via derivePortalCapabilities(currentUser)

  // Header Title metadata
  const viewMetadata = useMemo(() => {
    switch (activeView) {
      case 'dashboard':
        return { title: 'Ringkasan Eksekutif Platform', subtitle: 'Pusat komando dan metrik operasional ekosistem' };
      case 'staff':
        return { title: 'Staf & Role RBAC', subtitle: 'Matriks izin akses dan penugasan staf pengelola' };
      case 'stores':
        return { title: 'Tata Kelola Profil Merchant', subtitle: 'Direktori katalog terdaftar dan kepatuhan akun' };
      case 'reports':
        return { title: 'Kepatuhan & Laporan Masyarakat', subtitle: 'Antrean penertiban komoditas ilegal dan pelanggaran katalog' };
      case 'support':
        return { title: 'Pusat Bantuan & Helpdesk CS', subtitle: 'Penanganan tiket kendala merchant dan percakapan' };
      case 'finance':
        return { title: 'Keuangan & Verifikasi Billing', subtitle: 'Verifikasi aktivasi paket Pro dan invoice langganan' };
      case 'broadcast':
        if (broadcastSubView === 'create') {
          return { title: 'Buat Siaran Baru', subtitle: 'Konfigurasi target audiens, jadwal tayang, dan konten siaran' };
        }
        if (broadcastSubView === 'edit') {
          return { title: 'Edit Siaran Broadcast', subtitle: 'Perbarui isi pengumuman atau jadwal tayang siaran' };
        }
        if (broadcastSubView === 'detail') {
          return { title: 'Rincian Siaran Broadcast', subtitle: 'Analitik keterbacaan dan detail pengumuman' };
        }
        return { title: 'Siaran Broadcast Pengumuman', subtitle: 'Penyampaian notifikasi masal ke seluruh merchant' };
      case 'market_intel':
      case 'market-intel':
        return { title: 'Riset Pasar & Intelijen Permintaan B2B', subtitle: 'Analitik tren belanja nasional, demand gap, dan benchmark harga' };
      case 'automation':
        return { title: 'Mesin Otomatisasi', subtitle: 'Status, jadwal, dan riwayat pekerjaan platform' };
      case 'telegram':
        return { title: 'Bot Telegram & Antrean Anti-Spam', subtitle: 'Multi-bot, grup/topik dinamis, dan monitoring outbox database' };
      case 'monetization':
        return { title: 'Monetisasi & Integrasi Google', subtitle: 'Pengaturan Google AdSense, ads.txt dan GA4' };
      case 'policies':
        return { title: 'Kebijakan & Legalitas Platform', subtitle: '7 pilar regulasi, editor pasal terstruktur, dan banner legal' };
      case 'branding':
        return { title: 'Branding & Logo Platform', subtitle: 'Logo header terang/gelap, favicon tab browser, dan header email platform' };
      case 'master-data':
        return { title: 'Master Data & Konten', subtitle: 'Profil PT, kontak resmi, branding, FAQ, kebijakan, rekber, domain & CS' };
      case 'audit':
        return { title: 'System-Wide Audit Trail', subtitle: 'Jejak rekaman forensik seluruh tindakan administratif' };
      case 'security':
        return { title: 'Keamanan Akun & Sesi Aktif', subtitle: 'Verifikasi dua langkah (MFA) dan daftar perangkat terhubung' };
      default:
        return { title: 'Konsol Operasional Platform', subtitle: 'Sistem tata kelola terpadu Catavor' };
    }
  }, [activeView, broadcastSubView]);

  const onLogoutRef = useRef(onLogout);
  const activeViewRef = useRef(activeView);
  const tokenRef = useRef(token);
  useLayoutEffect(() => {
    onLogoutRef.current = onLogout;
    activeViewRef.current = activeView;
    tokenRef.current = token;
  });
  // Centralized authenticated fetch with automatic 401 session eviction
  const authFetch = useCallback(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const res = await fetch(input, init);
    const refreshedToken = res.headers.get('X-Refreshed-Token');
    if (refreshedToken) {
      try {
        markClientSessionActive();
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
      } catch { }
    }
    if (res.status === 401) {
      onLogoutRef.current();
      throw new Error('UNAUTHORIZED');
    }
    return res;
  }, []);

  // Dynamic Badge Counters & Summary Metrics
  const [metrics, setMetrics] = useState({
    active_stores: 0,
    dormant_stores: 0,
    total_stores: 0,
    total_revenue: 0,
    pro_stores: 0
  });
  const [pendingReportsCount, setPendingReportsCount] = useState(0);
  const [urgentTicketsCount, setUrgentTicketsCount] = useState(0);
  const [actionRequiredTicketsCount, setActionRequiredTicketsCount] = useState(0);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [sseStatus, setSseStatus] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting'>('idle');
  const [automationVitals, setAutomationVitals] = useState<{ healthy: number; total: number; loading: boolean; error: boolean }>({
    healthy: 0,
    total: 0,
    loading: false,
    error: false
  });
  const orderPageProvidesTotals = useRef(false);

  // Load metrics from backend (guarded by user permissions & auth-transition ref to prevent token-rotation loops)
  const hasStatsToken = Boolean(token);
  const loadPlatformStats = useCallback(async () => {
    const activeToken = hasStatsToken
      ? (tokenRef.current || COOKIE_SESSION_MARKER)
      : (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '');
    if (!activeToken) return;
    try {
      // 0. Automation worker health vitals (only if user has automation permission)
      if (canAccessAutomation) {
        setAutomationVitals(prev => ({ ...prev, loading: true, error: false }));
        try {
          const autoRes = await authFetch('/api/admin/automation/status', {
            credentials: 'include'
          });
          if (autoRes.ok) {
            const aj = await autoRes.json();
            const healthy = typeof aj.healthy_workers === 'number' ? aj.healthy_workers : 0;
            const total = typeof aj.total_workers === 'number' ? aj.total_workers : (Array.isArray(aj.workers) ? aj.workers.length : 0);
            setAutomationVitals({ healthy, total, loading: false, error: false });
          } else {
            setAutomationVitals(prev => ({ ...prev, loading: false, error: true }));
          }
        } catch {
          setAutomationVitals(prev => ({ ...prev, loading: false, error: true }));
        }
      }

      // 1. Dormancy metrics (only if user has compliance permission)
      if (canAccessCompliance) {
        try {
          const dormRes = await fetch('/api/admin/dormancy/metrics', {
            credentials: 'include'
          });
          if (dormRes.ok) {
            const j = await dormRes.json();
            if (j.data) {
              setMetrics(prev => ({
                ...prev,
                active_stores: j.data.active_stores || 0,
                dormant_stores: j.data.dormant_stores || 0,
                total_stores: j.data.total_stores || 0
              }));
            }
          }
        } catch {
          // Gracefully continue
        }
      }

      // 2. Pending reports count (only if user has compliance permission)
      if (canAccessCompliance) {
        try {
          const repRes = await fetch('/api/admin/reports?status=pending&limit=1', {
            credentials: 'include'
          });
          if (repRes.ok) {
            const rj = await repRes.json();
            setPendingReportsCount(rj.pagination?.total || (rj.data ? rj.data.length : 0));
          }
        } catch {
          // Gracefully continue
        }
      }

      // 3. Support tickets (only if user has support permission)
      if (canAccessSupport) {
        try {
          const tckRes = await authFetch('/api/admin/support/tickets?limit=1', {
            credentials: 'include'
          });
          if (tckRes.ok) {
            const tj = await tckRes.json();
            const list = tj.data || [];
            const urgent = typeof tj.metrics?.urgent === 'number'
              ? tj.metrics.urgent
              : list.filter((t: any) => (t.priority === 'urgent' || t.priority === 'high') && t.status !== 'resolved' && t.status !== 'closed').length;
            const actionReq = typeof tj.metrics?.action_required === 'number'
              ? tj.metrics.action_required
              : list.filter((t: any) => t.status === 'open' || t.status === 'waiting_agent').length;
            setUrgentTicketsCount(urgent);
            setActionRequiredTicketsCount(actionReq);
          }
        } catch {
          // Gracefully continue
        }
      }

      // 4. Pending billing orders (only if user has order-read permission)
      if (canReadOrders && !orderPageProvidesTotals.current) {
        try {
          const ordRes = await fetch('/api/admin/subscription/orders?summary=1', {
            credentials: 'include'
          });
          if (ordRes.ok) {
            const oj = await ordRes.json();
            const { pending = 0, paid = 0, revenue = 0 } = oj.summary || {};
            setPendingOrdersCount(pending);
            setMetrics(prev => ({
              ...prev,
              total_revenue: revenue ?? 0,
              pro_stores: paid
            }));
          }
        } catch {
          // Gracefully continue
        }
      }
    } catch {
      // Fail gracefully
    }
  }, [hasStatsToken, canAccessAutomation, canAccessCompliance, canAccessSupport, canReadOrders, authFetch]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadPlatformStats();
    });
    return () => {
      cancelled = true;
    };
  }, [loadPlatformStats]);

  // Global In-App Document & Image Preview Modal state (matching TabletHelpdeskView & Desktop standards)
  const [docPreview, setDocPreview] = useState<DocumentPreviewData | null>(null);

  const supportAttachmentSrc = (att: any): string => {
    if (!att) return '';
    if (att.blob_url || att.blobUrl) return att.blob_url || att.blobUrl;
    if (att.id) return `/api/support/attachments/${att.id}`;
    return att.file_url || '';
  };

  const openDocumentPreview = (att: any) => {
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const isPdf = (att.file_type || '').includes('pdf') ||
      (att.file_name || '').toLowerCase().endsWith('.pdf') ||
      (att.file_url || '').toLowerCase().endsWith('.pdf');

    setDocPreview({
      isOpen: true,
      id: att.id,
      url: supportAttachmentSrc(att),
      blobUrl: att.blob_url || att.blobUrl,
      fileName: att.file_name || (isPdf ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran'),
      fileSize: att.file_size,
      fileType: att.file_type || (isPdf ? 'application/pdf' : isImage ? 'image/jpeg' : 'application/octet-stream')
    });
  };

  const handleDownloadAttachment = async (att: any, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const fileName = att.file_name || (isImage ? 'Lampiran_Gambar.jpg' : 'Dokumen.pdf');

    try {
      if (att.blob_url || att.blobUrl) {
        const link = document.createElement('a');
        link.href = att.blob_url || att.blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }
      const targetUrl = att.id ? `/api/support/attachments/${att.id}?download=1` : (att.file_url || supportAttachmentSrc(att));
      const res = await fetch(targetUrl, {
        credentials: 'include'
      });
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
    } catch (err) {
      console.warn('Direct download blob error, falling back:', err);
    }

    const link = document.createElement('a');
    link.href = att.id ? `/api/support/attachments/${att.id}?download=1` : (att.file_url || supportAttachmentSrc(att) || '#');
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // =========================================================================
  // SUB-VIEW: REPORTS (Kepatuhan & Laporan Pelanggaran)
  // =========================================================================
  const [reports, setReports] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
  const [selectedReportDetail, setSelectedReportDetail] = useState<any | null>(null);
  const [selectedReportDetailLoading, setSelectedReportDetailLoading] = useState(false);
  const [reportActiveEvidence, setReportActiveEvidence] = useState<any[]>([]);
  const [reportPriorHistory, setReportPriorHistory] = useState<any[]>([]);
  const [reportsFilter, setReportsFilter] = useState<'all' | 'pending' | 'investigating' | 're_review' | 'action_taken' | 'banned' | 'dismissed' | 'resolved'>('all');
  const [reportsTargetFilter, setReportsTargetFilter] = useState<'all' | 'item' | 'catalog'>('all');
  const [reportsSearchQuery, setReportsSearchQuery] = useState('');
  const [debouncedReportsSearch, setDebouncedReportsSearch] = useState('');
  const [reportMetrics, setReportMetrics] = useState<any | null>(null);
  const [reportsPagination, setReportsPagination] = useState<{ page: number; limit: number; total: number; total_pages: number }>({ page: 1, limit: 12, total: 0, total_pages: 1 });
  const [moderationStatus, setModerationStatus] = useState<string>('pending');
  const [moderationAction, setModerationAction] = useState<string>('none');
  const [officialReason, setOfficialReason] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [suspendDurationDays, setSuspendDurationDays] = useState<number>(7);
  const [isSubmittingModeration, setIsSubmittingModeration] = useState(false);
  const [showModerationConfirmModal, setShowModerationConfirmModal] = useState(false);
  const [bannedConfirmModalReport, setBannedConfirmModalReport] = useState<any | null>(null);
  const [bannedConfirmAcknowledged, setBannedConfirmAcknowledged] = useState(false);

  // Global target counts for compliance reports in tablet (prefer server metrics over current page slice)
  const reportTargetCounts = useMemo(() => {
    const item = typeof reportMetrics?.item_count === 'number'
      ? reportMetrics.item_count
      : reports.filter(r => r.target_type !== 'catalog' && r.target_type !== 'store').length;
    const catalog = typeof reportMetrics?.catalog_count === 'number'
      ? reportMetrics.catalog_count
      : reports.filter(r => r.target_type === 'catalog' || r.target_type === 'store').length;
    const total = reportMetrics ? reportMetrics.total : reports.length;
    return { total, item, catalog };
  }, [reports, reportMetrics]);

  // Dynamic Status Options for Reports in tablet: strictly count > 0
  const reportStatusOptions = useMemo<TabletSelectOption[]>(() => {
    const list: TabletSelectOption[] = [
      { value: 'all', label: 'Semua Status Laporan', count: reportMetrics ? reportMetrics.total : reports.length },
      { value: 'pending', label: 'Menunggu', count: reportMetrics ? reportMetrics.pending : reports.filter(r => r.status === 'pending').length },
      { value: 'investigating', label: 'Investigasi', count: reportMetrics ? reportMetrics.investigating : reports.filter(r => r.status === 'investigating' || r.status === 'in_review').length },
      { value: 're_review', label: 'Revisi Masuk', count: reportMetrics ? (reportMetrics.re_review || 0) : reports.filter(r => r.status === 're_review').length },
      { value: 'action_taken', label: 'Ditindak', count: reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter(r => (r.status === 'action_taken' || (r.action_taken && r.action_taken !== 'none')) && r.action_taken !== 'catalog_banned' && r.status !== 'banned').length },
      { value: 'banned', label: 'Banned', count: reportMetrics ? (reportMetrics.banned || 0) : reports.filter(r => r.status === 'banned' || r.action_taken === 'catalog_banned').length },
      { value: 'dismissed', label: 'Ditolak', count: reportMetrics ? reportMetrics.dismissed : reports.filter(r => r.status === 'dismissed').length },
      { value: 'resolved', label: 'Selesai', count: reportMetrics ? reportMetrics.resolved : reports.filter(r => r.status === 'resolved').length }
    ];
    return list.filter(opt => opt.value === 'all' || (typeof opt.count === 'number' && opt.count > 0));
  }, [reportMetrics, reports]);

  // Target Options for Reports in tablet: always keep all target options selectable regardless of active filter
  const reportTargetOptions = useMemo<TabletSelectOption[]>(() => {
    return [
      { value: 'all', label: 'Semua Target', count: reportTargetCounts.total },
      { value: 'item', label: 'Hanya Item', count: reportTargetCounts.item > 0 ? reportTargetCounts.item : undefined },
      { value: 'catalog', label: 'Katalog Merchant', count: reportTargetCounts.catalog > 0 ? reportTargetCounts.catalog : undefined }
    ];
  }, [reportTargetCounts]);

  // Safety auto-resets for tablet compliance reports
  if (reportsFilter !== 'all' && reportStatusOptions.length > 1 && !reportStatusOptions.some(opt => opt.value === reportsFilter)) {
    setReportsFilter('all');
  }
  if (reportsTargetFilter !== 'all' && reportTargetOptions.length > 1 && !reportTargetOptions.some(opt => opt.value === reportsTargetFilter)) {
    setReportsTargetFilter('all');
  }

  useModalBackHandler({
    isOpen: showModerationConfirmModal,
    onClose: () => {
      setShowModerationConfirmModal(false);
      setBannedConfirmModalReport(null);
      setBannedConfirmAcknowledged(false);
    },
    modalId: 'tablet_moderation_confirm_modal'
  });

  const formatCatalogType = (pType?: string) => {
    const clean = (pType || '').toLowerCase().trim();
    switch (clean) {
      case 'fauna':
        return 'Hewan';
      case 'plant':
        return 'Tanaman';
      case 'physical':
        return 'Barang Fisik';
      case 'digital':
        return 'Produk Digital';
      case 'service':
        return 'Jasa & Layanan';
      case 'food':
        return 'Kuliner';
      case 'property':
        return 'Properti';
      case 'automotive':
        return 'Otomotif';
      default:
        return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Barang Fisik';
    }
  };

  // 300ms Debounce for reports search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedReportsSearch(reportsSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [reportsSearchQuery]);

  const reportsFilterRef = useRef(reportsFilter);
  const reportsTargetFilterRef = useRef(reportsTargetFilter);
  const debouncedReportsSearchRef = useRef(debouncedReportsSearch);
  useLayoutEffect(() => {
    reportsFilterRef.current = reportsFilter;
    reportsTargetFilterRef.current = reportsTargetFilter;
    debouncedReportsSearchRef.current = debouncedReportsSearch;
  });

  // Server-side fetch compliance reports list
  const fetchReports = useCallback(async (
    page = 1,
    statusArg?: typeof reportsFilter,
    targetArg?: typeof reportsTargetFilter,
    searchArg?: string
  ) => {
    if (!token) return;
    const status = statusArg ?? reportsFilterRef.current;
    const target = targetArg ?? reportsTargetFilterRef.current;
    const search = searchArg ?? debouncedReportsSearchRef.current;
    setReportsLoading(true);
    try {
      const q = new URLSearchParams({
        page: String(page),
        limit: '12',
        status: status,
        target_type: target,
        search: search
      });
      const res = await authFetch(`/api/admin/reports?${q.toString()}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const j = await res.json();
        const dataList = j.data || [];
        setReports(dataList);
        if (j.pagination) {
          setReportsPagination(j.pagination);
        }
        if (j.metrics) {
          setReportMetrics(j.metrics);
          if (typeof j.metrics.pending === 'number') {
            setPendingReportsCount(j.metrics.pending);
          }
        }
        // Auto-select first report only in wide split-view tablet; keep master list visible on portrait/mini tablet
        if (dataList.length > 0) {
          const isSplitTablet = typeof window !== 'undefined' && window.innerWidth >= 880;
          setSelectedReportId(prev => {
            if (prev && dataList.some((r: any) => r.id === prev)) return prev;
            return isSplitTablet ? dataList[0].id : null;
          });
        } else {
          setSelectedReportId(null);
          setSelectedReportDetail(null);
        }
      }
    } catch (e: any) {
      if (e?.message !== 'UNAUTHORIZED') {
        showToast('Gagal memuat antrean laporan', 'error');
      }
    } finally {
      setReportsLoading(false);
    }
  }, [token, authFetch, showToast]);

  // Trigger fetch when tab is reports or filters/search change
  useEffect(() => {
    if (activeView === 'reports' && token) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void fetchReports(1, reportsFilter, reportsTargetFilter, debouncedReportsSearch);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [activeView, token, reportsFilter, reportsTargetFilter, debouncedReportsSearch, fetchReports]);

  // Fetch full report detail including multi-reporter evidence timeline & prior review history
  const fetchReportDetail = useCallback(async (reportId: number, options?: { silent?: boolean }) => {
    if (!reportId || !token) return;
    if (!options?.silent) setSelectedReportDetailLoading(true);
    try {
      const res = await authFetch(`/api/admin/reports/${reportId}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const d = await res.json();
        const rep = d.data;
        setSelectedReportDetail(rep);
        setReportActiveEvidence(d.active_reports || d.active_evidence || []);
        setReportPriorHistory(d.history_reports || d.prior_history || []);

        if (rep) {
          setModerationStatus(rep.status === 'pending' ? 'investigating' : rep.status);
          setModerationAction(rep.action_taken || 'none');
          setOfficialReason(rep.official_reason || '');
          setActionReason(rep.internal_notes || rep.admin_notes || '');
          setSuspendDurationDays(Number(rep.suspend_duration_days) || 7);
        }
      }
    } catch (err: any) {
      if (err?.message !== 'UNAUTHORIZED') {
        // Graceful handling
      }
    } finally {
      if (!options?.silent) setSelectedReportDetailLoading(false);
    }
  }, [token, authFetch]);

  useEffect(() => {
    if (!selectedReportId || !token || activeView !== 'reports') {
      return;
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void fetchReportDetail(selectedReportId);
    });
    return () => { cancelled = true; };
  }, [selectedReportId, token, activeView, fetchReportDetail]);

  const handleUpdateReportStatus = async (
    reportId: number,
    status: string,
    actionTaken: string = 'none',
    notesOrOpts?: string | {
      officialReason?: string;
      internalNotes?: string;
      suspendDurationDays?: number;
      applyEnforcement?: boolean;
    },
    applyEnforcementArg: boolean = true
  ) => {
    const resolvedOfficial = (typeof notesOrOpts === 'object' && notesOrOpts !== null
      ? notesOrOpts.officialReason
      : officialReason) ?? '';
    const resolvedInternal = (typeof notesOrOpts === 'object' && notesOrOpts !== null
      ? notesOrOpts.internalNotes
      : (typeof notesOrOpts === 'string' ? notesOrOpts : actionReason)) ?? '';
    const resolvedSuspendDays = (typeof notesOrOpts === 'object' && notesOrOpts !== null && typeof notesOrOpts.suspendDurationDays === 'number'
      ? notesOrOpts.suspendDurationDays
      : suspendDurationDays);
    const applyEnforcement = (typeof notesOrOpts === 'object' && notesOrOpts !== null && typeof notesOrOpts.applyEnforcement === 'boolean'
      ? notesOrOpts.applyEnforcement
      : applyEnforcementArg);

    const trimmedOfficial = String(resolvedOfficial).trim();
    const trimmedInternal = String(resolvedInternal).trim();

    if (requiresMandatoryOfficialReason(actionTaken) && !trimmedOfficial) {
      showToast('Alasan resmi ke merchant wajib diisi untuk sanksi berat ini.', 'error');
      return;
    }

    setIsSubmittingModeration(true);
    try {
      const payload: Record<string, any> = {
        status,
        action_taken: actionTaken,
        official_reason: trimmedOfficial,
        internal_notes: trimmedInternal,
        admin_notes: trimmedInternal,
        apply_enforcement: applyEnforcement,
      };
      if (actionTaken === 'catalog_suspended') {
        payload.suspend_duration_days = resolvedSuspendDays || 7;
      }
      const res = await authFetch(`/api/admin/reports/${reportId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast(`Tindakan moderasi (${formatReportStatusLabel(status)}) berhasil diterapkan!`, 'success');
        setShowModerationConfirmModal(false);
        setBannedConfirmModalReport(null);
        setBannedConfirmAcknowledged(false);
        await Promise.all([
          fetchReports(reportsPagination.page),
          fetchReportDetail(reportId, { silent: true }),
          loadPlatformStats(),
        ]);
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.message || 'Gagal memperbarui status laporan', 'error');
      }
    } catch (e: any) {
      if (e?.message !== 'UNAUTHORIZED') {
        showToast('Terjadi kesalahan jaringan', 'error');
      }
    } finally {
      setIsSubmittingModeration(false);
    }
  };

  const handleCopyReportWarning = (rep: any) => {
    const storeName = rep.store_title || rep.target_store_name || `Store #${rep.store_id || rep.target_store_id}`;
    const entityName = rep.target_type === 'item' ? (rep.item_name || 'Item') : storeName;
    const caseId = rep.report_number || `#RPT-${rep.id}`;
    const reason = rep.reason_label || rep.reason_category || 'Kepatuhan Etalase';
    const text = `[PERINGATAN RESMI KEPATUHAN CATAVOR]\nKasus: ${caseId}\nTarget: ${entityName} (${storeName})\nKategori: ${reason}\nAlasan Resmi: ${officialReason || actionReason || rep.description || 'Pemeriksaan kepatuhan etalase'}\nStatus: ${formatReportStatusLabel(moderationStatus)}\nTindakan: ${getModerationActionLabel(moderationAction)}\nTanggal: ${new Date().toLocaleString('id-ID')}`;
    navigator.clipboard.writeText(text);
    showToast('Format teks peringatan disalin ke clipboard', 'success');
  };

  // =========================================================================
  // =========================================================================
  // SUB-VIEW: SUPPORT (Helpdesk CS)
  // =========================================================================
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [ticketDetail, setTicketDetail] = useState<any | null>(null);
  const [ticketReply, setTicketReply] = useState('');
  const [supportFilter, setSupportFilter] = useState<'all' | 'action_required' | 'in_progress' | 'waiting_user' | 'urgent' | 'resolved'>('all');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<string>('all');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<string>('all');
  const [ticketSlaFilter, setTicketSlaFilter] = useState<string>('all');
  const [ticketAssignedFilter, setTicketAssignedFilter] = useState<'all' | 'me' | 'unassigned'>('all');
  const [assigningTicketId, setAssigningTicketId] = useState<number | null>(null);
  const [resolvedTimeRangeFilter, setResolvedTimeRangeFilter] = useState<'30d' | '90d' | 'all'>('30d');
  const [supportSearch, setSupportSearch] = useState('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [ticketReplyAttachments, setTicketReplyAttachments] = useState<any[]>([]);
  const prevTicketReplyAttachmentsRef = useRef<any[]>([]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current, ticketReplyAttachments);
    prevTicketReplyAttachmentsRef.current = ticketReplyAttachments;
  }, [ticketReplyAttachments]);
  useEffect(() => () => {
    revokeAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current);
  }, []);
  const [isUploadingTicketAttachment, setIsUploadingTicketAttachment] = useState(false);
  const [isSendingTicketReply, setIsSendingTicketReply] = useState(false);
  const [activePresences, setActivePresences] = useState<any[]>([]);
  const [showCannedModal, setShowCannedModal] = useState(false);

  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketDetailsLoading, setTicketDetailsLoading] = useState(false);
  const [ticketsMetrics, setTicketsMetrics] = useState<any>(null);
  const [ticketsPagination, setTicketsPagination] = useState<{
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
    has_more: boolean;
  }>({
    page: 1,
    limit: 15,
    total_items: 0,
    total_pages: 1,
    has_more: false
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevTypingSentRef = useRef<boolean>(false);
  const isTypingDebounceTimerRef = useRef<any>(null);
  const selectedTicketIdRef = useRef<number | null>(selectedTicketId);
  const ticketsPageRef = useRef<number>(ticketsPagination.page);
  useEffect(() => {
    selectedTicketIdRef.current = selectedTicketId;
  }, [selectedTicketId]);
  useEffect(() => {
    ticketsPageRef.current = ticketsPagination.page;
  }, [ticketsPagination.page]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTicketSearch(supportSearch);
    }, 350);
    return () => clearTimeout(timer);
  }, [supportSearch]);

  // Dynamic Support Category Options: strictly count > 0
  const dynamicTicketCategoryOptions = useMemo<TabletSelectOption[]>(() => {
    const map: Record<string, number> = {};
    tickets.forEach(t => {
      const cat = t.category || 'general';
      map[cat] = (map[cat] || 0) + 1;
    });
    const total = ticketsPagination.total_items || tickets.length;
    const options: TabletSelectOption[] = [
      { value: 'all', label: 'Semua Kategori', count: total }
    ];
    Object.entries(map)
      .filter(([, count]) => count > 0)
      .forEach(([cat, count]) => {
        const matching = TICKET_CATEGORY_OPTIONS.find(o => o.value === cat);
        options.push({
          value: cat,
          label: matching ? matching.label : (cat.charAt(0).toUpperCase() + cat.slice(1)),
          description: matching?.description,
          count
        });
      });
    return options;
  }, [tickets, ticketsPagination.total_items]);

  // Dynamic Support Priority Options: strictly count > 0
  const dynamicTicketPriorityOptions = useMemo<TabletSelectOption[]>(() => {
    const map: Record<string, number> = {};
    tickets.forEach(t => {
      const p = (t.priority || 'medium').toLowerCase();
      map[p] = (map[p] || 0) + 1;
    });
    const total = ticketsPagination.total_items || tickets.length;
    const options: TabletSelectOption[] = [
      { value: 'all', label: 'Semua Prioritas', count: total }
    ];
    TICKET_PRIORITY_FILTER_OPTIONS.forEach(opt => {
      if (opt.value !== 'all') {
        const count = map[opt.value] || 0;
        if (count > 0) {
          options.push({
            ...opt,
            count
          });
        }
      }
    });
    return options;
  }, [tickets, ticketsPagination.total_items]);

  // Dynamic Support Status Options: strictly count > 0
  const dynamicTicketStatusOptions = useMemo<TabletSelectOption[]>(() => {
    const totalCount = ticketsMetrics?.total ?? ticketsPagination.total_items ?? tickets.length;
    const actionRequiredCount = ticketsMetrics?.action_required ?? 0;
    const inProgressCount = ticketsMetrics?.in_progress ?? 0;
    const waitingUserCount = ticketsMetrics?.waiting_user ?? 0;
    const urgentCount = ticketsMetrics?.urgent ?? 0;
    const resolvedCount = ticketsMetrics?.resolved ?? 0;

    const raw: TabletSelectOption[] = [
      { value: 'all', label: 'Semua Status Tiket', count: totalCount },
      { value: 'action_required', label: 'Perlu Respon', count: actionRequiredCount },
      { value: 'in_progress', label: 'Diproses', count: inProgressCount },
      { value: 'waiting_user', label: 'Tunggu Merchant', count: waitingUserCount },
      { value: 'urgent', label: 'Urgent', count: urgentCount },
      { value: 'resolved', label: 'Selesai', count: resolvedCount }
    ];
    return raw.filter(opt => opt.value === 'all' || (opt.count !== undefined && opt.count > 0));
  }, [ticketsMetrics, ticketsPagination.total_items, tickets.length]);

  const activeTabletTriageFilter = ticketPriorityFilter === 'urgent' ? 'urgent' : supportFilter;

  const handleTabletTriageFilterChange = (val: string) => {
    if (val === 'urgent') {
      setTicketPriorityFilter('urgent');
      setSupportFilter('all');
    } else {
      if (ticketPriorityFilter === 'urgent') {
        setTicketPriorityFilter('all');
      }
      setSupportFilter(val as any);
    }
  };

  // Safety auto-resets for tablet support
  const currentTriageFilter = ticketPriorityFilter === 'urgent' ? 'urgent' : supportFilter;
  if (currentTriageFilter !== 'all' && dynamicTicketStatusOptions.length > 1 && !dynamicTicketStatusOptions.some(o => o.value === currentTriageFilter)) {
    if (ticketPriorityFilter === 'urgent') {
      setTicketPriorityFilter('all');
    }
    if (supportFilter !== 'all') {
      setSupportFilter('all');
    }
  }
  if (ticketCategoryFilter !== 'all' && dynamicTicketCategoryOptions.length > 1 && !dynamicTicketCategoryOptions.some(o => o.value === ticketCategoryFilter)) {
    setTicketCategoryFilter('all');
  }
  if (ticketPriorityFilter !== 'all' && dynamicTicketPriorityOptions.length > 1 && !dynamicTicketPriorityOptions.some(o => o.value === ticketPriorityFilter)) {
    setTicketPriorityFilter('all');
  }

  // Support helpers
  const getTicketStatusMeta = useCallback((status: string) => {
    switch (status) {
      case 'open':
      case 'waiting_agent':
        return {
          label: 'Open (Baru)',
          shortLabel: 'Baru',
          color: isDark ? '#22d3ee' : '#155e75',
          bg: 'rgba(6, 182, 212, 0.12)',
          border: 'rgba(6, 182, 212, 0.3)'
        };
      case 'in_progress':
        return {
          label: 'Sedang Diproses',
          shortLabel: 'Diproses',
          color: isDark ? '#fbbf24' : '#92400e',
          bg: 'rgba(245, 158, 11, 0.12)',
          border: 'rgba(245, 158, 11, 0.3)'
        };
      case 'waiting_user':
        return {
          label: 'Menunggu Merchant',
          shortLabel: 'Tunggu Merchant',
          color: isDark ? '#d8b4fe' : '#7e22ce',
          bg: 'rgba(168, 85, 247, 0.12)',
          border: 'rgba(168, 85, 247, 0.3)'
        };
      case 'resolved':
        return {
          label: 'Terselesaikan',
          shortLabel: 'Selesai',
          color: isDark ? '#34d399' : '#047857',
          bg: 'rgba(16, 185, 129, 0.12)',
          border: 'rgba(16, 185, 129, 0.3)'
        };
      case 'closed':
        return {
          label: 'Ditutup Permanen',
          shortLabel: 'Ditutup',
          color: isDark ? '#cbd5e1' : '#475569',
          bg: 'rgba(100, 116, 139, 0.15)',
          border: 'rgba(100, 116, 139, 0.3)'
        };
      default:
        return {
          label: String(status || 'OPEN').toUpperCase(),
          shortLabel: String(status || 'OPEN').toUpperCase(),
          color: isDark ? '#93c5fd' : '#1d4ed8',
          bg: 'rgba(59, 130, 246, 0.12)',
          border: 'rgba(59, 130, 246, 0.3)'
        };
    }
  }, [isDark]);

  const getStoreDisplayName = useCallback((ticket: any) => resolveTicketStoreTitle(ticket), []);

  const getStorePlanBadge = useCallback((ticket: any) => {
    const plan = String(ticket?.store?.plan || ticket?.store_plan || 'free').toLowerCase();
    if (plan === 'pro_business') return 'PRO BISNIS';
    if (plan === 'pro_starter') return 'PRO STARTER';
    if (plan === 'enterprise') return 'ENTERPRISE';
    if (plan === 'pro') return 'PRO';
    return 'FREE';
  }, []);

  const getUserRequesterName = useCallback((ticket: any, msgSender?: any) => {
    if (msgSender?.name) return msgSender.name;
    if (ticket?.user?.name) return ticket.user.name;
    if (ticket?.user_name) return ticket.user_name;
    const rawEmail = ticket?.user?.email || ticket?.user_email || msgSender?.email || '';
    return rawEmail.split('@')[0] || 'Merchant';
  }, []);

  const formatSupportDateTime = useCallback((dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }, []);

  // Filter values reference guard to prevent recreation/infinite-loop
  const ticketsFilterRef = useRef({
    page: 1,
    supportFilter,
    ticketCategoryFilter,
    ticketPriorityFilter,
    ticketSlaFilter,
    ticketAssignedFilter,
    debouncedTicketSearch,
    resolvedTimeRangeFilter
  });

  useEffect(() => {
    ticketsFilterRef.current = {
      page: ticketsPagination.page,
      supportFilter,
      ticketCategoryFilter,
      ticketPriorityFilter,
      ticketSlaFilter,
      ticketAssignedFilter,
      debouncedTicketSearch,
      resolvedTimeRangeFilter
    };
  }, [ticketsPagination.page, supportFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, debouncedTicketSearch, resolvedTimeRangeFilter]);

  // Server-Side Support Tickets Fetcher
  const fetchTickets = useCallback(async (
    page = 1,
    statusOverride?: string,
    categoryOverride?: string,
    priorityOverride?: string,
    slaOverride?: string,
    searchOverride?: string,
    timeRangeOverride?: string,
    assignedOverride?: string
  ) => {
    if (!token) return;
    setTicketsLoading(true);
    try {
      const st = statusOverride !== undefined ? statusOverride : ticketsFilterRef.current.supportFilter;
      const cat = categoryOverride !== undefined ? categoryOverride : ticketsFilterRef.current.ticketCategoryFilter;
      const pri = priorityOverride !== undefined ? priorityOverride : ticketsFilterRef.current.ticketPriorityFilter;
      const sla = slaOverride !== undefined ? slaOverride : ticketsFilterRef.current.ticketSlaFilter;
      const asg = assignedOverride !== undefined ? assignedOverride : ticketsFilterRef.current.ticketAssignedFilter;
      const q = searchOverride !== undefined ? searchOverride : ticketsFilterRef.current.debouncedTicketSearch;
      const tr = timeRangeOverride !== undefined ? timeRangeOverride : ticketsFilterRef.current.resolvedTimeRangeFilter;

      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '15');
      if (st !== 'all') params.set('status', st);
      if (cat !== 'all') params.set('category', cat);
      if (pri !== 'all') params.set('priority', pri);
      if (sla === 'breached') params.set('sla_breached', 'true');
      if (asg !== 'all') params.set('assigned', asg);
      if (st === 'resolved' && tr !== 'all') {
        params.set('time_range', tr);
      }
      if (q.trim()) {
        params.set('q', q.trim());
      }

      const res = await authFetch(`/api/admin/support/tickets?${params.toString()}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const json = await res.json();
        const data = Array.isArray(json) ? json : (json.data || json.tickets || []);
        setTickets(data);
        if (json.pagination) {
          setTicketsPagination(json.pagination);
        }
        if (json.metrics) {
          setTicketsMetrics(json.metrics);
        }
      }
    } catch {
      // Fail silently
    } finally {
      setTicketsLoading(false);
    }
  }, [token, authFetch]);

  useEffect(() => {
    if (activeView === 'support') {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) {
          void fetchTickets(
            1,
            supportFilter,
            ticketCategoryFilter,
            ticketPriorityFilter,
            ticketSlaFilter,
            debouncedTicketSearch,
            resolvedTimeRangeFilter,
            ticketAssignedFilter
          );
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [activeView, supportFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, debouncedTicketSearch, resolvedTimeRangeFilter, fetchTickets]);

  const isPresenceActive = Boolean(selectedTicketId && activeView === 'support' && token && canAccessSupport);
  const visibleActivePresences = isPresenceActive ? activePresences : [];

  // Periodic Presence Heartbeat (12s < 35s TTL, only when Support view is active)
  useEffect(() => {
    if (!selectedTicketId || activeView !== 'support' || !token || !canAccessSupport) {
      prevTypingSentRef.current = false;
      return;
    }

    const sendPresence = async (isTyping = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await authFetch(`/api/admin/support/tickets/${selectedTicketId}/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_typing: isTyping })
        });
      } catch { }
    };

    const fetchPresence = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await authFetch(`/api/admin/support/tickets/${selectedTicketId}/presence`, {
          credentials: 'include'
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            setActivePresences(json.data);
          }
        }
      } catch { }
    };

    sendPresence(false);
    fetchPresence();
    const interval = setInterval(() => {
      sendPresence(false);
      fetchPresence();
    }, 12000);

    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        sendPresence(false);
        fetchPresence();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
      setActivePresences([]);
      prevTypingSentRef.current = false;
    };
  }, [selectedTicketId, activeView, token, canAccessSupport, authFetch]);

  useEffect(() => {
    if (!selectedTicketId || !token || !canAccessSupport) return;
    if (isTypingDebounceTimerRef.current) clearTimeout(isTypingDebounceTimerRef.current);
    const isTyping = ticketReply.trim().length > 0;
    if (!isTyping && !prevTypingSentRef.current) return;

    const delay = isTyping ? 900 : 400;
    isTypingDebounceTimerRef.current = setTimeout(async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await authFetch(`/api/admin/support/tickets/${selectedTicketId}/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_typing: isTyping })
        });
        prevTypingSentRef.current = isTyping;
      } catch { }
    }, delay);

    return () => {
      if (isTypingDebounceTimerRef.current) clearTimeout(isTypingDebounceTimerRef.current);
    };
  }, [ticketReply, selectedTicketId, token, canAccessSupport, authFetch]);

  const fetchTicketDetail = useCallback(async (id: number) => {
    setSelectedTicketId(id);
    setTicketDetailsLoading(true);
    try {
      const res = await authFetch(`/api/admin/support/tickets/${id}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const j = await res.json();
        const ticketObj = j.data?.ticket || j.data || j.ticket || j;
        const mergedDetail = {
          ...ticketObj,
          messages: Array.isArray(j.data?.messages) ? j.data.messages : (ticketObj?.messages || []),
        };
        setTicketDetail(mergedDetail);

        // Fetch collision presences
        try {
          const presRes = await authFetch(`/api/admin/support/tickets/${id}/presence`, {
            credentials: 'include'
          });
          if (presRes.ok) {
            const presJson = await presRes.json();
            const nextPresences = Array.isArray(presJson?.presences)
              ? presJson.presences
              : (Array.isArray(presJson?.data) ? presJson.data : []);
            setActivePresences(nextPresences);
          }
        } catch { }
      }
    } catch (e: any) {
      if (e?.message !== 'UNAUTHORIZED') {
        showToast('Gagal memuat rincian tiket', 'error');
      }
    } finally {
      setTicketDetailsLoading(false);
    }
  }, [authFetch, showToast]);

  const fetchTicketsRef = useRef(fetchTickets);
  const fetchTicketDetailRef = useRef(fetchTicketDetail);
  useEffect(() => {
    fetchTicketsRef.current = fetchTickets;
  }, [fetchTickets]);
  useEffect(() => {
    fetchTicketDetailRef.current = fetchTicketDetail;
  }, [fetchTicketDetail]);

  const hasSseToken = Boolean(token);

  const [platformNotifRefreshSignal, setPlatformNotifRefreshSignal] = useState(0);
  const tabletOrderPageRefreshRef = useRef<(() => void) | null>(null);
  const sseCallbacksRef = useRef({ onLogout, loadPlatformStats, showToast });
  useLayoutEffect(() => {
    sseCallbacksRef.current = { onLogout, loadPlatformStats, showToast };
  });

  // Global Real-Time SSE listener for Tablet Admin Console (without reconnect on ticket/finance switch or token rotation)
  useEffect(() => {
    if (!hasSseToken || (!canAccessSupport && !canReadOrders)) {
      return;
    }
    let unsubscribeStream: () => void = () => {};
    unsubscribeStream = subscribeSharedNotificationStream({
      isPlatform: true,
      onStatusChange: (status) => {
        setSseStatus(status);
      },
      onMessage: (_raw, payload) => {
        try {
          const ev = payload?.event;
          const tk = payload?.ticket;
          const notif = payload?.notification;
          if (ev === 'session_revoked') {
            unsubscribeStream();
            sseCallbacksRef.current.onLogout?.();
            return;
          }
          if (
            ev === 'ticket_created' ||
            ev === 'ticket_reply_from_user' ||
            ev === 'ticket_status_updated' ||
            ev === 'ticket_internal_note_added'
          ) {
            fetchTicketsRef.current?.(ticketsPageRef.current);
            sseCallbacksRef.current.loadPlatformStats();
            const activeId = selectedTicketIdRef.current;
            if (activeId && tk && (tk.ticket_id === activeId || tk.id === activeId)) {
              fetchTicketDetailRef.current?.(activeId);
            }
          } else if (ev === 'notification' && notif) {
            setPlatformNotifRefreshSignal((n) => n + 1);
            if ((notif.category === 'KEUANGAN' || notif.link_sub_tab === 'finance') && canReadOrders) {
              sseCallbacksRef.current.showToast(`${notif.title}: ${notif.message}`, 'success');
              tabletOrderPageRefreshRef.current?.();
              sseCallbacksRef.current.loadPlatformStats();
            }
          }
        } catch { }
      },
    });
    return () => {
      unsubscribeStream();
      setSseStatus('idle');
    };
  }, [hasSseToken, canAccessSupport, canReadOrders]);

  const handleSendTicketReply = async (isNote = false) => {
    if (!selectedTicketId || isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)) return;
    setIsSendingTicketReply(true);
    try {
      const payload: any = {
        message: ticketReply.trim(),
        attachments: ticketReplyAttachments,
        is_internal_note: isNote || isInternalNote
      };
      const res = await authFetch(`/api/admin/support/tickets/${selectedTicketId}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast(isNote || isInternalNote ? 'Catatan internal berhasil disimpan' : 'Balasan berhasil dikirim ke merchant');
        setTicketReply('');
        setTicketReplyAttachments([]);
        setIsInternalNote(false);
        fetchTicketDetail(selectedTicketId);
        fetchTickets(ticketsPagination.page);
        loadPlatformStats();
      } else {
        showToast('Gagal mengirim balasan', 'error');
      }
    } catch (e: any) {
      if (e?.message !== 'UNAUTHORIZED') {
        showToast('Terjadi kesalahan koneksi', 'error');
      }
    } finally {
      setIsSendingTicketReply(false);
    }
  };

  const handleUploadTicketAttachment = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingTicketAttachment(true);
    let uploadedCount = 0;
    try {
      for (let i = 0; i < Math.min(files.length, 5 - ticketReplyAttachments.length); i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) {
          showToast(`Ukuran "${file.name}" melebihi batas maksimal 10MB`, 'error');
          continue;
        }
        const formData = new FormData();
        formData.append('file', file);
        formData.append('image', file);
        formData.append('category', 'support');
        const res = await authFetch('/api/admin/support/upload?category=support', {
          method: 'POST',
          credentials: 'include',
          body: formData
        });
        if (res.ok) {
          const j = await res.json();
          const localBlobUrl = URL.createObjectURL(file);
          const lowerName = (file.name || '').toLowerCase();
          let detectedType = file.type || '';
          if (!detectedType) {
            if (lowerName.endsWith('.pdf')) detectedType = 'application/pdf';
            else if (lowerName.endsWith('.png')) detectedType = 'image/png';
            else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) detectedType = 'image/jpeg';
            else if (lowerName.endsWith('.webp')) detectedType = 'image/webp';
            else if (lowerName.endsWith('.gif')) detectedType = 'image/gif';
            else detectedType = 'application/octet-stream';
          }
          setTicketReplyAttachments(prev => [
            ...prev,
            {
              file_url: j.file_url || j.url || localBlobUrl,
              storage_key: j.key || j.storage_key || '',
              file_name: file.name,
              file_type: detectedType,
              file_size: file.size,
              blob_url: localBlobUrl
            }
          ]);
          uploadedCount += 1;
        } else {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.message || `Gagal mengunggah "${file.name}"`, 'error');
        }
      }
      if (uploadedCount > 0) {
        showToast(`${uploadedCount} lampiran berhasil diunggah`);
      }
    } catch {
      showToast('Gagal mengunggah lampiran', 'error');
    } finally {
      setIsUploadingTicketAttachment(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAssignTicket = async (
    ticketId: number,
    payload: { self?: boolean; assigned_agent_id?: number | null }
  ) => {
    setAssigningTicketId(ticketId);
    try {
      const res = await authFetch(`/api/admin/support/tickets/${ticketId}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        showToast(json.message || 'Penugasan tiket berhasil diperbarui.');
        setTickets((prev) =>
          prev.map((t) =>
            Number(t.id) === Number(ticketId)
              ? { ...t, assigned_agent_id: json.data.assigned_agent_id, assigned_agent: json.data.assigned_agent }
              : t
          )
        );
        if (ticketDetail && Number(ticketDetail.id) === Number(ticketId)) {
          setTicketDetail((prev: any) =>
            prev
              ? { ...prev, assigned_agent_id: json.data.assigned_agent_id, assigned_agent: json.data.assigned_agent }
              : prev
          );
        }
        fetchTickets(ticketsPagination.page);
      } else {
        showToast(json?.message || 'Gagal memperbarui penugasan tiket', 'error');
      }
    } catch {
      showToast('Gagal memperbarui penugasan tiket', 'error');
    } finally {
      setAssigningTicketId(null);
    }
  };

  const handleUpdateTicketStatus = async (status: string) => {
    if (!selectedTicketId) return;
    const targetId = selectedTicketId;
    const prevDetailStatus = ticketDetail?.status;
    setTicketDetail((prev: any) => (prev && Number(prev.id) === Number(targetId) ? { ...prev, status } : prev));
    setTickets((prev) => prev.map((t) => (Number(t.id) === Number(targetId) ? { ...t, status } : t)));
    try {
      const res = await authFetch(`/api/admin/support/tickets/${targetId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        const statusMeta = getTicketStatusMeta(status);
        showToast(`Status tiket diperbarui ke: ${statusMeta.label}`);
        await Promise.all([
          fetchTicketDetail(targetId),
          fetchTickets(ticketsPagination.page),
          loadPlatformStats(),
        ]);
      } else {
        if (prevDetailStatus) {
          setTicketDetail((prev: any) => (prev && Number(prev.id) === Number(targetId) ? { ...prev, status: prevDetailStatus } : prev));
          setTickets((prev) => prev.map((t) => (Number(t.id) === Number(targetId) ? { ...t, status: prevDetailStatus } : t)));
        }
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Gagal memperbarui status tiket', 'error');
      }
    } catch {
      if (prevDetailStatus) {
        setTicketDetail((prev: any) => (prev && Number(prev.id) === Number(targetId) ? { ...prev, status: prevDetailStatus } : prev));
        setTickets((prev) => prev.map((t) => (Number(t.id) === Number(targetId) ? { ...t, status: prevDetailStatus } : t)));
      }
      showToast('Gagal memperbarui status tiket', 'error');
    }
  };

  const handleUpdateTicketPriority = async (ticketId: number, priority: string) => {
    try {
      const res = await authFetch(`/api/admin/support/tickets/${ticketId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ priority })
      });
      if (res.ok) {
        showToast(`Prioritas tiket diubah ke ${formatTicketPriorityLabel(priority)}`);
        await Promise.all([
          fetchTicketDetail(ticketId),
          fetchTickets(ticketsPagination.page),
        ]);
      } else {
        showToast('Gagal memperbarui prioritas tiket', 'error');
      }
    } catch {
      showToast('Gagal memperbarui prioritas tiket', 'error');
    }
  };

  const handleInsertCannedTemplate = (content: string) => {
    const interpolated = interpolateCannedTemplate(content, {
      merchantName: ticketDetail?.user?.name,
      storeTitle: resolveTicketStoreTitle(ticketDetail),
      ticketNumber: ticketDetail?.ticket_number || (ticketDetail?.id ? `#TCK-${ticketDetail.id}` : '-'),
      agentName: currentUser?.name || 'Staf CS',
    });
    setTicketReply(prev => (prev ? `${prev}\n\n${interpolated}` : interpolated));
    setShowCannedModal(false);
    showToast('Template balasan disisipkan ke pesan');
  };

  // =========================================================================
  // PLATFORM SYSTEM SETTINGS (Payments, Monetization, Rekber)
  // =========================================================================
  const [googleSettings, setGoogleSettings] = useState<Record<string, string>>({
    ads_enabled: '0',
    ads_client_id: '',
    ads_auto_enabled: '1',
    ads_slot_header: '',
    ads_slot_infeed: '',
    ads_slot_product_detail: '',
    ads_slot_bottom: '',
    ads_test_mode: '1',
    ads_txt_content: 'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0',
    ga_enabled: '0',
    ga_measurement_id: '',
    rekber_enabled: '1',
    rekber_partner_name: 'Rekber Syariah',
    rekber_website_url: 'https://rekbersyariah.com',
    rekber_wa_number: '62811220227',
    rekber_logo_url: '',
    payment_system_mode: 'gateway_aulaa',
    ...REKBER_FACTORY_DEFAULTS
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [savedQrisImage, setSavedQrisImage] = useState<string>('');
  const [pendingQRISImage, setPendingQRISImage] = useState<StagedImageSelection | null>(null);
  const [pendingRekberLogo, setPendingRekberLogo] = useState<StagedImageSelection | null>(null);
  const pendingQRISRef = useRef<StagedImageSelection | null>(null);
  const pendingRekberRef = useRef<StagedImageSelection | null>(null);
  useLayoutEffect(() => {
    pendingQRISRef.current = pendingQRISImage;
    pendingRekberRef.current = pendingRekberLogo;
  });

  useEffect(() => {
    return () => {
      revokePendingBlobUrl(pendingQRISRef.current?.previewUrl);
      revokePendingBlobUrl(pendingRekberRef.current?.previewUrl);
    };
  }, []);

  const fetchSettings = useCallback(async () => {
    const currentView = activeViewRef.current;
    const activeToken = tokenRef.current;
    if (!activeToken || !canAccessSettingsRead) return;
    if (!canAccessMonetization && currentView === 'monetization') return;
    if (!canAccessMasterData && currentView === 'master-data') return;
    if (!canAccessFinance && currentView === 'finance') return;
    try {
      const res = await authFetch('/api/admin/settings?exclude=master_coupons', {
        credentials: 'include',
      });
      if (res.ok) {
        const j = await res.json();
        if (j.data) {
          const d = j.data;
          setSavedQrisImage((d.payment_qris_manual_image || '').trim());
          const stripIcons = (s?: string) => (s || '').replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').replace(/^[ \t]+/gm, '');
          setGoogleSettings(prev => ({
            ...prev,
            ...d,
            rekber_template_physical: stripIcons(d.rekber_template_physical || d.rekber_template_general) || REKBER_FACTORY_DEFAULTS.rekber_template_physical,
            rekber_template_general: stripIcons(d.rekber_template_general || d.rekber_template_physical) || REKBER_FACTORY_DEFAULTS.rekber_template_general,
            rekber_template_food: stripIcons(d.rekber_template_food) || REKBER_FACTORY_DEFAULTS.rekber_template_food,
            rekber_template_digital: stripIcons(d.rekber_template_digital) || REKBER_FACTORY_DEFAULTS.rekber_template_digital,
            rekber_template_service: stripIcons(d.rekber_template_service) || REKBER_FACTORY_DEFAULTS.rekber_template_service,
            rekber_template_plant: stripIcons(d.rekber_template_plant) || REKBER_FACTORY_DEFAULTS.rekber_template_plant,
            rekber_template_fauna: stripIcons(d.rekber_template_fauna) || REKBER_FACTORY_DEFAULTS.rekber_template_fauna,
          }));
        }
      }
    } catch {
      // Fail silently
    }
  }, [authFetch, canAccessSettingsRead, canAccessMonetization, canAccessMasterData, canAccessFinance]);

  // =========================================================================
  // SUB-VIEW: FINANCE (Keuangan & Billing)
  // =========================================================================
  const [inspectedOrder, setInspectedOrder] = useState<any>(null);
  const selectedOrderId = inspectedOrder?.id ?? null;
  const setSelectedOrderId = (id: number | null) => setInspectedOrder(orders.find(o => o.id === id) || null);
  const [syncingOrderId, setSyncingOrderId] = useState<number | null>(null);
  const [actionLoadingOrder, setActionLoadingOrder] = useState<boolean>(false);
  const canManagePlans = canManagePaymentSettings || canManageSystemSettings;
  const [financeSubTab, setFinanceSubTab] = useFinanceSection(activeView === 'finance', canManagePaymentSettings, canManageCoupons, canReadOrders, canManagePlans);
  const orderPage = useFinancePage('orders', activeView === 'finance' && financeSubTab === 'orders' && canReadOrders, token);
  const nextOrderPageProvidesTotals = activeView === 'finance' && financeSubTab === 'orders' && !orderPage.keyword;
  useLayoutEffect(() => {
    tabletOrderPageRefreshRef.current = orderPage.refresh;
    orderPageProvidesTotals.current = nextOrderPageProvidesTotals;
  });
  useEffect(() => {
    if (orderPageProvidesTotals.current && orderPage.ready) {
      const { pending = 0, paid = 0, revenue = 0 } = orderPage.summary;
      setPendingOrdersCount(pending);
      setMetrics(prev => ({ ...prev, total_revenue: revenue ?? 0, pro_stores: paid }));
    }
  }, [orderPage.ready, orderPage.summary]);
  const couponPage = useFinancePage('coupons', activeView === 'finance' && financeSubTab === 'coupons' && canManageCoupons, token);
  const { data: orders, input: ordersSearchQuery, setKeyword: setOrdersSearchQuery } = orderPage;
  const { data: coupons, loading: loadingCoupons, input: couponSearchFilter, setKeyword: setCouponSearchFilter, refresh: fetchCoupons } = couponPage;
  const [showAulaaSecrets, setShowAulaaSecrets] = useState(false);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [isUploadingQRISImage, setIsUploadingQRISImage] = useState(false);
  const [isTestingAulaa, setIsTestingAulaa] = useState(false);
  const [aulaaTestResult, setAulaaTestResult] = useState<{
    success: boolean;
    message: string;
    base_url?: string;
    methods?: any[];
  } | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedReceiptOrder, setSelectedReceiptOrder] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  useModalBackHandler({
    isOpen: showRejectModal,
    onClose: () => {
      setShowRejectModal(false);
      setRejectionReason('');
    },
    modalId: 'tablet-finance-order-reject'
  });
  useModalBackHandler({
    isOpen: Boolean(selectedReceiptOrder),
    onClose: () => setSelectedReceiptOrder(null),
    modalId: 'tablet-finance-order-receipt'
  });

  // Helper: Normalize & Describe Subscription Order Payment Configuration (100% Parity Across Devices)
  const describeSubscriptionOrder = useCallback((o: any) => describeSubscriptionOrderHelper(o, googleSettings, isDark), [googleSettings, isDark]);

  // Tablet Platform Coupons State
  const [showCouponModal, setShowCouponModal] = useState(false);
  useModalBackHandler({ isOpen: showCouponModal, onClose: () => setShowCouponModal(false), modalId: 'tablet-finance-coupon' });
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [deletingCouponCode, setDeletingCouponCode] = useState<string | null>(null);
  const [togglingCouponCode, setTogglingCouponCode] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState<{
    code: string;
    label: string;
    type: 'discount' | 'free';
    discount: number;
    applicable_plans: string[];
    usage_limit: number;
    expires_at: string;
    is_active: boolean;
  }>({
    code: '',
    label: '',
    type: 'discount',
    discount: 50000,
    applicable_plans: [],
    usage_limit: 0,
    expires_at: '',
    is_active: true
  });
  const [couponPlanOptions, setCouponPlanOptions] = useState<CouponPlanOption[]>([]);
  const [loadingCouponPlans, setLoadingCouponPlans] = useState<boolean>(false);
  const refreshCouponPlanOptions = useCallback(async () => {
    setLoadingCouponPlans(true);
    try {
      const opts = await fetchDynamicCouponPlanOptions(token);
      if (opts.length > 0) setCouponPlanOptions(opts);
    } finally {
      setLoadingCouponPlans(false);
    }
  }, [token]);
  useEffect(() => {
    if (token) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void refreshCouponPlanOptions();
      });
      return () => {
        cancelled = true;
      };
    }
  }, [token, refreshCouponPlanOptions]);

  const fetchOrders = orderPage.refresh;
  useEffect(() => {
    if (activeView === 'finance') {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void fetchSettings();
      });
      return () => {
        cancelled = true;
      };
    }
  }, [activeView, fetchSettings]);
  const filteredOrders = orders;
  const selectedOrder = orders.find(o => o.id === selectedOrderId) || inspectedOrder;

  const [adminSyncFeedback, setAdminSyncFeedback] = useState<GatewaySyncFeedback | null>(null);

  const handleSyncOrderWithAulaa = async (orderId: number) => {
    if (!orderId) return;
    setSyncingOrderId(orderId);
    setAdminSyncFeedback(null);
    try {
      const res = await authFetch(`/api/admin/subscription/orders/${orderId}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json().catch(() => ({}));
      const updatedOrd = data.data || data.order;
      if (res.ok && data.success) {
        const msg = data.message || 'Status pembayaran berhasil disinkronkan dengan Aulaa';
        const syncedSt = String(updatedOrd?.payment_status || data.remote_status || '').toLowerCase();
        const isPaid = syncedSt === 'paid';
        const isFailed = syncedSt === 'failed';
        const isExpiredOrCancel = syncedSt === 'expired' || syncedSt === 'cancelled' || syncedSt === 'canceled';
        setAdminSyncFeedback({
          orderId,
          tone: isPaid || data.sync_action === 'session_created' ? 'success' : isFailed ? 'error' : isExpiredOrCancel ? 'warning' : 'info',
          title: isPaid ? 'Pembayaran Lunas Terverifikasi' : isFailed ? 'Pembayaran Gagal di Gateway' : syncedSt === 'expired' ? 'Tagihan Kedaluwarsa' : 'Hasil Sinkronisasi Aulaa',
          message: msg,
          paymentUrl: (!isPaid && !isFailed && !isExpiredOrCancel) ? (data.payment_url || undefined) : undefined
        });
        showToast(msg, isPaid || data.sync_action === 'session_created' ? 'success' : isFailed ? 'error' : 'success');
        await fetchOrders();
        loadPlatformStats();
      } else {
        const errMsg = data.message || 'Gagal sinkronisasi status dengan Aulaa';
        setAdminSyncFeedback({
          orderId,
          tone: data.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'warning' : 'error',
          title: data.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'Sesi Pembayaran Gateway Belum Terbentuk' : 'Sinkronisasi Aulaa Gagal',
          message: errMsg
        });
        showToast(errMsg, 'error');
      }
    } catch {
      const errMsg = 'Kesalahan jaringan saat menghubungi gateway Aulaa';
      setAdminSyncFeedback({
        orderId,
        tone: 'error',
        title: 'Koneksi Gateway Terputus',
        message: errMsg
      });
      showToast(errMsg, 'error');
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: 'active' | 'rejected' | 'pending_verification', notes?: string) => {
    setActionLoadingOrder(true);
    try {
      const res = await authFetch(`/api/admin/subscription/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          reason: notes || undefined,
          rejection_reason: notes || undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const msg =
          status === 'active'
            ? 'Pembayaran diverifikasi & paket Pro berhasil diaktifkan!'
            : status === 'rejected'
              ? 'Pesanan ditolak & status langganan disesuaikan'
              : 'Pesanan dikembalikan ke antrean verifikasi pending';
        showToast(data.message || msg, 'success');
        setInspectedOrder((current: { id: number } | null) => current?.id === orderId ? null : current);
        await fetchOrders();
        loadPlatformStats();
        setShowRejectModal(false);
        setRejectionReason('');
      } else {
        showToast(data.message || 'Gagal memproses pembaruan status pesanan', 'error');
      }
    } catch {
      showToast('Kesalahan server', 'error');
    } finally {
      setActionLoadingOrder(false);
    }
  };

  const handleSavePaymentSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!token || !canManagePaymentSettings) return;
    setIsSavingSettings(true);
    let uploadedQrisKey = '';
    const authHeaders: Record<string, string> = {};
    try {
      const resolvedQris = await resolveOrUploadDeferredImage({
        currentValue: googleSettings.payment_qris_manual_image,
        staged: pendingQRISImage,
        uploadOpts: {
          endpoint: '/api/admin/storage/upload?category=platform_qris',
          headers: authHeaders,
          extraFields: { category: 'platform_qris' },
          fetchImpl: authFetch,
        },
      });
      uploadedQrisKey = resolvedQris.uploadedKey;
      setPendingQRISImage(null);
      setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: resolvedQris.finalUrl }));

      const payload = buildPaymentSettingsPayload(googleSettings, resolvedQris.finalUrl);
      const res = await authFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setSavedQrisImage(resolvedQris.finalUrl);
        showToast('Konfigurasi sistem pembayaran berhasil disimpan!', 'success');
        fetchSettings();
        window.dispatchEvent(new CustomEvent('catavor_platform_settings_updated', { detail: payload }));
      } else {
        if (uploadedQrisKey) {
          await rollbackUploadedStorageObject({ key: uploadedQrisKey, headers: authHeaders, apiBase: '/api/admin', fetchImpl: authFetch });
        }
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan konfigurasi pembayaran', 'error');
      }
    } catch (err: any) {
      if (uploadedQrisKey) {
        await rollbackUploadedStorageObject({ key: uploadedQrisKey, headers: authHeaders, apiBase: '/api/admin', fetchImpl: authFetch });
      }
      showToast(err?.message || 'Terjadi kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleTestAulaaConnection = async () => {
    setIsTestingAulaa(true);
    setAulaaTestResult(null);
    try {
      const res = await fetch('/api/admin/payments/aulaa/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: googleSettings.aulaa_api_key || '',
          base_url: googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'
        })
      });
      const data = await res.json();
      setAulaaTestResult(data);
      if (data.success) {
        showToast('Koneksi ke Gateway Aulaa.co berhasil diverifikasi!', 'success');
      } else {
        showToast(data.message || 'Uji koneksi Aulaa gagal.', 'error');
      }
    } catch {
      setAulaaTestResult({
        success: false,
        message: 'Gagal menghubungi server platform Catavor.'
      });
      showToast('Gagal menghubungi backend.', 'error');
    } finally {
      setIsTestingAulaa(false);
    }
  };

  const handleUploadQRISImage = async (file: File) => {
    if (!token || !file) return;
    setIsUploadingQRISImage(true);
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 5 * 1024 * 1024,
        maxSizeLabel: 'Ukuran berkas QRIS maksimal 5MB',
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'],
        allowedExtRegex: /\.(png|jpe?g|webp|svg)$/i,
        invalidTypeMessage: 'Format berkas harus berupa gambar (PNG, JPG, WebP, SVG)',
        prevPreviewUrl: pendingQRISRef.current?.previewUrl,
      });
      if (!staged.ok) {
        showToast(staged.error, 'error');
        return;
      }
      setPendingQRISImage(staged.selection);
      setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: staged.selection.previewUrl }));
      showToast('Pratinjau QRIS diperbarui (klik Simpan untuk mengunggah & menerapkan)', 'success');
    } finally {
      setIsUploadingQRISImage(false);
    }
  };

  const handleOpenCreateCouponModal = () => {
    setEditingCoupon(null);
    setCouponForm({
      code: '',
      label: '',
      type: 'discount',
      discount: 50000,
      applicable_plans: [],
      usage_limit: 0,
      expires_at: '',
      is_active: true
    });
    void refreshCouponPlanOptions();
    setShowCouponModal(true);
  };

  const handleOpenEditCouponModal = (cItem: any) => {
    setEditingCoupon(cItem);
    setCouponForm({
      code: cItem.code || '',
      label: cItem.label || '',
      type: cItem.type === 'free' ? 'free' : 'discount',
      discount: cItem.discount || 0,
      applicable_plans: normalizeCouponPlanCodes(cItem.applicable_plans),
      usage_limit: cItem.usage_limit || 0,
      expires_at: cItem.expires_at ? cItem.expires_at.split('T')[0] : '',
      is_active: cItem.is_active !== false
    });
    void refreshCouponPlanOptions();
    setShowCouponModal(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const cleanCode = couponForm.code.trim().toUpperCase();
    if (!cleanCode) {
      showToast('Kode kupon wajib diisi.', 'error');
      return;
    }
    if (couponForm.type === 'discount' && Number(couponForm.discount) <= 0) {
      showToast('Nominal potongan diskon harus lebih dari Rp 0.', 'error');
      return;
    }
    setSavingCoupon(true);
    try {
      const payload: any = {
        code: cleanCode,
        label: couponForm.label.trim() || `Kupon ${cleanCode}`,
        type: couponForm.type,
        discount: couponForm.type === 'free' ? 0 : Number(couponForm.discount),
        applicable_plans: normalizeCouponPlanCodes(couponForm.applicable_plans),
        usage_limit: Number(couponForm.usage_limit) || 0,
        is_active: couponForm.is_active
      };
      if (couponForm.expires_at) {
        payload.expires_at = new Date(`${couponForm.expires_at}T23:59:59Z`).toISOString();
      } else {
        payload.expires_at = null;
      }

      const url = editingCoupon ? `/api/admin/coupons/${encodeURIComponent(editingCoupon.code)}` : '/api/admin/coupons';
      const method = editingCoupon ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        const textErr = await res.text().catch(() => '');
        throw new Error(textErr || `Server error (${res.status} ${res.statusText})`);
      }
      if (res.ok && data?.success) {
        showToast(data.message || (editingCoupon ? 'Kupon berhasil diperbarui!' : 'Kupon baru berhasil ditambahkan!'), 'success');
        setShowCouponModal(false);
        fetchCoupons();
      } else {
        showToast(data?.message || 'Gagal menyimpan kupon.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Terjadi kesalahan saat menyimpan kupon.', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    if (!token || !code) return;
    setDeletingCouponCode(code);
    try {
      const res = await authFetch(`/api/admin/coupons/${encodeURIComponent(code)}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || `Kupon "${code}" berhasil dihapus.`, 'success');
        fetchCoupons();
      } else {
        showToast(data.message || 'Gagal menghapus kupon.', 'error');
      }
    } catch {
      showToast('Gagal menghapus kupon.', 'error');
    } finally {
      setDeletingCouponCode(null);
    }
  };

  const handleToggleCoupon = async (code: string) => {
    if (!token || !code) return;
    setTogglingCouponCode(code);
    try {
      const res = await authFetch(`/api/admin/coupons/${encodeURIComponent(code)}/toggle`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || `Status kupon "${code}" berhasil diubah.`, 'success');
        fetchCoupons();
      } else {
        showToast(data.message || 'Gagal mengubah status kupon.', 'error');
      }
    } catch {
      showToast('Gagal mengubah status kupon.', 'error');
    } finally {
      setTogglingCouponCode(null);
    }
  };

  // =========================================================================
  // SUB-VIEW: BROADCAST (Siaran Pengumuman) -> Delegated to AdminBroadcastConsole
  // =========================================================================
  const [broadcastRefreshRev, setBroadcastRefreshRev] = useState<number>(0);

  // =========================================================================
  // SUB-VIEW: AUTOMATION & BOT SENTINEL (KATALOG)
  // =========================================================================
  const [automationRevision, setAutomationRevision] = useState(0);
  const [telegramRevision, setTelegramRevision] = useState(0);
  // SUB-VIEW: MONETIZATION (AdSense & GA4)
  // =========================================================================

  useEffect(() => {
    if ((activeView === 'monetization' && canAccessMonetization) || (activeView === 'master-data' && canAccessMasterData && canManageSystemSettings)) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void fetchSettings();
      });
      return () => {
        cancelled = true;
      };
    }
  }, [activeView, canAccessMonetization, canAccessMasterData, canManageSystemSettings, fetchSettings]);

  // =========================================================================
  // SUB-VIEW: MASTER DATA (Rekber, Domains, CS Templates)
  // =========================================================================
  const [masterSubTab, setMasterSubTab] = useState<'company' | 'branding' | 'faq' | 'rekber' | 'domains' | 'templates' | 'policies'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const sub = (params.get('sub') || params.get('subtab') || '').toLowerCase();
      const tab = (params.get('tab') || params.get('view') || '').toLowerCase();
      if (canManageSystemSettings && (['company', 'perusahaan', 'contact', 'kontak', 'support_contact', 'identitas_pt', 'profil'].includes(sub) || ['company', 'perusahaan', 'contact', 'kontak'].includes(tab))) return 'company';
      if ((canManageSystemSettings || canAccessMasterData) && (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(sub) || ['branding', 'logo', 'logos'].includes(tab))) return 'branding';
      if (canManageSystemSettings && (['faq', 'faqs', 'pertanyaan', 'tanya_jawab'].includes(sub) || ['faq', 'faqs'].includes(tab))) return 'faq';
      if (canManageSystemSettings && (['policies', 'policy', 'kebijakan', 'legal'].includes(sub) || ['policies', 'policy', 'kebijakan', 'legal'].includes(tab))) return 'policies';
      if (sub === 'templates' && canManageSupportTemplates) return 'templates';
      if (canManageSystemSettings && (sub === 'domains' || sub === 'rekber')) return sub;
    }
    return canManageSystemSettings ? 'company' : 'templates';
  });

  const handleSwitchMasterSubTab = (sub: 'company' | 'branding' | 'faq' | 'rekber' | 'domains' | 'templates' | 'policies') => {
    setMasterSubTab(sub);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'master_data');
      url.searchParams.set('sub', sub);
      window.history.pushState({}, '', url.toString());
    }
  };

  useEffect(() => {
    const handleMasterPopState = () => {
      if (typeof window === 'undefined' || window.__catavor_is_modal_popping) return;
      const params = new URLSearchParams(window.location.search);
      const sub = (params.get('sub') || params.get('subtab') || '').toLowerCase();
      const tab = (params.get('tab') || params.get('view') || '').toLowerCase();
      if (['company', 'perusahaan', 'contact', 'kontak', 'support_contact', 'identitas_pt', 'profil'].includes(sub) || ['company', 'perusahaan', 'contact', 'kontak'].includes(tab)) {
        setMasterSubTab('company');
      } else if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(sub) || ['branding', 'logo', 'logos'].includes(tab)) {
        setMasterSubTab('branding');
      } else if (['faq', 'faqs', 'pertanyaan', 'tanya_jawab'].includes(sub) || ['faq', 'faqs'].includes(tab)) {
        setMasterSubTab('faq');
      } else if (['policies', 'policy', 'kebijakan', 'legal'].includes(sub) || ['policies', 'policy', 'kebijakan', 'legal'].includes(tab)) {
        setMasterSubTab('policies');
      } else if (sub === 'domains' || sub === 'templates' || sub === 'rekber') {
        setMasterSubTab(sub as any);
      } else if (['domains', 'safe_domains', 'whitelist', 'domain'].includes(tab)) {
        setMasterSubTab('domains');
      } else if (['templates', 'canned'].includes(tab)) {
        setMasterSubTab('templates');
      }
    };
    window.addEventListener('popstate', handleMasterPopState);
    return () => window.removeEventListener('popstate', handleMasterPopState);
  }, []);

  // 1. REKBER SYARIAH ESCROW CONFIGURATION
  const [rekberActiveTemplateTab, setRekberActiveTemplateTab] = useState<'physical' | 'food' | 'digital' | 'service' | 'plant' | 'fauna'>('physical');
  const [isUploadingRekberLogo, setIsUploadingRekberLogo] = useState(false);
  const rekberLogoInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadRekberLogo = async (file: File) => {
    if (!file) return;
    setIsUploadingRekberLogo(true);
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 5 * 1024 * 1024,
        maxSizeLabel: 'Ukuran file logo maksimal 5MB',
        prevPreviewUrl: pendingRekberRef.current?.previewUrl,
      });
      if (!staged.ok) {
        showToast(staged.error, 'error');
        return;
      }
      setPendingRekberLogo(staged.selection);
      setGoogleSettings(prev => ({
        ...prev,
        rekber_logo_url: staged.selection.previewUrl
      }));
      showToast('Pratinjau logo partner rekber siap! Klik Simpan untuk menerapkan.', 'success');
    } finally {
      setIsUploadingRekberLogo(false);
    }
  };

  const handleResetRekberDefaults = () => {
    setShowResetRekberConfirmModal(true);
  };

  const executeResetRekberDefaults = async () => {
    setShowResetRekberConfirmModal(false);
    setIsSavingSettings(true);
    try {
      const res = await authFetch('/api/admin/settings/rekber/reset-defaults', {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        showToast('Konfigurasi Rekber Syariah berhasil direset ke standar resmi rekbersyariah.com!', 'success');
        setGoogleSettings(prev => ({
          ...prev,
          rekber_enabled: '1',
          rekber_partner_name: 'Rekber Syariah',
          rekber_website_url: 'https://rekbersyariah.com',
          rekber_wa_number: '62811220227',
          rekber_logo_url: '',
          ...REKBER_FACTORY_DEFAULTS
        }));
        fetchSettings();
      } else {
        showToast('Gagal mereset konfigurasi Rekber', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat reset', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSaveRekberSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingSettings(true);
    let uploadedRekberKey = '';
    const authHeaders: Record<string, string> | undefined = undefined;
    try {
      const stripIcons = (s?: string) => (s || '').replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').replace(/^[ \t]+/gm, '');
      const resolvedLogo = await resolveOrUploadDeferredImage({
        currentValue: googleSettings.rekber_logo_url,
        staged: pendingRekberLogo,
        uploadOpts: {
          endpoint: '/api/admin/storage/upload?category=rekber',
          headers: authHeaders,
          extraFields: { category: 'rekber' },
          fetchImpl: authFetch,
        },
      });
      uploadedRekberKey = resolvedLogo.uploadedKey;
      setPendingRekberLogo(null);
      setGoogleSettings(prev => ({ ...prev, rekber_logo_url: resolvedLogo.finalUrl }));

      const payload = {
        rekber_enabled: googleSettings.rekber_enabled !== undefined ? googleSettings.rekber_enabled : '1',
        rekber_partner_name: googleSettings.rekber_partner_name || 'Rekber Syariah',
        rekber_website_url: googleSettings.rekber_website_url || 'https://rekbersyariah.com',
        rekber_wa_number: (googleSettings.rekber_wa_number || '').trim(),
        rekber_logo_url: resolvedLogo.finalUrl,
        rekber_template_physical: stripIcons(googleSettings.rekber_template_physical),
        rekber_template_general: stripIcons(googleSettings.rekber_template_physical || googleSettings.rekber_template_general),
        rekber_template_food: stripIcons(googleSettings.rekber_template_food),
        rekber_template_digital: stripIcons(googleSettings.rekber_template_digital),
        rekber_template_service: stripIcons(googleSettings.rekber_template_service),
        rekber_template_plant: stripIcons(googleSettings.rekber_template_plant),
        rekber_template_fauna: stripIcons(googleSettings.rekber_template_fauna),
      };
      const res = await authFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Konfigurasi Rekber Syariah berhasil disimpan!', 'success');
        fetchSettings();
      } else {
        if (uploadedRekberKey) {
          await rollbackUploadedStorageObject({ key: uploadedRekberKey, headers: authHeaders, apiBase: '/api/admin', fetchImpl: authFetch });
        }
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan konfigurasi Rekber', 'error');
      }
    } catch (err: any) {
      if (uploadedRekberKey) {
        await rollbackUploadedStorageObject({ key: uploadedRekberKey, headers: authHeaders, apiBase: '/api/admin', fetchImpl: authFetch });
      }
      showToast(err?.message || 'Terjadi kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // 2. CANNED RESPONSES / TEMPLATE CS
  const [cannedTemplates, setCannedTemplates] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [debouncedTemplateSearch, setDebouncedTemplateSearch] = useState('');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<string>('all');
  const [templateCategoryCounts, setTemplateCategoryCounts] = useState<{ category: string; count: number }[]>([]);
  const [templatePage, setTemplatePage] = useState(1);
  const [templateLimit] = useState(10);
  const [templatePagination, setTemplatePagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1
  });
  const [showTemplateFormModal, setShowTemplateFormModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null);
  const [templateForm, setTemplateForm] = useState({
    title: '',
    shortcut: '',
    category: 'general',
    content: '',
    is_active: true,
    sort_order: 1
  });
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [copiedTemplateId, setCopiedTemplateId] = useState<number | null>(null);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTemplateSearch(templateSearchQuery);
      setTemplatePage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [templateSearchQuery]);

  const fetchCannedTemplates = useCallback(async (
    targetPage: number = templatePage,
    targetSearch: string = debouncedTemplateSearch,
    targetCategory: string = templateCategoryFilter,
    targetLimit: number = templateLimit,
    includeInactive: boolean = true,
    fetchAll: boolean = false
  ) => {
    if (!token) return;
    setLoadingTemplates(true);
    try {
      const params = new URLSearchParams();
      if (fetchAll) {
        params.set('all', 'true');
      } else {
        params.set('page', String(targetPage));
        params.set('limit', String(targetLimit));
      }
      if (includeInactive) params.set('include_inactive', 'true');
      if (targetCategory && targetCategory !== 'all') params.set('category', targetCategory);
      if (targetSearch && targetSearch.trim()) params.set('search', targetSearch.trim());

      const res = await authFetch(`/api/admin/support/templates?${params.toString()}`, {
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCannedTemplates(data.data || []);
        if (data.pagination) {
          setTemplatePagination(data.pagination);
        }
        if (Array.isArray(data.categories)) {
          setTemplateCategoryCounts(data.categories.filter((c: any) => c && c.category && c.count > 0));
        } else if (Array.isArray(data.data)) {
          const countMap: Record<string, number> = {};
          (data.data as any[]).forEach(t => {
            const cat = t.category || 'general';
            countMap[cat] = (countMap[cat] || 0) + 1;
          });
          setTemplateCategoryCounts(Object.entries(countMap).map(([category, count]) => ({ category, count })));
        }
      }
    } catch (e) {
      console.error('Failed to load canned response templates:', e);
    } finally {
      setLoadingTemplates(false);
    }
  }, [token, authFetch, templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit]);

  // Standardized Category labels for CS Templates
  const templateCategoryLabels: Record<string, string> = useMemo(() => ({
    all: 'Semua Kategori',
    general: 'Umum & Greeting',
    billing: 'Keuangan',
    technical: 'Teknis',
    closing: 'Penutupan',
    account: 'Akun & Keamanan'
  }), []);

  // Dynamic Template Category Options: strictly contains only categories that have actual data (count > 0)
  const templateCategoryOptions = useMemo<TabletSelectOption[]>(() => {
    const totalCount = Number(templatePagination.total || cannedTemplates.length);
    const options: TabletSelectOption[] = [
      {
        value: 'all',
        label: 'Semua Kategori',
        count: totalCount
      }
    ];

    templateCategoryCounts.forEach(c => {
      if (c.count > 0 && c.category !== 'all') {
        const label = templateCategoryLabels[c.category] || (c.category.charAt(0).toUpperCase() + c.category.slice(1));
        options.push({
          value: c.category,
          label,
          count: c.count
        });
      }
    });

    return options;
  }, [templateCategoryCounts, templatePagination.total, cannedTemplates.length, templateCategoryLabels]);

  // Safety auto-reset: if selected template category filter no longer has data, fallback safely to 'all'
  if (templateCategoryFilter !== 'all' && templateCategoryOptions.length > 1 && !templateCategoryOptions.some(opt => opt.value === templateCategoryFilter)) {
    setTemplateCategoryFilter('all');
  }

  useEffect(() => {
    if (activeView === 'master-data' && masterSubTab === 'templates') {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void fetchCannedTemplates(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [activeView, masterSubTab, templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, fetchCannedTemplates]);

  const handleOpenCreateTemplate = () => {
    setEditingTemplate(null);
    setTemplateForm({
      title: '',
      shortcut: '',
      category: 'general',
      content: '',
      is_active: true,
      sort_order: cannedTemplates.length + 1
    });
    setShowTemplateFormModal(true);
  };

  const handleOpenEditTemplate = (tmpl: any) => {
    setEditingTemplate(tmpl);
    setTemplateForm({
      title: tmpl.title || '',
      shortcut: tmpl.shortcut || tmpl.shortcut_code || '',
      category: tmpl.category || 'general',
      content: tmpl.content || '',
      is_active: tmpl.is_active !== false,
      sort_order: tmpl.sort_order || 0
    });
    setShowTemplateFormModal(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateForm.title.trim() || !templateForm.content.trim()) {
      showToast('Judul dan isi template wajib diisi!', 'error');
      return;
    }
    setSavingTemplate(true);
    try {
      const isEdit = !!editingTemplate?.id;
      const url = isEdit ? `/api/admin/support/templates/${editingTemplate.id}` : '/api/admin/support/templates';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(templateForm)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(isEdit ? 'Template berhasil diperbarui!' : 'Template baru berhasil ditambahkan!', 'success');
        setShowTemplateFormModal(false);
        fetchCannedTemplates(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true);
      } else {
        showToast(data.message || 'Gagal menyimpan template', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Terjadi kesalahan saat menyimpan template', 'error');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = (tmplId: number, tmplTitle: string) => {
    setConfirmPortalAction({
      title: 'Hapus Template Respon CS?',
      message: `Hapus template "${tmplTitle}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, Hapus Template',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await authFetch(`/api/admin/support/templates/${tmplId}`, {
            method: 'DELETE',
            credentials: 'include'
          });
          const data = await res.json();
          if (res.ok && data.success) {
            showToast('Template berhasil dihapus!', 'success');
            fetchCannedTemplates(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true);
          } else {
            showToast(data.message || 'Gagal menghapus template', 'error');
          }
        } catch (err: any) {
          showToast(err.message || 'Gagal menghubungi server', 'error');
        }
      }
    });
  };

  const handleToggleTemplateActive = async (tmpl: any) => {
    try {
      const nextActive = !tmpl.is_active;
      const res = await authFetch(`/api/admin/support/templates/${tmpl.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: nextActive })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Template "${tmpl.title}" ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}!`, 'success');
        fetchCannedTemplates(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true);
      }
    } catch (e) {
      console.error('Failed to toggle template active status:', e);
    }
  };

  const handleResetDefaultTemplates = () => {
    setConfirmPortalAction({
      title: 'Pulihkan Template Bawaan?',
      message: 'Pulihkan template bawaan standar Catavor? Template kustom Anda akan direset ke daftar default.',
      confirmLabel: 'Ya, Pulihkan Default',
      tone: 'warning',
      onConfirm: async () => {
        try {
          const res = await authFetch('/api/admin/support/templates/reset-defaults', {
            method: 'POST',
            credentials: 'include'
          });
          const data = await res.json();
          if (res.ok && data.success) {
            showToast('Template bawaan berhasil dipulihkan!', 'success');
            fetchCannedTemplates(1, '', 'all', templateLimit, true);
          } else {
            showToast(data.message || 'Gagal memulihkan template', 'error');
          }
        } catch (err: any) {
          showToast(err.message || 'Gagal menghubungi server', 'error');
        }
      }
    });
  };

  const handleCopyTemplate = (tmpl: any) => {
    if (!tmpl?.content) return;
    try {
      navigator.clipboard.writeText(tmpl.content);
      setCopiedTemplateId(tmpl.id);
      showToast(`Teks template "${tmpl.title}" berhasil disalin!`);
      setTimeout(() => setCopiedTemplateId(null), 2500);
    } catch {
      showToast('Gagal menyalin teks template', 'error');
    }
  };

  useModalBackHandler({
    isOpen: showTemplateFormModal,
    onClose: () => setShowTemplateFormModal(false),
    modalId: 'cs_template_form'
  });

  useModalBackHandler({
    isOpen: showCannedModal,
    onClose: () => setShowCannedModal(false),
    modalId: 'tablet_canned_templates_modal'
  });

  // =========================================================================
  // SUB-VIEW: AUDIT TRAIL (Forensik Log)
  // =========================================================================
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedAuditLogId, setSelectedAuditLogId] = useState<number | null>(null);
  const [auditSearch, setAuditSearch] = useState('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState('');
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('all');
  const [auditRoleFilter, setAuditRoleFilter] = useState<string>('all');
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditLimit, setAuditLimit] = useState<number>(15);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(true);
  const [copiedAuditPayload, setCopiedAuditPayload] = useState<boolean>(false);
  const [showAuditDetailModal, setShowAuditDetailModal] = useState<boolean>(false);
  const [quickJumpPageInput, setQuickJumpPageInput] = useState<string>('');
  const [isVerifyingAudit, setIsVerifyingAudit] = useState<boolean>(false);
  const [auditVerifyReport, setAuditVerifyReport] = useState<AuditChainVerifyReport | null>(null);
  const [isExportingAudit, setIsExportingAudit] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: showAuditDetailModal,
    onClose: () => setShowAuditDetailModal(false),
    modalId: 'tablet_audit_detail_modal'
  });
  const [showResetRekberConfirmModal, setShowResetRekberConfirmModal] = useState<boolean>(false);
  useModalBackHandler({
    isOpen: showResetRekberConfirmModal,
    onClose: () => setShowResetRekberConfirmModal(false),
    modalId: 'tablet_reset_rekber_confirm'
  });
  const [confirmPortalAction, setConfirmPortalAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone?: 'danger' | 'warning';
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [executingConfirmPortalAction, setExecutingConfirmPortalAction] = useState<boolean>(false);
  useModalBackHandler({
    isOpen: confirmPortalAction !== null,
    onClose: () => { if (!executingConfirmPortalAction) setConfirmPortalAction(null); },
    modalId: 'tablet_portal_action_confirm'
  });

  // Debounce audit search input (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedAuditSearch(auditSearch.trim());
      setAuditPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [auditSearch]);

  const fetchAuditLogs = async (
    pageToFetch: number = auditPage,
    overrides?: {
      limit?: number;
      category?: string;
      role?: string;
      search?: string;
    }
  ) => {
    if (!token || !canAccessAudit) return;
    setIsLoadingAudit(true);
    try {
      const targetLimit = overrides?.limit ?? auditLimit;
      const targetCategory = overrides?.category ?? auditCategoryFilter;
      const targetRole = overrides?.role ?? auditRoleFilter;
      const targetSearch = overrides?.search ?? debouncedAuditSearch;
      const params = new URLSearchParams({
        page: String(pageToFetch),
        limit: String(targetLimit),
      });
      if (targetCategory !== 'all') params.set('category', targetCategory);
      if (targetRole !== 'all') params.set('role', targetRole);
      if (targetSearch) params.set('q', targetSearch);

      const res = await authFetch(`/api/admin/audit-logs?${params.toString()}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const j = await res.json();
        const data = Array.isArray(j.data) ? j.data : [];
        setAuditLogs(data);
        setAuditTotal(typeof j.total === 'number' ? j.total : data.length);
        setAuditPage(pageToFetch);
        if (data.length > 0) {
          setSelectedAuditLogId(prevId => {
            const exists = data.some((item: any) => (item.id || item.created_at) === prevId);
            return exists ? prevId : (data[0].id || data[0].created_at);
          });
        } else {
          setSelectedAuditLogId(null);
        }
      }
    } catch {
      // Fail silently
    } finally {
      setIsLoadingAudit(false);
    }
  };

  const fetchAuditLogsRef = useRef(fetchAuditLogs);
  useLayoutEffect(() => {
    fetchAuditLogsRef.current = fetchAuditLogs;
  });

  useEffect(() => {
    if (activeView === 'audit' && canAccessAudit && token) {
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) {
          void fetchAuditLogsRef.current(auditPage, {
            limit: auditLimit,
            category: auditCategoryFilter,
            role: auditRoleFilter,
            search: debouncedAuditSearch,
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [activeView, canAccessAudit, token, auditPage, auditLimit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch]);

  const selectedAuditLog = useMemo(() => {
    return auditLogs.find(l => (l.id || l.created_at) === selectedAuditLogId) || null;
  }, [auditLogs, selectedAuditLogId]);

  // Unified Platform & Active View Data Refresh Handler
  const [isRefreshingData, setIsRefreshingData] = useState(false);

  const handleRefreshData = async () => {
    setIsRefreshingData(true);
    try {
      await loadPlatformStats();
      if (activeView === 'stores' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('catavor:refresh-stores'));
      } else if (activeView === 'reports') {
        await fetchReports();
      } else if (activeView === 'support') {
        await fetchTickets();
      } else if (activeView === 'finance') {
        if (financeSubTab === 'orders') fetchOrders();
        if (financeSubTab === 'coupons') fetchCoupons();
        if (financeSubTab === 'settings') await fetchSettings();
      } else if (activeView === 'broadcast') {
        setBroadcastRefreshRev(n => n + 1);
      } else if (activeView === 'automation') {
        setAutomationRevision(n => n + 1);
      } else if (activeView === 'telegram') {
        setTelegramRevision(n => n + 1);
      } else if (activeView === 'branding') {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('catavor:refresh-branding'));
        }
      } else if (activeView === 'audit') {
        await fetchAuditLogs();
      }
      showToast('Data berhasil diperbarui', 'success');
    } catch {
      showToast('Gagal menyegarkan data', 'error');
    } finally {
      setIsRefreshingData(false);
    }
  };

  // Role info badge
  const roleInfo = getRoleBadge(currentUser?.platform_role || (currentUser?.is_superadmin ? 'superadmin' : 'admin'), isDark);

  return (
    <div data-platform-theme={themeMode} style={{
      '--bg-deep': isDark ? '#090d16' : '#f8fafc',
      '--bg-card': theme.surface,
      '--bg-surface': theme.surface,
      '--bg-card-hover': theme.cardAlt,
      '--border-light': theme.border,
      '--text-primary': theme.textPrimary,
      '--text-secondary': theme.textSecondary,
      '--text-muted': isDark ? '#94a3b8' : '#64748b',
      display: 'flex',
      width: '100%',
      height: '100dvh',
      overflow: 'hidden',
      backgroundColor: 'var(--bg-deep)',
      color: 'var(--text-primary)'
    } as React.CSSProperties}>
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 999999,
          maxWidth: 'min(calc(100vw - 32px), 460px)',
          padding: '0.68rem 1.15rem',
          borderRadius: '0.85rem',
          backgroundColor: toast.type === 'success' ? '#047857' : toast.type === 'info' ? '#1d4ed8' : '#dc2626',
          color: '#ffffff',
          fontSize: '0.84rem',
          fontWeight: 700,
          lineHeight: 1.4,
          whiteSpace: 'normal',
          overflowWrap: 'break-word',
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          boxSizing: 'border-box'
        }}>
          {toast.type === 'success' ? <CheckCircle2 size={16} style={{ flexShrink: 0 }} /> : <AlertTriangle size={16} style={{ flexShrink: 0 }} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Global In-App Document & Image Preview Modal */}
      {docPreview && docPreview.isOpen && (
        <React.Suspense fallback={null}>
          <DocumentPreviewModal
            data={docPreview}
            onClose={() => setDocPreview(null)}
            token={token}
          />
        </React.Suspense>
      )}

      {/* Finance Order Rejection Modal */}
      {(showRejectModal || Boolean(selectedReceiptOrder) || showCannedModal || showModerationConfirmModal || showCouponModal || showTemplateFormModal || showResetRekberConfirmModal || Boolean(confirmPortalAction)) && (
        <React.Suspense fallback={null}>
          <TabletPlatformOverlayModals actionLoadingOrder={actionLoadingOrder} actionReason={actionReason} bannedConfirmAcknowledged={bannedConfirmAcknowledged} bannedConfirmModalReport={bannedConfirmModalReport} cannedTemplates={cannedTemplates} confirmPortalAction={confirmPortalAction} couponForm={couponForm} couponPlanOptions={couponPlanOptions} describeSubscriptionOrder={describeSubscriptionOrder} editingCoupon={editingCoupon} editingTemplate={editingTemplate} executeResetRekberDefaults={executeResetRekberDefaults} executingConfirmPortalAction={executingConfirmPortalAction} handleInsertCannedTemplate={handleInsertCannedTemplate} handleSaveCoupon={handleSaveCoupon} handleSaveTemplate={handleSaveTemplate} handleUpdateOrderStatus={handleUpdateOrderStatus} handleUpdateReportStatus={handleUpdateReportStatus} isDark={isDark} isSavingSettings={isSavingSettings} isSubmittingModeration={isSubmittingModeration} loadingCouponPlans={loadingCouponPlans} moderationAction={moderationAction} moderationStatus={moderationStatus} officialReason={officialReason} orders={orders} rejectionReason={rejectionReason} reports={reports} savingCoupon={savingCoupon} savingTemplate={savingTemplate} selectedOrder={selectedOrder} selectedOrderId={selectedOrderId} selectedReceiptOrder={selectedReceiptOrder} selectedReportDetail={selectedReportDetail} selectedReportId={selectedReportId} setBannedConfirmAcknowledged={setBannedConfirmAcknowledged} setBannedConfirmModalReport={setBannedConfirmModalReport} setConfirmPortalAction={setConfirmPortalAction} setCouponForm={setCouponForm} setExecutingConfirmPortalAction={setExecutingConfirmPortalAction} setOfficialReason={setOfficialReason} setRejectionReason={setRejectionReason} setSelectedReceiptOrder={setSelectedReceiptOrder} setShowCannedModal={setShowCannedModal} setShowCouponModal={setShowCouponModal} setShowModerationConfirmModal={setShowModerationConfirmModal} setShowRejectModal={setShowRejectModal} setShowResetRekberConfirmModal={setShowResetRekberConfirmModal} setShowTemplateFormModal={setShowTemplateFormModal} setTemplateForm={setTemplateForm} showCannedModal={showCannedModal} showCouponModal={showCouponModal} showModerationConfirmModal={showModerationConfirmModal} showRejectModal={showRejectModal} showResetRekberConfirmModal={showResetRekberConfirmModal} showTemplateFormModal={showTemplateFormModal} suspendDurationDays={suspendDurationDays} templateForm={templateForm} />
        </React.Suspense>
      )}

      {/* Official Invoice Receipt Modal (Finance Tab Printable Voucher) */}
      

      {/* CS Canned Template Macro Selector Modal */}
      

      {/* Compliance Banned Confirmation Modal (Tablet Form-Factor Centered Panel) */}
      

      {/* 1. Tablet Rail Navigation */}
      <TabletRailNav
        activeView={activeView}
        onSwitchView={handleSwitchView}
        currentUser={currentUser}
        roleBadge={roleInfo.label}
        isDark={isDark}
        toggleTheme={toggleTheme}
        onLogout={onLogout}
        pendingReportsCount={pendingReportsCount}
        urgentTicketsCount={urgentTicketsCount}
        actionRequiredTicketsCount={actionRequiredTicketsCount}
        pendingOrdersCount={pendingOrdersCount}
      />

      {/* 2. Main Executive Tablet Workspace */}
      <main style={{
        flex: 1,
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0
      }}>
        {/* Tablet Top Executive Header */}
        <header style={{
          height: '64px',
          padding: '0 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--bg-card)',
          borderBottom: '1px solid var(--border-light)',
          flexShrink: 0
        }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>
              Tablet Executive Console &bull; {roleInfo.label}
            </div>
            <h1 style={{
              fontSize: '1.12rem',
              fontWeight: 800,
              margin: 0,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}>
              {viewMetadata.title}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
            <PlatformNotificationBell
              device="tablet"
              isDark={isDark}
              refreshSignal={platformNotifRefreshSignal}
              onNavigateSubTab={(sub) => {
                if (sub === 'finance' && canReadOrders) {
                  handleSwitchView('finance');
                  setFinanceSubTab('orders');
                } else if (sub === 'support' && canAccessSupport) {
                  handleSwitchView('support');
                }
              }}
            />
            {!(activeView === 'broadcast' && broadcastSubView !== 'list') && (
              <button
                type="button"
                onClick={handleRefreshData}
                disabled={isRefreshingData}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: isRefreshingData ? 'var(--text-muted)' : 'var(--text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: isRefreshingData ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease'
                }}
                title="Segarkan Data Portal"
              >
                <RefreshCw size={14} className={isRefreshingData ? 'animate-spin' : ''} />
                <span>{isRefreshingData ? 'Menyegarkan...' : 'Segarkan'}</span>
              </button>
            )}

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '999px',
              backgroundColor: roleInfo.bg,
              color: roleInfo.color,
              border: `1px solid ${roleInfo.border}`,
              fontSize: '0.72rem',
              fontWeight: 800,
              whiteSpace: 'nowrap'
            }}>
              <span>{roleInfo.label}</span>
            </div>
          </div>
        </header>

        {/* 3. Dynamic Module View Body */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* TAB 1: DASHBOARD (RINGKASAN EKSEKUTIF) */}
          {activeView === 'dashboard' && (
            <div style={{ flex: 1, minHeight: 0, padding: '1.5rem 1.5rem 3.5rem 1.5rem', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', height: '100%', boxSizing: 'border-box' }}>
              <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                {/* Executive Action Center: Perlu Tindakan Administrator */}
                {((canAccessCompliance && pendingReportsCount > 0) || (canAccessSupport && urgentTicketsCount > 0) || (canAccessFinance && pendingOrdersCount > 0)) ? (
                  <div style={{
                    padding: '1.25rem 1.5rem',
                    borderRadius: '1.25rem',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.05)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444', boxShadow: '0 0 10px #ef4444' }} />
                        <h3 style={{ fontSize: '0.95rem', fontWeight: 800, margin: 0 }}>
                          Perlu Tindakan Administrator Segera
                        </h3>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Prioritas Pengawasan Platform
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                      {canAccessCompliance && pendingReportsCount > 0 && (
                        <div style={{
                          padding: '1rem',
                          borderRadius: '0.85rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.08)',
                          border: '1px solid rgba(239, 68, 68, 0.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <AlertOctagon size={20} color={isDark ? '#fca5a5' : '#b91c1c'} />
                            <div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                                {pendingReportsCount} Laporan Kepatuhan Baru
                              </div>
                              <div style={{ fontSize: '0.72rem', color: isDark ? '#cbd5e1' : '#334155' }}>
                                Dugaan komoditas terlarang / pelanggaran etalase
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSwitchView('reports')}
                            style={{
                              minHeight: '44px',
                              padding: '0.45rem 0.95rem',
                              borderRadius: '0.55rem',
                              border: 'none',
                              backgroundColor: '#dc2626',
                              color: '#ffffff',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            Tinjau
                          </button>
                        </div>
                      )}

                      {canAccessSupport && urgentTicketsCount > 0 && (
                        <div style={{
                          padding: '1rem',
                          borderRadius: '0.85rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.08)',
                          border: '1px solid rgba(245, 158, 11, 0.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <LifeBuoy size={20} color={isDark ? '#fbbf24' : '#92400e'} />
                            <div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e' }}>
                                {urgentTicketsCount} Tiket CS Prioritas Mendesak
                              </div>
                              <div style={{ fontSize: '0.72rem', color: isDark ? '#cbd5e1' : '#334155' }}>
                                Kendala transaksi atau teknis merchant
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSwitchView('support')}
                            style={{
                              minHeight: '44px',
                              padding: '0.45rem 0.95rem',
                              borderRadius: '0.55rem',
                              border: 'none',
                              backgroundColor: '#b45309',
                              color: '#ffffff',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            Buka
                          </button>
                        </div>
                      )}

                      {canAccessFinance && pendingOrdersCount > 0 && (
                        <div style={{
                          padding: '1rem',
                          borderRadius: '0.85rem',
                          backgroundColor: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <CreditCard size={20} color={isDark ? '#34d399' : '#047857'} />
                            <div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857' }}>
                                {pendingOrdersCount} Verifikasi Pembayaran Pro
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                Bukti transfer menunggu konfirmasi staf
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSwitchView('finance')}
                            style={{
                              minHeight: '44px',
                              padding: '0.45rem 0.95rem',
                              borderRadius: '0.55rem',
                              border: 'none',
                              backgroundColor: '#047857',
                              color: '#ffffff',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            Proses
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{
                    padding: '1rem 1.5rem',
                    borderRadius: '1.25rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem'
                  }}>
                    <CheckCircle2 size={18} color={isDark ? '#34d399' : '#047857'} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: isDark ? '#34d399' : '#047857' }}>
                      Status Operasional Prima: Seluruh laporan kepatuhan, tiket bantuan CS, dan aktivasi billing tertangani dengan baik.
                    </span>
                  </div>
                )}

                {/* 4 Primary KPI Cards */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '1rem'
                }}>
                  {canAccessCompliance && (
                    <div
                      onClick={() => handleSwitchView('stores')}
                      style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>Direktori Merchant</span>
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(59, 130, 246, 0.12)', color: isDark ? '#93c5fd' : '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <StoreIcon size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {metrics.active_stores || metrics.total_stores || 0}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: isDark ? '#34d399' : '#047857', fontWeight: 600 }}>
                        &bull; {metrics.dormant_stores || 0} Merchant Terindikasi Dormansi
                      </div>
                    </div>
                  )}

                  {canAccessCompliance && (
                    <div
                      onClick={() => handleSwitchView('reports')}
                      style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>Laporan Kepatuhan</span>
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', color: isDark ? '#fca5a5' : '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <AlertOctagon size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: pendingReportsCount > 0 ? (isDark ? '#fca5a5' : '#b91c1c') : 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {pendingReportsCount}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: pendingReportsCount > 0 ? (isDark ? '#fca5a5' : '#b91c1c') : 'var(--text-muted)', fontWeight: 600 }}>
                        {pendingReportsCount > 0 ? 'Perlu Investigasi Staf' : 'Semua laporan tertangani'}
                      </div>
                    </div>
                  )}

                  {canAccessSupport && (
                    <div
                      onClick={() => handleSwitchView('support')}
                      style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>Bantuan CS</span>
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(245, 158, 11, 0.12)', color: isDark ? '#fbbf24' : '#92400e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <LifeBuoy size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: urgentTicketsCount > 0 ? (isDark ? '#fbbf24' : '#92400e') : 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {actionRequiredTicketsCount}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: urgentTicketsCount > 0 ? (isDark ? '#fca5a5' : '#b91c1c') : 'var(--text-muted)', fontWeight: 600 }}>
                        {urgentTicketsCount > 0 ? `${urgentTicketsCount} Tiket Prioritas Mendesak` : 'Antrean bantuan normal'}
                      </div>
                    </div>
                  )}

                  {canReadOrders && (
                    <div
                      onClick={() => handleSwitchView('finance')}
                      style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>Order Billing</span>
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(16, 185, 129, 0.12)', color: isDark ? '#34d399' : '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <CreditCard size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: pendingOrdersCount > 0 ? (isDark ? '#34d399' : '#047857') : 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {pendingOrdersCount}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: pendingOrdersCount > 0 ? (isDark ? '#fbbf24' : '#92400e') : 'var(--text-muted)', fontWeight: 600 }}>
                        {pendingOrdersCount > 0 ? 'Menunggu Konfirmasi Aktivasi' : 'Tidak ada antrean tertunda'}
                      </div>
                    </div>
                  )}
                </div>

                {/* Telemetry Vitals Row */}
                <div style={{
                  padding: '1.25rem 1.5rem',
                  borderRadius: '1.25rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '1rem'
                }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Status Daemon 24/7</div>
                    {(() => {
                      const label = !canAccessAutomation
                        ? 'Terkunci (Butuh Izin)'
                        : automationVitals.loading
                          ? 'Memeriksa Worker...'
                          : automationVitals.error
                            ? 'Status Tidak Tersedia'
                            : automationVitals.total > 0
                              ? `${automationVitals.healthy}/${automationVitals.total} Worker Sehat`
                              : 'Siaga (0 Worker)';
                      const color = !canAccessAutomation
                        ? 'var(--text-muted)'
                        : automationVitals.error || (automationVitals.total > 0 && automationVitals.healthy < automationVitals.total)
                          ? (isDark ? '#fbbf24' : '#92400e')
                          : (isDark ? '#34d399' : '#047857');
                      return (
                        <div style={{ fontSize: '0.9rem', fontWeight: 800, color, marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Cpu size={14} />
                          <span>{label}</span>
                        </div>
                      );
                    })()}
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Realtime Streaming Hub</div>
                    {(() => {
                      const label = !canAccessSupport
                        ? 'Nonaktif (Tanpa Izin CS)'
                        : sseStatus === 'connected'
                          ? 'Terhubung (Live SSE)'
                          : sseStatus === 'reconnecting'
                            ? 'Menyambung Ulang...'
                            : 'Menginisialisasi Stream...';
                      const color = !canAccessSupport
                        ? 'var(--text-muted)'
                        : sseStatus === 'connected'
                          ? (isDark ? '#34d399' : '#047857')
                          : sseStatus === 'reconnecting'
                            ? (isDark ? '#fbbf24' : '#92400e')
                            : (isDark ? '#38bdf8' : '#0369a1');
                      return (
                        <div style={{ fontSize: '0.9rem', fontWeight: 800, color, marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Radio size={14} />
                          <span>{label}</span>
                        </div>
                      );
                    })()}
                  </div>
                  {(canReadOrders || canAccessCompliance) && (
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Merchant Berlangganan Pro</div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
                        {metrics.pro_stores ?? 0} Merchant Aktif
                      </div>
                    </div>
                  )}
                  {canReadRevenue && (
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Omset Langganan</div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857', marginTop: '0.2rem' }}>
                        {`Rp ${(metrics.total_revenue ?? 0).toLocaleString('id-ID')}`}
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Nav Module Launcher Grid (4 Categorized Groups) */}
                <div style={{
                  padding: '1.5rem',
                  borderRadius: '1.25rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.25rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>
                      Akses Cepat Modul Pengelola
                    </h3>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Terstruktur sesuai matriks hak akses tim
                    </span>
                  </div>
                  {[
                    {
                      id: 'utama',
                      label: 'Utama & Akses',
                      items: [
                        { key: 'staff', label: 'Staf & Role RBAC', desc: 'Penugasan hak akses tim', icon: ShieldCheck, color: isDark ? '#c4b5fd' : '#6d28d9', visible: canAccessRBAC },
                        { key: 'stores', label: 'Direktori Merchant', desc: 'Audit & kepatuhan katalog', icon: StoreIcon, color: isDark ? '#60a5fa' : '#1d4ed8', visible: canAccessCompliance },
                      ]
                    },
                    {
                      id: 'operasional',
                      label: 'Operasional',
                      items: [
                        { key: 'reports', label: 'Kepatuhan & Laporan', desc: 'Investigasi komoditas ilegal', icon: AlertOctagon, color: isDark ? '#fca5a5' : '#b91c1c', visible: canAccessCompliance },
                        { key: 'support', label: 'Bantuan CS', desc: 'Respon tiket merchant', icon: LifeBuoy, color: isDark ? '#22d3ee' : '#0e7490', visible: canAccessSupport },
                        { key: 'finance', label: 'Keuangan & Billing', desc: 'Verifikasi aktivasi paket Pro', icon: CreditCard, color: isDark ? '#34d399' : '#047857', visible: canAccessFinance },
                        { key: 'broadcast', label: 'Siaran Broadcast', desc: 'Kirim notifikasi masal', icon: Radio, color: isDark ? '#f9a8d4' : '#be185d', visible: canAccessBroadcast },
                      ]
                    },
                    {
                      id: 'pertumbuhan',
                      label: 'Pertumbuhan & Mesin',
                      items: [
                        { key: 'market_intel', label: 'Riset Pasar B2B', desc: 'Tren Hype & Demand Gap', icon: TrendingUp, color: isDark ? '#34d399' : '#047857', visible: canAccessMarketIntel },
                        { key: 'monetization', label: 'Monetisasi & Iklan', desc: 'Google AdSense & GA4', icon: DollarSign, color: isDark ? '#fbbf24' : '#b45309', visible: canAccessMonetization },
                        { key: 'automation', label: 'Mesin Otomatisasi', desc: 'Status bot & scheduler', icon: Cpu, color: isDark ? '#fb923c' : '#c2410c', visible: canAccessAutomation },
                        { key: 'telegram', label: 'Bot Telegram', desc: 'Multi-bot, grup/topik & anti-spam', icon: Send, color: isDark ? '#38bdf8' : '#0284c7', visible: canAccessTelegram },
                      ]
                    },
                    {
                      id: 'sistem',
                      label: 'Master & Keamanan',
                      items: [
                        { key: 'master-data', label: 'Master & Konten', desc: 'Profil PT, branding, FAQ, 7 kebijakan, rekber, domain & CS', icon: Layers, color: isDark ? '#34d399' : '#047857', visible: canAccessMasterData || canManageSystemSettings },
                        { key: 'audit', label: 'Audit Trail', desc: 'Log aktivitas forensik sistem', icon: History, color: isDark ? '#94a3b8' : '#475569', visible: canAccessAudit },
                        { key: 'security', label: 'Keamanan & Sesi', desc: 'MFA & perangkat terhubung akun ini', icon: Lock, color: isDark ? '#38bdf8' : '#0369a1', visible: true },
                      ]
                    }
                  ].map(group => {
                    const visibleItems = group.items.filter(mod => mod.visible !== false);
                    if (visibleItems.length === 0) return null;
                    return (
                      <div key={group.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        <div style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.07em',
                          color: 'var(--text-muted)'
                        }}>
                          {group.label}
                        </div>
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                          gap: '0.75rem'
                        }}>
                          {visibleItems.map(mod => {
                            const Icon = mod.icon;
                            return (
                              <button
                                key={mod.key}
                                type="button"
                                onClick={() => handleSwitchView(mod.key)}
                                style={{
                                  padding: '0.95rem',
                                  minHeight: '44px',
                                  borderRadius: '0.85rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'flex-start',
                                  textAlign: 'left',
                                  gap: '0.35rem',
                                  transition: 'border-color 0.15s ease'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <Icon size={16} color={mod.color} />
                                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)' }}>{mod.label}</span>
                                </div>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{mod.desc}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STORES */}
          {activeView === 'stores' && canAccessCompliance && (
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletPlatformStoresView
              token={token}
              hideHeader={true}
              onLogout={onLogout}
              isDark={isDark}
            />
</React.Suspense>
          )}

          {/* TAB 3: REPORTS (KEPATUHAN & LAPORAN) */}
          {activeView === 'reports' && canAccessCompliance && (
            <React.Suspense fallback={<div style={{ padding: '2rem', color: '#94a3b8' }}>Memuat modul...</div>}>
              <TabletPlatformReportsView actionReason={actionReason} canManageReports={canManageReports} canSuspendStores={canSuspendStores} debouncedReportsSearch={debouncedReportsSearch} fetchReports={fetchReports} formatCatalogType={formatCatalogType} handleCopyReportWarning={handleCopyReportWarning} handleUpdateReportStatus={handleUpdateReportStatus} isDark={isDark} isSubmittingModeration={isSubmittingModeration} loadPlatformStats={loadPlatformStats} moderationAction={moderationAction} moderationStatus={moderationStatus} officialReason={officialReason} openDocumentPreview={openDocumentPreview} reportActiveEvidence={reportActiveEvidence} reportMetrics={reportMetrics} reportPriorHistory={reportPriorHistory} reportStatusOptions={reportStatusOptions} reportTargetOptions={reportTargetOptions} reports={reports} reportsFilter={reportsFilter} reportsLoading={reportsLoading} reportsPagination={reportsPagination} reportsSearchQuery={reportsSearchQuery} reportsTargetFilter={reportsTargetFilter} selectedReportDetail={selectedReportDetail} selectedReportDetailLoading={selectedReportDetailLoading} selectedReportId={selectedReportId} setActionReason={setActionReason} setBannedConfirmAcknowledged={setBannedConfirmAcknowledged} setBannedConfirmModalReport={setBannedConfirmModalReport} setModerationAction={setModerationAction} setModerationStatus={setModerationStatus} setOfficialReason={setOfficialReason} setReportsFilter={setReportsFilter} setReportsSearchQuery={setReportsSearchQuery} setReportsTargetFilter={setReportsTargetFilter} setSelectedReportDetail={setSelectedReportDetail} setSelectedReportId={setSelectedReportId} setShowModerationConfirmModal={setShowModerationConfirmModal} setSuspendDurationDays={setSuspendDurationDays} showToast={showToast} suspendDurationDays={suspendDurationDays} />
            </React.Suspense>
          )}

          {/* TAB 4: SUPPORT (PUSAT BANTUAN CS) */}
          {activeView === 'support' && canAccessSupport && (
            <React.Suspense fallback={<div style={{ padding: '2rem', color: '#94a3b8' }}>Memuat modul...</div>}>
              <TabletPlatformSupportView isDark={isDark} activePresences={visibleActivePresences} activeTabletTriageFilter={activeTabletTriageFilter} assigningTicketId={assigningTicketId} canReplySupport={canReplySupport} currentUser={currentUser} dynamicTicketCategoryOptions={dynamicTicketCategoryOptions} dynamicTicketPriorityOptions={dynamicTicketPriorityOptions} dynamicTicketStatusOptions={dynamicTicketStatusOptions} fetchCannedTemplates={fetchCannedTemplates} fetchTicketDetail={fetchTicketDetail} fetchTickets={fetchTickets} fileInputRef={fileInputRef} formatSupportDateTime={formatSupportDateTime} getStoreDisplayName={getStoreDisplayName} getStorePlanBadge={getStorePlanBadge} getTicketStatusMeta={getTicketStatusMeta} getUserRequesterName={getUserRequesterName} handleAssignTicket={handleAssignTicket} handleDownloadAttachment={handleDownloadAttachment} handleSendTicketReply={handleSendTicketReply} handleTabletTriageFilterChange={handleTabletTriageFilterChange} handleUpdateTicketPriority={handleUpdateTicketPriority} handleUpdateTicketStatus={handleUpdateTicketStatus} handleUploadTicketAttachment={handleUploadTicketAttachment} isInternalNote={isInternalNote} isSendingTicketReply={isSendingTicketReply} isUploadingTicketAttachment={isUploadingTicketAttachment} messagesEndRef={messagesEndRef} openDocumentPreview={openDocumentPreview} resolvedTimeRangeFilter={resolvedTimeRangeFilter} selectedTicketId={selectedTicketId} setIsInternalNote={setIsInternalNote} setResolvedTimeRangeFilter={setResolvedTimeRangeFilter} setSelectedTicketId={setSelectedTicketId} setShowCannedModal={setShowCannedModal} setSupportSearch={setSupportSearch} setTicketAssignedFilter={setTicketAssignedFilter} setTicketCategoryFilter={setTicketCategoryFilter} setTicketDetail={setTicketDetail} setTicketPriorityFilter={setTicketPriorityFilter} setTicketReply={setTicketReply} setTicketReplyAttachments={setTicketReplyAttachments} setTicketSlaFilter={setTicketSlaFilter} supportFilter={supportFilter} supportSearch={supportSearch} ticketAssignedFilter={ticketAssignedFilter} ticketCategoryFilter={ticketCategoryFilter} ticketDetail={ticketDetail} ticketDetailsLoading={ticketDetailsLoading} ticketPriorityFilter={ticketPriorityFilter} ticketReply={ticketReply} ticketReplyAttachments={ticketReplyAttachments} ticketSlaFilter={ticketSlaFilter} tickets={tickets} ticketsLoading={ticketsLoading} ticketsMetrics={ticketsMetrics} ticketsPagination={ticketsPagination} />
            </React.Suspense>
          )}

          {/* TAB 5: FINANCE (KEUANGAN & BILLING) */}
          {activeView === 'finance' && canAccessFinance && (
            <React.Suspense fallback={<div style={{ padding: '2rem', color: '#94a3b8' }}>Memuat modul...</div>}>
              <TabletPlatformFinanceView actionLoadingOrder={actionLoadingOrder} adminSyncFeedback={adminSyncFeedback} aulaaTestResult={aulaaTestResult} canManageCoupons={canManageCoupons} canManageFinance={canManageFinance} canManagePaymentSettings={canManagePaymentSettings} canManagePlans={canManagePlans} canReadOrders={canReadOrders} canReadRevenue={canReadRevenue} copiedWebhookUrl={copiedWebhookUrl} couponPage={couponPage} couponPlanOptions={couponPlanOptions} couponSearchFilter={couponSearchFilter} coupons={coupons} deletingCouponCode={deletingCouponCode} describeSubscriptionOrder={describeSubscriptionOrder} fetchOrders={fetchOrders} filteredOrders={filteredOrders} financeSubTab={financeSubTab} googleSettings={googleSettings} handleDeleteCoupon={handleDeleteCoupon} handleOpenCreateCouponModal={handleOpenCreateCouponModal} handleOpenEditCouponModal={handleOpenEditCouponModal} handleSavePaymentSettings={handleSavePaymentSettings} handleSyncOrderWithAulaa={handleSyncOrderWithAulaa} handleTestAulaaConnection={handleTestAulaaConnection} handleToggleCoupon={handleToggleCoupon} handleUpdateOrderStatus={handleUpdateOrderStatus} handleUploadQRISImage={handleUploadQRISImage} isDark={isDark} isSavingSettings={isSavingSettings} isTestingAulaa={isTestingAulaa} isUploadingQRISImage={isUploadingQRISImage} loadingCoupons={loadingCoupons} openDocumentPreview={openDocumentPreview} orderPage={orderPage} ordersSearchQuery={ordersSearchQuery} pendingOrdersCount={pendingOrdersCount} pendingQRISImage={pendingQRISImage} savedQrisImage={savedQrisImage} selectedOrder={selectedOrder} selectedOrderId={selectedOrderId} setAdminSyncFeedback={setAdminSyncFeedback} setConfirmPortalAction={setConfirmPortalAction} setCopiedWebhookUrl={setCopiedWebhookUrl} setCouponSearchFilter={setCouponSearchFilter} setFinanceSubTab={setFinanceSubTab} setGoogleSettings={setGoogleSettings} setOrdersSearchQuery={setOrdersSearchQuery} setPendingQRISImage={setPendingQRISImage} setRejectionReason={setRejectionReason} setSelectedOrderId={setSelectedOrderId} setSelectedReceiptOrder={setSelectedReceiptOrder} setShowAulaaSecrets={setShowAulaaSecrets} setShowRejectModal={setShowRejectModal} showAulaaSecrets={showAulaaSecrets} showToast={showToast} syncingOrderId={syncingOrderId} theme={theme} togglingCouponCode={togglingCouponCode} token={token} />
            </React.Suspense>
          )}

          {/* Tablet Add/Edit Coupon Modal Dialog */}
          

          {/* TAB 6: STAFF & RBAC */}
          {(activeView === 'staff' || activeView === 'rbac') && canAccessRBAC && (
            <div style={{ flex: 1, minHeight: 0, height: '100%', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', boxSizing: 'border-box' }}>
              <ErrorBoundary sectionName="Manajemen Staf & Role RBAC">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminRBACManagement
                  token={token}
                  currentUserEmail={currentUser?.email}
                  currentUserId={currentUser?.id}
                  canMutate={caps.isSuperAdmin}
                  themeMode={themeMode}
                  hideHeader={true}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* TAB 7: BROADCAST (SIARAN PENGUMUMAN) */}
          {activeView === 'broadcast' && canAccessBroadcast && (
            <div style={{ flex: 1, minHeight: 0, padding: '1.25rem 1.25rem 3.5rem 1.25rem', height: '100%', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', boxSizing: 'border-box' }}>
              <ErrorBoundary sectionName="Siaran Broadcast">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminBroadcastConsole
                  device="tablet"
                  token={token}
                  isDark={isDark}
                  theme={theme}
                  refreshRevision={broadcastRefreshRev}
                  onToast={(msg, type) => showToast(msg, type === 'info' ? 'success' : (type || 'success'))}
                  SelectComponent={TabletCustomSelect}
                  RichTextareaComponent={RichTextarea}
                  FormattedTextComponent={FormattedText}
                  checkUrlSecurity={checkUrlSecurity}
                  cleanDomainString={cleanDomainString}
                  useModalBackHandlerHook={useModalBackHandler}
                  onSummaryChange={(_, sub) => setBroadcastSubView(sub)}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* TAB 7B: MARKET INTELLIGENCE B2B */}
          {activeView === 'market_intel' && canAccessMarketIntel && (
            <ErrorBoundary sectionName="Riset Pasar B2B">
              <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletMarketIntelView
                token={token}
                showToast={showToast}
                canTriggerBot={isSuperAdmin(currentUser) || hasPermission(currentUser, 'system:automation:manage')}
                isDark={isDark}
              />
</React.Suspense>
            </ErrorBoundary>
          )}

          {activeView === 'automation' && canAccessAutomation && (
            <div style={{ flex: 1, minHeight: 0, padding: '1.25rem 1.25rem 3.5rem 1.25rem', height: '100%', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', boxSizing: 'border-box' }}>
              <ErrorBoundary sectionName="Mesin otomasi">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletAutomationConsole token={token} canManage={hasPermission(currentUser, 'system:automation:manage') || isSuperAdmin(currentUser)}
                  device="tablet" theme={theme} isDark={isDark} revision={automationRevision} />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {activeView === 'telegram' && canAccessTelegram && (
            <div style={{ flex: 1, minHeight: 0, padding: '1.25rem 1.25rem 3.5rem 1.25rem', height: '100%', overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', boxSizing: 'border-box' }}>
              <ErrorBoundary sectionName="Bot Telegram">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol Bot Telegram...</div>}>
                  <AdminTelegramConsole
                    device="tablet"
                    token={token}
                    canManage={canManageTelegram}
                    isDark={isDark}
                    revision={telegramRevision}
                    onToast={(msg, type) => showToast(msg, type === 'error' ? 'error' : 'success')}
                    onUnauthorized={onLogout}
                    useBackHandler={useModalBackHandler}
                  />
                </React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* TAB 9: MONETIZATION (GOOGLE ADSENSE & GA4) */}
          {activeView === 'monetization' && canAccessMonetization && (
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1.5rem 1.5rem 3.5rem 1.5rem', boxSizing: 'border-box', height: '100%' }}>
              <div style={{ maxWidth: '960px', margin: '0 auto', width: '100%' }}>
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminMonetizationConsole
                  device="tablet"
                  token={token}
                  isDark={isDark}
                  theme={theme as any}
                  SelectComponent={TabletCustomSelect}
                  onToast={(msg, type) => showToast(msg, type || 'success')}
                />
</React.Suspense>
              </div>
            </div>
          )}

          {/* TAB 10: MASTER DATA (REKBER, DOMAINS, CS TEMPLATES) */}
          {activeView === 'master-data' && canAccessMasterData && (
            <React.Suspense fallback={<div style={{ padding: '2rem', color: '#94a3b8' }}>Memuat modul...</div>}>
              <TabletPlatformMasterDataView canAccessMasterData={canAccessMasterData} canManageSupportTemplates={canManageSupportTemplates} canManageSystemSettings={canManageSystemSettings} cannedTemplates={cannedTemplates} copiedTemplateId={copiedTemplateId} currentUser={currentUser} googleSettings={googleSettings} handleCopyTemplate={handleCopyTemplate} handleDeleteTemplate={handleDeleteTemplate} handleOpenCreateTemplate={handleOpenCreateTemplate} handleOpenEditTemplate={handleOpenEditTemplate} handleResetDefaultTemplates={handleResetDefaultTemplates} handleResetRekberDefaults={handleResetRekberDefaults} handleSaveRekberSettings={handleSaveRekberSettings} handleSwitchMasterSubTab={handleSwitchMasterSubTab} handleToggleTemplateActive={handleToggleTemplateActive} handleUploadRekberLogo={handleUploadRekberLogo} isDark={isDark} isSavingSettings={isSavingSettings} isUploadingRekberLogo={isUploadingRekberLogo} loadingTemplates={loadingTemplates} masterSubTab={masterSubTab} pendingRekberLogo={pendingRekberLogo} rekberActiveTemplateTab={rekberActiveTemplateTab} rekberLogoInputRef={rekberLogoInputRef} setGoogleSettings={setGoogleSettings} setPendingRekberLogo={setPendingRekberLogo} setRekberActiveTemplateTab={setRekberActiveTemplateTab} setTemplateCategoryFilter={setTemplateCategoryFilter} setTemplatePage={setTemplatePage} setTemplateSearchQuery={setTemplateSearchQuery} showToast={showToast} templateCategoryFilter={templateCategoryFilter} templateCategoryOptions={templateCategoryOptions} templateLimit={templateLimit} templatePage={templatePage} templatePagination={templatePagination} templateSearchQuery={templateSearchQuery} theme={theme} themeMode={themeMode} token={token} />
            </React.Suspense>
          )}

          {/* TAB: DIRECT KEBIJAKAN & LEGALITAS PLATFORM */}
          {activeView === 'policies' && canManageSystemSettings && (
            <div style={{
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflowY: 'auto',
              overflowX: 'hidden',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain'
            }}>
              <div style={{ padding: '1.25rem 1.25rem 3.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', boxSizing: 'border-box' }}>
                <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletPolicyManager
                    token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                    isDark={isDark}
                    theme={theme}
                    showToast={showToast}
                    backLabel="Kembali"
                    onBack={() => {
                      smartBack(() => handleSwitchView('dashboard'));
                    }}
                  />
</React.Suspense>
                </ErrorBoundary>
              </div>
            </div>
          )}

          {/* TAB: BRANDING & LOGO PLATFORM */}
          {activeView === 'branding' && (canManageSystemSettings || canAccessMasterData) && (
            <div style={{
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflowY: 'auto',
              overflowX: 'hidden',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain'
            }}>
              <div style={{ padding: '1.25rem 1.25rem 3.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', boxSizing: 'border-box' }}>
                <ErrorBoundary sectionName="Branding & Logo Platform">
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformBrandingConsole
                    token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                    apiBaseUrl="/api"
                    isDark={isDark}
                    device="tablet"
                    canEdit={canManageSystemSettings}
                    showToast={(_type, msg) => showToast(msg, _type === 'error' ? 'error' : 'success')}
                  />
</React.Suspense>
                </ErrorBoundary>
              </div>
            </div>
          )}

          {/* TAB 11: AUDIT TRAIL (SISTEM & FORENSIK) */}
          {activeView === 'audit' && canAccessAudit && (
            <React.Suspense fallback={<div style={{ padding: '2rem', color: '#94a3b8' }}>Memuat modul...</div>}>
              <TabletPlatformAuditView isDark={isDark} auditCategoryFilter={auditCategoryFilter} auditLimit={auditLimit} auditLogs={auditLogs} auditPage={auditPage} auditRoleFilter={auditRoleFilter} auditSearch={auditSearch} auditTotal={auditTotal} auditVerifyReport={auditVerifyReport} authFetch={authFetch} copiedAuditPayload={copiedAuditPayload} debouncedAuditSearch={debouncedAuditSearch} fetchAuditLogs={fetchAuditLogs} isExportingAudit={isExportingAudit} isLoadingAudit={isLoadingAudit} isNarrowScreen={isNarrowScreen} isVerifyingAudit={isVerifyingAudit} quickJumpPageInput={quickJumpPageInput} selectedAuditLog={selectedAuditLog} setAuditCategoryFilter={setAuditCategoryFilter} setAuditLimit={setAuditLimit} setAuditPage={setAuditPage} setAuditRoleFilter={setAuditRoleFilter} setAuditSearch={setAuditSearch} setAuditVerifyReport={setAuditVerifyReport} setCopiedAuditPayload={setCopiedAuditPayload} setIsExportingAudit={setIsExportingAudit} setIsVerifyingAudit={setIsVerifyingAudit} setQuickJumpPageInput={setQuickJumpPageInput} setSelectedAuditLogId={setSelectedAuditLogId} setShowAuditDetailModal={setShowAuditDetailModal} showAuditDetailModal={showAuditDetailModal} showToast={showToast} token={token} />
            </React.Suspense>
          )}
          {/* TAB: KEAMANAN AKUN, MFA & PERANGKAT TERHUBUNG */}
          {activeView === 'security' && (
            <div style={{
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflowY: 'auto',
              overflowX: 'hidden',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain'
            }}>
              <div style={{ padding: '1.25rem 1.25rem 3.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', boxSizing: 'border-box' }}>
                <ErrorBoundary sectionName="Keamanan & Sesi Staf">
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<MFASettingsView
                    token={token}
                    apiBase="/api"
                    showToast={(type, message) => showToast(message, type as 'success' | 'error')}
                    onTokenUpdate={() => {
                      try {
                        markClientSessionActive();
                        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
                      } catch {}
                    }}
                  />
</React.Suspense>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletConnectedDevicesView
                    token={token}
                    showToast={showToast}
                    onLogoutCurrent={onLogout}
                    onLogout={onLogout}
                    onUnauthorized={onLogout}
                  />
</React.Suspense>
                </ErrorBoundary>
              </div>
            </div>
          )}

          {/* ACCESS DENIED PANEL FOR RESTRICTED DIRECT URL */}
          {!isViewPermitted(activeView, caps) && (
            <div style={{ flex: 1, minHeight: 0, padding: '2rem', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', height: '100%', boxSizing: 'border-box' }}>
              <AccessDeniedPanel
                moduleName={viewMetadata.title}
                roleSlug={currentUser?.platform_role}
                isDark={isDark}
                onBack={() => handleSwitchView(getDefaultViewForCapabilities(caps, currentUser?.platform_role))}
              />
            </div>
          )}
        </div>
      </main>



      {/* CREATE / EDIT CS TEMPLATE FORM MODAL (CENTERED DIALOG TABLET) */}
      
      {/* Confirm Reset Rekber Defaults Modal */}
      
      
    </div>
  );
};
