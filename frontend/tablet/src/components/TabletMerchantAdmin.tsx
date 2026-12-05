import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Store as StoreIcon,
  Package,
  FolderTree,
  BarChart3,
  SlidersHorizontal,
  CreditCard,
  UserCheck,
  Bell,
  HelpCircle,
  FileText,
  Share2,
  LogOut,
  ExternalLink,
  Plus,
  Trash2,
  Save,
  Search,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Tag,
  Phone,
  MapPin,
  Clock,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Shield,
  Zap,
  Lock,
  Laptop,
  Smartphone,
  Key,
  QrCode,
  Copy,
  Send,
  MessageCircle,
  Layers,
  ShieldAlert,
  Sparkles,
  Palette,
  Check,
  Image as ImageIcon,
  Upload,
  History,
  Archive,
  Eye,
  EyeOff,
  Globe,
  Sliders,
  DollarSign,
  Receipt,
  Crown,
  HardDrive,
  Utensils,
  FileCode,
  Wrench,
  Sprout,
  PawPrint,
  Building2,
  Home,
  Award,
  Compass,
  Sun,
  Droplets,
  RotateCcw,
  Edit3,
  X,
  XCircle,
  Info,
  CheckCheck,
  ArrowRight,
  Scale,
  MessageSquare,
  AlertTriangle,
  UserX,
  CheckCircle2,
  Mail,
  ArrowLeft,
  FolderMinus,
  HardDriveDownload,
  FileSpreadsheet,
  Loader,
  ZoomIn,
  ZoomOut,
  Megaphone,
  Star
} from 'lucide-react';
import { setupModalBackInterceptor } from '../utils/navigation';
import { hasFullProductDetail } from '../../../shared/catalog/catalogMetricsFacets';
import { clearClientAuthStorage } from '../../../shared/auth/authSessionCleanup';
import { COOKIE_SESSION_MARKER, hasClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { fetchStoreProfileDeduped } from '../../../shared/store/storeProfileFetcher';
import { DEFAULT_PRODUCT_PLACEHOLDER } from '../constants';
import { TabletMasterDetailView } from './TabletMasterDetailView';
import { TabletSegmentedPagination } from './TabletSegmentedPagination';
const TabletAnalyticsView = React.lazy(() => import('./TabletAnalyticsView').then(m => ({ default: m.TabletAnalyticsView })));
import type { StoreQuotaData } from './TabletSubscriptionModal';
import { TabletQuotaWidget } from './TabletQuotaWidget';
const TabletSubscriptionModal = React.lazy(() => import('./TabletSubscriptionModal').then(m => ({ default: m.TabletSubscriptionModal })));
const MerchantAdsView = React.lazy(() => import('../../../shared/monetization/MerchantAdsView').then(m => ({ default: m.MerchantAdsView })));
import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags';
const TabletConnectedDevicesView = React.lazy(() => import('./TabletConnectedDevicesView').then(m => ({ default: m.TabletConnectedDevicesView })));
const MFASettingsView = React.lazy(() => import('./MFASettingsView').then(m => ({ default: m.MFASettingsView })));
import { MFAChallengeView, type MFAChallengeFactor } from './MFAChallengeView';
const TabletAuditLogsView = React.lazy(() => import('./TabletAuditLogsView').then(m => ({ default: m.TabletAuditLogsView })));
const TabletDangerZoneView = React.lazy(() => import('./TabletDangerZoneView').then(m => ({ default: m.TabletDangerZoneView })));
const TabletHelpdeskView = React.lazy(() => import('./TabletHelpdeskView').then(m => ({ default: m.TabletHelpdeskView })));
import { TabletSuspendedLockView } from './TabletSuspendedLockView';
import { SwipeableToast, type ToastItem } from './SwipeableToast';
const TabletPoliciesView = React.lazy(() => import('./TabletPoliciesView').then(m => ({ default: m.TabletPoliciesView })));
import { ErrorBoundary } from './ErrorBoundary';
import { TabletProductFilterSheet, type TabletProductFilterValues } from './TabletProductFilterSheet';
import { TabletScrollableFilterTags, type FilterTagItem } from './TabletScrollableFilterTags';
import { TabletCustomSelect } from './TabletCustomSelect';
import { TabletImageLightbox } from './TabletImageLightbox';
import { SafeImage } from './SafeImage';
import { ProofLightbox } from './ProofLightbox';
import { AuthenticatedProofImage } from '../../../shared/finance/AuthenticatedProofImage';
import { PendingPaymentBanner } from '../../../shared/finance/PendingPaymentBanner';
import { SubscriptionPendingStatusCard } from '../../../shared/finance/SubscriptionPendingStatusCard';
import { describeActiveManualChannels, describeAulaaChannelLabel, isGatewayOrderSessionMissing, resolveEnabledPaymentFamilies } from '../../../shared/finance/checkoutPaymentUtils';
import {
  GatewaySyncFeedbackBanner,
  UninitializedGatewayOrderNotice,
  type GatewayActivationSuccessData,
  type GatewayOrderTerminalData,
  type GatewaySyncFeedback,
} from '../../../shared/finance/GatewayCheckoutExperience';
const GatewayActivationSuccessModal = React.lazy(() => import('../../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayActivationSuccessModal })));
const GatewayOrderTerminalModal = React.lazy(() => import('../../../shared/finance/GatewayCheckoutExperience').then(m => ({ default: m.GatewayOrderTerminalModal })));
import { FormattedText } from './FormattedText';
import { LazyRichTextarea as RichTextarea } from './LazyRichTextarea';
import {
  normalizeQuickWANumber,
  validateQuickWANumber,
  getActiveWAChannelLabels,
  isAnyWAChannelActive,
  saveQuickStoreWhatsApp
} from '../../../shared/whatsapp/quickStoreWhatsApp';
import {
  isPendingBlobUrl,
  revokePendingBlobUrl,
  rollbackUploadedStorageObject,
  stageDeferredImageFile,
  uploadDeferredImageFile,
  visibleImageUrlValue
} from '../../../shared/upload/deferredImageUpload';

export const resolveProofImageUrl = (order: any, _token?: string | null): string => {
  if (!order) return '';
  const raw = (order.payment_proof_url || order.proof_url || '').trim();
  const identifier = order.id || order.order_number;
  if (identifier && (raw || order._isHydrating)) {
    return `/api/subscription/orders/${encodeURIComponent(String(identifier))}/proof`;
  }
  if (raw && (raw.startsWith('blob:') || raw.startsWith('data:image/'))) {
    return raw;
  }
  return '';
};
const TabletStoreSettingsView = React.lazy(() => import('./TabletStoreSettingsView').then(m => ({ default: m.TabletStoreSettingsView })));
const TabletShareCatalogView = React.lazy(() => import('./TabletShareCatalogView').then(m => ({ default: m.TabletShareCatalogView })));
import type { CatalogStoreItem } from './StoreChooserModal';
const StoreChooserModal = React.lazy(() => import('./StoreChooserModal').then(m => ({ default: m.StoreChooserModal })));
import { broadcastAuthEvent, appendViewParam, trySilentCookieRefresh } from '../utils/authSync';
import { useModalBackHandler } from '../utils/navigation';
import { createAuthFetch, isTokenExpired } from '../utils/auth';
import { isPlatformAdmin } from '../utils/rbac';
import { safeOpenUrl } from '../utils/urlSecurity';
import { normalizeNotification, parseModerationCase, extractTicketFromNotif } from '../utils/notificationHelpers';
import { SharedNotificationDeleteDialog } from '../../../shared/broadcast/SharedNotificationDeleteDialog';
import type { PendingNotificationDeleteAction } from '../../../shared/broadcast/notificationDeleteConfirm';
import {
  getItemTypeFormConfig,
  getAvailabilityStatusOptions,
  formatRupiahInput,
  parseRupiahInput,
  parseWAContacts,
  formatPhoneNumber,
  type ItemTypeConfig
} from '../utils/catalogConfig';
import {
  createInitialTypeDrafts,
  snapshotTypeDraft,
  restoreTypeDraft,
  type MultiTypeDraftBuffer
} from '../utils/catalogDraftBuffer';
import { VideoPreviewInput } from './VideoEmbed';
import { getItemModerationMeta } from '../../../shared/moderation/itemModerationBadge';
import {
  formatCatalogPrice,
  formatCatalogPriceInput,
  validateCatalogItemForm,
  focusCatalogFieldError
} from '../../../shared/catalog/itemFormValidation';
import {
  CatalogFieldError,
  CatalogFreePriceSwitch,
  catalogInvalidInputStyle
} from '../../../shared/catalog/CatalogFieldValidationUI';
import {
  focusFieldByKey,
  validateCreateStoreFields,
  validateProfileNameField,
  type FieldErrors
} from '../../../shared/validation/commonFormValidation';
import {
  FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS,
  FOCUS_QUOTA_SYNC_COOLDOWN_MS,
  doesQuotaEventMatchActiveSlug,
  mergeQuotaIntoStoreList,
  shouldTriggerQuotaRefreshOnFocus,
  syncQuotaToLocalStorageCaches,
} from '../../../shared/subscription/quotaSync';

export type ItemCategoryType = 'physical' | 'food' | 'service' | 'digital' | 'fauna' | 'property' | 'plant';

export const DEFAULT_MASTER_CATEGORIES: Record<ItemCategoryType, string[]> = {
  physical: ['Pakaian & Fashion', 'Aksesoris & Gadget', 'Elektronik & Komputer', 'Perlengkapan Rumah', 'Kerajinan & Kriya', 'Koleksi & Hobi', 'Lainnya'],
  food: ['Makanan Utama (Main Course)', 'Dessert & Manisan', 'Minuman & Olahan Kopi', 'Camilan & Kudapan (Appetizer)', 'Bakery, Roti & Pastry', 'Makanan Beku (Frozen)', 'Paket Hemat & Bundling', 'Lainnya'],
  service: ['Perawatan & Grooming', 'Servis & Reparasi', 'Desain Grafis & Kreatif', 'Fotografi & Videografi', 'Kursus & Pelatihan', 'Konsultasi & Jasa Ahli', 'Kebersihan & Maintenance', 'Lainnya'],
  digital: ['E-Book & PDF', 'Template Dokumen & Notion', 'Desain Grafis & UI Kit', 'Source Code & Script', 'Audio & Musik', 'Preset & Filter', 'Video & Aset 3D', 'Lisensi Software', 'Lainnya'],
  fauna: ['Ikan Hias', 'Reptil & Amfibi', 'Burung & Unggas', 'Mamalia Kecil', 'Kucing & Anjing', 'Invertebrata & Serangga', 'Lainnya'],
  property: ['Rumah Tinggal (Landed House)', 'Apartemen & Kondominium', 'Tanah & Kavling', 'Ruko & Komersial', 'Villa & Resort', 'Gudang & Pabrik', 'Kost & Kontrakan', 'Lainnya'],
  plant: ['Tanaman Hias Daun', 'Tanaman Bunga & Anggrek', 'Bibit Buah & Pohon', 'Kaktus & Sukulen', 'Bonsai & Tanaman Seni', 'Tanaman Herbal & Rempah', 'Aquascape & Tanaman Air', 'Lainnya']
};

export const MASTER_CATEGORY_DEFINITIONS: Array<{ id: ItemCategoryType; label: string; desc: string; icon: React.ComponentType<{ size?: number | string; color?: string; style?: React.CSSProperties }>; color: string }> = [
  { id: 'physical', label: 'Barang Fisik', desc: 'Produk ritel fisik, pakaian, fashion, elektronik, kerajinan, dan perlengkapan umum', icon: Package, color: '#2563eb' },
  { id: 'food', label: 'Menu Kuliner (F&B)', desc: 'Makanan siap santap, minuman segar, camilan, bakery, frozen food, dan katering', icon: Utensils, color: '#ea580c' },
  { id: 'digital', label: 'Item Digital', desc: 'E-book, template dokumen, source code, video materi, dan lisensi software', icon: FileCode, color: '#7c3aed' },
  { id: 'service', label: 'Jasa & Layanan', desc: 'Jasa konsultasi, perbaikan/servis, desain kreatif, kursus, dan pengerjaan ahli', icon: Wrench, color: '#d97706' },
  { id: 'plant', label: 'Tanaman & Bibit', desc: 'Tanaman hias, bunga anggrek, bibit buah, kaktus, sukulen, bonsai, dan media tanam', icon: Sprout, color: '#059669' },
  { id: 'fauna', label: 'Satwa Peliharaan', desc: 'Satwa peliharaan, ikan hias, reptil, amfibi, burung, mamalia, dan serangga hidup', icon: PawPrint, color: '#e11d48' },
  { id: 'property', label: 'Properti & Aset', desc: 'Rumah tinggal, apartemen, tanah kavling, ruko, ruang usaha, dan villa', icon: Building2, color: '#0891b2' }
];

export interface CatalogTypeOption {
  id: string;
  name: string;
  categoryBadge: string;
  tagline: string;
  formHighlights: string;
  icon: React.ComponentType<{ size?: number | string; color?: string; style?: React.CSSProperties }>;
  color: string;
  bgColor: string;
  borderColor: string;
  defaultUnit: string;
}

export const CATALOG_TYPE_OPTIONS: CatalogTypeOption[] = [
  {
    id: 'physical',
    name: 'Barang Fisik',
    categoryBadge: 'Fisik & Stok',
    tagline: 'Pakaian, Aksesoris, Gadget, Kerajinan, & Produk Fisik.',
    formHighlights: 'Stok, Kondisi, Berat, Merek, Varian',
    icon: Package,
    color: '#2563eb',
    bgColor: 'rgba(37, 99, 235, 0.12)',
    borderColor: 'rgba(37, 99, 235, 0.28)',
    defaultUnit: 'Pcs'
  },
  {
    id: 'food',
    name: 'Menu Kuliner (F&B)',
    categoryBadge: 'Kuliner & F&B',
    tagline: 'Restoran, Kafe, Bakery, Katering, Camilan & Minuman Olahan.',
    formHighlights: 'Porsi, Sertifikasi Halal, Level Rasa, Suhu Simpan',
    icon: Utensils,
    color: '#ea580c',
    bgColor: 'rgba(234, 88, 12, 0.12)',
    borderColor: 'rgba(234, 88, 12, 0.28)',
    defaultUnit: 'Porsi / Pack'
  },
  {
    id: 'digital',
    name: 'Item Digital',
    categoryBadge: 'File & Lisensi',
    tagline: 'E-book, Template Desain, File PDF, Source Code, Lisensi & Unduhan.',
    formHighlights: 'Format File, Ukuran File, & Tipe Lisensi',
    icon: FileCode,
    color: '#7c3aed',
    bgColor: 'rgba(124, 58, 237, 0.12)',
    borderColor: 'rgba(124, 58, 237, 0.28)',
    defaultUnit: 'Lisensi'
  },
  {
    id: 'service',
    name: 'Jasa & Layanan',
    categoryBadge: 'Jasa & Sesi',
    tagline: 'Grooming, Desain, Servis, Kursus, Salon, Konsultan & Reparasi.',
    formHighlights: 'Estimasi Durasi, Metode Layanan, & Area Jangkauan',
    icon: Wrench,
    color: '#d97706',
    bgColor: 'rgba(217, 119, 6, 0.12)',
    borderColor: 'rgba(217, 119, 6, 0.28)',
    defaultUnit: 'Sesi'
  },
  {
    id: 'plant',
    name: 'Tanaman & Bibit',
    categoryBadge: 'Tanaman & Florist',
    tagline: 'Tanaman Hias, Bibit Buah, Aroid, Sukulen, Florist & Nursery.',
    formHighlights: 'Kebutuhan Cahaya, Frekuensi Siram, Media Tanam, Ukuran',
    icon: Sprout,
    color: '#059669',
    bgColor: 'rgba(5, 150, 105, 0.12)',
    borderColor: 'rgba(5, 150, 105, 0.28)',
    defaultUnit: 'Pot / Bibit'
  },
  {
    id: 'fauna',
    name: 'Satwa Peliharaan',
    categoryBadge: 'Satwa & Hewan',
    tagline: 'Pet Shop, Reptil, Burung, Ikan Hias, Aquascape, & Mamalia.',
    formHighlights: 'Nama Latin, Habitat, Makanan/Diet, Masa Hidup, Bobot',
    icon: PawPrint,
    color: '#e11d48',
    bgColor: 'rgba(225, 29, 72, 0.12)',
    borderColor: 'rgba(225, 29, 72, 0.28)',
    defaultUnit: 'Ekor'
  },
  {
    id: 'property',
    name: 'Properti & Real Estate',
    categoryBadge: 'Properti & Lahan',
    tagline: 'Rumah Tinggal, Ruko, Tanah Kavling, Villa, Apartemen & Sewa.',
    formHighlights: 'Tipe Transaksi, Sertifikat SHM, Luas Tanah/Bangunan, KT/KM',
    icon: Building2,
    color: '#0891b2',
    bgColor: 'rgba(8, 145, 178, 0.12)',
    borderColor: 'rgba(8, 145, 178, 0.28)',
    defaultUnit: 'Unit'
  }
];

export const tabletInputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: '42px',
  padding: '0.55rem 0.85rem',
  borderRadius: '0.5rem',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-light)',
  color: 'var(--text-primary)',
  fontSize: '0.85rem',
  outline: 'none',
  boxSizing: 'border-box'
};

export type TabletMerchantTab =
  | 'items'
  | 'categories'
  | 'analytics'
  | 'ads'
  | 'subscription'
  | 'settings'
  | 'profile'
  | 'audit_logs'
  | 'notifications'
  | 'help'
  | 'policies'
  | 'share';

export interface TabletMerchantAdminProps {
  token: string;
  currentUser: any;
  storeSlug: string;
  initialOpenStoreChooser?: boolean;
  onLogout: () => void;
  onUnauthorized?: (msg?: string) => void;
  onTokenUpdate?: (newToken: string) => void;
  onViewPublicCatalog: () => void;
  onThemeChange?: (newTheme: string) => void;
  initialProofUrl?: string | null;
  initialOrders?: any[];
}

export const TabletMerchantAdmin: React.FC<TabletMerchantAdminProps> = ({
  token,
  currentUser,
  storeSlug: initialStoreSlug,
  initialOpenStoreChooser = false,
  onLogout,
  onUnauthorized,
  onTokenUpdate,
  onViewPublicCatalog,
  onThemeChange,
  initialProofUrl = null,
  initialOrders = []
}) => {
  // Resolve actual store slug defensively to avoid sending invalid fallback 'my-store' to backend
  const storeSlug = useMemo(() => {
    if (initialStoreSlug && initialStoreSlug !== 'my-store') return initialStoreSlug;
    return (
      (currentUser as any)?.store_slug ||
      (currentUser as any)?.active_store?.slug ||
      (currentUser as any)?.stores?.[0]?.slug ||
      (typeof localStorage !== 'undefined' ? localStorage.getItem('catavor_active_slug') : '') ||
      initialStoreSlug ||
      ''
    );
  }, [initialStoreSlug, currentUser]);

  // Centralized authenticated fetch with automatic 401 session eviction (matching admin pengelola standard)
  const fetch = useMemo(() => {
    return createAuthFetch({
      getToken: () => token,
      onUnauthorized: (msg) => {
        if (onUnauthorized) {
          onUnauthorized(msg);
        } else {
          onLogout();
        }
      }
    });
  }, [token, onUnauthorized, onLogout]);

  // Proactive token expiration verification on mount and on idle focus/heartbeat
  useEffect(() => {
    const checkToken = async () => {
      const curToken = token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null);
      if (!curToken || isTokenExpired(curToken)) {
        const refreshed = await trySilentCookieRefresh();
        if (refreshed) {
          return;
        }
        if (onUnauthorized) {
          onUnauthorized('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
        } else {
          onLogout();
        }
      }
    };

    void checkToken();

    const handleFocus = () => { void checkToken(); };
    window.addEventListener('focus', handleFocus);
    const interval = setInterval(() => { void checkToken(); }, 30000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, [token, onUnauthorized, onLogout]);
  const onThemeChangeRef = useRef(onThemeChange);
  useEffect(() => {
    onThemeChangeRef.current = onThemeChange;
  }, [onThemeChange]);
  const appliedThemeRef = useRef<string>('');

  const [activeTab, setActiveTabState] = useState<TabletMerchantTab>(() => {
    if (typeof window !== 'undefined') {
      const pathnameLower = window.location.pathname.toLowerCase();
      const pathParts = pathnameLower.split('/').filter(Boolean);
      const pathSub = pathParts[0] === 'admin' ? pathParts[1] : (pathParts[1] === 'admin' ? pathParts[2] : '');
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const rawTab = (tabParam || pathSub || '').toLowerCase();
      if (rawTab === 'audit_logs') {
        return 'profile';
      }
      if (!tabParam && (pathnameLower.endsWith('/admin/help') || pathnameLower.includes('/admin/help/'))) {
        return 'help';
      }
      if (['ads', 'promotions', 'promosi', 'iklan'].includes(rawTab)) {
        return FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? 'ads' : 'items';
      }
      const v = (params.get('view') || params.get('sub') || '').toLowerCase();
      if (['orders', 'riwayat', 'tagihan', 'billing'].includes(v) || params.get('order') || params.get('proof')) {
        return 'subscription';
      }
      const validTabs: TabletMerchantTab[] = [
        'items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads' as TabletMerchantTab] : []), 'subscription', 'settings',
        'profile', 'notifications', 'help', 'policies', 'share'
      ];
      if (rawTab && validTabs.includes(rawTab as TabletMerchantTab)) {
        return rawTab as TabletMerchantTab;
      }
    }
    return 'items';
  });

  const setActiveTab = useCallback((tab: TabletMerchantTab) => {
    if (tab === 'audit_logs') {
      setActiveTabState('profile');
      setProfileSubTabState('audit_logs');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', 'profile');
        url.searchParams.set('sub', 'audit_logs');
        url.searchParams.delete('action');
        url.searchParams.delete('id');
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
        url.searchParams.delete('item');
        window.history.pushState({ tab: 'profile', sub: 'audit_logs' }, '', url.toString());
      }
      return;
    }
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      url.searchParams.delete('action');
      url.searchParams.delete('id');
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      url.searchParams.delete('item');
      if (tab !== 'profile') {
        url.searchParams.delete('sub');
      }
      if (tab !== 'settings') {
        url.searchParams.delete('section');
      }
      window.history.pushState({ tab }, '', url.toString());
    }
  }, []);

  const [profileSubTab, setProfileSubTabState] = useState<'info' | 'devices' | 'audit_logs' | 'danger'>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const sub = (params.get('sub') || '').toLowerCase();
      if (
        tabParam === 'audit_logs' ||
        sub === 'audit_logs' ||
        sub === 'logs' ||
        sub === 'audit-logs' ||
        path.includes('/admin/audit-logs') ||
        path.includes('/admin/profile/audit-logs')
      ) {
        return 'audit_logs';
      }
      if (
        sub === 'devices' ||
        sub === 'security' ||
        path.includes('/admin/security') ||
        path.includes('/admin/profile/security') ||
        path.includes('/admin/profile/devices')
      ) {
        return 'devices';
      }
      if (sub === 'danger' || path.includes('/admin/danger') || path.includes('/admin/profile/danger')) {
        return 'danger';
      }
    }
    return 'info';
  });

  const setProfileSubTab = useCallback((sub: 'info' | 'devices' | 'audit_logs' | 'danger') => {
    setProfileSubTabState(sub);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'profile');
      url.searchParams.set('sub', sub);
      window.history.pushState({ tab: 'profile', sub }, '', url.toString());
    }
  }, []);
  const [isNavExpanded, setIsNavExpanded] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastItem | null>(null);

  // Store Chooser & Switcher Modal State (Tablet Native)
  const [userStores, setUserStores] = useState<CatalogStoreItem[]>(() => {
    try {
      const saved = localStorage.getItem('catavor_stores');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Store Chooser & Switcher Modal State (Tablet Native)
  const [showStoreChooserModal, setShowStoreChooserModal] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('catavor_stores');
      let parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        if (Array.isArray((currentUser as any)?.stores)) {
          parsed = (currentUser as any).stores;
        } else {
          const rawUser = localStorage.getItem('catavor_user');
          if (rawUser) {
            const u = JSON.parse(rawUser);
            if (Array.isArray(u?.stores)) parsed = u.stores;
          }
        }
      }
      if (Array.isArray(parsed) && parsed.length === 1 && parsed[0]?.slug) return false;
    } catch {}
    if (initialOpenStoreChooser) {
      try {
        const saved = localStorage.getItem('catavor_stores');
        let parsed = saved ? JSON.parse(saved) : [];
        if (!Array.isArray(parsed) || parsed.length === 0) {
          if (Array.isArray((currentUser as any)?.stores)) {
            parsed = (currentUser as any).stores;
          }
        }
        if (Array.isArray(parsed) && parsed.length === 1) return false;
      } catch {}
      return true;
    }
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase().replace(/\/$/, '');
      if (p === '/catalogs' || p === '/select-catalog' || p === '/stores') {
        try {
          const saved = localStorage.getItem('catavor_stores');
          let parsed = saved ? JSON.parse(saved) : [];
          if (!Array.isArray(parsed) || parsed.length === 0) {
            if (Array.isArray((currentUser as any)?.stores)) {
              parsed = (currentUser as any).stores;
            }
          }
          if (Array.isArray(parsed) && parsed.length === 1) return false;
        } catch {}
        return true;
      }
    }
    return false;
  });
  const [switchingSlug, setSwitchingSlug] = useState<string | null>(null);
  const [showCreateStoreModal, setShowCreateStoreModal] = useState<boolean>(false);
  const [createStoreForm, setCreateStoreForm] = useState({
    store_name: '',
    store_slug: '',
    store_slogan: '',
    whatsapp_number: '',
    store_theme: 'navy'
  });
  const [createStoreSlugChecking, setCreateStoreSlugChecking] = useState<boolean>(false);
  const [createStoreSlugStatus, setCreateStoreSlugStatus] = useState<{ available: boolean; message: string } | null>(null);
  const [createStoreLoading, setCreateStoreLoading] = useState<boolean>(false);
  const [createStoreError, setCreateStoreError] = useState<string | null>(null);
  const [createStoreFieldErrors, setCreateStoreFieldErrors] = useState<FieldErrors<'store_name' | 'store_slug'>>({});

  useModalBackHandler({
    isOpen: showCreateStoreModal,
    onClose: () => {
      if (!createStoreLoading) setShowCreateStoreModal(false);
    },
    modalId: 'tablet-create-store-modal'
  });

  useEffect(() => {
    const clean = createStoreForm.store_slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!showCreateStoreModal || clean.length < 3) {
      setCreateStoreSlugStatus(null);
      setCreateStoreSlugChecking(false);
      return;
    }
    setCreateStoreSlugChecking(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/user/stores/check-slug?slug=${encodeURIComponent(clean)}`, {
          headers: { 'Accept': 'application/json' }
        });
        const data = await res.json().catch(() => ({}));
        setCreateStoreSlugStatus({
          available: Boolean(data.available),
          message: data.message || (data.available ? 'Username link tersedia!' : 'Username link sudah digunakan.')
        });
      } catch {
        setCreateStoreSlugStatus(null);
      } finally {
        setCreateStoreSlugChecking(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [showCreateStoreModal, createStoreForm.store_slug, token]);

  const handleCreateStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCreateStoreFields({
      storeName: createStoreForm.store_name,
      storeSlug: createStoreForm.store_slug,
      slugUnavailable: Boolean(createStoreSlugStatus && !createStoreSlugStatus.available),
      slugMessage: createStoreSlugStatus?.message,
    });
    if (!validation.valid) {
      setCreateStoreFieldErrors(validation.errors);
      setCreateStoreError(null);
      if (validation.firstErrorKey) {
        focusFieldByKey(`create_store_${validation.firstErrorKey}`, document);
      }
      return;
    }
    setCreateStoreFieldErrors({});
    setCreateStoreLoading(true);
    setCreateStoreError(null);
    try {
      const liveToken = (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null) || token;
      const res = await fetch('/api/user/stores/create', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          ...createStoreForm,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          onTokenUpdate?.(COOKIE_SESSION_MARKER);
        }
        if (data.user) {
          try { localStorage.setItem('catavor_user', JSON.stringify(data.user)); } catch {}
        }
        if (data.stores) {
          localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
          setUserStores(data.stores);
        }
        const newSlug = data.store?.slug || createStoreForm.store_slug;
        if (newSlug) {
          try { sessionStorage.setItem('catavor_active_slug_selected', newSlug); } catch {}
          localStorage.setItem('catavor_active_slug', newSlug);
          broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUser?.id || '0', slug: newSlug, token: COOKIE_SESSION_MARKER });
        }
        setShowCreateStoreModal(false);
        setShowStoreChooserModal(false);
        showToast('Profil katalog baru berhasil dibuat!', 'success');
        window.location.href = appendViewParam(`/${newSlug}/admin`);
      } else {
        setCreateStoreError(data.message || 'Gagal membuat profil katalog baru.');
      }
    } catch {
      setCreateStoreError('Koneksi terputus saat membuat katalog baru.');
    } finally {
      setCreateStoreLoading(false);
    }
  };

  const tabletUserStoresInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletUserStoresLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchUserStores = useCallback(async (forceRefresh: boolean = false) => {
    const liveToken = (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null) || token;
    if (!liveToken) return;
    const reqKey = storeSlug.toLowerCase();
    if (!forceRefresh) {
      const inFlight = tabletUserStoresInFlightRef.current;
      if (inFlight && inFlight.key === reqKey) {
        return inFlight.promise;
      }
      const last = tabletUserStoresLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 3000) {
        return;
      }
    }
    const runStoresFetch = (async () => {
    try {
      const res = await fetch('/api/user/stores', {
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.stores)) {
          const mapped: CatalogStoreItem[] = data.stores.map((st: any) => ({
            id: st.id,
            slug: st.slug,
            store_title: st.store_title || st.store_name || st.name || st.slug,
            store_slogan: st.store_slogan || st.slogan,
            store_theme: st.store_theme || st.theme || 'navy',
            store_logo_url: st.store_logo_url || st.logo_url,
            plan: st.plan,
            payment_status: st.payment_status,
            whatsapp_number: st.whatsapp_number,
            item_count: typeof st.item_count === 'number' ? st.item_count : Number(st.products_count ?? st.product_count ?? st.total_items ?? 0),
            dormancy_status: st.dormancy_status,
            is_suspended: Boolean(st.is_suspended || st.dormancy_status === 'suspended'),
            suspension_reason: st.suspension_reason,
            is_blacklisted: Boolean(st.is_blacklisted),
            last_activity_at: st.last_activity_at,
            created_at: st.created_at
          }));
          setUserStores(mapped);
          try {
            localStorage.setItem('catavor_stores', JSON.stringify(mapped));
          } catch {}
          const currentStore = mapped.find((s: CatalogStoreItem) => s.slug.toLowerCase() === storeSlug.toLowerCase());
          if (currentStore) {
            setStoreSettings(prev => ({
              ...prev,
              id: prev.id || currentStore.id,
              logo_url: prev.logo_url || currentStore.store_logo_url || '',
              name: prev.name || currentStore.store_title || '',
              dormancy_status: currentStore.dormancy_status || prev.dormancy_status || 'active',
              plan: currentStore.plan || prev.plan || 'free',
              is_suspended: Boolean(currentStore.is_suspended || currentStore.dormancy_status === 'suspended'),
              suspension_reason: currentStore.suspension_reason || prev.suspension_reason || '',
              is_paused: Boolean(currentStore.is_suspended || currentStore.dormancy_status === 'suspended' || prev.is_paused)
            }));
          }
        }
        tabletUserStoresLastFetchRef.current = { key: reqKey, ts: Date.now() };
      }
    } catch (err) {
      console.warn('Failed to fetch user stores for tablet:', err);
    } finally {
      if (tabletUserStoresInFlightRef.current?.key === reqKey) {
        tabletUserStoresInFlightRef.current = null;
      }
    }
    })();
    tabletUserStoresInFlightRef.current = { key: reqKey, promise: runStoresFetch };
    return runStoresFetch;
  }, [token, storeSlug]);

  useEffect(() => {
    fetchUserStores();
  }, [fetchUserStores]);

  const openStoreChooserModal = useCallback(() => {
    if (!userStores || userStores.length === 0) {
      try {
        const raw = localStorage.getItem('catavor_stores');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUserStores(parsed);
          }
        }
      } catch {}
    }
    fetchUserStores();
    setShowStoreChooserModal(true);
  }, [fetchUserStores, userStores]);

  const handleCloseStoreChooserModal = useCallback(() => {
    setShowStoreChooserModal(false);
  }, []);

  useModalBackHandler({
    isOpen: showStoreChooserModal,
    onClose: handleCloseStoreChooserModal,
    modalId: 'tablet-store-chooser'
  });

  const handleSwitchStore = useCallback(async (targetStore: CatalogStoreItem) => {
    if (!targetStore.slug || targetStore.slug.toLowerCase() === storeSlug.toLowerCase()) {
      handleCloseStoreChooserModal();
      return;
    }
    let activeAuthToken = (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null) || token;
    if (!activeAuthToken || isTokenExpired(activeAuthToken)) {
      const refreshed = await trySilentCookieRefresh();
      if (refreshed) {
        activeAuthToken = refreshed;
        onTokenUpdate?.(refreshed);
      }
    }
    if (!activeAuthToken) {
      onUnauthorized?.('Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      return;
    }

    setSwitchingSlug(targetStore.slug);
    try {
      const performSwitch = () => window.fetch('/api/user/stores/switch', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ slug: targetStore.slug, store_slug: targetStore.slug })
      });

      let res = await performSwitch();
      if (res.status === 401) {
        const refreshed = await trySilentCookieRefresh();
        if (refreshed) {
          activeAuthToken = refreshed;
          onTokenUpdate?.(refreshed);
          res = await performSwitch();
        }
      }

      const swData = await res.json().catch(() => ({}));
      if (res.ok && swData?.success) {
        if (swData?.token) {
          markClientSessionActive();
          onTokenUpdate?.(COOKIE_SESSION_MARKER);
        }
        if (swData?.user) {
          try { localStorage.setItem('catavor_user', JSON.stringify(swData.user)); } catch {}
        } else if (currentUser) {
          try {
            localStorage.setItem('catavor_user', JSON.stringify({
              ...currentUser,
              store_slug: swData?.active_store?.slug || targetStore.slug,
              store_title: swData?.active_store?.store_title || targetStore.store_title || currentUser.store_title,
              store_theme: swData?.active_store?.store_theme || targetStore.store_theme || currentUser.store_theme,
              store_plan: swData?.active_store?.plan || targetStore.plan || currentUser.store_plan,
              payment_status: swData?.active_store?.payment_status || currentUser.payment_status,
            }));
          } catch {}
        }
        if (Array.isArray(swData?.stores)) {
          try { localStorage.setItem('catavor_stores', JSON.stringify(swData.stores)); } catch {}
          setUserStores(swData.stores);
        }
        try { sessionStorage.setItem('catavor_active_slug_selected', targetStore.slug); } catch {}
        localStorage.setItem('catavor_active_slug', targetStore.slug);
        if (targetStore.store_theme && onThemeChange) {
          onThemeChange(targetStore.store_theme);
        }
        broadcastAuthEvent({
          type: 'STORE_CHANGED',
          userId: swData?.user?.id || currentUser?.id || '0',
          slug: targetStore.slug,
          token: COOKIE_SESSION_MARKER
        });
        setShowStoreChooserModal(false);
        window.location.href = appendViewParam(`/${targetStore.slug}/admin`);
      } else if (res.status === 401) {
        onUnauthorized?.(swData?.message || 'Sesi Anda telah berakhir demi keamanan. Silakan login kembali.');
      } else {
        showToast(swData?.message || 'Gagal beralih profil katalog.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat beralih profil katalog.', 'error');
    } finally {
      setSwitchingSlug(null);
    }
  }, [storeSlug, token, currentUser, onThemeChange, onTokenUpdate, onUnauthorized, handleCloseStoreChooserModal]);

  const showToast = useCallback((msg: string, type: string = 'success') => {
    const normalizedType: ToastItem['type'] =
      type === 'error' ? 'error' : type === 'info' ? 'info' : 'success';
    setToast({ message: msg, type: normalizedType });
  }, []);

  const tabletFetchQuotaRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletFetchSubscriptionOrdersRef = useRef<(() => void) | null>(null);
  const tabletFetchTicketsRef = useRef<(() => void) | null>(null);
  const tabletFetchTicketDetailsRef = useRef<((ticketId: number) => void) | null>(null);
  const tabletFetchTicketsPingRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletFetchStoreProfileRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletFetchUserStoresRef = useRef<((forceRefresh?: boolean) => void) | null>(null);
  const tabletApplyQuotaSnapshotRef = useRef<((quotaData: any) => void) | null>(null);
  const tabletActiveTicketIdRef = useRef<number | 'new' | null>(null);
  const tabletTicketDebounceRef = useRef<any>(null);

  const [tabletPlatformSettings, setTabletPlatformSettings] = useState<Record<string, any>>({});
  const [gatewayActivationSuccess, setGatewayActivationSuccess] = useState<GatewayActivationSuccessData | null>(null);
  const [gatewayOrderTerminal, setGatewayOrderTerminal] = useState<GatewayOrderTerminalData | null>(null);
  const tabletFetchNotificationsRef = useRef<(() => void) | null>(null);
  useModalBackHandler({
    isOpen: Boolean(gatewayActivationSuccess),
    onClose: () => setGatewayActivationSuccess(null),
    modalId: 'tablet-gateway-activation-success-modal'
  });
  useModalBackHandler({
    isOpen: Boolean(gatewayOrderTerminal),
    onClose: () => setGatewayOrderTerminal(null),
    modalId: 'tablet-gateway-order-terminal-modal'
  });

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(json => {
        const d = json?.data || json;
        if (d && typeof d === 'object') setTabletPlatformSettings(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const paymentReturnParam = (params.get('payment') || '').toLowerCase();
      if (['success', 'failed', 'expired', 'cancelled', 'canceled'].includes(paymentReturnParam)) {
        const ord = params.get('order_number');
        if (ord) {
          fetch(`/api/subscription/orders/${encodeURIComponent(ord)}/sync`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
            }
          })
            .then(res => res.json())
            .then(async (data) => {
              const ordObj = data?.order || data?.data;
              const effStatus = String(ordObj?.payment_status || data?.remote_status || '').toLowerCase();
              const isPaid = Boolean(
                data?.success && (
                  data?.sync_action === 'paid' ||
                  data?.sync_action === 'already_paid' ||
                  effStatus === 'paid'
                )
              );
              if (data && data.quota) {
                if (tabletApplyQuotaSnapshotRef.current) {
                  tabletApplyQuotaSnapshotRef.current(data.quota);
                } else {
                  setQuota(data.quota);
                }
              }
              if (tabletFetchQuotaRef.current) tabletFetchQuotaRef.current(true);
              if (tabletFetchSubscriptionOrdersRef.current) tabletFetchSubscriptionOrdersRef.current();
              const resolvedPlanName = data?.plan_name || data?.quota?.plan?.name || (ordObj?.plan_code === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter');
              if (isPaid) {
                tabletFetchNotificationsRef.current?.();
                const validUntil = data?.quota?.plan_expires_at
                  ? new Date(data.quota.plan_expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                  : undefined;
                setGatewayActivationSuccess({
                  orderNumber: ordObj?.order_number || ord,
                  planCode: ordObj?.plan_code || data?.quota?.plan?.code,
                  planName: resolvedPlanName,
                  amountRupiah: Number(ordObj?.final_amount || 0),
                  paymentChannelLabel: describeAulaaChannelLabel(ordObj?.payment_method),
                  validUntilLabel: validUntil,
                });
              } else if (effStatus === 'expired' || effStatus === 'failed') {
                tabletFetchNotificationsRef.current?.();
                let liveSettings: Record<string, any> = { ...tabletPlatformSettings };
                try {
                  const sRes = await fetch('/api/settings', { cache: 'no-store' });
                  if (sRes.ok) {
                    const sJson = await sRes.json();
                    const sData = sJson?.data || sJson;
                    if (sData && typeof sData === 'object') liveSettings = { ...liveSettings, ...sData };
                  }
                } catch {}
                const manualAvail = resolveEnabledPaymentFamilies(liveSettings).manualEnabled;
                setGatewayOrderTerminal({
                  kind: effStatus,
                  orderNumber: ordObj?.order_number || ord,
                  planName: resolvedPlanName,
                  amountRupiah: Number(ordObj?.final_amount || 0),
                  paymentChannelLabel: describeAulaaChannelLabel(ordObj?.payment_method),
                  manualFallbackAvailable: manualAvail,
                  manualChannelsLabel: manualAvail ? describeActiveManualChannels(liveSettings) : '',
                });
              } else if (effStatus === 'cancelled' || effStatus === 'canceled' || effStatus === 'rejected') {
                tabletFetchNotificationsRef.current?.();
                showToast(`Tagihan ${ord} telah dibatalkan`, 'info');
              } else {
                showToast(`Tagihan ${ord} menunggu pembayaran`, 'info');
              }
            })
            .catch(() => {
              showToast(`Memeriksa status tagihan ${ord}...`, 'info');
            });
        }
        params.delete('payment');
        params.delete('order_number');
        const newQuery = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
      }
    } catch {}
  }, [token]);

  const getHeaders = useCallback(() => ({
    'Content-Type': 'application/json'
  }), [token]);

  // Utility formatBytes
  const formatBytes = (bytes: number) => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // =========================================================================
  // FILE UPLOAD HELPER (Direct Multi-tenant Cloud Storage)
  // =========================================================================
  const handleUploadImage = async (file: File, category: 'products' | 'branding' = 'products'): Promise<string | null> => {
    if (!token) return null;
    if (file.size > 10 * 1024 * 1024) {
      showToast('Ukuran file maksimal 10MB', 'error');
      return null;
    }
    const formData = new FormData();
    formData.append('image', file);
    formData.append('category', category);
    setSaving(true);
    try {
      const res = await fetch('/api/storage/upload', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug
        },
        body: formData
      });
      const json = await res.json();
      if (res.ok && (json.url || json.data?.url)) {
        const uploadedUrl = json.url || json.data?.url;
        showToast('Foto berhasil diunggah!');
        return uploadedUrl;
      } else {
        showToast(json.message || 'Gagal mengunggah foto', 'error');
        return null;
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat mengunggah foto', 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 1. STORE SETTINGS STATE
  // =========================================================================
  const [settingsTab, setSettingsTab] = useState<'general' | 'contact' | 'about' | 'domain' | 'danger'>('general');
  const [storeSettings, setStoreSettings] = useState(() => {
    let cachedLogo = '';
    let cachedName = '';
    let cachedTheme = 'navy';
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = (storeSlug && localStorage.getItem(`catavor_store_${storeSlug.toLowerCase()}`)) || localStorage.getItem('catavor_settings');
        if (raw) {
          const parsed = JSON.parse(raw);
          cachedLogo = parsed.store_logo_url || parsed.logo_url || '';
          cachedName = parsed.store_title || parsed.name || '';
          cachedTheme = parsed.store_theme || parsed.theme || 'navy';
        }
      } catch {}
    }
    return {
      id: undefined as number | undefined,
      name: cachedName,
      slogan: '',
      whatsapp_number: '',
      address: '',
      operating_hours: 'Senin - Sabtu: 08:00 - 17:00 WIB',
      service_commitment: 'Jaminan kualitas terbaik dan garansi kepuasan pelanggan.',
      logo_url: cachedLogo,
      banner_url: '',
      store_theme: cachedTheme,
      slug: storeSlug,
      official_website: '',
      instagram: '',
      custom_domain: '',
      custom_domain_status: 'none',
      show_hours: true,
      plan: 'free' as string,
      dormancy_status: 'active' as string,
      is_suspended: false,
      suspension_reason: '' as string,
      dormancy_suspended_at: null as string | null,
      is_paused: false
    };
  });
  const [extendingActivity, setExtendingActivity] = useState<boolean>(false);
  const [suspendedViewMode, setSuspendedViewMode] = useState<'summary' | 'appeal'>(() => {
    if (typeof window !== 'undefined') {
      const pName = window.location.pathname.toLowerCase();
      const sp = new URLSearchParams(window.location.search);
      if (pName.endsWith('/help') || sp.get('tab') === 'help' || sp.get('action') === 'appeal') {
        return 'appeal';
      }
    }
    return 'summary';
  });

  // Master Categories State (Two-Tier Architecture matching Mobile & Desktop)
  const [masterCategories, setMasterCategories] = useState<Record<ItemCategoryType, string[]>>(DEFAULT_MASTER_CATEGORIES);
  const [masterCategoryContextTab, setMasterCategoryContextTab] = useState<ItemCategoryType>('physical');
  const [newCustomCategoryInput, setNewCustomCategoryInput] = useState<string>('');
  const [renameMasterModalData, setRenameMasterModalData] = useState<{
    field: 'class';
    fieldLabel?: string;
    oldValue: string;
    newValue: string;
    productType: ItemCategoryType;
  } | null>(null);
  const [deleteMasterModalData, setDeleteMasterModalData] = useState<{
    field: 'class';
    value: string;
    replacementOptions: string[];
    selectedReplacement: string;
    productType: ItemCategoryType;
  } | null>(null);

  // Product Form inline custom category input state
  const [showCustomClassInput, setShowCustomClassInput] = useState<boolean>(false);
  const [customClass, setCustomClass] = useState<string>('');
  const [isFreePrice, setIsFreePrice] = useState<boolean>(false);
  const lastPaidPriceRef = useRef<number>(0);
  const [productFieldErrors, setProductFieldErrors] = useState<Record<string, string>>({});

  const clearProductFieldError = useCallback((key: string) => {
    setProductFieldErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const availableThemes = [
    { id: 'navy', name: 'Royal Navy', color: '#1e3a8a', desc: 'Klasik, elegan & profesional (Light Mode)' },
    { id: 'emerald', name: 'Midnight Emerald', color: '#10b981', desc: 'Nuansa hijau alami modern' },
    { id: 'sage', name: 'Sage & Limestone', color: '#527863', desc: 'Earthy, tenang & organik' },
    { id: 'cream', name: 'Warm Cream', color: '#0f5132', desc: 'Kemewahan hangat & artisanal' },
    { id: 'nordic', name: 'Midnight Slate', color: '#5b7c99', desc: 'Biru es sejuk Skandinavia' },
    { id: 'ocean', name: 'Oceanic Azure', color: '#3b82f6', desc: 'Biru bahari segar & dinamis' },
    { id: 'pastel', name: 'Pastel Bloom', color: '#e11d48', desc: 'Merah muda lembut & cerah' },
    { id: 'cyberpunk', name: 'Cyberpunk Neon', color: '#a855f7', desc: 'Ungu modern berenergi' }
  ];

  const fetchStoreProfile = useCallback(async (forceRefresh: boolean = false) => {
    if (!storeSlug) return;
    try {
      const data = await fetchStoreProfileDeduped(storeSlug, token, forceRefresh);
      if (data) {
        const newTheme = data.store_theme || 'navy';
        setStoreSettings({
          id: data.id,
          name: data.store_title || data.name || '',
          slogan: data.store_slogan || data.slogan || '',
          whatsapp_number: data.whatsapp_number || data.phone || '',
          address: data.about_location || data.address || '',
          operating_hours: data.about_hours || data.operating_hours || 'Senin - Sabtu: 08:00 - 17:00 WIB',
          service_commitment: data.about_disclaimer || data.service_commitment || 'Jaminan kualitas terbaik dan garansi kepuasan pelanggan.',
          logo_url: data.store_logo_url || data.logo_url || '',
          banner_url: data.promo_banner || data.banner_url || '',
          store_theme: newTheme,
          slug: data.slug || storeSlug,
          official_website: data.official_website || '',
          instagram: data.social_links?.instagram || '',
          custom_domain: data.custom_domain || '',
          custom_domain_status: data.custom_domain_status || 'none',
          show_hours: data.show_hours !== undefined ? data.show_hours : true,
          plan: data.plan || 'free',
          dormancy_status: data.dormancy_status || (data.is_suspended ? 'suspended' : 'active'),
          is_suspended: Boolean(data.is_suspended || data.dormancy_status === 'suspended'),
          suspension_reason: data.suspension_reason || '',
          dormancy_suspended_at: data.dormancy_suspended_at || null,
          is_paused: Boolean(data.is_suspended || data.dormancy_status === 'suspended' || data.is_dormant)
        });
        if (data.master_categories) {
          setMasterCategories(prev => {
            const merged: Record<ItemCategoryType, string[]> = { ...DEFAULT_MASTER_CATEGORIES };
            (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(type => {
              const storeList = data.master_categories[type];
              if (Array.isArray(storeList) && storeList.length > 0) {
                merged[type] = Array.from(new Set([...(DEFAULT_MASTER_CATEGORIES[type] || []), ...storeList]));
              }
            });
            return merged;
          });
        }
        if (newTheme && newTheme !== appliedThemeRef.current) {
          appliedThemeRef.current = newTheme;
          if (onThemeChangeRef.current) {
            onThemeChangeRef.current(newTheme);
          }
        }
      }
    } catch {
      // safe fallback
    }
  }, [storeSlug, token]);

  const handleExtendStoreActivity = useCallback(async () => {
    try {
      setExtendingActivity(true);
      const res = await fetch('/api/stores/extend-activity', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast('Masa aktif katalog berhasil diperpanjang 45 hari!');
        setStoreSettings(prev => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: null,
          is_paused: false
        }));
        setUserStores(prev => {
          const updated = prev.map(s =>
            s.slug?.toLowerCase() === storeSlug.toLowerCase()
              ? { ...s, dormancy_status: 'active', is_suspended: false, suspension_reason: 'none' }
              : s
          );
          try { localStorage.setItem('catavor_stores', JSON.stringify(updated)); } catch {}
          return updated;
        });
      } else {
        showToast(data?.message || 'Gagal memperpanjang masa aktif', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server', 'error');
    } finally {
      setExtendingActivity(false);
    }
  }, [token, storeSlug, showToast]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reactivated') === 'true') {
        showToast('Selamat! Katalog Anda berhasil diaktifkan kembali. Masa aktif diperpanjang 45 hari.');
        params.delete('reactivated');
        const newQuery = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
        setStoreSettings(prev => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: null,
          is_paused: false
        }));
      }
    } catch {}
  }, [showToast]);

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/stores/update', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          store_title: storeSettings.name,
          store_slogan: storeSettings.slogan,
          whatsapp_number: storeSettings.whatsapp_number,
          official_website: storeSettings.official_website,
          store_logo_url: storeSettings.logo_url,
          store_theme: storeSettings.store_theme,
          about_location: storeSettings.address,
          about_hours: storeSettings.operating_hours,
          show_hours: storeSettings.show_hours,
          about_disclaimer: storeSettings.service_commitment,
          promo_banner: storeSettings.banner_url,
          social_links: {
            instagram: storeSettings.instagram
          }
        })
      });
      if (res.ok) {
        showToast('Profil dan pengaturan toko berhasil diperbarui!');
        if (onThemeChange) {
          onThemeChange(storeSettings.store_theme);
        }
      } else {
        showToast('Gagal memperbarui pengaturan toko', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan sistem saat menyimpan', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Custom Domain Update
  const handleSaveCustomDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/subscription/custom-domain', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ custom_domain: storeSettings.custom_domain })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Custom domain berhasil diperbarui!');
        fetchQuota(true);
      } else {
        showToast(data.message || 'Gagal memperbarui custom domain', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Export Catalog Data (CSV Excel or JSON Lossless Backup)
  const [isExportingCatalog, setIsExportingCatalog] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);

  useEffect(() => {
    if (showExportModal) {
      return setupModalBackInterceptor(() => setShowExportModal(false));
    }
  }, [showExportModal]);

  const handleExportCatalog = async (format: 'csv' | 'json' = 'csv') => {
    if (isExportingCatalog) return;
    setIsExportingCatalog(true);
    showToast(`Menyiapkan berkas ekspor data item ${format.toUpperCase()}...`);
    try {
      const activeSlug = storeSlug || (currentStoreObj as any)?.slug || '';
      const queryParams = new URLSearchParams({ format });
      if (activeSlug) queryParams.set('slug', activeSlug);

      const res = await fetch(`/api/products/export?${queryParams.toString()}`, {
        headers: {
          ...(activeSlug ? { 'X-Store-Slug': activeSlug } : {})
        }
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Gagal mengekspor data item katalog');
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get('Content-Disposition');
      let filename = `katalog-items-${activeSlug || 'data'}-${format === 'csv' ? 'data.csv' : 'items.json'}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowExportModal(false);
      showToast(`Data item katalog berhasil diekspor (${format.toUpperCase()})!`, 'success');
    } catch (err: any) {
      showToast(err.message || `Gagal mengunduh berkas ${format.toUpperCase()}`, 'error');
    } finally {
      setIsExportingCatalog(false);
    }
  };

  const handleExportCatalogJSON = () => handleExportCatalog('json');

  // =========================================================================
  // 2. PRODUCT MANAGEMENT STATE (Server-Side Filtered & Paginated)
  // =========================================================================
  const [categories, setCategories] = useState<any[]>([]);
  const categoriesRef = useRef(categories);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);
  const [products, setProducts] = useState<any[]>([]);
  const productsRef = useRef<any[]>(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  // Helper to retrieve category options for a specific product type (Two-Tier Master Data)
  const getCategoryOptionsForType = useCallback((productType: string = 'physical'): string[] => {
    const pType = (productType || 'physical') as ItemCategoryType;
    const fromMaster = masterCategories[pType] || [];
    const fromDefaults = DEFAULT_MASTER_CATEGORIES[pType] || [];

    // Collect defaults from other product types so cross-industry defaults don't leak into this type
    const otherDefaults = new Set<string>();
    (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(otherType => {
      if (otherType !== pType) {
        (DEFAULT_MASTER_CATEGORIES[otherType] || []).forEach(c => otherDefaults.add(c));
      }
    });

    const customUsed = (productsRef.current || [])
      .filter(p => (p.product_type || 'physical') === pType && p.class)
      .map(p => p.class)
      .filter(c => !otherDefaults.has(c));

    const merged = Array.from(new Set([...fromDefaults, ...fromMaster, ...customUsed])).filter(Boolean);
    return merged.length > 0 ? merged : ['Lainnya'];
  }, [masterCategories]);

  const getDefaultCategoryForType = useCallback((productType: string = 'physical'): string => {
    const options = getCategoryOptionsForType(productType);
    return options[0] || 'Lainnya';
  }, [getCategoryOptionsForType]);

  const [selectedProductId, setSelectedProductId] = useState<number | string | null>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const isActionNew = q.get('action') === 'new' || q.get('action') === 'create' || p.includes('/admin/items/create') || p.includes('/admin/items/new');
      if (isActionNew) {
        return 'new';
      }
      const qEdit = q.get('edit') || q.get('id');
      const isActionEdit = q.get('action') === 'edit' || Boolean(q.get('edit')) || p.includes('/admin/items/edit');
      if (isActionEdit) {
        if (qEdit) {
          const parsed = parseInt(qEdit, 10);
          if (!isNaN(parsed)) return parsed;
        }
        const parts = p.split('/').filter(Boolean);
        const editIdx = parts.indexOf('edit');
        if (editIdx !== -1 && parts.length > editIdx + 1) {
          const lastPart = parts[parts.length - 1];
          const parsed = parseInt(lastPart, 10);
          if (!isNaN(parsed)) return parsed;
        }
      }
    }
    return null;
  });
  const [isSelectingProductType, setIsSelectingProductType] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const isActionNew = q.get('action') === 'new' || q.get('action') === 'create' || p.includes('/admin/items/create') || p.includes('/admin/items/new');
      if (isActionNew) {
        const parts = p.split('/').filter(Boolean);
        const createIdx = parts.indexOf('create');
        const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
        const hasSpecificType = (createIdx !== -1 && parts[createIdx + 1] && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(parts[createIdx + 1].toLowerCase())) ||
          ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(qType);
        return !hasSpecificType;
      }
    }
    return false;
  });

  // Responsive Tablet Form-Factor Tracking (Tablet Mini < 880px vs Tablet Lebar >= 880px)
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth < 880);

  useEffect(() => {
    const handleResize = () => {
      setIsNarrowScreen(window.innerWidth < 880);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Narrow screen and single-pane back interceptions are managed natively by TabletMasterDetailView

  // Adaptive compact workspace detection: activates when screen is narrow OR sidebar is expanded (taking 250px)
  const isNarrowFilterBar = useMemo(() => {
    if (isNarrowScreen) return true;
    if (isNavExpanded) return true;
    if (typeof window !== 'undefined' && window.innerWidth < 1140) return true;
    return false;
  }, [isNarrowScreen, isNavExpanded]);

  const [productSearch, setProductSearch] = useState<string>('');
  const [productStatusFilter, setProductStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productTypeFilter, setProductTypeFilter] = useState<string>('all');
  const [productSortFilter, setProductSortFilter] = useState<string>('newest');
  const [productStockFilter, setProductStockFilter] = useState<'all' | 'in_stock' | 'low' | 'out' | 'out_of_stock'>('all');
  const [isProductFilterOpen, setIsProductFilterOpen] = useState<boolean>(false);
  const [productPage, setProductPage] = useState<number>(1);
  const [productPerPage, setProductPerPage] = useState<number>(10);
  const [productTotalPages, setProductTotalPages] = useState<number>(1);
  const [productTotalRecords, setProductTotalRecords] = useState<number>(0);
  const [archiveConfirmModal, setArchiveConfirmModal] = useState<{
    item: any;
    targetActive: boolean;
  } | null>(null);
  const [previewProduct, setPreviewProduct] = useState<any | null>(null);
  const [previewImageIndex, setPreviewImageIndex] = useState<number>(0);
  const [showPreviewLightbox, setShowPreviewLightbox] = useState<boolean>(false);
  const [adminDetailDragOffset, setAdminDetailDragOffset] = useState<number>(0);
  const [isAdminDetailDragging, setIsAdminDetailDragging] = useState<boolean>(false);
  const adminDetailTouchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const adminDetailSwipedRef = useRef<boolean>(false);
  const [catalogMetrics, setCatalogMetrics] = useState<{
    total_items?: number;
    active_items?: number;
    archived_items?: number;
    out_of_stock_items?: number;
    low_stock_items?: number;
    total_categories?: number;
    total_value?: number;
    by_type?: Record<string, number>;
    by_category?: Record<string, number>;
  } | null>(null);
  const [hasEverLoadedProducts, setHasEverLoadedProducts] = useState<boolean>(false);

  // Active filter count for badge indicator
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (productStatusFilter !== 'all') count++;
    if (productCategoryFilter !== 'all') count++;
    if (productTypeFilter !== 'all') count++;
    if (productSortFilter !== 'newest') count++;
    if (productStockFilter !== 'all') count++;
    return count;
  }, [productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter]);

  // When catalog has 0 items ever, hide filter bar, metrics, and pagination per user requirement
  const isCatalogCompletelyEmpty = useMemo(() => {
    if (!hasEverLoadedProducts) return false;
    if (catalogMetrics && typeof catalogMetrics.total_items === 'number') {
      return catalogMetrics.total_items === 0;
    }
    return (
      productTotalRecords === 0 &&
      !productSearch.trim() &&
      activeFilterCount === 0
    );
  }, [hasEverLoadedProducts, catalogMetrics, productTotalRecords, productSearch, activeFilterCount]);

  // Distinct catalog types present in the store's inventory
  const availableCatalogTypes = useMemo(() => {
    // 1. Check catalogMetrics.by_type
    if (catalogMetrics?.by_type) {
      const typesFromMetrics = Object.keys(catalogMetrics.by_type).filter(
        k => (catalogMetrics.by_type?.[k] || 0) > 0
      );
      if (typesFromMetrics.length > 0) return typesFromMetrics;
    }
    // 2. Fallback to products array
    const typesFromProducts = products
      .map(p => p.product_type || 'physical')
      .filter(Boolean);
    return Array.from(new Set(typesFromProducts));
  }, [catalogMetrics, products]);

  // Hybrid store flag: true only if there are 2 or more distinct catalog types in the items
  const isHybridStore = availableCatalogTypes.length > 1;

  // Auto-reset productTypeFilter to 'all' if store only has 1 catalog type
  useEffect(() => {
    if (!isHybridStore && productTypeFilter !== 'all') {
      setProductTypeFilter('all');
    }
  }, [isHybridStore, productTypeFilter]);

  const handleApplyProductFilters = useCallback((filters: TabletProductFilterValues) => {
    setProductStatusFilter(filters.status);
    setProductSortFilter(filters.sort);
    setProductTypeFilter(filters.productType);
    setProductCategoryFilter(filters.categoryId);
    setProductStockFilter(filters.stockStatus);
    setProductPage(1);
  }, []);

  const handleResetAllFilters = useCallback(() => {
    setProductSearch('');
    setProductStatusFilter('all');
    setProductCategoryFilter('all');
    setProductTypeFilter('all');
    setProductSortFilter('newest');
    setProductStockFilter('all');
    setProductPage(1);
  }, []);

  // Tag mode switcher for horizontal scrollable filter bar: Format Katalog vs Kategori
  const [filterTagMode, setFilterTagMode] = useState<'types' | 'categories'>('types');

  // Effective tag mode: defaults to filterTagMode ('types')
  const effectiveFilterTagMode = filterTagMode;

  // Format Katalog tag items with Lucide vector icons, badges, and distinct theme colors
  // Only populated if isHybridStore is true (more than 1 catalog type exists)
  const catalogTypeTagItems: FilterTagItem[] = useMemo(() => {
    if (!isHybridStore) return [];

    const availableOptions = CATALOG_TYPE_OPTIONS.filter(opt =>
      availableCatalogTypes.includes(opt.id)
    );

    return [
      {
        id: 'all',
        label: 'Semua Format',
        count: catalogMetrics?.total_items ?? productTotalRecords
      },
      ...availableOptions.map((opt) => ({
        id: opt.id,
        label: opt.name,
        icon: opt.icon,
        color: opt.color,
        bgColor: opt.bgColor,
        borderColor: opt.borderColor,
        count: catalogMetrics?.by_type?.[opt.id]
      }))
    ];
  }, [isHybridStore, availableCatalogTypes, catalogMetrics?.total_items, catalogMetrics?.by_type, productTotalRecords]);

  // Category tag items for the horizontal scrollable track (combines relational categories & master classes)
  const categoryTagItems: FilterTagItem[] = useMemo(() => {
    const list: FilterTagItem[] = [
      {
        id: 'all',
        label: 'Semua Kategori'
      }
    ];

    const seen = new Set<string>();
    categories.forEach((cat) => {
      if (cat.name && !seen.has(cat.name.toLowerCase())) {
        seen.add(cat.name.toLowerCase());
        list.push({
          id: String(cat.id),
          label: cat.name,
          icon: Tag
        });
      }
    });

    products.forEach((p) => {
      if (p.class && !seen.has(p.class.toLowerCase())) {
        seen.add(p.class.toLowerCase());
        list.push({
          id: p.class,
          label: p.class,
          icon: Tag
        });
      }
    });

    return list;
  }, [categories, products]);

  const [productPhotos, setProductPhotos] = useState<string[]>(['']);
  const [pendingProductPhotoFiles, setPendingProductPhotoFiles] = useState<Record<string, File>>({});
  const pendingProductPhotoFilesRef = useRef<Record<string, File>>({});
  pendingProductPhotoFilesRef.current = pendingProductPhotoFiles;
  const [isBatchUploading, setIsBatchUploading] = useState<boolean>(false);
  const [uploadingPhotoIndex, setUploadingPhotoIndex] = useState<number | null>(null);

  const clearAllPendingProductPhotos = useCallback(() => {
    const map = pendingProductPhotoFilesRef.current;
    Object.keys(map).forEach((blobUrl) => revokePendingBlobUrl(blobUrl));
    setPendingProductPhotoFiles({});
  }, []);

  useEffect(() => {
    return () => {
      Object.keys(pendingProductPhotoFilesRef.current).forEach((blobUrl) => revokePendingBlobUrl(blobUrl));
    };
  }, []);
  const [editingModerationMeta, setEditingModerationMeta] = useState<{ status: string; reason: string } | null>(null);

  const [productForm, setProductForm] = useState(() => {
    let initialType = '';
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
      if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(qType)) {
        initialType = qType;
      } else {
        const parts = p.split('/').filter(Boolean);
        const createIdx = parts.indexOf('create');
        if (createIdx !== -1 && parts[createIdx + 1]) {
          const cand = parts[createIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(cand)) {
            initialType = cand;
          }
        }
        const editIdx = parts.indexOf('edit');
        if (editIdx !== -1 && parts[editIdx + 1]) {
          const cand = parts[editIdx + 1].toLowerCase();
          if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant'].includes(cand)) {
            initialType = cand;
          }
        }
      }
    }
    const defaultAttrs: Record<string, any> = {};
    if (initialType) {
      if (initialType === 'physical') {
        defaultAttrs.condition = 'Baru';
        defaultAttrs.weight = 100;
      } else if (initialType === 'food') {
        defaultAttrs.halal_status = 'Bersertifikat Halal Resmi (BPJPH / MUI)';
        defaultAttrs.storage_temp = 'Suhu Ruang';
      } else if (initialType === 'digital') {
        defaultAttrs.file_format = 'PDF';
        defaultAttrs.file_size = '10 MB';
        defaultAttrs.license_type = 'Lisensi Personal';
      }
      defaultAttrs.conservation_status = getAvailabilityStatusOptions(initialType as ItemCategoryType)[0].value;
    }
    return {
      id: 0,
      name: '',
      price: 0,
      stock: 1,
      category_id: '',
      class: '',
      product_type: initialType,
      conservation_status: initialType ? getAvailabilityStatusOptions(initialType as ItemCategoryType)[0].value : 'Tersedia',
      scientific_name: '',
      unit: 'Pcs',
      description: '',
      image_url: '',
      video_url: '',
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      max_order: '' as string | number,
      shipping_terms: '',
      warranty_info: '',
      shipping_coverage: 'Bisa Kirim se-Indonesia',
      purchase_links: [] as Array<{ platform: string; url: string }>,
      enable_wa_rekber: true,
      enable_wa_direct: true,
      whatsapp_contact_id: 'default',
      gallery_images: [] as string[],
      attributes: defaultAttrs
    };
  });

  // Scoped Multi-Type Draft Buffer: preserves canonical item inputs & isolates per-type attributes across switches
  const typeDraftsRef = useRef<MultiTypeDraftBuffer>(createInitialTypeDrafts('physical'));

  const storeWAContacts = useMemo(() => {
    return parseWAContacts(storeSettings.whatsapp_number);
  }, [storeSettings.whatsapp_number]);

  const storefrontWA = useMemo(() => {
    return storeWAContacts.find(c => c.is_default || c.use_for_storefront) || storeWAContacts[0] || null;
  }, [storeWAContacts]);
  const [inlineStoreWaNumber, setInlineStoreWaNumber] = useState<string>('');
  const [inlineStoreWaError, setInlineStoreWaError] = useState<string | null>(null);
  const inlineStoreWaInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    setInlineStoreWaError(null);
    setInlineStoreWaNumber('');
  }, [selectedProductId]);

  const releasePendingBlobAt = (candidateUrl?: string) => {
    if (candidateUrl && isPendingBlobUrl(candidateUrl)) {
      revokePendingBlobUrl(candidateUrl);
      setPendingProductPhotoFiles(prev => {
        if (!prev[candidateUrl]) return prev;
        const next = { ...prev };
        delete next[candidateUrl];
        return next;
      });
    }
  };

  const handleUpdateProductPhoto = (index: number, val: string) => {
    const prevAtIdx = productPhotos[index];
    if (prevAtIdx && prevAtIdx !== val) {
      releasePendingBlobAt(prevAtIdx);
    }
    setProductPhotos(prev => {
      const next = [...prev];
      next[index] = val;
      if (next.some(p => p && p.trim() !== '')) {
        clearProductFieldError('photos');
      }
      return next;
    });
  };

  const handleAddPhotoRow = () => {
    if (productPhotos.length < 10) {
      setProductPhotos(prev => [...prev, '']);
    }
  };

  const handleRemovePhotoRow = (index: number) => {
    releasePendingBlobAt(productPhotos[index]);
    setProductPhotos(prev => {
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : [''];
    });
  };

  const handleUploadPhotoAtIndex = async (index: number, file: File) => {
    setUploadingPhotoIndex(index);
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 10 * 1024 * 1024,
        maxSizeLabel: 'Ukuran file maksimal 10MB',
      });
      if (!staged.ok) {
        showToast(staged.error, 'error');
        return;
      }
      releasePendingBlobAt(productPhotos[index]);
      setPendingProductPhotoFiles(prev => ({
        ...prev,
        [staged.selection.previewUrl]: staged.selection.file,
      }));
      setProductPhotos(prev => {
        const next = [...prev];
        next[index] = staged.selection.previewUrl;
        return next;
      });
      clearProductFieldError('photos');
      showToast('Foto siap. Klik Simpan Item', 'info');
    } finally {
      setUploadingPhotoIndex(null);
    }
  };

  const handleBatchPhotoUpload = async (files: FileList) => {
    if (!files || files.length === 0) return;
    setIsBatchUploading(true);
    try {
      const currentValid = productPhotos.filter(p => p && p.trim() !== '');
      const remainingSlots = 10 - currentValid.length;
      if (remainingSlots <= 0) {
        showToast('Maksimal 10 foto produk telah tercapai', 'error');
        return;
      }
      const filesToStage = Array.from(files).slice(0, remainingSlots);
      const previewUrls: string[] = [];
      const stagedAdditions: Record<string, File> = {};

      for (const file of filesToStage) {
        const staged = await stageDeferredImageFile(file, {
          maxSizeBytes: 10 * 1024 * 1024,
          maxSizeLabel: 'Ukuran file maksimal 10MB',
        });
        if (staged.ok) {
          previewUrls.push(staged.selection.previewUrl);
          stagedAdditions[staged.selection.previewUrl] = staged.selection.file;
        } else {
          showToast(staged.error, 'error');
        }
      }

      if (previewUrls.length > 0) {
        setPendingProductPhotoFiles(prev => ({ ...prev, ...stagedAdditions }));
        setProductPhotos(() => {
          const combined = [...currentValid, ...previewUrls].slice(0, 10);
          return combined.length > 0 ? combined : [''];
        });
        clearProductFieldError('photos');
        showToast(`${previewUrls.length} foto siap. Klik Simpan Item`, 'info');
      }
    } finally {
      setIsBatchUploading(false);
    }
  };

  const handleAddPurchaseLink = () => {
    setProductForm(prev => ({
      ...prev,
      purchase_links: [...prev.purchase_links, { platform: '', url: '' }]
    }));
  };

  const handleUpdatePurchaseLink = (index: number, field: 'platform' | 'url', val: string) => {
    setProductForm(prev => {
      const next = [...prev.purchase_links];
      next[index] = { ...next[index], [field]: val };
      return { ...prev, purchase_links: next };
    });
  };

  const handleRemovePurchaseLink = (index: number) => {
    setProductForm(prev => ({
      ...prev,
      purchase_links: prev.purchase_links.filter((_, i) => i !== index)
    }));
    setProductFieldErrors(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => {
        if (k.startsWith('purchase_link_')) delete next[k];
      });
      return next;
    });
  };

  const mainImageInputRef = useRef<HTMLInputElement | null>(null);
  const galleryImageInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  const handleStartNewProduct = useCallback((presetType?: string) => {
    setSelectedProductId('new');
    setShowCustomClassInput(false);
    setCustomClass('');
    setIsFreePrice(false);
    lastPaidPriceRef.current = 0;
    setProductFieldErrors({});
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const targetType = presetType || params?.get('type') || params?.get('catalog_type') || '';
    const isValidType = CATALOG_TYPE_OPTIONS.some(t => t.id === targetType);
    const chosenType = isValidType ? targetType : '';
    const typeDef = chosenType ? CATALOG_TYPE_OPTIONS.find(t => t.id === chosenType) : undefined;
    const initialClass = chosenType ? getDefaultCategoryForType(chosenType) : '';

    const defaultAttrs: Record<string, any> = {};
    if (chosenType === 'physical') {
      defaultAttrs.condition = 'Baru';
      defaultAttrs.weight = 100;
      defaultAttrs.brand = '';
      defaultAttrs.variant = '';
    }
    if (chosenType === 'food') {
      defaultAttrs.halal_status = 'Bersertifikat Halal Resmi (BPJPH / MUI)';
      defaultAttrs.variant = '';
    }
    if (chosenType === 'digital') {
      defaultAttrs.file_format = 'PDF';
      defaultAttrs.file_size = '10 MB';
      defaultAttrs.license_type = 'Lisensi Personal';
    }
    if (chosenType === 'service') {
      defaultAttrs.duration = '1 Sesi / 1 Jam';
      defaultAttrs.service_location = 'Datang ke Toko';
      defaultAttrs.service_area = 'Jabodetabek';
    }
    if (chosenType === 'plant') {
      defaultAttrs.scientific_name = '';
      defaultAttrs.sunlight = 'Partial Sun (Teduh Terang)';
      defaultAttrs.watering = 'Sedang (2-3 Hari Sekali)';
      defaultAttrs.planting_medium = 'Tanah Subur & Kompos';
      defaultAttrs.plant_size = 'Tinggi 25-35 cm';
      defaultAttrs.protection_status = 'Non-Dilindungi (Aman Diperjualbelikan)';
      defaultAttrs.delivery_condition = 'Kirim Bersama Pot & Media Tanam';
      defaultAttrs.conservation_status = 'Ready Stock';
    }
    if (chosenType === 'fauna') {
      defaultAttrs.scientific_name = '';
      defaultAttrs.habitat = 'General';
      defaultAttrs.diet = '';
      defaultAttrs.native_region = '';
      defaultAttrs.lifespan = '';
      defaultAttrs.weight = '';
      defaultAttrs.conservation_status = 'Tersedia';
    }
    if (chosenType === 'property') {
      defaultAttrs.transaction_type = 'Dijual';
      defaultAttrs.certificate = 'SHM (Sertifikat Hak Milik)';
      defaultAttrs.land_area = '120';
      defaultAttrs.building_area = '90';
      defaultAttrs.bedrooms = 3;
      defaultAttrs.bathrooms = 2;
      defaultAttrs.floors = '2 Lantai';
      defaultAttrs.carport = '1 Mobil';
      defaultAttrs.electricity = '2200 VA';
      defaultAttrs.water_source = 'PDAM & Sumur Bor';
      defaultAttrs.furnishing = 'Semi-Furnished';
      defaultAttrs.facing = 'Timur';
      defaultAttrs.property_location = 'BSD City, Tangerang Selatan';
    }

    defaultAttrs.conservation_status = getAvailabilityStatusOptions((chosenType || 'physical') as ItemCategoryType)[0].value;

    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'new');
      url.searchParams.delete('item');
      if (isValidType) {
        url.searchParams.set('type', targetType);
      } else {
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
      }
      window.history.replaceState(window.history.state || {}, '', url.toString());
    } catch {}

    clearAllPendingProductPhotos();
    const typeConfig = getItemTypeFormConfig((chosenType || 'physical') as ItemCategoryType);
    setProductPhotos(['']);
    setProductForm({
      id: 0,
      name: '',
      price: 0,
      stock: 1,
      category_id: categoriesRef.current.length > 0 ? String(categoriesRef.current[0].id) : '',
      class: initialClass,
      product_type: chosenType,
      conservation_status: getAvailabilityStatusOptions((chosenType || 'physical') as ItemCategoryType)[0].value,
      scientific_name: '',
      unit: typeDef?.defaultUnit || 'Pcs',
      description: '',
      image_url: '',
      video_url: '',
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      max_order: '',
      shipping_terms: '',
      warranty_info: '',
      shipping_coverage: typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
      purchase_links: [],
      enable_wa_rekber: chosenType !== 'property',
      enable_wa_direct: true,
      whatsapp_contact_id: 'default',
      gallery_images: [],
      attributes: defaultAttrs
    });

    typeDraftsRef.current = createInitialTypeDrafts(
      (chosenType || 'physical') as ItemCategoryType,
      initialClass,
      defaultAttrs,
      typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
      getAvailabilityStatusOptions((chosenType || 'physical') as ItemCategoryType)[0].value
    );

    setIsSelectingProductType(!isValidType);
  }, [getDefaultCategoryForType]);

  const handleCancelToProductTypeSelection = useCallback(() => {
    setSelectedProductId('new');
    setIsSelectingProductType(true);
    setEditingModerationMeta(null);
    setShowCustomClassInput(false);
    setCustomClass('');
    setIsFreePrice(false);
    lastPaidPriceRef.current = 0;
    setProductFieldErrors({});
    clearAllPendingProductPhotos();
    setProductPhotos(['']);
    setProductForm({
      id: 0,
      name: '',
      price: 0,
      stock: 1,
      category_id: categoriesRef.current.length > 0 ? String(categoriesRef.current[0].id) : '',
      class: '',
      product_type: '',
      conservation_status: 'Tersedia',
      scientific_name: '',
      unit: 'Pcs',
      description: '',
      image_url: '',
      video_url: '',
      is_active: true,
      is_shipping_available: true,
      min_order: 1,
      max_order: '',
      shipping_terms: '',
      warranty_info: '',
      shipping_coverage: 'Bisa Kirim se-Indonesia',
      purchase_links: [],
      enable_wa_rekber: true,
      enable_wa_direct: true,
      whatsapp_contact_id: 'default',
      gallery_images: [],
      attributes: {}
    });
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'new');
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      window.history.replaceState(window.history.state || {}, '', url.toString());
    } catch {}
  }, []);

  const fetchProducts = useCallback(async (
    page: number,
    search: string = '',
    status: string = 'all',
    catId: string = 'all',
    pType: string = 'all',
    sort: string = 'newest',
    stock: string = 'all',
    perPage: number = 10
  ) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(perPage),
        search: search,
        status: status
      });
      if (catId && catId !== 'all') {
        query.set('category_id', catId);
      }
      if (pType && pType !== 'all') {
        query.set('product_type', pType);
      }
      if (sort && sort !== 'newest') {
        query.set('sort', sort);
      }
      if (stock && stock !== 'all') {
        query.set('stock', stock);
      }

      const endpoint = storeSlug
        ? `/api/u/${encodeURIComponent(storeSlug)}/products?view=merchant&${query.toString()}`
        : `/api/products?${query.toString()}`;

      const res = await fetch(endpoint, {
        headers: {
          'X-Store-Slug': storeSlug,
          'Accept': 'application/json'
        }
      });

      if (res.ok) {
        const json = await res.json();
        const list = json.data || json.products || [];
        const pagination = json.pagination;
        const totalItems = pagination?.total_items ?? json.total ?? list.length;
        const totalPages = pagination?.total_pages ?? json.totalPages ?? Math.max(1, Math.ceil(totalItems / perPage));
        setProducts(list);
        setProductPage(page);
        setProductTotalPages(totalPages);
        setProductTotalRecords(totalItems);
        setHasEverLoadedProducts(true);

        if (selectedProductId && selectedProductId !== 'new') {
          const targetId = typeof selectedProductId === 'number' ? selectedProductId : parseInt(String(selectedProductId), 10);
          const found = list.find((p: any) => p && p.id === targetId);
          if (found) {
            handleSelectProduct(found);
          } else {
            try {
              const singleRes = await fetch(`/api/products/${targetId}`, {
                headers: {
                  'X-Store-Slug': storeSlug,
                  'Accept': 'application/json'
                }
              });
              if (singleRes.ok) {
                const sJson = await singleRes.json();
                const singleProd = sJson.data || sJson.product;
                if (singleProd) {
                  handleSelectProduct(singleProd);
                }
              }
            } catch {}
          }
        }
      }
    } catch {
      // safe fallback
    } finally {
      setLoading(false);
    }
  }, [token, storeSlug]);

  const fetchCatalogMetrics = useCallback(async () => {
    if (!storeSlug) return;
    try {
      const res = await fetch(`/api/u/${encodeURIComponent(storeSlug)}/catalog-metrics?view=merchant`, {
        headers: {
          'X-Store-Slug': storeSlug,
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setCatalogMetrics(json.data);
        }
      }
    } catch {}
  }, [storeSlug, token]);

  const activeHydratingProductIdRef = useRef<number | null>(null);

  const handleSelectProduct = (prod: any) => {
    const modMeta = getItemModerationMeta(prod?.moderation_status);
    if (modMeta && modMeta.isLocked) {
      showToast(modMeta.bannerDescription, 'error');
      return;
    }
    if (prod?.id && !hasFullProductDetail(prod)) {
      const targetId = Number(prod.id);
      activeHydratingProductIdRef.current = targetId;
      fetch(`/api/products/${targetId}${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        headers: {
          'X-Store-Slug': storeSlug,
          'Accept': 'application/json'
        }
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          const fullProd = json?.data || json?.product;
          if (fullProd && activeHydratingProductIdRef.current === targetId) {
            handleSelectProduct(fullProd);
          }
        })
        .catch(() => {});
    } else if (prod?.id) {
      activeHydratingProductIdRef.current = Number(prod.id);
    }
    setEditingModerationMeta(
      prod?.moderation_status && prod.moderation_status !== 'none'
        ? { status: String(prod.moderation_status), reason: String(prod.moderation_reason || '') }
        : null
    );
    setSelectedProductId(prod.id);
    setIsSelectingProductType(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'edit');
      url.searchParams.set('id', String(prod.id));
      url.searchParams.set('type', prod.product_type || 'physical');
      url.searchParams.delete('item');
      window.history.replaceState(window.history.state || {}, '', url.toString());
    } catch {}

    let loadedPhotos: string[] = [];
    if (prod.detailed_info?.images && Array.isArray(prod.detailed_info.images) && prod.detailed_info.images.length > 0) {
      loadedPhotos = prod.detailed_info.images.filter(Boolean);
    } else {
      const gImages = (prod.images || []).map((img: any) => img.image_url || img).filter(Boolean);
      loadedPhotos = Array.from(new Set([prod.image_url, ...gImages].filter(Boolean)));
    }
    clearAllPendingProductPhotos();
    if (loadedPhotos.length === 0) loadedPhotos = [''];
    setProductPhotos(loadedPhotos);

    let loadedPurchaseLinks: Array<{ platform: string; url: string }> = [];
    if (prod.detailed_info?.purchase_links && Array.isArray(prod.detailed_info.purchase_links)) {
      loadedPurchaseLinks = prod.detailed_info.purchase_links;
    } else {
      if (prod.detailed_info?.shopee_url) loadedPurchaseLinks.push({ platform: 'Shopee', url: prod.detailed_info.shopee_url });
      if (prod.detailed_info?.tokopedia_url) loadedPurchaseLinks.push({ platform: 'Tokopedia', url: prod.detailed_info.tokopedia_url });
      if (prod.detailed_info?.lazada_url) loadedPurchaseLinks.push({ platform: 'Lazada', url: prod.detailed_info.lazada_url });
      if (prod.detailed_info?.bukalapak_url) loadedPurchaseLinks.push({ platform: 'Bukalapak', url: prod.detailed_info.bukalapak_url });
      if (prod.detailed_info?.custom_shop_url) loadedPurchaseLinks.push({ platform: prod.detailed_info.custom_shop_name || 'Marketplace', url: prod.detailed_info.custom_shop_url });
    }

    let rawAttrs: Record<string, any> = {};
    if (prod.attributes) {
      if (typeof prod.attributes === 'string') {
        try { rawAttrs = JSON.parse(prod.attributes); } catch {}
      } else if (typeof prod.attributes === 'object') {
        rawAttrs = { ...prod.attributes };
      }
    }

    const editProdType = prod.product_type || 'physical';
    const typeConfig = getItemTypeFormConfig(editProdType as ItemCategoryType);
    const resolvedClass = prod.class || prod.category_name || (categories.find(c => String(c.id) === String(prod.category_id))?.name) || getDefaultCategoryForType(editProdType);
    setShowCustomClassInput(false);
    setCustomClass('');
    const prodPrice = Number(prod.price || 0);
    setIsFreePrice(prodPrice === 0);
    lastPaidPriceRef.current = prodPrice > 0 ? prodPrice : 0;
    setProductFieldErrors({});

    setProductForm({
      id: prod.id,
      name: prod.name || '',
      price: prod.price || 0,
      stock: prod.stock !== undefined ? prod.stock : 1,
      category_id: prod.category_id || '',
      class: resolvedClass,
      product_type: editProdType,
      scientific_name: prod.scientific_name || rawAttrs.scientific_name || '',
      unit: prod.unit || 'Pcs',
      description: prod.description || '',
      image_url: loadedPhotos[0] || prod.image_url || '',
      video_url: prod.video_url || '',
      is_active: prod.is_active !== undefined ? prod.is_active : true,
      is_shipping_available: prod.is_shipping_available !== undefined ? prod.is_shipping_available : true,
      min_order: prod.min_order || 1,
      max_order: prod.max_order || '',
      shipping_terms: prod.detailed_info?.shipping_terms || '',
      warranty_info: prod.detailed_info?.warranty_info || '',
      shipping_coverage: prod.detailed_info?.shipping_coverage || (prod.is_shipping_available ? (typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia') : 'Ambil Sendiri di Toko (No Shipping)'),
      purchase_links: loadedPurchaseLinks,
      enable_wa_rekber: editProdType === 'property' ? false : (prod.detailed_info?.enable_wa_rekber !== undefined ? Boolean(prod.detailed_info.enable_wa_rekber) : true),
      enable_wa_direct: prod.detailed_info?.enable_wa_direct !== undefined ? Boolean(prod.detailed_info.enable_wa_direct) : true,
      whatsapp_contact_id: prod.detailed_info?.whatsapp_contact_id || 'default',
      gallery_images: loadedPhotos.slice(1),
      conservation_status: prod.conservation_status || prod.attributes?.conservation_status || rawAttrs.conservation_status || getAvailabilityStatusOptions(editProdType as ItemCategoryType)[0].value,
      attributes: {
        habitat: prod.habitat || prod.attributes?.habitat || rawAttrs.habitat || 'General',
        diet: prod.diet || prod.attributes?.diet || rawAttrs.diet || '',
        conservation_status: prod.conservation_status || prod.attributes?.conservation_status || rawAttrs.conservation_status || getAvailabilityStatusOptions(editProdType as ItemCategoryType)[0].value,
        lifespan: prod.detailed_info?.lifespan || prod.lifespan || prod.attributes?.lifespan || rawAttrs.lifespan || '',
        native_region: prod.detailed_info?.native_region || prod.native_region || prod.attributes?.native_region || rawAttrs.native_region || '',
        weight: prod.detailed_info?.weight || prod.weight || prod.attributes?.weight || rawAttrs.weight || (editProdType === 'physical' ? 100 : ''),
        ...rawAttrs,
        storage_temp: rawAttrs.storage_temp === 'Suhu Ruang (Kering & Sejuk)' ? 'Suhu Ruang' : (rawAttrs.storage_temp === 'Hangat / Siap Santap' ? 'Hangat' : (rawAttrs.storage_temp || 'Suhu Ruang'))
      }
    });

    typeDraftsRef.current = createInitialTypeDrafts(
      editProdType as ItemCategoryType,
      resolvedClass,
      rawAttrs,
      prod.detailed_info?.shipping_coverage || (prod.is_shipping_available ? (typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia') : 'Ambil Sendiri di Toko (No Shipping)'),
      prod.conservation_status || prod.attributes?.conservation_status || rawAttrs.conservation_status || getAvailabilityStatusOptions(editProdType as ItemCategoryType)[0].value
    );
  };

  const handleSelectProductType = (typeId: string) => {
    const targetType = typeId as ItemCategoryType;
    const typeDef = CATALOG_TYPE_OPTIONS.find(t => t.id === typeId);
    const typeConfig = getItemTypeFormConfig(targetType);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('action', 'new');
      url.searchParams.set('type', typeId);
      window.history.replaceState({ tab: 'items', action: 'new', type: typeId }, '', url.toString());
    } catch {}

    const targetDraft = restoreTypeDraft(targetType, typeDraftsRef.current);
    const statusOpts = getAvailabilityStatusOptions(targetType);

    setProductForm(prev => {
      const isDefaultUnit = !prev.unit || prev.unit === 'Pcs' || CATALOG_TYPE_OPTIONS.some(o => o.defaultUnit === prev.unit);
      const shouldUpdateUnit = prev.id === 0 && isDefaultUnit;

      return {
        ...prev,
        product_type: typeId,
        conservation_status: targetDraft.conservation_status || statusOpts[0].value,
        class: targetDraft.class || (typeConfig.categoryOptions[0] || 'Lainnya'),
        unit: shouldUpdateUnit ? (typeDef?.defaultUnit || 'Pcs') : prev.unit,
        shipping_coverage: targetDraft.shipping_coverage || typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
        enable_wa_rekber: typeId === 'property' ? false : (prev.enable_wa_rekber !== undefined ? prev.enable_wa_rekber : true),
        attributes: {
          ...prev.attributes,
          ...targetDraft.attributes
        }
      };
    });

    if (targetDraft.customClass) {
      setCustomClass(targetDraft.customClass);
      setShowCustomClassInput(true);
    } else {
      setCustomClass('');
      setShowCustomClassInput(false);
    }

    setIsSelectingProductType(false);
    setProductFieldErrors({});
    showToast(`Format katalog beralih ke ${typeDef?.name || typeId}. Data umum & foto dipertahankan.`, 'success');
  };

  const handleBackToTypeSelection = useCallback(() => {
    if (productForm.product_type) {
      typeDraftsRef.current = snapshotTypeDraft(
        productForm.product_type as ItemCategoryType,
        showCustomClassInput ? customClass.trim() : productForm.class,
        productForm.shipping_coverage,
        productForm.conservation_status,
        productForm.attributes,
        showCustomClassInput ? customClass.trim() : '',
        typeDraftsRef.current
      );
    }
    setIsSelectingProductType(true);
    setProductForm(prev => ({ ...prev, product_type: '' }));
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      window.history.replaceState({ tab: 'items', action: 'new' }, '', url.toString());
    } catch {}
  }, [productForm, showCustomClassInput, customClass]);

  // Sub-workflow Back Interceptor 1 (Step 2 -> Step 1):
  // When merchant is in Step 2 (Product Input Form) during new product creation,
  // pressing hardware/browser Back or swipe gesture reverts back to Step 1 (Pilih Tipe Katalog)
  useModalBackHandler({
    isOpen: activeTab === 'items' && selectedProductId === 'new' && !isSelectingProductType && Boolean(productForm.product_type),
    onClose: handleBackToTypeSelection,
    modalId: 'tablet_new_item_form_step'
  });

  // Sub-workflow Back Interceptor 2 (Step 1 -> Cancel creation):
  // When merchant is in Step 1 (Pilih Tipe) during new product creation,
  // pressing hardware/browser Back cancels creation and restores previous view
  useModalBackHandler({
    isOpen: activeTab === 'items' && selectedProductId === 'new' && isSelectingProductType,
    onClose: () => {
      setSelectedProductId(null);
      setIsSelectingProductType(false);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('action');
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
        window.history.replaceState({ tab: 'items' }, '', url.toString());
      } catch {}
    },
    modalId: 'tablet_new_item_type_step'
  });

  // Sub-workflow Back Interceptor for Edit Product Form:
  useModalBackHandler({
    isOpen: activeTab === 'items' && typeof selectedProductId === 'number',
    onClose: () => {
      setSelectedProductId(null);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('action');
        url.searchParams.delete('id');
        url.searchParams.delete('type');
        url.searchParams.delete('catalog_type');
        window.history.replaceState({ tab: 'items' }, '', url.toString());
      } catch {}
    },
    modalId: 'tablet_edit_item_modal'
  });

  // Sub-workflow Back Interceptor for Archive Confirm Modal:
  useModalBackHandler({
    isOpen: activeTab === 'items' && Boolean(archiveConfirmModal),
    onClose: () => {
      setArchiveConfirmModal(null);
    },
    modalId: 'tablet_archive_confirm_modal'
  });

  // Sub-workflow Back Interceptor for Product Detail Preview Modal:
  useModalBackHandler({
    isOpen: activeTab === 'items' && Boolean(previewProduct),
    onClose: () => {
      handleCloseProductDetail();
    },
    modalId: 'tablet_preview_item_modal'
  });

  // Sub-workflow Back Interceptor for Rename Master Category Modal
  useModalBackHandler({
    isOpen: Boolean(renameMasterModalData),
    onClose: () => setRenameMasterModalData(null),
    modalId: 'tablet_rename_master_modal'
  });

  // Sub-workflow Back Interceptor for Delete & Reassign Master Category Modal
  useModalBackHandler({
    isOpen: Boolean(deleteMasterModalData),
    onClose: () => setDeleteMasterModalData(null),
    modalId: 'tablet_delete_master_modal'
  });

  const [pendingNotifDelete, setPendingNotifDelete] = useState<PendingNotificationDeleteAction | null>(null);
  useModalBackHandler({
    isOpen: Boolean(pendingNotifDelete),
    onClose: () => setPendingNotifDelete(null),
    modalId: 'tablet_notif_delete_confirm'
  });

  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<{ id: number; name?: string } | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState<boolean>(false);
  useModalBackHandler({
    isOpen: Boolean(confirmDeleteProduct),
    onClose: () => { if (!isDeletingProduct) setConfirmDeleteProduct(null); },
    modalId: 'tablet_product_delete_confirm'
  });

  const [helpInitialTicketId, setHelpInitialTicketId] = useState<string | number | null>(null);
  const [helpInitialDraft, setHelpInitialDraft] = useState<{
    subject: string;
    category: string;
    priority: string;
    message: string;
  } | null>(null);

  // Comprehensive browser history listener (activeTab + sub-view query state)
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === 'undefined' || window.__catavor_is_modal_popping) return;
      const path = window.location.pathname.toLowerCase().replace(/\/$/, '');
      if (path === '/catalogs' || path === '/select-catalog' || path === '/stores') {
        let storesList: CatalogStoreItem[] = userStores;
        if (!storesList || storesList.length === 0) {
          try {
            const raw = localStorage.getItem('catavor_stores');
            if (raw) storesList = JSON.parse(raw);
          } catch {}
        }
        if (Array.isArray(storesList) && storesList.length === 1 && storesList[0]?.slug) {
          const singleSlug = storesList[0].slug;
          try {
            localStorage.setItem('catavor_active_slug', singleSlug);
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
          } catch {}
          window.location.replace(appendViewParam(`/${singleSlug}/admin`));
          setShowStoreChooserModal(false);
          return;
        }
        setShowStoreChooserModal(true);
        fetchUserStores();
        return;
      }
      const params = new URLSearchParams(window.location.search);
      let tabParam = params.get('tab') as TabletMerchantTab;
      if (tabParam === 'audit_logs') {
        tabParam = 'profile';
        setProfileSubTabState('audit_logs');
      }
      const v = (params.get('view') || params.get('sub') || '').toLowerCase();
      if (['orders', 'riwayat', 'tagihan', 'billing'].includes(v) || params.get('order') || params.get('proof')) {
        tabParam = 'subscription';
      }
      const validTabs: TabletMerchantTab[] = [
        'items', 'categories', 'analytics', ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? ['ads' as TabletMerchantTab] : []), 'subscription', 'settings',
        'profile', 'notifications', 'help', 'policies', 'share'
      ];
      const activeT = (tabParam && validTabs.includes(tabParam)) ? tabParam : 'items';
      setActiveTabState(activeT);

      if (activeT === 'subscription') {
        const orderParam = params.get('order');
        const proofParam = params.get('proof');
        if (!orderParam) {
          setSelectedTabletOrder(null);
          setPreviewTabletProofImg(null);
        } else if (!proofParam) {
          setPreviewTabletProofImg(null);
        }
      }

      if (activeT === 'items') {
        const actionParam = params.get('action');
        const typeParam = params.get('type') || params.get('catalog_type');
        if (actionParam === 'new') {
          setSelectedProductId('new');
          if (typeParam) {
            setIsSelectingProductType(false);
            setProductForm(prev => ({ ...prev, product_type: typeParam }));
          } else {
            setIsSelectingProductType(true);
            setProductForm(prev => ({ ...prev, product_type: '' }));
          }
        }
      } else if (activeT === 'profile') {
        const subParam = params.get('sub');
        if (params.get('tab') === 'audit_logs' || subParam === 'audit_logs' || subParam === 'logs') setProfileSubTabState('audit_logs');
        else if (subParam === 'devices' || subParam === 'security') setProfileSubTabState('devices');
        else if (subParam === 'danger') setProfileSubTabState('danger');
        else setProfileSubTabState('info');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [fetchUserStores]);

  const updateProductAttribute = (field: string, value: any) => {
    setProductForm(prev => ({
      ...prev,
      attributes: {
        ...(prev.attributes || {}),
        [field]: value
      }
    }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.product_type) {
      showToast('Silakan pilih tipe item katalog terlebih dahulu', 'error');
      setIsSelectingProductType(true);
      return;
    }

    const validPhotos = productPhotos.map(p => p.trim()).filter(Boolean);
    const effectiveCategoryInput = showCustomClassInput ? customClass.trim() : productForm.class.trim();
    const effectiveConservationStatus = productForm.conservation_status || productForm.attributes?.conservation_status || getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType)[0].value;

    const validation = validateCatalogItemForm({
      productType: productForm.product_type,
      name: productForm.name,
      category: effectiveCategoryInput,
      price: isFreePrice ? 0 : productForm.price,
      isFreePrice,
      minOrder: productForm.min_order,
      conservationStatus: effectiveConservationStatus,
      photoCount: validPhotos.length,
      maxPhotos: 10,
      description: productForm.description,
      habitat: productForm.attributes?.habitat,
      diet: productForm.attributes?.diet,
      purchaseLinks: productForm.purchase_links,
      attributes: productForm.attributes
    });

    if (!validation.valid) {
      setProductFieldErrors(validation.errors);
      showToast(validation.firstMessage || 'Mohon lengkapi kolom wajib yang ditandai merah.', 'error');
      focusCatalogFieldError(validation.firstField, document);
      return;
    }

    setProductFieldErrors({});

    const hasConfiguredStoreWA = Boolean(storefrontWA?.number?.replace(/\D/g, ''));
    const itemNeedsWA = isAnyWAChannelActive(productForm.product_type, productForm.enable_wa_direct, productForm.enable_wa_rekber);
    if (!hasConfiguredStoreWA && itemNeedsWA) {
      const waCheck = validateQuickWANumber(inlineStoreWaNumber);
      if (!waCheck.valid) {
        const msg = waCheck.message || 'Nomor WhatsApp toko wajib diisi terlebih dahulu.';
        setInlineStoreWaError(msg);
        showToast(msg, 'error');
        try {
          inlineStoreWaInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inlineStoreWaInputRef.current?.focus();
        } catch {}
        return;
      }
    }

    setSaving(true);
    const uploadedKeysToRollback: string[] = [];
    const uploadHeaders: Record<string, string> = {
      ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {}),
    };
    const slugQuery = storeSlug ? `&slug=${encodeURIComponent(storeSlug)}` : '';
    try {
      if (!hasConfiguredStoreWA && itemNeedsWA) {
        const waSaveRes = await saveQuickStoreWhatsApp({
          apiBase: '/api',
          token,
          storeSlug,
          rawNumber: inlineStoreWaNumber
        });
        if (!waSaveRes.ok || !waSaveRes.whatsappNumber) {
          const msg = waSaveRes.message || 'Gagal menyimpan nomor WhatsApp toko.';
          setInlineStoreWaError(msg);
          showToast(msg, 'error');
          setSaving(false);
          return;
        }
        setStoreSettings(prev => {
          const next = { ...prev, whatsapp_number: waSaveRes.whatsappNumber! };
          try {
            if (storeSlug) localStorage.setItem(`catavor_store_${storeSlug.toLowerCase()}`, JSON.stringify(next));
            localStorage.setItem('catavor_settings', JSON.stringify(next));
          } catch {}
          return next;
        });
        setInlineStoreWaNumber('');
        setInlineStoreWaError(null);
      }
      const isNew = selectedProductId === 'new';
      const url = isNew ? '/api/products' : `/api/products/${productForm.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const effectiveClass = (showCustomClassInput ? customClass.trim() : productForm.class.trim()) || getDefaultCategoryForType(productForm.product_type);
      
      // Auto register custom category to backend master options if typed directly
      if (showCustomClassInput && customClass.trim()) {
        const pType = (productForm.product_type || 'physical') as ItemCategoryType;
        const existingOpts = getCategoryOptionsForType(pType);
        if (!existingOpts.includes(customClass.trim())) {
          try {
            fetch('/api/stores/add-master-option', {
              method: 'POST',
              headers: {
                'X-Store-Slug': storeSlug,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                field: 'class',
                value: customClass.trim(),
                product_type: pType
              })
            }).then((r) => {
              if (!r.ok) return;
              setMasterCategories(prev => {
                const cur = prev[pType] || [];
                return {
                  ...prev,
                  [pType]: Array.from(new Set([...cur, customClass.trim()]))
                };
              });
            }).catch(() => {});
          } catch {}
        }
      }

      const matchedCat = categories.find(c => c.name.toLowerCase() === effectiveClass.toLowerCase());
      const cleanLinks = productForm.purchase_links.filter(link => link.platform.trim() !== '' && link.url.trim() !== '');

      const isFauna = productForm.product_type === 'fauna';
      const isPlant = productForm.product_type === 'plant';
      const shippingTermsLower = (productForm.shipping_terms || productForm.shipping_coverage || '').toLowerCase();
      const isNoShipping = productForm.product_type === 'service'
        || productForm.product_type === 'digital'
        || productForm.product_type === 'property'
        || shippingTermsLower.includes('ambil sendiri')
        || shippingTermsLower.includes('pickup only')
        || shippingTermsLower.includes('dine-in')
        || shippingTermsLower.includes('no shipping');
      const isNoMinMax = productForm.product_type === 'service' || productForm.product_type === 'property';
      const minOrderNum = isNoMinMax ? 1 : Math.max(1, parseInt(String(productForm.min_order), 10) || 1);
      const maxOrderParsed = isNoMinMax ? null : (productForm.max_order !== '' && productForm.max_order !== null && productForm.max_order !== undefined ? parseInt(String(productForm.max_order), 10) : null);
      const maxOrderNum = isNoMinMax ? null : ((maxOrderParsed && maxOrderParsed > 0) ? Math.max(minOrderNum, maxOrderParsed) : null);
      const normalizedStock = Number.isFinite(Number(productForm.stock)) ? Math.max(0, Number(productForm.stock)) : 1;
      const effectiveAvailabilityStatus = productForm.conservation_status || productForm.attributes?.conservation_status || getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType)[0].value;

      const resolvedPhotos: string[] = [];
      for (const rawPhoto of validPhotos) {
        if (isPendingBlobUrl(rawPhoto)) {
          const pendingFile = pendingProductPhotoFilesRef.current[rawPhoto];
          if (!pendingFile) {
            throw new Error('Berkas pratinjau foto tidak ditemukan, silakan pilih ulang foto tersebut.');
          }
          const uploaded = await uploadDeferredImageFile({
            endpoint: `/api/storage/upload?category=products${slugQuery}`,
            file: pendingFile,
            headers: uploadHeaders,
            extraFields: { category: 'products' },
          });
          if (uploaded.key) uploadedKeysToRollback.push(uploaded.key);
          resolvedPhotos.push(uploaded.url);
        } else {
          resolvedPhotos.push(rawPhoto);
        }
      }

      const payload = {
        name: productForm.name.trim(),
        price: isFreePrice ? 0 : Number(productForm.price),
        stock: normalizedStock,
        class: effectiveClass,
        category_id: productForm.category_id ? Number(productForm.category_id) : (matchedCat ? matchedCat.id : undefined),
        product_type: productForm.product_type,
        scientific_name: (isFauna || isPlant) ? (productForm.scientific_name || productForm.attributes?.scientific_name || undefined) : undefined,
        habitat: isFauna ? (productForm.attributes?.habitat || undefined) : undefined,
        diet: isFauna ? (productForm.attributes?.diet || undefined) : undefined,
        conservation_status: effectiveAvailabilityStatus,
        unit: productForm.unit || 'Pcs',
        description: productForm.description,
        image_url: resolvedPhotos[0] || '',
        video_url: productForm.video_url || null,
        is_active: productForm.is_active !== false,
        is_shipping_available: !isNoShipping,
        min_order: minOrderNum,
        max_order: maxOrderNum,
        gallery_images: resolvedPhotos,
        attributes: {
          ...(productForm.attributes || {}),
          stock: normalizedStock,
          conservation_status: effectiveAvailabilityStatus,
          ...(productForm.product_type === 'fauna' ? {
            habitat: productForm.attributes?.habitat || 'General',
            diet: productForm.attributes?.diet || ''
          } : {}),
          min_order: minOrderNum,
          max_order: maxOrderNum,
          enable_wa_rekber: productForm.product_type === 'property' ? false : (productForm.enable_wa_rekber !== false),
          enable_wa_direct: productForm.enable_wa_direct !== false,
          whatsapp_contact_id: productForm.whatsapp_contact_id || 'default'
        },
        detailed_info: {
          conservation_status: effectiveAvailabilityStatus,
          native_region: productForm.attributes?.native_region || '',
          lifespan: productForm.attributes?.lifespan || '',
          weight: productForm.attributes?.weight || '',
          shipping_terms: productForm.shipping_terms || '',
          warranty_info: productForm.product_type === 'service' ? '' : (productForm.warranty_info || ''),
          shipping_coverage: productForm.shipping_coverage || productForm.shipping_terms || 'Bisa Kirim se-Indonesia',
          images: resolvedPhotos,
          purchase_links: cleanLinks,
          enable_wa_rekber: productForm.product_type === 'property' ? false : (productForm.enable_wa_rekber !== false),
          enable_wa_direct: productForm.enable_wa_direct !== false,
          whatsapp_contact_id: productForm.whatsapp_contact_id || 'default'
        }
      };

      const res = await fetch(url, {
        method,
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        await res.json().catch(() => null);
        clearAllPendingProductPhotos();
        fetchQuota(true);
        showToast(isNew ? 'Item berhasil ditambahkan!' : 'Perubahan item berhasil disimpan!');
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter
        );
        fetchCatalogMetrics();
        setSelectedProductId(null);
        setIsSelectingProductType(false);
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('action');
          url.searchParams.delete('type');
          url.searchParams.delete('catalog_type');
          window.history.pushState({}, '', url.toString());
        } catch {}
      } else {
        for (const k of uploadedKeysToRollback) {
          await rollbackUploadedStorageObject({ key: k, headers: uploadHeaders, apiBase: '/api' });
        }
        const err = await res.json().catch(() => null);
        showToast(err?.message || 'Gagal menyimpan item', 'error');
      }
    } catch (err: any) {
      for (const k of uploadedKeysToRollback) {
        await rollbackUploadedStorageObject({ key: k, headers: uploadHeaders, apiBase: '/api' });
      }
      showToast(err?.message || 'Terjadi kesalahan sistem saat menyimpan item', 'error');
    } finally {
      setSaving(false);
    }
  };

  const executeDeleteProduct = async (id: number) => {
    setIsDeletingProduct(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          'X-Store-Slug': storeSlug
        }
      });
      if (res.ok) {
        showToast('Item berhasil dihapus');
        setConfirmDeleteProduct(null);
        setSelectedProductId(null);
        await fetchProducts(
          1,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter,
          productPerPage
        );
        fetchCatalogMetrics();
      } else {
        showToast('Gagal menghapus item', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleDeleteProduct = (id: number, name?: string) => {
    const matched = products.find((p) => Number(p.id) === Number(id));
    setConfirmDeleteProduct({ id, name: name || matched?.name });
  };

  const openArchiveConfirmModal = (item: any, targetActive: boolean) => {
    setArchiveConfirmModal({ item, targetActive });
  };

  const handleConfirmArchiveToggle = async () => {
    if (!archiveConfirmModal || !archiveConfirmModal.item) return;
    const { item, targetActive } = archiveConfirmModal;
    try {
      const res = await fetch(`/api/products/${item.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ is_active: targetActive })
      });
      if (res.ok) {
        showToast(targetActive ? 'Item berhasil diaktifkan kembali ke katalog!' : 'Item berhasil diarsipkan dari katalog.');
        setArchiveConfirmModal(null);
        setPreviewProduct((prev: any) => (prev && prev.id === item.id) ? { ...prev, is_active: targetActive } : prev);
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter,
          productPerPage
        );
        fetchCatalogMetrics();
      } else {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson.message || 'Gagal memperbarui status arsip item', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    }
  };

  const handleCloseProductDetail = useCallback(() => {
    setPreviewProduct(null);
    setShowPreviewLightbox(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('item');
      window.history.replaceState({ tab: 'items' }, '', url.toString());
    } catch {}
  }, []);

  const handleOpenProductDetail = async (item: any) => {
    setPreviewProduct(item);
    setPreviewImageIndex(0);
    setShowPreviewLightbox(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'items');
      url.searchParams.set('item', String(item.id));
      url.searchParams.delete('action');
      url.searchParams.delete('id');
      url.searchParams.delete('type');
      url.searchParams.delete('catalog_type');
      window.history.pushState({ tab: 'items', item: item.id }, '', url.toString());
    } catch {}
    try {
      const res = await fetch(`/api/products/${item.id}`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        const fullItem = json.data || json.product || json;
        if (fullItem && fullItem.id) {
          setPreviewProduct(fullItem);
        }
      }
    } catch {
      // optimistic item remains
    }
  };

  // Auto-open product detail preview modal if ?item=ID is in URL or across refresh
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const detailParam = new URLSearchParams(window.location.search).get('item');
    if (!detailParam || previewProduct) return;
    const detailId = parseInt(detailParam, 10);
    if (isNaN(detailId)) return;

    const foundDetail = products.find((p: any) => p && p.id === detailId);
    if (foundDetail) {
      handleOpenProductDetail(foundDetail);
    } else {
      (async () => {
        try {
          const res = await fetch(`/api/products/${detailId}`, {
            headers: getHeaders()
          });
          if (res.ok) {
            const json = await res.json();
            const fullItem = json.data || json.product || json;
            if (fullItem && fullItem.id) {
              setPreviewProduct(fullItem);
              setPreviewImageIndex(0);
              setShowPreviewLightbox(false);
            }
          }
        } catch {}
      })();
    }
  }, [products]);


  // Add Gallery Image URL
  const handleAddGalleryImage = (url: string) => {
    if (!url) return;
    setProductForm(prev => ({
      ...prev,
      gallery_images: [...prev.gallery_images, url]
    }));
  };

  // Remove Gallery Image
  const handleRemoveGalleryImage = (index: number) => {
    setProductForm(prev => ({
      ...prev,
      gallery_images: prev.gallery_images.filter((_, idx) => idx !== index)
    }));
  };

  // =========================================================================
  // 3. MASTER CATEGORIES ACTIONS (Two-Tier Data Architecture)
  // =========================================================================
  const fetchCategories = useCallback(async () => {
    try {
      const endpoint = storeSlug ? `/api/u/${storeSlug}/categories` : '/api/categories';
      const res = await fetch(endpoint, { headers: getHeaders() });
      if (res.ok) {
        const json = await res.json();
        const list = json.data || json.categories || [];
        setCategories(list);
      }
    } catch {
      // safe fallback
    }
  }, [storeSlug, getHeaders]);

  const handleAddMasterOption = async (
    value: string,
    productType: ItemCategoryType,
    resetInput?: (val: string) => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) {
      showToast('Nama kategori tidak boleh kosong.', 'error');
      return false;
    }

    const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[productType] || []).some(
      c => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (isAlreadyDefault) {
      showToast(`Kategori "${trimmed}" sudah tersedia sebagai standar bawaan sistem.`, 'error');
      return false;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/stores/add-master-option', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field: 'class',
          value: trimmed,
          product_type: productType
        })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok && data.success) {
        showToast('Kategori baru berhasil ditambahkan!');
        if (resetInput) resetInput('');
        setMasterCategories(prev => {
          const cur = prev[productType] || [];
          return {
            ...prev,
            [productType]: Array.from(new Set([...cur, trimmed]))
          };
        });
        await fetchStoreProfile();
        await fetchCategories();
        return true;
      } else {
        showToast(data.message || 'Gagal menambahkan kategori baru.', 'error');
        return false;
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat menambah kategori baru.', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleRenameMasterOption = async (
    oldValue: string,
    newValue: string,
    productType: ItemCategoryType
  ) => {
    if ((DEFAULT_MASTER_CATEGORIES[productType] || []).includes(oldValue)) {
      showToast(`Kategori "${oldValue}" adalah standar bawaan sistem dan tidak dapat diubah namanya.`, 'error');
      setRenameMasterModalData(null);
      return;
    }

    const trimmed = newValue.trim();
    if (!trimmed) {
      showToast('Nama kategori tidak boleh kosong.', 'error');
      return;
    }
    if (trimmed === oldValue) {
      setRenameMasterModalData(null);
      return;
    }

    const isAlreadyDefault = (DEFAULT_MASTER_CATEGORIES[productType] || []).some(
      c => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (isAlreadyDefault) {
      showToast(`Kategori "${trimmed}" sudah merupakan standar bawaan sistem.`, 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/stores/rename-master-option', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field: 'class',
          old_value: oldValue,
          new_value: trimmed,
          product_type: productType
        })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok && data.success) {
        showToast('Nama kategori berhasil diubah dan disinkronkan!');
        setRenameMasterModalData(null);
        setMasterCategories(prev => {
          const cur = prev[productType] || [];
          return {
            ...prev,
            [productType]: cur.map(c => c === oldValue ? trimmed : c)
          };
        });
        await fetchStoreProfile();
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter
        );
      } else {
        showToast(data.message || 'Gagal mengubah nama kategori.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan koneksi saat mengubah nama kategori.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDeleteMasterOption = (value: string, productType: ItemCategoryType) => {
    if ((DEFAULT_MASTER_CATEGORIES[productType] || []).includes(value)) {
      showToast(`Kategori "${value}" adalah standar bawaan sistem dan tidak dapat dihapus.`, 'error');
      return;
    }

    const options = getCategoryOptionsForType(productType);
    const replacementOptions = options.filter(opt => opt !== value && opt !== '+ Tambah Baru...' && opt !== '__NEW__' && opt !== '__ADD_NEW__');

    if (replacementOptions.length === 0) {
      showToast('Tidak ada opsi kategori pengganti lain yang tersedia untuk menghapus kategori ini.', 'error');
      return;
    }

    setDeleteMasterModalData({
      field: 'class',
      value,
      replacementOptions,
      selectedReplacement: replacementOptions[0],
      productType
    });
  };

  const handleConfirmDeleteMasterOption = async () => {
    if (!deleteMasterModalData) return;
    const { field, value, selectedReplacement, productType } = deleteMasterModalData;
    setDeleteMasterModalData(null);

    setSaving(true);
    try {
      const res = await fetch('/api/stores/delete-master-option', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          field,
          value,
          replacement_option: selectedReplacement,
          product_type: productType
        })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok && data.success) {
        showToast('Kategori berhasil dihapus dan item telah dialihkan!');
        setMasterCategories(prev => {
          const cur = prev[productType] || [];
          return {
            ...prev,
            [productType]: cur.filter(c => c !== value)
          };
        });
        await fetchStoreProfile();
        await fetchProducts(
          productPage,
          productSearch,
          productStatusFilter,
          productCategoryFilter,
          productTypeFilter,
          productSortFilter,
          productStockFilter
        );
      } else {
        showToast(data.message || 'Gagal menghapus kategori.', 'error');
      }
    } catch {
      showToast('Koneksi internet bermasalah. Gagal menghapus kategori.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 4. NOTIFICATIONS STATE & REALTIME HANDLERS (TABLET)
  // =========================================================================
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [notifReadCount, setNotifReadCount] = useState<number>(0);
  const [notifSecurityCount, setNotifSecurityCount] = useState<number>(0);
  const [notifSystemCount, setNotifSystemCount] = useState<number>(0);
  const [notifTotal, setNotifTotal] = useState<number>(0);
  const [notifFilteredTotal, setNotifFilteredTotal] = useState<number>(0);
  const [notifPage, setNotifPage] = useState<number>(1);
  const [notifLimit] = useState<number>(15);
  const [notifLoading, setNotifLoading] = useState<boolean>(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read' | 'security' | 'system'>('all');
  const [notifSearchQuery, setNotifSearchQuery] = useState<string>('');
  const [notifDebouncedSearch, setNotifDebouncedSearch] = useState<string>('');
  const [selectedNotif, setSelectedNotif] = useState<any | null>(null);

  // Debounce search query (300ms) for server-side search
  useEffect(() => {
    const timer = setTimeout(() => {
      setNotifDebouncedSearch(notifSearchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [notifSearchQuery]);

  const tabletNotifInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletNotifLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchNotifications = useCallback(async (
    pageToFetch: number = 1,
    categoryToUse: 'all' | 'unread' | 'read' | 'security' | 'system' = notifFilter,
    searchToUse: string = notifDebouncedSearch,
    forceRefresh: boolean = false
  ) => {
    const reqKey = `${storeSlug.toLowerCase()}:${pageToFetch}:${categoryToUse}:${searchToUse.trim()}`;
    if (!forceRefresh) {
      const inFlightNotif = tabletNotifInFlightRef.current;
      if (inFlightNotif && inFlightNotif.key === reqKey) {
        return inFlightNotif.promise;
      }
      const last = tabletNotifLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    const runFetch = (async () => {
    try {
      setNotifLoading(true);
      const query = new URLSearchParams({
        page: String(pageToFetch),
        limit: '15',
        filter: (categoryToUse === 'unread' || categoryToUse === 'read') ? categoryToUse : 'all',
        category: categoryToUse,
        slug: storeSlug
      });
      if (searchToUse.trim()) {
        query.set('q', searchToUse.trim());
      }
      const res = await fetch(`/api/notifications?${query.toString()}`, {
        credentials: 'include',
        headers: getHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        const dataList = Array.isArray(json.data) ? json.data : [];
        setNotifications(dataList);
        setNotifPage(pageToFetch);
        if (typeof json.total_all === 'number') {
          setNotifTotal(json.total_all);
        } else if (typeof json.total === 'number') {
          setNotifTotal(json.total);
        }
        if (typeof json.total_filtered === 'number') {
          setNotifFilteredTotal(json.total_filtered);
        } else if (typeof json.total_all === 'number') {
          setNotifFilteredTotal(json.total_all);
        } else {
          setNotifFilteredTotal(dataList.length);
        }
        if (typeof json.unread_count === 'number') {
          setNotifUnreadCount(json.unread_count);
        }
        if (typeof json.read_count === 'number') {
          setNotifReadCount(json.read_count);
        } else if (typeof json.total_all === 'number' && typeof json.unread_count === 'number') {
          setNotifReadCount(Math.max(0, json.total_all - json.unread_count));
        }
        if (typeof json.security_count === 'number') {
          setNotifSecurityCount(json.security_count);
        }
        if (typeof json.system_count === 'number') {
          setNotifSystemCount(json.system_count);
        }
        setSelectedNotif((prev: any) => {
          const urlParams = new URLSearchParams(window.location.search);
          const urlId = urlParams.get('id');
          if (urlId) {
            const foundFromUrl = dataList.find((n: any) => String(n.id) === String(urlId));
            if (foundFromUrl) return foundFromUrl;
          }
          if (!prev) return null;
          const updated = dataList.find((n: any) => n.id === prev.id);
          return updated || prev;
        });
      }
      tabletNotifLastFetchRef.current = { key: reqKey, ts: Date.now() };
    } catch {
      // safe fallback
    } finally {
      if (tabletNotifInFlightRef.current?.key === reqKey) {
        tabletNotifInFlightRef.current = null;
      }
      setNotifLoading(false);
    }
    })();
    tabletNotifInFlightRef.current = { key: reqKey, promise: runFetch };
    return runFetch;
  }, [notifFilter, notifDebouncedSearch, storeSlug, getHeaders]);

  // Sync debounced search to backend
  const notifSearchInitialMount = useRef<boolean>(true);
  useEffect(() => {
    if (notifSearchInitialMount.current) {
      notifSearchInitialMount.current = false;
      return;
    }
    setNotifPage(1);
    fetchNotifications(1, notifFilter, notifDebouncedSearch);
  }, [notifDebouncedSearch]);

  const handleNotifFilterChange = (f: 'all' | 'unread' | 'read' | 'security' | 'system') => {
    setNotifFilter(f);
    setNotifPage(1);
    fetchNotifications(1, f, notifDebouncedSearch);
  };

  const handleMarkNotifRead = async (id: number | string) => {
    let prevSnapshot: any[] = [];
    let wasUnread = false;
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        const item = prev.find(n => n.id === id);
        if (item && !item.read) {
          wasUnread = true;
          setNotifUnreadCount(c => Math.max(0, c - 1));
          setNotifReadCount(c => c + 1);
        }
        return prev.map(n => n.id === id ? { ...n, read: true } : n);
      });
      setSelectedNotif((prev: any) => (prev && prev.id === id ? { ...prev, read: true } : prev));
      const res = await fetch(`/api/notifications/${encodeURIComponent(String(id))}/read${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      setNotifications(prevSnapshot);
      if (wasUnread) {
        setNotifUnreadCount(c => c + 1);
        setNotifReadCount(c => Math.max(0, c - 1));
      }
      setSelectedNotif((prev: any) => (prev && prev.id === id && wasUnread ? { ...prev, read: false } : prev));
      showToast('Gagal menandai notifikasi dibaca', 'error');
    }
  };

  const handleTrackNotifClick = async (id: number | string) => {
    try {
      await fetch(`/api/notifications/${encodeURIComponent(String(id))}/click${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
    } catch {}
  };

  const handleDismissNotif = async (id: number | string) => {
    const targetId = String(id);
    let prevSnapshot: any[] = [];
    let removedTarget: any = null;
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        const target = prev.find(n => String(n.id) === targetId);
        if (target) {
          removedTarget = target;
          if (target.read) {
            setNotifReadCount(c => Math.max(0, c - 1));
          } else {
            setNotifUnreadCount(c => Math.max(0, c - 1));
          }
          setNotifTotal(c => Math.max(0, c - 1));
          setNotifFilteredTotal(c => Math.max(0, c - 1));
        }
        return prev.filter(n => String(n.id) !== targetId);
      });
      setSelectedNotif((prev: any) => (prev && String(prev.id) === targetId ? null : prev));
      const res = await fetch(`/api/notifications/${encodeURIComponent(targetId)}/dismiss${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Notifikasi diabaikan dari daftar');
    } catch {
      setNotifications(prevSnapshot);
      if (removedTarget) {
        if (removedTarget.read) {
          setNotifReadCount(c => c + 1);
        } else {
          setNotifUnreadCount(c => c + 1);
        }
        setNotifTotal(c => c + 1);
        setNotifFilteredTotal(c => c + 1);
      }
      showToast('Gagal mengabaikan notifikasi', 'error');
    }
  };

  const handleMarkAllNotifsRead = async () => {
    let prevSnapshot: any[] = [];
    const prevUnread = notifUnreadCount;
    const prevRead = notifReadCount;
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        return prev.map(n => ({ ...n, read: true }));
      });
      setSelectedNotif((prev: any) => (prev ? { ...prev, read: true } : null));
      setNotifReadCount(prev => prev + prevUnread);
      setNotifUnreadCount(0);
      const res = await fetch(`/api/notifications/read-all${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Semua notifikasi ditandai telah dibaca');
    } catch {
      setNotifications(prevSnapshot);
      setNotifUnreadCount(prevUnread);
      setNotifReadCount(prevRead);
      showToast('Gagal menandai semua notifikasi', 'error');
    }
  };

  const handleClearReadNotifications = async () => {
    let prevSnapshot: any[] = [];
    try {
      setNotifications(prev => {
        prevSnapshot = prev;
        return prev.filter(n => !n.read);
      });
      if (selectedNotif && selectedNotif.read) {
        setSelectedNotif(null);
      }
      const res = await fetch(`/api/notifications/clear-read${storeSlug ? `?slug=${encodeURIComponent(storeSlug)}` : ''}`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showToast('Riwayat notifikasi terbaca telah dibersihkan');
      fetchNotifications(1, notifFilter, notifDebouncedSearch);
    } catch {
      setNotifications(prevSnapshot);
      showToast('Gagal membersihkan riwayat notifikasi terbaca', 'error');
    }
  };

  const handleOpenFixItemFromNotif = async (item: any) => {
    try {
      handleMarkNotifRead(item.id);
      const modCase = parseModerationCase(item);
      let targetName = modCase.targetName;
      let targetItemId: number | null = null;
      if (item.action_url) {
        try {
          const u = new URL(item.action_url.startsWith('http') ? item.action_url : `http://localhost/${item.action_url.replace(/^\//, '')}`);
          if (!targetName) targetName = u.searchParams.get('target_name') || '';
          const rawId = u.searchParams.get('edit') || u.searchParams.get('item') || u.searchParams.get('id') || u.searchParams.get('item_id');
          if (rawId) {
            const parsedId = parseInt(rawId, 10);
            if (!isNaN(parsedId) && parsedId > 0) targetItemId = parsedId;
          }
        } catch {}
      }
      if (!targetItemId && (item.item_id || item.itemId || item.product_id || item.fauna_id)) {
        const fallbackId = Number(item.item_id || item.itemId || item.product_id || item.fauna_id);
        if (!isNaN(fallbackId) && fallbackId > 0) targetItemId = fallbackId;
      }

      let matchedProd = products.find(p =>
        (targetItemId !== null && Number(p.id) === targetItemId) ||
        (targetName && (p.name || '').toLowerCase().trim() === targetName.toLowerCase().trim())
      );

      if (!matchedProd && targetItemId !== null) {
        const resById = await fetch(`/api/products/${targetItemId}?slug=${encodeURIComponent(storeSlug)}`, {
          headers: getHeaders()
        });
        if (resById.ok) {
          const jsonById = await resById.json();
          if (jsonById?.success && jsonById?.data?.id) {
            matchedProd = jsonById.data;
          }
        }
      }

      if (!matchedProd && targetName) {
        const res = await fetch(`/api/products?search=${encodeURIComponent(targetName)}&status=all&limit=10&slug=${encodeURIComponent(storeSlug)}`, {
          headers: getHeaders()
        });
        if (res.ok) {
          const json = await res.json();
          const items = Array.isArray(json.data) ? json.data : [];
          matchedProd = items.find((p: any) =>
            (targetItemId !== null && Number(p.id) === targetItemId) ||
            (p.name || '').toLowerCase().trim() === targetName.toLowerCase().trim()
          );
        }
      }

      setActiveTab('items');
      if (matchedProd) {
        handleSelectProduct(matchedProd);
        showToast(`Membuka formulir perbaikan item "${matchedProd.name}"`);
      } else {
        if (targetName) setProductSearch(targetName);
        showToast('Beralih ke inventaris produk. Silakan pilih item untuk diperbaiki.');
      }
    } catch {
      setActiveTab('items');
    }
  };

  const handleOpenAppealFromNotif = (item: any) => {
    handleMarkNotifRead(item.id);
    const modCase = parseModerationCase(item);
    setActiveTab('help');
    setSelectedTicketId('new');
    const draft = {
      subject: modCase.targetName ? `Banding Kepatuhan: ${modCase.targetName}` : 'Banding Kepatuhan Item Katalog',
      category: 'compliance',
      message: `Kepada Tim Kepatuhan Catavor,\n\nSaya mengajukan permohonan banding kepatuhan resmi atas evaluasi nomor laporan #${modCase.reportNumber || '-'}${modCase.targetName ? ` terkait item "${modCase.targetName}"` : ''}.\n\nAlasan & Klarifikasi:\n`,
      priority: 'high'
    };
    setTicketForm(draft);
    setHelpInitialDraft(draft);
    showToast('Beralih ke formulir pengajuan banding kepatuhan');
  };

  const handleNavigateTicketFromNotif = (item: any) => {
    handleMarkNotifRead(item.id);
    const ticketRef = extractTicketFromNotif(item);
    setActiveTab('help');
    if (ticketRef) {
      const matched = tickets.find(t => String(t.ticket_number || t.id) === ticketRef);
      const resolvedId = matched ? matched.id : ticketRef;
      setSelectedTicketId(matched ? matched.id : null);
      setHelpInitialTicketId(resolvedId);
    }
  };

  const handleNavigateSubTabFromNotif = (subTab: string, item: any) => {
    handleMarkNotifRead(item.id);
    if (subTab === 'audit_logs' || subTab === 'logs') {
      setActiveTab('profile');
      setProfileSubTab('audit_logs');
      return;
    }
    const validTabs: TabletMerchantTab[] = [
      'items', 'categories', 'analytics', 'subscription', 'settings',
      'profile', 'notifications', 'help', 'policies', 'share'
    ];
    let targetTab = subTab as TabletMerchantTab;
    if (subTab === 'products') targetTab = 'items';
    if (subTab === 'support') targetTab = 'help';
    if (validTabs.includes(targetTab)) {
      setActiveTab(targetTab);
      const st = item.link_settings_sub_tab || item.linkSettingsSubTab || item.link_mobile_settings_tab || item.linkMobileSettingsTab;
      if (st && targetTab === 'settings') {
        setSettingsTab(st);
      }
      if (storeSlug) {
        window.history.pushState({}, '', `/${storeSlug}/admin/${targetTab}`);
      }
    }
  };

  // =========================================================================
  // 5. SUBSCRIPTIONS & QUOTA STATE
  // =========================================================================
  const [quota, setQuota] = useState<StoreQuotaData | null>(null);
  const [subscriptionOrders, setSubscriptionOrders] = useState<any[]>(() => initialOrders || []);
  const [isSubModalOpen, setIsSubModalOpen] = useState<boolean>(false);
  const [cancellingPendingOrderId, setCancellingPendingOrderId] = useState<number | null>(null);

  const handleCancelPendingOrder = async (orderId: number) => {
    setCancellingPendingOrderId(orderId);
    try {
      const res = await fetch(`/api/subscription/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal membatalkan tagihan langganan.');
      }
      showToast(data.message || 'Tagihan berhasil dibatalkan. Anda kini dapat memilih paket lain.', 'success');
      setTabletSyncFeedback(null);
      if (selectedTabletOrder && selectedTabletOrder.id === orderId) {
        setSelectedTabletOrder(null);
      }
      fetchQuota(true);
      fetchSubscriptionOrders();
    } catch (err: any) {
      showToast(err.message || 'Gagal membatalkan tagihan.', 'error');
    } finally {
      setCancellingPendingOrderId(null);
    }
  };
  const [selectedTabletOrder, setSelectedTabletOrder] = useState<any | null>(null);
  const [copiedTabletRefToast, setCopiedTabletRefToast] = useState(false);
  const [previewTabletProofImg, setPreviewTabletProofImg] = useState<string | null>(() => initialProofUrl || null);
  const [isHydratingProof, setIsHydratingProof] = useState<boolean>(() => {
    if (initialProofUrl) return false;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('order') && params.get('proof') && !initialProofUrl);
    }
    return false;
  });

  // Clean standalone ?order= param on reload/mount if not viewing proof,
  // and eagerly preload image if viewing proof
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const orderParam = params.get('order');
      const proofParam = params.get('proof');
      if (orderParam && !proofParam) {
        params.delete('order');
        const q = params.toString();
        window.history.replaceState(
          { ...window.history.state, subView: 'subscription' },
          '',
          `${window.location.pathname}${q ? '?' + q : ''}`
        );
      } else if (orderParam && proofParam) {
        (async () => {
          try {
            const effectiveToken = token || (hasClientSessionMarker() ? COOKIE_SESSION_MARKER : null);
            const res = await fetch('/api/subscription/orders', {
              headers: {
                'Accept': 'application/json',
              }
            });
            const data = await res.json();
            if (res.ok && data.success) {
              const list = data.data || data.orders || [];
              setSubscriptionOrders(list);
              const matched = list.find((o: any) =>
                String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
                String(o.id) === orderParam
              );
              if (matched) {
                const rawUrl = resolveProofImageUrl(matched, effectiveToken);
                if (rawUrl) {
                  const img = new window.Image();
                  img.src = rawUrl;
                  img.onload = () => {
                    setPreviewTabletProofImg(rawUrl);
                    setIsHydratingProof(false);
                  };
                  img.onerror = () => {
                    setPreviewTabletProofImg(rawUrl);
                    setIsHydratingProof(false);
                  };
                  return;
                }
              }
            }
          } catch (err) {
            console.error('Tablet proof preload failed:', err);
          } finally {
            setIsHydratingProof(false);
          }
        })();
      }
    }
  }, [token]);

  const handleOpenTabletOrder = useCallback((ord: any) => {
    setSelectedTabletOrder(ord);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'subscription');
      url.searchParams.set('view', 'orders');
      url.searchParams.delete('order');
      url.searchParams.delete('proof');
      window.history.pushState({ subView: 'order_detail', orderId: ord.order_number || ord.id }, '', url.toString());
    }
  }, []);

  const handleCloseTabletOrder = useCallback(() => {
    setSelectedTabletOrder(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('order');
      url.searchParams.delete('proof');
      if (window.history.state?.subView === 'order_detail' && window.history.length > 1) {
        window.history.back();
        return;
      }
      window.history.pushState({}, '', url.toString());
    }
  }, []);

  const handleOpenTabletProof = useCallback((rawUrl?: string, order?: any) => {
    const targetOrd = order || selectedTabletOrder;
    const finalUrl = resolveProofImageUrl(targetOrd, token) || rawUrl || '';
    if (!finalUrl) return;

    setPreviewTabletProofImg(finalUrl);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'subscription');
      url.searchParams.set('view', 'orders');
      if (targetOrd) {
        url.searchParams.set('order', String(targetOrd.order_number || targetOrd.id));
      }
      url.searchParams.set('proof', '1');
      window.history.pushState({ subView: 'order_proof', orderId: targetOrd?.order_number || targetOrd?.id }, '', url.toString());
    }
  }, [selectedTabletOrder, token]);

  const handleCloseTabletProof = useCallback(() => {
    setPreviewTabletProofImg(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (window.history.state?.subView === 'order_proof' && window.history.length > 1) {
        window.history.back();
        return;
      }
      url.searchParams.delete('proof');
      url.searchParams.delete('order');
      window.history.pushState({}, '', url.toString());
    }
  }, []);

  useEffect(() => {
    if (previewTabletProofImg) {
      return setupModalBackInterceptor(() => handleCloseTabletProof());
    }
  }, [previewTabletProofImg, handleCloseTabletProof]);

  useEffect(() => {
    if (selectedTabletOrder && !previewTabletProofImg) {
      return setupModalBackInterceptor(() => handleCloseTabletOrder());
    }
  }, [selectedTabletOrder, previewTabletProofImg, handleCloseTabletOrder]);

  const applyTabletQuotaSnapshot = useCallback((quotaData: any) => {
    if (!quotaData) return;
    const { updatedPlanCode, syncedSlug } = syncQuotaToLocalStorageCaches(
      typeof localStorage !== 'undefined' ? localStorage : null,
      quotaData,
      storeSlug
    );
    setUserStores(prev => {
      const { nextStores, changed } = mergeQuotaIntoStoreList(prev, quotaData, syncedSlug);
      return changed ? nextStores : prev;
    });
    if (doesQuotaEventMatchActiveSlug(quotaData, storeSlug)) {
      setQuota(quotaData);
      if (updatedPlanCode) {
        setStoreSettings(prev => (prev.plan === updatedPlanCode ? prev : { ...prev, plan: updatedPlanCode }));
      }
    }
  }, [storeSlug]);

  tabletApplyQuotaSnapshotRef.current = applyTabletQuotaSnapshot;

  const tabletQuotaInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletQuotaLastFetchRef = useRef<{ key: string; ts: number } | null>(null);
  const isStaffAdminUser = isPlatformAdmin(currentUser);

  const fetchQuota = useCallback(async (forceRefresh: boolean = false) => {
    if (!token || isStaffAdminUser) return;
    const reqKey = storeSlug.toLowerCase();
    if (!forceRefresh) {
      const inFlight = tabletQuotaInFlightRef.current;
      if (inFlight && inFlight.key === reqKey) {
        return inFlight.promise;
      }
      const last = tabletQuotaLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 3000) {
        return;
      }
    }
    const runQuotaFetch = (async () => {
      try {
        const res = await fetch('/api/subscription/my-quota', {
          cache: 'no-store',
          headers: {
            'X-Store-Slug': storeSlug,
            'Cache-Control': 'no-cache',
          }
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            applyTabletQuotaSnapshot(json.data);
          }
          tabletQuotaLastFetchRef.current = { key: reqKey, ts: Date.now() };
        }
      } catch {} finally {
        if (tabletQuotaInFlightRef.current?.key === reqKey) {
          tabletQuotaInFlightRef.current = null;
        }
      }
    })();
    tabletQuotaInFlightRef.current = { key: reqKey, promise: runQuotaFetch };
    return runQuotaFetch;
  }, [token, storeSlug, isStaffAdminUser, applyTabletQuotaSnapshot]);

  const fetchSubscriptionOrders = useCallback(async () => {
    if (!token || isPlatformAdmin(currentUser)) return;
    try {
      const res = await fetch('/api/subscription/orders', {
        headers: {
          'X-Store-Slug': storeSlug
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const list = json.data;
          setSubscriptionOrders(list);
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const orderParam = params.get('order');
            const proofParam = params.get('proof');
            if (orderParam && list.length > 0) {
              const matched = list.find((o: any) =>
                String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
                String(o.id) === orderParam
              );
              if (matched) {
                if (proofParam) {
                  setPreviewTabletProofImg(resolveProofImageUrl(matched, token));
                }
              }
            }
          }
        }
      }
    } catch {}
  }, [token, storeSlug, currentUser]);

  tabletFetchQuotaRef.current = fetchQuota;
  tabletFetchSubscriptionOrdersRef.current = fetchSubscriptionOrders;

  const [syncingOrderId, setSyncingOrderId] = useState<number | string | null>(null);
  const [tabletSyncFeedback, setTabletSyncFeedback] = useState<GatewaySyncFeedback | null>(null);

  const handleSyncOrder = async (orderId: number | string) => {
    setSyncingOrderId(orderId);
    setTabletSyncFeedback(null);
    try {
      const res = await fetch(`/api/subscription/orders/${encodeURIComponent(String(orderId))}/sync`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });
      const data = await res.json().catch(() => ({}));
      const updatedOrd = data.order || data.data;
      if (updatedOrd && selectedTabletOrder && String(selectedTabletOrder.id) === String(orderId)) {
        setSelectedTabletOrder((prev: any) => (prev ? { ...prev, ...updatedOrd } : prev));
      }
      if (res.ok && data.success) {
        const msg = data.message || 'Status pesanan berhasil disinkronkan';
        const syncedSt = String(updatedOrd?.payment_status || data.remote_status || '').toLowerCase();
        const isPaid = syncedSt === 'paid';
        const isSessionRecovered = data.sync_action === 'session_created';
        const isFailed = syncedSt === 'failed';
        const isExpired = syncedSt === 'expired';
        const isCancelled = syncedSt === 'cancelled' || syncedSt === 'canceled';
        setTabletSyncFeedback({
          orderId,
          tone: isPaid || isSessionRecovered ? 'success' : isFailed ? 'error' : (isExpired || isCancelled) ? 'warning' : 'info',
          title: isPaid
            ? (data.plan_name ? `Pembayaran Selesai — Paket ${data.plan_name} Aktif` : 'Pembayaran Terverifikasi Lunas')
            : isSessionRecovered
              ? 'Sesi Pembayaran Aulaa Diterbitkan'
              : isExpired
                ? 'Tagihan Telah Kedaluwarsa'
                : isFailed
                  ? 'Pembayaran Gagal di Gateway'
                  : isCancelled
                    ? 'Tagihan Dibatalkan'
                    : 'Hasil Sinkronisasi Gateway Aulaa',
          message: msg,
          paymentUrl: (!isPaid && !isFailed && !isExpired && !isCancelled) ? (data.payment_url || updatedOrd?.gateway_payment_link || undefined) : undefined
        });
        showToast(msg, isPaid || isSessionRecovered ? 'success' : isFailed ? 'error' : 'info');
        if (data.quota) {
          applyTabletQuotaSnapshot(data.quota);
        }
        fetchQuota(true);
        fetchUserStores(true);
        fetchSubscriptionOrders();
        if (isPaid || isExpired || isFailed || isCancelled) fetchNotifications();
      } else {
        const errMsg = data.message || 'Gagal menyinkronkan status pesanan';
        setTabletSyncFeedback({
          orderId,
          tone: data.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'warning' : 'error',
          title: data.code === 'GATEWAY_SESSION_UNINITIALIZED'
            ? 'Sesi Pembayaran Gateway Belum Terbentuk'
            : 'Sinkronisasi Gateway Gagal',
          message: errMsg
        });
        showToast(errMsg, 'error');
      }
    } catch {
      const errMsg = 'Gagal menghubungi server sinkronisasi';
      setTabletSyncFeedback({
        orderId,
        tone: 'error',
        title: 'Koneksi Sinkronisasi Terputus',
        message: errMsg
      });
      showToast(errMsg, 'error');
    } finally {
      setSyncingOrderId(null);
    }
  };

  tabletFetchNotificationsRef.current = () => { fetchNotifications(); };

  // SSE Real-Time Quota Listener for Tablet
  useEffect(() => {
    if (!token) return;

    const recentNotifIds = new Set<string>();
    let unsubscribeStream: () => void = () => {};
    unsubscribeStream = subscribeSharedNotificationStream({
      slug: storeSlug,
      onUnauthorized: (msg) => {
        onUnauthorized?.(msg || 'Sesi Anda telah dicabut atau berakhir.');
      },
      onMessage: (_raw, payload) => {
        try {
            if (payload && payload.event === 'session_revoked') {
              unsubscribeStream();
              onUnauthorized?.('Sesi Anda telah dicabut dari perangkat lain.');
              return;
            }
            const currentSlug = (storeSlug || '').toLowerCase();
            if (payload && (payload.event === 'ticket_reply_from_staff' || payload.event === 'ticket_reply_from_user')) {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              const incomingTicketId = payload.ticket?.ticket_id || payload.ticket?.id;
              const isViewingThisTicket = tabletActiveTicketIdRef.current && String(tabletActiveTicketIdRef.current) === String(incomingTicketId);
              if (!isViewingThisTicket) {
                showToast('1 pesan masuk pada tiket bantuan', 'success');
              }
              if (tabletTicketDebounceRef.current) {
                clearTimeout(tabletTicketDebounceRef.current);
              }
              window.dispatchEvent(new CustomEvent('catavor:tablet-ticket-event', { detail: payload }));
              tabletTicketDebounceRef.current = setTimeout(() => {
                if (typeof tabletActiveTicketIdRef.current === 'number' && tabletFetchTicketDetailsRef.current) {
                  tabletFetchTicketDetailsRef.current(tabletActiveTicketIdRef.current);
                }
                if (tabletFetchTicketsRef.current) tabletFetchTicketsRef.current();
                if (tabletFetchTicketsPingRef.current) tabletFetchTicketsPingRef.current(true);
              }, 350);
            } else if (payload && payload.event === 'ticket_status_updated') {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              showToast('Status tiket bantuan telah diperbarui', 'success');
              window.dispatchEvent(new CustomEvent('catavor:tablet-ticket-event', { detail: payload }));
              if (tabletTicketDebounceRef.current) {
                clearTimeout(tabletTicketDebounceRef.current);
              }
              tabletTicketDebounceRef.current = setTimeout(() => {
                if (typeof tabletActiveTicketIdRef.current === 'number' && tabletFetchTicketDetailsRef.current) {
                  tabletFetchTicketDetailsRef.current(tabletActiveTicketIdRef.current);
                }
                if (tabletFetchTicketsRef.current) tabletFetchTicketsRef.current();
                if (tabletFetchTicketsPingRef.current) tabletFetchTicketsPingRef.current(true);
              }, 350);
            } else if (payload && (
              payload.event === 'store_status_updated' ||
              (payload.store && (payload.store.is_banned || payload.store.is_suspended !== undefined || payload.store.dormancy_status))
            )) {
              const eventSlug = (payload.store?.slug || payload.slug || '').toLowerCase();
              if (!eventSlug || !currentSlug || eventSlug === currentSlug) {
                const isBannedEvent = payload.store
                  ? (payload.store.is_banned === true || payload.store.dormancy_status === 'banned')
                  : (payload.is_banned === true || payload.dormancy_status === 'banned');
                const isSuspendedEvent = payload.store
                  ? (payload.store.is_suspended === true || payload.store.dormancy_status === 'suspended')
                  : Boolean(payload.notification && (
                      payload.notification.category === 'PENANGGUHAN' ||
                      payload.notification.category === 'SUSPEND' ||
                      payload.notification.title?.includes('Ditangguhkan') ||
                      payload.notification.title?.includes('Dibekukan')
                    ));
                if (isBannedEvent) {
                  const bannedMsg = payload.store?.message || `Profil katalog '${eventSlug || currentSlug}' telah dinonaktifkan permanen oleh Tim Kepatuhan platform.`;
                  showToast(bannedMsg, 'error');
                  if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
                  setShowStoreChooserModal(true);
                } else if (isSuspendedEvent) {
                  const reason = payload.store?.suspension_reason || 'moderation_violation';
                  const suspendedMsg = payload.store?.message || payload.notification?.message || 'Akun toko Anda telah ditangguhkan sementara oleh Tim Kepatuhan platform.';
                  showToast(suspendedMsg, 'error');
                  setStoreSettings(prev => ({
                    ...prev,
                    is_suspended: true,
                    dormancy_status: 'suspended',
                    suspension_reason: reason,
                    is_paused: true,
                    dormancy_suspended_at: payload.store?.dormancy_suspended_at || new Date().toISOString()
                  }));
                  if (tabletFetchStoreProfileRef.current) tabletFetchStoreProfileRef.current();
                  if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
                  if (tabletFetchTicketsRef.current) tabletFetchTicketsRef.current();
                } else {
                  showToast('Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.', 'success');
                  setStoreSettings(prev => ({
                    ...prev,
                    is_suspended: false,
                    dormancy_status: 'active',
                    suspension_reason: '',
                    is_paused: false,
                    dormancy_suspended_at: null
                  }));
                  if (tabletFetchStoreProfileRef.current) tabletFetchStoreProfileRef.current();
                  if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
                }
              }
            } else if (payload && payload.event === 'notification_deleted' && payload.notification_id) {
              const delId = String(payload.notification_id);
              setNotifications(prev => {
                const existed = prev.find(n => String(n.id) === delId);
                if (existed) {
                  if (!existed.read) setNotifUnreadCount(c => Math.max(0, c - 1));
                  else setNotifReadCount(c => Math.max(0, c - 1));
                  setNotifTotal(c => Math.max(0, c - 1));
                }
                return prev.filter(n => String(n.id) !== delId);
              });
              setSelectedNotif((prev: any) => (prev && String(prev.id) === delId ? null : prev));
            } else if (payload && payload.notification) {
              const newNotif = payload.notification;
              const notifIdStr = String(newNotif.id || '');
              if (notifIdStr && recentNotifIds.has(notifIdStr)) {
                return;
              }
              if (notifIdStr) {
                recentNotifIds.add(notifIdStr);
                setTimeout(() => recentNotifIds.delete(notifIdStr), 15000);
              }
              const isTicketNotif = newNotif.type === 'ticket' || (newNotif.link_sub_tab || newNotif.linkSubTab) === 'help' || (newNotif.title && (newNotif.title.includes('CS Catavor') || newNotif.title.includes('Balasan Baru')));
              if (!isTicketNotif && newNotif.title) {
                showToast(`Notifikasi Baru: ${newNotif.title}`);
              }
              setNotifications(prev => {
                const isAlreadyPresent = prev.some(n => String(n.id) === notifIdStr);
                const filtered = prev.filter(n => String(n.id) !== notifIdStr);
                if (!isAlreadyPresent) {
                  setNotifUnreadCount(c => c + 1);
                  setNotifTotal(c => c + 1);
                }
                return [newNotif, ...filtered];
              });
            } else if (payload && payload.event === 'quota_updated') {
              if (payload.quota) {
                if (tabletApplyQuotaSnapshotRef.current) {
                  tabletApplyQuotaSnapshotRef.current(payload.quota);
                } else {
                  setQuota(payload.quota);
                }
              }
              if (tabletFetchUserStoresRef.current) tabletFetchUserStoresRef.current(true);
              if (tabletFetchQuotaRef.current) tabletFetchQuotaRef.current(true);
              if (tabletFetchSubscriptionOrdersRef.current) tabletFetchSubscriptionOrdersRef.current();
            }
        } catch {}
      },
    });

    return () => {
      unsubscribeStream();
    };
  }, [token, storeSlug]);

  // =========================================================================
  // 6. SUPPORT TICKETS & REAL-TIME REPLIES
  // =========================================================================
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<number | 'new' | null>(null);
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'technical', message: '', priority: 'medium' });
  const [replyMessage, setReplyMessage] = useState<string>('');
  const [ticketDetails, setTicketDetails] = useState<any | null>(null);
  const [loadingTicketDetail, setLoadingTicketDetail] = useState<boolean>(false);

  const fetchTickets = useCallback(async () => {
    try {
      const res = await fetch('/api/support/tickets', {
        headers: {
          'X-Store-Slug': storeSlug
        }
      });
      if (res.ok) {
        const json = await res.json();
        const list = json.data || json.tickets || [];
        setTickets(list);
        if (list.length > 0 && !isNarrowScreen) {
          setSelectedTicketId(prev => (prev === null ? list[0].id : prev));
        }
      }
    } catch {
      // safe fallback
    }
  }, [token, storeSlug, isNarrowScreen]);

  const fetchTicketDetails = useCallback(async (ticketId: number) => {
    if (!token || !ticketId) return;
    setLoadingTicketDetail(true);
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        headers: {
          'X-Store-Slug': storeSlug
        }
      });
      if (res.ok) {
        const json = await res.json();
        setTicketDetails(json.data || json.ticket || null);
        // Automatically clear unread status for this ticket in local list & support ping count
        setTickets(prev => prev.map(t => t.id === ticketId ? { ...t, unread_count: 0, has_unread: false } : t));
        setSupportUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch {}
    finally {
      setLoadingTicketDetail(false);
    }
  }, [token, storeSlug]);

  const [supportUnreadCount, setSupportUnreadCount] = useState<number>(0);

  const tabletTicketsPingInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const tabletTicketsPingLastRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchTicketsPing = useCallback(async (forceRefresh: boolean = false) => {
    if (!token) return;
    const reqKey = (storeSlug || '').toLowerCase();
    if (!forceRefresh) {
      const inFlightPing = tabletTicketsPingInFlightRef.current;
      if (inFlightPing && inFlightPing.key === reqKey) {
        return inFlightPing.promise;
      }
      const last = tabletTicketsPingLastRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    const runPing = (async () => {
      try {
        const queryParams = new URLSearchParams();
        if (storeSlug) {
          queryParams.set('store_slug', storeSlug);
        }
        const res = await fetch(`/api/support/tickets-ping?${queryParams.toString()}`, {
          headers: {
            ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {}),
            'Accept': 'application/json'
          }
        });
        if (res.ok) {
          const d = await res.json();
          if (d.success && typeof d.unread_count === 'number') {
            setSupportUnreadCount(d.unread_count);
          }
          tabletTicketsPingLastRef.current = { key: reqKey, ts: Date.now() };
        }
      } catch {} finally {
        if (tabletTicketsPingInFlightRef.current?.key === reqKey) {
          tabletTicketsPingInFlightRef.current = null;
        }
      }
    })();
    tabletTicketsPingInFlightRef.current = { key: reqKey, promise: runPing };
    return runPing;
  }, [token, storeSlug]);

  tabletFetchTicketsRef.current = fetchTickets;
  tabletFetchTicketDetailsRef.current = fetchTicketDetails;
  tabletFetchTicketsPingRef.current = fetchTicketsPing;
  tabletFetchStoreProfileRef.current = fetchStoreProfile;
  tabletFetchUserStoresRef.current = fetchUserStores;
  tabletActiveTicketIdRef.current = selectedTicketId;

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketForm.subject.trim() || !ticketForm.message.trim()) {
      showToast('Subjek dan pesan tiket wajib diisi', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...ticketForm,
          store_slug: storeSlug
        })
      });
      if (res.ok) {
        showToast('Tiket bantuan berhasil diajukan!');
        setTicketForm({ subject: '', category: 'technical', message: '', priority: 'medium' });
        await fetchTickets();
      } else {
        showToast('Gagal mengajukan tiket bantuan', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTicketReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || selectedTicketId === 'new' || !replyMessage.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/support/tickets/${selectedTicketId}/reply`, {
        method: 'POST',
        headers: {
          'X-Store-Slug': storeSlug,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: replyMessage.trim() })
      });
      if (res.ok) {
        showToast('Balasan tiket berhasil dikirim');
        setReplyMessage('');
        fetchTicketDetails(Number(selectedTicketId));
        fetchTickets();
      } else {
        showToast('Gagal mengirim balasan tiket', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan', 'error');
    } finally {
      setSaving(false);
    }
  };

  // =========================================================================
  // 7. USER PROFILE & PASSWORD (Dual-Mode: SSO Backup vs Standard Change)
  // =========================================================================
  const [hasCustomPassword, setHasCustomPassword] = useState<boolean>(() => {
    if (currentUser?.has_custom_password !== undefined) {
      return Boolean(currentUser.has_custom_password);
    }
    try {
      const saved = localStorage.getItem('catavor_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.has_custom_password !== undefined) {
          return Boolean(parsed.has_custom_password);
        }
      }
    } catch {
      // ignore JSON parse error
    }
    return true;
  });

  useEffect(() => {
    if (currentUser?.has_custom_password !== undefined) {
      setHasCustomPassword(Boolean(currentUser.has_custom_password));
    }
  }, [currentUser?.has_custom_password]);

  const [passwordForm, setPasswordForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [showOldPassword, setShowOldPassword] = useState<boolean>(false);
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
  const [showBackupPasswordSection, setShowBackupPasswordSection] = useState<boolean>(false);
  const [backupPasswordSuccess, setBackupPasswordSuccess] = useState<string | null>(null);
  const [backupPasswordError, setBackupPasswordError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<FieldErrors<'name'>>({});
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<FieldErrors<'old_password' | 'otp' | 'new_password' | 'confirm_password'>>({});

  // OTP Password Recovery States
  const [profilePasswordMode, setProfilePasswordMode] = useState<'standard' | 'otp'>('standard');
  const [profileOtpCode, setProfileOtpCode] = useState<string>('');
  const [profileOtpLoading, setProfileOtpLoading] = useState<boolean>(false);
  const [profileOtpSent, setProfileOtpSent] = useState<boolean>(false);
  const [profileOtpCooldown, setProfileOtpCooldown] = useState<number>(0);
  const [profileOtpSuccess, setProfileOtpSuccess] = useState<string | null>(null);
  const [profileOtpError, setProfileOtpError] = useState<string | null>(null);

  // Cooldown countdown effect
  useEffect(() => {
    if (profileOtpCooldown <= 0) return;
    const timer = setInterval(() => {
      setProfileOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [profileOtpCooldown]);

  const handleSendProfileBackupOTP = async () => {
    setProfileOtpLoading(true);
    setProfileOtpError(null);
    setProfileOtpSuccess(null);
    try {
      const res = await fetch('/api/profile/request-password-otp', {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setProfileOtpSent(true);
        setProfileOtpCooldown(60);
        const msg = data.message || 'Kode verifikasi telah dikirim ke WhatsApp / Email akun Anda.';
        setProfileOtpSuccess(msg);
        showToast(msg, 'success');
      } else {
        const errMsg = data.message || 'Gagal mengirim kode verifikasi.';
        setProfileOtpError(errMsg);
        showToast(errMsg, 'error');
      }
    } catch {
      const netMsg = 'Gagal menghubungi server. Periksa koneksi internet Anda.';
      setProfileOtpError(netMsg);
      showToast(netMsg, 'error');
    } finally {
      setProfileOtpLoading(false);
    }
  };

  const handleChangePassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const newPass = passwordForm.new_password.trim();
    const confirmPass = passwordForm.confirm_password.trim();
    const oldPass = passwordForm.old_password.trim();
    const nextPassErrs: FieldErrors<'old_password' | 'otp' | 'new_password' | 'confirm_password'> = {};

    if (hasCustomPassword) {
      if (profilePasswordMode === 'standard' && !oldPass) {
        nextPassErrs.old_password = 'Kata sandi saat ini wajib diisi.';
      }
      if (profilePasswordMode === 'otp' && (!profileOtpCode || profileOtpCode.trim().length !== 6)) {
        nextPassErrs.otp = 'Kode verifikasi OTP harus berjumlah 6 digit angka.';
        setProfileOtpError(nextPassErrs.otp);
      }
    }

    if ([...newPass].length < 10) {
      nextPassErrs.new_password = 'Kata sandi baru minimal 10 karakter.';
    } else if (new TextEncoder().encode(newPass).length > 72) {
      nextPassErrs.new_password = 'Kata sandi baru maksimal 72 karakter/byte.';
    } else if ([...newPass].length < 15) {
      const hasLetter = /[a-zA-Z]/.test(newPass);
      const hasNumberOrSymbol = /[0-9]/.test(newPass) || /[^a-zA-Z0-9\s]/.test(newPass);
      if (!hasLetter || !hasNumberOrSymbol) {
        nextPassErrs.new_password = 'Kata sandi 10-14 karakter harus mengombinasikan huruf dengan angka atau simbol.';
      }
    } else if (hasCustomPassword && profilePasswordMode === 'standard' && oldPass && newPass === oldPass) {
      nextPassErrs.new_password = 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.';
    }

    if (!confirmPass) {
      nextPassErrs.confirm_password = 'Konfirmasi kata sandi wajib diisi.';
    } else if (newPass && newPass !== confirmPass) {
      nextPassErrs.confirm_password = 'Konfirmasi kata sandi tidak cocok.';
    }

    const order: Array<'old_password' | 'otp' | 'new_password' | 'confirm_password'> = ['old_password', 'otp', 'new_password', 'confirm_password'];
    const firstErrKey = order.find((k) => Boolean(nextPassErrs[k]));
    if (firstErrKey) {
      const firstMsg = nextPassErrs[firstErrKey]!;
      setPasswordFieldErrors(nextPassErrs);
      setBackupPasswordError(firstMsg);
      focusFieldByKey(`pwd_${firstErrKey}`, document);
      showToast(firstMsg, 'error');
      return;
    }
    setPasswordFieldErrors({});

    setSaving(true);
    setBackupPasswordError(null);
    setBackupPasswordSuccess(null);
    setProfileOtpError(null);
    setProfileOtpSuccess(null);
    try {
      const payload: any = {
        name: profileName || adminUser?.name || currentUser?.name || 'Admin Toko',
        password: newPass,
        confirm_password: confirmPass
      };
      if (hasCustomPassword) {
        if (profilePasswordMode === 'otp') {
          payload.otp = profileOtpCode.trim();
        } else {
          payload.current_password = oldPass;
        }
      }
      const applyTabletPasswordSuccess = (data: any) => {
        if (!data.mfa_required && !data.mfa_setup_required) {
          markClientSessionActive();
          onTokenUpdate?.(COOKIE_SESSION_MARKER);
        }
        try {
          const saved = localStorage.getItem('catavor_user');
          const userObj = saved ? JSON.parse(saved) : {};
          const merged = { ...userObj, ...(data.user || {}), has_custom_password: true, is_password_changed: true };
          localStorage.setItem('catavor_user', JSON.stringify(merged));
          setAdminUser(merged);
        } catch {
          // ignore
        }
        setHasCustomPassword(true);
        setPasswordForm({ old_password: '', new_password: '', confirm_password: '' });
        setShowOldPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setProfileOtpCode('');
        setProfileOtpSent(false);
        setProfilePasswordMode('standard');
        const successMsg = profilePasswordMode === 'otp'
          ? 'Kata sandi akun berhasil diperbarui via verifikasi OTP email!'
          : (hasCustomPassword ? 'Kata sandi akun berhasil diperbarui!' : 'Kata sandi akun cadangan berhasil disimpan!');
        setBackupPasswordSuccess(successMsg);
        showToast(successMsg, 'success');
      };

      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        applyTabletPasswordSuccess(data);
      } else if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setMfaStepUpAction({
          email: adminUser?.email || currentUser?.email || 'akun Anda',
          execute: async (mfaCode, factorType) => {
            const stepRes = await fetch('/api/profile', {
              method: 'POST',
              headers: getHeaders(),
              body: JSON.stringify({ ...payload, mfa_code: mfaCode, factor_type: factorType })
            });
            const stepData = await stepRes.json();
            if (!stepRes.ok || !stepData.success) {
              throw new Error(stepData.message || 'Verifikasi faktor kedua gagal.');
            }
            setMfaStepUpAction(null);
            applyTabletPasswordSuccess(stepData);
          }
        });
      } else {
        const errMsg = data.message || 'Gagal menyimpan kata sandi';
        setBackupPasswordError(errMsg);
        if (profilePasswordMode === 'otp') {
          setProfileOtpError(errMsg);
        }
        showToast(errMsg, 'error');
      }
    } catch {
      const netErr = 'Terjadi kesalahan sistem saat menghubungi server';
      setBackupPasswordError(netErr);
      if (profilePasswordMode === 'otp') {
        setProfileOtpError(netErr);
      }
      showToast(netErr, 'error');
    } finally {
      setSaving(false);
    }
  };

  // User profile state and name updater
  const [mfaStepUpAction, setMfaStepUpAction] = useState<{
    email: string;
    execute: (code: string, factorType: MFAChallengeFactor) => Promise<void>;
  } | null>(null);
  const [adminUser, setAdminUser] = useState<any>(currentUser);
  useEffect(() => {
    if (currentUser) setAdminUser(currentUser);
  }, [currentUser]);

  const [profileName, setProfileName] = useState<string>(() => currentUser?.name || '');
  useEffect(() => {
    if (currentUser?.name) setProfileName(currentUser.name);
  }, [currentUser?.name]);

  const [updatingProfileName, setUpdatingProfileName] = useState<boolean>(false);

  const handleUpdateProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = profileName.trim();
    const validation = validateProfileNameField(trimmed);
    if (!validation.valid) {
      setProfileFieldErrors(validation.errors);
      setProfileError(validation.errors.name || null);
      focusFieldByKey('profile_name', document);
      return;
    }
    setProfileFieldErrors({});

    setUpdatingProfileName(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: trimmed
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const updated = { ...(adminUser || {}), name: trimmed, ...(data.user || {}) };
        setAdminUser(updated);
        try {
          localStorage.setItem('catavor_user', JSON.stringify(updated));
        } catch {}
        setProfileSuccess('Nama profil pengelola berhasil diperbarui!');
        showToast('Nama profil pengelola berhasil diperbarui!', 'success');
        setTimeout(() => setProfileSuccess(null), 3000);
      } else {
        const errMsg = data.message || 'Gagal memperbarui nama profil';
        setProfileError(errMsg);
        showToast(errMsg, 'error');
      }
    } catch {
      const netErr = 'Terjadi kesalahan jaringan saat memperbarui profil';
      setProfileError(netErr);
      showToast(netErr, 'error');
    } finally {
      setUpdatingProfileName(false);
    }
  };

  // User stores list for Danger Zone multi-store coordination (uses state declared at top)
  const handleStoreDeleted = (_deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => {
    if (sessionRotated) {
      try {
        markClientSessionActive();
      } catch {}
      onTokenUpdate?.(COOKIE_SESSION_MARKER);
    }
    setUserStores(remainingStores);
    try {
      localStorage.setItem('catavor_stores', JSON.stringify(remainingStores));
    } catch {}
    if (remainingStores && remainingStores.length > 0) {
      const nextSlug = remainingStores[0].slug;
      try {
        localStorage.setItem('catavor_active_slug', nextSlug);
        sessionStorage.setItem('catavor_active_slug_selected', nextSlug);
      } catch {}
      broadcastAuthEvent({ type: 'STORE_CHANGED', userId: currentUser?.id || '0', slug: nextSlug });
      window.location.href = `/${nextSlug}/admin`;
    } else {
      handleAccountDeleted();
    }
  };

  const handleAccountDeleted = () => {
    clearClientAuthStorage(currentUser?.id);
    onLogout();
  };

  const currentStoreObj = useMemo(() => {
    const matched = userStores.find(s => s.slug?.toLowerCase() === storeSlug.toLowerCase());
    if (matched) return matched;
    return {
      id: (storeSettings as any).id || (currentUser as any)?.store_id || 0,
      slug: storeSlug,
      store_title: storeSettings.name || storeSlug
    };
  }, [userStores, storeSlug, storeSettings, currentUser]);

  // 1. Initial Core Data Fetching (Run ONCE per store/token mount - Essential store profile, categories, products, notifications & tickets ping)
  const initialLoadedKeyRef = useRef<string>('');
  useEffect(() => {
    const key = `${storeSlug}_${token}`;
    if (!storeSlug || initialLoadedKeyRef.current === key) return;
    initialLoadedKeyRef.current = key;

    fetchStoreProfile();
    fetchCategories();
    fetchProducts(1, '', 'all', 'all', 'all', 'newest', 'all');
    fetchCatalogMetrics();
    fetchTicketsPing();
    fetchNotifications();
  }, [storeSlug, token, fetchStoreProfile, fetchCategories, fetchProducts, fetchCatalogMetrics, fetchTicketsPing, fetchNotifications]);

  // 2. Debounced Search & Filter Effect for Products (Only triggers fetchProducts, never refetches profile/other tabs)
  const [debouncedProductSearch, setDebouncedProductSearch] = useState<string>(productSearch);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedProductSearch(productSearch);
    }, 350);
    return () => clearTimeout(timer);
  }, [productSearch]);

  const fetchProductsRef = useRef(fetchProducts);
  useEffect(() => {
    fetchProductsRef.current = fetchProducts;
  }, [fetchProducts]);

  const isInitialFilterMountRef = useRef<boolean>(true);
  useEffect(() => {
    if (isInitialFilterMountRef.current) {
      isInitialFilterMountRef.current = false;
      return;
    }
    fetchProductsRef.current(
      1,
      debouncedProductSearch,
      productStatusFilter,
      productCategoryFilter,
      productTypeFilter,
      productSortFilter,
      productStockFilter,
      productPerPage
    );
  }, [
    debouncedProductSearch,
    productStatusFilter,
    productCategoryFilter,
    productTypeFilter,
    productSortFilter,
    productStockFilter,
    productPerPage
  ]);

  // Initial Quota Fetch for Live Quota Widget
  useEffect(() => {
    if (token && storeSlug) {
      fetchQuota();
    }
  }, [token, storeSlug, fetchQuota]);

  // 3. Lazy Tab Loading (Only fetch on-demand when switching to the relevant tab)
  const loadedTabsRef = useRef<Set<string>>(new Set(['items']));
  useEffect(() => {
    if (!loadedTabsRef.current.has(activeTab)) {
      loadedTabsRef.current.add(activeTab);
      if (activeTab === 'notifications') {
        fetchNotifications();
      } else if (activeTab === 'subscription') {
        fetchQuota();
        fetchSubscriptionOrders();
      }
    }
  }, [activeTab, fetchNotifications, fetchQuota, fetchSubscriptionOrders]);

  // 4. Ticket Details Fetching: dikelola penuh oleh TabletHelpdeskView saat activeTab === 'help'
  // (dihapus legacy polling/auto-select agar tidak memicu side-effect mark-read dan double fetch)

  // 5. Periodic Background Ping (Tickets Ping & Notifications Badge Sync every 60s with visibility guard)
  useEffect(() => {
    if (!token) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchTicketsPing();
      fetchNotifications();
    }, 60000);

    let lastFocusQuotaSync = Date.now();
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      const away = now - lastFocusQuotaSync;
      if (!shouldTriggerQuotaRefreshOnFocus(lastFocusQuotaSync, now, FOCUS_QUOTA_SYNC_COOLDOWN_MS)) return;
      lastFocusQuotaSync = now;
      fetchQuota();
      fetchUserStores();
      if (away > FOCUS_DEEP_AUTH_SYNC_COOLDOWN_MS) {
        void fetch('/api/auth/verify', { method: 'GET' }).catch(() => {});
        fetchTicketsPing();
        fetchNotifications();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [token, fetch, fetchTicketsPing, fetchNotifications, fetchQuota, fetchUserStores]);

  // Selected Ticket Reference
  const selectedTicket = useMemo(() => {
    if (selectedTicketId === 'new' || selectedTicketId === null) return null;
    return tickets.find(t => t.id === selectedTicketId) || null;
  }, [tickets, selectedTicketId]);

  // Real-time unread notifications count combining server unread_count and local items
  const totalNotifUnread = useMemo(() => {
    const localUnread = notifications.filter(n => !n.read).length;
    return Math.max(notifUnreadCount, localUnread);
  }, [notifUnreadCount, notifications]);

  // Real-time unread support count combining active tickets and ping
  const totalHelpUnread = useMemo(() => {
    const listCount = tickets.filter(t => Boolean(t.has_unread || (t.unread_count && t.unread_count > 0))).length;
    return Math.max(listCount, supportUnreadCount);
  }, [tickets, supportUnreadCount]);

  // =========================================================================
  // NAVIGATION MENU GROUPS (Desktop Parity Structure & Positioning)
  // =========================================================================
  interface TabletNavItem {
    key: string;
    label: string;
    icon: any;
    badge?: string;
    badgeColor?: string;
    badgeTextColor?: string;
    showDotInRail?: boolean;
  }

  const navGroups: { title: string; items: TabletNavItem[] }[] = [
    {
      title: 'Katalog & Inventaris',
      items: [
        { key: 'items', label: 'Daftar Item Katalog', icon: Package },
        { key: 'categories', label: 'Kategori Etalase', icon: FolderTree }
      ]
    },
    {
      title: 'Performa & Bisnis',
      items: [
        { key: 'analytics', label: 'Statistik & Trafik', icon: BarChart3 },
        ...(FEATURE_MERCHANT_SPONSORED_ADS_ENABLED ? [{ key: 'ads', label: 'Promosi & Iklan', icon: Megaphone }] : [])
      ]
    },
    {
      title: 'Pengaturan & Akun',
      items: [
        { key: 'settings', label: 'Pengaturan Katalog', icon: SlidersHorizontal },
        {
          key: 'subscription',
          label: 'Paket & Kuota',
          icon: Crown,
          badge: quota?.plan?.badge_label || (quota?.plan?.code === 'pro_business' ? 'PRO BISNIS' : quota?.plan?.code === 'pro_starter' ? 'STARTER' : quota?.plan ? 'GRATIS' : undefined),
          badgeColor: (quota?.plan?.code === 'free' || !quota?.plan) ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
          badgeTextColor: (quota?.plan?.code === 'free' || !quota?.plan) ? '#f59e0b' : 'var(--primary)',
          showDotInRail: false
        },
        { key: 'profile', label: 'Akun & Keamanan', icon: ShieldCheck }
      ]
    },
    {
      title: 'Bantuan & Layanan',
      items: [
        {
          key: 'help',
          label: 'Pusat Bantuan & Tiket',
          icon: HelpCircle,
          badge: totalHelpUnread > 0 ? `${totalHelpUnread} Baru` : undefined,
          badgeColor: 'rgba(239, 68, 68, 0.2)',
          badgeTextColor: '#ef4444',
          showDotInRail: totalHelpUnread > 0
        },
        {
          key: 'policies',
          label: 'Ketentuan & Kebijakan',
          icon: Scale
        },
        {
          key: 'notifications',
          label: 'Pusat Notifikasi',
          icon: Bell,
          badge: totalNotifUnread > 0 ? String(totalNotifUnread) : undefined,
          badgeColor: '#ef4444',
          badgeTextColor: '#ffffff',
          showDotInRail: totalNotifUnread > 0
        }
      ]
    }
  ];

  const isStoreSuspended = storeSettings.dormancy_status === 'suspended' || Boolean(storeSettings.is_suspended);

  useEffect(() => {
    setSuspendedViewMode('summary');
  }, [storeSlug]);

  if (isStoreSuspended) {
    return (
      <TabletSuspendedLockView
        token={token}
        storeSlug={storeSlug}
        storeSettings={storeSettings}
        currentUser={currentUser}
        userStores={userStores}
        suspendedViewMode={suspendedViewMode}
        setSuspendedViewMode={setSuspendedViewMode}
        showToast={showToast}
        toast={toast}
        onCloseToast={() => setToast(null)}
        openStoreChooserModal={openStoreChooserModal}
        showStoreChooserModal={showStoreChooserModal}
        handleCloseStoreChooserModal={handleCloseStoreChooserModal}
        handleSwitchStore={handleSwitchStore}
        switchingSlug={switchingSlug}
        onLogout={onLogout}
        onRefreshStatus={() => {
          fetchStoreProfile(true);
          fetchUserStores(true);
          showToast('Memperbarui status katalog...');
        }}
        onExtendActivity={handleExtendStoreActivity}
        extendingActivity={extendingActivity}
        onUpdateUnreadCount={(cnt) => setSupportUnreadCount(cnt)}
      />
    );
  }

  return (
    <div style={{
      display: 'flex',
      width: '100vw',
      height: '100vh',
      overflow: 'hidden',
      backgroundColor: 'var(--bg-deep)',
      color: 'var(--text-primary)'
    }}>
      {/* Proof Lightbox Hydration Overlay (Zero-Flicker Gate) */}
      {isHydratingProof && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 999999,
          backgroundColor: '#050811',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          color: '#f8fafc',
          fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
        }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '1rem',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.16) 0%, rgba(56, 189, 248, 0.16) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
          }}>
            <Receipt size={26} className="animate-pulse" style={{ color: '#10b981' }} />
          </div>
          <span style={{ fontSize: '0.88rem', fontWeight: 600, letterSpacing: '0.02em', color: '#94a3b8' }}>
            Mempersiapkan bukti transaksi...
          </span>
        </div>
      )}

      {/* Toast Alert */}
      <SwipeableToast toast={toast} onClose={() => setToast(null)} position="top" />

      {/* 1. ADAPTIVE TABLET ICON-RAIL (74px or 250px expanded) */}
      <aside style={{
        width: isNavExpanded ? '250px' : '74px',
        height: '100vh',
        backgroundColor: 'var(--bg-card)',
        borderRight: '1px solid var(--border-light)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        zIndex: 100,
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          {/* Header */}
          <div style={{
            height: '64px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isNavExpanded ? 'space-between' : 'center',
            padding: isNavExpanded ? '0 1rem' : 0,
            borderBottom: '1px solid var(--border-light)',
            flexShrink: 0
          }}>
            {isNavExpanded ? (
              <>
                <div 
                  onClick={openStoreChooserModal}
                  title="Buka Pusat Pengelolaan Katalog (Ganti Profil)"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', overflow: 'hidden', cursor: 'pointer' }}
                >
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.65rem',
                    backgroundColor: storeSettings.logo_url ? 'transparent' : 'rgba(30, 58, 138, 0.12)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--primary)',
                    flexShrink: 0,
                    overflow: 'hidden'
                  }}>
                    {storeSettings.logo_url ? (
                      <img
                        src={storeSettings.logo_url}
                        alt={storeSettings.name || 'Logo'}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const parent = e.currentTarget.parentElement;
                          if (parent) parent.style.backgroundColor = 'rgba(30, 58, 138, 0.12)';
                        }}
                      />
                    ) : (
                      <StoreIcon size={20} />
                    )}
                  </div>
                  <div style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{storeSettings.name || 'Admin Toko'}</span>
                      <Layers size={13} color="var(--primary)" style={{ flexShrink: 0 }} />
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 600 }}>
                      <span>Pusat Katalog</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsNavExpanded(false)}
                  title="Ciutkan Menu"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsNavExpanded(true)}
                title="Perluas Menu Navigasi"
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '0.65rem',
                  backgroundColor: storeSettings.logo_url ? 'transparent' : 'rgba(30, 58, 138, 0.12)',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  padding: 0
                }}
              >
                {storeSettings.logo_url ? (
                  <img
                    src={storeSettings.logo_url}
                    alt={storeSettings.name || 'Logo'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) parent.style.backgroundColor = 'rgba(30, 58, 138, 0.12)';
                    }}
                  />
                ) : (
                  <StoreIcon size={20} />
                )}
                <span style={{
                  position: 'absolute',
                  bottom: '-2px',
                  right: '-2px',
                  backgroundColor: 'var(--bg-card)',
                  borderRadius: '50%',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '14px',
                  height: '14px',
                  color: 'var(--text-muted)'
                }}>
                  <ChevronRight size={10} />
                </span>
              </button>
            )}
          </div>

          {/* Navigation Items (Scrollable in Rail) */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0.65rem 0.45rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {navGroups.map((group, gIdx) => (
              <div key={gIdx} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {isNavExpanded && (
                  <div style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: 'var(--text-muted, #94a3b8)',
                    padding: '0.35rem 0.5rem',
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    opacity: 0.85
                  }}>
                    {group.title}
                  </div>
                )}
                {group.items.map(item => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveTab(item.key as TabletMerchantTab)}
                      title={item.label}
                      style={{
                        width: '100%',
                        height: '44px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: isNavExpanded ? '0 0.75rem' : 0,
                        justifyContent: isNavExpanded ? 'flex-start' : 'center',
                        borderRadius: '0.6rem',
                        border: isActive ? '1px solid var(--primary)' : '1px solid transparent',
                        backgroundColor: isActive ? 'rgba(30, 58, 138, 0.12)' : 'transparent',
                        color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                        fontWeight: isActive ? 700 : 500,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        whiteSpace: 'nowrap',
                        position: 'relative'
                      }}
                    >
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon size={20} strokeWidth={isActive ? 2.2 : 1.75} style={{ flexShrink: 0 }} />
                        {!isNavExpanded && (item.showDotInRail ?? Boolean(item.badge)) && (
                          <span
                            id={`indicator-dot-${item.key}`}
                            data-testid={`indicator-dot-${item.key}`}
                            style={{
                              position: 'absolute',
                              top: '-3px',
                              right: '-4px',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: item.badgeColor || 'var(--primary)',
                              border: '1.5px solid var(--bg-card)',
                              boxShadow: '0 0 4px rgba(0,0,0,0.15)',
                              flexShrink: 0
                            }}
                            title={`${item.label}: ${item.badge} data aktif`}
                          />
                        )}
                      </div>

                      {isNavExpanded && (
                        <>
                          <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.label}
                          </span>
                          {item.badge && (
                            <span
                              id={`badge-detail-${item.key}`}
                              data-testid={`badge-detail-${item.key}`}
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '0.12rem 0.5rem',
                                borderRadius: '999px',
                                backgroundColor: item.badgeColor || 'var(--primary)',
                                color: item.badgeTextColor || '#ffffff',
                                flexShrink: 0,
                                marginLeft: 'auto'
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Bottom Actions */}
          <div style={{
            padding: '0.65rem 0.45rem',
            borderTop: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            flexShrink: 0
          }}>
            <button
              type="button"
              onClick={openStoreChooserModal}
              title="Pusat Pengelolaan Katalog (Ganti Profil)"
              style={{
                width: '100%',
                minHeight: '44px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: isNavExpanded ? '0 0.75rem' : 0,
                justifyContent: isNavExpanded ? 'flex-start' : 'center',
                borderRadius: '0.6rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'rgba(30, 58, 138, 0.08)',
                color: 'var(--primary)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.85rem'
              }}
            >
              <Layers size={18} style={{ flexShrink: 0 }} />
              {isNavExpanded && <span>Pusat Katalog</span>}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('share')}
              title="Bagikan Tautan & QR Code Katalog"
              style={{
                width: '100%',
                minHeight: '44px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: isNavExpanded ? '0 0.75rem' : 0,
                justifyContent: isNavExpanded ? 'flex-start' : 'center',
                borderRadius: '0.6rem',
                border: activeTab === 'share' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                backgroundColor: activeTab === 'share' ? 'var(--primary-glow, rgba(30, 58, 138, 0.12))' : 'transparent',
                color: activeTab === 'share' ? 'var(--primary)' : 'var(--text-secondary)',
                cursor: 'pointer',
                fontWeight: activeTab === 'share' ? 700 : 600,
                fontSize: '0.85rem'
              }}
            >
              <Share2 size={18} style={{ flexShrink: 0 }} />
              {isNavExpanded && <span>Bagikan Katalog</span>}
            </button>

            <button
              type="button"
              onClick={onViewPublicCatalog}
              title="Lihat Katalog Publik Toko"
              style={{
                width: '100%',
                height: '42px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: isNavExpanded ? '0 0.75rem' : 0,
                justifyContent: isNavExpanded ? 'flex-start' : 'center',
                borderRadius: '0.6rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'transparent',
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              <ExternalLink size={18} style={{ flexShrink: 0 }} />
              {isNavExpanded && <span>Katalog Publik</span>}
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="Keluar Akun"
              style={{
                width: '100%',
                height: '42px',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: isNavExpanded ? '0 0.75rem' : 0,
                justifyContent: isNavExpanded ? 'flex-start' : 'center',
                borderRadius: '0.6rem',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                color: '#ef4444',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              <LogOut size={18} style={{ flexShrink: 0 }} />
              {isNavExpanded && <span>Keluar</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE */}
      <main style={{
        flex: 1,
        minWidth: 0,
        height: '100vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* ===================================================================
            TAB 1: DAFTAR ITEM KATALOG (Master-Detail Split View)
            =================================================================== */}
        {activeTab === 'items' && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            padding: isNarrowScreen || isNavExpanded ? '1rem 0.85rem 3.5rem 0.85rem' : '1.25rem 1.5rem 3.5rem 1.5rem',
            maxWidth: '100%',
            width: '100%',
            margin: '0 auto',
            boxSizing: 'border-box',
            overflowY: 'auto',
            height: '100%',
            WebkitOverflowScrolling: 'touch'
          }}>
            {/* Page Header Bar: Title & Desktop-style Action Buttons */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              paddingBottom: '0.65rem',
              borderBottom: '1px solid var(--border-light)',
              flexShrink: 0
            }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                  Katalog Item &amp; Inventaris
                </h2>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Kelola seluruh item, harga, dan inventaris toko Anda
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <button
                  id="btn-ekspor-katalog"
                  data-testid="btn-ekspor-katalog"
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 1rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border-light)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  title="Ekspor Data Katalog (CSV / JSON)"
                >
                  <HardDriveDownload size={16} style={{ color: 'var(--primary)' }} />
                  <span>Ekspor</span>
                </button>

                <button
                  id="btn-tambah-item"
                  data-testid="btn-tambah-item"
                  type="button"
                  onClick={() => handleCancelToProductTypeSelection()}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 1.15rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px var(--primary-glow)'
                  }}
                >
                  <Plus size={17} />
                  <span>Tambah Item</span>
                </button>
              </div>
            </div>

            {/* Dormancy Inactivity Warning Banner (Free Tier Tablet) */}
            {!isStoreSuspended && storeSettings.plan === 'free' && (storeSettings.dormancy_status === 'warning_1' || storeSettings.dormancy_status === 'warning_2') && (
              <div
                data-testid="tablet-dormancy-warning-banner"
                style={{
                  padding: '1rem 1.25rem',
                  borderRadius: '0.9rem',
                  backgroundColor: 'var(--bg-card)',
                  border: storeSettings.dormancy_status === 'warning_2'
                    ? '1.5px solid rgba(239, 68, 68, 0.45)'
                    : '1.5px solid rgba(245, 158, 11, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  flexShrink: 0
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 280px', minWidth: 0 }}>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '0.75rem',
                    backgroundColor: storeSettings.dormancy_status === 'warning_2' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                    color: storeSettings.dormancy_status === 'warning_2' ? '#ef4444' : '#d97706',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Clock size={20} strokeWidth={1.75} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: storeSettings.dormancy_status === 'warning_2' ? '#ef4444' : '#d97706',
                      marginBottom: '0.2rem'
                    }}>
                      {storeSettings.dormancy_status === 'warning_2' ? 'Peringatan Akhir (Hari ke-38)' : 'Pemberitahuan Inaktivitas (Hari ke-30)'}
                    </div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {storeSettings.dormancy_status === 'warning_2'
                        ? 'Katalog akan dinonaktifkan sementara dalam beberapa hari'
                        : 'Katalog terdeteksi tidak aktif selama 30 hari'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem', lineHeight: 1.4 }}>
                      Perpanjang masa aktif gratis agar etalase tetap tampil di publik dan data produk aman.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="btn-tablet-extend-activity"
                  onClick={handleExtendStoreActivity}
                  disabled={extendingActivity}
                  style={{
                    minHeight: '44px',
                    padding: '0.6rem 1.2rem',
                    borderRadius: '0.7rem',
                    border: 'none',
                    backgroundColor: storeSettings.dormancy_status === 'warning_2' ? '#ef4444' : 'var(--primary)',
                    color: '#ffffff',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: extendingActivity ? 'not-allowed' : 'pointer',
                    opacity: extendingActivity ? 0.7 : 1,
                    flexShrink: 0
                  }}
                >
                  <RefreshCw size={16} className={extendingActivity ? 'animate-spin' : undefined} />
                  <span>{extendingActivity ? 'Memperpanjang...' : 'Perpanjang Masa Aktif'}</span>
                </button>
              </div>
            )}

            {/* Pending Payment Status Banner (Tablet Dashboard) */}
            {quota?.pending_order && (
              <div style={{ flexShrink: 0 }}>
                <PendingPaymentBanner
                  device="tablet"
                  compact={isNarrowScreen || isNavExpanded}
                  manualFallbackAvailable={resolveEnabledPaymentFamilies(tabletPlatformSettings).manualEnabled}
                  pendingOrder={quota.pending_order}
                  currentPlanCode={quota?.plan?.code || 'free'}
                  onOpenSubscription={() => {
                    setActiveTab('subscription');
                    if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/subscription`);
                  }}
                />
              </div>
            )}

            {/* Live Quota Dashboard Widget */}
            <TabletQuotaWidget
              quota={quota}
              onOpenUpgrade={() => setIsSubModalOpen(true)}
              isNavExpanded={isNavExpanded}
            />

            {/* Top Control Bar: Search & Active/Archived Filter (Desktop Concept Adaptive for Tablet) */}
            <div style={{
              backgroundColor: 'var(--bg-card)',
              padding: '0.85rem 1rem',
              borderRadius: '0.85rem',
              border: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
              flexShrink: 0
            }}>
              {/* Search Bar + Secondary Dropdowns: adapts between wide (grid) and compact tablet */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: isNarrowFilterBar ? '1fr' : 'minmax(0, 2fr) minmax(0, 1.2fr) minmax(0, 1fr)',
                gap: '0.65rem',
                alignItems: 'center',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                {/* Search Input */}
                <div style={{ position: 'relative', width: '100%', minWidth: 0 }}>
                  <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    aria-label="Cari produk katalog"
                    placeholder="Cari nama item, ilmiah, kategori, atau deskripsi..."
                    value={productSearch}
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setProductPage(1);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '42px',
                      padding: '0.55rem 2.2rem 0.55rem 2.35rem',
                      borderRadius: '0.55rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  {productSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setProductSearch('');
                        setProductPage(1);
                      }}
                      aria-label="Hapus pencarian"
                      style={{
                        position: 'absolute',
                        right: '0.45rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'var(--border-light)',
                        border: 'none',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        borderRadius: '50%',
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Dropdowns Row on Compact or Grid on Wide Tablet */}
                {isNarrowFilterBar ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    flexWrap: 'wrap',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}>
                    <div style={{ flex: '1 1 140px', minWidth: '120px' }}>
                      <TabletCustomSelect
                        value={productCategoryFilter}
                        onChange={(val) => {
                          setProductCategoryFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          {
                            value: 'all',
                            label: 'Semua Kategori',
                            count: productTypeFilter === 'all'
                              ? (catalogMetrics?.total_items ?? productTotalRecords)
                              : (catalogMetrics?.by_type?.[productTypeFilter] ?? products.filter(p => (p.product_type || 'physical') === productTypeFilter).length)
                          },
                          ...categories.map(c => ({
                            value: String(c.id),
                            label: c.name,
                            count: catalogMetrics?.by_category?.[c.name] ?? catalogMetrics?.by_category?.[String(c.id)]
                          }))
                        ]}
                        placeholder="Semua Kategori"
                        ariaLabel="Filter Kategori Item"
                      />
                    </div>

                    <div style={{ flex: '1 1 130px', minWidth: '110px' }}>
                      <TabletCustomSelect
                        value={productSortFilter}
                        onChange={(val) => {
                          setProductSortFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          { value: 'newest', label: 'Terbaru' },
                          { value: 'oldest', label: 'Terlama' },
                          { value: 'name_asc', label: 'Nama (A-Z)' },
                          { value: 'price_asc', label: 'Harga Terendah' },
                          { value: 'price_desc', label: 'Harga Tertinggi' }
                        ]}
                        placeholder="Urutan Item"
                        ariaLabel="Urutan Item"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ minWidth: 0 }}>
                      <TabletCustomSelect
                        value={productCategoryFilter}
                        onChange={(val) => {
                          setProductCategoryFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          {
                            value: 'all',
                            label: 'Semua Kategori',
                            count: productTypeFilter === 'all'
                              ? (catalogMetrics?.total_items ?? productTotalRecords)
                              : (catalogMetrics?.by_type?.[productTypeFilter] ?? products.filter(p => (p.product_type || 'physical') === productTypeFilter).length)
                          },
                          ...categories.map(c => ({
                            value: String(c.id),
                            label: c.name,
                            count: catalogMetrics?.by_category?.[c.name] ?? catalogMetrics?.by_category?.[String(c.id)]
                          }))
                        ]}
                        placeholder="Semua Kategori"
                        ariaLabel="Filter Kategori Item"
                      />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <TabletCustomSelect
                        value={productSortFilter}
                        onChange={(val) => {
                          setProductSortFilter(val);
                          setProductPage(1);
                        }}
                        options={[
                          { value: 'newest', label: 'Terbaru' },
                          { value: 'oldest', label: 'Terlama' },
                          { value: 'name_asc', label: 'Nama (A-Z)' },
                          { value: 'price_asc', label: 'Harga Terendah' },
                          { value: 'price_desc', label: 'Harga Tertinggi' }
                        ]}
                        placeholder="Urutan Item"
                        ariaLabel="Urutan Item"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Status & Type Filter Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem' }}>
                {/* Row 1: Status Filter & Reset Action */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Status:
                    </span>
                    <div style={{ display: 'inline-flex', gap: '0.25rem', padding: '0.18rem', backgroundColor: 'var(--bg-deep)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                      <button
                        type="button"
                        onClick={() => { setProductStatusFilter('all'); setProductPage(1); }}
                        style={{
                          padding: '0.35rem 0.75rem',
                          minHeight: '44px',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: 'none',
                          backgroundColor: productStatusFilter === 'all' ? 'var(--primary)' : 'transparent',
                          color: productStatusFilter === 'all' ? '#ffffff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        Semua ({catalogMetrics?.total_items ?? productTotalRecords})
                      </button>
                      <button
                        type="button"
                        onClick={() => { setProductStatusFilter('active'); setProductPage(1); }}
                        style={{
                          padding: '0.35rem 0.75rem',
                          minHeight: '44px',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: 'none',
                          backgroundColor: productStatusFilter === 'active' ? '#10b981' : 'transparent',
                          color: productStatusFilter === 'active' ? '#ffffff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Check size={13} strokeWidth={2.5} />
                        <span>Aktif ({catalogMetrics?.active_items ?? (products.filter(p => p.is_active !== false).length)})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setProductStatusFilter('archived'); setProductPage(1); }}
                        style={{
                          padding: '0.35rem 0.75rem',
                          minHeight: '44px',
                          borderRadius: '6px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          border: 'none',
                          backgroundColor: productStatusFilter === 'archived' ? '#ef4444' : 'transparent',
                          color: productStatusFilter === 'archived' ? '#ffffff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <Lock size={12} />
                        <span>Diarsipkan ({catalogMetrics?.archived_items ?? (products.filter(p => p.is_active === false).length)})</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter Sheet Trigger & Reset Action */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      data-testid="btn-tablet-product-filter-sheet"
                      onClick={() => setIsProductFilterOpen(true)}
                      style={{
                        minHeight: '44px',
                        padding: '0.4rem 0.85rem',
                        borderRadius: '8px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <SlidersHorizontal size={14} style={{ color: 'var(--primary)' }} />
                      <span>Filter Lanjutan</span>
                    </button>

                    {(productSearch || productTypeFilter !== 'all' || productCategoryFilter !== 'all' || productStatusFilter !== 'all' || productSortFilter !== 'newest' || productStockFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={handleResetAllFilters}
                        style={{
                          minHeight: '44px',
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.35rem 0.65rem',
                          borderRadius: '6px'
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>Reset Filter</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 2: Product Type Chips Carousel / Pills (when isHybridStore) */}
                {isHybridStore && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    overflowX: 'auto',
                    paddingTop: '0.55rem',
                    borderTop: '1px dashed var(--border-light)',
                    WebkitOverflowScrolling: 'touch',
                    scrollbarWidth: 'none'
                  }}>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      marginRight: '0.15rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      flexShrink: 0
                    }}>
                      <Layers size={13} />
                      Tipe:
                    </span>

                    <button
                      type="button"
                      onClick={() => { setProductTypeFilter('all'); setProductCategoryFilter('all'); setProductPage(1); }}
                      style={{
                        minHeight: '44px',
                        padding: '0.4rem 0.9rem',
                        borderRadius: '20px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        border: productTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                        cursor: 'pointer',
                        backgroundColor: productTypeFilter === 'all' ? 'rgba(30, 58, 138, 0.12)' : 'transparent',
                        color: productTypeFilter === 'all' ? 'var(--primary)' : 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        flexShrink: 0,
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>Semua</span>
                      <span style={{
                        padding: '0.08rem 0.45rem',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        backgroundColor: productTypeFilter === 'all' ? 'var(--primary)' : 'rgba(148, 163, 184, 0.15)',
                        color: productTypeFilter === 'all' ? '#ffffff' : 'var(--text-secondary)',
                        flexShrink: 0
                      }}>
                        {catalogMetrics?.total_items ?? productTotalRecords}
                      </span>
                    </button>

                    {CATALOG_TYPE_OPTIONS.map((opt) => {
                      if (!availableCatalogTypes.includes(opt.id)) return null;
                      const count = catalogMetrics?.by_type?.[opt.id] ?? products.filter(p => (p.product_type || 'physical') === opt.id).length;
                      if (count <= 0 && productTypeFilter !== opt.id) return null;

                      const isSelected = productTypeFilter === opt.id;
                      const Icon = opt.icon;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { setProductTypeFilter(opt.id); setProductCategoryFilter('all'); setProductPage(1); }}
                          style={{
                            minHeight: '44px',
                            padding: '0.4rem 0.9rem',
                            borderRadius: '20px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            border: isSelected ? `1.5px solid ${opt.color}` : '1px solid var(--border-light)',
                            cursor: 'pointer',
                            backgroundColor: isSelected ? opt.bgColor : 'transparent',
                            color: isSelected ? opt.color : 'var(--text-secondary)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <Icon size={14} style={{ color: isSelected ? opt.color : undefined, flexShrink: 0 }} />
                          <span style={{ whiteSpace: 'nowrap' }}>{opt.name}</span>
                          <span style={{
                            padding: '0.08rem 0.45rem',
                            borderRadius: '999px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            backgroundColor: isSelected ? opt.color : 'rgba(148, 163, 184, 0.15)',
                            color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                            flexShrink: 0
                          }}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Table Container with sticky first column freeze panes for tablet */}
            <div
              className="tablet-sticky-table-container catavor-table-scrollbar"
              style={{
                width: '100%',
                maxHeight: 'none',
                overflowY: 'hidden',
                overflowX: 'auto',
                flexShrink: 0,
                WebkitOverflowScrolling: 'touch',
                borderRadius: '0.85rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
              }}
            >
              <table
                className="tablet-sticky-table"
                style={{
                  width: '100%',
                  minWidth: '680px',
                  borderCollapse: 'separate',
                  borderSpacing: 0,
                  textAlign: 'left'
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-deep)' }}>
                    <th
                      className="sticky-col"
                      style={{
                        width: '58px',
                        minWidth: '58px',
                        maxWidth: '58px',
                        padding: '0.85rem 0.65rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        left: 0,
                        top: 0,
                        zIndex: 20,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        borderRight: '1px solid var(--border-light)',
                        boxShadow: '3px 0 8px rgba(0,0,0,0.04)'
                      }}
                    >
                      Foto
                    </th>
                    <th
                      style={{
                        padding: '0.85rem 0.85rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Nama Item &amp; Spesifikasi
                    </th>
                    <th
                      style={{
                        width: '140px',
                        minWidth: '130px',
                        padding: '0.85rem 0.75rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Kategori &amp; Tipe
                    </th>
                    <th
                      style={{
                        width: '115px',
                        minWidth: '105px',
                        padding: '0.85rem 0.75rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Harga
                    </th>
                    <th
                      style={{
                        width: '100px',
                        minWidth: '95px',
                        padding: '0.85rem 0.75rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Status
                    </th>
                    <th
                      style={{
                        width: '150px',
                        minWidth: '140px',
                        padding: '0.85rem 0.75rem',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        position: 'sticky',
                        top: 0,
                        zIndex: 10,
                        backgroundColor: 'var(--bg-deep)',
                        borderBottom: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading && products.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '3.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                          <Loader size={18} className="animate-spin" style={{ color: 'var(--primary)' }} />
                          <span>Memuat data katalog...</span>
                        </div>
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '3.5rem 1.5rem' }}>
                        <div style={{ maxWidth: '380px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ width: '56px', height: '56px', borderRadius: '18px', backgroundColor: 'rgba(30, 58, 138, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                            <Package size={28} />
                          </div>
                          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                            {isCatalogCompletelyEmpty ? 'Belum Ada Item Terdaftar' : 'Item Tidak Ditemukan'}
                          </div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                            {isCatalogCompletelyEmpty
                              ? 'Katalog toko Anda masih kosong. Mulai tambahkan barang fisik, makanan, jasa, atau file digital pertama Anda.'
                              : 'Tidak ada item yang sesuai dengan kata kunci atau filter yang Anda pilih.'}
                          </div>
                          {isCatalogCompletelyEmpty ? (
                            <button
                              type="button"
                              id="btn-tambah-item-pertama"
                              onClick={() => handleCancelToProductTypeSelection()}
                              style={{
                                minHeight: '40px',
                                padding: '0.55rem 1.35rem',
                                borderRadius: '0.55rem',
                                backgroundColor: 'var(--primary)',
                                color: '#ffffff',
                                border: 'none',
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                marginTop: '0.25rem',
                                boxShadow: '0 2px 8px var(--primary-glow)'
                              }}
                            >
                              <Plus size={16} />
                              <span>Tambah Item Pertama</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleResetAllFilters}
                              style={{
                                minHeight: '36px',
                                padding: '0.45rem 1rem',
                                borderRadius: '0.5rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                marginTop: '0.25rem'
                              }}
                            >
                              Reset Filter
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    products.map((item) => {
                      const itemType = (item.product_type || 'physical') as ItemCategoryType;
                      const typeOpt = CATALOG_TYPE_OPTIONS.find(t => t.id === itemType) || CATALOG_TYPE_OPTIONS[0];
                      const rawAttrs = typeof item.attributes === 'string' ? JSON.parse(item.attributes || '{}') : (item.attributes || {});

                      return (
                        <tr
                          key={item.id}
                          style={{
                            transition: 'background-color 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'var(--bg-card-hover, rgba(255,255,255,0.02))';
                            const stickyTd = e.currentTarget.querySelector('.sticky-col') as HTMLElement;
                            if (stickyTd) stickyTd.style.backgroundColor = 'var(--bg-card-hover, rgba(255,255,255,0.02))';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                            const stickyTd = e.currentTarget.querySelector('.sticky-col') as HTMLElement;
                            if (stickyTd) stickyTd.style.backgroundColor = 'var(--bg-card)';
                          }}
                        >
                          {/* Foto (Sticky Left First Column) */}
                          <td
                            className="sticky-col"
                            style={{
                              width: '58px',
                              minWidth: '58px',
                              maxWidth: '58px',
                              padding: '0.65rem 0.65rem',
                              verticalAlign: 'middle',
                              position: 'sticky',
                              left: 0,
                              zIndex: 5,
                              backgroundColor: 'var(--bg-card)',
                              borderBottom: '1px solid var(--border-light)',
                              borderRight: '1px solid var(--border-light)',
                              boxShadow: '3px 0 8px rgba(0,0,0,0.04)'
                            }}
                          >
                            <div style={{ width: '46px', height: '40px', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-deep)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  onError={(e) => {
                                    e.currentTarget.src = DEFAULT_PRODUCT_PLACEHOLDER;
                                  }}
                                />
                              ) : (
                                <Package size={20} color="var(--text-muted)" />
                              )}
                            </div>
                          </td>

                          {/* Nama Item & Spesifikasi */}
                          <td style={{ padding: '0.75rem 0.85rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.88rem' }}>
                              {item.name}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                              {itemType === 'food' && (
                                <span>{rawAttrs.portion_size ? `Porsi: ${rawAttrs.portion_size}` : 'Fresh Daily'}{rawAttrs.prep_time ? ` â€¢ PO: ${rawAttrs.prep_time}` : ''}</span>
                              )}
                              {itemType === 'physical' && (
                                <span>{rawAttrs.condition || 'Baru'}{rawAttrs.weight ? ` â€¢ ${rawAttrs.weight}g` : ''}{rawAttrs.brand ? ` â€¢ ${rawAttrs.brand}` : ''}</span>
                              )}
                              {itemType === 'service' && (
                                <span>{rawAttrs.duration || '1 Sesi'}{rawAttrs.service_location ? ` â€¢ ${rawAttrs.service_location}` : ''}{rawAttrs.service_area ? ` â€¢ Area: ${rawAttrs.service_area}` : ''}</span>
                              )}
                              {itemType === 'digital' && (
                                <span>{rawAttrs.file_format || 'File'}{rawAttrs.file_size ? ` â€¢ ${rawAttrs.file_size}` : ''}</span>
                              )}
                              {itemType === 'property' && (
                                <span>{rawAttrs.transaction_type || 'Properti'}{rawAttrs.building_area ? ` â€¢ LB: ${rawAttrs.building_area}mÂ²` : ''}{rawAttrs.land_area ? ` â€¢ LT: ${rawAttrs.land_area}mÂ²` : ''}</span>
                              )}
                              {itemType === 'fauna' && (
                                <span>{item.scientific_name ? <i>{item.scientific_name}</i> : (item.habitat || 'General')}</span>
                              )}
                              {itemType === 'plant' && (
                                <span>{item.scientific_name ? <i>{item.scientific_name}</i> : (rawAttrs.sunlight || 'Tanaman Segar')}{rawAttrs.plant_size ? ` â€¢ ${rawAttrs.plant_size}` : ''}</span>
                              )}
                            </div>
                          </td>

                          {/* Kategori & Tipe */}
                          <td style={{ padding: '0.75rem 0.75rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '0.22rem 0.55rem',
                                borderRadius: '6px',
                                backgroundColor: typeOpt.bgColor,
                                color: typeOpt.color,
                                border: `1px solid ${typeOpt.borderColor}`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                maxWidth: '160px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                              title={item.class || item.category_name || typeOpt.name}
                            >
                              <typeOpt.icon size={12} />
                              <span>{item.class || item.category_name || typeOpt.name}</span>
                            </span>
                          </td>

                          {/* Harga */}
                          <td style={{ padding: '0.75rem 0.75rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            <div style={{ fontWeight: 800, color: '#ef4444', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>
                              {formatCatalogPrice(item.price)}
                            </div>
                          </td>

                          {/* Status */}
                          <td style={{ padding: '0.75rem 0.75rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            {(() => {
                              const modMeta = getItemModerationMeta((item as any).moderation_status);
                              if (modMeta) {
                                return (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      padding: '0.2rem 0.55rem',
                                      borderRadius: '6px',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      backgroundColor: modMeta.bg,
                                      color: modMeta.color,
                                      border: `1px solid ${modMeta.border}`,
                                      whiteSpace: 'nowrap'
                                    }}
                                    title={modMeta.title}
                                  >
                                    <ShieldAlert size={12} strokeWidth={2.5} />
                                    <span>{modMeta.label}</span>
                                  </span>
                                );
                              }
                              return (item as any).is_active !== false ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                  color: '#10b981',
                                  border: '1px solid rgba(16, 185, 129, 0.3)',
                                  whiteSpace: 'nowrap'
                                }}
                                title="Aktif di etalase publik"
                              >
                                <CheckCircle2 size={12} strokeWidth={2.5} />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                  color: '#f59e0b',
                                  border: '1px solid rgba(245, 158, 11, 0.3)',
                                  whiteSpace: 'nowrap'
                                }}
                                title="Diarsipkan (disembunyikan)"
                              >
                                <Archive size={12} strokeWidth={2.5} />
                                <span>Diarsipkan</span>
                              </span>
                            );
                            })()}
                          </td>

                          {/* Aksi */}
                          <td style={{ padding: '0.75rem 0.85rem', verticalAlign: 'middle', borderBottom: '1px solid var(--border-light)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <button
                                type="button"
                                onClick={() => handleOpenProductDetail(item)}
                                title="Lihat Detail Item"
                                style={{
                                  minHeight: '44px',
                                  padding: '0.35rem 0.7rem',
                                  borderRadius: '0.5rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-deep)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <Eye size={13} />
                                <span>Detail</span>
                              </button>

                              {(item as any).is_active !== false ? (
                                <button
                                  type="button"
                                  onClick={() => openArchiveConfirmModal(item, false)}
                                  title="Arsipkan Item (Sembunyikan dari pembeli)"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.35rem 0.7rem',
                                    borderRadius: '0.5rem',
                                    border: '1px solid rgba(245, 158, 11, 0.3)',
                                    backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                    color: '#f59e0b',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <Archive size={13} />
                                  <span>Arsipkan</span>
                                </button>
                              ) : (() => {
                                const rowModMeta = getItemModerationMeta((item as any).moderation_status);
                                if (rowModMeta && rowModMeta.status === 'needs_fix') {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => handleSelectProduct(item)}
                                      title={rowModMeta.title}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.35rem 0.7rem',
                                        borderRadius: '0.5rem',
                                        border: `1px solid ${rowModMeta.border}`,
                                        backgroundColor: rowModMeta.bg,
                                        color: rowModMeta.color,
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.3rem',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease'
                                      }}
                                    >
                                      <Edit3 size={13} />
                                      <span>Perbaiki</span>
                                    </button>
                                  );
                                }
                                if (rowModMeta && rowModMeta.isLocked) {
                                  return (
                                    <button
                                      type="button"
                                      disabled
                                      aria-disabled="true"
                                      title={rowModMeta.title}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.35rem 0.7rem',
                                        borderRadius: '0.5rem',
                                        border: `1px solid ${rowModMeta.border}`,
                                        backgroundColor: rowModMeta.bg,
                                        color: rowModMeta.color,
                                        fontSize: '0.75rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.3rem',
                                        cursor: 'not-allowed',
                                        opacity: 0.65,
                                        transition: 'all 0.15s ease'
                                      }}
                                    >
                                      <Lock size={13} />
                                      <span>{rowModMeta.shortLabel}</span>
                                    </button>
                                  );
                                }
                                return (
                                  <button
                                    type="button"
                                    onClick={() => openArchiveConfirmModal(item, true)}
                                    title="Aktifkan Kembali ke Katalog"
                                    style={{
                                      minHeight: '44px',
                                      padding: '0.35rem 0.7rem',
                                      borderRadius: '0.5rem',
                                      border: '1px solid rgba(16, 185, 129, 0.3)',
                                      backgroundColor: 'rgba(16, 185, 129, 0.08)',
                                      color: '#10b981',
                                      fontSize: '0.75rem',
                                      fontWeight: 700,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>Aktifkan</span>
                                  </button>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.85rem 0.25rem',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              flexWrap: 'wrap',
              gap: '0.75rem',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <div>
                  Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{products.length}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{productTotalRecords}</strong> total item
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Baris:</span>
                  <TabletCustomSelect
                    value={String(productPerPage)}
                    onChange={(val) => {
                      const n = Number(val);
                      setProductPerPage(n);
                      setProductPage(1);
                      fetchProducts(1, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, n);
                    }}
                    options={[
                      { value: '10', label: '10' },
                      { value: '25', label: '25' },
                      { value: '50', label: '50' }
                    ]}
                    placeholder="10"
                    variant="compact"
                    style={{ width: '70px', minWidth: '65px' }}
                    triggerStyle={{ padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                    ariaLabel="Jumlah Baris per Halaman"
                  />
                </div>
                {loading && (
                  <Loader size={14} className="animate-spin" style={{ color: 'var(--primary)', opacity: 0.8 }} />
                )}
              </div>

              {productTotalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <button
                    type="button"
                    disabled={productPage === 1 || loading}
                    onClick={() => {
                      const prev = Math.max(productPage - 1, 1);
                      setProductPage(prev);
                      fetchProducts(prev, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, productPerPage);
                    }}
                    style={{
                      minHeight: '36px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: productPage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                      cursor: productPage === 1 || loading ? 'not-allowed' : 'pointer',
                      fontWeight: 700,
                      fontSize: '0.78rem'
                    }}
                    title="Halaman Sebelumnya"
                  >
                    &larr; Prev
                  </button>

                  {Array.from({ length: productTotalPages }).map((_, idx) => {
                    const pageNum = idx + 1;
                    if (
                      productTotalPages > 7 &&
                      pageNum !== 1 &&
                      pageNum !== productTotalPages &&
                      Math.abs(pageNum - productPage) > 2
                    ) {
                      if (pageNum === 2 && productPage > 4) {
                        return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                      }
                      if (pageNum === productTotalPages - 1 && productPage < productTotalPages - 3) {
                        return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                      }
                      return null;
                    }

                    const isActive = pageNum === productPage;
                    return (
                      <button
                        type="button"
                        key={pageNum}
                        disabled={loading}
                        onClick={() => {
                          setProductPage(pageNum);
                          fetchProducts(pageNum, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, productPerPage);
                        }}
                        style={{
                          minHeight: '36px',
                          minWidth: '36px',
                          padding: '0 0.5rem',
                          borderRadius: '0.5rem',
                          border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-card)',
                          color: isActive ? '#ffffff' : 'var(--text-primary)',
                          cursor: loading ? 'not-allowed' : 'pointer',
                          fontWeight: isActive ? 800 : 600,
                          fontSize: '0.78rem'
                        }}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={productPage === productTotalPages || loading}
                    onClick={() => {
                      const next = Math.min(productPage + 1, productTotalPages);
                      setProductPage(next);
                      fetchProducts(next, debouncedProductSearch, productStatusFilter, productCategoryFilter, productTypeFilter, productSortFilter, productStockFilter, productPerPage);
                    }}
                    style={{
                      minHeight: '36px',
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      color: productPage === productTotalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                      cursor: productPage === productTotalPages || loading ? 'not-allowed' : 'pointer',
                      fontWeight: 700,
                      fontSize: '0.78rem'
                    }}
                    title="Halaman Berikutnya"
                  >
                    Next &rarr;
                  </button>
                </div>
              )}
            </div>

            {/* PRODUCT FORM MODAL (Step 1: Choose Type or Step 2: Edit/Create Form) */}
            {selectedProductId !== null && (
              <div
                className="modal-overlay"
                onClick={() => {
                  setSelectedProductId(null);
                  setIsSelectingProductType(false);
                  try {
                    const url = new URL(window.location.href);
                    url.searchParams.delete('action');
                    url.searchParams.delete('id');
                    url.searchParams.delete('type');
                    url.searchParams.delete('catalog_type');
                    window.history.replaceState({ tab: 'items' }, '', url.toString());
                  } catch {}
                }}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 9998,
                  backgroundColor: 'rgba(0, 0, 0, 0.75)',
                  backdropFilter: 'blur(4px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1.25rem'
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    maxWidth: '860px',
                    width: '100%',
                    maxHeight: '92vh',
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: '1.25rem',
                    border: '1px solid var(--border-light)',
                    boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                  }}
                >
                  {(() => {
                    const activeTypeDef = CATALOG_TYPE_OPTIONS.find(t => t.id === productForm.product_type) || CATALOG_TYPE_OPTIONS[0];
                    const ActiveTypeIcon = activeTypeDef.icon;
                    const typeConfig = getItemTypeFormConfig((productForm.product_type || 'physical') as ItemCategoryType);
                    const validPhotoCount = productPhotos.filter(p => p && p.trim() !== '').length;

                    const shouldShowStep1 = isSelectingProductType || (selectedProductId === 'new' && !productForm.product_type);

                if (shouldShowStep1) {
                  return (
                    /* =========================================================================
                       STEP 1: PILIH TIPE KATALOG PRODUK (CARD SELECTION GRID)
                       ========================================================================= */
                    <div
                      key="tablet-product-step1"
                      style={{
                      display: 'flex',
                      flexDirection: 'column',
                      flex: '1 1 auto',
                      minHeight: 0,
                      overflow: 'hidden',
                      backgroundColor: 'var(--bg-deep)'
                    }}>
                      {/* Pinned Header Bar */}
                      <div style={{
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        borderBottom: '1px solid var(--border-light)',
                        padding: '1rem 1.5rem',
                        backgroundColor: 'var(--bg-deep)'
                      }}>
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                            Pilih Tipe Item Katalog
                          </h3>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            Step 1 dari 2: Tentukan format spesialisasi katalog sebelum mengisi formulir
                          </span>
                        </div>

                        <button
                          type="button"
                          id="btn-batal-pilih-tipe"
                          onClick={() => {
                            setSelectedProductId(null);
                            setIsSelectingProductType(false);
                            try {
                              const url = new URL(window.location.href);
                              url.searchParams.delete('action');
                              url.searchParams.delete('id');
                              url.searchParams.delete('type');
                              url.searchParams.delete('catalog_type');
                              window.history.replaceState({ tab: 'items' }, '', url.toString());
                            } catch {}
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0.45rem 1rem',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-light)',
                            color: 'var(--text-secondary)',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          Batal
                        </button>
                      </div>

                      {/* Dedicated Scrollable Step 1 Body */}
                      <div style={{
                        flex: '1 1 auto',
                        minHeight: 0,
                        overflowY: 'auto',
                        WebkitOverflowScrolling: 'touch',
                        overscrollBehaviorY: 'contain',
                        padding: '1.25rem 1.5rem 1.75rem 1.5rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '1rem'
                      }}>

                      {/* Hero Card */}
                      <div style={{
                        padding: '1.15rem',
                        borderRadius: '0.85rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                      }}>
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(37, 99, 235, 0.1)',
                          border: '1px solid rgba(37, 99, 235, 0.25)',
                          color: 'var(--primary)',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          marginBottom: '0.45rem'
                        }}>
                          <Sparkles size={12} />
                          <span>Spesialisasi Format Katalog</span>
                        </div>
                        <h2 style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
                          Mau Menambahkan Item Apa Hari Ini?
                        </h2>
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45 }}>
                          Pilih tipe katalog di bawah agar struktur formulir, bidang input, satuan unit, dan atribut spesifik disesuaikan secara otomatis.
                        </p>
                      </div>

                      {/* 7 Cards List */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        {CATALOG_TYPE_OPTIONS.map((opt) => {
                          const OptIcon = opt.icon;
                          return (
                            <div
                              key={opt.id}
                              id={`catalog-type-${opt.id}`}
                              data-testid={`catalog-type-${opt.id}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => handleSelectProductType(opt.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleSelectProductType(opt.id);
                                }
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = opt.color;
                                e.currentTarget.style.backgroundColor = 'var(--bg-subtle)';
                                e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = 'var(--border-light)';
                                e.currentTarget.style.backgroundColor = 'var(--bg-card)';
                                e.currentTarget.style.boxShadow = 'none';
                              }}
                              style={{
                                padding: '0.95rem 1.15rem',
                                borderRadius: '0.85rem',
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '1rem',
                                cursor: 'pointer',
                                transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                              }}
                            >
                              <div style={{
                                width: '46px',
                                height: '46px',
                                borderRadius: '0.75rem',
                                backgroundColor: opt.bgColor,
                                border: `1px solid ${opt.borderColor}`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: opt.color,
                                flexShrink: 0
                              }}>
                                <OptIcon size={24} />
                              </div>

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                                  <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                                    {opt.name}
                                  </h4>
                                  <span style={{
                                    fontSize: '0.65rem',
                                    fontWeight: 700,
                                    padding: '0.12rem 0.5rem',
                                    borderRadius: '0.4rem',
                                    backgroundColor: opt.bgColor,
                                    color: opt.color,
                                    border: `1px solid ${opt.borderColor}`
                                  }}>
                                    {opt.categoryBadge}
                                  </span>
                                </div>
                                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 0.35rem 0', lineHeight: 1.35 }}>
                                  {opt.tagline}
                                </p>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                                  Form: {opt.formHighlights}
                                </div>
                              </div>

                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                backgroundColor: opt.bgColor,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: opt.color,
                                flexShrink: 0
                              }}>
                                <ChevronRight size={17} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      </div>
                    </div>
                  );
                }

                return (
                  /* =========================================================================
                     STEP 2: FORMULIR INPUT DATA PRODUK LENGKAP
                     ========================================================================= */
                  <form
                    key="tablet-product-step2"
                    noValidate
                    onSubmit={handleSaveProduct}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      flex: '1 1 auto',
                      minHeight: 0,
                      maxHeight: '92vh',
                      overflow: 'hidden'
                    }}
                  >
                    {/* 1. FLOATING / STICKY HEADER (TIDAK IKUT TERSCROLL) */}
                    <div style={{
                      padding: '1.1rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      flexShrink: 0,
                      gap: '0.75rem'
                    }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 style={{
                          fontSize: '1.18rem',
                          fontWeight: 800,
                          margin: 0,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          {selectedProductId === 'new'
                            ? typeConfig.modalTitle('create')
                            : (productForm.name ? `Form Edit Data: ${productForm.name}` : 'Form Edit Data')}
                        </h3>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0', lineHeight: 1.3 }}>
                          {selectedProductId === 'new'
                            ? typeConfig.modalSubtitle
                            : `Perbarui spesifikasi, harga, stok, dan informasi katalog ${activeTypeDef.name}`}
                        </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                        {selectedProductId !== 'new' && (
                          <button
                            id="btn-hapus-produk"
                            data-testid="btn-hapus-produk"
                            type="button"
                            onClick={() => handleDeleteProduct(Number(selectedProductId))}
                            style={{
                              minHeight: '38px',
                              padding: '0.4rem 0.85rem',
                              borderRadius: '0.5rem',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              backgroundColor: 'rgba(239, 68, 68, 0.08)',
                              color: '#ef4444',
                              fontWeight: 600,
                              fontSize: '0.82rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              cursor: 'pointer'
                            }}
                          >
                            <Trash2 size={15} />
                            <span>Hapus</span>
                          </button>
                        )}

                        <button
                          type="button"
                          id="btn-close-form-produk"
                          data-testid="btn-close-form-produk"
                          onClick={() => {
                            setSelectedProductId(null);
                            setIsSelectingProductType(false);
                            try {
                              const url = new URL(window.location.href);
                              url.searchParams.delete('action');
                              url.searchParams.delete('id');
                              url.searchParams.delete('type');
                              url.searchParams.delete('catalog_type');
                              window.history.replaceState({ tab: 'items' }, '', url.toString());
                            } catch {}
                          }}
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '0.5rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          title="Tutup Formulir"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    </div>

                    {/* 2. SCROLLABLE FORM BODY */}
                    <div style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      overscrollBehaviorY: 'contain',
                      padding: '1.5rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.25rem'
                    }}>
                      {/* Needs-Fix Compliance Banner when editing a moderated item */}
                      {selectedProductId !== 'new' && editingModerationMeta?.status === 'needs_fix' && (
                        <div
                          data-testid="needs-fix-form-banner"
                          style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '0.85rem',
                            backgroundColor: 'rgba(245, 158, 11, 0.12)',
                            border: '1.5px solid rgba(245, 158, 11, 0.35)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem'
                          }}
                        >
                          <ShieldAlert size={18} style={{ color: '#d97706', flexShrink: 0, marginTop: '0.1rem' }} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#d97706', marginBottom: '0.2rem' }}>
                              Item Memerlukan Perbaikan Data Kepatuhan
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                              {editingModerationMeta.reason || 'Silakan perbaiki informasi item sesuai catatan kepatuhan lalu simpan untuk mengajukan peninjauan ulang.'}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Active Type Banner with Ganti Tipe Button (Now in Form Body) */}
                      <div style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.85rem',
                        backgroundColor: activeTypeDef.bgColor,
                        border: `1.5px solid ${activeTypeDef.borderColor}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--bg-card)',
                            border: `1px solid ${activeTypeDef.borderColor}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: activeTypeDef.color,
                            flexShrink: 0
                          }}>
                            <ActiveTypeIcon size={20} />
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: activeTypeDef.color }}>
                                Tipe Katalog Aktif
                              </span>
                              <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '0.1rem 0.45rem', borderRadius: '999px', backgroundColor: 'var(--bg-card)', border: `1px solid ${activeTypeDef.borderColor}`, color: 'var(--text-secondary)' }}>
                                {activeTypeDef.categoryBadge}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.1rem' }}>
                              {activeTypeDef.name}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          id="btn-ganti-tipe"
                          data-testid="btn-ganti-tipe"
                          onClick={handleBackToTypeSelection}
                          style={{
                            minHeight: '36px',
                            padding: '0.4rem 0.85rem',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-card)',
                            border: `1px solid ${activeTypeDef.borderColor}`,
                            color: activeTypeDef.color,
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            cursor: 'pointer',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.06)'
                          }}
                          title="Ganti format tipe katalog"
                        >
                          <RefreshCw size={13} />
                          <span>Ganti Tipe</span>
                        </button>
                      </div>

                    {/* Basic Information Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', alignItems: 'start' }}>
                      <div data-field-key="name">
                        <label style={{ display: 'flex', alignItems: 'center', minHeight: '30px', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                          {typeConfig.nameLabel}
                        </label>
                        <input
                          type="text"
                          value={productForm.name}
                          onChange={(e) => {
                            setProductForm({ ...productForm, name: e.target.value });
                            if (e.target.value.trim()) clearProductFieldError('name');
                          }}
                          placeholder={typeConfig.namePlaceholder}
                          style={{
                            width: '100%',
                            minHeight: '42px',
                            padding: '0.55rem 0.85rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            color: 'var(--text-primary)',
                            fontSize: '0.88rem',
                            outline: 'none',
                            ...catalogInvalidInputStyle(productFieldErrors.name)
                          }}
                        />
                        <CatalogFieldError message={productFieldErrors.name} />
                      </div>

                      <div data-field-key="price">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minHeight: '30px', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, margin: 0 }}>
                            {typeConfig.priceLabel}
                          </label>
                          <CatalogFreePriceSwitch
                            isFree={isFreePrice}
                            compact={true}
                            onToggle={(nextIsFree) => {
                              if (nextIsFree) {
                                if (Number(productForm.price) > 0) lastPaidPriceRef.current = Number(productForm.price);
                                setIsFreePrice(true);
                                setProductForm(p => ({ ...p, price: 0 }));
                                clearProductFieldError('price');
                              } else {
                                setIsFreePrice(false);
                                setProductForm(p => ({ ...p, price: lastPaidPriceRef.current > 0 ? lastPaidPriceRef.current : 0 }));
                                clearProductFieldError('price');
                              }
                            }}
                          />
                        </div>
                        <div style={{ position: 'relative' }}>
                          {!isFreePrice && (
                            <span style={{
                              position: 'absolute',
                              left: '0.85rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              color: 'var(--text-secondary)'
                            }}>
                              Rp
                            </span>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            readOnly={isFreePrice}
                            value={isFreePrice ? 'Gratis (Rp 0)' : formatCatalogPriceInput(productForm.price, false)}
                            onChange={(e) => {
                              if (isFreePrice) return;
                              const parsed = parseRupiahInput(e.target.value);
                              if (parsed > 0) lastPaidPriceRef.current = parsed;
                              setProductForm({ ...productForm, price: parsed });
                              clearProductFieldError('price');
                            }}
                            placeholder={isFreePrice ? 'Gratis (Rp 0)' : typeConfig.pricePlaceholder}
                            style={{
                              width: '100%',
                              minHeight: '42px',
                              padding: isFreePrice ? '0.55rem 0.85rem' : '0.55rem 0.85rem 0.55rem 2.4rem',
                              borderRadius: '0.5rem',
                              backgroundColor: isFreePrice ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-deep)',
                              border: isFreePrice ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                              color: isFreePrice ? 'var(--primary)' : 'var(--text-primary)',
                              fontSize: '0.88rem',
                              fontWeight: isFreePrice ? 700 : 600,
                              outline: 'none',
                              boxSizing: 'border-box',
                              ...(!isFreePrice ? catalogInvalidInputStyle(productFieldErrors.price) : undefined)
                            }}
                          />
                        </div>
                        <CatalogFieldError message={!isFreePrice ? productFieldErrors.price : undefined} />
                      </div>

                      <div data-field-key="category" style={{ gridColumn: showCustomClassInput ? '1 / -1' : 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, margin: 0, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                            {typeConfig.categoryLabel}
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const next = !showCustomClassInput;
                              setShowCustomClassInput(next);
                              if (!next) setCustomClass('');
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: '0.2rem 0.4rem',
                              color: 'var(--primary)',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {showCustomClassInput ? (
                              <>
                                <RotateCcw size={13} />
                                <span>Pilih dari Daftar</span>
                              </>
                            ) : (
                              <>
                                <Plus size={13} strokeWidth={2.5} />
                                <span>Buat Kategori Baru</span>
                              </>
                            )}
                          </button>
                        </div>

                        {showCustomClassInput ? (
                          <div style={{
                            padding: '1rem 1.15rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1.5px solid var(--primary)',
                            boxShadow: '0 4px 14px var(--primary-glow)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                            width: '100%',
                            boxSizing: 'border-box'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                <Tag size={15} color="var(--primary)" />
                                <span>Buat Kategori Kustom Baru ({activeTypeDef.name})</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowCustomClassInput(false);
                                  setCustomClass('');
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  padding: '0.25rem 0.5rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  fontSize: '0.76rem',
                                  fontWeight: 600
                                }}
                              >
                                <X size={14} />
                                <span>Batal</span>
                              </button>
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                              <input
                                type="text"
                                placeholder={`Ketik nama kategori baru untuk ${activeTypeDef.name}...`}
                                value={customClass}
                                onChange={(e) => {
                                  setCustomClass(e.target.value);
                                  setProductForm(p => ({ ...p, class: e.target.value }));
                                  if (e.target.value.trim()) clearProductFieldError('category');
                                }}
                                autoFocus
                                style={{
                                  flex: '1 1 240px',
                                  minWidth: '200px',
                                  minHeight: '42px',
                                  padding: '0.55rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.88rem',
                                  outline: 'none',
                                  boxSizing: 'border-box',
                                  ...catalogInvalidInputStyle(productFieldErrors.category)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (customClass.trim()) {
                                      handleAddMasterOption(customClass.trim(), (productForm.product_type || 'physical') as ItemCategoryType, (val) => {
                                        setProductForm(p => ({ ...p, class: customClass.trim() }));
                                        setCustomClass(val);
                                        setShowCustomClassInput(false);
                                      });
                                    }
                                  }
                                }}
                              />
                              <button
                                type="button"
                                disabled={!customClass.trim() || saving}
                                onClick={async () => {
                                  if (!customClass.trim()) return;
                                  await handleAddMasterOption(customClass.trim(), (productForm.product_type || 'physical') as ItemCategoryType, (val) => {
                                    setProductForm(p => ({ ...p, class: customClass.trim() }));
                                    setCustomClass(val);
                                    setShowCustomClassInput(false);
                                  });
                                }}
                                style={{
                                  flex: '0 0 auto',
                                  minHeight: '42px',
                                  padding: '0 1.25rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: 'var(--primary)',
                                  color: '#ffffff',
                                  border: 'none',
                                  fontWeight: 700,
                                  fontSize: '0.82rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  cursor: !customClass.trim() ? 'not-allowed' : 'pointer',
                                  opacity: !customClass.trim() ? 0.6 : 1,
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <Check size={14} strokeWidth={2.5} />
                                <span>Simpan & Gunakan</span>
                              </button>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                              <Sparkles size={12} color="var(--primary)" />
                              <span>Kategori ini akan otomatis tersimpan ke daftar master toko dan dapat Anda gunakan kembali nanti.</span>
                            </div>
                          </div>
                        ) : (
                          <TabletCustomSelect
                            value={
                              (productForm.class && getCategoryOptionsForType(productForm.product_type).includes(productForm.class))
                                ? productForm.class
                                : getDefaultCategoryForType(productForm.product_type)
                            }
                            onChange={(val) => {
                              if (val === '__ADD_NEW__') {
                                setShowCustomClassInput(true);
                                setCustomClass('');
                              } else {
                                setProductForm(p => ({ ...p, class: val }));
                                clearProductFieldError('category');
                              }
                            }}
                            options={[
                              ...getCategoryOptionsForType(productForm.product_type).map(catName => {
                                const isDefault = (DEFAULT_MASTER_CATEGORIES[productForm.product_type as ItemCategoryType] || []).includes(catName);
                                return {
                                  value: catName,
                                  label: catName,
                                  badge: isDefault ? 'Standar' : 'Kustom',
                                  badgeBg: isDefault ? 'var(--bg-deep)' : 'rgba(30, 58, 138, 0.12)',
                                  badgeColor: isDefault ? 'var(--text-muted)' : 'var(--primary)'
                                };
                              }),
                              {
                                value: '__ADD_NEW__',
                                label: '+ Buat Kategori Baru (Ketik Sendiri)...',
                                badge: 'Aksi',
                                badgeBg: 'var(--primary-glow)',
                                badgeColor: 'var(--primary)'
                              }
                            ]}
                            placeholder={`Pilih ${typeConfig.categoryLabel.replace('*', '').trim()}...`}
                            searchable={true}
                            searchPlaceholder="Cari kategori..."
                            triggerStyle={{ minHeight: '42px', fontSize: '0.88rem', ...catalogInvalidInputStyle(productFieldErrors.category) }}
                          />
                        )}
                        <CatalogFieldError message={productFieldErrors.category} />
                      </div>




                      {typeConfig.minOrderLabel && (
                        <div data-field-key="min_order">
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                            {typeConfig.minOrderLabel}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={productForm.min_order === 0 ? '' : productForm.min_order}
                            onChange={(e) => {
                              const parsed = e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0);
                              setProductForm({ ...productForm, min_order: parsed });
                              if (parsed >= 1) clearProductFieldError('min_order');
                            }}
                            placeholder={typeConfig.minOrderPlaceholder || '1'}
                            style={{
                              width: '100%',
                              minHeight: '42px',
                              padding: '0.55rem 0.85rem',
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              fontSize: '0.88rem',
                              outline: 'none',
                              ...catalogInvalidInputStyle(productFieldErrors.min_order)
                            }}
                          />
                          <CatalogFieldError message={productFieldErrors.min_order} />
                        </div>
                      )}

                      {typeConfig.minOrderLabel && (
                        <div>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                            {typeConfig.maxOrderLabel || 'Maksimal Pemesanan (Opsional)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={productForm.max_order}
                            onChange={(e) => setProductForm({ ...productForm, max_order: e.target.value === '' ? '' : Number(e.target.value) })}
                            placeholder={typeConfig.maxOrderPlaceholder || 'Tidak dibatasi'}
                            style={{
                              width: '100%',
                              minHeight: '42px',
                              padding: '0.55rem 0.85rem',
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--bg-deep)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              fontSize: '0.88rem',
                              outline: 'none'
                            }}
                          />
                        </div>
                      )}

                      {/* Stok & Satuan (Physical, Food, Digital, Plant, Fauna) */}
                      {productForm.product_type !== 'service' && productForm.product_type !== 'property' && (
                        <>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                              Jumlah Stok Tersedia
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={productForm.stock}
                              onChange={(e) => setProductForm({ ...productForm, stock: Math.max(0, parseInt(e.target.value) || 0) })}
                              placeholder="Contoh: 10"
                              style={{
                                width: '100%',
                                minHeight: '42px',
                                padding: '0.55rem 0.85rem',
                                borderRadius: '0.5rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.88rem',
                                outline: 'none'
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                              Satuan Penjualan
                            </label>
                            <input
                              type="text"
                              value={productForm.unit}
                              onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                              placeholder="Contoh: Pcs / Ekor / Porsi / Pot"
                              style={{
                                width: '100%',
                                minHeight: '42px',
                                padding: '0.55rem 0.85rem',
                                borderRadius: '0.5rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.88rem',
                                outline: 'none'
                              }}
                            />
                          </div>
                        </>
                      )}
                    </div>

                    {/* Status Ketersediaan Kontekstual (Universal untuk Seluruh 7 Tipe Katalog) */}
                    <div data-field-key="conservation_status">
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem', color: 'var(--text-primary)' }}>
                        <span>Status Ketersediaan &amp; Pemesanan *</span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {productForm.product_type === 'service' ? 'Ketersediaan Jadwal' : (productForm.product_type === 'property' ? 'Status Listing Unit' : (productForm.product_type === 'food' ? 'Ketersediaan Menu' : 'Status Stok'))}
                        </span>
                      </label>
                      <TabletCustomSelect
                        value={productForm.conservation_status || productForm.attributes?.conservation_status || getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType)[0].value}
                        onChange={(val) => {
                          setProductForm(p => ({ ...p, conservation_status: val }));
                          updateProductAttribute('conservation_status', val);
                          clearProductFieldError('conservation_status');
                        }}
                        options={getAvailabilityStatusOptions((productForm.product_type || 'physical') as ItemCategoryType).map(opt => ({
                          value: opt.value,
                          label: opt.label,
                          description: opt.desc
                        }))}
                        triggerStyle={catalogInvalidInputStyle(productFieldErrors.conservation_status)}
                      />
                      <CatalogFieldError message={productFieldErrors.conservation_status} />
                    </div>

                    {/* Dynamic Type-Specific Attributes */}
                    <div style={{
                      padding: '1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}>

                      {/* 1. BARANG FISIK */}
                      {productForm.product_type === 'physical' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_condition">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kondisi Barang *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.condition || 'Baru'}
                              onChange={(val) => {
                                updateProductAttribute('condition', val);
                                clearProductFieldError('attr_condition');
                              }}
                              options={[
                                { value: 'Baru', label: 'Baru', description: 'Produk dalam kondisi gres 100% baru & tersegel' },
                                { value: 'Bekas', label: 'Bekas / Second', description: 'Produk pernah digunakan / pre-owned' },
                                { value: 'Refurbished', label: 'Refurbished', description: 'Produk rekondisi resmi & siap pakai' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_condition)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_condition} />
                          </div>

                          <div data-field-key="attr_weight">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Berat (Gram) *
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={productForm.attributes.weight === 0 ? '' : (productForm.attributes.weight ?? '')}
                              onChange={(e) => {
                                const parsed = e.target.value === '' ? 0 : (parseInt(e.target.value, 10) || 0);
                                updateProductAttribute('weight', parsed);
                                if (parsed > 0) clearProductFieldError('attr_weight');
                              }}
                              placeholder="Contoh: 500"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_weight) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_weight} />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Merek / Brand (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.brand || ''}
                              onChange={(e) => updateProductAttribute('brand', e.target.value)}
                              placeholder="Contoh: Nike / Asus / Custom"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Varian / Ukuran (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.variant || ''}
                              onChange={(e) => updateProductAttribute('variant', e.target.value)}
                              placeholder="Contoh: Hitam, Putih / S, M, L"
                              style={tabletInputStyle}
                            />
                          </div>
                        </div>
                      )}

                      {/* 2. KULINER & F&B */}
                      {productForm.product_type === 'food' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_halal_status" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Sertifikasi / Status Halal *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.halal_status || 'Bersertifikat Halal Resmi (BPJPH / MUI)'}
                              onChange={(val) => {
                                updateProductAttribute('halal_status', val);
                                clearProductFieldError('attr_halal_status');
                              }}
                              options={[
                                { value: 'Bersertifikat Halal Resmi (BPJPH / MUI)', label: 'Bersertifikat Halal Resmi (BPJPH / MUI)', description: 'Telah terverifikasi & terdaftar resmi di BPJPH/MUI' },
                                { value: 'Halal (Bahan Baku Halal & Thayyib)', label: 'Halal (Bahan Baku Halal & Thayyib)', description: '100% menggunakan bahan baku halal, bebas babi/alkohol, bersih & higienis' },
                                { value: 'Dalam Proses Sertifikasi Halal', label: 'Dalam Proses Sertifikasi Halal', description: 'Sedang dalam proses audit sertifikasi halal' },
                                { value: 'Non-Halal', label: 'Non-Halal', description: 'Mengandung bahan non-halal / khusus non-muslim' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_halal_status)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_halal_status} />
                          </div>

                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Pilihan Varian / Level Rasa (Opsional)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.variant || ''}
                              onChange={(e) => updateProductAttribute('variant', e.target.value)}
                              placeholder="Contoh: Pedas Sedang, Ekstra Pedas / 500gr"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Porsi / Takaran Saji
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.portion_size || ''}
                              onChange={(e) => updateProductAttribute('portion_size', e.target.value)}
                              placeholder="Contoh: 1 Porsi / 2-3 Orang / 500ml"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Waktu Penyajian / Pre-Order
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.prep_time || ''}
                              onChange={(e) => updateProductAttribute('prep_time', e.target.value)}
                              placeholder="Contoh: 15-20 Menit / PO 1 Hari"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Suhu / Cara Penyimpanan
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.storage_temp === 'Suhu Ruang (Kering & Sejuk)' ? 'Suhu Ruang' : (productForm.attributes.storage_temp === 'Hangat / Siap Santap' ? 'Hangat' : (productForm.attributes.storage_temp || 'Suhu Ruang'))}
                              onChange={(val) => updateProductAttribute('storage_temp', val)}
                              options={[
                                { value: 'Suhu Ruang', label: 'Suhu Ruang (Kering & Sejuk)' },
                                { value: 'Chiller (2Â°C - 8Â°C)', label: 'Dingin (Kulkas / Chiller 2-8Â°C)' },
                                { value: 'Freezer (-18Â°C)', label: 'Beku (Freezer -18Â°C)' },
                                { value: 'Hangat', label: 'Hangat (Warmer / Siap Santap)' }
                              ]}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Masa Simpan / Daya Tahan
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.expired_info || ''}
                              onChange={(e) => updateProductAttribute('expired_info', e.target.value)}
                              placeholder="Contoh: 3 Hari Suhu Ruang / 1 Bulan Freezer"
                              style={tabletInputStyle}
                            />
                          </div>
                        </div>
                      )}

                      {/* 3. ITEM DIGITAL */}
                      {productForm.product_type === 'digital' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_file_format">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Format File *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.file_format || ''}
                              onChange={(e) => {
                                updateProductAttribute('file_format', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_file_format');
                              }}
                              placeholder="Contoh: PDF / EPUB / ZIP"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_file_format) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_file_format} />
                          </div>

                          <div data-field-key="attr_file_size">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Ukuran File *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.file_size || ''}
                              onChange={(e) => {
                                updateProductAttribute('file_size', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_file_size');
                              }}
                              placeholder="Contoh: 15 MB"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_file_size) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_file_size} />
                          </div>

                          <div data-field-key="attr_license_type" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Tipe Lisensi *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.license_type || 'Lisensi Personal'}
                              onChange={(val) => {
                                updateProductAttribute('license_type', val);
                                clearProductFieldError('attr_license_type');
                              }}
                              options={[
                                { value: 'Lisensi Personal', label: 'Lisensi Personal', description: 'Hanya untuk pemakaian individu non-komersial' },
                                { value: 'Lisensi Komersial', label: 'Lisensi Komersial', description: 'Boleh digunakan untuk bisnis & proyek berbayar' },
                                { value: 'Resale Rights', label: 'Extended License / Resale Rights', description: 'Hak cipta diperluas / dapat dijual kembali' },
                                { value: 'Open Source', label: 'Open Source / Bebas', description: 'Bebas digunakan tanpa batasan royalti' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_license_type)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_license_type} />
                          </div>
                        </div>
                      )}

                      {/* 4. JASA & LAYANAN */}
                      {productForm.product_type === 'service' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_duration">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Durasi Layanan *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.duration || ''}
                              onChange={(e) => {
                                updateProductAttribute('duration', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_duration');
                              }}
                              placeholder="Contoh: 1 Sesi / 1 Jam / 1 Hari"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_duration) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_duration} />
                          </div>

                          <div data-field-key="attr_service_location">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Metode Layanan *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.service_location || 'Datang ke Toko'}
                              onChange={(val) => {
                                updateProductAttribute('service_location', val);
                                clearProductFieldError('attr_service_location');
                              }}
                              options={[
                                { value: 'Datang ke Toko', label: 'Datang ke Toko', description: 'Klien datang langsung ke outlet / workshop' },
                                { value: 'Home Visit (Ke Rumah)', label: 'Home Visit (Ke Rumah)', description: 'Penyedia jasa datang ke lokasi / rumah klien' },
                                { value: 'Online', label: 'Online / Jarak Jauh', description: 'Layanan digital via internet / remote' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_service_location)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_service_location} />
                          </div>

                          <div data-field-key="attr_service_area" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Area Jangkauan *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.service_area || ''}
                              onChange={(e) => {
                                updateProductAttribute('service_area', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_service_area');
                              }}
                              placeholder="Contoh: Jabodetabek / Bandung Kota / Seluruh Indonesia"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_service_area) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_service_area} />
                          </div>
                        </div>
                      )}

                      {/* 5. TANAMAN & BIBIT */}
                      {productForm.product_type === 'plant' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Nama Ilmiah / Botani (Latin) <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Opsional)</span>
                            </label>
                            <input
                              type="text"
                              value={productForm.scientific_name || productForm.attributes.scientific_name || ''}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProductForm(p => ({ ...p, scientific_name: v, attributes: { ...(p.attributes || {}), scientific_name: v } }));
                              }}
                              placeholder="Contoh: Monstera deliciosa, Sansevieria..."
                              style={{ ...tabletInputStyle, fontStyle: 'italic' }}
                            />
                          </div>

                          <div data-field-key="attr_sunlight">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <Sun size={14} style={{ color: '#f59e0b' }} />
                              <span>Cahaya *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.sunlight || 'Partial Sun (Teduh Terang)'}
                              onChange={(val) => {
                                updateProductAttribute('sunlight', val);
                                clearProductFieldError('attr_sunlight');
                              }}
                              options={[
                                { value: 'Full Sun (Matahari Langsung)', label: 'Full Sun (Matahari Langsung)', description: 'Butuh 6+ jam sinar matahari langsung per hari' },
                                { value: 'Partial Sun (Teduh Terang)', label: 'Partial Sun (Teduh Terang)', description: 'Cahaya terang tidak langsung / naungan paranet' },
                                { value: 'Low Light / Indoor (Cahaya Rendah)', label: 'Low Light / Indoor', description: 'Cocok dalam ruangan dengan pencahayaan minim' },
                                { value: 'Fleksibel (Indoor / Outdoor)', label: 'Fleksibel (Indoor/Outdoor)', description: 'Bisa beradaptasi di dalam maupun luar ruangan' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_sunlight)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_sunlight} />
                          </div>

                          <div data-field-key="attr_watering">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <Droplets size={14} style={{ color: '#0ea5e9' }} />
                              <span>Penyiraman *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.watering || 'Sedang (2-3 Hari Sekali)'}
                              onChange={(val) => {
                                updateProductAttribute('watering', val);
                                clearProductFieldError('attr_watering');
                              }}
                              options={[
                                { value: 'Banyak (Setiap Hari)', label: 'Banyak (Setiap Hari)', description: 'Media harus selalu lembab & rutin disiram' },
                                { value: 'Sedang (2-3 Hari Sekali)', label: 'Sedang (2-3 Hari Sekali)', description: 'Siram saat media tanam mulai agak kering' },
                                { value: 'Sedikit (1-2 Minggu Sekali / Sukulen & Kaktus)', label: 'Sedikit (1-2 Minggu Sekali)', description: 'Tahan kering, sukulen, kaktus, sansiviera' },
                                { value: 'Khusus / Tanaman Air', label: 'Khusus / Hidroponik & Air', description: 'Aquascape atau media terendam air' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_watering)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_watering} />
                          </div>

                          <div data-field-key="attr_planting_medium">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Media Tanam *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.planting_medium || ''}
                              onChange={(e) => {
                                updateProductAttribute('planting_medium', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_planting_medium');
                              }}
                              placeholder="Contoh: Sekam Bakar, Humus"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_planting_medium) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_planting_medium} />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Ukuran / Tinggi
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.plant_size || ''}
                              onChange={(e) => updateProductAttribute('plant_size', e.target.value)}
                              placeholder="Contoh: 25-35 cm, Pot D15"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div data-field-key="attr_protection_status">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <ShieldCheck size={14} style={{ color: '#10b981' }} />
                              <span>Legalitas Bibit *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.protection_status || 'Non-Dilindungi (Aman Diperjualbelikan)'}
                              onChange={(val) => {
                                updateProductAttribute('protection_status', val);
                                clearProductFieldError('attr_protection_status');
                              }}
                              options={[
                                { value: 'Non-Dilindungi (Aman Diperjualbelikan)', label: 'Non-Dilindungi (Aman & Bebas)', description: 'Tanaman umum bebas izin diperjualbelikan' },
                                { value: 'Hasil Budidaya Nursery', label: 'Hasil Budidaya Nursery Resmi', description: 'Perbanyakan legal dari kebun/nursery bersertifikat' },
                                { value: 'Dilindungi (Sertifikasi/Izin Khusus)', label: 'Dilindungi (Izin Khusus/CITES)', description: 'Wajib sertifikasi BKSDA / CITES resmi' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_protection_status)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_protection_status} />
                          </div>

                          <div data-field-key="attr_delivery_condition">
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              <Package size={14} style={{ color: '#8b5cf6' }} />
                              <span>Kondisi Kirim *</span>
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.delivery_condition || 'Kirim Bersama Pot & Media Tanam'}
                              onChange={(val) => {
                                updateProductAttribute('delivery_condition', val);
                                clearProductFieldError('attr_delivery_condition');
                              }}
                              options={[
                                { value: 'Kirim Bersama Pot & Media Tanam', label: 'Dengan Pot & Media Tanam', description: 'Tanaman aman dan siap langsung dipajang' },
                                { value: 'Kirim Bare Root (Tanpa Pot/Media Dikurangi)', label: 'Bare Root (Hemat Ongkir)', description: 'Akar dibungkus cocopeat lembab rapi' },
                                { value: 'Kirim Polybag', label: 'Polybag (Bibit)', description: 'Kemasan polybag bibit kebun hemat tempat' },
                                { value: 'Khusus Kurir Instan / Sameday', label: 'Khusus Kurir Instan / Sameday', description: 'Siap pajang, tanpa risiko rusak di perjalanan' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_delivery_condition)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_delivery_condition} />
                          </div>
                        </div>
                      )}

                      {/* 6. SATWA PELIHARAAN */}
                      {productForm.product_type === 'fauna' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Nama Ilmiah / Taksonomi (Latin)
                            </label>
                            <input
                              type="text"
                              value={productForm.scientific_name || productForm.attributes.scientific_name || ''}
                              onChange={(e) => {
                                const v = e.target.value;
                                setProductForm(p => ({ ...p, scientific_name: v, attributes: { ...(p.attributes || {}), scientific_name: v } }));
                              }}
                              placeholder="Contoh: Scleropages formosus..."
                              style={{ ...tabletInputStyle, fontStyle: 'italic' }}
                            />
                          </div>

                          <div data-field-key="habitat">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Habitat Asli *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.habitat || ''}
                              onChange={(e) => {
                                updateProductAttribute('habitat', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('habitat');
                              }}
                              placeholder="Contoh: Air Tawar / Darat"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.habitat) }}
                            />
                            <CatalogFieldError message={productFieldErrors.habitat} />
                          </div>

                          <div data-field-key="diet">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Makanan / Diet *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.diet || ''}
                              onChange={(e) => {
                                updateProductAttribute('diet', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('diet');
                              }}
                              placeholder="Contoh: Pelet / Karnivora"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.diet) }}
                            />
                            <CatalogFieldError message={productFieldErrors.diet} />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Asal Wilayah
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.native_region || ''}
                              onChange={(e) => updateProductAttribute('native_region', e.target.value)}
                              placeholder="Kalimantan..."
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Masa Hidup
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.lifespan || ''}
                              onChange={(e) => updateProductAttribute('lifespan', e.target.value)}
                              placeholder="10 tahun..."
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Bobot
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.weight || ''}
                              onChange={(e) => updateProductAttribute('weight', e.target.value)}
                              placeholder="1 kg..."
                              style={tabletInputStyle}
                            />
                          </div>
                        </div>
                      )}

                      {/* 7. PROPERTI & REAL ESTATE */}
                      {productForm.product_type === 'property' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                          <div data-field-key="attr_transaction_type">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Tipe Transaksi *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.transaction_type || 'Dijual'}
                              onChange={(val) => {
                                updateProductAttribute('transaction_type', val);
                                clearProductFieldError('attr_transaction_type');
                              }}
                              options={[
                                { value: 'Dijual', label: 'Dijual (Jual Putus)', description: 'Pengalihan hak milik properti secara penuh' },
                                { value: 'Disewakan (Tahunan)', label: 'Disewakan (Tahunan)', description: 'Sewa kontrak dengan termin per tahun' },
                                { value: 'Disewakan (Bulanan)', label: 'Disewakan (Bulanan)', description: 'Sewa fleksibel dengan pembayaran per bulan' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_transaction_type)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_transaction_type} />
                          </div>

                          <div data-field-key="attr_certificate">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Legalitas / Sertifikat *
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.certificate || 'SHM (Sertifikat Hak Milik)'}
                              onChange={(val) => {
                                updateProductAttribute('certificate', val);
                                clearProductFieldError('attr_certificate');
                              }}
                              options={[
                                { value: 'SHM (Sertifikat Hak Milik)', label: 'SHM (Sertifikat Hak Milik)', description: 'Tingkat kepemilikan terkuat & tertinggi' },
                                { value: 'HGB (Hak Guna Bangunan)', label: 'HGB (Hak Guna Bangunan)', description: 'Hak mendirikan bangunan di atas tanah' },
                                { value: 'Strata Title / SHMRS', label: 'Strata Title / SHMRS', description: 'Kepemilikan unit apartemen / kondominium' },
                                { value: 'AJB (Akta Jual Beli)', label: 'AJB (Akta Jual Beli)', description: 'Bukti sah transaksi di hadapan PPAT' },
                                { value: 'Girik / Letter C', label: 'Girik / Letter C', description: 'Surat keterangan tanah adat / warisan' },
                                { value: 'Lainnya', label: 'Lainnya', description: 'Status legalitas atau dokumen khusus' }
                              ]}
                              triggerStyle={catalogInvalidInputStyle(productFieldErrors.attr_certificate)}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_certificate} />
                          </div>

                          <div data-field-key="attr_land_area">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Luas Tanah (mÂ²) *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.land_area || ''}
                              onChange={(e) => {
                                updateProductAttribute('land_area', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_land_area');
                              }}
                              placeholder="Contoh: 120"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_land_area) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_land_area} />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Luas Bangunan (mÂ²)
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.building_area || ''}
                              onChange={(e) => updateProductAttribute('building_area', e.target.value)}
                              placeholder="Contoh: 90 (0 jika tanah)"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kamar Tidur (KT)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={productForm.attributes.bedrooms ?? ''}
                              onChange={(e) => updateProductAttribute('bedrooms', parseInt(e.target.value) || 0)}
                              placeholder="Contoh: 3"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kamar Mandi (KM)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={productForm.attributes.bathrooms ?? ''}
                              onChange={(e) => updateProductAttribute('bathrooms', parseInt(e.target.value) || 0)}
                              placeholder="Contoh: 2"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Jumlah Lantai
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.floors || ''}
                              onChange={(e) => updateProductAttribute('floors', e.target.value)}
                              placeholder="Contoh: 2 Lantai"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kapasitas Carport
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.carport || ''}
                              onChange={(e) => updateProductAttribute('carport', e.target.value)}
                              placeholder="Contoh: 2 Mobil"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Daya Listrik
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.electricity || ''}
                              onChange={(e) => updateProductAttribute('electricity', e.target.value)}
                              placeholder="Contoh: 2200 VA"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Sumber Air
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.water_source || ''}
                              onChange={(e) => updateProductAttribute('water_source', e.target.value)}
                              placeholder="Contoh: PDAM / Sumur Bor"
                              style={tabletInputStyle}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Kondisi Perabotan
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.furnishing || 'Semi-Furnished'}
                              onChange={(val) => updateProductAttribute('furnishing', val)}
                              options={[
                                { value: 'Unfurnished (Kosong)', label: 'Unfurnished (Kosong)', description: 'Unit kosong siap diisi perabot sendiri' },
                                { value: 'Semi-Furnished', label: 'Semi-Furnished', description: 'Sudah ada beberapa perabot utama (AC, Kitchen Set)' },
                                { value: 'Fully Furnished (Lengkap)', label: 'Fully Furnished (Lengkap)', description: 'Unit lengkap siap huni / tinggal bawa koper' }
                              ]}
                            />
                          </div>

                          <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Arah Hadap
                            </label>
                            <TabletCustomSelect
                              value={productForm.attributes.facing || 'Timur'}
                              onChange={(val) => updateProductAttribute('facing', val)}
                              options={[
                                { value: 'Utara', label: 'Utara' },
                                { value: 'Selatan', label: 'Selatan' },
                                { value: 'Timur', label: 'Timur (Matahari Pagi)' },
                                { value: 'Barat', label: 'Barat' },
                                { value: 'Timur Laut', label: 'Timur Laut' },
                                { value: 'Tenggara', label: 'Tenggara' },
                                { value: 'Barat Daya', label: 'Barat Daya' },
                                { value: 'Barat Laut', label: 'Barat Laut' },
                                { value: 'Bebas / Fleksibel', label: 'Bebas / Fleksibel' }
                              ]}
                            />
                          </div>

                          <div data-field-key="attr_property_location" style={{ gridColumn: '1 / -1' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                              Lokasi / Wilayah Properti *
                            </label>
                            <input
                              type="text"
                              value={productForm.attributes.property_location || ''}
                              onChange={(e) => {
                                updateProductAttribute('property_location', e.target.value);
                                if (e.target.value.trim()) clearProductFieldError('attr_property_location');
                              }}
                              placeholder="Contoh: BSD City, Serpong, Tangerang Selatan"
                              style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors.attr_property_location) }}
                            />
                            <CatalogFieldError message={productFieldErrors.attr_property_location} />
                          </div>
                        </div>
                      )}
                    </div>

                  {/* 1-10 Photos Manager */}
                  <div
                    data-field-key="photos"
                    style={{
                      padding: '1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: productFieldErrors.photos ? '1px solid #ef4444' : '1px solid var(--border-light)',
                      boxShadow: productFieldErrors.photos ? '0 0 0 3px rgba(239, 68, 68, 0.12)' : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                          <h4 style={{ fontSize: '0.92rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                            {typeConfig.photoLabel}
                          </h4>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.55rem',
                            borderRadius: '999px',
                            backgroundColor: validPhotoCount > 0 ? 'var(--primary-glow)' : 'var(--bg-card)',
                            color: validPhotoCount > 0 ? 'var(--primary)' : 'var(--text-secondary)',
                            border: '1px solid var(--border-light)'
                          }}>
                            {validPhotoCount} / 10 Foto
                          </span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                          {typeConfig.photoHelper}
                        </p>
                      </div>

                      {productPhotos.length < 10 && (
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <label
                            style={{
                              minHeight: '38px',
                              padding: '0.4rem 0.85rem',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              cursor: isBatchUploading ? 'not-allowed' : 'pointer',
                              opacity: isBatchUploading ? 0.7 : 1
                            }}
                            title="Unggah banyak foto sekaligus dari perangkat tablet"
                          >
                            {isBatchUploading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
                            <span>{isBatchUploading ? 'Memproses...' : 'Upload Sekaligus'}</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*"
                              disabled={isBatchUploading}
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                if (e.target.files && e.target.files.length > 0) {
                                  handleBatchPhotoUpload(e.target.files);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleAddPhotoRow}
                            style={{
                              minHeight: '38px',
                              padding: '0.4rem 0.85rem',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              borderRadius: '0.5rem',
                              backgroundColor: 'var(--primary)',
                              color: '#ffffff',
                              border: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              cursor: 'pointer'
                            }}
                          >
                            <Plus size={14} />
                            <span>Tambah Baris</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      {productPhotos.map((imgUrl, index) => (
                        <div
                          key={index}
                          style={{
                            display: 'flex',
                            gap: '0.75rem',
                            alignItems: 'center',
                            backgroundColor: 'var(--bg-card)',
                            padding: '0.65rem 0.85rem',
                            borderRadius: '0.65rem',
                            border: '1px solid var(--border-light)'
                          }}
                        >
                          {/* Role Badge: Sampul vs Foto #{index + 1} */}
                          <div style={{ minWidth: '76px', textAlign: 'center', flexShrink: 0 }}>
                            {index === 0 ? (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                color: 'var(--primary)',
                                backgroundColor: 'var(--primary-glow)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '0.35rem',
                                whiteSpace: 'nowrap'
                              }}>
                                <Star size={11} />
                                <span>Sampul</span>
                              </span>
                            ) : (
                              <span style={{
                                display: 'inline-block',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                color: 'var(--text-secondary)',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                padding: '0.2rem 0.5rem',
                                borderRadius: '0.35rem',
                                whiteSpace: 'nowrap'
                              }}>
                                Foto #{index + 1}
                              </span>
                            )}
                          </div>

                          {/* Thumbnail Preview */}
                          <div style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '0.45rem',
                            overflow: 'hidden',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            position: 'relative'
                          }}>
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={`Preview Foto ${index + 1}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            ) : (
                              <ImageIcon size={18} style={{ color: 'var(--text-muted)' }} />
                            )}
                            {uploadingPhotoIndex === index && (
                              <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <RefreshCw size={14} className="animate-spin" color="#ffffff" />
                              </div>
                            )}
                          </div>

                          {/* URL Input & Single Device Upload Button */}
                          <div style={{ flex: 1, display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                              type="text"
                              placeholder={isPendingBlobUrl(imgUrl) ? 'Foto siap diunggah saat Simpan (atau ganti URL)...' : `Tautan Foto ${index === 0 ? 'Sampul Utama (Wajib) *' : `${index + 1} (Opsional)`}`}
                              value={visibleImageUrlValue(imgUrl)}
                              onChange={(e) => handleUpdateProductPhoto(index, e.target.value)}
                              style={{
                                flex: 1,
                                minHeight: '38px',
                                padding: '0.45rem 0.75rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.84rem',
                                outline: 'none',
                                ...(index === 0 ? catalogInvalidInputStyle(productFieldErrors.photos) : undefined)
                              }}
                            />
                            <label
                              style={{
                                minHeight: '38px',
                                padding: '0 0.85rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap'
                              }}
                              title="Pilih foto dari perangkat tablet"
                            >
                              <Upload size={13} />
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    handleUploadPhotoAtIndex(index, e.target.files[0]);
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                          </div>

                          {/* Delete Row Button */}
                          {productPhotos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePhotoRow(index)}
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: '#ef4444',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0
                              }}
                              title="Hapus baris foto ini"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <CatalogFieldError message={productFieldErrors.photos} />
                  </div>


                  {/* Video Showcase Input */}
                  <div style={{
                    padding: '1.25rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)'
                  }}>
                    <VideoPreviewInput
                      value={productForm.video_url}
                      onChange={(val) => setProductForm(p => ({ ...p, video_url: val }))}
                      label={typeConfig.videoLabel}
                      placeholder={typeConfig.videoPlaceholder}
                    />
                  </div>

                  {/* Marketplace Links (Non-property) */}
                  {productForm.product_type !== 'property' && (
                    <div style={{
                      padding: '1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <h4 style={{ fontSize: '0.88rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                            {productForm.product_type === 'service'
                              ? 'Link Platform Freelance / Pihak Ketiga (Opsional)'
                              : (productForm.product_type === 'food'
                                  ? 'Link Pesan-Antar / Toko Online (Opsional)'
                                  : 'Link Marketplace / Toko Online (Opsional)')}
                          </h4>
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem' }}>
                            {productForm.product_type === 'service'
                              ? 'Tautkan lapak jasa di Fastwork, Projects.co.id, Fiverr, dll.'
                              : (productForm.product_type === 'food'
                                  ? 'Tautkan link pesanan dari GoFood, GrabFood, ShopeeFood, Tokopedia, dll.'
                                  : 'Tautkan link produk spesifik dari Shopee, Tokopedia, TikTok Shop, dll.')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddPurchaseLink}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.4rem 0.85rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            backgroundColor: 'var(--primary-glow)',
                            color: 'var(--primary)',
                            border: '1px solid var(--primary)',
                            borderRadius: '0.45rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Plus size={13} />
                          <span>Tambah Link</span>
                        </button>
                      </div>

                      {productForm.purchase_links.length === 0 ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          Belum ada link eksternal. Klik "Tambah Link" jika Anda menjual produk ini di marketplace lain.
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                          {productForm.purchase_links.map((link, index) => (
                            <div
                              key={index}
                              style={{
                                padding: '0.85rem',
                                border: '1px solid var(--border-light)',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-card)',
                                position: 'relative'
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => handleRemovePurchaseLink(index)}
                                style={{
                                  position: 'absolute',
                                  top: '0.5rem',
                                  right: '0.5rem',
                                  background: 'none',
                                  border: 'none',
                                  color: '#ef4444',
                                  cursor: 'pointer',
                                  padding: '0.25rem'
                                }}
                                title="Hapus Link"
                              >
                                <Trash2 size={14} />
                              </button>

                              <div data-field-key={`purchase_link_platform_${index}`} style={{ marginBottom: '0.5rem', width: '85%' }}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, marginBottom: '0.2rem' }}>
                                  Platform / Toko *
                                </label>
                                <input
                                  type="text"
                                  placeholder={
                                    productForm.product_type === 'service'
                                      ? "Fastwork / Projects.co.id / Fiverr"
                                      : (productForm.product_type === 'food'
                                          ? "GoFood / GrabFood / ShopeeFood / Tokopedia"
                                          : "Shopee / Tokopedia / TikTok Shop")
                                  }
                                  value={link.platform}
                                  onChange={(e) => {
                                    handleUpdatePurchaseLink(index, 'platform', e.target.value);
                                    if (e.target.value.trim()) clearProductFieldError(`purchase_link_platform_${index}`);
                                  }}
                                  style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors[`purchase_link_platform_${index}`]) }}
                                />
                                <CatalogFieldError message={productFieldErrors[`purchase_link_platform_${index}`]} />
                              </div>

                              <div data-field-key={`purchase_link_url_${index}`}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, marginBottom: '0.2rem' }}>
                                  URL Link Pembelian *
                                </label>
                                <input
                                  type="url"
                                  placeholder="https://..."
                                  value={link.url}
                                  onChange={(e) => {
                                    handleUpdatePurchaseLink(index, 'url', e.target.value);
                                    if (e.target.value.trim()) clearProductFieldError(`purchase_link_url_${index}`);
                                  }}
                                  style={{ ...tabletInputStyle, ...catalogInvalidInputStyle(productFieldErrors[`purchase_link_url_${index}`]) }}
                                />
                                <CatalogFieldError message={productFieldErrors[`purchase_link_url_${index}`]} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* WhatsApp & Rekber Syariah Section */}
                  <div style={{
                    padding: '1.25rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}>
                    <div>
                      <h4 style={{ fontSize: '0.88rem', fontWeight: 800, margin: '0 0 0.2rem 0', color: 'var(--text-primary)' }}>
                        {productForm.product_type === 'property'
                          ? 'Kontak & Janji Survey Properti'
                          : (productForm.product_type === 'service'
                              ? 'Opsi Transaksi & Escrow Layanan'
                              : (productForm.product_type === 'food'
                                  ? 'Opsi Transaksi Pesanan Kuliner'
                                  : 'Opsi Transaksi WhatsApp (Per Produk)'))}
                      </h4>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        Atur jalur komunikasi langsung pelanggan dan sistem rekening bersama syariah:
                      </span>
                    </div>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: productForm.product_type === 'property' ? '1fr' : 'repeat(2, minmax(0, 1fr))',
                      gap: '0.85rem'
                    }}>
                      {productForm.product_type !== 'property' && (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '0.85rem 1rem',
                            borderRadius: '0.65rem',
                            border: `1px solid ${productForm.enable_wa_rekber !== false ? 'var(--primary)' : 'var(--border-light)'}`,
                            backgroundColor: productForm.enable_wa_rekber !== false ? 'var(--primary-glow)' : 'var(--bg-card)',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={productForm.enable_wa_rekber !== false}
                            onChange={(e) => {
                              setProductForm(p => ({ ...p, enable_wa_rekber: e.target.checked }));
                              if (inlineStoreWaError) setInlineStoreWaError(null);
                            }}
                            style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer', flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                              {productForm.product_type === 'service'
                                ? 'Rekber Syariah (Escrow Jasa)'
                                : (productForm.product_type === 'food'
                                    ? 'Rekber Syariah (Kuliner & Katering)'
                                    : (productForm.product_type === 'digital'
                                        ? 'Rekber Syariah (Item Digital & Lisensi)'
                                        : (productForm.product_type === 'plant'
                                            ? 'Rekber Syariah (Tanaman & Bibit)'
                                            : (productForm.product_type === 'fauna'
                                                ? 'Rekber Syariah (Satwa & Garansi Hidup)'
                                                : 'Chat WA & Rekber Syariah (Barang Fisik)'))))}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.35 }}>
                              {productForm.product_type === 'service'
                                ? 'Dana ditahan aman di escrow Rekber Syariah hingga pengerjaan tuntas & diverifikasi klien (konfirmasi via WA toko).'
                                : productForm.product_type === 'food'
                                  ? 'Cocok untuk makanan beku, hampers, atau pesanan katering partai besar (konfirmasi via WA toko).'
                                  : productForm.product_type === 'digital'
                                    ? 'Proteksi pembayaran aman hingga tautan unduh atau lisensi resmi diterima pembeli (konfirmasi via WA toko).'
                                    : productForm.product_type === 'plant'
                                      ? 'Proteksi dana pembeli hingga tanaman hias / bibit tiba dalam kondisi segar & sehat (konfirmasi via WA toko).'
                                      : productForm.product_type === 'fauna'
                                        ? 'Proteksi dana pembeli dengan jaminan garansi hidup & kesehatan saat satwa tiba (konfirmasi via WA toko).'
                                        : 'Dana ditahan aman di rekening bersama hingga barang diterima & dicek pembeli (konfirmasi via WA toko).'}
                            </span>
                          </div>
                        </label>
                      )}

                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.75rem',
                          padding: '0.85rem 1rem',
                          borderRadius: '0.65rem',
                          border: `1px solid ${productForm.enable_wa_direct !== false ? 'var(--primary)' : 'var(--border-light)'}`,
                          backgroundColor: productForm.enable_wa_direct !== false ? 'var(--primary-glow)' : 'var(--bg-card)',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={productForm.enable_wa_direct !== false}
                          onChange={(e) => {
                            setProductForm(p => ({ ...p, enable_wa_direct: e.target.checked }));
                            if (inlineStoreWaError) setInlineStoreWaError(null);
                          }}
                          style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: 'var(--primary)', cursor: 'pointer', flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'block', color: 'var(--text-primary)' }}>
                            {productForm.product_type === 'property'
                              ? 'Chat WA (Janji Survey & Konsultasi)'
                              : (productForm.product_type === 'service'
                                  ? 'Chat WA (Konsultasi Langsung)'
                                  : (productForm.product_type === 'food'
                                      ? 'Chat WA (Pesan Antar / Sameday)'
                                      : 'Chat WA (Transaksi Langsung)'))}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block', marginTop: '0.15rem', lineHeight: 1.35 }}>
                            {productForm.product_type === 'food'
                              ? 'Pembeli langsung memesan menu via chat WhatsApp untuk pengiriman instan/sameday.'
                              : 'Izinkan pembeli langsung berkonsultasi via WhatsApp.'}
                          </span>
                        </div>
                      </label>
                    </div>

                    {/* WhatsApp CS Channel Selector / Inline Quick Setup */}
                    {(() => {
                      const hasConfiguredStoreWA = Boolean(storefrontWA?.number?.replace(/\D/g, ''));
                      const activeWALabels = getActiveWAChannelLabels({
                        productType: productForm.product_type,
                        enableWaDirect: productForm.enable_wa_direct,
                        enableWaRekber: productForm.enable_wa_rekber
                      });
                      const waActive = activeWALabels.length > 0;

                      if (!hasConfiguredStoreWA && waActive) {
                        const previewNormalized = normalizeQuickWANumber(inlineStoreWaNumber);
                        return (
                          <div style={{
                            padding: '0.9rem 1.05rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'rgba(245, 158, 11, 0.09)',
                            border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid rgba(245, 158, 11, 0.35)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.6rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                              <AlertTriangle size={17} style={{ color: inlineStoreWaError ? '#ef4444' : '#f59e0b', flexShrink: 0, marginTop: '0.1rem' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Nomor WhatsApp Toko Belum Diatur
                                </div>
                                <p style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0 0', lineHeight: 1.45 }}>
                                  Opsi berikut mengarahkan pembeli ke WhatsApp toko: <strong>{activeWALabels.join(' & ')}</strong>. Isi nomor WhatsApp toko di bawah (otomatis tersimpan ke Profil Toko), atau nonaktifkan seluruh opsi WA jika item hanya memakai tautan marketplace.
                                </p>
                              </div>
                            </div>

                            <div>
                              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
                                Nomor WhatsApp Utama Toko *
                              </label>
                              <input
                                ref={inlineStoreWaInputRef}
                                type="tel"
                                inputMode="numeric"
                                placeholder="Contoh: 081234567890 atau 628123456789"
                                value={inlineStoreWaNumber}
                                onChange={(e) => {
                                  setInlineStoreWaNumber(e.target.value);
                                  if (inlineStoreWaError) setInlineStoreWaError(null);
                                }}
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.6rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  border: inlineStoreWaError ? '1.5px solid #ef4444' : '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.86rem',
                                  boxSizing: 'border-box',
                                  outline: 'none'
                                }}
                              />
                              {previewNormalized && (
                                <div style={{ marginTop: '0.35rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.73rem', fontWeight: 700, color: 'var(--primary)' }}>
                                  <Smartphone size={14} style={{ flexShrink: 0 }} />
                                  <span>Format Publik: {formatPhoneNumber(previewNormalized)}</span>
                                </div>
                              )}
                              {inlineStoreWaError && (
                                <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.74rem', fontWeight: 700, color: '#ef4444', lineHeight: 1.35 }}>
                                  {inlineStoreWaError}
                                </p>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingTop: '0.15rem' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setProductForm(p => ({ ...p, enable_wa_rekber: false, enable_wa_direct: false }));
                                  setInlineStoreWaError(null);
                                }}
                                style={{
                                  minHeight: '40px',
                                  padding: '0.45rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem'
                                }}
                              >
                                <XCircle size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                                <span>Nonaktifkan Semua Opsi WA (Pakai Marketplace Saja)</span>
                              </button>
                            </div>
                          </div>
                        );
                      }

                      if (!hasConfiguredStoreWA && !waActive) {
                        return (
                          <div style={{ padding: '0.75rem 0.95rem', borderRadius: '0.65rem', border: '1px dashed var(--border-light)', backgroundColor: 'var(--bg-card)', fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                            Opsi WhatsApp dimatikan untuk item ini. Pembeli akan diarahkan ke tautan marketplace/platform eksternal yang Anda cantumkan di bawah.
                          </div>
                        );
                      }

                      return (
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <label style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                              <MessageCircle size={15} style={{ color: 'var(--primary)' }} />
                              <span>Tujuan Kontak WhatsApp Item Ini</span>
                            </label>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                              Bawaan: Kontak Utama Toko
                            </span>
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.3 }}>
                            Pilih nomor WhatsApp yang akan menerima pesanan / konsultasi khusus item ini.
                          </span>
                          <div style={{ marginTop: '0.25rem' }}>
                            <TabletCustomSelect
                              value={productForm.whatsapp_contact_id || 'default'}
                              onChange={(val) => setProductForm(p => ({ ...p, whatsapp_contact_id: val }))}
                              options={[
                                {
                                  value: 'default',
                                  label: `[Default] Gunakan Kontak Utama Toko (${storefrontWA?.label || 'Utama'} - ${formatPhoneNumber(storefrontWA?.number || storeSettings.whatsapp_number || '-')})`
                                },
                                ...storeWAContacts
                                  .filter(c => c.id !== storefrontWA?.id)
                                  .map(c => ({
                                    value: c.id,
                                    label: `${c.label || 'CS Khusus'} (${formatPhoneNumber(c.number)})`
                                  }))
                              ]}
                              placeholder="Pilih saluran WhatsApp..."
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Delivery Terms, Warranty / Legal, and Description Textareas */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {typeConfig.warrantyLabel ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
                        <div>
                          <RichTextarea
                            label={typeConfig.deliveryTermsLabel}
                            rows={3}
                            placeholder={typeConfig.deliveryTermsPlaceholder}
                            value={productForm.shipping_terms}
                            onChange={(val) => setProductForm(p => ({ ...p, shipping_terms: val }))}
                          />
                        </div>
                        <div>
                          <RichTextarea
                            label={typeConfig.warrantyLabel}
                            rows={3}
                            placeholder={typeConfig.warrantyPlaceholder}
                            value={productForm.warranty_info}
                            onChange={(val) => setProductForm(p => ({ ...p, warranty_info: val }))}
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <RichTextarea
                          label={typeConfig.deliveryTermsLabel}
                          rows={3}
                          placeholder={typeConfig.deliveryTermsPlaceholder}
                          value={productForm.shipping_terms}
                          onChange={(val) => setProductForm(p => ({ ...p, shipping_terms: val }))}
                        />
                      </div>
                    )}

                    <div>
                      <RichTextarea
                        fieldKey="description"
                        label={typeConfig.descLabel}
                        rows={5}
                        placeholder={typeConfig.descPlaceholder}
                        required={true}
                        error={productFieldErrors.description}
                        value={productForm.description}
                        onChange={(val) => {
                          setProductForm(p => ({ ...p, description: val }));
                          clearProductFieldError('description');
                        }}
                        showZenFullscreen={true}
                      />
                    </div>

                    {/* Status Publikasi / Arsip Produk */}
                    <div style={{ padding: '1rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.65rem', color: 'var(--text-primary)' }}>
                        <Archive size={14} style={{ color: 'var(--primary)' }} />
                        <span>Status Publikasi Katalog</span>
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem',
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.5rem',
                            border: productForm.is_active !== false ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                            backgroundColor: productForm.is_active !== false ? 'var(--primary-glow)' : 'transparent',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="radio"
                            name="tablet_is_active_status"
                            checked={productForm.is_active !== false}
                            onChange={() => setProductForm(p => ({ ...p, is_active: true }))}
                            style={{ marginTop: '2px' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text-primary)' }}>Publikasi Aktif</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Tampil di etalase & dapat dilihat pembeli</div>
                          </div>
                        </label>

                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem',
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.5rem',
                            border: productForm.is_active === false ? '1px solid #f59e0b' : '1px solid var(--border-light)',
                            backgroundColor: productForm.is_active === false ? 'rgba(245, 158, 11, 0.08)' : 'transparent',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="radio"
                            name="tablet_is_active_status"
                            checked={productForm.is_active === false}
                            onChange={() => setProductForm(p => ({ ...p, is_active: false }))}
                            style={{ marginTop: '2px' }}
                          />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#f59e0b' }}>Arsipkan Sementara</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>Sembunyikan dari pembeli (data tetap tersimpan)</div>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>

                    </div>

                    {/* 3. STICKY FOOTER ACTION BAR (TIDAK IKUT TERSCROLL) */}
                    <div style={{
                      padding: '1rem 1.5rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      gap: '0.75rem',
                      flexShrink: 0
                    }}>
                      <button
                        type="button"
                        id="btn-batal-form-produk"
                        data-testid="btn-batal-form-produk"
                        onClick={() => {
                          setSelectedProductId(null);
                          setIsSelectingProductType(false);
                          try {
                            const url = new URL(window.location.href);
                            url.searchParams.delete('action');
                            url.searchParams.delete('id');
                            url.searchParams.delete('type');
                            url.searchParams.delete('catalog_type');
                            window.history.replaceState({ tab: 'items' }, '', url.toString());
                          } catch {}
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.25rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border-light)',
                          fontWeight: 600,
                          fontSize: '0.88rem',
                          cursor: 'pointer'
                        }}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        id="btn-simpan-produk"
                        data-testid="btn-simpan-produk"
                        disabled={saving}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.75rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--primary)',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          cursor: saving ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <Save size={16} />
                        {saving
                          ? 'Menyimpan...'
                          : selectedProductId === 'new'
                            ? 'Terbitkan Item'
                            : editingModerationMeta?.status === 'needs_fix'
                              ? 'Simpan & Ajukan Tinjauan Ulang'
                              : 'Simpan Perubahan'}
                      </button>
                    </div>
                  </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* =========================================================================
          PRODUCT DETAIL PREVIEW MODAL (PUBLIC-LIKE PREVIEW CARD FOR TABLET)
          ========================================================================= */}
      {previewProduct && (() => {
        const prod = previewProduct;
        const pType = (prod.product_type || 'physical') as ItemCategoryType;
        const activeTypeDef = CATALOG_TYPE_OPTIONS.find(t => t.id === pType) || CATALOG_TYPE_OPTIONS[0];
        const ActiveTypeIcon = activeTypeDef.icon;

        // Collect all images (main image + gallery + detailed_info)
        const images: string[] = [];
        if (prod.image_url) images.push(prod.image_url);
        if (Array.isArray(prod.gallery_images)) {
          prod.gallery_images.forEach((img: string) => {
            if (img && !images.includes(img)) images.push(img);
          });
        }
        if (Array.isArray(prod.detailed_info?.images)) {
          prod.detailed_info.images.forEach((img: string) => {
            if (img && !images.includes(img)) images.push(img);
          });
        }
        const displayImages = images.length > 0 ? images : [DEFAULT_PRODUCT_PLACEHOLDER];
        const currentActiveImg = displayImages[previewImageIndex] || displayImages[0];

        // Unit calculation
        let unit = 'Pcs';
        switch (pType) {
          case 'food': unit = 'Porsi'; break;
          case 'service': unit = 'Sesi'; break;
          case 'digital': unit = 'Lisensi'; break;
          case 'property': unit = 'Unit'; break;
          case 'fauna': unit = 'Ekor'; break;
          case 'plant': unit = 'Pot'; break;
          default: unit = 'Pcs';
        }

        // WhatsApp Channel resolution
        const targetWAContact = storeWAContacts.find(c => c.id === prod.whatsapp_contact_id) || storefrontWA;

        // Specifications row helper
        const renderSpecRow = (label: string, value: any, isHighlight: boolean = false) => {
          if (value === null || value === undefined) return null;
          if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'none') return null;
          }
          return (
            <div
              key={label}
              style={{
                display: 'grid',
                gridTemplateColumns: '140px 1fr',
                gap: '0.75rem',
                alignItems: 'baseline',
                padding: '0.55rem 0',
                borderBottom: '1px solid var(--border-light)',
                fontSize: '0.82rem',
                lineHeight: 1.4
              }}
            >
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{label}</span>
              <span style={{
                fontWeight: 700,
                color: isHighlight ? 'var(--primary)' : 'var(--text-primary)',
                textAlign: 'right',
                wordBreak: 'break-word'
              }}>
                {value}
              </span>
            </div>
          );
        };

        const renderSpecsContent = () => {
          const attrs = prod.attributes || {};
          const minOrder = prod.min_order || attrs.min_order || 1;
          const maxOrder = prod.max_order || attrs.max_order;

          switch (pType) {
            case 'plant':
              return (
                <>
                  {renderSpecRow('Kategori Tanaman', prod.class)}
                  {renderSpecRow('Nama Botani', prod.scientific_name)}
                  {renderSpecRow('Kebutuhan Cahaya', attrs.sunlight || attrs.light_requirement, true)}
                  {renderSpecRow('Penyiraman', attrs.watering || attrs.watering_frequency)}
                  {renderSpecRow('Media Tanam', attrs.planting_medium || attrs.growing_media)}
                  {renderSpecRow('Ukuran / Tinggi', attrs.plant_size)}
                  {renderSpecRow('Legalitas', attrs.protection_status || attrs.plant_legality)}
                  {renderSpecRow('Kondisi Pengiriman', attrs.delivery_condition || attrs.ship_condition)}
                  {renderSpecRow('Minimal Pemesanan', `${minOrder} ${unit}`)}
                  {maxOrder && renderSpecRow('Maksimal Pemesanan', `${maxOrder} ${unit}`)}
                </>
              );
            case 'property':
              return (
                <>
                  {renderSpecRow('Tipe Transaksi', attrs.transaction_type || 'Dijual', true)}
                  {renderSpecRow('Tipe Properti', prod.class || attrs.property_type)}
                  {renderSpecRow('Sertifikat / Legalitas', attrs.certificate)}
                  {attrs.land_area && renderSpecRow('Luas Tanah (LT)', `${attrs.land_area} mÂ²`)}
                  {attrs.building_area && renderSpecRow('Luas Bangunan (LB)', `${attrs.building_area} mÂ²`)}
                  {attrs.bedrooms && renderSpecRow('Kamar Tidur (KT)', `${attrs.bedrooms}`)}
                  {attrs.bathrooms && renderSpecRow('Kamar Mandi (KM)', `${attrs.bathrooms}`)}
                  {attrs.floors && renderSpecRow('Jumlah Lantai', attrs.floors)}
                  {attrs.electricity && renderSpecRow('Daya Listrik', attrs.electricity)}
                  {attrs.water_source && renderSpecRow('Sumber Air', attrs.water_source)}
                  {attrs.furnishing && renderSpecRow('Kondisi Furnitur', attrs.furnishing)}
                  {attrs.facing && renderSpecRow('Arah Hadap', attrs.facing)}
                  {renderSpecRow('Lokasi / Wilayah', attrs.property_location || prod.habitat)}
                  {minOrder > 1 && renderSpecRow('Minimal Unit', `${minOrder} Unit`)}
                  {maxOrder && renderSpecRow('Maksimal Unit', `${maxOrder} Unit`)}
                </>
              );
            case 'food':
              return (
                <>
                  {renderSpecRow('Kategori Menu', prod.class)}
                  {renderSpecRow('Status Halal', attrs.halal_status, true)}
                  {renderSpecRow('Pilihan Varian / Rasa', attrs.variant)}
                  {renderSpecRow('Tingkat Kepedasan', attrs.spiciness_level)}
                  {renderSpecRow('Suhu Penyajian', attrs.serving_temperature)}
                  {renderSpecRow('Ketahanan Simpan', attrs.shelf_life)}
                  {renderSpecRow('Minimal Pesanan', `${minOrder} ${unit}`)}
                  {maxOrder && renderSpecRow('Maksimal Pesanan', `${maxOrder} ${unit}`)}
                </>
              );
            case 'service':
              return (
                <>
                  {renderSpecRow('Kategori Layanan', prod.class)}
                  {renderSpecRow('Durasi Layanan', attrs.duration, true)}
                  {renderSpecRow('Lokasi Pelaksanaan', attrs.service_location)}
                  {renderSpecRow('Cakupan Wilayah', attrs.service_coverage)}
                  {renderSpecRow('Minimal Order', `${minOrder} ${unit}`)}
                  {maxOrder && renderSpecRow('Maksimal Order', `${maxOrder} ${unit}`)}
                </>
              );
            case 'digital':
              return (
                <>
                  {renderSpecRow('Kategori Berkas', prod.class)}
                  {renderSpecRow('Format Berkas', attrs.file_format, true)}
                  {renderSpecRow('Ukuran Berkas', attrs.file_size)}
                  {renderSpecRow('Tipe Lisensi', attrs.license_type)}
                  {renderSpecRow('Masa Berlaku', attrs.validity_period)}
                  {renderSpecRow('Versi / Rilis', attrs.version)}
                  {minOrder > 1 && renderSpecRow('Minimal Pembelian', `${minOrder} ${unit}`)}
                  {maxOrder && renderSpecRow('Maksimal Pembelian', `${maxOrder} ${unit}`)}
                </>
              );
            case 'fauna':
              return (
                <>
                  {renderSpecRow('Kategori Satwa', prod.class)}
                  {renderSpecRow('Nama Ilmiah', prod.scientific_name)}
                  {renderSpecRow('Habitat Asal', attrs.habitat || prod.habitat, true)}
                  {renderSpecRow('Pola Pakan', attrs.diet || prod.diet)}
                  {renderSpecRow('Masa Hidup', prod.detailed_info?.lifespan || attrs.lifespan)}
                  {renderSpecRow('Bobot Rata-rata', prod.detailed_info?.weight || attrs.weight)}
                  {renderSpecRow('Minimal Pemesanan', `${minOrder} ${unit}`)}
                  {maxOrder && renderSpecRow('Maksimal Pemesanan', `${maxOrder} ${unit}`)}
                </>
              );
            case 'physical':
            default:
              return (
                <>
                  {renderSpecRow('Kategori Item', prod.class)}
                  {renderSpecRow('Kondisi Barang', attrs.condition || 'Baru')}
                  {attrs.weight && renderSpecRow('Berat Item', `${attrs.weight} Gram`)}
                  {renderSpecRow('Merek / Brand', attrs.brand)}
                  {renderSpecRow('Varian / Opsi', attrs.variant)}
                  {renderSpecRow('Minimal Beli', `${minOrder} ${unit}`)}
                  {maxOrder && renderSpecRow('Maksimal Beli', `${maxOrder} ${unit}`)}
                </>
              );
          }
        };

        const shippingCoverage = prod.detailed_info?.shipping_coverage || prod.shipping_coverage;
        const shippingTerms = prod.detailed_info?.shipping_terms || prod.shipping_terms;
        const warrantyInfo = prod.detailed_info?.warranty_info || prod.warranty_info;

        return (
          <div
            className="modal-overlay"
            onClick={handleCloseProductDetail}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9998,
              backgroundColor: 'rgba(0, 0, 0, 0.75)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '780px',
                width: '100%',
                maxHeight: '92vh',
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1.25rem',
                border: '1px solid var(--border-light)',
                boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              {/* Header */}
              <div style={{
                padding: '1rem 1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)'
                  }}>
                    <ActiveTypeIcon size={13} style={{ color: 'var(--primary)' }} />
                    <span>{activeTypeDef.name}</span>
                  </span>

                  {prod.is_active === false ? (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      color: '#f59e0b',
                      border: '1px solid rgba(245, 158, 11, 0.3)'
                    }}>
                      <Archive size={12} />
                      <span>Diarsipkan</span>
                    </span>
                  ) : (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.3)'
                    }}>
                      <CheckCircle2 size={12} />
                      <span>Aktif di Toko</span>
                    </span>
                  )}
                </div>

                {/* Close Button */}
                <button
                  type="button"
                  id="btn-close-detail-preview"
                  data-testid="btn-close-detail-preview"
                  onClick={handleCloseProductDetail}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  title="Tutup Pratinjau Detail"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Body */}
              <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}>
                {/* Visual + Core Info */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(240px, 280px) 1fr',
                  gap: '1.25rem',
                  alignItems: 'start'
                }}>
                  {/* Photo Gallery Column */}
                  <div>
                    <div
                      onClick={() => {
                        if (adminDetailSwipedRef.current) {
                          adminDetailSwipedRef.current = false;
                          return;
                        }
                        setShowPreviewLightbox(true);
                      }}
                      onTouchStart={(e) => {
                        if (displayImages.length <= 1) return;
                        const touch = e.touches[0];
                        adminDetailTouchStartRef.current = {
                          x: touch.clientX,
                          y: touch.clientY,
                          time: Date.now()
                        };
                        adminDetailSwipedRef.current = false;
                        setIsAdminDetailDragging(true);
                      }}
                      onTouchMove={(e) => {
                        if (!adminDetailTouchStartRef.current || displayImages.length <= 1) return;
                        const touch = e.touches[0];
                        const deltaX = touch.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = touch.clientY - adminDetailTouchStartRef.current.y;
                        if (Math.abs(deltaX) > 10 && Math.abs(deltaX) > Math.abs(deltaY)) {
                          adminDetailSwipedRef.current = true;
                          setAdminDetailDragOffset(deltaX * 0.45);
                        }
                      }}
                      onTouchEnd={(e) => {
                        if (!adminDetailTouchStartRef.current || displayImages.length <= 1) {
                          setAdminDetailDragOffset(0);
                          setIsAdminDetailDragging(false);
                          adminDetailTouchStartRef.current = null;
                          return;
                        }
                        const touch = e.changedTouches[0];
                        const deltaX = touch.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = touch.clientY - adminDetailTouchStartRef.current.y;
                        const deltaTime = Date.now() - adminDetailTouchStartRef.current.time;
                        const isSwipe = (Math.abs(deltaX) > 35 && deltaTime < 600) || Math.abs(deltaX) > 80;

                        if (isSwipe && Math.abs(deltaX) > Math.abs(deltaY)) {
                          if (deltaX < 0 && previewImageIndex < displayImages.length - 1) {
                            setPreviewImageIndex(prev => prev + 1);
                          } else if (deltaX > 0 && previewImageIndex > 0) {
                            setPreviewImageIndex(prev => prev - 1);
                          }
                        }
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                        setTimeout(() => {
                          adminDetailSwipedRef.current = false;
                        }, 50);
                      }}
                      onTouchCancel={() => {
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                      }}
                      onMouseDown={(e) => {
                        if (displayImages.length <= 1) return;
                        adminDetailTouchStartRef.current = {
                          x: e.clientX,
                          y: e.clientY,
                          time: Date.now()
                        };
                        adminDetailSwipedRef.current = false;
                        setIsAdminDetailDragging(true);
                      }}
                      onMouseMove={(e) => {
                        if (!adminDetailTouchStartRef.current || !isAdminDetailDragging || displayImages.length <= 1) return;
                        const deltaX = e.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = e.clientY - adminDetailTouchStartRef.current.y;
                        if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
                          adminDetailSwipedRef.current = true;
                          setAdminDetailDragOffset(deltaX * 0.45);
                        }
                      }}
                      onMouseUp={(e) => {
                        if (!adminDetailTouchStartRef.current || displayImages.length <= 1) {
                          setAdminDetailDragOffset(0);
                          setIsAdminDetailDragging(false);
                          adminDetailTouchStartRef.current = null;
                          return;
                        }
                        const deltaX = e.clientX - adminDetailTouchStartRef.current.x;
                        const deltaY = e.clientY - adminDetailTouchStartRef.current.y;
                        const deltaTime = Date.now() - adminDetailTouchStartRef.current.time;
                        const isSwipe = (Math.abs(deltaX) > 35 && deltaTime < 600) || Math.abs(deltaX) > 80;

                        if (isSwipe && Math.abs(deltaX) > Math.abs(deltaY)) {
                          if (deltaX < 0 && previewImageIndex < displayImages.length - 1) {
                            setPreviewImageIndex(prev => prev + 1);
                          } else if (deltaX > 0 && previewImageIndex > 0) {
                            setPreviewImageIndex(prev => prev - 1);
                          }
                        }
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                        setTimeout(() => {
                          adminDetailSwipedRef.current = false;
                        }, 50);
                      }}
                      onMouseLeave={() => {
                        setAdminDetailDragOffset(0);
                        setIsAdminDetailDragging(false);
                        adminDetailTouchStartRef.current = null;
                      }}
                      style={{
                        width: '100%',
                        aspectRatio: '1/1',
                        borderRadius: '0.85rem',
                        overflow: 'hidden',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        position: 'relative',
                        cursor: 'zoom-in',
                        touchAction: 'pan-y',
                        userSelect: 'none'
                      }}
                      title="Geser ke samping untuk ganti foto atau klik untuk perbesar"
                    >
                      <img
                        src={currentActiveImg}
                        alt={prod.name}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          transform: adminDetailDragOffset !== 0 ? `translateX(${adminDetailDragOffset}px)` : 'none',
                          transition: isAdminDetailDragging ? 'none' : 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
                          pointerEvents: 'none'
                        }}
                      />

                      {/* Chevrons for Fast Navigation */}
                      {displayImages.length > 1 && previewImageIndex > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImageIndex(prev => Math.max(0, prev - 1));
                          }}
                          style={{
                            position: 'absolute',
                            left: '0.5rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.55)',
                            backdropFilter: 'blur(4px)',
                            color: '#ffffff',
                            border: '1px solid rgba(255,255,255,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 3
                          }}
                          title="Foto Sebelumnya"
                        >
                          <ChevronLeft size={18} />
                        </button>
                      )}

                      {displayImages.length > 1 && previewImageIndex < displayImages.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImageIndex(prev => Math.min(displayImages.length - 1, prev + 1));
                          }}
                          style={{
                            position: 'absolute',
                            right: '0.5rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.55)',
                            backdropFilter: 'blur(4px)',
                            color: '#ffffff',
                            border: '1px solid rgba(255,255,255,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 3
                          }}
                          title="Foto Berikutnya"
                        >
                          <ChevronRight size={18} />
                        </button>
                      )}

                      {/* Image Counter Badge if > 1 images */}
                      {displayImages.length > 1 && (
                        <div style={{
                          position: 'absolute',
                          top: '0.65rem',
                          left: '0.65rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '0.4rem',
                          backgroundColor: 'rgba(0, 0, 0, 0.65)',
                          backdropFilter: 'blur(4px)',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          zIndex: 2
                        }}>
                          {previewImageIndex + 1} / {displayImages.length}
                        </div>
                      )}

                      {/* Bottom-Right Zoom & Swipe Hint Badge */}
                      <div style={{
                        position: 'absolute',
                        bottom: '0.65rem',
                        right: '0.65rem',
                        padding: '0.28rem 0.6rem',
                        borderRadius: '0.45rem',
                        backgroundColor: 'rgba(0, 0, 0, 0.75)',
                        backdropFilter: 'blur(4px)',
                        color: '#ffffff',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                        zIndex: 2
                      }}>
                        <ZoomIn size={12} />
                        <span>{displayImages.length > 1 ? 'Geser foto atau perbesar' : 'Perbesar'}</span>
                      </div>

                      {prod.is_active === false && (
                        <div style={{
                          position: 'absolute',
                          top: '0.6rem',
                          right: '0.6rem',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '0.4rem',
                          backgroundColor: 'rgba(245, 158, 11, 0.95)',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          zIndex: 2
                        }}>
                          Diarsipkan
                        </div>
                      )}
                    </div>

                    {/* Thumbnail Strip if >1 images */}
                    {displayImages.length > 1 && (
                      <div style={{
                        display: 'flex',
                        gap: '0.4rem',
                        marginTop: '0.65rem',
                        overflowX: 'auto',
                        paddingBottom: '0.25rem'
                      }}>
                        {displayImages.map((imgUrl, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPreviewImageIndex(idx)}
                            style={{
                              width: '48px',
                              height: '48px',
                              padding: 0,
                              borderRadius: '0.45rem',
                              overflow: 'hidden',
                              border: previewImageIndex === idx ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                              opacity: previewImageIndex === idx ? 1 : 0.65,
                              flexShrink: 0,
                              cursor: 'pointer',
                              backgroundColor: 'transparent'
                            }}
                          >
                            <img src={imgUrl} alt={`Thumbnail ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Core Info Column */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        {prod.class || 'Kategori Umum'}
                      </span>
                      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.25rem 0 0 0', lineHeight: 1.3 }}>
                        {prod.name}
                      </h2>
                      {(pType === 'fauna' || pType === 'plant') && prod.scientific_name && (
                        <span style={{ fontStyle: 'italic', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          {prod.scientific_name}
                        </span>
                      )}
                    </div>

                    {/* Price */}
                    <div style={{
                      fontSize: '1.65rem',
                      fontWeight: 900,
                      color: 'var(--primary)',
                      letterSpacing: '-0.02em'
                    }}>
                      {formatCatalogPrice(prod.price)}
                    </div>

                    {/* Stock & Availability pill */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.3rem 0.7rem',
                        borderRadius: '0.5rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)'
                      }}>
                        <Package size={13} style={{ color: 'var(--text-secondary)' }} />
                        <span>
                          {prod.stock !== undefined && prod.stock !== null
                            ? `Stok: ${prod.stock} ${unit}`
                            : (prod.conservation_status || 'Tersedia')}
                        </span>
                      </span>

                      {prod.min_order && Number(prod.min_order) > 1 && (
                        <span style={{
                          padding: '0.3rem 0.7rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: 'var(--text-secondary)'
                        }}>
                          Min. Order: {prod.min_order} {unit}
                        </span>
                      )}
                    </div>

                    {/* CS WhatsApp Channel Indicator */}
                    <div style={{
                      marginTop: '0.25rem',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '0.6rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.78rem'
                    }}>
                      <MessageCircle size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Kontak WhatsApp: <strong style={{ color: 'var(--text-primary)' }}>{targetWAContact?.label || 'CS Utama'} ({formatPhoneNumber(targetWAContact?.number || storeSettings.whatsapp_number || '-')})</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Specifications Box */}
                <div>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                    Spesifikasi Detail Item
                  </h4>
                  <div style={{
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.75rem',
                    padding: '0.2rem 1rem'
                  }}>
                    {renderSpecsContent()}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                    Deskripsi Item
                  </h4>
                  <div style={{
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                    padding: '0.85rem 1rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)'
                  }}>
                    {prod.description ? (
                      <FormattedText text={prod.description} />
                    ) : (
                      <span style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>Belum ada deskripsi rincian untuk item ini.</span>
                    )}
                  </div>
                </div>

                {/* Shipping & Warranty if available */}
                {(shippingCoverage || shippingTerms || warrantyInfo) && (
                  <div>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 700, margin: '0 0 0.5rem 0', color: 'var(--text-primary)' }}>
                      Ketentuan Pengiriman &amp; Garansi
                    </h4>
                    <div style={{
                      padding: '0.85rem 1rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      fontSize: '0.8rem'
                    }}>
                      {shippingCoverage && (
                        <div><strong style={{ color: 'var(--text-primary)' }}>Cakupan Pengiriman:</strong> {shippingCoverage}</div>
                      )}
                      {shippingTerms && (
                        <div><strong style={{ color: 'var(--text-primary)' }}>Ketentuan Pengiriman:</strong> {shippingTerms}</div>
                      )}
                      {warrantyInfo && (
                        <div><strong style={{ color: 'var(--text-primary)' }}>Garansi:</strong> {warrantyInfo}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div style={{
                padding: '1rem 1.5rem',
                borderTop: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                {/* Tombol Hapus */}
                <button
                  type="button"
                  id="btn-hapus-dari-preview"
                  data-testid="btn-hapus-dari-preview"
                  onClick={() => {
                    const targetId = prod.id;
                    handleCloseProductDetail();
                    handleDeleteProduct(targetId);
                  }}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.65rem',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    color: '#ef4444',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  title="Hapus item ini dari katalog"
                >
                  <Trash2 size={16} />
                  <span>Hapus</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {/* Tombol Tutup */}
                  <button
                    type="button"
                    id="btn-tutup-detail-preview"
                    data-testid="btn-tutup-detail-preview"
                    onClick={handleCloseProductDetail}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-light)',
                      fontWeight: 600,
                      fontSize: '0.86rem',
                      cursor: 'pointer'
                    }}
                  >
                    Tutup
                  </button>

                  {/* Tombol Arsipkan / Aktifkan */}
                  <button
                    type="button"
                    id="btn-arsip-dari-preview"
                    data-testid="btn-arsip-dari-preview"
                    disabled={storeSettings?.is_paused}
                    onClick={() => {
                      const curActive = prod.is_active !== false;
                      openArchiveConfirmModal(prod, !curActive);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.25rem',
                      borderRadius: '0.65rem',
                      backgroundColor: prod.is_active !== false ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                      color: prod.is_active !== false ? '#d97706' : '#10b981',
                      border: `1px solid ${prod.is_active !== false ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: storeSettings?.is_paused ? 'not-allowed' : 'pointer',
                      opacity: storeSettings?.is_paused ? 0.5 : 1,
                      transition: 'all 0.15s ease'
                    }}
                    title={storeSettings?.is_paused ? 'Toko sedang dibekukan sementara' : (prod.is_active !== false ? 'Arsipkan produk ini dari katalog' : 'Aktifkan kembali produk ini ke katalog')}
                  >
                    {prod.is_active !== false ? (
                      <>
                        <Archive size={16} />
                        <span>Arsipkan</span>
                      </>
                    ) : (
                      <>
                        <Eye size={16} />
                        <span>Aktifkan</span>
                      </>
                    )}
                  </button>

                  {/* Tombol Edit Data */}
                  <button
                    type="button"
                    id="btn-edit-dari-preview"
                    data-testid="btn-edit-dari-preview"
                    onClick={() => {
                      handleCloseProductDetail();
                      handleSelectProduct(prod);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.55rem 1.5rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.15)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Edit3 size={16} />
                    <span>Edit Data</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* DEDICATED PRODUCT IMAGE FULLSCREEN LIGHTBOX (Interactive Zoom & Pan) */}
      {previewProduct && (
        <TabletImageLightbox
          isOpen={showPreviewLightbox}
          images={(() => {
            const prod = previewProduct;
            const list: string[] = [];
            if (prod.image_url) list.push(prod.image_url);
            if (Array.isArray(prod.gallery_images)) {
              prod.gallery_images.forEach((img: string) => {
                if (img && !list.includes(img)) list.push(img);
              });
            }
            if (Array.isArray(prod.detailed_info?.images)) {
              prod.detailed_info.images.forEach((img: string) => {
                if (img && !list.includes(img)) list.push(img);
              });
            }
            return list.length > 0 ? list : [DEFAULT_PRODUCT_PLACEHOLDER];
          })()}
          initialIndex={previewImageIndex}
          productName={previewProduct.name}
          onClose={() => setShowPreviewLightbox(false)}
        />
      )}

      {/* ARCHIVE / ACTIVATE CONFIRMATION MODAL */}
      {archiveConfirmModal && (() => {
        const item = archiveConfirmModal.item;
        const targetActive = archiveConfirmModal.targetActive;
        const maxActive = quota?.max_items ?? 15;
        const currentActive = quota?.active_items_count ?? products.filter(p => p.is_active !== false).length;
        const isQuotaExceeded = targetActive && maxActive !== -1 && currentActive >= maxActive;

        return (
          <div
            className="modal-overlay"
            onClick={() => setArchiveConfirmModal(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: 'rgba(0, 0, 0, 0.75)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '460px',
                width: '92%',
                padding: '1.75rem',
                borderRadius: '1.25rem',
                border: targetActive ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                backgroundColor: 'var(--bg-card)',
                position: 'relative',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.85)'
              }}
            >
              <button
                type="button"
                onClick={() => setArchiveConfirmModal(null)}
                style={{
                  position: 'absolute',
                  top: '1rem',
                  right: '1rem',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%'
                }}
              >
                <X size={18} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.1rem' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  backgroundColor: isQuotaExceeded ? 'rgba(239, 68, 68, 0.12)' : (targetActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)'),
                  color: isQuotaExceeded ? '#ef4444' : (targetActive ? '#10b981' : '#f59e0b')
                }}>
                  {isQuotaExceeded ? <AlertTriangle size={24} /> : (targetActive ? <CheckCircle2 size={24} /> : <Archive size={24} />)}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    {isQuotaExceeded 
                      ? 'Kuota Item Aktif Penuh'
                      : (targetActive ? 'Aktifkan Item ke Katalog?' : 'Arsipkan Item Ini?')}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {item.name}
                  </span>
                </div>
              </div>

              {isQuotaExceeded ? (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  marginBottom: '1.35rem'
                }}>
                  Batas item katalog aktif untuk paket <strong>{quota?.plan?.name || 'Anda'}</strong> ({maxActive} item) telah tercapai ({currentActive}/{maxActive} item aktif). Silakan upgrade ke paket Pro atau arsipkan item lain untuk mengaktifkan item ini.
                </div>
              ) : (
                <div style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.65rem',
                  backgroundColor: targetActive ? 'rgba(16, 185, 129, 0.05)' : 'rgba(245, 158, 11, 0.05)',
                  border: targetActive ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(245, 158, 11, 0.2)',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  marginBottom: '1.35rem'
                }}>
                  {targetActive
                    ? 'Item ini akan kembali ditampilkan di etalase publik dan dapat dilihat maupun dipesan oleh calon pembeli.'
                    : 'Item ini akan disembunyikan dari etalase toko tanpa menghapus data produk atau foto yang tersimpan.'}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={() => setArchiveConfirmModal(null)}
                  style={{
                    minHeight: '44px',
                    padding: '0.5rem 1.15rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  Batal
                </button>

                {isQuotaExceeded ? (
                  <button
                    type="button"
                    onClick={() => {
                      setArchiveConfirmModal(null);
                      setIsSubModalOpen(true);
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 1.25rem',
                      borderRadius: '0.55rem',
                      border: 'none',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Sparkles size={14} style={{ flexShrink: 0 }} />
                    <span>Upgrade Paket</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConfirmArchiveToggle}
                    style={{
                      minHeight: '44px',
                      padding: '0.5rem 1.25rem',
                      borderRadius: '0.55rem',
                      border: 'none',
                      backgroundColor: targetActive ? '#10b981' : '#f59e0b',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    {targetActive ? 'Ya, Aktifkan' : 'Ya, Arsipkan'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  )}

        {/* ===================================================================
            TAB 2: KATEGORI ETALASE (Category Taxonomy Manager - Desktop Parity)
            =================================================================== */}
        {activeTab === 'categories' && (() => {
          const activeCategories = getCategoryOptionsForType(masterCategoryContextTab);
          const defaultList = DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab] || [];
          const systemCategories = activeCategories.filter(c => defaultList.includes(c));
          const customCategories = activeCategories.filter(c => !defaultList.includes(c));
          const defaultCount = systemCategories.length;
          const customCount = customCategories.length;
          const activeTypeDef = MASTER_CATEGORY_DEFINITIONS.find(t => t.id === masterCategoryContextTab) || MASTER_CATEGORY_DEFINITIONS[0];
          const ActiveTypeIcon = activeTypeDef.icon;

          return (
            <div style={{
              height: '100vh',
              overflowY: 'auto',
              padding: isNarrowScreen || isNavExpanded ? '1rem 1.15rem 5rem 1.15rem' : '1.5rem 2rem 5rem 2rem',
              maxWidth: '1040px',
              margin: '0 auto',
              width: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              transition: 'padding 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
            }}>
              {/* 1. Header & Stats Card */}
              <div style={{
                padding: '1.25rem 1.5rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: '0.85rem'
              }}>
                <div style={{ minWidth: '240px', flex: 1 }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Package size={22} style={{ color: 'var(--primary)' }} />
                    Master Kategori Etalase
                  </h2>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.35rem 0 0 0', lineHeight: 1.45 }}>
                    Pilih spesialisasi katalog di bawah untuk mengelola taksonomi etalase toko Anda secara instan tanpa berpindah halaman.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    padding: '0.3rem 0.65rem',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-deep)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-light)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <Lock size={12} strokeWidth={2.2} /> {defaultCount} Standar Terkunci
                  </span>
                  {customCount > 0 && (
                    <span style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '0.3rem 0.65rem',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.25)'
                    }}>
                      +{customCount} Kustom
                    </span>
                  )}
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    padding: '0.3rem 0.75rem',
                    borderRadius: '6px',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff'
                  }}>
                    Total {activeCategories.length} Kategori
                  </span>
                </div>
              </div>

              {/* 2. Direct Context Switcher Pills (Tablet Ergonomics: Touch Target >= 44px, Fixed Aspect Ratio Icon Badges) */}
              <div style={{
                position: 'relative',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: 'var(--bg-deep)',
                  padding: '0.35rem',
                  borderRadius: '0.85rem',
                  border: '1px solid var(--border-light)',
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'none',
                  boxSizing: 'border-box'
                }}>
                  {MASTER_CATEGORY_DEFINITIONS.map(tab => {
                    const isSelected = masterCategoryContextTab === tab.id;
                    const TabIcon = tab.icon;
                    const opts = getCategoryOptionsForType(tab.id);

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMasterCategoryContextTab(tab.id)}
                        style={{
                          minHeight: '44px',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.82rem',
                          fontWeight: isSelected ? 800 : 600,
                          whiteSpace: 'nowrap',
                          flex: '0 0 auto',
                          flexShrink: 0,
                          border: isSelected ? `1.5px solid ${tab.color}` : '1px solid transparent',
                          backgroundColor: isSelected ? tab.color : 'transparent',
                          color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.55rem',
                          transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                          boxShadow: isSelected ? `0 2px 10px ${tab.color}35` : 'none',
                          boxSizing: 'border-box'
                        }}
                      >
                        <div style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '0.5rem',
                          backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.22)' : `${tab.color}15`,
                          border: isSelected ? '1px solid rgba(255, 255, 255, 0.35)' : `1px solid ${tab.color}25`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <TabIcon size={16} color={isSelected ? '#ffffff' : tab.color} />
                        </div>
                        <span style={{ fontWeight: isSelected ? 800 : 600, whiteSpace: 'nowrap' }}>{tab.label}</span>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.1rem 0.45rem',
                          borderRadius: '999px',
                          backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : 'var(--bg-card)',
                          color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                          border: isSelected ? 'none' : '1px solid var(--border-light)',
                          flexShrink: 0
                        }}>
                          {opts.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Active Type Description Banner */}
              <div style={{
                padding: '0.85rem 1.15rem',
                borderRadius: '0.75rem',
                backgroundColor: `${activeTypeDef.color}10`,
                border: `1px solid ${activeTypeDef.color}28`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                fontSize: '0.82rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.45
              }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  backgroundColor: `${activeTypeDef.color}20`,
                  color: activeTypeDef.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <ActiveTypeIcon size={19} />
                </div>
                <div>
                  <strong style={{ color: 'var(--text-primary)', marginRight: '0.35rem' }}>{activeTypeDef.label}:</strong>
                  <span>{activeTypeDef.desc}</span>
                </div>
              </div>

              {/* 4. Section 1: Kategori Standar Sistem (Tags) */}
              <div style={{
                padding: '1.25rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Lock size={14} strokeWidth={2.2} style={{ color: 'var(--text-muted)' }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
                      Kategori Standar Sistem
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.1rem 0.45rem', borderRadius: '4px', backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)', border: '1px solid var(--border-light)' }}>
                      {defaultCount}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Standar bawaan ekosistem (terkunci demi konsistensi etalase)
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                  {systemCategories.map(c => {
                    const count = products.filter(p => (p.product_type || 'physical') === masterCategoryContextTab && p.class === c).length;
                    return (
                      <div
                        key={c}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.45rem 0.85rem',
                          minHeight: '38px',
                          borderRadius: '0.55rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          fontSize: '0.84rem',
                          color: 'var(--text-primary)',
                          boxSizing: 'border-box',
                          flexShrink: 0
                        }}
                        title="Kategori bawaan standar sistem yang terkunci"
                      >
                        <Lock size={13} strokeWidth={2.2} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                        <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{c}</span>
                        {count > 0 && (
                          <span style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-deep)',
                            color: 'var(--text-secondary)',
                            border: '1px solid var(--border-light)',
                            flexShrink: 0,
                            whiteSpace: 'nowrap'
                          }}>
                            {count} item
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 5. Section 2: Kategori Kustom Anda (Tags) */}
              <div style={{
                padding: '1.25rem',
                borderRadius: '0.85rem',
                backgroundColor: customCategories.length > 0 ? 'rgba(16, 185, 129, 0.03)' : 'var(--bg-deep)',
                border: customCategories.length > 0 ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid var(--border-light)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Tag size={15} style={{ color: 'var(--primary)' }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--primary)' }}>
                      Kategori Kustom Anda
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.1rem 0.5rem', borderRadius: '4px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)' }}>
                      {customCount}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Dapat diubah nama atau dihapus kapan saja
                  </span>
                </div>

                {customCategories.length === 0 ? (
                  <div style={{
                    padding: '1rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px dashed var(--border-light)',
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}>
                    <Tag size={15} style={{ opacity: 0.5 }} />
                    <span>Belum ada kategori kustom untuk <strong>{activeTypeDef.label}</strong>. Tambahkan melalui kolom di bawah.</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                    {customCategories.map(c => {
                      const count = products.filter(p => (p.product_type || 'physical') === masterCategoryContextTab && p.class === c).length;
                      return (
                        <div
                          key={c}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                            padding: '0.25rem 0.4rem 0.25rem 0.85rem',
                            minHeight: '44px',
                            maxWidth: '100%',
                            borderRadius: '0.55rem',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            fontSize: '0.84rem',
                            color: 'var(--text-primary)',
                            boxSizing: 'border-box',
                            flexShrink: 0
                          }}
                        >
                          <Tag size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                          <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{c}</span>
                          {count > 0 && (
                            <span style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: 'rgba(16, 185, 129, 0.15)',
                              color: '#10b981',
                              flexShrink: 0,
                              whiteSpace: 'nowrap'
                            }}>
                              {count} item
                            </span>
                          )}
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.35rem', paddingLeft: '0.45rem', borderLeft: '1px solid var(--border-light)', flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => setRenameMasterModalData({
                                field: 'class',
                                fieldLabel: `Kategori (${activeTypeDef.label})`,
                                oldValue: c,
                                newValue: c,
                                productType: masterCategoryContextTab
                              })}
                              style={{
                                minWidth: '44px',
                                minHeight: '44px',
                                borderRadius: '0.45rem',
                                border: '1px solid var(--border-light)',
                                backgroundColor: 'transparent',
                                color: 'var(--text-secondary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0
                              }}
                              title={`Ubah nama kategori "${c}"`}
                              aria-label={`Ubah nama kategori ${c}`}
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenDeleteMasterOption(c, masterCategoryContextTab)}
                              style={{
                                minWidth: '44px',
                                minHeight: '44px',
                                borderRadius: '0.45rem',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                color: '#ef4444',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0
                              }}
                              title={`Hapus kategori "${c}"`}
                              aria-label={`Hapus kategori ${c}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 6. Section 3: Add Custom Category Form */}
              <div style={{
                padding: '1.25rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Tambah Kategori Kustom Baru ({activeTypeDef.label})
                </div>
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                    <input
                      type="text"
                      placeholder={`Ketik nama kategori baru untuk ${activeTypeDef.label}... (tekan Enter untuk menyimpan)`}
                      value={newCustomCategoryInput}
                      onChange={(e) => setNewCustomCategoryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMasterOption(newCustomCategoryInput, masterCategoryContextTab, setNewCustomCategoryInput);
                        }
                      }}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.55rem 0.85rem 0.55rem 2.25rem',
                        borderRadius: '0.65rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Plus size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  </div>
                  <button
                    type="button"
                    disabled={saving || !newCustomCategoryInput.trim()}
                    onClick={() => handleAddMasterOption(newCustomCategoryInput, masterCategoryContextTab, setNewCustomCategoryInput)}
                    style={{
                      minHeight: '44px',
                      padding: '0 1.25rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: saving || !newCustomCategoryInput.trim() ? 'not-allowed' : 'pointer',
                      opacity: saving || !newCustomCategoryInput.trim() ? 0.6 : 1,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <Plus size={16} />
                    <span>Tambah Kategori</span>
                  </button>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Sparkles size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  <span>Kategori yang Anda tambahkan di sini akan langsung tersedia di formulir input produk <strong>{activeTypeDef.label}</strong>.</span>
                </div>
              </div>

              {/* 7. Subtle Best Practice Callout */}
              <div style={{
                padding: '0.9rem 1.15rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem'
              }}>
                <Info size={17} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Standar Taksonomi Modern:</strong> Master Data katalog difokuskan penuh pada <strong style={{ color: 'var(--text-primary)' }}>Kategori Etalase</strong> di atas. Bidang operasional seperti <strong style={{ color: 'var(--text-primary)' }}>Status Ketersediaan</strong> (<em>Tersedia, Pre-Order, Koleksi, Habis</em>) dan <strong style={{ color: 'var(--text-primary)' }}>Ketentuan Pengiriman</strong> telah distandarisasi langsung pada formulir produk dan filter pencarian katalog.
                </div>
              </div>
            </div>
          );
        })()}

        {/* ===================================================================
            TAB 3: STATISTIK & TRAFIK BISNIS
            =================================================================== */}
        {/* ===================================================================
            TAB 3: STATISTIK & TRAFIK BISNIS
            =================================================================== */}
        {activeTab === 'analytics' && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletAnalyticsView
            token={token}
            storeSlug={storeSlug}
            storeTitle={storeSettings.name}
            showToast={showToast}
            onLogout={onLogout}
            onUnauthorized={onUnauthorized}
            onViewProduct={(pId) => {
              setSelectedProductId(pId);
              setIsSelectingProductType(false);
              setActiveTab('items');
            }}
          />
</React.Suspense>
        )}

        {FEATURE_MERCHANT_SPONSORED_ADS_ENABLED && activeTab === 'ads' && (
          <div style={{ padding: isNarrowScreen ? '1.15rem' : '2rem', maxWidth: '1040px', margin: '0 auto', width: '100%', boxSizing: 'border-box', overflowY: 'auto', flex: 1, minHeight: 0 }}>
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<MerchantAdsView
              device="tablet"
              compact={isNarrowScreen || isNavExpanded}
              isDark={storeSettings.store_theme !== 'pastel'}
              token={token}
              storeSlug={storeSlug}
              settings={storeSettings}
              onToast={(msg, type) => showToast(msg, type)}
            />
</React.Suspense>
          </div>
        )}

        {/* ===================================================================
            TAB 4: PAKET & KUOTA (Subscription)
            =================================================================== */}
        {activeTab === 'subscription' && (
          <div style={{ padding: '2rem', maxWidth: '960px', margin: '0 auto', width: '100%', boxSizing: 'border-box', overflowY: 'auto', flex: 1, minHeight: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
                  Paket Berlangganan & Kuota Toko
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
                  Pantau penggunaan kuota produk dan kapasitas penyimpanan media katalog Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  fetchQuota(true);
                  fetchSubscriptionOrders();
                  showToast('Data kuota diperbarui');
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.5rem 0.95rem',
                  borderRadius: '0.5rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-primary)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={15} />
                Segarkan
              </button>
            </div>

            {quota?.pending_order && (
              <div style={{ marginBottom: '1.25rem' }}>
                <SubscriptionPendingStatusCard
                  device="tablet"
                  compact={isNarrowScreen || isNavExpanded}
                  manualFallbackAvailable={resolveEnabledPaymentFamilies(tabletPlatformSettings).manualEnabled}
                  pendingOrder={quota.pending_order}
                  currentPlanCode={quota?.plan?.code || 'free'}
                  currentPlanName={quota?.plan?.name}
                  onViewOrderDetail={() => {
                    const matched = subscriptionOrders.find(
                      (o: any) => Number(o.id) === Number(quota?.pending_order?.id) ||
                        (quota?.pending_order?.order_number && String(o.order_number) === String(quota.pending_order.order_number))
                    );
                    if (matched) {
                      handleOpenTabletOrder(matched);
                    } else if (quota?.pending_order) {
                      handleOpenTabletOrder({
                        ...quota.pending_order,
                        plan: { name: quota.pending_order.plan_name, code: quota.pending_order.plan_code }
                      });
                    }
                  }}
                  onContactSupport={() => {
                    setActiveTab('help');
                    if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/help`);
                  }}
                  onCancelPendingOrder={handleCancelPendingOrder}
                  cancelling={cancellingPendingOrderId === quota?.pending_order?.id}
                />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
              {/* Plan Card */}
              <div style={{
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1rem',
                border: '1px solid var(--border-light)',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: '999px',
                      backgroundColor: quota?.is_in_grace_period ? 'rgba(239, 68, 68, 0.12)' : 'rgba(30, 58, 138, 0.12)',
                      color: quota?.is_in_grace_period ? '#ef4444' : 'var(--primary)',
                      border: '1px solid var(--border-light)'
                    }}>
                      {quota?.is_in_grace_period ? 'MASA TENGGANG' : 'PAKET AKTIF'}
                    </span>
                    <Crown size={20} color="var(--primary)" />
                  </div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 0.35rem 0' }}>
                    {quota?.plan?.name || 'Gratis Terbatas (Free Tier)'}
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.45, margin: 0 }}>
                    {quota?.plan?.description || 'Katalog digital esensial untuk memulai usaha dan membagikan produk Anda ke pelanggan.'}
                  </p>
                  {quota?.days_remaining !== undefined && quota.days_remaining > 0 && (
                    <div style={{ marginTop: '0.75rem', fontSize: '0.78rem', color: quota.days_remaining <= 7 ? '#ef4444' : 'var(--text-secondary)' }}>
                      Masa aktif tersisa: <strong>{quota.days_remaining} hari</strong>
                    </div>
                  )}
                  {quota?.next_plan && (
                    <div style={{
                      marginTop: '0.75rem',
                      padding: '0.5rem 0.7rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontSize: '0.76rem',
                      color: '#d97706',
                      fontWeight: 700
                    }}>
                      <Clock size={14} style={{ flexShrink: 0 }} />
                      <span>Jadwal siklus berikutnya: {quota.next_plan.name}</span>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setIsSubModalOpen(true)}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.65rem 1rem',
                      borderRadius: '0.65rem',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Zap size={16} />
                    <span style={{ whiteSpace: 'nowrap' }}>{quota?.pending_order ? 'Lihat Paket (Terkunci)' : 'Pilih & Upgrade Paket'}</span>
                  </button>
                </div>
              </div>

              {/* Usage Stats Card */}
              <div style={{
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1rem',
                border: '1px solid var(--border-light)',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                  Penggunaan Sumber Daya
                </h4>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Kuota Item Produk Aktif</span>
                    <span style={{ fontWeight: 700 }}>
                      {quota?.active_items_count ?? productTotalRecords} / {quota?.max_items === -1 ? 'Unlimited' : `${quota?.max_items ?? 15} Item`}
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'var(--bg-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.min(100, quota?.items_usage_percent ?? Math.round((productTotalRecords / 15) * 100))}%`,
                      backgroundColor: 'var(--primary)',
                      borderRadius: '999px'
                    }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Penyimpanan Media Cloud</span>
                    <span style={{ fontWeight: 700 }}>
                      {formatBytes(quota?.storage_used_bytes || 0)} / {formatBytes(quota?.storage_limit_bytes || 104857600)}
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'var(--bg-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.min(100, quota?.storage_usage_percent ?? 0)}%`,
                      backgroundColor: '#38bdf8',
                      borderRadius: '999px'
                    }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Kategori Aktif</span>
                    <span style={{ fontWeight: 700 }}>{categories.length} Kategori</span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: 'var(--bg-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(100, categories.length * 10)}%`, backgroundColor: '#a855f7', borderRadius: '999px' }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Features Checklist */}
            <div style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem',
              marginBottom: '1.5rem'
            }}>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 1rem 0' }}>
                Fitur & Layanan Aktif Pada Toko Anda
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Katalog Publik Terverifikasi
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Pemesanan WhatsApp Instan
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Master-Detail Split View Tablet
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  Tema Dinamis Multi-Warna
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color={quota?.plan?.has_custom_domain ? 'var(--primary)' : 'var(--text-muted)'} />
                  <span>Custom Domain: {quota?.plan?.has_custom_domain ? (storeSettings.custom_domain || 'Tersedia') : 'Paket Pro Bisnis'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <ShieldCheck size={18} color={quota?.plan?.has_priority_support ? 'var(--primary)' : 'var(--text-muted)'} />
                  <span>Dukungan CS: {quota?.plan?.has_priority_support ? 'Jalur Prioritas' : 'Dukungan Reguler'}</span>
                </div>
              </div>
            </div>

            {/* Riwayat Tagihan / Orders */}
            <div style={{
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              padding: '1.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Receipt size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                    Riwayat Tagihan & Transaksi Berlangganan
                  </h4>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {subscriptionOrders.length} transaksi tercatat
                </span>
              </div>

              {subscriptionOrders.length === 0 ? (
                <div style={{
                  padding: '2.5rem',
                  textAlign: 'center',
                  backgroundColor: 'var(--bg-deep)',
                  borderRadius: '0.75rem',
                  border: '1px dashed var(--border-light)',
                  color: 'var(--text-muted)',
                  fontSize: '0.85rem'
                }}>
                  Belum ada riwayat pesanan paket berlangganan. Silakan pilih paket untuk upgrade kapasitas toko Anda.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {subscriptionOrders.map(order => {
                    const st = String(order.payment_status || order.status || 'pending').toLowerCase();
                    const isPaid = st === 'paid';
                    const isPending = st === 'pending';
                    const isPendingVerification = st === 'pending_verification';
                    const isRejected = st === 'rejected';
                    const isFailed = st === 'failed';
                    const isExpired = st === 'expired';
                    const isCancelled = st === 'cancelled' || st === 'canceled';

                    const statusBg = isPaid
                      ? 'rgba(16, 185, 129, 0.12)'
                      : isPending
                      ? 'rgba(245, 158, 11, 0.12)'
                      : isPendingVerification
                      ? 'rgba(59, 130, 246, 0.12)'
                      : (isRejected || isFailed)
                      ? 'rgba(239, 68, 68, 0.12)'
                      : 'rgba(100, 116, 139, 0.12)';

                    const statusColor = isPaid
                      ? '#10b981'
                      : isPending
                      ? '#f59e0b'
                      : isPendingVerification
                      ? '#3b82f6'
                      : (isRejected || isFailed)
                      ? '#ef4444'
                      : '#64748b';

                    const statusLabel = isPaid
                      ? 'Lunas'
                      : isPending
                      ? 'Menunggu Pembayaran'
                      : isPendingVerification
                      ? 'Verifikasi Admin'
                      : isRejected
                      ? 'Ditolak'
                      : isFailed
                      ? 'Pembayaran Gagal'
                      : isExpired
                      ? 'Kedaluwarsa'
                      : isCancelled
                      ? 'Dibatalkan'
                      : st || 'Selesai';

                    const planTitle = (() => {
                      if (order.plan_name && order.plan_name !== 'Paket Berlangganan') return order.plan_name;
                      if (order.Plan?.name) return order.Plan.name;
                      switch (order.plan_code?.toLowerCase()) {
                        case 'free': return 'Gratis Terbatas';
                        case 'pro_starter': return 'Pro Starter';
                        case 'pro_business': return 'Pro Bisnis';
                        default: return order.plan_code ? order.plan_code.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : 'Paket Berlangganan';
                      }
                    })();

                    const cycleTitle = order.billing_cycle === 'annual' ? 'Tahunan (Hemat 20%)' : 'Bulanan';

                    const paymentMethodLabel = (() => {
                      if (order.payment_mode === 'coupon_free' || order.final_amount === 0) return 'Kupon 100%';
                      if (order.payment_mode === 'gateway_aulaa') return 'Gateway Aulaa';
                      if (order.payment_method === 'bank') return 'Transfer Bank';
                      if (order.payment_method === 'qris') return 'QRIS';
                      return order.payment_method ? order.payment_method.toUpperCase() : 'Transfer';
                    })();

                    const formattedDate = order.created_at
                      ? new Date(order.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : '-';

                    if (isNarrowScreen) {
                      return (
                        <div
                          key={order.id || order.order_number}
                          style={{
                            padding: '1rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                          }}
                        >
                          {/* ROW 1: PLAN NAME & STATUS BADGE */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '0.5rem',
                                background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--primary, #10b981)',
                                flexShrink: 0
                              }}>
                                <Crown size={16} />
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{
                                  fontSize: '0.9rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}>
                                  {planTitle}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  {cycleTitle}
                                </div>
                              </div>
                            </div>

                            {/* Status Badge in Top Right */}
                            <span style={{
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              padding: '0.2rem 0.65rem',
                              borderRadius: '999px',
                              backgroundColor: statusBg,
                              color: statusColor,
                              border: `1px solid ${statusColor}`,
                              flexShrink: 0
                            }}>
                              {statusLabel}
                            </span>
                          </div>

                          {/* ROW 2: INVOICE IDENTIFIER & DATE SUB-BAR */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.45rem 0.75rem',
                            borderRadius: '0.5rem',
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(255, 255, 255, 0.05)',
                            gap: '0.5rem',
                            flexWrap: 'wrap'
                          }}>
                            <span style={{
                              fontSize: '0.74rem',
                              color: 'var(--text-secondary)',
                              fontFamily: 'monospace',
                              fontWeight: 600,
                              wordBreak: 'break-all'
                            }}>
                              #{order.order_number || order.id}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                              {formattedDate}
                            </span>
                          </div>

                          {/* ROW 3: PAYMENT METHOD & NOMINAL AMOUNT */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Metode Pembayaran</span>
                              <span style={{
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                color: 'var(--text-primary)',
                                padding: '0.15rem 0.55rem',
                                borderRadius: '0.35rem',
                                background: 'rgba(255, 255, 255, 0.06)',
                                display: 'inline-block',
                                width: 'fit-content'
                              }}>
                                {paymentMethodLabel}
                              </span>
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Total Tagihan</span>
                              <strong style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--primary, #10b981)' }}>
                                Rp {Number(order.final_amount ?? order.total_amount ?? order.amount ?? 0).toLocaleString('id-ID')}
                              </strong>
                            </div>
                          </div>

                          {/* UNIQUE CODE NOTE */}
                          {order.unique_code > 0 && (
                            <div style={{
                              fontSize: '0.72rem',
                              color: 'var(--primary, #10b981)',
                              fontWeight: 600,
                              background: 'rgba(16, 185, 129, 0.06)',
                              padding: '0.35rem 0.65rem',
                              borderRadius: '0.4rem',
                              border: '1px solid rgba(16, 185, 129, 0.15)'
                            }}>
                              Termasuk kode unik transfer: <strong>+Rp {order.unique_code}</strong>
                            </div>
                          )}

                          {/* REJECTION REASON */}
                          {isRejected && order.rejection_reason && (
                            <div style={{
                              fontSize: '0.72rem',
                              color: '#ef4444',
                              fontWeight: 700,
                              background: 'rgba(239, 68, 68, 0.08)',
                              padding: '0.4rem 0.65rem',
                              borderRadius: '0.4rem',
                              border: '1px solid rgba(239, 68, 68, 0.2)'
                            }}>
                              Alasan Penolakan: {order.rejection_reason}
                            </div>
                          )}

                          {/* ROW 5: ACTION BUTTONS FOOTER */}
                          <div style={{
                            display: 'flex',
                            gap: '0.45rem',
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            paddingTop: '0.55rem',
                            borderTop: '1px solid var(--border-light)',
                            flexWrap: 'wrap'
                          }}>
                            <button
                              type="button"
                              onClick={() => handleOpenTabletOrder(order)}
                              style={{
                                minHeight: '36px',
                                padding: '0.35rem 0.85rem',
                                borderRadius: '0.5rem',
                                background: 'rgba(255, 255, 255, 0.08)',
                                border: '1px solid var(--border-light, #334155)',
                                color: 'var(--text-primary, #f8fafc)',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <FileText size={15} />
                              <span>Rincian</span>
                            </button>

                            {(order.payment_proof_url || order.proof_url) && (
                              <button
                                type="button"
                                onClick={() => handleOpenTabletProof(resolveProofImageUrl(order, token), order)}
                                style={{
                                  minHeight: '36px',
                                  padding: '0.35rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  background: 'rgba(59, 130, 246, 0.12)',
                                  border: '1px solid rgba(59, 130, 246, 0.3)',
                                  color: '#60a5fa',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <Eye size={15} />
                                <span>Bukti Bayar</span>
                              </button>
                            )}

                            {isPending && order.gateway_payment_link && (
                              <a
                                href={order.gateway_payment_link}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  minHeight: '36px',
                                  padding: '0.35rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--primary)',
                                  color: '#ffffff',
                                  fontSize: '0.76rem',
                                  fontWeight: 800,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <ExternalLink size={15} />
                                <span>Bayar Online</span>
                              </a>
                            )}

                            {(isPending || isPendingVerification) && (
                              <button
                                type="button"
                                disabled={syncingOrderId === order.id}
                                onClick={() => handleSyncOrder(order.id)}
                                style={{
                                  minHeight: '36px',
                                  padding: '0.35rem 0.85rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.08))',
                                  border: '1px solid var(--btn-secondary-border, var(--border-light))',
                                  color: 'var(--btn-secondary-text, var(--text-primary))',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <RefreshCw size={15} className={syncingOrderId === order.id ? 'animate-spin' : ''} />
                                <span>{syncingOrderId === order.id ? 'Sinkron...' : 'Cek Status'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={order.id || order.order_number}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.95rem 1.25rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          gap: '1rem'
                        }}
                      >
                        {/* Left Block: Plan Info & Metadata */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                          <div style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '0.6rem',
                            background: 'var(--primary-glow, rgba(16, 185, 129, 0.12))',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--primary, #10b981)',
                            flexShrink: 0
                          }}>
                            <Crown size={19} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                {planTitle} &bull; {cycleTitle}
                              </span>
                              <span style={{
                                display: 'inline-block',
                                padding: '0.15rem 0.55rem',
                                borderRadius: '999px',
                                backgroundColor: statusBg,
                                color: statusColor,
                                border: `1px solid ${statusColor}`,
                                fontSize: '0.7rem',
                                fontWeight: 800
                              }}>
                                {statusLabel}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <span style={{ fontFamily: 'monospace' }}>#{order.order_number || order.id}</span>
                              <span>&bull;</span>
                              <span>{formattedDate}</span>
                              <span>&bull;</span>
                              <span style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: 'rgba(255,255,255,0.06)',
                                color: 'var(--text-secondary)'
                              }}>
                                {paymentMethodLabel}
                              </span>
                              {order.unique_code > 0 && (
                                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>
                                  (+Rp {order.unique_code})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right Block: Amount & Action Buttons */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexShrink: 0 }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Tagihan</div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--primary, #10b981)' }}>
                              Rp {Number(order.final_amount ?? order.total_amount ?? order.amount ?? 0).toLocaleString('id-ID')}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleOpenTabletOrder(order)}
                              style={{
                                minHeight: '38px',
                                padding: '0.4rem 0.95rem',
                                borderRadius: '0.5rem',
                                background: 'rgba(255, 255, 255, 0.08)',
                                border: '1px solid var(--border-light, #334155)',
                                color: 'var(--text-primary, #f8fafc)',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <FileText size={16} />
                              <span>Rincian</span>
                            </button>

                            {(order.payment_proof_url || order.proof_url) && (
                              <button
                                type="button"
                                onClick={() => handleOpenTabletProof(resolveProofImageUrl(order, token), order)}
                                style={{
                                  minHeight: '38px',
                                  padding: '0.4rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  background: 'rgba(59, 130, 246, 0.12)',
                                  border: '1px solid rgba(59, 130, 246, 0.3)',
                                  color: '#60a5fa',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <Eye size={16} />
                                <span>Bukti Bayar</span>
                              </button>
                            )}

                            {isPending && order.gateway_payment_link && (
                              <a
                                href={order.gateway_payment_link}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  minHeight: '38px',
                                  padding: '0.4rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--primary)',
                                  color: '#ffffff',
                                  fontSize: '0.8rem',
                                  fontWeight: 800,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <ExternalLink size={16} />
                                <span>Bayar Online</span>
                              </a>
                            )}

                            {(isPending || isPendingVerification) && (
                              <button
                                type="button"
                                disabled={syncingOrderId === order.id}
                                onClick={() => handleSyncOrder(order.id)}
                                style={{
                                  minHeight: '38px',
                                  padding: '0.4rem 0.95rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.08))',
                                  border: '1px solid var(--btn-secondary-border, var(--border-light))',
                                  color: 'var(--btn-secondary-text, var(--text-primary))',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem'
                                }}
                              >
                                <RefreshCw size={16} className={syncingOrderId === order.id ? 'animate-spin' : ''} />
                                <span>{syncingOrderId === order.id ? 'Sinkron...' : 'Cek Status'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ==========================================================
                TABLET ORDER DETAIL MODAL (CENTERED MEDIUM PANEL)
                ========================================================== */}
            {selectedTabletOrder && !previewTabletProofImg && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.75)',
                  backdropFilter: 'blur(4px)',
                  zIndex: 9998,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: isNarrowScreen ? '1rem' : '1.5rem',
                  animation: 'fadeIn 0.2s ease'
                }}
                onClick={handleCloseTabletOrder}
              >
                <div
                  style={{
                    width: '100%',
                    maxWidth: isNarrowScreen ? '620px' : '720px',
                    maxHeight: '88vh',
                    backgroundColor: 'var(--bg-card, #1e293b)',
                    borderRadius: '1rem',
                    border: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: 'var(--shadow-premium, 0 24px 48px rgba(0,0,0,0.45))',
                    overflow: 'hidden'
                  }}
                  onClick={e => e.stopPropagation()}
                >
                  {/* MODAL HEADER */}
                  <div style={{
                    padding: '1.15rem 1.4rem',
                    borderBottom: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'var(--bg-card)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '0.5rem',
                        background: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--primary, #10b981)'
                      }}>
                        <Receipt size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Rincian Transaksi Langganan
                        </h4>
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          #{selectedTabletOrder.order_number}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {(() => {
                        if (selectedTabletOrder._isHydrating) {
                          return (
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              padding: '3px 8px',
                              borderRadius: '999px',
                              background: 'rgba(255, 255, 255, 0.08)',
                              color: '#94a3b8',
                              border: '1px solid rgba(255, 255, 255, 0.15)'
                            }}>
                              MEMUAT...
                            </span>
                          );
                        }
                        const st = selectedTabletOrder.payment_status || selectedTabletOrder.status;
                        let badgeBg = 'rgba(245, 158, 11, 0.12)';
                        let badgeColor = '#f59e0b';
                        let badgeLabel = 'MENUNGGU';
                        let IconComp = AlertCircle;

                        if (st === 'paid') {
                          badgeBg = 'rgba(16, 185, 129, 0.12)';
                          badgeColor = '#10b981';
                          badgeLabel = 'LUNAS';
                          IconComp = null as any;
                        } else if (st === 'pending_verification') {
                          badgeBg = 'rgba(59, 130, 246, 0.12)';
                          badgeColor = '#3b82f6';
                          badgeLabel = 'VERIFIKASI';
                          IconComp = Clock;
                        } else if (st === 'rejected') {
                          badgeBg = 'rgba(239, 68, 68, 0.12)';
                          badgeColor = '#ef4444';
                          badgeLabel = 'DITOLAK';
                          IconComp = XCircle;
                        } else if (st === 'expired') {
                          badgeBg = 'rgba(100, 116, 139, 0.12)';
                          badgeColor = '#64748b';
                          badgeLabel = 'KEDALUWARSA';
                          IconComp = Clock;
                        }

                        return (
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            background: badgeBg,
                            color: badgeColor,
                            border: `1px solid ${badgeColor}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            {IconComp && <IconComp size={12} />}
                            <span>{badgeLabel}</span>
                          </span>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={handleCloseTabletOrder}
                        style={{
                          padding: '0.4rem',
                          borderRadius: '0.4rem',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <X size={20} />
                      </button>
                    </div>
                  </div>

                  {/* MODAL BODY */}
                  <div style={{
                    padding: '1.25rem 1.4rem',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    flex: 1
                  }}>
                    {selectedTabletOrder._isHydrating ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '0.5rem 0' }}>
                        <div style={{ height: '80px', borderRadius: '0.65rem', background: 'rgba(255,255,255,0.06)', animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: '100px', borderRadius: '0.65rem', background: 'rgba(255,255,255,0.06)', animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: '140px', borderRadius: '0.65rem', background: 'rgba(255,255,255,0.06)', animation: 'pulse 1.5s infinite' }} />
                      </div>
                    ) : (
                      <>
                        {/* FINANCIAL & PLAN SUMMARY */}
                        <div style={{
                          padding: '1rem',
                          borderRadius: '0.75rem',
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid var(--border-light, #334155)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Paket Langganan</span>
                            <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                              {(() => {
                                switch (selectedTabletOrder.plan_code) {
                                  case 'free': return 'Gratis Terbatas';
                                  case 'pro_starter': return 'Pro Starter';
                                  case 'pro_business': return 'Pro Bisnis';
                                  default: return selectedTabletOrder.plan_code || 'Paket Langganan';
                                }
                              })()}
                            </strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Siklus Penagihan</span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                              {selectedTabletOrder.billing_cycle === 'annual' ? 'Tahunan (Hemat 20%)' : 'Bulanan'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Durasi Paket</span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                              {selectedTabletOrder.duration_months ? `${selectedTabletOrder.duration_months} Bulan` : '1 Bulan'}
                            </span>
                          </div>
                          <div style={{ height: '1px', backgroundColor: 'var(--border-light, #334155)', margin: '0.2rem 0' }} />
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Subtotal Paket</span>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                              Rp {Number(selectedTabletOrder.original_amount || selectedTabletOrder.amount || 0).toLocaleString('id-ID')}
                            </span>
                          </div>
                          {selectedTabletOrder.discount_amount > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981' }}>
                              <span style={{ fontSize: '0.8rem' }}>
                                Diskon Kupon {selectedTabletOrder.coupon_code ? `(${selectedTabletOrder.coupon_code})` : ''}
                              </span>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                                -Rp {Number(selectedTabletOrder.discount_amount).toLocaleString('id-ID')}
                              </span>
                            </div>
                          )}
                          {selectedTabletOrder.unique_code > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--primary)' }}>
                              <span style={{ fontSize: '0.8rem' }}>Kode Unik Transfer</span>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                                +Rp {selectedTabletOrder.unique_code}
                              </span>
                            </div>
                          )}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.3rem', paddingTop: '0.4rem', borderTop: '1px solid var(--border-light, #334155)' }}>
                            <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>Total Tagihan</strong>
                            <strong style={{ fontSize: '1.08rem', color: 'var(--primary)', fontWeight: 900 }}>
                              {selectedTabletOrder.final_amount === 0 ? 'Rp 0 (Gratis Kupon)' : `Rp ${Number(selectedTabletOrder.final_amount || 0).toLocaleString('id-ID')}`}
                            </strong>
                          </div>
                        </div>

                        {/* CONTEXTUAL BLOCK: PAYMENT METHOD */}
                        {(() => {
                          const mode = selectedTabletOrder.payment_mode || (selectedTabletOrder.final_amount === 0 ? 'coupon_free' : 'gateway_aulaa');
                          const isGateway = mode === 'gateway_aulaa';
                          const isCoupon = mode === 'coupon_free' || selectedTabletOrder.final_amount === 0;
                          const isManual = !isGateway && !isCoupon;

                          const st = selectedTabletOrder.payment_status || selectedTabletOrder.status;
                          const isPending = st === 'pending';
                          const isPaid = st === 'paid';
                          const isPendingVerif = st === 'pending_verification';
                          const isRejected = st === 'rejected';

                          if (isGateway) {
                            return (
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                background: 'rgba(14, 165, 233, 0.04)',
                                border: '1px solid rgba(14, 165, 233, 0.25)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.75rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <Zap size={18} color="#0284c7" />
                                  <strong style={{ fontSize: '0.86rem', color: '#0284c7' }}>
                                    Metode Pembayaran: Gateway Aulaa.co (Otomatis &amp; Real-time)
                                  </strong>
                                </div>

                                {selectedTabletOrder.gateway_reference && (
                                  <div style={{
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: '0.5rem',
                                    background: 'rgba(0,0,0,0.2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '0.5rem'
                                  }}>
                                    <div>
                                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>ID Transaksi Gateway</div>
                                      <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontFamily: 'monospace', fontWeight: 700 }}>
                                        {selectedTabletOrder.gateway_reference}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(selectedTabletOrder.gateway_reference);
                                        setCopiedTabletRefToast(true);
                                        setTimeout(() => setCopiedTabletRefToast(false), 2000);
                                      }}
                                      style={{
                                        padding: '0.35rem 0.75rem',
                                        borderRadius: '0.4rem',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        background: 'rgba(255,255,255,0.06)',
                                        color: copiedTabletRefToast ? '#10b981' : 'var(--text-primary)',
                                        fontSize: '0.74rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.35rem'
                                      }}
                                    >
                                      {copiedTabletRefToast ? <Check size={13} /> : <Copy size={13} />}
                                      <span>{copiedTabletRefToast ? 'Tersalin' : 'Salin Ref'}</span>
                                    </button>
                                  </div>
                                )}

                                {isPending && isGatewayOrderSessionMissing(selectedTabletOrder) && (
                                  <UninitializedGatewayOrderNotice
                                    orderNumber={selectedTabletOrder.order_number}
                                    cancelling={cancellingPendingOrderId === selectedTabletOrder.id}
                                    onCancelOrder={() => handleCancelPendingOrder(selectedTabletOrder.id)}
                                    manualFallbackAvailable={resolveEnabledPaymentFamilies(tabletPlatformSettings).manualEnabled}
                                    compact
                                  />
                                )}

                                {tabletSyncFeedback && String(tabletSyncFeedback.orderId) === String(selectedTabletOrder.id) && (
                                  <GatewaySyncFeedbackBanner
                                    feedback={tabletSyncFeedback}
                                    onDismiss={() => setTabletSyncFeedback(null)}
                                  />
                                )}

                                {isPending && (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                                    {selectedTabletOrder.gateway_payment_link && (
                                      <a
                                        href={selectedTabletOrder.gateway_payment_link}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{
                                          flex: 1,
                                          minHeight: '44px',
                                          padding: '0.65rem 1rem',
                                          borderRadius: '0.6rem',
                                          background: 'var(--primary)',
                                          color: '#ffffff',
                                          fontWeight: 800,
                                          fontSize: '0.84rem',
                                          textAlign: 'center',
                                          textDecoration: 'none',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          gap: '0.45rem',
                                          boxShadow: '0 4px 12px var(--primary-glow)'
                                        }}
                                      >
                                        <ExternalLink size={16} />
                                        <span>Lanjutkan Pembayaran di Aulaa.co</span>
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      disabled={syncingOrderId === selectedTabletOrder.id}
                                      onClick={() => handleSyncOrder(selectedTabletOrder.id)}
                                      style={{
                                        minHeight: '44px',
                                        padding: '0.6rem 1rem',
                                        borderRadius: '0.6rem',
                                        background: 'var(--bg-card)',
                                        border: '1px solid var(--border-light)',
                                        color: 'var(--text-primary)',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '0.4rem'
                                      }}
                                    >
                                      <RefreshCw size={15} className={syncingOrderId === selectedTabletOrder.id ? 'animate-spin' : ''} />
                                      <span>{syncingOrderId === selectedTabletOrder.id ? 'Menyinkronkan...' : 'Sinkronkan Status Gateway'}</span>
                                    </button>
                                    {!isGatewayOrderSessionMissing(selectedTabletOrder) && (
                                      <button
                                        type="button"
                                        disabled={cancellingPendingOrderId === selectedTabletOrder.id}
                                        onClick={() => handleCancelPendingOrder(selectedTabletOrder.id)}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.6rem 1rem',
                                          borderRadius: '0.6rem',
                                          background: 'rgba(239, 68, 68, 0.12)',
                                          border: '1px solid rgba(239, 68, 68, 0.35)',
                                          color: '#ef4444',
                                          fontSize: '0.8rem',
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          gap: '0.4rem'
                                        }}
                                      >
                                        <XCircle size={15} />
                                        <span>{cancellingPendingOrderId === selectedTabletOrder.id ? 'Membatalkan...' : 'Batalkan Tagihan'}</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          if (isManual) {
                            const isBank = selectedTabletOrder.payment_method === 'bank';
                            const resolvedProof = resolveProofImageUrl(selectedTabletOrder, token);

                            return (
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                background: 'rgba(16, 185, 129, 0.04)',
                                border: '1px solid rgba(16, 185, 129, 0.2)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.75rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {isBank ? <Building2 size={18} color="var(--primary)" /> : <QrCode size={18} color="var(--primary)" />}
                                  <strong style={{ fontSize: '0.86rem', color: 'var(--primary)' }}>
                                    Metode Pembayaran: {isBank ? 'Transfer Bank' : 'Manual QRIS'} (Verifikasi Tim Catavor)
                                  </strong>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.8rem' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>Nama Pengirim / Pemilik Rekening:</span>
                                    <strong style={{ color: 'var(--text-primary)' }}>
                                      {selectedTabletOrder.sender_account_name || '-'}
                                    </strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: 'var(--text-muted)' }}>No. WhatsApp / HP:</span>
                                    <span style={{ color: 'var(--text-primary)' }}>
                                      {selectedTabletOrder.sender_phone || '-'}
                                    </span>
                                  </div>
                                </div>

                                {/* PROOF THUMBNAIL */}
                                <div>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.45rem' }}>
                                    Foto Bukti Pembayaran:
                                  </span>
                                  {resolvedProof ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                                      <div
                                        onClick={() => handleOpenTabletProof(resolvedProof, selectedTabletOrder)}
                                        style={{
                                          width: '84px',
                                          height: '84px',
                                          borderRadius: '0.5rem',
                                          overflow: 'hidden',
                                          border: '1px solid var(--border-light, #334155)',
                                          cursor: 'pointer',
                                          backgroundColor: '#000000',
                                          position: 'relative'
                                        }}
                                      >
                                        <AuthenticatedProofImage
                                          src={resolvedProof}
                                          alt="Bukti Transfer"
                                          apiToken={token}
                                          storeSlug={storeSlug}
                                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                        <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                          Foto Bukti Transfer
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenTabletProof(resolvedProof, selectedTabletOrder)}
                                          style={{
                                            minHeight: '36px',
                                            padding: '0.35rem 0.85rem',
                                            borderRadius: '0.45rem',
                                            background: 'rgba(255,255,255,0.06)',
                                            border: '1px solid var(--border-light, #334155)',
                                            color: 'var(--text-primary)',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.35rem'
                                          }}
                                        >
                                          <Eye size={13} />
                                          <span>Perbesar Foto Bukti</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{
                                      padding: '0.7rem',
                                      borderRadius: '0.5rem',
                                      background: 'rgba(245, 158, 11, 0.08)',
                                      border: '1px dashed rgba(245, 158, 11, 0.3)',
                                      color: '#f59e0b',
                                      fontSize: '0.76rem'
                                    }}>
                                      Belum ada foto bukti pembayaran yang diunggah.
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          }

                          if (isCoupon) {
                            return (
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                background: 'rgba(16, 185, 129, 0.06)',
                                border: '1px solid rgba(16, 185, 129, 0.25)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.65rem'
                              }}>
                                <CheckCircle2 size={18} color="#10b981" />
                                <div>
                                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#10b981' }}>
                                    Aktivasi Bebas Biaya (Kupon 100% / Gratis)
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                                    Paket langganan aktif tanpa tagihan tunai. Kupon: <strong>{selectedTabletOrder.coupon_code || 'BEBAS BIAYA'}</strong>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return null;
                        })()}

                        {/* STATUS CALLOUTS */}
                        {(() => {
                          const st = selectedTabletOrder.payment_status || selectedTabletOrder.status;
                          if (st === 'pending_verification') {
                            return (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: 'rgba(59, 130, 246, 0.1)',
                                border: '1px solid rgba(59, 130, 246, 0.25)',
                                color: '#3b82f6',
                                fontSize: '0.78rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <Clock size={16} />
                                <span>Bukti transfer sedang dalam antrean verifikasi staf keuangan Catavor (1x24 jam kerja).</span>
                              </div>
                            );
                          }
                          if (st === 'rejected') {
                            return (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: '#ef4444',
                                fontSize: '0.78rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.2rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800 }}>
                                  <XCircle size={16} />
                                  <span>Pembayaran Ditolak Verifikator</span>
                                </div>
                                <div style={{ fontSize: '0.74rem' }}>
                                  Alasan: <strong>{selectedTabletOrder.rejection_reason || 'Bukti transfer tidak valid atau dana belum terverifikasi di mutasi.'}</strong>
                                </div>
                              </div>
                            );
                          }
                          if (st === 'paid') {
                            return (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: 'rgba(16, 185, 129, 0.1)',
                                border: '1px solid rgba(16, 185, 129, 0.25)',
                                color: '#10b981',
                                fontSize: '0.78rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <CheckCircle2 size={16} />
                                <span>Pembayaran telah lunas dan paket langganan telah aktif.</span>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </>
                    )}
                  </div>

                  {/* MODAL FOOTER */}
                  <div style={{
                    padding: '0.9rem 1.4rem',
                    borderTop: '1px solid var(--border-light, #334155)',
                    backgroundColor: 'var(--bg-deep, #0f172a)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '0.75rem'
                  }}>
                    <button
                      type="button"
                      onClick={handleCloseTabletOrder}
                      style={{
                        minHeight: '42px',
                        padding: '0.5rem 1.75rem',
                        borderRadius: '0.55rem',
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        color: '#0f172a',
                        fontSize: '0.86rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PROOF LIGHTBOX (TABLET NATIVE ZOOM & PAN) */}
            {previewTabletProofImg && createPortal(
              <ProofLightbox
                imageUrl={previewTabletProofImg}
                onClose={handleCloseTabletProof}
                isMobile={false}
              />,
              document.body
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 5: PENGATURAN KATALOG (Settings dengan Tema Dinamis & Parity Desktop)
            =================================================================== */}
        {activeTab === 'settings' && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletStoreSettingsView
            storeSlug={storeSlug}
            token={token}
            quota={quota}
            isNavExpanded={isNavExpanded}
            onThemeChange={(newTheme) => {
              if (onThemeChange) onThemeChange(newTheme);
              setStoreSettings(prev => ({ ...prev, store_theme: newTheme }));
            }}
            showToast={showToast}
            onOpenSubscriptionModal={() => setIsSubModalOpen(true)}
            onRefreshQuota={() => fetchQuota(true)}
            onViewPublicCatalog={onViewPublicCatalog}
            onUnauthorized={onUnauthorized}
            onSlugChanged={(_newSlug) => {
              fetchStoreProfile(true);
            }}
            onTokenUpdate={onTokenUpdate}
            onStoreUpdated={(updated) => {
              if (updated.store_logo_url || updated.logo_url) {
                setStoreSettings(prev => ({
                  ...prev,
                  logo_url: updated.store_logo_url || updated.logo_url,
                  name: updated.name || updated.store_title || prev.name
                }));
              }
              fetchStoreProfile(true);
              fetchUserStores(true);
            }}
            handleUploadImage={handleUploadImage}
          />
</React.Suspense>
        )}

        {/* ===================================================================
            TAB 6: AKUN & KEAMANAN (Profile, Password, Sessions, Danger Zone)
            =================================================================== */}
        {activeTab === 'profile' && (
          <div style={{
            flex: 1,
            minHeight: 0,
            height: '100%',
            maxHeight: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            <div style={{
              maxWidth: '1040px',
              margin: '0 auto',
              padding: '1.75rem 2rem 8rem 2rem',
              width: '100%',
              boxSizing: 'border-box',
              overflowX: 'hidden'
            }}>
            {/* Segmented Control Header with Guaranteed Consistent Tab Bar Position (Desktop Parity with Tablet Ergonomics) */}
            <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem' }}>
              {/* Row 1: Page Title and Subtitle */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.85rem' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'var(--primary-glow)', border: '1px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    Akun &amp; Keamanan
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0', lineHeight: 1.4 }}>
                    Kelola kredensial akun, sesi login aktif, log audit riwayat, dan penutupan akun katalog.
                  </p>
                </div>
              </div>

              {/* Row 2: Dedicated Full-Width Segmented SubTab Track with Zero Page-Level Horizontal Spill */}
              <div 
                className="no-scrollbar"
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  minWidth: 0,
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  overscrollBehaviorX: 'contain',
                  paddingBottom: '2px',
                  marginBottom: '0.85rem',
                  boxSizing: 'border-box'
                }}
              >
                <div 
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: 'var(--bg-deep)',
                    padding: '0.35rem',
                    borderRadius: '0.75rem',
                    border: '1px solid var(--border-light)'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setProfileSubTab('info')}
                    style={{
                      minHeight: '40px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: profileSubTab === 'info' ? '1px solid var(--primary)' : '1px solid transparent',
                      backgroundColor: profileSubTab === 'info' ? 'var(--primary)' : 'transparent',
                      color: profileSubTab === 'info' ? '#ffffff' : 'var(--text-secondary)',
                      boxShadow: profileSubTab === 'info' ? '0 2px 8px var(--primary-glow)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <UserCheck size={15} />
                    <span>Profil Pengguna</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileSubTab('devices')}
                    style={{
                      minHeight: '40px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? '1px solid var(--primary)' : '1px solid transparent',
                      backgroundColor: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? 'var(--primary)' : 'transparent',
                      color: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? '#ffffff' : 'var(--text-secondary)',
                      boxShadow: (profileSubTab === 'devices' || (profileSubTab as string) === 'security') ? '0 2px 8px var(--primary-glow)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <Smartphone size={15} />
                    <span>Sesi &amp; Perangkat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileSubTab('audit_logs')}
                    style={{
                      minHeight: '40px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? '1px solid var(--primary)' : '1px solid transparent',
                      backgroundColor: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? 'var(--primary)' : 'transparent',
                      color: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? '#ffffff' : 'var(--text-secondary)',
                      boxShadow: (profileSubTab === 'audit_logs' || (profileSubTab as string) === 'logs') ? '0 2px 8px var(--primary-glow)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <History size={15} />
                    <span>Riwayat Log &amp; Audit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProfileSubTab('danger')}
                    style={{
                      minHeight: '40px',
                      padding: '0.45rem 1rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      border: profileSubTab === 'danger' ? '1px solid var(--border-light)' : '1px solid transparent',
                      backgroundColor: profileSubTab === 'danger' ? 'var(--bg-card, rgba(255,255,255,0.06))' : 'transparent',
                      color: profileSubTab === 'danger' ? 'var(--text-primary)' : 'var(--text-secondary)',
                      boxShadow: profileSubTab === 'danger' ? 'var(--shadow-sm)' : 'none',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <FolderMinus size={15} />
                    <span>Penutupan Akun &amp; Katalog</span>
                  </button>
                </div>
              </div>

              {/* Dedicated Description Row: Ditempatkan di bawah baris judul & tab dengan min-height stabil */}
              <div style={{ minHeight: '38px', display: 'flex', alignItems: 'center' }}>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text-primary)', marginRight: '0.35rem' }}>
                    {profileSubTab === 'info'
                      ? 'Profil Pengelola Katalog:'
                      : (profileSubTab === 'devices' || (profileSubTab as string) === 'security')
                        ? 'Keamanan & Sesi Perangkat:'
                        : profileSubTab === 'danger'
                          ? 'Penutupan Akun & Katalog:'
                          : 'Riwayat Aktivitas & Log Audit:'}
                  </strong>
                  {profileSubTab === 'info' 
                    ? 'Kelola identitas akun pengelola katalog Anda dan perbarui nama profil tampilan.' 
                    : (profileSubTab === 'devices' || (profileSubTab as string) === 'security')
                      ? 'Pantau semua perangkat komputer dan smartphone yang sedang aktif terhubung ke akun Anda.'
                      : profileSubTab === 'danger'
                        ? 'Opsi lanjutan untuk menghapus profil katalog aktif atau mengajukan penutupan akun pengguna permanen.'
                        : 'Riwayat aktivitas katalog, perubahan harga, password, serta login Anda'}
                </p>
              </div>
            </div>

            {/* SUB-TAB 1: PROFIL PENGGUNA (Desktop Parity with Tablet Ergonomics) */}
            {profileSubTab === 'info' && (
              <div className="glass-panel" style={{
                maxWidth: '640px',
                padding: '1.75rem',
                borderRadius: '1rem',
                border: '1px solid var(--border-light)',
                background: 'var(--card-bg-gradient)'
              }}>
                {profileSuccess && (
                  <div className="alert-message alert-success" style={{ marginBottom: '1.25rem' }}>
                    <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                    <span>{profileSuccess}</span>
                  </div>
                )}
                {profileError && (
                  <div className="alert-message alert-error" style={{ marginBottom: '1.25rem' }}>
                    <AlertCircle size={16} style={{ flexShrink: 0 }} />
                    <span>{profileError}</span>
                  </div>
                )}

                {/* Account Summary Overview Card */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '0.85rem',
                  marginBottom: '1.5rem',
                  padding: '1.1rem',
                  borderRadius: '0.85rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)'
                }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Role Akun</span>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--primary)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Shield size={14} />
                      {(adminUser?.role === 'superadmin' || adminUser?.is_superadmin) ? 'Superadmin Platform' : 'Pengelola Katalog (Merchant)'}
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>ID Akun Pengguna</span>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.2rem', fontFamily: 'monospace' }}>
                      #{adminUser?.id || currentUser?.id || '-'}
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Status Otentikasi</span>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#10b981', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Check size={14} />
                      Aktif &amp; Terverifikasi
                    </div>
                  </div>
                </div>

                {/* Edit Profile Name Form */}
                <form noValidate onSubmit={handleUpdateProfileName} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div className="form-group" data-field-key="profile_name">
                    <label className="form-label">
                      Nama Lengkap Pengelola / Admin *
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Nama lengkap Anda..."
                      value={profileName}
                      onChange={(e) => {
                        setProfileName(e.target.value);
                        if (profileFieldErrors.name) setProfileFieldErrors(prev => ({ ...prev, name: undefined }));
                      }}
                      style={catalogInvalidInputStyle(profileFieldErrors.name)}
                    />
                    <CatalogFieldError message={profileFieldErrors.name} />
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0' }}>
                      Nama ini digunakan sebagai identitas akun pengelola dan ditampilkan pada catatan riwayat log aktivitas.
                    </p>
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <label className="form-label" style={{ margin: 0 }}>
                        Alamat Email Login Terdaftar
                      </label>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Lock size={12} /> Terkunci
                      </span>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="email" 
                        className="form-input"
                        disabled
                        value={adminUser?.email || currentUser?.email || ''}
                        style={{
                          opacity: 0.85,
                          cursor: 'not-allowed',
                          paddingRight: '2.5rem'
                        }}
                      />
                      <div style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                        <Lock size={15} />
                      </div>
                    </div>
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0', lineHeight: 1.4 }}>
                      Alamat email terdaftar dikunci untuk integritas keamanan Single Sign-On (SSO) dan sinkronisasi hak kelola lintas katalog.
                    </p>
                  </div>

                  <div style={{
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.75rem',
                    padding: '0.85rem 1rem',
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem'
                  }}>
                    <Info size={16} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <strong style={{ color: 'var(--text-primary)' }}>Catatan Keamanan Akun:</strong> Kata sandi dan email akun Anda tersinkronisasi dengan sistem autentikasi pusat. Jika memerlukan pemulihan akses, gunakan fitur lupa sandi di halaman login utama.
                    </div>
                  </div>

                  <div>
                    <button 
                      type="submit" 
                      className="btn-primary"
                      disabled={updatingProfileName || !profileName.trim() || profileName.trim() === (adminUser?.name || currentUser?.name || '')}
                      style={{ padding: '0.65rem 1.6rem', fontSize: '0.85rem', fontWeight: 800 }}
                    >
                      {updatingProfileName ? (
                        <>
                          <RefreshCw size={15} className="animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <span>Simpan Nama Profil</span>
                      )}
                    </button>
                  </div>
                </form>

                {/* Backup Password Accordion Section */}
                <div style={{
                  marginTop: '1.5rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.85rem',
                  padding: '1.15rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Key size={16} style={{ color: 'var(--primary)' }} />
                        <span>{hasCustomPassword ? 'Ubah Kata Sandi Akun' : 'Kata Sandi Akun Cadangan (Opsional)'}</span>
                      </div>
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
                        {hasCustomPassword
                          ? 'Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan akun dan proteksi data toko Anda.'
                          : 'Setel kata sandi agar Anda tetap dapat login manual via email & kata sandi jika sewaktu-waktu Google SSO mengalami gangguan.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBackupPasswordSection(!showBackupPasswordSection)}
                      className="btn-secondary"
                      style={{ padding: '0.45rem 0.95rem', fontSize: '0.76rem', borderRadius: '0.5rem', fontWeight: 700 }}
                    >
                      {showBackupPasswordSection ? 'Tutup Formulir' : (hasCustomPassword ? 'Ubah Kata Sandi' : 'Setel Kata Sandi')}
                    </button>
                  </div>

                  {showBackupPasswordSection && (
                    <div style={{ marginTop: '1.1rem', paddingTop: '1.1rem', borderTop: '1px solid var(--border-light)' }}>
                      {backupPasswordSuccess && (
                        <div 
                          className="animate-fade-in"
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            background: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.28)',
                            backdropFilter: 'blur(8px)',
                            marginBottom: '0.95rem',
                            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.08)'
                          }}
                        >
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: 'rgba(16, 185, 129, 0.16)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#10b981',
                            marginTop: '1px'
                          }}>
                            <CheckCircle2 size={16} strokeWidth={2.5} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#10b981', letterSpacing: '0.01em' }}>
                                Berhasil Disimpan
                              </span>
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                background: 'rgba(16, 185, 129, 0.2)',
                                color: '#10b981',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em'
                              }}>
                                Sandi Aktif
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                              {backupPasswordSuccess}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBackupPasswordSuccess(null)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              padding: '0.2rem',
                              borderRadius: '0.35rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.7,
                              flexShrink: 0
                            }}
                            title="Tutup pemberitahuan"
                            aria-label="Tutup pemberitahuan"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}

                      {backupPasswordError && (
                        <div 
                          className="animate-fade-in"
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.75rem',
                            padding: '0.85rem 1rem',
                            borderRadius: '0.75rem',
                            background: 'rgba(239, 68, 68, 0.08)',
                            border: '1px solid rgba(239, 68, 68, 0.28)',
                            backdropFilter: 'blur(8px)',
                            marginBottom: '0.95rem',
                            boxShadow: '0 4px 16px rgba(239, 68, 68, 0.08)'
                          }}
                        >
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: 'rgba(239, 68, 68, 0.16)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            color: '#ef4444',
                            marginTop: '1px'
                          }}>
                            <AlertCircle size={16} strokeWidth={2.5} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ef4444', letterSpacing: '0.01em' }}>
                                Gagal Menyimpan
                              </span>
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                background: 'rgba(239, 68, 68, 0.2)',
                                color: '#ef4444',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em'
                              }}>
                                Perhatian
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                              {backupPasswordError}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBackupPasswordError(null)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              padding: '0.2rem',
                              borderRadius: '0.35rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.7,
                              flexShrink: 0
                            }}
                            title="Tutup pemberitahuan"
                            aria-label="Tutup pemberitahuan"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}

                      {/* Petunjuk Kriteria Keamanan Kata Sandi */}
                      <div style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.75rem',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--border-light)',
                        marginBottom: '0.95rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <ShieldCheck size={16} style={{ color: 'var(--primary)' }} />
                            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Kriteria Keamanan Kata Sandi (Standar Industri)
                            </span>
                          </div>
                          <span style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '999px',
                            background: 'rgba(59, 130, 246, 0.12)',
                            color: '#60a5fa',
                            border: '1px solid rgba(59, 130, 246, 0.25)'
                          }}>
                            Best Practice
                          </span>
                        </div>
                        <p style={{ margin: '0 0 0.55rem 0', fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                          Demi menjaga keamanan akun toko dari serangan brute-force, kata sandi mengikuti standar NIST SP 800-63B:
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.45rem' }}>
                          {[
                            { label: 'Minimal 10 karakter', valid: [...(passwordForm.new_password || '')].length >= 10 },
                            { label: 'Maksimal 72 karakter/byte', valid: (passwordForm.new_password?.length || 0) > 0 && new TextEncoder().encode(passwordForm.new_password || '').length <= 72 },
                            { label: 'Kombinasi huruf & angka/simbol (bila < 15 kar)', valid: [...(passwordForm.new_password || '')].length >= 15 || (/[a-zA-Z]/.test(passwordForm.new_password || '') && (/[0-9]/.test(passwordForm.new_password || '') || /[^a-zA-Z0-9\s]/.test(passwordForm.new_password || ''))) },
                          ].map((req, idx) => (
                            <div
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                fontSize: '0.71rem',
                                fontWeight: req.valid ? 700 : 500,
                                color: req.valid ? '#10b981' : 'var(--text-secondary)',
                                transition: 'all 0.2s ease'
                              }}
                            >
                              <div style={{
                                width: '15px',
                                height: '15px',
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: req.valid ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                                color: req.valid ? '#10b981' : 'var(--text-secondary)',
                                flexShrink: 0
                              }}>
                                {req.valid ? <Check size={10} strokeWidth={3} /> : <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'currentColor' }} />}
                              </div>
                              <span>{req.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {profilePasswordMode === 'otp' ? (
                        <div style={{
                          marginTop: '0.85rem',
                          padding: '1.25rem',
                          borderRadius: '0.75rem',
                          background: 'var(--bg-deep)',
                          border: '1.5px solid var(--border-light)',
                          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '8px',
                                background: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                                color: 'var(--primary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <Key size={16} />
                              </div>
                              <div>
                                <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Pemulihan Kata Sandi via OTP Email
                                </h4>
                                <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                                  Kode OTP akan dikirimkan ke email terdaftar: <strong style={{ color: 'var(--primary)', fontWeight: 700 }}>{adminUser?.email || currentUser?.email}</strong>
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setProfilePasswordMode('standard');
                                setProfileOtpError(null);
                                setProfileOtpSuccess(null);
                              }}
                              className="btn-dynamic-outline"
                              title="Kembali menggunakan kata sandi lama / saat ini"
                            >
                              <ArrowLeft size={13} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                              <span>Batal &amp; Gunakan Sandi Lama</span>
                            </button>
                          </div>

                          {profileOtpSuccess && (
                            <div style={{
                              marginBottom: '0.85rem',
                              fontSize: '0.75rem',
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: 'rgba(16, 185, 129, 0.12)',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              color: '#10b981',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem'
                            }}>
                              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                              <span>{profileOtpSuccess}</span>
                            </div>
                          )}
                          {profileOtpError && (
                            <div style={{
                              marginBottom: '0.85rem',
                              fontSize: '0.75rem',
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: 'rgba(239, 68, 68, 0.12)',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              color: '#ef4444',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem'
                            }}>
                              <AlertCircle size={15} style={{ flexShrink: 0 }} />
                              <span>{profileOtpError}</span>
                            </div>
                          )}

                          {!profileOtpSent ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.75rem' }}>
                              <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                                Klik tombol di bawah untuk menerima 6-digit kode OTP ke alamat email terdaftar Anda guna mereset kata sandi akun secara aman.
                              </p>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={handleSendProfileBackupOTP}
                                  disabled={profileOtpLoading}
                                  className="btn-primary"
                                  style={{
                                    padding: '0.6rem 1.35rem',
                                    fontSize: '0.8rem',
                                    fontWeight: 800,
                                    borderRadius: '0.55rem',
                                    cursor: profileOtpLoading ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  <Mail size={15} />
                                  <span style={{ whiteSpace: 'nowrap' }}>{profileOtpLoading ? 'Mengirim OTP...' : 'Kirim Kode OTP'}</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div style={{ marginBottom: '0.85rem', maxWidth: '240px' }}>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.35rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                  Kode OTP 6-Digit
                                </label>
                                <input
                                  type="text"
                                  maxLength={6}
                                  placeholder="------"
                                  value={profileOtpCode}
                                  onChange={(e) => setProfileOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                                  className="form-input"
                                  style={{
                                    padding: '0.6rem',
                                    borderRadius: '0.5rem',
                                    fontSize: '1.35rem',
                                    fontWeight: 800,
                                    letterSpacing: '8px',
                                    textAlign: 'center',
                                    fontFamily: 'monospace',
                                    border: '2px solid var(--primary)',
                                    color: 'var(--primary)'
                                  }}
                                />
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginBottom: '0.85rem' }}>
                                <div className="form-group">
                                  <label className="form-label" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Kata Sandi Baru
                                  </label>
                                  <div style={{ position: 'relative' }}>
                                    <input
                                      type={showNewPassword ? 'text' : 'password'}
                                      className="form-input"
                                      placeholder="Minimal 10 karakter"
                                      value={passwordForm.new_password}
                                      onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                                      style={{ paddingRight: '2.5rem' }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowNewPassword(!showNewPassword)}
                                      style={{
                                        position: 'absolute',
                                        right: '0.65rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'none',
                                        border: 'none',
                                        padding: '0.25rem',
                                        cursor: 'pointer',
                                        color: 'var(--text-secondary)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                    >
                                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                  </div>
                                </div>
                                <div className="form-group">
                                  <label className="form-label" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                    Konfirmasi Kata Sandi Baru
                                  </label>
                                  <div style={{ position: 'relative' }}>
                                    <input
                                      type={showConfirmPassword ? 'text' : 'password'}
                                      className="form-input"
                                      placeholder="Ulangi kata sandi baru"
                                      value={passwordForm.confirm_password}
                                      onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                                      style={{ paddingRight: '2.5rem' }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                      style={{
                                        position: 'absolute',
                                        right: '0.65rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'none',
                                        border: 'none',
                                        padding: '0.25rem',
                                        cursor: 'pointer',
                                        color: 'var(--text-secondary)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                      title={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                    >
                                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={handleChangePassword}
                                  disabled={saving || profileOtpCode.length !== 6}
                                  className="btn-primary"
                                  style={{
                                    padding: '0.6rem 1.4rem',
                                    fontSize: '0.8rem',
                                    fontWeight: 800,
                                    cursor: (saving || profileOtpCode.length !== 6) ? 'not-allowed' : 'pointer',
                                    opacity: (saving || profileOtpCode.length !== 6) ? 0.6 : 1
                                  }}
                                >
                                  <CheckCircle2 size={15} />
                                  <span style={{ whiteSpace: 'nowrap' }}>{saving ? 'Memverifikasi...' : 'Verifikasi & Simpan'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSendProfileBackupOTP}
                                  disabled={profileOtpCooldown > 0 || profileOtpLoading}
                                  className="btn-secondary"
                                  style={{
                                    padding: '0.55rem 0.95rem',
                                    fontSize: '0.78rem',
                                    cursor: profileOtpCooldown > 0 ? 'default' : 'pointer',
                                    color: profileOtpCooldown > 0 ? 'var(--text-muted)' : 'var(--text-primary)'
                                  }}
                                >
                                  <RefreshCw size={13} className={profileOtpLoading ? 'animate-spin' : ''} />
                                  <span>{profileOtpCooldown > 0 ? `Kirim ulang OTP (${profileOtpCooldown}s)` : 'Kirim Ulang OTP'}</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <form noValidate onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.75rem' }}>
                          {hasCustomPassword && (
                            <div style={{ maxWidth: '460px' }} data-field-key="pwd_old_password">
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                                <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, margin: 0 }}>Kata Sandi Saat Ini</label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProfilePasswordMode('otp');
                                    setProfileOtpError(null);
                                    setProfileOtpSuccess(null);
                                  }}
                                  className="btn-dynamic-outline"
                                  title="Gunakan verifikasi OTP jika lupa kata sandi lama"
                                >
                                  Lupa Kata Sandi?
                                </button>
                              </div>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showOldPassword ? 'text' : 'password'}
                                  className="form-input"
                                  placeholder="Masukkan kata sandi akun saat ini"
                                  value={passwordForm.old_password}
                                  onChange={(e) => {
                                    setPasswordForm({ ...passwordForm, old_password: e.target.value });
                                    if (passwordFieldErrors.old_password) setPasswordFieldErrors(prev => ({ ...prev, old_password: undefined }));
                                  }}
                                  style={{ paddingRight: '2.5rem', ...catalogInvalidInputStyle(passwordFieldErrors.old_password) }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowOldPassword(!showOldPassword)}
                                  style={{
                                    position: 'absolute',
                                    right: '0.65rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    padding: '0.25rem',
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title={showOldPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                >
                                  {showOldPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              <CatalogFieldError message={passwordFieldErrors.old_password} />
                            </div>
                          )}

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
                            <div className="form-group" data-field-key="pwd_new_password">
                              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                                Kata Sandi Baru
                              </label>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showNewPassword ? 'text' : 'password'}
                                  className="form-input"
                                  placeholder="Minimal 10 karakter"
                                  value={passwordForm.new_password}
                                  onChange={(e) => {
                                    setPasswordForm({ ...passwordForm, new_password: e.target.value });
                                    if (passwordFieldErrors.new_password) setPasswordFieldErrors(prev => ({ ...prev, new_password: undefined }));
                                  }}
                                  style={{ paddingRight: '2.5rem', ...catalogInvalidInputStyle(passwordFieldErrors.new_password) }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowNewPassword(!showNewPassword)}
                                  style={{
                                    position: 'absolute',
                                    right: '0.65rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    padding: '0.25rem',
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                >
                                  {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              <CatalogFieldError message={passwordFieldErrors.new_password} />
                            </div>

                            <div className="form-group" data-field-key="pwd_confirm_password">
                              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700 }}>
                                Konfirmasi Kata Sandi Baru
                              </label>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showConfirmPassword ? 'text' : 'password'}
                                  className="form-input"
                                  placeholder="Ulangi kata sandi baru"
                                  value={passwordForm.confirm_password}
                                  onChange={(e) => {
                                    setPasswordForm({ ...passwordForm, confirm_password: e.target.value });
                                    if (passwordFieldErrors.confirm_password) setPasswordFieldErrors(prev => ({ ...prev, confirm_password: undefined }));
                                  }}
                                  style={{ paddingRight: '2.5rem', ...catalogInvalidInputStyle(passwordFieldErrors.confirm_password) }}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                  style={{
                                    position: 'absolute',
                                    right: '0.65rem',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    padding: '0.25rem',
                                    cursor: 'pointer',
                                    color: 'var(--text-secondary)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                >
                                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              <CatalogFieldError message={passwordFieldErrors.confirm_password} />
                            </div>
                          </div>

                          <div style={{ marginTop: '0.45rem' }}>
                            <button
                              type="submit"
                              disabled={saving}
                              className="btn-primary"
                              style={{
                                padding: '0.6rem 1.4rem',
                                fontSize: '0.82rem',
                                cursor: saving ? 'not-allowed' : 'pointer'
                              }}
                            >
                              {saving ? (
                                <>
                                  <RefreshCw size={15} className="animate-spin" />
                                  <span>Menyimpan...</span>
                                </>
                              ) : hasCustomPassword ? (
                                <>
                                  <Lock size={15} />
                                  <span>Perbarui Kata Sandi</span>
                                </>
                              ) : (
                                <>
                                  <Key size={15} />
                                  <span>Simpan Kata Sandi Cadangan</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 2: SESI & PERANGKAT TERHUBUNG */}
            {profileSubTab === 'devices' && (
              <div className="animate-fade-in">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<MFASettingsView
                  token={token}
                  apiBase="/api"
                  showToast={(type, message) => showToast(message, type as 'success' | 'error')}
                  onTokenUpdate={(newTok) => {
                    markClientSessionActive();
                    onTokenUpdate?.(COOKIE_SESSION_MARKER);
                  }}
                />
</React.Suspense>
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletConnectedDevicesView
                  token={token}
                  showToast={showToast}
                  onLogoutCurrent={onLogout}
                  onLogout={onLogout}
                  onUnauthorized={onUnauthorized}
                />
</React.Suspense>
              </div>
            )}

            {/* SUB-TAB 3: JEJAK AUDIT & LOG AKTIVITAS */}
            {profileSubTab === 'audit_logs' && (
              <div className="animate-fade-in">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletAuditLogsView
                  token={token}
                  currentUser={adminUser || currentUser}
                  storeSlug={storeSlug}
                  showToast={showToast}
                  onLogout={onLogout}
                  onUnauthorized={onUnauthorized}
                />
</React.Suspense>
              </div>
            )}

            {/* SUB-TAB 4: PENUTUPAN AKUN & KATALOG */}
            {profileSubTab === 'danger' && (
              <div className="animate-fade-in">
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletDangerZoneView
                  currentStore={currentStoreObj}
                  currentUser={adminUser || currentUser}
                  userStores={userStores}
                  token={token}
                  onStoreDeleted={handleStoreDeleted}
                  onAccountDeleted={handleAccountDeleted}
                  onExportCatalog={handleExportCatalog}
                  onExportCatalogJSON={handleExportCatalogJSON}
                  showToast={showToast}
                />
</React.Suspense>
              </div>
            )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 7: PUSAT NOTIFIKASI TOKO (Redesigned Single-Flow Full-Width Feed)
            =================================================================== */}
        {activeTab === 'notifications' && (
          <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {selectedNotif && normalizeNotification(selectedNotif).hasDetailArticle ? (() => {
              const norm = normalizeNotification(selectedNotif);
              const modCase = norm.modCase;

              if (modCase.isModeration) {
                return (
                  <div key={`tablet-notif-detail-mod-${selectedNotif.id}`} className="glass-panel" style={{ padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Top Navigation Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedNotif(null);
                          if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          padding: '0.5rem 1rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <ChevronLeft size={16} />
                        <span style={{ whiteSpace: 'nowrap' }}>Daftar Notifikasi</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          padding: '0.2rem 0.65rem',
                          borderRadius: '0.4rem',
                          color: modCase.statusColor,
                          backgroundColor: `${modCase.statusColor}18`,
                          border: `1px solid ${modCase.statusColor}40`
                        }}>
                          {modCase.statusBadge}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          • {modCase.issuedDateStr}
                        </span>
                      </div>
                    </div>

                    {/* Incident Banner */}
                    <div style={{
                      padding: '1.25rem',
                      borderRadius: '0.85rem',
                      backgroundColor: modCase.isRestored
                        ? 'rgba(16, 185, 129, 0.08)'
                        : modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix'
                        ? 'rgba(245, 158, 11, 0.08)'
                        : 'rgba(239, 68, 68, 0.08)',
                      border: `1px solid ${modCase.statusColor}40`,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '1rem'
                    }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.75rem',
                        backgroundColor: `${modCase.statusColor}20`,
                        border: `1px solid ${modCase.statusColor}50`,
                        color: modCase.statusColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        {modCase.isRestored ? <CheckCircle size={22} /> : modCase.actionTaken === 'item_needs_fix' ? <Edit3 size={22} /> : <ShieldAlert size={22} />}
                      </div>
                      <div>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                          {modCase.statusHeadline}
                        </h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                          {selectedNotif.message}
                        </p>
                      </div>
                    </div>

                    {/* Target & Report Info Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                      <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Entitas Terkait</span>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>{modCase.targetName || (modCase.targetType === 'store' ? 'Profil Toko' : 'Item Katalog')}</strong>
                      </div>
                      <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Nomor Berkas / Laporan</span>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>#{modCase.reportNumber || 'RPT-MODERASI'}</strong>
                      </div>
                      <div style={{ gridColumn: 'span 2', padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Kategori Pelanggaran / Evaluasi</span>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{modCase.reason}</strong>
                      </div>
                    </div>

                    {/* Admin Notes Quote Box */}
                    {modCase.notes && (
                      <div style={{
                        padding: '1rem 1.25rem',
                        borderRadius: '0.75rem',
                        backgroundColor: `${modCase.statusColor}10`,
                        borderLeft: `4px solid ${modCase.statusColor}`,
                        fontSize: '0.85rem',
                        lineHeight: 1.55,
                        fontStyle: 'italic',
                        color: 'var(--text-primary)'
                      }}>
                        <span style={{ fontWeight: 800, fontStyle: 'normal', color: modCase.statusColor }}>Catatan Tim Kepatuhan: </span>
                        "{modCase.notes}"
                      </div>
                    )}

                    {/* Detail Content (FormattedText) */}
                    {selectedNotif.detail_content && (
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.7, padding: '0.5rem 0' }}>
                        <FormattedText text={selectedNotif.detail_content} />
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedNotif(null);
                          if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-secondary)',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer'
                        }}
                      >
                        Tutup Rincian
                      </button>

                      {modCase.actionTaken === 'item_needs_fix' && (
                        <button
                          type="button"
                          onClick={() => handleOpenFixItemFromNotif(selectedNotif)}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.35rem',
                            borderRadius: '0.65rem',
                            backgroundColor: '#f59e0b',
                            color: '#ffffff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            boxShadow: '0 4px 14px rgba(245, 158, 11, 0.35)'
                          }}
                        >
                          <Edit3 size={16} />
                          <span>Perbaiki Item Sekarang</span>
                          <ArrowRight size={16} />
                        </button>
                      )}

                      {modCase.isAppealEligible && (
                        <button
                          type="button"
                          onClick={() => handleOpenAppealFromNotif(selectedNotif)}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.35rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--primary)',
                            color: '#ffffff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            boxShadow: '0 4px 14px var(--primary-glow)'
                          }}
                        >
                          <Scale size={16} />
                          <span>Ajukan Banding Kepatuhan</span>
                          <ArrowRight size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              // Standard Editorial Notification Article View
              return (
                <div key={`tablet-notif-detail-${selectedNotif.id}`} className="glass-panel" style={{ padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Top Navigation Bar */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNotif(null);
                        if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.5rem 1rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <ChevronLeft size={16} />
                      <span style={{ whiteSpace: 'nowrap' }}>Daftar Notifikasi</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        padding: '0.2rem 0.65rem',
                        borderRadius: '0.4rem',
                        color: norm.categoryColor,
                        backgroundColor: norm.categoryBg,
                        border: `1px solid ${norm.categoryBorder}`
                      }}>
                        {norm.category}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        • {norm.time}
                      </span>
                    </div>
                  </div>

                  {/* Title */}
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, lineHeight: 1.35 }}>
                    {norm.title}
                  </h2>

                  {/* Executive Lead Summary (if distinct from detail) */}
                  {norm.detailContent && norm.message && norm.detailContent.trim() !== norm.message.trim() && (
                    <div style={{
                      padding: '0.95rem 1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      borderLeft: `4px solid ${norm.categoryColor}`,
                      marginBottom: '0.25rem'
                    }}>
                      <p style={{
                        fontSize: '0.88rem',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        lineHeight: 1.55,
                        margin: 0
                      }}>
                        {norm.message.replace(/\*\*(.*?)\*\*/g, '$1')}
                      </p>
                    </div>
                  )}

                  {/* Full Body / Formatted Message */}
                  <div style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.75, padding: '0.5rem 0' }}>
                    <FormattedText text={norm.detailContent || norm.message} />
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)' }}>
                    <button
                      type="button"
                      onClick={() => setPendingNotifDelete({ kind: 'single', id: selectedNotif.id, title: selectedNotif.title })}
                      style={{
                        minHeight: '44px',
                        padding: '0.65rem 1.15rem',
                        borderRadius: '0.65rem',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        color: '#ef4444',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}
                    >
                      <Trash2 size={15} />
                      <span>Abaikan</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNotif(null);
                        if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                      }}
                      style={{
                        minHeight: '44px',
                        padding: '0.65rem 1.35rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-secondary)',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      Tutup Rincian
                    </button>

                    {norm.isTicketNotif && (
                      <button
                        type="button"
                        onClick={() => {
                          handleTrackNotifClick(selectedNotif.id);
                          handleNavigateTicketFromNotif(selectedNotif);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--primary)',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        <MessageSquare size={16} />
                        <span>{norm.ticketRef ? `Lihat Tiket CS #${norm.ticketRef}` : 'Buka Pusat Bantuan CS'}</span>
                        <ArrowRight size={16} />
                      </button>
                    )}

                    {norm.isDirectNav && norm.subTab && !norm.isTicketNotif && (
                      <button
                        type="button"
                        onClick={() => {
                          handleTrackNotifClick(selectedNotif.id);
                          handleNavigateSubTabFromNotif(norm.subTab, selectedNotif);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--primary)',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        <span>{norm.btnLabel || norm.displayLabel || 'Buka Menu Terkait'}</span>
                        <ArrowRight size={16} />
                      </button>
                    )}

                    {norm.isExternal && norm.actionUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          handleTrackNotifClick(selectedNotif.id);
                          safeOpenUrl(norm.actionUrl);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: '#3b82f6',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)'
                        }}
                      >
                        <ExternalLink size={16} />
                        <span>{norm.btnLabel || norm.displayLabel || 'Kunjungi Tautan Luar'}</span>
                      </button>
                    )}
                    </div>
                  </div>
                </div>
              );
            })() : (
              /* Single-Flow Full-Width Notification Center Feed */
              <div key="tablet-notif-list" className="glass-panel" style={{ padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Header Bar */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Bell size={20} style={{ color: 'var(--primary)' }} />
                      <span>Pusat Notifikasi Toko</span>
                    </h2>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                      Pantau pesanan, moderasi, pembaruan tiket CS, dan aktivitas toko Anda secara real-time.
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    {totalNotifUnread > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifsRead}
                        style={{
                          minHeight: '38px',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--primary)',
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <CheckCheck size={15} />
                        <span>Tandai Semua Dibaca</span>
                      </button>
                    )}
                    {notifications.some(n => n.read) && (
                      <button
                        type="button"
                        onClick={() => setPendingNotifDelete({ kind: 'clear_read', readCount: notifications.filter(n => n.read).length })}
                        style={{
                          minHeight: '38px',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                        title="Bersihkan riwayat notifikasi yang sudah dibaca"
                      >
                        <Trash2 size={14} />
                        <span>Bersihkan Terbaca</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fetchNotifications(1, notifFilter, notifDebouncedSearch)}
                      disabled={notifLoading}
                      style={{
                        minHeight: '38px',
                        minWidth: '38px',
                        padding: '0.45rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-secondary)',
                        cursor: notifLoading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Segarkan notifikasi"
                    >
                      <RefreshCw size={15} className={notifLoading ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                {/* 3 Metric Cards Grid (Informative KPI Readout Only) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block' }}>
                      Total Notifikasi Masuk
                    </span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {notifTotal || notifications.length}
                    </strong>
                  </div>

                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: notifUnreadCount > 0 ? '#ef4444' : 'var(--text-muted)', display: 'block' }}>
                      Belum Dibaca
                    </span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 800, color: notifUnreadCount > 0 ? '#ef4444' : 'var(--text-primary)' }}>
                      {notifUnreadCount}
                    </strong>
                  </div>

                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#10b981', display: 'block' }}>
                      Terbaca
                    </span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>
                      {notifReadCount}
                    </strong>
                  </div>
                </div>

                {/* Search Bar & Filter Tabs */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ position: 'relative', width: '100%' }}>
                    <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      placeholder="Cari judul, pesan, nomor laporan..."
                      value={notifSearchQuery}
                      onChange={(e) => setNotifSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.6rem 2.2rem 0.6rem 2.4rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontSize: '0.84rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    {notifSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setNotifSearchQuery('')}
                        aria-label="Bersihkan pencarian notifikasi"
                        style={{
                          position: 'absolute',
                          right: '0.75rem',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.25rem'
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '2px', WebkitOverflowScrolling: 'touch' }}>
                    {[
                      { key: 'all', label: 'Semua', count: notifTotal || notifications.length },
                      { key: 'unread', label: 'Belum Dibaca', count: notifUnreadCount, badgeColor: '#ef4444' },
                      { key: 'read', label: 'Terbaca', count: notifReadCount, badgeColor: '#10b981' },
                      { key: 'security', label: 'Keamanan & Moderasi', count: notifSecurityCount, badgeColor: '#f43f5e' },
                      { key: 'system', label: 'Sistem Toko', count: notifSystemCount }
                    ].map(f => {
                      const isActive = notifFilter === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => handleNotifFilterChange(f.key as any)}
                          style={{
                            minHeight: '36px',
                            padding: '0.35rem 0.85rem',
                            borderRadius: '999px',
                            border: '1px solid',
                            borderColor: isActive ? 'var(--primary)' : 'var(--border-light)',
                            backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-deep)',
                            color: isActive ? '#ffffff' : 'var(--text-secondary)',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <span>{f.label}</span>
                          <span style={{
                            fontSize: '0.68rem',
                            padding: '0.1rem 0.4rem',
                            borderRadius: '999px',
                            backgroundColor: isActive ? 'rgba(255, 255, 255, 0.25)' : (f.badgeColor ? `${f.badgeColor}22` : 'rgba(255, 255, 255, 0.08)'),
                            color: isActive ? '#ffffff' : (f.badgeColor || 'var(--text-muted)'),
                            fontWeight: 800
                          }}>
                            {f.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Notifications Feed */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {notifLoading && notifications.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3.5rem 1rem', gap: '0.75rem', color: 'var(--text-muted)' }}>
                      <RefreshCw size={24} className="animate-spin" style={{ color: 'var(--primary)' }} />
                      <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Memuat notifikasi...</span>
                    </div>
                  ) : notifications.length === 0 ? (
                    notifSearchQuery.trim() ? (
                      <div style={{ padding: '2.5rem 1rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px dashed var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                        <Search size={28} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, margin: '0 0 0.3rem 0' }}>Tidak Ditemukan Notifikasi</h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 0.75rem 0' }}>
                          Tidak ada riwayat yang cocok dengan kata kunci "{notifSearchQuery}".
                        </p>
                        <button
                          type="button"
                          onClick={() => setNotifSearchQuery('')}
                          style={{
                            padding: '0.45rem 1rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'var(--primary)',
                            color: '#ffffff',
                            border: 'none',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Hapus Pencarian
                        </button>
                      </div>
                    ) : (
                      <div style={{ padding: '3rem 1.5rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px dashed var(--border-light)', backgroundColor: 'var(--bg-deep)', color: 'var(--text-muted)' }}>
                        <Bell size={32} style={{ marginBottom: '0.65rem', opacity: 0.6 }} />
                        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.3rem 0' }}>
                          {notifFilter === 'unread'
                            ? 'Tidak Ada Notifikasi Belum Dibaca'
                            : notifFilter === 'read'
                              ? 'Belum Ada Notifikasi Terbaca'
                              : 'Tidak Ada Notifikasi'}
                        </h4>
                        <p style={{ fontSize: '0.8rem', margin: 0 }}>
                          {notifFilter === 'unread'
                            ? 'Semua pemberitahuan Anda sudah dibaca.'
                            : notifFilter === 'read'
                              ? 'Notifikasi yang sudah Anda buka atau tandai dibaca akan tampil di sini.'
                              : 'Semua pembaruan sistem dan aktivitas toko Anda akan tampil di sini.'}
                        </p>
                      </div>
                    )
                  ) : (
                    notifications.map(rawNotif => {
                      const norm = normalizeNotification(rawNotif);
                      const isBannedNotif = norm.modCase?.actionTaken === 'item_banned' || norm.modCase?.actionTaken === 'account_banned' || norm.modCase?.actionTaken === 'catalog_banned';
                      const isWarningNotif = norm.modCase?.actionTaken === 'warning_issued' || norm.modCase?.actionTaken === 'item_needs_fix' || rawNotif.type === 'warning';

                      return (
                        <div
                          key={rawNotif.id}
                          onClick={() => {
                            handleMarkNotifRead(rawNotif.id);
                            if (norm.hasDetailArticle) {
                              handleTrackNotifClick(rawNotif.id);
                              setSelectedNotif(rawNotif);
                              if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications?id=${rawNotif.id}`);
                            } else if (norm.isTicketNotif) {
                              handleTrackNotifClick(rawNotif.id);
                              handleNavigateTicketFromNotif(rawNotif);
                            } else if (norm.isDirectNav && norm.subTab) {
                              handleTrackNotifClick(rawNotif.id);
                              handleNavigateSubTabFromNotif(norm.subTab, rawNotif);
                            } else if (norm.isExternal && norm.actionUrl) {
                              handleTrackNotifClick(rawNotif.id);
                              safeOpenUrl(norm.actionUrl);
                            }
                          }}
                          style={{
                            padding: '1.15rem 1.35rem',
                            borderRadius: '0.85rem',
                            backgroundColor: norm.read ? 'var(--bg-card)' : 'var(--card-bg-gradient)',
                            border: norm.read
                              ? '1px solid var(--border-light)'
                              : isBannedNotif
                              ? '1.5px solid #ef4444'
                              : isWarningNotif
                              ? '1.5px solid #f59e0b'
                              : `1.5px solid ${norm.categoryColor}`,
                            borderLeft: !norm.read
                              ? (isBannedNotif ? '4px solid #ef4444' : isWarningNotif ? '4px solid #f59e0b' : `4px solid ${norm.categoryColor}`)
                              : '1px solid var(--border-light)',
                            boxShadow: !norm.read ? `0 4px 18px ${norm.categoryBg}` : '0 2px 6px rgba(0, 0, 0, 0.03)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem',
                            transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                          }}
                        >
                          {/* Top Meta Line: Badge, Read Indicator & Timestamp */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              {!norm.read && (
                                <span style={{
                                  width: '7px',
                                  height: '7px',
                                  borderRadius: '50%',
                                  backgroundColor: isBannedNotif ? '#ef4444' : isWarningNotif ? '#f59e0b' : norm.categoryColor,
                                  display: 'inline-block'
                                }} />
                              )}
                              <span style={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                padding: '0.12rem 0.5rem',
                                borderRadius: '0.35rem',
                                color: isBannedNotif ? '#ef4444' : norm.categoryColor,
                                backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.12)' : norm.categoryBg,
                                border: isBannedNotif ? '1px solid rgba(239, 68, 68, 0.35)' : `1px solid ${norm.categoryBorder}`
                              }}>
                                {isBannedNotif ? 'KEAMANAN • SANKSI' : norm.category}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                {norm.time}
                              </span>
                              {norm.read ? (
                                <span style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 700, backgroundColor: 'rgba(16, 185, 129, 0.1)', padding: '0.1rem 0.45rem', borderRadius: '0.3rem' }}>
                                  Terbaca
                                </span>
                              ) : (
                                <span style={{ fontSize: '0.68rem', color: isBannedNotif ? '#ef4444' : 'var(--primary)', fontWeight: 800, backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.1)' : 'var(--primary-glow)', padding: '0.1rem 0.45rem', borderRadius: '0.3rem' }}>
                                  Baru
                                </span>
                              )}
                              <button
                                type="button"
                                title="Abaikan notifikasi"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingNotifDelete({ kind: 'single', id: rawNotif.id, title: rawNotif.title || norm.title });
                                }}
                                style={{
                                  minWidth: '44px',
                                  minHeight: '44px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderRadius: '0.5rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'transparent',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer'
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Full Title (Never truncated) */}
                          <h3 style={{
                            fontSize: '0.98rem',
                            fontWeight: norm.read ? 700 : 800,
                            color: 'var(--text-primary)',
                            margin: 0,
                            lineHeight: 1.35
                          }}>
                            {norm.title}
                          </h3>

                          {/* Message Body: FULL TEXT SHOWN DIRECTLY, NO TRUNCATION! */}
                          <p style={{
                            fontSize: '0.84rem',
                            color: 'var(--text-secondary)',
                            margin: 0,
                            lineHeight: 1.55,
                            wordBreak: 'break-word',
                            whiteSpace: 'pre-wrap'
                          }}>
                            {(norm.message || '').replace(/\*\*(.*?)\*\*/g, '$1')}
                          </p>

                          {/* Catatan Admin Pengelola Callout Box (if present) */}
                          {norm.modCase?.notes && !norm.modCase.notes.startsWith('Ditemukan ketidaksesuaian') && (
                            <div style={{
                              padding: '0.5rem 0.75rem',
                              borderRadius: '0.5rem',
                              backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.08)' : isWarningNotif ? 'rgba(245, 158, 11, 0.08)' : 'rgba(255, 255, 255, 0.04)',
                              borderLeft: isBannedNotif ? '3.5px solid #ef4444' : isWarningNotif ? '3.5px solid #f59e0b' : '3.5px solid var(--primary)',
                              fontSize: '0.78rem',
                              color: 'var(--text-primary)',
                              fontStyle: 'italic',
                              lineHeight: 1.45,
                              marginTop: '0.2rem'
                            }}>
                              <span style={{ fontWeight: 800, fontStyle: 'normal', color: isBannedNotif ? '#ef4444' : isWarningNotif ? '#f59e0b' : 'var(--primary)' }}>
                                Catatan Tim Admin:{" "}
                              </span>
                              "{norm.modCase.notes}"
                            </div>
                          )}

                          {/* ACTION BUTTON AREA */}
                          {/* 1. Type B: Direct Action / Navigation / External Link */}
                          {(norm.isTicketNotif || norm.isDirectNav || norm.isExternal || norm.modCase?.actionTaken === 'item_needs_fix') && !norm.hasDetailArticle && (
                            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              {norm.modCase?.actionTaken === 'item_needs_fix' ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenFixItemFromNotif(rawNotif);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    padding: '0.4rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(245, 158, 11, 0.16)',
                                    color: '#f59e0b',
                                    border: '1px solid rgba(245, 158, 11, 0.45)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <Edit3 size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>Perbaiki Item Sekarang</span>
                                  <ArrowRight size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : norm.isTicketNotif ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleNavigateTicketFromNotif(rawNotif);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    padding: '0.4rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(2, 132, 199, 0.14)',
                                    color: '#0284c7',
                                    border: '1px solid rgba(2, 132, 199, 0.4)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <MessageSquare size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>{norm.ticketRef ? `Buka Ruang Tiket CS #${norm.ticketRef}` : 'Buka Pusat Bantuan CS'}</span>
                                  <ArrowRight size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : norm.isDirectNav && norm.subTab ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTrackNotifClick(rawNotif.id);
                                    handleNavigateSubTabFromNotif(norm.subTab, rawNotif);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    padding: '0.4rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'var(--primary-glow)',
                                    color: 'var(--primary)',
                                    border: '1px solid var(--border-light)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <Layers size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>{norm.btnLabel || norm.displayLabel || 'Buka Menu Terkait'}</span>
                                  <ArrowRight size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : norm.isExternal && norm.actionUrl ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTrackNotifClick(rawNotif.id);
                                    safeOpenUrl(norm.actionUrl);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    padding: '0.4rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(59, 130, 246, 0.14)',
                                    color: '#3b82f6',
                                    border: '1px solid rgba(59, 130, 246, 0.4)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <ExternalLink size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>{norm.btnLabel || norm.displayLabel || 'Kunjungi Tautan Luar'}</span>
                                  <ExternalLink size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : null}
                            </div>
                          )}

                          {/* 2. Type C: Editorial Article / Formal Moderation Decision */}
                          {norm.hasDetailArticle && (
                            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMarkNotifRead(rawNotif.id);
                                  handleTrackNotifClick(rawNotif.id);
                                  setSelectedNotif(rawNotif);
                                  if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications?id=${rawNotif.id}`);
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem',
                                  padding: '0.4rem 0.95rem',
                                  borderRadius: '0.55rem',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.14)' : 'var(--primary)',
                                  color: '#ffffff',
                                  border: isBannedNotif ? '1px solid rgba(239, 68, 68, 0.4)' : 'none',
                                  boxShadow: isBannedNotif ? 'none' : '0 2px 8px var(--primary-glow)',
                                  cursor: 'pointer'
                                }}
                              >
                                <FileText size={13} style={{ strokeWidth: 2.5 }} />
                                <span>
                                  {norm.modCase?.actionTaken === 'item_banned' || norm.modCase?.actionTaken === 'account_banned' || norm.modCase?.actionTaken === 'catalog_banned'
                                    ? 'Buka Salinan Keputusan Sanksi'
                                    : norm.isModerationNotif && norm.modCase.isAppealEligible
                                    ? 'Ajukan Banding Kepatuhan'
                                    : 'Baca Artikel Lengkap'}
                                </span>
                                <ChevronRight size={13} style={{ strokeWidth: 2.5 }} />
                              </button>
                            </div>
                          )}

                          {/* 3. Type A: Notifikasi Singkat */}
                          {/* Teks lengkap sudah tampil di atas tanpa terpotong, tanpa tombol palsu */}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Segmented Pagination at Bottom */}
                <TabletSegmentedPagination
                  currentPage={notifPage}
                  totalPages={Math.max(1, Math.ceil(notifFilteredTotal / notifLimit))}
                  totalRecords={notifFilteredTotal}
                  pageSize={notifLimit}
                  onPageChange={(p) => fetchNotifications(p, notifFilter, notifDebouncedSearch)}
                  isLoading={notifLoading}
                />
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 8: PUSAT BANTUAN & TIKET CS (Master-Detail Split View)
            =================================================================== */}
        {activeTab === 'help' && (
          <ErrorBoundary sectionName="Pusat Bantuan & Tiket">
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletHelpdeskView
              token={token}
              storeSlug={storeSlug}
              settings={storeSettings}
              currentUser={currentUser}
              userStores={userStores}
              showToast={showToast}
              onUpdateUnreadCount={setSupportUnreadCount}
              initialSelectedTicketId={helpInitialTicketId}
              initialCreateDraft={helpInitialDraft}
              onConsumeInitialTicket={() => {
                setHelpInitialTicketId(null);
                setHelpInitialDraft(null);
              }}
              externalSseManaged={true}
              isNavExpanded={isNavExpanded}
            />
</React.Suspense>
          </ErrorBoundary>
        )}

        {/* ===================================================================
            TAB 9: KEBIJAKAN & KETENTUAN PLATFORM (TABLET NATIVE VIEW)
            =================================================================== */}
        {activeTab === 'policies' && (
          <ErrorBoundary sectionName="Kebijakan Platform">
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletPoliciesView
              onOpenHelpdesk={() => setActiveTab('help')}
            />
</React.Suspense>
          </ErrorBoundary>
        )}

        {/* ===================================================================
            TAB 10: BAGIKAN KATALOG & QR CODE
            =================================================================== */}
        {activeTab === 'share' && (
          <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat modul...</div>}>
<TabletShareCatalogView
            storeSlug={storeSlug || ''}
            storeTitle={storeSettings.name}
            storeLogoUrl={storeSettings.logo_url}
            storeSlogan={storeSettings.slogan}
            whatsappNumber={storeSettings.whatsapp_number}
            customDomain={storeSettings.custom_domain || quota?.custom_domain}
            customDomainStatus={storeSettings.custom_domain_status !== 'none' ? storeSettings.custom_domain_status : quota?.custom_domain_status}
            onToast={showToast}
          />
</React.Suspense>
        )}
      </main>

      {/* Product Filter Side Sheet (Tablet Native Standard) */}
      <TabletProductFilterSheet
        isOpen={isProductFilterOpen}
        onClose={() => setIsProductFilterOpen(false)}
        status={productStatusFilter}
        sort={productSortFilter}
        productType={productTypeFilter}
        categoryId={productCategoryFilter}
        stockStatus={productStockFilter === 'low' || productStockFilter === 'out' ? 'all' : (productStockFilter as 'all' | 'in_stock' | 'out_of_stock')}
        categories={categories}
        catalogMetrics={catalogMetrics || undefined}
        isHybridStore={isHybridStore}
        availableProductTypes={availableCatalogTypes}
        onApply={handleApplyProductFilters}
        onReset={handleResetAllFilters}
      />

      {/* ===================================================================
          RENAME MASTER CATEGORY MODAL (Tablet Native Standard)
          =================================================================== */}
      {renameMasterModalData && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            animation: 'fadeIn 0.18s ease'
          }}
          onClick={() => setRenameMasterModalData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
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
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Edit3 size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Ubah Nama Kategori
                  </h3>
                  {renameMasterModalData.fieldLabel && (
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {renameMasterModalData.fieldLabel}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRenameMasterModalData(null)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                  Nama Kategori Saat Ini:
                </label>
                <div style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.55rem',
                  backgroundColor: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  fontSize: '0.88rem',
                  fontWeight: 600
                }}>
                  {renameMasterModalData.oldValue}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                  Nama Baru Kategori *
                </label>
                <input
                  type="text"
                  placeholder="Masukkan nama baru kategori..."
                  value={renameMasterModalData.newValue}
                  onChange={(e) => setRenameMasterModalData({ ...renameMasterModalData, newValue: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (renameMasterModalData.newValue.trim() && !saving) {
                        handleRenameMasterOption(
                          renameMasterModalData.oldValue,
                          renameMasterModalData.newValue,
                          renameMasterModalData.productType
                        );
                      }
                    }
                  }}
                  autoFocus
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Informative Synchronize Note */}
              <div style={{
                padding: '0.75rem 0.95rem',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.22)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem'
              }}>
                <Info size={16} color="#3b82f6" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Perubahan nama kategori ini akan otomatis disinkronkan ke seluruh item katalog yang menggunakan kategori ini secara aman.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <button
                type="button"
                onClick={() => setRenameMasterModalData(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.55rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || !renameMasterModalData.newValue.trim() || renameMasterModalData.newValue.trim() === renameMasterModalData.oldValue}
                onClick={() => handleRenameMasterOption(
                  renameMasterModalData.oldValue,
                  renameMasterModalData.newValue,
                  renameMasterModalData.productType
                )}
                style={{
                  minHeight: '44px',
                  padding: '0 1.5rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: (saving || !renameMasterModalData.newValue.trim() || renameMasterModalData.newValue.trim() === renameMasterModalData.oldValue) ? 'not-allowed' : 'pointer',
                  opacity: (saving || !renameMasterModalData.newValue.trim() || renameMasterModalData.newValue.trim() === renameMasterModalData.oldValue) ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Save size={15} />
                <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          DELETE & REASSIGN MASTER CATEGORY MODAL (Tablet Native Standard)
          =================================================================== */}
      {deleteMasterModalData && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            animation: 'fadeIn 0.18s ease'
          }}
          onClick={() => setDeleteMasterModalData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '500px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              animation: 'scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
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
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#ef4444' }}>
                    Konfirmasi Hapus Kategori
                  </h3>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Pengalihan Relasi Item Katalog Wajib Dilakukan
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteMasterModalData(null)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.5 }}>
                Anda akan menghapus kategori <strong style={{ color: 'var(--text-primary)' }}>"{deleteMasterModalData.value}"</strong>. 
                Seluruh item katalog yang saat ini menggunakan kategori ini akan dialihkan ke kategori pengganti di bawah ini.
              </p>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                  Pilih Kategori Pengganti *
                </label>
                <TabletCustomSelect
                  value={deleteMasterModalData.selectedReplacement}
                  onChange={(val) => setDeleteMasterModalData({
                    ...deleteMasterModalData,
                    selectedReplacement: val
                  })}
                  options={deleteMasterModalData.replacementOptions.map(opt => ({
                    value: opt,
                    label: opt
                  }))}
                  placeholder="Pilih Kategori Pengganti..."
                  triggerStyle={{ minHeight: '44px', fontSize: '0.88rem' }}
                />
              </div>

              {/* Informative Note */}
              <div style={{
                padding: '0.75rem 0.95rem',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem'
              }}>
                <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  Tindakan ini tidak dapat dibatalkan. Kategori lama akan dihapus permanen dari daftar etalase toko Anda.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <button
                type="button"
                onClick={() => setDeleteMasterModalData(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.55rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving || !deleteMasterModalData.selectedReplacement}
                onClick={handleConfirmDeleteMasterOption}
                style={{
                  minHeight: '44px',
                  padding: '0 1.5rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: (saving || !deleteMasterModalData.selectedReplacement) ? 'not-allowed' : 'pointer',
                  opacity: (saving || !deleteMasterModalData.selectedReplacement) ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Trash2 size={15} />
                <span>{saving ? 'Menghapus...' : 'Hapus & Alihkan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================================
          TABLET SUBSCRIPTION & UPGRADE MODAL (GLOBAL MOUNT)
          ========================================================== */}
      {Boolean(isSubModalOpen) && (
<React.Suspense fallback={null}>
<TabletSubscriptionModal
        isOpen={isSubModalOpen}
        onClose={() => setIsSubModalOpen(false)}
        token={token}
        storeSlug={storeSlug}
        currentQuota={quota}
        onViewOrders={() => setActiveTab('subscription')}
        onOpenHelp={() => {
          setActiveTab('help');
          if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/help`);
        }}
        onSuccessUpgrade={() => {
          fetchQuota(true);
          fetchSubscriptionOrders();
        }}
        showToast={showToast}
        onLogout={onLogout}
        onUnauthorized={onUnauthorized}
      />
</React.Suspense>
)}

      {/* ==========================================================
          STORE CHOOSER & SWITCHER MODAL (TABLET NATIVE)
          ========================================================== */}
      {Boolean(showStoreChooserModal) && (
<React.Suspense fallback={null}>
<StoreChooserModal
        isOpen={showStoreChooserModal}
        onClose={handleCloseStoreChooserModal}
        user={currentUser}
        stores={userStores}
        activeSlug={storeSlug}
        onSelectStore={handleSwitchStore}
        onCreateNewStore={() => {
          setShowStoreChooserModal(false);
          setCreateStoreError(null);
          setShowCreateStoreModal(true);
        }}
        onLogout={onLogout}
        switchingSlug={switchingSlug}
        activeTheme={storeSettings.store_theme || 'navy'}
      />
</React.Suspense>
)}

      {showCreateStoreModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
          onClick={() => { if (!createStoreLoading) setShowCreateStoreModal(false); }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1.15rem',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              padding: '1.15rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(14, 165, 233, 0.12)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <StoreIcon size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Buat Profil Katalog Baru
                </h3>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  Tambahkan etalase bisnis baru di bawah akun Anda
                </span>
              </div>
            </div>

            <form noValidate onSubmit={handleCreateStoreSubmit} style={{ padding: '1.35rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {createStoreError && (
                <div style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '0.6rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#ef4444',
                  fontSize: '0.82rem',
                  fontWeight: 600
                }}>
                  {createStoreError}
                </div>
              )}

              <div data-field-key="create_store_store_name">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Nama Katalog / Toko *
                </label>
                <input
                  type="text"
                  value={createStoreForm.store_name}
                  onChange={(e) => {
                    setCreateStoreForm(prev => ({ ...prev, store_name: e.target.value }));
                    if (createStoreFieldErrors.store_name) setCreateStoreFieldErrors(prev => ({ ...prev, store_name: undefined }));
                  }}
                  placeholder="Contoh: Catavor Heritage Nursery"
                  disabled={createStoreLoading}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    boxSizing: 'border-box',
                    ...catalogInvalidInputStyle(createStoreFieldErrors.store_name)
                  }}
                />
                <CatalogFieldError message={createStoreFieldErrors.store_name} />
              </div>

              <div data-field-key="create_store_store_slug">
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Link Username Katalog (Slug) *
                </label>
                <input
                  type="text"
                  value={createStoreForm.store_slug}
                  onChange={(e) => {
                    setCreateStoreForm(prev => ({ ...prev, store_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }));
                    if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors(prev => ({ ...prev, store_slug: undefined }));
                  }}
                  placeholder="contoh: nursery-jakarta"
                  disabled={createStoreLoading}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    boxSizing: 'border-box',
                    ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug)
                  }}
                />
                <CatalogFieldError message={createStoreFieldErrors.store_slug} />
                {createStoreSlugChecking && (
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                    Memeriksa ketersediaan username...
                  </span>
                )}
                {!createStoreSlugChecking && createStoreSlugStatus && (
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: createStoreSlugStatus.available ? '#10b981' : '#ef4444',
                    display: 'block',
                    marginTop: '0.25rem'
                  }}>
                    {createStoreSlugStatus.message}
                  </span>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Nomor WhatsApp Bisnis (Opsional)
                </label>
                <input
                  type="text"
                  value={createStoreForm.whatsapp_number}
                  onChange={(e) => setCreateStoreForm(prev => ({ ...prev, whatsapp_number: e.target.value }))}
                  placeholder="Contoh: 6281234567890"
                  disabled={createStoreLoading}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateStoreModal(false)}
                  disabled={createStoreLoading}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: createStoreLoading ? 'not-allowed' : 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createStoreLoading || createStoreSlugChecking}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.35rem',
                    borderRadius: '0.6rem',
                    border: 'none',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    cursor: createStoreLoading ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <Plus size={16} />
                  <span>{createStoreLoading ? 'Membuat...' : 'Buat Katalog'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================================
          CATALOG DATA EXPORT MODAL (TABLET NATIVE)
          ========================================================== */}
      {showExportModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
          onClick={() => setShowExportModal(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: 'var(--shadow-premium, 0 20px 40px rgba(0, 0, 0, 0.35))',
              overflow: 'hidden'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-card)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '9px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <HardDriveDownload size={19} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Ekspor Data Item Katalog
                  </h3>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Pilih format berkas untuk mengunduh daftar item dan inventaris katalog Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{
                  background: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '0.4rem',
                  display: 'flex',
                  borderRadius: '8px',
                  transition: 'all 0.15s ease'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'var(--bg-card)' }}>
              {/* Option 1: CSV */}
              <div
                style={{
                  padding: '1.1rem 1.25rem',
                  borderRadius: '0.85rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                    <div style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(16, 185, 129, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <FileSpreadsheet size={15} style={{ color: '#10b981' }} />
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Format CSV (Microsoft Excel)
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    Tabel data item terstruktur (ID, nama, tipe, kategori, harga, stok, dan spesifikasi). Dilengkapi UTF-8 BOM untuk Excel &amp; Google Sheets.
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-tablet-export-csv"
                  disabled={isExportingCatalog}
                  onClick={() => handleExportCatalog('csv')}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: isExportingCatalog ? 'not-allowed' : 'pointer',
                    opacity: isExportingCatalog ? 0.7 : 1,
                    flexShrink: 0,
                    boxShadow: '0 4px 12px var(--primary-glow)'
                  }}
                >
                  <FileSpreadsheet size={15} />
                  <span>Unduh CSV</span>
                </button>
              </div>

              {/* Option 2: JSON */}
              <div
                style={{
                  padding: '1.1rem 1.25rem',
                  borderRadius: '0.85rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                    <div style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '6px',
                      backgroundColor: 'var(--primary-glow)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <FileCode size={15} style={{ color: 'var(--primary)' }} />
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Format JSON (Data Item Katalog)
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    Salinan digital teknis berisi data item katalog, varian harga, galeri foto, dan atribut spesifikasi domain untuk kebutuhan portabilitas &amp; arsip.
                  </p>
                </div>
                <button
                  type="button"
                  id="btn-tablet-export-json"
                  disabled={isExportingCatalog}
                  onClick={() => handleExportCatalog('json')}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--primary)',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    cursor: isExportingCatalog ? 'not-allowed' : 'pointer',
                    opacity: isExportingCatalog ? 0.7 : 1,
                    flexShrink: 0,
                    boxShadow: '0 4px 12px var(--primary-glow)'
                  }}
                >
                  <FileCode size={15} />
                  <span>Unduh JSON</span>
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '0.85rem 1.5rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{
                  minHeight: '40px',
                  padding: '0 1.25rem',
                  borderRadius: '0.55rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      {mfaStepUpAction && (
        <MFAChallengeView
          email={mfaStepUpAction.email}
          apiBase="/api"
          title="Konfirmasi Perubahan Kredensial"
          subtitle="Akun Anda dilindungi MFA. Masukkan kode 6 digit authenticator atau kode cadangan untuk menyimpan kata sandi baru."
          submitLabel="Konfirmasi & Simpan"
          cancelLabel="Batal"
          onCancel={() => setMfaStepUpAction(null)}
          onStepUpVerify={mfaStepUpAction.execute}
        />
      )}
      {confirmDeleteProduct && (
        <div
          onClick={() => {
            if (!isDeletingProduct) setConfirmDeleteProduct(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(4px)',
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
              maxWidth: '460px',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: 'var(--shadow-premium, 0 20px 40px rgba(0,0,0,0.35))',
              overflow: 'hidden'
            }}
          >
            <div style={{
              padding: '1.15rem 1.35rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                  color: '#ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Trash2 size={19} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Hapus Item Katalog?
                </h3>
              </div>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => setConfirmDeleteProduct(null)}
                aria-label="Tutup dialog konfirmasi hapus"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isDeletingProduct ? 'not-allowed' : 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '1.25rem 1.35rem', fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Anda akan menghapus permanen <strong style={{ color: 'var(--text-primary)' }}>"{confirmDeleteProduct.name || `#${confirmDeleteProduct.id}`}"</strong> beserta seluruh media foto terkait. Tindakan ini tidak dapat dibatalkan.
            </div>
            <div style={{
              padding: '0.95rem 1.35rem',
              borderTop: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.65rem'
            }}>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => setConfirmDeleteProduct(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.15rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: isDeletingProduct ? 'not-allowed' : 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => executeDeleteProduct(confirmDeleteProduct.id)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.6rem',
                  border: 'none',
                  backgroundColor: '#ef4444',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  cursor: isDeletingProduct ? 'not-allowed' : 'pointer',
                  opacity: isDeletingProduct ? 0.7 : 1
                }}
              >
                <Trash2 size={15} />
                <span>{isDeletingProduct ? 'Menghapus...' : 'Hapus Permanen'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {Boolean(gatewayActivationSuccess) && (
<React.Suspense fallback={null}>
<GatewayActivationSuccessModal
        data={gatewayActivationSuccess}
        device="tablet"
        onClose={() => setGatewayActivationSuccess(null)}
        onManageSubscription={() => setActiveTab('subscription')}
      />
</React.Suspense>
)}
      {Boolean(gatewayOrderTerminal) && (
<React.Suspense fallback={null}>
<GatewayOrderTerminalModal
        data={gatewayOrderTerminal}
        device="tablet"
        onClose={() => setGatewayOrderTerminal(null)}
        onRetryUpgrade={() => setActiveTab('subscription')}
      />
</React.Suspense>
)}
      <SharedNotificationDeleteDialog
        action={pendingNotifDelete}
        touchFriendly
        onCancel={() => setPendingNotifDelete(null)}
        onConfirm={(act) => {
          setPendingNotifDelete(null);
          if (act.kind === 'single') {
            handleDismissNotif(act.id);
          } else {
            handleClearReadNotifications();
          }
        }}
      />
    </div>
  );
};
