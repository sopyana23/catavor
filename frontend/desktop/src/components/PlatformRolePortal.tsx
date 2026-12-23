import { useFinancePage } from '../../../shared/finance/useFinancePage';
import { paymentChannel, formatGatewayResponse } from '../../../shared/finance/paymentChannel';
import { type GatewaySyncFeedback } from '../../../shared/finance/GatewayCheckoutExperience';
import { useFinanceSection } from '../../../shared/finance/financeControlsHelpers';
import { fetchDynamicCouponPlanOptions, normalizeCouponPlanCodes, type CouponPlanOption } from '../../../shared/finance/couponPlanScope';
import { buildPaymentSettingsPayload } from '../../../shared/finance/paymentSettingsHelper';







import { usePlatformBranding, resolveBrandingAssetSrc } from '../../../shared/branding/platformBranding';
import { resolveOrUploadDeferredImage, revokeAttachmentBlobUrls, revokePendingBlobUrl, revokeRemovedAttachmentBlobUrls, rollbackUploadedStorageObject, stageDeferredImageFile, type StagedImageSelection } from '../../../shared/upload/deferredImageUpload';
import { type AuditChainVerifyReport } from '../../../shared/audit/auditHelpers';
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { compactToastMessage } from '../../../shared/feedback/toastHelpers';
import { ShieldAlert, AlertTriangle, CheckCircle2, XCircle, CreditCard, Activity, TrendingUp, Users, RefreshCw, RotateCcw, ChevronRight, ArrowLeft, Megaphone, DollarSign, AlertCircle, HelpCircle, LogOut, Copy, Store, Sun, Moon, Zap, Bot, Send, ArrowUp, Database } from 'lucide-react';
import {
  type UserRBACInfo,
  hasPermission,
  isSuperAdmin,
  getRoleBadge,
  derivePortalCapabilities,
  isViewPermitted,
  getDefaultViewForCapabilities,
} from '../utils/rbac';
import { AccessDeniedPanel } from '../../../shared/rbac/AccessDeniedPanel';
import { scrollPageToTop, useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { PlatformAdminShell } from './PlatformAdminShell';
const AdminRBACManagement = React.lazy(() => import('./AdminRBACManagement').then(m => ({ default: m.AdminRBACManagement })));
const AdminStoresManagement = React.lazy(() => import('./AdminStoresManagement').then(m => ({ default: m.AdminStoresManagement })));
import type { DocumentPreviewData } from './DocumentPreviewModal';
const DocumentPreviewModal = React.lazy(() => import('./DocumentPreviewModal').then(m => ({ default: m.DocumentPreviewModal })));
import { DesktopCustomSelect, type SelectOption } from './DesktopCustomSelect';
const PlatformMarketIntelView = React.lazy(() => import('./PlatformMarketIntelView').then(m => ({ default: m.PlatformMarketIntelView })));
const PlatformPolicyManager = React.lazy(() => import('./PlatformPolicyManager').then(m => ({ default: m.PlatformPolicyManager })));
const MFASettingsView = React.lazy(() => import('./MFASettingsView').then(m => ({ default: m.MFASettingsView })));
const ConnectedDevicesView = React.lazy(() => import('./ConnectedDevicesView').then(m => ({ default: m.ConnectedDevicesView })));
const DesktopAutomationConsole = React.lazy(() => import('./AutomationCatalog').then(m => ({ default: m.DesktopAutomationConsole })));
const AdminTelegramConsole = React.lazy(() => import('../../../shared/telegram/AdminTelegramConsole').then(m => ({ default: m.AdminTelegramConsole })));
const PlatformReportsComplianceView = React.lazy(() => import('../views/PlatformReportsComplianceView').then(m => ({ default: m.PlatformReportsComplianceView })));
const PlatformSupportHelpdeskView = React.lazy(() => import('../views/PlatformSupportHelpdeskView').then(m => ({ default: m.PlatformSupportHelpdeskView })));
const PlatformFinanceConsoleView = React.lazy(() => import('../views/PlatformFinanceConsoleView').then(m => ({ default: m.PlatformFinanceConsoleView })));
const PlatformAuditTrailView = React.lazy(() => import('../views/PlatformAuditTrailView').then(m => ({ default: m.PlatformAuditTrailView })));
const PlatformMasterDataView = React.lazy(() => import('../views/PlatformMasterDataView').then(m => ({ default: m.PlatformMasterDataView })));
const PlatformOverlayModals = React.lazy(() => import('../views/PlatformOverlayModals').then(m => ({ default: m.PlatformOverlayModals })));
const AdminMonetizationConsole = React.lazy(() => import('../../../shared/monetization/AdminMonetizationConsole').then(m => ({ default: m.AdminMonetizationConsole })));
const AdminBroadcastConsole = React.lazy(() => import('../../../shared/broadcast/AdminBroadcastConsole').then(m => ({ default: m.AdminBroadcastConsole })));
const PlatformBrandingConsole = React.lazy(() => import('../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
import { broadcastAuthEvent } from '../utils/authSync';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { PlatformNotificationBell } from '../../../shared/finance/PlatformNotificationBell';
import { ErrorBoundary } from './ErrorBoundary';
import { FormattedText } from './FormattedText';
import { LazyRichTextarea as RichTextarea } from './LazyRichTextarea';
import { checkUrlSecurity, cleanDomainString } from '../utils/urlSecurity';

import { REKBER_FACTORY_DEFAULTS, CATEGORY_LABELS, PRIORITY_META, getStoreDisplayName, getMerchantDisplayName } from '../utils/platformPortalHelpers';
export { REKBER_FACTORY_DEFAULTS };
import { smartBack, useModalBackHandler } from '../utils/navigation';
import { apiClient } from '../utils/apiClient';
import { interpolateCannedTemplate, resolveTicketStoreTitle } from '../../../shared/support/supportHelpers';
import { formatTicketStatusLabel } from '../../../shared/admin/humanLabels';
import { resolveStoreDisplayWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';

interface MobilePlatformRolePortalProps {
  token: string;
  currentUser: UserRBACInfo | null;
  onBack?: () => void;
  onOpenRBAC?: () => void;
  onLogout?: () => void;
  onNavigateToTab?: (tab: any) => void;
  onClose?: () => void;
}

export interface ContextualMenuItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  isDestructive?: boolean;
  variant?: 'normal' | 'danger';
  badge?: string;
  onClick: () => void;
  visible?: boolean;
}

export interface ContextualHeaderConfig {
  showMenu: boolean;
  title?: string;
  subtitle?: string;
  primaryAction?: {
    icon: React.ReactNode;
    title: string;
    onClick: () => void;
  };
  items: ContextualMenuItem[];
  includeGlobalUtilities?: boolean;
}

type ActiveView = 
  | 'dashboard' 
  | 'rbac' 
  | 'stores' 
  | 'reports' 
  | 'support' 
  | 'finance' 
  | 'monetization' 
  | 'broadcast' 
  | 'automation'
  | 'telegram'
  | 'audit'
  | 'safe_domains'
  | 'master_data'
  | 'policies'
  | 'branding'
  | 'market_intel'
  | 'security';

export const PlatformRolePortal: React.FC<MobilePlatformRolePortalProps> = ({
  token,
  currentUser,
  onLogout
}) => {
  const platformBranding = usePlatformBranding({ syncHead: true });
  const onLogoutRef = useRef(onLogout);
  useLayoutEffect(() => {
    onLogoutRef.current = onLogout;
  });
  // Centralized authenticated fetch with automatic 401 session eviction (never logout on 403 RBAC deny)
  const fetch = useCallback(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const res = await window.fetch(input, init);
    if (res.status === 401) {
      if (onLogoutRef.current) {
        onLogoutRef.current();
      }
      throw new Error('UNAUTHORIZED');
    }
    return res;
  }, []);
  // Theme Mode: Strictly Light and Dark Mode only for Platform Admin
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('catavor_admin_theme_mode') as 'dark' | 'light') || 'dark';
  });

  const toggleTheme = () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    localStorage.setItem('catavor_admin_theme_mode', next);
  };

  const isDark = themeMode === 'dark';

  useLayoutEffect(() => {
    const attr = isDark ? 'admin-dark' : 'admin-light';
    document.documentElement.setAttribute('data-theme', attr);
    document.body.setAttribute('data-theme', attr);
  }, [isDark]);

  // Strict 2-Theme Design System Tokens
  const theme = {
    bg: isDark ? '#090d16' : '#f8fafc',
    surface: isDark ? '#0f172a' : '#ffffff',
    card: isDark ? '#1e293b' : '#ffffff',
    cardAlt: isDark ? '#141d2e' : '#f1f5f9',
    cardHover: isDark ? '#273549' : '#f8fafc',
    border: isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0',
    borderStrong: isDark ? 'rgba(255, 255, 255, 0.16)' : '#cbd5e1',
    textPrimary: isDark ? '#f8fafc' : '#0f172a',
    textSecondary: isDark ? '#cbd5e1' : '#475569',
    textMuted: isDark ? '#94a3b8' : '#475569',
    inputBg: isDark ? '#0f172a' : '#ffffff',
    inputBorder: isDark ? 'rgba(255, 255, 255, 0.14)' : '#cbd5e1',
    quoteBg: isDark ? 'rgba(0, 0, 0, 0.3)' : '#f1f5f9',
    modalBg: isDark ? '#0f172a' : '#ffffff',
    modalOverlay: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.45)',
    shadow: isDark ? '0 8px 25px rgba(0, 0, 0, 0.35)' : '0 4px 20px rgba(0, 0, 0, 0.06)',
    cardShadow: isDark ? '0 4px 15px rgba(0, 0, 0, 0.2)' : '0 2px 10px rgba(0, 0, 0, 0.04)',
    chipActiveBg: isDark ? '#38bdf8' : '#0369a1',
    chipActiveText: isDark ? '#000000' : '#ffffff',
    chipInactiveBg: isDark ? '#1e293b' : '#f1f5f9',
    chipInactiveText: isDark ? '#94a3b8' : '#475569'
  };

  const roleSlug = currentUser?.platform_role || (currentUser?.is_superadmin ? 'superadmin' : 'merchant');
  const roleBadge = getRoleBadge(roleSlug, isDark);

  // Granular Permission Checks (SSOT from shared rbac/model.ts)
  const caps = derivePortalCapabilities(currentUser);
  const {
    canAccessRBAC,
    canAccessCompliance,
    canSuspendStores,
    canAccessSupport,
    canManageSupportTemplates,
    canAccessFinance,
    canReadOrders,
    canReadRevenue,
    canAccessMonetization,
    canAccessBroadcast,
    canAccessAutomation,
    canAccessTelegram,
    canManageTelegram,
    canAccessAudit,
    canManageSystemSettings,
    canAccessMasterData,
    canAccessSettingsRead,
    canAccessMarketIntel,
    canReplySupport,
    canManageOrders: canManageFinance,
    canManagePaymentSettings,
    canManageCoupons,
  } = caps;
  const canManageReports = caps.isSuperAdmin || hasPermission(currentUser, 'compliance:reports:manage');
  // Helper to synchronize URL query parameters cleanly and safely for Mobile Admin
  const updatePlatformUrl = (
    view: string, 
    ticketRef?: string | number | null, 
    subtabRef?: string | null,
    broadcastIdRef?: string | number | null,
    reportIdRef?: string | number | null
  ) => {
    try {
      const url = new URL(window.location.href);
      if (view) {
        url.searchParams.set('tab', view);
      } else {
        url.searchParams.delete('tab');
      }

      if (ticketRef) {
        const sanitized = String(ticketRef).replace(/[^a-zA-Z0-9_#-]/g, '').trim();
        url.searchParams.set('ticket', sanitized);
      } else {
        url.searchParams.delete('ticket');
        url.searchParams.delete('ticket_id');
      }

      if (subtabRef) {
        url.searchParams.set('subtab', subtabRef);
      } else {
        url.searchParams.delete('subtab');
      }

      if (view !== 'finance') {
        url.searchParams.delete('sub');
      }

      if (broadcastIdRef) {
        const sanitizedBcast = String(broadcastIdRef).replace(/[^a-zA-Z0-9_#-]/g, '').trim();
        url.searchParams.set('broadcast_id', sanitizedBcast);
      } else {
        url.searchParams.delete('broadcast_id');
        url.searchParams.delete('broadcast');
      }

      if (reportIdRef) {
        const sanitizedReport = String(reportIdRef).replace(/[^a-zA-Z0-9_#-]/g, '').trim();
        url.searchParams.set('report_id', sanitizedReport);
      } else {
        url.searchParams.delete('report_id');
        url.searchParams.delete('report');
      }

      const newRelativePathQuery = url.pathname + url.search + url.hash;
      const currentRelativePathQuery = window.location.pathname + window.location.search + window.location.hash;
      if (newRelativePathQuery !== currentRelativePathQuery) {
        window.history.pushState(
          { view, ticket: ticketRef || null, subtab: subtabRef || null, broadcast_id: broadcastIdRef || null, report_id: reportIdRef || null }, 
          '', 
          newRelativePathQuery
        );
      }
    } catch (e) {
      console.error('Failed to sync mobile URL:', e);
    }
  };

  const getDefaultView = (): ActiveView => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = (urlParams.get('tab') || urlParams.get('view') || urlParams.get('division') || '').toLowerCase();
      const ticketParam = urlParams.get('ticket') || urlParams.get('ticket_id');
      const broadcastId = urlParams.get('broadcast_id') || urlParams.get('broadcast') || urlParams.get('notif_id');

      if (ticketParam) return 'support';
      if (broadcastId) return 'broadcast';

      if (['dashboard', 'overview', 'home'].includes(tabParam)) return 'dashboard';
      if (['rbac', 'staff', 'roles', 'users'].includes(tabParam)) return 'rbac';
      if (['stores', 'merchants', 'toko'].includes(tabParam)) return 'stores';
      if (['reports', 'compliance', 'laporan'].includes(tabParam)) return 'reports';
      if (['support', 'help', 'bantuan', 'helpdesk', 'tickets', 'chat'].includes(tabParam)) return 'support';
      if (['finance', 'keuangan', 'billing', 'orders'].includes(tabParam)) return 'finance';
      if (['monetization', 'iklan', 'ads', 'google'].includes(tabParam)) return 'monetization';
      if (['broadcast', 'siaran', 'notifikasi'].includes(tabParam)) return 'broadcast';
      if (['automation', 'bot', 'bots', 'otomatisasi', 'cron', 'engine', 'workers'].includes(tabParam)) return 'automation';
      if (['telegram', 'telegram_bots', 'telegram-bot', 'tg'].includes(tabParam)) return 'telegram';
      if (['market_intel', 'market-intel', 'intel', 'intelligence', 'riset', 'riset-pasar', 'b2b'].includes(tabParam)) return 'market_intel';
      if (['policies', 'policy', 'kebijakan', 'legal', 'settings', 'setting', 'terms', 'aturan'].includes(tabParam)) return 'policies';
      if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(tabParam)) return 'branding';
      if (['master_data', 'master-data', 'domains', 'safe_domains', 'whitelist', 'domain', 'master', 'masters', 'templates', 'canned', 'faq', 'faqs', 'company', 'perusahaan', 'contact', 'kontak'].includes(tabParam)) return 'master_data';
      if (['audit', 'logs', 'activity', 'jejak'].includes(tabParam)) return 'audit';
      if (['security', 'sessions', 'devices', 'account', 'keamanan', 'perangkat'].includes(tabParam)) return 'security';
    } catch {
      // fallback
    }

    return getDefaultViewForCapabilities(caps, roleSlug) as ActiveView;
  };

  const [activeView, setActiveView] = useState<ActiveView>(getDefaultView());

  const performSwitchView = (view: ActiveView, subView?: string) => {
    const targetView = (view === 'safe_domains') ? 'master_data' : view;
    setActiveView(targetView);
    setSelectedTicket(null);

    // Reset broadcast subview indicator on sidebar navigation
    if (targetView === 'broadcast') {
      setBroadcastSubViewState((subView === 'create' || subView === 'detail') ? subView : 'list');
    } else {
      setBroadcastSubViewState('list');
    }

    if (targetView === 'master_data') {
      const sub = (subView === 'templates' || subView === 'domains' || subView === 'rekber') 
        ? subView 
        : (view === 'safe_domains' ? 'domains' : (subView === 'menu' ? 'menu' : (subView ? (subView as any) : 'menu')));
      setMasterSubView(sub);
      updatePlatformUrl(targetView, null, sub === 'menu' ? null : sub);
      if (sub === 'templates') {
        fetchCannedTemplates(true);
      }
    } else {
      updatePlatformUrl(targetView, null, subView || null);
    }
    scrollPageToTop();
  };

  const handleSwitchView = (view: ActiveView, subView?: string) => {
    const targetView = (view === 'safe_domains') ? 'master_data' : view;
    if (activeView === 'broadcast' && broadcastSubViewState !== 'list' && targetView !== 'broadcast' && typeof window !== 'undefined') {
      const guard = (window as unknown as { __catavor_broadcast_dirty_guard?: (cb?: () => void) => boolean }).__catavor_broadcast_dirty_guard;
      if (guard && guard(() => performSwitchView(view, subView))) {
        return;
      }
    }
    performSwitchView(view, subView);
  };

  const handleCloseTicketChat = () => {
    setSelectedTicket(null);
    updatePlatformUrl(activeView || 'support', null);
  };
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [, setIsScrolled] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);

  // Support Division & Master Data Sub-Navigation State
  const [masterSubView, setMasterSubView] = useState<'menu' | 'company' | 'branding' | 'faq' | 'domains' | 'templates' | 'rekber' | 'policies'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const sub = (params.get('subtab') || params.get('subview') || params.get('sub') || '').toLowerCase();
      const tab = (params.get('tab') || params.get('view') || '').toLowerCase();
      if (['company', 'perusahaan', 'contact', 'kontak', 'support_contact', 'identitas_pt', 'profil'].includes(sub) || ['company', 'perusahaan', 'contact', 'kontak'].includes(tab)) return 'company';
      if (['faq', 'faqs', 'pertanyaan', 'tanya_jawab'].includes(sub) || ['faq', 'faqs'].includes(tab)) return 'faq';
      if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(sub) || ['branding', 'logo', 'logos'].includes(tab)) return 'branding';
      if (['policies', 'policy', 'kebijakan', 'legal'].includes(sub) || ['policies', 'policy', 'kebijakan', 'legal'].includes(tab)) return 'policies';
      if (['rekber', 'rekbersyariah', 'escrow'].includes(sub) || ['rekber', 'rekbersyariah'].includes(tab)) return 'rekber';
      if (['templates', 'template', 'canned', 'canned_responses'].includes(sub) || ['templates', 'canned'].includes(tab)) return 'templates';
      if (['domains', 'safe_domains', 'whitelist', 'domain'].includes(sub) || ['domains', 'safe_domains', 'whitelist'].includes(tab)) return 'domains';
    } catch {}
    return 'menu';
  });
  const [cannedTemplates, setCannedTemplates] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  // Guarantee platform admin tabs/sub-views always open at top (0, 0)
  useScrollToTopOnNavigation([activeView, masterSubView], { skipInitial: false });
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showFooterStatusMenu, setShowFooterStatusMenu] = useState(false);

  const getTicketStatusMeta = (status: string) => {
    switch (status) {
      case 'open':
        return {
          id: 'open',
          label: 'Open (Baru)',
          shortLabel: 'Baru',
          color: isDark ? '#22d3ee' : '#155e75',
          bg: isDark ? 'rgba(6, 182, 212, 0.16)' : 'rgba(6, 182, 212, 0.1)',
          border: isDark ? 'rgba(6, 182, 212, 0.35)' : 'rgba(6, 182, 212, 0.25)',
          desc: 'Tiket baru, menunggu respons pertama CS'
        };
      case 'waiting_agent':
        return {
          id: 'waiting_agent',
          label: 'Butuh Respon CS',
          shortLabel: 'Respon CS',
          color: isDark ? '#38bdf8' : '#0369a1',
          bg: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
          border: isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)',
          desc: 'Merchant telah membalas, menunggu respons tim CS'
        };
      case 'in_progress':
        return {
          id: 'in_progress',
          label: 'Proses (In Progress)',
          shortLabel: 'Proses',
          color: isDark ? '#fbbf24' : '#92400e',
          bg: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.1)',
          border: isDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(245, 158, 11, 0.25)',
          desc: 'Sedang diinvestigasi / dikerjakan oleh tim CS'
        };
      case 'waiting_user':
        return {
          id: 'waiting_user',
          label: 'Tunggu User (Pending)',
          shortLabel: 'Tunggu User',
          color: isDark ? '#c084fc' : '#9333ea',
          bg: isDark ? 'rgba(168, 85, 247, 0.16)' : 'rgba(168, 85, 247, 0.1)',
          border: isDark ? 'rgba(168, 85, 247, 0.35)' : 'rgba(168, 85, 247, 0.25)',
          desc: 'CS telah menjawab, menunggu tanggapan merchant'
        };
      case 'resolved':
        return {
          id: 'resolved',
          label: 'Selesai (Resolved)',
          shortLabel: 'Selesai',
          color: isDark ? '#34d399' : '#047857',
          bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)',
          border: isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)',
          desc: 'Kendala tuntas diselesaikan oleh CS'
        };
      case 'closed':
        return {
          id: 'closed',
          label: 'Tutup (Closed)',
          shortLabel: 'Tutup',
          color: '#94a3b8',
          bg: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.1)',
          border: isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.25)',
          desc: 'Tiket ditutup permanen (arsip)'
        };
      default: {
        const cleanStr = (status || 'Open').replace(/_/g, ' ');
        const capStr = cleanStr.charAt(0).toUpperCase() + cleanStr.slice(1);
        return {
          id: status || 'open',
          label: capStr,
          shortLabel: capStr,
          color: '#38bdf8',
          bg: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(56, 189, 248, 0.1)',
          border: isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.25)',
          desc: 'Status tiket bantuan'
        };
      }
    }
  };

  const handleNavigateToTemplatesMaster = () => {
    setShowTemplateModal(false);
    setTemplateSheetDragY(0);
    setSelectedTicket(null); // CRITICAL: Exits ticket conversation detail view so user immediately lands on Master Template page!
    setActiveView('master_data');
    setMasterSubView('templates');
    updatePlatformUrl('master_data', null, 'templates');
    fetchCannedTemplates(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState('all');
  const [templateCategoryCounts, setTemplateCategoryCounts] = useState<{ category: string; count: number }[]>([]);
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [debouncedTemplateSearch, setDebouncedTemplateSearch] = useState('');
  const [templatePage, setTemplatePage] = useState(1);
  const [templateLimit] = useState(10);
  const [templatePagination, setTemplatePagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1
  });

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedTemplateSearch(templateSearchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [templateSearchQuery]);

  const [prevTemplatePageResetKey, setPrevTemplatePageResetKey] = useState({
    debouncedTemplateSearch,
    templateCategoryFilter
  });
  if (
    prevTemplatePageResetKey.debouncedTemplateSearch !== debouncedTemplateSearch ||
    prevTemplatePageResetKey.templateCategoryFilter !== templateCategoryFilter
  ) {
    setPrevTemplatePageResetKey({ debouncedTemplateSearch, templateCategoryFilter });
    setTemplatePage(1);
  }

  // Master Template CRUD Modal State
  const [showTemplateFormModal, setShowTemplateFormModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null);
  const [templateForm, setTemplateForm] = useState({
    title: '',
    shortcut: '',
    category: 'general',
    content: '',
    is_active: true,
    sort_order: 0
  });
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Swipe & Drag Bottom Sheet State for Quick Template Modal
  const [templateSheetDragY, setTemplateSheetDragY] = useState(0);
  const [isTemplateSheetDragging, setIsTemplateSheetDragging] = useState(false);
  const templateDragStartY = useRef(0);

  const handleTemplateSheetDragStart = (clientY: number) => {
    templateDragStartY.current = clientY;
    setIsTemplateSheetDragging(true);
  };

  const handleTemplateSheetDragMove = (clientY: number) => {
    if (!isTemplateSheetDragging) return;
    const delta = clientY - templateDragStartY.current;
    if (delta > 0) {
      setTemplateSheetDragY(delta);
    } else {
      setTemplateSheetDragY(delta * 0.18);
    }
  };

  const handleTemplateSheetDragEnd = () => {
    if (!isTemplateSheetDragging) return;
    setIsTemplateSheetDragging(false);
    if (templateSheetDragY > 75) {
      setShowTemplateModal(false);
    }
    setTemplateSheetDragY(0);
  };

  const [prevShowTemplateModal, setPrevShowTemplateModal] = useState(showTemplateModal);
  if (prevShowTemplateModal !== showTemplateModal) {
    setPrevShowTemplateModal(showTemplateModal);
    if (!showTemplateModal) {
      setTemplateSheetDragY(0);
      setIsTemplateSheetDragging(false);
    }
  }

  useModalBackHandler({
    isOpen: showTemplateModal,
    onClose: () => setShowTemplateModal(false),
    modalId: 'desktop-portal-template-picker-modal'
  });

  useModalBackHandler({
    isOpen: showFooterStatusMenu,
    onClose: () => setShowFooterStatusMenu(false),
    modalId: 'desktop-portal-status-menu-modal'
  });

  // Swipe & Drag Bottom Sheet State for Ticket Status Modal
  const [, setStatusSheetDragY] = useState(0);
  const [prevShowFooterStatusMenu, setPrevShowFooterStatusMenu] = useState(showFooterStatusMenu);
  if (prevShowFooterStatusMenu !== showFooterStatusMenu) {
    setPrevShowFooterStatusMenu(showFooterStatusMenu);
    if (!showFooterStatusMenu) {
      setStatusSheetDragY(0);
    }
  }

  // Floating Scroll to Top button state & listener
  const [showScrollTop, setShowScrollTop] = useState(false);
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 200);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fetchCannedTemplates = async (
    targetPageOrIncludeInactive: number | boolean = templatePage,
    targetSearch = debouncedTemplateSearch,
    targetCategory = templateCategoryFilter,
    targetLimit = templateLimit,
    includeInactive = true,
    fetchAll = false
  ) => {
    let pageNum = templatePage;
    let inact = includeInactive;
    if (typeof targetPageOrIncludeInactive === 'boolean') {
      inact = targetPageOrIncludeInactive;
    } else if (typeof targetPageOrIncludeInactive === 'number') {
      pageNum = targetPageOrIncludeInactive;
    }

    setLoadingTemplates(true);
    try {
      const params = new URLSearchParams();
      if (fetchAll) {
        params.set('all', 'true');
      } else {
        params.set('page', String(pageNum));
        params.set('limit', String(targetLimit));
      }
      if (inact) params.set('include_inactive', 'true');
      if (targetCategory && targetCategory !== 'all') params.set('category', targetCategory);
      if (targetSearch && targetSearch.trim()) params.set('search', targetSearch.trim());

      const url = `/api/admin/support/templates?${params.toString()}`;
      const res = await fetch(url, {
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
  };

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
  const desktopTemplateCategoryOptions = useMemo<SelectOption[]>(() => {
    const totalCount = Number(templatePagination.total ?? cannedTemplates.length);
    const options: SelectOption[] = [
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
  if (templateCategoryFilter !== 'all' && desktopTemplateCategoryOptions.length > 1) {
    const exists = desktopTemplateCategoryOptions.some(opt => opt.value === templateCategoryFilter);
    if (!exists) {
      setTemplateCategoryFilter('all');
    }
  }

  const fetchCannedTemplatesRef = useRef(fetchCannedTemplates);
  useLayoutEffect(() => {
    fetchCannedTemplatesRef.current = fetchCannedTemplates;
  });

  useEffect(() => {
    void token;
    if (activeView === 'master_data' && masterSubView === 'templates') {
      fetchCannedTemplatesRef.current(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true, false);
    }
  }, [activeView, masterSubView, templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, token]);

  const handleOpenCreateTemplate = () => {
    setEditingTemplate(null);
    setTemplateForm({
      title: '',
      shortcut: '',
      category: 'general',
      content: '',
      is_active: true,
      sort_order: (cannedTemplates.length + 1)
    });
    setShowTemplateFormModal(true);
  };

  const handleOpenEditTemplate = (tmpl: any) => {
    setEditingTemplate(tmpl);
    setTemplateForm({
      title: tmpl.title || '',
      shortcut: tmpl.shortcut || '',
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

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(templateForm)
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showToast(isEdit ? 'Template berhasil diperbarui!' : 'Template baru berhasil ditambahkan!', 'success');
        setShowTemplateFormModal(false);
        fetchCannedTemplates(true);
      } else {
        showToast(data.message || 'Gagal menyimpan template', 'error');
      }
    } catch (e: any) {
      showToast(e.message || 'Terjadi kesalahan saat menyimpan template', 'error');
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
          const res = await fetch(`/api/admin/support/templates/${tmplId}`, {
            method: 'DELETE',
            credentials: 'include'
          });
          const data = await res.json();
          if (res.ok && data.success) {
            showToast('Template berhasil dihapus!', 'success');
            fetchCannedTemplates(true);
          } else {
            showToast(data.message || 'Gagal menghapus template', 'error');
          }
        } catch (e: any) {
          showToast(e.message || 'Gagal menghubungi server', 'error');
        }
      }
    });
  };

  const handleToggleTemplateActive = async (tmpl: any) => {
    try {
      const nextActive = !tmpl.is_active;
      const res = await fetch(`/api/admin/support/templates/${tmpl.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ is_active: nextActive })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Template "${tmpl.title}" ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}!`, 'info');
        fetchCannedTemplates(true);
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
          const res = await fetch('/api/admin/support/templates/reset-defaults', {
            method: 'POST',
            credentials: 'include'
          });
          const data = await res.json();
          if (res.ok && data.success) {
            showToast('Template bawaan berhasil dipulihkan!', 'success');
            fetchCannedTemplates(true);
          } else {
            showToast(data.message || 'Gagal memulihkan template', 'error');
          }
        } catch (e: any) {
          showToast(e.message || 'Gagal menghubungi server', 'error');
        }
      }
    });
  };

  const handleApplyTemplate = (tmpl: any) => {
    if (!tmpl) return;
    const content = interpolateCannedTemplate(tmpl.content || '', {
      merchantName: getMerchantDisplayName(selectedTicket),
      storeTitle: resolveTicketStoreTitle(selectedTicket),
      ticketNumber: selectedTicket?.ticket_number || `#TCK-${selectedTicket?.id}`,
      agentName: currentUser?.name || 'Staf CS',
    });

    setReplyText(content);
    setShowTemplateModal(false);
    showToast(`Template "${tmpl.title}" disisipkan!`, 'success');
  };

  // Swipe & Drag Bottom Sheet State for Options Menu
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const dragStartY = useRef(0);
  const currentDragY = useRef(0);

  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    dragStartY.current = clientY;
    currentDragY.current = 0;
    setIsDraggingSheet(true);
  };

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDraggingSheet) return;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const deltaY = clientY - dragStartY.current;
    if (deltaY > 0) {
      currentDragY.current = deltaY;
      setSheetDragY(deltaY);
    } else {
      // Gentle resistance when pulling up
      const resisted = deltaY * 0.2;
      currentDragY.current = resisted;
      setSheetDragY(resisted);
    }
  };

  const handleTouchEnd = () => {
    if (!isDraggingSheet) return;
    setIsDraggingSheet(false);
    if (currentDragY.current > 70) {
      setShowOptionsMenu(false);
    }
    setSheetDragY(0);
  };

  const [prevShowOptionsMenu, setPrevShowOptionsMenu] = useState(showOptionsMenu);
  if (prevShowOptionsMenu !== showOptionsMenu) {
    setPrevShowOptionsMenu(showOptionsMenu);
    if (!showOptionsMenu) {
      setSheetDragY(0);
      setIsDraggingSheet(false);
    }
  }

  // Scroll listener with hysteresis and requestAnimationFrame to prevent header jitter/vibration
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const offset = window.pageYOffset || window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
          setIsScrolled((prev) => {
            // Hysteresis deadband:
            // Activate scrolled mode when scroll is beyond 25px
            // Deactivate ONLY when scroll returns back near the very top (< 8px)
            if (!prev && offset > 25) {
              return true;
            }
            if (prev && offset < 8) {
              return false;
            }
            return prev;
          });
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // States: Division Data
  const [reports, setReports] = useState<any[]>([]);
  const [reportsFilter, setReportsFilter] = useState<'all' | 'pending' | 'investigating' | 're_review' | 'action_taken' | 'banned' | 'resolved' | 'dismissed'>('all');
  const [reportsTargetFilter, setReportsTargetFilter] = useState<'all' | 'item' | 'catalog'>('all');
  const [reportsSearchQuery, setReportsSearchQuery] = useState<string>('');
  const [debouncedReportsSearch, setDebouncedReportsSearch] = useState<string>('');
  const [moderationModalReport, setModerationModalReport] = useState<any | null>(null);
  const [moderationStatus, setModerationStatus] = useState<string>('investigating');
  const [moderationAction, setModerationAction] = useState<string>('none');
  const [moderationNotes, setModerationNotes] = useState<string>('');
  const [moderationOfficialReason, setModerationOfficialReason] = useState<string>('');
  const [moderationSuspendDays, setModerationSuspendDays] = useState<number>(7);
  const [reportsLoading, setReportsLoading] = useState<boolean>(true);
  const [isSubmittingModeration, setIsSubmittingModeration] = useState<boolean>(false);
  const isSubmittingModerationRef = useRef<boolean>(false);
  const [showModerationConfirmModal, setShowModerationConfirmModal] = useState<boolean>(false);
  const [bannedConfirmModalReport, setBannedConfirmModalReport] = useState<any | null>(null);
  const [, setBannedConfirmInput] = useState<string>('');
  const [bannedConfirmAcknowledged, setBannedConfirmAcknowledged] = useState<boolean>(false);

  const handleDismissBannedConfirmModal = () => {
    setShowModerationConfirmModal(false);
    setBannedConfirmModalReport(null);
    setBannedConfirmInput('');
    setBannedConfirmAcknowledged(false);
  };

  useModalBackHandler({
    isOpen: showModerationConfirmModal,
    onClose: handleDismissBannedConfirmModal,
    modalId: 'desktop-banned-confirm-modal',
  });
  const [reportsPagination, setReportsPagination] = useState<{ page: number; limit: number; total: number; total_pages: number }>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [reportsJumpPage, setReportsJumpPage] = useState<string>('');
  const [reportMetrics, setReportMetrics] = useState<any | null>(null);
  const [reportActiveEvidence, setReportActiveEvidence] = useState<any[]>([]);
  const [reportPriorHistory, setReportPriorHistory] = useState<any[]>([]);
  const [, setIsLoadingReportDetail] = useState<boolean>(false);
  const [dormancyMetrics, setDormancyMetrics] = useState<any | null>(null);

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
        return 'Item Digital';
      case 'service':
        return 'Jasa & Layanan';
      case 'food':
        return 'Kuliner / F&B';
      case 'property':
        return 'Properti';
      case 'automotive':
        return 'Otomotif';
      default:
        return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Barang Fisik';
    }
  };

  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketsFilter, setTicketsFilter] = useState<'all' | 'unread' | 'action_required' | 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed'>('all');
  const [ticketSearchQuery, setTicketSearchQuery] = useState('');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<string>('all');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<string>('all');
  const [ticketSlaFilter, setTicketSlaFilter] = useState<string>('all');
  const [ticketAssignedFilter, setTicketAssignedFilter] = useState<'all' | 'me' | 'unassigned'>('all');
  const [assigningTicketId, setAssigningTicketId] = useState<number | null>(null);
  const [resolvedTimeRangeFilter, setResolvedTimeRangeFilter] = useState<'30d' | '90d' | 'all'>('30d');

  // Pengurutan alami tiket layaknya aplikasi media sosial / chat:
  // Seluruh tiket diurutkan berdasarkan tanggal/waktu pesan terakhir (terbaru di posisi paling atas)
  const sortedTickets = useMemo(() => {
    return [...tickets].sort((a, b) => {
      const getLatestTime = (t: any): number => {
        if (Array.isArray(t.messages) && t.messages.length > 0) {
          const last = t.messages[t.messages.length - 1];
          const mt = new Date(last.raw_created_at || last.created_at || last.timestamp || 0).getTime();
          if (!isNaN(mt) && mt > 1000000000) return mt;
        }
        if (t.raw_last_message_at || t.last_message_at) {
          const lma = new Date(t.raw_last_message_at || t.last_message_at).getTime();
          if (!isNaN(lma) && lma > 1000000000) return lma;
        }
        if (t.raw_updated_at || t.updated_at) {
          const ua = new Date(t.raw_updated_at || t.updated_at).getTime();
          if (!isNaN(ua) && ua > 1000000000) return ua;
        }
        const ca = new Date(t.created_at || 0).getTime();
        return isNaN(ca) ? 0 : ca;
      };
      return getLatestTime(b) - getLatestTime(a);
    });
  }, [tickets]);
  
  // Server-Side Tickets Pagination & Metrics State
  const [ticketsMetrics, setTicketsMetrics] = useState<{
    total: number;
    action_required: number;
    in_progress: number;
    waiting_user: number;
    urgent: number;
    resolved: number;
    sla_breached?: number;
    csat_rated_count?: number;
    csat_avg?: number;
    csat_score_percent?: number;
  }>({
    total: 0,
    action_required: 0,
    in_progress: 0,
    waiting_user: 0,
    urgent: 0,
    resolved: 0,
    sla_breached: 0,
    csat_rated_count: 0,
    csat_avg: 5.0,
    csat_score_percent: 100
  });
  const [ticketsPagination, setTicketsPagination] = useState<{
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
    has_more: boolean;
  }>({
    page: 1,
    limit: 20,
    total_items: 0,
    total_pages: 1,
    has_more: false
  });
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [, setTicketsLoadingMore] = useState(false);
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState('');
  const [ticketsJumpPage, setTicketsJumpPage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Bottom Sheet Filter Modal States for Mobile Helpdesk
  const [activeFilterModal, setActiveFilterModal] = useState<'category' | 'priority' | null>(null);
  const [filterSearchQuery, setFilterSearchQuery] = useState('');
  const [filterSheetDragY, setFilterSheetDragY] = useState<number>(0);
  const [isFilterSheetDragging, setIsFilterSheetDragging] = useState<boolean>(false);
  const filterTouchStartY = useRef<number>(0);

  const handleFilterSheetDragStart = (clientY: number) => {
    filterTouchStartY.current = clientY;
    setIsFilterSheetDragging(true);
  };

  const handleFilterSheetDragMove = (clientY: number) => {
    if (!isFilterSheetDragging) return;
    const delta = clientY - filterTouchStartY.current;
    if (delta > 0) {
      setFilterSheetDragY(delta);
    } else {
      setFilterSheetDragY(delta * 0.15);
    }
  };

  const handleFilterSheetDragEnd = () => {
    if (!isFilterSheetDragging) return;
    setIsFilterSheetDragging(false);
    if (filterSheetDragY > 75) {
      setActiveFilterModal(null);
    }
    setFilterSheetDragY(0);
  };

  // Available unique categories & priorities from tickets: strictly count > 0
  const availableCategories = useMemo(() => {
    const map: Record<string, number> = {};
    tickets.forEach(t => {
      const cat = t.category || 'general';
      map[cat] = (map[cat] || 0) + 1;
    });
    return Object.entries(map)
      .filter(([, count]) => count > 0)
      .map(([cat, count]) => ({
        id: cat,
        label: CATEGORY_LABELS[cat] || cat,
        count
      }));
  }, [tickets]);

  const availablePriorities = useMemo(() => {
    const map: Record<string, number> = {};
    tickets.forEach(t => {
      const p = (t.priority || 'medium').toLowerCase();
      map[p] = (map[p] || 0) + 1;
    });
    const allPrios = ['urgent', 'high', 'medium', 'low'];
    return allPrios
      .filter(p => (map[p] || 0) > 0)
      .map(p => ({
        id: p,
        label: PRIORITY_META[p]?.label || p,
        color: PRIORITY_META[p]?.color || '#94a3b8',
        count: map[p] || 0
      }));
  }, [tickets]);

  // Dynamic Category & Priority Options for Support Tickets: strictly count > 0
  const desktopTicketCategoryOptions = useMemo(() => {
    const total = ticketsMetrics.total ?? tickets.length;
    const raw = [
      { value: 'all', label: 'Semua Kategori', count: total },
      ...availableCategories.map(c => ({
        value: c.id,
        label: c.label,
        count: c.count
      }))
    ];
    return raw.filter(opt => opt.value === 'all' || (opt.count && opt.count > 0));
  }, [availableCategories, ticketsMetrics.total, tickets.length]);

  const desktopTicketPriorityOptions = useMemo(() => {
    const total = ticketsMetrics.total ?? tickets.length;
    const raw = [
      { value: 'all', label: 'Semua Prioritas', count: total },
      ...availablePriorities.map(p => ({
        value: p.id,
        label: p.label,
        count: p.count
      }))
    ];
    return raw.filter(opt => opt.value === 'all' || (opt.count && opt.count > 0));
  }, [availablePriorities, ticketsMetrics.total, tickets.length]);

  // Safety auto-reset for ticket category & priority filters
  if (ticketCategoryFilter !== 'all' && desktopTicketCategoryOptions.length > 1) {
    if (!desktopTicketCategoryOptions.some(c => c.value === ticketCategoryFilter)) {
      setTicketCategoryFilter('all');
    }
  }

  if (ticketPriorityFilter !== 'all' && desktopTicketPriorityOptions.length > 1) {
    if (!desktopTicketPriorityOptions.some(p => p.value === ticketPriorityFilter)) {
      setTicketPriorityFilter('all');
    }
  }

  // Global target counts for compliance reports (prefer server metrics over current page slice)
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

  // Dynamic Status Options for Reports: strictly count > 0
  const reportStatusOptions = useMemo<SelectOption[]>(() => {
    const list = [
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

  // Target Options for Reports: always keep all target options selectable regardless of active filter
  const reportTargetOptions = useMemo<SelectOption[]>(() => {
    return [
      { value: 'all', label: 'Semua Target', count: reportTargetCounts.total },
      { value: 'item', label: 'Hanya Item', count: reportTargetCounts.item > 0 ? reportTargetCounts.item : undefined },
      { value: 'catalog', label: 'Katalog Merchant', count: reportTargetCounts.catalog > 0 ? reportTargetCounts.catalog : undefined }
    ];
  }, [reportTargetCounts]);

  // Safety auto-resets for compliance reports
  if (reportsFilter !== 'all' && reportStatusOptions.length > 1) {
    if (!reportStatusOptions.some(opt => opt.value === reportsFilter)) {
      setReportsFilter('all');
    }
  }

  if (reportsTargetFilter !== 'all' && reportTargetOptions.length > 1) {
    if (!reportTargetOptions.some(opt => opt.value === reportsTargetFilter)) {
      setReportsTargetFilter('all');
    }
  }

  const fetchReportsListRef = useRef<(page?: number, status?: typeof reportsFilter, target?: typeof reportsTargetFilter, search?: string, limit?: number) => Promise<void> | void>(() => {});
  const handleOpenTicketChatRef = useRef<(ticket: any, pushToHistory?: boolean) => Promise<void> | void>(() => {});
  const handleOpenModerationPageRef = useRef<(report: any, pushToHistory?: boolean) => Promise<void> | void>(() => {});

  // Trigger Compliance Reports fetch only when Compliance tab is active
  useEffect(() => {
    if (!token || !canAccessCompliance || activeView !== 'reports') return;
    const timer = setTimeout(() => {
      fetchReportsListRef.current(1, reportsFilter, reportsTargetFilter, reportsSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [activeView, reportsFilter, reportsTargetFilter, reportsSearchQuery, token, canAccessCompliance]);

  const canManagePlans = canManagePaymentSettings || canManageSystemSettings;
  const [financeSubTab, setFinanceSubTab] = useFinanceSection(activeView === 'finance', canManagePaymentSettings, canManageCoupons, canReadOrders, canManagePlans);
  const orderPage = useFinancePage('orders', activeView === 'finance' && financeSubTab === 'orders' && canReadOrders, token);
  const couponPage = useFinancePage('coupons', activeView === 'finance' && financeSubTab === 'coupons' && canManageCoupons, token);
  const { data: orders, input: ordersSearchQuery, setKeyword: setOrdersSearchQuery } = orderPage;
  const { data: coupons, loading: loadingCoupons, input: couponSearchQuery, setKeyword: setCouponSearchQuery, refresh: fetchCoupons } = couponPage;
  const orderPageProvidesTotals = activeView === 'finance' && financeSubTab === 'orders' && !orderPage.keyword;
  const [financeSummary, setFinanceSummary] = useState(() => {
    if (orderPageProvidesTotals && orderPage.ready) {
      const { total = 0, pending = 0 } = orderPage.summary;
      return { total, pending };
    }
    return { total: 0, pending: 0 };
  });
  const [prevOrderSummarySync, setPrevOrderSummarySync] = useState({
    providesTotals: orderPageProvidesTotals,
    ready: orderPage.ready,
    summary: orderPage.summary
  });
  if (
    prevOrderSummarySync.providesTotals !== orderPageProvidesTotals ||
    prevOrderSummarySync.ready !== orderPage.ready ||
    prevOrderSummarySync.summary !== orderPage.summary
  ) {
    setPrevOrderSummarySync({
      providesTotals: orderPageProvidesTotals,
      ready: orderPage.ready,
      summary: orderPage.summary
    });
    if (orderPageProvidesTotals && orderPage.ready) {
      const { total = 0, pending = 0 } = orderPage.summary;
      setFinanceSummary({ total, pending });
    }
  }
  const [showCouponModal, setShowCouponModal] = useState<boolean>(false);
  useModalBackHandler({ isOpen: showCouponModal, onClose: () => setShowCouponModal(false), modalId: 'desktop-finance-coupon' });
  const [showResetRekberConfirmModal, setShowResetRekberConfirmModal] = useState<boolean>(false);
  useModalBackHandler({ isOpen: showResetRekberConfirmModal, onClose: () => setShowResetRekberConfirmModal(false), modalId: 'desktop-reset-rekber-confirm' });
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
    modalId: 'desktop-portal-action-confirm'
  });
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null);
  const [couponForm, setCouponForm] = useState({
    code: '',
    label: '',
    type: 'discount' as 'free' | 'discount',
    discount: 50000,
    applicable_plans: [] as string[],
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
    if (!token) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void refreshCouponPlanOptions();
    });
    return () => {
      cancelled = true;
    };
  }, [token, refreshCouponPlanOptions]);
  const [savingCoupon, setSavingCoupon] = useState<boolean>(false);
  const [deletingCouponCode, setDeletingCouponCode] = useState<string | null>(null);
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

  const [, setBroadcastActiveCount] = useState<number>(0);
  const [broadcastSubViewState, setBroadcastSubViewState] = useState<string>('list');
  const [broadcastRefreshRev, setBroadcastRefreshRev] = useState<number>(0);

  const [automationRevision, setAutomationRevision] = useState(0);
  const [telegramRevision, setTelegramRevision] = useState(0);

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditLimit, setAuditLimit] = useState<number>(15);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('all');
  const [auditRoleFilter, setAuditRoleFilter] = useState<string>('all');
  const [auditSearchInput, setAuditSearchInput] = useState<string>('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState<string>('');
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(true);
  const [selectedAuditLog, setSelectedAuditLog] = useState<any | null>(null);
  const [showAuditDetailModal, setShowAuditDetailModal] = useState<boolean>(false);
  const [copiedAuditPayload, setCopiedAuditPayload] = useState<boolean>(false);
  const [quickJumpPageInput, setQuickJumpPageInput] = useState<string>('');
  const [isVerifyingAudit, setIsVerifyingAudit] = useState<boolean>(false);
  const [auditVerifyReport, setAuditVerifyReport] = useState<AuditChainVerifyReport | null>(null);
  const [isExportingAudit, setIsExportingAudit] = useState<boolean>(false);

  // State: Google AdSense & Analytics Settings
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
    ...REKBER_FACTORY_DEFAULTS
  });
  const [rekberActiveTemplateTab, setRekberActiveTemplateTab] = useState<'physical' | 'food' | 'digital' | 'service' | 'plant' | 'fauna'>('physical');
  const [isUploadingRekberLogo, setIsUploadingRekberLogo] = useState(false);
  const rekberLogoInputRef = useRef<HTMLInputElement | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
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

  // Selected item Modals & Bottom Sheets
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [ticketDetailsLoading, setTicketDetailsLoading] = useState(false);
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
  // Support Ticket Attachment Preview & Direct Download States (Desktop Admin Pengelola)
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

  const openAttachmentLightbox = (
    images?: any[],
    indexOrTarget: number | string | any = 0
  ) => {
    if (!images || images.length === 0) return;
    let selected: any = images[0];
    if (typeof indexOrTarget === 'number') {
      selected = images[indexOrTarget] || images[0];
    } else if (typeof indexOrTarget === 'string') {
      selected = images.find(img => img.file_url === indexOrTarget || String(img.id) === indexOrTarget) || images[0];
    } else if (indexOrTarget && typeof indexOrTarget === 'object') {
      selected = images.find(img => (indexOrTarget.id && img.id === indexOrTarget.id) || (indexOrTarget.file_url && img.file_url === indexOrTarget.file_url)) || indexOrTarget;
    }
    openDocumentPreview(selected);
  };

  const handleDownloadDocument = async (att: any, e?: React.MouseEvent) => {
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

  const [selectedProofOrder, setSelectedProofOrder] = useState<any | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<number | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<any | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState<string>('');
  useModalBackHandler({
    isOpen: Boolean(selectedProofOrder),
    onClose: () => setSelectedProofOrder(null),
    modalId: 'desktop-finance-order-detail'
  });
  useModalBackHandler({
    isOpen: Boolean(rejectingOrder),
    onClose: () => {
      setRejectingOrder(null);
      setRejectReasonInput('');
    },
    modalId: 'desktop-finance-order-reject'
  });
  const [replyText, setReplyText] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const mobileTicketTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize and reset textarea height when message is typed or sent/cleared
  useEffect(() => {
    if (mobileTicketTextareaRef.current) {
      if (!replyText) {
        mobileTicketTextareaRef.current.style.height = 'auto';
      } else {
        mobileTicketTextareaRef.current.style.height = 'auto';
        mobileTicketTextareaRef.current.style.height = `${Math.min(mobileTicketTextareaRef.current.scrollHeight, 120)}px`;
      }
    }
  }, [replyText]);

  // Agent Collision Detection Presence (Fase 5)
  const [activePresences, setActivePresences] = useState<any[]>([]);
  const isTypingDebounceTimerRef = useRef<any>(null);
  const prevTypingSentRef = useRef<boolean>(false);

  const canPollTicketPresence = Boolean(selectedTicket && activeView === 'support' && token && canAccessSupport);
  const [prevCanPollTicketPresence, setPrevCanPollTicketPresence] = useState(canPollTicketPresence);
  if (prevCanPollTicketPresence !== canPollTicketPresence) {
    setPrevCanPollTicketPresence(canPollTicketPresence);
    if (!canPollTicketPresence) {
      setActivePresences([]);
    }
  }

  // Send periodic presence heartbeat (12s interval < 35s Redis TTL, only when Support view is active)
  const selectedTicketIdForPresence = selectedTicket?.id;
  useEffect(() => {
    if (!canPollTicketPresence || !selectedTicketIdForPresence) {
      prevTypingSentRef.current = false;
      return;
    }
    void token;

    const sendPresence = async (isTyping = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await fetch(`/api/admin/support/tickets/${selectedTicketIdForPresence}/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_typing: isTyping })
        });
      } catch {
        // Ignore network hiccups
      }
    };

    const fetchPresence = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(`/api/admin/support/tickets/${selectedTicketIdForPresence}/presence`, {
          credentials: 'include'
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            setActivePresences(json.data);
          }
        }
      } catch {
        // Ignore network hiccups
      }
    };

    sendPresence(false);
    fetchPresence();
    const interval = setInterval(() => {
      sendPresence(false);
      fetchPresence();
    }, 12000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendPresence(false);
        fetchPresence();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [canPollTicketPresence, selectedTicketIdForPresence, token, fetch]);

  // Debounced Typing Indicator: sends both true when typing and false when input cleared
  useEffect(() => {
    if (!selectedTicketIdForPresence || !token || !canAccessSupport) return;
    if (isTypingDebounceTimerRef.current) {
      clearTimeout(isTypingDebounceTimerRef.current);
    }
    const isTyping = replyText.trim().length > 0;
    if (!isTyping && !prevTypingSentRef.current) return;

    const delay = isTyping ? 900 : 400;
    isTypingDebounceTimerRef.current = setTimeout(async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await fetch(`/api/admin/support/tickets/${selectedTicketIdForPresence}/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_typing: isTyping })
        });
        prevTypingSentRef.current = isTyping;
      } catch {}
    }, delay);

    return () => {
      if (isTypingDebounceTimerRef.current) {
        clearTimeout(isTypingDebounceTimerRef.current);
      }
    };
  }, [replyText, selectedTicketIdForPresence, token, canAccessSupport, fetch]);

  // Global Luxury Mobile Bottom Sheet Dropdown Picker for Form Controls
  const [crudDropdownPicker, setCrudDropdownPicker] = useState<{
    title: string;
    subtitle?: string;
    icon?: any;
    selectedValue: any;
    options: Array<{
      value: any;
      label: string;
      desc?: string;
      info?: string;
      badge?: string;
      badgeColor?: string;
      icon?: any;
      isAction?: boolean;
    }>;
    onSelect: (val: any) => void;
  } | null>(null);

  const [expandedDropdownInfoValue, setExpandedDropdownInfoValue] = useState<any | null>(null);

  const [prevCrudDropdownPicker, setPrevCrudDropdownPicker] = useState(crudDropdownPicker);
  if (prevCrudDropdownPicker !== crudDropdownPicker) {
    setPrevCrudDropdownPicker(crudDropdownPicker);
    if (!crudDropdownPicker) {
      setExpandedDropdownInfoValue(null);
    }
  }

  useEffect(() => {
    if (!crudDropdownPicker) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        setCrudDropdownPicker(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [crudDropdownPicker]);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    const displayText = type === 'error' ? cleaned : compactToastMessage(cleaned);
    setToastMsg({ text: displayText, type });
    setTimeout(() => setToastMsg(null), type === 'error' ? 5000 : 3000);
  };

  // 300ms Debounced Ticket Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedTicketSearch(ticketSearchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [ticketSearchQuery]);

  // 300ms Debounced Reports Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedReportsSearch(reportsSearchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [reportsSearchQuery]);

  // Unread & Incoming Chat Audio/Notification Management for Mobile
  const readTicketIdsRef = useRef<Set<string | number>>(new Set());
  const prevTicketMessagesRef = useRef<Record<string, number>>({});
  const isFirstTicketLoadRef = useRef<boolean>(true);
  const [isChimeMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('catavor_admin_chime_muted') === 'true';
    } catch {
      return false;
    }
  });

  const playSupportChime = () => {
    if (isChimeMuted) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {}
  };

  const sendSupportNotification = (title: string, body: string) => {
    const notifIcon = resolveBrandingAssetSrc(platformBranding, 'favicon') || '/favicon.ico';
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification(title, { body, icon: notifIcon });
        } catch {}
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            try {
              new Notification(title, { body, icon: notifIcon });
            } catch {}
          }
        }).catch(() => {});
      }
    }
  };

  // Dedicated Server-Side Support Tickets Fetcher
  const fetchTickets = async (pageToFetch = 1, append = false, customLimit?: number) => {
    if (!token || !canAccessSupport) return;
    if (append) {
      setTicketsLoadingMore(true);
    } else {
      setTicketsLoading(true);
    }
    try {
      const effLimit = customLimit || ticketsPagination.limit || 20;
      const params = new URLSearchParams();
      params.set('page', String(pageToFetch));
      params.set('limit', String(effLimit));
      if (ticketsFilter !== 'all' && ticketsFilter !== 'unread') params.set('status', ticketsFilter);
      if (ticketCategoryFilter !== 'all') params.set('category', ticketCategoryFilter);
      if (ticketPriorityFilter !== 'all') params.set('priority', ticketPriorityFilter);
      if (ticketSlaFilter === 'breached') params.set('sla_breached', 'true');
      if (ticketAssignedFilter !== 'all') params.set('assigned', ticketAssignedFilter);
      if (ticketsFilter === 'resolved' && resolvedTimeRangeFilter !== 'all') {
        params.set('time_range', resolvedTimeRangeFilter);
      }
      if (debouncedTicketSearch.trim()) {
        params.set('q', debouncedTicketSearch.trim());
      }

      const res = await fetch(`/api/admin/support/tickets?${params.toString()}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const json = await res.json();
        const data = Array.isArray(json) ? json : (json.data || json.tickets || []);
        
        const mappedData = data.map((t: any) => {
          const msgs = Array.isArray(t.messages) ? t.messages : [];
          const isViewed = readTicketIdsRef.current.has(t.id) || readTicketIdsRef.current.has(String(t.id)) || (selectedTicket && selectedTicket.id === t.id);
          const unreadMsgs = msgs.filter((m: any) => m.sender_type === 'user' && !m.read_at);
          const unreadCount = isViewed ? 0 : unreadMsgs.length;
          const hasUnread = isViewed ? false : (unreadCount > 0 || t.status === 'open' || t.status === 'waiting_agent');
          const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;

          return {
            ...t,
            unread_count: unreadCount,
            has_unread: hasUnread,
            last_msg: lastMsg
          };
        });

        // Deteksi chat balasan baru dari merchant untuk memicu chime & desktop push
        if (!isFirstTicketLoadRef.current) {
          let hasNewIncoming = false;
          let incomingSender = '';
          let incomingTicketNum = '';
          let incomingSnippet = '';
          let totalNewIncoming = 0;

          mappedData.forEach((t: any) => {
            const prevCount = prevTicketMessagesRef.current[String(t.id)] || 0;
            const curCount = Array.isArray(t.messages) ? t.messages.length : 0;
            if (curCount > prevCount && prevCount > 0) {
              const msgs = Array.isArray(t.messages) ? t.messages : [];
              const newMsgs = msgs.slice(prevCount);
              const userMsgs = newMsgs.filter((m: any) => m.sender_type === 'user');
              if (userMsgs.length > 0) {
                hasNewIncoming = true;
                totalNewIncoming += userMsgs.length;
                const lastMsg = userMsgs[userMsgs.length - 1];
                incomingSender = getMerchantDisplayName(t, lastMsg.sender);
                incomingTicketNum = t.ticket_number || `#TCK-${t.id}`;
                incomingSnippet = lastMsg.message ? (lastMsg.message.length > 50 ? lastMsg.message.substring(0, 50) + '...' : lastMsg.message) : '';
              }
            }
          });

          if (hasNewIncoming) {
            playSupportChime();
            const incomingTitle = totalNewIncoming === 1 ? '1 pesan masuk' : `${totalNewIncoming} pesan masuk`;
            sendSupportNotification(
              `${incomingTitle}: ${incomingTicketNum}`,
              `${incomingSender}: ${incomingSnippet}`
            );
          }
        }

        const counts: Record<string, number> = {};
        mappedData.forEach((t: any) => {
          counts[String(t.id)] = Array.isArray(t.messages) ? t.messages.length : 0;
        });
        prevTicketMessagesRef.current = counts;
        isFirstTicketLoadRef.current = false;

        // Auto-update status dan metadata tiket yang sedang aktif (TIDAK menimpa daftar pesan penuh dengan cuplikan list)
        if (selectedTicket) {
          const activeUpdated = mappedData.find((t: any) => t.id === selectedTicket.id || String(t.id) === String(selectedTicket.id));
          if (activeUpdated) {
            setSelectedTicket((prev: any) => {
              if (!prev) return null;
              return {
                ...prev,
                status: activeUpdated.status || prev.status,
                priority: activeUpdated.priority || prev.priority,
                assigned_agent_id: activeUpdated.assigned_agent_id !== undefined ? activeUpdated.assigned_agent_id : prev.assigned_agent_id,
                assigned_agent: activeUpdated.assigned_agent !== undefined ? activeUpdated.assigned_agent : prev.assigned_agent,
                first_response_at: activeUpdated.first_response_at || prev.first_response_at,
                sla_breached: activeUpdated.sla_breached !== undefined ? activeUpdated.sla_breached : prev.sla_breached,
                rating: activeUpdated.rating !== undefined ? activeUpdated.rating : prev.rating,
                rating_comment: activeUpdated.rating_comment !== undefined ? activeUpdated.rating_comment : prev.rating_comment,
                rated_at: activeUpdated.rated_at || prev.rated_at,
              };
            });
          }
        }

        if (append) {
          setTickets(prev => {
            const seen = new Set(prev.map((x: any) => String(x.id)));
            return [...prev, ...mappedData.filter((x: any) => !seen.has(String(x.id)))];
          });
        } else {
          setTickets(mappedData);
        }
        if (json.metrics) {
          setTicketsMetrics(json.metrics);
        }
        if (json.pagination) {
          setTicketsPagination({
            ...json.pagination,
            limit: effLimit
          });
        }
      }
    } catch (e) {
      console.error('Error fetching support tickets:', e);
    } finally {
      setTicketsLoading(false);
      setTicketsLoadingMore(false);
    }
  };

  const fetchTicketsRef = useRef(fetchTickets);
  const sseSupportHandlersRef = useRef({ playSupportChime, sendSupportNotification });
  useLayoutEffect(() => {
    fetchTicketsRef.current = fetchTickets;
    sseSupportHandlersRef.current = { playSupportChime, sendSupportNotification };
  });

  // Re-fetch tickets server-side whenever active filters or debounced search query change (HANYA saat tab support aktif)
  useEffect(() => {
    if (!canAccessSupport || !token || activeView !== 'support') return;
    void ticketsFilter;
    void ticketCategoryFilter;
    void ticketPriorityFilter;
    void ticketSlaFilter;
    void ticketAssignedFilter;
    void resolvedTimeRangeFilter;
    void debouncedTicketSearch;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchTicketsRef.current(1, false);
    });
    return () => {
      cancelled = true;
    };
  }, [token, canAccessSupport, activeView, ticketsFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, resolvedTimeRangeFilter, debouncedTicketSearch]);

  // Polling santai fallback (45 detik saat aktif, data utama di-push secara instan via SSE)
  useEffect(() => {
    if (!token || !canAccessSupport || activeView !== 'support') return;
    void ticketsFilter;
    void ticketCategoryFilter;
    void ticketPriorityFilter;
    void ticketSlaFilter;
    void ticketAssignedFilter;
    void resolvedTimeRangeFilter;
    void debouncedTicketSearch;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchTicketsRef.current(1, false);
    }, 45000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && activeView === 'support') {
        fetchTicketsRef.current(1, false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [token, canAccessSupport, activeView, ticketsFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, resolvedTimeRangeFilter, debouncedTicketSearch]);

  // Re-fetch reports server-side whenever active filters or debounced search query change
  useEffect(() => {
    if (token && canAccessCompliance && activeView === 'reports') {
      fetchReportsListRef.current(1, reportsFilter, reportsTargetFilter, debouncedReportsSearch);
    }
  }, [token, canAccessCompliance, activeView, reportsFilter, reportsTargetFilter, debouncedReportsSearch]);

  const selectedTicketRef = useRef<any>(selectedTicket);
  const activeViewRef = useRef<string>(activeView);
  const moderationModalReportRef = useRef<any>(moderationModalReport);

  const sseTokenRef = useRef(token);
  const hasSseToken = Boolean(token);

  const [platformNotifRefreshSignal, setPlatformNotifRefreshSignal] = useState(0);
  const orderPageRefreshRef = useRef(orderPage.refresh);
  useLayoutEffect(() => {
    selectedTicketRef.current = selectedTicket;
    activeViewRef.current = activeView;
    moderationModalReportRef.current = moderationModalReport;
    sseTokenRef.current = token;
    orderPageRefreshRef.current = orderPage.refresh;
  });

  // Real-Time Global SSE Stream Subscription (stable connection across view/ticket/finance switches & token rotation)
  useEffect(() => {
    if (!hasSseToken || (!caps.isSuperAdmin && !canAccessSupport && !canReadOrders)) return;

    let unsubscribeStream: () => void = () => {};
    unsubscribeStream = subscribeSharedNotificationStream({
      isPlatform: true,
      onMessage: (_raw, payload) => {
        try {
          const { event, ticket, notification } = payload || {};
          const currentSelected = selectedTicketRef.current;

          if (event === 'session_revoked') {
            unsubscribeStream();
            onLogoutRef.current?.();
            return;
          }

            if (event === 'ticket_created' && ticket) {
              sseSupportHandlersRef.current.playSupportChime();
              const ticketNum = ticket.ticket_number || `#TCK-${ticket.id}`;
              const merchantName = ticket.store?.store_title || ticket.user?.name || ticket.store?.name || 'Merchant';
              sseSupportHandlersRef.current.sendSupportNotification(
                `Tiket Bantuan Baru: ${ticketNum}`,
                `${merchantName}: ${ticket.subject || 'Kendala baru memerlukan tindakan CS'}`
              );

              setTicketsMetrics((prev: any) => ({
                ...prev,
                total: (prev.total || 0) + 1,
                action_required: (prev.action_required || 0) + 1,
                urgent: (ticket.priority === 'urgent' || ticket.priority === 'high') ? (prev.urgent || 0) + 1 : prev.urgent
              }));

              fetchTicketsRef.current(1, false);
            } else if (event === 'ticket_reply_from_user' && ticket) {
              sseSupportHandlersRef.current.playSupportChime();
              const ticketNum = ticket.ticket_number || `#TCK-${ticket.ticket_id}`;
              const sender = ticket.sender_name || 'Merchant';
              const snippet = ticket.message?.message || '';
              sseSupportHandlersRef.current.sendSupportNotification(
                `Balasan Baru: ${ticketNum}`,
                `${sender}: ${snippet}`
              );

              setTicketsMetrics((prev: any) => ({
                ...prev,
                action_required: (prev.action_required || 0) + 1
              }));

              fetchTicketsRef.current(1, false);
              if (currentSelected && (currentSelected.id === ticket.ticket_id || currentSelected.ticket_number === ticket.ticket_number)) {
                handleOpenTicketChatRef.current({ id: currentSelected.id, ticket_number: currentSelected.ticket_number }, false);
              }
            } else if ((event === 'ticket_status_updated' || event === 'ticket_internal_note_added') && ticket) {
              fetchTicketsRef.current(1, false);
              if (currentSelected && (currentSelected.id === ticket.ticket_id || currentSelected.id === ticket.id || currentSelected.ticket_number === ticket.ticket_number)) {
                handleOpenTicketChatRef.current({ id: currentSelected.id, ticket_number: currentSelected.ticket_number }, false);
              }
            } else if (event === 'ticket_status_updated') {
              fetchTicketsRef.current(1, false);
            } else if (event === 'notification' && notification) {
              setPlatformNotifRefreshSignal((n) => n + 1);
              if (notification.type === 'ticket' || notification.link_sub_tab === 'support') {
                sseSupportHandlersRef.current.playSupportChime();
                sseSupportHandlersRef.current.sendSupportNotification(notification.title, notification.message);
                fetchTicketsRef.current(1, false);
              } else if ((notification.category === 'KEUANGAN' || notification.link_sub_tab === 'finance') && (caps.isSuperAdmin || canReadOrders)) {
                sseSupportHandlersRef.current.playSupportChime();
                showToast(`${notification.title}: ${notification.message}`, 'success');
                sseSupportHandlersRef.current.sendSupportNotification(notification.title, notification.message);
                orderPageRefreshRef.current?.();
              }
            }
        } catch {
          // Non-JSON frame ignored
        }
      },
    });

    return () => {
      unsubscribeStream();
    };
  }, [hasSseToken, caps.isSuperAdmin, canAccessSupport, canReadOrders]);

  // Compliance Reports List Server-Side Fetcher
  const fetchReportsList = async (
    page = 1,
    status = reportsFilter,
    target = reportsTargetFilter,
    search = reportsSearchQuery,
    limit?: number
  ) => {
    if (!token) {
      setReportsLoading(false);
      return;
    }
    setReportsLoading(true);
    try {
      const currentLimit = limit || reportsPagination.limit || 20;
      const q = new URLSearchParams({
        page: String(page),
        limit: String(currentLimit),
        status: status,
        target_type: target,
        search: search
      });
      const res = await fetch(`/api/admin/reports?${q.toString()}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const d = await res.json();
        setReports(d.data || []);
        if (d.pagination) {
          setReportsPagination(d.pagination);
        }
        if (d.metrics) {
          setReportMetrics(d.metrics);
        }
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      console.warn('Gagal memuat daftar laporan:', e?.message || e);
    } finally {
      setReportsLoading(false);
    }
  };

  const loadData = async (refreshLists = true) => {
    if (!token) return;
    setLoading(true);
    try {
      if (canAccessCompliance) {
        fetchReportsList(1);
        const dormRes = await fetch('/api/admin/dormancy/metrics', { credentials: 'include' });
        if (dormRes.ok) {
          const dormData = await dormRes.json();
          setDormancyMetrics(dormData?.data || dormData || null);
        }
      }
      if (canAccessSupport) {
        fetchTickets(1, false);
      }
      if (canAccessFinance) {
        if (refreshLists && activeView === 'finance') {
          if (financeSubTab === 'orders' && canReadOrders) orderPage.refresh();
          if (financeSubTab === 'coupons' && canManageCoupons) couponPage.refresh();
        }
        if (canReadOrders && !orderPageProvidesTotals) {
          const res = await fetch('/api/admin/subscription/orders?summary=1', { credentials: 'include' });
          if (res.ok) {
            const data = await res.json();
            if (data.summary) setFinanceSummary(data.summary);
          }
        }
      }
      // Daftar siaran TIDAK diambil di sini. Sebelumnya blok ini memanggil
      // /api/admin/notifications tanpa parameter (server memberi default 15
      // baris) lalu menimpanya ke `broadcasts` — state yang juga diisi halaman
      // siaran dengan parameter page/limit/status/q. Dua penulis pada satu
      // state membuat siaran yang sedang difilter bisa tertimpa daftar tanpa
      // filter, dan server menerima dua request ke endpoint yang sama.
      //
      // Preload itu tidak menyuapi satu pun label yang tampil: satu-satunya
      // pemakai `${broadcasts.length}` adalah `allModules`, yang hanya dirujuk
      // di blok header ber-`&& false` (dead code), sedangkan kartu dashboard
      // siaran memakai subtitle statis 'Notifikasi Massal Pengguna'. Halaman
      // siaran sudah mengambil daftarnya sendiri saat activeView === 'broadcast'.
      if (canAccessSettingsRead) {
        const setRes = await fetch('/api/admin/settings?exclude=master_coupons', {
          credentials: 'include',
        });
        if (setRes.ok) {
          const setData = await setRes.json();
          if (setData.data) {
            const d = setData.data;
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
      }
    } catch {
      showToast('Gagal memuat sebagian data', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Debounce search input for Desktop Audit Trail (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedAuditSearch(auditSearchInput.trim());
      setAuditPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [auditSearchInput]);

  // Server-side Fetch Audit Logs for Desktop
  const fetchAuditLogs = useCallback(async (pageToFetch: number = auditPage) => {
    if (!token || !canAccessAudit) return;
    setIsLoadingAudit(true);
    try {
      const params = new URLSearchParams({
        page: String(pageToFetch),
        limit: String(auditLimit),
      });
      if (auditCategoryFilter !== 'all') params.set('category', auditCategoryFilter);
      if (auditRoleFilter !== 'all') params.set('role', auditRoleFilter);
      if (debouncedAuditSearch) params.set('q', debouncedAuditSearch);

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const j = await res.json();
        const dataList = Array.isArray(j.data) ? j.data : [];
        setAuditLogs(dataList);
        setAuditPage(pageToFetch);
        setAuditTotal(typeof j.total === 'number' ? j.total : dataList.length);
      } else {
        showToast('Gagal memuat log audit sistem', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat memuat log audit', 'error');
    } finally {
      setIsLoadingAudit(false);
    }
  }, [token, canAccessAudit, auditLimit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, auditPage, fetch]);

  // Lazy-load audit logs only when activeView === 'audit' or query filters change
  useEffect(() => {
    if (activeView !== 'audit' || !canAccessAudit) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchAuditLogs(auditPage);
    });
    return () => {
      cancelled = true;
    };
  }, [activeView, canAccessAudit, auditPage, auditLimit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, fetchAuditLogs]);

  useModalBackHandler({
    isOpen: showAuditDetailModal,
    onClose: () => setShowAuditDetailModal(false),
    modalId: 'desktop_audit_detail_modal'
  });

  const loadDataRef = useRef(loadData);
  useLayoutEffect(() => {
    loadDataRef.current = loadData;
  });
  const lastLoadDataKeyRef = useRef('');
  useEffect(() => {
    const key = `${activeView}::${token ? 'auth' : 'anon'}`;
    if (lastLoadDataKeyRef.current === key) return;
    lastLoadDataKeyRef.current = key;
    loadDataRef.current(false);
  }, [token, activeView]);

  // Synchronize URL on popstate (browser back/forward)
  useEffect(() => {
    const handlePopState = () => {
      try {
        if ((window as unknown as { __catavor_is_modal_popping?: boolean }).__catavor_is_modal_popping) return;
        if ((window as unknown as { __catavor_broadcast_dirty_guard?: (cb?: () => void) => boolean }).__catavor_broadcast_dirty_guard?.()) {
          return;
        }
        const searchParams = new URLSearchParams(window.location.search);
        const tabParam = (searchParams.get('tab') || searchParams.get('view') || searchParams.get('division') || '').toLowerCase();
        const ticketParam = searchParams.get('ticket') || searchParams.get('ticket_id');
        const subtabParam = (searchParams.get('subtab') || searchParams.get('subview') || searchParams.get('sub') || searchParams.get('action') || '').toLowerCase();
        const broadcastId = searchParams.get('broadcast_id') || searchParams.get('broadcast') || searchParams.get('notif_id');

        if (ticketParam) {
          setActiveView('support');
        } else if (broadcastId) {
          setActiveView('broadcast');
        } else if (tabParam) {
          if (['dashboard', 'overview', 'home'].includes(tabParam)) {
            setActiveView('dashboard');
          } else if (['rbac', 'staff', 'roles', 'users'].includes(tabParam)) {
            setActiveView('rbac');
          } else if (['stores', 'merchants', 'toko'].includes(tabParam)) {
            setActiveView('stores');
          } else if (['reports', 'compliance', 'laporan'].includes(tabParam)) {
            setActiveView('reports');
          } else if (['support', 'help', 'bantuan', 'helpdesk', 'tickets', 'chat'].includes(tabParam)) {
            setActiveView('support');
          } else if (['finance', 'keuangan', 'billing', 'orders'].includes(tabParam)) {
            setActiveView('finance');
          } else if (['monetization', 'iklan', 'ads', 'google'].includes(tabParam)) {
            setActiveView('monetization');
          } else if (['broadcast', 'siaran', 'notifikasi'].includes(tabParam)) {
            setActiveView('broadcast');
          } else if (['automation', 'bot', 'bots', 'otomatisasi', 'cron', 'engine', 'workers'].includes(tabParam)) {
            setActiveView('automation');
          } else if (['telegram', 'telegram_bots', 'telegram-bot', 'tg'].includes(tabParam)) {
            setActiveView('telegram');
          } else if (['policies', 'policy', 'kebijakan', 'legal', 'settings', 'setting', 'terms', 'aturan'].includes(tabParam)) {
            setActiveView('policies');
          } else if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(tabParam)) {
            setActiveView('branding');
          } else if (['master_data', 'master-data', 'domains', 'safe_domains', 'whitelist', 'domain', 'master', 'masters', 'templates', 'canned', 'faq', 'faqs', 'company', 'perusahaan', 'contact', 'kontak'].includes(tabParam)) {
            setActiveView('master_data');
          } else if (['audit', 'logs', 'activity', 'jejak'].includes(tabParam)) {
            setActiveView('audit');
          } else if (['market_intel', 'market-intel', 'intel', 'intelligence', 'riset', 'riset-pasar', 'b2b'].includes(tabParam)) {
            setActiveView('market_intel');
          } else if (['security', 'sessions', 'devices', 'account', 'keamanan', 'perangkat'].includes(tabParam)) {
            setActiveView('security');
          }
        }

        if (['company', 'perusahaan', 'contact', 'kontak', 'support_contact', 'identitas_pt', 'profil'].includes(subtabParam)) {
          setMasterSubView('company');
        } else if (['faq', 'faqs', 'pertanyaan', 'tanya_jawab'].includes(subtabParam)) {
          setMasterSubView('faq');
        } else if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(subtabParam)) {
          setMasterSubView('branding');
        } else if (['policies', 'policy', 'kebijakan', 'legal'].includes(subtabParam)) {
          setMasterSubView('policies');
        } else if (['templates', 'template', 'canned'].includes(subtabParam)) {
          setMasterSubView('templates');
        } else if (['domains', 'safe_domains', 'whitelist'].includes(subtabParam) || tabParam === 'safe_domains') {
          setMasterSubView('domains');
        } else if (['rekber', 'rekbersyariah', 'escrow'].includes(subtabParam)) {
          setMasterSubView('rekber');
        } else if (tabParam === 'master_data') {
          setMasterSubView('menu');
        }

        if (['create', 'new', 'tambah', 'buat'].includes(subtabParam)) {
          setBroadcastSubViewState('create');
        } else if (broadcastId || subtabParam === 'detail') {
          setBroadcastSubViewState('detail');
        } else {
          setBroadcastSubViewState('list');
        }

        if (!ticketParam) {
          setSelectedTicket(null);
        }

        const reportParam = searchParams.get('report_id') || searchParams.get('report');
        if (reportParam) {
          setActiveView('reports');
          const found = reports.find(r => r.report_number === reportParam || String(r.id) === String(reportParam));
          if (found) {
            handleOpenModerationPageRef.current(found, false);
          } else if (token && canAccessCompliance) {
            fetch(`/api/admin/reports/${reportParam}`, {
              credentials: 'include'
            })
              .then(res => res.json())
              .then(d => {
                if (d.success && d.data) {
                  handleOpenModerationPageRef.current(d.data, false);
                }
              })
              .catch(() => {});
          }
        } else if (!ticketParam && !broadcastId && activeView === 'reports') {
          setModerationModalReport(null);
        }
      } catch (err) {
        console.error('Error handling desktop popstate:', err);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [token, canAccessCompliance, reports, activeView, fetch]);

  // Deep-link direct report moderation page synchronization
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const reportParam = urlParams.get('report_id') || urlParams.get('report');
    const tabParam = (urlParams.get('tab') || urlParams.get('view') || '').toLowerCase();
    
    if (reportParam || tabParam === 'reports' || ['compliance', 'laporan'].includes(tabParam)) {
      if (reportParam) {
        if (reports.length > 0) {
          const found = reports.find(r => r.report_number === reportParam || String(r.id) === String(reportParam));
          const currentModReport = moderationModalReportRef.current;
          if (found && (!currentModReport || (currentModReport.report_number !== reportParam && String(currentModReport.id) !== String(reportParam)))) {
            handleOpenModerationPageRef.current(found, false);
          }
        } else if (token && canAccessCompliance) {
          fetch(`/api/admin/reports/${reportParam}`, {
            credentials: 'include'
          })
            .then(res => res.json())
            .then(d => {
              if (d.success && d.data) {
                handleOpenModerationPageRef.current(d.data, false);
              }
            })
            .catch(() => {});
        }
      }
    }
  }, [reports, token, canAccessCompliance, fetch]);

  // Deep-link direct ticket chat & broadcast detail synchronization
  useEffect(() => {
    let cancelled = false;
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = (urlParams.get('tab') || urlParams.get('view') || '').toLowerCase();
    const ticketParam = urlParams.get('ticket') || urlParams.get('ticket_id');
    const subtabParam = (urlParams.get('subtab') || urlParams.get('subview') || urlParams.get('action') || '').toLowerCase();
    const broadcastId = urlParams.get('broadcast_id') || urlParams.get('broadcast') || urlParams.get('notif_id');

    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (ticketParam) {
        if (activeViewRef.current !== 'support') setActiveView('support');
      } else if (broadcastId || tabParam === 'broadcast' || ['siaran', 'notifikasi'].includes(tabParam)) {
        if (activeViewRef.current !== 'broadcast') setActiveView('broadcast');
        if (['create', 'new', 'tambah', 'buat'].includes(subtabParam)) {
          setBroadcastSubViewState('create');
        } else if (broadcastId || subtabParam === 'detail') {
          setBroadcastSubViewState('detail');
        } else {
          setBroadcastSubViewState('list');
        }
      }

      if (ticketParam && !selectedTicketRef.current && canAccessSupport && token) {
        const existingInList = tickets.find(t => t.ticket_number === ticketParam || String(t.id) === String(ticketParam));
        if (existingInList) {
          handleOpenTicketChatRef.current(existingInList, false);
        } else {
          fetch(`/api/admin/support/tickets/${ticketParam}`, {
            credentials: 'include'
          })
            .then(res => res.json())
            .then(d => {
              if (!cancelled && d.success && d.data) {
                const ticketObj = d.data.ticket || d.data;
                const messagesList = d.data.messages || ticketObj.messages || [];
                setSelectedTicket({
                  ...ticketObj,
                  unread_count: 0,
                  has_unread: false,
                  messages: messagesList
                });
              }
            })
            .catch(() => {});
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [tickets, token, canAccessSupport, fetch]);

  // Open ticket and fetch full conversation stream with URL state update
  const handleOpenTicketChat = async (ticket: any, pushToHistory = true) => {
    const rawId = ticket.id || ticket.ticket_number || ticket.ticket?.id;
    readTicketIdsRef.current.add(ticket.id);
    readTicketIdsRef.current.add(String(ticket.id));
    if (ticket.ticket_number) {
      readTicketIdsRef.current.add(ticket.ticket_number);
    }

    // Hapus tanda unread secara instan di state UI lokal
    setTickets(prev => prev.map(t => (t.id === ticket.id || String(t.id) === String(ticket.id) || t.ticket_number === ticket.ticket_number) ? { ...t, unread_count: 0, has_unread: false } : t));

    setSelectedTicket({ ...ticket, unread_count: 0, has_unread: false });
    setTicketDetailsLoading(true);
    setReplyText('');
    setTicketReplyAttachments([]);
    setIsInternalNote(false);

    if (pushToHistory) {
      const ticketRef = ticket.ticket_number || ticket.id;
      updatePlatformUrl('support', ticketRef);
    }

    try {
      const res = await fetch(`/api/admin/support/tickets/${rawId}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const d = await res.json();
        if (d.data) {
          const ticketObj = d.data.ticket || d.data;
          const messagesList = d.data.messages || ticketObj.messages || [];
          setSelectedTicket({
            ...ticketObj,
            unread_count: 0,
            has_unread: false,
            messages: messagesList
          });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTicketDetailsLoading(false);
    }
  };

  // Support Reply Action (Supports Public Reply or Internal Note)
  const handleAdminReply = async (shouldResolve = false) => {
    const targetTicketId = selectedTicket?.id || selectedTicket?.ticket?.id || selectedTicket?.ticket_number;
    if (!targetTicketId || (!replyText.trim() && ticketReplyAttachments.length === 0)) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/support/tickets/${targetTicketId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: replyText.trim(),
          is_internal_note: isInternalNote,
          attachments: ticketReplyAttachments
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const createdMsg = data.data;
        setReplyText('');
        setTicketReplyAttachments([]);
        setIsInternalNote(false);
        showToast(isInternalNote ? 'Catatan internal CS berhasil disimpan' : 'Balasan berhasil dikirim ke merchant', 'success');

        if (createdMsg) {
          setSelectedTicket((prev: any) => {
            if (!prev) return null;
            const currentMsgs = prev.messages || [];
            const exists = currentMsgs.some((m: any) => m.id === createdMsg.id);
            const newMsgs = exists ? currentMsgs : [...currentMsgs, createdMsg];
            return {
              ...prev,
              status: isInternalNote ? prev.status : (prev.status === 'resolved' || prev.status === 'closed' ? prev.status : 'waiting_user'),
              messages: newMsgs
            };
          });
        }

        if (shouldResolve) {
          await handleUpdateTicketStatus(targetTicketId, 'resolved');
        }
        // Perbarui ringkasan antrean tiket tanpa mereset riwayat chat aktif
        fetchTickets(1, false);
      } else {
        showToast(data.message || 'Gagal mengirim balasan', 'error');
      }
    } catch {
      showToast('Koneksi terputus saat mengirim balasan', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Upload Screenshot / Attachment for Support Chat
  const handleUploadTicketAttachment = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingTicketAttachment(true);
    try {
      const uploaded: any[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) {
          showToast(`File ${file.name} melebihi batas 10MB.`, 'error');
          continue;
        }
        const formData = new FormData();
        formData.append('image', file);
        formData.append('category', 'support');
        const res = await fetch('/api/admin/support/upload?category=support', {
          method: 'POST',
          credentials: 'include',
          body: formData
        });
        const data = await res.json();
        if (res.ok && data.success) {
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
          const localBlobUrl = URL.createObjectURL(file);
          uploaded.push({
            file_url: data.file_url || data.url || localBlobUrl,
            storage_key: data.key || data.storage_key || '',
            file_name: file.name,
            file_size: file.size,
            file_type: detectedType,
            blob_url: localBlobUrl
          });
        } else {
          showToast(data.message || `Gagal mengunggah ${file.name}`, 'error');
        }
      }
      if (uploaded.length > 0) {
        setTicketReplyAttachments(prev => [...prev, ...uploaded]);
        showToast(`${uploaded.length} file berhasil dilampirkan!`, 'info');
      }
    } catch (e) {
      console.error(e);
      showToast('Gagal mengunggah lampiran', 'error');
    } finally {
      setIsUploadingTicketAttachment(false);
    }
  };

  // Ticket Ownership Claim / Release
  const handleAssignTicket = async (
    ticketId: number | string,
    payload: { self?: boolean; assigned_agent_id?: number | null }
  ) => {
    setAssigningTicketId(Number(ticketId));
    try {
      const res = await fetch(`/api/admin/support/tickets/${ticketId}/assign`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        showToast(json.message || 'Penugasan tiket berhasil diperbarui.', 'success');
        setTickets((prev) =>
          prev.map((t) =>
            String(t.id) === String(ticketId)
              ? { ...t, assigned_agent_id: json.data.assigned_agent_id, assigned_agent: json.data.assigned_agent }
              : t
          )
        );
        if (selectedTicket && String(selectedTicket.id) === String(ticketId)) {
          setSelectedTicket((prev: any) =>
            prev
              ? { ...prev, assigned_agent_id: json.data.assigned_agent_id, assigned_agent: json.data.assigned_agent }
              : prev
          );
        }
        fetchTickets(ticketsPagination.page || 1, false);
      } else {
        showToast(json?.message || 'Gagal memperbarui penugasan tiket.', 'error');
      }
    } catch {
      showToast('Koneksi gagal saat memperbarui penugasan tiket.', 'error');
    } finally {
      setAssigningTicketId(null);
    }
  };

  const fetchTicketMessages = async (ticketId: number | string) => {
    if (!ticketId) return;
    try {
      const res = await fetch(`/api/admin/support/tickets/${ticketId}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const d = await res.json();
        if (d.data) {
          const ticketObj = d.data.ticket || d.data;
          const messagesList = d.data.messages || ticketObj.messages || [];
          setSelectedTicket((prev: any) => ({
            ...(prev || {}),
            ...ticketObj,
            unread_count: 0,
            has_unread: false,
            messages: messagesList
          }));
        }
      }
    } catch {
      // non-blocking refresh
    }
  };

  // Support Status Update (Open, In Progress, Waiting User, Resolved, Closed)
  const handleUpdateTicketStatus = async (ticketId: number | string, status: string) => {
    const prevTickets = tickets;
    const prevSelected = selectedTicket;
    setTickets(prev => prev.map(t => (t.id === ticketId || String(t.id) === String(ticketId)) ? { ...t, status } : t));
    if (selectedTicket && (selectedTicket.id === ticketId || String(selectedTicket.id) === String(ticketId))) {
      setSelectedTicket((prev: any) => (prev ? { ...prev, status } : prev));
    }
    try {
      const res = await fetch(`/api/admin/support/tickets/${ticketId}/status`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        showToast(`Status tiket diubah ke ${formatTicketStatusLabel(status)}`, 'success');
        if (selectedTicket && (selectedTicket.id === ticketId || String(selectedTicket.id) === String(ticketId))) {
          await fetchTicketMessages(selectedTicket.id || ticketId);
        }
        await fetchTickets(ticketsPagination.page || 1, false);
      } else {
        setTickets(prevTickets);
        setSelectedTicket(prevSelected);
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Gagal memperbarui status tiket', 'error');
      }
    } catch {
      setTickets(prevTickets);
      setSelectedTicket(prevSelected);
      showToast('Gagal memperbarui tiket', 'error');
    }
  };

  // Compliance Status & Moderation Action Update
  const handleUpdateReportStatus = async (
    reportId: number, 
    status: string, 
    actionTaken: string = 'none', 
    adminNotes: string = '',
    applyEnforcement: boolean = true,
    options?: {
      officialReason?: string;
      internalNotes?: string;
      suspendDurationDays?: number;
    }
  ) => {
    if (isSubmittingModerationRef.current) return;
    isSubmittingModerationRef.current = true;
    setIsSubmittingModeration(true);
    try {
      const internalNotes = options?.internalNotes !== undefined ? options.internalNotes : adminNotes;
      const officialReason = options?.officialReason !== undefined ? options.officialReason : moderationOfficialReason;
      const suspendDurationDays =
        options?.suspendDurationDays !== undefined
          ? options.suspendDurationDays
          : (actionTaken === 'catalog_suspended' ? moderationSuspendDays : undefined);
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status, 
          action_taken: actionTaken, 
          official_reason: officialReason,
          internal_notes: internalNotes,
          admin_notes: internalNotes,
          suspend_duration_days: suspendDurationDays,
          apply_enforcement: applyEnforcement 
        })
      });
      if (res.ok) {
        showToast('Tindakan moderasi berhasil diterapkan dan audit trail tercatat', 'success');
        apiClient.invalidate();
        try {
          if (moderationModalReport?.store_slug) {
            localStorage.removeItem(`catavor_store_${moderationModalReport.store_slug.toLowerCase()}`);
          }
          localStorage.removeItem('catavor_settings');
        } catch {}
        await fetchReportsList(reportsPagination.page);
        if (canAccessCompliance) {
          try {
            const dormRes = await fetch('/api/admin/dormancy/metrics', { credentials: 'include' });
            if (dormRes.ok) {
              const dormData = await dormRes.json();
              setDormancyMetrics(dormData?.data || dormData || null);
            }
          } catch {}
        }
        handleDismissBannedConfirmModal();
        handleCloseModerationPage();
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData?.message) console.error('Update report error:', errData.message);
        showToast(errData?.message || 'Laporan gagal diperbaharui', 'error');
      }
    } catch (err) {
      console.error('Update report error:', err);
      showToast('Terjadi kesalahan saat memproses moderasi', 'error');
    } finally {
      setIsSubmittingModeration(false);
      isSubmittingModerationRef.current = false;
    }
  };

  const handleCopyReportWarning = (rep: any) => {
    if (!rep) return;
    const storeName = rep.store_title || rep.target_store_name || `Store #${rep.store_id || rep.target_store_id}`;
    const entityName = rep.target_type === 'item' ? (rep.item_name || 'Item') : storeName;
    const caseId = rep.report_number || `#RPT-${rep.id}`;
    const reason = rep.reason_label || rep.reason_category || 'Kepatuhan Etalase';
    const text = `[PERINGATAN RESMI KEPATUHAN CATAVOR]\nKasus: ${caseId}\nTarget: ${entityName} (${storeName})\nKategori: ${reason}\nCatatan: ${moderationNotes || rep.description || 'Pemeriksaan kepatuhan etalase'}\nStatus: ${moderationStatus.toUpperCase()}\nTindakan: ${moderationAction}\nTanggal: ${new Date().toLocaleString('id-ID')}`;
    navigator.clipboard.writeText(text);
    showToast('Format teks peringatan disalin ke clipboard', 'success');
  };

  const handleOpenModerationPage = async (report: any, pushToHistory = true) => {
    setActiveView('reports');
    setModerationModalReport(report);
    setModerationStatus(report.status === 'pending' ? 'investigating' : report.status);
    setModerationAction(report.action_taken || 'none');
    setModerationOfficialReason(report.official_reason || '');
    setModerationNotes(report.internal_notes || report.admin_notes || '');
    setModerationSuspendDays(report.suspend_duration_days || 7);
    setReportActiveEvidence([]);
    setReportPriorHistory([]);
    if (pushToHistory) {
      const reportRef = report.report_number || report.id;
      updatePlatformUrl('reports', null, null, null, reportRef);
    }
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }

    // Fetch rich investigation detail & audit trail
    if (token && report.id) {
      setIsLoadingReportDetail(true);
      try {
        const res = await fetch(`/api/admin/reports/${report.id}`, {
          credentials: 'include'
        });
        if (res.ok) {
          const d = await res.json();
          if (d.data) {
            setModerationModalReport(d.data);
            setModerationStatus(d.data.status === 'pending' ? 'investigating' : d.data.status);
            setModerationAction(d.data.action_taken || 'none');
            setModerationOfficialReason(d.data.official_reason || '');
            setModerationNotes(d.data.internal_notes || d.data.admin_notes || '');
            setModerationSuspendDays(d.data.suspend_duration_days || 7);
          }
          const activeEv = d.active_reports || d.active_evidence;
          if (Array.isArray(activeEv)) {
            setReportActiveEvidence(activeEv);
          }
          const priorHist = d.history_reports || d.prior_history;
          if (Array.isArray(priorHist)) {
            setReportPriorHistory(priorHist);
          }
        }
      } catch (err) {
        console.error('Failed to fetch report detail', err);
      } finally {
        setIsLoadingReportDetail(false);
      }
    }
  };

  useLayoutEffect(() => {
    fetchReportsListRef.current = fetchReportsList;
    handleOpenTicketChatRef.current = handleOpenTicketChat;
    handleOpenModerationPageRef.current = handleOpenModerationPage;
  });

  const handleCloseModerationPage = () => {
    handleDismissBannedConfirmModal();
    setModerationModalReport(null);
    setReportActiveEvidence([]);
    setReportPriorHistory([]);
    updatePlatformUrl('reports', null, null, null, null);
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  // Helper: Normalize & Describe Subscription Order Payment Configuration (100% Parity Across Devices)
  const describeSubscriptionOrder = (o: any) => {
    const rawStatus = (o?.payment_status || o?.status || 'pending').toLowerCase();
    const isPending = rawStatus === 'pending' || rawStatus === 'pending_verification';
    const isActive = rawStatus === 'paid' || rawStatus === 'active';
    const isRejected = rawStatus === 'rejected' || rawStatus === 'expired' || rawStatus === 'cancelled' || rawStatus === 'failed';

    const finalAmount = Number(o?.final_amount ?? o?.amount ?? o?.price ?? 0);
    const originalAmount = Number(o?.original_amount ?? finalAmount);
    const discountAmount = Number(o?.discount_amount ?? 0);
    const uniqueCode = Number(o?.unique_code ?? 0);
    const couponCode = (o?.coupon_code || '').trim();
    const methodRaw = (o?.payment_method || '').toLowerCase().trim();
    const gatewayProvider = (o?.gateway_provider || '').toLowerCase().trim();
    const gatewayRef = (o?.gateway_reference || '').trim();
    const gatewayLink = (o?.gateway_payment_link || '').trim();
    const gatewayRawResponse = formatGatewayResponse(o?.gateway_raw_response);
    const configType = paymentChannel(o);

    const subChannelLabel =
      configType === 'coupon_free'
        ? 'Aktivasi Instan via Kupon Gratis 100%'
        : configType === 'gateway_aulaa'
          ? methodRaw.includes('va')
            ? 'Virtual Account (Aulaa Gateway)'
            : methodRaw.includes('ewallet')
              ? 'E-Wallet / Dompet Digital (Aulaa Gateway)'
              : methodRaw === 'cc' || methodRaw.includes('card')
                ? 'Kartu Kredit / Debit (Aulaa Gateway)'
                : 'QRIS Dinamis Instan (Aulaa Gateway)'
          : configType === 'manual_qris'
            ? `QRIS Statis Merchant (${googleSettings.payment_qris_manual_merchant || 'Catavor Official Merchant'})`
            : `Transfer Rekening Bank (${googleSettings.payment_bank_name || 'Bank BCA'} - ${googleSettings.payment_bank_account || '8720192831'})`;

    const configBadge =
      configType === 'gateway_aulaa'
        ? {
            key: 'gateway_aulaa' as const,
            label: 'AULAA PAYMENT GATEWAY',
            shortLabel: 'Aulaa Gateway',
            modeDesc: 'Otomatis via Webhook & API Aulaa.co',
            color: isDark ? '#38bdf8' : '#0369a1',
            bg: 'rgba(56, 189, 248, 0.14)',
            border: 'rgba(56, 189, 248, 0.35)'
          }
        : configType === 'manual_qris'
          ? {
              key: 'manual_qris' as const,
              label: 'QRIS MERCHANT MANUAL',
              shortLabel: 'QRIS Manual',
              modeDesc: 'Verifikasi Bukti Scan QRIS Statis (Nominal Pas)',
              color: isDark ? '#a78bfa' : '#7c3aed',
              bg: 'rgba(139, 92, 246, 0.14)',
              border: 'rgba(139, 92, 246, 0.35)'
            }
          : configType === 'coupon_free'
            ? {
                key: 'coupon_free' as const,
                label: 'KUPON GRATIS 100%',
                shortLabel: 'Kupon Gratis',
                modeDesc: 'Bebas Biaya Tagihan (Rp 0)',
                color: isDark ? '#34d399' : '#047857',
                bg: 'rgba(16, 185, 129, 0.14)',
                border: 'rgba(16, 185, 129, 0.35)'
              }
            : {
                key: 'manual_bank' as const,
                label: 'TRANSFER BANK MANUAL',
                shortLabel: 'Transfer Bank',
                modeDesc: 'Verifikasi Mutasi Rekening & Kode Unik',
                color: isDark ? '#fbbf24' : '#92400e',
                bg: 'rgba(245, 158, 11, 0.14)',
                border: 'rgba(245, 158, 11, 0.35)'
              };

    const isGatewayUninitialized = configType === 'gateway_aulaa' && isPending && !gatewayRef && !gatewayLink;
    const isGatewayAwaitingCustomer = configType === 'gateway_aulaa' && isPending && !isGatewayUninitialized;
    const statusMeta =
      isGatewayUninitialized
        ? {
            label: 'SESI GATEWAY GAGAL TERBENTUK',
            shortLabel: 'Sesi Gateway Gagal',
            color: isDark ? '#fca5a5' : '#dc2626',
            bg: 'rgba(239, 68, 68, 0.14)',
            border: 'rgba(239, 68, 68, 0.38)'
          }
        : rawStatus === 'pending_verification'
          ? {
              label: 'MENUNGGU VERIFIKASI BUKTI',
              shortLabel: 'Verifikasi Bukti',
              color: isDark ? '#38bdf8' : '#0369a1',
              bg: 'rgba(56, 189, 248, 0.15)',
              border: 'rgba(56, 189, 248, 0.35)'
            }
          : isGatewayAwaitingCustomer
            ? {
                label: 'MENUNGGU PEMBAYARAN DI AULAA',
                shortLabel: 'Menunggu Aulaa',
                color: isDark ? '#fbbf24' : '#92400e',
                bg: 'rgba(245, 158, 11, 0.15)',
                border: 'rgba(245, 158, 11, 0.35)'
              }
            : isPending
              ? {
                  label: 'MENUNGGU PEMBAYARAN',
                  shortLabel: 'Pending Bayar',
                  color: isDark ? '#facc15' : '#92400e',
                  bg: 'rgba(250, 204, 21, 0.15)',
                  border: 'rgba(250, 204, 21, 0.35)'
                }
          : isActive
            ? {
                label: 'LUNAS & PAKET AKTIF',
                shortLabel: 'Aktif / Lunas',
                color: isDark ? '#34d399' : '#047857',
                bg: 'rgba(16, 185, 129, 0.15)',
                border: 'rgba(16, 185, 129, 0.35)'
              }
            : rawStatus === 'expired'
              ? {
                  label: 'KEDALUWARSA',
                  shortLabel: 'Kedaluwarsa',
                  color: isDark ? '#cbd5e1' : '#475569',
                  bg: 'rgba(148, 163, 184, 0.15)',
                  border: 'rgba(148, 163, 184, 0.35)'
                }
              : rawStatus === 'failed'
                ? {
                    label: 'PEMBAYARAN GAGAL',
                    shortLabel: 'Gagal Bayar',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                    bg: 'rgba(239, 68, 68, 0.15)',
                    border: 'rgba(239, 68, 68, 0.35)'
                  }
                : rawStatus === 'cancelled' || rawStatus === 'canceled'
                  ? {
                      label: 'DIBATALKAN',
                      shortLabel: 'Dibatalkan',
                      color: isDark ? '#cbd5e1' : '#475569',
                      bg: 'rgba(148, 163, 184, 0.15)',
                      border: 'rgba(148, 163, 184, 0.35)'
                    }
                  : {
                      label: 'DITOLAK / DIBATALKAN',
                      shortLabel: 'Ditolak',
                      color: isDark ? '#fca5a5' : '#b91c1c',
                      bg: 'rgba(239, 68, 68, 0.15)',
                      border: 'rgba(239, 68, 68, 0.35)'
                    };

    const planCode = (o?.plan_code || o?.plan_name || 'pro').toLowerCase();
    const planLabel =
      planCode === 'pro_yearly' || planCode.includes('year')
        ? 'PRO TAHUNAN (365 HARI)'
        : planCode === 'free'
          ? 'PAKET STARTER (FREE)'
          : 'PRO BULANAN (30 HARI)';

    const storeName = o?.store?.store_title || o?.store_name || (o?.store_id ? `Toko #${o.store_id}` : 'Merchant Catavor');
    const storeSlug = o?.store?.slug || o?.store_slug || '';
    const storeCategory = o?.store?.category || o?.store?.catalog_type || '';
    const customerName = o?.user?.name || o?.sender_account_name || o?.store?.owner_name || 'Pemilik Toko';
    const customerEmail = o?.user?.email || '';
    const rawCustomerWa = o?.sender_phone || o?.user?.whatsapp || o?.store?.whatsapp_number || '';
    const resolvedCustomerWa = resolveStoreDisplayWhatsApp(rawCustomerWa);
    const customerPhone = resolvedCustomerWa ? resolvedCustomerWa.displayText : '';
    const customerPhoneDigits = resolvedCustomerWa ? resolvedCustomerWa.cleanDigits : '';
    const senderAccountName = (o?.sender_account_name || '').trim();
    const senderPhone = (o?.sender_phone || '').trim();
    const notes = (o?.notes || '').trim();
    const rejectionReason = (o?.rejection_reason || '').trim();
    const orderNumber = o?.order_number || o?.invoice_number || `INV-SUB-${o?.id}`;
    const rawProof = (o?.payment_proof_url || o?.transfer_proof_url || '').trim();
    let proofUrl = '';
    if (rawProof) {
      const orderId = o?.id || o?.order_number;
      if (orderId) {
        proofUrl = `/api/admin/subscription/orders/${encodeURIComponent(String(orderId))}/proof`;
      } else if (rawProof.startsWith('blob:') || rawProof.startsWith('data:image/')) {
        proofUrl = rawProof;
      }
    }
    const approvedByName = o?.approved_by_user?.name || (o?.approved_by ? `Admin #${o.approved_by}` : '');

    return {
      rawStatus,
      isPending,
      isActive,
      isRejected,
      finalAmount,
      originalAmount,
      discountAmount,
      uniqueCode,
      couponCode,
      configType,
      subChannelLabel,
      configBadge,
      statusMeta,
      planCode,
      planLabel,
      storeName,
      storeSlug,
      storeCategory,
      customerName,
      customerEmail,
      customerPhone,
      customerPhoneDigits,
      senderAccountName,
      senderPhone,
      notes,
      rejectionReason,
      orderNumber,
      proofUrl,
      gatewayProvider: gatewayProvider || (configType === 'gateway_aulaa' ? 'aulaa' : 'manual'),
      gatewayRef,
      gatewayLink,
      gatewayRawResponse,
      isGatewayUninitialized,
      isGatewayAwaitingCustomer,
      approvedByName
    };
  };

  const [adminSyncFeedback, setAdminSyncFeedback] = useState<GatewaySyncFeedback | null>(null);

  // Sync Subscription Order Status with Aulaa Payment Gateway
  const handleSyncOrderWithAulaa = async (orderId: number) => {
    if (!orderId) return;
    setSyncingOrderId(orderId);
    setAdminSyncFeedback(null);
    try {
      const res = await fetch(`/api/admin/subscription/orders/${orderId}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json().catch(() => ({}));
      const updatedOrd = data.data || data.order;
      if (updatedOrd && selectedProofOrder && selectedProofOrder.id === orderId) {
        setSelectedProofOrder((prev: any) => (prev ? { ...prev, ...updatedOrd } : prev));
      }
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
        showToast(msg, isPaid || data.sync_action === 'session_created' ? 'success' : isFailed ? 'error' : 'info');
        await loadData();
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

  // Finance Order Status Update (Approve / Reject with Reason / Reset to Pending)
  const handleUpdateOrderStatus = async (orderId: number, status: 'active' | 'rejected' | 'pending_verification', reason?: string) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/subscription/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          reason: reason || undefined,
          rejection_reason: reason || undefined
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
        await loadData();
        setRejectingOrder(null);
        setRejectReasonInput('');
        setSelectedProofOrder(null);
      } else {
        showToast(data.message || 'Gagal memproses pembaruan status pesanan', 'error');
      }
    } catch {
      showToast('Kesalahan koneksi ke server', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Save Rekber Syariah Global Platform Settings
  const handleSaveRekberSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingSettings(true);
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
        },
      });
      uploadedRekberKey = resolvedLogo.uploadedKey;
      setPendingRekberLogo(null);
      setGoogleSettings(prev => ({ ...prev, rekber_logo_url: resolvedLogo.finalUrl }));

      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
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
        }),
      });
      if (res.ok) {
        showToast('Konfigurasi Rekber Syariah berhasil disimpan!', 'success');
        loadData();
      } else {
        if (uploadedRekberKey) {
          await rollbackUploadedStorageObject({ key: uploadedRekberKey, headers: authHeaders, apiBase: '/api/admin' });
        }
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan konfigurasi Rekber', 'error');
      }
    } catch (err: any) {
      if (uploadedRekberKey) {
        await rollbackUploadedStorageObject({ key: uploadedRekberKey, headers: authHeaders, apiBase: '/api/admin' });
      }
      showToast(err?.message || 'Kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetRekberDefaults = () => {
    setShowResetRekberConfirmModal(true);
  };

  const executeResetRekberDefaults = async () => {
    setShowResetRekberConfirmModal(false);
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings/rekber/reset-defaults', {
        method: 'POST',
        headers: {
        },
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
        loadData();
      } else {
        showToast('Gagal mereset konfigurasi Rekber', 'error');
      }
    } catch {
      showToast('Kesalahan jaringan saat reset', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  // Save Payment System Platform Settings
  const handleSavePaymentSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingSettings(true);
    let uploadedQrisKey = '';
    const authHeaders: Record<string, string> | undefined = undefined;
    try {
      const resolvedQris = await resolveOrUploadDeferredImage({
        currentValue: googleSettings.payment_qris_manual_image,
        staged: pendingQRISImage,
        uploadOpts: {
          endpoint: '/api/admin/storage/upload?category=platform_qris',
          headers: authHeaders,
          extraFields: { category: 'platform_qris' },
        },
      });
      uploadedQrisKey = resolvedQris.uploadedKey;
      setPendingQRISImage(null);
      setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: resolvedQris.finalUrl }));

      const payload = buildPaymentSettingsPayload(googleSettings, resolvedQris.finalUrl);
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSavedQrisImage(resolvedQris.finalUrl);
        try {
          localStorage.setItem('catavor_platform_settings_updated', String(Date.now()));
          window.dispatchEvent(new Event('catavor_platform_settings_updated'));
        } catch {}
        showToast('Konfigurasi sistem pembayaran berhasil disimpan!', 'success');
        loadData();
      } else {
        if (uploadedQrisKey) {
          await rollbackUploadedStorageObject({ key: uploadedQrisKey, headers: authHeaders, apiBase: '/api/admin' });
        }
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan konfigurasi sistem pembayaran', 'error');
      }
    } catch (err: any) {
      if (uploadedQrisKey) {
        await rollbackUploadedStorageObject({ key: uploadedQrisKey, headers: authHeaders, apiBase: '/api/admin' });
      }
      showToast(err?.message || 'Kesalahan jaringan saat menyimpan konfigurasi pembayaran', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestAulaaConnection = async () => {
    setIsTestingAulaa(true);
    setAulaaTestResult(null);
    try {
      const res = await fetch('/api/admin/payments/aulaa/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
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
    if (!file) return;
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
      setGoogleSettings(prev => ({
        ...prev,
        payment_qris_manual_image: staged.selection.previewUrl,
      }));
      showToast('Pratinjau QRIS diperbarui (klik Simpan untuk mengunggah & menerapkan)', 'info');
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

      const res = await fetch(url, {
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
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(code)}`, {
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
    try {
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(code)}/toggle`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || 'Status kupon berhasil diubah.', 'success');
        fetchCoupons();
      } else {
        showToast(data.message || 'Gagal mengubah status kupon.', 'error');
      }
    } catch {
      showToast('Gagal mengubah status kupon.', 'error');
    }
  };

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
      showToast('Pratinjau logo partner rekber siap! Klik Simpan untuk menerapkan.', 'info');
    } finally {
      setIsUploadingRekberLogo(false);
    }
  };

  const pendingReportsCount = Number(reportMetrics?.pending ?? 0);
  const actionRequiredTicketsCount = (ticketsMetrics && typeof ticketsMetrics.action_required === 'number' && ticketsMetrics.action_required > 0)
    ? ticketsMetrics.action_required
    : tickets.filter(t => (t.status === 'open' || t.status === 'waiting_agent')).length;
  const openTicketsCount = tickets.filter(t => t.status === 'open').length;
  const inProgressTicketsCount = ticketsMetrics.in_progress ?? tickets.filter(t => t.status === 'in_progress').length;
  const waitingUserTicketsCount = ticketsMetrics.waiting_user ?? tickets.filter(t => t.status === 'waiting_user').length;
  const urgentTicketsCount = ticketsMetrics.urgent ?? tickets.filter(t => (t.priority === 'urgent' || t.priority === 'high') && t.status !== 'resolved' && t.status !== 'closed').length;
  const resolvedTicketsCount = ticketsMetrics.resolved ?? tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
  const totalTicketsCount = ticketsMetrics.total ?? tickets.length;
  const pendingOrdersCount = financeSummary.pending;

  // Dynamic Triage Status Options for Support Tickets: strictly count > 0
  const supportTriageStatusOptions = useMemo(() => {
    const raw = [
      { value: 'all', label: 'Semua Status Tiket', count: totalTicketsCount },
      { value: 'action_required', label: 'Perlu Respon', count: actionRequiredTicketsCount },
      { value: 'in_progress', label: 'Diproses', count: inProgressTicketsCount },
      { value: 'waiting_user', label: 'Tunggu Merchant', count: waitingUserTicketsCount },
      { value: 'urgent', label: 'Urgent', count: urgentTicketsCount },
      { value: 'resolved', label: 'Selesai', count: resolvedTicketsCount }
    ];
    return raw.filter(opt => opt.value === 'all' || (opt.count && opt.count > 0));
  }, [totalTicketsCount, actionRequiredTicketsCount, inProgressTicketsCount, waitingUserTicketsCount, urgentTicketsCount, resolvedTicketsCount]);

  const activeTriageFilter: string = ticketPriorityFilter === 'urgent' ? 'urgent' : ticketsFilter;

  const handleTriageFilterChange = (val: string) => {
    if (val === 'urgent') {
      setTicketPriorityFilter('urgent');
      setTicketsFilter('all');
    } else {
      if (ticketPriorityFilter === 'urgent') {
        setTicketPriorityFilter('all');
      }
      setTicketsFilter(val as any);
    }
  };

  if (activeTriageFilter !== 'all' && activeTriageFilter !== 'open' && supportTriageStatusOptions.length > 0) {
    if (!supportTriageStatusOptions.some(opt => opt.value === activeTriageFilter)) {
      if (ticketPriorityFilter === 'urgent') {
        setTicketPriorityFilter('all');
      }
      if (ticketsFilter !== 'all') {
        setTicketsFilter('all');
      }
    }
  }

  // Auto-scroll chat stream to bottom when ticket is opened or new messages arrive
  const hasSelectedTicketForScroll = Boolean(selectedTicket);
  const selectedTicketScrollId = selectedTicket?.id ?? null;
  const selectedTicketScrollMsgCount = selectedTicket?.messages?.length ?? 0;
  useEffect(() => {
    void selectedTicketScrollId;
    void selectedTicketScrollMsgCount;
    if (hasSelectedTicketForScroll) {
      const timer = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
      return () => clearTimeout(timer);
    } else if (activeView !== 'support') {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } catch {
        window.scrollTo(0, 0);
      }
    }
  }, [activeView, hasSelectedTicketForScroll, selectedTicketScrollId, selectedTicketScrollMsgCount]);

  // Specialized Platform & System Management Modules on Dashboard Grid
  const dashboardGridItems = [
    {
      id: 'rbac' as ActiveView,
      title: 'Staf & RBAC',
      subtitle: 'Matriks & Izin Akses',
      icon: <Users size={20} />,
      color: isDark ? '#a5b4fc' : '#4338ca',
      bg: isDark ? 'rgba(99, 102, 241, 0.15)' : 'rgba(99, 102, 241, 0.1)',
      border: isDark ? 'rgba(99, 102, 241, 0.3)' : 'rgba(99, 102, 241, 0.25)',
      badge: 0,
      visible: canAccessRBAC
    },
    {
      id: 'stores' as ActiveView,
      title: 'Direktori Merchant',
      subtitle: 'Status Kepatuhan & Dormansi',
      icon: <Store size={20} />,
      color: '#3b82f6',
      bg: isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(59, 130, 246, 0.1)',
      border: isDark ? 'rgba(59, 130, 246, 0.3)' : 'rgba(59, 130, 246, 0.25)',
      badge: dormancyMetrics?.dormant_stores || 0,
      visible: canAccessCompliance
    },
        {
      id: 'market_intel' as ActiveView,
      title: 'Riset Pasar B2B',
      subtitle: 'Tren Hype & Demand Gap',
      icon: <TrendingUp size={20} />,
      color: '#10b981',
      bg: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
      border: isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.25)',
      badge: 0,
      visible: canAccessMarketIntel
    },
{
      id: 'monetization' as ActiveView,
      title: 'Monetisasi & Iklan',
      subtitle: 'Google AdSense & GA4',
      icon: <DollarSign size={20} />,
      color: '#eab308',
      bg: isDark ? 'rgba(234, 179, 8, 0.15)' : 'rgba(234, 179, 8, 0.1)',
      border: isDark ? 'rgba(234, 179, 8, 0.3)' : 'rgba(234, 179, 8, 0.25)',
      badge: 0,
      visible: canAccessMonetization
    },
    {
      id: 'broadcast' as ActiveView,
      title: 'Siaran Broadcast',
      subtitle: 'Notifikasi Massal Pengguna',
      icon: <Megaphone size={20} />,
      color: '#f59e0b',
      bg: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.1)',
      border: isDark ? 'rgba(245, 158, 11, 0.3)' : 'rgba(245, 158, 11, 0.25)',
      badge: 0,
      visible: canAccessBroadcast
    },
    {
      id: 'automation' as ActiveView,
      title: 'Mesin Otomatisasi',
      subtitle: 'Status, jadwal, dan riwayat pekerjaan',
      icon: <Bot size={20} />,
      color: '#38bdf8',
      bg: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.1)',
      border: isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(56, 189, 248, 0.25)',
      badge: 0,
      visible: canAccessAutomation
    },
    {
      id: 'telegram' as ActiveView,
      title: 'Bot Telegram',
      subtitle: 'Multi-bot, grup/topik & antrean anti-spam',
      icon: <Send size={20} />,
      color: '#0284c7',
      bg: isDark ? 'rgba(2, 132, 199, 0.16)' : 'rgba(2, 132, 199, 0.1)',
      border: isDark ? 'rgba(2, 132, 199, 0.34)' : 'rgba(2, 132, 199, 0.25)',
      badge: 0,
      visible: canAccessTelegram
    },
    {
      id: 'master_data' as ActiveView,
      title: 'Master Data & Konten',
      subtitle: 'Perusahaan, FAQ, Branding & Kebijakan',
      icon: <Database size={20} />,
      color: '#38bdf8',
      bg: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.1)',
      border: isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(56, 189, 248, 0.25)',
      badge: 0,
      visible: canAccessMasterData
    },
    {
      id: 'audit' as ActiveView,
      title: 'Audit Trail',
      subtitle: 'Log Aktivitas Platform',
      icon: <Activity size={20} />,
      color: '#64748b',
      bg: isDark ? 'rgba(100, 116, 139, 0.15)' : 'rgba(100, 116, 139, 0.1)',
      border: isDark ? 'rgba(100, 116, 139, 0.3)' : 'rgba(100, 116, 139, 0.25)',
      badge: 0,
      visible: canAccessAudit
    }
  ].filter(item => item.visible);

  // Cek apakah user sedang berada di sub-halaman/modul sekunder atau detail percakapan
  const isSubPage = 
    !['dashboard', 'reports', 'support', 'finance'].includes(activeView) ||
    (activeView === 'support' && Boolean(selectedTicket)) ||
    (activeView === 'finance' && Boolean(selectedProofOrder));

  // =========================================================================
  // DYNAMIC CONTEXTUAL HEADER CONFIGURATION (Industry Standard Best Practice)
  // =========================================================================
  type HeaderMenuDataItem = Omit<ContextualMenuItem, 'onClick'>;
  type HeaderMenuDataConfig = Omit<ContextualHeaderConfig, 'items' | 'primaryAction'> & {
    items: HeaderMenuDataItem[];
  };

  const handleHeaderMenuItemClick = (itemId: string) => {
    switch (itemId) {
      case 'refresh':
        loadData();
        showToast('Data platform berhasil diperbarui', 'success');
        break;
      case 'refresh_domains':
        window.dispatchEvent(new CustomEvent('catavor:refresh-domains'));
        showToast('Data whitelist domain diperbarui', 'success');
        break;
      case 'refresh_templates':
        loadData();
        showToast('Daftar template CS diperbarui', 'success');
        break;
      case 'refresh_master':
        loadData();
        showToast('Data master berhasil disegarkan', 'success');
        break;
      case 'resolve_ticket':
        if (selectedTicket) handleUpdateTicketStatus(selectedTicket.id, 'resolved');
        break;
      case 'close_ticket':
        if (selectedTicket) handleUpdateTicketStatus(selectedTicket.id, 'closed');
        break;
      case 'copy_ticket_info':
        if (selectedTicket) {
          const text = `Tiket #${selectedTicket.ticket_number || selectedTicket.id} - ${getStoreDisplayName(selectedTicket)}: ${selectedTicket.subject || ''}`;
          navigator.clipboard.writeText(text);
          showToast('Info tiket disalin ke clipboard', 'success');
        }
        break;
      case 'manage_templates':
      case 'canned_templates':
        handleSwitchView('master_data', 'templates');
        break;
      case 'close_chat':
        handleCloseTicketChat();
        break;
      case 'refresh_tickets':
        loadData();
        showToast('Daftar tiket helpdesk diperbarui', 'success');
        break;
      case 'copy_stats': {
        const summary = `Ringkasan Helpdesk: ${tickets.length} total tiket, ${urgentTicketsCount} tiket prioritas tinggi.`;
        navigator.clipboard.writeText(summary);
        showToast('Ringkasan disalin', 'success');
        break;
      }
      case 'approve_payment':
        if (selectedProofOrder) handleUpdateOrderStatus(selectedProofOrder.id, 'active');
        break;
      case 'reject_payment':
        if (selectedProofOrder) {
          const desc = describeSubscriptionOrder(selectedProofOrder);
          setRejectingOrder(selectedProofOrder);
          setRejectReasonInput(desc.rejectionReason || '');
        }
        break;
      case 'reset_pending':
        if (selectedProofOrder) handleUpdateOrderStatus(selectedProofOrder.id, 'pending_verification');
        break;
      case 'sync_aulaa':
        if (selectedProofOrder) handleSyncOrderWithAulaa(selectedProofOrder.id);
        break;
      case 'copy_order_info':
        if (selectedProofOrder) {
          const desc = describeSubscriptionOrder(selectedProofOrder);
          const text = `Invoice: ${desc.orderNumber}\nToko: ${desc.storeName}\nSistem Pembayaran: ${desc.configBadge.label} (${desc.subChannelLabel})\nNominal: Rp ${desc.finalAmount.toLocaleString('id-ID')}`;
          navigator.clipboard.writeText(text);
          showToast('Detail pesanan disalin', 'success');
        }
        break;
      case 'close_proof':
        setSelectedProofOrder(null);
        break;
      case 'refresh_finance':
        loadData();
        showToast('Data keuangan berhasil diperbarui', 'success');
        break;
      case 'copy_finance_summary': {
        const summary = `Keuangan Platform: ${pendingOrdersCount} pesanan menunggu verifikasi bukti transfer.`;
        navigator.clipboard.writeText(summary);
        showToast('Ringkasan keuangan disalin', 'success');
        break;
      }
      case 'refresh_broadcast':
        setBroadcastRefreshRev(n => n + 1);
        showToast('Riwayat siaran diperbarui', 'success');
        break;
      case 'refresh_stores':
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('catavor:refresh-stores'));
        }
        loadData();
        showToast('Data direktori merchant diperbarui', 'success');
        break;
      case 'copy_stores_summary': {
        const summary = `Ringkasan Merchant: ${dormancyMetrics?.active_stores || 1} aktif, ${dormancyMetrics?.dormant_stores || 0} dorman.`;
        navigator.clipboard.writeText(summary);
        showToast('Ringkasan merchant disalin', 'success');
        break;
      }
      case 'refresh_reports':
        loadData();
        showToast('Antrean laporan pengaduan diperbarui', 'success');
        break;
      case 'copy_reports_summary': {
        const summary = `Laporan: ${pendingReportsCount} laporan pending butuh investigasi.`;
        navigator.clipboard.writeText(summary);
        showToast('Ringkasan laporan disalin', 'success');
        break;
      }
      case 'refresh_rbac':
        loadData();
        showToast('Matriks izin staf diperbarui', 'success');
        break;
      case 'refresh_monetization':
        loadData();
        showToast('Pengaturan monetisasi disegarkan', 'success');
        break;
      case 'refresh_automation':
        setAutomationRevision(n => n + 1);
        break;
      case 'refresh_telegram':
        setTelegramRevision(n => n + 1);
        showToast('Konfigurasi dan antrean Bot Telegram diperbarui', 'success');
        break;
      case 'refresh_audit':
        fetchAuditLogs(1);
        showToast('Log audit berhasil diperbarui', 'success');
        break;
      case 'refresh_branding':
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('catavor:refresh-branding'));
        }
        showToast('Pengaturan branding diperbarui', 'success');
        break;
      case 'refresh_generic':
      default:
        loadData();
        showToast('Data modul berhasil diperbarui', 'success');
        break;
    }
  };

  const buildHeaderConfig = (): HeaderMenuDataConfig => {
    // 1. DASHBOARD OVERVIEW
    if (activeView === 'dashboard') {
      return {
        showMenu: true,
        title: 'Ringkasan Platform',
        subtitle: 'Pusat kendali & metrik ekosistem Catavor',
        items: [
          {
            id: 'refresh',
            label: 'Segarkan Data Platform',
            description: 'Sinkronisasi metrik, tiket & pesanan',
            icon: <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 2. MASTER DATA VIEW
    if (activeView === 'master_data') {
      if (masterSubView === 'domains') {
        return {
          showMenu: true,
          title: 'Master Domain Aman',
          subtitle: 'Whitelist & proteksi URL ekosistem',
          items: [
            {
              id: 'refresh_domains',
              label: 'Segarkan Data Whitelist',
              description: 'Muat ulang daftar domain dari server',
              icon: <RefreshCw size={18} />,
              iconBg: 'rgba(56, 189, 248, 0.15)',
              iconColor: '#38bdf8'
            }
          ],
          includeGlobalUtilities: true
        };
      }

      if (masterSubView === 'templates') {
        return {
          showMenu: true,
          title: 'Template Pesan Cepat CS',
          subtitle: 'Katalog respon cepat helpdesk',
          items: [
            {
              id: 'refresh_templates',
              label: 'Segarkan Template CS',
              description: 'Sinkronisasi template dari server',
              icon: <RefreshCw size={18} />,
              iconBg: 'rgba(16, 185, 129, 0.15)',
              iconColor: '#10b981'
            }
          ],
          includeGlobalUtilities: true
        };
      }

      // Default: masterSubView === 'menu'
      return {
        showMenu: true,
        title: 'Pusat Master Data',
        subtitle: 'Konfigurasi & standarisasi platform',
        items: [
          {
            id: 'refresh_master',
            label: 'Segarkan Data Master',
            description: 'Perbarui status entitas master',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 3. SUPPORT HELPDESK VIEW
    if (activeView === 'support') {
      if (selectedTicket) {
        return {
          showMenu: true,
          title: `Tiket #${selectedTicket.ticket_number || ('TCK-' + selectedTicket.id)}`,
          subtitle: `${getStoreDisplayName(selectedTicket)} • Status: ${formatTicketStatusLabel(selectedTicket.status)}`,
          items: [
            ...(canReplySupport && selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' ? [{
              id: 'resolve_ticket',
              label: 'Tandai Tiket Selesai',
              description: 'Ubah status ke Resolved (Teratasi)',
              icon: <CheckCircle2 size={18} />,
              iconBg: 'rgba(16, 185, 129, 0.15)',
              iconColor: '#10b981'
            }] : []),
            ...(canReplySupport && selectedTicket.status !== 'closed' ? [{
              id: 'close_ticket',
              label: 'Tutup Tiket Permanen',
              description: 'Kunci tiket dan akhiri percakapan',
              icon: <XCircle size={18} />,
              iconBg: 'rgba(239, 68, 68, 0.15)',
              iconColor: '#ef4444'
            }] : []),
            {
              id: 'copy_ticket_info',
              label: 'Salin Nomor & Info Tiket',
              description: 'Salin nomor tiket ke papan klip',
              icon: <Copy size={18} />,
              iconBg: 'rgba(56, 189, 248, 0.15)',
              iconColor: '#38bdf8'
            },
            {
              id: 'manage_templates',
              label: 'Kelola Template Pesan CS',
              description: 'Atur shortcut pesan tanggapan cepat',
              icon: <Zap size={18} />,
              iconBg: 'rgba(245, 158, 11, 0.15)',
              iconColor: '#f59e0b'
            },
            {
              id: 'close_chat',
              label: 'Tutup Obrolan (Kembali)',
              description: 'Kembali ke daftar tiket helpdesk',
              icon: <ArrowLeft size={18} />,
              iconBg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.06)',
              iconColor: theme.textPrimary
            }
          ],
          includeGlobalUtilities: false
        };
      }

      return {
        showMenu: true,
        title: 'Opsi Helpdesk Tiket',
        subtitle: 'Layanan dukungan & penanganan merchant',
        items: [
          {
            id: 'refresh_tickets',
            label: 'Segarkan Daftar Tiket',
            description: 'Periksa pembaruan tiket merchant',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          },
          {
            id: 'canned_templates',
            label: 'Katalog Template Cepat CS',
            description: 'Kelola balasan cepat respon tiket',
            icon: <Zap size={18} />,
            iconBg: 'rgba(245, 158, 11, 0.15)',
            iconColor: '#f59e0b'
          },
          {
            id: 'copy_stats',
            label: 'Salin Ringkasan Helpdesk',
            description: 'Salin rekap jumlah tiket aktif & respon',
            icon: <Copy size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 4. FINANCE VIEW
    if (activeView === 'finance') {
      if (selectedProofOrder) {
        const desc = describeSubscriptionOrder(selectedProofOrder);
        return {
          showMenu: true,
          title: `Pesanan #${desc.orderNumber}`,
          subtitle: `${desc.storeName} • Rp ${desc.finalAmount.toLocaleString('id-ID')}`,
          items: [
            ...(canManageFinance && !desc.isActive && !desc.isRejected ? [
              {
                id: 'approve_payment',
                label: 'Terima & Aktifkan Paket',
                description: 'Verifikasi pembayaran & aktifkan langganan merchant',
                icon: <CheckCircle2 size={18} />,
                iconBg: 'rgba(16, 185, 129, 0.15)',
                iconColor: '#10b981'
              }
            ] : []),
            ...(canManageFinance && !desc.isRejected ? [
              {
                id: 'reject_payment',
                label: 'Tolak / Batalkan Pesanan',
                description: 'Batalkan pesanan & kirim catatan alasan penolakan',
                icon: <AlertTriangle size={18} />,
                iconBg: 'rgba(239, 68, 68, 0.15)',
                iconColor: '#ef4444',
                isDestructive: true
              }
            ] : []),
            ...(canManageFinance && !desc.isPending ? [
              {
                id: 'reset_pending',
                label: 'Kembalikan ke Antrean Pending',
                description: 'Ubah kembali status transaksi menjadi menunggu verifikasi',
                icon: <RotateCcw size={18} />,
                iconBg: 'rgba(245, 158, 11, 0.15)',
                iconColor: '#f59e0b'
              }
            ] : []),
            ...(desc.configType === 'gateway_aulaa' ? [
              {
                id: 'sync_aulaa',
                label: 'Sinkronisasi Status Aulaa',
                description: 'Cek pembaruan pembayaran real-time dari gateway Aulaa',
                icon: <RefreshCw size={18} />,
                iconBg: 'rgba(56, 189, 248, 0.15)',
                iconColor: '#38bdf8'
              }
            ] : []),
            {
              id: 'copy_order_info',
              label: 'Salin Detail Pesanan',
              description: 'Salin rincian nomor invoice, metode & nominal tagihan',
              icon: <Copy size={18} />,
              iconBg: 'rgba(56, 189, 248, 0.15)',
              iconColor: '#38bdf8'
            },
            {
              id: 'close_proof',
              label: 'Tutup Detail Verifikasi',
              description: 'Kembali ke daftar antrean keuangan',
              icon: <ArrowLeft size={18} />,
              iconBg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.06)',
              iconColor: theme.textPrimary
            }
          ],
          includeGlobalUtilities: false
        };
      }

      return {
        showMenu: true,
        title: 'Opsi Keuangan Platform',
        subtitle: 'Pesanan langganan & verifikasi transfer',
        items: [
          {
            id: 'refresh_finance',
            label: 'Segarkan Data Keuangan',
            description: 'Sinkronkan transaksi dan bukti transfer',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          },
          {
            id: 'copy_finance_summary',
            label: 'Salin Ringkasan Order',
            description: 'Salin ringkasan pesanan pending & aktif',
            icon: <Copy size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 5. BROADCAST VIEW
    if (activeView === 'broadcast') {
      if (broadcastSubViewState === 'create') {
        return {
          showMenu: false,
          title: 'Buat Siaran',
          subtitle: 'Pengumuman platform baru',
          items: []
        };
      }

      return {
        showMenu: true,
        title: 'Siaran Platform',
        subtitle: 'Pengumuman & lifecycle notifikasi merchant',
        items: [
          {
            id: 'refresh_broadcast',
            label: 'Segarkan Riwayat Siaran',
            description: 'Muat data keterbacaan siaran terbaru',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 6. STORES VIEW
    if (activeView === 'stores') {
      return {
        showMenu: true,
        title: 'Tata Kelola Merchant',
        subtitle: 'Kepatuhan & direktori merchant',
        items: [
          {
            id: 'refresh_stores',
            label: 'Segarkan Data Merchant',
            description: 'Perbarui data merchant dan dormansi',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          },
          {
            id: 'copy_stores_summary',
            label: 'Salin Ringkasan Merchant',
            description: 'Rekap merchant aktif dan status dorman',
            icon: <Copy size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 7. REPORTS VIEW
    if (activeView === 'reports') {
      return {
        showMenu: true,
        title: 'Moderasi & Pengaduan',
        subtitle: 'Penanganan laporan pelanggaran konten',
        items: [
          {
            id: 'refresh_reports',
            label: 'Segarkan Laporan Masuk',
            description: 'Periksa antrean laporan pengaduan baru',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          },
          {
            id: 'copy_reports_summary',
            label: 'Salin Ringkasan Laporan',
            description: 'Rekap laporan yang memerlukan tindakan',
            icon: <Copy size={18} />,
            iconBg: 'rgba(239, 68, 68, 0.15)',
            iconColor: '#ef4444'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 8. RBAC VIEW
    if (activeView === 'rbac') {
      return {
        showMenu: true,
        title: 'Kelola Staf & Hak Akses',
        subtitle: 'Matriks izin & keamanan tim pengelola',
        items: [
          {
            id: 'refresh_rbac',
            label: 'Segarkan Matriks Izin Staf',
            description: 'Sinkronisasi daftar staf dan role',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 9. MONETIZATION VIEW
    if (activeView === 'monetization') {
      return {
        showMenu: true,
        title: 'Opsi Monetisasi Platform',
        subtitle: 'Konfigurasi Google AdSense & GA4',
        items: [
          {
            id: 'refresh_monetization',
            label: 'Segarkan Konfigurasi Iklan',
            description: 'Muat ulang script dan status penempatan',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 10. AUTOMATION VIEW
    if (activeView === 'automation') {
      return {
        showMenu: true,
        title: 'Automasi Platform',
        subtitle: 'Bot pemeliharaan & cron jobs',
        items: [
          {
            id: 'refresh_automation',
            label: 'Segarkan Status Bot & Pekerja',
            description: 'Muat log automasi background terbaru',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 10B. BOT TELEGRAM VIEW
    if (activeView === 'telegram') {
      return {
        showMenu: true,
        title: 'Bot Telegram & Anti-Spam',
        subtitle: 'Multi-bot, grup/topik, dan log antrean database',
        items: [
          {
            id: 'refresh_telegram',
            label: 'Segarkan Antrean & Bot Telegram',
            description: 'Muat ulang log outbox dan status pengiriman',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 11. AUDIT TRAIL VIEW
    if (activeView === 'audit') {
      return {
        showMenu: true,
        title: 'Log Audit Sistem',
        subtitle: 'Catatan aktivitas keamanan & riwayat admin',
        items: [
          {
            id: 'refresh_audit',
            label: 'Segarkan Log Audit Terbaru',
            description: 'Sinkronisasi aktivitas admin teranyar',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 12. BRANDING & LOGO PLATFORM VIEW
    if (activeView === 'branding') {
      return {
        showMenu: true,
        title: 'Branding & Logo Platform',
        subtitle: 'Logo Header, Favicon & Header Email',
        items: [
          {
            id: 'refresh_branding',
            label: 'Segarkan Pengaturan Branding',
            description: 'Muat ulang slot logo platform dari server',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(2, 132, 199, 0.15)',
            iconColor: '#0284c7'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // Fallback for any other subpage
    return {
      showMenu: true,
      title: 'Opsi Modul',
      subtitle: 'Pengaturan & tindakan modul',
      items: [
        {
          id: 'refresh_generic',
          label: 'Segarkan Data Modul',
          description: 'Sinkronkan data dengan server',
          icon: <RefreshCw size={18} />,
          iconBg: 'rgba(56, 189, 248, 0.15)',
          iconColor: '#38bdf8'
        }
      ],
      includeGlobalUtilities: true
    };
  };

  const headerConfig = buildHeaderConfig();

  return (
    <PlatformAdminShell
      currentUser={currentUser}
      roleSlug={roleSlug}
      roleBadge={roleBadge}
      activeView={activeView}
      onSwitchView={handleSwitchView}
      canAccessRBAC={canAccessRBAC}
      canAccessCompliance={canAccessCompliance}
      canAccessSupport={canAccessSupport}
      canAccessFinance={canAccessFinance}
      canAccessMonetization={canAccessMonetization}
      canAccessBroadcast={canAccessBroadcast}
      canAccessAutomation={canAccessAutomation}
      canAccessTelegram={canAccessTelegram}
      canAccessAudit={canAccessAudit}
      canAccessMasterData={canAccessMasterData}
      canAccessPolicies={canManageSystemSettings}
      canAccessMarketIntel={canAccessMarketIntel}
      pendingReportsCount={pendingReportsCount}
      urgentTicketsCount={urgentTicketsCount}
      actionRequiredTicketsCount={actionRequiredTicketsCount}
      pendingOrdersCount={pendingOrdersCount}
      isDark={isDark}
      toggleTheme={toggleTheme}
      onLogout={onLogout}
      onRefresh={
        activeView === 'broadcast' && broadcastSubViewState !== 'list'
          ? undefined
          : () => {
              if (activeView === 'broadcast') {
                setBroadcastRefreshRev((n) => n + 1);
                showToast('Daftar siaran berhasil diperbarui', 'success');
              } else if (activeView === 'telegram') {
                setTelegramRevision((n) => n + 1);
                showToast('Data Bot Telegram dan antrean diperbarui', 'success');
              } else if (activeView === 'branding') {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('catavor:refresh-branding'));
                }
                showToast('Konfigurasi branding dimuat ulang', 'success');
              } else {
                loadData();
                showToast('Data platform berhasil diperbarui', 'success');
              }
            }
      }
      isRefreshing={loading}
      headerAction={
        <PlatformNotificationBell
          device="desktop"
          isDark={isDark}
          refreshSignal={platformNotifRefreshSignal}
          onNavigateSubTab={(sub) => {
            if (sub === 'finance' && canAccessFinance) handleSwitchView('finance', 'orders');
            else if (sub === 'support' && canAccessSupport) handleSwitchView('support');
          }}
        />
      }
    >
      <div
        className={`catavor-platform-portal ${isDark ? 'portal-dark' : 'portal-light'}`}
        data-portal-theme={isDark ? 'dark' : 'light'}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
          width: '100%',
          backgroundColor: 'transparent',
          color: theme.textPrimary,
          padding: 0,
          fontFamily: "'Plus Jakarta Sans', sans-serif",
          minHeight: 'auto',
          boxSizing: 'border-box'
        }}
      >
      {/* Toast Notification */}
      {toastMsg && (
        <div role="status" aria-live="polite" style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 99999,
          padding: '0.58rem 1rem',
          borderRadius: '1.15rem',
          backgroundColor: toastMsg.type === 'success' ? '#047857' : toastMsg.type === 'error' ? '#dc2626' : '#2563eb',
          color: '#ffffff',
          fontSize: '0.78rem',
          fontWeight: 700,
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          maxWidth: 'min(92vw, 480px)',
          width: 'max-content',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          animation: 'fadeInDown 0.25s ease-out'
        }}>
          {toastMsg.type === 'success' ? <CheckCircle2 size={15} style={{ flexShrink: 0 }} /> : toastMsg.type === 'error' ? <AlertTriangle size={15} style={{ flexShrink: 0 }} /> : <AlertCircle size={15} style={{ flexShrink: 0 }} />}
          <span style={{ whiteSpace: 'normal', lineHeight: 1.3, overflowWrap: 'break-word', textAlign: 'left' }}>{toastMsg.text}</span>
        </div>
      )}


      {/* ========================================================================= */}
      {/* 1. EXECUTIVE MASTER HEADER (When on Dashboard Menu)                       */}
      {/* ========================================================================= */}
      

      {/* ========================================================================= */}
      {/* 2. DEDICATED EXCLUSIVE SUBPAGE HEADER (When in a specific sub-module)       */}
      {/* Redundant on Desktop and Tablet since PlatformAdminShell provides top bar. */}
      {/* ========================================================================= */}
      

      {/* ========================================================================= */}
      {/* 2.1 EXECUTIVE OPTIONS MENU BOTTOM SHEET (Consolidated Theme, Refresh, etc) */}
      {/* ========================================================================= */}
      {showOptionsMenu && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            animation: 'fadeIn 0.2s ease-out'
          }}
          onClick={() => {
            setShowOptionsMenu(false);
            setSheetDragY(0);
          }}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseMove={handleTouchMove}
          onMouseUp={handleTouchEnd}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu opsi portal"
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              borderTopLeftRadius: '1.6rem',
              borderTopRightRadius: '1.6rem',
              borderTop: `1px solid ${theme.borderStrong}`,
              padding: '0.65rem 1.25rem 2.25rem 1.25rem',
              boxShadow: '0 -10px 40px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              transform: `translateY(${Math.max(0, sheetDragY)}px)`,
              transition: isDraggingSheet ? 'none' : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              animation: isDraggingSheet ? 'none' : 'slideUp 0.25s ease-out'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Interactive Drag Handle (Drag Up/Down to Dismiss) */}
            <div
              onTouchStart={handleTouchStart}
              onMouseDown={handleTouchStart}
              style={{
                width: '100%',
                padding: '0.35rem 0 0.65rem 0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isDraggingSheet ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.28)' : '#cbd5e1'
              }} />
            </div>

            {/* Header Sheet Title & Subtitle */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.45rem', borderBottom: `1px solid ${theme.border}` }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                  {headerConfig.title || 'Opsi Modul'}
                </h4>
                <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textSecondary }}>
                  {headerConfig.subtitle || 'Aksi dan utilitas modul'}
                </p>
              </div>
            </div>

            {/* Menu Options List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '70vh', overflowY: 'auto' }}>
              {/* Contextual Action Items */}
              {headerConfig.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    handleHeaderMenuItemClick(item.id);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '0.9rem',
                    backgroundColor: item.variant === 'danger' 
                      ? (isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.06)')
                      : theme.cardAlt,
                    border: item.variant === 'danger'
                      ? (isDark ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(239, 68, 68, 0.2)')
                      : `1px solid ${theme.border}`,
                    color: item.variant === 'danger' ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textPrimary,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '0.7rem',
                      backgroundColor: item.iconBg || (isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.1)'),
                      color: item.iconColor || (isDark ? '#38bdf8' : '#0369a1'),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {item.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.84rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.label}
                      </div>
                      {item.description && (
                        <div style={{ fontSize: '0.68rem', color: item.variant === 'danger' ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.description}
                        </div>
                      )}
                    </div>
                  </div>
                  {item.badge && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '999px', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', flexShrink: 0 }}>
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}

              {/* Global Utilities Divider & Items */}
              {headerConfig.includeGlobalUtilities !== false && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.4rem 0 0.1rem 0' }}>
                    <div style={{ height: '1px', flex: 1, backgroundColor: theme.border }} />
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.05em', color: theme.textMuted, textTransform: 'uppercase' }}>
                      Utilitas Eksekutif
                    </span>
                    <div style={{ height: '1px', flex: 1, backgroundColor: theme.border }} />
                  </div>

                  {/* Toggle Theme Mode */}
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      setShowOptionsMenu(false);
                      showToast(`Tema dialihkan ke mode ${isDark ? 'terang' : 'gelap'}`, 'info');
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '0.9rem',
                      backgroundColor: theme.cardAlt,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '0.7rem',
                        backgroundColor: isDark ? 'rgba(250, 204, 21, 0.15)' : 'rgba(250, 204, 21, 0.1)',
                        color: isDark ? '#facc15' : '#92400e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        {isDark ? <Sun size={18} /> : <Moon size={18} />}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                          {isDark ? 'Mode Terang (Light Mode)' : 'Mode Gelap (Dark Mode)'}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                          Ubah tampilan visual panel admin
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#38bdf8' }}>Ganti</span>
                  </button>

                  {/* Logout Action */}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOptionsMenu(false);
                        onLogout();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.75rem 0.9rem',
                        borderRadius: '0.9rem',
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.06)',
                        border: isDark ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(239, 68, 68, 0.2)',
                        color: '#ef4444',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '0.7rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          color: '#ef4444',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <LogOut size={18} />
                        </div>
                        <div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>Keluar Akun Admin</div>
                          <div style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                            Akhiri sesi pengelolaan platform
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: isDark ? '#fca5a5' : '#b91c1c' }}>Keluar</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. DASHBOARD VIEW: METRICS STRIP + 2-COLUMN APP CARD GRID (2x4 / 8 Cards) */}
      {/* ========================================================================= */}
      {activeView === 'dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Quick Metrics Strip */}
          {(canAccessCompliance || canAccessFinance || canAccessSupport) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.45rem' }}>
              {canAccessCompliance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Merchant</span>
                  <strong style={{ fontSize: '1.1rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 900 }}>{dormancyMetrics?.active_stores ?? 0}</strong>
                </div>
              )}
              {canAccessFinance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Order</span>
                  <strong style={{ fontSize: '1.1rem', color: isDark ? '#34d399' : '#047857', fontWeight: 900 }}>{financeSummary.total}</strong>
                </div>
              )}
              {canAccessCompliance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Laporan</span>
                  <strong style={{ fontSize: '1.1rem', color: pendingReportsCount > 0 ? (isDark ? '#fda4af' : '#be123c') : (isDark ? '#fbbf24' : '#92400e'), fontWeight: 900 }}>{reports.length}</strong>
                </div>
              )}
              {canAccessSupport && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Tiket</span>
                  <strong style={{ fontSize: '1.1rem', color: openTicketsCount > 0 ? (isDark ? '#22d3ee' : '#0e7490') : theme.textPrimary, fontWeight: 900 }}>{tickets.length}</strong>
                </div>
              )}
            </div>
          )}

          {/* Executive Operational Action Center / Perlu Tindakan Administrator */}
          <div style={{
            padding: '1rem 1.1rem',
            borderRadius: '1.25rem',
            backgroundColor: isDark ? 'rgba(30, 41, 59, 0.7)' : '#ffffff',
            border: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0)
              ? (isDark ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(239, 68, 68, 0.25)')
              : `1px solid ${theme.border}`,
            boxShadow: theme.cardShadow,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.8rem'
          }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.65rem',
                  backgroundColor: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0)
                    ? 'rgba(239, 68, 68, 0.15)'
                    : (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)'),
                  color: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0) ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#34d399' : '#047857'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {(pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0)
                    ? <AlertTriangle size={17} />
                    : <CheckCircle2 size={17} />}
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.2 }}>
                    Perlu Tindakan Administrator
                  </h4>
                  <span style={{ fontSize: '0.66rem', color: theme.textSecondary }}>
                    {(() => {
                      const gatedAlerts = (canAccessCompliance ? pendingReportsCount : 0) + (canAccessSupport ? (actionRequiredTicketsCount || openTicketsCount) : 0) + (canAccessFinance ? pendingOrdersCount : 0);
                      return gatedAlerts > 0 ? `${gatedAlerts} antrean tugas aktif` : 'Semua antrean operasional telah ditangani';
                    })()}
                  </span>
                </div>
              </div>

              {(() => {
                const gatedAlerts = (canAccessCompliance ? pendingReportsCount : 0) + (canAccessSupport ? (actionRequiredTicketsCount || openTicketsCount) : 0) + (canAccessFinance ? pendingOrdersCount : 0);
                return gatedAlerts > 0 ? (
                  <span style={{
                    padding: '0.2rem 0.55rem',
                    borderRadius: '999px',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontSize: '0.65rem',
                    fontWeight: 900,
                    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
                  }}>
                    {gatedAlerts} Prioritas
                  </span>
                ) : (
                  <span style={{
                    padding: '0.2rem 0.55rem',
                    borderRadius: '999px',
                    backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : '#ecfdf5',
                    color: isDark ? '#34d399' : '#047857',
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    border: isDark ? '1px solid rgba(52, 211, 153, 0.3)' : '1px solid #a7f3d0'
                  }}>
                    Terkendali
                  </span>
                );
              })()}
            </div>

            {/* Action Items List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {canAccessSupport && (actionRequiredTicketsCount > 0 || openTicketsCount > 0) && (
                <div
                  onClick={() => handleSwitchView('support')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(2, 132, 199, 0.1)' : '#f0f9ff',
                    border: isDark ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid #bae6fd',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(2, 132, 199, 0.25)' : '#e0f2fe',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <HelpCircle size={15} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Helpdesk Tiket Merchant
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary }}>
                        {actionRequiredTicketsCount || openTicketsCount} tiket butuh respon tim CS
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1' }}>Buka</span>
                    <ChevronRight size={14} color={isDark ? '#38bdf8' : '#0284c7'} />
                  </div>
                </div>
              )}

              {canAccessCompliance && pendingReportsCount > 0 && (
                <div
                  onClick={() => handleSwitchView('reports')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(244, 63, 94, 0.1)' : '#fff1f2',
                    border: isDark ? '1px solid rgba(244, 63, 94, 0.25)' : '1px solid #fecdd3',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(244, 63, 94, 0.25)' : '#ffe4e6',
                      color: isDark ? '#fda4af' : '#be123c',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <ShieldAlert size={15} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Laporan Pelanggaran
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary }}>
                        {pendingReportsCount} laporan kepatuhan menunggu review
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#fda4af' : '#be123c' }}>Tinjau</span>
                    <ChevronRight size={14} color={isDark ? '#fda4af' : '#be123c'} />
                  </div>
                </div>
              )}

              {canAccessFinance && pendingOrdersCount > 0 && (
                <div
                  onClick={() => handleSwitchView('finance')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#ecfdf5',
                    border: isDark ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid #a7f3d0',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.25)' : '#d1fae5',
                      color: isDark ? '#34d399' : '#047857',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <CreditCard size={15} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Verifikasi Pembayaran Paket
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary }}>
                        {pendingOrdersCount} bukti transfer menunggu konfirmasi
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857' }}>Proses</span>
                    <ChevronRight size={14} color={isDark ? '#34d399' : '#047857'} />
                  </div>
                </div>
              )}

              {/* State ketika tidak ada tindakan pending */}
              {(pendingReportsCount === 0 && (actionRequiredTicketsCount || openTicketsCount) === 0 && pendingOrdersCount === 0) && (
                <div style={{
                  padding: '0.75rem',
                  borderRadius: '0.85rem',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                  border: `1px dashed ${theme.border}`,
                  textAlign: 'center',
                  color: theme.textSecondary,
                  fontSize: '0.72rem'
                }}>
                  Semua tiket dan laporan operasional telah selesai ditangani.
                </div>
              )}
            </div>
          </div>

          {/* Section Heading: Platform & System Management */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 0.15rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.01em' }}>
                Kelola Platform & Sistem
              </h3>
              <span style={{ fontSize: '0.7rem', color: theme.textSecondary }}>Konfigurasi lanjutan dan tata kelola platform</span>
            </div>
            <span style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              color: theme.textSecondary,
              backgroundColor: theme.cardAlt,
              border: `1px solid ${theme.border}`,
              padding: '0.2rem 0.55rem',
              borderRadius: '999px'
            }}>
              {dashboardGridItems.length} Modul
            </span>
          </div>

          {/* 2-Column Specialized Management Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '0.75rem'
          }}>
            {dashboardGridItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleSwitchView(item.id)}
                style={{
                  padding: '0.95rem 0.85rem',
                  borderRadius: '1.15rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  textAlign: 'left',
                  cursor: 'pointer',
                  position: 'relative',
                  minHeight: '105px',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                }}
              >
                {/* Top of Card: Icon & Badge/Chevron */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' }}>
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.8rem',
                    backgroundColor: item.bg,
                    color: item.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: `1px solid ${item.border}`,
                    flexShrink: 0
                  }}>
                    {item.icon}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {item.badge > 0 && (
                      <span style={{
                        padding: '0.15rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
                      }}>
                        {item.badge}
                      </span>
                    )}
                    <ChevronRight size={15} style={{ color: theme.textMuted }} />
                  </div>
                </div>

                {/* Bottom of Card: Title & Subtitle */}
                <div>
                  <div style={{
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    color: theme.textPrimary,
                    marginBottom: '0.15rem',
                    lineHeight: 1.25
                  }}>
                    {item.title}
                  </div>
                  <div style={{
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    color: theme.textSecondary,
                    lineHeight: 1.3,
                    whiteSpace: 'normal',
                    overflowWrap: 'break-word'
                  }}>
                    {item.subtitle}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ACCESS DENIED PANEL ON DIRECT URL BYPASS TO RESTRICTED VIEW */}
      {!isViewPermitted(activeView, caps) && (
        <AccessDeniedPanel
          moduleName={headerConfig?.title || activeView}
          roleSlug={roleSlug}
          isDark={isDark}
          onBack={() => handleSwitchView(getDefaultViewForCapabilities(caps, roleSlug) as ActiveView)}
        />
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 1: STAF & RBAC MANAGEMENT                                       */}
      {/* ========================================================================= */}
      {activeView === 'rbac' && canAccessRBAC && (
        <ErrorBoundary sectionName="Manajemen Staf & Role RBAC">
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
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
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 2: TATA KELOLA MERCHANT & DORMANSI                                  */}
      {/* ========================================================================= */}
      {activeView === 'stores' && canAccessCompliance && (
        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminStoresManagement
          token={token}
          themeMode={themeMode}
          hideHeader={true}
          onNavigateToTab={(tab: string) => handleSwitchView(tab as any)}
          onLogout={onLogout}
        />
</React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 3: LAPORAN PELANGGARAN & COMPLIANCE MODERATION                  */}
      {/* ========================================================================= */}
      {activeView === 'reports' && canAccessCompliance && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol laporan...</div>}>
            <PlatformReportsComplianceView
              canManageReports={canManageReports}
              canSuspendStores={canSuspendStores}
              fetchReportsList={fetchReportsList}
              formatCatalogType={formatCatalogType}
              handleCloseModerationPage={handleCloseModerationPage}
              handleCopyReportWarning={handleCopyReportWarning}
              handleOpenModerationPage={handleOpenModerationPage}
              handleUpdateReportStatus={handleUpdateReportStatus}
              isDark={isDark}
              isSubmittingModeration={isSubmittingModeration}
              moderationAction={moderationAction}
              moderationModalReport={moderationModalReport}
              moderationNotes={moderationNotes}
              moderationOfficialReason={moderationOfficialReason}
              moderationStatus={moderationStatus}
              moderationSuspendDays={moderationSuspendDays}
              reportActiveEvidence={reportActiveEvidence}
              reportMetrics={reportMetrics}
              reportPriorHistory={reportPriorHistory}
              reportStatusOptions={reportStatusOptions}
              reportTargetOptions={reportTargetOptions}
              reports={reports}
              reportsFilter={reportsFilter}
              reportsJumpPage={reportsJumpPage}
              reportsLoading={reportsLoading}
              reportsPagination={reportsPagination}
              reportsSearchQuery={reportsSearchQuery}
              reportsTargetFilter={reportsTargetFilter}
              setBannedConfirmAcknowledged={setBannedConfirmAcknowledged}
              setBannedConfirmModalReport={setBannedConfirmModalReport}
              setCrudDropdownPicker={setCrudDropdownPicker}
              setModerationAction={setModerationAction}
              setModerationNotes={setModerationNotes}
              setModerationOfficialReason={setModerationOfficialReason}
              setModerationStatus={setModerationStatus}
              setModerationSuspendDays={setModerationSuspendDays}
              setReportsFilter={setReportsFilter}
              setReportsJumpPage={setReportsJumpPage}
              setReportsSearchQuery={setReportsSearchQuery}
              setReportsTargetFilter={setReportsTargetFilter}
              setShowModerationConfirmModal={setShowModerationConfirmModal}
              showToast={showToast}
              theme={theme}
            />
          </React.Suspense>
        )}

      {/* ========================================================================= */}
      {/* 4. MODULE 4: HELPDESK & TIKET BANTUAN                                     */}
      {/* ========================================================================= */}
      {activeView === 'support' && canAccessSupport && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol helpdesk...</div>}>
            <PlatformSupportHelpdeskView
              actionLoading={actionLoading}
              actionRequiredTicketsCount={actionRequiredTicketsCount}
              activePresences={activePresences}
              activeTriageFilter={activeTriageFilter}
              assigningTicketId={assigningTicketId}
              canReplySupport={canReplySupport}
              currentUser={currentUser}
              desktopTicketCategoryOptions={desktopTicketCategoryOptions}
              desktopTicketPriorityOptions={desktopTicketPriorityOptions}
              fetchCannedTemplates={fetchCannedTemplates}
              fetchTickets={fetchTickets}
              getTicketStatusMeta={getTicketStatusMeta}
              handleAdminReply={handleAdminReply}
              handleAssignTicket={handleAssignTicket}
              handleCloseTicketChat={handleCloseTicketChat}
              handleDownloadDocument={handleDownloadDocument}
              handleOpenTicketChat={handleOpenTicketChat}
              handleTriageFilterChange={handleTriageFilterChange}
              handleUpdateTicketStatus={handleUpdateTicketStatus}
              handleUploadTicketAttachment={handleUploadTicketAttachment}
              inProgressTicketsCount={inProgressTicketsCount}
              isDark={isDark}
              isInternalNote={isInternalNote}
              isUploadingTicketAttachment={isUploadingTicketAttachment}
              messagesEndRef={messagesEndRef}
              mobileTicketTextareaRef={mobileTicketTextareaRef}
              openDocumentPreview={openDocumentPreview}
              replyText={replyText}
              resolvedTicketsCount={resolvedTicketsCount}
              resolvedTimeRangeFilter={resolvedTimeRangeFilter}
              selectedTicket={selectedTicket}
              setIsInternalNote={setIsInternalNote}
              setReplyText={setReplyText}
              setResolvedTimeRangeFilter={setResolvedTimeRangeFilter}
              setShowFooterStatusMenu={setShowFooterStatusMenu}
              setShowTemplateModal={setShowTemplateModal}
              setTicketAssignedFilter={setTicketAssignedFilter}
              setTicketCategoryFilter={setTicketCategoryFilter}
              setTicketPriorityFilter={setTicketPriorityFilter}
              setTicketReplyAttachments={setTicketReplyAttachments}
              setTicketSearchQuery={setTicketSearchQuery}
              setTicketSlaFilter={setTicketSlaFilter}
              setTicketsJumpPage={setTicketsJumpPage}
              sortedTickets={sortedTickets}
              supportTriageStatusOptions={supportTriageStatusOptions}
              theme={theme}
              ticketAssignedFilter={ticketAssignedFilter}
              ticketCategoryFilter={ticketCategoryFilter}
              ticketDetailsLoading={ticketDetailsLoading}
              ticketPriorityFilter={ticketPriorityFilter}
              ticketReplyAttachments={ticketReplyAttachments}
              ticketSearchQuery={ticketSearchQuery}
              ticketSlaFilter={ticketSlaFilter}
              tickets={tickets}
              ticketsFilter={ticketsFilter}
              ticketsJumpPage={ticketsJumpPage}
              ticketsLoading={ticketsLoading}
              ticketsMetrics={ticketsMetrics}
              ticketsPagination={ticketsPagination}
              totalTicketsCount={totalTicketsCount}
              urgentTicketsCount={urgentTicketsCount}
              waitingUserTicketsCount={waitingUserTicketsCount}
            />
          </React.Suspense>
        )}

      {/* ========================================================================= */}
      {/* 4. MODULE 5: KEUANGAN & ORDER LANGGANAN                                   */}
      {/* ========================================================================= */}
      {activeView === 'finance' && canAccessFinance && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol keuangan...</div>}>
            <PlatformFinanceConsoleView
              actionLoading={actionLoading}
              aulaaTestResult={aulaaTestResult}
              canManageCoupons={canManageCoupons}
              canManageFinance={canManageFinance}
              canManagePaymentSettings={canManagePaymentSettings}
              canManagePlans={canManagePlans}
              canReadOrders={canReadOrders}
              canReadRevenue={canReadRevenue}
              copiedWebhookUrl={copiedWebhookUrl}
              couponPage={couponPage}
              couponPlanOptions={couponPlanOptions}
              couponSearchQuery={couponSearchQuery}
              coupons={coupons}
              deletingCouponCode={deletingCouponCode}
              describeSubscriptionOrder={describeSubscriptionOrder}
              fetchCoupons={fetchCoupons}
              financeSubTab={financeSubTab}
              googleSettings={googleSettings}
              handleDeleteCoupon={handleDeleteCoupon}
              handleOpenCreateCouponModal={handleOpenCreateCouponModal}
              handleOpenEditCouponModal={handleOpenEditCouponModal}
              handleSavePaymentSettings={handleSavePaymentSettings}
              handleSyncOrderWithAulaa={handleSyncOrderWithAulaa}
              handleTestAulaaConnection={handleTestAulaaConnection}
              handleToggleCoupon={handleToggleCoupon}
              handleUpdateOrderStatus={handleUpdateOrderStatus}
              handleUploadQRISImage={handleUploadQRISImage}
              isDark={isDark}
              isTestingAulaa={isTestingAulaa}
              isUploadingQRISImage={isUploadingQRISImage}
              loadData={loadData}
              loadingCoupons={loadingCoupons}
              orderPage={orderPage}
              orders={orders}
              ordersSearchQuery={ordersSearchQuery}
              pendingOrdersCount={pendingOrdersCount}
              pendingQRISImage={pendingQRISImage}
              savedQrisImage={savedQrisImage}
              savingSettings={savingSettings}
              setConfirmPortalAction={setConfirmPortalAction}
              setCopiedWebhookUrl={setCopiedWebhookUrl}
              setCouponSearchQuery={setCouponSearchQuery}
              setFinanceSubTab={setFinanceSubTab}
              setGoogleSettings={setGoogleSettings}
              setOrdersSearchQuery={setOrdersSearchQuery}
              setPendingQRISImage={setPendingQRISImage}
              setRejectReasonInput={setRejectReasonInput}
              setRejectingOrder={setRejectingOrder}
              setSelectedProofOrder={setSelectedProofOrder}
              setShowAulaaSecrets={setShowAulaaSecrets}
              showAulaaSecrets={showAulaaSecrets}
              showToast={showToast}
              syncingOrderId={syncingOrderId}
              theme={theme}
              token={token}
            />
          </React.Suspense>
        )}

      {/* ========================================================================= */}
      {/* 4. MODULE 6: MONETISASI & INTEGRASI GOOGLE (ADSENSE & ANALYTICS)          */}
      {/* ========================================================================= */}
      {activeView === 'monetization' && canAccessMonetization && (
        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminMonetizationConsole
          device="desktop"
          token={token}
          isDark={isDark}
          theme={theme as any}
          SelectComponent={DesktopCustomSelect}
          onToast={(msg, type) => showToast(msg, type || 'success')}
        />
</React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* 4. MODULE 7: SIARAN BROADCAST                                             */}
      {/* ========================================================================= */}
      {activeView === 'broadcast' && canAccessBroadcast && (
        <ErrorBoundary sectionName="Siaran Broadcast">
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminBroadcastConsole
            device="desktop"
            token={token}
            isDark={isDark}
            theme={theme}
            refreshRevision={broadcastRefreshRev}
            onToast={(msg, type) => showToast(msg, type || 'info')}
            SelectComponent={DesktopCustomSelect}
            RichTextareaComponent={RichTextarea}
            FormattedTextComponent={FormattedText}
            checkUrlSecurity={checkUrlSecurity}
            cleanDomainString={cleanDomainString}
            useModalBackHandlerHook={useModalBackHandler}
            onSummaryChange={(count, sub) => {
              setBroadcastActiveCount(count);
              setBroadcastSubViewState(sub);
            }}
          />
</React.Suspense>
        </ErrorBoundary>
      )}

      {/* MODULE: MARKET INTELLIGENCE & B2B RESEARCH                                */}
      {/* ========================================================================= */}
      {activeView === 'market_intel' && canAccessMarketIntel && (
        <ErrorBoundary sectionName="Riset Pasar B2B">
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformMarketIntelView
            token={token}
            isDark={isDark}
            theme={theme}
            showToast={showToast}
            canTriggerBot={isSuperAdmin(currentUser) || hasPermission(currentUser, 'system:automation:manage')}
          />
</React.Suspense>
        </ErrorBoundary>
      )}

      {activeView === 'automation' && canAccessAutomation && (
        <ErrorBoundary sectionName="Mesin otomasi">
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<DesktopAutomationConsole token={token} canManage={hasPermission(currentUser, 'system:automation:manage') || isSuperAdmin(currentUser)}
            device="desktop" theme={theme} isDark={isDark} revision={automationRevision} />
</React.Suspense>
        </ErrorBoundary>
      )}

      {activeView === 'telegram' && canAccessTelegram && (
        <ErrorBoundary sectionName="Bot Telegram">
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol Bot Telegram...</div>}>
            <AdminTelegramConsole
              device="desktop"
              token={token}
              canManage={canManageTelegram}
              isDark={isDark}
              revision={telegramRevision}
              onToast={(msg, type) => showToast(msg, type || 'info')}
              onUnauthorized={onLogout}
              useBackHandler={useModalBackHandler}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE: KEAMANAN AKUN, MFA & PERANGKAT TERHUBUNG STAF                  */}
      {/* ========================================================================= */}
      {activeView === 'security' && (
        <div style={{ maxWidth: '1040px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <ErrorBoundary sectionName="Keamanan & Sesi Staf">
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<MFASettingsView
              token={token}
              apiBase="/api"
              showToast={(type, msg) => showToast(msg, type)}
              onTokenUpdate={() => {
                try {
                  markClientSessionActive();
                  broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
                } catch {}
              }}
            />
</React.Suspense>
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<ConnectedDevicesView
              token={token}
              apiBase="/api"
              onLogoutCurrent={onLogout}
              onTokenUpdate={() => {
                try {
                  markClientSessionActive();
                  broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
                } catch {}
              }}
              showToast={(type, msg) => showToast(msg, type)}
            />
</React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 8: AUDIT TRAIL LOGS                                             */}
      {/* ========================================================================= */}
      {activeView === 'audit' && canAccessAudit && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat audit log...</div>}>
            <PlatformAuditTrailView
              auditCategoryFilter={auditCategoryFilter}
              auditLimit={auditLimit}
              auditLogs={auditLogs}
              auditPage={auditPage}
              auditRoleFilter={auditRoleFilter}
              auditSearchInput={auditSearchInput}
              auditTotal={auditTotal}
              auditVerifyReport={auditVerifyReport}
              copiedAuditPayload={copiedAuditPayload}
              debouncedAuditSearch={debouncedAuditSearch}
              isDark={isDark}
              isExportingAudit={isExportingAudit}
              isLoadingAudit={isLoadingAudit}
              isVerifyingAudit={isVerifyingAudit}
              quickJumpPageInput={quickJumpPageInput}
              selectedAuditLog={selectedAuditLog}
              setAuditCategoryFilter={setAuditCategoryFilter}
              setAuditLimit={setAuditLimit}
              setAuditPage={setAuditPage}
              setAuditRoleFilter={setAuditRoleFilter}
              setAuditSearchInput={setAuditSearchInput}
              setAuditVerifyReport={setAuditVerifyReport}
              setCopiedAuditPayload={setCopiedAuditPayload}
              setIsExportingAudit={setIsExportingAudit}
              setIsVerifyingAudit={setIsVerifyingAudit}
              setQuickJumpPageInput={setQuickJumpPageInput}
              setSelectedAuditLog={setSelectedAuditLog}
              setShowAuditDetailModal={setShowAuditDetailModal}
              showAuditDetailModal={showAuditDetailModal}
              showToast={showToast}
              theme={theme}
              token={token}
            />
          </React.Suspense>
        )}

      {/* ========================================================================= */}
      {/* 4. MODULE: DATA MASTER PLATFORM (WHITELIST DOMAIN & TEMPLATE CS)          */}
      {/* ========================================================================= */}
      {activeView === 'master_data' && canAccessMasterData && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat data master...</div>}>
            <PlatformMasterDataView
              canAccessMasterData={canAccessMasterData}
              canManageSupportTemplates={canManageSupportTemplates}
              canManageSystemSettings={canManageSystemSettings}
              cannedTemplates={cannedTemplates}
              desktopTemplateCategoryOptions={desktopTemplateCategoryOptions}
              fetchCannedTemplates={fetchCannedTemplates}
              googleSettings={googleSettings}
              handleDeleteTemplate={handleDeleteTemplate}
              handleOpenCreateTemplate={handleOpenCreateTemplate}
              handleOpenEditTemplate={handleOpenEditTemplate}
              handleResetDefaultTemplates={handleResetDefaultTemplates}
              handleResetRekberDefaults={handleResetRekberDefaults}
              handleSaveRekberSettings={handleSaveRekberSettings}
              handleToggleTemplateActive={handleToggleTemplateActive}
              handleUploadRekberLogo={handleUploadRekberLogo}
              isDark={isDark}
              isUploadingRekberLogo={isUploadingRekberLogo}
              loadingTemplates={loadingTemplates}
              masterSubView={masterSubView}
              pendingRekberLogo={pendingRekberLogo}
              rekberActiveTemplateTab={rekberActiveTemplateTab}
              rekberLogoInputRef={rekberLogoInputRef}
              roleSlug={roleSlug}
              savingSettings={savingSettings}
              setGoogleSettings={setGoogleSettings}
              setMasterSubView={setMasterSubView}
              setPendingRekberLogo={setPendingRekberLogo}
              setRekberActiveTemplateTab={setRekberActiveTemplateTab}
              setTemplateCategoryFilter={setTemplateCategoryFilter}
              setTemplatePage={setTemplatePage}
              setTemplateSearchQuery={setTemplateSearchQuery}
              setToastMsg={setToastMsg}
              templateCategoryFilter={templateCategoryFilter}
              templateLimit={templateLimit}
              templatePage={templatePage}
              templatePagination={templatePagination}
              templateSearchQuery={templateSearchQuery}
              theme={theme}
              themeMode={themeMode}
              token={token}
              updatePlatformUrl={updatePlatformUrl}
            />
          </React.Suspense>
        )}

      {/* DIRECT TOP-LEVEL VIEW: KEBIJAKAN & LEGALITAS PLATFORM */}
      {activeView === 'policies' && canManageSystemSettings && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformPolicyManager
              token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
              isDark={isDark}
              theme={theme}
              backLabel="Kembali"
              onBack={() => {
                smartBack(() => {
                  handleSwitchView('dashboard');
                  updatePlatformUrl('dashboard', null, null);
                });
              }}
              onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
            />
</React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* DIRECT TOP-LEVEL VIEW: BRANDING & LOGO PLATFORM */}
      {activeView === 'branding' && (canManageSystemSettings || canAccessMasterData) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <ErrorBoundary sectionName="Branding & Logo Platform">
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformBrandingConsole
              token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
              apiBaseUrl="/api"
              isDark={isDark}
              device="desktop"
              canEdit={canManageSystemSettings}
              showToast={(_type, msg) => setToastMsg({ text: msg, type: _type === 'error' ? 'error' : 'success' })}
            />
</React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* DOCUMENT & IMAGE PREVIEW MODAL (IN-APP VIEWER & DIRECT DOWNLOAD) */}
      {docPreview && docPreview.isOpen && (
        <React.Suspense fallback={null}>
          <DocumentPreviewModal
            data={docPreview}
            onClose={() => setDocPreview(null)}
            token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
          />
        </React.Suspense>
      )}


      {/* LUXURY DESKTOP CENTERED MODAL: CRUD FORM DROPDOWN PICKER */}
      {Boolean(crudDropdownPicker || selectedProofOrder || rejectingOrder || activeFilterModal || (showFooterStatusMenu && selectedTicket) || showTemplateModal || showTemplateFormModal || showModerationConfirmModal || showCouponModal || showResetRekberConfirmModal || confirmPortalAction) && (
        <React.Suspense fallback={null}>
          <PlatformOverlayModals
            actionLoading={actionLoading}
            activeFilterModal={activeFilterModal}
            adminSyncFeedback={adminSyncFeedback}
            availableCategories={availableCategories}
            availablePriorities={availablePriorities}
            bannedConfirmAcknowledged={bannedConfirmAcknowledged}
            bannedConfirmModalReport={bannedConfirmModalReport}
            canManageFinance={canManageFinance}
            cannedTemplates={cannedTemplates}
            confirmPortalAction={confirmPortalAction}
            couponForm={couponForm}
            couponPlanOptions={couponPlanOptions}
            crudDropdownPicker={crudDropdownPicker}
            currentUser={currentUser}
            describeSubscriptionOrder={describeSubscriptionOrder}
            editingCoupon={editingCoupon}
            editingTemplate={editingTemplate}
            executeResetRekberDefaults={executeResetRekberDefaults}
            executingConfirmPortalAction={executingConfirmPortalAction}
            expandedDropdownInfoValue={expandedDropdownInfoValue}
            filterSearchQuery={filterSearchQuery}
            filterSheetDragY={filterSheetDragY}
            googleSettings={googleSettings}
            handleApplyTemplate={handleApplyTemplate}
            handleDismissBannedConfirmModal={handleDismissBannedConfirmModal}
            handleFilterSheetDragEnd={handleFilterSheetDragEnd}
            handleFilterSheetDragMove={handleFilterSheetDragMove}
            handleFilterSheetDragStart={handleFilterSheetDragStart}
            handleNavigateToTemplatesMaster={handleNavigateToTemplatesMaster}
            handleSaveCoupon={handleSaveCoupon}
            handleSaveTemplate={handleSaveTemplate}
            handleSyncOrderWithAulaa={handleSyncOrderWithAulaa}
            handleTemplateSheetDragEnd={handleTemplateSheetDragEnd}
            handleTemplateSheetDragMove={handleTemplateSheetDragMove}
            handleTemplateSheetDragStart={handleTemplateSheetDragStart}
            handleUpdateOrderStatus={handleUpdateOrderStatus}
            handleUpdateReportStatus={handleUpdateReportStatus}
            handleUpdateTicketStatus={handleUpdateTicketStatus}
            isDark={isDark}
            isFilterSheetDragging={isFilterSheetDragging}
            isSubmittingModeration={isSubmittingModeration}
            isTemplateSheetDragging={isTemplateSheetDragging}
            loadingCouponPlans={loadingCouponPlans}
            loadingTemplates={loadingTemplates}
            moderationAction={moderationAction}
            moderationModalReport={moderationModalReport}
            moderationNotes={moderationNotes}
            moderationOfficialReason={moderationOfficialReason}
            moderationStatus={moderationStatus}
            moderationSuspendDays={moderationSuspendDays}
            openAttachmentLightbox={openAttachmentLightbox}
            rejectReasonInput={rejectReasonInput}
            rejectingOrder={rejectingOrder}
            savingCoupon={savingCoupon}
            savingSettings={savingSettings}
            savingTemplate={savingTemplate}
            selectedProofOrder={selectedProofOrder}
            selectedTicket={selectedTicket}
            setActiveFilterModal={setActiveFilterModal}
            setAdminSyncFeedback={setAdminSyncFeedback}
            setBannedConfirmAcknowledged={setBannedConfirmAcknowledged}
            setConfirmPortalAction={setConfirmPortalAction}
            setCouponForm={setCouponForm}
            setCrudDropdownPicker={setCrudDropdownPicker}
            setExecutingConfirmPortalAction={setExecutingConfirmPortalAction}
            setExpandedDropdownInfoValue={setExpandedDropdownInfoValue}
            setFilterSearchQuery={setFilterSearchQuery}
            setRejectReasonInput={setRejectReasonInput}
            setRejectingOrder={setRejectingOrder}
            setSelectedProofOrder={setSelectedProofOrder}
            setShowCouponModal={setShowCouponModal}
            setShowFooterStatusMenu={setShowFooterStatusMenu}
            setShowResetRekberConfirmModal={setShowResetRekberConfirmModal}
            setShowTemplateFormModal={setShowTemplateFormModal}
            setShowTemplateModal={setShowTemplateModal}
            setStatusSheetDragY={setStatusSheetDragY}
            setTemplateCategoryFilter={setTemplateCategoryFilter}
            setTemplateForm={setTemplateForm}
            setTemplateSearchQuery={setTemplateSearchQuery}
            setTemplateSheetDragY={setTemplateSheetDragY}
            setTicketCategoryFilter={setTicketCategoryFilter}
            setTicketPriorityFilter={setTicketPriorityFilter}
            showCouponModal={showCouponModal}
            showFooterStatusMenu={showFooterStatusMenu}
            showModerationConfirmModal={showModerationConfirmModal}
            showResetRekberConfirmModal={showResetRekberConfirmModal}
            showTemplateFormModal={showTemplateFormModal}
            showTemplateModal={showTemplateModal}
            showToast={showToast}
            syncingOrderId={syncingOrderId}
            templateCategoryFilter={templateCategoryFilter}
            templateForm={templateForm}
            templateSearchQuery={templateSearchQuery}
            templateSheetDragY={templateSheetDragY}
            theme={theme}
            ticketCategoryFilter={ticketCategoryFilter}
            ticketPriorityFilter={ticketPriorityFilter}
            tickets={tickets}
            token={token}
          />
        </React.Suspense>
      )}



      {/* Modal Detail & Verifikasi Pesanan Langganan (Desktop Centered Modal Box) */}
      

      {/* Modal Konfirmasi Penolakan Pesanan (Desktop Centered Modal) */}
      

      {/* ========================================================================= */}
      {/* 4. PERSISTENT EXECUTIVE FOOTER NAVIGATION (Only on Main 4 Platform Tabs)  */}
      {/* ========================================================================= */}
      

      {/* MOBILE BOTTOM SHEET MODAL: HELPDESK CATEGORY & PRIORITY FILTER */}
      

      {/* 5. DESKTOP CENTERED MODAL: STATUS PENGERJAAN TIKET */}
      

      {/* MOBILE BOTTOM SHEET MODAL: CANNED RESPONSES / QUICK REPLY TEMPLATES */}
      

      {/* DESKTOP CENTERED MODAL: TAMBAH / EDIT MASTER TEMPLATE */}
      


      {/* ========================================================================= */}
      {/* MODAL KONFIRMASI AKSI BANNED PERMANEN                                     */}
      {/* ========================================================================= */}
      

      {/* MODAL TAMBAH / EDIT KUPON PLATFORM */}
      

      {/* Floating Scroll to Top Button (Only on ticket queue/dashboard, hidden in chat room, master data, create broadcast form & kelola tindakan) */}
      {showScrollTop && !selectedTicket && activeView !== 'master_data' && !(activeView === 'broadcast' && broadcastSubViewState === 'create') && !moderationModalReport && (
        <button
          type="button"
          onClick={scrollToTop}
          style={{
            position: 'fixed',
            right: '16px',
            bottom: !isSubPage ? '76px' : '24px',
            zIndex: 9999,
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            backgroundColor: isDark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.95)',
            color: isDark ? '#38bdf8' : '#0369a1',
            border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(2, 132, 199, 0.35)'}`,
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.28)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          title="Kembali ke Atas"
        >
          <ArrowUp size={20} strokeWidth={2.5} />
        </button>
      )}
      {/* Confirm Reset Rekber Defaults Modal */}
      
      
      </div>
    </PlatformAdminShell>
  );
};

