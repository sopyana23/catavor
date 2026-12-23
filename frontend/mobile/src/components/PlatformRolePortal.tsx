import { useFinancePage } from '../../../shared/finance/useFinancePage';
import { MobilePlatformHeader } from './mobile-platform/MobilePlatformHeader';

import { paymentChannel } from '../../../shared/finance/paymentChannel';
import type { GatewaySyncFeedback } from '../../../shared/finance/GatewayCheckoutExperience';
import { useFinanceSection } from '../../../shared/finance/financeControlsHelpers';

import { fetchDynamicCouponPlanOptions, normalizeCouponPlanCodes, type CouponPlanOption } from '../../../shared/finance/couponPlanScope';

import { usePlatformBranding, resolveBrandingAssetSrc } from '../../../shared/branding/platformBranding';
import { revokeAttachmentBlobUrls, revokePendingBlobUrl, revokeRemovedAttachmentBlobUrls, stageDeferredImageFile, type StagedImageSelection } from '../../../shared/upload/deferredImageUpload';
import type { AuditChainVerifyReport } from '../../../shared/audit/auditHelpers';
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { compactToastMessage } from '../../../shared/feedback/toastHelpers';
import { formatTicketStatusLabel } from '../../../shared/admin/humanLabels';
import { resolveStoreDisplayWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { Shield, ShieldAlert, AlertTriangle, CheckCircle2, XCircle, CreditCard, Activity, TrendingUp, Users, Plus, RefreshCw, RotateCcw, ExternalLink, ArrowLeft, Megaphone, DollarSign, AlertCircle, HelpCircle, Copy, Store, Zap, LayoutDashboard, Bot, Send, ArrowUp, Database, Headphones } from 'lucide-react';

import { type UserRBACInfo, hasPermission, isSuperAdmin, getRoleBadge, derivePortalCapabilities, isViewPermitted, getDefaultViewForCapabilities } from '../utils/rbac';
import { AccessDeniedPanel } from '../../../shared/rbac/AccessDeniedPanel';
import { scrollPageToTop, useScrollToTopOnNavigation } from '../../../shared/navigation/scrollToPageTop';
import { broadcastAuthEvent } from '../utils/authSync';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { ErrorBoundary } from './ErrorBoundary';
import type { DocumentPreviewData } from './DocumentPreviewModal';
import { FormattedText } from './FormattedText';
import { LazyRichTextarea as RichTextarea } from './LazyRichTextarea';
import { checkUrlSecurity, cleanDomainString } from '../utils/urlSecurity';

import { useModalBackHandler, useIsAnyModalOpen } from '../utils/navigation';
import { MobileCustomSelect, type MobileSelectOption } from './MobileCustomSelect';
import { interpolateCannedTemplate, resolveTicketStoreTitle } from '../../../shared/support/supportHelpers';

const MobileAutomationTab = React.lazy(() => import('./MobileAutomationTab').then(m => ({ default: m.MobileAutomationTab })));
const MobileTelegramAdminTab = React.lazy(() => import('./mobile-platform/MobileTelegramAdminTab').then(m => ({ default: m.MobileTelegramAdminTab })));
const AdminMonetizationConsole = React.lazy(() => import('../../../shared/monetization/AdminMonetizationConsole').then(m => ({ default: m.AdminMonetizationConsole })));
const AdminBroadcastConsole = React.lazy(() => import('../../../shared/broadcast/AdminBroadcastConsole').then(m => ({ default: m.AdminBroadcastConsole })));
const PlatformBrandingConsole = React.lazy(() => import('../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
const AdminRBACManagement = React.lazy(() => import('./AdminRBACManagement').then(m => ({ default: m.AdminRBACManagement })));
const AdminStoresManagement = React.lazy(() => import('./AdminStoresManagement').then(m => ({ default: m.AdminStoresManagement })));
const MobileMarketIntelView = React.lazy(() => import('./MobileMarketIntelView').then(m => ({ default: m.MobileMarketIntelView })));
const MobilePolicyManager = React.lazy(() => import('./MobilePolicyManager').then(m => ({ default: m.MobilePolicyManager })));
const MFASettingsView = React.lazy(() => import('./MFASettingsView').then(m => ({ default: m.MFASettingsView })));
const ConnectedDevicesView = React.lazy(() => import('./ConnectedDevicesView').then(m => ({ default: m.ConnectedDevicesView })));

interface MobilePlatformRolePortalProps {
  token: string;
  currentUser: UserRBACInfo | null;
  onBack?: () => void;
  onOpenRBAC?: () => void;
  onLogout?: () => void;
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

import { REKBER_FACTORY_DEFAULTS, CATEGORY_LABELS, PRIORITY_META, getStoreDisplayName, getMerchantDisplayName } from './mobile-platform/platformPortalHelpers';
export { REKBER_FACTORY_DEFAULTS };

const MobilePlatformDashboardView = React.lazy(() => import('./mobile-platform/MobilePlatformDashboardView').then((m) => ({ default: m.MobilePlatformDashboardView })));
const MobilePlatformReportsView = React.lazy(() => import('./mobile-platform/MobilePlatformReportsView').then((m) => ({ default: m.MobilePlatformReportsView })));
const MobilePlatformSupportView = React.lazy(() => import('./mobile-platform/MobilePlatformSupportView').then((m) => ({ default: m.MobilePlatformSupportView })));
const MobilePlatformFinanceView = React.lazy(() => import('./mobile-platform/MobilePlatformFinanceView').then((m) => ({ default: m.MobilePlatformFinanceView })));
const MobilePlatformAuditView = React.lazy(() => import('./mobile-platform/MobilePlatformAuditView').then((m) => ({ default: m.MobilePlatformAuditView })));
const MobilePlatformMasterDataView = React.lazy(() => import('./mobile-platform/MobilePlatformMasterDataView').then((m) => ({ default: m.MobilePlatformMasterDataView })));
const MobilePlatformOverlaySheets = React.lazy(() => import('./mobile-platform/MobilePlatformOverlaySheets').then((m) => ({ default: m.MobilePlatformOverlaySheets })));

if (typeof window !== 'undefined') {
  const initTab = (new URLSearchParams(window.location.search).get('tab') || '').toLowerCase();
  if (initTab === 'finance') void import('./mobile-platform/MobilePlatformFinanceView');
  else if (initTab === 'reports') void import('./mobile-platform/MobilePlatformReportsView');
  else if (initTab === 'support') void import('./mobile-platform/MobilePlatformSupportView');
  else if (initTab === 'audit') void import('./mobile-platform/MobilePlatformAuditView');
  else if (initTab === 'master_data') void import('./mobile-platform/MobilePlatformMasterDataView');
  else if (!initTab || initTab === 'dashboard') void import('./mobile-platform/MobilePlatformDashboardView');
}

export const PlatformRolePortal: React.FC<MobilePlatformRolePortalProps> = ({
  token,
  currentUser,
  onLogout
}) => {
  const prpActionCtxRef = useRef<Record<string, any>>({});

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
      const reportParam = urlParams.get('report_id') || urlParams.get('report');

      if (ticketParam) return 'support';
      if (broadcastId) return 'broadcast';
      if (reportParam) return 'reports';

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
      if (['policies', 'policy', 'kebijakan', 'legal', 'settings', 'setting', 'terms', 'aturan'].includes(tabParam)) return 'policies';
      if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(tabParam)) return 'branding';
      if (['master_data', 'master-data', 'domains', 'safe_domains', 'whitelist', 'domain', 'master', 'masters', 'templates', 'canned', 'faq', 'faqs', 'company', 'perusahaan', 'contact', 'kontak'].includes(tabParam)) return 'master_data';
      if (['audit', 'logs', 'activity', 'jejak'].includes(tabParam)) return 'audit';
      if (['market_intel', 'market-intel', 'intel', 'intelligence', 'riset', 'riset-pasar', 'b2b'].includes(tabParam)) return 'market_intel';
      if (['security', 'sessions', 'devices', 'account', 'keamanan', 'perangkat'].includes(tabParam)) return 'security';
    } catch {
      // fallback
    }

    return getDefaultViewForCapabilities(caps, roleSlug) as ActiveView;
  };

  const [activeView, setActiveView] = useState<ActiveView>(getDefaultView());

  const performSwitchView = (view: ActiveView, ticketId?: any, subView?: string | null) => {
    const targetView = view === 'safe_domains' ? 'master_data' : view;
    setActiveView(targetView);
    setSelectedTicket(null);
    if (targetView === 'broadcast') {
      setBroadcastSubViewState((subView === 'create' || subView === 'detail') ? subView : 'list');
    } else {
      setBroadcastSubViewState('list');
    }
    if (targetView === 'master_data') {
      const sub = (subView === 'company' || subView === 'branding' || subView === 'faq' || subView === 'templates' || subView === 'domains' || subView === 'rekber' || subView === 'policies')
        ? subView
        : (view === 'safe_domains' ? 'domains' : (subView === 'menu' ? 'menu' : (subView ? (subView as any) : 'menu')));
      setMasterSubView(sub);
      updatePlatformUrl('master_data', null, sub === 'menu' ? null : sub);
      if (sub === 'templates') {
        fetchCannedTemplates(true);
      }
    } else {
      updatePlatformUrl(targetView, ticketId, subView);
    }
    scrollPageToTop();
  };

  const handleSwitchView = (view: ActiveView, ticketId?: any, subView?: string | null) => {
    const targetView = view === 'safe_domains' ? 'master_data' : view;
    if (activeView === 'broadcast' && broadcastSubViewState !== 'list' && targetView !== 'broadcast' && typeof window !== 'undefined') {
      const guard = (window as unknown as { __catavor_broadcast_dirty_guard?: (cb?: () => void) => boolean }).__catavor_broadcast_dirty_guard;
      if (guard && guard(() => performSwitchView(view, ticketId, subView))) {
        return;
      }
    }
    performSwitchView(view, ticketId, subView);
  };

  const handleCloseTicketChat = () => {
    setSelectedTicket(null);
    updatePlatformUrl(activeView || 'support', null);
    scrollPageToTop();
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
    } catch { }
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
          color: isDark ? '#22d3ee' : '#0e7490',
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
          color: isDark ? '#d8b4fe' : '#7e22ce',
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
          color: isDark ? '#cbd5e1' : '#475569',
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
          color: isDark ? '#38bdf8' : '#0369a1',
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

  const [prevTemplateFilterKey, setPrevTemplateFilterKey] = useState({
    debouncedTemplateSearch,
    templateCategoryFilter,
  });
  if (
    prevTemplateFilterKey.debouncedTemplateSearch !== debouncedTemplateSearch ||
    prevTemplateFilterKey.templateCategoryFilter !== templateCategoryFilter
  ) {
    setPrevTemplateFilterKey({ debouncedTemplateSearch, templateCategoryFilter });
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
    setTemplateSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleTemplateSheetDragEnd = () => {
    if (!isTemplateSheetDragging) return;
    setIsTemplateSheetDragging(false);
    if (templateSheetDragY >= 70) {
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

  // Swipe & Drag Bottom Sheet State for Ticket Status Modal
  const [statusSheetDragY, setStatusSheetDragY] = useState(0);
  const [isStatusSheetDragging, setIsStatusSheetDragging] = useState(false);
  const statusDragStartY = useRef(0);

  const handleStatusSheetDragStart = (clientY: number) => {
    statusDragStartY.current = clientY;
    setIsStatusSheetDragging(true);
  };

  const handleStatusSheetDragMove = (clientY: number) => {
    if (!isStatusSheetDragging) return;
    const delta = clientY - statusDragStartY.current;
    setStatusSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleStatusSheetDragEnd = () => {
    if (!isStatusSheetDragging) return;
    setIsStatusSheetDragging(false);
    if (statusSheetDragY >= 70) {
      setShowFooterStatusMenu(false);
    }
    setStatusSheetDragY(0);
  };

  const [prevShowFooterStatusMenu, setPrevShowFooterStatusMenu] = useState(showFooterStatusMenu);
  if (prevShowFooterStatusMenu !== showFooterStatusMenu) {
    setPrevShowFooterStatusMenu(showFooterStatusMenu);
    if (!showFooterStatusMenu) {
      setStatusSheetDragY(0);
      setIsStatusSheetDragging(false);
    }
  }

  // Swipe & Drag Bottom Sheet State for Template Form Modal (Tambah / Edit)
  const [templateFormDragY, setTemplateFormDragY] = useState(0);
  const [isTemplateFormDragging, setIsTemplateFormDragging] = useState(false);
  const formDragStartY = useRef(0);

  const handleTemplateFormDragStart = (clientY: number) => {
    formDragStartY.current = clientY;
    setIsTemplateFormDragging(true);
  };

  const handleTemplateFormDragMove = (clientY: number) => {
    if (!isTemplateFormDragging) return;
    const delta = clientY - formDragStartY.current;
    setTemplateFormDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleTemplateFormDragEnd = () => {
    if (!isTemplateFormDragging) return;
    setIsTemplateFormDragging(false);
    if (templateFormDragY >= 70) {
      setShowTemplateFormModal(false);
    }
    setTemplateFormDragY(0);
  };

  const [prevShowTemplateFormModal, setPrevShowTemplateFormModal] = useState(showTemplateFormModal);
  if (prevShowTemplateFormModal !== showTemplateFormModal) {
    setPrevShowTemplateFormModal(showTemplateFormModal);
    if (!showTemplateFormModal) {
      setTemplateFormDragY(0);
      setIsTemplateFormDragging(false);
    }
  }

  // Floating Scroll to Top button: Intent-Based Directional Detection (Only shows on scroll UP intent)
  const [showScrollTop, setShowScrollTop] = useState(false);
  const lastScrollY = useRef(0);
  const scrollUpDistance = useRef(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.pageYOffset || window.scrollY || document.documentElement.scrollTop || 0;
          const diff = currentY - lastScrollY.current;

          // Jika berada di dekat puncak atas halaman (<= 150px), sembunyikan tombol
          if (currentY <= 150) {
            setShowScrollTop(false);
            scrollUpDistance.current = 0;
          } else if (diff > 4) {
            // User sedang scroll ke bawah -> sembunyikan tombol seketika (zero clutter / anti-overlap)
            setShowScrollTop(false);
            scrollUpDistance.current = 0;
          } else if (diff < -4) {
            // User sedang scroll ke atas -> akumulasi jarak geser ke atas
            scrollUpDistance.current += Math.abs(diff);
            // Begitu terdeteksi intensi nyata scroll ke atas (akumulasi >= 25px), munculkan tombol
            if (scrollUpDistance.current >= 25) {
              setShowScrollTop(true);
            }
          }

          lastScrollY.current = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setShowScrollTop(false);
    scrollUpDistance.current = 0;
  };

  const fetchCannedTemplates = async (targetPageOrIncludeInactive: number | boolean = templatePage, targetSearch = debouncedTemplateSearch, targetCategory = templateCategoryFilter, targetLimit = templateLimit, includeInactive = true, fetchAll = false) => {
    const { runFetchCannedTemplates } = await import('../actions/mobilePlatformDeferredActions');
    return runFetchCannedTemplates(prpActionCtxRef.current, targetPageOrIncludeInactive, targetSearch, targetCategory, targetLimit, includeInactive, fetchAll);
  };

  const templateCategoryLabels: Record<string, string> = useMemo(() => ({
    all: 'Semua Kategori',
    general: 'Umum & Greeting',
    billing: 'Keuangan',
    technical: 'Teknis',
    closing: 'Penutupan',
    account: 'Akun & Keamanan'
  }), []);

  // Dynamic Template Category Options: strictly contains only categories that have actual data (count > 0)
  const mobileTemplateCategoryOptions = useMemo<MobileSelectOption[]>(() => {
    const totalCount = Number(templatePagination.total ?? cannedTemplates.length);
    const options: MobileSelectOption[] = [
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
  const [prevTemplateCatCheck, setPrevTemplateCatCheck] = useState({
    mobileTemplateCategoryOptions,
    templateCategoryFilter,
  });
  if (
    prevTemplateCatCheck.mobileTemplateCategoryOptions !== mobileTemplateCategoryOptions ||
    prevTemplateCatCheck.templateCategoryFilter !== templateCategoryFilter
  ) {
    setPrevTemplateCatCheck({ mobileTemplateCategoryOptions, templateCategoryFilter });
    if (templateCategoryFilter !== 'all' && mobileTemplateCategoryOptions.length > 1) {
      const exists = mobileTemplateCategoryOptions.some(opt => opt.value === templateCategoryFilter);
      if (!exists) {
        setTemplateCategoryFilter('all');
      }
    }
  }

  useEffect(() => {
    if (activeView === 'master_data' && masterSubView === 'templates') {
      fetchCannedTemplates(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true, false);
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
    if (e) e.preventDefault();
    const { runHandleSaveTemplate } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleSaveTemplate(prpActionCtxRef.current, e);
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
    const nextY = deltaY > 0 ? deltaY : -24 * (1 - Math.exp(deltaY / 120));
    currentDragY.current = nextY;
    setSheetDragY(nextY);
  };

  const handleTouchEnd = () => {
    if (!isDraggingSheet) return;
    setIsDraggingSheet(false);
    if (currentDragY.current >= 70) {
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
  const [reportsLoading, setReportsLoading] = useState<boolean>(true);
  const [reportsFilter, setReportsFilter] = useState<'all' | 'pending' | 'investigating' | 're_review' | 'action_taken' | 'banned' | 'resolved' | 'dismissed'>('all');
  const [reportsTargetFilter, setReportsTargetFilter] = useState<'all' | 'item' | 'catalog'>('all');
  const [reportsSearchQuery, setReportsSearchQuery] = useState<string>('');
  const [moderationModalReport, setModerationModalReport] = useState<any | null>(null);
  const [moderationStatus, setModerationStatus] = useState<string>('investigating');
  const [moderationAction, setModerationAction] = useState<string>('none');
  const [moderationNotes, setModerationNotes] = useState<string>('');
  const [moderationOfficialReason, setModerationOfficialReason] = useState<string>('');
  const [moderationSuspendDays, setModerationSuspendDays] = useState<number>(7);
  const [isSubmittingModeration, setIsSubmittingModeration] = useState<boolean>(false);
  const isSubmittingModerationRef = useRef<boolean>(false);
  const [showModerationConfirmModal, setShowModerationConfirmModal] = useState<boolean>(false);
  const [bannedConfirmModalReport, setBannedConfirmModalReport] = useState<any | null>(null);
  const [bannedConfirmAcknowledged, setBannedConfirmAcknowledged] = useState<boolean>(false);

  // Swipe & Drag Bottom Sheet State for Banned Confirmation Modal (Mobile Standard)
  const [bannedConfirmDragY, setBannedConfirmDragY] = useState(0);
  const [isBannedConfirmDragging, setIsBannedConfirmDragging] = useState(false);
  const bannedConfirmDragStartY = useRef(0);

  const handleDismissBannedConfirmModal = () => {
    setShowModerationConfirmModal(false);
    setBannedConfirmModalReport(null);
    setBannedConfirmAcknowledged(false);
    setBannedConfirmDragY(0);
    setIsBannedConfirmDragging(false);
  };

  useModalBackHandler({
    isOpen: showModerationConfirmModal,
    onClose: handleDismissBannedConfirmModal,
    modalId: 'banned-confirm-modal',
  });

  const handleBannedConfirmDragStart = (clientY: number) => {
    bannedConfirmDragStartY.current = clientY;
    setIsBannedConfirmDragging(true);
  };

  const handleBannedConfirmDragMove = (clientY: number) => {
    if (!isBannedConfirmDragging) return;
    const delta = clientY - bannedConfirmDragStartY.current;
    setBannedConfirmDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleBannedConfirmDragEnd = () => {
    if (!isBannedConfirmDragging) return;
    setIsBannedConfirmDragging(false);
    if (bannedConfirmDragY >= 70 && !isSubmittingModeration) {
      handleDismissBannedConfirmModal();
    } else {
      setBannedConfirmDragY(0);
    }
  };

  const [prevShowModerationConfirmModal, setPrevShowModerationConfirmModal] = useState(showModerationConfirmModal);
  if (prevShowModerationConfirmModal !== showModerationConfirmModal) {
    setPrevShowModerationConfirmModal(showModerationConfirmModal);
    if (!showModerationConfirmModal) {
      setBannedConfirmDragY(0);
      setIsBannedConfirmDragging(false);
    }
  }
  const [reportsPagination, setReportsPagination] = useState<{ page: number; limit: number; total: number; total_pages: number }>({ page: 1, limit: 20, total: 0, total_pages: 1 });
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

  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketsFilter, setTicketsFilter] = useState<'all' | 'unread' | 'action_required' | 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed'>('all');
  const [ticketSearchQuery, setTicketSearchQuery] = useState('');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<string>('all');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<string>('all');
  const [ticketSlaFilter, setTicketSlaFilter] = useState<string>('all');
  const [ticketAssignedFilter, setTicketAssignedFilter] = useState<'all' | 'me' | 'unassigned'>('all');
  const [assigningTicketId, setAssigningTicketId] = useState<number | null>(null);
  const [resolvedTimeRangeFilter, setResolvedTimeRangeFilter] = useState<'30d' | '90d' | 'all'>('30d');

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
  const [ticketsLoadingMore, setTicketsLoadingMore] = useState(false);
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState('');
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
    setFilterSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleFilterSheetDragEnd = () => {
    if (!isFilterSheetDragging) return;
    setIsFilterSheetDragging(false);
    if (filterSheetDragY >= 70) {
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

  // Dynamic Support Category Options for Mobile: strictly count > 0
  const mobileTicketCategoryOptions = useMemo<MobileSelectOption[]>(() => {
    const total = tickets.length;
    const options: MobileSelectOption[] = [
      { value: 'all', label: 'Semua Kategori', count: total }
    ];
    availableCategories.forEach(c => {
      if (c.count > 0 && c.id !== 'all') {
        options.push({
          value: c.id,
          label: c.label,
          count: c.count
        });
      }
    });
    return options;
  }, [availableCategories, tickets.length]);

  // Dynamic Support Priority Options for Mobile: strictly count > 0
  const mobileTicketPriorityOptions = useMemo<MobileSelectOption[]>(() => {
    const total = tickets.length;
    const options: MobileSelectOption[] = [
      { value: 'all', label: 'Semua Prioritas', count: total }
    ];
    availablePriorities.forEach(p => {
      if (p.count > 0 && p.id !== 'all') {
        options.push({
          value: p.id,
          label: p.label,
          count: p.count,
          badgeColor: p.color
        });
      }
    });
    return options;
  }, [availablePriorities, tickets.length]);

  // Safety auto-reset for mobile support
  const [prevTicketCatCheck, setPrevTicketCatCheck] = useState({
    mobileTicketCategoryOptions,
    ticketCategoryFilter,
  });
  if (
    prevTicketCatCheck.mobileTicketCategoryOptions !== mobileTicketCategoryOptions ||
    prevTicketCatCheck.ticketCategoryFilter !== ticketCategoryFilter
  ) {
    setPrevTicketCatCheck({ mobileTicketCategoryOptions, ticketCategoryFilter });
    if (ticketCategoryFilter !== 'all' && mobileTicketCategoryOptions.length > 1) {
      if (!mobileTicketCategoryOptions.some(c => c.value === ticketCategoryFilter)) {
        setTicketCategoryFilter('all');
      }
    }
  }

  const [prevTicketPriorityCheck, setPrevTicketPriorityCheck] = useState({
    mobileTicketPriorityOptions,
    ticketPriorityFilter,
  });
  if (
    prevTicketPriorityCheck.mobileTicketPriorityOptions !== mobileTicketPriorityOptions ||
    prevTicketPriorityCheck.ticketPriorityFilter !== ticketPriorityFilter
  ) {
    setPrevTicketPriorityCheck({ mobileTicketPriorityOptions, ticketPriorityFilter });
    if (ticketPriorityFilter !== 'all' && mobileTicketPriorityOptions.length > 1) {
      if (!mobileTicketPriorityOptions.some(p => p.value === ticketPriorityFilter)) {
        setTicketPriorityFilter('all');
      }
    }
  }

  // Global target counts for compliance reports in mobile (prefer server metrics over current page slice)
  const mobileReportTargetCounts = useMemo(() => {
    const item = typeof reportMetrics?.item_count === 'number'
      ? reportMetrics.item_count
      : reports.filter(r => r.target_type !== 'catalog' && r.target_type !== 'store').length;
    const catalog = typeof reportMetrics?.catalog_count === 'number'
      ? reportMetrics.catalog_count
      : reports.filter(r => r.target_type === 'catalog' || r.target_type === 'store').length;
    const total = reportMetrics ? reportMetrics.total : reports.length;
    return { total, item, catalog };
  }, [reports, reportMetrics]);

  // Dynamic Status Options for Reports in mobile: strictly count > 0
  const mobileReportStatusOptions = useMemo<MobileSelectOption[]>(() => {
    const list: MobileSelectOption[] = [
      { value: 'all', label: 'Semua Status Laporan', count: reportMetrics ? reportMetrics.total : reports.length },
      { value: 'pending', label: 'Menunggu', count: reportMetrics ? reportMetrics.pending : reports.filter(r => r.status === 'pending').length },
      { value: 'investigating', label: 'Investigasi', count: reportMetrics ? reportMetrics.investigating : reports.filter(r => r.status === 'investigating').length },
      { value: 're_review', label: 'Revisi Masuk', count: reportMetrics ? (reportMetrics.re_review || 0) : reports.filter(r => r.status === 're_review').length },
      { value: 'action_taken', label: 'Ditindak', count: reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter(r => r.status === 'action_taken' && r.action_taken !== 'catalog_banned').length },
      { value: 'banned', label: 'Banned', count: reportMetrics ? (reportMetrics.banned || 0) : reports.filter(r => r.status === 'banned' || r.action_taken === 'catalog_banned').length },
      { value: 'dismissed', label: 'Ditolak', count: reportMetrics ? reportMetrics.dismissed : reports.filter(r => r.status === 'dismissed').length },
      { value: 'resolved', label: 'Selesai', count: reportMetrics ? reportMetrics.resolved : reports.filter(r => r.status === 'resolved').length }
    ];
    return list.filter(opt => opt.value === 'all' || (typeof opt.count === 'number' && opt.count > 0));
  }, [reportMetrics, reports]);

  // Target Options for Reports in mobile: always keep all target options selectable regardless of active filter
  const mobileReportTargetOptions = useMemo<MobileSelectOption[]>(() => {
    return [
      { value: 'all', label: 'Semua Target', count: mobileReportTargetCounts.total },
      { value: 'item', label: 'Hanya Item', count: mobileReportTargetCounts.item > 0 ? mobileReportTargetCounts.item : undefined },
      { value: 'catalog', label: 'Katalog Merchant', count: mobileReportTargetCounts.catalog > 0 ? mobileReportTargetCounts.catalog : undefined }
    ];
  }, [mobileReportTargetCounts]);

  // Safety auto-resets for mobile compliance reports
  const [prevReportsFilterCheck, setPrevReportsFilterCheck] = useState({
    mobileReportStatusOptions,
    reportsFilter,
  });
  if (
    prevReportsFilterCheck.mobileReportStatusOptions !== mobileReportStatusOptions ||
    prevReportsFilterCheck.reportsFilter !== reportsFilter
  ) {
    setPrevReportsFilterCheck({ mobileReportStatusOptions, reportsFilter });
    if (reportsFilter !== 'all' && mobileReportStatusOptions.length > 1) {
      if (!mobileReportStatusOptions.some(opt => opt.value === reportsFilter)) {
        setReportsFilter('all');
      }
    }
  }

  const [prevReportsTargetCheck, setPrevReportsTargetCheck] = useState({
    mobileReportTargetOptions,
    reportsTargetFilter,
  });
  if (
    prevReportsTargetCheck.mobileReportTargetOptions !== mobileReportTargetOptions ||
    prevReportsTargetCheck.reportsTargetFilter !== reportsTargetFilter
  ) {
    setPrevReportsTargetCheck({ mobileReportTargetOptions, reportsTargetFilter });
    if (reportsTargetFilter !== 'all' && mobileReportTargetOptions.length > 1) {
      if (!mobileReportTargetOptions.some(opt => opt.value === reportsTargetFilter)) {
        setReportsTargetFilter('all');
      }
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
  const { data: orders, status: ordersFilter, setStatus: setOrdersFilter, input: ordersSearchQuery, setKeyword: setOrdersSearchQuery } = orderPage;
  const { data: coupons, loading: loadingCoupons, input: couponSearchFilter, setKeyword: setCouponSearchFilter, refresh: fetchCoupons } = couponPage;
  const [financeSummary, setFinanceSummary] = useState({ total: 0, pending: 0 });
  const orderPageProvidesTotals = activeView === 'finance' && financeSubTab === 'orders' && !orderPage.keyword;
  const [prevOrderSummarySync, setPrevOrderSummarySync] = useState<{
    orderPageProvidesTotals: boolean;
    ready: boolean;
    summary: typeof orderPage.summary;
  } | null>(null);
  if (
    !prevOrderSummarySync ||
    prevOrderSummarySync.orderPageProvidesTotals !== orderPageProvidesTotals ||
    prevOrderSummarySync.ready !== orderPage.ready ||
    prevOrderSummarySync.summary !== orderPage.summary
  ) {
    setPrevOrderSummarySync({
      orderPageProvidesTotals,
      ready: orderPage.ready,
      summary: orderPage.summary,
    });
    if (orderPageProvidesTotals && orderPage.ready) {
      const { total = 0, pending = 0 } = orderPage.summary;
      setFinanceSummary({ total, pending });
    }
  }
  const [showAulaaSecrets, setShowAulaaSecrets] = useState(false);
  const [isTestingAulaa, setIsTestingAulaa] = useState(false);
  const [aulaaTestResult, setAulaaTestResult] = useState<{ success: boolean; message: string; methods?: any[] } | null>(null);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [isUploadingQRISImage, setIsUploadingQRISImage] = useState(false);

  // Coupons State (Mobile Platform Admin)
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [couponDragY, setCouponDragY] = useState(0);
  const [isDraggingCoupon, setIsDraggingCoupon] = useState(false);
  const couponTouchStartYRef = useRef<number | null>(null);
  const couponDragYRef = useRef<number>(0);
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
    if (!token) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void refreshCouponPlanOptions();
    });
    return () => {
      cancelled = true;
    };
  }, [token, refreshCouponPlanOptions]);

  const [broadcastActiveCount, setBroadcastActiveCount] = useState<number>(0);
  const [broadcastSubViewState, setBroadcastSubViewState] = useState<string>('list');
  const [broadcastRefreshRev, setBroadcastRefreshRev] = useState<number>(0);

  const [automationRevision, setAutomationRevision] = useState(0);
  const [telegramRevision, setTelegramRevision] = useState(0);
  const [marketIntelRevision, setMarketIntelRevision] = useState(0);

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditHasMore, setAuditHasMore] = useState<boolean>(false);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('all');
  const [auditRoleFilter, setAuditRoleFilter] = useState<string>('all');
  const [auditSearchInput, setAuditSearchInput] = useState<string>('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState<string>('');
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(true);
  const [isLoadingMoreAudit, setIsLoadingMoreAudit] = useState<boolean>(false);
  const [selectedAuditLog, setSelectedAuditLog] = useState<any | null>(null);
  const [showAuditDetailSheet, setShowAuditDetailSheet] = useState<boolean>(false);
  const [copiedAuditPayload, setCopiedAuditPayload] = useState<boolean>(false);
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
  const savedQrisImageRef = useRef<string>('');
  const [pendingQRISImage, setPendingQRISImage] = useState<StagedImageSelection | null>(null);
  const [pendingRekberLogo, setPendingRekberLogo] = useState<StagedImageSelection | null>(null);
  const pendingQRISRef = useRef<StagedImageSelection | null>(pendingQRISImage);
  const pendingRekberRef = useRef<StagedImageSelection | null>(pendingRekberLogo);
  useLayoutEffect(() => {
    savedQrisImageRef.current = savedQrisImage;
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
  // Support Ticket Attachment Preview & Direct Download States (Mobile Admin Pengelola)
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
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const { runHandleDownloadDocument } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleDownloadDocument(prpActionCtxRef.current, att, e);
  };

  const [selectedProofOrder, setSelectedProofOrder] = useState<any | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<number | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<any | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('Dana belum masuk ke mutasi rekening / QRIS platform');
  const [pendingOrderConfirm, setPendingOrderConfirm] = useState<{
    order: any;
    status: 'active' | 'pending_verification';
  } | null>(null);
  const [orderConfirmBusy, setOrderConfirmBusy] = useState<boolean>(false);

  useModalBackHandler({
    isOpen: Boolean(pendingOrderConfirm),
    onClose: () => {
      if (!orderConfirmBusy) setPendingOrderConfirm(null);
    },
    modalId: 'mobile_finance_impact_confirm',
  });

  // Deteksi status seluruh overlay/modal aktif (baik global modal stack maupun modal lokal)
  const isGlobalModalOpen = useIsAnyModalOpen();
  const isAnyOverlayActive = isGlobalModalOpen ||
    Boolean(moderationModalReport) ||
    Boolean(showModerationConfirmModal) ||
    Boolean(showTemplateModal) ||
    Boolean(showTemplateFormModal) ||
    Boolean(showFooterStatusMenu) ||
    Boolean(showOptionsMenu) ||
    Boolean(activeFilterModal) ||
    Boolean(docPreview?.isOpen) ||
    Boolean(selectedProofOrder) ||
    Boolean(rejectingOrder) ||
    Boolean(pendingOrderConfirm);

  // Swipe & Drag Bottom Sheet State for Proof Order Modal
  const [proofSheetDragY, setProofSheetDragY] = useState(0);
  const [isProofSheetDragging, setIsProofSheetDragging] = useState(false);
  const proofDragStartY = useRef(0);

  const handleProofSheetDragStart = (clientY: number) => {
    proofDragStartY.current = clientY;
    setIsProofSheetDragging(true);
  };

  const handleProofSheetDragMove = (clientY: number) => {
    if (!isProofSheetDragging) return;
    const delta = clientY - proofDragStartY.current;
    setProofSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleProofSheetDragEnd = () => {
    if (!isProofSheetDragging) return;
    setIsProofSheetDragging(false);
    if (proofSheetDragY >= 70) {
      setSelectedProofOrder(null);
    }
    setProofSheetDragY(0);
  };

  const [prevSelectedProofOrder, setPrevSelectedProofOrder] = useState(selectedProofOrder);
  if (prevSelectedProofOrder !== selectedProofOrder) {
    setPrevSelectedProofOrder(selectedProofOrder);
    if (!selectedProofOrder) {
      setProofSheetDragY(0);
      setIsProofSheetDragging(false);
    }
  }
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

  const isPresenceActive = Boolean(selectedTicket && activeView === 'support' && token && canAccessSupport);
  const [prevPresenceActive, setPrevPresenceActive] = useState(isPresenceActive);
  if (prevPresenceActive !== isPresenceActive) {
    setPrevPresenceActive(isPresenceActive);
    if (!isPresenceActive) {
      setActivePresences([]);
    }
  }

  const selectedTicketId = selectedTicket?.id;

  // Send periodic presence heartbeat (12s interval < 35s Redis TTL, respects document.visibilityState)
  useEffect(() => {
    if (!selectedTicketId || activeView !== 'support' || !token || !canAccessSupport) {
      prevTypingSentRef.current = false;
      return;
    }

    const sendPresence = async (isTyping = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await fetch(`/api/admin/support/tickets/${selectedTicketId}/presence`, {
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
        const res = await fetch(`/api/admin/support/tickets/${selectedTicketId}/presence`, {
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
  }, [selectedTicketId, activeView, token, canAccessSupport, fetch]);

  // Debounced Typing Indicator: sends both true when typing and false when cleared
  useEffect(() => {
    if (!selectedTicketId || !token || !canAccessSupport) return;
    if (isTypingDebounceTimerRef.current) {
      clearTimeout(isTypingDebounceTimerRef.current);
    }
    const isTyping = replyText.trim().length > 0;
    if (!isTyping && !prevTypingSentRef.current) return;

    const delay = isTyping ? 900 : 400;
    isTypingDebounceTimerRef.current = setTimeout(async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await fetch(`/api/admin/support/tickets/${selectedTicketId}/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_typing: isTyping })
        });
        prevTypingSentRef.current = isTyping;
      } catch { }
    }, delay);

    return () => {
      if (isTypingDebounceTimerRef.current) {
        clearTimeout(isTypingDebounceTimerRef.current);
      }
    };
  }, [replyText, selectedTicketId, token, canAccessSupport, fetch]);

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
      badge?: string;
      badgeColor?: string;
      icon?: any;
      isAction?: boolean;
    }>;
    onSelect: (val: any) => void;
  } | null>(null);

  const [dropdownDragY, setDropdownDragY] = useState(0);
  const [isDropdownDragging, setIsDropdownDragging] = useState(false);
  const dropdownDragStartY = useRef(0);

  const handleDropdownDragStart = (clientY: number) => {
    dropdownDragStartY.current = clientY;
    setIsDropdownDragging(true);
  };

  const handleDropdownDragMove = (clientY: number) => {
    if (!isDropdownDragging) return;
    const delta = clientY - dropdownDragStartY.current;
    setDropdownDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleDropdownDragEnd = () => {
    if (!isDropdownDragging) return;
    setIsDropdownDragging(false);
    if (dropdownDragY >= 70) {
      setCrudDropdownPicker(null);
    }
    setDropdownDragY(0);
  };

  const [prevCrudDropdownPicker, setPrevCrudDropdownPicker] = useState(crudDropdownPicker);
  if (prevCrudDropdownPicker !== crudDropdownPicker) {
    setPrevCrudDropdownPicker(crudDropdownPicker);
    if (!crudDropdownPicker) {
      setDropdownDragY(0);
      setIsDropdownDragging(false);
    }
  }

  useModalBackHandler({
    isOpen: Boolean(crudDropdownPicker),
    onClose: () => setCrudDropdownPicker(null),
    modalId: 'mobile_crud_dropdown_picker',
  });

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMsg({ text: type === 'error' ? text : compactToastMessage(text), type });
    setTimeout(() => setToastMsg(null), type === 'error' ? 4500 : 3000);
  };

  // 300ms Debounced Ticket Search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedTicketSearch(ticketSearchQuery);
    }, 300);
    return () => clearTimeout(handler);
  }, [ticketSearchQuery]);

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
    } catch { }
  };

  const sendSupportNotification = (title: string, body: string) => {
    const notifIcon = resolveBrandingAssetSrc(platformBranding, 'favicon') || '/favicon.ico';
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification(title, { body, icon: notifIcon });
        } catch { }
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            try {
              new Notification(title, { body, icon: notifIcon });
            } catch { }
          }
        }).catch(() => { });
      }
    }
  };

  // Dedicated Server-Side Support Tickets Fetcher
  const fetchTickets = async (pageToFetch = 1, append = false) => {
    if (!token || !canAccessSupport) return;
    if (append) {
      setTicketsLoadingMore(true);
    } else {
      setTicketsLoading(true);
    }
    try {
      const params = new URLSearchParams();
      params.set('page', String(pageToFetch));
      params.set('limit', '20');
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
          setTicketsPagination(json.pagination);
        }
      }
    } catch (e) {
      console.error('Error fetching support tickets:', e);
    } finally {
      setTicketsLoading(false);
      setTicketsLoadingMore(false);
    }
  };

  const handleLoadMoreTickets = () => {
    if (ticketsLoadingMore || !ticketsPagination.has_more) return;
    fetchTickets(ticketsPagination.page + 1, true);
  };

  const latestSupportRef = useRef({
    fetchTickets,
    playSupportChime,
    sendSupportNotification,
    showToast,
  });
  useLayoutEffect(() => {
    latestSupportRef.current = {
      fetchTickets,
      playSupportChime,
      sendSupportNotification,
      showToast,
    };
  });

  // Re-fetch tickets server-side whenever active filters or debounced search query change (HANYA saat tab support aktif)
  useEffect(() => {
    void ticketsFilter;
    void ticketCategoryFilter;
    void ticketPriorityFilter;
    void ticketSlaFilter;
    void ticketAssignedFilter;
    void resolvedTimeRangeFilter;
    void debouncedTicketSearch;
    if (!(canAccessSupport && token && activeView === 'support')) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void latestSupportRef.current.fetchTickets(1, false);
    });
    return () => {
      cancelled = true;
    };
  }, [token, canAccessSupport, activeView, ticketsFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, resolvedTimeRangeFilter, debouncedTicketSearch]);

  // Polling santai fallback (45 detik saat aktif, data utama di-push secara instan via SSE)
  useEffect(() => {
    void ticketsFilter;
    void ticketCategoryFilter;
    void ticketPriorityFilter;
    void ticketSlaFilter;
    void ticketAssignedFilter;
    void resolvedTimeRangeFilter;
    void debouncedTicketSearch;
    if (!token || !canAccessSupport || activeView !== 'support') return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void latestSupportRef.current.fetchTickets(1, false);
    }, 45000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && activeView === 'support') {
        void latestSupportRef.current.fetchTickets(1, false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [token, canAccessSupport, activeView, ticketsFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, resolvedTimeRangeFilter, debouncedTicketSearch]);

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

  // Real-Time Global SSE Stream Subscription (stable across ticket/finance/tab switches & token rotation)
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
              latestSupportRef.current.playSupportChime();
              const ticketNum = ticket.ticket_number || `#TCK-${ticket.id}`;
              const merchantName = ticket.store?.store_title || ticket.user?.name || ticket.store?.name || 'Merchant';
              latestSupportRef.current.sendSupportNotification(
                `Tiket Bantuan Baru: ${ticketNum}`,
                `${merchantName}: ${ticket.subject || 'Kendala baru memerlukan tindakan CS'}`
              );

              setTicketsMetrics((prev: any) => ({
                ...prev,
                total: (prev.total || 0) + 1,
                action_required: (prev.action_required || 0) + 1,
                urgent: (ticket.priority === 'urgent' || ticket.priority === 'high') ? (prev.urgent || 0) + 1 : prev.urgent
              }));

              void latestSupportRef.current.fetchTickets(1, false);
            } else if (event === 'ticket_reply_from_user' && ticket) {
              latestSupportRef.current.playSupportChime();
              const ticketNum = ticket.ticket_number || `#TCK-${ticket.ticket_id}`;
              const sender = ticket.sender_name || 'Merchant';
              const snippet = ticket.message?.message || '';
              latestSupportRef.current.sendSupportNotification(
                `Balasan Baru: ${ticketNum}`,
                `${sender}: ${snippet}`
              );

              setTicketsMetrics((prev: any) => ({
                ...prev,
                action_required: (prev.action_required || 0) + 1
              }));

              void latestSupportRef.current.fetchTickets(1, false);
              if (currentSelected && (currentSelected.id === ticket.ticket_id || currentSelected.ticket_number === ticket.ticket_number)) {
                handleOpenTicketChatRef.current({ id: currentSelected.id, ticket_number: currentSelected.ticket_number }, false);
              }
            } else if ((event === 'ticket_status_updated' || event === 'ticket_internal_note_added') && ticket) {
              void latestSupportRef.current.fetchTickets(1, false);
              if (currentSelected && (currentSelected.id === ticket.ticket_id || currentSelected.id === ticket.id || currentSelected.ticket_number === ticket.ticket_number)) {
                handleOpenTicketChatRef.current({ id: currentSelected.id, ticket_number: currentSelected.ticket_number }, false);
              }
            } else if (event === 'ticket_status_updated') {
              void latestSupportRef.current.fetchTickets(1, false);
            } else if (event === 'notification' && notification) {
              setPlatformNotifRefreshSignal((n) => n + 1);
              if (notification.type === 'ticket' || notification.link_sub_tab === 'support') {
                latestSupportRef.current.playSupportChime();
                latestSupportRef.current.sendSupportNotification(notification.title, notification.message);
                void latestSupportRef.current.fetchTickets(1, false);
              } else if ((notification.category === 'KEUANGAN' || notification.link_sub_tab === 'finance') && (caps.isSuperAdmin || canReadOrders)) {
                latestSupportRef.current.playSupportChime();
                latestSupportRef.current.showToast(`${notification.title}: ${notification.message}`, 'success');
                latestSupportRef.current.sendSupportNotification(notification.title, notification.message);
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
  const fetchReportsList = async (page = 1, status = reportsFilter, target = reportsTargetFilter, search = reportsSearchQuery) => {
    if (!token) return;
    setReportsLoading(true);
    try {
      const q = new URLSearchParams({
        page: String(page),
        limit: '20',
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

  // Debounce search input for Audit Trail (350ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedAuditSearch(auditSearchInput.trim());
    }, 350);
    return () => clearTimeout(handler);
  }, [auditSearchInput]);

  // Server-side Fetch Audit Logs with progressive load-more support
  const fetchAuditLogs = useCallback(async (pageToFetch: number = 1, append: boolean = false) => {
    if (!token || !canAccessAudit) return;
    if (append) {
      setIsLoadingMoreAudit(true);
    } else {
      setIsLoadingAudit(true);
    }
    try {
      const params = new URLSearchParams({
        page: String(pageToFetch),
        limit: '15',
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
        if (append) {
          setAuditLogs(prev => {
            const existingIds = new Set(prev.map(item => item.id || item.created_at));
            const newItems = dataList.filter((item: any) => !existingIds.has(item.id || item.created_at));
            return [...prev, ...newItems];
          });
        } else {
          setAuditLogs(dataList);
        }
        setAuditPage(pageToFetch);
        setAuditTotal(typeof j.total === 'number' ? j.total : dataList.length);
        setAuditHasMore(Boolean(j.has_more));
      } else {
        latestSupportRef.current.showToast('Gagal memuat log audit sistem', 'error');
      }
    } catch {
      latestSupportRef.current.showToast('Terjadi kesalahan jaringan saat memuat log audit', 'error');
    } finally {
      setIsLoadingAudit(false);
      setIsLoadingMoreAudit(false);
    }
  }, [token, canAccessAudit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, fetch]);

  // Lazy-load audit logs only when activeView === 'audit' or query filters change
  useEffect(() => {
    if (!(activeView === 'audit' && canAccessAudit)) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchAuditLogs(1, false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeView, canAccessAudit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, fetchAuditLogs]);

  useModalBackHandler({
    isOpen: showAuditDetailSheet,
    onClose: () => setShowAuditDetailSheet(false),
    modalId: 'mobile_audit_detail'
  });

  useModalBackHandler({
    isOpen: showCouponModal,
    onClose: () => setShowCouponModal(false),
    modalId: 'mobile_coupon_modal'
  });
  const [showResetRekberConfirmModal, setShowResetRekberConfirmModal] = useState<boolean>(false);
  const [resetRekberSheetDragY, setResetRekberSheetDragY] = useState<number>(0);
  const [isResetRekberDragging, setIsResetRekberDragging] = useState<boolean>(false);
  const resetRekberStartYRef = useRef<number>(0);
  useModalBackHandler({
    isOpen: showResetRekberConfirmModal,
    onClose: () => {
      setShowResetRekberConfirmModal(false);
      setResetRekberSheetDragY(0);
    },
    modalId: 'mobile_reset_rekber_confirm'
  });
  const [confirmPortalAction, setConfirmPortalAction] = useState<{
    title: string;
    subtitle?: string;
    message: string;
    confirmLabel: string;
    tone?: 'danger' | 'warning';
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [executingConfirmPortalAction] = useState<boolean>(false);
  const [, setConfirmPortalSheetDragY] = useState<number>(0);
  useModalBackHandler({
    isOpen: confirmPortalAction !== null,
    onClose: () => {
      if (!executingConfirmPortalAction) {
        setConfirmPortalAction(null);
        setConfirmPortalSheetDragY(0);
      }
    },
    modalId: 'mobile_portal_action_confirm'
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
    void loadDataRef.current(false);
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
              .catch(() => { });
          }
        } else if (!ticketParam && !broadcastId && activeView === 'reports') {
          setModerationModalReport(null);
        }
      } catch (err) {
        console.error('Error handling mobile popstate:', err);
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
          const curModReport = moderationModalReportRef.current;
          if (found && (!curModReport || (curModReport.report_number !== reportParam && String(curModReport.id) !== String(reportParam)))) {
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
            .catch(() => { });
        }
      }
    }
  }, [reports, token, canAccessCompliance, fetch]);

  // Deep-link direct ticket chat & broadcast detail synchronization
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = (urlParams.get('tab') || urlParams.get('view') || '').toLowerCase();
    const ticketParam = urlParams.get('ticket') || urlParams.get('ticket_id');
    const subtabParam = (urlParams.get('subtab') || urlParams.get('subview') || urlParams.get('action') || '').toLowerCase();
    const broadcastId = urlParams.get('broadcast_id') || urlParams.get('broadcast') || urlParams.get('notif_id');

    let cancelled = false;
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
            .catch(() => { });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [tickets, token, canAccessSupport, fetch]);

  // Open ticket and fetch full conversation stream with URL state update
  const handleOpenTicketChat = async (ticket: any, pushToHistory = true) => {
    const { runHandleOpenTicketChat } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleOpenTicketChat(prpActionCtxRef.current, ticket, pushToHistory);
  };

  // Support Reply Action (Supports Public Reply or Internal Note)
  const handleAdminReply = async (shouldResolve = false) => {
    const { runHandleAdminReply } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleAdminReply(prpActionCtxRef.current, shouldResolve);
  };

  // Upload Screenshot / Attachment for Support Chat
  const handleUploadTicketAttachment = async (files: FileList | null) => {
    const { runHandleUploadTicketAttachment } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleUploadTicketAttachment(prpActionCtxRef.current, files);
  };

  // Ticket Ownership Claim / Release
  const handleAssignTicket = async (ticketId: number | string, payload: { self?: boolean; assigned_agent_id?: number | null }) => {
    const { runHandleAssignTicket } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleAssignTicket(prpActionCtxRef.current, ticketId, payload);
  };

  // Support Status Update (Open, In Progress, Waiting User, Resolved, Closed)
  const handleUpdateTicketStatus = async (ticketId: number | string, status: string) => {
    const { runHandleUpdateTicketStatus } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleUpdateTicketStatus(
      { fetch, fetchTickets, handleOpenTicketChat, loadData, selectedTicket, setSelectedTicket, setTickets, showToast },
      ticketId,
      status
    );
  };

  // Compliance Status & Moderation Action Update
  const handleUpdateReportStatus = async (
    reportId: number,
    status: string,
    actionTaken: string = 'none',
    adminNotes: string = '',
    applyEnforcement: boolean = true,
    officialReason: string = '',
    suspendDurationDays?: number
  ) => {
    const { runHandleUpdateReportStatus } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleUpdateReportStatus(
      prpActionCtxRef.current,
      reportId,
      status,
      actionTaken,
      adminNotes,
      applyEnforcement,
      officialReason,
      suspendDurationDays
    );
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

  const handleOpenModerationPage = (report: any, pushToHistory = true) => {
    setActiveView('reports');
    setModerationModalReport(report);
    setModerationStatus(report.status === 'pending' ? 'investigating' : report.status);
    setModerationAction(report.action_taken || 'none');
    setModerationNotes(report.internal_notes || report.admin_notes || '');
    setModerationOfficialReason(report.official_reason || '');
    setModerationSuspendDays(Number(report.suspend_duration_days) || 7);
    setReportActiveEvidence([]);
    setReportPriorHistory([]);
    setIsLoadingReportDetail(true);

    if (token) {
      const refId = report.id || report.report_number;
      fetch(`/api/admin/reports/${refId}`, {
        credentials: 'include'
      })
        .then(res => res.json())
        .then(json => {
          if (json.data) {
            setModerationModalReport(json.data);
            setModerationStatus(json.data.status === 'pending' ? 'investigating' : json.data.status);
            setModerationAction(json.data.action_taken || 'none');
            setModerationNotes(json.data.internal_notes || json.data.admin_notes || '');
            setModerationOfficialReason(json.data.official_reason || '');
            setModerationSuspendDays(Number(json.data.suspend_duration_days) || 7);
          }
          if (json.active_reports || json.active_evidence) {
            setReportActiveEvidence(json.active_reports || json.active_evidence);
          }
          if (json.history_reports || json.prior_history) {
            setReportPriorHistory(json.history_reports || json.prior_history);
          }
        })
        .catch(err => console.error('Failed to load active evidence & history', err))
        .finally(() => setIsLoadingReportDetail(false));
    }

    if (pushToHistory) {
      const reportRef = report.report_number || report.id;
      updatePlatformUrl('reports', null, null, null, reportRef);
    }
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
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

  // Normalized Order & Payment Configuration Descriptor (100% Parity across Desktop, Tablet, Mobile)
  const describeSubscriptionOrder = useCallback((o: any) => {
    const rawStatus = String(o?.payment_status || o?.status || 'pending').toLowerCase();
    const isPendingVerification = rawStatus === 'pending_verification';
    const isPendingPayment = rawStatus === 'pending';
    const isPending = isPendingVerification || isPendingPayment;
    const isPaid = rawStatus === 'paid' || rawStatus === 'active';
    const isRejected = rawStatus === 'rejected' || rawStatus === 'failed';
    const isExpired = rawStatus === 'expired' || rawStatus === 'cancelled' || rawStatus === 'canceled';

    const statusLabel = isPaid
      ? 'LUNAS & AKTIF'
      : isPendingVerification
        ? 'MENUNGGU VERIFIKASI'
        : isPendingPayment
          ? 'MENUNGGU PEMBAYARAN'
          : rawStatus === 'failed'
            ? 'PEMBAYARAN GAGAL'
            : rawStatus === 'rejected'
              ? 'DITOLAK'
              : rawStatus === 'cancelled' || rawStatus === 'canceled'
                ? 'DIBATALKAN'
                : isExpired
                  ? 'KEDALUWARSA'
                  : rawStatus.toUpperCase();

    const payMode = String(o?.payment_mode || '').toLowerCase();
    const payMethod = String(o?.payment_method || 'bank').toLowerCase();
    const originalAmount = Number(o?.original_amount ?? o?.amount ?? o?.price ?? 0);
    const discountAmount = Number(o?.discount_amount ?? 0);
    const uniqueCode = Number(o?.unique_code ?? 0);
    const finalAmount = Number(o?.final_amount ?? o?.amount ?? o?.price ?? 0);

    const configType = paymentChannel(o);
    const isFreeCoupon = configType === 'coupon_free';
    const isAulaaGateway = configType === 'gateway_aulaa';
    const isManualQRIS = configType === 'manual_qris';
    const isManualBank = configType === 'manual_bank';
    const gatewayReferenceVal = String(o?.gateway_reference || '').trim();
    const gatewayPaymentLinkVal = String(o?.gateway_payment_link || '').trim();
    const isGatewayUninitialized = isAulaaGateway && isPending && !gatewayReferenceVal && !gatewayPaymentLinkVal;
    const isGatewayAwaitingCustomer = isAulaaGateway && isPending && !isGatewayUninitialized;
    const effectiveStatusLabel = isGatewayUninitialized
      ? 'SESI GATEWAY GAGAL TERBENTUK'
      : isGatewayAwaitingCustomer
        ? 'MENUNGGU PEMBAYARAN AULAA'
        : statusLabel;

    const configBadgeLabel = isFreeCoupon
      ? 'Kupon Gratis 100%'
      : isAulaaGateway
        ? 'Aulaa Payment Gateway'
        : isManualQRIS
          ? 'QRIS Merchant Manual'
          : 'Transfer Bank Manual';

    const aulaaSubChannelLabel = payMethod === 'qris'
      ? 'QRIS Instan (Aulaa)'
      : payMethod === 'va'
        ? 'Virtual Account Bank (Aulaa)'
        : payMethod === 'ewallet'
          ? 'Dompet Digital / E-Wallet (Aulaa)'
          : payMethod === 'cc' || payMethod === 'card'
            ? 'Kartu Kredit / Debit (Aulaa)'
            : `Kanal Gateway (${payMethod.toUpperCase()})`;

    const configChannelLabel = isFreeCoupon
      ? `Kupon Promo (${o?.coupon_code || 'FREE100'})`
      : isAulaaGateway
        ? aulaaSubChannelLabel
        : isManualQRIS
          ? 'Scan QRIS Statis Merchant (Nominal Pas)'
          : 'Transfer Rekening Bank (Kode Unik Mutasi)';

    const orderNumber = o?.order_number || o?.invoice_number || `INV-SUB-${o?.id || ''}`;
    const orderTypeRaw = String(o?.type || 'upgrade').toLowerCase();
    const orderTypeLabel = orderTypeRaw === 'initial'
      ? 'Pendaftaran Awal'
      : orderTypeRaw === 'renewal'
        ? 'Perpanjangan'
        : 'Upgrade Paket';

    const planCodeRaw = String(o?.plan_code || o?.plan_name || o?.plan || 'pro_starter').toLowerCase();
    const planLabel = planCodeRaw === 'pro_business'
      ? 'PRO BUSINESS'
      : planCodeRaw === 'pro_starter'
        ? 'PRO STARTER'
        : planCodeRaw.toUpperCase().replace(/_/g, ' ');

    const storeTitle = o?.store?.store_title || o?.store?.name || o?.store_name || `Store #${o?.store_id || ''}`;
    const storeSlug = o?.store?.slug || '';
    const storeCurrentPlan = String(o?.store?.plan || 'free').toUpperCase().replace(/_/g, ' ');
    const customerName = o?.user?.name || o?.sender_account_name || 'Merchant Catavor';
    const customerEmail = o?.user?.email || '-';
    const senderAccountName = o?.sender_account_name || o?.user?.name || '-';
    const rawSenderPhone = o?.sender_phone || o?.store?.whatsapp_number || o?.user?.phone || '';
    const resolvedWa = resolveStoreDisplayWhatsApp(rawSenderPhone);
    const senderPhone = resolvedWa?.displayText || '';
    const senderPhoneDigits = resolvedWa?.cleanDigits || '';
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
    const notes = o?.notes || '';
    const rejectionReason = o?.rejection_reason || '';
    const approvedByLabel = o?.approved_by_user?.name || o?.approved_by_user?.email || (isPaid && isAulaaGateway ? 'Webhook Otomatis Aulaa.co' : (isPaid ? 'Admin Keuangan Platform' : '-'));

    const targetQrisMerchant = googleSettings?.payment_qris_manual_merchant || 'Catavor Official Store';
    const targetBankName = googleSettings?.payment_bank_name || 'Bank Central Asia (BCA)';
    const targetBankAccount = googleSettings?.payment_bank_account || '8830-1928-3920';
    const targetBankHolder = googleSettings?.payment_bank_holder || 'PT Catavor Media Digital';

    let gatewayRawSummary = '';
    if (o?.gateway_raw_response) {
      try {
        const parsed = typeof o.gateway_raw_response === 'string' ? JSON.parse(o.gateway_raw_response) : o.gateway_raw_response;
        if (parsed && typeof parsed === 'object') {
          const parts: string[] = [];
          if (parsed.id || parsed.reference_id) parts.push(`ID: ${parsed.id || parsed.reference_id}`);
          if (parsed.status) parts.push(`Status: ${String(parsed.status).toUpperCase()}`);
          if (parsed.payment_method || parsed.channel) parts.push(`Kanal: ${String(parsed.payment_method || parsed.channel).toUpperCase()}`);
          gatewayRawSummary = parts.join(' • ');
        }
      } catch {
        gatewayRawSummary = '';
      }
    }

    return {
      rawStatus,
      isPendingVerification,
      isPendingPayment,
      isPending,
      isPaid,
      isRejected,
      isExpired,
      isGatewayUninitialized,
      isGatewayAwaitingCustomer,
      statusLabel: effectiveStatusLabel,
      payMode,
      payMethod,
      originalAmount,
      discountAmount,
      uniqueCode,
      finalAmount,
      isFreeCoupon,
      isAulaaGateway,
      isManualQRIS,
      isManualBank,
      configType,
      configBadgeLabel,
      configChannelLabel,
      orderNumber,
      orderTypeLabel,
      planLabel,
      storeTitle,
      storeSlug,
      storeCurrentPlan,
      customerName,
      customerEmail,
      senderAccountName,
      senderPhone,
      senderPhoneRaw: rawSenderPhone,
      senderPhoneDigits,
      proofUrl,
      notes,
      rejectionReason,
      approvedByLabel,
      targetQrisMerchant,
      targetBankName,
      targetBankAccount,
      targetBankHolder,
      gatewayReference: o?.gateway_reference || '',
      gatewayPaymentLink: o?.gateway_payment_link || '',
      gatewayProvider: o?.gateway_provider || (isAulaaGateway ? 'aulaa' : ''),
      gatewayRawSummary,
      couponCode: o?.coupon_code || '',
      durationMonths: Number(o?.duration_months || 1),
      billingCycle: o?.billing_cycle === 'annual' ? 'Tahunan (12 Bulan)' : 'Bulanan (1 Bulan)',
      createdAt: o?.created_at || '',
      paidAt: o?.paid_at || '',
      expiresAt: o?.expires_at || ''
    };
  }, [googleSettings]);

  // Finance Order Status Update
  const handleUpdateOrderStatus = async (orderId: number, status: 'active' | 'rejected' | 'pending_verification', reason?: string) => {
    const { runHandleUpdateOrderStatus } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleUpdateOrderStatus(
      { fetch, loadData, selectedProofOrder, setRejectingOrder, setSelectedProofOrder, showToast },
      orderId,
      status,
      reason
    );
  };

  const [adminSyncFeedback, setAdminSyncFeedback] = useState<GatewaySyncFeedback | null>(null);

  // Sync Order Status with Aulaa Payment Gateway
  const handleSyncOrderWithAulaa = async (orderId: number) => {
    const { runHandleSyncOrderWithAulaa } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleSyncOrderWithAulaa(prpActionCtxRef.current, orderId);
  };

  // Save Rekber Syariah Global Platform Settings
  const handleSaveRekberSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleSaveRekberSettings } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleSaveRekberSettings(prpActionCtxRef.current, e);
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
    const { runHandleSavePaymentSettings } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleSavePaymentSettings(prpActionCtxRef.current, e);
  };

  const handleTestAulaaConnection = async () => {
    const { runHandleTestAulaaConnection } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleTestAulaaConnection(prpActionCtxRef.current);
  };

  const handleUploadQRISImage = async (file: File) => {
    const { runHandleUploadQRISImage } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleUploadQRISImage(prpActionCtxRef.current, file);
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
    if (e) e.preventDefault();
    const { runHandleSaveCoupon } = await import('../actions/mobilePlatformDeferredActions');
    return runHandleSaveCoupon(prpActionCtxRef.current, e);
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
    setTogglingCouponCode(code);
    try {
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(code)}/toggle`, {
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
  const unreadTicketsCount = tickets.filter(t => t.has_unread || (t.unread_count && t.unread_count > 0)).length;
  const inProgressTicketsCount = ticketsMetrics.in_progress ?? tickets.filter(t => t.status === 'in_progress').length;
  const waitingUserTicketsCount = ticketsMetrics.waiting_user ?? tickets.filter(t => t.status === 'waiting_user').length;
  const urgentTicketsCount = ticketsMetrics.urgent ?? tickets.filter(t => (t.priority === 'urgent' || t.priority === 'high') && t.status !== 'resolved' && t.status !== 'closed').length;
  const resolvedTicketsCount = ticketsMetrics.resolved ?? tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
  const totalTicketsCount = ticketsMetrics.total ?? tickets.length;
  const pendingOrdersCount = financeSummary.pending;

  // Dynamic Mobile Triage Status Options: strictly count > 0
  const mobileTriageStatusOptions = useMemo<MobileSelectOption[]>(() => {
    const raw: MobileSelectOption[] = [
      { value: 'all', label: 'Semua Status Tiket', count: totalTicketsCount, badge: `${totalTicketsCount}` },
      { value: 'action_required', label: 'Perlu Respon', count: actionRequiredTicketsCount, badge: `${actionRequiredTicketsCount}` },
      { value: 'in_progress', label: 'Diproses', count: inProgressTicketsCount, badge: `${inProgressTicketsCount}` },
      { value: 'waiting_user', label: 'Tunggu Merchant', count: waitingUserTicketsCount, badge: `${waitingUserTicketsCount}` },
      { value: 'urgent', label: 'Urgent', count: urgentTicketsCount, badge: `${urgentTicketsCount}` },
      { value: 'resolved', label: 'Selesai', count: resolvedTicketsCount, badge: `${resolvedTicketsCount}` }
    ];
    return raw.filter(opt => opt.value === 'all' || (opt.count !== undefined && opt.count > 0));
  }, [totalTicketsCount, actionRequiredTicketsCount, inProgressTicketsCount, waitingUserTicketsCount, urgentTicketsCount, resolvedTicketsCount]);

  const activeMobileTriageFilter = ticketPriorityFilter === 'urgent' ? 'urgent' : ticketsFilter;

  const handleMobileTriageFilterChange = (val: string) => {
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

  const [prevTriageCheck, setPrevTriageCheck] = useState({
    mobileTriageStatusOptions,
    ticketsFilter,
    ticketPriorityFilter,
  });
  if (
    prevTriageCheck.mobileTriageStatusOptions !== mobileTriageStatusOptions ||
    prevTriageCheck.ticketsFilter !== ticketsFilter ||
    prevTriageCheck.ticketPriorityFilter !== ticketPriorityFilter
  ) {
    setPrevTriageCheck({ mobileTriageStatusOptions, ticketsFilter, ticketPriorityFilter });
    const current = ticketPriorityFilter === 'urgent' ? 'urgent' : ticketsFilter;
    if (current !== 'all' && mobileTriageStatusOptions.length > 1) {
      if (!mobileTriageStatusOptions.some(o => o.value === current)) {
        if (ticketPriorityFilter === 'urgent') {
          setTicketPriorityFilter('all');
        }
        setTicketsFilter('all');
      }
    }
  }

  const selectedTicketMessagesLen = selectedTicket?.messages?.length ?? 0;

  // Auto-scroll chat stream to bottom when ticket is opened or new messages arrive
  useEffect(() => {
    void selectedTicketMessagesLen;
    if (selectedTicketId) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } catch {
        window.scrollTo(0, 0);
      }
    }
  }, [selectedTicketId, selectedTicketMessagesLen]);

  // Complete dictionary of all platform modules for metadata & headers
  const allModules: Record<ActiveView, { title: string; subtitle: string }> = {
    dashboard: { title: 'Dashboard', subtitle: 'Pusat Ringkasan Eksekutif' },
    rbac: { title: 'Staf & RBAC', subtitle: 'Matriks & Izin Akses' },
    stores: { title: 'Tata Kelola Toko', subtitle: `${dormancyMetrics?.active_stores || 1} Toko Terdaftar` },
    reports: { title: 'Laporan Masuk', subtitle: `${pendingReportsCount} Laporan Pending` },
    support: {
      title: 'Helpdesk Tiket',
      subtitle: actionRequiredTicketsCount > 0
        ? `${actionRequiredTicketsCount} Perlu Respon Tim`
        : (totalTicketsCount > 0
          ? `${totalTicketsCount} Total Tiket`
          : '0 Tiket Aktif')
    },
    finance: { title: 'Keuangan & Order', subtitle: `${pendingOrdersCount} Order Pending` },
    monetization: { title: 'Monetisasi & Iklan', subtitle: 'Google AdSense & GA4' },
    broadcast: { title: 'Siaran Broadcast', subtitle: `${broadcastActiveCount} Siaran Aktif` },
    automation: { title: 'Mesin Otomatisasi', subtitle: 'Status dan riwayat pekerjaan' },
    telegram: { title: 'Bot Telegram', subtitle: 'Grup, topik & antrean anti-spam' },
    audit: { title: 'Audit Trail', subtitle: `${auditLogs.length} Log Aktivitas` },
    master_data: {
      title: 'Data Master',
      subtitle: masterSubView === 'domains'
        ? 'Domain Whitelist Ekosistem'
        : (masterSubView === 'templates'
          ? `${cannedTemplates.length} Template Pesan Cepat CS`
          : (masterSubView === 'rekber' ? 'Integrasi Rekber Syariah (rekbersyariah.com)' : (masterSubView === 'policies' ? 'Kebijakan, Regulasi & Ketentuan Legal Platform' : 'Pusat Konfigurasi Master Data')))
    },
    safe_domains: { title: 'Master Domain Aman', subtitle: 'Whitelist URL & Navigasi Bebas Hambatan' },
    policies: { title: 'Kebijakan & Legalitas Platform', subtitle: '7 Pilar Regulasi & Kontrol Versi' },
    branding: { title: 'Branding & Logo Platform', subtitle: 'Logo Header, Favicon & Header Email' },
    market_intel: { title: 'Riset Pasar B2B', subtitle: 'Tren Hype, Demand Gap & Benchmark Harga' },
    security: { title: 'Keamanan & Sesi', subtitle: 'MFA & Perangkat Terhubung' },
  };

  // Specialized Platform & System Management Modules grouped cleanly into 4 categories
  const dashboardModuleGroups = [
    {
      id: 'utama',
      label: 'Utama & Akses',
      items: [
        {
          id: 'rbac' as ActiveView,
          title: 'Staf & RBAC',
          subtitle: 'Matriks & Izin Akses',
          icon: <Users size={20} />,
          color: '#6366f1',
          bg: isDark ? 'rgba(99, 102, 241, 0.15)' : 'rgba(99, 102, 241, 0.1)',
          border: isDark ? 'rgba(99, 102, 241, 0.3)' : 'rgba(99, 102, 241, 0.25)',
          badge: 0,
          visible: canAccessRBAC
        },
        {
          id: 'stores' as ActiveView,
          title: 'Tata Kelola Toko',
          subtitle: 'Status Kepatuhan & Dormansi',
          icon: <Store size={20} />,
          color: '#3b82f6',
          bg: isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(59, 130, 246, 0.1)',
          border: isDark ? 'rgba(59, 130, 246, 0.3)' : 'rgba(59, 130, 246, 0.25)',
          badge: dormancyMetrics?.dormant_stores || 0,
          visible: canAccessCompliance
        },
      ].filter(item => item.visible)
    },
    {
      id: 'operasional',
      label: 'Operasional & Layanan',
      items: [
        {
          id: 'reports' as ActiveView,
          title: 'Kepatuhan & Laporan',
          subtitle: 'Antrean Moderasi Konten',
          icon: <ShieldAlert size={20} />,
          color: '#ef4444',
          bg: isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.1)',
          border: isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.25)',
          badge: pendingReportsCount,
          visible: canAccessCompliance
        },
        {
          id: 'support' as ActiveView,
          title: 'Helpdesk CS',
          subtitle: 'Tiket & Bantuan Merchant',
          icon: <Headphones size={20} />,
          color: '#06b6d4',
          bg: isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(6, 182, 212, 0.1)',
          border: isDark ? 'rgba(6, 182, 212, 0.3)' : 'rgba(6, 182, 212, 0.25)',
          badge: actionRequiredTicketsCount,
          visible: canAccessSupport
        },
        {
          id: 'finance' as ActiveView,
          title: 'Keuangan & Order',
          subtitle: 'Billing Pro, Kupon & Gateway',
          icon: <CreditCard size={20} />,
          color: '#10b981',
          bg: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
          border: isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.25)',
          badge: pendingOrdersCount,
          visible: canAccessFinance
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
      ].filter(item => item.visible)
    },
    {
      id: 'pertumbuhan',
      label: 'Pertumbuhan & Mesin',
      items: [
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
          id: 'automation' as ActiveView,
          title: 'Mesin Otomatisasi',
          subtitle: 'Status, jadwal & riwayat worker',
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
          border: isDark ? 'rgba(2, 132, 199, 0.32)' : 'rgba(2, 132, 199, 0.25)',
          badge: 0,
          visible: canAccessTelegram
        },
      ].filter(item => item.visible)
    },
    {
      id: 'sistem',
      label: 'Master, Konten & Keamanan',
      items: [
        {
          id: 'master_data' as ActiveView,
          title: 'Master Data & Konten',
          subtitle: 'Perusahaan, FAQ, Branding & 7 Kebijakan',
          icon: <Database size={20} />,
          color: '#38bdf8',
          bg: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.1)',
          border: isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(56, 189, 248, 0.25)',
          badge: 0,
          visible: canAccessMasterData || canManageSystemSettings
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
        },
        {
          id: 'security' as ActiveView,
          title: 'Keamanan & Sesi',
          subtitle: 'MFA & Perangkat Terhubung',
          icon: <Shield size={20} />,
          color: '#0ea5e9',
          bg: isDark ? 'rgba(14, 165, 233, 0.15)' : 'rgba(14, 165, 233, 0.1)',
          border: isDark ? 'rgba(14, 165, 233, 0.3)' : 'rgba(14, 165, 233, 0.25)',
          badge: 0,
          visible: true
        },
      ].filter(item => item.visible)
    }
  ].filter(g => g.items.length > 0);

  const dashboardGridItems = dashboardModuleGroups.flatMap(g => g.items);

  // Exactly 4 Top Priority Operational Tabs in the Bottom Navigation Bar
  const footerNavTabs = [
    {
      id: 'dashboard' as ActiveView,
      label: 'Ringkasan',
      icon: <LayoutDashboard size={20} />,
      badge: 0,
      visible: true
    },
    {
      id: 'reports' as ActiveView,
      label: 'Laporan',
      icon: <ShieldAlert size={20} />,
      badge: pendingReportsCount,
      visible: canAccessCompliance
    },
    {
      id: 'support' as ActiveView,
      label: 'Helpdesk',
      icon: <HelpCircle size={20} />,
      badge: Math.max(
        actionRequiredTicketsCount,
        unreadTicketsCount,
        openTicketsCount,
        (ticketsMetrics && typeof ticketsMetrics.action_required === 'number') ? ticketsMetrics.action_required : 0
      ),
      visible: canAccessSupport
    },
    {
      id: 'finance' as ActiveView,
      label: 'Keuangan',
      icon: <CreditCard size={20} />,
      badge: pendingOrdersCount,
      visible: canAccessFinance
    }
  ].filter(item => item.visible);

  // Cek apakah user sedang berada di sub-halaman/modul sekunder atau detail percakapan
  const isSubPage =
    !['dashboard', 'reports', 'support', 'finance'].includes(activeView) ||
    (activeView === 'reports' && Boolean(moderationModalReport)) ||
    (activeView === 'support' && Boolean(selectedTicket)) ||
    (activeView === 'finance' && Boolean(selectedProofOrder));

  // =========================================================================
  // DYNAMIC CONTEXTUAL HEADER CONFIGURATION (Industry Standard Best Practice)
  // =========================================================================
  type HeaderMenuDataItem = Omit<ContextualMenuItem, 'onClick'>;
  type HeaderMenuDataConfig = Omit<ContextualHeaderConfig, 'items'> & {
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
      case 'reset_rekber':
        handleResetRekberDefaults();
        break;
      case 'refresh_company':
        loadData();
        showToast('Data profil perusahaan diperbarui', 'success');
        break;
      case 'refresh_faq':
        loadData();
        showToast('Daftar FAQ diperbarui', 'success');
        break;
      case 'refresh_branding_sub':
      case 'refresh_branding':
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('catavor:refresh-branding'));
        }
        showToast('Pengaturan branding diperbarui', 'success');
        break;
      case 'refresh_policies_sub':
      case 'refresh_policies':
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('catavor_policies_updated'));
        }
        showToast('Dokumen kebijakan diperbarui', 'success');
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
        handleSwitchView('master_data', null, 'templates');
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
        if (selectedProofOrder) setPendingOrderConfirm({ order: selectedProofOrder, status: 'active' });
        break;
      case 'reject_payment':
        if (selectedProofOrder) setRejectingOrder(selectedProofOrder);
        break;
      case 'copy_order_info':
        if (selectedProofOrder) {
          const text = `Order #${selectedProofOrder.id} - ${selectedProofOrder.store_name || selectedProofOrder.store?.store_title || ''}: Rp ${Number(selectedProofOrder.final_amount ?? selectedProofOrder.amount ?? 0).toLocaleString('id-ID')}`;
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
        const summary = `Keuangan: ${pendingOrdersCount} order pending butuh verifikasi.`;
        navigator.clipboard.writeText(summary);
        showToast('Ringkasan disalin', 'success');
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
        showToast('Data direktori toko diperbarui', 'success');
        break;
      case 'copy_stores_summary': {
        const summary = `Ringkasan Toko: ${dormancyMetrics?.active_stores || 1} aktif, ${dormancyMetrics?.dormant_stores || 0} dorman.`;
        navigator.clipboard.writeText(summary);
        showToast('Ringkasan toko disalin', 'success');
        break;
      }
      case 'copy_report_num':
        if (moderationModalReport) {
          navigator.clipboard.writeText(moderationModalReport.report_number || String(moderationModalReport.id));
          showToast('Nomor laporan disalin ke clipboard', 'success');
        }
        break;
      case 'inspect_public_store':
        if (moderationModalReport?.store_slug) {
          window.open(`/${moderationModalReport.store_slug}`, '_blank', 'noopener,noreferrer');
        }
        break;
      case 'back_to_reports':
        handleCloseModerationPage();
        break;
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
        showToast('Data Bot Telegram dan antrean diperbarui', 'success');
        break;
      case 'refresh_audit':
        loadData();
        showToast('Log audit berhasil diperbarui', 'success');
        break;
      case 'refresh_market_intel':
        loadData();
        setMarketIntelRevision((r) => r + 1);
        showToast('Data riset pasar diperbarui', 'success');
        break;
      case 'refresh_security':
        loadData();
        showToast('Status keamanan akun diperbarui', 'success');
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
          primaryAction: {
            icon: <Plus size={17} />,
            title: 'Tambah Domain',
            onClick: () => window.dispatchEvent(new CustomEvent('catavor:open-add-domain'))
          },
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
          primaryAction: cannedTemplates.length > 0 ? {
            icon: <Plus size={17} />,
            title: 'Tambah Template',
            onClick: () => handleOpenCreateTemplate()
          } : undefined,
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

      if (masterSubView === 'rekber') {
        return {
          showMenu: true,
          title: 'Integrasi Rekber Syariah',
          subtitle: 'Konfigurasi escrow amanah & template WA',
          items: [
            {
              id: 'reset_rekber',
              label: 'Reset Standar Resmi Rekber',
              description: 'Pulihkan pengaturan & 7 template bawaan',
              icon: <RotateCcw size={18} />,
              iconBg: 'rgba(245, 158, 11, 0.15)',
              iconColor: '#f59e0b'
            }
          ],
          includeGlobalUtilities: true
        };
      }

      if (masterSubView === 'company') {
        return {
          showMenu: true,
          title: 'Profil Perusahaan & Kontak',
          subtitle: 'Identitas resmi PT & kanal dukungan platform',
          items: [
            {
              id: 'refresh_company',
              label: 'Segarkan Profil Perusahaan',
              description: 'Muat ulang identitas legal & kontak',
              icon: <RefreshCw size={18} />,
              iconBg: 'rgba(37, 99, 235, 0.15)',
              iconColor: '#2563eb'
            }
          ],
          includeGlobalUtilities: true
        };
      }

      if (masterSubView === 'faq') {
        return {
          showMenu: true,
          title: 'Master FAQ & Tanya Jawab',
          subtitle: 'Kelola pertanyaan umum Landing Page',
          items: [
            {
              id: 'refresh_faq',
              label: 'Segarkan Daftar FAQ',
              description: 'Sinkronkan konten tanya jawab dari server',
              icon: <RefreshCw size={18} />,
              iconBg: 'rgba(245, 158, 11, 0.15)',
              iconColor: '#d97706'
            }
          ],
          includeGlobalUtilities: true
        };
      }

      if (masterSubView === 'branding') {
        return {
          showMenu: true,
          title: 'Branding & Logo Platform',
          subtitle: 'Logo Header, Favicon & Header Email',
          items: [
            {
              id: 'refresh_branding_sub',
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

      if (masterSubView === 'policies') {
        return {
          showMenu: true,
          title: 'Kebijakan & Legalitas Platform',
          subtitle: '7 Pilar Regulasi & Kontrol Versi',
          items: [
            {
              id: 'refresh_policies_sub',
              label: 'Segarkan Dokumen Kebijakan',
              description: 'Muat ulang versi & log audit kebijakan',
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
            ...(selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' && canReplySupport ? [{
              id: 'resolve_ticket',
              label: 'Tandai Tiket Selesai',
              description: 'Ubah status ke Resolved (Teratasi)',
              icon: <CheckCircle2 size={18} />,
              iconBg: 'rgba(16, 185, 129, 0.15)',
              iconColor: '#10b981'
            }] : []),
            ...(selectedTicket.status !== 'closed' && canReplySupport ? [{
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
        const storeTitle = selectedProofOrder.store?.store_title || selectedProofOrder.store?.name || selectedProofOrder.store_name || 'Toko';
        const finalAmt = selectedProofOrder.final_amount ?? selectedProofOrder.amount ?? 0;
        const currentSt = selectedProofOrder.payment_status || selectedProofOrder.status;
        const isPending = currentSt === 'pending' || currentSt === 'pending_verification';

        return {
          showMenu: true,
          title: `Pesanan #${selectedProofOrder.order_number || selectedProofOrder.id}`,
          subtitle: `${storeTitle} • Rp ${finalAmt.toLocaleString('id-ID')}`,
          items: [
            ...(isPending && canManageFinance ? [
              {
                id: 'approve_payment',
                label: 'Aktifkan Paket',
                description: 'Verifikasi transfer & aktifkan langganan toko',
                icon: <CheckCircle2 size={18} />,
                iconBg: 'rgba(16, 185, 129, 0.15)',
                iconColor: '#10b981'
              },
              {
                id: 'reject_payment',
                label: 'Tolak Bukti Pembayaran',
                description: 'Batalkan bukti transfer tidak valid',
                icon: <AlertTriangle size={18} />,
                iconBg: 'rgba(239, 68, 68, 0.15)',
                iconColor: '#ef4444',
                isDestructive: true
              }
            ] : []),
            {
              id: 'copy_order_info',
              label: 'Salin Detail Pesanan',
              description: 'Salin rincian nominal & nomor rekening',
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
            description: 'Salin metrik pesanan dan order pending',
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
        title: 'Tata Kelola Toko',
        subtitle: 'Kepatuhan & direktori merchant',
        items: [
          {
            id: 'refresh_stores',
            label: 'Segarkan Data Toko',
            description: 'Perbarui data merchant dan dormansi',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(56, 189, 248, 0.15)',
            iconColor: '#38bdf8'
          },
          {
            id: 'copy_stores_summary',
            label: 'Salin Ringkasan Toko',
            description: 'Rekap toko aktif dan status dorman',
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
      if (moderationModalReport) {
        return {
          showMenu: true,
          title: `Laporan #${moderationModalReport.report_number || moderationModalReport.id}`,
          subtitle: `${moderationModalReport.target_type === 'catalog' ? 'Katalog Merchant' : 'Item Produk'} • ${moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog'}`,
          items: [
            {
              id: 'copy_report_num',
              label: 'Salin Nomor Laporan',
              description: 'Salin nomor tiket pengaduan ini',
              icon: <Copy size={18} />,
              iconBg: 'rgba(56, 189, 248, 0.15)',
              iconColor: '#38bdf8'
            },
            ...(moderationModalReport.store_slug ? [{
              id: 'inspect_public_store',
              label: 'Inspeksi Halaman Publik',
              description: 'Buka toko / item di tab baru',
              icon: <ExternalLink size={18} />,
              iconBg: 'rgba(16, 185, 129, 0.15)',
              iconColor: '#10b981'
            }] : []),
            {
              id: 'back_to_reports',
              label: 'Kembali ke Antrean Laporan',
              description: 'Daftar semua laporan pengaduan',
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
        subtitle: 'Multi-bot, grup/topik & log database',
        items: [
          {
            id: 'refresh_telegram',
            label: 'Segarkan Antrean & Bot Telegram',
            description: 'Muat ulang status outbox terbaru',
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

    // 12. MARKET INTELLIGENCE VIEW
    if (activeView === 'market_intel') {
      return {
        showMenu: true,
        title: 'Riset Pasar B2B',
        subtitle: 'Tren Hype, Demand Gap & Benchmark Harga',
        items: [
          {
            id: 'refresh_market_intel',
            label: 'Segarkan Data Riset Pasar',
            description: 'Sinkronkan metrik tren dan agregat pasar',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 13. BRANDING & LOGO PLATFORM VIEW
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

    // 14. POLICIES VIEW
    if (activeView === 'policies') {
      return {
        showMenu: true,
        title: 'Kebijakan & Legalitas Platform',
        subtitle: '7 Pilar Regulasi & Kontrol Versi',
        items: [
          {
            id: 'refresh_policies',
            label: 'Segarkan Dokumen Kebijakan',
            description: 'Muat ulang versi regulasi & audit hukum',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981'
          }
        ],
        includeGlobalUtilities: true
      };
    }

    // 15. SECURITY & SESSION VIEW
    if (activeView === 'security') {
      return {
        showMenu: true,
        title: 'Keamanan & Sesi Aktif',
        subtitle: 'Autentikasi dua langkah (MFA) & perangkat terhubung',
        items: [
          {
            id: 'refresh_security',
            label: 'Segarkan Status Keamanan',
            description: 'Muat ulang sesi aktif dan status MFA',
            icon: <RefreshCw size={18} />,
            iconBg: 'rgba(14, 165, 233, 0.15)',
            iconColor: '#0ea5e9'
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

  const nextPrpActionCtx = {
    couponForm, debouncedTemplateSearch, editingCoupon, editingTemplate, fetch, fetchCannedTemplates,
    fetchCoupons, fetchReportsList, fetchTickets, googleSettings, handleCloseModerationPage, handleDismissBannedConfirmModal,
    handleUpdateTicketStatus, isInternalNote, isSubmittingModerationRef, loadData, moderationModalReport, pendingQRISImage,
    pendingQRISRef, pendingRekberLogo, readTicketIdsRef, replyText, reportsPagination, savedQrisImageRef,
    selectedProofOrder, selectedTicket, setActionLoading, setAdminSyncFeedback, setAssigningTicketId, setAulaaTestResult,
    setCannedTemplates, setGoogleSettings, setIsInternalNote, setIsSubmittingModeration, setIsTestingAulaa, setIsUploadingQRISImage,
    setIsUploadingTicketAttachment, setLoadingTemplates, setPendingQRISImage, setPendingRekberLogo, setRejectingOrder, setReplyText,
    setSavedQrisImage, setSavingCoupon, setSavingSettings, setSavingTemplate, setSelectedProofOrder, setSelectedTicket, setShowCouponModal,
    setShowTemplateFormModal, setSyncingOrderId, setTemplateCategoryCounts, setTemplatePagination, setTicketDetailsLoading, setTicketReplyAttachments,
    setTickets, showToast, supportAttachmentSrc, templateCategoryFilter, templateForm, templateLimit,
    templatePage, ticketReplyAttachments, ticketsPagination, token, updatePlatformUrl,
  };
  useLayoutEffect(() => {
    prpActionCtxRef.current = nextPrpActionCtx;
  });

  const portalViewCtx: Record<string, any> = {
    actionLoading, actionRequiredTicketsCount, activeFilterModal, activeMobileTriageFilter, activePresences, activeView,
    adminSyncFeedback, allModules, assigningTicketId, auditCategoryFilter, auditHasMore, auditLogs,
    auditPage, auditRoleFilter, auditSearchInput, auditTotal, auditVerifyReport, aulaaTestResult,
    availableCategories, availablePriorities, bannedConfirmAcknowledged, bannedConfirmDragY, bannedConfirmModalReport, broadcastActiveCount,
    broadcastSubViewState, canAccessAudit, canAccessCompliance, canAccessFinance, canAccessMasterData, canAccessSupport,
    canManageCoupons, canManageFinance, canManagePaymentSettings, canManagePlans, canManageReports, canManageSupportTemplates,
    canManageSystemSettings, canReadOrders, canReadRevenue, canReplySupport, canSuspendStores, cannedTemplates,
    copiedAuditPayload, copiedWebhookUrl, couponDragY, couponDragYRef, couponForm, couponPage,
    couponPlanOptions, couponSearchFilter, couponTouchStartYRef, coupons, crudDropdownPicker, currentUser,
    dashboardGridItems, dashboardModuleGroups, debouncedAuditSearch, deletingCouponCode, describeSubscriptionOrder, docPreview,
    dormancyMetrics, dropdownDragY, editingCoupon, editingTemplate, executeResetRekberDefaults, fetchAuditLogs,
    fetchCannedTemplates, fetchReportsList, filterSearchQuery, filterSheetDragY, financeSubTab, financeSummary,
    formatCatalogType, getTicketStatusMeta, googleSettings, handleAdminReply, handleApplyTemplate, handleAssignTicket,
    handleBannedConfirmDragEnd, handleBannedConfirmDragMove, handleBannedConfirmDragStart, handleCloseModerationPage, handleCloseTicketChat, handleCopyReportWarning,
    handleDeleteCoupon, handleDeleteTemplate, handleDismissBannedConfirmModal, handleDownloadDocument, handleDropdownDragEnd, handleDropdownDragMove,
    handleDropdownDragStart, handleFilterSheetDragEnd, handleFilterSheetDragMove, handleFilterSheetDragStart, handleLoadMoreTickets, handleMobileTriageFilterChange,
    handleNavigateToTemplatesMaster, handleOpenCreateCouponModal, handleOpenCreateTemplate, handleOpenEditCouponModal, handleOpenEditTemplate, handleOpenModerationPage,
    handleOpenTicketChat, handleProofSheetDragEnd, handleProofSheetDragMove, handleProofSheetDragStart, handleResetRekberDefaults, handleSaveCoupon,
    handleSavePaymentSettings, handleSaveRekberSettings, handleSaveTemplate, handleStatusSheetDragEnd, handleStatusSheetDragMove, handleStatusSheetDragStart,
    handleSwitchView, handleSyncOrderWithAulaa, handleTemplateFormDragEnd, handleTemplateFormDragMove, handleTemplateFormDragStart, handleTemplateSheetDragEnd,
    handleTemplateSheetDragMove, handleTemplateSheetDragStart, handleTestAulaaConnection, handleToggleCoupon, handleToggleTemplateActive, handleTouchEnd,
    handleTouchMove, handleTouchStart, handleUpdateOrderStatus, handleUpdateReportStatus, handleUpdateTicketStatus, handleUploadQRISImage,
    handleUploadRekberLogo, handleUploadTicketAttachment, handleHeaderMenuItemClick, headerConfig, isBannedConfirmDragging, isDark, isDraggingCoupon,
    isDraggingSheet, isDropdownDragging, isExportingAudit, isFilterSheetDragging, isInternalNote, isLoadingAudit,
    isLoadingMoreAudit, isProofSheetDragging, isResetRekberDragging, isStatusSheetDragging, isSubmittingModeration, isTemplateFormDragging,
    isTemplateSheetDragging, isTestingAulaa, isUploadingQRISImage, isUploadingRekberLogo, isUploadingTicketAttachment, isVerifyingAudit,
    loadingCouponPlans, loadingCoupons, loadingTemplates, masterSubView, messagesEndRef, mobileReportStatusOptions,
    mobileReportTargetOptions, mobileTemplateCategoryOptions, mobileTicketCategoryOptions, mobileTicketPriorityOptions, mobileTicketTextareaRef, mobileTriageStatusOptions,
    moderationAction, moderationModalReport, moderationNotes, moderationOfficialReason, moderationStatus, moderationSuspendDays, onLogout, openAttachmentLightbox,
    openDocumentPreview, openTicketsCount, orderConfirmBusy, orderPage, orders, ordersFilter, ordersSearchQuery,
    pendingOrderConfirm, pendingOrdersCount, pendingQRISImage, pendingRekberLogo, pendingReportsCount, platformBranding, platformNotifRefreshSignal,
    proofSheetDragY, rejectReasonInput, rejectingOrder, rekberActiveTemplateTab, rekberLogoInputRef, replyText,
    reportActiveEvidence, reportMetrics, reportPriorHistory, reports, reportsFilter, reportsLoading, reportsPagination,
    reportsSearchQuery, reportsTargetFilter, resetRekberSheetDragY, resetRekberStartYRef, resolvedTimeRangeFilter, roleBadge,
    roleSlug, savedQrisImage, savingCoupon, savingSettings, savingTemplate, selectedAuditLog,
    selectedProofOrder, selectedTicket, setActiveFilterModal, setAdminSyncFeedback, setAuditCategoryFilter, setAuditRoleFilter,
    setAuditSearchInput, setAuditVerifyReport, setBannedConfirmAcknowledged, setBannedConfirmModalReport, setConfirmPortalAction, setCopiedAuditPayload,
    setCopiedWebhookUrl, setCouponDragY, setCouponForm, setCouponSearchFilter, setCrudDropdownPicker, setDocPreview,
    setFilterSearchQuery, setFinanceSubTab, setGoogleSettings, setIsDraggingCoupon, setIsExportingAudit, setIsInternalNote,
    setIsResetRekberDragging, setIsVerifyingAudit, setMasterSubView, setModerationAction, setModerationNotes, setModerationOfficialReason, setModerationStatus, setModerationSuspendDays,
    setOrderConfirmBusy, setOrdersFilter, setOrdersSearchQuery, setPendingOrderConfirm, setPendingQRISImage, setPendingRekberLogo, setRejectReasonInput, setRejectingOrder,
    setRekberActiveTemplateTab, setReplyText, setReportsFilter, setReportsSearchQuery, setReportsTargetFilter, setResetRekberSheetDragY,
    setResolvedTimeRangeFilter, setSelectedAuditLog, setSelectedProofOrder, setSheetDragY, setShowAuditDetailSheet, setShowAulaaSecrets,
    setShowCouponModal, setShowFooterStatusMenu, setShowModerationConfirmModal, setShowOptionsMenu, setShowResetRekberConfirmModal, setShowTemplateFormModal,
    setShowTemplateModal, setStatusSheetDragY, setTemplateCategoryFilter, setTemplateForm, setTemplateFormDragY, setTemplatePage,
    setTemplateSearchQuery, setTemplateSheetDragY, setTicketAssignedFilter, setTicketCategoryFilter, setTicketPriorityFilter, setTicketReplyAttachments,
    setTicketSearchQuery, setTicketSlaFilter, setToastMsg, sheetDragY, showAuditDetailSheet, showAulaaSecrets,
    showCouponModal, showFooterStatusMenu, showModerationConfirmModal, showOptionsMenu, showResetRekberConfirmModal, showTemplateFormModal,
    showTemplateModal, showToast, statusSheetDragY, syncingOrderId, templateCategoryFilter, templateForm,
    templateFormDragY, templateLimit, templatePage, templatePagination, templateSearchQuery, templateSheetDragY,
    theme, themeMode, ticketAssignedFilter, ticketCategoryFilter, ticketDetailsLoading, ticketPriorityFilter,
    ticketReplyAttachments, ticketSearchQuery, ticketSlaFilter, tickets, ticketsFilter, ticketsLoading, ticketsLoadingMore,
    ticketsMetrics, ticketsPagination, toggleTheme, togglingCouponCode, token, updatePlatformUrl,
  };

  const hasAnyPlatformOverlayOpen = Boolean(
    showOptionsMenu ||
    (docPreview && docPreview.isOpen) ||
    crudDropdownPicker ||
    selectedProofOrder ||
    rejectingOrder ||
    pendingOrderConfirm ||
    activeFilterModal ||
    (showFooterStatusMenu && selectedTicket) ||
    showTemplateModal ||
    showTemplateFormModal ||
    showModerationConfirmModal ||
    showResetRekberConfirmModal
  );

  return (
    <div
      className={`catavor-platform-portal ${isDark ? 'portal-dark' : 'portal-light'}`}
      data-portal-theme={isDark ? 'dark' : 'light'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.15rem',
        width: '100%',
        maxWidth: '100%',
        backgroundColor: theme.bg,
        color: theme.textPrimary,
        padding: (activeView === 'support' && selectedTicket)
          ? `0.5rem 0.95rem calc(${selectedTicket.status === 'closed' ? '70px' : (ticketReplyAttachments.length > 0 ? '245px' : '180px')} + env(safe-area-inset-bottom, 0px)) 0.95rem`
          : (activeView === 'reports' && moderationModalReport)
            ? '0.5rem 0.95rem 1.25rem 0.95rem'
            : isSubPage
              ? '0.5rem 0.95rem 2rem 0.95rem'
              : '0.5rem 0.95rem 5.5rem 0.95rem',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        minHeight: '100vh',
        boxSizing: 'border-box',
        overflowX: 'clip'
      }}
    >
      {/* Toast Notification */}
      {toastMsg && (
        <div style={{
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
          maxWidth: 'min(92vw, 420px)',
          width: 'max-content',
          backdropFilter: 'blur(8px)',
          animation: 'fadeInDown 0.25s ease-out'
        }}>
          {toastMsg.type === 'success' ? <CheckCircle2 size={15} style={{ flexShrink: 0 }} /> : toastMsg.type === 'error' ? <AlertTriangle size={15} style={{ flexShrink: 0 }} /> : <AlertCircle size={15} style={{ flexShrink: 0 }} />}
          <span style={{ whiteSpace: 'normal', lineHeight: 1.3, overflowWrap: 'break-word', textAlign: 'left' }}>{toastMsg.text}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. EXECUTIVE MASTER HEADER (When on Dashboard Menu)                       */}
      {/* ========================================================================= */}
      <MobilePlatformHeader ctx={portalViewCtx} />

      {/* ========================================================================= */}
      {/* 2.1 EXECUTIVE OPTIONS MENU BOTTOM SHEET (Consolidated Theme, Refresh, etc) */}
      {/* ========================================================================= */}
      

      {/* ========================================================================= */}
      {/* 3. DASHBOARD VIEW: METRICS STRIP + 2-COLUMN APP CARD GRID (2x4 / 8 Cards) */}
      {/* ========================================================================= */}
      {activeView === 'dashboard' && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
          <MobilePlatformDashboardView ctx={portalViewCtx} />
        </React.Suspense>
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
          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminRBACManagement
            token={token}
            currentUserEmail={currentUser?.email}
            currentUserId={currentUser?.id}
            canMutate={caps.isSuperAdmin}
            themeMode={themeMode}
            hideHeader={true}
          /></React.Suspense>
        </ErrorBoundary>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 2: TATA KELOLA TOKO & DORMANSI                                  */}
      {/* ========================================================================= */}
      {activeView === 'stores' && canAccessCompliance && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminStoresManagement
          token={token}
          themeMode={themeMode}
          onNavigateToTab={(tab: string) => handleSwitchView(tab as any)}
          onLogout={onLogout}
        /></React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 3: LAPORAN PELANGGARAN & COMPLIANCE MODERATION                  */}
      {/* ========================================================================= */}
      {activeView === 'reports' && canAccessCompliance && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
          <MobilePlatformReportsView ctx={portalViewCtx} />
        </React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 4: HELPDESK & TIKET BANTUAN                                     */}
      {/* ========================================================================= */}
      {activeView === 'support' && canAccessSupport && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
          <MobilePlatformSupportView ctx={portalViewCtx} />
        </React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 5: KEUANGAN & ORDER LANGGANAN                                   */}
      {/* ========================================================================= */}
      {activeView === 'finance' && canAccessFinance && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
          <MobilePlatformFinanceView ctx={portalViewCtx} />
        </React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 6: MONETISASI & INTEGRASI GOOGLE (ADSENSE & ANALYTICS)          */}
      {/* ========================================================================= */}
      {activeView === 'monetization' && canAccessMonetization && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminMonetizationConsole
          device="mobile"
          token={token}
          isDark={isDark}
          theme={theme as any}
          SelectComponent={MobileCustomSelect}
          onToast={(msg, type) => showToast(msg, type || 'success')}
        /></React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* 4. MODULE 7: SIARAN BROADCAST                                             */}
      {/* ========================================================================= */}
      {activeView === 'broadcast' && canAccessBroadcast && (
        <ErrorBoundary sectionName="Siaran Broadcast">
          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><AdminBroadcastConsole
            device="mobile"
            token={token}
            isDark={isDark}
            theme={theme}
            refreshRevision={broadcastRefreshRev}
            onToast={(msg, type) => showToast(msg, type || 'info')}
            SelectComponent={MobileCustomSelect}
            RichTextareaComponent={RichTextarea}
            FormattedTextComponent={FormattedText}
            checkUrlSecurity={checkUrlSecurity}
            cleanDomainString={cleanDomainString}
            useModalBackHandlerHook={useModalBackHandler}
            onSummaryChange={(count, sub) => {
              setBroadcastActiveCount(count);
              setBroadcastSubViewState(sub);
            }}
          /></React.Suspense>
        </ErrorBoundary>
      )}

      {/* MODULE: MARKET INTELLIGENCE & B2B RESEARCH                                */}
      {/* ========================================================================= */}
      {activeView === 'market_intel' && canAccessMarketIntel && (
        <div style={{ paddingBottom: '4.5rem' }}>
          <ErrorBoundary sectionName="Riset Pasar B2B">
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><MobileMarketIntelView
              token={token}
              themeMode={isDark ? 'dark' : 'light'}
              showToast={showToast}
              canTriggerBot={isSuperAdmin(currentUser) || hasPermission(currentUser, 'system:automation:manage')}
              revision={marketIntelRevision}
            /></React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 7B: DEDICATED AUTOMATION ENGINE PORTAL                          */}
      {/* ========================================================================= */}
      {activeView === 'automation' && canAccessAutomation && (
        <ErrorBoundary sectionName="Mesin otomasi">
          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
            <MobileAutomationTab
              token={token}
              canManage={hasPermission(currentUser, 'system:automation:manage') || isSuperAdmin(currentUser)}
              theme={theme}
              isDark={isDark}
              revision={automationRevision}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}

      {activeView === 'telegram' && canAccessTelegram && (
        <ErrorBoundary sectionName="Bot Telegram">
          <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul Bot Telegram...</div>}>
            <MobileTelegramAdminTab
              token={token}
              canManage={canManageTelegram}
              isDark={isDark}
              revision={telegramRevision}
              onToast={(msg, type) => showToast(msg, type || 'info')}
              onUnauthorized={onLogout}
            />
          </React.Suspense>
        </ErrorBoundary>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE: KEAMANAN AKUN, MFA & PERANGKAT TERHUBUNG STAF                  */}
      {/* ========================================================================= */}
      {activeView === 'security' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <ErrorBoundary sectionName="Keamanan & Sesi Staf">
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><MFASettingsView
              token={token}
              apiBase="/api"
              showToast={(type, msg) => showToast(msg, type)}
              onTokenUpdate={(_nextTok) => {
                try {
                  markClientSessionActive();
                  broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
                } catch {}
              }}
            /></React.Suspense>
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><ConnectedDevicesView
              token={token}
              apiBase="/api"
              onLogoutCurrent={onLogout}
              onTokenUpdate={(_nextTok) => {
                try {
                  markClientSessionActive();
                  broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
                } catch {}
              }}
              showToast={(type, msg) => showToast(msg, type)}
            /></React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 8: AUDIT TRAIL LOGS                                             */}
      {/* ========================================================================= */}
      {activeView === 'audit' && canAccessAudit && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
          <MobilePlatformAuditView ctx={portalViewCtx} />
        </React.Suspense>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE: DATA MASTER PLATFORM (DOMAIN WHITELIST & TEMPLATE CS)           */}
      {/* ========================================================================= */}
      {activeView === 'master_data' && canAccessMasterData && (
        <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}>
          <MobilePlatformMasterDataView ctx={portalViewCtx} />
        </React.Suspense>
      )}

      {/* DIRECT TOP-LEVEL VIEW: KEBIJAKAN & LEGALITAS PLATFORM */}
      {activeView === 'policies' && canManageSystemSettings && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><MobilePolicyManager
              token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
              isDark={isDark}
              theme={theme}
              showToast={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
            /></React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* DIRECT TOP-LEVEL VIEW: BRANDING & LOGO PLATFORM */}
      {activeView === 'branding' && (canManageSystemSettings || canAccessMasterData) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <ErrorBoundary sectionName="Branding & Logo Platform">
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: theme.textMuted }}>Memuat modul...</div>}><PlatformBrandingConsole
              token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
              apiBaseUrl="/api"
              isDark={isDark}
              device="mobile"
              canEdit={canManageSystemSettings}
              showToast={(_type, msg) => setToastMsg({ text: msg, type: _type === 'error' ? 'error' : 'success' })}
            /></React.Suspense>
          </ErrorBoundary>
        </div>
      )}

      {/* DOCUMENT & IMAGE PREVIEW MODAL (IN-APP VIEWER & DIRECT DOWNLOAD) */}
      

      {/* LUXURY MOBILE BOTTOM SHEET: CRUD FORM DROPDOWN PICKER */}
      

      {/* Bottom Sheet: Detail Transaksi & Verifikasi Sistem Pembayaran */}
      

      {/* Bottom Sheet: Konfirmasi Alasan Penolakan Pesanan */}
      

      {/* ========================================================================= */}
      {/* 4. PERSISTENT EXECUTIVE FOOTER NAVIGATION (Only on Main 4 Platform Tabs)  */}
      {/* ========================================================================= */}
      {!isSubPage && (
        <nav style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 9998,
          height: '60px',
          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
          borderTop: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(0, 0, 0, 0.08)'}`,
          boxShadow: isDark ? '0 -4px 25px rgba(0, 0, 0, 0.65)' : '0 -4px 20px rgba(0, 0, 0, 0.06)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: '0 0.35rem',
          maxWidth: '100vw',
          boxSizing: 'border-box'
        }}>
          {footerNavTabs.map((tab) => {
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchView(tab.id)}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.2rem',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.35rem 0',
                  color: isActive ? (isDark ? '#38bdf8' : '#0369a1') : theme.textMuted,
                  transition: 'all 0.2s ease',
                  position: 'relative'
                }}
              >
                {/* Active Pill Indicator at Top of Tab */}
                {isActive && (
                  <span style={{
                    position: 'absolute',
                    top: '0.1rem',
                    width: '20px',
                    height: '2.5px',
                    borderRadius: '999px',
                    backgroundColor: isDark ? '#38bdf8' : '#0369a1',
                    boxShadow: isDark ? '0 0 8px #38bdf8' : '0 0 6px #0369a1'
                  }} />
                )}

                {/* Tab Icon with Badge */}
                <div style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: isActive ? 'scale(1.1)' : 'scale(1)',
                  transition: 'transform 0.2s ease'
                }}>
                  {tab.icon}
                  {tab.badge > 0 && (
                    <span style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-7px',
                      minWidth: '15px',
                      height: '15px',
                      borderRadius: '999px',
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontSize: '0.55rem',
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 2px',
                      border: `1.5px solid ${isDark ? '#0f172a' : '#ffffff'}`,
                      boxShadow: '0 0 6px rgba(239, 68, 68, 0.6)'
                    }}>
                      {tab.badge}
                    </span>
                  )}
                </div>

                {/* Tab Label */}
                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: isActive ? 800 : 600,
                  letterSpacing: '-0.01em'
                }}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* MOBILE BOTTOM SHEET MODAL: HELPDESK CATEGORY & PRIORITY FILTER */}
      

      {/* 5. STANDARD MOBILE BOTTOM SHEET MODAL: STATUS PENGERJAAN TIKET */}
      

      {/* MOBILE BOTTOM SHEET MODAL: CANNED RESPONSES / QUICK REPLY TEMPLATES */}
      

      {/* MOBILE BOTTOM SHEET: TAMBAH / EDIT MASTER TEMPLATE */}
      

      {/* ========================================================================= */}
      {/* MODAL KONFIRMASI AKSI BANNED PERMANEN (Standard Mobile Bottom Sheet)       */}
      {/* ========================================================================= */}
      

      {/* Floating Scroll to Top Button (Intent-Based: Hanya muncul saat intensi scroll ke atas, sembunyi saat scroll ke bawah) */}
      {showScrollTop && !isAnyOverlayActive && !selectedTicket && activeView !== 'master_data' && !(activeView === 'broadcast' && (broadcastSubViewState === 'create' || broadcastSubViewState === 'edit')) && (
        <button
          type="button"
          onClick={scrollToTop}
          style={{
            position: 'fixed',
            right: '16px',
            bottom: !isSubPage
              ? 'calc(72px + env(safe-area-inset-bottom, 0px))'
              : activeView === 'rbac'
                ? 'calc(80px + env(safe-area-inset-bottom, 0px))'
                : 'calc(20px + env(safe-area-inset-bottom, 0px))',
            zIndex: 40,
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            backgroundColor: isDark ? 'rgba(30, 41, 59, 0.94)' : 'rgba(255, 255, 255, 0.95)',
            color: isDark ? '#38bdf8' : '#0369a1',
            border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(3, 105, 161, 0.35)'}`,
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.28)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            animation: 'scaleIn 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          title="Kembali ke Atas"
          aria-label="Kembali ke Atas"
        >
          <ArrowUp size={20} strokeWidth={2.5} />
        </button>
      )}
      {/* Confirm Reset Rekber Defaults Bottom Sheet */}
      {hasAnyPlatformOverlayOpen && (
        <React.Suspense fallback={null}>
          <MobilePlatformOverlaySheets ctx={portalViewCtx} />
        </React.Suspense>
      )}
    </div>
  );
};
