import { FinancePager, useFinancePage } from '../../../shared/finance/FinancePaging';
import { buildCouponInputProps } from '../../../shared/coupon/couponInputProps';
import { AuthenticatedProofImage } from '../../../shared/finance/AuthenticatedProofImage';
import { formatReportStatusLabel, formatReportActionLabel } from '../../../shared/moderation/itemModerationBadge';
import { paymentChannel, formatGatewayResponse } from '../../../shared/finance/paymentChannel';
import {
  GatewaySyncFeedbackBanner,
  UninitializedGatewayOrderNotice,
  type GatewaySyncFeedback,
} from '../../../shared/finance/GatewayCheckoutExperience';
import { FinanceNav, CouponFilters, OrderFilters, PaymentModePicker, financeColors, useFinanceSection, resolvePickerFamilyState } from '../../../shared/finance/FinanceControls';
import { CouponPlanScopePicker, CouponPlanBadges } from '../../../shared/finance/CouponPlanScopePicker';
import { fetchDynamicCouponPlanOptions, normalizeCouponPlanCodes, type CouponPlanOption } from '../../../shared/finance/couponPlanScope';
import { ManualPaymentSettingsPanel } from '../../../shared/finance/ManualPaymentSettingsPanel';
import { buildPaymentSettingsPayload } from '../../../shared/finance/paymentSettingsHelper';







import { usePlatformBranding, resolveBrandingAssetSrc } from '../../../shared/branding/platformBranding';
import {
  resolveOrUploadDeferredImage,
  revokeAttachmentBlobUrls,
  revokePendingBlobUrl,
  revokeRemovedAttachmentBlobUrls,
  rollbackUploadedStorageObject,
  stageDeferredImageFile,
  visibleImageUrlValue,
  type StagedImageSelection,
} from '../../../shared/upload/deferredImageUpload';
import {
  PLATFORM_AUDIT_CATEGORIES,
  PLATFORM_AUDIT_ROLES,
  type AuditChainVerifyReport,
  verifyAuditChainApi,
  exportAuditLogsFile,
} from '../../../shared/audit/auditHelpers';
import { AutomationCatalog } from './AutomationCatalog';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { compactToastMessage } from './SwipeableToast';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  Send,
  CreditCard,
  FileText,
  Layers,
  Activity,
  Sparkles,
  TrendingUp,
  Users,
  User,
  UserCheck,
  UserPlus,
  Search,
  Filter,
  Eye,
  EyeOff,
  QrCode,
  Check,
  Trash2,
  Plus,
  RefreshCw,
  RotateCcw,
  Loader2,
  ExternalLink,
  ChevronRight,
  ArrowLeft,
  Megaphone,
  Target,
  Compass,
  DollarSign,
  AlertCircle,
  HelpCircle,
  BarChart3,
  Calendar,
  Lock,
  Tag,
  LogOut,
  Copy,
  CheckCheck,
  X,
  Store,
  ChevronDown,
  ChevronUp,
  Inbox,
  Award,
  Radio,
  History,
  Sliders,
  Bell,
  Sun,
  Moon,
  Globe,
  Headphones,
  Phone,
  Mail,
  Settings,
  SlidersHorizontal,
  Code,
  Zap,
  Info,
  MoreVertical,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  Star,
  Paperclip,
  ZoomIn,
  ZoomOut,
  Download,
  MessageCircle,
  Bot,
  Cpu,
  Play,
  Volume2,
  VolumeX,
  ArrowUp,
  Database,
  Package,
  Utensils,
  FileCode,
  Briefcase,
  Sprout,
  PawPrint,
  ShoppingBag,
  PhoneCall,
  Link as LinkIcon,
  Upload,
  Image as ImageIcon,
  Server,
  Scale,
  Building2
} from 'lucide-react';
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
import { PlatformAdminShell } from './PlatformAdminShell';
const AdminRBACManagement = React.lazy(() => import('./AdminRBACManagement').then(m => ({ default: m.AdminRBACManagement })));
const AdminSafeDomainsManagement = React.lazy(() => import('./AdminSafeDomainsManagement').then(m => ({ default: m.AdminSafeDomainsManagement })));
const AdminStoresManagement = React.lazy(() => import('./AdminStoresManagement').then(m => ({ default: m.AdminStoresManagement })));
import type { DocumentPreviewData } from './DocumentPreviewModal';
const DocumentPreviewModal = React.lazy(() => import('./DocumentPreviewModal').then(m => ({ default: m.DocumentPreviewModal })));
import { DesktopCustomSelect, type SelectOption } from './DesktopCustomSelect';
const PlatformMarketIntelView = React.lazy(() => import('./PlatformMarketIntelView').then(m => ({ default: m.PlatformMarketIntelView })));
const PlatformPolicyManager = React.lazy(() => import('./PlatformPolicyManager').then(m => ({ default: m.PlatformPolicyManager })));
const MFASettingsView = React.lazy(() => import('./MFASettingsView').then(m => ({ default: m.MFASettingsView })));
const ConnectedDevicesView = React.lazy(() => import('./ConnectedDevicesView').then(m => ({ default: m.ConnectedDevicesView })));
const AutomationConsole = React.lazy(() => import('../../../shared/automation/AutomationConsole').then(m => ({ default: m.AutomationConsole })));
const AdminMonetizationConsole = React.lazy(() => import('../../../shared/monetization/AdminMonetizationConsole').then(m => ({ default: m.AdminMonetizationConsole })));
const AdminSubscriptionPlansConsole = React.lazy(() => import('../../../shared/subscription/AdminSubscriptionPlansConsole').then(m => ({ default: m.AdminSubscriptionPlansConsole })));
const AdminBroadcastConsole = React.lazy(() => import('../../../shared/broadcast/AdminBroadcastConsole').then(m => ({ default: m.AdminBroadcastConsole })));
const PlatformBrandingConsole = React.lazy(() => import('../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
const AdminCompanyProfileConsole = React.lazy(() => import('../../../shared/company/AdminCompanyProfileConsole').then(m => ({ default: m.AdminCompanyProfileConsole })));
const AdminFaqMasterConsole = React.lazy(() => import('../../../shared/faq/AdminFaqMasterConsole').then(m => ({ default: m.AdminFaqMasterConsole })));
import { broadcastAuthEvent } from '../utils/authSync';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { PlatformNotificationBell } from '../../../shared/finance/PlatformNotificationBell';
import { ErrorBoundary } from './ErrorBoundary';
import { FormattedText } from './FormattedText';
import { LazyRichTextarea as RichTextarea } from './LazyRichTextarea';
import { SafeImage } from './SafeImage';
import { checkUrlSecurity, cleanDomainString, loadDynamicSafeDomains } from '../utils/urlSecurity';

export const REKBER_FACTORY_DEFAULTS: Record<string, string> = {
  rekber_template_physical: "Halo *{store_title}*, saya berminat membeli item berikut:\n\n*Item:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_general: "Halo *{store_title}*, saya berminat membeli item berikut:\n\n*Item:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_food: "Halo *{store_title}*, saya ingin memesan menu kuliner berikut:\n\n*Menu:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_digital: "Halo *{store_title}*, saya ingin membeli item digital berikut:\n\n*Item:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* agar file dan lisensi terlindungi secara aman.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_service: "Halo *{store_title}*, saya ingin memesan layanan jasa berikut:\n\n*Layanan:* {item_name}\n*Tarif:* {item_price}\n\nSaya ingin bertransaksi menggunakan perlindungan escrow *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman selama masa pengerjaan.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_plant: "Halo *{store_title}*, saya ingin membeli tanaman berikut:\n\n*Tanaman:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan perlindungan *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman hingga tanaman tiba dalam kondisi segar.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_fauna: "Halo *{store_title}*, saya berminat membeli / mengadopsi hewan berikut:\n\n*Satwa/Hewan:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* dengan proteksi garansi hidup & kesehatan saat tiba.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
};
import { smartBack, useModalBackHandler } from '../utils/navigation';
import { apiClient } from '../utils/apiClient';
import {
  interpolateCannedTemplate,
  resolveTicketMessageCount,
  resolveTicketStoreTitle,
} from '../../../shared/support/supportHelpers';
import appLogoImg from '../assets/logo.png';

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
  | 'audit'
  | 'safe_domains'
  | 'master_data'
  | 'policies'
  | 'branding'
  | 'market_intel'
  | 'security';

const formatSupportDateTime = (dateStr?: string | Date) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).replace(/\./g, ':');
};

const CATEGORY_LABELS: Record<string, string> = {
  compliance: 'Banding Kepatuhan & Akun',
  technical: 'Kendala Teknis & Bug',
  billing: 'Keuangan & Langganan',
  catalog_help: 'Bantuan Katalog',
  account: 'Akun & Keamanan',
  general: 'Pertanyaan Umum',
  verification: 'Verifikasi & KTP',
  other: 'Lainnya'
};

const PRIORITY_META: Record<string, { label: string; color: string }> = {
  urgent: { label: 'Urgent', color: '#ef4444' },
  high: { label: 'High (Tinggi)', color: '#f97316' },
  medium: { label: 'Medium (Sedang)', color: '#eab308' },
  low: { label: 'Low (Rendah)', color: 'var(--primary)' }
};

const getFirstName = (name?: string): string => {
  if (!name) return 'Merchant';
  const trimmed = name.trim();
  if (!trimmed) return 'Merchant';

  // 1. Take first word before any whitespace
  let first = trimmed.split(/\s+/)[0];

  // 2. If it contains email-like separators, extract the first segment
  if (first.includes('.') || first.includes('_') || first.includes('-')) {
    const subParts = first.split(/[._\-+]/).filter(Boolean);
    if (subParts.length > 0) {
      first = subParts[0];
    }
  }

  // 3. Strip trailing numbers if the remaining letters are a valid name
  const lettersOnly = first.replace(/\d+$/, '');
  if (lettersOnly.length >= 2) {
    first = lettersOnly;
  }

  return first.charAt(0).toUpperCase() + first.slice(1);
};

const getStoreDisplayName = (ticket: any) => {
  if (ticket?.store?.name) return ticket.store.name;
  if (ticket?.store_name) return ticket.store_name;
  if (ticket?.store?.slug) return ticket.store.slug;
  if (ticket?.store_slug) return ticket.store_slug;
  return 'Katalog Merchant';
};

const getStorePlanBadge = (ticket: any) => {
  const plan = ticket?.store?.plan || ticket?.store_plan || 'free';
  return plan.toUpperCase();
};

const getUserRequesterName = (ticket: any, msgSender?: any) => {
  if (msgSender?.name && !msgSender.name.includes('@')) return getFirstName(msgSender.name);
  if (ticket?.user?.name && !ticket.user.name.includes('@')) return getFirstName(ticket.user.name);
  const rawEmail = ticket?.user?.email || ticket?.user_email || msgSender?.email || '';
  if (rawEmail) {
    const prefix = rawEmail.split('@')[0];
    if (prefix) return getFirstName(prefix);
  }
  return 'Merchant';
};

const getMerchantDisplayName = (ticket: any, msgSender?: any) => {
  return getStoreDisplayName(ticket);
};

export const PlatformRolePortal: React.FC<MobilePlatformRolePortalProps> = ({
  token,
  currentUser,
  onBack,
  onOpenRBAC,
  onLogout
}) => {
  const platformBranding = usePlatformBranding({ syncHead: true });
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;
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
    textMuted: isDark ? '#94a3b8' : '#64748b',
    inputBg: isDark ? '#0f172a' : '#ffffff',
    inputBorder: isDark ? 'rgba(255, 255, 255, 0.14)' : '#cbd5e1',
    quoteBg: isDark ? 'rgba(0, 0, 0, 0.3)' : '#f1f5f9',
    modalBg: isDark ? '#0f172a' : '#ffffff',
    modalOverlay: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.45)',
    shadow: isDark ? '0 8px 25px rgba(0, 0, 0, 0.35)' : '0 4px 20px rgba(0, 0, 0, 0.06)',
    cardShadow: isDark ? '0 4px 15px rgba(0, 0, 0, 0.2)' : '0 2px 10px rgba(0, 0, 0, 0.04)',
    chipActiveBg: isDark ? '#38bdf8' : '#0284c7',
    chipActiveText: isDark ? '#000000' : '#ffffff',
    chipInactiveBg: isDark ? '#1e293b' : '#f1f5f9',
    chipInactiveText: isDark ? '#94a3b8' : '#64748b'
  };

  const roleSlug = currentUser?.platform_role || (currentUser?.is_superadmin ? 'superadmin' : 'merchant');
  const roleBadge = getRoleBadge(roleSlug);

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
  const canSendBroadcast = canAccessBroadcast;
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
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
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
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  };
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);

  // Support Division & Master Data Sub-Navigation State
  const [supportSubView, setSupportSubView] = useState<'tickets'>('tickets');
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
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showFooterStatusMenu, setShowFooterStatusMenu] = useState(false);

  const getTicketStatusMeta = (status: string) => {
    switch (status) {
      case 'open':
        return {
          id: 'open',
          label: 'Open (Baru)',
          shortLabel: 'Baru',
          color: '#06b6d4',
          bg: isDark ? 'rgba(6, 182, 212, 0.16)' : 'rgba(6, 182, 212, 0.1)',
          border: isDark ? 'rgba(6, 182, 212, 0.35)' : 'rgba(6, 182, 212, 0.25)',
          desc: 'Tiket baru, menunggu respons pertama CS'
        };
      case 'waiting_agent':
        return {
          id: 'waiting_agent',
          label: 'Butuh Respon CS',
          shortLabel: 'Respon CS',
          color: isDark ? '#38bdf8' : '#0284c7',
          bg: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
          border: isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)',
          desc: 'Merchant telah membalas, menunggu respons tim CS'
        };
      case 'in_progress':
        return {
          id: 'in_progress',
          label: 'Proses (In Progress)',
          shortLabel: 'Proses',
          color: isDark ? '#fbbf24' : '#d97706',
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
          color: isDark ? '#34d399' : '#059669',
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
  const [templateLimit, setTemplateLimit] = useState(10);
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

  useEffect(() => {
    setTemplatePage(1);
  }, [debouncedTemplateSearch, templateCategoryFilter]);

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

  useEffect(() => {
    if (!showTemplateModal) {
      setTemplateSheetDragY(0);
      setIsTemplateSheetDragging(false);
    }
  }, [showTemplateModal]);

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
    if (delta > 0) {
      setStatusSheetDragY(delta);
    } else {
      setStatusSheetDragY(delta * 0.18);
    }
  };

  const handleStatusSheetDragEnd = () => {
    if (!isStatusSheetDragging) return;
    setIsStatusSheetDragging(false);
    if (statusSheetDragY > 75) {
      setShowFooterStatusMenu(false);
    }
    setStatusSheetDragY(0);
  };

  useEffect(() => {
    if (!showFooterStatusMenu) {
      setStatusSheetDragY(0);
      setIsStatusSheetDragging(false);
    }
  }, [showFooterStatusMenu]);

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
    if (delta > 0) {
      setTemplateFormDragY(delta);
    } else {
      setTemplateFormDragY(delta * 0.18);
    }
  };

  const handleTemplateFormDragEnd = () => {
    if (!isTemplateFormDragging) return;
    setIsTemplateFormDragging(false);
    if (templateFormDragY > 75) {
      setShowTemplateFormModal(false);
    }
    setTemplateFormDragY(0);
  };

  useEffect(() => {
    if (!showTemplateFormModal) {
      setTemplateFormDragY(0);
      setIsTemplateFormDragging(false);
    }
  }, [showTemplateFormModal]);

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
  useEffect(() => {
    if (templateCategoryFilter !== 'all' && desktopTemplateCategoryOptions.length > 1) {
      const exists = desktopTemplateCategoryOptions.some(opt => opt.value === templateCategoryFilter);
      if (!exists) {
        setTemplateCategoryFilter('all');
      }
    }
  }, [desktopTemplateCategoryOptions, templateCategoryFilter]);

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

  useEffect(() => {
    if (!showOptionsMenu) {
      setSheetDragY(0);
      setIsDraggingSheet(false);
    }
  }, [showOptionsMenu]);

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
  const [isSubmittingModeration, setIsSubmittingModeration] = useState<boolean>(false);
  const isSubmittingModerationRef = useRef<boolean>(false);
  const [showModerationConfirmModal, setShowModerationConfirmModal] = useState<boolean>(false);
  const [bannedConfirmModalReport, setBannedConfirmModalReport] = useState<any | null>(null);
  const [bannedConfirmInput, setBannedConfirmInput] = useState<string>('');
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
  const [isLoadingReportDetail, setIsLoadingReportDetail] = useState<boolean>(false);
  const [dormancyMetrics, setDormancyMetrics] = useState<any | null>(null);

  const formatCatalogType = (pType?: string) => {
    const clean = (pType || '').toLowerCase().trim();
    switch (clean) {
      case 'fauna':
        return 'Satwa';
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
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsLoadingMore, setTicketsLoadingMore] = useState(false);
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
      .filter(([_, count]) => count > 0)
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
  useEffect(() => {
    if (ticketCategoryFilter !== 'all' && desktopTicketCategoryOptions.length > 1) {
      if (!desktopTicketCategoryOptions.some(c => c.value === ticketCategoryFilter)) {
        setTicketCategoryFilter('all');
      }
    }
  }, [desktopTicketCategoryOptions, ticketCategoryFilter]);

  useEffect(() => {
    if (ticketPriorityFilter !== 'all' && desktopTicketPriorityOptions.length > 1) {
      if (!desktopTicketPriorityOptions.some(p => p.value === ticketPriorityFilter)) {
        setTicketPriorityFilter('all');
      }
    }
  }, [desktopTicketPriorityOptions, ticketPriorityFilter]);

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
  useEffect(() => {
    if (reportsFilter !== 'all' && reportStatusOptions.length > 1) {
      if (!reportStatusOptions.some(opt => opt.value === reportsFilter)) {
        setReportsFilter('all');
      }
    }
  }, [reportStatusOptions, reportsFilter]);

  useEffect(() => {
    if (reportsTargetFilter !== 'all' && reportTargetOptions.length > 1) {
      if (!reportTargetOptions.some(opt => opt.value === reportsTargetFilter)) {
        setReportsTargetFilter('all');
      }
    }
  }, [reportTargetOptions, reportsTargetFilter]);

  // Trigger Compliance Reports fetch only when Compliance tab is active
  useEffect(() => {
    if (!token || !canAccessCompliance || activeView !== 'reports') return;
    const timer = setTimeout(() => {
      fetchReportsList(1, reportsFilter, reportsTargetFilter, reportsSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [activeView, reportsFilter, reportsTargetFilter, reportsSearchQuery, token, canAccessCompliance]);

  const canManagePlans = canManagePaymentSettings || canManageSystemSettings;
  const [financeSubTab, setFinanceSubTab] = useFinanceSection(activeView === 'finance', canManagePaymentSettings, canManageCoupons, canReadOrders, canManagePlans);
  const orderPage = useFinancePage('orders', activeView === 'finance' && financeSubTab === 'orders' && canReadOrders, token);
  const couponPage = useFinancePage('coupons', activeView === 'finance' && financeSubTab === 'coupons' && canManageCoupons, token);
  const { data: orders, input: ordersSearchQuery, setKeyword: setOrdersSearchQuery } = orderPage;
  const { data: coupons, loading: loadingCoupons, input: couponSearchQuery, setKeyword: setCouponSearchQuery, refresh: fetchCoupons } = couponPage;
  const [financeSummary, setFinanceSummary] = useState({ total: 0, pending: 0 });
  const orderPageProvidesTotals = activeView === 'finance' && financeSubTab === 'orders' && !orderPage.keyword;
  useEffect(() => {
    if (orderPageProvidesTotals && orderPage.ready) {
      const { total = 0, pending = 0 } = orderPage.summary;
      setFinanceSummary({ total, pending });
    }
  }, [orderPageProvidesTotals, orderPage.ready, orderPage.summary]);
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
    if (token) {
      void refreshCouponPlanOptions();
    }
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

  const [broadcastActiveCount, setBroadcastActiveCount] = useState<number>(0);
  const [broadcastSubViewState, setBroadcastSubViewState] = useState<string>('list');
  const [broadcastRefreshRev, setBroadcastRefreshRev] = useState<number>(0);

  const [automationRevision, setAutomationRevision] = useState(0);

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditLimit, setAuditLimit] = useState<number>(15);
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<string>('all');
  const [auditRoleFilter, setAuditRoleFilter] = useState<string>('all');
  const [auditSearchInput, setAuditSearchInput] = useState<string>('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState<string>('');
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(false);
  const [selectedAuditLog, setSelectedAuditLog] = useState<any | null>(null);
  const [showAuditDetailModal, setShowAuditDetailModal] = useState<boolean>(false);
  const [copiedAuditPayload, setCopiedAuditPayload] = useState<boolean>(false);
  const [quickJumpPageInput, setQuickJumpPageInput] = useState<string>('');
  const [isVerifyingAudit, setIsVerifyingAudit] = useState<boolean>(false);
  const [auditVerifyReport, setAuditVerifyReport] = useState<AuditChainVerifyReport | null>(null);
  const [isExportingAudit, setIsExportingAudit] = useState<boolean>(false);

  // State: Google AdSense & Analytics Settings
  const [monetizationTab, setMonetizationTab] = useState<'adsense' | 'analytics'>('adsense');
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
  const [copiedAdsTxt, setCopiedAdsTxt] = useState(false);
  const savedQrisImageRef = useRef<string>('');
  const [pendingQRISImage, setPendingQRISImage] = useState<StagedImageSelection | null>(null);
  const [pendingRekberLogo, setPendingRekberLogo] = useState<StagedImageSelection | null>(null);
  const pendingQRISRef = useRef<StagedImageSelection | null>(null);
  const pendingRekberRef = useRef<StagedImageSelection | null>(null);
  pendingQRISRef.current = pendingQRISImage;
  pendingRekberRef.current = pendingRekberLogo;

  useEffect(() => {
    return () => {
      revokePendingBlobUrl(pendingQRISRef.current?.previewUrl);
      revokePendingBlobUrl(pendingRekberRef.current?.previewUrl);
    };
  }, []);

  // Selected item Modals & Bottom Sheets
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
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
    const authToken = token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '');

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

  // Send periodic presence heartbeat (12s interval < 35s Redis TTL, only when Support view is active)
  useEffect(() => {
    if (!selectedTicket || activeView !== 'support' || !token || !canAccessSupport) {
      setActivePresences([]);
      prevTypingSentRef.current = false;
      return;
    }

    const sendPresence = async (isTyping = false) => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await fetch(`/api/admin/support/tickets/${selectedTicket.id}/presence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_typing: isTyping })
        });
      } catch (err) {
        // Ignore network hiccups
      }
    };

    const fetchPresence = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(`/api/admin/support/tickets/${selectedTicket.id}/presence`, {
          credentials: 'include'
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            setActivePresences(json.data);
          }
        }
      } catch (err) {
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
  }, [selectedTicket?.id, activeView, token, canAccessSupport]);

  // Debounced Typing Indicator: sends both true when typing and false when input cleared
  useEffect(() => {
    if (!selectedTicket?.id || !token || !canAccessSupport) return;
    if (isTypingDebounceTimerRef.current) {
      clearTimeout(isTypingDebounceTimerRef.current);
    }
    const isTyping = replyText.trim().length > 0;
    if (!isTyping && !prevTypingSentRef.current) return;

    const delay = isTyping ? 900 : 400;
    isTypingDebounceTimerRef.current = setTimeout(async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        await fetch(`/api/admin/support/tickets/${selectedTicket.id}/presence`, {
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
  }, [replyText, selectedTicket?.id, token, canAccessSupport]);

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
    if (delta > 0) {
      setDropdownDragY(delta);
    } else {
      setDropdownDragY(delta * 0.18);
    }
  };

  const handleDropdownDragEnd = () => {
    if (!isDropdownDragging) return;
    setIsDropdownDragging(false);
    if (dropdownDragY > 75) {
      setCrudDropdownPicker(null);
    }
    setDropdownDragY(0);
  };

  useEffect(() => {
    if (!crudDropdownPicker) {
      setDropdownDragY(0);
      setIsDropdownDragging(false);
      setExpandedDropdownInfoValue(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCrudDropdownPicker(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [crudDropdownPicker]);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMsg({ text: compactToastMessage(text), type });
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleCopyAdsTxt = () => {
    if (googleSettings.ads_txt_content) {
      navigator.clipboard.writeText(googleSettings.ads_txt_content);
      setCopiedAdsTxt(true);
      showToast('Baris ads.txt disalin ke clipboard', 'info');
      setTimeout(() => setCopiedAdsTxt(false), 2000);
    }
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
  const [isChimeMuted, setIsChimeMuted] = useState<boolean>(() => {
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
          setTickets(prev => [...prev, ...mappedData]);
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

  const handleLoadMoreTickets = () => {
    if (ticketsLoadingMore || !ticketsPagination.has_more) return;
    fetchTickets(ticketsPagination.page + 1, true);
  };

  // Re-fetch tickets server-side whenever active filters or debounced search query change (HANYA saat tab support aktif)
  useEffect(() => {
    if (canAccessSupport && token && activeView === 'support') {
      fetchTickets(1, false);
    }
  }, [token, canAccessSupport, activeView, ticketsFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, resolvedTimeRangeFilter, debouncedTicketSearch]);

  // Polling santai fallback (45 detik saat aktif, data utama di-push secara instan via SSE)
  useEffect(() => {
    if (!token || !canAccessSupport || activeView !== 'support') return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchTickets(1, false);
    }, 45000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && activeView === 'support') {
        fetchTickets(1, false);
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
      fetchReportsList(1, reportsFilter, reportsTargetFilter, debouncedReportsSearch);
    }
  }, [token, canAccessCompliance, activeView, reportsFilter, reportsTargetFilter, debouncedReportsSearch]);

  const selectedTicketRef = useRef<any>(selectedTicket);
  const activeViewRef = useRef<string>(activeView);
  useEffect(() => {
    selectedTicketRef.current = selectedTicket;
  }, [selectedTicket]);
  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  const sseTokenRef = useRef(token);
  sseTokenRef.current = token;
  const hasSseToken = Boolean(token);

  const [platformNotifRefreshSignal, setPlatformNotifRefreshSignal] = useState(0);
  const orderPageRefreshRef = useRef(orderPage.refresh);
  orderPageRefreshRef.current = orderPage.refresh;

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
            onLogout?.();
            return;
          }

            if (event === 'ticket_created' && ticket) {
              playSupportChime();
              const ticketNum = ticket.ticket_number || `#TCK-${ticket.id}`;
              const merchantName = ticket.store?.store_title || ticket.user?.name || ticket.store?.name || 'Merchant';
              sendSupportNotification(
                `Tiket Bantuan Baru: ${ticketNum}`,
                `${merchantName}: ${ticket.subject || 'Kendala baru memerlukan tindakan CS'}`
              );

              setTicketsMetrics((prev: any) => ({
                ...prev,
                total: (prev.total || 0) + 1,
                action_required: (prev.action_required || 0) + 1,
                urgent: (ticket.priority === 'urgent' || ticket.priority === 'high') ? (prev.urgent || 0) + 1 : prev.urgent
              }));

              fetchTickets(1, false);
            } else if (event === 'ticket_reply_from_user' && ticket) {
              playSupportChime();
              const ticketNum = ticket.ticket_number || `#TCK-${ticket.ticket_id}`;
              const sender = ticket.sender_name || 'Merchant';
              const snippet = ticket.message?.message || '';
              sendSupportNotification(
                `Balasan Baru: ${ticketNum}`,
                `${sender}: ${snippet}`
              );

              setTicketsMetrics((prev: any) => ({
                ...prev,
                action_required: (prev.action_required || 0) + 1
              }));

              fetchTickets(1, false);
              if (currentSelected && (currentSelected.id === ticket.ticket_id || currentSelected.ticket_number === ticket.ticket_number)) {
                handleOpenTicketChat({ id: currentSelected.id, ticket_number: currentSelected.ticket_number }, false);
              }
            } else if ((event === 'ticket_status_updated' || event === 'ticket_internal_note_added') && ticket) {
              fetchTickets(1, false);
              if (currentSelected && (currentSelected.id === ticket.ticket_id || currentSelected.id === ticket.id || currentSelected.ticket_number === ticket.ticket_number)) {
                handleOpenTicketChat({ id: currentSelected.id, ticket_number: currentSelected.ticket_number }, false);
              }
            } else if (event === 'ticket_status_updated') {
              fetchTickets(1, false);
            } else if (event === 'notification' && notification) {
              setPlatformNotifRefreshSignal((n) => n + 1);
              if (notification.type === 'ticket' || notification.link_sub_tab === 'support') {
                playSupportChime();
                sendSupportNotification(notification.title, notification.message);
                fetchTickets(1, false);
              } else if ((notification.category === 'KEUANGAN' || notification.link_sub_tab === 'finance') && (caps.isSuperAdmin || canReadOrders)) {
                playSupportChime();
                showToast(`${notification.title}: ${notification.message}`, 'success');
                sendSupportNotification(notification.title, notification.message);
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
            savedQrisImageRef.current = (d.payment_qris_manual_image || '').trim();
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
  }, [token, canAccessAudit, auditLimit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, auditPage]);

  // Lazy-load audit logs only when activeView === 'audit' or query filters change
  useEffect(() => {
    if (activeView === 'audit' && canAccessAudit) {
      fetchAuditLogs(auditPage);
    }
  }, [activeView, canAccessAudit, auditPage, auditLimit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, fetchAuditLogs]);

  useModalBackHandler({
    isOpen: showAuditDetailModal,
    onClose: () => setShowAuditDetailModal(false),
    modalId: 'desktop_audit_detail_modal'
  });

  const lastLoadDataKeyRef = useRef('');
  useEffect(() => {
    const key = `${activeView}::${token ? 'auth' : 'anon'}`;
    if (lastLoadDataKeyRef.current === key) return;
    lastLoadDataKeyRef.current = key;
    loadData(false);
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
            handleOpenModerationPage(found, false);
          } else if (token && canAccessCompliance) {
            fetch(`/api/admin/reports/${reportParam}`, {
              credentials: 'include'
            })
              .then(res => res.json())
              .then(d => {
                if (d.success && d.data) {
                  handleOpenModerationPage(d.data, false);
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
  }, [token, canAccessBroadcast, reports, activeView]);

  // Deep-link direct report moderation page synchronization
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const reportParam = urlParams.get('report_id') || urlParams.get('report');
    const tabParam = (urlParams.get('tab') || urlParams.get('view') || '').toLowerCase();
    
    if (reportParam || tabParam === 'reports' || ['compliance', 'laporan'].includes(tabParam)) {
      if (reportParam) {
        if (reports.length > 0) {
          const found = reports.find(r => r.report_number === reportParam || String(r.id) === String(reportParam));
          if (found && (!moderationModalReport || (moderationModalReport.report_number !== reportParam && String(moderationModalReport.id) !== String(reportParam)))) {
            handleOpenModerationPage(found, false);
          }
        } else if (token && canAccessCompliance) {
          fetch(`/api/admin/reports/${reportParam}`, {
            credentials: 'include'
          })
            .then(res => res.json())
            .then(d => {
              if (d.success && d.data) {
                handleOpenModerationPage(d.data, false);
              }
            })
            .catch(() => {});
        }
      }
    }
  }, [reports, token, canAccessCompliance]);

  // Deep-link direct ticket chat & broadcast detail synchronization
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = (urlParams.get('tab') || urlParams.get('view') || '').toLowerCase();
    const ticketParam = urlParams.get('ticket') || urlParams.get('ticket_id');
    const subtabParam = (urlParams.get('subtab') || urlParams.get('subview') || urlParams.get('action') || '').toLowerCase();
    const broadcastId = urlParams.get('broadcast_id') || urlParams.get('broadcast') || urlParams.get('notif_id');
    
    if (ticketParam) {
      if (activeView !== 'support') setActiveView('support');
    } else if (broadcastId || tabParam === 'broadcast' || ['siaran', 'notifikasi'].includes(tabParam)) {
      if (activeView !== 'broadcast') setActiveView('broadcast');
      if (['create', 'new', 'tambah', 'buat'].includes(subtabParam)) {
        setBroadcastSubViewState('create');
      } else if (broadcastId || subtabParam === 'detail') {
        setBroadcastSubViewState('detail');
      } else {
        setBroadcastSubViewState('list');
      }
    }

    if (ticketParam && !selectedTicket && canAccessSupport && token) {
      const existingInList = tickets.find(t => t.ticket_number === ticketParam || String(t.id) === String(ticketParam));
      if (existingInList) {
        handleOpenTicketChat(existingInList, false);
      } else {
        fetch(`/api/admin/support/tickets/${ticketParam}`, {
          credentials: 'include'
        })
          .then(res => res.json())
          .then(d => {
            if (d.success && d.data) {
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
  }, [tickets, token, canAccessBroadcast, canAccessSupport]);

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

  // Support Status Update (Open, In Progress, Waiting User, Resolved, Closed)
  const handleUpdateTicketStatus = async (ticketId: number | string, status: string) => {
    try {
      const res = await fetch(`/api/admin/support/tickets/${ticketId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        const statusLabel = 
          status === 'open' ? 'OPEN' :
          status === 'in_progress' ? 'SEDANG DIPROSES' :
          status === 'waiting_user' ? 'MENUNGGU MERCHANT' :
          status === 'resolved' ? 'TERSELESAIKAN' :
          status === 'closed' ? 'DITUTUP' : status.toUpperCase();
        showToast(`Status tiket diubah ke ${statusLabel}`, 'success');
        loadData();
        if (selectedTicket && selectedTicket.id === ticketId) {
          setSelectedTicket((prev: any) => ({ ...prev, status }));
        }
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Gagal memperbarui status tiket', 'error');
      }
    } catch {
      showToast('Gagal memperbarui tiket', 'error');
    }
  };

  // Compliance Reports List Server-Side Fetcher
  const fetchReportsList = async (
    page = 1,
    status = reportsFilter,
    target = reportsTargetFilter,
    search = reportsSearchQuery,
    limit?: number
  ) => {
    if (!token) return;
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
    }
  };

  // Compliance Status & Moderation Action Update
  const handleUpdateReportStatus = async (
    reportId: number, 
    status: string, 
    actionTaken: string = 'none', 
    adminNotes: string = '',
    applyEnforcement: boolean = true
  ) => {
    if (isSubmittingModerationRef.current) return;
    isSubmittingModerationRef.current = true;
    setIsSubmittingModeration(true);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status, 
          action_taken: actionTaken, 
          admin_notes: adminNotes,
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
        fetchReportsList(reportsPagination.page);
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
    setModerationNotes(report.admin_notes || '');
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
            setModerationNotes(d.data.admin_notes || '');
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
    const originalAmount = Number(o?.original_amount ?? (finalAmount > 0 ? finalAmount : 99000));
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
            color: isDark ? '#38bdf8' : '#0284c7',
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
                color: isDark ? '#34d399' : '#059669',
                bg: 'rgba(16, 185, 129, 0.14)',
                border: 'rgba(16, 185, 129, 0.35)'
              }
            : {
                key: 'manual_bank' as const,
                label: 'TRANSFER BANK MANUAL',
                shortLabel: 'Transfer Bank',
                modeDesc: 'Verifikasi Mutasi Rekening & Kode Unik',
                color: isDark ? '#fbbf24' : '#d97706',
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
              color: isDark ? '#38bdf8' : '#0284c7',
              bg: 'rgba(56, 189, 248, 0.15)',
              border: 'rgba(56, 189, 248, 0.35)'
            }
          : isGatewayAwaitingCustomer
            ? {
                label: 'MENUNGGU PEMBAYARAN DI AULAA',
                shortLabel: 'Menunggu Aulaa',
                color: isDark ? '#fbbf24' : '#d97706',
                bg: 'rgba(245, 158, 11, 0.15)',
                border: 'rgba(245, 158, 11, 0.35)'
              }
            : isPending
              ? {
                  label: 'MENUNGGU PEMBAYARAN',
                  shortLabel: 'Pending Bayar',
                  color: isDark ? '#facc15' : '#d97706',
                  bg: 'rgba(250, 204, 21, 0.15)',
                  border: 'rgba(250, 204, 21, 0.35)'
                }
          : isActive
            ? {
                label: 'LUNAS & PAKET AKTIF',
                shortLabel: 'Aktif / Lunas',
                color: isDark ? '#34d399' : '#059669',
                bg: 'rgba(16, 185, 129, 0.15)',
                border: 'rgba(16, 185, 129, 0.35)'
              }
            : rawStatus === 'expired'
              ? {
                  label: 'KEDALUWARSA',
                  shortLabel: 'Kedaluwarsa',
                  color: '#94a3b8',
                  bg: 'rgba(148, 163, 184, 0.15)',
                  border: 'rgba(148, 163, 184, 0.35)'
                }
              : rawStatus === 'failed'
                ? {
                    label: 'PEMBAYARAN GAGAL',
                    shortLabel: 'Gagal Bayar',
                    color: '#f87171',
                    bg: 'rgba(239, 68, 68, 0.15)',
                    border: 'rgba(239, 68, 68, 0.35)'
                  }
                : rawStatus === 'cancelled' || rawStatus === 'canceled'
                  ? {
                      label: 'DIBATALKAN',
                      shortLabel: 'Dibatalkan',
                      color: '#94a3b8',
                      bg: 'rgba(148, 163, 184, 0.15)',
                      border: 'rgba(148, 163, 184, 0.35)'
                    }
                  : {
                      label: 'DITOLAK / DIBATALKAN',
                      shortLabel: 'Ditolak',
                      color: '#f87171',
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
    const customerPhone = o?.sender_phone || o?.user?.whatsapp || o?.store?.whatsapp_number || '';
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

  // Save Google AdSense & Analytics Settings
  const handleSaveGoogleSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        ads_enabled: googleSettings.ads_enabled ?? '0',
        ads_client_id: googleSettings.ads_client_id ?? '',
        ads_auto_enabled: googleSettings.ads_auto_enabled ?? '1',
        ads_slot_header: googleSettings.ads_slot_header ?? '',
        ads_slot_infeed: googleSettings.ads_slot_infeed ?? '',
        ads_slot_product_detail: googleSettings.ads_slot_product_detail ?? '',
        ads_slot_bottom: googleSettings.ads_slot_bottom ?? '',
        ads_test_mode: googleSettings.ads_test_mode ?? '1',
        ads_txt_content: googleSettings.ads_txt_content ?? '',
        ga_enabled: googleSettings.ga_enabled ?? '0',
        ga_measurement_id: googleSettings.ga_measurement_id ?? '',
      };
      const res = await fetch('/api/admin/monetization/settings', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        showToast('Pengaturan Google AdSense & Analytics berhasil disimpan!', 'success');
        loadData();
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan pengaturan Google', 'error');
      }
    } catch {
      showToast('Kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setSavingSettings(false);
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
        savedQrisImageRef.current = resolvedQris.finalUrl;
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

  const pendingReportsCount = reports.filter(r => r.status === 'pending').length;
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
  const totalAlertsCount = pendingReportsCount + actionRequiredTicketsCount + pendingOrdersCount + (dormancyMetrics?.dormant_stores || 0);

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

  useEffect(() => {
    const current = ticketPriorityFilter === 'urgent' ? 'urgent' : ticketsFilter;
    if (current !== 'all' && supportTriageStatusOptions.length > 0) {
      if (!supportTriageStatusOptions.some(opt => opt.value === current)) {
        handleTriageFilterChange('all');
      }
    }
  }, [supportTriageStatusOptions, ticketsFilter, ticketPriorityFilter]);

  // Auto-scroll chat stream to bottom when ticket is opened or new messages arrive
  useEffect(() => {
    if (selectedTicket) {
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
  }, [selectedTicket?.id, selectedTicket?.messages?.length]);

  // Complete dictionary of all platform modules for metadata & headers
  const allModules: Record<ActiveView, { title: string; subtitle: string }> = {
    dashboard: { title: 'Dashboard', subtitle: 'Pusat Ringkasan Eksekutif' },
    rbac: { title: 'Staf & RBAC', subtitle: 'Matriks & Izin Akses' },
    stores: { title: 'Tata Kelola Merchant', subtitle: `${dormancyMetrics?.active_stores || 1} Merchant Terdaftar` },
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
    audit: { title: 'Audit Trail', subtitle: `${auditLogs.length} Log Aktivitas` },
    security: { title: 'Keamanan & Sesi', subtitle: 'MFA & Perangkat Terhubung' },
    master_data: { 
      title: 'Master Data & Konten', 
      subtitle: masterSubView === 'company'
        ? 'Profil Perusahaan (PT), Alamat & Kontak Resmi'
        : masterSubView === 'faq'
          ? 'Master FAQ (Pertanyaan & Jawaban Umum)'
          : masterSubView === 'branding'
            ? 'Logo Header, Favicon & Identitas Email'
            : masterSubView === 'domains' 
              ? 'Whitelist URL & Navigasi Ekosistem' 
              : (masterSubView === 'templates' 
                ? `${cannedTemplates.length} Template Pesan Cepat CS` 
                : (masterSubView === 'rekber' 
                  ? 'Integrasi Rekber Syariah (rekbersyariah.com)' 
                  : (masterSubView === 'policies' 
                    ? 'Kebijakan, Regulasi & Ketentuan Legal Platform' 
                    : 'Perusahaan, Branding, FAQ, Kebijakan & Data Master')))
    },
    safe_domains: { title: 'Master Domain Aman', subtitle: 'Whitelist URL & Navigasi Bebas Hambatan' },
    policies: { title: 'Kebijakan & Legalitas Platform', subtitle: '7 Pilar Regulasi & Kontrol Versi' },
    branding: { title: 'Branding & Logo Platform', subtitle: 'Logo Header, Favicon & Header Email' },
    market_intel: { title: 'Riset Pasar B2B', subtitle: 'Tren Hype, Demand Gap & Benchmark Harga' },
  };

  // Specialized Platform & System Management Modules on Dashboard Grid
  const dashboardGridItems = [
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
    (activeView === 'support' && Boolean(selectedTicket)) ||
    (activeView === 'finance' && Boolean(selectedProofOrder));

  // =========================================================================
  // DYNAMIC CONTEXTUAL HEADER CONFIGURATION (Industry Standard Best Practice)
  // =========================================================================
  const headerConfig = useMemo<ContextualHeaderConfig>(() => {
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Data platform berhasil diperbarui', 'success');
            }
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
              iconColor: '#38bdf8',
              onClick: () => {
                window.dispatchEvent(new CustomEvent('catavor:refresh-domains'));
                showToast('Data whitelist domain diperbarui', 'success');
              }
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
              iconColor: '#10b981',
              onClick: () => {
                loadData();
                showToast('Daftar template CS diperbarui', 'success');
              }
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Data master berhasil disegarkan', 'success');
            }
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
          subtitle: `${getStoreDisplayName(selectedTicket)} • Status: ${String(selectedTicket.status || 'open').toUpperCase()}`,
          items: [
            ...(canReplySupport && selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' ? [{
              id: 'resolve_ticket',
              label: 'Tandai Tiket Selesai',
              description: 'Ubah status ke Resolved (Teratasi)',
              icon: <CheckCircle2 size={18} />,
              iconBg: 'rgba(16, 185, 129, 0.15)',
              iconColor: '#10b981',
              onClick: () => handleUpdateTicketStatus(selectedTicket.id, 'resolved')
            }] : []),
            ...(canReplySupport && selectedTicket.status !== 'closed' ? [{
              id: 'close_ticket',
              label: 'Tutup Tiket Permanen',
              description: 'Kunci tiket dan akhiri percakapan',
              icon: <XCircle size={18} />,
              iconBg: 'rgba(239, 68, 68, 0.15)',
              iconColor: '#ef4444',
              onClick: () => handleUpdateTicketStatus(selectedTicket.id, 'closed')
            }] : []),
            {
              id: 'copy_ticket_info',
              label: 'Salin Nomor & Info Tiket',
              description: 'Salin nomor tiket ke papan klip',
              icon: <Copy size={18} />,
              iconBg: 'rgba(56, 189, 248, 0.15)',
              iconColor: '#38bdf8',
              onClick: () => {
                const text = `Tiket #${selectedTicket.ticket_number || selectedTicket.id} - ${getStoreDisplayName(selectedTicket)}: ${selectedTicket.subject || ''}`;
                navigator.clipboard.writeText(text);
                showToast('Info tiket disalin ke clipboard', 'success');
              }
            },
            {
              id: 'manage_templates',
              label: 'Kelola Template Pesan CS',
              description: 'Atur shortcut pesan tanggapan cepat',
              icon: <Zap size={18} />,
              iconBg: 'rgba(245, 158, 11, 0.15)',
              iconColor: '#f59e0b',
              onClick: () => handleSwitchView('master_data', 'templates')
            },
            {
              id: 'close_chat',
              label: 'Tutup Obrolan (Kembali)',
              description: 'Kembali ke daftar tiket helpdesk',
              icon: <ArrowLeft size={18} />,
              iconBg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.06)',
              iconColor: theme.textPrimary,
              onClick: () => handleCloseTicketChat()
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Daftar tiket helpdesk diperbarui', 'success');
            }
          },
          {
            id: 'canned_templates',
            label: 'Katalog Template Cepat CS',
            description: 'Kelola balasan cepat respon tiket',
            icon: <Zap size={18} />,
            iconBg: 'rgba(245, 158, 11, 0.15)',
            iconColor: '#f59e0b',
            onClick: () => handleSwitchView('master_data', 'templates')
          },
          {
            id: 'copy_stats',
            label: 'Salin Ringkasan Helpdesk',
            description: 'Salin rekap jumlah tiket aktif & respon',
            icon: <Copy size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981',
            onClick: () => {
              const summary = `Ringkasan Helpdesk: ${tickets.length} total tiket, ${urgentTicketsCount} tiket prioritas tinggi.`;
              navigator.clipboard.writeText(summary);
              showToast('Ringkasan disalin', 'success');
            }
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
                iconColor: '#10b981',
                onClick: () => handleUpdateOrderStatus(selectedProofOrder.id, 'active')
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
                isDestructive: true,
                onClick: () => {
                  setRejectingOrder(selectedProofOrder);
                  setRejectReasonInput(desc.rejectionReason || '');
                }
              }
            ] : []),
            ...(canManageFinance && !desc.isPending ? [
              {
                id: 'reset_pending',
                label: 'Kembalikan ke Antrean Pending',
                description: 'Ubah kembali status transaksi menjadi menunggu verifikasi',
                icon: <RotateCcw size={18} />,
                iconBg: 'rgba(245, 158, 11, 0.15)',
                iconColor: '#f59e0b',
                onClick: () => handleUpdateOrderStatus(selectedProofOrder.id, 'pending_verification')
              }
            ] : []),
            ...(desc.configType === 'gateway_aulaa' ? [
              {
                id: 'sync_aulaa',
                label: 'Sinkronisasi Status Aulaa',
                description: 'Cek pembaruan pembayaran real-time dari gateway Aulaa',
                icon: <RefreshCw size={18} />,
                iconBg: 'rgba(56, 189, 248, 0.15)',
                iconColor: '#38bdf8',
                onClick: () => handleSyncOrderWithAulaa(selectedProofOrder.id)
              }
            ] : []),
            {
              id: 'copy_order_info',
              label: 'Salin Detail Pesanan',
              description: 'Salin rincian nomor invoice, metode & nominal tagihan',
              icon: <Copy size={18} />,
              iconBg: 'rgba(56, 189, 248, 0.15)',
              iconColor: '#38bdf8',
              onClick: () => {
                const text = `Invoice: ${desc.orderNumber}\nToko: ${desc.storeName}\nSistem Pembayaran: ${desc.configBadge.label} (${desc.subChannelLabel})\nNominal: Rp ${desc.finalAmount.toLocaleString('id-ID')}`;
                navigator.clipboard.writeText(text);
                showToast('Detail pesanan disalin', 'success');
              }
            },
            {
              id: 'close_proof',
              label: 'Tutup Detail Verifikasi',
              description: 'Kembali ke daftar antrean keuangan',
              icon: <ArrowLeft size={18} />,
              iconBg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.06)',
              iconColor: theme.textPrimary,
              onClick: () => setSelectedProofOrder(null)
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Data keuangan berhasil diperbarui', 'success');
            }
          },
          {
            id: 'copy_finance_summary',
            label: 'Salin Ringkasan Order',
            description: 'Salin ringkasan pesanan pending & aktif',
            icon: <Copy size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981',
            onClick: () => {
              const summary = `Keuangan Platform: ${pendingOrdersCount} pesanan menunggu verifikasi bukti transfer.`;
              navigator.clipboard.writeText(summary);
              showToast('Ringkasan keuangan disalin', 'success');
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              setBroadcastRefreshRev(n => n + 1);
              showToast('Riwayat siaran diperbarui', 'success');
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('catavor:refresh-stores'));
              }
              loadData();
              showToast('Data direktori merchant diperbarui', 'success');
            }
          },
          {
            id: 'copy_stores_summary',
            label: 'Salin Ringkasan Merchant',
            description: 'Rekap merchant aktif dan status dorman',
            icon: <Copy size={18} />,
            iconBg: 'rgba(16, 185, 129, 0.15)',
            iconColor: '#10b981',
            onClick: () => {
              const summary = `Ringkasan Merchant: ${dormancyMetrics?.active_stores || 1} aktif, ${dormancyMetrics?.dormant_stores || 0} dorman.`;
              navigator.clipboard.writeText(summary);
              showToast('Ringkasan merchant disalin', 'success');
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Antrean laporan pengaduan diperbarui', 'success');
            }
          },
          {
            id: 'copy_reports_summary',
            label: 'Salin Ringkasan Laporan',
            description: 'Rekap laporan yang memerlukan tindakan',
            icon: <Copy size={18} />,
            iconBg: 'rgba(239, 68, 68, 0.15)',
            iconColor: '#ef4444',
            onClick: () => {
              const summary = `Laporan: ${pendingReportsCount} laporan pending butuh investigasi.`;
              navigator.clipboard.writeText(summary);
              showToast('Ringkasan laporan disalin', 'success');
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Matriks izin staf diperbarui', 'success');
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              loadData();
              showToast('Pengaturan monetisasi disegarkan', 'success');
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              setAutomationRevision(n => n + 1);
            }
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
            iconColor: '#38bdf8',
            onClick: () => {
              fetchAuditLogs(1);
              showToast('Log audit berhasil diperbarui', 'success');
            }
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
            iconColor: '#0284c7',
            onClick: () => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('catavor:refresh-branding'));
              }
              showToast('Pengaturan branding diperbarui', 'success');
            }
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
          iconColor: '#38bdf8',
          onClick: () => {
            loadData();
            showToast('Data modul berhasil diperbarui', 'success');
          }
        }
      ],
      includeGlobalUtilities: true
    };
  }, [
    activeView,
    masterSubView,
    broadcastSubViewState,
    selectedTicket,
    selectedProofOrder,
    isDark,
    loading,
    tickets,
    urgentTicketsCount,
    pendingOrdersCount,
    pendingReportsCount,
    dormancyMetrics,
    canAccessMasterData,
    onLogout
  ]);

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
        <div style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 99999,
          padding: '0.58rem 1rem',
          borderRadius: '1.15rem',
          backgroundColor: toastMsg.type === 'success' ? '#10b981' : toastMsg.type === 'error' ? '#ef4444' : '#3b82f6',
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
          animation: 'fadeInDown 0.25s ease-out'
        }}>
          {toastMsg.type === 'success' ? <CheckCircle2 size={15} style={{ flexShrink: 0 }} /> : toastMsg.type === 'error' ? <AlertTriangle size={15} style={{ flexShrink: 0 }} /> : <AlertCircle size={15} style={{ flexShrink: 0 }} />}
          <span style={{ whiteSpace: 'normal', lineHeight: 1.3, overflowWrap: 'break-word', textAlign: 'left' }}>{toastMsg.text}</span>
        </div>
      )}


      {/* ========================================================================= */}
      {/* 1. EXECUTIVE MASTER HEADER (When on Dashboard Menu)                       */}
      {/* ========================================================================= */}
      {activeView === 'dashboard' && false && (
        <div style={{
          position: 'sticky',
          top: 0,
          zIndex: 999,
          boxSizing: 'border-box',
          width: 'calc(100% + 1.7rem)',
          maxWidth: 'calc(100% + 1.7rem)',
          marginLeft: '-0.85rem',
          marginRight: '-0.85rem',
          marginTop: '-0.5rem',
          marginBottom: '0.65rem',
          borderRadius: 0,
          backgroundColor: isDark 
            ? 'rgba(15, 23, 42, 0.95)' 
            : 'rgba(255, 255, 255, 0.95)',
          borderTop: 'none',
          borderLeft: 'none',
          borderRight: 'none',
          borderBottom: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : '#cbd5e1'}`,
          padding: '0.65rem 0.85rem',
          boxShadow: isDark 
            ? '0 12px 35px rgba(0, 0, 0, 0.65), 0 0 18px rgba(56, 189, 248, 0.18)' 
            : '0 8px 25px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0,0,0,0.04)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem'
        }}>
          {/* Left Side: Avatar & Profile Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
            {/* Brand Logo with Live Online Dot */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff',
                border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                padding: '3px',
                boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.5)' : '0 2px 8px rgba(0,0,0,0.06)',
                transition: 'all 0.25s ease'
              }}>
                <img
                  src={appLogoImg || '/desktop/logo.png'}
                  alt="Catavor Logo"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    borderRadius: '0.6rem'
                  }}
                />
              </div>
              {/* Live Online Dot */}
              <span style={{
                position: 'absolute',
                bottom: '-2px',
                right: '-2px',
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                backgroundColor: '#10b981',
                border: `2px solid ${theme.surface}`,
                boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)'
              }} />
            </div>

            {/* Identity Stack */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'nowrap' }}>
                <h2 style={{
                  fontSize: '0.9rem',
                  fontWeight: 800,
                  margin: 0,
                  color: theme.textPrimary,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}>
                  Catavor Executive
                </h2>
                <span style={{
                  padding: '0.05rem 0.35rem',
                  borderRadius: '999px',
                  fontSize: '0.55rem',
                  fontWeight: 800,
                  backgroundColor: roleBadge.bg,
                  color: roleBadge.color,
                  border: `1px solid ${roleBadge.border}`,
                  flexShrink: 0
                }}>
                  {roleBadge.label}
                </span>
              </div>

              <span style={{
                fontSize: '0.66rem',
                color: theme.textSecondary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '220px'
              }}>
                {currentUser?.email || 'admin@catavor.com'}
              </span>
            </div>
          </div>

          {/* Right Side: Contextual Options Menu & Primary Action */}
          {headerConfig.showMenu && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
              {Boolean(headerConfig.primaryAction) && (
                <button
                  type="button"
                  onClick={() => headerConfig.primaryAction?.onClick?.()}
                  title={headerConfig.primaryAction?.title || ''}
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                    border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.3)'}`,
                    color: isDark ? '#38bdf8' : '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {headerConfig.primaryAction?.icon}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowOptionsMenu(true)}
                title={headerConfig.title || "Menu Opsi"}
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                  border: `1px solid ${theme.border}`,
                  color: theme.textPrimary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <MoreVertical size={17} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. DEDICATED EXCLUSIVE SUBPAGE HEADER (When in a specific sub-module)       */}
      {/* Redundant on Desktop and Tablet since PlatformAdminShell provides top bar. */}
      {/* ========================================================================= */}
      {activeView !== 'dashboard' && false && (() => {
        const currentItem = allModules[activeView];
        const isFooterTab = ['reports', 'support', 'finance'].includes(activeView);
        const subStatusText = 
          activeView === 'monetization' ? 'Google AdSense & GA4' :
          activeView === 'rbac' ? 'Matriks & Izin Staf' :
          activeView === 'stores' ? `${dormancyMetrics?.active_stores || 1} Merchant Terdaftar` :
          activeView === 'reports' ? `${pendingReportsCount} Laporan Pending` :
          activeView === 'support' ? (actionRequiredTicketsCount > 0 ? `${actionRequiredTicketsCount} Perlu Respon Tim` : (tickets.filter(t => t.status !== 'resolved' && t.status !== 'closed').length > 0 ? `${tickets.filter(t => t.status !== 'resolved' && t.status !== 'closed').length} Tiket Aktif` : `${tickets.length} Total Tiket`)) :
          activeView === 'finance' ? `${pendingOrdersCount} Order Pending` :
          activeView === 'broadcast' ? `${broadcastActiveCount} Siaran Aktif` :
          activeView === 'audit' ? `${auditLogs.length} Log Aktivitas` :
          currentItem?.subtitle || '';

        if (!isSubPage) return null;

        return (
          <div style={{
            position: 'sticky',
            top: 0,
            zIndex: 999,
            boxSizing: 'border-box',
            width: '100%',
            marginBottom: '0.85rem',
            borderRadius: '0.85rem',
            backgroundColor: isDark 
              ? 'rgba(15, 23, 42, 0.95)' 
              : 'rgba(255, 255, 255, 0.95)',
            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : '#cbd5e1'}`,
            padding: '0.65rem 1rem',
            boxShadow: isDark 
              ? '0 12px 35px rgba(0, 0, 0, 0.65), 0 0 18px rgba(56, 189, 248, 0.18)' 
              : '0 8px 25px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0,0,0,0.04)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem'
          }}>
            {/* Left Side: Brand Logo for Footer Tabs OR Pure Icon Back Button for Secondary Modules / Ticket Detail */}
            {(isFooterTab && !(activeView === 'support' && selectedTicket)) ? (
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff',
                border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                padding: '3px',
                flexShrink: 0,
                boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 6px rgba(0,0,0,0.05)'
              }}>
                <img
                  src={appLogoImg || '/desktop/logo.png'}
                  alt="Catavor Logo"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    borderRadius: '0.6rem'
                  }}
                />
              </div>
            ) : (
              <button
                onClick={() => {
                  smartBack(() => {
                    if (activeView === 'reports' && moderationModalReport) {
                      handleCloseModerationPage();
                    } else if (activeView === 'support' && selectedTicket) {
                      handleCloseTicketChat();
                    } else if (activeView === 'broadcast' && broadcastSubViewState !== 'list') {
                      handleSwitchView('broadcast');
                    } else if (activeView === 'master_data' && masterSubView !== 'menu') {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    } else {
                      handleSwitchView('dashboard');
                    }
                  });
                }}
                title={
                  activeView === 'reports' && moderationModalReport
                    ? "Kembali ke Antrean Laporan"
                    : activeView === 'support' && selectedTicket 
                      ? "Kembali ke Daftar Tiket" 
                      : (activeView === 'broadcast' && broadcastSubViewState !== 'list')
                        ? "Kembali ke Riwayat Siaran"
                        : (activeView === 'master_data' && masterSubView !== 'menu')
                          ? "Kembali ke Menu Master"
                          : "Kembali ke Dashboard"
                }
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '0.75rem',
                  backgroundColor: (activeView === 'broadcast' && broadcastSubViewState !== 'list') 
                    ? (isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.1)') 
                    : (isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)'),
                  border: `1px solid ${(activeView === 'broadcast' && broadcastSubViewState !== 'list') 
                    ? (isDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(245, 158, 11, 0.25)') 
                    : (isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.2)')}`,
                  color: (activeView === 'broadcast' && broadcastSubViewState !== 'list') ? '#f59e0b' : (isDark ? '#38bdf8' : '#0284c7'),
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'transform 0.15s ease'
                }}
              >
                <ChevronLeft size={19} />
              </button>
            )}

            {/* Center: Module Title & Status (Clean, No Entity Icon) */}
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, paddingLeft: '0.15rem' }}>
              <h3 style={{
                fontSize: '0.92rem',
                fontWeight: 800,
                margin: 0,
                color: theme.textPrimary,
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {activeView === 'reports' && moderationModalReport
                  ? 'Kelola Penegakan & Status'
                  : activeView === 'support' && selectedTicket 
                    ? (selectedTicket.subject || 'Detail Tiket') 
                    : (activeView === 'broadcast' && broadcastSubViewState === 'create')
                      ? 'Buat Siaran Baru'
                      : (activeView === 'broadcast' && broadcastSubViewState === 'detail')
                        ? 'Rincian Siaran'
                        : (activeView === 'master_data' && masterSubView === 'company')
                          ? 'Profil Perusahaan & Kontak Resmi'
                          : (activeView === 'master_data' && masterSubView === 'faq')
                            ? 'Master FAQ Platform'
                            : (activeView === 'master_data' && masterSubView === 'branding')
                              ? 'Branding & Logo Platform'
                              : (activeView === 'master_data' && masterSubView === 'domains')
                                ? 'Master Domain Aman'
                                : (activeView === 'master_data' && masterSubView === 'templates')
                                  ? 'Template Pesan Cepat CS'
                                  : (activeView === 'master_data' && masterSubView === 'rekber')
                                    ? 'Mitra Rekber Syariah'
                                    : (activeView === 'master_data' && masterSubView === 'policies')
                                      ? 'Kebijakan & Legalitas Platform'
                                      : (currentItem?.title || 'Panel Modul')}
              </h3>
              <span style={{
                fontSize: '0.67rem',
                color: theme.textSecondary,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                fontWeight: 600
              }}>
                {activeView === 'reports' && moderationModalReport
                  ? `${moderationModalReport.report_number || `#RPT-${moderationModalReport.id}`} • ${moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog'}`
                  : activeView === 'support' && selectedTicket
                    ? `${selectedTicket.ticket_number || ('#TCK-' + selectedTicket.id)} • ${getStoreDisplayName(selectedTicket)}`
                    : (activeView === 'broadcast' && broadcastSubViewState === 'create')
                      ? 'Segmentasi & Pengumuman Platform'
                      : (activeView === 'broadcast' && broadcastSubViewState === 'detail')
                        ? 'PENGUMUMAN'
                        : (activeView === 'master_data' && masterSubView === 'domains')
                          ? 'Whitelist URL & Proteksi Ekosistem'
                          : (activeView === 'master_data' && masterSubView === 'templates')
                            ? `${cannedTemplates.length} Template Respon Cepat Helpdesk`
                            : (activeView === 'master_data' && masterSubView === 'rekber')
                              ? 'Integrasi Escrow Amanah (rekbersyariah.com)'
                              : (activeView === 'master_data' && masterSubView === 'policies')
                                ? '7 Pilar Dokumen Hukum & Perlindungan Sistem'
                                : (activeView === 'master_data' && masterSubView === 'menu')
                                  ? 'Pusat Entitas & Konfigurasi Master'
                                  : subStatusText}
              </span>
            </div>

            {/* Right: Contextual Quick Actions + Options Menu Button */}
            {(headerConfig.primaryAction || headerConfig.showMenu) ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                {headerConfig.primaryAction && (
                  <button
                    type="button"
                    onClick={headerConfig.primaryAction?.onClick}
                    title={headerConfig.primaryAction?.title}
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.3)'}`,
                      color: isDark ? '#38bdf8' : '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {headerConfig.primaryAction?.icon}
                  </button>
                )}
                {headerConfig.showMenu && (
                  <button
                    type="button"
                    onClick={() => setShowOptionsMenu(true)}
                    title={headerConfig.title || "Menu Opsi"}
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <MoreVertical size={17} />
                  </button>
                )}
              </div>
            ) : null}
          </div>
        );
      })()}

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
                    item.onClick();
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
                    color: item.variant === 'danger' ? '#ef4444' : theme.textPrimary,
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
                      color: item.iconColor || (isDark ? '#38bdf8' : '#0284c7'),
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
                        <div style={{ fontSize: '0.68rem', color: item.variant === 'danger' ? '#ef4444' : theme.textSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
                        color: isDark ? '#facc15' : '#d97706',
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
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#ef4444' }}>Keluar Akun Admin</div>
                          <div style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                            Akhiri sesi pengelolaan platform
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ef4444' }}>Keluar</span>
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
                  <strong style={{ fontSize: '1.1rem', color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 900 }}>{dormancyMetrics?.active_stores ?? 0}</strong>
                </div>
              )}
              {canAccessFinance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Order</span>
                  <strong style={{ fontSize: '1.1rem', color: isDark ? '#34d399' : '#059669', fontWeight: 900 }}>{financeSummary.total}</strong>
                </div>
              )}
              {canAccessCompliance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Laporan</span>
                  <strong style={{ fontSize: '1.1rem', color: pendingReportsCount > 0 ? '#f43f5e' : (isDark ? '#fbbf24' : '#d97706'), fontWeight: 900 }}>{reports.length}</strong>
                </div>
              )}
              {canAccessSupport && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.25rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem' }}>Tiket</span>
                  <strong style={{ fontSize: '1.1rem', color: openTicketsCount > 0 ? '#06b6d4' : theme.textPrimary, fontWeight: 900 }}>{tickets.length}</strong>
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
                  color: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0) ? '#ef4444' : '#10b981',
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
                    backgroundColor: '#ef4444',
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
                    color: isDark ? '#34d399' : '#059669',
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
                      color: isDark ? '#38bdf8' : '#0284c7',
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
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7' }}>Buka</span>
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
                      color: isDark ? '#fb7185' : '#e11d48',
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
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#fb7185' : '#e11d48' }}>Tinjau</span>
                    <ChevronRight size={14} color={isDark ? '#fb7185' : '#e11d48'} />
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
                      color: isDark ? '#34d399' : '#059669',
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
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#34d399' : '#059669' }}>Proses</span>
                    <ChevronRight size={14} color={isDark ? '#34d399' : '#059669'} />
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
                        backgroundColor: '#ef4444',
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
        moderationModalReport ? (
          /* ========================================================================= */
          /* 3A. DEDICATED REPORT MODERATION & ENFORCEMENT ACTION PAGE                */
          /* ========================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingBottom: '0', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Section 1: Entity Profile & Evidence Card */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              {/* Card Meta Row: Target Badge + Ticket + Inspeksi Publik */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    padding: '0.25rem 0.6rem',
                    borderRadius: '0.45rem',
                    backgroundColor: moderationModalReport.target_type === 'catalog' ? 'rgba(168, 85, 247, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                    color: moderationModalReport.target_type === 'catalog' ? (isDark ? '#c084fc' : '#9333ea') : (isDark ? '#38bdf8' : '#0ea5e9'),
                    border: `1px solid ${moderationModalReport.target_type === 'catalog' ? 'rgba(168, 85, 247, 0.3)' : 'rgba(14, 165, 233, 0.3)'}`,
                    letterSpacing: '0.02em'
                  }}>
                    {moderationModalReport.target_type === 'catalog' ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                  </span>
                  {moderationModalReport.target_type === 'item' && (
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '0.25rem 0.6rem',
                      borderRadius: '0.45rem',
                      backgroundColor: 'rgba(14, 165, 233, 0.12)',
                      color: isDark ? '#38bdf8' : '#0284c7',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`,
                      letterSpacing: '0.02em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}>
                      <Tag size={12} />
                      {formatCatalogType(moderationModalReport.item_type || moderationModalReport.fauna?.product_type || moderationModalReport.product_type)}
                    </span>
                  )}
                  <span style={{
                    fontFamily: 'monospace',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: theme.textSecondary,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '0.45rem',
                    border: `1px solid ${theme.border}`
                  }}>
                    {moderationModalReport.report_number || `#RPT-${moderationModalReport.id}`}
                  </span>
                </div>

                {moderationModalReport.store_slug && (
                  <a
                    href={`/${moderationModalReport.store_slug}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.55rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                      color: isDark ? '#38bdf8' : '#0284c7',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.2)'}`,
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                      flexShrink: 0
                    }}
                  >
                    <ExternalLink size={14} />
                    <span>Inspeksi Publik</span>
                  </a>
                )}
              </div>

              {/* Entity Title */}
              <div>
                <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: theme.textMuted, letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                  Entitas Terlapor
                </div>
                <div style={{
                  fontSize: '1.05rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.45rem',
                  lineHeight: 1.35
                }}>
                  {moderationModalReport.target_type === 'item' ? (
                    <>
                      <Package size={18} style={{ color: '#0ea5e9', flexShrink: 0, marginTop: '2px' }} />
                      <span>{moderationModalReport.item_name || 'Item Tanpa Nama'}</span>
                    </>
                  ) : (
                    <>
                      <Store size={18} style={{ color: '#a855f7', flexShrink: 0, marginTop: '2px' }} />
                      <span>{moderationModalReport.store_title || moderationModalReport.store_slug || 'Profil Katalog'}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Details Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '0.65rem',
                padding: '0.85rem',
                borderRadius: '0.75rem',
                backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                border: `1px solid ${theme.border}`
              }}>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Profil Bisnis / Usaha</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, wordBreak: 'break-word' }}>
                    {moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog'}
                  </span>
                </div>
                {moderationModalReport.target_type === 'item' && (
                  <div>
                    <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Jenis / Tipe Katalog</span>
                    <span style={{ 
                      fontSize: '0.76rem', 
                      fontWeight: 800, 
                      color: isDark ? '#38bdf8' : '#0284c7',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(14, 165, 233, 0.1)',
                      padding: '0.12rem 0.5rem',
                      borderRadius: '0.4rem',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      width: 'fit-content'
                    }}>
                      <Tag size={11} />
                      {formatCatalogType(moderationModalReport.item_type || moderationModalReport.fauna?.product_type || moderationModalReport.product_type)}
                    </span>
                  </div>
                )}
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Kategori Pelanggaran</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f43f5e', wordBreak: 'break-word', lineHeight: 1.3 }}>
                    {moderationModalReport.reason_label || moderationModalReport.reason_category || 'Lainnya'}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Status Peninjauan</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary }}>
                    {formatReportStatusLabel(moderationModalReport.status)}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Email Pelapor</span>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: theme.textSecondary, wordBreak: 'break-all' }}>
                    {moderationModalReport.reporter_email || '-'}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Alamat IP Pelapor</span>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: theme.textSecondary }}>
                    {moderationModalReport.reporter_ip || '-'}
                  </span>
                </div>
              </div>

              {/* Evidence Quote */}
              {moderationModalReport.description && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(244, 63, 94, 0.08)' : 'rgba(244, 63, 94, 0.04)',
                  border: `1px solid ${isDark ? 'rgba(244, 63, 94, 0.25)' : 'rgba(244, 63, 94, 0.15)'}`
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#f43f5e', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <AlertCircle size={14} />
                    <span>Kutipan Barang Bukti & Keluhan Pelapor:</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: theme.textPrimary, lineHeight: 1.55, fontStyle: 'italic' }}>
                    "{moderationModalReport.description}"
                  </p>
                </div>
              )}

              {/* Multi-Reporter Active Evidence Timeline */}
              {reportActiveEvidence && reportActiveEvidence.length > 0 && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.05)',
                  border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.2)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <AlertTriangle size={14} />
                      <span>{reportActiveEvidence.length} Laporan Lain untuk Entitas Ini</span>
                    </div>
                    <span style={{ fontSize: '0.64rem', padding: '0.1rem 0.4rem', borderRadius: '0.35rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', fontWeight: 800 }}>
                      KASUS JAMAK
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                    Pengguna lain juga melaporkan entitas ini. Menindak kasus ini akan otomatis memperbarui seluruh laporan terkait.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.2rem' }}>
                    {reportActiveEvidence.map((ae: any, idx: number) => (
                      <div key={ae.id || idx} style={{
                        padding: '0.65rem',
                        borderRadius: '0.6rem',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.8)',
                        border: `1px solid ${theme.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: theme.textPrimary }}>
                            {ae.report_number || `#RPT-${ae.id}`}
                          </span>
                          <span style={{ color: theme.textMuted }}>
                            {ae.created_at ? new Date(ae.created_at).toLocaleString('id-ID') : '-'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f43f5e' }}>
                          {ae.reason_label || ae.reason_category}
                        </div>
                        {ae.description && (
                          <div style={{ fontSize: '0.72rem', color: theme.textSecondary, fontStyle: 'italic', lineHeight: 1.35 }}>
                            "{ae.description}"
                          </div>
                        )}
                        <div style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                          Pelapor: {ae.reporter_email || ae.reporter_ip || 'Anonim'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Prior Review History Ledger (Audit Context) */}
              {reportPriorHistory && reportPriorHistory.length > 0 && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(14, 165, 233, 0.08)' : 'rgba(14, 165, 233, 0.04)',
                  border: `1px solid ${isDark ? 'rgba(14, 165, 233, 0.25)' : 'rgba(14, 165, 233, 0.18)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Clock size={14} />
                    <span>Rekam Jejak Peninjauan Terdahulu ({reportPriorHistory.length})</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                    Entitas ini pernah dilaporkan dan diselesaikan sebelumnya:
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {reportPriorHistory.map((ph: any, pidx: number) => (
                      <div key={ph.id || pidx} style={{
                        padding: '0.55rem 0.65rem',
                        borderRadius: '0.55rem',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#ffffff',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.7rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, color: theme.textPrimary }}>
                            {ph.report_number || `#RPT-${ph.id}`} • Status: <strong style={{ color: ph.status === 'dismissed' ? '#94a3b8' : (ph.status === 'action_taken' ? '#f43f5e' : '#10b981') }}>{formatReportStatusLabel(ph.status)}</strong>
                          </span>
                          <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                            {ph.reviewed_at ? new Date(ph.reviewed_at).toLocaleDateString('id-ID') : '-'}
                          </span>
                        </div>
                        {ph.action_taken && ph.action_taken !== 'none' && (
                          <div style={{ fontSize: '0.68rem', color: '#f43f5e', fontWeight: 700 }}>
                            Sanksi Diterapkan: {formatReportActionLabel(ph.action_taken)}
                          </div>
                        )}
                        {ph.admin_notes && (
                          <div style={{ fontSize: '0.68rem', color: theme.textSecondary, fontStyle: 'italic' }}>
                            Catatan Admin: "{ph.admin_notes}"
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Update Status Laporan */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} style={{ color: '#f59e0b' }} />
                  <span>Status Peninjauan Laporan</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                  Tentukan status progres investigasi laporan kepatuhan ini.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.55rem' }}>
                {[
                  { value: 'investigating', label: 'Investigasi Aktif', color: '#f59e0b', desc: 'Audit sedang berjalan & verifikasi bukti' },
                  { value: 'action_taken', label: 'Sanksi Ditindak', color: '#f43f5e', desc: 'Sanksi sementara/teguran dijatuhkan' },
                  { value: 'banned', label: 'Banned Permanen', color: '#ef4444', desc: 'Blokir permanen seluruh akses merchant/item' },
                  { value: 'resolved', label: 'Diselesaikan', color: '#10b981', desc: 'Ditutup/dipulihkan tanpa sanksi lanjutan' },
                  { value: 'dismissed', label: 'Ditolak (Dismiss)', color: '#64748b', desc: 'Laporan tidak valid atau palsu' }
                ].map(opt => {
                  const isSelected = moderationStatus === opt.value;
                  const isItem = moderationModalReport?.target_type === 'item';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setModerationStatus(opt.value);
                        if (opt.value === 'banned') {
                          if (isItem) {
                            setModerationAction('item_banned');
                          } else {
                            setModerationAction('catalog_banned');
                          }
                        } else if (opt.value === 'action_taken') {
                          if (isItem && (moderationAction === 'none' || moderationAction === 'item_banned' || moderationAction === 'item_restored')) {
                            setModerationAction('item_locked');
                          } else if (!isItem && (moderationAction === 'none' || moderationAction === 'catalog_banned' || moderationAction === 'catalog_reactivated')) {
                            setModerationAction('catalog_suspended');
                          }
                        } else if (opt.value === 'resolved') {
                          if (isItem && (moderationAction === 'item_locked' || moderationAction === 'item_needs_fix' || moderationAction === 'item_banned')) {
                            setModerationAction('item_restored');
                          } else if (!isItem && (moderationAction === 'catalog_suspended' || moderationAction === 'catalog_banned')) {
                            setModerationAction('catalog_reactivated');
                          }
                        } else if (opt.value === 'dismissed') {
                          setModerationAction('none');
                        } else if (opt.value === 'investigating') {
                          if (moderationAction === 'item_banned' || moderationAction === 'catalog_banned') {
                            setModerationAction('none');
                          }
                        }
                      }}
                      style={{
                        padding: '0.85rem',
                        borderRadius: '0.75rem',
                        border: isSelected ? `2px solid ${opt.color}` : `1px solid ${theme.border}`,
                        backgroundColor: isSelected ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.03)') : 'transparent',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: isSelected ? opt.color : theme.textPrimary }}>
                          {opt.label}
                        </span>
                        {isSelected && (
                          <CheckCircle2 size={16} style={{ color: opt.color }} />
                        )}
                      </div>
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted, lineHeight: 1.35 }}>
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Tindakan Penegakan Sistem (Real-time Enforcement) */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldAlert size={16} style={{ color: '#f43f5e' }} />
                  <span>Tindakan Penegakan Sistem (Real-time Enforcement)</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                  Sistem akan secara instan mengubah status database katalog/item dan mencatat audit trail.
                </p>
              </div>

              {/* Dropdown Modal Trigger */}
              {(() => {
                const getModerationActionConfig = (action: string) => {
                  switch (action) {
                    case 'warning_issued':
                      return {
                        label: 'Terbitkan Peringatan Resmi',
                        desc: 'Notifikasi peringatan kepatuhan dikirim ke pengelola katalog',
                        icon: AlertTriangle,
                        color: '#f59e0b',
                        badge: 'PERINGATAN',
                        badgeColor: '#f59e0b',
                        info: 'Mengirimkan notifikasi peringatan pelanggaran kepatuhan resmi ke pengelola katalog. Status profil katalog dan item tetap aktif namun tercatat memiliki riwayat teguran kepatuhan.'
                      };
                    case 'item_needs_fix':
                      return {
                        label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki',
                        desc: 'Disembunyikan, pengelola diizinkan edit data untuk diajukan ulang',
                        icon: AlertTriangle,
                        color: '#f59e0b',
                        badge: 'PERLU EDIT',
                        badgeColor: '#f59e0b',
                        info: 'Item disembunyikan dari etalase publik (IsActive=False, ModerationStatus=needs_fix). Pengelola diberikan hak mengoreksi atribut item (foto, deskripsi, harga, spesifikasi) dan dapat mengajukan peninjauan ulang secara tertib.'
                      };
                    case 'item_locked':
                    case 'item_hidden':
                      return {
                        label: 'Nonaktifkan & Kunci: Pelanggaran Keras',
                        desc: 'Disembunyikan & kunci edit (read-only), hanya klarifikasi banding atau hapus',
                        icon: XCircle,
                        color: '#ef4444',
                        badge: 'TERKUNCI',
                        badgeColor: '#ef4444',
                        info: 'Item dinonaktifkan dan dikunci permanen (ModerationStatus=locked) karena terindikasi komoditas terlarang/berbahaya. Pengelola dilarang mengedit item untuk mencegah peredaran materi terlarang. Hanya tersedia hak banding resmi atau hapus item.'
                      };
                    case 'item_banned':
                      return {
                        label: 'Blokir & Hapus Item (Banned Permanen)',
                        desc: 'Hapus permanen dari inventaris katalog & pulihkan kuota pengelola seketika',
                        icon: ShieldAlert,
                        color: '#ef4444',
                        badge: 'BANNED ITEM',
                        badgeColor: '#ef4444',
                        info: 'Item diblokir dan dihapus seketika dari inventaris profil katalog. Beban kuota item dan storage katalog langsung dipulihkan (0 byte terhitung). Dokumen & berkas digital diarsipkan 90 hari di vault forensik kepatuhan (PP 71/2019) dan tidak dapat diajukan banding.'
                      };
                    case 'item_restored':
                      return {
                        label: 'Pulihkan / Aktifkan Item',
                        desc: 'Item dipulihkan dan dapat kembali diakses publik',
                        icon: CheckCircle2,
                        color: '#10b981',
                        badge: 'AKTIF',
                        badgeColor: '#10b981',
                        info: 'Seketika mengubah database item menjadi IsActive=True. Item dipulihkan dan dapat kembali diakses serta ditampilkan secara publik seperti biasa.'
                      };
                    case 'catalog_suspended':
                      return {
                        label: 'Bekukan / Suspend Profil Katalog',
                        desc: 'Seluruh etalase profil katalog dibekukan dari akses publik',
                        icon: Lock,
                        color: '#dc2626',
                        badge: 'SUSPEND',
                        badgeColor: '#dc2626',
                        info: 'Seketika mengubah status dormansi profil katalog menjadi Suspended. Seluruh etalase katalog dan itemnya dinonaktifkan sementara dari akses publik secara real-time.'
                      };
                    case 'catalog_banned':
                      return {
                        label: 'Blokir / Banned Permanen Profil Katalog',
                        desc: 'Tutup akses publik profil katalog dan akun pemilik secara permanen',
                        icon: ShieldAlert,
                        color: '#b91c1c',
                        badge: 'BANNED',
                        badgeColor: '#b91c1c',
                        info: 'Seketika mengubah status dormansi profil katalog menjadi Banned permanen. Seluruh akses publik dan akun pemilik dinonaktifkan secara permanen.'
                      };
                    case 'catalog_reactivated':
                      return {
                        label: 'Pulihkan / Aktifkan Profil Katalog',
                        desc: 'Cabut sanksi penangguhan dan buka etalase profil katalog',
                        icon: Store,
                        color: '#10b981',
                        badge: 'PULIHKAN',
                        badgeColor: '#10b981',
                        info: 'Seketika memulihkan status dormansi profil katalog menjadi Active. Mencabut status pembekuan dan membuka kembali seluruh etalase profil katalog ke publik.'
                      };
                    case 'none':
                    default:
                      return {
                        label: 'Tanpa Sanksi Otomatis',
                        desc: 'Hanya mencatat investigasi tanpa mengubah status',
                        icon: FileText,
                        color: theme.textSecondary,
                        badge: 'CATATAN',
                        badgeColor: '#64748b',
                        info: 'Laporan diproses dan temuan investigasi dicatat dalam audit trail internal tanpa memberikan sanksi ataupun mengubah status publik profil katalog atau item.'
                      };
                  }
                };

                const activeCfg = getModerationActionConfig(moderationAction);
                const ActiveIcon = activeCfg.icon;
                const isItem = moderationModalReport.target_type === 'item';

                return (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        const actionOptions: Array<{
                          value: string;
                          label: string;
                          desc: string;
                          info: string;
                        }> = [
                          {
                            value: 'none',
                            label: 'Tanpa Sanksi Otomatis',
                            desc: 'Catat temuan investigasi & perbarui status tanpa sanksi otomatis pada profil katalog maupun item',
                            info: 'Laporan diproses dan temuan investigasi dicatat dalam audit trail internal tanpa memberikan sanksi ataupun mengubah status publik profil katalog atau item.'
                          },
                          {
                            value: 'warning_issued',
                            label: 'Terbitkan Peringatan Resmi',
                            desc: 'Kirim surat notifikasi peringatan resmi kepatuhan ke pengelola katalog',
                            info: 'Mengirimkan notifikasi peringatan pelanggaran kepatuhan resmi ke pengelola katalog. Status profil katalog dan item tetap aktif namun tercatat memiliki riwayat teguran kepatuhan.'
                          },
                          ...(isItem ? [
                            {
                              value: 'item_needs_fix',
                              label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki',
                              desc: 'Sembunyikan dari publik namun pengelola diizinkan mengedit foto/deskripsi/spesifikasi untuk diajukan ulang',
                              info: 'Item disembunyikan dari etalase publik (IsActive=False, ModerationStatus=needs_fix). Pengelola diberikan hak mengoreksi atribut item (foto, deskripsi, harga, spesifikasi) dan dapat mengajukan peninjauan ulang secara tertib.'
                            },
                            {
                              value: 'item_locked',
                              label: 'Nonaktifkan & Kunci: Pelanggaran Kebijakan Keras',
                              desc: 'Sembunyikan dari publik dan kunci fitur edit (read-only) karena indikasi pelanggaran kebijakan keras/fatal. Hanya banding atau hapus',
                              info: 'Item dinonaktifkan dan dikunci permanen (ModerationStatus=locked) karena terindikasi komoditas terlarang/berbahaya. Pengelola dilarang mengedit item untuk mencegah peredaran materi terlarang. Hanya tersedia hak banding resmi atau hapus item.'
                            },
                            {
                              value: 'item_banned',
                              label: 'Blokir atau Hapus Item (Banned Permanen)',
                              desc: 'Hapus permanen dari inventaris katalog & pulihkan kuota pengelola seketika. Bukti forensik disimpan 90 hari tanpa hak banding',
                              info: 'Item diblokir dan dihapus seketika dari inventaris profil katalog. Beban kuota item dan storage katalog langsung dipulihkan (0 byte terhitung). Dokumen & berkas digital diarsipkan 90 hari di vault forensik kepatuhan (PP 71/2019) dan tidak dapat diajukan banding.'
                            },
                            {
                              value: 'item_restored',
                              label: 'Pulihkan / Aktifkan Item',
                              desc: 'Memulihkan item agar dapat kembali dilihat dan diakses publik secara normal',
                              info: 'Seketika mengubah database item menjadi IsActive=True. Item dipulihkan dan dapat kembali diakses serta ditampilkan secara publik seperti biasa.'
                            }
                          ] : []),
                          ...(canSuspendStores ? [
                            {
                              value: 'catalog_suspended',
                              label: 'Bekukan / Suspend Profil Katalog',
                              desc: 'Seluruh etalase profil katalog dan item dibekukan sementara dari akses publik secara real-time',
                              info: 'Seketika mengubah status dormansi profil katalog menjadi Suspended. Seluruh etalase katalog dan itemnya dinonaktifkan sementara dari akses publik secara real-time.'
                            },
                            {
                              value: 'catalog_banned',
                              label: 'Blokir / Banned Permanen Profil Katalog',
                              desc: 'Nonaktifkan akses publik profil katalog dan akun pemilik secara permanen karena pelanggaran berat atau kegagalan banding',
                              info: 'Seketika mengubah status dormansi profil katalog menjadi Banned permanen. Seluruh akses publik dan akun pemilik dinonaktifkan secara permanen.'
                            },
                            {
                              value: 'catalog_reactivated',
                              label: 'Pulihkan / Aktifkan Profil Katalog',
                              desc: 'Cabut status penangguhan dan buka kembali akses publik seluruh etalase profil katalog',
                              info: 'Seketika memulihkan status dormansi profil katalog menjadi Active. Mencabut status pembekuan dan membuka kembali seluruh etalase profil katalog ke publik.'
                            },
                          ] : [])
                        ];

                        setCrudDropdownPicker({
                          title: 'Tindakan Penegakan Sistem',
                          subtitle: 'Pilih sanksi atau tindakan kepatuhan yang akan dieksekusi secara real-time',
                          icon: ShieldAlert,
                          selectedValue: moderationAction,
                          options: actionOptions,
                          onSelect: (val) => {
                            setModerationAction(val);
                            if (val === 'item_banned' || val === 'catalog_banned') {
                              setModerationStatus('banned');
                            } else if (val === 'item_locked' || val === 'item_needs_fix' || val === 'catalog_suspended' || val === 'warning_issued') {
                              if (moderationStatus !== 'banned') {
                                setModerationStatus('action_taken');
                              }
                            } else if (val === 'item_restored' || val === 'catalog_reactivated') {
                              setModerationStatus('resolved');
                            }
                          }
                        });
                      }}
                      style={{
                        width: '100%',
                        padding: '0.75rem 0.95rem',
                        borderRadius: '0.75rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'border-color 0.18s ease, box-shadow 0.18s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.55rem',
                          backgroundColor: `${activeCfg.badgeColor}18`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: activeCfg.color,
                          flexShrink: 0
                        }}>
                          <ActiveIcon size={16} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                          <span style={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: theme.textPrimary,
                            lineHeight: 1.28,
                            whiteSpace: 'normal',
                            overflowWrap: 'break-word'
                          }}>
                            {activeCfg.label}
                          </span>
                          <span style={{
                            fontSize: '0.68rem',
                            color: theme.textMuted,
                            fontWeight: 500,
                            lineHeight: 1.3,
                            marginTop: '0.1rem',
                            whiteSpace: 'normal',
                            overflowWrap: 'break-word'
                          }}>
                            {activeCfg.desc}
                          </span>
                        </div>
                      </div>
                      <ChevronDown size={17} color={theme.textMuted} style={{ flexShrink: 0 }} />
                    </button>
                  </div>
                );
              })()}

              <div style={{
                padding: '0.7rem 0.95rem',
                borderRadius: '0.75rem',
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
                border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.15)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem'
              }}>
                <Info size={16} style={{ color: isDark ? '#38bdf8' : '#0284c7', flexShrink: 0 }} />
                <span style={{ fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                  Eksekusi sanksi bersifat seketika (instan). Pemilik merchant akan melihat status item/katalog terbarui di portal mereka.
                </span>
              </div>
            </div>

            {/* Section 4: Catatan Kepatuhan & Audit (Admin Notes) */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <FileText size={16} style={{ color: '#0ea5e9' }} />
                  <span>Catatan Kepatuhan & Audit (Admin Notes)</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                  Dokumentasikan temuan investigasi, nomor tiket referensi, atau alasan keputusan untuk audit internal.
                </p>
              </div>

              <textarea
                value={moderationNotes}
                onChange={e => setModerationNotes(e.target.value)}
                rows={4}
                placeholder="Tuliskan temuan audit, riwayat kontak penjual, alasan sanksi atau dasar penolakan laporan..."
                style={{
                  width: '100%',
                  padding: '0.8rem 1rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.inputBg,
                  color: theme.textPrimary,
                  fontSize: '0.82rem',
                  outline: 'none',
                  resize: 'vertical',
                  boxSizing: 'border-box',
                  fontFamily: 'inherit',
                  lineHeight: 1.55
                }}
              />

              {moderationModalReport.reviewed_by && (
                <div style={{ fontSize: '0.72rem', color: theme.textMuted, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <User size={13} />
                  <span>Terakhir ditinjau oleh Admin ID: <strong>{moderationModalReport.reviewed_by}</strong></span>
                  {moderationModalReport.reviewed_at && (
                    <span>pada {new Date(moderationModalReport.reviewed_at).toLocaleDateString('id-ID')}</span>
                  )}
                </div>
              )}
            </div>

            {/* Section 5: Action Buttons */}
            <div style={{
              display: 'flex',
              gap: '0.85rem',
              paddingTop: '0.5rem'
            }}>
              <button
                type="button"
                onClick={handleCloseModerationPage}
                style={{
                  flex: 1,
                  padding: '0.8rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleCopyReportWarning(moderationModalReport)}
                style={{
                  padding: '0.8rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textSecondary,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <Copy size={15} />
                <span>Salin Format Peringatan</span>
              </button>
              <button
                type="button"
                disabled={isSubmittingModeration || !canManageReports}
                title={!canManageReports ? 'Memerlukan izin compliance:reports:manage' : undefined}
                onClick={() => {
                  if (!canManageReports) {
                    showToast('Akun Anda tidak memiliki wewenang penegakan sanksi laporan (compliance:reports:manage)', 'error');
                    return;
                  }
                  if (moderationAction === 'item_banned' || moderationAction === 'catalog_banned' || moderationAction === 'account_banned' || moderationStatus === 'banned') {
                    setBannedConfirmModalReport(moderationModalReport);
                    setBannedConfirmAcknowledged(false);
                    setShowModerationConfirmModal(true);
                  } else {
                    handleUpdateReportStatus(
                      moderationModalReport.id,
                      moderationStatus,
                      moderationAction,
                      moderationNotes,
                      true
                    );
                  }
                }}
                style={{
                  flex: 2,
                  padding: '0.8rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  backgroundColor: !canManageReports ? (isDark ? '#334155' : '#94a3b8') : '#f43f5e',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: (isSubmittingModeration || !canManageReports) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  opacity: (isSubmittingModeration || !canManageReports) ? 0.7 : 1,
                  boxShadow: !canManageReports ? 'none' : '0 4px 16px rgba(244, 63, 94, 0.35)'
                }}
              >
                {isSubmittingModeration ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <ShieldCheck size={16} />
                )}
                <span>{!canManageReports ? 'Mode Hanya Baca' : 'Terapkan Tindakan'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* 3B. ANTREAN & DAFTAR LAPORAN PELANGGARAN                                  */
          /* ========================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
          {/* Quick Metrics Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.55rem' }}>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Menunggu Review</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f59e0b' }}>
                {reportMetrics ? reportMetrics.pending : reports.filter(r => r.status === 'pending').length}
              </span>
            </div>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Investigasi Aktif</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#38bdf8' }}>
                {reportMetrics ? reportMetrics.investigating : reports.filter(r => r.status === 'investigating' || r.status === 'in_review').length}
              </span>
            </div>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Sanksi Ditindak</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f43f5e' }}>
                {reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter(r => (r.status === 'action_taken' || (r.action_taken && r.action_taken !== 'none')) && r.action_taken !== 'catalog_banned' && r.status !== 'banned').length}
              </span>
            </div>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: '#ef4444', fontWeight: 700 }}>Banned Permanen</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ef4444' }}>
                {reportMetrics ? (reportMetrics.banned || 0) : reports.filter(r => r.status === 'banned' || r.action_taken === 'catalog_banned').length}
              </span>
            </div>
          </div>

          {/* Search Box & Dropdown Filters Bar */}
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted }} />
              <input
                type="text"
                placeholder="Cari nomor tiket (#RPT-...), merchant, item, atau email..."
                value={reportsSearchQuery}
                onChange={(e) => setReportsSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem 0.65rem 2.35rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.78rem',
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Status Dropdown (Standardized DesktopCustomSelect) */}
            <div style={{ minWidth: '220px', flexShrink: 0 }}>
              <DesktopCustomSelect
                value={reportsFilter}
                onChange={(val) => setReportsFilter(val as any)}
                options={reportStatusOptions}
                icon={<ShieldAlert size={14} />}
                placeholder="Filter Status Laporan"
                highlight={reportsFilter !== 'all'}
              />
            </div>

            {/* Target Dropdown (Standardized DesktopCustomSelect) */}
            <div style={{ minWidth: '180px', flexShrink: 0 }}>
              <DesktopCustomSelect
                value={reportsTargetFilter}
                onChange={(val) => setReportsTargetFilter(val as any)}
                options={reportTargetOptions}
                icon={<Layers size={14} />}
                placeholder="Filter Target"
                highlight={reportsTargetFilter !== 'all'}
              />
            </div>
          </div>

          {/* Filtered Reports Feed */}
          {reports
            .filter(r => {
              if (reportsFilter !== 'all') {
                if (reportsFilter === 'investigating') {
                  if (r.status !== 'investigating' && r.status !== 'in_review') return false;
                } else if (reportsFilter === 're_review') {
                  if (r.status !== 're_review') return false;
                } else if (reportsFilter === 'banned') {
                  if (r.status !== 'banned' && r.action_taken !== 'catalog_banned') return false;
                } else if (reportsFilter === 'action_taken') {
                  if (r.status !== 'action_taken' || r.action_taken === 'catalog_banned' || r.status === 'banned') return false;
                } else if (r.status !== reportsFilter) {
                  return false;
                }
              }
              if (reportsTargetFilter !== 'all') {
                const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                if (reportsTargetFilter === 'catalog' && !isCatalog) return false;
                if (reportsTargetFilter === 'item' && isCatalog) return false;
              }
              if (reportsSearchQuery.trim()) {
                const q = reportsSearchQuery.toLowerCase();
                const num = (r.report_number || '').toLowerCase();
                const store = (r.store_title || r.store_slug || '').toLowerCase();
                const item = (r.item_name || '').toLowerCase();
                const reason = (r.reason_label || r.reason_category || '').toLowerCase();
                const email = (r.reporter_email || '').toLowerCase();
                if (!num.includes(q) && !store.includes(q) && !item.includes(q) && !reason.includes(q) && !email.includes(q)) {
                  return false;
                }
              }
              return true;
            })
            .length === 0 ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
              <ShieldCheck size={36} color="#10b981" style={{ margin: '0 auto 0.65rem' }} />
              <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.92rem', fontWeight: 800 }}>Tidak Ada Laporan Ditemukan</h4>
              <p style={{ margin: '0.25rem 0 0', color: theme.textSecondary, fontSize: '0.76rem' }}>
                {reportsSearchQuery ? 'Tidak ada laporan yang sesuai dengan kriteria pencarian.' : 'Seluruh merchant dan item mematuhi aturan kepatuhan platform.'}
              </p>
            </div>
          ) : (
            reports
              .filter(r => {
                if (reportsFilter !== 'all') {
                  if (reportsFilter === 'investigating') {
                    if (r.status !== 'investigating' && r.status !== 'in_review') return false;
                  } else if (reportsFilter === 're_review') {
                    if (r.status !== 're_review') return false;
                  } else if (reportsFilter === 'banned') {
                    if (r.status !== 'banned' && r.action_taken !== 'catalog_banned') return false;
                  } else if (reportsFilter === 'action_taken') {
                    if (r.status !== 'action_taken' || r.action_taken === 'catalog_banned' || r.status === 'banned') return false;
                  } else if (r.status !== reportsFilter) {
                    return false;
                  }
                }
                if (reportsTargetFilter !== 'all') {
                  const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                  if (reportsTargetFilter === 'catalog' && !isCatalog) return false;
                  if (reportsTargetFilter === 'item' && isCatalog) return false;
                }
                if (reportsSearchQuery.trim()) {
                  const q = reportsSearchQuery.toLowerCase();
                  const num = (r.report_number || '').toLowerCase();
                  const store = (r.store_title || r.store_slug || '').toLowerCase();
                  const item = (r.item_name || '').toLowerCase();
                  const reason = (r.reason_label || r.reason_category || '').toLowerCase();
                  const email = (r.reporter_email || '').toLowerCase();
                  if (!num.includes(q) && !store.includes(q) && !item.includes(q) && !reason.includes(q) && !email.includes(q)) {
                    return false;
                  }
                }
                return true;
              })
              .map(r => {
                const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                const statusBadgeMap: Record<string, { label: string; bg: string; text: string; border: string }> = {
                  pending: { label: 'Menunggu Review', bg: 'rgba(245, 158, 11, 0.15)', text: isDark ? '#fbbf24' : '#d97706', border: 'rgba(245, 158, 11, 0.35)' },
                  re_review: { label: 'Revisi Masuk', bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#059669', border: 'rgba(16, 185, 129, 0.35)' },
                  investigating: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0284c7', border: 'rgba(56, 189, 248, 0.35)' },
                  in_review: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0284c7', border: 'rgba(56, 189, 248, 0.35)' },
                  action_taken: { label: 'Ditindak Sanksi', bg: 'rgba(244, 63, 94, 0.15)', text: '#f43f5e', border: 'rgba(244, 63, 94, 0.35)' },
                  banned: { label: 'Banned Permanen', bg: 'rgba(239, 68, 68, 0.2)', text: '#ef4444', border: 'rgba(239, 68, 68, 0.55)' },
                  dismissed: { label: 'Laporan Ditolak', bg: isDark ? 'rgba(148, 163, 184, 0.15)' : 'rgba(100, 116, 139, 0.1)', text: isDark ? '#94a3b8' : '#64748b', border: 'rgba(148, 163, 184, 0.25)' },
                  resolved: { label: 'Selesai', bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#059669', border: 'rgba(16, 185, 129, 0.35)' }
                };
                const currentBadge = (r.status === 'banned' || r.action_taken === 'catalog_banned')
                  ? statusBadgeMap.banned
                  : (statusBadgeMap[r.status] || statusBadgeMap.pending);

                const hasAction = r.action_taken && r.action_taken !== 'none';
                const isRestored = hasAction && (r.action_taken.includes('restored') || r.action_taken.includes('reactivated'));
                const actionLabel = r.action_taken === 'item_banned'
                  ? 'Item Dibanned Permanen'
                  : r.action_taken === 'item_needs_fix'
                  ? 'Perlu Perbaikan'
                  : (r.action_taken === 'item_locked' || r.action_taken === 'item_hidden')
                  ? 'Item Dikunci'
                  : r.action_taken === 'catalog_suspended' 
                  ? 'Katalog Dibekukan' 
                  : r.action_taken === 'catalog_banned'
                  ? 'Katalog Dibanned Permanen'
                  : r.action_taken === 'warning_issued' 
                  ? 'Diberi Peringatan' 
                  : r.action_taken === 'item_restored'
                  ? 'Item Dipulihkan'
                  : (r.action_taken || '');

                const isItemBanned = r.status === 'banned' || r.action_taken === 'catalog_banned' || r.action_taken === 'item_banned';

                return (
                  <div
                    key={r.id}
                    style={{
                      padding: '0.9rem 1.1rem',
                      borderRadius: '0.95rem',
                      backgroundColor: theme.surface,
                      border: isItemBanned
                        ? '1px solid rgba(239, 68, 68, 0.55)'
                        : (r.status === 're_review'
                            ? '1px solid rgba(16, 185, 129, 0.65)'
                            : (r.status === 'pending' 
                                ? '1px solid rgba(245, 158, 11, 0.4)' 
                                : (r.status === 'action_taken' ? '1px solid rgba(244, 63, 94, 0.4)' : `1px solid ${theme.border}`))),
                      boxShadow: isItemBanned 
                        ? '0 4px 14px rgba(239, 68, 68, 0.12)' 
                        : (r.status === 're_review' ? '0 4px 14px rgba(16, 185, 129, 0.12)' : theme.cardShadow),
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                      transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
                    }}
                  >
                    {/* Header Row: Ticket # + Target Type Pill + Date & Status Badge */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{
                          fontFamily: 'monospace',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: theme.textPrimary,
                          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '0.4rem',
                          border: `1px solid ${theme.border}`
                        }}>
                          {r.report_number || `#RPT-${r.id}`}
                        </span>

                        <span style={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '0.4rem',
                          backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                          color: isCatalog ? (isDark ? '#c084fc' : '#9333ea') : (isDark ? '#38bdf8' : '#0284c7'),
                          border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`
                        }}>
                          {isCatalog ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                        </span>

                        {!isCatalog && (
                          <span style={{
                            fontSize: '0.64rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '0.4rem',
                            backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                            color: theme.textSecondary,
                            border: `1px solid ${theme.border}`
                          }}>
                            {formatCatalogType(r.item_type || r.fauna?.product_type)}
                          </span>
                        )}

                        <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                          • {r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID') : 'Baru'}
                        </span>
                      </div>

                      <span style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        backgroundColor: currentBadge.bg,
                        color: currentBadge.text,
                        border: `1px solid ${currentBadge.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        {currentBadge.label}
                      </span>
                    </div>

                    {/* Middle Row: Entity Target & Violation Tags */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '180px' }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.55rem',
                          backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          {isCatalog ? <Store size={16} color="var(--primary)" /> : <Package size={16} color="var(--primary)" />}
                        </div>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                            {isCatalog 
                              ? (r.store_title || `Katalog /${r.store_slug}`) 
                              : (r.item_name || 'Item')}
                          </h4>
                          <span style={{ fontSize: '0.7rem', color: theme.textMuted }}>
                            {isCatalog ? `/${r.store_slug || '-'}` : (r.store_title ? `${r.store_title} (/${r.store_slug || '-'})` : `/${r.store_slug || '-'}`)}
                          </span>
                        </div>
                      </div>

                      {/* Chips / Pills: Violation Reason & Active Action */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '0.22rem 0.55rem',
                          borderRadius: '0.45rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.25)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: '#ef4444',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}>
                          <ShieldAlert size={12} color="#ef4444" />
                          <span>{r.reason_label || r.reason_category || 'Pelanggaran Aturan'}</span>
                        </span>

                        {hasAction && (
                          <span style={{
                            padding: '0.22rem 0.55rem',
                            borderRadius: '0.45rem',
                            backgroundColor: isRestored 
                              ? 'rgba(16, 185, 129, 0.12)' 
                              : (r.action_taken === 'catalog_banned' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(244, 63, 94, 0.12)'),
                            border: `1px solid ${isRestored 
                              ? 'rgba(16, 185, 129, 0.3)' 
                              : (r.action_taken === 'catalog_banned' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(244, 63, 94, 0.3)')}`,
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: isRestored 
                              ? (isDark ? '#34d399' : '#059669') 
                              : (r.action_taken === 'catalog_banned' ? '#ef4444' : '#f43f5e'),
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            {r.action_taken === 'catalog_banned' ? <AlertTriangle size={12} /> : <ShieldAlert size={12} />}
                            <span>{actionLabel}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {r.status === 're_review' && (
                      <div style={{
                        padding: '0.45rem 0.65rem',
                        borderRadius: '0.65rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}>
                        <RefreshCw size={13} color="#10b981" />
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#34d399' : '#059669', fontWeight: 600 }}>
                          Pemilik merchant telah mengajukan perbaikan item/katalog dan siap ditinjau ulang.
                        </span>
                      </div>
                    )}

                    {/* Footer Row: Clean Action Buttons */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      paddingTop: '0.5rem',
                      borderTop: `1px solid ${theme.border}`,
                      gap: '0.45rem'
                    }}>
                      {r.store_slug && (
                        <a
                          href={`/${r.store_slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '0.55rem',
                            backgroundColor: isDark ? '#334155' : '#f1f5f9',
                            border: `1px solid ${theme.border}`,
                            color: theme.textPrimary,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            transition: 'opacity 0.15s ease'
                          }}
                        >
                          <ExternalLink size={12} />
                          <span>Inspeksi</span>
                        </a>
                      )}

                      <button
                        onClick={() => handleOpenModerationPage(r)}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          backgroundColor: '#f43f5e',
                          border: '1px solid #f43f5e',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          boxShadow: '0 2px 8px rgba(244, 63, 94, 0.25)',
                          transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                        }}
                      >
                        <Sliders size={12} />
                        <span>Kelola Tindakan</span>
                      </button>
                    </div>
                  </div>
                );
              })
          )}

          {/* Desktop Enterprise Data Table Pagination Bar */}
          {reportsPagination && reportsPagination.total > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1rem',
                backgroundColor: theme.surface,
                borderRadius: '0.9rem',
                border: `1px solid ${theme.border}`,
                marginTop: '0.75rem',
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}
            >
              {/* Left: Summary & Per-Page Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', color: theme.textSecondary }}>
                  Menampilkan <strong>{Math.min((reportsPagination.page - 1) * reportsPagination.limit + 1, reportsPagination.total)}</strong> – <strong>{Math.min(reportsPagination.page * reportsPagination.limit, reportsPagination.total)}</strong> dari <strong>{reportsPagination.total}</strong> laporan
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>Baris:</span>
                  <select
                    value={reportsPagination.limit}
                    onChange={(e) => {
                      const newLimit = Number(e.target.value);
                      fetchReportsList(1, reportsFilter, reportsTargetFilter, reportsSearchQuery, newLimit);
                    }}
                    style={{
                      padding: '0.25rem 0.5rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                      color: theme.textPrimary,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      outline: 'none'
                    }}
                  >
                    {[10, 20, 50, 100].map(sz => (
                      <option key={sz} value={sz}>{sz}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right: Numbered Page Navigation & Quick Jump */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                {/* First Page */}
                <button
                  type="button"
                  title="Halaman Pertama"
                  disabled={reportsPagination.page <= 1}
                  onClick={() => fetchReportsList(1, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page <= 1 ? 0.4 : 1
                  }}
                >
                  <ChevronsLeft size={15} />
                </button>

                {/* Previous Page */}
                <button
                  type="button"
                  title="Halaman Sebelumnya"
                  disabled={reportsPagination.page <= 1}
                  onClick={() => fetchReportsList(reportsPagination.page - 1, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page <= 1 ? 0.4 : 1
                  }}
                >
                  <ChevronLeft size={15} />
                </button>

                {/* Numbered Page Buttons */}
                {(() => {
                  const totalP = reportsPagination.total_pages || 1;
                  const curP = reportsPagination.page;
                  const btns: (number | string)[] = [];
                  if (totalP <= 7) {
                    for (let i = 1; i <= totalP; i++) btns.push(i);
                  } else {
                    btns.push(1);
                    if (curP > 3) btns.push('...');
                    const start = Math.max(2, curP - 1);
                    const end = Math.min(totalP - 1, curP + 1);
                    for (let i = start; i <= end; i++) btns.push(i);
                    if (curP < totalP - 2) btns.push('...');
                    btns.push(totalP);
                  }

                  return btns.map((b, idx) => {
                    if (b === '...') {
                      return (
                        <span key={`dots-${idx}`} style={{ padding: '0 0.25rem', fontSize: '0.74rem', color: theme.textMuted }}>
                          ...
                        </span>
                      );
                    }
                    const isCur = b === curP;
                    return (
                      <button
                        key={`page-${b}`}
                        type="button"
                        onClick={() => fetchReportsList(Number(b), reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                        style={{
                          minWidth: '32px',
                          height: '32px',
                          padding: '0 0.5rem',
                          borderRadius: '0.5rem',
                          border: isCur ? '1px solid #f43f5e' : `1px solid ${theme.border}`,
                          backgroundColor: isCur ? '#f43f5e' : theme.surface,
                          color: isCur ? '#ffffff' : theme.textPrimary,
                          fontSize: '0.75rem',
                          fontWeight: isCur ? 800 : 600,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {b}
                      </button>
                    );
                  });
                })()}

                {/* Next Page */}
                <button
                  type="button"
                  title="Halaman Selanjutnya"
                  disabled={reportsPagination.page >= reportsPagination.total_pages}
                  onClick={() => fetchReportsList(reportsPagination.page + 1, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page >= reportsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page >= reportsPagination.total_pages ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page >= reportsPagination.total_pages ? 0.4 : 1
                  }}
                >
                  <ChevronRight size={15} />
                </button>

                {/* Last Page */}
                <button
                  type="button"
                  title="Halaman Terakhir"
                  disabled={reportsPagination.page >= reportsPagination.total_pages}
                  onClick={() => fetchReportsList(reportsPagination.total_pages, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page >= reportsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page >= reportsPagination.total_pages ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page >= reportsPagination.total_pages ? 0.4 : 1
                  }}
                >
                  <ChevronsRight size={15} />
                </button>

                {/* Quick Jump Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const p = parseInt(reportsJumpPage, 10);
                    if (!isNaN(p) && p >= 1 && p <= (reportsPagination.total_pages || 1)) {
                      fetchReportsList(p, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit);
                      setReportsJumpPage('');
                    }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.4rem' }}
                >
                  <input
                    type="number"
                    min={1}
                    max={reportsPagination.total_pages || 1}
                    placeholder="Hal"
                    value={reportsJumpPage}
                    onChange={(e) => setReportsJumpPage(e.target.value)}
                    style={{
                      width: '48px',
                      height: '32px',
                      padding: '0 0.35rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                      color: theme.textPrimary,
                      fontSize: '0.74rem',
                      textAlign: 'center',
                      outline: 'none'
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!reportsJumpPage}
                    style={{
                      height: '32px',
                      padding: '0 0.65rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.surface,
                      color: !reportsJumpPage ? theme.textMuted : theme.textPrimary,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: !reportsJumpPage ? 'not-allowed' : 'pointer',
                      opacity: !reportsJumpPage ? 0.5 : 1
                    }}
                  >
                    Lompat
                  </button>
                </form>
              </div>
            </div>
          )}
          </div>
        )
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 4: HELPDESK & TIKET BANTUAN                                     */}
      {/* ========================================================================= */}
      {activeView === 'support' && canAccessSupport && (
        <ErrorBoundary sectionName="Pusat Bantuan & Helpdesk">
        {selectedTicket ? (
          /* ----------------------------------------------------------------------- */
          /* 4A. TICKET CONVERSATION CHAT ROOM (DETAIL THREAD PERCAKAPAN)             */
          /* ----------------------------------------------------------------------- */
          <div key={`portal-desktop-ticket-detail-${selectedTicket.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingBottom: '140px', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Agent Collision Warning Banner (Fase 5) */}
            {activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).length > 0 && (
              <div style={{
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                color: '#ef4444',
                fontSize: '0.75rem',
                fontWeight: 700,
                boxShadow: '0 2px 10px rgba(239, 68, 68, 0.15)'
              }}>
                <AlertTriangle size={17} style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <span>
                    <strong>{activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).map((p: any) => p.admin_name).join(', ')}</strong> juga sedang membuka tiket ini
                    {activePresences.filter((p: any) => (p.admin_id ?? p.user_id) !== currentUser?.id).some((p: any) => p.is_typing) ? ' dan sedang mengetik balasan...' : '.'}
                  </span>
                </div>
              </div>
            )}

            {/* 1. Ticket Meta & Status Controller Header Card */}
            <div style={{
              padding: '1rem 1.15rem',
              borderRadius: '1.2rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              boxShadow: theme.cardShadow,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem'
            }}>
              {/* Back to Ticket List Button (Desktop & Tablet) */}
              <div>
                <button
                  type="button"
                  onClick={handleCloseTicketChat}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.35rem 0.75rem',
                    borderRadius: '0.55rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#f8fafc',
                    color: theme.textSecondary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = isDark ? 'rgba(255, 255, 255, 0.1)' : '#f1f5f9';
                    e.currentTarget.style.color = theme.textPrimary;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isDark ? 'rgba(255, 255, 255, 0.05)' : '#f8fafc';
                    e.currentTarget.style.color = theme.textSecondary;
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Daftar Tiket</span>
                </button>
              </div>

              {/* Subject, Ticket Number & Date */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: 'rgba(6, 182, 212, 0.1)', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid rgba(6, 182, 212, 0.25)', marginBottom: '0.25rem' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#06b6d4', letterSpacing: '0.02em', textTransform: 'uppercase', fontFamily: 'monospace' }}>
                      {selectedTicket.ticket_number || `#TCK-${selectedTicket.id}`}
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.01em', lineHeight: 1.35 }}>
                    {selectedTicket.subject || 'Tiket Pertanyaan Pengguna'}
                  </h3>
                </div>
                <span style={{ fontSize: '0.66rem', color: theme.textMuted, whiteSpace: 'nowrap', paddingTop: '0.15rem', fontWeight: 600 }}>
                  {formatSupportDateTime(selectedTicket.created_at)}
                </span>
              </div>

              {/* Merchant Identity & Meta Chips */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                {/* Store Profile Identity Chip */}
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.22rem 0.6rem',
                  borderRadius: '0.5rem',
                  backgroundColor: 'rgba(56, 189, 248, 0.12)',
                  color: isDark ? '#38bdf8' : '#0284c7',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  fontSize: '0.68rem',
                  fontWeight: 800
                }}>
                  <Store size={12} />
                  <span>{getStoreDisplayName(selectedTicket)}</span>
                  <span style={{
                    fontSize: '0.55rem',
                    padding: '0.06rem 0.35rem',
                    borderRadius: '4px',
                    background: ['ENTERPRISE', 'PRO_BUSINESS'].includes(getStorePlanBadge(selectedTicket))
                      ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                      : ['PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket))
                        ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                        : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(100, 116, 139, 0.15)'),
                    color: ['ENTERPRISE', 'PRO_BUSINESS', 'PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket)) ? '#ffffff' : (isDark ? '#94a3b8' : '#475569'),
                    fontWeight: 800,
                    letterSpacing: '0.03em',
                    boxShadow: ['ENTERPRISE', 'PRO_BUSINESS'].includes(getStorePlanBadge(selectedTicket))
                      ? '0 1px 3px rgba(217, 119, 6, 0.35)'
                      : ['PRO', 'PRO_STARTER'].includes(getStorePlanBadge(selectedTicket))
                        ? '0 1px 3px rgba(2, 132, 199, 0.3)'
                        : 'none'
                  }}>
                    {getStorePlanBadge(selectedTicket)}
                  </span>
                </div>

                {/* Requester / Account Identity Chip */}
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.22rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)',
                  color: theme.textSecondary,
                  border: `1px solid ${theme.border}`,
                  fontSize: '0.67rem',
                  fontWeight: 600
                }}>
                  <User size={11} style={{ color: theme.textMuted }} />
                  <span style={{ color: theme.textPrimary, fontWeight: 700 }}>{getUserRequesterName(selectedTicket)}</span>
                  {(selectedTicket.user?.email || selectedTicket.user_email) && (
                    <span style={{ opacity: 0.8, fontSize: '0.62rem' }}>
                      ({selectedTicket.user?.email || selectedTicket.user_email})
                    </span>
                  )}
                </div>

                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: theme.cardAlt,
                  color: theme.textSecondary,
                  border: `1px solid ${theme.border}`
                }}>
                  {
                    selectedTicket.category === 'billing' ? 'Keuangan & Langganan' :
                    selectedTicket.category === 'technical' ? 'Kendala Teknis & Bug' :
                    selectedTicket.category === 'catalog_help' ? 'Bantuan Katalog & Item' :
                    selectedTicket.category === 'account' ? 'Akun & Keamanan' : 'Pertanyaan Umum'
                  }
                </span>

                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '0.5rem',
                  backgroundColor: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(6, 182, 212, 0.12)',
                  color: selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? '#ef4444' : '#06b6d4',
                  border: `1px solid ${selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(6, 182, 212, 0.25)'}`
                }}>
                  Urgensi: {String(selectedTicket.priority || 'medium').toUpperCase()}
                </span>

                {/* Status Badge Chip (Clean, compact & opens standard bottom sheet) */}
                {(() => {
                  const statusMeta = getTicketStatusMeta(selectedTicket.status);
                  return (
                    <button
                      type="button"
                      disabled={!canReplySupport}
                      onClick={() => { if (canReplySupport) setShowFooterStatusMenu(true); }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.5rem',
                        backgroundColor: statusMeta.bg,
                        color: statusMeta.color,
                        border: `1px solid ${statusMeta.border}`,
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        cursor: canReplySupport ? 'pointer' : 'default',
                        transition: 'all 0.15s ease'
                      }}
                      title={canReplySupport ? 'Klik untuk ubah status pengerjaan tiket' : 'Status tiket (Mode Baca Saja)'}
                    >
                      <span style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: statusMeta.color,
                        display: 'inline-block',
                        boxShadow: `0 0 6px ${statusMeta.color}88`
                      }} />
                      <span>{statusMeta.label}</span>
                    </button>
                  );
                })()}

                {/* Agent Ownership Pill & Claim / Release Control */}
                {(() => {
                  const assignedId = selectedTicket.assigned_agent_id;
                  const assignedName = selectedTicket.assigned_agent?.name || (assignedId ? `Agen #${assignedId}` : '');
                  const isAssignedToMe = Boolean(assignedId && currentUser?.id && Number(assignedId) === Number(currentUser.id));
                  return (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '0.5rem',
                          backgroundColor: assignedId ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                          color: assignedId ? '#10b981' : theme.textMuted,
                          border: `1px solid ${assignedId ? 'rgba(16, 185, 129, 0.28)' : theme.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <UserCheck size={11} />
                        <span>{assignedId ? (isAssignedToMe ? 'Ditangani Anda' : `PIC: ${assignedName}`) : 'Belum Ditugaskan'}</span>
                      </span>
                      {canReplySupport && (
                        <button
                          type="button"
                          disabled={assigningTicketId === Number(selectedTicket.id)}
                          onClick={() =>
                            handleAssignTicket(
                              selectedTicket.id,
                              isAssignedToMe ? { assigned_agent_id: 0 } : { self: true }
                            )
                          }
                          style={{
                            padding: '0.2rem 0.6rem',
                            borderRadius: '0.5rem',
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            border: `1px solid ${isAssignedToMe ? 'rgba(239, 68, 68, 0.35)' : 'rgba(59, 130, 246, 0.4)'}`,
                            backgroundColor: isAssignedToMe ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.14)',
                            color: isAssignedToMe ? '#ef4444' : '#3b82f6',
                            cursor: assigningTicketId === Number(selectedTicket.id) ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                          }}
                        >
                          <UserPlus size={11} />
                          <span>{isAssignedToMe ? 'Lepas Penugasan' : 'Klaim Tiket'}</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* CSAT Rating Card if Rated (Fase 2) */}
              {selectedTicket.rating && (
                <div style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Star size={13} fill="#f59e0b" color="#f59e0b" /> Ulasan Kepuasan Merchant (CSAT)
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#f59e0b' }}>
                      {selectedTicket.rating} / 5 Bintang
                    </span>
                  </div>
                  {selectedTicket.rating_comment && (
                    <p style={{ margin: 0, fontSize: '0.72rem', color: theme.textSecondary, fontStyle: 'italic', lineHeight: 1.4 }}>
                      "{selectedTicket.rating_comment}"
                    </p>
                  )}
                </div>
              )}

              {/* SLA Status Card (Fase 3) */}
              {selectedTicket.sla_due_at && (
                <div style={{
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.65rem',
                  backgroundColor: selectedTicket.sla_breached ? 'rgba(239, 68, 68, 0.08)' : (selectedTicket.first_response_at ? 'rgba(16, 185, 129, 0.08)' : 'rgba(56, 189, 248, 0.08)'),
                  border: `1px solid ${selectedTicket.sla_breached ? 'rgba(239, 68, 68, 0.25)' : (selectedTicket.first_response_at ? 'rgba(16, 185, 129, 0.25)' : 'rgba(56, 189, 248, 0.25)')}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: selectedTicket.sla_breached ? '#ef4444' : (selectedTicket.first_response_at ? '#10b981' : (isDark ? '#38bdf8' : '#0284c7'))
                }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={12} /> Target Respon Pertama:
                  </span>
                  <span>
                    {selectedTicket.sla_breached ? 'Melewati SLA' : (selectedTicket.first_response_at ? 'Terpenuhi Tepat Waktu' : 'Sedang Berjalan')}
                  </span>
                </div>
              )}

              {/* Two-Stage Lifecycle Grace Period & Locked Banners */}
              {selectedTicket.status === 'resolved' && (
                <div style={{
                  marginTop: '0.65rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  color: isDark ? '#34d399' : '#047857',
                  fontSize: '0.74rem',
                  lineHeight: 1.45,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                    <CheckCircle2 size={14} color="#10b981" />
                    <span>Tiket Terselesaikan (Masa Sanggah 7 Hari)</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.7rem' }}>
                    Tiket akan otomatis ditutup permanen (Read-Only) jika tidak ada balasan lebih lanjut dari merchant.
                  </p>
                  {canReplySupport && (
                  <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.15rem' }}>
                    <button
                      type="button"
                      onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'closed')}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.45rem',
                        backgroundColor: isDark ? 'rgba(100, 116, 139, 0.2)' : 'rgba(100, 116, 139, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(100, 116, 139, 0.4)' : 'rgba(100, 116, 139, 0.25)'}`,
                        color: isDark ? '#cbd5e1' : '#334155',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <Lock size={12} />
                      <span>Kunci &amp; Tutup Sekarang</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'in_progress')}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'transparent',
                        border: `1px solid ${theme.border}`,
                        color: theme.textSecondary,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <RefreshCw size={12} />
                      <span>Buka Kembali</span>
                    </button>
                  </div>
                  )}
                </div>
              )}

              {selectedTicket.status === 'closed' && (
                <div style={{
                  marginTop: '0.65rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(100, 116, 139, 0.15)' : 'rgba(100, 116, 139, 0.08)',
                  border: '1px solid rgba(100, 116, 139, 0.35)',
                  color: isDark ? '#94a3b8' : '#475569',
                  fontSize: '0.74rem',
                  lineHeight: 1.45,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                    <Lock size={14} />
                    <span>Arsip Permanen (Read-Only)</span>
                  </div>
                  {canReplySupport && (
                  <button
                    type="button"
                    onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'in_progress')}
                    style={{
                      padding: '0.25rem 0.6rem',
                      borderRadius: '0.45rem',
                      backgroundColor: isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(6, 182, 212, 0.1)',
                      border: '1px solid rgba(6, 182, 212, 0.3)',
                      color: '#06b6d4',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                  >
                    <RefreshCw size={12} />
                    <span>Buka Kembali</span>
                  </button>
                  )}
                </div>
              )}
            </div>

            {/* 2. Messages Thread Stream */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Interactive Message Bubbles Feed */}
              {ticketDetailsLoading ? (
                <div style={{ padding: '2.5rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.8rem' }}>
                  <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#06b6d4' }} />
                  Memuat riwayat percakapan tiket...
                </div>
              ) : (!selectedTicket.messages || selectedTicket.messages.length === 0) ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textMuted, fontSize: '0.8rem' }}>
                  Belum ada pesan dalam tiket ini.
                </div>
              ) : (
                (() => {
                  const firstUnreadIdx = selectedTicket.messages.findIndex((msg: any) => msg.sender_type === 'user' && !msg.read_at);
                  return selectedTicket.messages.map((msg: any, idx: number) => {
                    const isAgent = msg.sender_type === 'agent' || msg.is_admin;
                    const isInternal = msg.is_internal_note;
                    const isSystemBot = msg.sender_type === 'system';
                    const isInitialInquiry = idx === 0 && !isAgent && !isInternal && !isSystemBot;
                    const merchantName = getMerchantDisplayName(selectedTicket, msg.sender);
                    const showUnreadDivider = firstUnreadIdx > 0 && idx === firstUnreadIdx;

                    return (
                      <React.Fragment key={msg.id || idx}>
                        {showUnreadDivider && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.65rem',
                              margin: '0.65rem 0',
                              width: '100%'
                            }}
                          >
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(6, 182, 212, 0.4)' }} />
                            <span style={{
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              color: isDark ? '#38bdf8' : '#0284c7',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                              padding: '0.15rem 0.55rem',
                              borderRadius: '999px',
                              border: '1px solid rgba(6, 182, 212, 0.35)',
                              letterSpacing: '0.02em',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}>
                              <span style={{ display: 'inline-block', width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#06b6d4' }} />
                              Pesan Baru Belum Terbaca
                            </span>
                            <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(6, 182, 212, 0.4)' }} />
                          </div>
                        )}

                        {isSystemBot ? (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '0.2rem',
                              width: '100%',
                              maxWidth: '100%',
                              boxSizing: 'border-box',
                              margin: '0.35rem 0'
                            }}
                          >
                            <div style={{
                              maxWidth: '96%',
                              width: '100%',
                              boxSizing: 'border-box',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word',
                              padding: '0.85rem 1rem',
                              borderRadius: '1rem',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.06)',
                              border: isDark ? '1px solid rgba(56, 189, 248, 0.28)' : '1px solid rgba(2, 132, 199, 0.2)',
                              color: theme.textPrimary,
                              boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.2)' : '0 2px 8px rgba(2, 132, 199, 0.04)'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <Bot size={14} color={isDark ? '#38bdf8' : '#0284c7'} />
                                  <strong style={{ fontSize: '0.74rem', color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 800 }}>
                                    Sistem Otomatis Catavor
                                  </strong>
                                </div>
                                <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600, flexShrink: 0 }}>
                                  {formatSupportDateTime(msg.created_at)}
                                </span>
                              </div>
                              <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                {msg.message}
                              </p>
                            </div>
                          </div>
                        ) : isInternal ? (
                          <div
                            style={{
                              padding: '0.85rem 1rem',
                              borderRadius: '1rem',
                              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.08)',
                              border: isDark ? '1px dashed rgba(245, 158, 11, 0.45)' : '1px dashed rgba(245, 158, 11, 0.5)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.35rem',
                              maxWidth: '100%',
                              boxSizing: 'border-box',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#d97706', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                <Lock size={12} /> CATATAN INTERNAL CS (Hanya Terlihat Oleh Tim Admin)
                              </span>
                              <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                {formatSupportDateTime(msg.created_at)}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.72rem', color: theme.textSecondary, fontWeight: 600 }}>
                              Oleh: {msg.sender?.name || 'Staf Admin'}
                            </div>
                            {msg.message ? (
                              <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                {msg.message}
                              </p>
                            ) : null}
                            {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                              <div style={{ marginTop: '0.5rem', paddingTop: '0.45rem', borderTop: '1px dashed rgba(245, 158, 11, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                <div style={{ fontSize: '0.67rem', fontWeight: 700, color: isDark ? '#fbbf24' : '#b45309', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <Paperclip size={11} /> {msg.attachments.length} Lampiran Internal:
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                  {msg.attachments.map((att: any, aIdx: number) => {
                                    const isPDF = (att.file_type || '').includes('pdf') || (att.file_name || '').toLowerCase().endsWith('.pdf') || (att.file_url || '').toLowerCase().endsWith('.pdf');
                                    return (
                                      <div key={aIdx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.4rem 0.6rem', borderRadius: '0.55rem', backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : '#ffffff', border: '1px solid rgba(245, 158, 11, 0.35)', fontSize: '0.74rem' }}>
                                        {isPDF ? <FileText size={14} color="#ef4444" /> : <ImageIcon size={14} color="#f59e0b" />}
                                        <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{att.file_name || 'Lampiran'}</span>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }} style={{ padding: '0.2rem 0.45rem', borderRadius: '0.35rem', border: 'none', backgroundColor: '#0284c7', color: '#ffffff', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer' }}>Preview</button>
                                        <button type="button" onClick={(e) => handleDownloadDocument(att, e)} style={{ padding: '0.2rem 0.45rem', borderRadius: '0.35rem', border: `1px solid ${theme.border}`, backgroundColor: 'transparent', color: theme.textPrimary, fontSize: '0.68rem', fontWeight: 600, cursor: 'pointer' }}>Unduh</button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: isAgent ? 'flex-end' : 'flex-start',
                              gap: '0.2rem',
                              maxWidth: '100%',
                              boxSizing: 'border-box'
                            }}
                          >
                            <div style={{
                              maxWidth: isInitialInquiry ? '100%' : '90%',
                              width: isInitialInquiry ? '100%' : 'auto',
                              minWidth: (msg.attachments && msg.attachments.length > 0) ? '250px' : undefined,
                              boxSizing: 'border-box',
                              overflowWrap: 'anywhere',
                              wordBreak: 'break-word',
                              padding: '0.95rem 1.1rem',
                              borderRadius: isInitialInquiry 
                                ? '1.15rem' 
                                : isAgent 
                                  ? '1.1rem 1.1rem 0.25rem 1.1rem' 
                                  : '1.1rem 1.1rem 1.1rem 0.25rem',
                              backgroundColor: isInitialInquiry
                                ? (isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)')
                                : isAgent 
                                  ? (isDark ? 'rgba(6, 182, 212, 0.18)' : 'rgba(2, 132, 199, 0.12)')
                                  : theme.surface,
                              color: theme.textPrimary,
                              border: isInitialInquiry
                                ? (isDark ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid rgba(2, 132, 199, 0.25)')
                                : isAgent 
                                  ? (isDark ? '1px solid rgba(6, 182, 212, 0.35)' : '1px solid rgba(2, 132, 199, 0.25)')
                                  : `1px solid ${theme.border}`,
                              boxShadow: isInitialInquiry ? (isDark ? '0 4px 16px rgba(0,0,0,0.3)' : '0 4px 16px rgba(2, 132, 199, 0.08)') : theme.cardShadow
                            }}>
                              {/* Bubble Sender Label & Time */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.38rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                  {isAgent ? (
                                    <ShieldCheck size={13} color="#06b6d4" />
                                  ) : (
                                    <Store size={13} color={isDark ? '#38bdf8' : '#0284c7'} />
                                  )}
                                  <strong style={{ fontSize: '0.74rem', color: isAgent ? '#06b6d4' : (isDark ? '#38bdf8' : '#0284c7'), fontWeight: 800 }}>
                                    {isAgent ? (msg.sender?.name || 'Catavor Support (Staf)') : getStoreDisplayName(selectedTicket)}
                                  </strong>
                                  {!isAgent && (
                                    <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600 }}>
                                      ({getUserRequesterName(selectedTicket, msg.sender)})
                                    </span>
                                  )}
                                </div>
                                <span style={{ fontSize: '0.62rem', color: theme.textMuted, fontWeight: 600, flexShrink: 0 }}>
                                  {formatSupportDateTime(msg.created_at)}
                                </span>
                              </div>

                              {/* Message Text (Only rendered if message text exists) */}
                              {msg.message ? (
                                <p style={{ margin: 0, fontSize: '0.82rem', color: theme.textPrimary, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', overflowWrap: 'anywhere', wordWrap: 'break-word' }}>
                                  {msg.message}
                                </p>
                              ) : null}

                              {/* Attached Files & Documents */}
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div style={{ 
                                  marginTop: msg.message ? '0.65rem' : '0.2rem', 
                                  paddingTop: msg.message ? '0.5rem' : '0', 
                                  borderTop: msg.message ? `1px solid ${theme.border}` : 'none' 
                                }}>
                                  <div style={{ fontSize: '0.67rem', fontWeight: 700, color: theme.textSecondary, marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <Paperclip size={11} color={isAgent ? '#06b6d4' : '#38bdf8'} /> {msg.attachments.length} Lampiran Berkas:
                                  </div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                    {msg.attachments.map((att: any, aIdx: number) => {
                                      const isPDF = (att.file_type || '').includes('pdf') || 
                                        (att.file_name || '').toLowerCase().endsWith('.pdf') || 
                                        (att.file_url || '').toLowerCase().endsWith('.pdf');
                                      const isImage = (att.file_type && att.file_type.startsWith('image/')) || 
                                        /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') || 
                                        /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');

                                      return (
                                        <div
                                          key={aIdx}
                                          role="button"
                                          tabIndex={0}
                                          style={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '0.55rem',
                                            padding: '0.65rem 0.75rem',
                                            borderRadius: '0.8rem',
                                            backgroundColor: isDark 
                                              ? (isAgent ? 'rgba(15, 23, 42, 0.75)' : 'rgba(255, 255, 255, 0.05)')
                                              : (isAgent ? '#ffffff' : '#f8fafc'),
                                            border: isDark
                                              ? (isAgent ? '1px solid rgba(6, 182, 212, 0.35)' : '1px solid rgba(255, 255, 255, 0.12)')
                                              : (isAgent ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid #e2e8f0'),
                                            boxShadow: isDark
                                              ? '0 2px 10px rgba(0, 0, 0, 0.3)'
                                              : (isAgent ? '0 2px 10px rgba(2, 132, 199, 0.08)' : '0 2px 8px rgba(15, 23, 42, 0.05)'),
                                            color: isDark ? '#ffffff' : '#0f172a',
                                            minWidth: '220px',
                                            maxWidth: '380px',
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            transition: 'all 0.15s ease'
                                          }}
                                        >
                                          {/* Tier 1: File Header Info */}
                                          <div
                                            onClick={() => openDocumentPreview(att)}
                                            style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', width: '100%' }}
                                            title="Klik untuk pratinjau berkas di aplikasi"
                                          >
                                            <div style={{
                                              width: '36px',
                                              height: '36px',
                                              borderRadius: '0.5rem',
                                              backgroundColor: isPDF 
                                                ? (isDark ? 'rgba(239, 68, 68, 0.18)' : '#fee2e2')
                                                : (isDark ? 'rgba(14, 165, 233, 0.18)' : '#e0f2fe'),
                                              border: isPDF
                                                ? (isDark ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid #fca5a5')
                                                : (isDark ? '1px solid rgba(14, 165, 233, 0.4)' : '1px solid #bae6fd'),
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              flexShrink: 0
                                            }}>
                                              {isPDF ? (
                                                <FileText size={18} color={isDark ? '#f87171' : '#dc2626'} />
                                              ) : (
                                                <ImageIcon size={18} color={isDark ? '#38bdf8' : '#0284c7'} />
                                              )}
                                            </div>
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                              <div style={{
                                                fontWeight: 700,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                                fontSize: '0.78rem',
                                                color: isDark ? '#ffffff' : '#0f172a',
                                                lineHeight: 1.3
                                              }}>
                                                {att.file_name || (isPDF ? 'Dokumen.pdf' : isImage ? 'Lampiran_Gambar.jpg' : 'Berkas_Lampiran')}
                                              </div>
                                              <div style={{
                                                fontSize: '0.65rem',
                                                color: isDark ? '#94a3b8' : '#64748b',
                                                marginTop: '0.12rem',
                                                fontWeight: 600,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                              }}>
                                                {isPDF ? 'Dokumen PDF' : isImage ? 'Lampiran Gambar' : 'Berkas Lampiran'} {att.file_size ? `• ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                              </div>
                                            </div>
                                          </div>

                                          {/* Tier 2: Action Buttons Row */}
                                          <div style={{
                                            display: 'grid',
                                            gridTemplateColumns: '1fr 1fr',
                                            gap: '0.45rem',
                                            paddingTop: '0.5rem',
                                            borderTop: isDark
                                              ? (isAgent ? '1px solid rgba(6, 182, 212, 0.25)' : '1px solid rgba(255, 255, 255, 0.1)')
                                              : (isAgent ? '1px solid rgba(2, 132, 199, 0.15)' : '1px solid #e2e8f0'),
                                            width: '100%',
                                            boxSizing: 'border-box'
                                          }}>
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }}
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '0.3rem',
                                                padding: '0.38rem 0.5rem',
                                                borderRadius: '0.45rem',
                                                backgroundColor: isDark ? '#0ea5e9' : '#0284c7',
                                                color: '#ffffff',
                                                border: 'none',
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                                boxShadow: isDark ? '0 2px 10px rgba(14, 165, 233, 0.35)' : '0 2px 8px rgba(2, 132, 199, 0.25)'
                                              }}
                                              title="Lihat Pratinjau Berkas"
                                            >
                                              <Eye size={12} strokeWidth={2.2} /> Preview
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => handleDownloadDocument(att, e)}
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '0.3rem',
                                                padding: '0.38rem 0.5rem',
                                                borderRadius: '0.45rem',
                                                backgroundColor: isDark 
                                                  ? 'rgba(255, 255, 255, 0.08)' 
                                                  : (isAgent ? 'rgba(2, 132, 199, 0.06)' : '#ffffff'),
                                                color: isDark 
                                                  ? '#f8fafc' 
                                                  : (isAgent ? '#0369a1' : '#334155'),
                                                border: isDark 
                                                  ? '1px solid rgba(255, 255, 255, 0.2)' 
                                                  : (isAgent ? '1px solid rgba(2, 132, 199, 0.3)' : '1px solid #cbd5e1'),
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                cursor: 'pointer'
                                              }}
                                              title="Unduh Berkas ke Perangkat"
                                            >
                                              <Download size={12} strokeWidth={2.2} /> Unduh
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  });
                })()
              )}
              {/* Anchor for Auto-Scroll to bottom */}
              <div ref={messagesEndRef} />
            </div>

            {/* 3. Sleek Executive Bottom Reply Composer (Sticky inside main chat pane so sidebar is never overlapped) */}
            {selectedTicket.status === 'closed' ? (
              <div style={{
                position: 'sticky',
                bottom: 0,
                width: '100%',
                marginTop: '0.75rem',
                padding: '0.85rem 1.25rem calc(0.85rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderLeft: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRight: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRadius: '0.85rem 0.85rem 0 0',
                zIndex: 40,
                boxShadow: isDark ? '0 -8px 30px rgba(0,0,0,0.5)' : '0 -6px 20px rgba(0,0,0,0.06)',
                textAlign: 'center',
                boxSizing: 'border-box'
              }}>
                <div style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: theme.cardAlt,
                  color: theme.textMuted,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  border: `1px solid ${theme.border}`
                }}>
                  <Lock size={14} />
                  <span>Tiket telah ditutup permanen (Read-Only). Balasan dinonaktifkan.</span>
                </div>
              </div>
            ) : (
              <div style={{
                position: 'sticky',
                bottom: 0,
                width: '100%',
                marginTop: '0.75rem',
                padding: '0.65rem 1.25rem calc(0.65rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderTop: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderLeft: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRight: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'}`,
                borderRadius: '0.85rem 0.85rem 0 0',
                zIndex: 40,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
                boxShadow: isDark ? '0 -8px 30px rgba(0,0,0,0.5)' : '0 -6px 20px rgba(0,0,0,0.06)',
                boxSizing: 'border-box'
              }}>
                {/* Segmented Mode Control (Full Width 2-Tabs) */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.3rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                borderRadius: '0.65rem',
                padding: '3px',
                border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)'}`
              }}>
                <button
                  type="button"
                  onClick={() => setIsInternalNote(false)}
                  style={{
                    padding: '0.45rem 0.5rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.74rem',
                    fontWeight: !isInternalNote ? 800 : 600,
                    backgroundColor: !isInternalNote ? (isDark ? '#1e293b' : '#ffffff') : 'transparent',
                    color: !isInternalNote ? (isDark ? '#38bdf8' : '#0284c7') : theme.textSecondary,
                    boxShadow: !isInternalNote ? (isDark ? '0 2px 6px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)') : 'none',
                    border: !isInternalNote ? `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(0,0,0,0.06)'}` : '1px solid transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>Balas Merchant</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsInternalNote(true)}
                  style={{
                    padding: '0.45rem 0.5rem',
                    borderRadius: '0.5rem',
                    fontSize: '0.74rem',
                    fontWeight: isInternalNote ? 800 : 600,
                    backgroundColor: isInternalNote ? (isDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(245, 158, 11, 0.15)') : 'transparent',
                    color: isInternalNote ? (isDark ? '#fbbf24' : '#b45309') : theme.textSecondary,
                    boxShadow: isInternalNote ? '0 2px 6px rgba(245, 158, 11, 0.15)' : 'none',
                    border: isInternalNote ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Lock size={12} />
                  <span>Catatan Internal</span>
                </button>
              </div>

              {/* Attachment Previews */}
              {ticketReplyAttachments.length > 0 && (
                <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', padding: '0.2rem 0', alignItems: 'center' }}>
                  {ticketReplyAttachments.map((att, idx) => (
                    <div key={idx} style={{
                      position: 'relative',
                      width: '42px',
                      height: '42px',
                      borderRadius: '0.5rem',
                      overflow: 'hidden',
                      border: `1px solid ${theme.borderStrong}`,
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: (att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? 'rgba(239,68,68,0.1)' : 'transparent'
                    }}>
                      {(att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf')) ? (
                        <div
                          onClick={() => openDocumentPreview(att)}
                          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}
                          title="Klik untuk melihat pratinjau dokumen PDF"
                        >
                          <FileText size={20} color="#ef4444" />
                        </div>
                      ) : (
                        <SafeImage
                          src={att.blob_url || att.file_url}
                          alt={att.file_name || "Lampiran"}
                          emptyLabel="Belum ada gambar"
                          errorLabel="Gambar rusak"
                          compact={true}
                          objectFit="cover"
                          isDark={isDark}
                          onPreview={() => openDocumentPreview(att)}
                          title="Klik untuk melihat pratinjau gambar"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setTicketReplyAttachments(prev => prev.filter((_, i) => i !== idx))}
                        style={{
                          position: 'absolute',
                          top: 2,
                          right: 2,
                          width: '16px',
                          height: '16px',
                          borderRadius: '50%',
                          backgroundColor: 'rgba(15, 23, 42, 0.85)',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: '0.6rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                    {ticketReplyAttachments.length} lampiran foto
                  </span>
                </div>
              )}

              {/* Quick Action Toolbar Strip: Status Capsule Pill on Left, Template Capsule Pill on Right */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.15rem 0.1rem 0.35rem',
                gap: '0.45rem',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                {/* Left: Premium Interactive Ticket Status Pill */}
                {(() => {
                  const statusMeta = getTicketStatusMeta(selectedTicket.status);
                  return (
                    <button
                      type="button"
                      onClick={() => setShowFooterStatusMenu(true)}
                      style={{
                        height: '32px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0 0.65rem',
                        borderRadius: '999px',
                        backgroundColor: statusMeta.bg,
                        color: statusMeta.color,
                        border: `1.5px solid ${statusMeta.border}`,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.25)' : '0 1px 4px rgba(0,0,0,0.06)',
                        transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                        minWidth: 0,
                        flexShrink: 1
                      }}
                      title="Ubah Status Pengerjaan Tiket"
                    >
                      <span style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: statusMeta.color,
                        display: 'inline-block',
                        boxShadow: `0 0 6px ${statusMeta.color}88`,
                        flexShrink: 0
                      }} />
                      <span style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        Status: <span style={{ textDecoration: 'underline', textUnderlineOffset: '2px' }}>{statusMeta.shortLabel}</span>
                      </span>
                      <ChevronDown size={12} strokeWidth={2.5} style={{ opacity: 0.8, flexShrink: 0 }} />
                    </button>
                  );
                })()}

                {/* Right: Premium Quick Reply Canned Response Templates Pill */}
                <button
                  type="button"
                  onClick={() => {
                    fetchCannedTemplates(1, '', 'all', 100, false, true);
                    setShowTemplateModal(true);
                  }}
                  style={{
                    height: '32px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0 0.65rem',
                    borderRadius: '999px',
                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                    color: isDark ? '#38bdf8' : '#0284c7',
                    border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.22)'}`,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.2)' : '0 1px 4px rgba(0,0,0,0.05)',
                    transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                    flexShrink: 0
                  }}
                  title="Gunakan Template Balasan Cepat (Canned Responses)"
                >
                  <Zap size={13} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'nowrap' }}>Template Balasan</span>
                </button>
              </div>

              {/* Input Bar Row */}
              {!canReplySupport ? (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  color: theme.textMuted,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  justifyContent: 'center'
                }}>
                  <Lock size={15} />
                  <span>Mode Hanya Baca: Akun Anda memiliki izin melihat riwayat (support:tickets:read), namun tidak memiliki wewenang membalas tiket (support:tickets:reply).</span>
                </div>
              ) : (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: isInternalNote 
                    ? (isDark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(245, 158, 11, 0.05)')
                    : (isDark ? '#1e293b' : '#ffffff'),
                  borderRadius: '0.85rem',
                  padding: '0.35rem 0.45rem 0.35rem 0.65rem',
                  border: isInternalNote 
                    ? `1.5px solid ${isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`
                    : `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#cbd5e1'}`,
                  boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.04)'
                }}>
                  <input
                    type="file"
                    id="admin-ticket-reply-file"
                    multiple
                    accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => handleUploadTicketAttachment(e.target.files)}
                  />

                  {/* Paperclip Button */}
                  <button
                    type="button"
                    disabled={isUploadingTicketAttachment || ticketReplyAttachments.length >= 5}
                    onClick={() => document.getElementById('admin-ticket-reply-file')?.click()}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '0.55rem',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: isDark ? '#94a3b8' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      padding: 0
                    }}
                    title="Lampirkan File / Berkas (Foto atau PDF)"
                  >
                    {isUploadingTicketAttachment ? <RefreshCw size={15} className="animate-spin" /> : <Paperclip size={18} />}
                  </button>

                  {/* Textarea */}
                  <textarea
                    ref={mobileTicketTextareaRef}
                    rows={1}
                    placeholder={isInternalNote ? "Tulis catatan rahasia internal tim CS..." : "Ketik balasan untuk merchant..."}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    style={{
                      flex: 1,
                      minHeight: '36px',
                      maxHeight: '120px',
                      height: 'auto',
                      padding: '0.45rem 0.35rem',
                      backgroundColor: 'transparent',
                      border: 'none',
                      color: theme.textPrimary,
                      fontSize: '0.84rem',
                      lineHeight: 1.45,
                      resize: 'none',
                      overflowY: 'auto',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />

                  {/* Send Button */}
                  <button
                    type="button"
                    disabled={(!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading}
                    onClick={() => handleAdminReply(false)}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: isInternalNote ? '#f59e0b' : (isDark ? '#38bdf8' : '#0284c7'),
                      color: isInternalNote ? '#000000' : '#ffffff',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      opacity: (!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading ? 0.35 : 1,
                      boxShadow: (!replyText.trim() && ticketReplyAttachments.length === 0) || actionLoading ? 'none' : '0 2px 8px rgba(0,0,0,0.2)',
                      transition: 'all 0.15s ease',
                      padding: 0
                    }}
                    title={isInternalNote ? "Simpan Catatan Internal" : "Kirim Balasan"}
                  >
                    {actionLoading ? <RefreshCw size={15} className="animate-spin" /> : <Send size={16} />}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
          /* ----------------------------------------------------------------------- */
          /* 4B. SUPPORT TICKET QUEUE LIST                                            */
          /* ----------------------------------------------------------------------- */
          <div key="portal-desktop-ticket-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Quick Metrics Bar for Support Tickets */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Total Tiket</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: theme.textPrimary }}>
                  {totalTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: '#ef4444', fontWeight: 700 }}>Perlu Respon</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ef4444' }}>
                  {actionRequiredTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Diproses</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f59e0b' }}>
                  {inProgressTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Tunggu Merchant</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#c084fc' : '#9333ea' }}>
                  {waitingUserTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Tiket Urgent</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ef4444' }}>
                  {urgentTicketsCount}
                </span>
              </div>
              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Terselesaikan</span>
                <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>
                  {resolvedTicketsCount}
                </span>
              </div>
            </div>

            {/* 1. Instant Search Bar */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} style={{ position: 'absolute', left: '0.9rem', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
              <input
                type="text"
                className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                value={ticketSearchQuery}
                onChange={(e) => setTicketSearchQuery(e.target.value)}
                placeholder="Cari No Tiket (#TCK), Merchant, Subjek, Email..."
                style={{
                  width: '100%',
                  padding: '0.65rem 2.2rem 0.65rem 2.5rem',
                  borderRadius: '0.85rem',
                  backgroundColor: isDark ? '#0f172a' : '#ffffff',
                  border: `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                  color: isDark ? '#f8fafc' : '#0f172a',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  outline: 'none',
                  boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.04)',
                  boxSizing: 'border-box'
                }}
              />
              {ticketSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTicketSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: isDark ? '#94a3b8' : '#64748b',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    padding: '0.2rem'
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* 2. Unified Filter Toolbar (Desktop Native with Strictly Count > 0) */}
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
              {/* Status Tiket Dropdown (Desktop Native) */}
              <DesktopCustomSelect
                value={activeTriageFilter}
                onChange={handleTriageFilterChange}
                icon={<Filter size={12} />}
                highlight={activeTriageFilter !== 'all'}
                options={supportTriageStatusOptions.map(opt => ({
                  value: opt.value,
                  label: opt.label,
                  count: opt.count
                }))}
                placeholder="Semua Status Tiket"
                style={{ width: 'auto', minWidth: '175px' }}
                triggerStyle={{
                  height: '34px',
                  padding: '0 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: activeTriageFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  backgroundColor: activeTriageFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  borderColor: activeTriageFilter !== 'all' ? 'var(--primary)' : theme.border,
                  color: activeTriageFilter !== 'all' ? 'var(--primary)' : theme.textPrimary
                }}
                dropdownStyle={{
                  minWidth: '200px',
                  background: theme.surface,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />

              {/* Time-Windowing Selector Bar for Selesai / Resolved Tab */}
              {ticketsFilter === 'resolved' && (
                <div style={{ display: 'inline-flex', gap: '0.25rem', alignItems: 'center', padding: '0.15rem 0.35rem', backgroundColor: theme.cardAlt, borderRadius: '0.55rem', border: `1px solid ${theme.border}` }}>
                  {[
                    { id: '30d', label: '30 Hari' },
                    { id: '90d', label: '90 Hari' },
                    { id: 'all', label: 'Semua Riwayat' }
                  ].map(tr => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setResolvedTimeRangeFilter(tr.id as any)}
                      style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        backgroundColor: resolvedTimeRangeFilter === tr.id ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)') : 'transparent',
                        color: resolvedTimeRangeFilter === tr.id ? (isDark ? '#34d399' : '#059669') : theme.textMuted,
                        border: 'none',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.12s ease'
                      }}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Category Dropdown (Desktop Native - Always Visible & Strictly Count > 0) */}
              <DesktopCustomSelect
                value={ticketCategoryFilter}
                onChange={(val) => setTicketCategoryFilter(val)}
                icon={<Tag size={12} />}
                highlight={ticketCategoryFilter !== 'all'}
                options={desktopTicketCategoryOptions}
                placeholder="Semua Kategori"
                style={{ width: 'auto', minWidth: '160px' }}
                triggerStyle={{
                  height: '34px',
                  padding: '0 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: ticketCategoryFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  backgroundColor: ticketCategoryFilter !== 'all' ? 'var(--primary-glow)' : theme.surface,
                  borderColor: ticketCategoryFilter !== 'all' ? 'var(--primary)' : theme.border,
                  color: ticketCategoryFilter !== 'all' ? 'var(--primary)' : theme.textPrimary
                }}
                dropdownStyle={{
                  minWidth: '190px',
                  background: theme.surface,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />

              {/* Priority Dropdown (Desktop Native - Always Visible & Strictly Count > 0) */}
              <DesktopCustomSelect
                value={ticketPriorityFilter}
                onChange={(val) => setTicketPriorityFilter(val)}
                icon={<AlertCircle size={12} />}
                highlight={ticketPriorityFilter !== 'all'}
                options={desktopTicketPriorityOptions}
                placeholder="Semua Prioritas"
                style={{ width: 'auto', minWidth: '160px' }}
                triggerStyle={{
                  height: '34px',
                  padding: '0 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: ticketPriorityFilter !== 'all' ? (isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.1)') : theme.surface,
                  backgroundColor: ticketPriorityFilter !== 'all' ? (isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.1)') : theme.surface,
                  borderColor: ticketPriorityFilter !== 'all' ? '#ef4444' : theme.border,
                  color: ticketPriorityFilter !== 'all' ? '#ef4444' : theme.textPrimary
                }}
                dropdownStyle={{
                  minWidth: '190px',
                  background: theme.surface,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />

              {/* SLA Filter Toggle (Desktop Native) */}
              <button
                type="button"
                onClick={() => setTicketSlaFilter(prev => prev === 'breached' ? 'all' : 'breached')}
                style={{
                  height: '34px',
                  padding: '0 0.75rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketSlaFilter === 'breached' ? (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)') : theme.surface,
                  color: ticketSlaFilter === 'breached' ? '#ef4444' : theme.textSecondary,
                  border: `1px solid ${ticketSlaFilter === 'breached' ? '#ef4444' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
                title="Filter tiket dengan batas waktu respon SLA terlewat"
              >
                <Clock size={13} />
                <span>SLA Lewat</span>
                {(ticketsMetrics.sla_breached ?? 0) > 0 && (
                  <span style={{
                    fontSize: '0.62rem',
                    padding: '0.05rem 0.35rem',
                    borderRadius: '999px',
                    backgroundColor: ticketSlaFilter === 'breached' ? '#ef4444' : (isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.15)'),
                    color: ticketSlaFilter === 'breached' ? '#ffffff' : '#ef4444',
                    fontWeight: 800
                  }}>
                    {ticketsMetrics.sla_breached}
                  </span>
                )}
              </button>

              {/* Agent Ownership Quick Filters */}
              <button
                type="button"
                onClick={() => setTicketAssignedFilter(prev => prev === 'me' ? 'all' : 'me')}
                style={{
                  height: '34px',
                  padding: '0 0.75rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketAssignedFilter === 'me' ? 'rgba(59, 130, 246, 0.16)' : theme.surface,
                  color: ticketAssignedFilter === 'me' ? '#3b82f6' : theme.textSecondary,
                  border: `1px solid ${ticketAssignedFilter === 'me' ? '#3b82f6' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                }}
                title="Tampilkan tiket yang Anda klaim"
              >
                <UserCheck size={13} />
                <span>Tiket Saya</span>
              </button>
              <button
                type="button"
                onClick={() => setTicketAssignedFilter(prev => prev === 'unassigned' ? 'all' : 'unassigned')}
                style={{
                  height: '34px',
                  padding: '0 0.75rem',
                  borderRadius: '0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  backgroundColor: ticketAssignedFilter === 'unassigned' ? 'rgba(245, 158, 11, 0.16)' : theme.surface,
                  color: ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.textSecondary,
                  border: `1px solid ${ticketAssignedFilter === 'unassigned' ? '#f59e0b' : theme.border}`,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                }}
                title="Tampilkan tiket yang belum ditugaskan"
              >
                <UserPlus size={13} />
                <span>Belum Ditugaskan</span>
              </button>

              {/* Active Filter Indicator & Reset Button */}
              {(ticketsFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all' || ticketSlaFilter !== 'all' || ticketAssignedFilter !== 'all' || Boolean(ticketSearchQuery)) && (
                <button
                  type="button"
                  onClick={() => {
                    handleTriageFilterChange('all');
                    setTicketCategoryFilter('all');
                    setTicketPriorityFilter('all');
                    setTicketSlaFilter('all');
                    setTicketAssignedFilter('all');
                    setTicketSearchQuery('');
                  }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.4rem 0.65rem',
                      borderRadius: '0.65rem',
                      backgroundColor: theme.cardAlt,
                      border: `1px solid ${theme.border}`,
                      color: theme.textMuted,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease'
                    }}
                    title="Reset semua filter pencarian"
                  >
                    <X size={12} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

            {/* 5. Tickets Feed (Server-Side Filtered & Paginated with Load More) */}
            {ticketsLoading && tickets.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                <RefreshCw size={26} className="animate-spin" color="var(--primary)" style={{ margin: '0 auto 0.65rem' }} />
                <p style={{ margin: 0, color: theme.textSecondary, fontSize: '0.78rem', fontWeight: 600 }}>
                  Memuat antrean tiket bantuan...
                </p>
              </div>
            ) : tickets.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                <Inbox size={36} color="#06b6d4" style={{ margin: '0 auto 0.65rem' }} />
                <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.92rem', fontWeight: 800 }}>
                  {ticketSearchQuery || ticketsFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all'
                    ? 'Tidak Ada Tiket yang Cocok'
                    : 'Semua Tiket Terselesaikan'}
                </h4>
                <p style={{ margin: '0.25rem 0 0', color: theme.textSecondary, fontSize: '0.76rem' }}>
                  {ticketSearchQuery || ticketsFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all'
                    ? 'Coba sesuaikan kata kunci pencarian atau bersihkan filter di atas.'
                    : 'Tidak ada antrean tiket aktif saat ini.'}
                </p>
              </div>
            ) : (
              <>
                {sortedTickets.map(t => {
                  const statusBg = 
                    t.status === 'open' ? 'rgba(6, 182, 212, 0.15)' :
                    t.status === 'in_progress' ? 'rgba(245, 158, 11, 0.15)' :
                    t.status === 'waiting_user' ? 'rgba(168, 85, 247, 0.15)' :
                    t.status === 'resolved' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.15)';
                  const statusColor =
                    t.status === 'open' ? '#06b6d4' :
                    t.status === 'in_progress' ? (isDark ? '#fbbf24' : '#d97706') :
                    t.status === 'waiting_user' ? (isDark ? '#c084fc' : '#9333ea') :
                    t.status === 'resolved' ? (isDark ? '#34d399' : '#059669') : '#94a3b8';
                  const statusBorder =
                    t.status === 'open' ? 'rgba(6, 182, 212, 0.35)' :
                    t.status === 'in_progress' ? 'rgba(245, 158, 11, 0.35)' :
                    t.status === 'waiting_user' ? 'rgba(168, 85, 247, 0.35)' :
                    t.status === 'resolved' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(100, 116, 139, 0.35)';
                  const statusLabel =
                    t.status === 'open' ? 'Open (Baru)' :
                    t.status === 'in_progress' ? 'Sedang Diproses' :
                    t.status === 'waiting_user' ? 'Menunggu Merchant' :
                    t.status === 'resolved' ? 'Terselesaikan' :
                    t.status === 'closed' ? 'Ditutup' : String(t.status || 'OPEN').toUpperCase();

                  const storePlan = String(t.store?.plan || '').toLowerCase();
                  const storeDisplayName = resolveTicketStoreTitle(t);
                  const messageCount = resolveTicketMessageCount(t);
                  const msgs = Array.isArray(t.messages) ? t.messages : [];
                  const lastMsg = t.last_msg || (msgs.length > 0 ? msgs[msgs.length - 1] : null);
                  const isUnread = Boolean(t.has_unread || (t.unread_count && t.unread_count > 0));
                  const unreadCount = t.unread_count || 0;
                  const lastSenderName = lastMsg ? (lastMsg.sender_type === 'agent' ? 'CS Support' : getFirstName(getMerchantDisplayName(t, lastMsg.sender))) : '';

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleOpenTicketChat(t)}
                      style={{
                        padding: '1rem',
                        borderRadius: '1.15rem',
                        backgroundColor: isUnread ? (isDark ? 'rgba(6, 182, 212, 0.08)' : 'rgba(6, 182, 212, 0.04)') : theme.surface,
                        border: isUnread
                          ? '1px solid rgba(6, 182, 212, 0.65)'
                          : (t.status === 'open' || t.status === 'waiting_agent') 
                            ? '1px solid rgba(6, 182, 212, 0.45)' 
                            : (t.priority === 'urgent' ? '1px solid rgba(239, 68, 68, 0.4)' : `1px solid ${theme.border}`),
                        boxShadow: isUnread ? '0 4px 18px rgba(6, 182, 212, 0.16)' : theme.cardShadow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                        cursor: 'pointer',
                        transition: 'transform 0.12s ease, box-shadow 0.12s ease',
                        position: 'relative'
                      }}
                    >
                      {/* Card Header: Ticket Number & Unread Dot on Left | Status Pill on Right (Single Row, Never Wraps) */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                          {/* Unread Glow Dot Indicator */}
                          {isUnread && (
                            <span 
                              title={unreadCount > 0 ? `${unreadCount} Pesan Baru` : 'Pesan Baru'}
                              style={{ 
                                display: 'inline-block', 
                                width: '7px', 
                                height: '7px', 
                                borderRadius: '50%', 
                                backgroundColor: '#06b6d4',
                                boxShadow: '0 0 8px rgba(6, 182, 212, 0.7)',
                                flexShrink: 0
                              }} 
                            />
                          )}

                          {/* Ticket Number */}
                          <div style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            backgroundColor: isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(6, 182, 212, 0.08)', 
                            padding: '0.15rem 0.42rem', 
                            borderRadius: '0.35rem', 
                            border: '1px solid rgba(6, 182, 212, 0.22)',
                            flexShrink: 0
                          }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', fontFamily: 'monospace', whiteSpace: 'nowrap', letterSpacing: '0.01em' }}>
                              {t.ticket_number || `#TCK-${t.id}`}
                            </span>
                          </div>
                        </div>

                        {/* Status Pill with live indicator dot (Pinned Top-Right, No wrap) */}
                        <span style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          backgroundColor: statusBg,
                          color: statusColor,
                          border: `1px solid ${statusBorder}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: statusColor, flexShrink: 0 }} />
                          {statusLabel}
                        </span>
                      </div>

                      {/* Card Subject & Clean Metadata Row */}
                      <div>
                        <h4 style={{ 
                          margin: '0 0 0.3rem 0', 
                          fontSize: '0.92rem', 
                          fontWeight: isUnread ? 900 : 700, 
                          color: isUnread ? (isDark ? '#38bdf8' : '#0284c7') : theme.textPrimary, 
                          letterSpacing: '-0.01em', 
                          lineHeight: 1.35 
                        }}>
                          {t.subject || 'Pertanyaan Layanan Merchant'}
                        </h4>

                        {/* Streamlined Meta Info (Category, Priority, SLA, CSAT, Time) */}
                        <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '0.45rem', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.66rem' }}>
                          <span style={{ 
                            fontWeight: 700, 
                            padding: '0.12rem 0.38rem', 
                            borderRadius: '4px', 
                            backgroundColor: theme.cardAlt, 
                            color: theme.textSecondary, 
                            border: `1px solid ${theme.border}`,
                            fontSize: '0.62rem'
                          }}>
                            {
                              t.category === 'billing' ? 'Keuangan & Langganan' :
                              t.category === 'technical' ? 'Kendala Teknis & Bug' :
                              t.category === 'catalog_help' ? 'Bantuan Katalog' :
                              t.category === 'account' ? 'Akun & Keamanan' : 'Pertanyaan Umum'
                            }
                          </span>

                          {t.priority && (
                            <span style={{
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.38rem',
                              borderRadius: '4px',
                              backgroundColor: (t.priority === 'urgent' || t.priority === 'high') ? (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)') : theme.cardAlt,
                              color: (t.priority === 'urgent' || t.priority === 'high') ? '#ef4444' : theme.textSecondary,
                              border: `1px solid ${(t.priority === 'urgent' || t.priority === 'high') ? 'rgba(239, 68, 68, 0.35)' : theme.border}`,
                              textTransform: 'uppercase'
                            }}>
                              {t.priority}
                            </span>
                          )}

                          <span style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.4rem',
                            borderRadius: '4px',
                            backgroundColor: t.assigned_agent_id ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                            color: t.assigned_agent_id ? '#10b981' : theme.textMuted,
                            border: `1px solid ${t.assigned_agent_id ? 'rgba(16, 185, 129, 0.25)' : theme.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem'
                          }}>
                            <UserCheck size={10} />
                            <span>{t.assigned_agent?.name || (t.assigned_agent_id ? `Agen #${t.assigned_agent_id}` : 'Belum Ditugaskan')}</span>
                          </span>

                          {/* SLA Breached or Active Countdown Badge with Premium Lucide SVG Icon */}
                          {t.sla_breached ? (
                            <span style={{ 
                              fontSize: '0.62rem', 
                              fontWeight: 800, 
                              padding: '0.12rem 0.42rem', 
                              borderRadius: '4px', 
                              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)', 
                              color: '#ef4444', 
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              whiteSpace: 'nowrap',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}>
                              <AlertTriangle size={11} strokeWidth={2.4} />
                              <span>SLA Lewat</span>
                            </span>
                          ) : (t.status === 'open' && t.sla_due_at) ? (
                            (() => {
                              const diffMin = Math.round((new Date(t.sla_due_at).getTime() - Date.now()) / (1000 * 60));
                              if (diffMin <= 0) {
                                return (
                                  <span style={{ 
                                    fontSize: '0.62rem', 
                                    fontWeight: 800, 
                                    padding: '0.12rem 0.42rem', 
                                    borderRadius: '4px', 
                                    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)', 
                                    color: '#ef4444', 
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    <AlertTriangle size={11} strokeWidth={2.4} />
                                    <span>SLA Lewat</span>
                                  </span>
                                );
                              }
                              const hours = Math.floor(diffMin / 60);
                              const mins = diffMin % 60;
                              const isClose = diffMin < 30;
                              return (
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  padding: '0.12rem 0.42rem',
                                  borderRadius: '4px',
                                  backgroundColor: isClose ? (isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)') : (isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)'),
                                  color: isClose ? '#f59e0b' : '#10b981',
                                  border: `1px solid ${isClose ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  whiteSpace: 'nowrap'
                                }}>
                                  <Clock size={11} strokeWidth={2.2} />
                                  <span>SLA: {hours > 0 ? `${hours}j ` : ''}{mins}m</span>
                                </span>
                              );
                            })()
                          ) : null}

                          {/* CSAT Rating if present */}
                          {t.rating && (
                            <span style={{ 
                              fontSize: '0.62rem', 
                              fontWeight: 800, 
                              color: '#f59e0b', 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              gap: '0.15rem' 
                            }}>
                              <Star size={10} fill="#f59e0b" color="#f59e0b" />
                              <span>{t.rating}/5</span>
                            </span>
                          )}
                        </div>

                        {/* Snippet message */}
                        {lastMsg ? (
                          <p style={{
                            margin: 0,
                            fontSize: '0.76rem',
                            color: isUnread ? theme.textPrimary : theme.textSecondary,
                            fontWeight: isUnread ? 600 : 400,
                            lineHeight: 1.45,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical'
                          }}>
                            <strong style={{ color: lastMsg.sender_type === 'user' ? '#06b6d4' : 'var(--primary)' }}>
                              {lastSenderName}:
                            </strong>{' '}
                            {lastMsg.message || (lastMsg.attachments?.length ? `[${lastMsg.attachments.length} Lampiran Bukti]` : '')}
                          </p>
                        ) : (t.messages && t.messages.length > 0 && (
                          <p style={{
                            margin: 0,
                            fontSize: '0.76rem',
                            color: theme.textSecondary,
                            lineHeight: 1.45,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical'
                          }}>
                            {t.messages[0]?.message}
                          </p>
                        ))}
                      </div>

                      {/* Card Footer: Merchant Identity & Plan Badge on Left | Time & Messages Count on Right */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '0.55rem',
                        borderTop: `1px solid ${theme.border}`,
                        marginTop: '0.15rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, flex: 1, marginRight: '0.5rem' }}>
                          <Store size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                          <span style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            color: theme.textPrimary,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {storeDisplayName}
                          </span>

                          {/* Store Tier Badge (Contextually placed next to Store Name) */}
                          {storePlan === 'enterprise' && (
                            <span style={{
                              fontSize: '0.56rem',
                              fontWeight: 800,
                              padding: '0.08rem 0.38rem',
                              borderRadius: '4px',
                              background: 'linear-gradient(135deg, #a855f7 0%, #7c3aed 100%)',
                              color: '#ffffff',
                              letterSpacing: '0.03em',
                              boxShadow: '0 1px 3px rgba(124, 58, 237, 0.3)',
                              flexShrink: 0
                            }}>
                              ENTERPRISE
                            </span>
                          )}
                          {storePlan === 'pro' && (
                            <span style={{
                              fontSize: '0.56rem',
                              fontWeight: 800,
                              padding: '0.08rem 0.38rem',
                              borderRadius: '4px',
                              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                              color: '#ffffff',
                              letterSpacing: '0.04em',
                              boxShadow: '0 1px 3px rgba(217, 119, 6, 0.35)',
                              flexShrink: 0
                            }}>
                              PRO
                            </span>
                          )}
                          {(!storePlan || storePlan === 'free' || storePlan === 'starter') && (
                            <span style={{
                              fontSize: '0.56rem',
                              fontWeight: 700,
                              padding: '0.08rem 0.38rem',
                              borderRadius: '4px',
                              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(100, 116, 139, 0.12)',
                              color: isDark ? '#94a3b8' : '#475569',
                              border: `1px solid ${theme.border}`,
                              letterSpacing: '0.03em',
                              flexShrink: 0
                            }}>
                              FREE
                            </span>
                          )}
                        </div>

                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          flexShrink: 0
                        }}>
                          {/* Timestamp with Clock Icon */}
                          <span style={{
                            fontSize: '0.64rem',
                            color: isUnread ? (isDark ? '#38bdf8' : '#0284c7') : theme.textMuted,
                            fontWeight: isUnread ? 700 : 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem',
                            whiteSpace: 'nowrap'
                          }}>
                            <Clock size={11} strokeWidth={2} style={{ opacity: 0.85 }} />
                            {formatSupportDateTime(t.last_message_at || t.created_at)}
                          </span>

                          <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.5rem',
                            backgroundColor: isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(6, 182, 212, 0.08)',
                            border: '1px solid rgba(6, 182, 212, 0.25)',
                            color: '#06b6d4',
                            fontSize: '0.68rem',
                            fontWeight: 800
                          }}>
                            <MessageSquare size={11} />
                            <span>{messageCount} Pesan</span>
                            <ChevronRight size={11} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Enterprise Comprehensive Data Table Pagination Bar */}
                {ticketsPagination.total_items > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      padding: '0.85rem 1.15rem',
                      borderRadius: '0.95rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      marginTop: '0.45rem',
                      marginBottom: '1.25rem'
                    }}
                  >
                    {/* Left: Rows Per Page Selector & Record Count Summary */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ fontSize: '0.74rem', color: theme.textMuted, fontWeight: 600 }}>Tampilkan:</span>
                        <DesktopCustomSelect
                          value={String(ticketsPagination.limit)}
                          onChange={(val) => {
                            const newLimit = parseInt(val, 10) || 20;
                            fetchTickets(1, false, newLimit);
                          }}
                          options={[10, 20, 50, 100].map(sz => ({ value: String(sz), label: String(sz) }))}
                          direction="up"
                          triggerStyle={{
                            minHeight: '30px',
                            padding: '0.22rem 0.55rem',
                            fontSize: '0.74rem',
                            color: theme.textPrimary,
                          }}
                          ariaLabel="Jumlah tiket per halaman"
                        />
                        <span style={{ fontSize: '0.74rem', color: theme.textMuted }}>tiket/hal</span>
                      </div>

                      <div style={{ width: '1px', height: '18px', backgroundColor: theme.border }} />

                      <span style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 600 }}>
                        Menampilkan{' '}
                        <strong style={{ color: theme.textPrimary }}>
                          {ticketsPagination.total_items === 0 ? 0 : (ticketsPagination.page - 1) * ticketsPagination.limit + 1}
                        </strong>
                        {' '}&ndash;{' '}
                        <strong style={{ color: theme.textPrimary }}>
                          {Math.min(ticketsPagination.page * ticketsPagination.limit, ticketsPagination.total_items)}
                        </strong>
                        {' '}dari{' '}
                        <strong style={{ color: theme.textPrimary }}>{ticketsPagination.total_items}</strong> tiket
                      </span>
                    </div>

                    {/* Right: Page Navigation Buttons with Numbers and Quick Jump */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      {/* First Page */}
                      <button
                        type="button"
                        title="Halaman Pertama"
                        disabled={ticketsPagination.page <= 1}
                        onClick={() => fetchTickets(1, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page <= 1 ? 0.4 : 1
                        }}
                      >
                        <ChevronsLeft size={15} />
                      </button>

                      {/* Prev Page */}
                      <button
                        type="button"
                        title="Halaman Sebelumnya"
                        disabled={ticketsPagination.page <= 1}
                        onClick={() => fetchTickets(ticketsPagination.page - 1, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page <= 1 ? 0.4 : 1
                        }}
                      >
                        <ChevronLeft size={15} />
                      </button>

                      {/* Numbered Page Buttons with Ellipsis */}
                      {(() => {
                        const totalP = Math.max(1, ticketsPagination.total_pages || 1);
                        const curP = ticketsPagination.page;
                        const pages: (number | string)[] = [];

                        if (totalP <= 7) {
                          for (let i = 1; i <= totalP; i++) pages.push(i);
                        } else {
                          pages.push(1);
                          if (curP > 3) pages.push('...');
                          const start = Math.max(2, curP - 1);
                          const end = Math.min(totalP - 1, curP + 1);
                          for (let i = start; i <= end; i++) pages.push(i);
                          if (curP < totalP - 2) pages.push('...');
                          pages.push(totalP);
                        }

                        return pages.map((p, idx) => {
                          if (p === '...') {
                            return (
                              <span key={`dots-${idx}`} style={{ padding: '0 0.25rem', color: theme.textMuted, fontSize: '0.78rem' }}>
                                &hellip;
                              </span>
                            );
                          }
                          const pageNum = p as number;
                          const isAct = pageNum === curP;
                          return (
                            <button
                              key={`p-${pageNum}`}
                              type="button"
                              onClick={() => fetchTickets(pageNum, false, ticketsPagination.limit)}
                              style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '0.5rem',
                                border: isAct ? '1.5px solid var(--primary)' : `1px solid ${theme.border}`,
                                backgroundColor: isAct ? 'var(--primary)' : theme.surface,
                                color: isAct ? '#ffffff' : theme.textPrimary,
                                fontSize: '0.76rem',
                                fontWeight: isAct ? 800 : 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              {pageNum}
                            </button>
                          );
                        });
                      })()}

                      {/* Next Page */}
                      <button
                        type="button"
                        title="Halaman Selanjutnya"
                        disabled={ticketsPagination.page >= ticketsPagination.total_pages}
                        onClick={() => fetchTickets(ticketsPagination.page + 1, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page >= ticketsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page >= ticketsPagination.total_pages ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page >= ticketsPagination.total_pages ? 0.4 : 1
                        }}
                      >
                        <ChevronRight size={15} />
                      </button>

                      {/* Last Page */}
                      <button
                        type="button"
                        title="Halaman Terakhir"
                        disabled={ticketsPagination.page >= ticketsPagination.total_pages}
                        onClick={() => fetchTickets(ticketsPagination.total_pages, false, ticketsPagination.limit)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.surface,
                          color: ticketsPagination.page >= ticketsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                          cursor: ticketsPagination.page >= ticketsPagination.total_pages ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: ticketsPagination.page >= ticketsPagination.total_pages ? 0.4 : 1
                        }}
                      >
                        <ChevronsRight size={15} />
                      </button>

                      {/* Quick Jump Input */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const p = parseInt(ticketsJumpPage, 10);
                          if (!isNaN(p) && p >= 1 && p <= (ticketsPagination.total_pages || 1)) {
                            fetchTickets(p, false, ticketsPagination.limit);
                            setTicketsJumpPage('');
                          }
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.4rem' }}
                      >
                        <input
                          type="number"
                          min={1}
                          max={ticketsPagination.total_pages || 1}
                          placeholder="Hal"
                          value={ticketsJumpPage}
                          onChange={(e) => setTicketsJumpPage(e.target.value)}
                          style={{
                            width: '48px',
                            height: '32px',
                            padding: '0 0.35rem',
                            borderRadius: '0.45rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.74rem',
                            textAlign: 'center',
                            outline: 'none'
                          }}
                        />
                        <button
                          type="submit"
                          disabled={!ticketsJumpPage}
                          style={{
                            height: '32px',
                            padding: '0 0.65rem',
                            borderRadius: '0.45rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.surface,
                            color: !ticketsJumpPage ? theme.textMuted : theme.textPrimary,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: !ticketsJumpPage ? 'not-allowed' : 'pointer',
                            opacity: !ticketsJumpPage ? 0.5 : 1
                          }}
                        >
                          Lompat
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        </ErrorBoundary>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE 5: KEUANGAN & ORDER LANGGANAN                                   */}
      {/* ========================================================================= */}
      {activeView === 'finance' && canAccessFinance && (
        <div className="finance-workspace" style={{ ...financeColors(isDark, theme), display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <FinanceNav section={financeSubTab} select={setFinanceSubTab} settings={canManagePaymentSettings}
            coupons={canManageCoupons} pending={pendingOrdersCount} orders={canReadOrders} plans={canManagePlans}/>

          {financeSubTab === 'orders' && (() => {
            const filteredOrders = orders.map(o => ({ raw: o, desc: describeSubscriptionOrder(o) }));
            const { total: totalOrdersCount = 0, pending: pendingCount = 0, paid: activeCount = 0,
              rejected: rejectedCount = 0 } = orderPage.summary;
            const totalVerifiedRevenue = Number(orderPage.summary?.revenue ?? 0);
            const revenueRedacted = !canReadRevenue || Boolean(orderPage.summary?.revenue_redacted);

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {/* 4-Column Executive Summary Metrics */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.85rem' }}>
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Total Pesanan Paket
                      </span>
                      <FileText size={15} color={isDark ? '#38bdf8' : '#0284c7'} />
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: theme.textPrimary }}>
                      {totalOrdersCount}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Seluruh metode &amp; konfigurasi
                    </span>
                  </div>

                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: pendingCount > 0 ? '1px solid rgba(250, 204, 21, 0.45)' : `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#facc15' : '#d97706', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Perlu Tindakan / Pending
                      </span>
                      <Clock size={15} color={isDark ? '#facc15' : '#d97706'} />
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: isDark ? '#facc15' : '#d97706' }}>
                      {pendingCount}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Menunggu verifikasi / bayar
                    </span>
                  </div>

                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#34d399' : '#059669', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Paket Aktif (Lunas)
                      </span>
                      <CheckCircle2 size={15} color="#10b981" />
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: isDark ? '#34d399' : '#059669' }}>
                      {activeCount}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      {rejectedCount} pesanan ditolak/batal
                    </span>
                  </div>

                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    boxShadow: theme.cardShadow
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Pendapatan Terverifikasi
                      </span>
                      <DollarSign size={15} color={isDark ? '#38bdf8' : '#0284c7'} />
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 900, color: revenueRedacted ? theme.textMuted : theme.textPrimary }}>
                      {revenueRedacted ? 'Akses Omzet Dibatasi' : `Rp ${totalVerifiedRevenue.toLocaleString('id-ID')}`}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      {revenueRedacted ? 'Perlu izin finance:revenue:read' : 'Akumulasi transaksi berstatus aktif'}
                    </span>
                  </div>
                </div>

                {/* Search & Dual Filter Command Bar (Status + Sistem Pembayaran) */}
                <div style={{
                  padding: '1rem 1.25rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
                      <Search size={15} color={theme.textMuted} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                      <input
                        type="text"
                        value={ordersSearchQuery}
                        onChange={(e) => setOrdersSearchQuery(e.target.value)}
                        placeholder="Cari no. invoice, nama toko, pelanggan, pengirim, referensi Aulaa, atau kode kupon..."
                        style={{
                          width: '100%',
                          padding: '0.6rem 2.2rem 0.6rem 2.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: theme.cardAlt,
                          border: `1px solid ${theme.border}`,
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none'
                        }}
                      />
                      {ordersSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setOrdersSearchQuery('')}
                          style={{
                            position: 'absolute',
                            right: '0.6rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: theme.textMuted,
                            cursor: 'pointer',
                            padding: '0.2rem',
                            display: 'flex'
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => loadData()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.6rem 1rem',
                        borderRadius: '0.65rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <RefreshCw size={14} />
                      <span>Segarkan Data</span>
                    </button>
                  </div>

                  <OrderFilters Picker={DesktopCustomSelect} status={orderPage.status} channel={orderPage.kind}
                    facets={orderPage.facets} ready={orderPage.ready} onStatus={orderPage.setStatus} onChannel={orderPage.setKind}/>
                </div>

                {/* Orders Feed */}
                {!orderPage.ready ? null : filteredOrders.length === 0 ? (
                  <div style={{ padding: '3rem 1.5rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                    <CreditCard size={38} color="#10b981" style={{ margin: '0 auto 0.65rem' }} />
                    <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.96rem', fontWeight: 800 }}>Tidak Ada Pesanan yang Sesuai Filter</h4>
                    <p style={{ margin: '0.3rem 0 0', color: theme.textSecondary, fontSize: '0.8rem' }}>
                      Coba ubah filter status, sistem pembayaran, atau kata kunci pencarian di atas.
                    </p>
                  </div>
                ) : (
                  filteredOrders.map(({ raw: o, desc }) => (
                    <div
                      key={o.id}
                      onClick={() => setSelectedProofOrder(o)}
                      style={{
                        padding: '1.25rem 1.35rem',
                        borderRadius: '1.15rem',
                        backgroundColor: theme.surface,
                        border: desc.isPending ? '1.5px solid rgba(250, 204, 21, 0.5)' : `1px solid ${theme.border}`,
                        boxShadow: theme.cardShadow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.9rem',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s ease, transform 0.15s ease'
                      }}
                    >
                      {/* Top Header Row: Badges + Order Number + Status */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{
                            padding: '0.22rem 0.6rem',
                            borderRadius: '999px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            color: isDark ? '#34d399' : '#059669',
                            border: '1px solid rgba(16, 185, 129, 0.3)'
                          }}>
                            {desc.planLabel}
                          </span>
                          <span style={{
                            padding: '0.22rem 0.6rem',
                            borderRadius: '999px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: desc.configBadge.bg,
                            color: desc.configBadge.color,
                            border: `1px solid ${desc.configBadge.border}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            {desc.configType === 'gateway_aulaa' ? <Zap size={12} /> : desc.configType === 'manual_qris' ? <QrCode size={12} /> : desc.configType === 'coupon_free' ? <Tag size={12} /> : <CreditCard size={12} />}
                            <span>{desc.configBadge.label}</span>
                          </span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textSecondary, fontFamily: 'monospace' }}>
                            #{desc.orderNumber}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                            • {o.created_at ? new Date(o.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Baru saja'}
                          </span>
                        </div>

                        <span style={{
                          padding: '0.24rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          backgroundColor: desc.statusMeta.bg,
                          color: desc.statusMeta.color,
                          border: `1px solid ${desc.statusMeta.border}`
                        }}>
                          {desc.statusMeta.label}
                        </span>
                      </div>

                      {/* Middle Row: Store & Customer Info vs Nominal Breakdown */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: '240px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <Store size={16} color={isDark ? '#38bdf8' : '#0284c7'} />
                            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary }}>
                              {desc.storeName}
                            </h4>
                            {desc.storeSlug && (
                              <span style={{ fontSize: '0.74rem', color: theme.textMuted, fontWeight: 600 }}>
                                (/{desc.storeSlug})
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: theme.textSecondary, marginTop: '0.28rem', display: 'flex', flexWrap: 'wrap', gap: '0.45rem 0.85rem', alignItems: 'center' }}>
                            <span>Pelanggan: <strong style={{ color: theme.textPrimary }}>{desc.customerName}</strong></span>
                            {desc.customerPhone && <span>• WA: <strong style={{ color: theme.textPrimary }}>{desc.customerPhone}</strong></span>}
                            {desc.customerEmail && <span>• Email: {desc.customerEmail}</span>}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={{ fontSize: '1.18rem', fontWeight: 900, color: isDark ? '#34d399' : '#059669', display: 'block' }}>
                            {desc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                          </span>
                          <div style={{ fontSize: '0.72rem', color: theme.textMuted, marginTop: '0.15rem' }}>
                            <span>Harga Dasar: Rp {desc.originalAmount.toLocaleString('id-ID')}</span>
                            {desc.discountAmount > 0 && (
                              <span style={{ color: '#10b981', fontWeight: 700 }}> • Diskon: -Rp {desc.discountAmount.toLocaleString('id-ID')}</span>
                            )}
                            {desc.configType === 'manual_bank' && desc.uniqueCode > 0 && (
                              <span style={{ color: isDark ? '#fbbf24' : '#d97706', fontWeight: 700 }}> • Kode Unik: +{desc.uniqueCode}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Dynamic Payment System Configuration Specific Detail Box */}
                      <div style={{
                        padding: '0.8rem 1rem',
                        borderRadius: '0.8rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                        gap: '0.65rem 1.25rem',
                        fontSize: '0.76rem'
                      }}>
                        <div>
                          <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                            Saluran &amp; Konfigurasi Pembayaran
                          </span>
                          <strong style={{ color: theme.textPrimary }}>{desc.subChannelLabel}</strong>
                          <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                            {desc.configBadge.modeDesc}
                          </div>
                        </div>

                        {desc.configType === 'gateway_aulaa' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Referensi Transaksi Aulaa
                              </span>
                              <strong style={{ color: desc.isGatewayUninitialized ? '#f87171' : (isDark ? '#38bdf8' : '#0284c7'), fontFamily: desc.gatewayRef ? 'monospace' : 'inherit' }}>
                                {desc.gatewayRef || (desc.isGatewayUninitialized ? 'Sesi gagal diterbitkan (pelanggan belum ditagih)' : 'Menunggu inisiasi checkout')}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                Provider: {desc.gatewayProvider.toUpperCase()}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Tautan Checkout &amp; Webhook
                              </span>
                              <strong style={{ color: desc.gatewayLink ? '#10b981' : theme.textSecondary }}>
                                {desc.gatewayLink ? 'Link Pembayaran Tersedia' : 'Tidak ada link aktif'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                {desc.gatewayRawResponse ? 'Payload respons gateway tercatat' : 'Menunggu callback webhook'}
                              </div>
                            </div>
                          </>
                        )}

                        {desc.configType === 'manual_qris' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Pengirim / Akun E-Wallet &amp; Bank
                              </span>
                              <strong style={{ color: theme.textPrimary }}>
                                {desc.senderAccountName || desc.customerName || 'Belum diisi merchant'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                Kebijakan: Nominal Pas (Tanpa Kode Unik 3 Digit)
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Status Bukti Scan QRIS
                              </span>
                              <strong style={{ color: desc.proofUrl ? '#10b981' : (isDark ? '#facc15' : '#d97706') }}>
                                {desc.proofUrl ? 'Lampiran Bukti QRIS Tersedia' : 'Belum Unggah Bukti Bayar'}
                              </strong>
                              {desc.notes && (
                                <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                  Catatan: "{desc.notes}"
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {desc.configType === 'manual_bank' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Rekening Pengirim &amp; Kode Mutasi
                              </span>
                              <strong style={{ color: theme.textPrimary }}>
                                {desc.senderAccountName || desc.customerName || 'Belum diisi merchant'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: isDark ? '#fbbf24' : '#d97706', fontWeight: 700, marginTop: '0.1rem' }}>
                                {desc.uniqueCode > 0 ? `Kode Unik 3 Digit: +Rp ${desc.uniqueCode}` : 'Tanpa kode unik tambahan'}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Status Bukti Transfer Bank
                              </span>
                              <strong style={{ color: desc.proofUrl ? '#10b981' : (isDark ? '#facc15' : '#d97706') }}>
                                {desc.proofUrl ? 'Bukti Transfer Rekening Tersedia' : 'Belum Unggah Bukti Transfer'}
                              </strong>
                              {desc.notes && (
                                <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                  Catatan: "{desc.notes}"
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {desc.configType === 'coupon_free' && (
                          <>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Kode Kupon Promo Digunakan
                              </span>
                              <strong style={{ color: isDark ? '#34d399' : '#059669', fontFamily: 'monospace' }}>
                                {desc.couponCode || 'PROMO-FREE-100'}
                              </strong>
                              <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                                Potongan Penuh: Rp {desc.discountAmount.toLocaleString('id-ID')}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: theme.textMuted, display: 'block', fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                Verifikasi Pembayaran
                              </span>
                              <strong style={{ color: '#10b981' }}>
                                Bebas Bukti Transfer (Rp 0)
                              </strong>
                            </div>
                          </>
                        )}
                      </div>

                      {desc.rejectionReason && (
                        <div style={{
                          padding: '0.55rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.28)',
                          fontSize: '0.75rem',
                          color: '#f87171',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem'
                        }}>
                          <AlertTriangle size={14} />
                          <span><strong>Alasan Penolakan:</strong> {desc.rejectionReason}</span>
                        </div>
                      )}

                      {/* Always-Present Action Bar on Every Card (Proportional Desktop Buttons) */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.65rem',
                          paddingTop: '0.65rem',
                          borderTop: `1px solid ${theme.border}`
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedProofOrder(o)}
                            style={{
                              padding: '0.48rem 0.9rem',
                              borderRadius: '0.6rem',
                              backgroundColor: theme.cardAlt,
                              border: `1px solid ${theme.borderStrong}`,
                              color: isDark ? '#38bdf8' : '#0284c7',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem'
                            }}
                          >
                            <Eye size={14} />
                            <span>{desc.proofUrl ? 'Detail & Bukti Bayar' : 'Detail & Verifikasi'}</span>
                          </button>

                          {desc.configType === 'gateway_aulaa' && (
                            <button
                              type="button"
                              disabled={syncingOrderId === o.id}
                              onClick={() => handleSyncOrderWithAulaa(o.id)}
                              style={{
                                padding: '0.48rem 0.9rem',
                                borderRadius: '0.6rem',
                                backgroundColor: 'rgba(56, 189, 248, 0.12)',
                                border: '1px solid rgba(56, 189, 248, 0.35)',
                                color: isDark ? '#38bdf8' : '#0284c7',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: syncingOrderId === o.id ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem'
                              }}
                            >
                              <RefreshCw size={13} className={syncingOrderId === o.id ? 'animate-spin' : ''} />
                              <span>{syncingOrderId === o.id ? 'Sinkronisasi...' : 'Sinkronisasi Aulaa'}</span>
                            </button>
                          )}

                          {desc.gatewayLink && (
                            <a
                              href={desc.gatewayLink}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                padding: '0.48rem 0.85rem',
                                borderRadius: '0.6rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textSecondary,
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <ExternalLink size={13} />
                              <span>Link Checkout</span>
                            </a>
                          )}
                        </div>

                        {canManageFinance && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {desc.isPending && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => {
                                    setRejectingOrder(o);
                                    setRejectReasonInput(
                                      desc.rejectionReason ||
                                        (desc.isGatewayUninitialized
                                          ? 'Sesi pembayaran otomatis Gateway Aulaa gagal terbentuk sehingga pelanggan belum menerima instruksi pembayaran.'
                                          : '')
                                    );
                                  }}
                                  style={{
                                    padding: '0.48rem 0.95rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    color: '#f87171',
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <XCircle size={14} />
                                  <span>{desc.isGatewayUninitialized ? 'Batalkan Tagihan Gagal' : 'Tolak Pesanan'}</span>
                                </button>
                                {!desc.isGatewayUninitialized && !desc.isGatewayAwaitingCustomer && (
                                  <button
                                    type="button"
                                    disabled={actionLoading}
                                    onClick={() => handleUpdateOrderStatus(o.id, 'active')}
                                    style={{
                                      padding: '0.48rem 1.05rem',
                                      borderRadius: '0.6rem',
                                      backgroundColor: '#10b981',
                                      color: '#ffffff',
                                      border: 'none',
                                      fontSize: '0.76rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
                                    }}
                                  >
                                    <CheckCircle2 size={14} />
                                    <span>Terima &amp; Aktifkan Paket</span>
                                  </button>
                                )}
                              </>
                            )}

                            {desc.isActive && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleUpdateOrderStatus(o.id, 'pending_verification')}
                                  style={{
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                    border: '1px solid rgba(245, 158, 11, 0.35)',
                                    color: isDark ? '#fbbf24' : '#d97706',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <RotateCcw size={13} />
                                  <span>Kembalikan ke Pending</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => {
                                    setRejectingOrder(o);
                                    setRejectReasonInput(desc.rejectionReason || '');
                                  }}
                                  style={{
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                    border: '1px solid rgba(239, 68, 68, 0.35)',
                                    color: '#f87171',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <XCircle size={13} />
                                  <span>Cabut &amp; Tolak</span>
                                </button>
                              </>
                            )}

                            {desc.isRejected && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleUpdateOrderStatus(o.id, 'pending_verification')}
                                  style={{
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: theme.cardAlt,
                                    border: `1px solid ${theme.border}`,
                                    color: theme.textPrimary,
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <RotateCcw size={13} />
                                  <span>Kembalikan ke Pending</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading}
                                  onClick={() => handleUpdateOrderStatus(o.id, 'active')}
                                  style={{
                                    padding: '0.45rem 0.95rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: '#10b981',
                                    color: '#ffffff',
                                    border: 'none',
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <CheckCircle2 size={13} />
                                  <span>Terima &amp; Aktifkan Paket</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
                <FinancePager list={orderPage} device="desktop"/>
              </div>
            );
          })()}

          {/* Payment System Configuration Tab */}
          {financeSubTab === 'settings' && canManagePaymentSettings && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Header Info Banner */}
              <div style={{
                padding: '1.25rem 1.5rem',
                backgroundColor: theme.surface,
                borderRadius: '1rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem'
              }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <SlidersHorizontal size={20} color="#10b981" />
                    <span>Konfigurasi Sistem Pembayaran Platform</span>
                  </h3>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: theme.textSecondary, lineHeight: 1.5 }}>
                    Tentukan mode checkout aktif (Payment Gateway Aulaa, QRIS Merchant manual, atau Pemeliharaan) serta kelola sub-kanal pembayaran, nomor rekening, dan kredensial API secara terpusat.
                  </p>
                </div>
                <button
                  type="button"
                  className="finance-action"
                  onClick={handleSavePaymentSettings}
                  disabled={savingSettings}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 1.25rem',
                    backgroundColor: '#10b981',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '0.65rem',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: savingSettings ? 'not-allowed' : 'pointer',
                    opacity: savingSettings ? 0.7 : 1,
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {savingSettings ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                </button>
              </div>

              <PaymentModePicker
                value={googleSettings.payment_system_mode || 'gateway_aulaa'}
                gatewayEnabled={googleSettings.payment_gateway_aulaa_enabled}
                manualEnabled={googleSettings.payment_manual_enabled}
                onPatch={patch => setGoogleSettings(prev => ({ ...prev, ...patch }))}
                onError={msg => showToast(msg, 'error')}
              />
              {/* 2. Configuration Panels (Supports Single Mode, Combined Mode, or Maintenance Override) */}
              {(() => {
                const { isMaintenance, gwOn, manOn } = resolvePickerFamilyState(
                  googleSettings.payment_system_mode || 'gateway_aulaa',
                  googleSettings.payment_gateway_aulaa_enabled,
                  googleSettings.payment_manual_enabled,
                );

                // PANEL 3: MAINTENANCE MODE
                if (isMaintenance) {
                  return (
                    <div style={{
                      padding: '1.5rem',
                      backgroundColor: theme.surface,
                      borderRadius: '1rem',
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem'
                    }}>
                      {/* Active Status Banner */}
                      <div style={{
                        padding: '0.9rem 1.15rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem'
                      }}>
                        <ShieldAlert size={20} color="#ef4444" />
                        <div>
                          <strong style={{ fontSize: '0.88rem', color: '#ef4444', display: 'block' }}>
                            Pemeliharaan checkout
                          </strong>
                          <span style={{ fontSize: '0.74rem', color: theme.textSecondary }}>
                            Jika mode ini disimpan, checkout paket berbayar ditutup dan pengunjung melihat pengumuman berikut.
                          </span>
                        </div>
                      </div>

                      {/* 2-Column Content */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.25rem', alignItems: 'start' }}>
                        {/* Left: Input Form */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                          <div>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                              Judul Pengumuman Pemeliharaan:
                            </label>
                            <input
                              type="text"
                              value={googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, payment_maintenance_title: e.target.value }))}
                              placeholder="Contoh: Sistem Pembayaran Dalam Pemeliharaan"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem'
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                              Isi Pesan Peringatan Pemeliharaan:
                            </label>
                            <textarea
                              rows={4}
                              value={googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, payment_maintenance_message: e.target.value }))}
                              placeholder="Tuliskan alasan atau instruksi alternatif bagi pengunjung..."
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.8rem',
                                lineHeight: 1.45,
                                resize: 'vertical'
                              }}
                            />
                          </div>
                        </div>

                        {/* Right: Live Preview Card */}
                        <div>
                          <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.5rem' }}>
                            Pratinjau Tampilan Checkout Pengunjung:
                          </label>
                          <div style={{
                            padding: '1.5rem',
                            borderRadius: '0.85rem',
                            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.05)' : '#fff7ed',
                            border: '1px dashed rgba(239, 68, 68, 0.4)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            textAlign: 'center',
                            gap: '0.75rem'
                          }}>
                            <div style={{
                              width: '48px',
                              height: '48px',
                              borderRadius: '50%',
                              backgroundColor: 'rgba(239, 68, 68, 0.15)',
                              color: '#ef4444',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              <ShieldAlert size={24} />
                            </div>
                            <div>
                              <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                                {googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                              </h4>
                              <p style={{ margin: 0, fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                                {googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                              </p>
                            </div>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.12)', padding: '0.2rem 0.55rem', borderRadius: '0.35rem' }}>
                              Checkout Dinonaktifkan Sementara
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // PANEL 1: AULAA PAYMENT GATEWAY
                const gatewayPanel = gwOn ? (
                    <div style={{
                      padding: '1.5rem',
                      backgroundColor: theme.surface,
                      borderRadius: '1rem',
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem'
                    }}>
                      {/* Active Status Banner */}
                      <div style={{
                        padding: '0.9rem 1.15rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Zap size={20} color="#10b981" />
                          <div>
                            <strong style={{ fontSize: '0.88rem', color: theme.textPrimary, display: 'block' }}>
                              Konfigurasi Gateway Aulaa.co
                            </strong>
                            <span style={{ fontSize: '0.74rem', color: theme.textSecondary }}>
                              Transaksi pendaftaran dan upgrade merchant dialihkan ke sesi checkout aman Aulaa secara instan dan otomatis.
                            </span>
                          </div>
                        </div>
                        <a 
                          href="https://aulaa.co/docs" 
                          target="_blank" 
                          rel="noreferrer" 
                          style={{ 
                            fontSize: '0.74rem', 
                            color: '#10b981', 
                            textDecoration: 'none', 
                            fontWeight: 700,
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.45rem',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            backgroundColor: 'rgba(16, 185, 129, 0.05)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          <ExternalLink size={12} /> Dokumentasi API
                        </a>
                      </div>

                      {/* 2-Column Content */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.2fr', gap: '1.25rem', alignItems: 'start' }}>
                        {/* Sub-channel Toggles */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                          <div>
                            <label style={{ fontSize: '0.82rem', fontWeight: 800, color: theme.textPrimary, display: 'block' }}>
                              Sub-Kanal Pembayaran yang Ditampilkan di Checkout:
                            </label>
                            <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                              Centang metode pembayaran yang ingin Anda aktifkan untuk dilihat oleh calon pengguna.
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                            {[
                              { key: 'payment_aulaa_channel_qris', label: 'QRIS Instan', desc: 'GoPay, OVO, ShopeePay, BCA', icon: QrCode, color: '#10b981' },
                              { key: 'payment_aulaa_channel_va', label: 'Virtual Account', desc: 'BCA, Mandiri, BRI, BNI', icon: CreditCard, color: '#38bdf8' },
                              { key: 'payment_aulaa_channel_ewallet', label: 'Dompet Digital', desc: 'DANA, LinkAja, AstraPay', icon: Zap, color: '#f59e0b' },
                              { key: 'payment_aulaa_channel_cc', label: 'Kartu Kredit / Debit', desc: 'Visa, Mastercard, JCB', icon: CreditCard, color: '#c084fc' },
                            ].map(ch => {
                              const isEnabled = googleSettings[ch.key] !== '0';
                              const ChIcon = ch.icon;
                              return (
                                <div
                                  key={ch.key}
                                  onClick={() => setGoogleSettings(prev => ({ ...prev, [ch.key]: isEnabled ? '0' : '1' }))}
                                  style={{
                                    padding: '0.75rem 0.95rem',
                                    borderRadius: '0.65rem',
                                    backgroundColor: isEnabled ? 'rgba(16, 185, 129, 0.08)' : theme.cardAlt,
                                    border: `1px solid ${isEnabled ? '#10b981' : theme.border}`,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                    <ChIcon size={18} color={ch.color} />
                                    <div>
                                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: theme.textPrimary }}>{ch.label}</div>
                                      <div style={{ fontSize: '0.7rem', color: theme.textSecondary }}>{ch.desc}</div>
                                    </div>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={isEnabled}
                                    onChange={() => {}}
                                    style={{ accentColor: '#10b981', cursor: 'pointer', width: '17px', height: '17px' }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* API Credentials & Webhook Listener */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                          {gwOn && !String(googleSettings.aulaa_api_key || '').trim() && (
                            <div
                              role="alert"
                              style={{
                                padding: '0.8rem 1rem',
                                borderRadius: '0.7rem',
                                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                                border: '1px solid rgba(245, 158, 11, 0.45)',
                                color: isDark ? '#fde68a' : '#92400e',
                                fontSize: '0.76rem',
                                lineHeight: 1.48,
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '0.55rem'
                              }}
                            >
                              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                              <div>
                                <strong style={{ display: 'block', marginBottom: '0.15rem' }}>
                                  Konfigurasi Aulaa Belum Lengkap (API Key Kosong)
                                </strong>
                                Saluran pembayaran otomatis Aulaa sedang diaktifkan, namun <strong>Aulaa API Key</strong> belum tersimpan. Pelanggan tidak dapat menerbitkan tautan pembayaran E-Wallet, Virtual Account, atau QRIS otomatis sebelum API Key diisi, disimpan, dan lulus <strong>Uji Koneksi</strong>.
                              </div>
                            </div>
                          )}
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary }}>
                                Aulaa API Key:
                              </label>
                              <button className="finance-utility"
                                type="button"
                                onClick={() => setShowAulaaSecrets(!showAulaaSecrets)}
                                style={{ background: 'none', border: 'none', color: '#10b981', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                              >
                                {showAulaaSecrets ? <EyeOff size={13} /> : <Eye size={13} />}
                                <span>{showAulaaSecrets ? 'Sembunyikan' : 'Tampilkan'}</span>
                              </button>
                            </div>
                            <input
                              type={showAulaaSecrets ? 'text' : 'password'}
                              value={googleSettings.aulaa_api_key || ''}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_api_key: e.target.value }))}
                              placeholder="Contoh: pgw_id_xxxxxxxxxxxxxxxx"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'monospace'
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                              Aulaa Webhook Secret (HMAC-SHA256):
                            </label>
                            <input
                              type={showAulaaSecrets ? 'text' : 'password'}
                              value={googleSettings.aulaa_webhook_secret || ''}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_webhook_secret: e.target.value }))}
                              placeholder="Contoh: whsec_xxxxxxxxxxxxxxxxxxxxxxxx"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'monospace'
                              }}
                            />
                          </div>

                          <div>
                            <input
                              type="text"
                              value={googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'}
                              onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_base_url: e.target.value }))}
                              placeholder="https://api.aulaa.co/v1"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: theme.cardAlt,
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'monospace'
                              }}
                            />
                          </div>

                          {/* Test Connection Button & Live Indicator */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <button
                                type="button"
                                disabled={isTestingAulaa || !googleSettings.aulaa_api_key}
                                onClick={handleTestAulaaConnection}
                                style={{
                                  padding: '0.55rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: isTestingAulaa ? theme.cardAlt : 'rgba(16, 185, 129, 0.15)',
                                  color: '#10b981',
                                  border: '1px solid rgba(16, 185, 129, 0.35)',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: (isTestingAulaa || !googleSettings.aulaa_api_key) ? 'not-allowed' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                {isTestingAulaa ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                                <span>{isTestingAulaa ? 'Menguji Koneksi...' : 'Uji Koneksi & Cek Metode Aktif'}</span>
                              </button>
                            </div>

                            {/* Live Result Feedback */}
                            {aulaaTestResult && (
                              <div style={{
                                padding: '0.75rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: aulaaTestResult.success ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                border: `1px solid ${aulaaTestResult.success ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.4rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 700, color: aulaaTestResult.success ? '#10b981' : '#ef4444' }}>
                                  {aulaaTestResult.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                                  <span>{aulaaTestResult.message}</span>
                                </div>
                                {aulaaTestResult.methods && aulaaTestResult.methods.length > 0 && (
                                  <div>
                                    <span style={{ fontSize: '0.7rem', color: theme.textSecondary, display: 'block', marginBottom: '0.35rem' }}>
                                      Metode Pembayaran Terdeteksi pada Project Aulaa:
                                    </span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                      {aulaaTestResult.methods.map((m: any, idx: number) => (
                                        <span
                                          key={idx}
                                          style={{
                                            fontSize: '0.68rem',
                                            fontWeight: 600,
                                            padding: '0.2rem 0.5rem',
                                            borderRadius: '9999px',
                                            backgroundColor: theme.surface,
                                            border: `1px solid ${theme.border}`,
                                            color: theme.textPrimary
                                          }}
                                        >
                                          {m.name || m.code} ({m.type})
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Webhook Endpoint Banner */}
                          <div style={{
                            padding: '0.85rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem'
                          }}>
                            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#10b981' }}>
                              Webhook Listener URL Platform Catavor:
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <code style={{
                                flex: 1,
                                fontSize: '0.74rem',
                                padding: '0.35rem 0.55rem',
                                backgroundColor: theme.surface,
                                borderRadius: '0.35rem',
                                border: `1px solid ${theme.border}`,
                                color: theme.textPrimary,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                {typeof window !== 'undefined' ? `${window.location.origin}/api/payments/webhook/aulaa` : '/api/payments/webhook/aulaa'}
                              </code>
                              <button className="finance-utility"
                                type="button"
                                onClick={() => {
                                  if (typeof window !== 'undefined') {
                                    navigator.clipboard.writeText(`${window.location.origin}/api/payments/webhook/aulaa`);
                                    setCopiedWebhookUrl(true);
                                    setTimeout(() => setCopiedWebhookUrl(false), 2500);
                                    showToast('URL webhook berhasil disalin!', 'success');
                                  }
                                }}
                                style={{
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: copiedWebhookUrl ? '#10b981' : theme.surface,
                                  color: copiedWebhookUrl ? '#ffffff' : theme.textPrimary,
                                  border: `1px solid ${theme.border}`,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.3rem'
                                }}
                              >
                                {copiedWebhookUrl ? <CheckCheck size={13} /> : <Copy size={13} />}
                                <span>{copiedWebhookUrl ? 'Tersalin' : 'Salin'}</span>
                              </button>
                            </div>
                            <span style={{ fontSize: '0.68rem', color: theme.textSecondary }}>
                              Salin URL ini ke Pengaturan Webhook di dashboard pengembang Aulaa.co Anda.
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                ) : null;

                // PANEL 2: MANUAL PAYMENTS (QRIS, BANK TRANSFER, E-WALLET)
                const isQrisStaged = (googleSettings.payment_qris_manual_image || '').trim() !== savedQrisImageRef.current;
                const qrisImageControl = (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span>Gambar / Kode QRIS Merchant:</span>
                          {isQrisStaged ? (
                            <span style={{
                              fontSize: '0.67rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.5rem',
                              borderRadius: '0.35rem',
                              backgroundColor: 'rgba(245, 158, 11, 0.15)',
                              color: '#d97706',
                              border: '1px solid rgba(245, 158, 11, 0.3)'
                            }}>
                              Draf Belum Disimpan
                            </span>
                          ) : googleSettings.payment_qris_manual_image ? (
                            <span style={{
                              fontSize: '0.67rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.5rem',
                              borderRadius: '0.35rem',
                              backgroundColor: 'rgba(16, 185, 129, 0.12)',
                              color: '#10b981',
                              border: '1px solid rgba(16, 185, 129, 0.25)'
                            }}>
                              Tersimpan Aktif
                            </span>
                          ) : null}
                        </label>
                        {isQrisStaged && (
                          <button
                            type="button"
                            onClick={() => setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: savedQrisImageRef.current }))}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: theme.textSecondary,
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              padding: '0.15rem 0.4rem',
                              textDecoration: 'underline'
                            }}
                            title="Kembalikan ke gambar QRIS yang terakhir disimpan"
                          >
                            Batal / Kembalikan ke Awal
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                        <div style={{ width: '84px', height: '84px', borderRadius: '0.65rem', overflow: 'hidden', flexShrink: 0 }}>
                          <SafeImage
                            src={googleSettings.payment_qris_manual_image}
                            alt="QRIS Merchant"
                            emptyLabel="Belum Ada QRIS"
                            emptySubLabel="Unggah berkas QRIS"
                            errorLabel="QRIS Rusak"
                            errorSubLabel="Tidak terbaca"
                            compact={true}
                            objectFit="contain"
                            isDark={isDark}
                            title={googleSettings.payment_qris_manual_image ? 'Pratinjau Gambar QRIS' : 'QRIS belum diunggah'}
                          />
                        </div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <input
                            type="text"
                            value={visibleImageUrlValue(googleSettings.payment_qris_manual_image)}
                            onChange={(e) => {
                              revokePendingBlobUrl(pendingQRISImage?.previewUrl);
                              setPendingQRISImage(null);
                              setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: e.target.value }));
                            }}
                            placeholder="Unggah berkas QRIS atau tempel URL gambar..."
                            style={{
                              width: '100%',
                              padding: '0.5rem 0.75rem',
                              borderRadius: '0.45rem',
                              backgroundColor: theme.cardAlt,
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.78rem'
                            }}
                          />
                          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <label style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.45rem 0.85rem',
                              borderRadius: '0.45rem',
                              backgroundColor: theme.surface,
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: isUploadingQRISImage ? 'not-allowed' : 'pointer',
                              width: 'fit-content'
                            }}>
                              <Upload size={14} color="#0284c7" />
                              <span>{isUploadingQRISImage ? 'Mengunggah...' : 'Unggah File QRIS'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isUploadingQRISImage}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadQRISImage(f);
                                  e.target.value = '';
                                }}
                                style={{ display: 'none' }}
                              />
                            </label>
                            {googleSettings.payment_qris_manual_image && (
                              <button
                                type="button"
                                onClick={() => {
                                  revokePendingBlobUrl(pendingQRISImage?.previewUrl);
                                  setPendingQRISImage(null);
                                  setGoogleSettings(prev => ({ ...prev, payment_qris_manual_image: '' }));
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.45rem 0.85rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'transparent',
                                  border: `1px solid ${theme.border}`,
                                  color: '#ef4444',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Hapus</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                  const manualPanel = manOn ? (
                    <ManualPaymentSettingsPanel
                      device="desktop"
                      isDark={isDark}
                      settings={googleSettings}
                      onChange={(patch) => setGoogleSettings(prev => ({ ...prev, ...patch }))}
                      onWarnLastDisabled={(msg) => showToast(msg, 'error')}
                      qrisImageControl={qrisImageControl}
                    />
                  ) : null;

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {gatewayPanel}
                      {manualPanel}
                    </div>
                  );
              })()}
            </div>
          )}

          {/* VIEW 3: MANAJEMEN KUPON & DISKON PLATFORM */}
          {financeSubTab === 'coupons' && canManageCoupons && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Top Banner Card */}
              <div style={{
                padding: '1.25rem 1.5rem',
                backgroundColor: theme.surface,
                borderRadius: '1rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(2, 132, 199, 0.12)',
                    color: '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Tag size={22} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary }}>
                      Kupon langganan
                    </h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                      Kelola potongan harga, kuota pemakaian, dan masa berlaku kupon langganan.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <button
                    type="button"
                    onClick={fetchCoupons}
                    disabled={loadingCoupons}
                    style={{
                      padding: '0.6rem 0.95rem',
                      borderRadius: '0.65rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                    title="Segarkan Data Kupon"
                  >
                    <RefreshCw size={14} className={loadingCoupons ? 'animate-spin' : ''} />
                    <span>Segarkan</span>
                  </button>

                  <button
                    type="button"
                    className="finance-action"
                    onClick={handleOpenCreateCouponModal}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.65rem 1.25rem',
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    <Plus size={16} />
                    <span>Tambah Kupon Baru</span>
                  </button>
                </div>
              </div>

              {/* Metric Summary Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.85rem' }}>
                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Layers size={14} color="#0284c7" />
                    <span>Total Kupon</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: theme.textPrimary, marginTop: '0.4rem' }}>
                    {couponPage.summary.total ?? 0}
                  </div>
                </div>

                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <CheckCircle2 size={14} color="#10b981" />
                    <span>Kupon Aktif</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#10b981', marginTop: '0.4rem' }}>
                    {couponPage.summary.active ?? 0}
                  </div>
                </div>

                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Sparkles size={14} color="#f59e0b" />
                    <span>Kupon Gratis 100%</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#f59e0b', marginTop: '0.4rem' }}>
                    {couponPage.summary.free ?? 0}
                  </div>
                </div>

                <div style={{ padding: '1rem 1.15rem', backgroundColor: theme.surface, borderRadius: '0.85rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                  <div style={{ fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <DollarSign size={14} color="#8b5cf6" />
                    <span>Kupon Potongan Rp</span>
                  </div>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#8b5cf6', marginTop: '0.4rem' }}>
                    {couponPage.summary.discount ?? 0}
                  </div>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div style={{
                padding: '0.85rem 1rem',
                backgroundColor: theme.surface,
                borderRadius: '0.85rem',
                border: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: '240px' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.85rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    borderRadius: '0.55rem',
                    flex: 1
                  }}>
                    <Search size={15} color={theme.textSecondary} />
                    <input
                      type="text"
                      aria-label="Cari kupon"
                      placeholder="Cari kode kupon atau deskripsi..."
                      value={couponSearchQuery}
                      onChange={(e) => setCouponSearchQuery(e.target.value)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        width: '100%'
                      }}
                    />
                    {couponSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCouponSearchQuery('')}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.textSecondary }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <CouponFilters Picker={DesktopCustomSelect} facets={couponPage.facets} ready={couponPage.ready} status={couponPage.status} kind={couponPage.kind}
                    onStatus={couponPage.setStatus} onKind={couponPage.setKind}/>
              </div>

              {/* Table of Coupons */}
              <div style={{
                backgroundColor: theme.surface,
                borderRadius: '1rem',
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                overflow: 'hidden'
              }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${theme.border}`, backgroundColor: theme.cardAlt }}>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Kode Kupon</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Deskripsi / Label</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tipe &amp; Diskon</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Kuota Pemakaian</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Masa Berlaku</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
                        <th style={{ padding: '0.85rem 1.15rem', fontSize: '0.76rem', fontWeight: 800, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const filtered = coupons;
                        if (couponPage.error) return null;
                        if (loadingCoupons) {
                          return (
                            <tr>
                              <td colSpan={7} style={{ padding: '3rem', textAlign: 'center', color: theme.textSecondary }}>
                                <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                                <div style={{ fontSize: '0.82rem' }}>Memuat daftar kupon platform...</div>
                              </td>
                            </tr>
                          );
                        }

                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={7} style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
                                <Tag size={36} color={theme.textSecondary} style={{ margin: '0 auto 0.75rem', opacity: 0.5 }} />
                                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>Tidak Ada Kupon Ditemukan</div>
                                <div style={{ fontSize: '0.78rem', color: theme.textSecondary, marginTop: '0.25rem' }}>
                                  {couponSearchQuery ? 'Coba ubah kata kunci pencarian atau filter yang dipilih.' : 'Belum ada kupon yang dibuat. Klik tombol di atas untuk membuat kupon baru.'}
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return filtered.map((cItem) => {
                          const isExpired = cItem.expires_at ? new Date(cItem.expires_at).getTime() < Date.now() : false;
                          const isFull = cItem.usage_limit > 0 && cItem.used_count >= cItem.usage_limit;

                          return (
                            <tr key={cItem.code} style={{ borderBottom: `1px solid ${theme.border}`, transition: 'background-color 0.15s ease' }}>
                              {/* Kode Kupon */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                                  <code style={{
                                    fontSize: '0.82rem',
                                    fontWeight: 800,
                                    padding: '0.25rem 0.55rem',
                                    borderRadius: '0.4rem',
                                    backgroundColor: 'rgba(2, 132, 199, 0.1)',
                                    color: '#0284c7',
                                    border: '1px solid rgba(2, 132, 199, 0.25)',
                                    fontFamily: 'monospace',
                                    letterSpacing: '0.04em'
                                  }}>
                                    {cItem.code}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(cItem.code);
                                      showToast(`Kode "${cItem.code}" disalin!`, 'success');
                                    }}
                                    style={{ background: 'none', border: 'none', color: theme.textSecondary, cursor: 'pointer', padding: '0.2rem' }}
                                    title="Salin Kode Kupon"
                                  >
                                    <Copy size={13} />
                                  </button>
                                </div>
                              </td>

                              {/* Label */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: theme.textPrimary }}>
                                  {cItem.label || '-'}
                                </div>
                                <div style={{ marginTop: '0.35rem' }}>
                                  <CouponPlanBadges
                                    applicablePlans={cItem.applicable_plans}
                                    plans={couponPlanOptions}
                                    isDark={isDark}
                                  />
                                </div>
                              </td>

                              {/* Tipe & Diskon */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                {cItem.type === 'free' ? (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '999px',
                                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                    color: '#10b981',
                                    border: '1px solid rgba(16, 185, 129, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    <Sparkles size={11} /> GRATIS 100%
                                  </span>
                                ) : (
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '999px',
                                    backgroundColor: 'rgba(2, 132, 199, 0.12)',
                                    color: '#0284c7',
                                    border: '1px solid rgba(2, 132, 199, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}>
                                    Potongan Rp {Number(cItem.discount || 0).toLocaleString('id-ID')}
                                  </span>
                                )}
                              </td>

                              {/* Kuota */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ fontSize: '0.78rem', color: isFull ? '#ef4444' : theme.textPrimary, fontWeight: 700 }}>
                                  {cItem.usage_limit > 0 ? (
                                    <span>{cItem.used_count || 0} / {cItem.usage_limit} kali</span>
                                  ) : (
                                    <span>{cItem.used_count || 0} kali (Tanpa Batas)</span>
                                  )}
                                </div>
                                {isFull && (
                                  <span style={{ fontSize: '0.66rem', color: '#ef4444', display: 'block', marginTop: '0.15rem' }}>
                                    Kuota habis
                                  </span>
                                )}
                              </td>

                              {/* Masa Berlaku */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <div style={{ fontSize: '0.78rem', color: isExpired ? '#ef4444' : theme.textSecondary }}>
                                  {cItem.expires_at ? (
                                    <>
                                      <span>{new Date(cItem.expires_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                      {isExpired && <span style={{ color: '#ef4444', fontWeight: 700, marginLeft: '0.35rem' }}>(Kedaluwarsa)</span>}
                                    </>
                                  ) : (
                                    <span>Berlaku Selamanya</span>
                                  )}
                                </div>
                              </td>

                              {/* Status Aktif Switch */}
                              <td style={{ padding: '0.95rem 1.15rem' }}>
                                <button
                                  type="button"
                                  onClick={() => handleToggleCoupon(cItem.code)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '999px',
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    border: `1px solid ${cItem.is_active !== false ? 'rgba(16, 185, 129, 0.3)' : 'rgba(148, 163, 184, 0.3)'}`,
                                    backgroundColor: cItem.is_active !== false ? 'rgba(16, 185, 129, 0.12)' : theme.cardAlt,
                                    color: cItem.is_active !== false ? '#10b981' : theme.textSecondary,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                  title="Klik untuk mengubah status aktif"
                                >
                                  {cItem.is_active !== false ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                                  <span>{cItem.is_active !== false ? 'Aktif' : 'Nonaktif'}</span>
                                </button>
                              </td>

                              {/* Aksi */}
                              <td style={{ padding: '0.95rem 1.15rem', textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditCouponModal(cItem)}
                                    style={{
                                      padding: '0.35rem 0.65rem',
                                      borderRadius: '0.45rem',
                                      backgroundColor: theme.surface,
                                      border: `1px solid ${theme.border}`,
                                      color: theme.textPrimary,
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}
                                  >
                                    <Sliders size={13} color="#0284c7" />
                                    <span>Edit</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmPortalAction({
                                        title: 'Hapus Kupon Promosi?',
                                        message: `Yakin ingin menghapus kupon "${cItem.code}" secara permanen?`,
                                        confirmLabel: 'Ya, Hapus Kupon',
                                        tone: 'danger',
                                        onConfirm: () => handleDeleteCoupon(cItem.code)
                                      });
                                    }}
                                    disabled={deletingCouponCode === cItem.code}
                                    style={{
                                      padding: '0.35rem 0.65rem',
                                      borderRadius: '0.45rem',
                                      backgroundColor: 'transparent',
                                      border: '1px solid rgba(239, 68, 68, 0.25)',
                                      color: '#ef4444',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}
                                  >
                                    {deletingCouponCode === cItem.code ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
              <FinancePager list={couponPage} device="desktop"/>
            </div>
          )}

          {financeSubTab === 'plans' && canManagePlans && (
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSubscriptionPlansConsole
              device="desktop"
              token={token}
              isDark={isDark}
              theme={theme as any}
              onToast={(msg, type) => showToast(msg, type || 'success')}
            />
</React.Suspense>
          )}
        </div>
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
<AutomationConsole token={token} canManage={hasPermission(currentUser, 'system:automation:manage') || isSuperAdmin(currentUser)}
            device="desktop" theme={theme} isDark={isDark} revision={automationRevision} Catalog={AutomationCatalog}/>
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
              onTokenUpdate={(nextTok) => {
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
              onTokenUpdate={(nextTok) => {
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
        <div style={{ maxWidth: '1440px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Integrated Filter Toolbar */}
          <div style={{
            padding: '1rem 1.25rem',
            borderRadius: '1rem',
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            boxShadow: theme.cardShadow,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem'
          }}>
            {/* Search Input */}
            <div style={{ position: 'relative', minWidth: '320px', flex: 1 }}>
              <Search size={16} color={theme.textMuted} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                value={auditSearchInput}
                onChange={(e) => setAuditSearchInput(e.target.value)}
                placeholder="Cari aksi (cth: auth.login), deskripsi, email aktor, atau entitas..."
                style={{
                  width: '100%',
                  padding: '0.6rem 2.25rem 0.6rem 2.45rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.82rem',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
              {auditSearchInput && (
                <button
                  type="button"
                  onClick={() => setAuditSearchInput('')}
                  style={{
                    position: 'absolute',
                    right: '0.65rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: theme.textMuted,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Select Filter Dropdowns & Compliance Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              {/* Category Select (Standardized DesktopCustomSelect) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textMuted }}>Kategori:</span>
                <DesktopCustomSelect
                  value={auditCategoryFilter}
                  onChange={(val) => {
                    setAuditCategoryFilter(val);
                    setAuditPage(1);
                  }}
                  highlight={auditCategoryFilter !== 'all'}
                  options={PLATFORM_AUDIT_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))}
                  placeholder="Semua Kategori"
                  style={{ width: 'auto', minWidth: '165px' }}
                  triggerStyle={{
                    height: '36px',
                    padding: '0 0.7rem',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: '0.65rem'
                  }}
                  dropdownStyle={{ minWidth: '205px' }}
                />
              </div>

              {/* Role Select (Standardized DesktopCustomSelect) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textMuted }}>Aktor:</span>
                <DesktopCustomSelect
                  value={auditRoleFilter}
                  onChange={(val) => {
                    setAuditRoleFilter(val);
                    setAuditPage(1);
                  }}
                  highlight={auditRoleFilter !== 'all'}
                  options={PLATFORM_AUDIT_ROLES.map((r) => ({ value: r.value, label: r.label }))}
                  placeholder="Semua Aktor"
                  style={{ width: 'auto', minWidth: '145px' }}
                  triggerStyle={{
                    height: '36px',
                    padding: '0 0.7rem',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: '0.65rem'
                  }}
                  dropdownStyle={{ minWidth: '175px' }}
                />
              </div>

              {/* Verify Hash Chain Button */}
              <button
                type="button"
                disabled={isVerifyingAudit}
                onClick={async () => {
                  if (!token) return;
                  setIsVerifyingAudit(true);
                  try {
                    const report = await verifyAuditChainApi(token);
                    setAuditVerifyReport(report);
                    showToast(
                      report.intact
                        ? `Rantai hash utuh (${report.chained_count} rekaman terverifikasi)`
                        : `Peringatan integritas rantai: ${report.reason}`,
                      report.intact ? 'success' : 'error'
                    );
                  } catch (err: any) {
                    showToast(err?.message || 'Gagal memverifikasi rantai audit', 'error');
                  } finally {
                    setIsVerifyingAudit(false);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  height: '36px',
                  padding: '0 0.8rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${auditVerifyReport ? (auditVerifyReport.intact ? '#10b981' : '#ef4444') : theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: isVerifyingAudit ? 'not-allowed' : 'pointer',
                  opacity: isVerifyingAudit ? 0.65 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                <ShieldCheck size={14} color={auditVerifyReport?.intact === false ? '#ef4444' : '#10b981'} />
                <span>{isVerifyingAudit ? 'Memverifikasi...' : 'Verifikasi Rantai'}</span>
              </button>

              {/* Export CSV Button */}
              <button
                type="button"
                disabled={isExportingAudit}
                onClick={async () => {
                  if (!token) return;
                  setIsExportingAudit(true);
                  try {
                    const filename = await exportAuditLogsFile({
                      endpoint: '/api/admin/audit-logs/export',
                      token,
                      format: 'csv',
                      category: auditCategoryFilter,
                      role: auditRoleFilter,
                      q: debouncedAuditSearch,
                    });
                    showToast(`Berhasil mengekspor ${filename}`, 'success');
                  } catch (err: any) {
                    showToast(err?.message || 'Gagal mengekspor CSV audit', 'error');
                  } finally {
                    setIsExportingAudit(false);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  height: '36px',
                  padding: '0 0.8rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: isExportingAudit ? 'not-allowed' : 'pointer',
                  opacity: isExportingAudit ? 0.65 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                <Download size={14} color="#3b82f6" />
                <span>{isExportingAudit ? 'Mengekspor...' : 'Ekspor CSV'}</span>
              </button>
            </div>
          </div>

          {/* Cryptographic Chain Verification Banner */}
          {auditVerifyReport && (
            <div style={{
              padding: '0.75rem 1.1rem',
              borderRadius: '0.85rem',
              border: `1px solid ${auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.4)'}`,
              backgroundColor: auditVerifyReport.intact
                ? (isDark ? 'rgba(16, 185, 129, 0.1)' : '#ecfdf5')
                : (isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                {auditVerifyReport.intact
                  ? <CheckCircle2 size={16} color="#10b981" />
                  : <AlertTriangle size={16} color="#ef4444" />}
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: auditVerifyReport.intact ? '#10b981' : '#ef4444' }}>
                  {auditVerifyReport.intact ? 'Integritas Rantai Audit Terverifikasi' : 'Anomali Integritas Rantai Terdeteksi'}
                </span>
                <span style={{ fontSize: '0.76rem', color: theme.textSecondary }}>
                  Terverifikasi {auditVerifyReport.chained_count} entri berantai (seq #{auditVerifyReport.last_chain_seq}, legacy {auditVerifyReport.unchained_legacy_count})
                </span>
                {auditVerifyReport.head_hash && (
                  <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: theme.textMuted }}>
                    Head: {auditVerifyReport.head_hash.slice(0, 16)}...
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAuditVerifyReport(null)}
                style={{ background: 'none', border: 'none', color: theme.textMuted, cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.2rem' }}
                aria-label="Tutup status verifikasi"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Enterprise Comprehensive Data Table */}
          <div style={{
            borderRadius: '1rem',
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            boxShadow: theme.cardShadow,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                    borderBottom: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em'
                  }}>
                    <th style={{ padding: '0.85rem 0.75rem', width: '110px' }}>Waktu &amp; Tanggal</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '168px' }}>Kode Aksi</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '112px' }}>Kategori</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '168px' }}>Aktor Pelaksana</th>
                    <th style={{ padding: '0.85rem 0.65rem' }}>Deskripsi &amp; Target</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '100px' }}>Alamat IP</th>
                    <th style={{ padding: '0.85rem 0.75rem', width: '92px', textAlign: 'center' }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingAudit && auditLogs.length === 0 ? (
                    [1, 2, 3, 4, 5].map((n) => (
                      <tr key={n} style={{ borderBottom: `1px solid ${theme.border}`, opacity: 0.5 }}>
                        <td colSpan={7} style={{ padding: '1rem 1.15rem' }}>
                          <div style={{ height: '16px', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)', borderRadius: '4px' }} />
                        </td>
                      </tr>
                    ))
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
                        <History size={42} color="#94a3b8" style={{ margin: '0 auto 0.75rem' }} />
                        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                          Tidak ada rekaman audit ditemukan
                        </div>
                        <div style={{ fontSize: '0.78rem', color: theme.textSecondary, marginTop: '0.35rem' }}>
                          Ubah kata kunci pencarian atau sesuaikan filter kategori untuk melihat rekaman lainnya.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => {
                      const cat = (log.category || '').toLowerCase();
                      let catColor = '#64748b';
                      let catBg = isDark ? 'rgba(100, 116, 139, 0.15)' : '#f1f5f9';
                      let catIcon = Activity;
                      let catLabel = 'Aktivitas';

                      if (cat === 'security') {
                        catColor = '#f59e0b';
                        catBg = isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7';
                        catIcon = Shield;
                        catLabel = 'Keamanan';
                      } else if (cat === 'catalog') {
                        catColor = '#10b981';
                        catBg = isDark ? 'rgba(16, 185, 129, 0.18)' : '#d1fae5';
                        catIcon = ShoppingBag;
                        catLabel = 'Katalog';
                      } else if (cat === 'store') {
                        catColor = '#3b82f6';
                        catBg = isDark ? 'rgba(59, 130, 246, 0.18)' : '#dbeafe';
                        catIcon = Store;
                        catLabel = 'Toko';
                      } else if (cat === 'billing') {
                        catColor = '#8b5cf6';
                        catBg = isDark ? 'rgba(139, 92, 246, 0.18)' : '#ede9fe';
                        catIcon = CreditCard;
                        catLabel = 'Finansial';
                      } else if (cat === 'moderation') {
                        catColor = '#ef4444';
                        catBg = isDark ? 'rgba(239, 68, 68, 0.18)' : '#fee2e2';
                        catIcon = AlertTriangle;
                        catLabel = 'Moderasi';
                      } else if (cat === 'superadmin') {
                        catColor = '#dc2626';
                        catBg = isDark ? 'rgba(220, 38, 38, 0.18)' : '#fee2e2';
                        catIcon = ShieldAlert;
                        catLabel = 'Superadmin';
                      } else if (cat === 'market_intel') {
                        catColor = '#0284c7';
                        catBg = isDark ? 'rgba(2, 132, 199, 0.18)' : '#e0f2fe';
                        catIcon = TrendingUp;
                        catLabel = 'Riset Pasar';
                      } else if (cat === 'system') {
                        catColor = '#06b6d4';
                        catBg = isDark ? 'rgba(6, 182, 212, 0.18)' : '#cffafe';
                        catIcon = Server;
                        catLabel = 'Sistem';
                      }
                      const CatIconComp = catIcon;

                      return (
                        <tr
                          key={log.id || log.created_at}
                          style={{
                            borderBottom: `1px solid ${theme.border}`,
                            transition: 'background-color 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.015)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          {/* Waktu & Tanggal */}
                          <td style={{ padding: '0.8rem 0.75rem', whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 700, color: theme.textPrimary, fontFamily: 'monospace', fontSize: '0.76rem' }}>
                              {log.created_at ? new Date(log.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'}
                            </div>
                            <div style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                              {log.created_at ? new Date(log.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                            </div>
                          </td>

                          {/* Kode Aksi */}
                          <td style={{ padding: '0.8rem 0.65rem', wordBreak: 'break-word' }}>
                            <span style={{
                              fontWeight: 800,
                              color: '#3b82f6',
                              fontFamily: 'monospace',
                              fontSize: '0.72rem',
                              backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(59, 130, 246, 0.08)',
                              padding: '0.2rem 0.45rem',
                              borderRadius: '6px',
                              display: 'inline-block',
                              maxWidth: '100%',
                              overflowWrap: 'anywhere'
                            }}>
                              {log.action || 'system.log'}
                            </span>
                          </td>

                          {/* Kategori */}
                          <td style={{ padding: '0.8rem 0.65rem' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '999px',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              backgroundColor: catBg,
                              color: catColor,
                              whiteSpace: 'nowrap'
                            }}>
                              <CatIconComp size={11} color={catColor} />
                              <span>{catLabel}</span>
                            </span>
                          </td>

                          {/* Aktor Pelaksana */}
                          <td style={{ padding: '0.8rem 0.65rem', overflow: 'hidden' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <div style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '50%',
                                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <User size={13} color={theme.textSecondary} />
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontWeight: 800, color: theme.textPrimary, fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {log.actor_name || log.actor_email || 'Sistem'}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {log.actor_email || '-'}
                                </div>
                              </div>
                              <span style={{
                                padding: '0.08rem 0.35rem',
                                borderRadius: '4px',
                                fontSize: '0.6rem',
                                fontWeight: 800,
                                backgroundColor: log.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                                color: log.actor_role === 'superadmin' ? '#ef4444' : '#3b82f6',
                                flexShrink: 0
                              }}>
                                {log.actor_role || 'staf'}
                              </span>
                            </div>
                          </td>

                          {/* Deskripsi & Target */}
                          <td style={{ padding: '0.8rem 0.65rem', overflowWrap: 'anywhere' }}>
                            <div style={{ color: theme.textPrimary, fontWeight: 500, lineHeight: 1.4, fontSize: '0.78rem' }}>
                              {log.description || log.entity_title || 'Tindakan sistem'}
                            </div>
                            {(log.entity_title || log.entity_type) && (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.68rem', color: theme.textMuted, marginTop: '0.18rem', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 700 }}>Target:</span>
                                <span style={{ color: theme.textSecondary, fontWeight: 600 }}>{log.entity_title || log.entity_type}</span>
                                {log.entity_id ? <span>(ID: #{log.entity_id})</span> : null}
                              </div>
                            )}
                          </td>

                          {/* Alamat IP */}
                          <td style={{ padding: '0.8rem 0.65rem', fontFamily: 'monospace', fontSize: '0.71rem', color: theme.textSecondary, wordBreak: 'break-all' }}>
                            {log.ip_address || '127.0.0.1'}
                          </td>

                          {/* Aksi: Tombol Detail */}
                          <td style={{ padding: '0.8rem 0.75rem', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAuditLog(log);
                                setShowAuditDetailModal(true);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.32rem 0.62rem',
                                borderRadius: '0.5rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc',
                                color: '#3b82f6',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                whiteSpace: 'nowrap'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.15)';
                                e.currentTarget.style.borderColor = '#3b82f6';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc';
                                e.currentTarget.style.borderColor = theme.border;
                              }}
                            >
                              <Eye size={13} color="#3b82f6" />
                              <span>Inspeksi</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Enterprise Pagination Bar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.85rem 1.25rem',
              borderTop: `1px solid ${theme.border}`,
              backgroundColor: isDark ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.01)',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}>
              {/* Rows Per Page Selector & Counter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: theme.textSecondary }}>
                  <span>Tampilkan:</span>
                  <DesktopCustomSelect
                    value={String(auditLimit)}
                    onChange={(val) => {
                      const newLim = Number(val);
                      setAuditLimit(newLim);
                      setAuditPage(1);
                    }}
                    options={[
                      { value: '15', label: '15 baris' },
                      { value: '25', label: '25 baris' },
                      { value: '50', label: '50 baris' },
                      { value: '100', label: '100 baris' }
                    ]}
                    style={{ width: 'auto', minWidth: '115px' }}
                    triggerStyle={{
                      height: '32px',
                      padding: '0 0.65rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      borderRadius: '0.45rem'
                    }}
                    dropdownStyle={{ minWidth: '120px' }}
                  />
                </div>

                <span style={{ fontSize: '0.78rem', color: theme.textMuted }}>
                  Menampilkan <strong style={{ color: theme.textPrimary }}>{auditLogs.length ? (auditPage - 1) * auditLimit + 1 : 0}</strong> –{' '}
                  <strong style={{ color: theme.textPrimary }}>{Math.min(auditPage * auditLimit, auditTotal)}</strong> dari{' '}
                  <strong style={{ color: theme.textPrimary }}>{auditTotal}</strong> rekaman data
                </span>
              </div>

              {/* Numbered Page Buttons & Quick Jump */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {/* First Page */}
                <button
                  type="button"
                  disabled={auditPage <= 1 || isLoadingAudit}
                  onClick={() => setAuditPage(1)}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: auditPage <= 1 ? 0.35 : 1
                  }}
                  title="Halaman Pertama"
                >
                  <ChevronsLeft size={16} />
                </button>

                {/* Prev Page */}
                <button
                  type="button"
                  disabled={auditPage <= 1 || isLoadingAudit}
                  onClick={() => setAuditPage(auditPage - 1)}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: auditPage <= 1 ? 0.35 : 1
                  }}
                  title="Halaman Sebelumnya"
                >
                  <ChevronLeft size={16} />
                </button>

                {/* Page Number Indicators */}
                {(() => {
                  const totalPages = Math.max(1, Math.ceil(auditTotal / auditLimit));
                  const pages: (number | string)[] = [];
                  if (totalPages <= 7) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    if (auditPage > 3) pages.push('...');
                    const start = Math.max(2, auditPage - 1);
                    const end = Math.min(totalPages - 1, auditPage + 1);
                    for (let i = start; i <= end; i++) pages.push(i);
                    if (auditPage < totalPages - 2) pages.push('...');
                    pages.push(totalPages);
                  }

                  return pages.map((p, idx) => {
                    if (typeof p === 'string') {
                      return (
                        <span key={`el-${idx}`} style={{ padding: '0 0.25rem', color: theme.textMuted, fontSize: '0.78rem' }}>
                          ...
                        </span>
                      );
                    }
                    const isCur = p === auditPage;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setAuditPage(p)}
                        style={{
                          minWidth: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${isCur ? '#3b82f6' : theme.border}`,
                          backgroundColor: isCur ? '#3b82f6' : 'transparent',
                          color: isCur ? '#ffffff' : theme.textPrimary,
                          fontSize: '0.76rem',
                          fontWeight: isCur ? 800 : 600,
                          cursor: 'pointer'
                        }}
                      >
                        {p}
                      </button>
                    );
                  });
                })()}

                {/* Next Page */}
                <button
                  type="button"
                  disabled={auditPage >= Math.ceil(auditTotal / auditLimit) || isLoadingAudit}
                  onClick={() => setAuditPage(auditPage + 1)}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                    opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1
                  }}
                  title="Halaman Selanjutnya"
                >
                  <ChevronRight size={16} />
                </button>

                {/* Last Page */}
                <button
                  type="button"
                  disabled={auditPage >= Math.ceil(auditTotal / auditLimit) || isLoadingAudit}
                  onClick={() => setAuditPage(Math.max(1, Math.ceil(auditTotal / auditLimit)))}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                    opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1
                  }}
                  title="Halaman Terakhir"
                >
                  <ChevronsRight size={16} />
                </button>

                {/* Quick Jump Input */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginLeft: '0.45rem' }}>
                  <span style={{ fontSize: '0.74rem', color: theme.textMuted }}>Lompat:</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, Math.ceil(auditTotal / auditLimit))}
                    value={quickJumpPageInput}
                    onChange={(e) => setQuickJumpPageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const targetP = parseInt(quickJumpPageInput, 10);
                        const maxP = Math.max(1, Math.ceil(auditTotal / auditLimit));
                        if (!isNaN(targetP) && targetP >= 1 && targetP <= maxP) {
                          setAuditPage(targetP);
                          setQuickJumpPageInput('');
                        }
                      }
                    }}
                    placeholder="Hal"
                    style={{
                      width: '44px',
                      padding: '0.25rem 0.4rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.surface,
                      color: theme.textPrimary,
                      fontSize: '0.76rem',
                      textAlign: 'center',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* CENTERED FORENSIC MODAL INSPECTOR */}
          {showAuditDetailModal && selectedAuditLog && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                backdropFilter: 'blur(4px)',
                zIndex: 99999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1.5rem',
                animation: 'fadeIn 0.2s ease-out'
              }}
              onClick={() => setShowAuditDetailModal(false)}
            >
              <div
                style={{
                  backgroundColor: theme.surface,
                  borderRadius: '1.15rem',
                  border: `1px solid ${theme.border}`,
                  maxWidth: '820px',
                  width: '100%',
                  maxHeight: '88vh',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
                  animation: 'scaleIn 0.22s ease-out'
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div style={{
                  padding: '1.15rem 1.5rem',
                  borderBottom: `1px solid ${theme.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '1rem',
                      fontWeight: 800,
                      color: '#3b82f6',
                      fontFamily: 'monospace'
                    }}>
                      [{selectedAuditLog.action || 'system.log'}]
                    </span>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#dbeafe',
                      color: '#3b82f6'
                    }}>
                      Log #{selectedAuditLog.id}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: theme.textMuted, fontFamily: 'monospace' }}>
                      {selectedAuditLog.created_at ? new Date(selectedAuditLog.created_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' }) : '-'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAuditDetailModal(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: theme.textMuted,
                      cursor: 'pointer',
                      padding: '0.35rem',
                      borderRadius: '0.5rem',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Modal Body */}
                <div style={{
                  padding: '1.35rem 1.5rem',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem'
                }}>
                  {/* Narrative Description Card */}
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                    border: `1px solid ${theme.border}`
                  }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: theme.textMuted, marginBottom: '0.3rem' }}>
                      Deskripsi Rekaman Aktivitas:
                    </div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 600, color: theme.textPrimary, lineHeight: 1.5 }}>
                      {selectedAuditLog.description || selectedAuditLog.target || 'Tindakan operasional sistem'}
                    </div>
                  </div>

                  {/* 2-Column Grid: Actor & Network */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                    <div style={{
                      padding: '1rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.25rem' }}>
                        Aktor Pengguna (Pelaksana)
                      </div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary }}>
                        {selectedAuditLog.actor_name || selectedAuditLog.actor_email || 'Sistem'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                        {selectedAuditLog.actor_email || '-'}
                      </div>
                      <div style={{ marginTop: '0.45rem' }}>
                        <span style={{
                          padding: '0.15rem 0.5rem',
                          borderRadius: '4px',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          backgroundColor: selectedAuditLog.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                          color: selectedAuditLog.actor_role === 'superadmin' ? '#ef4444' : '#3b82f6'
                        }}>
                          Role: {selectedAuditLog.actor_role || 'staf'}
                        </span>
                      </div>
                    </div>

                    <div style={{
                      padding: '1rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.25rem' }}>
                        Alamat IP & Jaringan
                      </div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary, fontFamily: 'monospace' }}>
                        {selectedAuditLog.ip_address || '127.0.0.1'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: theme.textMuted, marginTop: '0.35rem' }}>
                        {selectedAuditLog.user_agent ? 'Browser Client' : 'Internal Service'}
                      </div>
                    </div>
                  </div>

                  {/* Target Entity Snapshot */}
                  {(selectedAuditLog.entity_type || selectedAuditLog.entity_title || selectedAuditLog.entity_id) && (
                    <div style={{
                      padding: '0.9rem 1.15rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.35rem' }}>
                        Entitas Sasaran (Target)
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '0.2rem 0.6rem',
                          borderRadius: '6px',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#d1fae5',
                          color: '#10b981'
                        }}>
                          {selectedAuditLog.entity_type || 'Entity'}
                        </span>
                        <span style={{ fontSize: '0.88rem', fontWeight: 700, color: theme.textPrimary }}>
                          {selectedAuditLog.entity_title || `ID #${selectedAuditLog.entity_id}`}
                        </span>
                        {selectedAuditLog.entity_id && (
                          <span style={{ fontSize: '0.76rem', color: theme.textMuted, fontFamily: 'monospace' }}>
                            (ID: {selectedAuditLog.entity_id})
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Client User Agent */}
                  {selectedAuditLog.user_agent && (
                    <div>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.3rem' }}>
                        Client User-Agent:
                      </div>
                      <div style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.6rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : '#f8fafc',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.72rem',
                        color: theme.textSecondary,
                        fontFamily: 'monospace',
                        wordBreak: 'break-all'
                      }}>
                        {selectedAuditLog.user_agent}
                      </div>
                    </div>
                  )}

                  {/* Raw Payload / Changes Data Forensik */}
                  {(selectedAuditLog.changes || selectedAuditLog.payload) && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary }}>
                          Data Perubahan / Payload Forensik:
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const raw = selectedAuditLog.changes || selectedAuditLog.payload;
                            const text = typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2);
                            navigator.clipboard.writeText(text);
                            setCopiedAuditPayload(true);
                            showToast('Payload audit disalin ke clipboard');
                            setTimeout(() => setCopiedAuditPayload(false), 2000);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#3b82f6',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                        >
                          {copiedAuditPayload ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                          <span>{copiedAuditPayload ? 'Tersalin' : 'Salin JSON'}</span>
                        </button>
                      </div>
                      <pre style={{
                        margin: 0,
                        padding: '1rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.45)' : '#0f172a',
                        color: '#38bdf8',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.76rem',
                        fontFamily: 'monospace',
                        overflowX: 'auto',
                        maxHeight: '260px'
                      }}>
                        {typeof (selectedAuditLog.changes || selectedAuditLog.payload) === 'string'
                          ? (selectedAuditLog.changes || selectedAuditLog.payload)
                          : JSON.stringify(selectedAuditLog.changes || selectedAuditLog.payload, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div style={{
                  padding: '1rem 1.5rem',
                  borderTop: `1px solid ${theme.border}`,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.01)',
                  display: 'flex',
                  justifyContent: 'flex-end'
                }}>
                  <button
                    type="button"
                    onClick={() => setShowAuditDetailModal(false)}
                    style={{
                      padding: '0.6rem 1.25rem',
                      borderRadius: '0.65rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      color: theme.textPrimary,
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODULE: DATA MASTER PLATFORM (WHITELIST DOMAIN & TEMPLATE CS)          */}
      {/* ========================================================================= */}
      {activeView === 'master_data' && canAccessMasterData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* 1. MASTER HUB: MENU PILIHAN MASTER PLATFORM */}
          {masterSubView === 'menu' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Grid of Master Cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '0.85rem'
              }}>
                {/* Master Option 1: Master Domain Aman */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('domains');
                    updatePlatformUrl('master_data', null, 'domains');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('domains');
                      updatePlatformUrl('master_data', null, 'domains');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.2)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#10b981';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: '#10b981',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Globe size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Master Domain Aman
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700 }}>
                          Whitelist URL & Ekosistem
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      Proteksi Keamanan
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola daftar whitelist URL domain mitra resmi, verifikasi akses keluar bebas hambatan, dan proteksi phishing ekosistem.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#10b981'
                  }}>
                    <span>Buka Master Domain</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 2: Template Pesan Cepat CS */}
                {canManageSupportTemplates && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('templates');
                    updatePlatformUrl('master_data', null, 'templates');
                    fetchCannedTemplates(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('templates');
                      updatePlatformUrl('master_data', null, 'templates');
                      fetchCannedTemplates(true);
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.2)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = isDark ? '#38bdf8' : '#0284c7';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
                        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)'}`,
                        color: isDark ? '#38bdf8' : '#0284c7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Zap size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Template Pesan Cepat CS
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 700 }}>
                          Canned Responses & Makro Tiket
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.1)',
                      color: isDark ? '#38bdf8' : '#0284c7',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
                      whiteSpace: 'nowrap'
                    }}>
                      {cannedTemplates.length} Template
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kumpulan template jawaban live chat, makro penanganan masalah, dan standarisasi respon operasional staf CS platform.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: isDark ? '#38bdf8' : '#0284c7'
                  }}>
                    <span>Buka Template CS</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 3: Mitra Rekber Syariah (rekbersyariah.com) */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('rekber');
                    updatePlatformUrl('master_data', null, 'rekber');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('rekber');
                      updatePlatformUrl('master_data', null, 'rekber');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#10b981';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: '#10b981',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ShieldCheck size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Mitra Rekber Syariah
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700 }}>
                          Integrasi Escrow Amanah
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: googleSettings.rekber_enabled !== '0'
                        ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)')
                        : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.1)'),
                      color: googleSettings.rekber_enabled !== '0' ? '#10b981' : '#ef4444',
                      border: `1px solid ${googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                      whiteSpace: 'nowrap'
                    }}>
                      {googleSettings.rekber_enabled !== '0' ? '● Aktif' : '○ Nonaktif'}
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola URL website resmi rekbersyariah.com, nomor WhatsApp resmi admin rekber, dan kustomisasi template pesan WhatsApp transaksi aman.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#10b981'
                  }}>
                    <span>Buka Pengaturan Rekber</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 4: Kontak Bantuan & Support Resmi */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('company');
                    updatePlatformUrl('master_data', null, 'company');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('company');
                      updatePlatformUrl('master_data', null, 'company');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(37, 99, 235, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#2563eb';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(37, 99, 235, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(59, 130, 246, 0.18)' : 'rgba(37, 99, 235, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.4)' : 'rgba(37, 99, 235, 0.25)'}`,
                        color: '#2563eb',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Building2 size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Profil Perusahaan &amp; Kontak
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#2563eb', fontWeight: 700 }}>
                          Identitas PT, Alamat, Telp &amp; Hak Cipta
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(37, 99, 235, 0.1)',
                      color: '#2563eb',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      Identitas Pusat
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Ubah nama brand, badan hukum perusahaan (PT), alamat kantor, nomor telepon, WhatsApp, email, jam layanan, dan teks hak cipta secara dinamis.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#2563eb'
                  }}>
                    <span>Kelola Profil &amp; Kontak</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(37, 99, 235, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 5: Kebijakan & Legalitas Platform */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('policies');
                    updatePlatformUrl('master_data', null, 'policies');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('policies');
                      updatePlatformUrl('master_data', null, 'policies');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#10b981';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.4)' : 'rgba(16, 185, 129, 0.25)'}`,
                        color: '#10b981',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <Scale size={22} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                            Kebijakan &amp; Legalitas Platform
                          </h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700 }}>
                          7 Pilar Regulasi &amp; Kontrol Versi
                        </span>
                      </div>
                    </div>

                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.1)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      whiteSpace: 'nowrap'
                    }}>
                      7 Dokumen Aktif
                    </span>
                  </div>

                  <p style={{
                    margin: '0 0 0.95rem 0',
                    fontSize: '0.76rem',
                    color: theme.textSecondary,
                    lineHeight: 1.45
                  }}>
                    Kelola Syarat Layanan, Komoditas Terlarang, Privasi &amp; Telemetri B2B (UU PDP), Moderasi 4 Tingkat, Transaksi Rekber, dan Langganan Merchant.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#10b981'
                  }}>
                    <span>Buka Pengaturan Kebijakan</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 6: Master FAQ & Pertanyaan Umum */}
                {canManageSystemSettings && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('faq');
                    updatePlatformUrl('master_data', null, 'faq');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('faq');
                      updatePlatformUrl('master_data', null, 'faq');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(245, 158, 11, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.25)'}`,
                        color: '#d97706',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <HelpCircle size={22} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                          Master FAQ &amp; Tanya Jawab
                        </h4>
                        <span style={{ fontSize: '0.72rem', color: '#d97706', fontWeight: 700 }}>
                          Konten FAQ Landing Page Dinamis
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: '0 0 0.95rem 0', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    Tambah, edit, urutkan, dan aktif/nonaktifkan daftar pertanyaan yang sering diajukan di Landing Page dengan dukungan placeholder dinamis.
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#d97706'
                  }}>
                    <span>Kelola Master FAQ</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}

                {/* Master Option 7: Branding & Logo Platform */}
                {(canManageSystemSettings || canAccessMasterData) && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMasterSubView('branding');
                    updatePlatformUrl('master_data', null, 'branding');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setMasterSubView('branding');
                      updatePlatformUrl('master_data', null, 'branding');
                    }
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '1.1rem',
                    borderRadius: '1rem',
                    backgroundColor: theme.card,
                    border: `1.5px solid ${isDark ? 'rgba(14, 165, 233, 0.35)' : 'rgba(14, 165, 233, 0.25)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.2)' : '0 2px 8px rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(14, 165, 233, 0.18)' : 'rgba(14, 165, 233, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(14, 165, 233, 0.4)' : 'rgba(14, 165, 233, 0.25)'}`,
                        color: '#0284c7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <ImageIcon size={22} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary }}>
                          Branding &amp; Logo Platform
                        </h4>
                        <span style={{ fontSize: '0.72rem', color: '#0284c7', fontWeight: 700 }}>
                          Logo Header, Favicon &amp; Email
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{ margin: '0 0 0.95rem 0', fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    Kelola logo mode terang dan gelap, favicon tab browser, serta aset identitas visual untuk header halaman dan email sistem.
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.7rem',
                    borderTop: `1px solid ${theme.border}`,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: '#0284c7'
                  }}>
                    <span>Kelola Branding &amp; Logo</span>
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(14, 165, 233, 0.15)' : 'rgba(14, 165, 233, 0.1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <ChevronRight size={15} />
                    </div>
                  </div>
                </div>
                )}
              </div>

              {/* Extensibility & Scalability Information Card */}
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                border: `1px dashed ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem'
              }}>
                <Layers size={18} style={{ color: theme.textMuted, flexShrink: 0 }} />
                <div style={{ fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                  <span style={{ fontWeight: 700, color: theme.textPrimary }}>Arsitektur Master Modular: </span>
                  Data master baru seperti Master Kategori, Alasan Laporan, dan Pengaturan Sistem dapat ditambahkan langsung ke menu ini tanpa merombak navigasi tab.
                </div>
              </div>
            </div>
          )}

          {!canManageSystemSettings && masterSubView !== 'menu' && masterSubView !== 'templates' && masterSubView !== 'branding' && (
            <AccessDeniedPanel
              moduleName="Pengaturan Master Sistem"
              roleSlug={roleSlug}
              isDark={isDark}
              onBack={() => {
                setMasterSubView('menu');
                updatePlatformUrl('master_data', null, null);
              }}
              backLabel="Kembali ke Data Master"
            />
          )}

          {/* SUB-VIEW 1: MASTER DOMAIN AMAN (WHITELIST) */}
          {canManageSystemSettings && masterSubView === 'domains' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {/* Header Box with Back Button */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.1rem',
                borderRadius: '1rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      transition: 'all 0.15s ease'
                    }}
                    title="Kembali ke Master Data"
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <Globe size={18} color="#0284c7" />
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        Master Domain Aman (Whitelist)
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Konfigurasi domain resmi &amp; mitra yang dibuka instan tanpa peringatan perantara
                    </span>
                  </div>
                </div>
              </div>

              <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSafeDomainsManagement
                token={token}
                themeMode={themeMode}
                hideHeaderTitle={true}
                onClose={() => {
                  setMasterSubView('menu');
                  updatePlatformUrl('master_data', null, null);
                }}
              />
</React.Suspense>
            </div>
          )}

          {/* SUB-VIEW 2: MASTER CANNED RESPONSES (TEMPLATES) */}
          {canManageSupportTemplates && masterSubView === 'templates' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* Header Box with Back Button & Actions */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.1rem',
                borderRadius: '1rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      transition: 'all 0.15s ease'
                    }}
                    title="Kembali ke Master Data"
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <Zap size={18} color="#f59e0b" />
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        Template Pesan Cepat CS
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Katalog respon cepat helpdesk &amp; standarisasi komunikasi operasional
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={handleResetDefaultTemplates}
                    style={{
                      padding: '0.45rem 0.8rem',
                      borderRadius: '0.75rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                      color: '#ef4444',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                    title="Pulihkan template bawaan standar"
                  >
                    <RotateCcw size={14} />
                    <span>Reset Default</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCreateTemplate}
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? '#38bdf8' : '#0284c7',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      boxShadow: isDark ? '0 4px 14px rgba(56, 189, 248, 0.25)' : '0 4px 14px rgba(2, 132, 199, 0.2)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Plus size={15} />
                    <span>Tambah Template</span>
                  </button>
                </div>
              </div>

              {/* Search Bar & Category Filter Select */}
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '240px', display: 'flex', alignItems: 'center' }}>
                  <Search size={15} style={{ position: 'absolute', left: '0.9rem', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className={`search-input ${isDark ? 'dark-input' : 'light-input'}`}
                    value={templateSearchQuery}
                    onChange={(e) => setTemplateSearchQuery(e.target.value)}
                    placeholder="Cari judul, shortcut (/salam), atau isi..."
                    style={{
                      width: '100%',
                      padding: '0.65rem 2.2rem 0.65rem 2.5rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      border: `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                      color: isDark ? '#f8fafc' : '#0f172a',
                      fontSize: '0.82rem',
                      fontWeight: 500,
                      outline: 'none',
                      boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.04)',
                      boxSizing: 'border-box'
                    }}
                  />
                  {templateSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setTemplateSearchQuery('')}
                      style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: isDark ? '#94a3b8' : '#64748b',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        padding: '0.2rem'
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div style={{ minWidth: '200px', flexShrink: 0 }}>
                  <DesktopCustomSelect
                    value={templateCategoryFilter}
                    onChange={(val) => {
                      setTemplateCategoryFilter(val);
                      setTemplatePage(1);
                    }}
                    options={desktopTemplateCategoryOptions}
                    icon={<Filter size={14} />}
                    placeholder="Pilih Kategori"
                  />
                </div>
              </div>

              {/* Template Cards List */}
              {loadingTemplates ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: theme.textSecondary }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: isDark ? '#38bdf8' : '#0284c7' }} />
                  <span style={{ fontSize: '0.8rem' }}>Memuat master template...</span>
                </div>
              ) : cannedTemplates.length === 0 ? (
                <div style={{
                  padding: '2.5rem 1rem',
                  textAlign: 'center',
                  backgroundColor: theme.surface,
                  borderRadius: '1rem',
                  border: `1px dashed ${theme.border}`,
                  color: theme.textMuted
                }}>
                  <Zap size={32} style={{ margin: '0 auto 0.5rem', display: 'block', opacity: 0.3 }} />
                  <strong style={{ fontSize: '0.88rem', display: 'block', marginBottom: '0.25rem', color: theme.textPrimary }}>
                    Tidak Ada Template
                  </strong>
                  <p style={{ fontSize: '0.76rem', margin: '0 0 0.85rem', color: theme.textSecondary }}>
                    Belum ada template pada kategori atau kata kunci ini.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateTemplate}
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? '#38bdf8' : '#0284c7',
                      border: 'none',
                      color: '#fff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    + Tambah Template
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {cannedTemplates.map(tmpl => {
                      const catColors: Record<string, { bg: string; text: string; label: string }> = {
                        general: { bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0284c7', label: 'Umum' },
                        billing: { bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#059669', label: 'Keuangan' },
                        technical: { bg: 'rgba(245, 158, 11, 0.15)', text: isDark ? '#fbbf24' : '#d97706', label: 'Teknis' },
                        closing: { bg: 'rgba(168, 85, 247, 0.15)', text: isDark ? '#c084fc' : '#9333ea', label: 'Penutupan' },
                        account: { bg: 'rgba(244, 63, 94, 0.15)', text: isDark ? '#fb7185' : '#e11d48', label: 'Akun' }
                      };
                      const catInfo = catColors[tmpl.category] || { bg: 'rgba(148, 163, 184, 0.15)', text: '#94a3b8', label: tmpl.category };

                      return (
                        <div
                          key={tmpl.id}
                          style={{
                            backgroundColor: theme.surface,
                            border: `1px solid ${tmpl.is_active !== false ? theme.border : 'rgba(148, 163, 184, 0.2)'}`,
                            borderRadius: '0.95rem',
                            padding: '0.95rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem',
                            opacity: tmpl.is_active !== false ? 1 : 0.65,
                            boxShadow: theme.cardShadow
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '999px',
                                  backgroundColor: catInfo.bg,
                                  color: catInfo.text
                                }}>
                                  {catInfo.label}
                                </span>

                                {tmpl.shortcut && (
                                  <span style={{
                                    fontSize: '0.62rem',
                                    fontWeight: 800,
                                    padding: '0.1rem 0.4rem',
                                    borderRadius: '0.35rem',
                                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                                    color: isDark ? '#38bdf8' : '#0284c7'
                                  }}>
                                    /{tmpl.shortcut}
                                  </span>
                                )}

                                <span style={{
                                  fontSize: '0.58rem',
                                  fontWeight: 700,
                                  padding: '0.08rem 0.35rem',
                                  borderRadius: '0.3rem',
                                  backgroundColor: tmpl.is_active !== false ? 'rgba(16, 185, 129, 0.12)' : 'rgba(148, 163, 184, 0.12)',
                                  color: tmpl.is_active !== false ? (isDark ? '#34d399' : '#059669') : '#94a3b8'
                                }}>
                                  {tmpl.is_active !== false ? 'Aktif' : 'Nonaktif'}
                                </span>
                              </div>

                              <strong style={{ fontSize: '0.86rem', color: theme.textPrimary, fontWeight: 800, marginTop: '0.15rem' }}>
                                {tmpl.title}
                              </strong>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                              <button
                                type="button"
                                onClick={() => handleToggleTemplateActive(tmpl)}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: theme.cardAlt,
                                  border: `1px solid ${theme.border}`,
                                  color: tmpl.is_active !== false ? '#10b981' : '#94a3b8',
                                  cursor: 'pointer'
                                }}
                                title={tmpl.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                              >
                                {tmpl.is_active !== false ? <Check size={12} /> : <X size={12} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditTemplate(tmpl)}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: theme.cardAlt,
                                  border: `1px solid ${theme.border}`,
                                  color: isDark ? '#38bdf8' : '#0284c7',
                                  cursor: 'pointer'
                                }}
                                title="Edit Template"
                              >
                                <Sliders size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTemplate(tmpl.id, tmpl.title)}
                                style={{
                                  padding: '0.35rem',
                                  borderRadius: '0.4rem',
                                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                  border: '1px solid rgba(239, 68, 68, 0.25)',
                                  color: '#ef4444',
                                  cursor: 'pointer'
                                }}
                                title="Hapus Template"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {/* Template Content Box */}
                          <div style={{
                            padding: '0.65rem 0.75rem',
                            borderRadius: '0.65rem',
                            backgroundColor: theme.cardAlt,
                            border: `1px solid ${theme.border}`,
                            fontSize: '0.78rem',
                            color: theme.textSecondary,
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            maxHeight: '120px',
                            overflowY: 'auto'
                          }}>
                            {tmpl.content}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}

              {/* Server-Side Pagination Controls for Template CS */}
              {templatePagination.total_pages > 1 && (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.65rem',
                  padding: '0.95rem 1rem',
                  marginTop: '0.75rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                  borderRadius: '0.95rem',
                  border: `1px solid ${theme.border}`,
                  boxSizing: 'border-box',
                  width: '100%'
                }}>
                  {/* Row 1: Pagination Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', justifyContent: 'center' }}>
                    <button
                      type="button"
                      disabled={templatePage <= 1 || loadingTemplates}
                      onClick={() => {
                        setTemplatePage(p => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.45rem 0.85rem',
                        borderRadius: '0.65rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.cardAlt,
                        color: templatePage <= 1 ? theme.textMuted : theme.textPrimary,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: templatePage <= 1 ? 'not-allowed' : 'pointer',
                        opacity: templatePage <= 1 ? 0.45 : 1,
                        transition: 'all 0.15s ease',
                        boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.05)'
                      }}
                    >
                      <ChevronLeft size={15} />
                      <span>Sebelumnya</span>
                    </button>

                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '58px',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.1)',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.25)'}`,
                      color: isDark ? '#38bdf8' : '#0284c7',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      letterSpacing: '0.02em'
                    }}>
                      <span>{templatePage}</span>
                      <span style={{ opacity: 0.5, margin: '0 0.25rem' }}>/</span>
                      <span>{templatePagination.total_pages}</span>
                    </div>

                    <button
                      type="button"
                      disabled={templatePage >= templatePagination.total_pages || loadingTemplates}
                      onClick={() => {
                        setTemplatePage(p => Math.min(templatePagination.total_pages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        padding: '0.45rem 0.85rem',
                        borderRadius: '0.65rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.cardAlt,
                        color: templatePage >= templatePagination.total_pages ? theme.textMuted : theme.textPrimary,
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: templatePage >= templatePagination.total_pages ? 'not-allowed' : 'pointer',
                        opacity: templatePage >= templatePagination.total_pages ? 0.45 : 1,
                        transition: 'all 0.15s ease',
                        boxShadow: isDark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.05)'
                      }}
                    >
                      <span>Berikutnya</span>
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  {/* Row 2: Clean Info Row */}
                  <div style={{
                    fontSize: '0.74rem',
                    color: theme.textMuted,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    {(() => {
                      const totalCount = Number(templatePagination.total ?? cannedTemplates.length);
                      const startIdx = totalCount > 0 ? ((templatePage - 1) * templateLimit) + 1 : 0;
                      const endIdx = Math.min(templatePage * templateLimit, totalCount);
                      return (
                        <span>
                          Menampilkan <strong style={{ color: theme.textPrimary, fontWeight: 700 }}>{startIdx} - {endIdx}</strong> dari <strong style={{ color: theme.textPrimary, fontWeight: 700 }}>{totalCount}</strong> template
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUB-VIEW 3: MASTER REKBER SYARIAH (INTEGRASI ESCROW RESMI) */}
          {canManageSystemSettings && masterSubView === 'rekber' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Top Sub-Header & Navigation */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1.1rem',
                borderRadius: '1rem',
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.45rem 0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      cursor: 'pointer',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      transition: 'all 0.15s ease'
                    }}
                    title="Kembali ke Master Data"
                  >
                    <ArrowLeft size={16} />
                    <span>Kembali</span>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <ShieldCheck size={18} color="#10b981" />
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                        Konfigurasi Mitra Rekber Syariah
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      Integrasi Eksklusif Escrow Amanah (rekbersyariah.com) • Khusus Pengelola Platform
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={handleResetRekberDefaults}
                    disabled={savingSettings}
                    style={{
                      padding: '0.55rem 0.95rem',
                      borderRadius: '0.75rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.08)',
                      color: '#ef4444',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <RotateCcw size={14} />
                    <span>Reset Default</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveRekberSettings()}
                    disabled={savingSettings}
                    style={{
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: 'none',
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#ffffff',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {savingSettings ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                  </button>
                </div>
              </div>

              {/* Security Advisory Callout */}
              <div style={{
                padding: '0.9rem 1.1rem',
                borderRadius: '0.95rem',
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem'
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Lock size={16} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <strong style={{ fontSize: '0.8rem', color: '#10b981' }}>
                    Perlindungan Keamanan Otoritas Terpusat Platform
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.74rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                    Platform Catavor bermitra resmi secara eksklusif dengan <strong>rekbersyariah.com</strong>. Layanan Rekber Syariah aktif untuk 6 tipe katalog: <strong>Barang Fisik, Menu Kuliner, Item Digital, Jasa & Layanan, Tanaman, dan Satwa/Hewan</strong>. Tipe <strong>Properti</strong> secara otomatis dikecualikan karena proses transaksi properti bertransaksi melalui jalur legal Notaris / PPAT / AJB langsung. Konfigurasi ini dikontrol terpusat oleh Admin Platform untuk menjamin keamanan dana pembeli.
                  </p>
                </div>
              </div>

              {/* Main Configuration Grid */}
              <form onSubmit={handleSaveRekberSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {/* 1. MASTER TOGGLE & CREDENTIALS CARD */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.1rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.85rem', borderBottom: `1px solid ${theme.border}`, flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                        Status Master Layanan Rekber
                      </h4>
                      <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.73rem', color: theme.textSecondary }}>
                        Kontrol global apakah transaksi Rekber Syariah diizinkan di seluruh platform
                      </p>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }}>
                      <span style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        backgroundColor: googleSettings.rekber_enabled !== '0'
                          ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                          : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)'),
                        color: googleSettings.rekber_enabled !== '0' ? '#10b981' : '#ef4444',
                        border: `1px solid ${googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`
                      }}>
                        {googleSettings.rekber_enabled !== '0' ? 'Aktif Global' : 'Nonaktif Global'}
                      </span>
                      <input
                        type="checkbox"
                        checked={googleSettings.rekber_enabled !== '0'}
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_enabled: e.target.checked ? '1' : '0'
                        }))}
                        style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#10b981' }}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                    {/* Partner Name */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>
                        Nama Layanan Mitra
                      </label>
                      <input
                        type="text"
                        value={googleSettings.rekber_partner_name || 'Rekber Syariah'}
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_partner_name: e.target.value
                        }))}
                        placeholder="Contoh: Rekber Syariah"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                        Nama resmi yang ditampilkan pada tombol dan edukasi modal katalog.
                      </span>
                    </div>

                    {/* Official Website URL */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>
                          Alamat Website Resmi Mitra
                        </label>
                        {googleSettings.rekber_website_url && (
                          <a
                            href={googleSettings.rekber_website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              fontSize: '0.68rem',
                              color: '#10b981',
                              fontWeight: 700,
                              textDecoration: 'none'
                            }}
                          >
                            <span>Tes Buka</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                      <input
                        type="url"
                        value={googleSettings.rekber_website_url !== undefined ? googleSettings.rekber_website_url : 'https://rekbersyariah.com'}
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_website_url: e.target.value
                        }))}
                        placeholder="https://rekbersyariah.com"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                        Default: https://rekbersyariah.com. Digunakan untuk tautan pendaftaran transaksi.
                      </span>
                    </div>

                    {/* Official Admin WhatsApp Number */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary }}>
                        Nomor WhatsApp Resmi Admin Rekber Syariah
                      </label>
                      <input
                        type="text"
                        value={googleSettings.rekber_wa_number || ''}
                        onChange={(e) => setGoogleSettings(prev => ({
                          ...prev,
                          rekber_wa_number: e.target.value.replace(/[^0-9]/g, '')
                        }))}
                        placeholder="Contoh: 62811220227 (Default resmi rekbersyariah.com)"
                        className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                          color: theme.textPrimary,
                          fontSize: '0.8rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                        Format internasional tanpa tanda '+' atau spasi (misal: 6281234567890). Dicantumkan pada pesan permohonan.
                      </span>
                    </div>

                    {/* Partner Logo / Icon */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', gridColumn: '1 / -1' }}>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <ImageIcon size={14} style={{ color: '#10b981' }} />
                        <span>Logo / Ikon Resmi Partner Rekber</span>
                      </label>

                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '1rem',
                        padding: '0.85rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f8fafc',
                        border: `1px dashed ${theme.border}`
                      }}>
                        {/* Live Preview Box */}
                        <div style={{
                          width: '64px',
                          height: '64px',
                          borderRadius: '0.65rem',
                          overflow: 'hidden',
                          flexShrink: 0
                        }}>
                          <SafeImage
                            src={googleSettings.rekber_logo_url}
                            alt="Logo Partner Rekber"
                            emptyLabel="Logo Belum Diunggah"
                            emptySubLabel="Pilih berkas PNG/SVG"
                            errorLabel="Logo Rusak"
                            errorSubLabel="Tidak terbaca"
                            compact={true}
                            objectFit="contain"
                            isDark={isDark}
                            title={googleSettings.rekber_logo_url ? "Logo Partner Rekber" : "Logo mitra belum diunggah"}
                          />
                        </div>

                        {/* Controls & Inputs */}
                        <div style={{ flex: 1, minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                              type="file"
                              ref={rekberLogoInputRef}
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  handleUploadRekberLogo(e.target.files[0]);
                                  e.target.value = '';
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => rekberLogoInputRef.current?.click()}
                              disabled={isUploadingRekberLogo}
                              className="btn-portal-secondary"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                padding: '0.45rem 0.85rem',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                borderRadius: '0.5rem',
                                cursor: isUploadingRekberLogo ? 'not-allowed' : 'pointer'
                              }}
                            >
                              {isUploadingRekberLogo ? (
                                <>
                                  <Loader2 size={13} className="animate-spin" />
                                  <span>Mengunggah...</span>
                                </>
                              ) : (
                                <>
                                  <Upload size={13} />
                                  <span>Unggah File Logo</span>
                                </>
                              )}
                            </button>

                            {googleSettings.rekber_logo_url && (
                              <button
                                type="button"
                                onClick={() => {
                                  revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                  setPendingRekberLogo(null);
                                  setGoogleSettings(prev => ({ ...prev, rekber_logo_url: '' }));
                                }}
                                className="btn-portal-secondary"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.45rem 0.75rem',
                                  fontSize: '0.74rem',
                                  color: '#ef4444',
                                  borderRadius: '0.5rem',
                                  border: '1px solid rgba(239, 68, 68, 0.3)'
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Hapus Logo</span>
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <input
                              type="text"
                              value={visibleImageUrlValue(googleSettings.rekber_logo_url)}
                              onChange={(e) => {
                                revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                setPendingRekberLogo(null);
                                setGoogleSettings(prev => ({ ...prev, rekber_logo_url: e.target.value }));
                              }}
                              placeholder="Atau tempel URL gambar logo (https://...)"
                              className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                              style={{
                                flex: 1,
                                padding: '0.45rem 0.75rem',
                                borderRadius: '0.5rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#ffffff',
                                color: theme.textPrimary,
                                fontSize: '0.75rem',
                                outline: 'none'
                              }}
                            />
                          </div>

                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Format PNG transparan, WebP, SVG, atau JPG disarankan. Logo ini tampil elegan di Landing Page platform (section Transaksi Aman) dan modal panduan rekber.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. DYNAMIC MESSAGE TEMPLATES CARD */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: '1rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  boxShadow: theme.cardShadow,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem'
                }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary }}>
                      Format Template Pesan WhatsApp Transaksi
                    </h4>
                    <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.73rem', color: theme.textSecondary }}>
                      Template teks pesan yang otomatis terisi saat pembeli menekan tombol transaksi via Rekber Syariah
                    </p>
                  </div>

                  {/* Variables Reference Pillbox */}
                  <div style={{
                    padding: '0.75rem 0.95rem',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                    border: `1px dashed ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem'
                  }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Tag size={13} style={{ color: '#0284c7' }} />
                      <span>Variabel Dinamis yang Didukung:</span>
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      {[
                        { code: '{item_name}', desc: 'Nama Item/Barang/Jasa', icon: <ShoppingBag size={11} /> },
                        { code: '{item_price}', desc: 'Harga / Tarif / Biaya', icon: <DollarSign size={11} /> },
                        { code: '{item_type_label}', desc: 'Tipe Katalog', icon: <Layers size={11} /> },
                        { code: '{store_title}', desc: 'Nama Merchant / Usaha', icon: <Store size={11} /> },
                        { code: '{rekber_website_url}', desc: 'URL Website Rekber', icon: <Globe size={11} /> },
                        { code: '{rekber_website_domain}', desc: 'Domain Rekber', icon: <LinkIcon size={11} /> },
                        { code: '{rekber_wa_number}', desc: 'No. WA Admin Rekber', icon: <PhoneCall size={11} /> },
                                                { code: '{rekber_wa_section}', desc: 'Klausul Kontak Admin', icon: <ShieldCheck size={11} /> },
                      ].map((item, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '0.67rem',
                            fontWeight: 600,
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.45rem',
                            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.08)',
                            color: isDark ? '#38bdf8' : '#0284c7',
                            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <span style={{ opacity: 0.85, display: 'flex', alignItems: 'center' }}>{item.icon}</span>
                          <code>{item.code}</code> : {item.desc}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Template Tabs: 6 Allowed Catalog Types */}
                  <div style={{ display: 'flex', gap: '0.45rem', borderBottom: `1px solid ${theme.border}`, paddingBottom: '0.5rem', overflowX: 'auto' }}>
                    {[
                      { key: 'physical', label: 'Barang Fisik', icon: <Package size={14} /> },
                      { key: 'food', label: 'Menu Kuliner', icon: <Utensils size={14} /> },
                      { key: 'digital', label: 'Item Digital', icon: <FileCode size={14} /> },
                      { key: 'service', label: 'Jasa & Layanan', icon: <Briefcase size={14} /> },
                      { key: 'plant', label: 'Tanaman', icon: <Sprout size={14} /> },
                      { key: 'fauna', label: 'Satwa / Hewan', icon: <PawPrint size={14} /> },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setRekberActiveTemplateTab(tab.key as any)}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '0.55rem',
                          border: 'none',
                          backgroundColor: rekberActiveTemplateTab === tab.key
                            ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                            : 'transparent',
                          color: rekberActiveTemplateTab === tab.key ? '#10b981' : theme.textSecondary,
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center' }}>{tab.icon}</span>
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Active Textarea per Catalog Type */}
                  <div>
                    {rekberActiveTemplateTab === 'physical' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Package size={13} style={{ color: '#10b981' }} />
                            <span>Template Pemesanan Barang Fisik:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_physical || googleSettings.rekber_template_general || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_physical: e.target.value,
                            rekber_template_general: e.target.value,
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_physical}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'food' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Utensils size={13} style={{ color: '#10b981' }} />
                            <span>Template Pemesanan Menu Kuliner / F&B:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_food || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_food: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_food}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'digital' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <FileCode size={13} style={{ color: '#10b981' }} />
                            <span>Template Pemesanan Item Digital & Lisensi:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_digital || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_digital: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_digital}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'service' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Briefcase size={13} style={{ color: '#10b981' }} />
                            <span>Template Pemesanan Jasa & Layanan (Escrow Pengerjaan):</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_service || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_service: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_service}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'plant' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Sprout size={13} style={{ color: '#10b981' }} />
                            <span>Template Pemesanan Tanaman Hias & Bibit:</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_plant || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_plant: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_plant}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}

                    {rekberActiveTemplateTab === 'fauna' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textPrimary, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <PawPrint size={13} style={{ color: '#10b981' }} />
                            <span>Template Transaksi Satwa / Hewan (Garansi Hidup):</span>
                          </label>
                          <span style={{ fontSize: '0.67rem', color: theme.textMuted }}>
                            Dapat dihapus & disesuaikan langsung
                          </span>
                        </div>
                        <textarea
                          rows={6}
                          value={googleSettings.rekber_template_fauna || ''}
                          onChange={(e) => setGoogleSettings(prev => ({
                            ...prev,
                            rekber_template_fauna: e.target.value
                          }))}
                          placeholder={REKBER_FACTORY_DEFAULTS.rekber_template_fauna}
                          className={`text-input ${isDark ? 'dark-input' : 'light-input'}`}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.75rem',
                            border: `1px solid ${theme.border}`,
                            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
                            color: theme.textPrimary,
                            fontSize: '0.78rem',
                            fontFamily: 'monospace',
                            lineHeight: 1.45,
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* 3. LIVE SIMULATION PREVIEW BUBBLE */}
                  <div style={{
                    marginTop: '0.25rem',
                    padding: '0.95rem 1.1rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? '#0b1322' : '#f8fafc',
                    border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <MessageSquare size={13} /> Pratinjau Teks WhatsApp Pembeli ({(() => {
                          switch (rekberActiveTemplateTab) {
                            case 'physical': return 'Barang Fisik';
                            case 'food': return 'Menu Kuliner';
                            case 'digital': return 'Item Digital';
                            case 'service': return 'Layanan Jasa';
                            case 'plant': return 'Tanaman';
                            case 'fauna': return 'Satwa / Hewan';
                            default: return 'Barang Fisik';
                          }
                        })()}):
                      </span>
                      <span style={{ fontSize: '0.64rem', color: theme.textMuted }}>
                        Simulasi Otomatis Sesuai Tipe Katalog yang Diklik
                      </span>
                    </div>

                    <div style={{
                      padding: '0.85rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? '#064e3b' : '#dcfce7',
                      color: isDark ? '#ecfdf5' : '#14532d',
                      fontSize: '0.74rem',
                      lineHeight: 1.5,
                      whiteSpace: 'pre-wrap',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                      border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
                      fontFamily: 'system-ui, sans-serif'
                    }}>
                      {(() => {
                        const websiteUrl = googleSettings.rekber_website_url || 'https://rekbersyariah.com';
                        let websiteDomain = 'rekbersyariah.com';
                        try {
                          websiteDomain = new URL(websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`).hostname || 'rekbersyariah.com';
                        } catch {}
                        const waNumber = (googleSettings.rekber_wa_number || '62811220227').trim();
                        const cleanWANum = waNumber.replace(/\D/g, '') || '62811220227';
                        const waLink = `https://wa.me/${cleanWANum}`;
                        const waSection = ` atau hubungi WhatsApp Admin Rekber Syariah di *+${cleanWANum}* agar dapat dibuatkan grup transaksi bersama`;

                        let tmpl = '';
                        let sampleName = 'Sepatu Sneakers Vintage Original';
                        let samplePrice = 'Rp 450.000';
                        let typeLabel = 'Barang Fisik';

                        if (rekberActiveTemplateTab === 'food') {
                          tmpl = googleSettings.rekber_template_food || REKBER_FACTORY_DEFAULTS.rekber_template_food;
                          sampleName = 'Paket Nasi Kebuli Kambing Spesial';
                          samplePrice = 'Rp 85.000';
                          typeLabel = 'Menu Kuliner';
                        } else if (rekberActiveTemplateTab === 'digital') {
                          tmpl = googleSettings.rekber_template_digital || REKBER_FACTORY_DEFAULTS.rekber_template_digital;
                          sampleName = 'Preset Lightroom Pro & Lisensi E-Book';
                          samplePrice = 'Rp 120.000';
                          typeLabel = 'Item Digital';
                        } else if (rekberActiveTemplateTab === 'service') {
                          tmpl = googleSettings.rekber_template_service || REKBER_FACTORY_DEFAULTS.rekber_template_service;
                          sampleName = 'Jasa Desain Arsitektur & Denah 3D';
                          samplePrice = 'Rp 1.500.000';
                          typeLabel = 'Layanan Jasa';
                        } else if (rekberActiveTemplateTab === 'plant') {
                          tmpl = googleSettings.rekber_template_plant || REKBER_FACTORY_DEFAULTS.rekber_template_plant;
                          sampleName = 'Tanaman Hias Monstera Variegata Albo';
                          samplePrice = 'Rp 650.000';
                          typeLabel = 'Tanaman';
                        } else if (rekberActiveTemplateTab === 'fauna') {
                          tmpl = googleSettings.rekber_template_fauna || REKBER_FACTORY_DEFAULTS.rekber_template_fauna;
                          sampleName = 'Kucing British Shorthair Pedigree';
                          samplePrice = 'Rp 4.500.000';
                          typeLabel = 'Satwa / Hewan';
                        } else {
                          tmpl = googleSettings.rekber_template_physical || googleSettings.rekber_template_general || REKBER_FACTORY_DEFAULTS.rekber_template_physical;
                        }

                        return tmpl
                          .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
                          .replace(/{store_title}/g, 'Catavor Demo Store')
                          .replace(/{item_name}/g, sampleName)
                          .replace(/{product_name}/g, sampleName)
                          .replace(/{item_price}/g, samplePrice)
                          .replace(/{product_price}/g, samplePrice)
                          .replace(/{item_type_label}/g, typeLabel)
                          .replace(/{rekber_website_url}/g, websiteUrl)
                          .replace(/{rekber_website_domain}/g, websiteDomain)
                          .replace(/{rekber_wa_number}/g, cleanWANum)
                          .replace(/{rekber_wa_link}/g, waLink)
                          .replace(/{rekber_wa_section}/g, waSection);
                      })()}
                    </div>
                  </div>
                </div>

                {/* Bottom Save Action Bar */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: '0.65rem',
                  paddingTop: '0.5rem'
                }}>
                  <button
                    type="button"
                    onClick={handleResetRekberDefaults}
                    disabled={savingSettings}
                    style={{
                      padding: '0.65rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                      backgroundColor: 'transparent',
                      color: '#ef4444',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: savingSettings ? 'not-allowed' : 'pointer'
                    }}
                  >
                    Reset Default Pabrik
                  </button>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    style={{
                      padding: '0.65rem 1.45rem',
                      borderRadius: '0.75rem',
                      border: 'none',
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      cursor: savingSettings ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
                    }}
                  >
                    {savingSettings ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    <span>{savingSettings ? 'Menyimpan...' : 'Simpan Semua Perubahan'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SUB-VIEW 4: PROFIL PERUSAHAAN, PT & KONTAK RESMI */}
          {canManageSystemSettings && masterSubView === 'company' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      minHeight: '44px',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Menu Master</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                      Profil Perusahaan & Kontak Resmi Platform
                    </div>
                    <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                      Kelola Nama Brand, Badan Hukum (PT), Alamat Kantor, Telp, WhatsApp, Email, Website & Hak Cipta
                    </div>
                  </div>
                </div>
              </div>
              <ErrorBoundary sectionName="Profil Perusahaan & Kontak Resmi">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminCompanyProfileConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  isDark={isDark}
                  onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 6: MASTER FAQ & PERTANYAAN UMUM */}
          {canManageSystemSettings && masterSubView === 'faq' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      minHeight: '44px',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Menu Master</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                      Master FAQ (Pertanyaan Umum)
                    </div>
                    <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                      Atur daftar pertanyaan & jawaban dinamis pada seluruh landing page Desktop, Tablet & Mobile
                    </div>
                  </div>
                </div>
              </div>
              <ErrorBoundary sectionName="Master FAQ Platform">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminFaqMasterConsole
                  token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                  isDark={isDark}
                  onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
                />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* SUB-VIEW 7: BRANDING & LOGO PLATFORM */}
          {(canManageSystemSettings || canAccessMasterData) && masterSubView === 'branding' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.85rem',
                      minHeight: '44px',
                      borderRadius: '0.65rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Menu Master</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary }}>
                      Branding & Logo Platform
                    </div>
                    <div style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                      Logo Header Terang/Gelap, Favicon Browser & Identitas Visual Email
                    </div>
                  </div>
                </div>
              </div>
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

          {/* SUB-VIEW 5: MASTER KEBIJAKAN & LEGALITAS PLATFORM */}
          {canManageSystemSettings && masterSubView === 'policies' && (
            <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
              <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<PlatformPolicyManager
                token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                isDark={isDark}
                theme={theme}
                backLabel="Kembali ke Master Data"
                onBack={() => {
                  smartBack(() => {
                    setMasterSubView('menu');
                    updatePlatformUrl('master_data', null, null);
                  });
                }}
                onNotify={(msg, type) => setToastMsg({ text: msg, type: type || 'success' })}
              />
</React.Suspense>
            </ErrorBoundary>
          )}
        </div>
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
      {crudDropdownPicker && (
        <div 
          id="desktop-crud-dropdown-overlay"
          style={{ 
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 11000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.18s ease-out'
          }}
          onClick={() => setCrudDropdownPicker(null)}
        >
          <div 
            id="desktop-crud-dropdown-panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.borderStrong || theme.border}`,
              borderRadius: '1.25rem',
              boxShadow: isDark ? '0 25px 50px -12px rgba(0, 0, 0, 0.65)' : '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              width: '100%',
              maxWidth: '560px',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'scaleUp 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Header with Title, Icon, Subtitle, and Clean Close Button */}
            <div style={{
              padding: '1.1rem 1.25rem',
              borderBottom: `1px solid ${theme.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                {crudDropdownPicker.icon ? (
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f59e0b',
                    flexShrink: 0
                  }}>
                    <crudDropdownPicker.icon size={20} />
                  </div>
                ) : (
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f59e0b',
                    flexShrink: 0
                  }}>
                    <Layers size={20} />
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.3 }}>
                    {crudDropdownPicker.title}
                  </h3>
                  {crudDropdownPicker.subtitle && (
                    <p style={{ margin: '0.15rem 0 0', fontSize: '0.75rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                      {crudDropdownPicker.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCrudDropdownPicker(null)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9',
                  color: theme.textSecondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  flexShrink: 0
                }}
                title="Tutup (Esc)"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div style={{
              padding: '0.85rem 1.15rem 1.15rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              maxHeight: 'calc(85vh - 90px)'
            }}>
              {crudDropdownPicker.options.map((opt) => {
                const isSelected = crudDropdownPicker.selectedValue === opt.value;
                const isInfoExpanded = expandedDropdownInfoValue === opt.value;
                const explanationText = opt.info || opt.desc;
                const OptIcon = opt.icon;

                return (
                  <div key={String(opt.value)} style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <button
                      type="button"
                      style={{
                        width: '100%',
                        padding: '0.85rem 1rem',
                        borderRadius: '0.85rem',
                        border: `1.5px solid ${isSelected ? '#f59e0b' : (opt.isAction ? 'var(--primary, #f59e0b)' : theme.border)}`,
                        borderStyle: opt.isAction ? 'dashed' : 'solid',
                        backgroundColor: isSelected 
                          ? (isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.08)')
                          : (isDark ? 'rgba(255,255,255,0.02)' : '#ffffff'),
                        color: theme.textPrimary,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.85rem',
                        textAlign: 'left',
                        transition: 'all 0.15s ease'
                      }}
                      onClick={() => {
                        crudDropdownPicker.onSelect(opt.value);
                        setCrudDropdownPicker(null);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                        {OptIcon && (
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '0.65rem',
                            backgroundColor: isSelected 
                              ? 'rgba(245, 158, 11, 0.2)' 
                              : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: isSelected ? '#f59e0b' : (opt.badgeColor || theme.textSecondary),
                            flexShrink: 0
                          }}>
                            <OptIcon size={18} />
                          </div>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, gap: '0.2rem' }}>
                          <div style={{
                            fontSize: '0.88rem',
                            fontWeight: isSelected || opt.isAction ? 800 : 700,
                            color: isSelected || opt.isAction ? '#f59e0b' : theme.textPrimary,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            flexWrap: 'wrap'
                          }}>
                            <span>{opt.label}</span>
                            {opt.badge && (
                              <span style={{
                                fontSize: '0.64rem',
                                padding: '0.12rem 0.45rem',
                                borderRadius: '0.35rem',
                                fontWeight: 800,
                                backgroundColor: opt.badgeColor ? `${opt.badgeColor}22` : (isSelected ? 'rgba(245, 158, 11, 0.25)' : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)')),
                                color: opt.badgeColor || (isSelected ? '#f59e0b' : theme.textSecondary),
                                border: `1px solid ${opt.badgeColor ? `${opt.badgeColor}44` : theme.border}`
                              }}>
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          {opt.desc && (
                            <span style={{
                              color: theme.textSecondary,
                              fontSize: '0.74rem',
                              lineHeight: 1.35
                            }}>
                              {opt.desc}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
                        {explanationText && (
                          <div
                            role="button"
                            tabIndex={0}
                            title="Klik untuk melihat penjelasan detail"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedDropdownInfoValue((prev: string | null) => prev === opt.value ? null : opt.value);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation();
                                setExpandedDropdownInfoValue((prev: string | null) => prev === opt.value ? null : opt.value);
                              }
                            }}
                            style={{
                              width: '26px',
                              height: '26px',
                              borderRadius: '50%',
                              border: `1px solid ${isInfoExpanded ? (isDark ? 'rgba(56, 189, 248, 0.5)' : 'rgba(2, 132, 199, 0.4)') : (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)')}`,
                              backgroundColor: isInfoExpanded 
                                ? (isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.12)') 
                                : (isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'),
                              color: isInfoExpanded ? (isDark ? '#38bdf8' : '#0284c7') : theme.textMuted,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Info size={14} />
                          </div>
                        )}

                        <div style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          border: `2px solid ${isSelected ? '#f59e0b' : (theme.borderStrong || theme.border)}`,
                          backgroundColor: isSelected ? '#f59e0b' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          {isSelected && (
                            <Check size={12} strokeWidth={3.5} style={{ color: '#000000' }} />
                          )}
                        </div>
                      </div>
                    </button>

                    {explanationText && isInfoExpanded && (
                      <div style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.65rem',
                        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(241, 245, 249, 0.95)',
                        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.25)'}`,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.55rem',
                        fontSize: '0.74rem',
                        lineHeight: 1.45,
                        color: theme.textSecondary,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
                      }}>
                        <Info size={15} style={{ color: isDark ? '#38bdf8' : '#0284c7', flexShrink: 0, marginTop: '2px' }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 800, color: theme.textPrimary, marginBottom: '0.15rem' }}>
                            Penjelasan Tindakan:
                          </div>
                          <div>{explanationText}</div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}



      {/* Modal Detail & Verifikasi Pesanan Langganan (Desktop Centered Modal Box) */}
      {selectedProofOrder && (() => {
        const desc = describeSubscriptionOrder(selectedProofOrder);
        return (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              backgroundColor: theme.modalOverlay,
              backdropFilter: 'blur(8px)',
              zIndex: 99999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.5rem'
            }}
            onClick={() => setSelectedProofOrder(null)}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                maxWidth: '760px',
                width: '100%',
                maxHeight: '90vh',
                backgroundColor: theme.modalBg,
                borderRadius: '1.25rem',
                border: `1px solid ${theme.borderStrong}`,
                boxShadow: theme.shadow,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              {/* Modal Header */}
              <div style={{
                padding: '1.15rem 1.5rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                backgroundColor: theme.surface
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '0.75rem',
                    backgroundColor: desc.configBadge.bg,
                    border: `1px solid ${desc.configBadge.border}`,
                    color: desc.configBadge.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {desc.configType === 'gateway_aulaa' ? <Zap size={20} /> : desc.configType === 'manual_qris' ? <QrCode size={20} /> : desc.configType === 'coupon_free' ? <Tag size={20} /> : <CreditCard size={20} />}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '1rem', fontWeight: 800 }}>
                        Detail &amp; Verifikasi Pesanan #{desc.orderNumber}
                      </h4>
                      <span style={{
                        padding: '0.18rem 0.55rem',
                        borderRadius: '999px',
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        backgroundColor: desc.statusMeta.bg,
                        color: desc.statusMeta.color,
                        border: `1px solid ${desc.statusMeta.border}`
                      }}>
                        {desc.statusMeta.label}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.76rem', color: theme.textSecondary }}>
                      {desc.configBadge.label} • {desc.subChannelLabel}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProofOrder(null)}
                  style={{
                    background: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    borderRadius: '0.55rem',
                    width: '34px',
                    height: '34px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div style={{
                padding: '1.35rem 1.5rem',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.15rem'
              }}>
                {/* Section 1 & 2: Two-Column Grid (Store/Customer + Billing Breakdown) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                  {/* 1. Identitas Toko & Pelanggan */}
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.9rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        1. Identitas Toko &amp; Pelanggan
                      </span>
                      <Store size={15} color={isDark ? '#38bdf8' : '#0284c7'} />
                    </div>
                    <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Nama Toko:</span>
                        <strong style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.storeName}</strong>
                      </div>
                      {desc.storeSlug && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Slug Katalog:</span>
                          <a
                            href={`/${desc.storeSlug}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                          >
                            <span>/{desc.storeSlug}</span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Nama Pemilik / Akun:</span>
                        <strong style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.customerName}</strong>
                      </div>
                      {desc.customerEmail && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Email Terdaftar:</span>
                          <span style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.customerEmail}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Nomor WhatsApp:</span>
                        <strong style={{ color: theme.textPrimary, textAlign: 'right' }}>{desc.customerPhone || '-'}</strong>
                      </div>
                    </div>
                    {desc.customerPhone && (
                      <div style={{ paddingTop: '0.35rem', borderTop: `1px solid ${theme.border}`, display: 'flex', justifyContent: 'flex-end' }}>
                        <a
                          href={`https://wa.me/${desc.customerPhone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.14)',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            color: isDark ? '#34d399' : '#059669',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <Phone size={12} />
                          <span>Hubungi WhatsApp Merchant</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* 2. Rincian Paket & Tagihan */}
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.9rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        2. Rincian Paket &amp; Tagihan
                      </span>
                      <DollarSign size={15} color="#10b981" />
                    </div>
                    <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Paket Langganan:</span>
                        <strong style={{ color: isDark ? '#34d399' : '#059669' }}>{desc.planLabel}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ color: theme.textSecondary }}>Harga Dasar Paket:</span>
                        <span style={{ color: theme.textPrimary }}>Rp {desc.originalAmount.toLocaleString('id-ID')}</span>
                      </div>
                      {desc.discountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Potongan Kupon {desc.couponCode ? `(${desc.couponCode})` : ''}:</span>
                          <strong style={{ color: '#10b981' }}>-Rp {desc.discountAmount.toLocaleString('id-ID')}</strong>
                        </div>
                      )}
                      {desc.configType === 'manual_bank' && desc.uniqueCode > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span style={{ color: theme.textSecondary }}>Kode Unik Mutasi (3 Digit):</span>
                          <strong style={{ color: isDark ? '#fbbf24' : '#d97706' }}>+Rp {desc.uniqueCode.toLocaleString('id-ID')}</strong>
                        </div>
                      )}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '0.45rem',
                        marginTop: '0.15rem',
                        borderTop: `1px dashed ${theme.border}`
                      }}>
                        <span style={{ fontWeight: 800, color: theme.textPrimary }}>Total Tagihan Akhir:</span>
                        <strong style={{ fontSize: '1.05rem', fontWeight: 900, color: isDark ? '#34d399' : '#059669' }}>
                          {desc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Detail Spesifik Konfigurasi Sistem Pembayaran */}
                <div style={{
                  padding: '1.1rem 1.25rem',
                  borderRadius: '0.95rem',
                  backgroundColor: theme.surface,
                  border: `1.5px solid ${desc.configBadge.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: desc.configBadge.color, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        3. Konfigurasi Sistem Pembayaran: {desc.configBadge.label}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                      {desc.configBadge.modeDesc}
                    </span>
                  </div>

                  {/* Dynamic Fields per Payment System Mode */}
                  {desc.configType === 'gateway_aulaa' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {desc.isGatewayUninitialized && (
                        <UninitializedGatewayOrderNotice
                          orderNumber={desc.orderNumber}
                          isDark={isDark}
                          isAdminView
                        />
                      )}
                      {adminSyncFeedback && adminSyncFeedback.orderId === selectedProofOrder.id && (
                        <GatewaySyncFeedbackBanner
                          feedback={adminSyncFeedback}
                          onDismiss={() => setAdminSyncFeedback(null)}
                          isDark={isDark}
                        />
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                          <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Provider &amp; Saluran</span>
                          <strong style={{ color: theme.textPrimary }}>Aulaa.co ({desc.subChannelLabel})</strong>
                        </div>
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                          <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>ID Referensi Gateway</span>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                            <strong style={{ color: isDark ? '#38bdf8' : '#0284c7', fontFamily: 'monospace' }}>
                              {desc.gatewayRef || 'Belum tersedia'}
                            </strong>
                            {desc.gatewayRef && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(desc.gatewayRef);
                                  showToast('Referensi Aulaa disalin', 'info');
                                }}
                                style={{ background: 'none', border: 'none', color: theme.textSecondary, cursor: 'pointer', padding: '0.15rem' }}
                              >
                                <Copy size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                          <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Tautan Checkout Aulaa</span>
                          {desc.gatewayLink ? (
                            <a
                              href={desc.gatewayLink}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#10b981', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <span>Buka Halaman Pembayaran</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span style={{ color: theme.textSecondary }}>Tidak ada tautan checkout</span>
                          )}
                        </div>
                      </div>

                      {desc.gatewayRawResponse && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: isDark ? 'rgba(0,0,0,0.35)' : '#f1f5f9',
                          border: `1px solid ${theme.border}`,
                          fontSize: '0.72rem',
                          fontFamily: 'monospace',
                          color: theme.textSecondary,
                          maxHeight: '110px',
                          overflowY: 'auto',
                          wordBreak: 'break-all'
                        }}>
                          <div style={{ fontWeight: 800, color: theme.textPrimary, marginBottom: '0.2rem', fontFamily: 'sans-serif' }}>
                            Log Respons / Callback Gateway Aulaa:
                          </div>
                          {desc.gatewayRawResponse}
                        </div>
                      )}
                    </div>
                  )}

                  {desc.configType === 'manual_qris' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Merchant QRIS Tujuan</span>
                        <strong style={{ color: theme.textPrimary }}>{googleSettings.payment_qris_manual_merchant || 'Catavor Official Merchant'}</strong>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>Nominal Pas (Tanpa Kode Unik 3 Digit)</div>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Nama Pengirim (E-Wallet / Bank)</span>
                        <strong style={{ color: theme.textPrimary }}>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                        {desc.senderPhone && <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>WA Konfirmasi: {desc.senderPhone}</div>}
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Catatan Pembayaran Merchant</span>
                        <span style={{ color: theme.textPrimary }}>{desc.notes || 'Tidak ada catatan tambahan'}</span>
                      </div>
                    </div>
                  )}

                  {desc.configType === 'manual_bank' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Rekening Tujuan Platform</span>
                        <strong style={{ color: theme.textPrimary }}>
                          {googleSettings.payment_bank_name || 'Bank BCA'} • {googleSettings.payment_bank_account || '8720192831'}
                        </strong>
                        <div style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                          a.n. {googleSettings.payment_bank_holder || 'PT Catavor Digital Nusantara'}
                        </div>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Nama Rekening Pengirim</span>
                        <strong style={{ color: theme.textPrimary }}>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                        <div style={{ fontSize: '0.68rem', color: isDark ? '#fbbf24' : '#d97706', fontWeight: 700, marginTop: '0.1rem' }}>
                          {desc.uniqueCode > 0 ? `Kode Unik Mutasi: +Rp ${desc.uniqueCode}` : 'Tanpa kode unik'}
                        </div>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Catatan Transfer Merchant</span>
                        <span style={{ color: theme.textPrimary }}>{desc.notes || 'Tidak ada catatan tambahan'}</span>
                      </div>
                    </div>
                  )}

                  {desc.configType === 'coupon_free' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', fontSize: '0.78rem' }}>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Kode Kupon Digunakan</span>
                        <strong style={{ color: isDark ? '#34d399' : '#059669', fontFamily: 'monospace' }}>{desc.couponCode || 'PROMO-FREE-100'}</strong>
                      </div>
                      <div style={{ padding: '0.65rem 0.85rem', borderRadius: '0.65rem', backgroundColor: theme.cardAlt, border: `1px solid ${theme.border}` }}>
                        <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', fontWeight: 700, textTransform: 'uppercase' }}>Potongan Diskon</span>
                        <strong style={{ color: '#10b981' }}>100% (Rp {desc.discountAmount.toLocaleString('id-ID')})</strong>
                      </div>
                    </div>
                  )}

                  {/* Lampiran Bukti Pembayaran (untuk Manual QRIS / Bank atau jika ada bukti terlampir) */}
                  {(desc.configType === 'manual_qris' || desc.configType === 'manual_bank' || Boolean(desc.proofUrl)) && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: theme.textSecondary }}>
                          Lampiran Bukti Pembayaran / Struk Transfer:
                        </span>
                        {desc.proofUrl && (
                          <button
                            type="button"
                            onClick={() => openAttachmentLightbox([{ file_url: desc.proofUrl, file_name: `Bukti_Bayar_${desc.orderNumber}.jpg` }])}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: isDark ? '#38bdf8' : '#0284c7',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem'
                            }}
                          >
                            <ZoomIn size={13} />
                            <span>Perbesar Gambar Penuh</span>
                          </button>
                        )}
                      </div>
                      <div style={{
                        width: '100%',
                        minHeight: '180px',
                        maxHeight: '300px',
                        overflow: 'hidden',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : '#e2e8f0',
                        border: `1px solid ${theme.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <AuthenticatedProofImage
                          src={desc.proofUrl}
                          alt="Bukti Pembayaran"
                          apiToken={token}
                          fallbackText="Berkas bukti transfer tidak dapat ditampilkan atau tautan terputus"
                          onClick={(resolvedSrc) => {
                            if (resolvedSrc || desc.proofUrl) {
                              openAttachmentLightbox([{ file_url: resolvedSrc || desc.proofUrl, file_name: `Bukti_Bayar_${desc.orderNumber}.jpg` }]);
                            }
                          }}
                          style={{ maxWidth: '100%', maxHeight: '290px', objectFit: 'contain' }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Jejak Waktu & Audit Verifikasi */}
                <div style={{
                  padding: '0.85rem 1.1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '0.65rem 1.25rem',
                  fontSize: '0.75rem',
                  color: theme.textSecondary
                }}>
                  <div>
                    <span style={{ color: theme.textMuted }}>Waktu Pesanan Dibuat: </span>
                    <strong style={{ color: theme.textPrimary }}>
                      {selectedProofOrder.created_at ? new Date(selectedProofOrder.created_at).toLocaleString('id-ID') : '-'}
                    </strong>
                  </div>
                  {selectedProofOrder.paid_at && (
                    <div>
                      <span style={{ color: theme.textMuted }}>Waktu Diverifikasi / Lunas: </span>
                      <strong style={{ color: '#10b981' }}>
                        {new Date(selectedProofOrder.paid_at).toLocaleString('id-ID')}
                      </strong>
                    </div>
                  )}
                  {desc.approvedByName && (
                    <div>
                      <span style={{ color: theme.textMuted }}>Verifikator: </span>
                      <strong style={{ color: theme.textPrimary }}>{desc.approvedByName}</strong>
                    </div>
                  )}
                  {desc.rejectionReason && (
                    <div style={{ width: '100%', color: '#f87171', paddingTop: '0.35rem', borderTop: `1px dashed ${theme.border}` }}>
                      <strong>Alasan Penolakan:</strong> {desc.rejectionReason}
                    </div>
                  )}
                </div>
              </div>

              {/* 5. Modal Footer Action Triggers (Always Present) */}
              <div style={{
                padding: '1rem 1.5rem',
                borderTop: `1px solid ${theme.border}`,
                backgroundColor: theme.surface,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedProofOrder(null)}
                    style={{
                      padding: '0.55rem 1rem',
                      borderRadius: '0.6rem',
                      backgroundColor: theme.cardAlt,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Tutup
                  </button>

                  {desc.configType === 'gateway_aulaa' && (
                    <button
                      type="button"
                      disabled={syncingOrderId === selectedProofOrder.id}
                      onClick={() => handleSyncOrderWithAulaa(selectedProofOrder.id)}
                      style={{
                        padding: '0.55rem 1rem',
                        borderRadius: '0.6rem',
                        backgroundColor: 'rgba(56, 189, 248, 0.14)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        color: isDark ? '#38bdf8' : '#0284c7',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: syncingOrderId === selectedProofOrder.id ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <RefreshCw size={14} className={syncingOrderId === selectedProofOrder.id ? 'animate-spin' : ''} />
                      <span>{syncingOrderId === selectedProofOrder.id ? 'Sinkronisasi...' : 'Sinkronisasi Status Aulaa'}</span>
                    </button>
                  )}
                </div>

                {canManageFinance && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    {!desc.isPending && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleUpdateOrderStatus(selectedProofOrder.id, 'pending_verification')}
                        style={{
                          padding: '0.55rem 1rem',
                          borderRadius: '0.6rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.14)',
                          border: '1px solid rgba(245, 158, 11, 0.35)',
                          color: isDark ? '#fbbf24' : '#d97706',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        <RotateCcw size={14} />
                        <span>Kembalikan ke Pending</span>
                      </button>
                    )}

                    {!desc.isRejected && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          setRejectingOrder(selectedProofOrder);
                          setRejectReasonInput(desc.rejectionReason || '');
                        }}
                        style={{
                          padding: '0.55rem 1.05rem',
                          borderRadius: '0.6rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          color: '#f87171',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        <XCircle size={14} />
                        <span>{desc.isActive ? 'Cabut & Tolak Pesanan' : 'Tolak Pesanan'}</span>
                      </button>
                    )}

                    {!desc.isActive && !desc.isGatewayUninitialized && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleUpdateOrderStatus(selectedProofOrder.id, 'active')}
                        style={{
                          padding: '0.55rem 1.2rem',
                          borderRadius: '0.6rem',
                          backgroundColor: '#10b981',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
                        }}
                      >
                        <CheckCircle2 size={15} />
                        <span>Terima &amp; Aktifkan Paket</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Konfirmasi Penolakan Pesanan (Desktop Centered Modal) */}
      {rejectingOrder && (() => {
        const rDesc = describeSubscriptionOrder(rejectingOrder);
        return (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              backgroundColor: theme.modalOverlay,
              backdropFilter: 'blur(8px)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem'
            }}
            onClick={() => {
              setRejectingOrder(null);
              setRejectReasonInput('');
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                maxWidth: '480px',
                width: '100%',
                backgroundColor: theme.modalBg,
                borderRadius: '1.15rem',
                border: `1px solid ${theme.borderStrong}`,
                boxShadow: theme.shadow,
                padding: '1.35rem 1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <AlertTriangle size={20} color="#ef4444" />
                  <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.95rem', fontWeight: 800 }}>
                    Tolak / Batalkan Pesanan #{rDesc.orderNumber}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRejectingOrder(null);
                    setRejectReasonInput('');
                  }}
                  style={{ background: 'none', border: 'none', color: theme.textMuted, cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>

              <p style={{ margin: 0, fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.5 }}>
                Anda akan menolak pesanan paket <strong>{rDesc.planLabel}</strong> dari toko <strong>{rDesc.storeName}</strong> ({rDesc.configBadge.label}). Berikan alasan penolakan yang jelas agar merchant dapat menindaklanjuti:
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {[
                  'Bukti pembayaran tidak terbaca / buram',
                  'Nominal mutasi tidak sesuai tagihan',
                  'Dana belum masuk ke rekening / QRIS platform',
                  'Transaksi duplikat / kedaluwarsa'
                ].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReasonInput(preset)}
                    style={{
                      padding: '0.3rem 0.6rem',
                      borderRadius: '999px',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      backgroundColor: rejectReasonInput === preset ? 'rgba(239, 68, 68, 0.16)' : theme.cardAlt,
                      color: rejectReasonInput === preset ? '#f87171' : theme.textSecondary,
                      border: `1px solid ${rejectReasonInput === preset ? 'rgba(239, 68, 68, 0.4)' : theme.border}`,
                      cursor: 'pointer'
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Tulis alasan penolakan verifikasi pembayaran..."
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.65rem',
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  color: theme.textPrimary,
                  fontSize: '0.8rem',
                  resize: 'vertical',
                  outline: 'none'
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem', paddingTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setRejectingOrder(null);
                    setRejectReasonInput('');
                  }}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '0.6rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleUpdateOrderStatus(rejectingOrder.id, 'rejected', rejectReasonInput.trim() || 'Ditolak oleh Admin Keuangan')}
                  style={{
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.6rem',
                    backgroundColor: '#ef4444',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: actionLoading ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <XCircle size={14} />
                  <span>Konfirmasi Tolak Pesanan</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* 4. PERSISTENT EXECUTIVE FOOTER NAVIGATION (Only on Main 4 Platform Tabs)  */}
      {/* ========================================================================= */}
      {!isSubPage && false && (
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
                onClick={() => handleSwitchView(tab.id)}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.2rem',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.35rem 0',
                  color: isActive ? (isDark ? '#38bdf8' : '#0284c7') : theme.textMuted,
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
                    backgroundColor: isDark ? '#38bdf8' : '#0284c7',
                    boxShadow: isDark ? '0 0 8px #38bdf8' : '0 0 6px #0284c7'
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
                      backgroundColor: '#ef4444',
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
      {activeFilterModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 12000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => setActiveFilterModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${Math.max(0, filterSheetDragY)}px)`,
              transition: isFilterSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '78vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.6rem',
              borderTopRightRadius: '1.6rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'hidden'
            }}
          >
            {/* Smooth Drag Handle Area (Clean Touch & Mouse Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.35rem 0 0.75rem',
                flexShrink: 0,
                cursor: isFilterSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleFilterSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFilterSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFilterSheetDragEnd}
              onMouseDown={(e) => handleFilterSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleFilterSheetDragMove(e.clientY)}
              onMouseUp={handleFilterSheetDragEnd}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.18)'
              }} />
            </div>

            {/* Header (Clean without X icon, dismissible via drag handle, backdrop, or footer actions) */}
            <div
              style={{
                padding: '0.15rem 1.25rem 0.75rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                boxSizing: 'border-box',
                flexShrink: 0
              }}
              onTouchStart={(e) => handleFilterSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFilterSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFilterSheetDragEnd}
              onMouseDown={(e) => handleFilterSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleFilterSheetDragMove(e.clientY)}
              onMouseUp={handleFilterSheetDragEnd}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                {activeFilterModal === 'category' ? (
                  <Tag size={18} style={{ color: 'var(--primary, #10b981)', flexShrink: 0 }} />
                ) : (
                  <AlertCircle size={18} style={{ color: 'var(--primary, #10b981)', flexShrink: 0 }} />
                )}
                <h3 style={{
                  fontSize: '0.98rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  margin: 0,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {activeFilterModal === 'category' ? 'Pilih Kategori Tiket' : 'Pilih Tingkat Prioritas'}
                </h3>
              </div>
            </div>

            {/* Search Bar for Category if availableCategories > 4 */}
            {activeFilterModal === 'category' && availableCategories.length > 4 && (
              <div style={{ padding: '0.65rem 1.25rem 0.25rem', flexShrink: 0 }}>
                <div style={{ position: 'relative', width: '100%' }}>
                  <Search size={14} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className={`filter-search-input ${isDark ? 'dark-input' : 'light-input'}`}
                    placeholder="Cari kategori tiket..."
                    value={filterSearchQuery}
                    onChange={(e) => setFilterSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.6rem 2rem 0.6rem 2.25rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                      backgroundColor: isDark ? 'rgba(0, 0, 0, 0.35)' : '#ffffff',
                      color: theme.textPrimary,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box',
                      boxShadow: isDark ? 'inset 0 1px 3px rgba(0,0,0,0.5)' : 'inset 0 1px 2px rgba(0,0,0,0.04)'
                    }}
                  />
                  {filterSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setFilterSearchQuery('')}
                      style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDark ? '#94a3b8' : '#64748b', cursor: 'pointer', fontSize: '0.75rem' }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable Body */}
            <div style={{
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              maxHeight: '52vh',
              padding: '0.65rem 1.25rem 0.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
              flex: 1,
              minHeight: 0
            }}>
              {activeFilterModal === 'category' ? (
                <>
                  {/* Option: Semua Kategori */}
                  <button
                    type="button"
                    onClick={() => {
                      setTicketCategoryFilter('all');
                      setActiveFilterModal(null);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.8rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: ticketCategoryFilter === 'all'
                        ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                        : theme.cardAlt,
                      border: ticketCategoryFilter === 'all'
                        ? '1.5px solid var(--primary, #10b981)'
                        : `1px solid ${theme.border}`,
                      color: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: ticketCategoryFilter === 'all' ? 800 : 600, color: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Semua Kategori
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: ticketCategoryFilter === 'all' ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                        color: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : theme.textSecondary,
                        flexShrink: 0
                      }}>
                        {tickets.length} tiket
                      </span>
                    </div>
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: ticketCategoryFilter === 'all' ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                      backgroundColor: ticketCategoryFilter === 'all' ? 'var(--primary, #10b981)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: ticketCategoryFilter === 'all' ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                    }}>
                      {ticketCategoryFilter === 'all' && (
                        <Check size={12} strokeWidth={3.5} color="#ffffff" />
                      )}
                    </div>
                  </button>

                  {/* Category Items */}
                  {availableCategories
                    .filter(cat => !filterSearchQuery.trim() || cat.label.toLowerCase().includes(filterSearchQuery.toLowerCase()))
                    .map((cat) => {
                      const isSelected = ticketCategoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setTicketCategoryFilter(cat.id);
                            setActiveFilterModal(null);
                          }}
                          style={{
                            width: '100%',
                            padding: '0.8rem 0.95rem',
                            borderRadius: '0.75rem',
                            backgroundColor: isSelected
                              ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                              : theme.cardAlt,
                            border: isSelected
                              ? '1.5px solid var(--primary, #10b981)'
                              : `1px solid ${theme.border}`,
                            color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontFamily: 'inherit',
                            boxSizing: 'border-box',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {cat.label}
                            </span>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.12rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: isSelected ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                              color: isSelected ? 'var(--primary, #10b981)' : theme.textSecondary,
                              flexShrink: 0
                            }}>
                              {cat.count} tiket
                            </span>
                          </div>
                          <div style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            border: isSelected ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                            backgroundColor: isSelected ? 'var(--primary, #10b981)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: isSelected ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                          }}>
                            {isSelected && (
                              <Check size={12} strokeWidth={3.5} color="#ffffff" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                </>
              ) : (
                <>
                  {/* Option: Semua Prioritas */}
                  <button
                    type="button"
                    onClick={() => {
                      setTicketPriorityFilter('all');
                      setActiveFilterModal(null);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.8rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: ticketPriorityFilter === 'all'
                        ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                        : theme.cardAlt,
                      border: ticketPriorityFilter === 'all'
                        ? '1.5px solid var(--primary, #10b981)'
                        : `1px solid ${theme.border}`,
                      color: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: ticketPriorityFilter === 'all' ? 800 : 600, color: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        Semua Tingkat Prioritas
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        backgroundColor: ticketPriorityFilter === 'all' ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                        color: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : theme.textSecondary,
                        flexShrink: 0
                      }}>
                        {tickets.length} tiket
                      </span>
                    </div>
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: ticketPriorityFilter === 'all' ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                      backgroundColor: ticketPriorityFilter === 'all' ? 'var(--primary, #10b981)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: ticketPriorityFilter === 'all' ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                    }}>
                      {ticketPriorityFilter === 'all' && (
                        <Check size={12} strokeWidth={3.5} color="#ffffff" />
                      )}
                    </div>
                  </button>

                  {/* Priority Items */}
                  {availablePriorities.map((prio) => {
                    const isSelected = ticketPriorityFilter === prio.id;
                    return (
                      <button
                        key={prio.id}
                        type="button"
                        onClick={() => {
                          setTicketPriorityFilter(prio.id);
                          setActiveFilterModal(null);
                        }}
                        style={{
                          width: '100%',
                          padding: '0.8rem 0.95rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isSelected
                            ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.1)')
                            : theme.cardAlt,
                          border: isSelected
                            ? '1.5px solid var(--primary, #10b981)'
                            : `1px solid ${theme.border}`,
                          color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          boxSizing: 'border-box',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flex: 1, minWidth: 0 }}>
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: prio.color, flexShrink: 0 }} />
                          <span style={{ fontSize: '0.86rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? 'var(--primary, #10b981)' : theme.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {prio.label}
                          </span>
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.45rem',
                            borderRadius: '999px',
                            backgroundColor: isSelected ? (isDark ? 'rgba(0,0,0,0.3)' : 'rgba(16, 185, 129, 0.15)') : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                            color: isSelected ? 'var(--primary, #10b981)' : theme.textSecondary,
                            flexShrink: 0
                          }}>
                            {prio.count} tiket
                          </span>
                        </div>
                        <div style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          border: isSelected ? '1.5px solid var(--primary, #10b981)' : `1.5px solid ${theme.borderStrong}`,
                          backgroundColor: isSelected ? 'var(--primary, #10b981)' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          boxShadow: isSelected ? '0 0 10px var(--primary-glow, rgba(16, 185, 129, 0.35))' : 'none'
                        }}>
                          {isSelected && (
                            <Check size={12} strokeWidth={3.5} color="#ffffff" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            {/* Sticky Footer */}
            <div style={{
              padding: '0.75rem 1.25rem max(1.15rem, env(safe-area-inset-bottom))',
              borderTop: `1px solid ${theme.border}`,
              backgroundColor: theme.surface,
              display: 'flex',
              gap: '0.65rem',
              width: '100%',
              boxSizing: 'border-box',
              flexShrink: 0,
              marginTop: 'auto'
            }}>
              <button
                type="button"
                onClick={() => {
                  if (activeFilterModal === 'category') {
                    setTicketCategoryFilter('all');
                  } else {
                    setTicketPriorityFilter('all');
                  }
                  setActiveFilterModal(null);
                }}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  borderRadius: '0.75rem',
                  backgroundColor: theme.cardAlt,
                  border: `1px solid ${theme.border}`,
                  color: theme.textPrimary,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setActiveFilterModal(null)}
                style={{
                  flex: 2,
                  padding: '0.75rem',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  borderRadius: '0.75rem',
                  backgroundColor: 'var(--primary, #10b981)',
                  color: '#ffffff',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px var(--primary-glow, rgba(16, 185, 129, 0.35))',
                  transition: 'all 0.15s ease'
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. DESKTOP CENTERED MODAL: STATUS PENGERJAAN TIKET */}
      {showFooterStatusMenu && selectedTicket && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 13500,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowFooterStatusMenu(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxHeight: '85vh',
              maxWidth: '520px',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: theme.surface,
              borderRadius: '1.25rem',
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: isDark ? '0 16px 48px rgba(0, 0, 0, 0.6)' : '0 12px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '1.15rem 1.35rem 0.95rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Activity size={18} style={{ color: isDark ? '#38bdf8' : '#0284c7' }} />
                  <h3 style={{
                    fontSize: '1.02rem',
                    fontWeight: 800,
                    color: theme.textPrimary,
                    letterSpacing: '-0.02em',
                    margin: 0
                  }}>
                    Status Pengerjaan Tiket
                  </h3>
                </div>
                <span style={{ fontSize: '0.73rem', color: theme.textSecondary }}>
                  Pilih status terbaru untuk tiket #{selectedTicket.ticket_number || selectedTicket.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowFooterStatusMenu(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.5rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.cardAlt,
                  color: theme.textSecondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                ✕
              </button>
            </div>

            {/* Scrollable Body: Standard Selection List */}
            <div style={{ padding: '1rem 1.15rem 1.75rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', overflowY: 'auto' }}>
              {[
                { id: 'open', label: 'Open (Baru)', desc: 'Tiket baru masuk dari merchant, menunggu respons pertama tim CS.', color: '#06b6d4' },
                { id: 'waiting_agent', label: 'Butuh Respon CS', desc: 'Merchant telah membalas, menunggu tanggapan staf CS.', color: isDark ? '#38bdf8' : '#0284c7' },
                { id: 'in_progress', label: 'Proses (In Progress)', desc: 'Sedang dalam penanganan / investigasi aktif oleh staf CS.', color: isDark ? '#fbbf24' : '#d97706' },
                { id: 'waiting_user', label: 'Tunggu User (Pending)', desc: 'CS telah membalas, menunggu tanggapan merchant (Otomatis saat membalas).', color: isDark ? '#c084fc' : '#9333ea' },
                { id: 'resolved', label: 'Selesai (Resolved)', desc: 'Kendala tuntas diselesaikan. Tiket masuk masa sanggah 7 hari sebelum ditutup.', color: isDark ? '#34d399' : '#059669' },
                { id: 'closed', label: 'Tutup (Closed)', desc: 'Tiket ditutup permanen dan diarsipkan secara Read-Only.', color: '#94a3b8' }
              ].map(st => {
                const isSelected = selectedTicket.status === st.id;
                return (
                  <div
                    key={st.id}
                    onClick={async () => {
                      setShowFooterStatusMenu(false);
                      setStatusSheetDragY(0);
                      await handleUpdateTicketStatus(selectedTicket.id, st.id);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      borderRadius: '0.95rem',
                      backgroundColor: isSelected 
                        ? (isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.07)')
                        : (isDark ? 'rgba(255, 255, 255, 0.03)' : '#f8fafc'),
                      border: isSelected 
                        ? `1.5px solid ${isDark ? '#38bdf8' : '#0284c7'}`
                        : `1px solid ${theme.border}`,
                      cursor: 'pointer',
                      transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
                      <span style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: st.color,
                        flexShrink: 0,
                        boxShadow: `0 0 10px ${st.color}55`
                      }} />
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontSize: '0.86rem',
                          fontWeight: isSelected ? 800 : 700,
                          color: isSelected ? (isDark ? '#38bdf8' : '#0284c7') : theme.textPrimary,
                          marginBottom: '0.15rem'
                        }}>
                          {st.label}
                        </div>
                        <div style={{ fontSize: '0.71rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                          {st.desc}
                        </div>
                      </div>
                    </div>

                    {/* Radio / Check Indicator */}
                    <div style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: isSelected ? `2px solid ${isDark ? '#38bdf8' : '#0284c7'}` : `2px solid ${theme.borderStrong}`,
                      backgroundColor: isSelected ? (isDark ? '#38bdf8' : '#0284c7') : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM SHEET MODAL: CANNED RESPONSES / QUICK REPLY TEMPLATES */}
      {showTemplateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 13000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowTemplateModal(false);
            setTemplateSheetDragY(0);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: `translateY(${Math.max(0, templateSheetDragY)}px)`,
              transition: isTemplateSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              maxHeight: '82vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '0.65rem 0 0 0',
              backgroundColor: theme.surface,
              borderTop: `1px solid ${theme.borderStrong}`,
              borderTopLeftRadius: '1.6rem',
              borderTopRightRadius: '1.6rem',
              boxShadow: isDark ? '0 -12px 48px rgba(0, 0, 0, 0.6)' : '0 -10px 35px rgba(0, 0, 0, 0.12)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              width: '100%',
              overflow: 'hidden'
            }}
          >
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.35rem 0 0.75rem',
                flexShrink: 0,
                cursor: isTemplateSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleTemplateSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTemplateSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTemplateSheetDragEnd}
              onMouseDown={(e) => handleTemplateSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleTemplateSheetDragMove(e.clientY)}
              onMouseUp={handleTemplateSheetDragEnd}
            >
              <div style={{
                width: '44px',
                height: '5px',
                borderRadius: '999px',
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.18)'
              }} />
            </div>

            {/* Header (Clean, draggable, without X icon, sleek & elegant styling) */}
            <div
              style={{
                padding: '0.15rem 1.25rem 0.85rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
                cursor: isTemplateSheetDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none'
              }}
              onTouchStart={(e) => handleTemplateSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleTemplateSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleTemplateSheetDragEnd}
              onMouseDown={(e) => handleTemplateSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleTemplateSheetDragMove(e.clientY)}
              onMouseUp={handleTemplateSheetDragEnd}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <h3 style={{
                  fontSize: '1rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  letterSpacing: '-0.02em',
                  margin: 0
                }}>
                  Template Balasan Cepat
                </h3>
                <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                  Pilih template untuk mengisi balasan otomatis
                </span>
              </div>

              {/* Kelola Master Button (Premium Pill, NO crude emoji, NO X icon) */}
              <button
                type="button"
                onClick={handleNavigateToTemplatesMaster}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '999px',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                  color: isDark ? '#38bdf8' : '#0284c7',
                  border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.22)'}`,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  transition: 'all 0.15s ease',
                  flexShrink: 0
                }}
                title="Buka Pengaturan Master Template"
              >
                <SlidersHorizontal size={13} strokeWidth={2.2} />
                <span>Kelola Master</span>
              </button>
            </div>

            {/* Search Bar */}
            <div style={{ padding: '0.75rem 1.25rem 0.35rem', flexShrink: 0 }}>
              <div style={{ position: 'relative', width: '100%' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#94a3b8' : '#64748b', pointerEvents: 'none' }} />
                <input
                  type="text"
                  className={`filter-search-input ${isDark ? 'dark-input' : 'light-input'}`}
                  placeholder="Cari judul, shortcut (/salam), atau isi..."
                  value={templateSearchQuery}
                  onChange={(e) => setTemplateSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 2rem 0.55rem 2.3rem',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                {templateSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setTemplateSearchQuery('')}
                    style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: isDark ? '#94a3b8' : '#64748b', cursor: 'pointer', fontSize: '0.75rem' }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Pills */}
            <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', padding: '0.4rem 1.25rem', flexShrink: 0 }}>
              {[
                { id: 'all', label: 'Semua' },
                { id: 'general', label: 'Umum' },
                { id: 'billing', label: 'Keuangan' },
                { id: 'technical', label: 'Teknis' },
                { id: 'closing', label: 'Penutupan' },
                { id: 'account', label: 'Akun' }
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTemplateCategoryFilter(cat.id)}
                  style={{
                    padding: '0.3rem 0.7rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: templateCategoryFilter === cat.id ? 800 : 600,
                    backgroundColor: templateCategoryFilter === cat.id
                      ? (isDark ? '#38bdf8' : '#0284c7')
                      : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'),
                    color: templateCategoryFilter === cat.id ? '#ffffff' : theme.textSecondary,
                    border: 'none',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Templates List */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '0.5rem 1.25rem 1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              boxSizing: 'border-box'
            }}>
              {loadingTemplates ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.8rem' }}>
                  <RefreshCw size={18} className="animate-spin" style={{ margin: '0 auto 0.4rem', display: 'block', color: '#0284c7' }} />
                  Memuat template balasan...
                </div>
              ) : cannedTemplates.filter(t => {
                if (t.is_active === false) return false;
                if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) return false;
                if (templateSearchQuery.trim()) {
                  const q = templateSearchQuery.toLowerCase();
                  return t.title?.toLowerCase().includes(q) || t.shortcut?.toLowerCase().includes(q) || t.content?.toLowerCase().includes(q);
                }
                return true;
              }).length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: theme.textMuted, fontSize: '0.8rem' }}>
                  Tidak ada template yang cocok.
                </div>
              ) : (
                cannedTemplates
                  .filter(t => {
                    if (t.is_active === false) return false;
                    if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) return false;
                    if (templateSearchQuery.trim()) {
                      const q = templateSearchQuery.toLowerCase();
                      return t.title?.toLowerCase().includes(q) || t.shortcut?.toLowerCase().includes(q) || t.content?.toLowerCase().includes(q);
                    }
                    return true;
                  })
                  .map(tmpl => (
                    <div
                      key={tmpl.id}
                      onClick={() => handleApplyTemplate(tmpl)}
                      style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#ffffff',
                        border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
                        boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.2)' : '0 2px 6px rgba(0,0,0,0.03)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <strong style={{ fontSize: '0.84rem', color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 800 }}>
                            {tmpl.title}
                          </strong>
                          {tmpl.shortcut && (
                            <span style={{
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              padding: '0.1rem 0.4rem',
                              borderRadius: '0.4rem',
                              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                              color: isDark ? '#38bdf8' : '#0284c7'
                            }}>
                              /{tmpl.shortcut}
                            </span>
                          )}
                        </div>
                        <span style={{
                          fontSize: '0.62rem',
                          textTransform: 'uppercase',
                          fontWeight: 700,
                          color: theme.textMuted
                        }}>
                          {tmpl.category}
                        </span>
                      </div>
                      <p style={{
                        margin: 0,
                        fontSize: '0.76rem',
                        color: theme.textSecondary,
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}>
                        {tmpl.content}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP CENTERED MODAL: TAMBAH / EDIT MASTER TEMPLATE */}
      {showTemplateFormModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 14000,
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => setShowTemplateFormModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: theme.surface,
              borderRadius: '1.25rem',
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: isDark ? '0 20px 60px rgba(0, 0, 0, 0.6)' : '0 15px 45px rgba(0, 0, 0, 0.15)',
              color: theme.textPrimary,
              boxSizing: 'border-box',
              overflow: 'hidden'
            }}
          >
            {/* Header with Title and Close X */}
            <div
              style={{
                padding: '1.15rem 1.35rem',
                borderBottom: `1px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: theme.cardAlt
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.1)',
                  color: isDark ? '#38bdf8' : '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Zap size={18} />
                </div>
                <div>
                  <h3 style={{
                    fontSize: '1rem',
                    fontWeight: 800,
                    color: theme.textPrimary,
                    margin: 0
                  }}>
                    {editingTemplate ? 'Edit Template Balasan' : 'Tambah Template Balasan'}
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>
                    Konfigurasi pesan standar balasan cepat CS
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplateFormModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: theme.textMuted,
                  cursor: 'pointer',
                  padding: '0.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '0.45rem'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveTemplate} style={{ padding: '1.25rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', overflowY: 'auto' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                    Judul Template <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                    {templateForm.title.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={templateForm.title}
                  onChange={e => setTemplateForm({ ...templateForm, title: e.target.value })}
                  placeholder="Contoh: Salam & Permintaan Screenshot Bukti"
                  required
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.8rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                    Shortcut
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: isDark ? '#38bdf8' : '#0284c7', fontWeight: 800, fontSize: '0.82rem' }}>
                      /
                    </span>
                    <input
                      type="text"
                      value={templateForm.shortcut}
                      onChange={e => setTemplateForm({ ...templateForm, shortcut: e.target.value.replace(/^\//, '').toLowerCase() })}
                      placeholder="salam"
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem 0.55rem 1.4rem',
                        borderRadius: '0.65rem',
                        backgroundColor: theme.cardAlt,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary, display: 'block', marginBottom: '0.3rem' }}>
                    Kategori
                  </label>
                  <DesktopCustomSelect
                    value={templateForm.category}
                    onChange={(val) => setTemplateForm({ ...templateForm, category: val })}
                    options={[
                      { value: 'general', label: 'Umum & Greeting' },
                      { value: 'billing', label: 'Keuangan & Billing' },
                      { value: 'technical', label: 'Kendala Teknis' },
                      { value: 'closing', label: 'Penutupan Tiket' },
                      { value: 'account', label: 'Akun & Keamanan' },
                    ]}
                    placeholder="Pilih Kategori..."
                    style={{ width: '100%' }}
                    triggerStyle={{
                      backgroundColor: theme.cardAlt,
                      borderColor: theme.border,
                      height: '40px'
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                  <label style={{ fontSize: '0.74rem', fontWeight: 800, color: theme.textSecondary }}>
                    Isi Template Pesan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                    Klik tag di bawah untuk sisipkan
                  </span>
                </div>

                {/* Variable Tag Inserters */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.45rem' }}>
                  {[
                    { tag: '{{merchant_name}}', label: 'Pengelola' },
                    { tag: '{{store_name}}', label: 'Merchant' },
                    { tag: '{{ticket_number}}', label: 'No Tiket' },
                    { tag: '{{agent_name}}', label: 'Staf CS' }
                  ].map(v => (
                    <button
                      key={v.tag}
                      type="button"
                      onClick={() => setTemplateForm(prev => ({ ...prev, content: prev.content + v.tag }))}
                      style={{
                        padding: '0.2rem 0.45rem',
                        borderRadius: '0.35rem',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                        border: `1px dashed ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.35)'}`,
                        color: isDark ? '#38bdf8' : '#0284c7',
                        cursor: 'pointer'
                      }}
                    >
                      + {v.tag}
                    </button>
                  ))}
                </div>

                <textarea
                  value={templateForm.content}
                  onChange={e => setTemplateForm({ ...templateForm, content: e.target.value })}
                  placeholder="Tulis draf pesan template di sini..."
                  rows={4}
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: '0.65rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    lineHeight: 1.45,
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Live Preview Box */}
              {templateForm.content.trim() && (
                <div style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.65rem',
                  backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
                  border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.2)'}`
                }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0284c7', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.2rem' }}>
                    <Eye size={12} />
                    <span>Pratinjau Teks (Variabel Terisi):</span>
                  </span>
                  <p style={{
                    margin: 0,
                    fontSize: '0.74rem',
                    color: theme.textPrimary,
                    lineHeight: 1.4,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}>
                    {templateForm.content
                      .replace(/\{\{merchant_name\}\}/gi, 'Budi Santoso')
                      .replace(/\{\{store_name\}\}/gi, 'Fauna Paradise')
                      .replace(/\{\{ticket_number\}\}/gi, '#TCK-20260915-0812')
                      .replace(/\{\{agent_name\}\}/gi, currentUser?.name || 'Staf CS')}
                  </p>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.65rem', borderTop: `1px solid ${theme.border}` }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', color: theme.textPrimary, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={templateForm.is_active}
                    onChange={e => setTemplateForm({ ...templateForm, is_active: e.target.checked })}
                  />
                  <span>Template Aktif</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowTemplateFormModal(false)}
                    style={{
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'transparent',
                      border: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingTemplate}
                    style={{
                      padding: '0.45rem 1.15rem',
                      borderRadius: '0.55rem',
                      backgroundColor: isDark ? '#38bdf8' : '#0284c7',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      opacity: savingTemplate ? 0.6 : 1
                    }}
                  >
                    {savingTemplate && <RefreshCw size={13} className="animate-spin" />}
                    <span>{editingTemplate ? 'Simpan' : 'Tambah'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* ========================================================================= */}
      {/* MODAL KONFIRMASI AKSI BANNED PERMANEN                                     */}
      {/* ========================================================================= */}
      {showModerationConfirmModal && (
        <div 
          className="animate-fade-in"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmittingModeration) {
              handleDismissBannedConfirmModal();
            }
          }}
        >
          <div 
            style={{
              width: '100%',
              maxWidth: '540px',
              borderRadius: '1.25rem',
              backgroundColor: isDark ? '#0f172a' : '#ffffff',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              boxShadow: '0 25px 65px rgba(239, 68, 68, 0.22), 0 0 0 1px rgba(239, 68, 68, 0.15)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Modal Header Bar (Professional & Elegant Enterprise Grade) */}
            <div style={{
              padding: '1.15rem 1.5rem',
              background: isDark 
                ? 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.95) 100%)' 
                : 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
              borderBottom: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(226, 232, 240, 0.9)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: 0 }}>
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '0.85rem',
                  background: isDark 
                    ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(185, 28, 28, 0.15) 100%)' 
                    : 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
                  border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.3)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ef4444',
                  boxShadow: isDark 
                    ? '0 4px 14px rgba(239, 68, 68, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.1)' 
                    : '0 4px 12px rgba(239, 68, 68, 0.15)',
                  flexShrink: 0
                }}>
                  <ShieldAlert size={22} style={{ filter: 'drop-shadow(0 2px 4px rgba(239, 68, 68, 0.3))' }} />
                </div>
              {(() => {
                const isItemConfirm = (bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned');
                return (
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.15rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                        {isItemConfirm ? 'Konfirmasi Banned Item' : 'Konfirmasi Banned Katalog'}
                      </h3>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '0.12rem 0.5rem',
                        borderRadius: '999px',
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.12)',
                        border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.25)'}`,
                        color: '#ef4444',
                        fontSize: '0.65rem',
                        fontWeight: 800,
                        letterSpacing: '0.02em',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap'
                      }}>
                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                        Permanen
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.74rem', color: theme.textSecondary, fontWeight: 500, lineHeight: 1.3 }}>
                      {isItemConfirm ? 'Penghapusan seketika & brankas forensik 90 hari (tanpa banding)' : 'Tindakan sanksi fatal, tidak dapat dibatalkan kembali'}
                    </p>
                  </div>
                );
              })()}
              </div>
            </div>

            {/* Modal Content Body */}
            {(() => {
              const isItemConfirm = (bannedConfirmModalReport?.target_type === 'item') || (moderationModalReport?.target_type === 'item') || (moderationAction === 'item_banned');
              const itemName = bannedConfirmModalReport?.item_name || bannedConfirmModalReport?.target_title || moderationModalReport?.item_name || moderationModalReport?.target_title;
              const storeTitle = bannedConfirmModalReport?.store_title || moderationModalReport?.store_title || 'Merchant Katalog';
              const storeSlug = bannedConfirmModalReport?.store_slug || moderationModalReport?.store_slug;

              return (
                <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                  {/* Target Metadata Card */}
                  <div style={{
                    padding: '0.9rem 1.1rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(30, 41, 59, 0.6)' : 'rgba(254, 242, 242, 0.65)',
                    border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.22)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {isItemConfirm ? 'Profil Item Terlapor' : 'Profil Katalog Terlapor'}
                      </span>
                      <span style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '0.4rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', fontWeight: 800, fontFamily: 'monospace' }}>
                        #{bannedConfirmModalReport?.report_number || moderationModalReport?.report_number || '-'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem' }}>
                      <div style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '0.65rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ef4444',
                        flexShrink: 0,
                        marginTop: '2px'
                      }}>
                        {isItemConfirm ? <Package size={18} /> : <Store size={18} />}
                      </div>
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.35, wordBreak: 'break-word', overflowWrap: 'break-word', letterSpacing: '-0.01em' }}>
                          {isItemConfirm ? (itemName || ('Item ID: ' + (bannedConfirmModalReport?.target_id || moderationModalReport?.target_id || '-'))) : storeTitle}
                        </div>
                        {isItemConfirm ? (
                          <div style={{ fontSize: '0.76rem', color: theme.textSecondary, lineHeight: 1.3 }}>
                            Dari Merchant: <strong>{storeTitle}</strong> {storeSlug && <span style={{ fontFamily: 'monospace' }}>({storeSlug})</span>}
                          </div>
                        ) : storeSlug && (
                          <div style={{ fontSize: '0.76rem', color: theme.textSecondary, fontFamily: 'monospace', wordBreak: 'break-all', lineHeight: 1.3 }}>
                            catavor.com/{storeSlug}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Warning List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary }}>
                      Dampak langsung dari eksekusi sanksi banned ini:
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {isItemConfirm ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Trash2 size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Soft-Delete &amp; Lenyap dari Inventaris Merchant:</strong> Item langsung dinonaktifkan dan dihapus dari etalase publik serta dashboard inventaris merchant (tidak akan tampil di tab Semua, Aktif, maupun Diarsipkan).</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <CheckCircle2 size={15} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Pemulihan Kuota &amp; Storage Seketika:</strong> Kuota item merchant langsung kembali tersedia dan beban kapasitas storage dibebaskan (0 byte terhitung untuk merchant) sehingga merchant tidak dirugikan kuotanya.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Database size={15} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Vault Forensik Kepatuhan 90 Hari (UU ITE &amp; PP 71/2019):</strong> Berkas bukti digital dan media fisik item diamankan di brankas forensik selama 90 hari sebelum pemusnahan permanen (hard-purge).</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Lock size={15} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Keputusan Final Tanpa Banding:</strong> Pemilik merchant menerima notifikasi penetapan sanksi fatal tanpa hak pengajuan banding (<em>No Right to Appeal</em>).</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Trash2 size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Purge Data Profil &amp; Item:</strong> Seluruh data item, etalase, galeri foto, dan media fisik katalog akan dihapus/dibersihkan dari platform.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Lock size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Penguncian Slug Permanen:</strong> Slug <code>{storeSlug}</code> didaftarkan ke tabel <em>blacklisted_slugs</em> dan tidak dapat didaftarkan ulang.</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.78rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                            <Globe size={15} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                            <span><strong>Respons 404 Server Publik:</strong> Pengunjung yang membuka alamat URL ini akan menerima tampilan Error 404 Default Platform.</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Acknowledgment Checkbox */}
                  <label 
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.65rem',
                      padding: '0.75rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(254, 242, 242, 0.8)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      cursor: 'pointer',
                      userSelect: 'none'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={bannedConfirmAcknowledged}
                      onChange={(e) => setBannedConfirmAcknowledged(e.target.checked)}
                      style={{ marginTop: '3px', accentColor: '#ef4444', cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: theme.textPrimary, lineHeight: 1.45 }}>
                      {isItemConfirm 
                        ? 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen pada item ini.'
                        : 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen katalog ini.'}
                    </span>
                  </label>

              {/* Modal Buttons */}
              <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.35rem' }}>
                <button
                  type="button"
                  disabled={isSubmittingModeration}
                  onClick={handleDismissBannedConfirmModal}
                  style={{
                    flex: 1,
                    padding: '0.8rem 1.15rem',
                    borderRadius: '0.75rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textSecondary,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: isSubmittingModeration ? 'not-allowed' : 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!bannedConfirmAcknowledged || isSubmittingModeration}
                  onClick={() => {
                    if (!bannedConfirmAcknowledged || isSubmittingModeration) return;
                    const reportId = moderationModalReport?.id;
                    handleDismissBannedConfirmModal();
                    if (reportId) {
                      handleUpdateReportStatus(
                        reportId,
                        moderationStatus,
                        moderationAction,
                        moderationNotes,
                        true
                      );
                    }
                  }}
                  style={{
                    flex: 1.2,
                    padding: '0.8rem 1.15rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    backgroundColor: bannedConfirmAcknowledged ? '#ef4444' : (isDark ? '#334155' : '#cbd5e1'),
                    color: bannedConfirmAcknowledged ? '#ffffff' : (isDark ? '#94a3b8' : '#64748b'),
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    whiteSpace: 'nowrap',
                    boxShadow: bannedConfirmAcknowledged ? '0 4px 18px rgba(239, 68, 68, 0.4)' : 'none',
                    transition: 'all 0.18s ease'
                  }}
                >
                  {isSubmittingModeration ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <ShieldAlert size={15} />
                  )}
                  <span>{isItemConfirm ? 'Ya, Banned & Hapus Item' : 'Ya, Banned Katalog'}</span>
                </button>
              </div>
            </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT KUPON PLATFORM */}
      {showCouponModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(6px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '520px',
            backgroundColor: theme.surface,
            borderRadius: '1.25rem',
            border: `1px solid ${theme.border}`,
            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.3)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: `1px solid ${theme.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: theme.cardAlt
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(2, 132, 199, 0.12)',
                  color: '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Tag size={18} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: theme.textPrimary }}>
                    {editingCoupon ? `Edit Kupon "${editingCoupon.code}"` : 'Tambah Kupon Baru'}
                  </h4>
                  <span style={{ fontSize: '0.74rem', color: theme.textSecondary }}>
                    Atur parameter diskon dan kuota kupon platform
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCouponModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: theme.textSecondary,
                  cursor: 'pointer',
                  padding: '0.35rem',
                  borderRadius: '0.4rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSaveCoupon} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                  Kode Kupon <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  {...buildCouponInputProps(
                    (val) => setCouponForm((prev) => ({ ...prev, code: val })),
                    { stripInvalidChars: true },
                  )}
                  required
                  disabled={!!editingCoupon}
                  value={couponForm.code}
                  placeholder="Contoh: PROMO100, GRATISPRO"
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: editingCoupon ? theme.cardAlt : theme.surface,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.85rem',
                    fontFamily: 'monospace',
                    fontWeight: 800,
                    textTransform: 'uppercase'
                  }}
                />
                <span style={{ fontSize: '0.7rem', color: theme.textSecondary, marginTop: '0.2rem', display: 'block' }}>
                  Gunakan huruf kapital, angka, garis bawah, atau strip (misal: CATAVOR50).
                </span>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                  Label / Deskripsi Kupon <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={couponForm.label}
                  onChange={(e) => setCouponForm(prev => ({ ...prev, label: e.target.value }))}
                  placeholder="Contoh: Diskon Pendaftaran Rp 50.000 Spesial UMKM"
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem'
                  }}
                />
              </div>

              {/* Tipe Diskon */}
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.45rem' }}>
                  Tipe Manfaat Kupon:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div
                    onClick={() => setCouponForm(prev => ({ ...prev, type: 'discount' }))}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: couponForm.type === 'discount' ? 'rgba(2, 132, 199, 0.1)' : theme.cardAlt,
                      border: `2px solid ${couponForm.type === 'discount' ? '#0284c7' : theme.border}`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <DollarSign size={16} color={couponForm.type === 'discount' ? '#0284c7' : theme.textSecondary} />
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: theme.textPrimary }}>Potongan Nominal</div>
                      <div style={{ fontSize: '0.68rem', color: theme.textSecondary }}>Diskon tetap Rp</div>
                    </div>
                  </div>

                  <div
                    onClick={() => setCouponForm(prev => ({ ...prev, type: 'free' }))}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '0.65rem',
                      backgroundColor: couponForm.type === 'free' ? 'rgba(16, 185, 129, 0.1)' : theme.cardAlt,
                      border: `2px solid ${couponForm.type === 'free' ? '#10b981' : theme.border}`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <Sparkles size={16} color={couponForm.type === 'free' ? '#10b981' : theme.textSecondary} />
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: theme.textPrimary }}>Gratis 100%</div>
                      <div style={{ fontSize: '0.68rem', color: theme.textSecondary }}>Bebas biaya paket</div>
                    </div>
                  </div>
                </div>
              </div>

              {couponForm.type === 'discount' && (
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                    Nominal Diskon (Rupiah) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: '0.85rem', fontSize: '0.82rem', fontWeight: 800, color: theme.textSecondary }}>
                      Rp
                    </span>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      required
                      value={couponForm.discount || ''}
                      onChange={(e) => setCouponForm(prev => ({ ...prev, discount: Number(e.target.value) }))}
                      placeholder="50000"
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem 0.65rem 2.5rem',
                        borderRadius: '0.55rem',
                        backgroundColor: theme.surface,
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        fontWeight: 700
                      }}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                    Batas Kuota Penggunaan:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.usage_limit || 0}
                    onChange={(e) => setCouponForm(prev => ({ ...prev, usage_limit: Number(e.target.value) }))}
                    placeholder="0 = Tanpa batas"
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.82rem'
                    }}
                  />
                  <span style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.2rem', display: 'block' }}>
                    Isi 0 untuk penggunaan tanpa batas kuota.
                  </span>
                </div>

                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, display: 'block', marginBottom: '0.35rem' }}>
                    Masa Berlaku Hingga:
                  </label>
                  <input
                    type="date"
                    value={couponForm.expires_at}
                    onChange={(e) => setCouponForm(prev => ({ ...prev, expires_at: e.target.value }))}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      color: theme.textPrimary,
                      fontSize: '0.82rem'
                    }}
                  />
                  <span style={{ fontSize: '0.68rem', color: theme.textSecondary, marginTop: '0.2rem', display: 'block' }}>
                    Kosongkan jika kupon berlaku selamanya.
                  </span>
                </div>
              </div>

              <CouponPlanScopePicker
                value={couponForm.applicable_plans}
                onChange={(nextPlans) => setCouponForm(prev => ({ ...prev, applicable_plans: nextPlans }))}
                plans={couponPlanOptions}
                loadingPlans={loadingCouponPlans}
                isDark={isDark}
                minTouchHeight={40}
                surfaceColor={theme.surface}
                cardAltColor={theme.cardAlt}
                borderColor={theme.border}
                textPrimaryColor={theme.textPrimary}
                textSecondaryColor={theme.textSecondary}
              />

              {/* Status Aktif */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.5rem 0' }}>
                <input
                  type="checkbox"
                  id="coupon_is_active"
                  checked={couponForm.is_active}
                  onChange={(e) => setCouponForm(prev => ({ ...prev, is_active: e.target.checked }))}
                  style={{ accentColor: '#10b981', width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="coupon_is_active" style={{ fontSize: '0.8rem', fontWeight: 700, color: theme.textPrimary, cursor: 'pointer' }}>
                  Aktifkan kupon ini langsung di sistem pendaftaran &amp; langganan
                </label>
              </div>

              {/* Modal Footer Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.65rem', borderTop: `1px solid ${theme.border}`, paddingTop: '1rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowCouponModal(false)}
                  style={{
                    padding: '0.65rem 1.15rem',
                    borderRadius: '0.55rem',
                    backgroundColor: theme.cardAlt,
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 1.35rem',
                    borderRadius: '0.55rem',
                    backgroundColor: '#0284c7',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: savingCoupon ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)'
                  }}
                >
                  {savingCoupon ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  <span>{savingCoupon ? 'Menyimpan...' : (editingCoupon ? 'Perbarui Kupon' : 'Simpan Kupon Baru')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
            color: isDark ? '#38bdf8' : '#0284c7',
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
      {showResetRekberConfirmModal && (
        <div
          onClick={() => setShowResetRekberConfirmModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            zIndex: 10050,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '0.75rem', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary }}>
                  Reset Konfigurasi Rekber Syariah?
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: theme.textSecondary }}>
                  Seluruh nomor WA partner, nama, URL resmi, logo, dan 7 template pesan per kategori akan dikembalikan ke standar resmi pabrik rekbersyariah.com.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.5rem', borderTop: `1px solid ${theme.border}` }}>
              <button
                type="button"
                onClick={() => setShowResetRekberConfirmModal(false)}
                style={{
                  padding: '0.55rem 1.1rem',
                  borderRadius: '0.55rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeResetRekberDefaults}
                disabled={savingSettings}
                style={{
                  padding: '0.55rem 1.2rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: '#d97706',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: savingSettings ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <RotateCcw size={15} />
                <span>Ya, Reset Default</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmPortalAction && (
        <div
          onClick={() => { if (!executingConfirmPortalAction) setConfirmPortalAction(null); }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            zIndex: 10060,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '0.75rem',
                backgroundColor: confirmPortalAction.tone === 'warning' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                color: confirmPortalAction.tone === 'warning' ? '#f59e0b' : '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                {confirmPortalAction.tone === 'warning' ? <AlertTriangle size={20} /> : <Trash2 size={20} />}
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: theme.textPrimary }}>
                  {confirmPortalAction.title}
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: theme.textSecondary }}>
                  {confirmPortalAction.message}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.5rem', borderTop: `1px solid ${theme.border}` }}>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={() => setConfirmPortalAction(null)}
                style={{
                  padding: '0.55rem 1.1rem',
                  borderRadius: '0.55rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: executingConfirmPortalAction ? 'not-allowed' : 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={async () => {
                  if (!confirmPortalAction) return;
                  setExecutingConfirmPortalAction(true);
                  try {
                    await confirmPortalAction.onConfirm();
                    setConfirmPortalAction(null);
                  } finally {
                    setExecutingConfirmPortalAction(false);
                  }
                }}
                style={{
                  padding: '0.55rem 1.2rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: confirmPortalAction.tone === 'warning' ? '#d97706' : '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: executingConfirmPortalAction ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  opacity: executingConfirmPortalAction ? 0.75 : 1
                }}
              >
                {executingConfirmPortalAction && <Loader2 size={14} className="animate-spin" />}
                <span>{confirmPortalAction.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </PlatformAdminShell>
  );
};

