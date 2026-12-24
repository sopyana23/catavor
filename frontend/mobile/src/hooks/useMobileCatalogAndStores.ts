import React, { useState, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership';
import { isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { describeAulaaChannelLabel, resolveEnabledPaymentFamilies, describeActiveManualChannels } from '../../../shared/finance/checkoutPaymentUtils';
import { classifyMerchantNotificationBucket } from '../../../shared/broadcast/notificationHelpers';
import { type CatalogMetricsFacetsPayload, deriveCatalogFacets } from '../../../shared/catalog/catalogMetricsFacets';
import { isProductFeatured } from '../../../shared/catalog/productFocusAndPromo';
import { type Fauna, type ItemCategoryType, isCatalogChooserRoute, isTokenExpired, resolveActiveStoreSlug, type UserStoreSummary, type SupportTicket, type TicketAttachment } from '../utils/mobileAppConstants';
import { API_BASE } from '../utils/apiClient';
import { syncGoogleAdSenseHead } from '../utils/googleAdSense';
import type { StoreQuotaData, SubscriptionPlanData } from '../components/MobileQuotaWidget';
import { isCouponCompatibleWithPlan, formatCouponPlanMismatchNotice, type CouponPlanOption } from '../../../shared/finance/couponPlanScope';
import { type PlatformFaqItem, resolvePlatformIdentity } from '../../../shared/platform/companyProfile';
import { isPlatformAdmin } from '../utils/rbac';
import type { DetailedAnalyticsData } from '../components/AnalyticsPage';
import { getMobileTrafficAttribution } from '../utils/mobileAppHelpers';
import { appendViewParam } from '../utils/authSync';
import {
  hasPendingCatalogChooserNotice,
  purgeDeletedCatalogClientState,
  readCatalogChooserNotice,
  type CatalogChooserNotice,
} from '../../../shared/store/catalogLifecycleSync';
import { resolveSubscriptionSubViewFromLocation } from '../../../shared/subscription/planHelpers';
import { invalidateStoreProfileCache } from '../../../shared/store/storeProfileFetcher';
import { revokeRemovedAttachmentBlobUrls, revokeAttachmentBlobUrls } from '../../../shared/upload/deferredImageUpload';
import type { DocumentPreviewData } from '../components/DocumentPreviewModal';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import {
  parseCatalogFilterFromSearch,
  syncCatalogFilterToBrowserUrl,
  type CatalogSortOption,
} from '../../../shared/storefront/catalogFilterUrl';
import { shouldDeferCatalogPopstateToModal } from '../../../shared/navigation/itemDetailHistory';
import { hasActiveModalOverlay } from '../utils/navigation';
import { isPublicQueryAbortError, publicQueryFetch } from '../../../shared/storefront/publicQueryCache';

export function useMobileCatalogAndStores(ctx: Record<string, any>, fwdRef: React.MutableRefObject<Record<string, any>>) {
  const {
    actionCtxRef,
    activeTab,
    adminSubTab,
    adminUser,
    appliedCoupon,
    faunas,
    getStoreSlug,
    isReservedStoreSlug,
    isSuspendedAccountState,
    itemsPage,
    mobileLastStoresFetchTimeRef,
    notifCategoryFilter,
    notifFilter,
    notifSearchQuery,
    notifSecurityCountState,
    notifSupportCountState,
    notifBillingCountState,
    notifSystemCountState,
    notifTotal,
    notifUnreadCount,
    notifications,
    platformSettings,
    registerPlan,
    selectedFauna,
    setActiveTab,
    setAdminSubTab,
    setPortalTab,
    setSettings,
    setStoreSlug,
    setUserStores,
    setView,
    settings,
    storeSlug,
    token,
    userStores,
    view,
  } = ctx;
  const loadData = (...args: any[]) => fwdRef.current.loadData(...args);
  const setArchiveConfirmModal = (...args: any[]) => fwdRef.current.setArchiveConfirmModal(...args);
  const setShowDiscardConfirmSheet = (...args: any[]) => fwdRef.current.setShowDiscardConfirmSheet(...args);
  const setShowExportSheet = (...args: any[]) => fwdRef.current.setShowExportSheet(...args);
  const setShowMarketplacesSubMenu = (...args: any[]) => fwdRef.current.setShowMarketplacesSubMenu(...args);
  const setShowPurchaseOptions = (...args: any[]) => fwdRef.current.setShowPurchaseOptions(...args);
  const setShowRekberExplainerModal = (...args: any[]) => fwdRef.current.setShowRekberExplainerModal(...args);

  const latestCtxRef = useRef({ ctx, fwdRef });
  useLayoutEffect(() => {
    latestCtxRef.current = { ctx, fwdRef };
  });

const [extendingActivity, setExtendingActivity] = useState<boolean>(false)
  const handleExtendStoreActivity = useCallback(async () => {
    const c = latestCtxRef.current.ctx;
    try {
      setExtendingActivity(true)
      const slug = storeSlug || c.getStoreSlug() || ''
      const res = await fetch('/api/stores/extend-activity', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      })
      const data = await res.json()
      if (res.ok) {
        c.showToast('Masa aktif katalog berhasil diperpanjang 45 hari!')
        const nextAct = data.last_activity_at || new Date().toISOString()
        c.setSettings((prev: any) => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: undefined,
          last_activity_at: nextAct
        }))
        c.setUserStores((prev: any) => {
          const updated = prev.map((s: any) =>
            s.slug?.toLowerCase() === slug.toLowerCase()
              ? { ...s, dormancy_status: 'active', is_suspended: false, suspension_reason: 'none', last_activity_at: nextAct }
              : s
          )
          try { localStorage.setItem('catavor_stores', JSON.stringify(updated)) } catch {}
          return updated
        })
      } else {
        c.showToast(data.message || 'Gagal memperpanjang masa aktif', 'error')
      }
    } catch {
      c.showToast('Gagal menghubungi server', 'error')
    } finally {
      setExtendingActivity(false)
    }
  }, [storeSlug])

  // Subscription & Dynamic Quota State (Mobile)
  const [storeQuota, setStoreQuota] = useState<StoreQuotaData | null>(null)

  // Check 1-Click Reactivation URL Parameter (?reactivated=true) & Gateway Return (?payment=success)
  useEffect(() => {
    try {
      const c = latestCtxRef.current.ctx;
      const params = new URLSearchParams(window.location.search)
      if (params.get('reactivated') === 'true') {
        c.showToast('Selamat! Katalog Anda berhasil diaktifkan kembali. Masa aktif diperpanjang 45 hari.')
        params.delete('reactivated')
        const newQuery = params.toString() ? `?${params.toString()}` : ''
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`)
        c.setSettings((prev: any) => ({
          ...prev,
          dormancy_status: 'active',
          is_suspended: false,
          suspension_reason: 'none',
          dormancy_suspended_at: undefined,
          last_activity_at: new Date().toISOString()
        }))
      }
      const paymentReturnParam = (params.get('payment') || '').toLowerCase()
      if (['success', 'failed', 'expired', 'cancelled', 'canceled'].includes(paymentReturnParam)) {
        const ord = params.get('order_number')
        if (ord) {
          fetch(`/api/subscription/orders/${encodeURIComponent(ord)}/sync`, {
            method: 'POST',
            headers: {
              'Accept': 'application/json',
            }
          })
            .then(res => res.json())
            .then(async (data) => {
              const latest = latestCtxRef.current.ctx;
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
                if (latest.mobileApplyQuotaSnapshotRef.current) {
                  latest.mobileApplyQuotaSnapshotRef.current(data.quota)
                } else {
                  setStoreQuota(data.quota)
                }
              }
              if (latest.mobileFetchMyQuotaRef.current) {
                latest.mobileFetchMyQuotaRef.current(true)
              }
              const resolvedPlanName = data?.plan_name || data?.quota?.plan?.name || (ordObj?.plan_code === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter');
              if (isPaid) {
                latest.fetchNotificationsFromBackend(1, false);
                const validUntil = data?.quota?.plan_expires_at
                  ? new Date(data.quota.plan_expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                  : undefined;
                latest.setGatewayActivationSuccess({
                  orderNumber: ordObj?.order_number || ord,
                  planCode: ordObj?.plan_code || data?.quota?.plan?.code,
                  planName: resolvedPlanName,
                  amountRupiah: Number(ordObj?.final_amount || 0),
                  paymentChannelLabel: describeAulaaChannelLabel(ordObj?.payment_method),
                  validUntilLabel: validUntil,
                });
              } else if (effStatus === 'expired' || effStatus === 'failed') {
                latest.fetchNotificationsFromBackend(1, false);
                let liveSettings: Record<string, any> = { ...latest.settings, ...latest.platformSettings };
                try {
                  const sRes = await fetch('/api/settings', { cache: 'no-store' });
                  if (sRes.ok) {
                    const sJson = await sRes.json();
                    const sData = sJson?.data || sJson;
                    if (sData && typeof sData === 'object') liveSettings = { ...liveSettings, ...sData };
                  }
                } catch {}
                const manualAvail = resolveEnabledPaymentFamilies(liveSettings).manualEnabled;
                latest.setGatewayOrderTerminal({
                  kind: effStatus,
                  orderNumber: ordObj?.order_number || ord,
                  planName: resolvedPlanName,
                  amountRupiah: Number(ordObj?.final_amount || 0),
                  paymentChannelLabel: describeAulaaChannelLabel(ordObj?.payment_method),
                  manualFallbackAvailable: manualAvail,
                  manualChannelsLabel: manualAvail ? describeActiveManualChannels(liveSettings) : '',
                });
              } else if (effStatus === 'cancelled' || effStatus === 'canceled' || effStatus === 'rejected') {
                latest.fetchNotificationsFromBackend(1, false);
                latest.showToast(`Tagihan ${ord} telah dibatalkan`, 'info');
              } else {
                latest.showToast(`Tagihan ${ord} menunggu pembayaran`, 'info');
              }
            })
            .catch(() => {
              latestCtxRef.current.ctx.showToast(`Memeriksa status tagihan ${ord}...`, 'info');
            })
        }
        params.delete('payment')
        params.delete('order_number')
        const newQuery = params.toString() ? `?${params.toString()}` : ''
        window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`)
      }
    } catch {}
  }, [])

  // Notifications Count & Filtered View (Mobile)
  const isStoreSuspended = Boolean(settings.is_suspended || settings.dormancy_status === 'suspended');

  const suspendedFilteredList = useMemo(() => {
    // Deduplicate notifications strictly by unique ID
    const seenIds = new Set<string>();
    const deduplicated = (notifications || []).filter((n: any) => {
      const idKey = String(n.id || '');
      if (!idKey || seenIds.has(idKey)) return false;
      seenIds.add(idKey);
      return true;
    });

    if (isStoreSuspended) {
      let list = deduplicated.filter((n: any) => {
        // In suspended mode, keep all compliance, security, moderation, ticket, and item notices visible
        const cat = (n.category || '').toUpperCase();
        const title = (n.title || '').toLowerCase();
        const msg = (n.message || '').toLowerCase();
        const subTab = (n.link_sub_tab || n.linkSubTab || '').toLowerCase();

        return (
          cat === 'MODERASI' ||
          cat === 'KEPATUHAN' ||
          cat === 'KEAMANAN' ||
          cat === 'SUSPEND' ||
          cat === 'TIKET' ||
          cat === 'PERBAIKAN' ||
          cat === 'PERINGATAN' ||
          cat === 'PEMULIHAN' ||
          (n.type as string) === 'ticket' ||
          (n.type as string) === 'danger' ||
          n.type === 'warning' ||
          subTab === 'help' ||
          subTab === 'support' ||
          title.includes('suspend') ||
          title.includes('dibekukan') ||
          title.includes('pelanggaran') ||
          title.includes('banding') ||
          title.includes('tiket') ||
          title.includes('moderasi') ||
          title.includes('peringatan') ||
          title.includes('perbaikan') ||
          title.includes('pemblokiran') ||
          msg.includes('suspend') ||
          msg.includes('dibekukan') ||
          msg.includes('pelanggaran') ||
          msg.includes('banding')
        );
      });

      if (list.length === 0) {
        list = [{
          id: 'system_suspended_notice',
          title: 'Operasional Katalog Sedang Dibekukan Sementara',
          category: 'KEPATUHAN',
          message: settings.suspension_reason === 'moderation_violation'
            ? 'Akses publik ke etalase Anda dinonaktifkan sementara oleh Tim Kepatuhan platform sehubungan dengan peninjauan kebijakan komunitas.'
            : 'Katalog toko ini dinonaktifkan sementara. Silakan pelajari rincian keputusan dan ajukan banding kepatuhan resmi.',
          detail_content: `### Pemberitahuan Resmi: Status Pembekuan Operasional Katalog\n\nPemberitahuan resmi ini diterbitkan untuk pengelola profil katalog **${settings.store_title || storeSlug || 'Katalog'}** sehubungan dengan kepatuhan kebijakan komunitas, integritas data, dan standar operasional Platform Catavor.\n\n#### 1. Ringkasan Status Akun\n- **Status Operasional:** Dibekukan Sementara (*Suspended*)\n- **Kategori Peninjauan:** ${settings.suspension_reason === 'moderation_violation' ? 'Pelanggaran Kebijakan Komunitas & Standar Konten' : 'Masa Aktif Operasional Katalog Memerlukan Pembaruan'}\n- **Tingkat Prioritas:** Kepatuhan Utama (*High Priority*)\n\n#### 2. Latar Belakang & Alasan Penangguhan\nPenonaktifan sementara dilakukan sebagai prosedur perlindungan ekosistem platform Catavor. Berdasarkan analisis kepatuhan terkini:\n- ${settings.suspension_reason === 'moderation_violation' ? 'Sistem mendeteksi materi visual atau data item yang memerlukan verifikasi kepatuhan terhadap pedoman komunitas platform.' : 'Katalog toko ini mencapai batas waktu keaktifan dan memerlukan konfirmasi pembaruan status pengelola.'}\n- Seluruh data produk, informasi toko, dan riwayat transaksi Anda **tetap tersimpan aman** di dalam basis data dan tidak dihapus.\n\n#### 3. Batasan Operasional yang Berlaku\nSelama masa pembekuan sementara berlangsung:\n1. **Etalase Publik:** Dinonaktifkan sementara dari akses pengunjung publik dan mesin pencari.\n2. **Manajemen Produk:** Penambahan produk baru, pengeditan item, atau perubahan harga ditangguhkan demi integritas data.\n3. **Pusat Bantuan & Komunikasi:** Tetap dibuka penuh bagi Anda untuk mengajukan klarifikasi dan berkonsultasi langsung dengan Tim Kepatuhan.\n\n#### 4. Panduan & Hak Pengajuan Banding\nAnda memiliki hak penuh untuk mengajukan permohonan peninjauan kembali (*Banding Kepatuhan*) tanpa dipungut biaya:\n- Klik tombol di bawah ini untuk membuka ruang permohonan banding.\n- Sampaikan klarifikasi secara jelas, disertai bukti kepatuhan atau komitmen perbaikan katalog bila relevan.\n- Tim Kepatuhan Catavor akan meninjau dan memberikan balasan resmi langsung di ruang pesan dukungan.`,
          type: 'warning',
          read: false,
          action_type: 'detail',
          link_sub_tab: 'help',
          action_label: 'Lihat Rincian Selengkapnya',
          timestamp: 'Hari ini'
        }];
      }
      return list;
    }

    // Active store: return all deduplicated notifications with full history
    return deduplicated;
  }, [notifications, isStoreSuspended, settings.suspension_reason, settings.store_title, storeSlug]);

  const notifSecurityCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'security').length;
    return typeof notifSecurityCountState === 'number' ? notifSecurityCountState : suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'security').length;
  }, [isStoreSuspended, suspendedFilteredList, notifSecurityCountState]);

  const notifSupportCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'support').length;
    return typeof notifSupportCountState === 'number' ? notifSupportCountState : suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'support').length;
  }, [isStoreSuspended, suspendedFilteredList, notifSupportCountState]);

  const notifBillingCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'billing').length;
    return typeof notifBillingCountState === 'number' ? notifBillingCountState : suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'billing').length;
  }, [isStoreSuspended, suspendedFilteredList, notifBillingCountState]);

  const notifSystemCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'system').length;
    return typeof notifSystemCountState === 'number' ? notifSystemCountState : suspendedFilteredList.filter((n: any) => classifyMerchantNotificationBucket(n) === 'system').length;
  }, [isStoreSuspended, suspendedFilteredList, notifSystemCountState]);

  const filteredNotifications = useMemo(() => {
    let list = suspendedFilteredList;
    if (notifFilter === 'unread' || notifCategoryFilter === 'unread') {
      list = list.filter((n: any) => !n.read);
    } else if (notifFilter === 'read' || notifCategoryFilter === 'read') {
      list = list.filter((n: any) => n.read);
    } else if (notifCategoryFilter === 'security' || notifCategoryFilter === 'support' || notifCategoryFilter === 'billing' || notifCategoryFilter === 'system') {
      list = list.filter((n: any) => classifyMerchantNotificationBucket(n) === notifCategoryFilter);
    }

    if (notifSearchQuery.trim()) {
      const q = notifSearchQuery.toLowerCase().trim();
      list = list.filter((n: any) =>
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.message && n.message.toLowerCase().includes(q)) ||
        (n.category && n.category.toLowerCase().includes(q))
      );
    }

    return list;
  }, [suspendedFilteredList, notifFilter, notifCategoryFilter, notifSearchQuery]);

  const totalNotificationsCount = useMemo(() => {
    if (isStoreSuspended) return suspendedFilteredList.length;
    return notifTotal > 0 ? notifTotal : suspendedFilteredList.length;
  }, [isStoreSuspended, suspendedFilteredList.length, notifTotal]);

  const unreadCount = useMemo(() => {
    if (isStoreSuspended) {
      return suspendedFilteredList.filter((n: any) => !n.read).length;
    }
    return notifUnreadCount;
  }, [notifUnreadCount, isStoreSuspended, suspendedFilteredList]);

  const readCount = useMemo(() => {
    if (isStoreSuspended) {
      return suspendedFilteredList.filter((n: any) => n.read).length;
    }
    return Math.max(0, totalNotificationsCount - unreadCount);
  }, [isStoreSuspended, suspendedFilteredList, totalNotificationsCount, unreadCount]);

  // Search & Filters (Multi-Type Hybrid Catalog Support + 2-way URL hydration)
  const initialFilterState = useMemo(() => {
    if (typeof window === 'undefined') {
      return { search: '', productType: 'all', category: 'all', subtype: 'all', sortBy: 'newest' as CatalogSortOption, page: 1 };
    }
    return parseCatalogFilterFromSearch(window.location.search);
  }, []);
  const [search, setSearch] = useState<string>(initialFilterState.search);
  const [classFilter, setClassFilter] = useState<string>(initialFilterState.category);
  const [habitatFilter, setHabitatFilter] = useState<string>(initialFilterState.subtype);
  const [productTypeFilter, setProductTypeFilter] = useState<string>(initialFilterState.productType);
  const [sortBy, setSortBy] = useState<CatalogSortOption>(initialFilterState.sortBy);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const catalogReqSeqRef = useRef<number>(0);
  const hasMountedFilterSyncRef = useRef<boolean>(false);
  const isPopstateFilterSyncRef = useRef<boolean>(false);
  const lastCommittedSearchRef = useRef<string>(initialFilterState.search);
  const [showCategorySheet, setShowCategorySheet] = useState<boolean>(false)
  const [showSortSheet, setShowSortSheet] = useState<boolean>(false)
  const [showFilterSheet, setShowFilterSheet] = useState<boolean>(false)
  const [categorySearch, setCategorySearch] = useState<string>('')
  const [showProductTypeSelector, setShowProductTypeSelector] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname.toLowerCase();
    const q = new URLSearchParams(window.location.search);
    const hasCreate = p.includes('/admin/items/create') || p.includes('/admin/items/new') || q.get('action') === 'create' || q.get('action') === 'new';
    if (hasCreate) {
      const parts = p.split('/').filter(Boolean);
      const createIdx = parts.indexOf('create');
      const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
      const hasSpecificType = (createIdx !== -1 && parts[createIdx + 1] && ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(parts[createIdx + 1].toLowerCase())) ||
        ['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(qType);
      return !hasSpecificType;
    }
    return false;
  })

  // Context-Aware Action Menu (Three-Dots) & Report Sheet State
  const [actionMenuData, setActionMenuData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportModalData, setReportModalData] = useState<{ type: 'store' | 'item' | 'admin_menu'; item?: any } | null>(null)
  const [reportReason, setReportReason] = useState<string>('fraud_scam')
  const [reportNotes, setReportNotes] = useState<string>('')
  const [reportEmail, setReportEmail] = useState<string>('')
  const [reportFormError, setReportFormError] = useState<string | null>(null)
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false)

  // Dynamic Mobile Bottom Sheet Generic Form Dropdown Picker State
  const [crudDropdownPicker, setCrudDropdownPicker] = useState<{
    title: string;
    icon?: any;
    options: { value: string; label: string; desc?: string; badge?: string; isAction?: boolean }[];
    selectedValue: string;
    onSelect: (value: string) => void;
  } | null>(null);

  // Mobile Drag-to-Dismiss Gesture for Bottom Sheets
  const [sheetDragY, setSheetDragY] = useState<number>(0)
  const [isSheetDragging, setIsSheetDragging] = useState<boolean>(false)
  const isSheetDraggingRef = useRef<boolean>(false)
  const sheetDragYRef = useRef<number>(0)
  const touchStartY = useRef<number>(0)

  const handleSheetDragStart = (clientY: number) => {
    touchStartY.current = clientY;
    isSheetDraggingRef.current = true;
    setIsSheetDragging(true);
  };

  const handleSheetDragMove = (clientY: number) => {
    if (!isSheetDraggingRef.current) return;
    const delta = clientY - touchStartY.current;
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    sheetDragYRef.current = nextY;
    setSheetDragY(nextY);
  };

  type BottomSheetType = 'category' | 'sort' | 'filter' | 'action_menu' | 'report' | 'rekber_explainer' | 'purchase_options' | 'crud_dropdown' | 'stores' | 'create_store' | 'discard_confirm' | 'archive_confirm' | 'export_catalog';
  const [closingSheet, setClosingSheet] = useState<BottomSheetType | null>(null);

  const closeSheetWithAnimation = (type: BottomSheetType) => {
    setClosingSheet(type);
    isSheetDraggingRef.current = false;
    setIsSheetDragging(false);
    const exitY = Math.max(typeof window !== 'undefined' ? window.innerHeight : 720, 640);
    sheetDragYRef.current = exitY;
    setSheetDragY(exitY);
    setTimeout(() => {
      if (type === 'archive_confirm') setArchiveConfirmModal(null);
      if (type === 'discard_confirm') setShowDiscardConfirmSheet(false);
      if (type === 'category') setShowCategorySheet(false);
      if (type === 'sort') setShowSortSheet(false);
      if (type === 'filter') {
        setShowFilterSheet(false);
        setShowAdminFilterSheet(false);
      }
      if (type === 'action_menu') setActionMenuData(null);
      if (type === 'report') setReportModalData(null);
      if (type === 'rekber_explainer') setShowRekberExplainerModal(false);
      if (type === 'crud_dropdown') setCrudDropdownPicker(null);
      if (type === 'stores') setShowStoreSwitcherModal(false);
      if (type === 'create_store') setShowCreateStoreModal(false);
      if (type === 'purchase_options') {
        setShowPurchaseOptions(false);
        setShowMarketplacesSubMenu(false);
      }
      if (type === 'export_catalog') setShowExportSheet(false);
      setClosingSheet(null);
      sheetDragYRef.current = 0;
      setSheetDragY(0);
    }, 240);
  };

  const [createStoreLoading, setCreateStoreLoading] = useState<boolean>(false);

  const handleSheetDragEnd = (type: BottomSheetType) => {
    if (!isSheetDraggingRef.current) return;
    isSheetDraggingRef.current = false;
    setIsSheetDragging(false);
    if (type === 'create_store' && createStoreLoading) {
      sheetDragYRef.current = 0;
      setSheetDragY(0);
      return;
    }
    if (sheetDragYRef.current >= 70) {
      closeSheetWithAnimation(type);
      return;
    }
    sheetDragYRef.current = 0;
    setSheetDragY(0);
  };

  const formatPrice = (num?: number | string | null) => {
    if (num === undefined || num === null || num === '') return 'Rp 0';
    return 'Rp ' + String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  // Lightweight SQL Catalog Metrics & Facets (replaces 500-item unpaginated fetch)
  const [catalogMetrics, setCatalogMetrics] = useState<CatalogMetricsFacetsPayload | null>(null);
  const [detailRecommendations, setDetailRecommendations] = useState<Fauna[] | null>(null);
  const [adminItemsRefreshKey, setAdminItemsRefreshKey] = useState<number>(0);
  const activeMobileDetailRequestIdRef = useRef<number | null>(null);
  const activeMobileEditHydrateIdRef = useRef<number | null>(null);

  const mobileCatalogMetricsInFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const mobileCatalogMetricsLastFetchRef = useRef<{ key: string; ts: number } | null>(null);

  const fetchCatalogMetrics = useCallback(async (slugOverride?: string, forceRefresh: boolean = false) => {
    const slug = slugOverride || storeSlug || latestCtxRef.current.ctx.getStoreSlug();
    if (!slug || latestCtxRef.current.ctx.isReservedStoreSlug(slug)) return;
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) return;
    const curToken = getClientSessionMarker();
    const lowerPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isMerchantAdmin = Boolean(curToken && (activeTab === 'admin' || lowerPath.includes('/admin')));
    const isPreviewRoute = isPreviewPathname(lowerPath);
    const metricsScopeQuery = isMerchantAdmin ? '?view=merchant' : isPreviewRoute ? '?scope=preview' : '?scope=public';
    const reqKey = `${slug.toLowerCase()}:${isMerchantAdmin ? 'm' : isPreviewRoute ? 'pv' : 'p'}`;
    if (!forceRefresh) {
      if (mobileCatalogMetricsInFlightRef.current?.key === reqKey) {
        return mobileCatalogMetricsInFlightRef.current.promise;
      }
      const last = mobileCatalogMetricsLastFetchRef.current;
      if (last && last.key === reqKey && Date.now() - last.ts < 2500) {
        return;
      }
    }
    const runFetch = (async () => {
      try {
        const res = await fetch(`${API_BASE}/u/${slug}/catalog-metrics${metricsScopeQuery}`, {
          headers: {
            'Accept': 'application/json',
            'X-Store-Slug': slug,
          }
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json.data) {
            setCatalogMetrics(json.data);
            mobileCatalogMetricsLastFetchRef.current = { key: reqKey, ts: Date.now() };
          }
        }
      } catch (err) {
        console.warn('Failed to fetch mobile catalog metrics:', err);
      } finally {
        if (mobileCatalogMetricsInFlightRef.current?.key === reqKey) {
          mobileCatalogMetricsInFlightRef.current = null;
        }
      }
    })();
    mobileCatalogMetricsInFlightRef.current = { key: reqKey, promise: runFetch };
    return runFetch;
  }, [storeSlug, activeTab, settings.dormancy_status, settings.is_suspended, setCatalogMetrics]);

  // Server-Side Public Catalog State (Redis Cached & Server-Side Paginated)
  const [serverCatalogItems, setServerCatalogItems] = useState<Fauna[]>([]);
  const [serverPagination, setServerPagination] = useState<{
    currentPage: number;
    totalPages: number;
    totalItems: number;
    hasNext: boolean;
  }>({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    hasNext: false
  });
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(false);
  const [isFetchingMore, setIsFetchingMore] = useState<boolean>(false);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(search);

  // Public filter options & counts from SQL CatalogMetrics (serverCatalogItems fallback)
  const publicFacets = useMemo(
    () => deriveCatalogFacets(catalogMetrics, serverCatalogItems, productTypeFilter),
    [catalogMetrics, serverCatalogItems, productTypeFilter]
  );
  const totalCatalogItemsCount = publicFacets.totalItemsCount;
  const availableProductTypes = useMemo(
    () => publicFacets.availableProductTypes as ItemCategoryType[],
    [publicFacets.availableProductTypes]
  );
  const isHybridStore = availableProductTypes.length > 1;
  const availableCategories = publicFacets.availableCategories;
  const publicCategoryCounts = publicFacets.categoryCounts;
  const productTypeCounts = publicFacets.productTypeCounts;

  // Debounce search input (180ms) to ensure snappy typing response without frame gaps
  useEffect(() => {
    if (search === debouncedSearch) return;
    const handler = setTimeout(() => {
      if (view === 'tabs' && activeTab === 'catalog') setIsCatalogLoading(true);
      setDebouncedSearch(search);
    }, 180);
    return () => clearTimeout(handler);
  }, [search, debouncedSearch, view, activeTab]);

  // Fetch Server-Side Catalog with Redis Caching + AbortController + sequence guard + shared LRU SWR
  const fetchServerCatalog = useCallback(async (page: number, append: boolean = false) => {
    const slug = storeSlug || latestCtxRef.current.ctx.getStoreSlug();
    if (!slug || latestCtxRef.current.ctx.isReservedStoreSlug(slug)) return;
    if (latestCtxRef.current.ctx.settings.dormancy_status === 'suspended' || latestCtxRef.current.ctx.settings.is_suspended) {
      setIsCatalogLoading(false);
      setIsFetchingMore(false);
      return;
    }

    const reqSeq = ++catalogReqSeqRef.current;
    if (!append) {
      catalogAbortRef.current?.abort();
      catalogAbortRef.current = new AbortController();
    }
    const activeSignal = !append ? catalogAbortRef.current?.signal : undefined;

    if (append) {
      setIsFetchingMore(true);
    } else {
      setIsCatalogLoading(true);
    }

    try {
      const params = new URLSearchParams();
      params.set('scope', typeof window !== 'undefined' && isPreviewPathname(window.location.pathname) ? 'preview' : 'public');
      params.set('page', String(page));
      params.set('limit', '12'); // Mobile 2-column friendly
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (productTypeFilter !== 'all') params.set('type', productTypeFilter);
      if (classFilter !== 'all') params.set('class', classFilter);
      if (habitatFilter !== 'all') params.set('habitat', habitatFilter);
      if (sortBy) params.set('sort', sortBy);

      const applyCatalogJson = (json: any) => {
        if (reqSeq !== catalogReqSeqRef.current) return;
        if (json && json.success && Array.isArray(json.data)) {
          if (append) {
            setServerCatalogItems(prev => {
              const existingIds = new Set(prev.map(item => item.id));
              const newItems = json.data.filter((item: Fauna) => !existingIds.has(item.id));
              return [...prev, ...newItems];
            });
          } else {
            setServerCatalogItems(json.data);
          }

          if (json.pagination) {
            setServerPagination({
              currentPage: json.pagination.current_page || page,
              totalPages: json.pagination.total_pages || 1,
              totalItems: json.pagination.total_items ?? json.data.length,
              hasNext: Boolean(json.pagination.has_next)
            });
          }
        }
      };

      const { data: json } = await publicQueryFetch<any>(
        `${API_BASE}/u/${encodeURIComponent(slug)}/products?${params.toString()}`,
        {
          storeSlug: slug,
          freshMs: 30_000,
          staleMs: 180_000,
          signal: activeSignal,
          onRevalidated: !append ? applyCatalogJson : undefined,
        },
      );
      applyCatalogJson(json);

      if (json && json.success && Array.isArray(json.data)) {
        // Anonymous Search Telemetry & Demand Gap Ingestion (Zero PII)
        const totalFound = json.pagination?.total_items ?? json.data.length;
        if (debouncedSearch.trim().length >= 2 && !append) {
          try {
            const sid = latestCtxRef.current.ctx.getAnonymousSessionId();
            fetch('/api/telemetry/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                keyword: debouncedSearch.trim(),
                store_slug: slug,
                product_type: productTypeFilter,
                category_slug: classFilter !== 'all' ? classFilter : '',
                result_count: totalFound,
                is_zero_result: totalFound === 0,
                session_id: sid,
                _hp_check: ''
              }),
              keepalive: true
            }).catch(() => { });
          } catch { }
        }
      }
    } catch (err) {
      if (isPublicQueryAbortError(err)) return;
      console.warn('Failed to fetch mobile server catalog:', err);
    } finally {
      if (reqSeq === catalogReqSeqRef.current) {
        setIsCatalogLoading(false);
        setIsFetchingMore(false);
      }
    }
  }, [storeSlug, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy, setServerCatalogItems]);

  // 2-way URL sync for Mobile workspace catalog filters
  useEffect(() => {
    const slug = storeSlug || latestCtxRef.current.ctx.getStoreSlug();
    if (!slug || latestCtxRef.current.ctx.isReservedStoreSlug(slug) || view !== 'tabs' || activeTab !== 'catalog' || selectedFauna) return;
    if (!hasMountedFilterSyncRef.current) {
      hasMountedFilterSyncRef.current = true;
      lastCommittedSearchRef.current = debouncedSearch;
      return;
    }
    if (isPopstateFilterSyncRef.current) {
      isPopstateFilterSyncRef.current = false;
      lastCommittedSearchRef.current = debouncedSearch;
      return;
    }
    const searchOnlyChanged = lastCommittedSearchRef.current !== debouncedSearch;
    lastCommittedSearchRef.current = debouncedSearch;
    syncCatalogFilterToBrowserUrl(
      slug,
      {
        search: debouncedSearch,
        productType: productTypeFilter,
        category: classFilter,
        subtype: habitatFilter,
        sortBy,
        page: 1,
      },
      searchOnlyChanged ? 'replace' : 'push',
      { isPreview: typeof window !== 'undefined' && isPreviewPathname(window.location.pathname) },
    );
  }, [storeSlug, view, activeTab, selectedFauna, debouncedSearch, productTypeFilter, classFilter, habitatFilter, sortBy]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (view !== 'tabs') return;
      const parsed = parseCatalogFilterFromSearch(window.location.search);
      isPopstateFilterSyncRef.current = true;
      setSearch(parsed.search);
      setDebouncedSearch(parsed.search);
      setProductTypeFilter(parsed.productType);
      setClassFilter(parsed.category);
      setHabitatFilter(parsed.subtype);
      setSortBy(parsed.sortBy);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [view]);

  // Trigger server-side fetch on filter, search, or tab change
  useEffect(() => {
    if (view !== 'tabs' || activeTab !== 'catalog') return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchServerCatalog(1, false);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchServerCatalog, view, activeTab]);

  const filteredFaunas = useMemo(() => {
    if (view === 'tabs' && activeTab === 'catalog') {
      return serverCatalogItems;
    }

    let result = faunas.filter((item: any) => {
      const itemType = item.product_type || 'physical';
      const matchesSearch = !search.trim() ||
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.scientific_name && item.scientific_name.toLowerCase().includes(search.toLowerCase())) ||
        (item.description && item.description.toLowerCase().includes(search.toLowerCase()));

      const matchesClass = classFilter === 'all' || item.class === classFilter;
      const matchesHabitat = habitatFilter === 'all' || item.habitat === habitatFilter;
      const matchesProductType = productTypeFilter === 'all' || itemType === productTypeFilter;

      return matchesSearch && matchesClass && matchesHabitat && matchesProductType;
    });

    if (sortBy === 'price_asc') {
      result.sort((a: any, b: any) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      result.sort((a: any, b: any) => b.price - a.price);
    } else if (sortBy === 'name_asc') {
      result.sort((a: any, b: any) => a.name.localeCompare(b.name));
    } else if (sortBy === 'oldest') {
      result.sort((a: any, b: any) => a.id - b.id);
    } else {
      // 'newest' default pins Featured items first, then latest created ID
      result.sort((a: any, b: any) => {
        const fa = isProductFeatured(a) ? 1 : 0;
        const fb = isProductFeatured(b) ? 1 : 0;
        if (fa !== fb) return fb - fa;
        return b.id - a.id;
      });
    }

    return result;
  }, [view, activeTab, serverCatalogItems, faunas, search, classFilter, habitatFilter, productTypeFilter, sortBy]);

  // Bottom Sheets & Navigation
  const [, setShowCrudSheet] = useState<boolean>(false)
  const [isDetailActive, setIsDetailActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const initialItem = new URLSearchParams(window.location.search).get('item');
    return Boolean(initialItem);
  })
  const activeDetailItemIdRef = useRef<string | null>(
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('item') : null
  )
  const mobileAdItemCount = useMemo(() => {
    if (view !== 'tabs' || activeTab === 'admin' || !storeSlug) return 0;
    if (isDetailActive && selectedFauna) return Math.max(filteredFaunas.length, 1);
    if (activeTab !== 'catalog') return 0;
    return filteredFaunas.length;
  }, [view, activeTab, storeSlug, isDetailActive, selectedFauna, filteredFaunas.length]);

  useEffect(() => {
    syncGoogleAdSenseHead(platformSettings, {
      storePlan: settings?.plan,
      isAdminView: activeTab === 'admin',
      isPublicCatalog: view === 'tabs' && activeTab !== 'admin' && Boolean(storeSlug) && (activeTab === 'catalog' || isDetailActive),
      pathname: typeof window !== 'undefined' ? window.location.pathname : '',
      itemCount: mobileAdItemCount,
      isSuspended: isStoreSuspended,
      dormancyStatus: settings?.dormancy_status,
      isBlacklisted: Boolean(settings?.is_blacklisted),
    });
  }, [platformSettings, settings?.plan, settings?.dormancy_status, settings?.is_blacklisted, view, activeTab, storeSlug, isDetailActive, mobileAdItemCount, isStoreSuspended]);

  const isDetailActiveRef = useRef<boolean>(false)
  useEffect(() => {
    isDetailActiveRef.current = isDetailActive;
    if (isDetailActive) {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
    }
  }, [isDetailActive]);
  const [displayLimit, setDisplayLimit] = useState<number>(10)
  const catalogScrollYRef = useRef<number>(0)
  const [isFilterHidden, setIsFilterHidden] = useState<boolean>(false)
  const [isBottomNavScrollHidden, setIsBottomNavScrollHidden] = useState<boolean>(false)
  const lastFilterScrollYRef = useRef<number>(0)
  const [isDetailHeaderHidden, setIsDetailHeaderHidden] = useState<boolean>(false)
  const lastDetailScrollYRef = useRef<number>(0)
  const mobileTopStackRef = useRef<HTMLDivElement>(null)
  const catalogStickySentinelRef = useRef<HTMLDivElement>(null)
  const detailHeaderRef = useRef<HTMLElement>(null)

  // Admin Inventory State & Server/Client-Side Filtering
  const [adminSearch, setAdminSearch] = useState<string>('')
  const [adminProductTypeFilter, setAdminProductTypeFilter] = useState<'all' | 'physical' | 'food' | 'service' | 'digital' | 'fauna' | 'property' | 'plant' | 'automotive'>('all')
  const [adminClassFilter, setAdminClassFilter] = useState<string>('all')
  const [adminActiveFilter, setAdminActiveFilter] = useState<'all' | 'active' | 'archived'>('all')
  const [adminSortBy, setAdminSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'price_asc' | 'price_desc'>('newest')
  const [adminItemsPerPage] = useState<number>(10)
  const [showAdminFilterSheet, setShowAdminFilterSheet] = useState<boolean>(false)
  const [adminCategorySearch, setAdminCategorySearch] = useState<string>('')

  // Subscription & Dynamic Quota State (Mobile)
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlanData[]>([])
  useEffect(() => {
    if (!appliedCoupon) return;
    if (isCouponCompatibleWithPlan(appliedCoupon, registerPlan)) return;
    const notice = formatCouponPlanMismatchNotice(appliedCoupon, subscriptionPlans as CouponPlanOption[]);
    latestCtxRef.current.ctx.setAppliedCoupon(null);
    latestCtxRef.current.ctx.setCouponMsg(registerPlan === 'free' ? null : { type: 'error', text: notice });
    try {
      sessionStorage.removeItem('catavor_applied_coupon');
    } catch {}
  }, [registerPlan, appliedCoupon, subscriptionPlans]);
  const [dynamicFaqs, setDynamicFaqs] = useState<PlatformFaqItem[]>([])
  const mobileIdentity = resolvePlatformIdentity(platformSettings);
  const [initialSubscriptionOrders, setInitialSubscriptionOrders] = useState<any[] | null>(null);
  const [initialProofOrder, setInitialProofOrder] = useState<any | null>(null);
  const [initialProofUrl, setInitialProofUrl] = useState<string | null>(null);
  const [mobileSubPageView, setMobileSubPageView] = useState<'plans' | 'checkout' | 'downgrade_confirm' | 'orders'>(() => {
    return resolveSubscriptionSubViewFromLocation();
  })

  // Server-Side Mobile Merchant Admin Inventory Fetching (parity with Desktop & Tablet)
  const [serverAdminItems, setServerAdminItems] = useState<Fauna[] | null>(null);
  const [serverAdminTotal, setServerAdminTotal] = useState<number>(0);
  const [serverAdminTotalPages, setServerAdminTotalPages] = useState<number>(1);
  const mobileAdminAbortRef = useRef<AbortController | null>(null);
  const mobileAdminReqSeqRef = useRef<number>(0);

  const adminQuerySlug = storeSlug || getStoreSlug();
  const canLoadAdminItems = view === 'tabs' && activeTab === 'admin' && adminSubTab === 'items' && settings.dormancy_status !== 'suspended' && !settings.is_suspended
    && Boolean(adminQuerySlug) && !isReservedStoreSlug(adminQuerySlug);
  const adminRequest = useMemo(() => ({
    view, activeTab, adminSubTab, storeSlug, itemsPage, adminItemsPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, dormancy: settings.dormancy_status, suspended: settings.is_suspended,
    slug: adminQuerySlug, enabled: canLoadAdminItems,
  }), [view, activeTab, adminSubTab, storeSlug, itemsPage, adminItemsPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, settings.dormancy_status, settings.is_suspended, adminQuerySlug, canLoadAdminItems]);
  const [settledAdminRequest, setSettledAdminRequest] = useState<typeof adminRequest | null>(null);
  const isServerAdminFiltering = canLoadAdminItems && settledAdminRequest !== adminRequest;

  useEffect(() => {
    if (!adminRequest.enabled) return;
    const slug = adminRequest.slug;
    let cancelled = false;
    const reqSeq = ++mobileAdminReqSeqRef.current;

    const timer = setTimeout(async () => {
      mobileAdminAbortRef.current?.abort();
      const controller = new AbortController();
      mobileAdminAbortRef.current = controller;
      try {
        const queryParams = new URLSearchParams({
          view: 'merchant',
          page: String(itemsPage),
          limit: String(adminItemsPerPage),
          sort: adminSortBy,
        });
        if (adminSearch.trim()) queryParams.set('search', adminSearch.trim());
        if (adminProductTypeFilter !== 'all') queryParams.set('product_type', adminProductTypeFilter);
        if (adminClassFilter !== 'all') queryParams.set('class', adminClassFilter);
        if (adminActiveFilter !== 'all') queryParams.set('status', adminActiveFilter);

        const res = await fetch(`${API_BASE}/u/${slug}/products?${queryParams.toString()}`, {
          credentials: 'include',
          headers: { 'Accept': 'application/json' },
          signal: controller.signal,
        });
        const data = await res.json();
        if (cancelled || reqSeq !== mobileAdminReqSeqRef.current) return;
        if (data && data.success && Array.isArray(data.data)) {
          setServerAdminItems(data.data);
          if (data.pagination) {
            const total = Number(data.pagination.total_items ?? data.data.length);
            setServerAdminTotal(total);
            setServerAdminTotalPages(Math.max(1, Number(data.pagination.total_pages ?? Math.ceil(total / adminItemsPerPage))));
          } else {
            setServerAdminTotal(data.data.length);
            setServerAdminTotalPages(1);
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelled) return;
        console.warn('Failed to fetch mobile server-side admin items:', err);
      } finally {
        if (!cancelled && reqSeq === mobileAdminReqSeqRef.current) {
          setSettledAdminRequest(adminRequest);
        }
      }
    }, 180);

    fetchCatalogMetrics(slug);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      mobileAdminAbortRef.current?.abort();
    };
  }, [adminRequest, view, activeTab, adminSubTab, storeSlug, itemsPage, adminItemsPerPage, adminSortBy, adminSearch, adminProductTypeFilter, adminClassFilter, adminActiveFilter, token, adminItemsRefreshKey, settings.dormancy_status, settings.is_suspended, fetchCatalogMetrics]);

  // Admin category options & counts from SQL CatalogMetrics
  const adminFacets = useMemo(
    () => deriveCatalogFacets(catalogMetrics, serverAdminItems ?? [], adminProductTypeFilter),
    [catalogMetrics, serverAdminItems, adminProductTypeFilter]
  );
  const availableAdminCategories = adminFacets.availableCategories;
  const adminCategoryCounts = adminFacets.categoryCounts;

  const paginatedAdminItems = serverAdminItems ?? [];
  const totalAdminPages = serverAdminTotalPages;

  const [loadingMore, setLoadingMore] = useState<boolean>(false)

  const [isFirstTimeLogin, setIsFirstTimeLogin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
    if (hasActiveSlug) return false;
    return isCatalogChooserRoute(window.location.pathname);
  });
  const [showStoreSwitcherModal, setShowStoreSwitcherModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const curToken = getClientSessionMarker();
    if (!curToken || isTokenExpired(curToken)) return false;
    if (!isCatalogChooserRoute(window.location.pathname)) return false;
    try {
      const rawStores = localStorage.getItem('catavor_stores');
      let parsed = rawStores ? JSON.parse(rawStores) : [];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const rawUser = localStorage.getItem('catavor_user');
        if (rawUser) {
          const u = JSON.parse(rawUser);
          if (Array.isArray(u?.stores)) parsed = u.stores;
        }
      }
      if (!hasPendingCatalogChooserNotice() && Array.isArray(parsed) && parsed.length === 1 && parsed[0]?.slug) {
        return false;
      }
    } catch { }
    return true;
  });
  const [storeChooserComplianceAlert, setStoreChooserComplianceAlert] = useState<CatalogChooserNotice | null>(() => readCatalogChooserNotice());
  const [switchingStoreSlug, setSwitchingStoreSlug] = useState<string | null>(null);
  const [showCreateStoreModal, setShowCreateStoreModal] = useState<boolean>(false);
  const [createStoreForm, setCreateStoreForm] = useState({
    store_name: '',
    store_slug: '',
    store_slogan: '',
    whatsapp_number: '',
    store_theme: 'navy'
  });
  const [createStoreError, setCreateStoreError] = useState<string | null>(null);
  const [createStoreSlugChecking, setCreateStoreSlugChecking] = useState<boolean>(false);
  const [createStoreSlugStatus, setCreateStoreSlugStatus] = useState<{ available: boolean; message: string } | null>(null);
  const createStoreSlugTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const createStoreSlugReqIdRef = useRef<number>(0);
  useEffect(() => {
    return () => {
      if (createStoreSlugTimerRef.current) {
        clearTimeout(createStoreSlugTimerRef.current);
        createStoreSlugTimerRef.current = null;
      }
    };
  }, []);
  const [prevShowCreateStoreModal, setPrevShowCreateStoreModal] = useState(showCreateStoreModal);
  if (prevShowCreateStoreModal !== showCreateStoreModal) {
    setPrevShowCreateStoreModal(showCreateStoreModal);
    if (showCreateStoreModal) {
      setCreateStoreError(null);
    }
  }
  useEffect(() => {
    if (showCreateStoreModal) {
      latestCtxRef.current.ctx.actionCtxRef.current?.setCreateStoreFieldErrors?.({});
    }
  }, [showCreateStoreModal]);

  const isStoreOwner = verifyStoreOwnershipForSlug({
    slug: storeSlug,
    token,
    adminUser,
    userStores,
    settingsStoreId: settings?.id,
  });

  // Analytics & Visitor Telemetry State (Mobile)
  const [analyticsData, setAnalyticsData] = useState<DetailedAnalyticsData | null>(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'7d' | '30d' | '90d'>('7d');
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const mobileAnalyticsCacheRef = useRef<Map<string, { data: DetailedAnalyticsData; timestamp: number }>>(new Map());

  const fetchAnalytics = async (period: '7d' | '30d' | '90d' = analyticsPeriod, forceRefresh: boolean = false) => {
    const { runFetchAnalytics } = await import('../actions/mobileDeferredActions');
    return runFetchAnalytics(actionCtxRef.current, period, forceRefresh);
  };

  const getMobileAnonymousSessionId = (): string => {
    if (typeof window === 'undefined') return '';
    try {
      let sid = sessionStorage.getItem('catavor_sid');
      if (!sid) {
        sid = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
        sessionStorage.setItem('catavor_sid', sid);
      }
      return sid;
    } catch {
      return '';
    }
  };

  

  const trackAnalytics = (
    event: 'store_view' | 'product_view' | 'direct_wa_click' | 'marketplace_click' | 'rekber_click' | 'video_view' | 'wa_click' | 'product_wa_click',
    productId?: number,
    productType?: string,
    metadata?: Record<string, any>
  ) => {
    try {
      const slug = storeSlug || getStoreSlug();
      if (!slug) return;

      // Suppress telemetry ONLY inside Admin workspace or explicit verified Preview mode
      const inPreviewRoute = typeof window !== 'undefined' && isPreviewPathname(window.location.pathname);
      if (activeTab === 'admin' || view === 'fauna-editor' || view === 'product-type-selector' || (isStoreOwner && inPreviewRoute)) return;

      const sid = getMobileAnonymousSessionId();
      const attr = getMobileTrafficAttribution();
      const resolvedProductName = metadata?.product_name || (productId && selectedFauna?.id === productId ? selectedFauna.name : undefined) || (productId ? faunas.find((f: any) => f.id === productId)?.name : undefined) || '';

      const payload = {
        store_slug: slug,
        event,
        product_id: productId,
        product_name: resolvedProductName,
        product_type: productType,
        session_id: sid,
        source: attr.source,
        medium: attr.medium,
        campaign: attr.campaign,
        metadata: {
          ...metadata,
          product_name: resolvedProductName,
          referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
          timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '',
          screen_width: typeof window !== 'undefined' ? window.screen?.width : 0,
          utm_source: attr.source,
          utm_medium: attr.medium,
          utm_campaign: attr.campaign
        }
      };

      const jsonStr = JSON.stringify(payload);
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        navigator.sendBeacon(`${API_BASE}/analytics/track`, blob);
      } else {
        fetch(`${API_BASE}/analytics/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: jsonStr,
          keepalive: true
        }).catch(() => { });
      }
    } catch { }
  };

  const fetchMyStores = async (force: boolean = false) => {
    const currentToken = (getClientSessionMarker()) || token;
    if (!currentToken) return;
    const now = Date.now();
    if (!force && now - mobileLastStoresFetchTimeRef.current < 5000) {
      return;
    }
    mobileLastStoresFetchTimeRef.current = now;
    try {
      const res = await fetch(`${API_BASE}/user/stores`, {
        credentials: 'include',
        headers: {
          'Accept': 'application/json'
        }
      });
      const data = await res.json();
      if (data.success) {
        if (Array.isArray(data.banned_stores)) {
          ctx.setBannedStores?.(data.banned_stores);
          try {
            localStorage.setItem('catavor_banned_stores', JSON.stringify(data.banned_stores));
          } catch { }
        }
        if (typeof data.can_create_store === 'boolean') {
          ctx.setCanCreateStore?.(data.can_create_store);
          try {
            localStorage.setItem('catavor_can_create_store', data.can_create_store ? 'true' : 'false');
          } catch { }
        }
      }
      if (data.success && Array.isArray(data.stores)) {
        const normalizedStores: UserStoreSummary[] = data.stores.map((st: any) => ({
          ...st,
          is_suspended: Boolean(st.is_suspended || st.dormancy_status === 'suspended'),
          item_count: typeof st.item_count === 'number' ? st.item_count : Number(st.products_count ?? st.product_count ?? st.total_items ?? st.total_products ?? 0)
        }));
        setUserStores(normalizedStores);
        try {
          localStorage.setItem('catavor_stores', JSON.stringify(normalizedStores));
        } catch { }

        const activeStores = normalizedStores.filter(s => s && s.slug && !isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
        if (isCatalogChooserRoute(curPath) && !hasPendingCatalogChooserNotice() && activeStores.length === 1 && activeStores[0]?.slug) {
          const singleSlug = activeStores[0].slug;
          try {
            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
            localStorage.setItem('catavor_active_slug', singleSlug);
          } catch { }
          setShowStoreSwitcherModal(false);
          setIsFirstTimeLogin(false);
          setStoreSlug(singleSlug);
          setView('tabs');
          setActiveTab('admin');
          setAdminSubTab('menu');
          window.history.replaceState({}, '', appendViewParam(`/${singleSlug}/admin`));
          loadData(singleSlug);
          return;
        }
        const currentSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
        const activeMatch = normalizedStores.find(st => st.slug.toLowerCase() === currentSlug);
        const isOnAdminRoute = curPath.includes('/admin') || (view === 'tabs' && activeTab === 'admin');
        if (activeMatch) {
          const isSusp = Boolean(activeMatch.is_suspended || activeMatch.dormancy_status === 'suspended');
          setSettings((prev: any) => ({
            ...prev,
            dormancy_status: activeMatch.dormancy_status || (isSusp ? 'suspended' : 'active'),
            is_suspended: isSusp,
            suspension_reason: activeMatch.suspension_reason || prev.suspension_reason
          }));
        } else if (currentSlug && !isReservedStoreSlug(currentSlug) && token && isOnAdminRoute && !isPlatformAdmin(adminUser)) {
          const notice = purgeDeletedCatalogClientState({
            deletedSlug: currentSlug,
            remainingStores: normalizedStores,
            userId: adminUser?.id,
            reason: 'not_found',
          });
          invalidateStoreProfileCache(currentSlug);
          setStoreChooserComplianceAlert(notice);
          setIsFirstTimeLogin(true);
          applyPublicStoreTheme('navy', { forcePublic: true });
          setStoreSlug(null);
          setView('tabs');
          setActiveTab('catalog');
          setPortalTab('home');
          try {
            sessionStorage.removeItem(`catavor_store_suspended_${currentSlug}`);
          } catch { }
          window.history.replaceState({ chooser: true }, '', appendViewParam('/catalogs'));
          setShowStoreSwitcherModal(true);
        }
      }
    } catch (err) {
      console.error('Failed to fetch user stores:', err);
    }
  };

  const latestHelpersRef = useRef({
    fetchMyStores,
    fetchAnalytics,
    trackAnalytics,
    analyticsPeriod,
    selectedFaunaProductType: selectedFauna?.product_type,
  });
  useLayoutEffect(() => {
    latestHelpersRef.current = {
      fetchMyStores,
      fetchAnalytics,
      trackAnalytics,
      analyticsPeriod,
      selectedFaunaProductType: selectedFauna?.product_type,
    };
  });

  // Route sync for /catalogs & Chooser (Mobile)
  useEffect(() => {
    const handleRouteSync = () => {
      const { ctx: c, fwdRef: f } = latestCtxRef.current;
      const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
      if (isCatalogChooserRoute(path)) {
        const curToken = token || getClientSessionMarker();
        if (!curToken || isTokenExpired(curToken)) {
          setShowStoreSwitcherModal(false);
          setStoreChooserComplianceAlert(null);
          return;
        }
        let userStoresList: any[] = [];
        try {
          const s = localStorage.getItem('catavor_stores');
          if (s) userStoresList = JSON.parse(s);
        } catch { }
        if (!userStoresList.length && Array.isArray((c.adminUser as any)?.stores)) {
          userStoresList = (c.adminUser as any).stores;
        }
        userStoresList = userStoresList.filter((s: any) => s && s.slug && !c.isReservedStoreSlug(s.slug) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
        const pendingNotice = readCatalogChooserNotice();
        if (pendingNotice) {
          setStoreChooserComplianceAlert(pendingNotice);
        }
        if (!pendingNotice && !hasPendingCatalogChooserNotice() && userStoresList.length === 1 && userStoresList[0]?.slug) {
          const targetSlug = userStoresList[0].slug;
          setShowStoreSwitcherModal(false);
          c.setStoreSlug(targetSlug);
          c.setView('tabs');
          c.setActiveTab('admin');
          c.setAdminSubTab('menu');
          window.history.replaceState({}, '', appendViewParam(`/${targetSlug}/admin`));
          f.current.loadData(targetSlug);
          return;
        }
        setShowStoreSwitcherModal(true);
        const hasActiveSlug = Boolean(localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected'));
        setIsFirstTimeLogin(!hasActiveSlug || Boolean(pendingNotice));
        void latestHelpersRef.current.fetchMyStores();
      } else {
        setShowStoreSwitcherModal(false);
        setStoreChooserComplianceAlert(null);
      }
    };
    const onPopStateRouteSync = (event: PopStateEvent) => {
      if (shouldDeferCatalogPopstateToModal(event.state, hasActiveModalOverlay())) {
        return;
      }
      handleRouteSync();
    };
    handleRouteSync();
    window.addEventListener('popstate', onPopStateRouteSync);
    return () => window.removeEventListener('popstate', onPopStateRouteSync);
  }, [token]);

  const openStoreChooserModal = () => {
    setIsFirstTimeLogin(false);
    if (!userStores || userStores.length === 0) {
      try {
        const raw = localStorage.getItem('catavor_stores');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUserStores(parsed);
          }
        }
      } catch { }
    }
    fetchMyStores();
    setShowStoreSwitcherModal(true);
  };

  const handleCloseStoreChooserModal = () => {
    if ((storeChooserComplianceAlert || hasPendingCatalogChooserNotice()) && !storeSlug) {
      return;
    }
    setShowStoreSwitcherModal(false);
    setStoreChooserComplianceAlert(null);
    setIsFirstTimeLogin(false);
    const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
    const activeSlug =
      (isValid(storeSlug) ? storeSlug : null) ||
      (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
      (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null) ||
      (userStores && userStores.find((s: any) => isValid(s.slug))?.slug) ||
      null;

    const isChooserUrl = typeof window !== 'undefined' && isCatalogChooserRoute(window.location.pathname);

    if (activeSlug && isValid(activeSlug)) {
      setStoreSlug(activeSlug);
      try { localStorage.setItem('catavor_active_slug', activeSlug); } catch { }
      setView('tabs');
      setActiveTab('admin');
      if (typeof window !== 'undefined') {
        if (isChooserUrl && window.history.length > 1) {
          window.history.back();
        } else {
          window.history.pushState({}, '', `/${activeSlug}/admin`);
        }
      }
      loadData(activeSlug);
    } else {
      setView('tabs');
      setActiveTab('catalog');
      setPortalTab('home');
      if (typeof window !== 'undefined') {
        if (isChooserUrl && window.history.length > 1) {
          window.history.back();
        } else {
          window.history.pushState({}, '', '/');
        }
      }
    }
  };

  useEffect(() => {
    void showStoreSwitcherModal;
    if (!token) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void latestHelpersRef.current.fetchMyStores();
    });
    return () => {
      cancelled = true;
    };
  }, [token, showStoreSwitcherModal]);

  // Analytics triggers & telemetry
  useEffect(() => {
    void storeSlug;
    if (isSuspendedAccountState) return;
    if (activeTab === 'admin' && adminSubTab === 'menu' && token) {
      void latestHelpersRef.current.fetchAnalytics(latestHelpersRef.current.analyticsPeriod);
    }
  }, [activeTab, adminSubTab, storeSlug, token, isSuspendedAccountState]);

  const isPreviewAnalyticsSuppressed = Boolean(
    isStoreOwner && typeof window !== 'undefined' && isPreviewPathname(window.location.pathname)
  );
  useEffect(() => {
    if ((activeTab === 'catalog' || activeTab === 'about') && storeSlug && !isPreviewAnalyticsSuppressed) {
      latestHelpersRef.current.trackAnalytics('store_view');
    }
  }, [activeTab, storeSlug, isPreviewAnalyticsSuppressed]);

  useEffect(() => {
    if (selectedFauna?.id && !isPreviewAnalyticsSuppressed) {
      latestHelpersRef.current.trackAnalytics('product_view', selectedFauna.id, latestHelpersRef.current.selectedFaunaProductType);
    }
  }, [selectedFauna?.id, isPreviewAnalyticsSuppressed]);

  const handleSwitchStore = async (targetSlug: string, overrideToken?: string) => {
    const { runHandleSwitchStore } = await import('../actions/mobileDeferredActions');
    return runHandleSwitchStore(actionCtxRef.current, targetSlug, overrideToken);
  };

  const checkCreateStoreSlug = (slug: string) => {
    const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setCreateStoreForm(prev => ({ ...prev, store_slug: clean }));
    if (createStoreSlugTimerRef.current) {
      clearTimeout(createStoreSlugTimerRef.current);
      createStoreSlugTimerRef.current = null;
    }
    const reqId = ++createStoreSlugReqIdRef.current;
    if (clean.length < 3) {
      setCreateStoreSlugStatus(null);
      setCreateStoreSlugChecking(false);
      return;
    }
    setCreateStoreSlugChecking(true);
    createStoreSlugTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/check-slug/${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (reqId !== createStoreSlugReqIdRef.current) return;
        setCreateStoreSlugStatus({
          available: Boolean(data.available),
          message: data.message || (data.available ? 'Username tersedia' : 'Username sudah digunakan')
        });
      } catch {
        if (reqId !== createStoreSlugReqIdRef.current) return;
        setCreateStoreSlugStatus(null);
      } finally {
        if (reqId === createStoreSlugReqIdRef.current) {
          setCreateStoreSlugChecking(false);
        }
      }
    }, 350);
  };

  const handleCreateStoreSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleCreateStoreSubmit } = await import('../actions/mobileDeferredActions');
    return runHandleCreateStoreSubmit(actionCtxRef.current, e);
  };

  const TICKET_CATEGORIES = [
    { value: 'compliance', label: 'Banding Kepatuhan & Akun', desc: 'Permohonan peninjauan kembali atas penangguhan atau pembekuan etalase', badge: 'Kepatuhan' },
    { value: 'billing', label: 'Pembayaran & Paket Pro', desc: 'Konfirmasi transfer, kupon promo, invoice, aktivasi paket', badge: 'Billing' },
    { value: 'technical', label: 'Kendala Teknis & Fitur', desc: 'Kendala upload, bug tampilan, masalah link katalog atau gambar', badge: 'Teknis' },
    { value: 'catalog_help', label: 'Bantuan Pengelolaan Katalog', desc: 'Panduan entri item (barang, jasa, digital, flora/fauna), varian, dan kategori', badge: 'Katalog' },
    { value: 'account', label: 'Kendala Akun & Profil', desc: 'Ubah password, Google login, profil katalog, atau username link', badge: 'Akun' },
    { value: 'general', label: 'Lainnya / Pertanyaan Umum', desc: 'Saran fitur, pertanyaan umum seputar platform Catavor', badge: 'Umum' },
  ];

  const TICKET_PRIORITIES = [
    { value: 'low', label: 'Rendah', desc: 'Informasi umum / bukan kendala mendesak', color: '#64748b' },
    { value: 'medium', label: 'Sedang', desc: 'Kendala standar yang perlu ditangani tim support', color: '#3b82f6' },
    { value: 'high', label: 'Tinggi', desc: 'Menghambat aktivitas atau akses halaman katalog', color: '#f59e0b' },
    { value: 'urgent', label: 'Mendesak', desc: 'Katalog tidak dapat diakses atau masalah darurat', color: '#ef4444' },
  ];

  const getTicketCategoryLabel = (val: string) => {
    const found = TICKET_CATEGORIES.find(c => c.value === val);
    return found ? found.label : (val === 'compliance' ? 'Banding Kepatuhan & Akun' : val === 'payment' ? 'Pembayaran & Paket Pro' : 'Kendala Teknis & Fitur');
  };

  

  const getTicketPriorityLabel = (val: string) => {
    const found = TICKET_PRIORITIES.find(p => p.value === val);
    return found ? found.label : 'Sedang';
  };

  

  

  // Support Ticket System State (Mobile)
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState<boolean>(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const ticketParam = urlParams.get('ticket') || sessionStorage.getItem('catavor_merchant_active_ticket_id');
        const cached = sessionStorage.getItem('catavor_merchant_active_ticket_data');
        if (ticketParam && cached) {
          const parsed = JSON.parse(cached);
          if (parsed && (String(parsed.id) === String(ticketParam) || (parsed.ticket_number && parsed.ticket_number.toLowerCase() === String(ticketParam).toLowerCase()))) {
            return parsed;
          }
        }
      } catch { }
    }
    return null;
  });
  const [isCreatingTicket, setIsCreatingTicket] = useState<boolean>(false);
  const [showOfficialContactSheet, setShowOfficialContactSheet] = useState<boolean>(false);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [debouncedTicketSearch, setDebouncedTicketSearch] = useState<string>('');
  const [ticketPage, setTicketPage] = useState<number>(1);
  const [ticketTotalPages, setTicketTotalPages] = useState<number>(1);
  const [ticketTotalItems, setTicketTotalItems] = useState<number>(0);
  const [ticketLimit] = useState<number>(15);
  const [ticketMetrics, setTicketMetrics] = useState<{ total: number; active: number; resolved: number }>({ total: 0, active: 0, resolved: 0 });

  // Debounce ticketSearch input by 350ms to prevent mobile network spam
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTicketSearch(ticketSearch);
      setTicketPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [ticketSearch]);

  // Reset to page 1 on filter tab change
  const [prevTicketFilter, setPrevTicketFilter] = useState(ticketFilter);
  if (prevTicketFilter !== ticketFilter) {
    setPrevTicketFilter(ticketFilter);
    setTicketPage(1);
  }
  const [ticketReplyText, setTicketReplyText] = useState<string>('');

  // Screenshot Attachment Upload States (Mobile)
  const [ticketNewAttachments, setTicketNewAttachments] = useState<TicketAttachment[]>([]);
  const [ticketReplyAttachments, setTicketReplyAttachments] = useState<TicketAttachment[]>([]);
  const prevTicketNewAttachmentsRef = useRef<TicketAttachment[]>([]);
  const prevTicketReplyAttachmentsRef = useRef<TicketAttachment[]>([]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketNewAttachmentsRef.current, ticketNewAttachments);
    prevTicketNewAttachmentsRef.current = ticketNewAttachments;
  }, [ticketNewAttachments]);
  useEffect(() => {
    revokeRemovedAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current, ticketReplyAttachments);
    prevTicketReplyAttachmentsRef.current = ticketReplyAttachments;
  }, [ticketReplyAttachments]);
  useEffect(() => () => {
    revokeAttachmentBlobUrls(prevTicketNewAttachmentsRef.current);
    revokeAttachmentBlobUrls(prevTicketReplyAttachmentsRef.current);
  }, []);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState<boolean>(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState<boolean>(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);

  // CSAT 1-Click Rating States (Fase 2)
  const [csatRating, setCsatRating] = useState<number>(() => selectedTicket?.rating || 5);
  const [csatComment, setCsatComment] = useState<string>(() => selectedTicket?.rating_comment || '');
  const [isSubmittingCSAT, setIsSubmittingCSAT] = useState<boolean>(false);
  const [csatHoverRating, setCsatHoverRating] = useState<number>(0);

  const [prevSelectedTicketId, setPrevSelectedTicketId] = useState(selectedTicket?.id);
  if (prevSelectedTicketId !== selectedTicket?.id) {
    setPrevSelectedTicketId(selectedTicket?.id);
    if (selectedTicket) {
      setCsatRating(selectedTicket.rating || 5);
      setCsatComment(selectedTicket.rating_comment || '');
      setCsatHoverRating(0);
    }
  }

  const handleSubmitCSAT = async (ticketId: string | number) => {
    const { runHandleSubmitCSAT } = await import('../actions/mobileDeferredActions');
    return runHandleSubmitCSAT(actionCtxRef.current, ticketId);
  };

  // In-App Document (PDF) Preview & Direct Download States (Best Practice)
  const [docPreview, setDocPreview] = useState<DocumentPreviewData | null>(null);

  // URL tampilan lampiran tiket bantuan.
  //
  // Lampiran tiket bersifat privat: berkasnya tidak lagi punya URL publik dan
  // hanya dapat diambil lewat endpoint ber-otorisasi. Cookie sesi ikut terkirim
  // otomatis karena same-origin, sehingga <img>/<iframe> tetap bekerja tanpa
  // perlu menambahkan header Authorization manual. Record lama yang masih
  // menyimpan file_url publik tetap didukung sebagai fallback.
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

  const handleDownloadDocument = async (att: any, e?: React.MouseEvent) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const { runHandleDownloadDocument } = await import('../actions/mobileDeferredActions');
    return runHandleDownloadDocument(actionCtxRef.current, att, e);
  };

  // In-App Support Attachment Lightbox State
  const [attachmentLightbox, setAttachmentLightbox] = useState<{
    isOpen: boolean;
    images: { file_url: string; file_name?: string }[];
    currentIndex: number;
  } | null>(null);

  const closeAttachmentLightbox = () => {
    setAttachmentLightbox(null);
  };

  const handleDownloadAttachmentImage = (url: string, filename?: string) => {
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'lampiran-tiket.jpg';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return {
    TICKET_CATEGORIES,
    TICKET_PRIORITIES,
    actionMenuData,
    activeDetailItemIdRef,
    activeMobileDetailRequestIdRef,
    activeMobileEditHydrateIdRef,
    adminActiveFilter,
    adminCategoryCounts,
    adminCategorySearch,
    adminClassFilter,
    adminProductTypeFilter,
    adminSearch,
    adminSortBy,
    analyticsData,
    analyticsLoading,
    analyticsPeriod,
    attachmentLightbox,
    availableAdminCategories,
    availableCategories,
    availableProductTypes,
    catalogMetrics,
    catalogScrollYRef,
    catalogStickySentinelRef,
    categorySearch,
    checkCreateStoreSlug,
    classFilter,
    closeAttachmentLightbox,
    closeSheetWithAnimation,
    closingSheet,
    createStoreError,
    createStoreForm,
    createStoreLoading,
    createStoreSlugChecking,
    createStoreSlugStatus,
    crudDropdownPicker,
    csatComment,
    csatHoverRating,
    csatRating,
    debouncedSearch,
    debouncedTicketSearch,
    detailHeaderRef,
    detailRecommendations,
    displayLimit,
    docPreview,
    dynamicFaqs,
    extendingActivity,
    fetchAnalytics,
    fetchCatalogMetrics,
    fetchMyStores,
    fetchServerCatalog,
    filteredFaunas,
    filteredNotifications,
    formatPrice,
    getTicketCategoryLabel,
    getTicketPriorityLabel,
    habitatFilter,
    handleCloseStoreChooserModal,
    handleCreateStoreSubmit,
    handleDownloadAttachmentImage,
    handleDownloadDocument,
    handleExtendStoreActivity,
    handleSheetDragEnd,
    handleSheetDragMove,
    handleSheetDragStart,
    handleSubmitCSAT,
    handleSwitchStore,
    initialProofOrder,
    initialProofUrl,
    initialSubscriptionOrders,
    isCatalogLoading,
    isCreatingTicket,
    isDetailActive,
    isDetailActiveRef,
    isDetailHeaderHidden,
    isFetchingMore,
    isFilterHidden,
    isBottomNavScrollHidden,
    isFirstTimeLogin,
    isHybridStore,
    isServerAdminFiltering,
    isSheetDragging,
    isStoreOwner,
    isStoreSuspended,
    isSubmittingCSAT,
    isSubmittingReply,
    isSubmittingReport,
    isSubmittingTicket,
    isUploadingAttachment,
    lastDetailScrollYRef,
    lastFilterScrollYRef,
    loadingMore,
    loadingTickets,
    mobileAdItemCount,
    mobileAnalyticsCacheRef,
    mobileCatalogMetricsLastFetchRef,
    mobileIdentity,
    mobileSubPageView,
    mobileTopStackRef,
    notifBillingCount,
    notifSecurityCount,
    notifSupportCount,
    notifSystemCount,
    openDocumentPreview,
    openStoreChooserModal,
    paginatedAdminItems,
    productTypeCounts,
    productTypeFilter,
    publicCategoryCounts,
    readCount,
    reportEmail,
    reportFormError,
    reportModalData,
    reportNotes,
    reportReason,
    search,
    selectedTicket,
    serverAdminItems,
    serverAdminTotal,
    serverCatalogItems,
    serverPagination,
    setActionMenuData,
    setAdminActiveFilter,
    setAdminCategorySearch,
    setAdminClassFilter,
    setAdminItemsRefreshKey,
    setAdminProductTypeFilter,
    setAdminSearch,
    setAdminSortBy,
    setAnalyticsData,
    setAnalyticsLoading,
    setAnalyticsPeriod,
    setAttachmentLightbox,
    setCatalogMetrics,
    setCategorySearch,
    setClassFilter,
    setCreateStoreError,
    setCreateStoreForm,
    setCreateStoreLoading,
    setCreateStoreSlugStatus,
    setCrudDropdownPicker,
    setCsatComment,
    setCsatRating,
    setDetailRecommendations,
    setDisplayLimit,
    setDocPreview,
    setDynamicFaqs,
    setHabitatFilter,
    setInitialProofOrder,
    setInitialProofUrl,
    setInitialSubscriptionOrders,
    setIsCreatingTicket,
    setIsDetailActive,
    setIsDetailHeaderHidden,
    setIsFilterHidden,
    setIsBottomNavScrollHidden,
    setIsFirstTimeLogin,
    setIsSubmittingCSAT,
    setIsSubmittingReply,
    setIsSubmittingReport,
    setIsSubmittingTicket,
    setIsUploadingAttachment,
    setLoadingMore,
    setLoadingTickets,
    setMobileSubPageView,
    setProductTypeFilter,
    setReportEmail,
    setReportFormError,
    setReportModalData,
    setReportNotes,
    setReportReason,
    setSearch,
    setSelectedTicket,
    setServerAdminItems,
    setServerCatalogItems,
    setShowAdminFilterSheet,
    setShowCategorySheet,
    setShowCreateStoreModal,
    setShowCrudSheet,
    setShowFilterSheet,
    setShowOfficialContactSheet,
    setShowProductTypeSelector,
    setShowSortSheet,
    setShowStoreSwitcherModal,
    setSortBy,
    setStoreChooserComplianceAlert,
    setStoreQuota,
    setSubscriptionPlans,
    setSwitchingStoreSlug,
    setTicketFilter,
    setTicketMetrics,
    setTicketNewAttachments,
    setTicketPage,
    setTicketReplyAttachments,
    setTicketReplyText,
    setTicketSearch,
    setTicketTotalItems,
    setTicketTotalPages,
    setTickets,
    sheetDragY,
    showAdminFilterSheet,
    showCategorySheet,
    showCreateStoreModal,
    showFilterSheet,
    showOfficialContactSheet,
    showProductTypeSelector,
    showSortSheet,
    showStoreSwitcherModal,
    sortBy,
    storeChooserComplianceAlert,
    storeQuota,
    subscriptionPlans,
    supportAttachmentSrc,
    switchingStoreSlug,
    ticketFilter,
    ticketLimit,
    ticketMetrics,
    ticketNewAttachments,
    ticketPage,
    ticketReplyAttachments,
    ticketReplyText,
    ticketSearch,
    ticketTotalItems,
    ticketTotalPages,
    tickets,
    totalAdminPages,
    totalCatalogItemsCount,
    totalNotificationsCount,
    trackAnalytics,
    unreadCount,
  };
}
