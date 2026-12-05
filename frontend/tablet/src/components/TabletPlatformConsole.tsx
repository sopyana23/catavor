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







import { usePlatformBranding } from '../../../shared/branding/platformBranding';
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
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  LayoutDashboard,
  Store as StoreIcon,
  AlertOctagon,
  LifeBuoy,
  CreditCard,
  Radio,
  Cpu,
  Flame,
  Layers,
  History,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  RefreshCw,
  RotateCcw,
  Eye,
  Send,
  Lock,
  Unlock,
  MessageSquare,
  Tag,
  ExternalLink,
  Plus,
  Trash2,
  Check,
  X,
  User,
  UserCheck,
  UserPlus,
  Zap,
  Globe,
  TrendingUp,
  DollarSign,
  FileText,
  Copy,
  CheckCheck,
  Loader2,
  Paperclip,
  Sliders,
  Download,
  Maximize2,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Filter,
  Image as ImageIcon,
  Receipt,
  Phone,
  ShieldAlert,
  XCircle,
  Award,
  HelpCircle,
  BarChart3,
  Bot,
  Printer,
  Package,
  AlertCircle,
  Info,
  Shield,
  Star,
  Database,
  Activity,
  Play,
  Megaphone,
  Users,
  ChevronDown,
  Sparkles,
  Calendar,
  Compass,
  Target,
  Code,
  ChevronLeft,
  Utensils,
  FileCode,
  Briefcase,
  Sprout,
  PawPrint,
  ShoppingBag,
  PhoneCall,
  Link as LinkIcon,
  Upload,
  QrCode,
  EyeOff,
  SlidersHorizontal,
  Server,
  ArrowLeft,
  ImageOff,
  Power,
  Edit2,
  Percent,
  Scale,
  Building2
} from 'lucide-react';
const TabletPolicyManager = React.lazy(() => import('./TabletPolicyManager').then(m => ({ default: m.TabletPolicyManager })));
import { ErrorBoundary } from './ErrorBoundary';
import { FormattedText } from './FormattedText';
import { LazyRichTextarea as RichTextarea } from './LazyRichTextarea';
import { checkUrlSecurity, cleanDomainString } from '../utils/urlSecurity';
import { SafeImage } from './SafeImage';
import { TabletRailNav } from './TabletRailNav';
const TabletMarketIntelView = React.lazy(() => import('./TabletMarketIntelView').then(m => ({ default: m.TabletMarketIntelView })));
import { TabletMasterDetailView } from './TabletMasterDetailView';
const TabletPlatformStoresView = React.lazy(() => import('./TabletPlatformStoresView').then(m => ({ default: m.TabletPlatformStoresView })));
import { TabletSegmentedPagination } from './TabletSegmentedPagination';
const AdminRBACManagement = React.lazy(() => import('./AdminRBACManagement').then(m => ({ default: m.AdminRBACManagement })));
const AdminSafeDomainsManagement = React.lazy(() => import('./AdminSafeDomainsManagement').then(m => ({ default: m.AdminSafeDomainsManagement })));
const MFASettingsView = React.lazy(() => import('./MFASettingsView').then(m => ({ default: m.MFASettingsView })));
const TabletConnectedDevicesView = React.lazy(() => import('./TabletConnectedDevicesView').then(m => ({ default: m.TabletConnectedDevicesView })));
const AutomationConsole = React.lazy(() => import('../../../shared/automation/AutomationConsole').then(m => ({ default: m.AutomationConsole })));
const AdminMonetizationConsole = React.lazy(() => import('../../../shared/monetization/AdminMonetizationConsole').then(m => ({ default: m.AdminMonetizationConsole })));
const AdminSubscriptionPlansConsole = React.lazy(() => import('../../../shared/subscription/AdminSubscriptionPlansConsole').then(m => ({ default: m.AdminSubscriptionPlansConsole })));
const AdminBroadcastConsole = React.lazy(() => import('../../../shared/broadcast/AdminBroadcastConsole').then(m => ({ default: m.AdminBroadcastConsole })));
const PlatformBrandingConsole = React.lazy(() => import('../../../shared/branding/PlatformBrandingConsole').then(m => ({ default: m.PlatformBrandingConsole })));
const AdminCompanyProfileConsole = React.lazy(() => import('../../../shared/company/AdminCompanyProfileConsole').then(m => ({ default: m.AdminCompanyProfileConsole })));
const AdminFaqMasterConsole = React.lazy(() => import('../../../shared/faq/AdminFaqMasterConsole').then(m => ({ default: m.AdminFaqMasterConsole })));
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
import { broadcastAuthEvent } from '../utils/authSync';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { PlatformNotificationBell } from '../../../shared/finance/PlatformNotificationBell';
import {
  interpolateCannedTemplate,
  resolveTicketMessageCount,
  resolveTicketStoreTitle,
  SUPPORT_TEMPLATE_CATEGORIES,
} from '../../../shared/support/supportHelpers';

export const REKBER_FACTORY_DEFAULTS: Record<string, string> = {
  rekber_template_physical: "Halo *{store_title}*, saya berminat membeli produk berikut:\n\n*Produk:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_general: "Halo *{store_title}*, saya berminat membeli produk berikut:\n\n*Produk:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_food: "Halo *{store_title}*, saya ingin memesan menu kuliner berikut:\n\n*Menu:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi secara aman menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})*.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_digital: "Halo *{store_title}*, saya ingin membeli item digital berikut:\n\n*Item:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* agar file dan lisensi terlindungi secara aman.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_service: "Halo *{store_title}*, saya ingin memesan layanan jasa berikut:\n\n*Layanan:* {item_name}\n*Tarif:* {item_price}\n\nSaya ingin bertransaksi menggunakan perlindungan escrow *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman selama masa pengerjaan.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_plant: "Halo *{store_title}*, saya ingin membeli tanaman berikut:\n\n*Tanaman:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan perlindungan *Rekening Bersama Syariah ({rekber_website_domain})* agar dana aman hingga tanaman tiba dalam kondisi segar.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
  rekber_template_fauna: "Halo *{store_title}*, saya berminat membeli / mengadopsi hewan berikut:\n\n*Satwa/Hewan:* {item_name}\n*Harga:* {item_price}\n\nSaya ingin bertransaksi menggunakan layanan *Rekening Bersama Syariah ({rekber_website_domain})* dengan proteksi garansi hidup & kesehatan saat tiba.\n\nMohon bantuannya untuk memproses pesanan ini melalui website {rekber_website_url} atau hubungi WhatsApp Admin Rekber Syariah di *+{rekber_wa_number}* agar dapat dibuatkan grup transaksi bersama.\n\nTerima kasih.",
};

const TICKET_STATUS_OPTIONS: TabletSelectOption[] = [
  { value: 'open', label: 'Open', badge: 'Baru', badgeBg: 'rgba(59, 130, 246, 0.15)', badgeColor: '#3b82f6', description: 'Tiket baru menunggu respon' },
  { value: 'in_progress', label: 'In Progress', badge: 'Proses', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeColor: '#f59e0b', description: 'Sedang ditangani staf pengelola' },
  { value: 'waiting_user', label: 'Waiting User', badge: 'Menunggu', badgeBg: 'rgba(139, 92, 246, 0.15)', badgeColor: '#8b5cf6', description: 'Menunggu tanggapan dari merchant' },
  { value: 'resolved', label: 'Resolved', badge: 'Selesai', badgeBg: 'rgba(16, 185, 129, 0.15)', badgeColor: '#10b981', description: 'Kendala berhasil diselesaikan' },
  { value: 'closed', label: 'Closed', badge: 'Tutup', badgeBg: 'rgba(100, 116, 139, 0.15)', badgeColor: '#64748b', description: 'Tiket telah ditutup permanen' },
];

const TICKET_PRIORITY_OPTIONS: TabletSelectOption[] = [
  { value: 'urgent', label: 'Urgent', badge: 'Mendesak', badgeBg: 'rgba(239, 68, 68, 0.15)', badgeColor: '#ef4444', description: 'Kendala fatal / sistematis' },
  { value: 'high', label: 'High', badge: 'Tinggi', badgeBg: 'rgba(249, 115, 22, 0.15)', badgeColor: '#f97316', description: 'Prioritas penanganan tinggi' },
  { value: 'medium', label: 'Medium', badge: 'Sedang', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeColor: '#f59e0b', description: 'Kendala operasional umum' },
  { value: 'low', label: 'Low', badge: 'Rendah', badgeBg: 'rgba(16, 185, 129, 0.15)', badgeColor: '#10b981', description: 'Pertanyaan atau konsultasi' },
];

const TICKET_CATEGORY_OPTIONS: TabletSelectOption[] = [
  { value: 'all', label: 'Semua Kategori' },
  { value: 'billing', label: 'Keuangan & Langganan', description: 'Pertanyaan tagihan atau aktivasi Pro' },
  { value: 'technical', label: 'Kendala Teknis & Bug', description: 'Masalah akses atau error aplikasi' },
  { value: 'catalog_help', label: 'Bantuan Katalog & Produk', description: 'Panduan upload item atau varian' },
  { value: 'account', label: 'Akun & Keamanan', description: 'Reset password atau keamanan toko' },
  { value: 'general', label: 'Pertanyaan Umum', description: 'Konsultasi fitur dan informasi umum' },
];

