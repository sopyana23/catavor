import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import {
  Store,
  Search,
  RefreshCw,
  Eye,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  CheckCircle2,
  Phone,
  Package,
  X,
  User,
  HardDrive,
  SlidersHorizontal,
  Check,
  RotateCcw,
  AlertTriangle,
  Layers
} from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';
import { SafeImage } from './SafeImage';
import { hasClientSessionMarker } from '../../../shared/auth/cookieSession';
import { resolveStoreDisplayWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import {
  formatStorageBytes,
  formatStoragePercent,
  getStorageFilterLabel,
  getStorageSortLabel,
  resolveStoreFupMetrics,
  STORAGE_FUP_FILTER_OPTIONS
} from '../../../shared/admin/storeStorageFup';

export interface AdminStoreItem {
  id: number;
  user_id: number;
  slug: string;
  store_title: string;
  store_slogan: string;
  store_logo_url: string;
  store_theme: string;
  whatsapp_number: string;
  official_website: string;
  custom_domain: string;
  custom_domain_status: string;
  plan: string;
  plan_status: string;
  plan_expires_at?: string;
  storage_used_bytes: number;
  storage_limit_bytes?: number;
  storage_usage_percent?: number;
  storage_fup_status?: 'normal' | 'warning' | 'critical' | string;
  dormancy_status: string;
  is_suspended: boolean;
  is_blacklisted: boolean;
  suspension_reason: string;
  suspended_until?: string | null;
  strike_count?: number;
  last_activity_at?: string;
  created_at: string;
  updated_at: string;
  user_name: string;
  user_email: string;
  products_count: number;
}

export interface AdminStoresStats {
  total_active: number;
  total_banned: number;
  total_free: number;
  total_pro_starter: number;
  total_pro_business: number;
  total_storage_used_bytes?: number;
  total_fup_warning?: number;
  total_fup_critical?: number;
  total_fup_alert?: number;
  total_heavy_storage?: number;
}

interface AdminStoresManagementProps {
  token: string;
  themeMode?: 'dark' | 'light';
  onNavigateToTab?: (tab: string) => void;
  onLogout?: () => void;
}

const formatBytes = formatStorageBytes;

const formatDate = (dateStr?: string): string => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

const formatCurrency = (val: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(val);
};

export const AdminStoresManagement: React.FC<AdminStoresManagementProps> = ({
  token,
  themeMode = 'dark',
  onLogout
}) => {
  const isDark = themeMode === 'dark';

  // Sub-tab: strictly separated Active Profiles vs Banned/Suspended Profiles
  const [subTab, setSubTab] = useState<'active' | 'banned'>('active');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Server-Side Filters
  const [planFilter, setPlanFilter] = useState('all');
  const [planStatusFilter, setPlanStatusFilter] = useState('all');
  const [dormancyLevelFilter, setDormancyLevelFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');
  const [customDomainFilter, setCustomDomainFilter] = useState('all');
  const [storageFilter, setStorageFilter] = useState('all');
  const [violationTypeFilter, setViolationTypeFilter] = useState('all');
  const [complianceFilter, setComplianceFilter] = useState<'all' | 'has_strike' | 'clean'>('all');
  const [sortFilter, setSortFilter] = useState('created_at_desc');

  // Filter Bottom Sheet state
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [tempPlan, setTempPlan] = useState('all');
  const [tempPlanStatus, setTempPlanStatus] = useState('all');
  const [tempDormancyLevel, setTempDormancyLevel] = useState('all');
  const [tempProductFilter, setTempProductFilter] = useState('all');
  const [tempCustomDomain, setTempCustomDomain] = useState('all');
  const [tempStorageFilter, setTempStorageFilter] = useState('all');
  const [tempViolationType, setTempViolationType] = useState('all');
  const [tempComplianceFilter, setTempComplianceFilter] = useState<'all' | 'has_strike' | 'clean'>('all');
  const [tempSort, setTempSort] = useState('created_at_desc');

  // Server-Side Numbered Pagination state
  const [page, setPage] = useState(1);
  const [limit] = useState(10);

  // Data states
  const [stores, setStores] = useState<AdminStoreItem[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1
  });
  const [stats, setStats] = useState<AdminStoresStats>({
    total_active: 0,
    total_banned: 0,
    total_free: 0,
    total_pro_starter: 0,
    total_pro_business: 0,
    total_storage_used_bytes: 0,
    total_fup_warning: 0,
    total_fup_critical: 0,
    total_fup_alert: 0,
    total_heavy_storage: 0
  });
  const [loading, setLoading] = useState(true);
  const [, setErrorMsg] = useState('');

  // Detail Bottom Sheet inspection
  const [selectedStoreID, setSelectedStoreID] = useState<number | null>(null);
  const [storeDetail, setStoreDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Modal Back Navigation Interceptor (Rule 2) - Intercepts hardware & gesture back
  useModalBackHandler({
    isOpen: !!selectedStoreID,
    onClose: () => {
      setSelectedStoreID(null);
      setStoreDetail(null);
    }
  });

  useModalBackHandler({
    isOpen: isFilterSheetOpen,
    onClose: () => {
      setIsFilterSheetOpen(false);
    }
  });

  // Drag-to-dismiss gesture state for Filter Bottom Sheet
  const [filterSheetDragY, setFilterSheetDragY] = useState(0);
  const [isFilterSheetDragging, setIsFilterSheetDragging] = useState(false);
  const filterTouchStartY = useRef(0);

  const handleFilterDragStart = (clientY: number) => {
    filterTouchStartY.current = clientY;
    setIsFilterSheetDragging(true);
  };

  const handleFilterDragMove = (clientY: number) => {
    if (!isFilterSheetDragging) return;
    const delta = clientY - filterTouchStartY.current;
    setFilterSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleFilterDragEnd = () => {
    if (!isFilterSheetDragging) return;
    setIsFilterSheetDragging(false);
    if (filterSheetDragY >= 70) {
      setIsFilterSheetOpen(false);
    }
    setFilterSheetDragY(0);
  };

  // Drag-to-dismiss gesture state for Detail Bottom Sheet
  const [detailSheetDragY, setDetailSheetDragY] = useState(0);
  const [isDetailSheetDragging, setIsDetailSheetDragging] = useState(false);
  const detailTouchStartY = useRef(0);
  const tokenRef = useRef(token);
  const onLogoutRef = useRef(onLogout);
  const debouncedSearchRef = useRef(debouncedSearch);
  useLayoutEffect(() => {
    tokenRef.current = token;
    onLogoutRef.current = onLogout;
    debouncedSearchRef.current = debouncedSearch;
  });
  const storesAbortRef = useRef<AbortController | null>(null);
  const lastStoresKeyRef = useRef('');

  const handleDetailDragStart = (clientY: number) => {
    detailTouchStartY.current = clientY;
    setIsDetailSheetDragging(true);
  };

  const handleDetailDragMove = (clientY: number) => {
    if (!isDetailSheetDragging) return;
    const delta = clientY - detailTouchStartY.current;
    setDetailSheetDragY(delta > 0 ? delta : -24 * (1 - Math.exp(delta / 120)));
  };

  const handleDetailDragEnd = () => {
    if (!isDetailSheetDragging) return;
    setIsDetailSheetDragging(false);
    if (detailSheetDragY >= 70) {
      setSelectedStoreID(null);
      setStoreDetail(null);
    }
    setDetailSheetDragY(0);
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === debouncedSearchRef.current) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch store list on-demand from server-side endpoint (abortable & resilient against token rotation / parent re-renders)
  const fetchStores = useCallback(async () => {
    const hasSession = Boolean(tokenRef.current || hasClientSessionMarker());
    if (!hasSession) return;

    storesAbortRef.current?.abort();
    const controller = new AbortController();
    storesAbortRef.current = controller;

    setLoading(true);
    setErrorMsg('');
    try {
      const queryParams = new URLSearchParams({
        status: subTab,
        page: page.toString(),
        limit: limit.toString(),
        sort: sortFilter,
        plan: planFilter,
        plan_status: planStatusFilter,
        dormancy_level: dormancyLevelFilter,
        product_filter: productFilter,
        custom_domain: customDomainFilter,
        storage_filter: storageFilter,
        violation_type: violationTypeFilter,
        compliance_filter: complianceFilter
      });
      if (debouncedSearch) {
        queryParams.set('q', debouncedSearch);
      }

      const res = await fetch(`/api/admin/stores?${queryParams.toString()}`, {
        signal: controller.signal,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!res.ok) {
        if (res.status === 401) {
          onLogoutRef.current?.();
          throw new Error('Sesi berakhir. Silakan masuk kembali.');
        }
        if (res.status === 403) {
          throw new Error('Anda tidak memiliki izin akses ke direktori merchant.');
        }
        throw new Error(`Server status ${res.status}`);
      }

      const json = await res.json();
      if (controller.signal.aborted) return;
      if (json.success) {
        setStores(json.data || []);
        if (json.pagination) {
          setPagination(json.pagination);
        }
        if (json.stats) {
          setStats(json.stats);
        }
      } else {
        setErrorMsg(json.message || 'Gagal memuat daftar profil katalog.');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      setErrorMsg(err.message || 'Gagal tersambung ke server.');
    } finally {
      if (storesAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [
    subTab,
    page,
    limit,
    sortFilter,
    planFilter,
    planStatusFilter,
    dormancyLevelFilter,
    productFilter,
    customDomainFilter,
    storageFilter,
    violationTypeFilter,
    complianceFilter,
    debouncedSearch
  ]);

  useEffect(() => {
    const hasAuth = Boolean(token || hasClientSessionMarker());
    if (!hasAuth) {
      lastStoresKeyRef.current = '';
      return;
    }
    const queryKey = [
      'auth',
      subTab,
      page,
      limit,
      sortFilter,
      planFilter,
      planStatusFilter,
      dormancyLevelFilter,
      productFilter,
      customDomainFilter,
      storageFilter,
      violationTypeFilter,
      complianceFilter,
      debouncedSearch,
    ].join('|');
    if (lastStoresKeyRef.current === queryKey) return;
    lastStoresKeyRef.current = queryKey;
    void fetchStores();
    return () => {
      storesAbortRef.current?.abort();
    };
  }, [
    token,
    subTab,
    page,
    limit,
    sortFilter,
    planFilter,
    planStatusFilter,
    dormancyLevelFilter,
    productFilter,
    customDomainFilter,
    storageFilter,
    violationTypeFilter,
    complianceFilter,
    debouncedSearch,
    fetchStores
  ]);

  // Listen to explicit refresh event from parent header menu
  useEffect(() => {
    const handleRefresh = () => {
      void fetchStores();
    };
    window.addEventListener('catavor:refresh-stores', handleRefresh);
    return () => {
      window.removeEventListener('catavor:refresh-stores', handleRefresh);
    };
  }, [fetchStores]);

  // Fetch store detail for bottom sheet
  const fetchStoreDetail = async (id: number) => {
    setSelectedStoreID(id);
    setDetailLoading(true);
    setDetailError('');
    setStoreDetail(null);
    try {
      const res = await fetch(`/api/admin/stores/${id}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      if (res.status === 401 || res.status === 403) {
        onLogout?.();
        setDetailError('Sesi berakhir atau Anda tidak memiliki akses ke detail merchant ini.');
        return;
      }
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStoreDetail(json);
      } else {
        setDetailError(json?.message || `Gagal memuat detail merchant (status ${res.status}).`);
      }
    } catch {
      setDetailError('Gagal tersambung ke server saat memuat detail merchant.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleTabChange = (newTab: 'active' | 'banned') => {
    if (newTab === subTab) return;
    setSubTab(newTab);
    setPage(1);
    setStores([]);
    setPagination((prev) => ({ ...prev, page: 1, total: 0, total_pages: 1 }));
    setSearchQuery('');
    setPlanFilter('all');
    setPlanStatusFilter('all');
    setDormancyLevelFilter('all');
    setProductFilter('all');
    setCustomDomainFilter('all');
    setStorageFilter('all');
    setViolationTypeFilter('all');
    setComplianceFilter('all');
    setSortFilter('created_at_desc');
  };

  const openFilterSheet = () => {
    setTempPlan(planFilter);
    setTempPlanStatus(planStatusFilter);
    setTempDormancyLevel(dormancyLevelFilter);
    setTempProductFilter(productFilter);
    setTempCustomDomain(customDomainFilter);
    setTempStorageFilter(storageFilter);
    setTempViolationType(violationTypeFilter);
    setTempComplianceFilter(complianceFilter);
    setTempSort(sortFilter);
    setIsFilterSheetOpen(true);
  };

  const applyFilters = () => {
    setPlanFilter(tempPlan);
    setPlanStatusFilter(tempPlanStatus);
    setDormancyLevelFilter(tempDormancyLevel);
    setProductFilter(tempProductFilter);
    setCustomDomainFilter(tempCustomDomain);
    setStorageFilter(tempStorageFilter);
    setViolationTypeFilter(tempViolationType);
    setComplianceFilter(tempComplianceFilter);
    setSortFilter(tempSort);
    setPage(1);
    setIsFilterSheetOpen(false);
  };

  const resetTempFilters = () => {
    setTempPlan('all');
    setTempPlanStatus('all');
    setTempDormancyLevel('all');
    setTempProductFilter('all');
    setTempCustomDomain('all');
    setTempStorageFilter('all');
    setTempViolationType('all');
    setTempComplianceFilter('all');
    setTempSort('created_at_desc');
  };

  const clearAllFilters = () => {
    setPlanFilter('all');
    setPlanStatusFilter('all');
    setDormancyLevelFilter('all');
    setProductFilter('all');
    setCustomDomainFilter('all');
    setStorageFilter('all');
    setViolationTypeFilter('all');
    setComplianceFilter('all');
    setSortFilter('created_at_desc');
    setPage(1);
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (subTab === 'active') {
      if (planFilter !== 'all') count++;
      if (planStatusFilter !== 'all') count++;
      if (dormancyLevelFilter !== 'all') count++;
      if (productFilter !== 'all') count++;
      if (customDomainFilter !== 'all') count++;
      if (storageFilter !== 'all') count++;
      if (complianceFilter !== 'all') count++;
      if (sortFilter !== 'created_at_desc') count++;
    } else {
      if (violationTypeFilter !== 'all') count++;
      if (planFilter !== 'all') count++;
      if (planStatusFilter !== 'all') count++;
      if (productFilter !== 'all') count++;
      if (customDomainFilter !== 'all') count++;
      if (storageFilter !== 'all') count++;
      if (sortFilter !== 'created_at_desc') count++;
    }
    return count;
  };

  const activeFilterCount = getActiveFilterCount();

  const toggleStorageQuickFilter = (nextFilter: string, preferSort?: string) => {
    if (storageFilter === nextFilter) {
      setStorageFilter('all');
      if (preferSort && sortFilter === preferSort) {
        setSortFilter('created_at_desc');
      }
    } else {
      setStorageFilter(nextFilter);
      if (preferSort) {
        setSortFilter(preferSort);
      }
    }
    setPage(1);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      {/* 1. Mobile KPI Counter Pills */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
        <div
          style={{
            padding: '0.75rem',
            borderRadius: '0.75rem',
            backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ecfdf5',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem'
          }}
        >
          <CheckCircle2 size={20} color={isDark ? '#34d399' : '#047857'} />
          <div>
            <div style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#475569', fontWeight: 600 }}>
              Profil Aktif
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857' }}>
              {stats.total_active}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '0.75rem',
            borderRadius: '0.75rem',
            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem'
          }}
        >
          <ShieldAlert size={20} color={isDark ? '#fca5a5' : '#b91c1c'} />
          <div>
            <div style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#475569', fontWeight: 600 }}>
              Banned / Suspend
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
              {stats.total_banned}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Sub-Tab Segmented Switcher (Rule: Strict Isolation) */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#f3f4f6',
          padding: '0.3rem',
          borderRadius: '0.75rem'
        }}
      >
        <button
          type="button"
          onClick={() => handleTabChange('active')}
          style={{
            flex: 1,
            minHeight: '44px',
            borderRadius: '0.6rem',
            border: 'none',
            backgroundColor: subTab === 'active' ? '#047857' : 'transparent',
            color: subTab === 'active' ? '#ffffff' : isDark ? '#cbd5e1' : '#475569',
            fontSize: '0.85rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <CheckCircle2 size={16} />
          Aktif ({stats.total_active})
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('banned')}
          style={{
            flex: 1,
            minHeight: '44px',
            borderRadius: '0.6rem',
            border: 'none',
            backgroundColor: subTab === 'banned' ? '#dc2626' : 'transparent',
            color: subTab === 'banned' ? '#ffffff' : isDark ? '#cbd5e1' : '#475569',
            fontSize: '0.85rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <ShieldAlert size={16} />
          Pelanggaran ({stats.total_banned})
        </button>
      </div>

      {/* 2B. Mobile Internal Storage & FUP Monitoring Strip (Touch-Friendly >=44px) */}
      {subTab === 'active' && (
        <div
          data-fup-monitor-strip="true"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.5rem'
          }}
        >
          <button
            type="button"
            onClick={() => {
              setStorageFilter('all');
              setSortFilter(sortFilter === 'storage_desc' ? 'created_at_desc' : 'storage_desc');
              setPage(1);
            }}
            style={{
              minHeight: '48px',
              padding: '0.55rem 0.7rem',
              borderRadius: '0.7rem',
              backgroundColor: sortFilter === 'storage_desc' && storageFilter === 'all'
                ? (isDark ? 'rgba(59, 130, 246, 0.16)' : '#eff6ff')
                : (isDark ? 'rgba(255,255,255,0.03)' : '#ffffff'),
              border: sortFilter === 'storage_desc' && storageFilter === 'all'
                ? '1.5px solid #3b82f6'
                : `1px solid ${isDark ? 'rgba(255,255,255,0.09)' : '#e5e7eb'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.4rem',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.64rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase' }}>Total Storage</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: isDark ? '#f3f4f6' : '#0f172a' }}>{formatBytes(stats.total_storage_used_bytes || 0)}</div>
            </div>
            <HardDrive size={15} color={isDark ? '#60a5fa' : '#1d4ed8'} style={{ flexShrink: 0 }} />
          </button>

          <button
            type="button"
            onClick={() => toggleStorageQuickFilter('alert', 'storage_pct_desc')}
            style={{
              minHeight: '48px',
              padding: '0.55rem 0.7rem',
              borderRadius: '0.7rem',
              backgroundColor: storageFilter === 'alert'
                ? (isDark ? 'rgba(245, 158, 11, 0.16)' : '#fffbeb')
                : (isDark ? 'rgba(255,255,255,0.03)' : '#ffffff'),
              border: storageFilter === 'alert'
                ? '1.5px solid #f59e0b'
                : `1px solid ${isDark ? 'rgba(255,255,255,0.09)' : '#e5e7eb'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.4rem',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.64rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase' }}>Alert FUP &ge;70%</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: (stats.total_fup_alert || 0) > 0 ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#f3f4f6' : '#0f172a') }}>{stats.total_fup_alert || 0} Toko</div>
            </div>
            <AlertTriangle size={15} color={isDark ? '#fbbf24' : '#92400e'} style={{ flexShrink: 0 }} />
          </button>

          <button
            type="button"
            onClick={() => toggleStorageQuickFilter('critical', 'storage_pct_desc')}
            style={{
              minHeight: '48px',
              padding: '0.55rem 0.7rem',
              borderRadius: '0.7rem',
              backgroundColor: storageFilter === 'critical'
                ? (isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2')
                : (isDark ? 'rgba(255,255,255,0.03)' : '#ffffff'),
              border: storageFilter === 'critical'
                ? '1.5px solid #ef4444'
                : `1px solid ${isDark ? 'rgba(255,255,255,0.09)' : '#e5e7eb'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.4rem',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.64rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase' }}>Kritis &ge;90%</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: (stats.total_fup_critical || 0) > 0 ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#f3f4f6' : '#0f172a') }}>{stats.total_fup_critical || 0} Toko</div>
            </div>
            <ShieldAlert size={15} color={isDark ? '#fca5a5' : '#b91c1c'} style={{ flexShrink: 0 }} />
          </button>

          <button
            type="button"
            onClick={() => toggleStorageQuickFilter('heavy', 'storage_desc')}
            style={{
              minHeight: '48px',
              padding: '0.55rem 0.7rem',
              borderRadius: '0.7rem',
              backgroundColor: storageFilter === 'heavy'
                ? (isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5')
                : (isDark ? 'rgba(255,255,255,0.03)' : '#ffffff'),
              border: storageFilter === 'heavy'
                ? '1.5px solid #10b981'
                : `1px solid ${isDark ? 'rgba(255,255,255,0.09)' : '#e5e7eb'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.4rem',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.64rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#475569', textTransform: 'uppercase' }}>Besar &ge;50 MB</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: isDark ? '#f3f4f6' : '#0f172a' }}>{stats.total_heavy_storage || 0} Toko</div>
            </div>
            <Layers size={15} color={isDark ? '#34d399' : '#047857'} style={{ flexShrink: 0 }} />
          </button>
        </div>
      )}

      {/* 3. Mobile Search Box */}
      <div
        style={{
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          padding: '0 0.85rem',
          borderRadius: '0.65rem',
          backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#d1d5db'}`
        }}
      >
        <Search size={16} color={isDark ? '#9ca3af' : '#6b7280'} />
        <input
          type="text"
          placeholder="Cari nama merchant, slug, pemilik..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: 1,
            minHeight: '44px',
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: isDark ? '#f3f4f6' : '#111827',
            fontSize: '0.88rem'
          }}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Bersihkan pencarian merchant"
            style={{
              minWidth: '44px',
              minHeight: '44px',
              marginRight: '-0.5rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'none',
              border: 'none',
              color: isDark ? '#94a3b8' : '#475569',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* 4. Filter Action Bar & Detail Trigger */}
      <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center' }}>
        <button
          type="button"
          onClick={openFilterSheet}
          style={{
            flex: 1,
            minHeight: '44px',
            padding: '0 0.95rem',
            borderRadius: '0.65rem',
            border: activeFilterCount > 0
              ? `1.5px solid ${subTab === 'active' ? '#10b981' : '#ef4444'}`
              : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#d1d5db'}`,
            backgroundColor: activeFilterCount > 0
              ? (subTab === 'active'
                  ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                  : (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)'))
              : (isDark ? 'rgba(0,0,0,0.25)' : '#ffffff'),
            color: activeFilterCount > 0
              ? (subTab === 'active' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c'))
              : (isDark ? '#f3f4f6' : '#111827'),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <SlidersHorizontal size={17} />
            <span>
              {subTab === 'active' ? 'Filter Detail Katalog' : 'Filter Detail Pelanggaran'}
            </span>
          </div>
          {activeFilterCount > 0 && (
            <span
              style={{
                padding: '0.15rem 0.5rem',
                borderRadius: '9999px',
                backgroundColor: subTab === 'active' ? '#047857' : '#dc2626',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 800
              }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={fetchStores}
          disabled={loading}
          style={{
            minWidth: '44px',
            minHeight: '44px',
            borderRadius: '0.65rem',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#d1d5db'}`,
            backgroundColor: isDark ? 'rgba(0,0,0,0.25)' : '#ffffff',
            color: isDark ? '#e5e7eb' : '#374151',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: loading ? 'not-allowed' : 'pointer',
            flexShrink: 0
          }}
          aria-label="Segarkan data"
        >
          <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Quick Compliance Filter Pills on Active Tab (#8) */}
      {subTab === 'active' && (
        <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.15rem' }}>
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'has_strike', label: 'Memiliki Strike' },
              { key: 'clean', label: 'Bersih' },
            ] as const
          ).map((opt) => {
            const selected = complianceFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setComplianceFilter(opt.key);
                  setPage(1);
                }}
                style={{
                  minHeight: '40px',
                  padding: '0 0.85rem',
                  borderRadius: '9999px',
                  fontSize: '0.74rem',
                  fontWeight: selected ? 800 : 600,
                  border: selected
                    ? `1.5px solid ${opt.key === 'has_strike' ? '#d97706' : '#10b981'}`
                    : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                  backgroundColor: selected
                    ? opt.key === 'has_strike'
                      ? 'rgba(245, 158, 11, 0.16)'
                      : 'rgba(16, 185, 129, 0.16)'
                    : isDark ? 'rgba(255,255,255,0.03)' : '#ffffff',
                  color: selected
                    ? opt.key === 'has_strike'
                      ? (isDark ? '#fbbf24' : '#92400e')
                      : (isDark ? '#34d399' : '#047857')
                    : (isDark ? '#cbd5e1' : '#475569'),
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 4.B Active Filter Chips Row (If filters are active) */}
      {activeFilterCount > 0 && (
        <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.2rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={clearAllFilters}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              minHeight: '44px',
              padding: '0 0.75rem',
              borderRadius: '9999px',
              fontSize: '0.72rem',
              fontWeight: 700,
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fef2f2',
              color: isDark ? '#fca5a5' : '#b91c1c',
              border: 'none',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <RotateCcw size={12} />
            Reset Semua
          </button>

          {planFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f3f4f6',
                color: isDark ? '#f3f4f6' : '#111827',
                flexShrink: 0
              }}
            >
              Paket: {planFilter}
              <button
                type="button"
                aria-label="Hapus filter paket"
                onClick={() => { setPlanFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {planStatusFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f3f4f6',
                color: isDark ? '#f3f4f6' : '#111827',
                flexShrink: 0
              }}
            >
              Status: {planStatusFilter}
              <button
                type="button"
                aria-label="Hapus filter status paket"
                onClick={() => { setPlanStatusFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {dormancyLevelFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f3f4f6',
                color: isDark ? '#f3f4f6' : '#111827',
                flexShrink: 0
              }}
            >
              Dormancy: {dormancyLevelFilter}
              <button
                type="button"
                aria-label="Hapus filter dormancy"
                onClick={() => { setDormancyLevelFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {productFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f3f4f6',
                color: isDark ? '#f3f4f6' : '#111827',
                flexShrink: 0
              }}
            >
              {productFilter === 'has_products' ? 'Ada Item' : 'Tanpa Item'}
              <button
                type="button"
                aria-label="Hapus filter ketersediaan item"
                onClick={() => { setProductFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {customDomainFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f3f4f6',
                color: isDark ? '#f3f4f6' : '#111827',
                flexShrink: 0
              }}
            >
              {customDomainFilter === 'with_domain' ? 'Custom Domain' : 'Subdomain'}
              <button
                type="button"
                aria-label="Hapus filter domain"
                onClick={() => { setCustomDomainFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {complianceFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: complianceFilter === 'has_strike' ? (isDark ? 'rgba(245, 158, 11, 0.16)' : '#fef3c7') : (isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5'),
                color: complianceFilter === 'has_strike' ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#34d399' : '#047857'),
                flexShrink: 0
              }}
            >
              Kepatuhan: {complianceFilter === 'has_strike' ? 'Memiliki Strike' : 'Bersih'}
              <button
                type="button"
                aria-label="Hapus filter kepatuhan"
                onClick={() => { setComplianceFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {violationTypeFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                color: isDark ? '#fca5a5' : '#b91c1c',
                flexShrink: 0
              }}
            >
              Sanksi: {violationTypeFilter}
              <button
                type="button"
                aria-label="Hapus filter sanksi"
                onClick={() => { setViolationTypeFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {storageFilter !== 'all' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: storageFilter === 'critical'
                  ? (isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2')
                  : (isDark ? 'rgba(245, 158, 11, 0.16)' : '#fffbeb'),
                color: storageFilter === 'critical' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#fbbf24' : '#92400e'),
                flexShrink: 0
              }}
            >
              FUP: {getStorageFilterLabel(storageFilter)}
              <button
                type="button"
                aria-label="Hapus filter storage FUP"
                onClick={() => { setStorageFilter('all'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}

          {sortFilter !== 'created_at_desc' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.15rem',
                minHeight: '44px',
                padding: '0 0.25rem 0 0.7rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 600,
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#f3f4f6',
                color: isDark ? '#f3f4f6' : '#111827',
                flexShrink: 0
              }}
            >
              Urut: {getStorageSortLabel(sortFilter) || (sortFilter === 'products_desc' ? 'Item Terbanyak' : sortFilter === 'title_asc' ? 'Nama A-Z' : sortFilter === 'title_desc' ? 'Nama Z-A' : sortFilter === 'activity_desc' ? 'Terakhir Aktif' : 'Terlama')}
              <button
                type="button"
                aria-label="Hapus filter urutan"
                onClick={() => { setSortFilter('created_at_desc'); setPage(1); }}
                style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', minHeight: '44px' }}
              >
                <X size={13} />
              </button>
            </span>
          )}
        </div>
      )}

      {/* 5. Mobile Single-Column Card List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {loading ? (
          <div style={{ padding: '3rem 1rem', textAlign: 'center' }}>
            <RefreshCw size={28} className="animate-spin" color="#10b981" style={{ margin: '0 auto 0.75rem auto' }} />
            <div style={{ fontSize: '0.85rem', color: isDark ? '#9ca3af' : '#6b7280' }}>
              Memuat profil katalog...
            </div>
          </div>
        ) : stores.length === 0 ? (
          <div
            style={{
              padding: '3rem 1rem',
              textAlign: 'center',
              backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#ffffff',
              borderRadius: '0.85rem',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : '#e5e7eb'}`
            }}
          >
            <Store size={36} color={isDark ? 'rgba(255,255,255,0.2)' : '#d1d5db'} style={{ margin: '0 auto 0.5rem auto' }} />
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: isDark ? '#e5e7eb' : '#374151' }}>
              Tidak Ada Profil Katalog
            </div>
            <div style={{ fontSize: '0.8rem', color: isDark ? '#9ca3af' : '#6b7280', marginTop: '0.2rem' }}>
              {debouncedSearch
                ? `Tidak ditemukan profil cocok dengan "${debouncedSearch}".`
                : subTab === 'active'
                ? 'Belum ada profil merchant aktif yang terdaftar.'
                : 'Tidak ada profil merchant yang ditangguhkan.'}
            </div>
          </div>
        ) : (
          stores.map((item) => (
            <div
              key={item.id}
              style={{
                padding: '1rem',
                borderRadius: '0.85rem',
                backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#ffffff',
                border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.1)' : '0 1px 4px rgba(0,0,0,0.03)'
              }}
            >
              {/* Header: Logo, Title, Badge */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '0.75rem',
                    overflow: 'hidden',
                    flexShrink: 0
                  }}
                >
                  <SafeImage
                    src={item.store_logo_url}
                    alt={item.store_title}
                    compact={true}
                    emptyLabel="Belum Ada Logo"
                    errorLabel="Logo Rusak"
                    isDark={isDark}
                    objectFit="cover"
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: '0.92rem',
                        color: isDark ? '#f3f4f6' : '#111827',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '160px'
                      }}
                    >
                      {item.store_title}
                    </div>
                    <span
                      style={{
                        padding: '0.12rem 0.45rem',
                        borderRadius: '0.35rem',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        backgroundColor:
                          item.plan === 'pro_business'
                            ? 'rgba(168, 85, 247, 0.15)'
                            : item.plan === 'pro_starter'
                            ? 'rgba(59, 130, 246, 0.15)'
                            : isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9',
                        color:
                          item.plan === 'pro_business'
                            ? (isDark ? '#d8b4fe' : '#7e22ce')
                            : item.plan === 'pro_starter'
                            ? (isDark ? '#93c5fd' : '#1d4ed8')
                            : isDark
                            ? '#cbd5e1'
                            : '#475569'
                      }}
                    >
                      {item.plan || 'Free'}
                    </span>
                    {Number(item.strike_count || 0) > 0 && (
                      <span
                        style={{
                          padding: '0.12rem 0.45rem',
                          borderRadius: '0.35rem',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
                          color: isDark ? '#fbbf24' : '#92400e',
                          border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.35)' : '#fcd34d'}`
                        }}
                      >
                        Strike {item.strike_count}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.15rem' }}>
                    <a
                      href={`/${item.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        minHeight: '44px',
                        fontSize: '0.78rem',
                        color: isDark ? '#34d399' : '#047857',
                        textDecoration: 'none',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      /{item.slug}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              </div>

              {/* Info Rows */}
              <div
                style={{
                  padding: '0.65rem 0.75rem',
                  borderRadius: '0.55rem',
                  backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f9fafb',
                  fontSize: '0.78rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: isDark ? '#94a3b8' : '#475569' }}>Pemilik:</span>
                  <strong style={{ color: isDark ? '#f3f4f6' : '#111827' }}>{item.user_name || '-'}</strong>
                </div>
                {(() => {
                  const wa = resolveStoreDisplayWhatsApp(item.whatsapp_number);
                  if (!wa) return null;
                  return (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: isDark ? '#94a3b8' : '#475569' }}>WhatsApp:</span>
                      <a
                        href={`https://wa.me/${wa.cleanDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={wa.label}
                        style={{ minHeight: '44px', color: isDark ? '#34d399' : '#047857', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}
                      >
                        <Phone size={11} />
                        <span>{wa.displayText}{wa.extraCount > 0 ? ` (+${wa.extraCount})` : ''}</span>
                      </a>
                    </div>
                  );
                })()}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: isDark ? '#94a3b8' : '#475569' }}>Item Terdaftar:</span>
                  <span style={{ color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>
                    {item.products_count} Item
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: isDark ? '#94a3b8' : '#475569' }}>Status:</span>
                  {subTab === 'active' ? (
                    <span style={{ color: isDark ? '#34d399' : '#047857', fontWeight: 700 }}>Aktif Normal</span>
                  ) : (() => {
                    const isPermBanned = Boolean(item.is_blacklisted || item.dormancy_status === 'banned');
                    if (isPermBanned) {
                      return (
                        <span
                          style={{
                            padding: '0.12rem 0.5rem',
                            borderRadius: '999px',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            backgroundColor: isDark ? 'rgba(225, 29, 72, 0.18)' : '#ffe4e6',
                            color: isDark ? '#fda4af' : '#be123c',
                            border: `1px solid ${isDark ? 'rgba(225, 29, 72, 0.38)' : '#fda4af'}`
                          }}
                        >
                          Diblokir Permanen
                        </span>
                      );
                    }
                    let daysRemainingText = '';
                    if (item.suspended_until) {
                      const untilMs = new Date(item.suspended_until).getTime();
                      if (!Number.isNaN(untilMs)) {
                        const daysLeft = Math.max(0, Math.ceil((untilMs - Date.now()) / 86400000));
                        daysRemainingText = daysLeft > 0 ? ` (${daysLeft} hr tersisa)` : ' (berakhir hari ini)';
                      }
                    }
                    return (
                      <span
                        style={{
                          padding: '0.12rem 0.5rem',
                          borderRadius: '999px',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
                          color: isDark ? '#fbbf24' : '#92400e',
                          border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.38)' : '#fcd34d'}`
                        }}
                      >
                        Ditangguhkan{daysRemainingText}
                      </span>
                    );
                  })()}
                </div>
                {(() => {
                  const fup = resolveStoreFupMetrics(item);
                  return (
                    <div style={{ marginTop: '0.25rem', paddingTop: '0.35rem', borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : '#e5e7eb'}` }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', marginBottom: '0.25rem' }}>
                        <span style={{ color: isDark ? '#94a3b8' : '#475569' }}>Storage FUP:</span>
                        <span style={{ fontWeight: 700, color: fup.status === 'normal' ? (isDark ? '#e5e7eb' : '#111827') : (fup.status === 'critical' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#fbbf24' : '#92400e')) }}>
                          {formatBytes(fup.usedBytes)} / {formatBytes(fup.limitBytes)} ({formatStoragePercent(fup.usagePercent)})
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`Pemakaian storage FUP ${item.store_title}`}
                        aria-valuenow={Math.round(fup.usagePercent)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        style={{ height: '5px', borderRadius: '9999px', backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0', overflow: 'hidden' }}
                      >
                        <div style={{ height: '100%', width: `${fup.clampedPercent}%`, backgroundColor: fup.barColor }} />
                      </div>
                      {fup.status !== 'normal' && (
                        <div style={{ marginTop: '0.25rem', display: 'flex', justifyContent: 'flex-end' }}>
                          <span
                            style={{
                              padding: '0.08rem 0.42rem',
                              borderRadius: '0.35rem',
                              fontSize: '0.66rem',
                              fontWeight: 800,
                              backgroundColor: isDark ? fup.badgeBgDark : fup.badgeBgLight,
                              color: isDark ? fup.badgeTextDark : fup.badgeTextLight,
                              border: `1px solid ${fup.badgeBorder}`
                            }}
                          >
                            {fup.statusLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Action Button (Min touch target 44px) */}
              <button
                type="button"
                onClick={() => fetchStoreDetail(item.id)}
                style={{
                  minHeight: '44px',
                  width: '100%',
                  borderRadius: '0.6rem',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ecfdf5',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  color: isDark ? '#34d399' : '#047857',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer'
                }}
              >
                <Eye size={16} />
                Detail Profil Katalog
              </button>
            </div>
          ))
        )}
      </div>

      {/* 6. Mobile Touch-Friendly Numbered Pagination Bar */}
      {pagination.total > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.75rem',
            borderRadius: '0.75rem',
            backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#f9fafb',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb'}`
          }}
        >
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '0.55rem',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#d1d5db'}`,
              backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#ffffff',
              color: isDark ? '#e5e7eb' : '#374151',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: page <= 1 || loading ? 'not-allowed' : 'pointer',
              opacity: page <= 1 || loading ? 0.35 : 1
            }}
          >
            <ChevronLeft size={18} />
          </button>

          <div style={{ textAlign: 'center', fontSize: '0.82rem', color: isDark ? '#94a3b8' : '#475569' }}>
            Hal <strong style={{ color: isDark ? '#f3f4f6' : '#111827' }}>{page}</strong> dari{' '}
            <strong style={{ color: isDark ? '#f3f4f6' : '#111827' }}>{pagination.total_pages || 1}</strong>
            <div style={{ fontSize: '0.72rem', opacity: 0.9 }}>({pagination.total} merchant)</div>
          </div>

          <button
            type="button"
            aria-label="Halaman berikutnya"
            onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
            disabled={page >= pagination.total_pages || loading}
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '0.55rem',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#d1d5db'}`,
              backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#ffffff',
              color: isDark ? '#e5e7eb' : '#374151',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: page >= pagination.total_pages || loading ? 'not-allowed' : 'pointer',
              opacity: page >= pagination.total_pages || loading ? 0.35 : 1
            }}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* 7. Mobile Filter Detail Bottom Sheet (Rule 7.A.3 & Rule 2) */}
      {isFilterSheetOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)'
          }}
          onClick={() => setIsFilterSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={subTab === 'active' ? 'Filter Detail Profil Aktif' : 'Filter Detail Pelanggaran dan Sanksi'}
            data-mobile-bottom-sheet="true"
            style={{
              position: 'relative',
              width: '100%',
              maxHeight: '90dvh',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
              borderBottom: 'none',
              boxShadow: '0 -8px 32px rgba(0,0,0,0.3)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'visible',
              transform: `translateY(${filterSheetDragY}px)`,
              transition: isFilterSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '-1px',
                right: '-1px',
                bottom: '-64px',
                height: '64px',
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                pointerEvents: 'none'
              }}
            />
            <div style={{ overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {/* Sheet Drag Handle Bar (Touch & Mouse Drag-Down to Dismiss) */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '0.75rem 0 0.35rem 0',
                cursor: 'grab',
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleFilterDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFilterDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFilterDragEnd}
              onMouseDown={(e) => handleFilterDragStart(e.clientY)}
              onMouseMove={(e) => handleFilterDragMove(e.clientY)}
              onMouseUp={handleFilterDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '3px',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : '#cbd5e1'
                }}
              />
            </div>

            {/* Clean Header (Standard Mobile: No X button, dismiss via drag handle, backdrop, or footer actions) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '0.65rem 1.25rem 0.85rem 1.25rem',
                borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb'}`,
                cursor: 'grab',
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleFilterDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleFilterDragMove(e.touches[0].clientY)}
              onTouchEnd={handleFilterDragEnd}
              onMouseDown={(e) => handleFilterDragStart(e.clientY)}
              onMouseMove={(e) => handleFilterDragMove(e.clientY)}
              onMouseUp={handleFilterDragEnd}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <SlidersHorizontal size={20} color={subTab === 'active' ? '#10b981' : '#ef4444'} style={{ flexShrink: 0 }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: isDark ? '#f3f4f6' : '#111827' }}>
                    {subTab === 'active' ? 'Filter Detail Profil Aktif' : 'Filter Detail Pelanggaran & Sanksi'}
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: isDark ? '#9ca3af' : '#6b7280' }}>
                    Kriteria pencarian terinci berbasis atribut database
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable Filter Content */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                padding: '1rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.15rem'
              }}
            >
              {/* SECTION: URUTKAN */}
              <div>
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    color: isDark ? '#9ca3af' : '#4b5563',
                    display: 'block',
                    marginBottom: '0.5rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  Urutkan Berdasarkan
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                  {(subTab === 'active'
                    ? [
                        { key: 'created_at_desc', label: 'Terbaru Terdaftar' },
                        { key: 'storage_desc', label: 'Storage Terbesar' },
                        { key: 'storage_pct_desc', label: 'Rasio FUP Tertinggi' },
                        { key: 'products_desc', label: 'Item Terbanyak' },
                        { key: 'activity_desc', label: 'Terakhir Aktif' },
                        { key: 'created_at_asc', label: 'Terlama Terdaftar' },
                        { key: 'title_asc', label: 'Nama (A - Z)' },
                        { key: 'title_desc', label: 'Nama (Z - A)' }
                      ]
                    : [
                        { key: 'created_at_desc', label: 'Terbaru Disanksi' },
                        { key: 'storage_desc', label: 'Storage Terbesar' },
                        { key: 'created_at_asc', label: 'Terlama Disanksi' },
                        { key: 'title_asc', label: 'Nama (A - Z)' },
                        { key: 'title_desc', label: 'Nama (Z - A)' }
                      ]
                  ).map((opt) => {
                    const isSelected = tempSort === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setTempSort(opt.key)}
                        style={{
                          padding: '0.5rem 0.65rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.78rem',
                          fontWeight: isSelected ? 800 : 500,
                          minHeight: '44px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          textAlign: 'left',
                          border: isSelected
                            ? `1.5px solid ${subTab === 'active' ? '#10b981' : '#ef4444'}`
                            : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                          backgroundColor: isSelected
                            ? (subTab === 'active'
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)'))
                            : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                          color: isSelected
                            ? (subTab === 'active' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c'))
                            : (isDark ? '#e5e7eb' : '#374151'),
                          cursor: 'pointer'
                        }}
                      >
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{opt.label}</span>
                        {isSelected && <Check size={14} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION: PEMAKAIAN STORAGE & AMBANG FUP */}
              <div>
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    color: isDark ? '#9ca3af' : '#4b5563',
                    display: 'block',
                    marginBottom: '0.5rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  Storage &amp; Ambang FUP
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                  {STORAGE_FUP_FILTER_OPTIONS.map((opt) => {
                    const isSelected = tempStorageFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTempStorageFilter(opt.value)}
                        style={{
                          padding: '0.5rem 0.65rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.78rem',
                          fontWeight: isSelected ? 800 : 500,
                          minHeight: '44px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          textAlign: 'left',
                          border: isSelected
                            ? '1.5px solid #10b981'
                            : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                          backgroundColor: isSelected
                            ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                            : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                          color: isSelected ? (isDark ? '#34d399' : '#047857') : (isDark ? '#e5e7eb' : '#374151'),
                          cursor: 'pointer'
                        }}
                      >
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{opt.shortLabel}</span>
                        {isSelected && <Check size={14} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* KHUSUS TAB AKTIF */}
              {subTab === 'active' ? (
                <>
                  {/* SECTION: PAKET LANGGANAN */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Paket Langganan
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua Paket' },
                        { key: 'free', label: 'Gratis (Free)' },
                        { key: 'pro_starter', label: 'Pro Starter' },
                        { key: 'pro_business', label: 'Pro Business' }
                      ].map((opt) => {
                        const isSelected = tempPlan === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempPlan(opt.key)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.78rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: isSelected
                                ? '1.5px solid #10b981'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#34d399' : '#047857') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={14} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION: STATUS MASA AKTIF PAKET */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Status Masa Aktif Akun (Plan Status)
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua Status' },
                        { key: 'active', label: 'Aktif Normal' },
                        { key: 'grace_period', label: 'Masa Tenggang' },
                        { key: 'expired', label: 'Kedaluwarsa' }
                      ].map((opt) => {
                        const isSelected = tempPlanStatus === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempPlanStatus(opt.key)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.78rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: isSelected
                                ? '1.5px solid #10b981'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#34d399' : '#047857') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={14} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION: TINGKAT DORMANCY / KESEHATAN */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Kesehatan Merchant (Dormancy)
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua Tingkat' },
                        { key: 'active', label: 'Sehat & Aktif' },
                        { key: 'warning_1', label: 'Peringatan 1 (30 Hari)' },
                        { key: 'warning_2', label: 'Peringatan 2 (38 Hari)' }
                      ].map((opt) => {
                        const isSelected = tempDormancyLevel === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempDormancyLevel(opt.key)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.78rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: isSelected
                                ? '1.5px solid #10b981'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#34d399' : '#047857') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{opt.label}</span>
                            {isSelected && <Check size={14} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION: KETERSEDIAAN PRODUK */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Ketersediaan Item
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua' },
                        { key: 'has_products', label: 'Ada Item (>0)' },
                        { key: 'no_products', label: 'Belum Ada (0)' }
                      ].map((opt) => {
                        const isSelected = tempProductFilter === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempProductFilter(opt.key)}
                            style={{
                              padding: '0.5rem 0.5rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.76rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textAlign: 'center',
                              border: isSelected
                                ? '1.5px solid #10b981'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#34d399' : '#047857') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION: STATUS KEPATUHAN (STRIKE) */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Status Kepatuhan (Strike)
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                      {(
                        [
                          { key: 'all', label: 'Semua' },
                          { key: 'has_strike', label: 'Memiliki Strike' },
                          { key: 'clean', label: 'Bersih' }
                        ] as const
                      ).map((opt) => {
                        const isSelected = tempComplianceFilter === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempComplianceFilter(opt.key)}
                            style={{
                              padding: '0.5rem 0.5rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.76rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textAlign: 'center',
                              border: isSelected
                                ? `1.5px solid ${opt.key === 'has_strike' ? '#d97706' : '#10b981'}`
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? opt.key === 'has_strike'
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected
                                ? opt.key === 'has_strike'
                                  ? (isDark ? '#fbbf24' : '#92400e')
                                  : (isDark ? '#34d399' : '#047857')
                                : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION: CUSTOM DOMAIN */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Penggunaan Domain
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua' },
                        { key: 'with_domain', label: 'Custom Domain' },
                        { key: 'no_domain', label: 'Subdomain' }
                      ].map((opt) => {
                        const isSelected = tempCustomDomain === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempCustomDomain(opt.key)}
                            style={{
                              padding: '0.5rem 0.5rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.76rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textAlign: 'center',
                              border: isSelected
                                ? '1.5px solid #10b981'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#34d399' : '#047857') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* KHUSUS TAB PELANGGARAN & BANNED */}
                  {/* SECTION: JENIS PELANGGARAN / SANKSI */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Jenis &amp; Kategori Pelanggaran
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua Pelanggaran' },
                        { key: 'moderation', label: 'Moderasi Konten' },
                        { key: 'dormancy', label: 'Inaktif / Dormancy' },
                        { key: 'blacklisted', label: 'Blacklist Permanen' },
                        { key: 'suspended', label: 'Suspended Sementara' },
                        { key: 'purged', label: 'Dihapus Sistem' }
                      ].map((opt) => {
                        const isSelected = tempViolationType === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempViolationType(opt.key)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.78rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: isSelected
                                ? '1.5px solid #ef4444'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{opt.label}</span>
                            {isSelected && <Check size={14} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION: PAKET SEBELUM SANKSI */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Paket Akun Terakhir
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua Paket' },
                        { key: 'free', label: 'Gratis (Free)' },
                        { key: 'pro_starter', label: 'Pro Starter' },
                        { key: 'pro_business', label: 'Pro Business' }
                      ].map((opt) => {
                        const isSelected = tempPlan === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempPlan(opt.key)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.78rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: isSelected
                                ? '1.5px solid #ef4444'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={14} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* BANNED: STATUS MASA AKTIF TERAKHIR */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Masa Aktif Akun Terakhir
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua Status' },
                        { key: 'active', label: 'Aktif Normal' },
                        { key: 'grace_period', label: 'Masa Tenggang' },
                        { key: 'expired', label: 'Kedaluwarsa' }
                      ].map((opt) => {
                        const isSelected = tempPlanStatus === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempPlanStatus(opt.key)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.78rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              border: isSelected
                                ? '1.5px solid #ef4444'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                            {isSelected && <Check size={14} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* BANNED: RIWAYAT ITEM KATALOG */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Riwayat Item Katalog
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua' },
                        { key: 'has_products', label: 'Ada Item (>0)' },
                        { key: 'no_products', label: 'Belum Ada (0)' }
                      ].map((opt) => {
                        const isSelected = tempProductFilter === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempProductFilter(opt.key)}
                            style={{
                              padding: '0.5rem 0.5rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.76rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textAlign: 'center',
                              border: isSelected
                                ? '1.5px solid #ef4444'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* BANNED: DOMAIN SEBELUMNYA */}
                  <div>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isDark ? '#9ca3af' : '#4b5563',
                        display: 'block',
                        marginBottom: '0.5rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      Domain Sebelumnya
                    </span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                      {[
                        { key: 'all', label: 'Semua' },
                        { key: 'with_domain', label: 'Custom Domain' },
                        { key: 'no_domain', label: 'Subdomain' }
                      ].map((opt) => {
                        const isSelected = tempCustomDomain === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setTempCustomDomain(opt.key)}
                            style={{
                              padding: '0.5rem 0.5rem',
                              borderRadius: '0.65rem',
                              fontSize: '0.76rem',
                              fontWeight: isSelected ? 800 : 500,
                              minHeight: '44px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textAlign: 'center',
                              border: isSelected
                                ? '1.5px solid #ef4444'
                                : `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)')
                                : (isDark ? 'rgba(255,255,255,0.04)' : '#f9fafb'),
                              color: isSelected ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#e5e7eb' : '#374151'),
                              cursor: 'pointer'
                            }}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Sticky Sheet Action Footer */}
            <div
              style={{
                display: 'flex',
                gap: '0.75rem',
                padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
                borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb'}`,
                backgroundColor: isDark ? '#18181b' : '#ffffff'
              }}
            >
              <button
                type="button"
                onClick={resetTempFilters}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  borderRadius: '0.65rem',
                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.15)' : '#d1d5db'}`,
                  backgroundColor: 'transparent',
                  color: isDark ? '#e5e7eb' : '#374151',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={15} />
                Reset
              </button>
              <button
                type="button"
                onClick={applyFilters}
                style={{
                  flex: 2,
                  minHeight: '44px',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: subTab === 'active' ? '#047857' : '#dc2626',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer',
                  boxShadow: subTab === 'active'
                    ? '0 4px 14px rgba(4, 120, 87, 0.35)'
                    : '0 4px 14px rgba(220, 38, 38, 0.35)'
                }}
              >
                <Check size={16} strokeWidth={3} />
                Terapkan Filter
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Mobile Bottom Sheet Detail Inspector (Rule 7.A.3 & Rule 2) */}
      {selectedStoreID !== null && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)'
          }}
          onClick={() => setSelectedStoreID(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Profil Katalog"
            data-mobile-bottom-sheet="true"
            style={{
              position: 'relative',
              width: '100%',
              maxHeight: '90dvh',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : '#e5e7eb'}`,
              borderBottom: 'none',
              boxShadow: '0 -8px 32px rgba(0,0,0,0.3)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'visible',
              transform: `translateY(${detailSheetDragY}px)`,
              transition: isDetailSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '-1px',
                right: '-1px',
                bottom: '-64px',
                height: '64px',
                backgroundColor: isDark ? '#18181b' : '#ffffff',
                pointerEvents: 'none'
              }}
            />
            <div style={{ overflow: 'hidden', borderTopLeftRadius: '1.5rem', borderTopRightRadius: '1.5rem', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {/* Sheet Drag Handle Bar (Touch & Mouse Drag-Down to Dismiss) */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '0.75rem 0 0.35rem 0',
                cursor: 'grab',
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleDetailDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleDetailDragMove(e.touches[0].clientY)}
              onTouchEnd={handleDetailDragEnd}
              onMouseDown={(e) => handleDetailDragStart(e.clientY)}
              onMouseMove={(e) => handleDetailDragMove(e.clientY)}
              onMouseUp={handleDetailDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '3px',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.25)' : '#cbd5e1'
                }}
              />
            </div>

            {/* Clean Header (Standard Mobile: No X button, dismiss via drag handle, backdrop, back button, or footer close button) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '0.65rem 1.25rem 0.85rem 1.25rem',
                borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb'}`,
                cursor: 'grab',
                touchAction: 'none'
              }}
              onTouchStart={(e) => handleDetailDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleDetailDragMove(e.touches[0].clientY)}
              onTouchEnd={handleDetailDragEnd}
              onMouseDown={(e) => handleDetailDragStart(e.clientY)}
              onMouseMove={(e) => handleDetailDragMove(e.clientY)}
              onMouseUp={handleDetailDragEnd}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <Store size={20} color="#10b981" style={{ flexShrink: 0 }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: isDark ? '#f3f4f6' : '#111827' }}>
                    Detail Profil Katalog
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: isDark ? '#9ca3af' : '#6b7280' }}>
                    Informasi terpusat status dan kepemilikan
                  </div>
                </div>
              </div>
            </div>

            {/* Content Area */}
            <div style={{ flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '1.25rem' }}>
              {detailLoading ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>
                  <RefreshCw size={28} className="animate-spin" color="#10b981" style={{ margin: '0 auto 0.5rem auto' }} />
                  <div style={{ fontSize: '0.82rem', color: isDark ? '#9ca3af' : '#6b7280' }}>
                    Memuat data...
                  </div>
                </div>
              ) : storeDetail?.data ? (
                (() => {
                  const s = storeDetail.data;
                  const fallbackItem = stores.find((st) => st.id === selectedStoreID);
                  const rawOwner = s.user || s.User || {};
                  const owner = {
                    name: rawOwner.name || storeDetail?.user_name || s.user_name || fallbackItem?.user_name || '',
                    email: rawOwner.email || storeDetail?.user_email || s.user_email || fallbackItem?.user_email || '',
                  };
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {/* Brand Info */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          padding: '0.85rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#f9fafb',
                          border: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : '#e5e7eb'}`
                        }}
                      >
                        <div
                          style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '0.75rem',
                            overflow: 'hidden',
                            flexShrink: 0
                          }}
                        >
                          <SafeImage
                            src={s.store_logo_url}
                            alt={s.store_title}
                            compact={true}
                            emptyLabel="Belum Ada Logo"
                            errorLabel="Logo Rusak"
                            isDark={isDark}
                            objectFit="cover"
                          />
                        </div>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>{s.store_title}</h4>
                          <a
                            href={`/${s.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: '0.8rem',
                              color: isDark ? '#34d399' : '#047857',
                              textDecoration: 'none',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                              minHeight: '44px',
                              marginTop: '0.15rem'
                            }}
                          >
                            /{s.slug}
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>

                      {/* Owner Info Box */}
                      <div
                        style={{
                          padding: '0.85rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#f9fafb',
                          fontSize: '0.82rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem'
                        }}
                      >
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <User size={14} color="#3b82f6" />
                          Pemilik Akun
                        </div>
                        <div>Nama: <strong>{owner.name || '-'}</strong></div>
                        <div>Email: <strong>{owner.email || '-'}</strong></div>
                        <div>ID: #{s.user_id}</div>
                      </div>

                      {/* Metrics Box */}
                      <div
                        style={{
                          padding: '0.85rem',
                          borderRadius: '0.75rem',
                          backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#f9fafb',
                          fontSize: '0.82rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem'
                        }}
                      >
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Package size={14} color="#10b981" />
                          Metrik & Kapasitas
                        </div>
                        <div>Total Item: <strong style={{ color: isDark ? '#34d399' : '#047857' }}>{storeDetail.products_count} Item</strong></div>
                        <div>Total Kategori: <strong>{storeDetail.categories_count}</strong></div>
                        {(() => {
                          const detailFup = resolveStoreFupMetrics({
                            plan: s.plan,
                            storage_used_bytes: s.storage_used_bytes,
                            storage_limit_bytes: storeDetail.storage_limit_bytes,
                            storage_usage_percent: storeDetail.storage_usage_percent,
                            storage_fup_status: storeDetail.storage_fup_status
                          });
                          return (
                            <div style={{ marginTop: '0.15rem' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                                <span>Storage FUP: <strong>{formatBytes(detailFup.usedBytes)} / {formatBytes(detailFup.limitBytes)}</strong></span>
                                <span
                                  style={{
                                    padding: '0.1rem 0.42rem',
                                    borderRadius: '0.4rem',
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    backgroundColor: isDark ? detailFup.badgeBgDark : detailFup.badgeBgLight,
                                    color: isDark ? detailFup.badgeTextDark : detailFup.badgeTextLight,
                                    border: `1px solid ${detailFup.badgeBorder}`
                                  }}
                                >
                                  {formatStoragePercent(detailFup.usagePercent)} &middot; {detailFup.statusLabel}
                                </span>
                              </div>
                              <div
                                role="progressbar"
                                aria-label="Kapasitas storage FUP toko"
                                aria-valuenow={Math.round(detailFup.usagePercent)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                style={{ height: '6px', borderRadius: '9999px', backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0', overflow: 'hidden' }}
                              >
                                <div style={{ height: '100%', width: `${detailFup.clampedPercent}%`, backgroundColor: detailFup.barColor }} />
                              </div>
                            </div>
                          );
                        })()}
                        <div>Terdaftar: {formatDate(s.created_at)}</div>
                      </div>

                      {/* Top Products */}
                      {storeDetail.top_products && storeDetail.top_products.length > 0 && (
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                            Sampel Item ({storeDetail.top_products.length})
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            {storeDetail.top_products.map((p: any) => (
                              <div
                                key={p.id}
                                style={{
                                  padding: '0.55rem 0.75rem',
                                  borderRadius: '0.5rem',
                                  backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#f9fafb',
                                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : '#e5e7eb'}`,
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  fontSize: '0.8rem'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                  <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', overflow: 'hidden', flexShrink: 0 }}>
                                    <SafeImage
                                      src={p.image_url || p.cover_url || (Array.isArray(p.images) && p.images[0]) || ''}
                                      alt={p.name}
                                      compact={true}
                                      emptyLabel="Belum ada gambar"
                                      errorLabel="Gambar rusak"
                                      isDark={isDark}
                                      objectFit="cover"
                                    />
                                  </div>
                                  <span style={{ fontWeight: 600, color: isDark ? '#f3f4f6' : '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {p.name}
                                  </span>
                                </div>
                                <span style={{ color: isDark ? '#34d399' : '#047857', fontWeight: 700, flexShrink: 0 }}>
                                  {formatCurrency(p.price || 0)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: detailError ? '#ef4444' : (isDark ? '#9ca3af' : '#6b7280'), fontSize: '0.85rem', fontWeight: detailError ? 600 : 400 }}>
                  {detailError || 'Gagal memuat detail merchant.'}
                </div>
              )}
            </div>

            {/* Bottom Sheet Sticky Action Bar (Min touch target 44px) */}
            <div
              style={{
                padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px)) 1.25rem',
                borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e5e7eb'}`,
                display: 'flex',
                gap: '0.65rem'
              }}
            >
              {storeDetail?.data?.slug && (
                <a
                  href={`/${storeDetail.data.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    minHeight: '44px',
                    borderRadius: '0.65rem',
                    backgroundColor: '#047857',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    textDecoration: 'none'
                  }}
                >
                  Buka Katalog
                  <ExternalLink size={14} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedStoreID(null)}
                style={{
                  minHeight: '44px',
                  padding: '0 1.25rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.15)' : '#d1d5db'}`,
                  backgroundColor: 'transparent',
                  color: isDark ? '#e5e7eb' : '#374151',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer'
                }}
              >
                Tutup
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