const TICKET_PRIORITY_FILTER_OPTIONS: TabletSelectOption[] = [
  { value: 'all', label: 'Semua Prioritas' },
  { value: 'urgent', label: 'Urgent', badge: 'Mendesak', badgeBg: 'rgba(239, 68, 68, 0.15)', badgeColor: '#ef4444' },
  { value: 'high', label: 'High', badge: 'Tinggi', badgeBg: 'rgba(249, 115, 22, 0.15)', badgeColor: '#f97316' },
  { value: 'medium', label: 'Medium', badge: 'Sedang', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeColor: '#f59e0b' },
  { value: 'low', label: 'Low', badge: 'Rendah', badgeBg: 'rgba(16, 185, 129, 0.15)', badgeColor: '#10b981' },
];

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
    textMuted: isDark ? '#64748b' : '#94a3b8',
    primary: 'var(--primary, #0284c7)',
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
    if (['market_intel', 'market-intel', 'intel', 'intelligence', 'riset', 'b2b'].includes(t)) return 'market_intel';
    if (['monetization', 'iklan', 'ads', 'google'].includes(t)) return 'monetization';
    if (['policies', 'policy', 'kebijakan', 'legal', 'settings', 'setting', 'terms', 'aturan'].includes(t)) return 'policies';
    if (['branding', 'logo', 'logos', 'favicon', 'identitas'].includes(t)) return 'branding';
    if (['master-data', 'master_data', 'domains', 'safe_domains', 'whitelist', 'domain', 'master', 'masters', 'templates', 'canned', 'faq', 'faqs', 'company', 'perusahaan', 'contact', 'kontak'].includes(t)) return 'master-data';
    if (['audit', 'logs', 'activity', 'jejak'].includes(t)) return 'audit';
    if (['security', 'sessions', 'devices', 'account', 'keamanan', 'perangkat'].includes(t)) return 'security';
    return 'dashboard';
  }, []);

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
    canAccessBroadcast,
    canAccessAutomation,
    canAccessMonetization,
    canManageSystemSettings,
    canAccessMasterData,
    canAccessSettingsRead,
    canAccessAudit,
    canAccessMarketIntel,
    canReplySupport,
    canManageOrders: canManageFinance,
    canManagePaymentSettings,
    canManageCoupons,
  } = caps;
  const canManageReports = canAccessCompliance && (caps.isSuperAdmin || hasPermission(currentUser, 'compliance:reports:manage'));
  const canSendBroadcast = canAccessBroadcast;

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

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [broadcastSubView, setBroadcastSubView] = useState<string>('list');

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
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
  onLogoutRef.current = onLogout;
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const tokenRef = useRef(token);
  tokenRef.current = token;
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
    const activeToken = tokenRef.current || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '');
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
    loadPlatformStats();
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

  // =========================================================================
  // SUB-VIEW: REPORTS (Kepatuhan & Laporan Pelanggaran)
  // =========================================================================
  const [reports, setReports] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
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
  const [actionReason, setActionReason] = useState('');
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
        return 'Satwa';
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
  reportsFilterRef.current = reportsFilter;
  const reportsTargetFilterRef = useRef(reportsTargetFilter);
  reportsTargetFilterRef.current = reportsTargetFilter;
  const debouncedReportsSearchRef = useRef(debouncedReportsSearch);
  debouncedReportsSearchRef.current = debouncedReportsSearch;

  // Server-side fetch compliance reports list
  const fetchReports = useCallback(async (
    page = 1,
    status = reportsFilterRef.current,
    target = reportsTargetFilterRef.current,
    search = debouncedReportsSearchRef.current
  ) => {
    if (!token) return;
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
      fetchReports(1, reportsFilter, reportsTargetFilter, debouncedReportsSearch);
    }
  }, [activeView, token, reportsFilter, reportsTargetFilter, debouncedReportsSearch, fetchReports]);

  // Fetch full report detail including multi-reporter evidence timeline & prior review history
  useEffect(() => {
    if (!selectedReportId || !token || activeView !== 'reports') {
      return;
    }
    let isCancelled = false;
    const fetchReportDetail = async () => {
      setSelectedReportDetailLoading(true);
      try {
        const res = await authFetch(`/api/admin/reports/${selectedReportId}`, {
          credentials: 'include'
        });
        if (res.ok && !isCancelled) {
          const d = await res.json();
          const rep = d.data;
          setSelectedReportDetail(rep);
          setReportActiveEvidence(d.active_reports || d.active_evidence || []);
          setReportPriorHistory(d.history_reports || d.prior_history || []);

          if (rep) {
            setModerationStatus(rep.status === 'pending' ? 'investigating' : rep.status);
            setModerationAction(rep.action_taken || 'none');
            setActionReason(rep.admin_notes || '');
          }
        }
      } catch (err: any) {
        if (!isCancelled && err?.message !== 'UNAUTHORIZED') {
          // Graceful handling
        }
      } finally {
        if (!isCancelled) setSelectedReportDetailLoading(false);
      }
    };

    fetchReportDetail();
    return () => { isCancelled = true; };
  }, [selectedReportId, token, authFetch, activeView]);

  const handleUpdateReportStatus = async (
    reportId: number,
    status: string,
    actionTaken: string = 'none',
    notes?: string,
    applyEnforcement: boolean = true
  ) => {
    setIsSubmittingModeration(true);
    try {
      const res = await authFetch(`/api/admin/reports/${reportId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status,
          action_taken: actionTaken,
          admin_notes: notes || actionReason || 'Tindakan penertiban oleh staf pengelola tablet',
          apply_enforcement: applyEnforcement
        })
      });
      if (res.ok) {
        showToast(`Tindakan moderasi (${status}) berhasil diterapkan!`, 'success');
        setShowModerationConfirmModal(false);
        setBannedConfirmModalReport(null);
        setBannedConfirmAcknowledged(false);
        await fetchReports(reportsPagination.page);
        loadPlatformStats();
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
    const text = `[PERINGATAN RESMI KEPATUHAN CATAVOR]\nKasus: ${caseId}\nTarget: ${entityName} (${storeName})\nKategori: ${reason}\nCatatan: ${actionReason || rep.description || 'Pemeriksaan kepatuhan etalase'}\nStatus: ${moderationStatus.toUpperCase()}\nTindakan: ${moderationAction}\nTanggal: ${new Date().toLocaleString('id-ID')}`;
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
      .filter(([_, count]) => count > 0)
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
  useEffect(() => {
    const current = ticketPriorityFilter === 'urgent' ? 'urgent' : supportFilter;
    if (current !== 'all' && dynamicTicketStatusOptions.length > 1) {
      if (!dynamicTicketStatusOptions.some(o => o.value === current)) {
        handleTabletTriageFilterChange('all');
      }
    }
  }, [dynamicTicketStatusOptions, supportFilter, ticketPriorityFilter]);

  useEffect(() => {
    if (ticketCategoryFilter !== 'all' && dynamicTicketCategoryOptions.length > 1) {
      if (!dynamicTicketCategoryOptions.some(o => o.value === ticketCategoryFilter)) {
        setTicketCategoryFilter('all');
      }
    }
  }, [dynamicTicketCategoryOptions, ticketCategoryFilter]);

  useEffect(() => {
    if (ticketPriorityFilter !== 'all' && dynamicTicketPriorityOptions.length > 1) {
      if (!dynamicTicketPriorityOptions.some(o => o.value === ticketPriorityFilter)) {
        setTicketPriorityFilter('all');
      }
    }
  }, [dynamicTicketPriorityOptions, ticketPriorityFilter]);

  // Support helpers
  const getTicketStatusMeta = useCallback((status: string) => {
    switch (status) {
      case 'open':
      case 'waiting_agent':
        return {
          label: 'Open (Baru)',
          shortLabel: 'Baru',
          color: '#06b6d4',
          bg: 'rgba(6, 182, 212, 0.12)',
          border: 'rgba(6, 182, 212, 0.3)'
        };
      case 'in_progress':
        return {
          label: 'Sedang Diproses',
          shortLabel: 'Diproses',
          color: '#f59e0b',
          bg: 'rgba(245, 158, 11, 0.12)',
          border: 'rgba(245, 158, 11, 0.3)'
        };
      case 'waiting_user':
        return {
          label: 'Menunggu Merchant',
          shortLabel: 'Tunggu Merchant',
          color: '#a855f7',
          bg: 'rgba(168, 85, 247, 0.12)',
          border: 'rgba(168, 85, 247, 0.3)'
        };
      case 'resolved':
        return {
          label: 'Terselesaikan',
          shortLabel: 'Selesai',
          color: '#10b981',
          bg: 'rgba(16, 185, 129, 0.12)',
          border: 'rgba(16, 185, 129, 0.3)'
        };
      case 'closed':
        return {
          label: 'Ditutup Permanen',
          shortLabel: 'Ditutup',
          color: '#94a3b8',
          bg: 'rgba(100, 116, 139, 0.15)',
          border: 'rgba(100, 116, 139, 0.3)'
        };
      default:
        return {
          label: String(status || 'OPEN').toUpperCase(),
          shortLabel: String(status || 'OPEN').toUpperCase(),
          color: 'var(--primary)',
          bg: 'rgba(59, 130, 246, 0.12)',
          border: 'rgba(59, 130, 246, 0.3)'
        };
    }
  }, []);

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
      fetchTickets(1);
    }
  }, [activeView, supportFilter, ticketCategoryFilter, ticketPriorityFilter, ticketSlaFilter, ticketAssignedFilter, debouncedTicketSearch, resolvedTimeRangeFilter, fetchTickets]);

  // Periodic Presence Heartbeat (12s < 35s TTL, only when Support view is active)
  useEffect(() => {
    if (!selectedTicketId || activeView !== 'support' || !token || !canAccessSupport) {
      setActivePresences([]);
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
            setActivePresences(presJson.presences || presJson.data || []);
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
  }, [token, authFetch, showToast]);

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

  // Global Real-Time SSE listener for Tablet Admin Console (without reconnect on ticket/finance switch or token rotation)
  useEffect(() => {
    if (!hasSseToken || (!canAccessSupport && !canReadOrders)) {
      setSseStatus('idle');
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
            onLogout?.();
            return;
          }
          if (
            ev === 'ticket_created' ||
            ev === 'ticket_reply_from_user' ||
            ev === 'ticket_status_updated' ||
            ev === 'ticket_internal_note_added'
          ) {
            fetchTicketsRef.current?.(ticketsPageRef.current);
            loadPlatformStats();
            const activeId = selectedTicketIdRef.current;
            if (activeId && tk && (tk.ticket_id === activeId || tk.id === activeId)) {
              fetchTicketDetailRef.current?.(activeId);
            }
          } else if (ev === 'notification' && notif) {
            setPlatformNotifRefreshSignal((n) => n + 1);
            if ((notif.category === 'KEUANGAN' || notif.link_sub_tab === 'finance') && canReadOrders) {
              showToast(`${notif.title}: ${notif.message}`, 'success');
              tabletOrderPageRefreshRef.current?.();
              loadPlatformStats();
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
    try {
      const res = await authFetch(`/api/admin/support/tickets/${selectedTicketId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        const statusMeta = getTicketStatusMeta(status);
        showToast(`Status tiket diperbarui ke: ${statusMeta.label}`);
        fetchTicketDetail(selectedTicketId);
        fetchTickets(ticketsPagination.page);
        loadPlatformStats();
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Gagal memperbarui status tiket', 'error');
      }
    } catch {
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
        showToast(`Prioritas tiket diubah ke ${priority.toUpperCase()}`);
        fetchTicketDetail(ticketId);
        fetchTickets(ticketsPagination.page);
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
  tabletOrderPageRefreshRef.current = orderPage.refresh;
  orderPageProvidesTotals.current = activeView === 'finance' && financeSubTab === 'orders' && !orderPage.keyword;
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
  const describeSubscriptionOrder = useCallback((o: any) => {
    const rawStatus = (o?.payment_status || o?.status || 'pending').toLowerCase();
    const isPending = rawStatus === 'pending' || rawStatus === 'pending_payment' || rawStatus === 'pending_verification';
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
          color: '#38bdf8',
          bg: 'rgba(56, 189, 248, 0.14)',
          border: 'rgba(56, 189, 248, 0.35)'
        }
        : configType === 'manual_qris'
          ? {
            key: 'manual_qris' as const,
            label: 'QRIS MERCHANT MANUAL',
            shortLabel: 'QRIS Manual',
            modeDesc: 'Verifikasi Bukti Scan QRIS Statis (Nominal Pas)',
            color: '#a78bfa',
            bg: 'rgba(139, 92, 246, 0.14)',
            border: 'rgba(139, 92, 246, 0.35)'
          }
          : configType === 'coupon_free'
            ? {
              key: 'coupon_free' as const,
              label: 'KUPON GRATIS 100%',
              shortLabel: 'Kupon Gratis',
              modeDesc: 'Bebas Biaya Tagihan (Rp 0)',
              color: '#10b981',
              bg: 'rgba(16, 185, 129, 0.14)',
              border: 'rgba(16, 185, 129, 0.35)'
            }
            : {
              key: 'manual_bank' as const,
              label: 'TRANSFER BANK MANUAL',
              shortLabel: 'Transfer Bank',
              modeDesc: 'Verifikasi Mutasi Rekening & Kode Unik',
              color: '#f59e0b',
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
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.14)',
          border: 'rgba(239, 68, 68, 0.38)'
        }
        : rawStatus === 'pending_verification'
          ? {
            label: 'MENUNGGU VERIFIKASI BUKTI',
            shortLabel: 'Verifikasi Bukti',
            color: '#38bdf8',
            bg: 'rgba(56, 189, 248, 0.15)',
            border: 'rgba(56, 189, 248, 0.35)'
          }
          : isGatewayAwaitingCustomer
            ? {
              label: 'MENUNGGU PEMBAYARAN DI AULAA',
              shortLabel: 'Menunggu Aulaa',
              color: '#f59e0b',
              bg: 'rgba(245, 158, 11, 0.15)',
              border: 'rgba(245, 158, 11, 0.35)'
            }
            : isPending
              ? {
                label: 'MENUNGGU PEMBAYARAN',
                shortLabel: 'Pending Bayar',
                color: '#f59e0b',
                bg: 'rgba(245, 158, 11, 0.15)',
                border: 'rgba(245, 158, 11, 0.35)'
              }
          : isActive
            ? {
              label: 'LUNAS & PAKET AKTIF',
              shortLabel: 'Aktif / Lunas',
              color: '#10b981',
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
                  color: '#ef4444',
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
                    color: '#ef4444',
                    bg: 'rgba(239, 68, 68, 0.15)',
                    border: 'rgba(239, 68, 68, 0.35)'
                  };

    const planCode = (o?.plan_code || o?.plan_name || o?.plan || 'pro').toLowerCase();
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
    const rejectionReasonText = (o?.rejection_reason || '').trim();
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
      rejectionReason: rejectionReasonText,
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
  }, [googleSettings.payment_qris_manual_merchant, googleSettings.payment_bank_name, googleSettings.payment_bank_account]);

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
      void refreshCouponPlanOptions();
    }
  }, [token, refreshCouponPlanOptions]);

  const fetchOrders = orderPage.refresh;
  useEffect(() => {
    if (activeView === 'finance') fetchSettings();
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
        savedQrisImageRef.current = resolvedQris.finalUrl;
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
  // SUB-VIEW: MONETIZATION (AdSense & GA4)
  // =========================================================================
  const [monetizationSubTab, setMonetizationSubTab] = useState<'adsense' | 'analytics'>('adsense');

  useEffect(() => {
    if ((activeView === 'monetization' && canAccessMonetization) || (activeView === 'master-data' && canAccessMasterData && canManageSystemSettings)) {
      fetchSettings();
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
  useEffect(() => {
    if (templateCategoryFilter !== 'all' && templateCategoryOptions.length > 1) {
      const exists = templateCategoryOptions.some(opt => opt.value === templateCategoryFilter);
      if (!exists) {
        setTemplateCategoryFilter('all');
      }
    }
  }, [templateCategoryOptions, templateCategoryFilter]);

  useEffect(() => {
    if (activeView === 'master-data' && masterSubTab === 'templates') {
      fetchCannedTemplates(templatePage, debouncedTemplateSearch, templateCategoryFilter, templateLimit, true);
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
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(false);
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
  }, [token, authFetch, auditLimit, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, auditPage]);

  useEffect(() => {
    if (activeView === 'audit' && canAccessAudit) {
      fetchAuditLogs(auditPage);
    }
  }, [activeView, canAccessAudit, auditPage, auditCategoryFilter, auditRoleFilter, debouncedAuditSearch, fetchAuditLogs]);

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
  const roleInfo = getRoleBadge(currentUser?.platform_role || (currentUser?.is_superadmin ? 'superadmin' : 'admin'));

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
      width: '100vw',
      height: '100vh',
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
          padding: '0.65rem 1.25rem',
          borderRadius: '999px',
          backgroundColor: toast.type === 'success' ? '#10b981' : '#ef4444',
          color: '#ffffff',
          fontSize: '0.85rem',
          fontWeight: 700,
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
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
      {showRejectModal && (() => {
        const targetOrd = selectedOrder || orders.find(o => o.id === selectedOrderId);
        const rDesc = targetOrd ? describeSubscriptionOrder(targetOrd) : null;
        return (
          <div style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}>
            <div style={{
              width: '100%',
              maxWidth: '500px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)'
            }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 0.45rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={18} color="#ef4444" />
                <span>Tolak / Batalkan Pesanan #{rDesc ? rDesc.orderNumber : selectedOrderId}</span>
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 0.85rem 0', lineHeight: 1.45 }}>
                {rDesc
                  ? `Anda akan menolak pesanan paket ${rDesc.planLabel} dari toko ${rDesc.storeName} (${rDesc.configBadge.label}). Tuliskan alasan penolakan agar merchant dapat menindaklanjuti:`
                  : 'Tuliskan alasan penolakan bukti pembayaran agar merchant dapat mengunggah bukti valid.'}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.75rem' }}>
                {[
                  'Bukti pembayaran tidak terbaca / buram',
                  'Nominal mutasi tidak sesuai tagihan',
                  'Dana belum masuk ke rekening / QRIS platform',
                  'Transaksi duplikat / kedaluwarsa'
                ].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReason(preset)}
                    style={{
                      padding: '0.32rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      backgroundColor: rejectionReason === preset ? 'rgba(239, 68, 68, 0.16)' : 'var(--bg-deep)',
                      color: rejectionReason === preset ? '#ef4444' : 'var(--text-secondary)',
                      border: `1px solid ${rejectionReason === preset ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-light)'}`,
                      cursor: 'pointer'
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                required
                rows={3}
                value={rejectionReason}
                onChange={e => setRejectionReason(e.target.value)}
                placeholder="Contoh: Bukti transfer tidak jelas / nominal tidak sesuai / nama pengirim berbeda"
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  boxSizing: 'border-box',
                  outline: 'none',
                  marginBottom: '1.15rem'
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectionReason('');
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={actionLoadingOrder}
                  onClick={() => {
                    if (selectedOrderId) {
                      handleUpdateOrderStatus(selectedOrderId, 'rejected', rejectionReason.trim() || 'Ditolak oleh Admin Keuangan');
                    }
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.25rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    backgroundColor: '#ef4444',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    whiteSpace: 'nowrap',
                    cursor: actionLoadingOrder ? 'not-allowed' : 'pointer'
                  }}
                >
                  Tolak Pesanan
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Official Invoice Receipt Modal (Finance Tab Printable Voucher) */}
      {selectedReceiptOrder && (() => {
        const recDesc = describeSubscriptionOrder(selectedReceiptOrder);
        return (
          <div style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}>
            <div style={{
              width: '100%',
              maxWidth: '580px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              padding: '2rem',
              boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem'
            }}>
              {/* Printable Receipt Area */}
              <div id="catavor-invoice-receipt" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px dashed var(--border-light)', paddingBottom: '1rem' }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#10b981', letterSpacing: '0.05em' }}>
                      CATAVOR PLATFORM &bull; TANDA TERIMA RESMI
                    </div>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 900, margin: '0.25rem 0 0 0' }}>
                      Rincian Transaksi Langganan
                    </h2>
                  </div>
                  <div style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    backgroundColor: recDesc.statusMeta.bg,
                    color: recDesc.statusMeta.color,
                    border: `1px solid ${recDesc.statusMeta.border}`,
                    fontSize: '0.72rem',
                    fontWeight: 900
                  }}>
                    {recDesc.statusMeta.label}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.85rem', fontSize: '0.82rem' }}>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Nomor Invoice</div>
                    <div style={{ fontWeight: 800, fontFamily: 'monospace' }}>#{recDesc.orderNumber}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Tanggal Transaksi</div>
                    <div style={{ fontWeight: 700 }}>{selectedReceiptOrder.created_at ? new Date(selectedReceiptOrder.created_at).toLocaleDateString('id-ID', { dateStyle: 'long' }) : '-'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Katalog Merchant Penerima</div>
                    <div style={{ fontWeight: 800 }}>{recDesc.storeName}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Pelanggan / Pemilik</div>
                    <div style={{ fontWeight: 700 }}>{recDesc.customerName}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Paket Langganan</div>
                    <div style={{ fontWeight: 800, color: '#10b981' }}>{recDesc.planLabel}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)' }}>Konfigurasi Pembayaran</div>
                    <div style={{ fontWeight: 800, color: recDesc.configBadge.color }}>{recDesc.configBadge.label}</div>
                  </div>
                </div>

                <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Tagihan Akhir</span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#10b981' }}>
                      {recDesc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${recDesc.finalAmount.toLocaleString('id-ID')}`}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                    Saluran: {recDesc.subChannelLabel}
                    {recDesc.gatewayRef ? ` • Ref: ${recDesc.gatewayRef}` : ''}
                    {recDesc.uniqueCode > 0 && recDesc.configType === 'manual_bank' ? ` • Kode Unik: +Rp ${recDesc.uniqueCode}` : ''}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid var(--border-light)', paddingTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedReceiptOrder(null)}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.25rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Printer size={15} />
                  <span>Cetak Tanda Terima</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CS Canned Template Macro Selector Modal */}
      {showCannedModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0,0,0,0.65)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '600px',
            maxHeight: '80vh',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '1.25rem',
            border: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px rgba(0,0,0,0.5)'
          }}>
            <div style={{
              padding: '1rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>Template Respon Cepat CS</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                  Pilih makro jawaban untuk disisipkan langsung ke balasan tiket
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCannedModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {cannedTemplates.filter(tmpl => tmpl.is_active !== false).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  Belum ada template balasan CS aktif terdaftar
                </div>
              ) : (
                cannedTemplates.filter(tmpl => tmpl.is_active !== false).map(tmpl => (
                  <div
                    key={tmpl.id}
                    onClick={() => handleInsertCannedTemplate(tmpl.content)}
                    style={{
                      padding: '0.85rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary)' }}>
                        {tmpl.title} {(tmpl.shortcut || tmpl.shortcut_code) && `(/${tmpl.shortcut || tmpl.shortcut_code})`}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '0.1rem 0.4rem', borderRadius: '4px', backgroundColor: 'var(--bg-card)' }}>
                        {tmpl.category?.toUpperCase() || 'UMUM'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                      {tmpl.content}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compliance Banned Confirmation Modal (Tablet Form-Factor Centered Panel) */}
      {showModerationConfirmModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmittingModeration) {
              setShowModerationConfirmModal(false);
              setBannedConfirmModalReport(null);
              setBannedConfirmAcknowledged(false);
            }
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              borderRadius: '1.25rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.5), 0 0 30px rgba(239, 68, 68, 0.15)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxSizing: 'border-box'
            }}
          >
            {(() => {
              const activeRep = bannedConfirmModalReport || selectedReportDetail || reports.find(r => r.id === selectedReportId);
              const isItemConfirm = (activeRep?.target_type === 'item') || (moderationAction === 'item_banned');
              const itemName = activeRep?.item_name || activeRep?.target_title;
              const storeTitle = activeRep?.store_title || activeRep?.target_store_name || 'Toko Katalog';
              const storeSlug = activeRep?.store_slug || activeRep?.target_store_slug;

              return (
                <>
                  {/* Modal Header Bar */}
                  <div
                    style={{
                      padding: '1.15rem 1.35rem',
                      borderBottom: '1px solid var(--border-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      backgroundColor: 'rgba(239, 68, 68, 0.05)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '0.75rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ef4444',
                          flexShrink: 0
                        }}
                      >
                        <ShieldAlert size={22} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                            {isItemConfirm ? 'Konfirmasi Banned Item' : 'Konfirmasi Banned Katalog'}
                          </h3>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '0.12rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: 'rgba(239, 68, 68, 0.15)',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              color: '#ef4444',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              textTransform: 'uppercase'
                            }}
                          >
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                            Permanen
                          </span>
                        </div>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {isItemConfirm
                            ? 'Penghapusan seketika & brankas forensik 90 hari (tanpa banding)'
                            : 'Tindakan sanksi fatal, tidak dapat dibatalkan kembali'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Modal Body */}
                  <div
                    style={{
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      overflowY: 'auto',
                      flex: 1
                    }}
                  >
                    {/* Target Metadata Card */}
                    <div
                      style={{
                        padding: '0.9rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.55rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {isItemConfirm ? 'Profil Item Terlapor' : 'Profil Katalog Terlapor'}
                        </span>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '0.35rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.12)',
                            color: '#ef4444',
                            fontWeight: 800,
                            fontFamily: 'monospace'
                          }}
                        >
                          #{activeRep?.report_number || `RPT-${activeRep?.id || '-'}`}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '0.6rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ef4444',
                            flexShrink: 0,
                            marginTop: '2px'
                          }}
                        >
                          {isItemConfirm ? <Package size={17} /> : <StoreIcon size={17} />}
                        </div>

                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.35, wordBreak: 'break-word' }}>
                            {isItemConfirm ? (itemName || (`Item ID: ${activeRep?.target_id || '-'}`)) : storeTitle}
                          </div>

                          {isItemConfirm ? (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                              Dari Toko: <strong>{storeTitle}</strong> {storeSlug && <span style={{ fontFamily: 'monospace' }}>({storeSlug})</span>}
                            </div>
                          ) : storeSlug && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                              catavor.com/{storeSlug}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Impact Warning List */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Dampak langsung dari eksekusi sanksi banned ini:
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {isItemConfirm ? (
                          <>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Trash2 size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Soft-Delete & Lenyap dari Inventaris Toko:</strong> Item langsung dinonaktifkan dan dihapus dari etalase publik serta dashboard merchant.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <CheckCircle2 size={14} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Pemulihan Kuota & Storage Seketika:</strong> Kuota item toko langsung kembali tersedia dan kapasitas storage dibebaskan (0 byte terhitung).</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Database size={14} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Vault Forensik Kepatuhan 90 Hari (UU ITE & PP 71/2019):</strong> Berkas bukti digital dan media fisik item diamankan selama 90 hari sebelum pemusnahan permanen.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Lock size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Keputusan Final Tanpa Banding:</strong> Pemilik toko menerima notifikasi penetapan sanksi fatal tanpa hak pengajuan banding.</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Trash2 size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Purge Data Profil & Produk:</strong> Seluruh data produk, etalase, galeri foto, dan media fisik katalog akan dihapus/dibersihkan dari platform.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Lock size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
                              <span><strong>Penguncian Slug Permanen:</strong> Slug <code style={{ wordBreak: 'break-all' }}>{storeSlug}</code> didaftarkan ke tabel <em>blacklisted_slugs</em> dan tidak dapat didaftarkan ulang.</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              <Globe size={14} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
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
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        cursor: 'pointer',
                        userSelect: 'none'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={bannedConfirmAcknowledged}
                        onChange={(e) => setBannedConfirmAcknowledged(e.target.checked)}
                        style={{ marginTop: '3px', accentColor: '#ef4444', width: '16px', height: '16px', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                        {isItemConfirm
                          ? 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen pada item ini.'
                          : 'Saya telah memeriksa bukti investigasi dan mengonfirmasi tindakan Banned Permanen katalog ini.'}
                      </span>
                    </label>
                  </div>

                  {/* Modal Footer Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      padding: '1rem 1.25rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)'
                    }}
                  >
                    <button
                      type="button"
                      disabled={isSubmittingModeration}
                      onClick={() => {
                        setShowModerationConfirmModal(false);
                        setBannedConfirmModalReport(null);
                        setBannedConfirmAcknowledged(false);
                      }}
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0.65rem 1rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-secondary)',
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
                        const reportId = activeRep?.id;
                        setShowModerationConfirmModal(false);
                        if (reportId) {
                          handleUpdateReportStatus(
                            reportId,
                            moderationStatus,
                            moderationAction,
                            actionReason,
                            true
                          );
                        }
                      }}
                      style={{
                        flex: 1.35,
                        minHeight: '44px',
                        padding: '0.65rem 1rem',
                        borderRadius: '0.65rem',
                        border: 'none',
                        backgroundColor: bannedConfirmAcknowledged ? '#ef4444' : 'var(--bg-muted, #64748b)',
                        color: '#ffffff',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        cursor: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        boxShadow: bannedConfirmAcknowledged ? '0 4px 16px rgba(239, 68, 68, 0.35)' : 'none',
                        opacity: (!bannedConfirmAcknowledged || isSubmittingModeration) ? 0.6 : 1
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
                </>
              );
            })()}
          </div>
        </div>
      )}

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
        height: '100vh',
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
        <div style={{ flex: 1, height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
          {/* TAB 1: DASHBOARD (RINGKASAN EKSEKUTIF) */}
          {activeView === 'dashboard' && (
            <div style={{ padding: '1.5rem', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>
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
                            <AlertOctagon size={20} color="#ef4444" />
                            <div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ef4444' }}>
                                {pendingReportsCount} Laporan Kepatuhan Baru
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                Dugaan komoditas terlarang / pelanggaran etalase
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSwitchView('reports')}
                            style={{
                              padding: '0.4rem 0.85rem',
                              borderRadius: '0.55rem',
                              border: 'none',
                              backgroundColor: '#ef4444',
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
                            <LifeBuoy size={20} color="#f59e0b" />
                            <div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b' }}>
                                {urgentTicketsCount} Tiket CS Prioritas Mendesak
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                Kendala transaksi atau teknis merchant
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSwitchView('support')}
                            style={{
                              padding: '0.4rem 0.85rem',
                              borderRadius: '0.55rem',
                              border: 'none',
                              backgroundColor: '#f59e0b',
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
                            <CreditCard size={20} color="#10b981" />
                            <div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#10b981' }}>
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
                              padding: '0.4rem 0.85rem',
                              borderRadius: '0.55rem',
                              border: 'none',
                              backgroundColor: '#10b981',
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
                    <CheckCircle2 size={18} color="#10b981" />
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#10b981' }}>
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
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <StoreIcon size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {metrics.active_stores || metrics.total_stores || 0}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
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
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <AlertOctagon size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: pendingReportsCount > 0 ? '#ef4444' : 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {pendingReportsCount}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: pendingReportsCount > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 600 }}>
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
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <LifeBuoy size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: urgentTicketsCount > 0 ? '#f59e0b' : 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {actionRequiredTicketsCount}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: urgentTicketsCount > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: 600 }}>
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
                        <div style={{ width: '36px', height: '36px', borderRadius: '0.6rem', backgroundColor: 'rgba(16, 185, 129, 0.12)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <CreditCard size={18} />
                        </div>
                      </div>
                      <div style={{ fontSize: '1.85rem', fontWeight: 900, color: pendingOrdersCount > 0 ? '#10b981' : 'var(--text-primary)', marginBottom: '0.25rem' }}>
                        {pendingOrdersCount}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: pendingOrdersCount > 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 600 }}>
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
                          ? '#f59e0b'
                          : '#10b981';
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
                          ? '#10b981'
                          : sseStatus === 'reconnecting'
                            ? '#f59e0b'
                            : '#38bdf8';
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
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#10b981', marginTop: '0.2rem' }}>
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
                        { key: 'staff', label: 'Staf & Role RBAC', desc: 'Penugasan hak akses tim', icon: ShieldCheck, color: '#8b5cf6', visible: canAccessRBAC },
                        { key: 'stores', label: 'Direktori Merchant', desc: 'Audit & kepatuhan katalog', icon: StoreIcon, color: '#3b82f6', visible: canAccessCompliance },
                      ]
                    },
                    {
                      id: 'operasional',
                      label: 'Operasional',
                      items: [
                        { key: 'reports', label: 'Kepatuhan & Laporan', desc: 'Investigasi komoditas ilegal', icon: AlertOctagon, color: '#ef4444', visible: canAccessCompliance },
                        { key: 'support', label: 'Bantuan CS', desc: 'Respon tiket merchant', icon: LifeBuoy, color: '#06b6d4', visible: canAccessSupport },
                        { key: 'finance', label: 'Keuangan & Billing', desc: 'Verifikasi aktivasi paket Pro', icon: CreditCard, color: '#10b981', visible: canAccessFinance },
                        { key: 'broadcast', label: 'Siaran Broadcast', desc: 'Kirim notifikasi masal', icon: Radio, color: '#ec4899', visible: canAccessBroadcast },
                      ]
                    },
                    {
                      id: 'pertumbuhan',
                      label: 'Pertumbuhan & Mesin',
                      items: [
                        { key: 'market_intel', label: 'Riset Pasar B2B', desc: 'Tren Hype & Demand Gap', icon: TrendingUp, color: '#10b981', visible: canAccessMarketIntel },
                        { key: 'monetization', label: 'Monetisasi & Iklan', desc: 'Google AdSense & GA4', icon: DollarSign, color: '#eab308', visible: canAccessMonetization },
                        { key: 'automation', label: 'Mesin Otomatisasi', desc: 'Status bot & scheduler', icon: Cpu, color: '#f97316', visible: canAccessAutomation },
                      ]
                    },
                    {
                      id: 'sistem',
                      label: 'Master & Keamanan',
                      items: [
                        { key: 'master-data', label: 'Master & Konten', desc: 'Profil PT, branding, FAQ, 7 kebijakan, rekber, domain & CS', icon: Layers, color: '#10b981', visible: canAccessMasterData || canManageSystemSettings },
                        { key: 'audit', label: 'Audit Trail', desc: 'Log aktivitas forensik sistem', icon: History, color: '#64748b', visible: canAccessAudit },
                        { key: 'security', label: 'Keamanan & Sesi', desc: 'MFA & perangkat terhubung akun ini', icon: Lock, color: '#0ea5e9', visible: true },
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
            />
</React.Suspense>
          )}

          {/* TAB 3: REPORTS (KEPATUHAN & LAPORAN) */}
          {activeView === 'reports' && canAccessCompliance && (
            <TabletMasterDetailView
              title="Kepatuhan & Laporan Masyarakat"
              subtitle={`${reportsPagination.total || reports.length} antrean laporan pelanggaran`}
              selectedId={selectedReportId}
              onClearSelection={() => {
                setSelectedReportId(null);
                setSelectedReportDetail(null);
              }}
              hideHeaderTitle={true}
              masterPane={
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--bg-deep)' }}>
                  {/* Quick Metrics Bar (2x2 Touch Grid for Tablet Master Pane) */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: '0.45rem',
                    padding: '0.65rem 0.75rem',
                    backgroundColor: 'var(--bg-card)',
                    borderBottom: '1px solid var(--border-light)'
                  }}>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Menunggu</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f59e0b' }}>
                        {reportMetrics ? reportMetrics.pending : reports.filter(r => r.status === 'pending').length}
                      </span>
                    </div>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Investigasi</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#38bdf8' }}>
                        {reportMetrics ? reportMetrics.investigating : reports.filter(r => r.status === 'investigating' || r.status === 'in_review').length}
                      </span>
                    </div>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sanksi Aktif</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f43f5e' }}>
                        {reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter(r => (r.status === 'action_taken' || (r.action_taken && r.action_taken !== 'none')) && r.status !== 'banned' && r.action_taken !== 'catalog_banned').length}
                      </span>
                    </div>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: '#ef4444', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Banned</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#ef4444' }}>
                        {reportMetrics ? (reportMetrics.banned || 0) : reports.filter(r => r.status === 'banned' || r.action_taken === 'catalog_banned').length}
                      </span>
                    </div>
                  </div>

                  {/* Search and Filters Section */}
                  <div style={{ padding: '0.65rem 0.75rem', borderBottom: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {/* Search Input Box */}
                    <div style={{ position: 'relative', width: '100%' }}>
                      <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
                      <input
                        type="text"
                        placeholder="Cari tiket (#RPT-...), toko, item, email..."
                        value={reportsSearchQuery}
                        onChange={(e) => setReportsSearchQuery(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem 0.75rem 0.5rem 2.2rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          fontSize: '0.76rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    {/* Standardized Dropdown Filters for Tablet Reports */}
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: '180px', flex: 1 }}>
                        <TabletCustomSelect
                          value={reportsFilter}
                          onChange={(val) => setReportsFilter(val as any)}
                          options={reportStatusOptions}
                          icon={<ShieldAlert size={14} />}
                          placeholder="Filter Status Laporan"
                          ariaLabel="Filter Status Laporan"
                          variant="compact"
                          menuWidth={240}
                        />
                      </div>

                      <div style={{ minWidth: '150px', flexShrink: 0 }}>
                        <TabletCustomSelect
                          value={reportsTargetFilter}
                          onChange={(val) => setReportsTargetFilter(val as any)}
                          options={reportTargetOptions}
                          icon={<Layers size={14} />}
                          placeholder="Filter Target"
                          ariaLabel="Filter Target Laporan"
                          variant="compact"
                          menuWidth={180}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Master List of Reports */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {reportsLoading ? (
                      <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
                        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>Memuat antrean laporan...</div>
                      </div>
                    ) : reports.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                        <ShieldCheck size={36} color="#10b981" style={{ margin: '0 auto 0.5rem' }} />
                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>Tidak Ada Laporan Ditemukan</div>
                        <div style={{ fontSize: '0.74rem', marginTop: '0.25rem' }}>
                          {reportsSearchQuery ? 'Tidak ada laporan yang sesuai dengan kata kunci pencarian.' : 'Seluruh toko dan item mematuhi aturan kepatuhan platform.'}
                        </div>
                      </div>
                    ) : (
                      reports.map(rep => {
                        const isSelected = selectedReportId === rep.id;
                        const isCatalog = rep.target_type === 'catalog' || rep.target_type === 'store';
                        const isItemBanned = rep.status === 'banned' || rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned';

                        const statusBadgeMap: Record<string, { label: string; bg: string; text: string; border: string }> = {
                          pending: { label: 'Menunggu', bg: 'rgba(245, 158, 11, 0.12)', text: '#f59e0b', border: 'rgba(245, 158, 11, 0.3)' },
                          investigating: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.12)', text: '#38bdf8', border: 'rgba(56, 189, 248, 0.3)' },
                          in_review: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.12)', text: '#38bdf8', border: 'rgba(56, 189, 248, 0.3)' },
                          re_review: { label: 'Revisi Masuk', bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981', border: 'rgba(16, 185, 129, 0.35)' },
                          action_taken: { label: 'Ditindak', bg: 'rgba(244, 63, 94, 0.12)', text: '#f43f5e', border: 'rgba(244, 63, 94, 0.3)' },
                          banned: { label: 'Banned', bg: 'rgba(239, 68, 68, 0.15)', text: '#ef4444', border: 'rgba(239, 68, 68, 0.45)' },
                          dismissed: { label: 'Ditolak', bg: 'rgba(148, 163, 184, 0.12)', text: '#64748b', border: 'rgba(148, 163, 184, 0.25)' },
                          resolved: { label: 'Selesai', bg: 'rgba(16, 185, 129, 0.12)', text: '#10b981', border: 'rgba(16, 185, 129, 0.3)' }
                        };
                        const currentBadge = (rep.status === 'banned' || rep.action_taken === 'catalog_banned')
                          ? statusBadgeMap.banned
                          : (statusBadgeMap[rep.status] || statusBadgeMap.pending);

                        const hasAction = rep.action_taken && rep.action_taken !== 'none';
                        const actionLabel = rep.action_taken === 'item_banned'
                          ? 'Item Dibanned'
                          : rep.action_taken === 'item_needs_fix'
                            ? 'Perlu Perbaikan'
                            : (rep.action_taken === 'item_locked' || rep.action_taken === 'item_hidden')
                              ? 'Item Dikunci'
                              : rep.action_taken === 'catalog_suspended'
                                ? 'Katalog Dibekukan'
                                : rep.action_taken === 'catalog_banned'
                                  ? 'Katalog Dibanned'
                                  : rep.action_taken === 'warning_issued'
                                    ? 'Diberi Peringatan'
                                    : rep.action_taken === 'item_restored'
                                      ? 'Item Dipulihkan'
                                      : (rep.action_taken || '');

                        return (
                          <div
                            key={rep.id}
                            onClick={() => setSelectedReportId(rep.id)}
                            style={{
                              padding: '0.75rem',
                              borderRadius: '0.75rem',
                              backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-card)',
                              border: isSelected
                                ? '1.5px solid var(--primary)'
                                : isItemBanned
                                  ? '1px solid rgba(239, 68, 68, 0.4)'
                                  : rep.status === 're_review'
                                    ? '1px solid rgba(16, 185, 129, 0.5)'
                                    : rep.status === 'pending'
                                      ? '1px solid rgba(245, 158, 11, 0.35)'
                                      : '1px solid var(--border-light)',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.4rem',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            {/* Card Meta Row: Ticket, Target pill, Status */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                <span style={{
                                  fontFamily: 'monospace',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  backgroundColor: 'var(--bg-deep)',
                                  padding: '0.12rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  {rep.report_number || `#RPT-${rep.id}`}
                                </span>
                                <span style={{
                                  fontSize: '0.6rem',
                                  fontWeight: 800,
                                  padding: '0.12rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                                  color: isCatalog ? '#a855f7' : '#0284c7',
                                  border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`
                                }}>
                                  {isCatalog ? 'PROFIL' : 'ITEM'}
                                </span>
                                {!isCatalog && (
                                  <span style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 700,
                                    padding: '0.12rem 0.4rem',
                                    borderRadius: '0.35rem',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid var(--border-light)'
                                  }}>
                                    {formatCatalogType(rep.item_type || rep.fauna?.product_type)}
                                  </span>
                                )}
                              </div>

                              <span style={{
                                padding: '0.15rem 0.45rem',
                                borderRadius: '999px',
                                fontSize: '0.64rem',
                                fontWeight: 800,
                                backgroundColor: currentBadge.bg,
                                color: currentBadge.text,
                                border: `1px solid ${currentBadge.border}`
                              }}>
                                {currentBadge.label}
                              </span>
                            </div>

                            {/* Entity Title & Icon */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <div style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '0.45rem',
                                backgroundColor: 'var(--bg-deep)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                {isCatalog ? <StoreIcon size={14} color="var(--primary)" /> : <Package size={14} color="var(--primary)" />}
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{
                                  fontSize: '0.82rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}>
                                  {isCatalog
                                    ? (rep.store_title || rep.target_store_name || `Katalog /${rep.store_slug || rep.target_store_id}`)
                                    : (rep.item_name || rep.target_item_title || 'Item Produk')}
                                </div>
                                <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  /{rep.store_slug || rep.target_store_slug || '-'}
                                </div>
                              </div>
                            </div>

                            {/* Violation Reason & Action Pill */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                              <span style={{
                                padding: '0.15rem 0.4rem',
                                borderRadius: '0.35rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: '#ef4444',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}>
                                <ShieldAlert size={11} color="#ef4444" />
                                <span>{rep.reason_label || rep.reason_category || 'Pelanggaran'}</span>
                              </span>

                              {hasAction && (
                                <span style={{
                                  padding: '0.15rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(244, 63, 94, 0.12)',
                                  border: `1px solid ${rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(244, 63, 94, 0.25)'}`,
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  color: rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned' ? '#ef4444' : '#f43f5e'
                                }}>
                                  {actionLabel}
                                </span>
                              )}
                            </div>

                            {/* Re-review indicator if active */}
                            {rep.status === 're_review' && (
                              <div style={{
                                padding: '0.3rem 0.45rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                border: '1px solid rgba(16, 185, 129, 0.25)',
                                fontSize: '0.66rem',
                                color: '#10b981',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}>
                                <RefreshCw size={11} color="#10b981" />
                                <span>Toko mengajukan revisi</span>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Tablet Segmented Pagination Controls */}
                  <TabletSegmentedPagination
                    currentPage={reportsPagination.page}
                    totalPages={reportsPagination.total_pages}
                    totalRecords={reportsPagination.total}
                    pageSize={reportsPagination.limit}
                    isLoading={reportsLoading}
                    onPageChange={(newPage) => {
                      fetchReports(newPage, reportsFilter, reportsTargetFilter, debouncedReportsSearch);
                    }}
                  />
                </div>
              }
              detailPane={
                !selectedReportId ? (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    padding: '2rem',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                  }}>
                    <ShieldCheck size={48} color="#10b981" style={{ marginBottom: '0.75rem', opacity: 0.8 }} />
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                      Pilih Laporan untuk Moderasi
                    </h3>
                    <p style={{ fontSize: '0.78rem', maxWidth: '360px', margin: 0, lineHeight: 1.5 }}>
                      Pilih salah satu laporan pelanggaran dari daftar di sebelah kiri untuk memeriksa bukti forensik dan mengeksekusi sanksi penegakan kepatuhan.
                    </p>
                  </div>
                ) : selectedReportDetailLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem', color: 'var(--text-muted)' }}>
                    <RefreshCw size={32} className="animate-spin" color="var(--primary)" style={{ marginBottom: '0.75rem' }} />
                    <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>Memuat rincian laporan & rekam jejak...</div>
                  </div>
                ) : (() => {
                  const activeRep = selectedReportDetail || reports.find(r => r.id === selectedReportId);
                  if (!activeRep) return null;
                  const isCatalog = activeRep.target_type === 'catalog' || activeRep.target_type === 'store';

                  const itemOptions: TabletSelectOption[] = [
                    { value: 'none', label: 'Tanpa Sanksi Otomatis', description: 'Catat temuan investigasi & perbarui status tanpa sanksi otomatis', badge: 'CATATAN', badgeColor: '#64748b' },
                    { value: 'warning_issued', label: 'Terbitkan Peringatan Resmi', description: 'Kirim surat peringatan resmi kepatuhan ke pengelola', badge: 'PERINGATAN', badgeColor: '#f59e0b' },
                    { value: 'item_needs_fix', label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki', description: 'Sembunyikan dari publik, izinkan pengelola mengedit data untuk diajukan ulang', badge: 'PERLU EDIT', badgeColor: '#f59e0b' },
                    { value: 'item_locked', label: 'Nonaktifkan & Kunci: Pelanggaran Kebijakan Keras', description: 'Sembunyikan & kunci edit (read-only) karena indikasi pelanggaran berat', badge: 'TERKUNCI', badgeColor: '#ef4444' },
                    { value: 'item_banned', label: 'Blokir atau Hapus Item (Banned Permanen)', description: 'Hapus permanen dari etalase & pulihkan kuota pengelola seketika', badge: 'BANNED ITEM', badgeColor: '#ef4444' },
                    { value: 'item_restored', label: 'Pulihkan / Aktifkan Item', description: 'Item dipulihkan dan dapat kembali diakses publik', badge: 'AKTIF', badgeColor: '#10b981' },
                    ...(canSuspendStores ? [
                      { value: 'catalog_suspended', label: 'Bekukan / Suspend Profil Katalog', description: 'Seluruh etalase profil katalog dibekukan sementara', badge: 'SUSPEND', badgeColor: '#dc2626' },
                      { value: 'catalog_banned', label: 'Blokir / Banned Permanen Profil Katalog', description: 'Tutup akses publik profil katalog dan akun pemilik permanen', badge: 'BANNED', badgeColor: '#b91c1c' },
                      { value: 'catalog_reactivated', label: 'Pulihkan / Aktifkan Profil Katalog', description: 'Cabut status penangguhan dan buka kembali etalase profil katalog', badge: 'PULIHKAN', badgeColor: '#10b981' },
                    ] : [])
                  ];

                  const catalogOptions: TabletSelectOption[] = [
                    { value: 'none', label: 'Tanpa Sanksi Otomatis', description: 'Catat temuan investigasi & perbarui status tanpa sanksi otomatis', badge: 'CATATAN', badgeColor: '#64748b' },
                    { value: 'warning_issued', label: 'Terbitkan Peringatan Resmi', description: 'Kirim surat peringatan resmi kepatuhan ke pengelola', badge: 'PERINGATAN', badgeColor: '#f59e0b' },
                    ...(canSuspendStores ? [
                      { value: 'catalog_suspended', label: 'Bekukan / Suspend Profil Katalog', description: 'Seluruh etalase profil katalog dibekukan sementara dari publik', badge: 'SUSPEND', badgeColor: '#dc2626' },
                      { value: 'catalog_banned', label: 'Blokir / Banned Permanen Profil Katalog', description: 'Tutup akses publik profil katalog dan akun pemilik permanen', badge: 'BANNED', badgeColor: '#b91c1c' },
                      { value: 'catalog_reactivated', label: 'Pulihkan / Aktifkan Profil Katalog', description: 'Cabut status penangguhan dan buka kembali etalase profil katalog', badge: 'PULIHKAN', badgeColor: '#10b981' },
                    ] : [])
                  ];

                  return (
                    <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto' }}>
                      {/* Section 1: Entity Profile & Evidence Card */}
                      <div style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        {/* Meta Row: Target pill + item type + ticket # + Public inspect button */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span style={{
                              fontSize: '0.66rem',
                              fontWeight: 800,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '0.45rem',
                              backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                              color: isCatalog ? '#a855f7' : '#0284c7',
                              border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.3)' : 'rgba(14, 165, 233, 0.3)'}`
                            }}>
                              {isCatalog ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                            </span>
                            {!isCatalog && (
                              <span style={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                padding: '0.2rem 0.55rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(14, 165, 233, 0.12)',
                                color: '#0284c7',
                                border: '1px solid rgba(14, 165, 233, 0.25)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}>
                                <Tag size={11} />
                                {formatCatalogType(activeRep.item_type || activeRep.fauna?.product_type || activeRep.product_type)}
                              </span>
                            )}
                            <span style={{
                              fontFamily: 'monospace',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: 'var(--text-secondary)',
                              backgroundColor: 'var(--bg-deep)',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '0.45rem',
                              border: '1px solid var(--border-light)'
                            }}>
                              {activeRep.report_number || `#RPT-${activeRep.id}`}
                            </span>
                          </div>

                          {activeRep.store_slug && (
                            <a
                              href={`/${activeRep.store_slug}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '0.55rem',
                                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                color: 'var(--primary)',
                                border: '1px solid rgba(59, 130, 246, 0.25)',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                textDecoration: 'none'
                              }}
                            >
                              <ExternalLink size={13} />
                              <span>Inspeksi Publik</span>
                            </a>
                          )}
                        </div>

                        {/* Entity Title */}
                        <div>
                          <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                            Entitas Terlapor
                          </div>
                          <div style={{
                            fontSize: '1rem',
                            fontWeight: 800,
                            color: 'var(--text-primary)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.45rem',
                            lineHeight: 1.35
                          }}>
                            {isCatalog ? (
                              <>
                                <StoreIcon size={18} style={{ color: '#a855f7', flexShrink: 0, marginTop: '2px' }} />
                                <span>{activeRep.store_title || activeRep.target_store_name || `Katalog /${activeRep.store_slug || activeRep.target_store_id}`}</span>
                              </>
                            ) : (
                              <>
                                <Package size={18} style={{ color: '#0ea5e9', flexShrink: 0, marginTop: '2px' }} />
                                <span>{activeRep.item_name || activeRep.target_item_title || 'Item Tanpa Nama'}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Details Grid */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(2, 1fr)',
                          gap: '0.65rem 1rem',
                          padding: '0.85rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Profil Bisnis / Usaha</span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                              {activeRep.store_title || activeRep.target_store_name || activeRep.store_slug || 'Katalog'}
                            </span>
                          </div>
                          {!isCatalog ? (
                            <div>
                              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Jenis / Tipe Katalog</span>
                              <span style={{
                                fontSize: '0.74rem',
                                fontWeight: 800,
                                color: '#0284c7',
                                backgroundColor: 'rgba(14, 165, 233, 0.1)',
                                padding: '0.12rem 0.5rem',
                                borderRadius: '0.4rem',
                                border: '1px solid rgba(14, 165, 233, 0.25)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}>
                                <Tag size={11} />
                                {formatCatalogType(activeRep.item_type || activeRep.fauna?.product_type || activeRep.product_type)}
                              </span>
                            </div>
                          ) : (
                            <div>
                              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Jenis Entitas</span>
                              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                Profil Katalog Lengkap
                              </span>
                            </div>
                          )}
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Kategori Pelanggaran</span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f43f5e', wordBreak: 'break-word', lineHeight: 1.3 }}>
                              {activeRep.reason_label || activeRep.reason_category || 'Lainnya'}
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Status Peninjauan</span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {formatReportStatusLabel(activeRep.status)}
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Email Pelapor</span>
                            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                              {activeRep.reporter_email || '-'}
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Alamat IP Pelapor</span>
                            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                              {activeRep.reporter_ip || '-'}
                            </span>
                          </div>
                        </div>

                        {/* Evidence Quote */}
                        {(activeRep.description || activeRep.details) && (
                          <div style={{
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(244, 63, 94, 0.06)',
                            border: '1px solid rgba(244, 63, 94, 0.2)'
                          }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#f43f5e', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <AlertCircle size={13} />
                              <span>Kutipan Barang Bukti & Keluhan Pelapor:</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.5, fontStyle: 'italic' }}>
                              "{activeRep.description || activeRep.details}"
                            </p>
                          </div>
                        )}

                        {/* Evidence Attachment Image Preview (only rendered when evidence exists) */}
                        {activeRep.evidence_image_url && (
                          <div style={{ marginTop: '0.25rem' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                              Lampiran Berkas / Foto Barang Bukti:
                            </div>
                            <div style={{ width: '120px', height: '120px', borderRadius: '0.65rem', overflow: 'hidden' }}>
                              <SafeImage
                                src={activeRep.evidence_image_url}
                                alt="Bukti Laporan"
                                emptyLabel="Tidak Ada Bukti"
                                emptySubLabel="Foto belum dilampirkan"
                                errorLabel="Foto Rusak"
                                errorSubLabel="Tidak terbaca"
                                showLabel={false}
                                compact={false}
                                objectFit="cover"
                                onPreview={() => {
                                  if (activeRep.evidence_image_url) {
                                    openDocumentPreview({
                                      file_url: activeRep.evidence_image_url,
                                      file_name: `Bukti_Laporan_${activeRep.report_number || `#RPT-${activeRep.id}`}.jpg`
                                    });
                                  }
                                }}
                                title="Klik untuk melihat pratinjau bukti"
                              />
                            </div>
                          </div>
                        )}

                        {/* Multi-Reporter Active Evidence Timeline */}
                        {reportActiveEvidence && reportActiveEvidence.length > 0 && (
                          <div style={{
                            padding: '0.85rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.06)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <AlertTriangle size={14} />
                                <span>{reportActiveEvidence.length} Laporan Lain untuk Entitas Ini</span>
                              </div>
                              <span style={{ fontSize: '0.62rem', padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', fontWeight: 800 }}>
                                KASUS JAMAK
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              Pengguna lain juga melaporkan entitas ini. Menindak kasus ini akan otomatis memperbarui seluruh laporan terkait.
                            </p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              {reportActiveEvidence.map((ae: any, idx: number) => (
                                <div key={ae.id || idx} style={{
                                  padding: '0.6rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.2rem'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {ae.report_number || `#RPT-${ae.id}`}
                                    </span>
                                    <span style={{ color: 'var(--text-muted)' }}>
                                      {ae.created_at ? new Date(ae.created_at).toLocaleString('id-ID') : '-'}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f43f5e' }}>
                                    {ae.reason_label || ae.reason_category}
                                  </div>
                                  {ae.description && (
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.35 }}>
                                      "{ae.description}"
                                    </div>
                                  )}
                                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                                    Pelapor: {ae.reporter_email || ae.reporter_ip || 'Anonim'}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Prior Review History Ledger */}
                        {reportPriorHistory && reportPriorHistory.length > 0 && (
                          <div style={{
                            padding: '0.85rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(14, 165, 233, 0.06)',
                            border: '1px solid rgba(14, 165, 233, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem'
                          }}>
                            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0284c7', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Clock size={14} />
                              <span>Rekam Jejak Peninjauan Terdahulu ({reportPriorHistory.length})</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                              Entitas ini pernah dilaporkan dan diselesaikan sebelumnya:
                            </p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              {reportPriorHistory.map((ph: any, pidx: number) => (
                                <div key={ph.id || pidx} style={{
                                  padding: '0.55rem 0.65rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  fontSize: '0.7rem',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.2rem'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {ph.report_number || `#RPT-${ph.id}`} • Status: <strong style={{ color: ph.status === 'dismissed' ? '#94a3b8' : (ph.status === 'action_taken' ? '#f43f5e' : '#10b981') }}>{formatReportStatusLabel(ph.status)}</strong>
                                    </span>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                                      {ph.reviewed_at ? new Date(ph.reviewed_at).toLocaleDateString('id-ID') : '-'}
                                    </span>
                                  </div>
                                  {ph.action_taken && ph.action_taken !== 'none' && (
                                    <div style={{ fontSize: '0.68rem', color: '#f43f5e', fontWeight: 700 }}>
                                      Sanksi Diterapkan: {formatReportActionLabel(ph.action_taken)}
                                    </div>
                                  )}
                                  {ph.admin_notes && (
                                    <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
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
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Clock size={16} style={{ color: '#f59e0b' }} />
                            <span>Status Peninjauan Laporan</span>
                          </h4>
                          <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Tentukan status progres investigasi laporan kepatuhan ini.
                          </p>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.55rem' }}>
                          {[
                            { value: 'investigating', label: 'Investigasi Aktif', color: '#f59e0b', desc: 'Audit berjalan & verifikasi' },
                            { value: 'action_taken', label: 'Sanksi Ditindak', color: '#f43f5e', desc: 'Sanksi sementara/peringatan' },
                            { value: 'banned', label: 'Banned Permanen', color: '#ef4444', desc: 'Blokir permanen katalog/item' },
                            { value: 'resolved', label: 'Selesai & Pulih', color: '#10b981', desc: 'Kasus tuntas tanpa sanksi' },
                            { value: 'dismissed', label: 'Ditolak (Dismiss)', color: '#64748b', desc: 'Laporan tidak valid/palsu' }
                          ].map(opt => {
                            const isSelected = moderationStatus === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setModerationStatus(opt.value);
                                  if (opt.value === 'banned') {
                                    if (isCatalog) {
                                      setModerationAction('catalog_banned');
                                    } else {
                                      setModerationAction('item_banned');
                                    }
                                  } else if (opt.value === 'action_taken') {
                                    if (isCatalog && (moderationAction === 'none' || moderationAction === 'catalog_banned' || moderationAction === 'catalog_reactivated')) {
                                      setModerationAction('catalog_suspended');
                                    } else if (!isCatalog && (moderationAction === 'none' || moderationAction === 'item_banned' || moderationAction === 'item_restored')) {
                                      setModerationAction('item_locked');
                                    }
                                  } else if (opt.value === 'resolved') {
                                    if (isCatalog && (moderationAction === 'catalog_suspended' || moderationAction === 'catalog_banned')) {
                                      setModerationAction('catalog_reactivated');
                                    } else if (!isCatalog && (moderationAction === 'item_locked' || moderationAction === 'item_needs_fix' || moderationAction === 'item_banned')) {
                                      setModerationAction('item_restored');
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
                                  padding: '0.65rem 0.75rem',
                                  borderRadius: '0.65rem',
                                  border: isSelected ? `2px solid ${opt.color}` : '1px solid var(--border-light)',
                                  backgroundColor: isSelected ? 'var(--bg-deep)' : 'transparent',
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.2rem',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: isSelected ? opt.color : 'var(--text-primary)' }}>
                                    {opt.label}
                                  </span>
                                  {isSelected && <CheckCircle2 size={14} style={{ color: opt.color }} />}
                                </div>
                                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                                  {opt.desc}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Section 3: Tindakan Penegakan Sistem (Real-time Enforcement) */}
                      <div style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <ShieldAlert size={16} style={{ color: '#f43f5e' }} />
                            <span>Tindakan Penegakan Sistem (Real-time Enforcement)</span>
                          </h4>
                          <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Sistem akan secara instan mengubah status database katalog/item dan mencatat audit trail.
                          </p>
                        </div>

                        <TabletCustomSelect
                          value={moderationAction}
                          onChange={(val) => {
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
                          }}
                          options={isCatalog ? catalogOptions : itemOptions}
                          ariaLabel="Pilih Tindakan Penegakan Sistem"
                          triggerStyle={{
                            minHeight: '44px',
                            backgroundColor: 'var(--bg-deep)'
                          }}
                        />

                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(59, 130, 246, 0.06)',
                          border: '1px solid rgba(59, 130, 246, 0.2)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem'
                        }}>
                          <Info size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                            Eksekusi sanksi bersifat seketika (instan). Pemilik toko akan melihat status item/katalog terbarui di portal mereka.
                          </span>
                        </div>
                      </div>

                      {/* Section 4: Catatan Kepatuhan & Audit (Admin Notes) */}
                      <div style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <FileText size={16} style={{ color: '#0ea5e9' }} />
                            <span>Catatan Kepatuhan & Audit (Admin Notes)</span>
                          </h4>
                          <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Dokumentasikan temuan investigasi, nomor tiket referensi, atau alasan keputusan untuk audit internal.
                          </p>
                        </div>

                        <textarea
                          rows={3}
                          value={actionReason}
                          onChange={e => setActionReason(e.target.value)}
                          placeholder="Tuliskan temuan audit, riwayat kontak penjual, alasan sanksi atau dasar penolakan laporan..."
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.65rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-primary)',
                            fontSize: '0.82rem',
                            boxSizing: 'border-box',
                            outline: 'none',
                            fontFamily: 'inherit',
                            lineHeight: 1.5,
                            resize: 'vertical'
                          }}
                        />

                        {activeRep.reviewed_by && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <User size={12} />
                            <span>Terakhir ditinjau oleh Admin ID: <strong>{activeRep.reviewed_by}</strong></span>
                            {activeRep.reviewed_at && (
                              <span>pada {new Date(activeRep.reviewed_at).toLocaleDateString('id-ID')}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Section 5: Action Execution Buttons */}
                      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center', paddingBottom: '0.5rem' }}>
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
                              setBannedConfirmModalReport(activeRep);
                              setBannedConfirmAcknowledged(false);
                              setShowModerationConfirmModal(true);
                            } else {
                              handleUpdateReportStatus(
                                activeRep.id,
                                moderationStatus,
                                moderationAction,
                                actionReason,
                                true
                              );
                            }
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0 1.35rem',
                            borderRadius: '0.65rem',
                            border: 'none',
                            backgroundColor: !canManageReports ? (isDark ? '#334155' : '#94a3b8') : '#f43f5e',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                            cursor: (isSubmittingModeration || !canManageReports) ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            boxShadow: !canManageReports ? 'none' : '0 3px 12px rgba(244, 63, 94, 0.3)',
                            opacity: (isSubmittingModeration || !canManageReports) ? 0.7 : 1
                          }}
                        >
                          {isSubmittingModeration ? (
                            <RefreshCw size={15} className="animate-spin" />
                          ) : (
                            <ShieldCheck size={16} />
                          )}
                          <span>{!canManageReports ? 'Mode Hanya Baca' : 'Terapkan Tindakan Moderasi'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyReportWarning(activeRep)}
                          style={{
                            minHeight: '44px',
                            padding: '0 1rem',
                            borderRadius: '0.65rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-secondary)',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <Copy size={14} />
                          <span>Salin Format Peringatan</span>
                        </button>

                        {activeRep.store_slug && (
                          <a
                            href={`/${activeRep.store_slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              minHeight: '44px',
                              padding: '0 1rem',
                              borderRadius: '0.65rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <ExternalLink size={14} />
                            <span>Buka Halaman Publik</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()
              }
            />
          )}

          {/* TAB 4: SUPPORT (PUSAT BANTUAN CS) */}
          {activeView === 'support' && canAccessSupport && (
            <ErrorBoundary sectionName="Pusat Bantuan & Helpdesk CS">
            <TabletMasterDetailView
              title="Tiket Helpdesk CS"
              subtitle={`${ticketsPagination.total_items || tickets.length} antrean tiket`}
              selectedId={selectedTicketId}
              onClearSelection={() => {
                setSelectedTicketId(null);
                setTicketDetail(null);
              }}
              hideHeaderTitle={true}
              masterPane={
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                  {/* Master Pane Header: Search, Triage Tabs, and Secondary Filters */}
                  <div style={{
                    padding: '0.85rem 1rem',
                    borderBottom: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-card)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    flexShrink: 0
                  }}>
                    {/* Search Box */}
                    <div style={{ position: 'relative' }}>
                      <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
                      <input
                        type="text"
                        value={supportSearch}
                        onChange={e => setSupportSearch(e.target.value)}
                        placeholder="Cari nomor tiket, subjek, merchant..."
                        style={{
                          width: '100%',
                          padding: '0.5rem 2rem 0.5rem 2.2rem',
                          borderRadius: '0.55rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          fontSize: '0.8rem',
                          boxSizing: 'border-box',
                          outline: 'none'
                        }}
                      />
                      {supportSearch && (
                        <button
                          type="button"
                          onClick={() => setSupportSearch('')}
                          style={{
                            position: 'absolute',
                            right: '0.6rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            padding: '0.2rem',
                            display: 'flex',
                            alignItems: 'center'
                          }}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {/* Unified Support Filter Toolbar (Tablet Native with count > 0 - Best Practice No Sideways Scroll) */}
                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '0.45rem',
                      alignItems: 'center',
                      width: '100%'
                    }}>
                      {/* Status Tiket Dropdown (Dynamic count > 0) */}
                      <TabletCustomSelect
                        value={activeTabletTriageFilter}
                        onChange={handleTabletTriageFilterChange}
                        options={dynamicTicketStatusOptions}
                        variant="compact"
                        icon={<Filter size={13} />}
                        style={{ flex: '1 1 170px', minWidth: '145px' }}
                        triggerStyle={{
                          minHeight: '44px',
                          fontSize: '0.74rem',
                          padding: '0.25rem 0.65rem',
                          color: activeTabletTriageFilter !== 'all' ? 'var(--primary)' : undefined
                        }}
                        menuWidth={240}
                        ariaLabel="Filter Status Tiket"
                      />

                      {/* Category Dropdown (Dynamic count > 0) */}
                      <TabletCustomSelect
                        value={ticketCategoryFilter}
                        onChange={(val) => setTicketCategoryFilter(val)}
                        options={dynamicTicketCategoryOptions}
                        variant="compact"
                        icon={<Tag size={13} />}
                        style={{ flex: '1 1 170px', minWidth: '145px' }}
                        triggerStyle={{
                          minHeight: '44px',
                          fontSize: '0.74rem',
                          padding: '0.25rem 0.65rem',
                          color: ticketCategoryFilter !== 'all' ? 'var(--primary)' : undefined
                        }}
                        menuWidth={240}
                        ariaLabel="Filter Kategori Tiket"
                      />

                      {/* Priority Dropdown (Dynamic count > 0) */}
                      <TabletCustomSelect
                        value={ticketPriorityFilter}
                        onChange={(val) => setTicketPriorityFilter(val)}
                        options={dynamicTicketPriorityOptions}
                        variant="compact"
                        icon={<AlertCircle size={13} />}
                        style={{ flex: '1 1 150px', minWidth: '135px' }}
                        triggerStyle={{
                          minHeight: '44px',
                          fontSize: '0.74rem',
                          padding: '0.25rem 0.65rem',
                          color: ticketPriorityFilter === 'urgent' ? '#ef4444' : (ticketPriorityFilter !== 'all' ? 'var(--primary)' : undefined)
                        }}
                        menuWidth={220}
                        ariaLabel="Filter Prioritas Tiket"
                      />

                      {/* SLA Filter Toggle */}
                      <button
                        type="button"
                        onClick={() => setTicketSlaFilter(prev => prev === 'breached' ? 'all' : 'breached')}
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          backgroundColor: ticketSlaFilter === 'breached' ? 'rgba(239, 68, 68, 0.15)' : 'var(--bg-deep)',
                          color: ticketSlaFilter === 'breached' ? '#ef4444' : 'var(--text-muted)',
                          border: `1px solid ${ticketSlaFilter === 'breached' ? '#ef4444' : 'var(--border-light)'}`,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.15s ease'
                        }}
                        title="Filter tiket dengan batas waktu respon SLA terlewat"
                      >
                        <Clock size={13} />
                        <span>SLA Lewat</span>
                        {(ticketsMetrics?.sla_breached ?? 0) > 0 && (
                          <span style={{
                            fontSize: '0.62rem',
                            padding: '0.05rem 0.35rem',
                            borderRadius: '999px',
                            backgroundColor: ticketSlaFilter === 'breached' ? '#ef4444' : 'rgba(239, 68, 68, 0.2)',
                            color: ticketSlaFilter === 'breached' ? '#ffffff' : '#ef4444',
                            fontWeight: 800
                          }}>
                            {ticketsMetrics?.sla_breached}
                          </span>
                        )}
                      </button>

                      {/* Agent Ownership Quick Filters */}
                      <button
                        type="button"
                        onClick={() => setTicketAssignedFilter(prev => prev === 'me' ? 'all' : 'me')}
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          backgroundColor: ticketAssignedFilter === 'me' ? 'rgba(59, 130, 246, 0.16)' : 'var(--bg-deep)',
                          color: ticketAssignedFilter === 'me' ? '#3b82f6' : 'var(--text-muted)',
                          border: `1px solid ${ticketAssignedFilter === 'me' ? '#3b82f6' : 'var(--border-light)'}`,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <UserCheck size={13} />
                        <span>Tiket Saya</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTicketAssignedFilter(prev => prev === 'unassigned' ? 'all' : 'unassigned')}
                        style={{
                          minHeight: '44px',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          backgroundColor: ticketAssignedFilter === 'unassigned' ? 'rgba(245, 158, 11, 0.16)' : 'var(--bg-deep)',
                          color: ticketAssignedFilter === 'unassigned' ? '#f59e0b' : 'var(--text-muted)',
                          border: `1px solid ${ticketAssignedFilter === 'unassigned' ? '#f59e0b' : 'var(--border-light)'}`,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <UserPlus size={13} />
                        <span>Belum Ditugaskan</span>
                      </button>

                      {/* Time range for resolved */}
                      {supportFilter === 'resolved' && (
                        <div style={{ display: 'inline-flex', gap: '0.25rem', alignItems: 'center' }}>
                          {(['30d', '90d', 'all'] as const).map(tr => (
                            <button
                              key={tr}
                              type="button"
                              onClick={() => setResolvedTimeRangeFilter(tr)}
                              style={{
                                minHeight: '44px',
                                minWidth: '44px',
                                padding: '0.25rem 0.55rem',
                                borderRadius: '0.55rem',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                backgroundColor: resolvedTimeRangeFilter === tr ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-deep)',
                                color: resolvedTimeRangeFilter === tr ? '#10b981' : 'var(--text-muted)',
                                border: `1px solid ${resolvedTimeRangeFilter === tr ? '#10b981' : 'var(--border-light)'}`,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {tr === '30d' ? '30 Hari' : tr === '90d' ? '90 Hari' : 'Semua'}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Reset Filter Button */}
                      {(activeTabletTriageFilter !== 'all' || ticketCategoryFilter !== 'all' || ticketPriorityFilter !== 'all' || ticketSlaFilter !== 'all' || ticketAssignedFilter !== 'all' || Boolean(supportSearch.trim())) && (
                        <button
                          type="button"
                          onClick={() => {
                            handleTabletTriageFilterChange('all');
                            setTicketCategoryFilter('all');
                            setTicketPriorityFilter('all');
                            setTicketSlaFilter('all');
                            setTicketAssignedFilter('all');
                            setSupportSearch('');
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0.35rem 0.65rem',
                            borderRadius: '0.55rem',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-muted)',
                            border: '1px solid var(--border-light)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.3rem',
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
                  </div>

                  {/* Tickets Master List */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {ticketsLoading ? (
                      <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: 'var(--primary)' }} />
                        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>Memuat antrean tiket bantuan...</div>
                      </div>
                    ) : tickets.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-muted)' }}>
                        <LifeBuoy size={40} color="var(--primary)" style={{ margin: '0 auto 0.65rem', display: 'block', opacity: 0.8 }} />
                        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>Tidak Ada Tiket</div>
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.25rem 0 0' }}>
                          Tidak ada tiket bantuan yang cocok dengan kriteria filter saat ini.
                        </p>
                      </div>
                    ) : (
                      tickets.map(t => {
                        const isSelected = selectedTicketId === t.id;
                        const isUnread = t.status === 'open' || t.status === 'waiting_agent';
                        const statusMeta = getTicketStatusMeta(t.status);
                        const storeName = getStoreDisplayName(t);
                        const planBadge = getStorePlanBadge(t);
                        const msgs = Array.isArray(t.messages) ? t.messages : [];
                        const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                        const messageCount = resolveTicketMessageCount(t);
                        const lastSenderName = lastMsg ? (lastMsg.sender_type === 'user' ? (lastMsg.sender_name || 'Merchant') : (lastMsg.sender_name || 'Staf CS')) : '';

                        return (
                          <div
                            key={t.id}
                            onClick={() => fetchTicketDetail(t.id)}
                            style={{
                              padding: '0.85rem',
                              borderRadius: '0.75rem',
                              backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.12)' : 'var(--bg-card)',
                              border: `1.5px solid ${isSelected ? 'var(--primary)' : isUnread ? statusMeta.color : 'var(--border-light)'}`,
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.5rem',
                              transition: 'all 0.15s ease',
                              boxShadow: isSelected ? '0 2px 10px rgba(59, 130, 246, 0.15)' : 'none'
                            }}
                          >
                            {/* Row 1: Ticket Number & Status Badge */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
                                {isUnread && (
                                  <span style={{
                                    width: '6px',
                                    height: '6px',
                                    borderRadius: '50%',
                                    backgroundColor: statusMeta.color,
                                    boxShadow: `0 0 6px ${statusMeta.color}`,
                                    flexShrink: 0
                                  }} />
                                )}
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  color: t.priority === 'urgent' ? '#ef4444' : 'var(--primary)',
                                  fontFamily: 'monospace',
                                  padding: '0.1rem 0.35rem',
                                  borderRadius: '0.3rem',
                                  backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.2)' : 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0
                                }}>
                                  {t.ticket_number || `#TCK-${t.id}`}
                                </span>
                                {t.priority === 'urgent' && (
                                  <span style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 800,
                                    padding: '0.1rem 0.4rem',
                                    borderRadius: '999px',
                                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                                    color: '#ef4444',
                                    border: '1px solid rgba(239, 68, 68, 0.3)'
                                  }}>
                                    URGENT
                                  </span>
                                )}
                              </div>

                              <span style={{
                                padding: '0.15rem 0.5rem',
                                borderRadius: '999px',
                                fontSize: '0.65rem',
                                fontWeight: 800,
                                backgroundColor: statusMeta.bg,
                                color: statusMeta.color,
                                border: `1px solid ${statusMeta.border}`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                              }}>
                                <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: statusMeta.color }} />
                                {statusMeta.shortLabel || statusMeta.label}
                              </span>
                            </div>

                            {/* Row 2: Store Name & Subject */}
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.15rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                                  {storeName}
                                </span>
                                {planBadge && planBadge !== 'FREE' && (
                                  <span style={{
                                    fontSize: '0.55rem',
                                    fontWeight: 800,
                                    padding: '0.06rem 0.35rem',
                                    borderRadius: '4px',
                                    backgroundColor: ['ENTERPRISE', 'PRO BISNIS'].includes(planBadge) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(2, 132, 199, 0.15)',
                                    color: ['ENTERPRISE', 'PRO BISNIS'].includes(planBadge) ? '#f59e0b' : '#0284c7',
                                    border: `1px solid ${['ENTERPRISE', 'PRO BISNIS'].includes(planBadge) ? 'rgba(245, 158, 11, 0.3)' : 'rgba(2, 132, 199, 0.3)'}`
                                  }}>
                                    {planBadge}
                                  </span>
                                )}
                              </div>
                              <div style={{
                                fontSize: '0.84rem',
                                fontWeight: isUnread ? 800 : 700,
                                color: 'var(--text-primary)',
                                lineHeight: 1.35
                              }}>
                                {t.subject || 'Pertanyaan Layanan'}
                              </div>
                            </div>

                            {/* Row 3: Last Message Snippet if any */}
                            {lastMsg && (
                              <div style={{
                                padding: '0.4rem 0.55rem',
                                borderRadius: '0.5rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                fontSize: '0.72rem',
                                color: 'var(--text-muted)',
                                lineHeight: 1.3,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                <strong style={{ color: 'var(--text-primary)' }}>{lastSenderName}: </strong>
                                {lastMsg.message || 'Lampiran Berkas'}
                              </div>
                            )}

                            {/* Row 4: Footer Timestamp, Assignment & Message Count */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', paddingTop: '0.2rem', borderTop: '1px solid var(--border-light)' }}>
                              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                <Clock size={11} />
                                {formatSupportDateTime(t.created_at)}
                              </span>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                <span style={{
                                  fontSize: '0.6rem',
                                  fontWeight: 700,
                                  padding: '0.1rem 0.38rem',
                                  borderRadius: '4px',
                                  backgroundColor: t.assigned_agent_id ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-deep)',
                                  color: t.assigned_agent_id ? '#10b981' : 'var(--text-muted)',
                                  border: `1px solid ${t.assigned_agent_id ? 'rgba(16, 185, 129, 0.28)' : 'var(--border-light)'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem'
                                }}>
                                  <UserCheck size={10} />
                                  {t.assigned_agent?.name || (t.assigned_agent_id ? `Agen #${t.assigned_agent_id}` : 'Belum Ditugaskan')}
                                </span>
                                <span style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '999px',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-muted)',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  {messageCount} pesan
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Bottom Pagination Control */}
                  <TabletSegmentedPagination
                    currentPage={ticketsPagination.page}
                    totalPages={ticketsPagination.total_pages}
                    totalRecords={ticketsPagination.total_items}
                    pageSize={ticketsPagination.limit}
                    isLoading={ticketsLoading}
                    onPageChange={(newPage) => {
                      fetchTickets(newPage);
                    }}
                  />
                </div>
              }
              detailPane={
                !ticketDetail ? (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    padding: '2.5rem',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                  }}>
                    <LifeBuoy size={48} color="var(--primary)" style={{ marginBottom: '1rem', opacity: 0.8 }} />
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                      Pusat Bantuan CS Catavor
                    </h4>
                    <p style={{ fontSize: '0.85rem', maxWidth: '360px', lineHeight: 1.5, margin: 0 }}>
                      Pilih salah satu tiket dari antrean di samping untuk melihat riwayat percakapan lengkap, rincian pelapor, dan mengirim respon bantuan.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                    {/* Detail Header */}
                    <div style={{
                      padding: '1rem 1.25rem',
                      borderBottom: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                      flexShrink: 0
                    }}>
                      {/* Agent Collision Warning Banner */}
                      {activePresences.filter(p => (p.admin_id ?? p.user_id) !== currentUser?.id).length > 0 && (
                        <div style={{
                          padding: '0.6rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          color: '#ef4444',
                          fontSize: '0.75rem',
                          fontWeight: 700
                        }}>
                          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                          <span>
                            <strong>{activePresences.filter(p => (p.admin_id ?? p.user_id) !== currentUser?.id).map(p => p.admin_name).join(', ')}</strong> juga sedang membuka tiket ini
                            {activePresences.filter(p => (p.admin_id ?? p.user_id) !== currentUser?.id).some(p => p.is_typing) ? ' dan sedang mengetik...' : '.'}
                          </span>
                        </div>
                      )}

                      {/* Subject, Ticket Number & Time */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid rgba(59, 130, 246, 0.25)', marginBottom: '0.3rem' }}>
                            <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'monospace' }}>
                              {ticketDetail.ticket_number || `#TCK-${ticketDetail.id}`}
                            </span>
                          </div>
                          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.35 }}>
                            {ticketDetail.subject || 'Pertanyaan Layanan'}
                          </h3>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', paddingTop: '0.2rem' }}>
                          {formatSupportDateTime(ticketDetail.created_at)}
                        </span>
                      </div>

                      {/* Identity & Status Chips Row */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                        {/* Store Identity Chip */}
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'rgba(59, 130, 246, 0.12)',
                          color: 'var(--primary)',
                          border: '1px solid rgba(59, 130, 246, 0.3)',
                          fontSize: '0.72rem',
                          fontWeight: 800
                        }}>
                          <StoreIcon size={13} />
                          <span>{getStoreDisplayName(ticketDetail)}</span>
                          <span style={{
                            fontSize: '0.58rem',
                            padding: '0.08rem 0.35rem',
                            borderRadius: '4px',
                            backgroundColor: ['ENTERPRISE', 'PRO BISNIS'].includes(getStorePlanBadge(ticketDetail)) ? '#d97706' : ['PRO', 'PRO STARTER'].includes(getStorePlanBadge(ticketDetail)) ? '#0284c7' : 'rgba(100, 116, 139, 0.2)',
                            color: '#ffffff',
                            fontWeight: 800
                          }}>
                            {getStorePlanBadge(ticketDetail)}
                          </span>
                        </div>

                        {/* Requester Identity Chip */}
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-light)',
                          fontSize: '0.72rem',
                          fontWeight: 600
                        }}>
                          <User size={12} color="var(--text-muted)" />
                          <span style={{ fontWeight: 700 }}>{getUserRequesterName(ticketDetail)}</span>
                          {(ticketDetail.user?.email || ticketDetail.user_email) && (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.66rem' }}>
                              ({ticketDetail.user?.email || ticketDetail.user_email})
                            </span>
                          )}
                        </div>

                        {/* Category Chip */}
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.25rem 0.6rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-muted)',
                          border: '1px solid var(--border-light)'
                        }}>
                          {
                            ticketDetail.category === 'billing' ? 'Keuangan & Langganan' :
                              ticketDetail.category === 'technical' ? 'Kendala Teknis & Bug' :
                                ticketDetail.category === 'catalog_help' ? 'Bantuan Katalog & Produk' :
                                  ticketDetail.category === 'account' ? 'Akun & Keamanan' : 'Pertanyaan Umum'
                          }
                        </span>

                        {/* Status & Priority Selector (hanya interaktif bila punya izin support:tickets:reply) */}
                        {canReplySupport ? (
                          <>
                            <TabletCustomSelect
                              value={ticketDetail.status || 'open'}
                              onChange={(val) => handleUpdateTicketStatus(val)}
                              options={TICKET_STATUS_OPTIONS}
                              variant="compact"
                              triggerStyle={{
                                minHeight: '44px',
                                minWidth: '135px',
                                fontSize: '0.75rem',
                                padding: '0.25rem 0.6rem'
                              }}
                              menuWidth={240}
                              ariaLabel="Perbarui Status Tiket"
                            />

                            <TabletCustomSelect
                              value={ticketDetail.priority || 'medium'}
                              onChange={(val) => handleUpdateTicketPriority(ticketDetail.id, val)}
                              options={TICKET_PRIORITY_OPTIONS}
                              variant="compact"
                              triggerStyle={{
                                minHeight: '44px',
                                minWidth: '125px',
                                fontSize: '0.75rem',
                                padding: '0.25rem 0.6rem',
                                color: ticketDetail.priority === 'urgent' ? '#ef4444' : undefined
                              }}
                              menuWidth={230}
                              ariaLabel="Perbarui Prioritas Tiket"
                            />
                          </>
                        ) : (
                          <>
                            <span style={{ padding: '0.22rem 0.6rem', borderRadius: '0.45rem', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}>
                              Status: {getTicketStatusMeta(ticketDetail.status).label}
                            </span>
                            <span style={{ padding: '0.22rem 0.6rem', borderRadius: '0.45rem', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: ticketDetail.priority === 'urgent' ? '#ef4444' : 'var(--text-secondary)' }}>
                              Prioritas: {String(ticketDetail.priority || 'medium').toUpperCase()}
                            </span>
                          </>
                        )}

                        {/* Agent Ownership Pill & Claim/Release Action */}
                        {(() => {
                          const assignedId = ticketDetail.assigned_agent_id;
                          const assignedName = ticketDetail.assigned_agent?.name || (assignedId ? `Agen #${assignedId}` : '');
                          const isAssignedToMe = Boolean(assignedId && currentUser?.id && Number(assignedId) === Number(currentUser.id));
                          return (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  minHeight: '36px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  padding: '0.22rem 0.6rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: assignedId ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-deep)',
                                  color: assignedId ? '#10b981' : 'var(--text-muted)',
                                  border: `1px solid ${assignedId ? 'rgba(16, 185, 129, 0.3)' : 'var(--border-light)'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                }}
                              >
                                <UserCheck size={12} />
                                <span>{assignedId ? (isAssignedToMe ? 'Ditangani Anda' : `PIC: ${assignedName}`) : 'Belum Ditugaskan'}</span>
                              </span>
                              {canReplySupport && (
                                <button
                                  type="button"
                                  disabled={assigningTicketId === Number(ticketDetail.id)}
                                  onClick={() =>
                                    handleAssignTicket(
                                      Number(ticketDetail.id),
                                      isAssignedToMe ? { assigned_agent_id: 0 } : { self: true }
                                    )
                                  }
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.35rem 0.85rem',
                                    borderRadius: '0.5rem',
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    border: `1px solid ${isAssignedToMe ? 'rgba(239, 68, 68, 0.35)' : 'rgba(59, 130, 246, 0.4)'}`,
                                    backgroundColor: isAssignedToMe ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.16)',
                                    color: isAssignedToMe ? '#ef4444' : '#3b82f6',
                                    cursor: assigningTicketId === Number(ticketDetail.id) ? 'wait' : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.32rem',
                                  }}
                                >
                                  <UserPlus size={13} />
                                  <span>{isAssignedToMe ? 'Lepas Penugasan' : 'Klaim Tiket'}</span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Merchant Action Links Bar */}
                      {(ticketDetail.user_phone || ticketDetail.store_slug || ticketDetail.store?.slug) && (
                        <div style={{
                          display: 'flex',
                          gap: '0.75rem',
                          alignItems: 'center',
                          paddingTop: '0.5rem',
                          borderTop: '1px solid var(--border-light)'
                        }}>
                          {ticketDetail.user_phone && (
                            <a
                              href={`https://wa.me/${ticketDetail.user_phone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                fontSize: '0.75rem',
                                color: '#10b981',
                                fontWeight: 700,
                                textDecoration: 'none'
                              }}
                            >
                              <Phone size={14} />
                              <span>WhatsApp Merchant</span>
                            </a>
                          )}
                          {(ticketDetail.store_slug || ticketDetail.store?.slug) && (
                            <a
                              href={`/${ticketDetail.store_slug || ticketDetail.store?.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                fontSize: '0.75rem',
                                color: 'var(--primary)',
                                fontWeight: 700,
                                textDecoration: 'none'
                              }}
                            >
                              <ExternalLink size={14} />
                              <span>Katalog Merchant</span>
                            </a>
                          )}
                        </div>
                      )}

                      {/* CSAT Rating Card if Rated */}
                      {ticketDetail.rating && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.08)',
                          border: '1px solid rgba(245, 158, 11, 0.25)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.25rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <Star size={13} fill="#f59e0b" color="#f59e0b" /> Ulasan Kepuasan Merchant (CSAT)
                            </span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#f59e0b' }}>
                              {ticketDetail.rating} / 5 Bintang
                            </span>
                          </div>
                          {ticketDetail.rating_comment && (
                            <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.4 }}>
                              "{ticketDetail.rating_comment}"
                            </p>
                          )}
                        </div>
                      )}

                      {/* SLA Status Card */}
                      {ticketDetail.sla_due_at && (
                        <div style={{
                          padding: '0.55rem 0.75rem',
                          borderRadius: '0.65rem',
                          backgroundColor: ticketDetail.sla_breached ? 'rgba(239, 68, 68, 0.08)' : (ticketDetail.first_response_at ? 'rgba(16, 185, 129, 0.08)' : 'rgba(59, 130, 246, 0.08)'),
                          border: `1px solid ${ticketDetail.sla_breached ? 'rgba(239, 68, 68, 0.25)' : (ticketDetail.first_response_at ? 'rgba(16, 185, 129, 0.25)' : 'rgba(59, 130, 246, 0.25)')}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: ticketDetail.sla_breached ? '#ef4444' : (ticketDetail.first_response_at ? '#10b981' : 'var(--primary)')
                        }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Clock size={13} /> Target Respon Pertama:
                          </span>
                          <span>
                            {ticketDetail.sla_breached ? 'Melewati SLA' : (ticketDetail.first_response_at ? 'Terpenuhi Tepat Waktu' : 'Sedang Berjalan')}
                          </span>
                        </div>
                      )}

                      {/* Two-Stage Lifecycle Grace Period & Locked Banners */}
                      {ticketDetail.status === 'resolved' && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          color: '#10b981',
                          fontSize: '0.74rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 800 }}>
                            <CheckCircle2 size={14} color="#10b981" />
                            <span>Tiket Terselesaikan (Masa Sanggah 7 Hari)</span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            Tiket akan otomatis ditutup permanen (Read-Only) jika tidak ada balasan lebih lanjut dari merchant.
                          </p>
                          {canReplySupport && (
                          <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.15rem' }}>
                            <button
                              type="button"
                              onClick={() => handleUpdateTicketStatus('closed')}
                              style={{
                                padding: '0.35rem 0.65rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(100, 116, 139, 0.15)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.7rem',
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
                              onClick={() => handleUpdateTicketStatus('in_progress')}
                              style={{
                                padding: '0.35rem 0.65rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'transparent',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-muted)',
                                fontSize: '0.7rem',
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

                      {ticketDetail.status === 'closed' && (
                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(100, 116, 139, 0.1)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-muted)',
                          fontSize: '0.74rem',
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
                            onClick={() => handleUpdateTicketStatus('in_progress')}
                            style={{
                              padding: '0.25rem 0.6rem',
                              borderRadius: '0.45rem',
                              backgroundColor: 'rgba(59, 130, 246, 0.15)',
                              border: '1px solid rgba(59, 130, 246, 0.3)',
                              color: 'var(--primary)',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              cursor: 'pointer',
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

                    {/* Messages Thread Stream */}
                    <div style={{
                      flex: 1,
                      overflowY: 'auto',
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.85rem'
                    }}>
                      {ticketDetailsLoading ? (
                        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: 'var(--primary)' }} />
                          <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>Memuat percakapan tiket...</div>
                        </div>
                      ) : (() => {
                        const allMessages: any[] = ticketDetail.messages || ticketDetail.replies || [];
                        if (allMessages.length === 0 && !ticketDetail.description && !ticketDetail.message) {
                          return (
                            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                              Belum ada riwayat pesan dalam tiket ini.
                            </div>
                          );
                        }

                        // Combine initial inquiry into list if not already in allMessages
                        const displayMessages: any[] = [...allMessages];
                        if (displayMessages.length === 0 && (ticketDetail.description || ticketDetail.message)) {
                          displayMessages.push({
                            id: 0,
                            sender_type: 'user',
                            sender: ticketDetail.user,
                            message: ticketDetail.description || ticketDetail.message,
                            created_at: ticketDetail.created_at,
                            attachments: ticketDetail.attachments || []
                          });
                        }

                        const firstUnreadIdx = displayMessages.findIndex((m: any) => m.sender_type === 'user' && !m.read_at);

                        return (
                          <>
                            {displayMessages.map((msg: any, idx: number) => {
                              const isStaff = msg.sender_type === 'agent' || msg.is_admin || msg.is_staff || msg.sender_role === 'staff' || (msg.user_id && msg.user_id !== ticketDetail.user_id);
                              const isInternal = msg.is_internal_note;
                              const isSystemBot = msg.sender_type === 'system';
                              const showUnreadDivider = firstUnreadIdx > 0 && idx === firstUnreadIdx;

                              return (
                                <React.Fragment key={msg.id || idx}>
                                  {showUnreadDivider && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.5rem 0' }}>
                                      <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--primary)', opacity: 0.3 }} />
                                      <span style={{
                                        fontSize: '0.65rem',
                                        fontWeight: 800,
                                        color: 'var(--primary)',
                                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                        padding: '0.15rem 0.55rem',
                                        borderRadius: '999px',
                                        border: '1px solid rgba(59, 130, 246, 0.3)'
                                      }}>
                                        Pesan Baru Belum Terbaca
                                      </span>
                                      <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--primary)', opacity: 0.3 }} />
                                    </div>
                                  )}

                                  {isSystemBot ? (
                                    <div style={{
                                      padding: '0.85rem 1rem',
                                      borderRadius: '0.85rem',
                                      backgroundColor: 'rgba(59, 130, 246, 0.06)',
                                      border: '1px solid rgba(59, 130, 246, 0.2)',
                                      maxWidth: '92%',
                                      alignSelf: 'center',
                                      width: '100%',
                                      boxSizing: 'border-box'
                                    }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                          <Bot size={14} color="var(--primary)" />
                                          <strong style={{ fontSize: '0.74rem', color: 'var(--primary)', fontWeight: 800 }}>
                                            Sistem Otomatis Catavor
                                          </strong>
                                        </div>
                                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                          {formatSupportDateTime(msg.created_at)}
                                        </span>
                                      </div>
                                      <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                                        {msg.message || msg.content}
                                      </p>
                                    </div>
                                  ) : isInternal ? (
                                    <div style={{
                                      padding: '0.85rem 1rem',
                                      borderRadius: '0.85rem',
                                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                      border: '1px dashed rgba(245, 158, 11, 0.45)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.3rem',
                                      maxWidth: '92%',
                                      alignSelf: 'center',
                                      width: '100%',
                                      boxSizing: 'border-box'
                                    }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                          <Lock size={12} /> CATATAN INTERNAL CS (Hanya Terlihat Oleh Tim Admin)
                                        </span>
                                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                                          {formatSupportDateTime(msg.created_at)}
                                        </span>
                                      </div>
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                        Oleh: {msg.sender?.name || 'Staf Admin'}
                                      </div>
                                      {(msg.message || msg.content) ? (
                                        <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                                          {msg.message || msg.content}
                                        </p>
                                      ) : null}
                                      {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                                        <div style={{ marginTop: '0.5rem', paddingTop: '0.45rem', borderTop: '1px dashed rgba(245, 158, 11, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                          <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                            <Paperclip size={11} /> {msg.attachments.length} Lampiran Internal:
                                          </div>
                                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                                            {msg.attachments.map((att: any, aIdx: number) => {
                                              const isPdf = (att.file_type || '').includes('pdf') || (att.file_name || '').toLowerCase().endsWith('.pdf') || (att.file_url || '').toLowerCase().endsWith('.pdf');
                                              return (
                                                <div key={aIdx} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.4rem 0.6rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(245, 158, 11, 0.35)', fontSize: '0.74rem' }}>
                                                  {isPdf ? <FileText size={14} color="#ef4444" /> : <ImageIcon size={14} color="#f59e0b" />}
                                                  <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 }}>{att.file_name || 'Lampiran'}</span>
                                                  <button type="button" onClick={(e) => { e.stopPropagation(); openDocumentPreview(att); }} style={{ padding: '0.2rem 0.45rem', borderRadius: '0.35rem', border: 'none', backgroundColor: 'var(--primary, #0284c7)', color: '#ffffff', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer' }}>Preview</button>
                                                  <button type="button" onClick={(e) => handleDownloadAttachment(att, e)} style={{ padding: '0.2rem 0.45rem', borderRadius: '0.35rem', border: '1px solid var(--border-light)', backgroundColor: 'transparent', color: 'var(--text-primary)', fontSize: '0.68rem', fontWeight: 600, cursor: 'pointer' }}>Unduh</button>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: isStaff ? 'flex-end' : 'flex-start',
                                      maxWidth: '100%'
                                    }}>
                                      <div style={{
                                        maxWidth: '85%',
                                        minWidth: '220px',
                                        padding: '0.85rem 1.1rem',
                                        borderRadius: isStaff ? '1rem 1rem 0.25rem 1rem' : '1rem 1rem 1rem 0.25rem',
                                        backgroundColor: isStaff ? 'rgba(59, 130, 246, 0.12)' : 'var(--bg-deep)',
                                        border: `1px solid ${isStaff ? 'rgba(59, 130, 246, 0.3)' : 'var(--border-light)'}`,
                                        color: 'var(--text-primary)',
                                        boxSizing: 'border-box'
                                      }}>
                                        {/* Bubble Header */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                            {isStaff ? (
                                              <ShieldCheck size={13} color="var(--primary)" />
                                            ) : (
                                              <StoreIcon size={13} color="var(--text-muted)" />
                                            )}
                                            <strong style={{ fontSize: '0.74rem', color: isStaff ? 'var(--primary)' : 'var(--text-primary)', fontWeight: 800 }}>
                                              {isStaff ? (msg.sender?.name || 'Staf CS Catavor') : getStoreDisplayName(ticketDetail)}
                                            </strong>
                                          </div>
                                          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                                            {formatSupportDateTime(msg.created_at)}
                                          </span>
                                        </div>

                                        {/* Message text */}
                                        {msg.message || msg.content ? (
                                          <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                            {msg.message || msg.content}
                                          </p>
                                        ) : null}

                                        {/* Attached Files & Documents */}
                                        {msg.attachments && msg.attachments.length > 0 && (
                                          <div style={{
                                            marginTop: (msg.message || msg.content) ? '0.6rem' : '0.2rem',
                                            paddingTop: (msg.message || msg.content) ? '0.5rem' : '0',
                                            borderTop: (msg.message || msg.content) ? '1px solid var(--border-light)' : 'none'
                                          }}>
                                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                              <Paperclip size={11} color="var(--primary)" /> {msg.attachments.length} Lampiran Berkas:
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                              {msg.attachments.map((att: any, aIdx: number) => {
                                                const isPdf = (att.file_type || '').includes('pdf') ||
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
                                                      padding: '0.75rem 0.85rem',
                                                      borderRadius: '0.8rem',
                                                      backgroundColor: 'var(--bg-card)',
                                                      border: '1px solid var(--border-light)',
                                                      color: 'var(--text-primary)',
                                                      minWidth: '220px',
                                                      maxWidth: '340px',
                                                      width: '100%',
                                                      boxSizing: 'border-box'
                                                    }}
                                                  >
                                                    {/* File Info Header (Clickable for preview) */}
                                                    <div
                                                      onClick={() => openDocumentPreview(att)}
                                                      style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '0.65rem',
                                                        cursor: 'pointer',
                                                        width: '100%'
                                                      }}
                                                      title="Klik untuk pratinjau berkas lampiran"
                                                    >
                                                      <div style={{
                                                        width: '38px',
                                                        height: '38px',
                                                        borderRadius: '0.5rem',
                                                        backgroundColor: isPdf ? 'rgba(239, 68, 68, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                                                        border: `1px solid ${isPdf ? 'rgba(239, 68, 68, 0.28)' : 'rgba(14, 165, 233, 0.28)'}`,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0
                                                      }}>
                                                        {isPdf ? (
                                                          <FileText size={20} color="#ef4444" />
                                                        ) : (
                                                          <ImageIcon size={20} color="#0284c7" />
                                                        )}
                                                      </div>
                                                      <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{
                                                          fontWeight: 700,
                                                          overflow: 'hidden',
                                                          textOverflow: 'ellipsis',
                                                          whiteSpace: 'nowrap',
                                                          fontSize: '0.82rem',
                                                          color: 'var(--text-primary)',
                                                          lineHeight: 1.3
                                                        }}>
                                                          {att.file_name || (isPdf ? 'Dokumen.pdf' : 'Lampiran_Gambar.jpg')}
                                                        </div>
                                                        <div style={{
                                                          fontSize: '0.68rem',
                                                          color: 'var(--text-secondary, var(--text-muted))',
                                                          marginTop: '0.12rem',
                                                          fontWeight: 500,
                                                          whiteSpace: 'nowrap',
                                                          overflow: 'hidden',
                                                          textOverflow: 'ellipsis'
                                                        }}>
                                                          {isPdf ? 'Dokumen PDF' : 'Lampiran Gambar'} {att.file_size ? `• ${(att.file_size / 1024).toFixed(0)} KB` : ''}
                                                        </div>
                                                      </div>
                                                    </div>

                                                    {/* Action Buttons Row */}
                                                    <div style={{
                                                      display: 'grid',
                                                      gridTemplateColumns: '1fr 1fr',
                                                      gap: '0.45rem',
                                                      paddingTop: '0.5rem',
                                                      borderTop: '1px solid var(--border-light)',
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
                                                          gap: '0.35rem',
                                                          padding: '0.42rem 0.65rem',
                                                          borderRadius: '0.5rem',
                                                          backgroundColor: 'var(--primary, #0284c7)',
                                                          color: '#ffffff',
                                                          border: 'none',
                                                          fontSize: '0.74rem',
                                                          fontWeight: 700,
                                                          cursor: 'pointer',
                                                          boxShadow: '0 2px 8px var(--primary-glow, rgba(2, 132, 199, 0.35))'
                                                        }}
                                                        title="Lihat Pratinjau Dokumen / Gambar"
                                                      >
                                                        <Eye size={13} strokeWidth={2.2} /> Preview
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => handleDownloadAttachment(att, e)}
                                                        style={{
                                                          display: 'inline-flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.35rem',
                                                          padding: '0.42rem 0.65rem',
                                                          borderRadius: '0.5rem',
                                                          backgroundColor: 'var(--bg-deep)',
                                                          color: 'var(--text-primary)',
                                                          border: '1px solid var(--border-light)',
                                                          fontSize: '0.74rem',
                                                          fontWeight: 600,
                                                          cursor: 'pointer'
                                                        }}
                                                        title="Unduh Berkas Lampiran"
                                                      >
                                                        <Download size={13} strokeWidth={2.2} /> Unduh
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
                            })}
                            <div ref={messagesEndRef} />
                          </>
                        );
                      })()}
                    </div>

                    {/* Docked Reply Composer (Pane Footer) */}
                    <div style={{
                      padding: '0.85rem 1.25rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.55rem',
                      flexShrink: 0
                    }}>
                      {ticketDetail.status === 'closed' ? (
                        <div style={{
                          padding: '0.75rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-muted)',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          border: '1px solid var(--border-light)'
                        }}>
                          <Lock size={14} />
                          <span>Tiket telah ditutup permanen (Read-Only). Balasan dinonaktifkan.</span>
                        </div>
                      ) : (
                        <>
                          {/* Segmented Mode Control: Balas Merchant vs Catatan Internal */}
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '0.35rem',
                            backgroundColor: 'var(--bg-deep)',
                            borderRadius: '0.55rem',
                            padding: '3px',
                            border: '1px solid var(--border-light)'
                          }}>
                            <button
                              type="button"
                              onClick={() => setIsInternalNote(false)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.5rem',
                                borderRadius: '0.45rem',
                                fontSize: '0.74rem',
                                fontWeight: !isInternalNote ? 800 : 600,
                                backgroundColor: !isInternalNote ? 'var(--primary)' : 'transparent',
                                color: !isInternalNote ? '#ffffff' : 'var(--text-muted)',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <span>Balas Merchant</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsInternalNote(true)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.5rem',
                                borderRadius: '0.45rem',
                                fontSize: '0.74rem',
                                fontWeight: isInternalNote ? 800 : 600,
                                backgroundColor: isInternalNote ? '#f59e0b' : 'transparent',
                                color: isInternalNote ? '#ffffff' : 'var(--text-muted)',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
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
                                  border: '1px solid var(--border-light)',
                                  flexShrink: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: 'var(--bg-deep)'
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
                                      alt="Attachment"
                                      compact
                                      onClick={() => openDocumentPreview(att)}
                                      style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }}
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
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                {ticketReplyAttachments.length} berkas terlampir
                              </span>
                            </div>
                          )}

                          {/* Input Area + Toolbar */}
                          {!canReplySupport ? (
                            <div style={{
                              padding: '0.85rem 1rem',
                              borderRadius: '0.55rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-muted)',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              justifyContent: 'center',
                              width: '100%'
                            }}>
                              <Lock size={15} />
                              <span>Mode Hanya Baca: Akun Anda memiliki izin melihat riwayat (support:tickets:read), namun tidak memiliki wewenang membalas tiket (support:tickets:reply).</span>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', width: '100%' }}>
                              {/* Quick Tool Strip: Lampiran & Template Buttons */}
                              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                <input
                                  type="file"
                                  ref={fileInputRef}
                                  style={{ display: 'none' }}
                                  onChange={e => handleUploadTicketAttachment(e.target.files)}
                                  multiple
                                  accept="image/*,.pdf"
                                />
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  disabled={isUploadingTicketAttachment}
                                  title="Lampirkan File (Gambar/PDF)"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0 0.75rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-muted)',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.35rem',
                                    fontSize: '0.74rem',
                                    fontWeight: 700
                                  }}
                                >
                                  {isUploadingTicketAttachment ? (
                                    <RefreshCw size={14} className="animate-spin" color="var(--primary)" />
                                  ) : (
                                    <Paperclip size={15} />
                                  )}
                                  <span>Lampiran ({ticketReplyAttachments.length}/5)</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    fetchCannedTemplates(1, '', 'all', 100, false, true);
                                    setShowCannedModal(true);
                                  }}
                                  title="Gunakan Template CS"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0 0.75rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: '#f59e0b',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.35rem',
                                    fontSize: '0.74rem',
                                    fontWeight: 700
                                  }}
                                >
                                  <Zap size={14} color="#f59e0b" />
                                  <span>Template CS</span>
                                </button>
                              </div>

                              {/* Input + Send Area Row */}
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', width: '100%' }}>
                                <textarea
                                  rows={2}
                                  value={ticketReply}
                                  onChange={e => setTicketReply(e.target.value)}
                                  placeholder={isInternalNote ? 'Tuliskan catatan internal (hanya terlihat oleh tim admin)...' : 'Tuliskan respon bantuan ke merchant...'}
                                  style={{
                                    flex: 1,
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.55rem',
                                    border: `1px solid ${isInternalNote ? 'rgba(245, 158, 11, 0.4)' : 'var(--border-light)'}`,
                                    backgroundColor: isInternalNote ? 'rgba(245, 158, 11, 0.05)' : 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    outline: 'none',
                                    resize: 'none',
                                    lineHeight: 1.45
                                  }}
                                />

                                <button
                                  type="button"
                                  onClick={() => handleSendTicketReply(isInternalNote)}
                                  disabled={isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)}
                                  style={{
                                    minHeight: '44px',
                                    padding: '0 1.25rem',
                                    borderRadius: '0.55rem',
                                    border: 'none',
                                    backgroundColor: isInternalNote ? '#f59e0b' : 'var(--primary)',
                                    color: '#ffffff',
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    cursor: (isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)) ? 'not-allowed' : 'pointer',
                                    opacity: (isSendingTicketReply || (!ticketReply.trim() && ticketReplyAttachments.length === 0)) ? 0.6 : 1,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <Send size={15} />
                                  <span>{isSendingTicketReply ? 'Mengirim...' : (isInternalNote ? 'Simpan Catatan' : 'Kirim')}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )
              }
            />
            </ErrorBoundary>
          )}

          {/* TAB 5: FINANCE (KEUANGAN & BILLING) */}
          {activeView === 'finance' && canAccessFinance && (
            <div className="finance-workspace" style={{ ...financeColors(isDark, theme), display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className="finance-toolbar">
                <FinanceNav section={financeSubTab} select={setFinanceSubTab} settings={canManagePaymentSettings}
                  coupons={canManageCoupons} pending={pendingOrdersCount} orders={canReadOrders} plans={canManagePlans}/>

                {financeSubTab === 'settings' && canManagePaymentSettings && (
                  <button
                    type="button"
                    className="finance-action"
                    onClick={handleSavePaymentSettings}
                    disabled={isSavingSettings}
                    style={{
                      minHeight: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0 1.25rem',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                      opacity: isSavingSettings ? 0.7 : 1,
                      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
                    }}
                  >
                    {isSavingSettings ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    <span>{isSavingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                  </button>
                )}

                {financeSubTab === 'coupons' && canManageCoupons && (
                  <button
                    type="button"
                    className="finance-action"
                    onClick={handleOpenCreateCouponModal}
                    style={{
                      minHeight: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0 1.25rem',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '0.65rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)'
                    }}
                  >
                    <Plus size={16} />
                    <span>Buat Kupon Baru</span>
                  </button>
                )}
              </div>

              {financeSubTab === 'orders' ? (
                <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {(() => {
                    const totalVerifiedRevenue = Number(orderPage.summary?.revenue ?? 0);
                    const revenueRedacted = !canReadRevenue || Boolean(orderPage.summary?.revenue_redacted);
                    return (
                      <div style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: theme.card,
                        border: `1px solid ${theme.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        flexWrap: 'wrap'
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Omzet Terverifikasi
                          </span>
                          <span style={{ fontSize: '1.15rem', fontWeight: 900, color: revenueRedacted ? theme.textMuted : '#10b981' }}>
                            {revenueRedacted ? 'Akses Omzet Dibatasi' : `Rp ${totalVerifiedRevenue.toLocaleString('id-ID')}`}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: theme.textSecondary }}>
                          {revenueRedacted ? 'Perlu izin finance:revenue:read' : 'Akumulasi transaksi aktif'}
                        </span>
                      </div>
                    );
                  })()}
                  <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                  <TabletMasterDetailView
                    title="Billing Langganan Pro"
                    subtitle={`${orderPage.total} transaksi`}
                    hideHeaderTitle={true}
                    selectedId={selectedOrderId}
                    onClearSelection={() => setSelectedOrderId(null)}
                    masterPane={
                      <div className="finance-scroll-pane" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                        {/* Search Input + Status & Payment System Configuration Filters */}
                        <div style={{
                          padding: '0.75rem',
                          borderBottom: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem'
                        }}>
                          {/* Search Box */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <div style={{ position: 'relative', flex: 1 }}>
                              <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input
                                type="text"
                                value={ordersSearchQuery}
                                onChange={(e) => setOrdersSearchQuery(e.target.value)}
                                placeholder="Cari invoice, toko, pelanggan, ref Aulaa..."
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.45rem 2rem 0.45rem 2.1rem',
                                  borderRadius: '0.6rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.76rem',
                                  outline: 'none'
                                }}
                              />
                              {ordersSearchQuery && (
                                <button
                                  type="button"
                                  onClick={() => setOrdersSearchQuery('')}
                                  style={{
                                    position: 'absolute',
                                    right: '0.5rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--text-muted)',
                                    cursor: 'pointer',
                                    padding: '0.2rem'
                                  }}
                                >
                                  <X size={14} />
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => fetchOrders()}
                              title="Segarkan Data Pesanan"
                              style={{
                                minHeight: '44px',
                                minWidth: '44px',
                                borderRadius: '0.6rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer'
                              }}
                            >
                              <RefreshCw size={15} />
                            </button>
                          </div>

                          <OrderFilters Picker={TabletCustomSelect} status={orderPage.status} channel={orderPage.kind}
                            facets={orderPage.facets} ready={orderPage.ready} onStatus={orderPage.setStatus} onChannel={orderPage.setKind} />
                        </div>

                        {/* Master List Cards */}
                        <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                          {!orderPage.ready ? null : filteredOrders.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                              <CreditCard size={36} color="#10b981" style={{ marginBottom: '0.5rem' }} />
                              <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>Tidak ada transaksi yang sesuai filter</div>
                            </div>
                          ) : (
                            filteredOrders.map(ord => {
                              const isSelected = selectedOrderId === ord.id;
                              const desc = describeSubscriptionOrder(ord);
                              return (
                                <div
                                  key={ord.id}
                                  onClick={() => setSelectedOrderId(ord.id)}
                                  style={{
                                    padding: '0.9rem',
                                    borderRadius: '0.85rem',
                                    backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-card)',
                                    border: `1.5px solid ${isSelected ? '#10b981' : (desc.isPending ? 'rgba(245, 158, 11, 0.45)' : 'var(--border-light)')}`,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.45rem'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#10b981' }}>
                                        {desc.planLabel}
                                      </span>
                                      <span style={{
                                        padding: '0.12rem 0.45rem',
                                        borderRadius: '999px',
                                        fontSize: '0.62rem',
                                        fontWeight: 800,
                                        backgroundColor: desc.configBadge.bg,
                                        color: desc.configBadge.color,
                                        border: `1px solid ${desc.configBadge.border}`
                                      }}>
                                        {desc.configBadge.shortLabel}
                                      </span>
                                    </div>
                                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                      #{desc.orderNumber}
                                    </span>
                                  </div>

                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                    <div>
                                      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        {desc.storeName}
                                      </div>
                                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
                                        {desc.customerName} • {desc.subChannelLabel}
                                      </div>
                                    </div>
                                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                      <span style={{ fontSize: '0.88rem', fontWeight: 900, color: '#10b981', display: 'block' }}>
                                        {desc.finalAmount === 0 ? 'GRATIS' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                                      </span>
                                      <span style={{
                                        fontSize: '0.64rem',
                                        fontWeight: 800,
                                        padding: '0.12rem 0.45rem',
                                        borderRadius: '999px',
                                        backgroundColor: desc.statusMeta.bg,
                                        color: desc.statusMeta.color,
                                        border: `1px solid ${desc.statusMeta.border}`,
                                        display: 'inline-block',
                                        marginTop: '0.18rem'
                                      }}>
                                        {desc.statusMeta.shortLabel}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Quick Action Triggers inside Master Card */}
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '0.4rem',
                                      paddingTop: '0.45rem',
                                      marginTop: '0.15rem',
                                      borderTop: '1px dashed var(--border-light)'
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setSelectedOrderId(ord.id)}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.25rem 0.6rem',
                                        borderRadius: '0.5rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: '#38bdf8',
                                        fontSize: '0.68rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.3rem'
                                      }}
                                    >
                                      <Eye size={12} />
                                      <span>{desc.proofUrl ? 'Detail & Bukti' : 'Detail'}</span>
                                    </button>

                                    {canManageFinance && (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                        {!desc.isRejected && (
                                          <button
                                            type="button"
                                            disabled={actionLoadingOrder}
                                            onClick={() => {
                                              setSelectedOrderId(ord.id);
                                              setRejectionReason(desc.rejectionReason || '');
                                              setShowRejectModal(true);
                                            }}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.25rem 0.6rem',
                                              borderRadius: '0.5rem',
                                              backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                              border: '1px solid rgba(239, 68, 68, 0.3)',
                                              color: '#ef4444',
                                              fontSize: '0.68rem',
                                              fontWeight: 700,
                                              cursor: 'pointer'
                                            }}
                                          >
                                            {desc.isGatewayUninitialized ? 'Batalkan Tagihan Gagal' : 'Tolak'}
                                          </button>
                                        )}
                                        {!desc.isActive && !desc.isRejected && !desc.isGatewayUninitialized && !desc.isGatewayAwaitingCustomer && (
                                          <button
                                            type="button"
                                            disabled={actionLoadingOrder}
                                            onClick={() => handleUpdateOrderStatus(ord.id, 'active')}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.25rem 0.65rem',
                                              borderRadius: '0.5rem',
                                              backgroundColor: '#10b981',
                                              border: 'none',
                                              color: '#ffffff',
                                              fontSize: '0.68rem',
                                              fontWeight: 800,
                                              cursor: 'pointer'
                                            }}
                                          >
                                            Terima
                                          </button>
                                        )}
                                        {!desc.isPending && (
                                          <button
                                            type="button"
                                            disabled={actionLoadingOrder}
                                            onClick={() => handleUpdateOrderStatus(ord.id, 'pending_verification')}
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.25rem 0.6rem',
                                              borderRadius: '0.5rem',
                                              backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                              border: '1px solid rgba(245, 158, 11, 0.3)',
                                              color: '#f59e0b',
                                              fontSize: '0.68rem',
                                              fontWeight: 700,
                                              cursor: 'pointer'
                                            }}
                                          >
                                            Pending
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                        <FinancePager list={orderPage} device="tablet" />
                      </div>
                    }
                    detailPane={
                      selectedOrder ? (() => {
                        const desc = describeSubscriptionOrder(selectedOrder);
                        return (
                          <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.1rem', overflowY: 'auto' }}>
                            {/* Top Header Banner */}
                            <div style={{
                              padding: '1.15rem',
                              borderRadius: '1rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: `1.5px solid ${desc.configBadge.border}`,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.85rem'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#10b981', fontFamily: 'monospace' }}>
                                    Invoice #{desc.orderNumber}
                                  </span>
                                  <span style={{
                                    padding: '0.18rem 0.55rem',
                                    borderRadius: '999px',
                                    fontSize: '0.66rem',
                                    fontWeight: 800,
                                    backgroundColor: desc.configBadge.bg,
                                    color: desc.configBadge.color,
                                    border: `1px solid ${desc.configBadge.border}`
                                  }}>
                                    {desc.configBadge.label}
                                  </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedReceiptOrder(selectedOrder)}
                                    style={{
                                      minHeight: '38px',
                                      padding: '0.35rem 0.75rem',
                                      borderRadius: '0.5rem',
                                      border: '1px solid var(--border-light)',
                                      backgroundColor: 'var(--bg-card)',
                                      color: 'var(--text-secondary)',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem'
                                    }}
                                  >
                                    <Receipt size={14} />
                                    <span>Tanda Terima</span>
                                  </button>
                                  <span style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    padding: '0.24rem 0.65rem',
                                    borderRadius: '999px',
                                    backgroundColor: desc.statusMeta.bg,
                                    color: desc.statusMeta.color,
                                    border: `1px solid ${desc.statusMeta.border}`
                                  }}>
                                    {desc.statusMeta.label}
                                  </span>
                                </div>
                              </div>

                              {/* 1. Identitas Toko & Pelanggan + 2. Rincian Paket & Tagihan */}
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.85rem' }}>
                                <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', marginBottom: '0.15rem' }}>
                                    1. Identitas Toko &amp; Pelanggan
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Toko:</span>
                                    <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.storeName}</strong>
                                  </div>
                                  {desc.storeSlug && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Slug Katalog:</span>
                                      <a href={`/${desc.storeSlug}`} target="_blank" rel="noreferrer" style={{ color: '#38bdf8', fontWeight: 700, textDecoration: 'none' }}>
                                        /{desc.storeSlug}
                                      </a>
                                    </div>
                                  )}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Pelanggan:</span>
                                    <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.customerName}</strong>
                                  </div>
                                  {desc.customerEmail && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                                      <span style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.customerEmail}</span>
                                    </div>
                                  )}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>WhatsApp:</span>
                                    <strong style={{ color: 'var(--text-primary)', textAlign: 'right' }}>{desc.customerPhone || '-'}</strong>
                                  </div>
                                </div>

                                <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                  <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', marginBottom: '0.15rem' }}>
                                    2. Rincian Paket &amp; Tagihan
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Paket:</span>
                                    <strong style={{ color: '#10b981' }}>{desc.planLabel}</strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Harga Dasar:</span>
                                    <span>Rp {desc.originalAmount.toLocaleString('id-ID')}</span>
                                  </div>
                                  {desc.discountAmount > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Diskon {desc.couponCode ? `(${desc.couponCode})` : ''}:</span>
                                      <strong style={{ color: '#10b981' }}>-Rp {desc.discountAmount.toLocaleString('id-ID')}</strong>
                                    </div>
                                  )}
                                  {desc.configType === 'manual_bank' && desc.uniqueCode > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                                      <span style={{ color: 'var(--text-muted)' }}>Kode Unik 3 Digit:</span>
                                      <strong style={{ color: '#f59e0b' }}>+Rp {desc.uniqueCode}</strong>
                                    </div>
                                  )}
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', paddingTop: '0.35rem', borderTop: '1px dashed var(--border-light)' }}>
                                    <strong style={{ color: 'var(--text-primary)' }}>Total Tagihan:</strong>
                                    <strong style={{ fontSize: '0.96rem', color: '#10b981' }}>
                                      {desc.finalAmount === 0 ? 'GRATIS (Rp 0)' : `Rp ${desc.finalAmount.toLocaleString('id-ID')}`}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              {/* 3. Detail Spesifik Konfigurasi Sistem Pembayaran */}
                              <div style={{
                                padding: '0.95rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.65rem',
                                fontSize: '0.78rem'
                              }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: desc.configBadge.color, textTransform: 'uppercase' }}>
                                    3. Konfigurasi Sistem Pembayaran: {desc.configBadge.label}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{desc.configBadge.modeDesc}</span>
                                </div>

                                {desc.configType === 'gateway_aulaa' && (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                                    {desc.isGatewayUninitialized && (
                                      <UninitializedGatewayOrderNotice
                                        orderNumber={desc.orderNumber}
                                        compact
                                        isAdminView
                                      />
                                    )}
                                    {adminSyncFeedback && adminSyncFeedback.orderId === selectedOrder.id && (
                                      <GatewaySyncFeedbackBanner
                                        feedback={adminSyncFeedback}
                                        onDismiss={() => setAdminSyncFeedback(null)}
                                      />
                                    )}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                      <div>
                                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Saluran Gateway</span>
                                        <strong>{desc.subChannelLabel}</strong>
                                      </div>
                                      <div>
                                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Referensi Aulaa</span>
                                        <strong style={{ color: desc.isGatewayUninitialized ? '#ef4444' : '#38bdf8', fontFamily: desc.gatewayRef ? 'monospace' : 'inherit' }}>
                                          {desc.gatewayRef || (desc.isGatewayUninitialized ? 'Sesi gagal diterbitkan (pelanggan belum ditagih)' : 'Belum tersedia')}
                                        </strong>
                                      </div>
                                      <div>
                                        <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Link Checkout</span>
                                        {desc.gatewayLink ? (
                                          <a href={desc.gatewayLink} target="_blank" rel="noreferrer" style={{ color: '#10b981', fontWeight: 700, textDecoration: 'none' }}>
                                            Buka Link Pembayaran
                                          </a>
                                        ) : (
                                          <span style={{ color: 'var(--text-muted)' }}>Tidak ada link aktif</span>
                                        )}
                                      </div>
                                    </div>
                                    {desc.gatewayRawResponse && (
                                      <div style={{
                                        padding: '0.55rem 0.7rem',
                                        borderRadius: '0.5rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        fontSize: '0.7rem',
                                        fontFamily: 'monospace',
                                        color: 'var(--text-secondary)',
                                        maxHeight: '90px',
                                        overflowY: 'auto',
                                        wordBreak: 'break-all'
                                      }}>
                                        {desc.gatewayRawResponse}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {desc.configType === 'manual_qris' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Merchant QRIS Tujuan</span>
                                      <strong>{googleSettings.payment_qris_manual_merchant || 'Catavor Official Merchant'}</strong>
                                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Nominal Pas (Tanpa Kode Unik)</div>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Nama Pengirim (E-Wallet/Bank)</span>
                                      <strong>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Catatan Pembayaran</span>
                                      <span>{desc.notes || 'Tidak ada catatan'}</span>
                                    </div>
                                  </div>
                                )}

                                {desc.configType === 'manual_bank' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Rekening Tujuan Platform</span>
                                      <strong>{googleSettings.payment_bank_name || 'Bank BCA'} • {googleSettings.payment_bank_account || '8720192831'}</strong>
                                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>a.n. {googleSettings.payment_bank_holder || 'PT Catavor Digital Nusantara'}</div>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Rekening Pengirim</span>
                                      <strong>{desc.senderAccountName || desc.customerName || 'Belum diisi'}</strong>
                                      <div style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 700 }}>
                                        {desc.uniqueCode > 0 ? `Kode Unik Mutasi: +Rp ${desc.uniqueCode}` : 'Tanpa kode unik'}
                                      </div>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Catatan Transfer</span>
                                      <span>{desc.notes || 'Tidak ada catatan'}</span>
                                    </div>
                                  </div>
                                )}

                                {desc.configType === 'coupon_free' && (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Kode Kupon Promo</span>
                                      <strong style={{ color: '#10b981', fontFamily: 'monospace' }}>{desc.couponCode || 'PROMO-FREE-100'}</strong>
                                    </div>
                                    <div>
                                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block' }}>Potongan Diskon</span>
                                      <strong style={{ color: '#10b981' }}>100% (Rp {desc.discountAmount.toLocaleString('id-ID')})</strong>
                                    </div>
                                  </div>
                                )}

                                {/* Bukti Pembayaran Preview */}
                                {(desc.configType === 'manual_qris' || desc.configType === 'manual_bank' || Boolean(desc.proofUrl)) && (
                                  <div style={{ marginTop: '0.4rem', paddingTop: '0.65rem', borderTop: '1px dashed var(--border-light)' }}>
                                    <div style={{ fontSize: '0.74rem', fontWeight: 800, marginBottom: '0.45rem' }}>Lampiran Bukti Pembayaran:</div>
                                    {desc.proofUrl ? (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                                        <div style={{ width: '110px', height: '110px', borderRadius: '0.55rem', overflow: 'hidden', border: '1px solid var(--border-light)' }}>
                                          <AuthenticatedProofImage
                                            src={desc.proofUrl}
                                            alt="Bukti Pembayaran"
                                            apiToken={token}
                                            fallbackText="Bukti Rusak"
                                            onClick={(resolvedSrc) => {
                                              openDocumentPreview({
                                                file_url: resolvedSrc || desc.proofUrl,
                                                file_name: `Bukti_Bayar_Invoice_${desc.orderNumber}.jpg`
                                              });
                                            }}
                                            style={{
                                              width: '100%',
                                              height: '100%',
                                              objectFit: 'cover',
                                              cursor: 'pointer'
                                            }}
                                          />
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            openDocumentPreview({
                                              file_url: desc.proofUrl,
                                              file_name: `Bukti_Bayar_Invoice_${desc.orderNumber}.jpg`
                                            });
                                          }}
                                          style={{
                                            minHeight: '42px',
                                            padding: '0.5rem 0.9rem',
                                            borderRadius: '0.55rem',
                                            border: '1px solid var(--border-light)',
                                            backgroundColor: 'var(--bg-deep)',
                                            color: 'var(--text-primary)',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            whiteSpace: 'nowrap',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem'
                                          }}
                                        >
                                          <Maximize2 size={14} />
                                          <span>Perbesar Bukti</span>
                                        </button>
                                      </div>
                                    ) : (
                                      <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.65rem',
                                        padding: '0.75rem 0.9rem',
                                        borderRadius: '0.55rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px dashed var(--border-light)',
                                        color: 'var(--text-muted)',
                                        fontSize: '0.76rem'
                                      }}>
                                        <ImageIcon size={17} style={{ opacity: 0.7 }} />
                                        <span>Merchant belum mengunggah foto bukti pembayaran</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* 4. Jejak Waktu & Audit Verifikasi */}
                              <div style={{
                                padding: '0.75rem 0.9rem',
                                borderRadius: '0.7rem',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'space-between',
                                gap: '0.5rem 1rem',
                                fontSize: '0.74rem',
                                color: 'var(--text-secondary)'
                              }}>
                                <div>
                                  <span style={{ color: 'var(--text-muted)' }}>Dibuat: </span>
                                  <strong>{selectedOrder.created_at ? new Date(selectedOrder.created_at).toLocaleString('id-ID') : '-'}</strong>
                                </div>
                                {selectedOrder.paid_at && (
                                  <div>
                                    <span style={{ color: 'var(--text-muted)' }}>Diverifikasi: </span>
                                    <strong style={{ color: '#10b981' }}>{new Date(selectedOrder.paid_at).toLocaleString('id-ID')}</strong>
                                  </div>
                                )}
                                {desc.approvedByName && (
                                  <div>
                                    <span style={{ color: 'var(--text-muted)' }}>Verifikator: </span>
                                    <strong>{desc.approvedByName}</strong>
                                  </div>
                                )}
                                {desc.rejectionReason && (
                                  <div style={{ width: '100%', color: '#ef4444', paddingTop: '0.3rem', borderTop: '1px dashed var(--border-light)' }}>
                                    <strong>Alasan Penolakan:</strong> {desc.rejectionReason}
                                  </div>
                                )}
                              </div>

                              {/* 5. Panel Aksi Verifikasi & Trigger (Selalu Ada) */}
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '0.6rem',
                                paddingTop: '0.5rem',
                                borderTop: '1px solid var(--border-light)'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  {desc.configType === 'gateway_aulaa' && (
                                    <button
                                      type="button"
                                      disabled={syncingOrderId === selectedOrder.id}
                                      onClick={() => handleSyncOrderWithAulaa(selectedOrder.id)}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.55rem 0.95rem',
                                        borderRadius: '0.6rem',
                                        backgroundColor: 'rgba(56, 189, 248, 0.14)',
                                        border: '1px solid rgba(56, 189, 248, 0.35)',
                                        color: '#38bdf8',
                                        fontSize: '0.76rem',
                                        fontWeight: 700,
                                        whiteSpace: 'nowrap',
                                        cursor: syncingOrderId === selectedOrder.id ? 'not-allowed' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.4rem'
                                      }}
                                    >
                                      <RefreshCw size={14} className={syncingOrderId === selectedOrder.id ? 'animate-spin' : ''} />
                                      <span>{syncingOrderId === selectedOrder.id ? 'Sinkronisasi...' : 'Cek Status Aulaa'}</span>
                                    </button>
                                  )}

                                  {desc.customerPhone && (
                                    <a
                                      href={`https://wa.me/${desc.customerPhone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.55rem 0.9rem',
                                        borderRadius: '0.6rem',
                                        backgroundColor: 'var(--bg-card)',
                                        border: '1px solid var(--border-light)',
                                        color: 'var(--text-primary)',
                                        fontSize: '0.76rem',
                                        fontWeight: 700,
                                        textDecoration: 'none',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.35rem'
                                      }}
                                    >
                                      <Phone size={14} color="#10b981" />
                                      <span>Hubungi WA Merchant</span>
                                    </a>
                                  )}
                                </div>

                                {canManageFinance && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    {!desc.isPending && (
                                      <button
                                        type="button"
                                        disabled={actionLoadingOrder}
                                        onClick={() => handleUpdateOrderStatus(selectedOrder.id, 'pending_verification')}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 0.95rem',
                                          borderRadius: '0.6rem',
                                          backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                          border: '1px solid rgba(245, 158, 11, 0.35)',
                                          color: '#f59e0b',
                                          fontSize: '0.76rem',
                                          fontWeight: 700,
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <RotateCcw size={14} />
                                        <span>Set Pending</span>
                                      </button>
                                    )}

                                    {!desc.isRejected && (
                                      <button
                                        type="button"
                                        disabled={actionLoadingOrder}
                                        onClick={() => {
                                          setRejectionReason(desc.rejectionReason || '');
                                          setShowRejectModal(true);
                                        }}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 1rem',
                                          borderRadius: '0.6rem',
                                          border: '1px solid rgba(239, 68, 68, 0.35)',
                                          backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                          color: '#ef4444',
                                          fontWeight: 700,
                                          fontSize: '0.78rem',
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <XCircle size={14} />
                                        <span>{desc.isActive ? 'Cabut' : 'Tolak'}</span>
                                      </button>
                                    )}

                                    {!desc.isActive && !desc.isGatewayUninitialized && (
                                      <button
                                        type="button"
                                        disabled={actionLoadingOrder}
                                        onClick={() => handleUpdateOrderStatus(selectedOrder.id, 'active')}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.55rem 1.15rem',
                                          borderRadius: '0.6rem',
                                          border: 'none',
                                          backgroundColor: '#10b981',
                                          color: '#ffffff',
                                          fontWeight: 800,
                                          fontSize: '0.78rem',
                                          whiteSpace: 'nowrap',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <CheckCircle2 size={15} />
                                        <span>Terima &amp; Aktifkan</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })() : null
                    }
                  />
                  </div>
                </div>
              ) : financeSubTab === 'settings' ? (
                /* VIEW 2: KONFIGURASI SISTEM PEMBAYARAN PLATFORM */
                <div className="finance-scroll-pane" style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <PaymentModePicker
                    value={googleSettings.payment_system_mode || 'gateway_aulaa'}
                    gatewayEnabled={googleSettings.payment_gateway_aulaa_enabled}
                    manualEnabled={googleSettings.payment_manual_enabled}
                    onPatch={patch => setGoogleSettings(prev => ({ ...prev, ...patch }))}
                    onError={msg => showToast(msg, 'error')}
                  />
                  {/* Configuration Panels (Supports Single Mode, Combined Mode, or Maintenance Override) */}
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
                          padding: '1.25rem',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          {/* Active Banner */}
                          <div style={{
                            padding: '0.85rem 1rem',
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
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                Jika mode ini disimpan, checkout paket berbayar ditutup dan pengunjung melihat pengumuman berikut.
                              </span>
                            </div>
                          </div>

                          {/* 2-Column Grid */}
                          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '1.25rem' }}>
                            {/* Left: Inputs */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Judul Pengumuman:
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                                  onChange={(e) => setGoogleSettings(prev => ({ ...prev, payment_maintenance_title: e.target.value }))}
                                  placeholder="Sistem Pembayaran Dalam Pemeliharaan"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Isi Pesan Peringatan Pemeliharaan:
                                </label>
                                <textarea
                                  rows={4}
                                  value={googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                                  onChange={(e) => setGoogleSettings(prev => ({ ...prev, payment_maintenance_message: e.target.value }))}
                                  placeholder="Pesan pemeliharaan..."
                                  style={{
                                    width: '100%',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.8rem',
                                    lineHeight: 1.45,
                                    resize: 'vertical'
                                  }}
                                />
                              </div>
                            </div>

                            {/* Right: Live Preview */}
                            <div>
                              <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem' }}>
                                Pratinjau Halaman Checkout Pengunjung:
                              </label>
                              <div style={{
                                padding: '1.5rem 1.25rem',
                                borderRadius: '0.75rem',
                                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.05)' : '#fff7ed',
                                border: '1px dashed rgba(239, 68, 68, 0.35)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center',
                                gap: '0.65rem'
                              }}>
                                <div style={{
                                  width: '44px',
                                  height: '44px',
                                  borderRadius: '50%',
                                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                                  color: '#ef4444',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}>
                                  <ShieldAlert size={22} />
                                </div>
                                <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  {googleSettings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan'}
                                </h4>
                                <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45, maxWidth: '280px' }}>
                                  {googleSettings.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.'}
                                </p>
                                <div style={{
                                  marginTop: '0.25rem',
                                  fontSize: '0.7rem',
                                  color: 'var(--text-muted)',
                                  padding: '0.35rem 0.65rem',
                                  backgroundColor: 'var(--bg-card)',
                                  borderRadius: '0.45rem',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  Tombol checkout dinonaktifkan sementara
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    // PANEL 1: AULAA GATEWAY
                    const gatewayPanel = gwOn ? (
                        <div style={{
                          padding: '1.25rem',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          {/* Active Banner */}
                          <div style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <Zap size={20} color="#10b981" />
                              <div>
                                <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)', display: 'block' }}>
                                  Konfigurasi Gateway Aulaa.co
                                </strong>
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                  Transaksi pendaftaran dan upgrade merchant diproses otomatis via gateway Aulaa.
                                </span>
                              </div>
                            </div>
                            <a
                              href="https://aulaa.co/docs"
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                minHeight: '44px',
                                fontSize: '0.74rem',
                                color: '#10b981',
                                textDecoration: 'none',
                                fontWeight: 700,
                                padding: '0 0.75rem',
                                borderRadius: '0.45rem',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                backgroundColor: 'rgba(16, 185, 129, 0.05)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              <ExternalLink size={13} /> Dokumentasi API
                            </a>
                          </div>

                          {/* 2-Column Grid */}
                          <div className="finance-gateway-fields" style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.2fr', gap: '1.25rem' }}>
                            {/* Left: Sub-channel Toggles */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              <div>
                                <label style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block' }}>
                                  Sub-Kanal yang Ditampilkan di Checkout:
                                </label>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  Centang metode pembayaran yang ingin Anda aktifkan untuk dilihat oleh calon pengguna.
                                </span>
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {[
                                  { key: 'payment_aulaa_channel_qris', label: 'QRIS Instan', desc: 'GoPay, OVO, ShopeePay, BCA', icon: QrCode, color: '#10b981' },
                                  { key: 'payment_aulaa_channel_va', label: 'Virtual Account', desc: 'BCA, Mandiri, BRI, BNI', icon: CreditCard, color: '#0284c7' },
                                  { key: 'payment_aulaa_channel_ewallet', label: 'Dompet Digital', desc: 'DANA, LinkAja, AstraPay', icon: Zap, color: '#f59e0b' },
                                  { key: 'payment_aulaa_channel_cc', label: 'Kartu Kredit / Debit', desc: 'Visa, Mastercard, JCB', icon: CreditCard, color: '#a855f7' },
                                ].map(ch => {
                                  const isEnabled = googleSettings[ch.key] !== '0';
                                  const ChIcon = ch.icon;
                                  return (
                                    <div
                                      key={ch.key}
                                      onClick={() => setGoogleSettings(prev => ({ ...prev, [ch.key]: isEnabled ? '0' : '1' }))}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.65rem 0.85rem',
                                        borderRadius: '0.6rem',
                                        backgroundColor: isEnabled ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-main)',
                                        border: `1px solid ${isEnabled ? '#10b981' : 'var(--border-light)'}`,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between'
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                        <ChIcon size={18} color={ch.color} />
                                        <div>
                                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>{ch.label}</div>
                                          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>{ch.desc}</div>
                                        </div>
                                      </div>
                                      <input
                                        type="checkbox"
                                        checked={isEnabled}
                                        onChange={() => { }}
                                        style={{ accentColor: '#10b981', cursor: 'pointer', width: '18px', height: '18px' }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Right: API Credentials & Webhook Listener */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                              {gwOn && !String(googleSettings.aulaa_api_key || '').trim() && (
                                <div
                                  role="alert"
                                  style={{
                                    padding: '0.75rem 0.9rem',
                                    borderRadius: '0.65rem',
                                    backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                    border: '1px solid rgba(245, 158, 11, 0.42)',
                                    color: '#d97706',
                                    fontSize: '0.74rem',
                                    lineHeight: 1.48,
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: '0.5rem'
                                  }}
                                >
                                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                                  <div>
                                    <strong style={{ display: 'block', marginBottom: '0.12rem' }}>
                                      Konfigurasi Aulaa Belum Lengkap (API Key Kosong)
                                    </strong>
                                    Saluran pembayaran otomatis Aulaa aktif, namun <strong>Aulaa API Key</strong> belum diisi. Simpan API Key &amp; Webhook Secret lalu jalankan <strong>Uji Koneksi</strong> agar pelanggan dapat menerbitkan tagihan otomatis.
                                  </div>
                                </div>
                              )}
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                    Aulaa API Key:
                                  </label>
                                  <button className="finance-utility"
                                    type="button"
                                    onClick={() => setShowAulaaSecrets(!showAulaaSecrets)}
                                    style={{ minHeight: '44px', background: 'none', border: 'none', color: '#10b981', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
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
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    fontFamily: 'monospace'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Aulaa Webhook Secret (HMAC-SHA256):
                                </label>
                                <input
                                  type={showAulaaSecrets ? 'text' : 'password'}
                                  value={googleSettings.aulaa_webhook_secret || ''}
                                  onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_webhook_secret: e.target.value }))}
                                  placeholder="whsec_xxxxxxxxxxxxxxxxxxxxxxxx"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    fontFamily: 'monospace'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                  Base URL API:
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'}
                                  onChange={(e) => setGoogleSettings(prev => ({ ...prev, aulaa_base_url: e.target.value }))}
                                  placeholder="https://api.aulaa.co/v1"
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'var(--bg-main)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem'
                                  }}
                                />
                              </div>

                              {/* Test Connection Button & Live Indicator */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                  <button
                                    type="button"
                                    disabled={isTestingAulaa || !googleSettings.aulaa_api_key}
                                    onClick={handleTestAulaaConnection}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0.55rem 0.95rem',
                                      borderRadius: '0.5rem',
                                      backgroundColor: isTestingAulaa ? 'var(--bg-main)' : 'rgba(16, 185, 129, 0.15)',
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
                                    {isTestingAulaa ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
                                    <span>{isTestingAulaa ? 'Menguji Koneksi...' : 'Uji Koneksi & Cek Metode Aktif'}</span>
                                  </button>
                                </div>

                                {/* Live Result Feedback */}
                                {aulaaTestResult && (
                                  <div style={{
                                    padding: '0.75rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: aulaaTestResult.success ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                    border: `1px solid ${aulaaTestResult.success ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.35rem'
                                  }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 700, color: aulaaTestResult.success ? '#10b981' : '#ef4444' }}>
                                      {aulaaTestResult.success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                                      <span>{aulaaTestResult.message}</span>
                                    </div>
                                    {aulaaTestResult.methods && aulaaTestResult.methods.length > 0 && (
                                      <div>
                                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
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
                                                backgroundColor: 'var(--bg-card)',
                                                border: '1px solid var(--border-light)',
                                                color: 'var(--text-primary)'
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

                              {/* Webhook URL Box */}
                              <div style={{
                                padding: '0.75rem',
                                borderRadius: '0.6rem',
                                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                                border: '1px solid rgba(16, 185, 129, 0.25)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.35rem'
                              }}>
                                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#10b981' }}>
                                  URL Webhook Catavor:
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <code style={{
                                    flex: 1,
                                    fontSize: '0.72rem',
                                    padding: '0.35rem 0.5rem',
                                    backgroundColor: 'var(--bg-card)',
                                    borderRadius: '0.35rem',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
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
                                        setTimeout(() => setCopiedWebhookUrl(false), 2000);
                                        showToast('URL webhook berhasil disalin!', 'success');
                                      }
                                    }}
                                    style={{
                                      minHeight: '44px',
                                      padding: '0 0.65rem',
                                      borderRadius: '0.4rem',
                                      backgroundColor: copiedWebhookUrl ? '#10b981' : 'var(--bg-card)',
                                      color: copiedWebhookUrl ? '#ffffff' : 'var(--text-primary)',
                                      border: '1px solid var(--border-light)',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.25rem'
                                    }}
                                  >
                                    {copiedWebhookUrl ? <CheckCheck size={13} /> : <Copy size={13} />}
                                    <span>{copiedWebhookUrl ? 'Tersalin' : 'Salin'}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                    ) : null;

                    // PANEL 2: MANUAL PAYMENTS (QRIS, BANK TRANSFER, E-WALLET)
                    const isQrisStaged = (googleSettings.payment_qris_manual_image || '').trim() !== savedQrisImageRef.current;
                    const qrisImageControl = (
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.45rem' }}>
                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span>Gambar QRIS Merchant:</span>
                              {isQrisStaged ? (
                                <span style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  padding: '0.12rem 0.45rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: 'rgba(245, 158, 11, 0.15)',
                                  color: '#d97706',
                                  border: '1px solid rgba(245, 158, 11, 0.3)'
                                }}>
                                  Draf Belum Disimpan
                                </span>
                              ) : googleSettings.payment_qris_manual_image ? (
                                <span style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  padding: '0.12rem 0.45rem',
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
                                  color: 'var(--text-muted)',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  padding: '0.1rem 0.35rem',
                                  textDecoration: 'underline'
                                }}
                                title="Kembalikan ke gambar QRIS yang terakhir disimpan"
                              >
                                Batal / Kembalikan ke Awal
                              </button>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{ width: '74px', height: '74px', borderRadius: '0.65rem', overflow: 'hidden', flexShrink: 0 }}>
                              <SafeImage
                                src={googleSettings.payment_qris_manual_image}
                                alt="QRIS Merchant"
                                emptyLabel="Belum Ada QRIS"
                                emptySubLabel="Unggah berkas QRIS"
                                errorLabel="QRIS Rusak"
                                errorSubLabel="Tidak terbaca"
                                compact={true}
                                objectFit="contain"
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
                                placeholder="Unggah file atau masukkan URL gambar..."
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.45rem 0.65rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'var(--bg-main)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.76rem'
                                }}
                              />
                              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                <label style={{
                                  minHeight: '44px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0 0.75rem',
                                  borderRadius: '0.45rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: isUploadingQRISImage ? 'not-allowed' : 'pointer',
                                  width: 'fit-content'
                                }}>
                                  <Upload size={13} color="#0284c7" />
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
                                      minHeight: '44px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      padding: '0 0.75rem',
                                      borderRadius: '0.45rem',
                                      backgroundColor: 'transparent',
                                      border: '1px solid var(--border-light)',
                                      color: '#ef4444',
                                      fontSize: '0.72rem',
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
                          device="tablet"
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
              ) : (
                /* VIEW 3: MANAJEMEN KUPON PLATFORM (TABLET) */
                <div className="finance-scroll-pane" style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Top Bar: Search & Stats */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    backgroundColor: 'var(--bg-card)',
                    padding: '1rem 1.25rem',
                    borderRadius: '0.85rem',
                    border: '1px solid var(--border-light)'
                  }}>
                    <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
                      <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                      <input
                        type="text"
                        aria-label="Cari kupon"
                        placeholder="Cari kode atau label kupon..."
                        value={couponSearchFilter}
                        onChange={(e) => setCouponSearchFilter(e.target.value)}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.6rem 0.85rem 0.6rem 2.35rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.82rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    {/* Stats badges */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', fontSize: '0.75rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Total: </span>
                        <strong style={{ color: 'var(--text-primary)' }}>{couponPage.summary.total ?? 0}</strong>
                      </div>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: '0.75rem' }}>
                        <span style={{ color: '#10b981' }}>Aktif: </span>
                        <strong style={{ color: '#10b981' }}>{couponPage.summary.active ?? 0}</strong>
                      </div>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(2, 132, 199, 0.1)', border: '1px solid rgba(2, 132, 199, 0.25)', fontSize: '0.75rem' }}>
                        <span style={{ color: '#0284c7' }}>Diskon: </span>
                        <strong style={{ color: '#0284c7' }}>{couponPage.summary.discount ?? 0}</strong>
                      </div>
                      <div style={{ padding: '0.45rem 0.85rem', borderRadius: '0.55rem', backgroundColor: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.25)', fontSize: '0.75rem' }}>
                        <span style={{ color: '#f59e0b' }}>Gratis: </span>
                        <strong style={{ color: '#f59e0b' }}>{couponPage.summary.free ?? 0}</strong>
                      </div>
                    </div>
                  </div>

                  <CouponFilters Picker={TabletCustomSelect} facets={couponPage.facets} ready={couponPage.ready} status={couponPage.status} kind={couponPage.kind}
                    onStatus={couponPage.setStatus} onKind={couponPage.setKind} />
                  {/* Coupons Table */}
                  {couponPage.error ? null : loadingCoupons ? (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      Memuat data kupon...
                    </div>
                  ) : (() => {
                    const filtered = coupons;
                    if (filtered.length === 0) {
                      return (
                        <div style={{
                          textAlign: 'center',
                          padding: '3.5rem 1.5rem',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.75rem'
                        }}>
                          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--bg-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Tag size={28} style={{ color: 'var(--text-muted)' }} />
                          </div>
                          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            {couponSearchFilter ? 'Kupon Tidak Ditemukan' : 'Belum Ada Kupon Diskon'}
                          </div>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, maxWidth: '380px', lineHeight: 1.5 }}>
                            {couponSearchFilter
                              ? `Tidak ada kupon yang cocok dengan kata kunci "${couponSearchFilter}".`
                              : 'Buat kupon promosi atau kupon uji coba gratis untuk merchant pertama Anda.'}
                          </p>
                          {!couponSearchFilter && (
                            <button
                              type="button"
                              className="finance-action"
                              onClick={handleOpenCreateCouponModal}
                              style={{
                                minHeight: '44px',
                                padding: '0 1.25rem',
                                borderRadius: '0.65rem',
                                backgroundColor: '#10b981',
                                border: 'none',
                                color: '#ffffff',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                marginTop: '0.5rem'
                              }}
                            >
                              <Plus size={16} />
                              <span>Buat Kupon Pertama</span>
                            </button>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div style={{
                        backgroundColor: 'var(--bg-card)',
                        borderRadius: '0.85rem',
                        border: '1px solid var(--border-light)',
                        overflow: 'hidden'
                      }}>
                        <div style={{ overflowX: 'auto' }}>
                          <table className="finance-coupons" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                            <thead>
                              <tr style={{ backgroundColor: 'var(--bg-deep)', borderBottom: '1px solid var(--border-light)' }}>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)' }}>Kode Kupon</th>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)' }}>Deskripsi</th>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)' }}>Tipe &amp; Diskon</th>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)' }}>Pemakaian</th>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)' }}>Berlaku</th>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)' }}>Status</th>
                                <th style={{ padding: '0.85rem 1rem', fontWeight: 800, color: 'var(--text-muted)', textAlign: 'center' }}>Aksi</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filtered.map((item: any) => {
                                const isFree = item.type === 'free';
                                const isExpired = item.expires_at && new Date(item.expires_at) < new Date();
                                const isLimitReached = item.usage_limit > 0 && item.used_count >= item.usage_limit;

                                return (
                                  <tr key={item.id || item.code} style={{ borderBottom: '1px solid var(--border-light)' }}>
                                    <td style={{ padding: '0.85rem 1rem' }}>
                                      <span className="finance-field-label" aria-hidden="true">Kode kupon</span>
                                      <span style={{ fontFamily: 'monospace', fontWeight: 900, fontSize: '0.88rem', color: 'var(--text-primary)', letterSpacing: '0.04em' }}>
                                        {item.code}
                                      </span>
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                      <span className="finance-field-label" aria-hidden="true">Deskripsi</span>
                                      <div>{item.label}</div>
                                      <div style={{ marginTop: '0.35rem' }}>
                                        <CouponPlanBadges
                                          applicablePlans={item.applicable_plans}
                                          plans={couponPlanOptions}
                                          isDark={isDark}
                                        />
                                      </div>
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem' }}>
                                      <span className="finance-field-label" aria-hidden="true">Jenis dan diskon</span>
                                      <span style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 800,
                                        padding: '0.2rem 0.6rem',
                                        borderRadius: '999px',
                                        backgroundColor: isFree ? 'rgba(16, 185, 129, 0.12)' : 'rgba(2, 132, 199, 0.12)',
                                        color: isFree ? '#10b981' : '#0284c7',
                                        border: isFree ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(2, 132, 199, 0.3)'
                                      }}>
                                        {isFree ? '100% GRATIS' : `Rp ${Number(item.discount || 0).toLocaleString('id-ID')}`}
                                      </span>
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem', color: 'var(--text-primary)' }}>
                                      <span className="finance-field-label" aria-hidden="true">Pemakaian</span>
                                      <strong>{item.used_count || 0}</strong> {item.usage_limit > 0 ? `/ ${item.usage_limit}` : <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>(Bebas)</span>}
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                                      <span className="finance-field-label" aria-hidden="true">Berlaku hingga</span>
                                      {item.expires_at ? new Date(item.expires_at).toLocaleDateString('id-ID') : 'Permanen'}
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem' }}>
                                      <span className="finance-field-label" aria-hidden="true">Status</span>
                                      <span style={{
                                        fontSize: '0.7rem',
                                        fontWeight: 800,
                                        padding: '0.2rem 0.55rem',
                                        borderRadius: '999px',
                                        backgroundColor: !item.is_active ? 'rgba(239, 68, 68, 0.12)' : (isExpired || isLimitReached ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)'),
                                        color: !item.is_active ? '#ef4444' : (isExpired || isLimitReached ? '#f59e0b' : '#10b981'),
                                        border: !item.is_active ? '1px solid rgba(239, 68, 68, 0.25)' : (isExpired || isLimitReached ? '1px solid rgba(245, 158, 11, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)')
                                      }}>
                                        {!item.is_active ? 'NONAKTIF' : (isExpired ? 'KEDALUWARSA' : (isLimitReached ? 'HABIS' : 'AKTIF'))}
                                      </span>
                                    </td>
                                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                        <button
                                          type="button"
                                          onClick={() => handleToggleCoupon(item.code)}
                                          disabled={togglingCouponCode === item.code}
                                          title={item.is_active ? 'Nonaktifkan kupon' : 'Aktifkan kupon'}
                                          style={{
                                            minHeight: '44px',
                                            minWidth: '44px',
                                            borderRadius: '0.45rem',
                                            border: '1px solid var(--border-light)',
                                            backgroundColor: item.is_active ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                                            color: item.is_active ? '#ef4444' : '#10b981',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                          }}
                                        >
                                          <Power size={14} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenEditCouponModal(item)}
                                          title="Edit kupon"
                                          style={{
                                            minHeight: '44px',
                                            minWidth: '44px',
                                            borderRadius: '0.45rem',
                                            border: '1px solid var(--border-light)',
                                            backgroundColor: 'var(--bg-deep)',
                                            color: 'var(--text-primary)',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                          }}
                                        >
                                          <Edit2 size={14} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setConfirmPortalAction({
                                              title: 'Hapus Kupon Promosi?',
                                              message: `Yakin ingin menghapus kupon "${item.code}" secara permanen?`,
                                              confirmLabel: 'Ya, Hapus Kupon',
                                              tone: 'danger',
                                              onConfirm: () => handleDeleteCoupon(item.code)
                                            });
                                          }}
                                          disabled={deletingCouponCode === item.code}
                                          title="Hapus kupon"
                                          style={{
                                            minHeight: '44px',
                                            minWidth: '44px',
                                            borderRadius: '0.45rem',
                                            border: '1px solid var(--border-light)',
                                            backgroundColor: 'transparent',
                                            color: '#ef4444',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                          }}
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                  <FinancePager list={couponPage} device="tablet" />
                </div>
              )}

              {financeSubTab === 'plans' && canManagePlans && (
                <div style={{ padding: '1rem 1.25rem' }}>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSubscriptionPlansConsole
                    device="tablet"
                    token={token}
                    isDark={isDark}
                    theme={theme as any}
                    onToast={(msg, type) => showToast(msg, type || 'success')}
                  />
</React.Suspense>
                </div>
              )}
            </div>
          )}

          {/* Tablet Add/Edit Coupon Modal Dialog */}
          {showCouponModal && (
            <div
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                backdropFilter: 'blur(6px)',
                zIndex: 10000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1.5rem',
                animation: 'fadeIn 0.2s ease'
              }}
              onClick={() => setShowCouponModal(false)}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '520px',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '1rem',
                  border: '1px solid var(--border-light)',
                  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.4)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column'
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div style={{
                  padding: '1.25rem 1.5rem',
                  borderBottom: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Tag size={20} color="#10b981" />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                        {editingCoupon ? `Edit Kupon ${editingCoupon.code}` : 'Tambah Kupon Baru'}
                      </h3>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Konfigurasi voucher promosi untuk pendaftaran toko.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCouponModal(false)}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '0.45rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'transparent',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Modal Form */}
                <form onSubmit={handleSaveCoupon} style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                      Kode Kupon (Wajib Huruf Besar/Angka) *
                    </label>
                    <input
                      {...buildCouponInputProps(
                        (val) => setCouponForm((prev) => ({ ...prev, code: val })),
                        { stripInvalidChars: true },
                      )}
                      required
                      placeholder="CONTOH: CATAVOR100"
                      value={couponForm.code}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.85rem',
                        textTransform: 'uppercase',
                        fontWeight: 800,
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                      Label / Deskripsi Kupon *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Gratis Uji Coba Pro 1 Tahun"
                      value={couponForm.label}
                      onChange={(e) => setCouponForm({ ...couponForm, label: e.target.value })}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.85rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Type selector */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                      Tipe Diskon
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => setCouponForm({ ...couponForm, type: 'discount' })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: couponForm.type === 'discount' ? '2px solid #10b981' : '1px solid var(--border-light)',
                          backgroundColor: couponForm.type === 'discount' ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-deep)',
                          color: couponForm.type === 'discount' ? '#10b981' : 'var(--text-muted)',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Percent size={15} />
                        <span>Potongan Nominal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCouponForm({ ...couponForm, type: 'free', discount: 0 })}
                        style={{
                          minHeight: '44px',
                          borderRadius: '0.55rem',
                          border: couponForm.type === 'free' ? '2px solid #10b981' : '1px solid var(--border-light)',
                          backgroundColor: couponForm.type === 'free' ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-deep)',
                          color: couponForm.type === 'free' ? '#10b981' : 'var(--text-muted)',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Sparkles size={15} />
                        <span>Gratis 100% (Free)</span>
                      </button>
                    </div>
                  </div>

                  {couponForm.type === 'discount' && (
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                        Nominal Potongan Harga (Rp) *
                      </label>
                      <input
                        type="number"
                        min="1000"
                        step="1000"
                        required
                        value={couponForm.discount}
                        onChange={(e) => setCouponForm({ ...couponForm, discount: Number(e.target.value) })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                        Batas Pemakaian (0 = Bebas)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={couponForm.usage_limit}
                        onChange={(e) => setCouponForm({ ...couponForm, usage_limit: Number(e.target.value) })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                        Tanggal Kedaluwarsa
                      </label>
                      <input
                        type="date"
                        value={couponForm.expires_at}
                        onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-primary)',
                          fontSize: '0.85rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </div>

                  <CouponPlanScopePicker
                    value={couponForm.applicable_plans}
                    onChange={(nextPlans) => setCouponForm({ ...couponForm, applicable_plans: nextPlans })}
                    plans={couponPlanOptions}
                    loadingPlans={loadingCouponPlans}
                    isDark={isDark}
                    minTouchHeight={44}
                    surfaceColor="var(--bg-card)"
                    cardAltColor="var(--bg-deep)"
                    borderColor="var(--border-light)"
                    textPrimaryColor="var(--text-primary)"
                    textSecondaryColor="var(--text-muted)"
                  />

                  {/* Is Active */}
                  <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    cursor: 'pointer',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)'
                  }}>
                    <input
                      type="checkbox"
                      checked={couponForm.is_active}
                      onChange={(e) => setCouponForm({ ...couponForm, is_active: e.target.checked })}
                      style={{ width: '18px', height: '18px', accentColor: '#10b981' }}
                    />
                    <div>
                      <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)', display: 'block' }}>Kupon Aktif</strong>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Kupon dapat langsung digunakan saat checkout toko.</span>
                    </div>
                  </label>

                  {/* Modal Actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setShowCouponModal(false)}
                      style={{
                        minHeight: '44px',
                        padding: '0 1.25rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'transparent',
                        color: 'var(--text-muted)',
                        fontSize: '0.84rem',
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
                        minHeight: '44px',
                        padding: '0 1.5rem',
                        borderRadius: '0.55rem',
                        border: 'none',
                        backgroundColor: '#10b981',
                        color: '#ffffff',
                        fontSize: '0.84rem',
                        fontWeight: 800,
                        cursor: savingCoupon ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {savingCoupon ? 'Menyimpan...' : (editingCoupon ? 'Simpan Perubahan' : 'Buat Kupon')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 6: STAFF & RBAC */}
          {(activeView === 'staff' || activeView === 'rbac') && canAccessRBAC && (
            <div style={{ height: '100%', overflowY: 'auto' }}>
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
            <div style={{ padding: '1.25rem', height: '100%', overflowY: 'auto', boxSizing: 'border-box' }}>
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
              />
</React.Suspense>
            </ErrorBoundary>
          )}

          {activeView === 'automation' && canAccessAutomation && (
            <div style={{ padding: '1.25rem', height: '100%', overflowY: 'auto', boxSizing: 'border-box' }}>
              <ErrorBoundary sectionName="Mesin otomasi">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AutomationConsole token={token} canManage={hasPermission(currentUser, 'system:automation:manage') || isSuperAdmin(currentUser)}
                  device="tablet" theme={theme} isDark={isDark} revision={automationRevision} Catalog={AutomationCatalog} />
</React.Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* TAB 9: MONETIZATION (GOOGLE ADSENSE & GA4) */}
          {activeView === 'monetization' && canAccessMonetization && (
            <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', boxSizing: 'border-box', height: '100%' }}>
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
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--bg-main)' }}>
              {/* Segmented Sub-Tab Switcher Bar */}
              <div style={{
                padding: '0.85rem 1.5rem',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                flexWrap: 'wrap'
              }}>
                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('company')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'company' ? '#2563eb' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'company' ? 'rgba(37, 99, 235, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'company' ? '#2563eb' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'company' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Building2 size={17} />
                    <span>Profil Perusahaan &amp; Kontak</span>
                  </button>
                )}

                {(canManageSystemSettings || canAccessMasterData) && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('branding')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'branding' ? '#0284c7' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'branding' ? 'rgba(2, 132, 199, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'branding' ? '#0284c7' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'branding' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <ImageIcon size={17} />
                    <span>Branding &amp; Logo</span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('faq')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'faq' ? '#d97706' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'faq' ? 'rgba(217, 119, 6, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'faq' ? '#d97706' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'faq' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <HelpCircle size={17} />
                    <span>Master FAQ</span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('rekber')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'rekber' ? '#10b981' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'rekber' ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'rekber' ? '#10b981' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'rekber' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <ShieldCheck size={17} />
                    <span>Proteksi Rekber Syariah</span>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                      color: googleSettings.rekber_enabled !== '0' ? '#10b981' : '#ef4444'
                    }}>
                      {googleSettings.rekber_enabled !== '0' ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('domains')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'domains' ? 'var(--primary)' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'domains' ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'domains' ? 'var(--primary)' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'domains' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Globe size={17} />
                    <span>Whitelist Domain Aman</span>
                  </button>
                )}

                {canManageSupportTemplates && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('templates')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'templates' ? '#8b5cf6' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'templates' ? 'rgba(139, 92, 246, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'templates' ? '#8b5cf6' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'templates' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Zap size={17} />
                    <span>Template Balasan CS</span>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: 'rgba(139, 92, 246, 0.2)',
                      color: '#8b5cf6'
                    }}>
                      {templatePagination.total || cannedTemplates.length}
                    </span>
                  </button>
                )}

                {canManageSystemSettings && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMasterSubTab('policies')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem 1.15rem',
                      borderRadius: '0.75rem',
                      border: `1.5px solid ${masterSubTab === 'policies' ? '#10b981' : 'var(--border-light)'}`,
                      backgroundColor: masterSubTab === 'policies' ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                      color: masterSubTab === 'policies' ? '#10b981' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: masterSubTab === 'policies' ? 800 : 600,
                      cursor: 'pointer',
                      minHeight: '44px',
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <Scale size={17} />
                    <span>Kebijakan &amp; Legalitas</span>
                    <span style={{
                      fontSize: '0.65rem',
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      fontWeight: 700,
                      backgroundColor: 'rgba(16, 185, 129, 0.2)',
                      color: '#10b981'
                    }}>
                      7 Dokumen
                    </span>
                  </button>
                )}
              </div>

              {/* Subtab Content Area */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                {!canManageSystemSettings && masterSubTab !== 'templates' && masterSubTab !== 'branding' && (
                  <AccessDeniedPanel
                    moduleName="Konfigurasi Master Sistem"
                    roleSlug={currentUser?.platform_role}
                    isDark={isDark}
                    onBack={canManageSupportTemplates ? () => handleSwitchMasterSubTab('templates') : undefined}
                    backLabel="Buka Template Balasan CS"
                  />
                )}
                {/* SUBTAB 1: REKBER SYARIAH ESCROW */}
                {canManageSystemSettings && masterSubTab === 'rekber' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {/* Security Advisory Callout */}
                      <div style={{
                        padding: '1rem 1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.06)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem'
                      }}>
                        <div style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(16, 185, 129, 0.15)',
                          color: '#10b981',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <Lock size={18} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <strong style={{ fontSize: '0.88rem', color: '#10b981' }}>
                            Otoritas Terpusat Platform
                          </strong>
                          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            Platform Catavor bermitra resmi eksklusif dengan <strong>rekbersyariah.com</strong>. Layanan Rekber Syariah aktif untuk 6 tipe katalog: <strong>Barang Fisik, Menu Kuliner, Item Digital, Jasa & Layanan, Tanaman, dan Satwa/Hewan</strong> (Properti otomatis dikecualikan via Notaris/PPAT).
                          </p>
                        </div>
                      </div>

                      {/* Main Configuration Form */}
                      <form onSubmit={handleSaveRekberSettings} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {/* 1. MASTER TOGGLE & CREDENTIALS CARD */}
                        <div style={{
                          padding: '1.25rem',
                          borderRadius: '1rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-light)' }}>
                            <div>
                              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                Status Master Layanan Rekber
                              </h4>
                              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                Kontrol global izin transaksi Rekber Syariah di seluruh katalog platform
                              </p>
                            </div>

                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }}>
                              <span style={{
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                padding: '0.2rem 0.65rem',
                                borderRadius: '999px',
                                backgroundColor: googleSettings.rekber_enabled !== '0'
                                  ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.12)')
                                  : (isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.12)'),
                                color: googleSettings.rekber_enabled !== '0' ? '#10b981' : '#ef4444',
                                border: `1px solid ${googleSettings.rekber_enabled !== '0' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`
                              }}>
                                {googleSettings.rekber_enabled !== '0' ? 'Aktif' : 'Nonaktif'}
                              </span>
                              <input
                                type="checkbox"
                                checked={googleSettings.rekber_enabled !== '0'}
                                onChange={(e) => setGoogleSettings(prev => ({
                                  ...prev,
                                  rekber_enabled: e.target.checked ? '1' : '0'
                                }))}
                                style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: '#10b981' }}
                              />
                            </label>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem' }}>
                            {/* Left Column: Text Inputs */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              {/* Partner Name */}
                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                                  Nama Layanan Mitra
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.rekber_partner_name || 'Rekber Syariah'}
                                  onChange={(e) => setGoogleSettings(prev => ({ ...prev, rekber_partner_name: e.target.value }))}
                                  placeholder="Contoh: Rekber Syariah"
                                  style={{
                                    width: '100%',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>

                              {/* Official Website URL */}
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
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
                                        fontSize: '0.72rem',
                                        color: '#10b981',
                                        fontWeight: 700,
                                        textDecoration: 'none'
                                      }}
                                    >
                                      <span>Tes Buka</span>
                                      <ExternalLink size={12} />
                                    </a>
                                  )}
                                </div>
                                <input
                                  type="url"
                                  value={googleSettings.rekber_website_url !== undefined ? googleSettings.rekber_website_url : 'https://rekbersyariah.com'}
                                  onChange={(e) => setGoogleSettings(prev => ({ ...prev, rekber_website_url: e.target.value }))}
                                  placeholder="https://rekbersyariah.com"
                                  style={{
                                    width: '100%',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>

                              {/* WhatsApp Number */}
                              <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                                  Nomor WhatsApp Resmi Admin Rekber
                                </label>
                                <input
                                  type="text"
                                  value={googleSettings.rekber_wa_number || ''}
                                  onChange={(e) => setGoogleSettings(prev => ({
                                    ...prev,
                                    rekber_wa_number: e.target.value.replace(/[^0-9]/g, '')
                                  }))}
                                  placeholder="Contoh: 62811220227 (Default resmi)"
                                  style={{
                                    width: '100%',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem', display: 'block' }}>
                                  Format angka internasional tanpa tanda plus atau spasi (contoh: 62811220227).
                                </span>
                              </div>
                            </div>

                            {/* Right Column: Logo Upload */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <ImageIcon size={16} style={{ color: '#10b981' }} />
                                <span>Logo / Ikon Resmi Partner Rekber</span>
                              </label>

                              <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.85rem',
                                padding: '1rem',
                                borderRadius: '0.85rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px dashed var(--border-light)'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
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
                                      alt="Logo Partner"
                                      emptyLabel="Logo Belum Diunggah"
                                      emptySubLabel="Pilih berkas PNG/SVG"
                                      errorLabel="Logo Rusak"
                                      errorSubLabel="Tidak terbaca"
                                      compact={true}
                                      objectFit="contain"
                                      title={googleSettings.rekber_logo_url ? "Logo Partner Rekber" : "Logo mitra belum diunggah"}
                                    />
                                  </div>

                                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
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
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                      <button
                                        type="button"
                                        onClick={() => rekberLogoInputRef.current?.click()}
                                        disabled={isUploadingRekberLogo}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.4rem',
                                          padding: '0.5rem 0.85rem',
                                          fontSize: '0.78rem',
                                          fontWeight: 700,
                                          borderRadius: '0.55rem',
                                          border: '1px solid var(--border-light)',
                                          backgroundColor: 'var(--bg-card)',
                                          color: 'var(--text-primary)',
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
                                            <span>Pilih Gambar</span>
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
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem',
                                            padding: '0.5rem 0.75rem',
                                            fontSize: '0.78rem',
                                            fontWeight: 700,
                                            borderRadius: '0.55rem',
                                            border: '1px solid rgba(239, 68, 68, 0.3)',
                                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                            color: '#ef4444',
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

                                <input
                                  type="text"
                                  value={visibleImageUrlValue(googleSettings.rekber_logo_url)}
                                  onChange={(e) => {
                                    revokePendingBlobUrl(pendingRekberLogo?.previewUrl);
                                    setPendingRekberLogo(null);
                                    setGoogleSettings(prev => ({ ...prev, rekber_logo_url: e.target.value }));
                                  }}
                                  placeholder="Atau tempel URL gambar (https://...)"
                                  style={{
                                    width: '100%',
                                    padding: '0.55rem 0.75rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-card)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.78rem',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                  }}
                                />

                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                  Tampil di Landing Page platform (seksi Transaksi Aman) dan dialog info rekber katalog publik.
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 2. DYNAMIC MESSAGE TEMPLATES CARD */}
                        <div style={{
                          padding: '1.25rem',
                          borderRadius: '1rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem'
                        }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Format Template Pesan WhatsApp
                            </h4>
                            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              Template teks pesan otomatis saat pembeli mengklik aksi transaksi Rekber di katalog publik
                            </p>
                          </div>

                          {/* Dynamic Variables Guide Chips */}
                          <div style={{
                            padding: '0.75rem 1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px dashed var(--border-light)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem'
                          }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Tag size={13} style={{ color: '#0284c7' }} />
                              <span>Klik variabel di bawah untuk menyisipkan ke dalam draf template:</span>
                            </span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                              {[
                                { code: '{item_name}', label: 'Nama Produk', icon: <ShoppingBag size={11} /> },
                                { code: '{item_price}', label: 'Harga', icon: <DollarSign size={11} /> },
                                { code: '{item_type_label}', label: 'Label Kategori', icon: <Layers size={11} /> },
                                { code: '{store_title}', label: 'Nama Toko', icon: <StoreIcon size={11} /> },
                                { code: '{rekber_website_url}', label: 'URL Website', icon: <Globe size={11} /> },
                                { code: '{rekber_website_domain}', label: 'Domain Web', icon: <LinkIcon size={11} /> },
                                { code: '{rekber_wa_number}', label: 'No WA Rekber', icon: <PhoneCall size={11} /> },
                                { code: '{rekber_wa_section}', label: 'Paragraf Bantuan', icon: <ShieldCheck size={11} /> },
                              ].map((item, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    const keyName = `rekber_template_${rekberActiveTemplateTab}`;
                                    setGoogleSettings(prev => ({
                                      ...prev,
                                      [keyName]: `${prev[keyName] || ''} ${item.code}`
                                    }));
                                  }}
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: '0.45rem',
                                    backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                                    color: isDark ? '#38bdf8' : '#0284c7',
                                    border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(2, 132, 199, 0.2)'}`,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <span>{item.icon}</span>
                                  <code>{item.code}</code>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* 6 Category Tabs */}
                          <div style={{ display: 'flex', gap: '0.4rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem', overflowX: 'auto', scrollbarWidth: 'thin', WebkitOverflowScrolling: 'touch' }}>
                            {[
                              { key: 'physical', label: 'Barang Fisik', icon: <Package size={14} /> },
                              { key: 'food', label: 'Kuliner', icon: <Utensils size={14} /> },
                              { key: 'digital', label: 'Item Digital', icon: <FileCode size={14} /> },
                              { key: 'service', label: 'Jasa/Layanan', icon: <Briefcase size={14} /> },
                              { key: 'plant', label: 'Tanaman', icon: <Sprout size={14} /> },
                              { key: 'fauna', label: 'Satwa/Hewan', icon: <PawPrint size={14} /> },
                            ].map((tab) => (
                              <button
                                key={tab.key}
                                type="button"
                                onClick={() => setRekberActiveTemplateTab(tab.key as any)}
                                style={{
                                  padding: '0.45rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  border: `1px solid ${rekberActiveTemplateTab === tab.key ? '#10b981' : 'transparent'}`,
                                  backgroundColor: rekberActiveTemplateTab === tab.key
                                    ? (isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)')
                                    : 'transparent',
                                  color: rekberActiveTemplateTab === tab.key ? '#10b981' : 'var(--text-muted)',
                                  fontSize: '0.78rem',
                                  fontWeight: rekberActiveTemplateTab === tab.key ? 800 : 600,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.4rem',
                                  minHeight: '44px',
                                  minWidth: '44px'
                                }}
                              >
                                <span>{tab.icon}</span>
                                <span>{tab.label}</span>
                              </button>
                            ))}
                          </div>

                          {/* 2-Column Split: Active Textarea & Live Simulation */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
                            {/* Left: Textarea Editor */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                              <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                                Edit Format Teks Template:
                              </label>
                              <textarea
                                rows={7}
                                value={googleSettings[`rekber_template_${rekberActiveTemplateTab}`] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setGoogleSettings(prev => {
                                    const next = { ...prev, [`rekber_template_${rekberActiveTemplateTab}`]: val };
                                    if (rekberActiveTemplateTab === 'physical') {
                                      next.rekber_template_general = val;
                                    }
                                    return next;
                                  });
                                }}
                                placeholder={REKBER_FACTORY_DEFAULTS[`rekber_template_${rekberActiveTemplateTab}`]}
                                style={{
                                  width: '100%',
                                  padding: '0.75rem',
                                  borderRadius: '0.65rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.8rem',
                                  fontFamily: 'monospace',
                                  lineHeight: 1.5,
                                  outline: 'none',
                                  boxSizing: 'border-box',
                                  resize: 'vertical'
                                }}
                              />
                            </div>

                            {/* Right: Real-Time WhatsApp Live Simulation Preview */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                              <label style={{ fontSize: '0.76rem', fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <MessageSquare size={13} />
                                <span>Pratinjau Balon Pesan WhatsApp (Simulasi Nyata):</span>
                              </label>
                              <div style={{
                                padding: '0.85rem 1rem',
                                borderRadius: '0.75rem',
                                backgroundColor: isDark ? '#064e3b' : '#dcfce7',
                                color: isDark ? '#ecfdf5' : '#14532d',
                                fontSize: '0.78rem',
                                lineHeight: 1.5,
                                whiteSpace: 'pre-wrap',
                                border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.25)'}`,
                                minHeight: '150px',
                                maxHeight: '240px',
                                overflowY: 'auto'
                              }}>
                                {(() => {
                                  const websiteUrl = googleSettings.rekber_website_url || 'https://rekbersyariah.com';
                                  let websiteDomain = 'rekbersyariah.com';
                                  try {
                                    websiteDomain = new URL(websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`).hostname || 'rekbersyariah.com';
                                  } catch { }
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

                                  return (tmpl || '')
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
                        </div>

                        {/* Submit & Reset Actions */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
                          <button
                            type="button"
                            onClick={handleResetRekberDefaults}
                            disabled={isSavingSettings}
                            style={{
                              padding: '0.65rem 1.15rem',
                              borderRadius: '0.65rem',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              backgroundColor: 'transparent',
                              color: '#ef4444',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                              minHeight: '44px'
                            }}
                          >
                            Reset Standar Pabrik
                          </button>

                          <button
                            type="submit"
                            disabled={isSavingSettings}
                            style={{
                              padding: '0.65rem 1.5rem',
                              borderRadius: '0.65rem',
                              border: 'none',
                              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                              color: '#ffffff',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              cursor: isSavingSettings ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                              minHeight: '44px'
                            }}
                          >
                            {isSavingSettings ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                            <span>{isSavingSettings ? 'Menyimpan...' : 'Simpan Konfigurasi Rekber'}</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* SUBTAB 2: SAFE DOMAINS WHITELIST */}
                {canManageSystemSettings && masterSubTab === 'domains' && (
                  <div style={{ padding: '1rem', boxSizing: 'border-box' }}>
                    <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminSafeDomainsManagement
                      token={token}
                      themeMode={themeMode}
                    />
</React.Suspense>
                  </div>
                )}

                {/* SUBTAB 3: CANNED RESPONSES / TEMPLATE CS */}
                {canManageSupportTemplates && masterSubTab === 'templates' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {/* Top Action & Filter Bar */}
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem',
                        padding: '1rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)'
                      }}>
                        {/* Search Input, Category Select & Action Buttons */}
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                            <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                            <input
                              type="text"
                              value={templateSearchQuery}
                              onChange={(e) => setTemplateSearchQuery(e.target.value)}
                              placeholder="Cari judul, shortcut (/salam), atau isi template..."
                              style={{
                                width: '100%',
                                padding: '0.65rem 2.2rem 0.65rem 2.4rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.82rem',
                                outline: 'none',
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
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  fontSize: '0.85rem',
                                  padding: '0.2rem'
                                }}
                              >
                                ✕
                              </button>
                            )}
                          </div>

                          <div style={{ minWidth: '190px', flexShrink: 0 }}>
                            <TabletCustomSelect
                              variant="filter"
                              value={templateCategoryFilter}
                              onChange={(val) => {
                                setTemplateCategoryFilter(val);
                                setTemplatePage(1);
                              }}
                              options={templateCategoryOptions}
                              icon={<Filter size={15} />}
                              placeholder="Pilih Kategori"
                              interceptBack={true}
                            />
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={handleResetDefaultTemplates}
                              style={{
                                padding: '0.6rem 0.95rem',
                                borderRadius: '0.65rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'transparent',
                                color: 'var(--text-muted)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                minHeight: '44px',
                                minWidth: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <RefreshCw size={13} />
                              <span>Reset Standar</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleOpenCreateTemplate}
                              style={{
                                padding: '0.6rem 1.15rem',
                                borderRadius: '0.65rem',
                                border: 'none',
                                backgroundColor: '#8b5cf6',
                                color: '#ffffff',
                                fontSize: '0.82rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                minHeight: '44px',
                                minWidth: '44px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.4rem',
                                boxShadow: '0 4px 14px rgba(139, 92, 246, 0.3)'
                              }}
                            >
                              <Plus size={16} />
                              <span>Tambah Template</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Template Cards Grid */}
                      {loadingTemplates ? (
                        <div style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 0.5rem', display: 'block', color: '#8b5cf6' }} />
                          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Memuat daftar template CS...</span>
                        </div>
                      ) : cannedTemplates.length === 0 ? (
                        <div style={{
                          padding: '3rem 1.5rem',
                          textAlign: 'center',
                          backgroundColor: 'var(--bg-card)',
                          borderRadius: '1rem',
                          border: '1px dashed var(--border-light)',
                          color: 'var(--text-muted)'
                        }}>
                          <Zap size={36} style={{ margin: '0 auto 0.5rem', display: 'block', opacity: 0.3 }} />
                          <strong style={{ fontSize: '0.95rem', display: 'block', marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                            Tidak Ada Template Ditemukan
                          </strong>
                          <p style={{ fontSize: '0.8rem', margin: '0 0 1rem', color: 'var(--text-muted)' }}>
                            Belum ada template pada kategori atau kata kunci pencarian ini.
                          </p>
                          <button
                            type="button"
                            onClick={handleOpenCreateTemplate}
                            style={{
                              padding: '0.55rem 1.15rem',
                              borderRadius: '0.65rem',
                              backgroundColor: '#8b5cf6',
                              border: 'none',
                              color: '#fff',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            + Tambah Template Baru
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem' }}>
                          {cannedTemplates.map(tmpl => {
                            const catColors: Record<string, { bg: string; text: string; label: string }> = {
                              general: { bg: 'rgba(56, 189, 248, 0.15)', text: '#0284c7', label: 'Umum' },
                              billing: { bg: 'rgba(16, 185, 129, 0.15)', text: '#059669', label: 'Keuangan' },
                              technical: { bg: 'rgba(245, 158, 11, 0.15)', text: '#d97706', label: 'Teknis' },
                              closing: { bg: 'rgba(168, 85, 247, 0.15)', text: '#9333ea', label: 'Penutupan' },
                              account: { bg: 'rgba(244, 63, 94, 0.15)', text: '#e11d48', label: 'Akun' }
                            };
                            const catInfo = catColors[tmpl.category] || { bg: 'rgba(148, 163, 184, 0.15)', text: '#64748b', label: tmpl.category || 'Umum' };
                            const isCopied = copiedTemplateId === tmpl.id;

                            return (
                              <div
                                key={tmpl.id}
                                style={{
                                  backgroundColor: 'var(--bg-card)',
                                  border: `1px solid ${tmpl.is_active !== false ? 'var(--border-light)' : 'rgba(148, 163, 184, 0.2)'}`,
                                  borderRadius: '1rem',
                                  padding: '1.15rem',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.75rem',
                                  opacity: tmpl.is_active !== false ? 1 : 0.65,
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: 0, flex: 1 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                      <span style={{
                                        fontSize: '0.66rem',
                                        fontWeight: 800,
                                        padding: '0.12rem 0.5rem',
                                        borderRadius: '999px',
                                        backgroundColor: catInfo.bg,
                                        color: catInfo.text
                                      }}>
                                        {catInfo.label}
                                      </span>

                                      {(tmpl.shortcut || tmpl.shortcut_code) && (
                                        <span style={{
                                          fontSize: '0.66rem',
                                          fontWeight: 800,
                                          padding: '0.12rem 0.45rem',
                                          borderRadius: '0.35rem',
                                          backgroundColor: 'rgba(139, 92, 246, 0.12)',
                                          color: '#8b5cf6'
                                        }}>
                                          /{tmpl.shortcut || tmpl.shortcut_code}
                                        </span>
                                      )}

                                      <span style={{
                                        fontSize: '0.62rem',
                                        fontWeight: 700,
                                        padding: '0.1rem 0.4rem',
                                        borderRadius: '0.35rem',
                                        backgroundColor: tmpl.is_active !== false ? 'rgba(16, 185, 129, 0.12)' : 'rgba(148, 163, 184, 0.12)',
                                        color: tmpl.is_active !== false ? '#10b981' : '#94a3b8'
                                      }}>
                                        {tmpl.is_active !== false ? 'Aktif' : 'Nonaktif'}
                                      </span>
                                    </div>

                                    <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 800, marginTop: '0.15rem' }}>
                                      {tmpl.title}
                                    </strong>
                                  </div>

                                  {/* Action Buttons */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyTemplate(tmpl)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: isCopied ? '#10b981' : 'var(--text-muted)',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title="Salin Isi Template"
                                    >
                                      {isCopied ? <CheckCheck size={14} /> : <Copy size={14} />}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleToggleTemplateActive(tmpl)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: tmpl.is_active !== false ? '#10b981' : 'var(--text-muted)',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title={tmpl.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                                    >
                                      {tmpl.is_active !== false ? <Check size={14} /> : <X size={14} />}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditTemplate(tmpl)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'var(--bg-deep)',
                                        border: '1px solid var(--border-light)',
                                        color: '#3b82f6',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title="Edit Template"
                                    >
                                      <Sliders size={14} />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleDeleteTemplate(tmpl.id, tmpl.title)}
                                      style={{
                                        padding: '0.4rem',
                                        borderRadius: '0.45rem',
                                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                        border: '1px solid rgba(239, 68, 68, 0.25)',
                                        color: '#ef4444',
                                        cursor: 'pointer',
                                        minWidth: '44px',
                                        minHeight: '44px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title="Hapus Template"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>

                                {/* Template Message Content Box */}
                                <div style={{
                                  padding: '0.75rem 0.85rem',
                                  borderRadius: '0.65rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  fontSize: '0.8rem',
                                  color: 'var(--text-secondary)',
                                  lineHeight: 1.5,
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

                      {/* Server-Side Pagination Bar */}
                      {templatePagination.total_pages > 1 && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '1rem 1.25rem',
                          borderRadius: '1rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          flexWrap: 'wrap',
                          gap: '0.75rem'
                        }}>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {(() => {
                              const totalCount = Number(templatePagination.total ?? cannedTemplates.length);
                              const startIdx = totalCount > 0 ? ((templatePage - 1) * templateLimit) + 1 : 0;
                              const endIdx = Math.min(templatePage * templateLimit, totalCount);
                              return (
                                <span>
                                  Menampilkan <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{startIdx} - {endIdx}</strong> dari <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{totalCount}</strong> template
                                </span>
                              );
                            })()}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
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
                                gap: '0.35rem',
                                padding: '0.45rem 0.95rem',
                                borderRadius: '0.55rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: templatePage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: templatePage <= 1 ? 'not-allowed' : 'pointer',
                                opacity: templatePage <= 1 ? 0.45 : 1,
                                minHeight: '44px',
                                minWidth: '44px'
                              }}
                            >
                              <ChevronLeft size={15} />
                              <span>Sebelumnya</span>
                            </button>

                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: '60px',
                              padding: '0.45rem 0.75rem',
                              borderRadius: '0.55rem',
                              backgroundColor: 'rgba(139, 92, 246, 0.12)',
                              border: '1px solid rgba(139, 92, 246, 0.25)',
                              color: '#8b5cf6',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              minHeight: '44px'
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
                                justifyContent: 'center',
                                gap: '0.35rem',
                                padding: '0.45rem 0.95rem',
                                borderRadius: '0.55rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-deep)',
                                color: templatePage >= templatePagination.total_pages ? 'var(--text-muted)' : 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: templatePage >= templatePagination.total_pages ? 'not-allowed' : 'pointer',
                                opacity: templatePage >= templatePagination.total_pages ? 0.45 : 1,
                                minHeight: '44px',
                                minWidth: '44px'
                              }}
                            >
                              <span>Berikutnya</span>
                              <ChevronRight size={15} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SUBTAB 4: PROFIL PERUSAHAAN & KONTAK RESMI PLATFORM */}
                {canManageSystemSettings && masterSubTab === 'company' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
                      <ErrorBoundary sectionName="Profil Perusahaan & Kontak Resmi">
                        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminCompanyProfileConsole
                          token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                          isDark={isDark}
                          onNotify={(msg, type) => showToast(msg, type || 'success')}
                        />
</React.Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                )}

                {/* SUBTAB 6: MASTER FAQ PLATFORM */}
                {canManageSystemSettings && masterSubTab === 'faq' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
                      <ErrorBoundary sectionName="Master FAQ Platform">
                        <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<AdminFaqMasterConsole
                          token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                          isDark={isDark}
                          onNotify={(msg, type) => showToast(msg, type || 'success')}
                        />
</React.Suspense>
                      </ErrorBoundary>
                    </div>
                  </div>
                )}

                {/* SUBTAB 7: BRANDING & LOGO PLATFORM */}
                {(canManageSystemSettings || canAccessMasterData) && masterSubTab === 'branding' && (
                  <div style={{ padding: '1.5rem', boxSizing: 'border-box' }}>
                    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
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

                {/* SUBTAB 5: KEBIJAKAN & LEGALITAS PLATFORM */}
                {canManageSystemSettings && masterSubTab === 'policies' && (
                  <ErrorBoundary sectionName="Manajemen Kebijakan Platform">
                    <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<TabletPolicyManager
                      token={token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : '')}
                      isDark={isDark}
                      theme={theme}
                      showToast={showToast}
                      backLabel="Master Data"
                      onBack={() => {
                        smartBack(() => handleSwitchMasterSubTab('rekber'));
                      }}
                    />
</React.Suspense>
                  </ErrorBoundary>
                )}
              </div>
            </div>
          )}

          {/* TAB: DIRECT KEBIJAKAN & LEGALITAS PLATFORM */}
          {activeView === 'policies' && canManageSystemSettings && (
            <div style={{
              height: '100%',
              overflowY: 'auto',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch'
            }}>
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
          )}

          {/* TAB: BRANDING & LOGO PLATFORM */}
          {activeView === 'branding' && (canManageSystemSettings || canAccessMasterData) && (
            <div style={{
              height: '100%',
              overflowY: 'auto',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch'
            }}>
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
          )}

          {/* TAB 11: AUDIT TRAIL (SISTEM & FORENSIK) */}
          {activeView === 'audit' && canAccessAudit && (
            <div style={{
              height: '100%',
              overflowY: 'auto',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch'
            }}>
              {/* Integrated Filter Toolbar */}
              <div style={{
                padding: '0.85rem 1.15rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem'
              }}>
                {/* Search Input */}
                <div style={{ position: 'relative', minWidth: '240px', flex: 1 }}>
                  <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Cari aksi (cth: auth.login), deskripsi, email aktor..."
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 2.2rem 0.55rem 2.45rem',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box',
                      outline: 'none'
                    }}
                  />
                  {auditSearch && (
                    <button
                      type="button"
                      onClick={() => setAuditSearch('')}
                      style={{
                        position: 'absolute',
                        right: '0.65rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0.2rem'
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {/* Dropdown Filters, Compliance Actions & Refresh Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  {/* Category Select (Standardized TabletCustomSelect) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>Kategori:</span>
                    <TabletCustomSelect
                      value={auditCategoryFilter}
                      onChange={(val) => {
                        setAuditCategoryFilter(val);
                        setAuditPage(1);
                      }}
                      options={PLATFORM_AUDIT_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))}
                      variant="filter"
                      highlight={auditCategoryFilter !== 'all'}
                      placeholder="Semua Kategori"
                      triggerStyle={{
                        minHeight: '44px',
                        width: 'auto',
                        minWidth: '150px'
                      }}
                      menuWidth={210}
                      ariaLabel="Filter Kategori Audit"
                    />
                  </div>

                  {/* Role Select (Standardized TabletCustomSelect) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>Aktor:</span>
                    <TabletCustomSelect
                      value={auditRoleFilter}
                      onChange={(val) => {
                        setAuditRoleFilter(val);
                        setAuditPage(1);
                      }}
                      options={PLATFORM_AUDIT_ROLES.map((r) => ({ value: r.value, label: r.label }))}
                      variant="filter"
                      highlight={auditRoleFilter !== 'all'}
                      placeholder="Semua Aktor"
                      triggerStyle={{
                        minHeight: '44px',
                        width: 'auto',
                        minWidth: '140px'
                      }}
                      menuWidth={185}
                      ariaLabel="Filter Aktor Audit"
                    />
                  </div>

                  {/* Verify Chain Button */}
                  <button
                    type="button"
                    disabled={isVerifyingAudit}
                    onClick={async () => {
                      if (!token) return;
                      setIsVerifyingAudit(true);
                      try {
                        const report = await verifyAuditChainApi(token, authFetch);
                        setAuditVerifyReport(report);
                        showToast(
                          report.intact
                            ? `Rantai hash utuh (${report.chained_count} entri terverifikasi)`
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
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: `1px solid ${auditVerifyReport ? (auditVerifyReport.intact ? '#10b981' : '#ef4444') : 'var(--border-light)'}`,
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: isVerifyingAudit ? 'not-allowed' : 'pointer',
                      opacity: isVerifyingAudit ? 0.6 : 1,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <ShieldCheck size={14} color={auditVerifyReport?.intact === false ? '#ef4444' : '#10b981'} />
                    <span>{isVerifyingAudit ? 'Memverifikasi...' : 'Verifikasi'}</span>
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
                          fetcher: authFetch,
                        });
                        showToast(`Berhasil mengekspor ${filename}`, 'success');
                      } catch (err: any) {
                        showToast(err?.message || 'Gagal mengekspor CSV audit', 'error');
                      } finally {
                        setIsExportingAudit(false);
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: isExportingAudit ? 'not-allowed' : 'pointer',
                      opacity: isExportingAudit ? 0.6 : 1,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <Download size={14} color="var(--primary)" />
                    <span>{isExportingAudit ? 'Ekspor...' : 'Ekspor CSV'}</span>
                  </button>

                  {/* Refresh Button */}
                  <button
                    type="button"
                    disabled={isLoadingAudit}
                    onClick={() => fetchAuditLogs(1)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      opacity: isLoadingAudit ? 0.6 : 1
                    }}
                  >
                    <RefreshCw size={14} className={isLoadingAudit ? 'animate-spin' : ''} color="var(--primary)" />
                    <span>Segarkan</span>
                  </button>
                </div>
              </div>

              {/* Hash Chain Verification Banner */}
              {auditVerifyReport && (
                <div style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.4)'}`,
                  backgroundColor: auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {auditVerifyReport.intact
                      ? <CheckCircle2 size={15} color="#10b981" />
                      : <AlertTriangle size={15} color="#ef4444" />}
                    <span style={{ fontSize: '0.76rem', fontWeight: 800, color: auditVerifyReport.intact ? '#10b981' : '#ef4444' }}>
                      {auditVerifyReport.intact ? 'Rantai Audit Utuh' : 'Anomali Rantai Terdeteksi'}
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      {auditVerifyReport.chained_count} entri terverifikasi (seq #{auditVerifyReport.last_chain_seq})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuditVerifyReport(null)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.2rem', display: 'flex' }}
                    aria-label="Tutup banner verifikasi"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Adaptive Tablet Native View: Single-Column Touch Cards (Tablet Mini < 880px) vs Master-Detail Split View (Tablet Lebar >= 880px) */}
              <div style={{
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
              }}>
                {isLoadingAudit && auditLogs.length === 0 ? (
                  <div style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} style={{ height: '72px', borderRadius: '0.75rem', backgroundColor: 'rgba(148,163,184,0.12)' }} />
                    ))}
                  </div>
                ) : auditLogs.length === 0 ? (
                  <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
                    <History size={40} color="var(--text-muted)" style={{ margin: '0 auto 0.75rem' }} />
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Tidak ada rekaman audit ditemukan
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                      Ubah kata kunci pencarian atau sesuaikan filter kategori untuk melihat rekaman lainnya.
                    </div>
                  </div>
                ) : (
                  (() => {
                    const getCatMeta = (rawCat: string) => {
                      const cat = (rawCat || '').toLowerCase();
                      if (cat === 'security') return { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)', icon: Shield, label: 'Keamanan' };
                      if (cat === 'catalog') return { color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', icon: ShoppingBag, label: 'Katalog' };
                      if (cat === 'store') return { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.15)', icon: StoreIcon, label: 'Toko' };
                      if (cat === 'billing') return { color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.15)', icon: CreditCard, label: 'Finansial' };
                      if (cat === 'moderation') return { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.15)', icon: AlertTriangle, label: 'Moderasi' };
                      if (cat === 'superadmin') return { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.15)', icon: ShieldAlert, label: 'Superadmin' };
                      if (cat === 'market_intel') return { color: '#0284c7', bg: 'rgba(2, 132, 199, 0.15)', icon: TrendingUp, label: 'Riset Pasar' };
                      if (cat === 'system') return { color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.15)', icon: Server, label: 'Sistem' };
                      return { color: '#64748b', bg: 'rgba(100, 116, 139, 0.15)', icon: Activity, label: 'Aktivitas' };
                    };

                    if (isNarrowScreen) {
                      return (
                        <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          {auditLogs.map((log, idx) => {
                            const logId = log.id || log.created_at || idx;
                            const meta = getCatMeta(log.category);
                            const CatIconComp = meta.icon;
                            return (
                              <div
                                key={logId}
                                style={{
                                  padding: '0.95rem 1.05rem',
                                  borderRadius: '0.85rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.55rem'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                    <span style={{
                                      display: 'inline-flex', alignItems: 'center', gap: '0.28rem',
                                      padding: '0.18rem 0.52rem', borderRadius: '999px', fontSize: '0.7rem',
                                      fontWeight: 800, backgroundColor: meta.bg, color: meta.color
                                    }}>
                                      <CatIconComp size={12} color={meta.color} />
                                      <span>{meta.label}</span>
                                    </span>
                                    <span style={{
                                      fontWeight: 800, color: 'var(--primary)', fontFamily: 'monospace', fontSize: '0.74rem',
                                      backgroundColor: 'rgba(59, 130, 246, 0.12)', padding: '0.18rem 0.45rem', borderRadius: '6px'
                                    }}>
                                      {log.action || 'system.log'}
                                    </span>
                                  </div>
                                  <span style={{ fontFamily: 'monospace', fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                    {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
                                  </span>
                                </div>

                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                  {log.description || log.entity_title || 'Tindakan operasional sistem'}
                                </div>

                                {(log.entity_title || log.entity_type) && (
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                    Target: <strong style={{ color: 'var(--text-secondary)' }}>{log.entity_title || log.entity_type}</strong>
                                    {log.entity_id ? ` (ID: #${log.entity_id})` : ''}
                                  </div>
                                )}

                                <div style={{
                                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap',
                                  borderTop: '1px dashed var(--border-light)', paddingTop: '0.55rem', marginTop: '0.1rem'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
                                    <User size={13} color="var(--text-muted)" />
                                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {log.actor_name || log.actor_email || 'Sistem'}
                                    </span>
                                    <span style={{
                                      padding: '0.1rem 0.38rem', borderRadius: '4px', fontSize: '0.62rem', fontWeight: 800,
                                      backgroundColor: log.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                                      color: log.actor_role === 'superadmin' ? '#ef4444' : '#3b82f6'
                                    }}>
                                      {log.actor_role || 'staf'}
                                    </span>
                                    <span style={{ fontFamily: 'monospace', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                      IP: {log.ip_address || '127.0.0.1'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedAuditLogId(logId);
                                      setShowAuditDetailModal(true);
                                    }}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                      minHeight: '44px', padding: '0.4rem 0.85rem', borderRadius: '0.55rem',
                                      border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)',
                                      color: 'var(--primary)', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer'
                                    }}
                                  >
                                    <Eye size={14} color="var(--primary)" />
                                    <span>Inspeksi</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    }

                    const activeDetail = selectedAuditLog || auditLogs[0];
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 42%) 1fr', minHeight: '440px' }}>
                        {/* Left Master List */}
                        <div style={{
                          borderRight: '1px solid var(--border-light)',
                          maxHeight: 'min(64vh, 660px)',
                          overflowY: 'auto',
                          padding: '0.75rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem'
                        }}>
                          {auditLogs.map((log, idx) => {
                            const logId = log.id || log.created_at || idx;
                            const isSelected = (activeDetail?.id || activeDetail?.created_at) === (log.id || log.created_at);
                            const meta = getCatMeta(log.category);
                            const CatIconComp = meta.icon;
                            return (
                              <button
                                key={logId}
                                type="button"
                                onClick={() => setSelectedAuditLogId(logId)}
                                style={{
                                  textAlign: 'left',
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.75rem 0.85rem',
                                  borderRadius: '0.75rem',
                                  border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border-light)'}`,
                                  backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.08)' : 'var(--bg-deep)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.35rem',
                                  boxSizing: 'border-box'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', width: '100%' }}>
                                  <span style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                                    padding: '0.12rem 0.45rem', borderRadius: '999px', fontSize: '0.66rem',
                                    fontWeight: 800, backgroundColor: meta.bg, color: meta.color
                                  }}>
                                    <CatIconComp size={11} color={meta.color} />
                                    <span>{meta.label}</span>
                                  </span>
                                  <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                                    {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
                                  </span>
                                </div>
                                <div style={{ fontFamily: 'monospace', fontSize: '0.74rem', fontWeight: 800, color: 'var(--primary)' }}>
                                  {log.action || 'system.log'}
                                </div>
                                <div style={{
                                  fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35,
                                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                                }}>
                                  {log.description || log.entity_title || 'Tindakan sistem'}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                  <span>{log.actor_name || log.actor_email || 'Sistem'}</span>
                                  <span style={{ fontFamily: 'monospace' }}>{log.ip_address || '127.0.0.1'}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Right Live Inspector Pane */}
                        <div style={{ padding: '1.15rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: 'min(64vh, 660px)', overflowY: 'auto' }}>
                          {activeDetail && (
                            <>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.75rem' }}>
                                <div>
                                  <div style={{ fontFamily: 'monospace', fontSize: '0.92rem', fontWeight: 800, color: 'var(--primary)' }}>
                                    [{activeDetail.action || 'system.log'}]
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem', fontFamily: 'monospace' }}>
                                    Log #{activeDetail.id} - {activeDetail.created_at ? new Date(activeDetail.created_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' }) : '-'}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setShowAuditDetailModal(true)}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minHeight: '44px',
                                    padding: '0.4rem 0.8rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)', color: 'var(--primary)', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer'
                                  }}
                                >
                                  <Eye size={14} />
                                  <span>Modal Penuh</span>
                                </button>
                              </div>

                              <div style={{ padding: '0.85rem 1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Deskripsi Rekaman</div>
                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                  {activeDetail.description || activeDetail.entity_title || 'Tindakan operasional sistem'}
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                                <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.7rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Aktor Pelaksana</div>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
                                    {activeDetail.actor_name || activeDetail.actor_email || 'Sistem'}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    Role: {activeDetail.actor_role || 'staf'}
                                  </div>
                                </div>
                                <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.7rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Alamat IP</div>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace', marginTop: '0.15rem' }}>
                                    {activeDetail.ip_address || '127.0.0.1'}
                                  </div>
                                  {activeDetail.chain_seq ? (
                                    <div style={{ fontSize: '0.68rem', color: '#10b981', fontFamily: 'monospace' }}>
                                      Chain Seq #{activeDetail.chain_seq}
                                    </div>
                                  ) : null}
                                </div>
                              </div>

                              {(activeDetail.changes || activeDetail.payload) && (
                                <div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                    <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-primary)' }}>Payload Forensik</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const raw = activeDetail.changes || activeDetail.payload;
                                        navigator.clipboard.writeText(typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2));
                                        setCopiedAuditPayload(true);
                                        showToast('Payload audit disalin ke clipboard');
                                        setTimeout(() => setCopiedAuditPayload(false), 2000);
                                      }}
                                      style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                                    >
                                      {copiedAuditPayload ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                                      <span>{copiedAuditPayload ? 'Tersalin' : 'Salin JSON'}</span>
                                    </button>
                                  </div>
                                  <pre style={{
                                    margin: 0, padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)',
                                    color: '#38bdf8', border: '1px solid var(--border-light)', fontSize: '0.72rem', fontFamily: 'monospace',
                                    overflowX: 'auto', maxHeight: '220px'
                                  }}>
                                    {typeof (activeDetail.changes || activeDetail.payload) === 'string'
                                      ? (activeDetail.changes || activeDetail.payload)
                                      : JSON.stringify(activeDetail.changes || activeDetail.payload, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}

                {/* Tablet Ergonomic Pagination Bar & Footer Information */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  padding: '1rem 1.25rem',
                  borderTop: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)'
                }}>
                  {/* Row 1: Balanced Information Bar (Data Counter on Left, Rows-Per-Page Selector on Right) */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    width: '100%'
                  }}>
                    {/* Information Counter */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Menampilkan <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{auditLogs.length ? (auditPage - 1) * auditLimit + 1 : 0}</strong> –{' '}
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{Math.min(auditPage * auditLimit, auditTotal)}</strong> dari{' '}
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{auditTotal}</strong> rekaman data
                      </span>
                    </div>

                    {/* Rows Per Page Selector (Standardized TabletCustomSelect) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      <span>Tampilkan:</span>
                      <TabletCustomSelect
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
                        variant="compact"
                        triggerStyle={{
                          minHeight: '44px',
                          padding: '0 0.65rem',
                          width: 'auto',
                          minWidth: '110px'
                        }}
                        menuWidth={130}
                        ariaLabel="Baris Per Halaman"
                      />
                    </div>
                  </div>

                  {/* Row 2: Centered Tablet Navigation Controls & Quick Jump */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                    gap: '0.45rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--border-light)',
                    width: '100%'
                  }}>
                    {/* First Page */}
                    <button
                      type="button"
                      disabled={auditPage <= 1 || isLoadingAudit}
                      onClick={() => setAuditPage(1)}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                        opacity: auditPage <= 1 ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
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
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                        opacity: auditPage <= 1 ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Halaman Sebelumnya"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    {/* Page Number Indicators */}
                    {(() => {
                      const totalPages = Math.max(1, Math.ceil(auditTotal / auditLimit));
                      const pages: (number | string)[] = [];
                      if (totalPages <= 5) {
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

                      return pages.map((p, pIdx) => {
                        if (typeof p === 'string') {
                          return (
                            <span key={`el-${pIdx}`} style={{ padding: '0 0.35rem', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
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
                              minWidth: '44px',
                              height: '44px',
                              borderRadius: '0.55rem',
                              border: `1px solid ${isCur ? 'var(--primary)' : 'var(--border-light)'}`,
                              backgroundColor: isCur ? 'var(--primary)' : 'var(--bg-card)',
                              color: isCur ? '#ffffff' : 'var(--text-primary)',
                              fontSize: '0.78rem',
                              fontWeight: isCur ? 800 : 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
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
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                        opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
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
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                        opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Halaman Terakhir"
                    >
                      <ChevronsRight size={16} />
                    </button>

                    {/* Subtle Divider */}
                    <div style={{ width: '1px', height: '24px', backgroundColor: 'var(--border-light)', margin: '0 0.35rem' }} />

                    {/* Quick Jump Input */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 500 }}>Lompat:</span>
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
                          width: '48px',
                          minHeight: '44px',
                          padding: '0.25rem 0.4rem',
                          borderRadius: '0.55rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          textAlign: 'center',
                          outline: 'none'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* CENTERED FORENSIC MODAL INSPECTOR (TABLET) */}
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
                    padding: '1.25rem',
                    animation: 'fadeIn 0.2s ease-out'
                  }}
                  onClick={() => setShowAuditDetailModal(false)}
                >
                  <div
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderRadius: '1rem',
                      border: '1px solid var(--border-light)',
                      maxWidth: '760px',
                      width: '100%',
                      maxHeight: '85vh',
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
                      padding: '1.15rem 1.35rem',
                      borderBottom: '1px solid var(--border-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: '0.95rem',
                          fontWeight: 800,
                          color: 'var(--primary)',
                          fontFamily: 'monospace'
                        }}>
                          [{selectedAuditLog.action || 'system.log'}]
                        </span>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          padding: '0.12rem 0.5rem',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(59,130,246,0.18)',
                          color: 'var(--primary)'
                        }}>
                          Log #{selectedAuditLog.id}
                        </span>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {selectedAuditLog.created_at ? new Date(selectedAuditLog.created_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' }) : '-'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowAuditDetailModal(false)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '0.4rem',
                          borderRadius: '0.5rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          minHeight: '40px',
                          minWidth: '40px'
                        }}
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {/* Modal Body */}
                    <div style={{
                      padding: '1.25rem 1.35rem',
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      WebkitOverflowScrolling: 'touch'
                    }}>
                      {/* Narrative Description Card */}
                      <div style={{
                        padding: '0.95rem 1.15rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)'
                      }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                          Deskripsi Rekaman Aktivitas:
                        </div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                          {selectedAuditLog.description || selectedAuditLog.target || 'Tindakan operasional sistem'}
                        </div>
                      </div>

                      {/* 2-Column Grid: Actor & Network */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.25rem' }}>
                            Aktor Pengguna (Pelaksana)
                          </div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            {selectedAuditLog.actor_name || selectedAuditLog.actor_email || 'Sistem'}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                            {selectedAuditLog.actor_email || '-'}
                          </div>
                          <div style={{ marginTop: '0.4rem' }}>
                            <span style={{
                              padding: '0.12rem 0.45rem',
                              borderRadius: '4px',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              backgroundColor: selectedAuditLog.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                              color: selectedAuditLog.actor_role === 'superadmin' ? '#ef4444' : '#3b82f6'
                            }}>
                              Role: {selectedAuditLog.actor_role || 'staf'}
                            </span>
                          </div>
                        </div>

                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.25rem' }}>
                            Alamat IP & Jaringan
                          </div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                            {selectedAuditLog.ip_address || '127.0.0.1'}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                            {selectedAuditLog.user_agent ? 'Browser Client' : 'Internal Service'}
                          </div>
                        </div>
                      </div>

                      {/* Target Entity Snapshot */}
                      {(selectedAuditLog.entity_type || selectedAuditLog.entity_title || selectedAuditLog.entity_id) && (
                        <div style={{
                          padding: '0.85rem 1.15rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.35rem' }}>
                            Entitas Sasaran (Target)
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{
                              padding: '0.15rem 0.55rem',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              backgroundColor: 'rgba(16, 185, 129, 0.15)',
                              color: '#10b981'
                            }}>
                              {selectedAuditLog.entity_type || 'Entity'}
                            </span>
                            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {selectedAuditLog.entity_title || `ID #${selectedAuditLog.entity_id}`}
                            </span>
                            {selectedAuditLog.entity_id && (
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                (ID: {selectedAuditLog.entity_id})
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Client User Agent */}
                      {selectedAuditLog.user_agent && (
                        <div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.25rem' }}>
                            Client User-Agent:
                          </div>
                          <div style={{
                            padding: '0.6rem 0.85rem',
                            borderRadius: '0.55rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            fontSize: '0.7rem',
                            color: 'var(--text-secondary)',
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
                            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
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
                                color: 'var(--primary)',
                                fontSize: '0.74rem',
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
                            padding: '0.95rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--bg-deep)',
                            color: '#38bdf8',
                            border: '1px solid var(--border-light)',
                            fontSize: '0.74rem',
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
                      padding: '0.85rem 1.35rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      display: 'flex',
                      justifyContent: 'flex-end'
                    }}>
                      <button
                        type="button"
                        onClick={() => setShowAuditDetailModal(false)}
                        style={{
                          minHeight: '44px',
                          padding: '0.55rem 1.25rem',
                          borderRadius: '0.6rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: '0.8rem',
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
          {/* TAB: KEAMANAN AKUN, MFA & PERANGKAT TERHUBUNG */}
          {activeView === 'security' && (
            <div style={{
              height: '100%',
              overflowY: 'auto',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch'
            }}>
              <ErrorBoundary sectionName="Keamanan & Sesi Staf">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: theme.textSecondary, fontSize: '0.875rem' }}>Memuat konsol...</div>}>
<MFASettingsView
                  token={token}
                  apiBase="/api"
                  showToast={(type, message) => showToast(message, type as 'success' | 'error')}
                  onTokenUpdate={(newTok) => {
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
          )}

          {/* ACCESS DENIED PANEL FOR RESTRICTED DIRECT URL */}
          {!isViewPermitted(activeView, caps) && (
            <div style={{ padding: '2rem', overflowY: 'auto', height: '100%', boxSizing: 'border-box' }}>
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
      {showTemplateFormModal && (
        <div
          onClick={() => setShowTemplateFormModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 20px 60px rgba(0, 0, 0, 0.35)',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.15rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(139, 92, 246, 0.15)',
                  color: '#8b5cf6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Zap size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {editingTemplate ? 'Edit Template Balasan CS' : 'Tambah Template Balasan CS'}
                  </h3>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Konfigurasi pesan standar balasan cepat staf CS platform
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTemplateFormModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: '0.45rem'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveTemplate} style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                    Judul Template <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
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
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                    Shortcut Cepat
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#8b5cf6', fontWeight: 800, fontSize: '0.85rem' }}>
                      /
                    </span>
                    <input
                      type="text"
                      value={templateForm.shortcut}
                      onChange={e => setTemplateForm({ ...templateForm, shortcut: e.target.value.replace(/^\//, '').toLowerCase() })}
                      placeholder="salam"
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem 0.65rem 1.6rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.82rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                    Kategori Template
                  </label>
                  <TabletCustomSelect
                    value={templateForm.category}
                    onChange={(val) => setTemplateForm({ ...templateForm, category: val })}
                    options={SUPPORT_TEMPLATE_CATEGORIES.map((opt) => ({ value: opt.value, label: opt.label }))}
                    triggerStyle={{ minHeight: '44px' }}
                    ariaLabel="Kategori Template"
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                    Isi Template Pesan <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Klik tag di bawah untuk menyisipkan variabel:
                  </span>
                </div>

                {/* Variable Tag Inserters */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.5rem' }}>
                  {[
                    { tag: '{{merchant_name}}', label: 'Merchant' },
                    { tag: '{{store_name}}', label: 'Toko' },
                    { tag: '{{ticket_number}}', label: 'No Tiket' },
                    { tag: '{{agent_name}}', label: 'Staf CS' }
                  ].map(v => (
                    <button
                      key={v.tag}
                      type="button"
                      onClick={() => setTemplateForm(prev => ({ ...prev, content: prev.content + v.tag }))}
                      style={{
                        padding: '0.25rem 0.55rem',
                        borderRadius: '0.4rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: 'rgba(139, 92, 246, 0.12)',
                        border: '1px dashed rgba(139, 92, 246, 0.35)',
                        color: '#8b5cf6',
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
                  rows={5}
                  required
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    lineHeight: 1.5,
                    outline: 'none',
                    boxSizing: 'border-box',
                    resize: 'vertical'
                  }}
                />
              </div>

              {/* Active Toggle Checkbox */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 0.85rem',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)'
              }}>
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Status Aktif Template
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Template akan muncul di daftar pilihan staf saat merespons tiket bantuan
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={templateForm.is_active}
                  onChange={e => setTemplateForm({ ...templateForm, is_active: e.target.checked })}
                  style={{ width: '18px', height: '18px', accentColor: '#8b5cf6', cursor: 'pointer' }}
                />
              </div>

              {/* Modal Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-light)' }}>
                <button
                  type="button"
                  onClick={() => setShowTemplateFormModal(false)}
                  style={{
                    padding: '0.6rem 1.15rem',
                    borderRadius: '0.65rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    minHeight: '44px',
                    minWidth: '44px'
                  }}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={savingTemplate}
                  style={{
                    padding: '0.6rem 1.35rem',
                    borderRadius: '0.65rem',
                    border: 'none',
                    backgroundColor: '#8b5cf6',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    cursor: savingTemplate ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 4px 14px rgba(139, 92, 246, 0.3)',
                    minHeight: '44px',
                    minWidth: '44px'
                  }}
                >
                  {savingTemplate ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  <span>{savingTemplate ? 'Menyimpan...' : (editingTemplate ? 'Perbarui Template' : 'Simpan Template')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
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
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1rem',
              padding: '1.5rem',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '0.75rem', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertTriangle size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Reset Konfigurasi Rekber Syariah?
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--text-muted)' }}>
                  Seluruh nomor WA partner, nama, URL resmi, logo, dan 7 template pesan per kategori akan dikembalikan ke standar resmi pabrik rekbersyariah.com.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                onClick={() => setShowResetRekberConfirmModal(false)}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.15rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeResetRekberDefaults}
                disabled={isSavingSettings}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: '#d97706',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: isSavingSettings ? 'not-allowed' : 'pointer',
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
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '460px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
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
                width: '42px',
                height: '42px',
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
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {confirmPortalAction.title}
                </h3>
                <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--text-muted)' }}>
                  {confirmPortalAction.message}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                disabled={executingConfirmPortalAction}
                onClick={() => setConfirmPortalAction(null)}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.15rem',
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-muted)',
                  fontSize: '0.84rem',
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
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.6rem 1.25rem',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: confirmPortalAction.tone === 'warning' ? '#d97706' : '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.84rem',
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
  );
};
