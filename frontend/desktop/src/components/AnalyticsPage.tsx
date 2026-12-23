import '../../../shared/analytics/merchantAnalytics.css';
import { showCompactDate } from '../../../shared/analytics/trendLabels';
import { MerchantPageLoading } from '../../../shared/navigation/MerchantPageBoundary';
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Users,
  Eye,
  MessageCircle,
  ArrowUpRight,
  ArrowRight,
  Star,
  Search,
  RefreshCw,
  Layers,
  ShoppingBag,
  Zap,
  Target,
  Briefcase,
  Download,
  UtensilsCrossed,
  Home,
  Heart,
  Sprout,
  ShieldCheck,
  Video,
  Lightbulb,
  CheckCircle2,
  AlertCircle,
  Activity,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Check,
  X,
  PackageSearch,
  ArrowUpDown,
  Globe,
  Smartphone,
  Clock,
  Compass,
  Radio
} from 'lucide-react';
import { MarketIntelligenceModal } from './MarketIntelligenceModal';
import { AnalyticsDimensionModal } from './AnalyticsDimensionModal';
import { aggregateTopNDimensions, type DimensionalMetric } from '../utils/telemetryHelpers';
import { useModalBackHandler } from '../utils/navigation';
import { extractDownloadFilename, getStoreDateStamp, triggerBlobDownload } from '../../../shared/marketIntel/model';
import { resolveTimezoneShortLabel } from '../../../shared/timezone/timezoneHelpers';
import { DesktopCustomSelect } from './DesktopCustomSelect';

export interface AnalyticsTrendPoint {
  date: string;
  store_views: number;
  wa_clicks?: number;
  direct_wa_clicks?: number;
  marketplace_clicks?: number;
  rekber_clicks?: number;
  video_views?: number;
  total_actions?: number;
}

export interface AnalyticsProductSummary {
  id: number;
  name: string;
  image_url?: string;
  price: number;
  class?: string;
  view_count: number;
  wa_clicks_count: number;
  marketplace_clicks_count?: number;
  rekber_clicks_count?: number;
  video_views_count?: number;
  total_actions_count?: number;
  conversion_rate_percent?: number;
  product_type?: string;
}

export interface ProductTypeMetricSummary {
  product_type: string;
  type_name: string;
  item_count: number;
  views: number;
  direct_wa_clicks: number;
  marketplace_clicks: number;
  rekber_clicks: number;
  video_views: number;
  total_actions: number;
  conversion_rate_percent: number;
}

export interface CategoryMetricSummary {
  category: string;
  views: number;
  total_actions?: number;
  wa_clicks?: number;
  items: number;
}

export interface SmartInsight {
  type: 'success' | 'tip' | 'warning';
  title: string;
  description: string;
}

export interface TrafficSourceItem {
  source: string;
  name: string;
  views: number;
  total_actions: number;
  percentage: number;
  conversion_rate_percent: number;
}

export interface PeriodGrowthData {
  store_views_growth_percent: number;
  total_actions_growth_percent: number;
  prev_store_views: number;
  prev_total_actions: number;
}

export interface ConversionFunnelData {
  store_views: number;
  product_views: number;
  total_actions: number;
  view_to_product_rate: number;
  product_to_action_rate: number;
  overall_conversion_rate: number;
}

export interface AudienceDimensionItem {
  dimension_value: string;
  name: string;
  views: number;
  unique_visitors: number;
  total_actions: number;
  percentage: number;
  conversion_rate_percent: number;
}

export interface HourlyTrafficPoint {
  hour: string;
  views: number;
}

export interface RecentVisitorItem {
  id: number;
  event: string;
  product_id?: number;
  product_name?: string;
  source: string;
  device_type: string;
  browser: string;
  os: string;
  city: string;
  created_at: string;
  time_ago: string;
}

export interface DetailedAnalyticsData {
  period: '7d' | '30d' | '90d';
  days: number;
  timezone?: string;
  timezone_label?: string;
  timezone_offset?: string;
  total_store_views: number;
  total_unique_visitors?: number;
  total_product_views: number;
  total_bounces?: number;
  bounce_rate_percent?: number;
  total_wa_clicks: number;
  total_direct_wa?: number;
  total_marketplace_clicks?: number;
  total_rekber_clicks?: number;
  total_video_views?: number;
  total_actions?: number;
  conversion_rate_percent: number;
  peak_date?: string;
  peak_views?: number;
  trends: AnalyticsTrendPoint[];
  top_products: AnalyticsProductSummary[];
  categories?: CategoryMetricSummary[];
  product_types?: ProductTypeMetricSummary[];
  channels?: {
    direct_wa: number;
    marketplace: number;
    rekber: number;
    video: number;
  };
  insights?: SmartInsight[];
  growth?: PeriodGrowthData;
  traffic_sources?: TrafficSourceItem[];
  devices?: AudienceDimensionItem[];
  operating_systems?: AudienceDimensionItem[];
  browsers?: AudienceDimensionItem[];
  locations?: AudienceDimensionItem[];
  hourly_heatmap?: HourlyTrafficPoint[];
  campaigns?: AudienceDimensionItem[];
  recent_visitors?: RecentVisitorItem[];
  funnel?: ConversionFunnelData;
  bot_defense_active?: boolean;
}

interface AnalyticsPageProps {
  analyticsData: DetailedAnalyticsData | null;
  loading: boolean;
  period: '7d' | '30d' | '90d';
  onPeriodChange: (period: '7d' | '30d' | '90d') => void;
  onRefresh: () => void;
  storeSlug?: string;
  storeTitle?: string;
  isMobile?: boolean;
  onBackToMenu?: () => void;
  onViewProduct?: (productId: number) => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  analyticsData,
  loading,
  period,
  onPeriodChange,
  onRefresh,
  storeSlug,
  storeTitle,
  onViewProduct
}) => {
  const [productSearch, setProductSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProductType, setSelectedProductType] = useState<string>('all');
  const [productSort, setProductSort] = useState<'views' | 'actions' | 'ctr' | 'price_desc' | 'price_asc'>('views');
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState<boolean>(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [serverProducts, setServerProducts] = useState<AnalyticsProductSummary[] | null>(null);
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [serverTotalPages, setServerTotalPages] = useState<number>(1);
  const [serverTypeCounts, setServerTypeCounts] = useState<Record<string, number> | null>(null);
  const [, setProductsLoading] = useState<boolean>(false);
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [metricFocus, setMetricFocus] = useState<'all' | 'views' | 'actions'>('all');
  const [scaleMode, setScaleMode] = useState<'linear' | 'adaptive'>('linear');
  const [compactChart, setCompactChart] = useState(false);
  const waitingForData = loading && !analyticsData;
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState<number>(1000);

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const updateWidth = () => {
      if (chartContainerRef.current) {
        setCompactChart(window.innerWidth < 1024);
        const w = chartContainerRef.current.clientWidth;
        if (w > 200) setChartWidth(w);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(chartContainerRef.current);
    window.addEventListener('resize', updateWidth);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [waitingForData]);
  const [showMarketIntel, setShowMarketIntel] = useState<boolean>(false);
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [exportPeriod, setExportPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('all');
  const [exportType, setExportType] = useState<'package' | 'daily' | 'products' | 'traffic_sources' | 'audience' | 'hourly'>('package');
  const [applyActiveFilters, setApplyActiveFilters] = useState<boolean>(true);
  const [exportError, setExportError] = useState<string | null>(null);

  // Dimensional Inspector Modal State
  const [dimensionModalOpen, setDimensionModalOpen] = useState(false);
  const [selectedDimension, setSelectedDimension] = useState<{
    type: 'locations' | 'browsers' | 'operating_systems' | 'devices';
    title: string;
    items: DimensionalMetric[];
  } | null>(null);

  // Live Visitors Stream Filter State
  const [liveEventFilter, setLiveEventFilter] = useState<'all' | 'store_view' | 'product_view' | 'action_wa' | 'rekber_click'>('all');
  const [isOsExpanded, setIsOsExpanded] = useState(false);

  useModalBackHandler({
    isOpen: showExportModal,
    onClose: () => setShowExportModal(false),
    modalId: 'export-analytics-modal'
  });

  const handleExportStoreCsv = async (p = exportPeriod, t = exportType) => {
    try {
      setIsExportingCsv(true);
      setExportError(null);
      let url = `/api/admin/analytics/export?period=${p}&type=${t}`;
      if (t === 'products' && applyActiveFilters) {
        if (selectedProductType && selectedProductType !== 'all') {
          url += `&product_type=${encodeURIComponent(selectedProductType)}`;
        }
        if (debouncedSearch) {
          url += `&search=${encodeURIComponent(debouncedSearch)}`;
        }
        if (productSort) {
          url += `&sort=${encodeURIComponent(productSort)}`;
        }
      }

      const res = await fetch(url, {
        credentials: 'include',
        headers: {
          ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
        }
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Gagal mengekspor data analitika');
      }

      const fallbackName = `catavor-analytics-${storeSlug || 'store'}-${t}-${p}-${getStoreDateStamp(analyticsData?.timezone)}.${t === 'package' ? 'zip' : 'csv'}`;
      const filename = extractDownloadFilename(res.headers.get('content-disposition'), fallbackName);
      const blob = await res.blob();
      triggerBlobDownload(blob, filename);
      setShowExportModal(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengekspor berkas analitika. Silakan coba lagi.';
      setExportError(msg);
    } finally {
      setIsExportingCsv(false);
    }
  };

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(productSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [productSearch]);

  // Close sort dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
        setIsSortDropdownOpen(false);
      }
    };
    if (isSortDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSortDropdownOpen]);

  // Reset page to 1 when filters or sort change
  const [prevPageResetKey, setPrevPageResetKey] = useState({
    selectedProductType,
    debouncedSearch,
    productSort,
    pageSize
  });
  if (
    prevPageResetKey.selectedProductType !== selectedProductType ||
    prevPageResetKey.debouncedSearch !== debouncedSearch ||
    prevPageResetKey.productSort !== productSort ||
    prevPageResetKey.pageSize !== pageSize
  ) {
    setPrevPageResetKey({ selectedProductType, debouncedSearch, productSort, pageSize });
    setCurrentPage(1);
  }

  // Server-side paginated products fetch with AbortController
  useEffect(() => {
    void analyticsData;
    let isMounted = true;
    const controller = new AbortController();

    const fetchServerProducts = async () => {
      try {
        setProductsLoading(true);
        const params = new URLSearchParams({
          page: String(currentPage ?? 1),
          per_page: String(pageSize ?? 10),
          search: debouncedSearch,
          product_type: selectedProductType,
          sort: productSort
        });
        const res = await fetch(`/api/admin/analytics/products?${params.toString()}`, {
          credentials: 'include',
          headers: {
            ...(storeSlug ? { 'X-Store-Slug': storeSlug } : {})
          },
          signal: controller.signal
        });
        if (!res.ok) throw new Error('Failed to fetch analytics products');
        const json = await res.json();
        if (isMounted && json.success && json.data) {
          setServerProducts(json.data.products || []);
          setServerTotal(json.data.total ?? 0);
          setServerTotalPages(json.data.total_pages ?? 1);
          if (json.data.type_counts) {
            setServerTypeCounts(json.data.type_counts);
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        console.warn('Server-side analytics pagination fallback to local:', err);
      } finally {
        if (isMounted) setProductsLoading(false);
      }
    };

    fetchServerProducts();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [debouncedSearch, selectedProductType, productSort, currentPage, pageSize, analyticsData, storeSlug]);

  const autoRequestedKeyRef = useRef<string>('');
  useEffect(() => {
    const reqKey = `${storeSlug || ''}_${period}`;
    if (!analyticsData && !loading && autoRequestedKeyRef.current !== reqKey) {
      autoRequestedKeyRef.current = reqKey;
      onRefresh();
    }
  }, [analyticsData, loading, onRefresh, storeSlug, period]);

  const formatPrice = (num?: number | string | null) => {
    if (num === undefined || num === null || num === '') return 'Rp 0';
    const parsed = typeof num === 'number' ? num : parseFloat(String(num));
    if (isNaN(parsed)) return 'Rp 0';
    return 'Rp ' + Math.round(parsed).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const formatShortDate = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const d = new Date(year, month, day);

        const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

        const today = new Date();
        if (
          d.getDate() === today.getDate() &&
          d.getMonth() === today.getMonth() &&
          d.getFullYear() === today.getFullYear()
        ) {
          return 'Hari Ini';
        }

        const dayName = dayNames[d.getDay()] || '';
        const monthName = monthNames[month] || '';
        return `${dayName}, ${day} ${monthName}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  const formatDetailedDate = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const d = new Date(year, month, day);

        const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

        const today = new Date();
        const isToday =
          d.getDate() === today.getDate() &&
          d.getMonth() === today.getMonth() &&
          d.getFullYear() === today.getFullYear();

        const dayName = dayNames[d.getDay()] || '';
        const monthName = monthNames[month] || '';
        return `${dayName}, ${day} ${monthName} ${year}${isToday ? ' (Hari Ini)' : ''}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  const daysCount = period === '90d' ? 90 : period === '30d' ? 30 : 7;
  const storeViews = analyticsData?.total_store_views ?? 0;
  const uniqueVisitors = analyticsData?.total_unique_visitors ?? storeViews;
  const bounces = analyticsData?.total_bounces ?? 0;
  const bounceRate = analyticsData?.bounce_rate_percent ?? 0;
  const productViews = analyticsData?.total_product_views ?? 0;
  const directWa = analyticsData?.total_direct_wa ?? analyticsData?.total_wa_clicks ?? 0;
  const marketplaceClicks = analyticsData?.total_marketplace_clicks ?? 0;
  const rekberClicks = analyticsData?.total_rekber_clicks ?? 0;
  const videoViews = analyticsData?.total_video_views ?? 0;
  const totalActions = analyticsData?.total_actions ?? (directWa + marketplaceClicks + rekberClicks + videoViews);
  const conversionRate = analyticsData?.conversion_rate_percent ?? 0;

  // Format compact number standar Indonesia (rb / jt / M) untuk sumbu grafik dan elemen kompak
  const formatCompactNumber = (num?: number | null): string => {
    if (!num) return '0';
    if (num < 1000) return num.toLocaleString('id-ID');
    if (num < 1000000) {
      const rb = num / 1000;
      return rb % 1 === 0 ? `${rb} rb` : `${rb.toFixed(1).replace(/\.0$/, '').replace('.', ',')} rb`;
    }
    if (num < 1000000000) {
      const jt = num / 1000000;
      return jt % 1 === 0 ? `${jt} jt` : `${jt.toFixed(1).replace(/\.0$/, '').replace('.', ',')} jt`;
    }
    const m = num / 1000000000;
    return m % 1 === 0 ? `${m} M` : `${m.toFixed(1).replace(/\.0$/, '').replace('.', ',')} M`;
  };

  // Helper tampilan kartu metrik di Desktop:
  // Desktop memiliki ruang lebih leluasa, sehingga angka hingga 999.999 tetap ditampilkan format ribuan penuh (misal 125.400).
  // Saat mencapai 1.000.000 ke atas, gunakan format ringkas 'jt' (misal 1,2 jt, 15 jt) dengan tooltip angka riil agar kartu tetap rapi dan tidak meluber.
  const formatMetricDesktop = (num?: number | null): string => {
    if (!num) return '0';
    if (num < 1000000) return num.toLocaleString('id-ID');
    return formatCompactNumber(num);
  };

  const avgViewsPerDay = (storeViews / daysCount).toFixed(1);
  const avgActionsPerDay = (totalActions / daysCount).toFixed(1);
  const viewsPerVisitor = storeViews > 0 ? (productViews / storeViews).toFixed(1) : '0';

  // Trends calculation
  const rawTrends = analyticsData?.trends;
  const trends = useMemo(() => rawTrends ?? [], [rawTrends]);

  // Smart Outlier & Disparity Detection across trend periods
  const { isDisparityHigh, peakDay, peakRatio, peakIndex, maxValViews, maxValActions } = useMemo(() => {
    if (!trends.length) {
      return { isDisparityHigh: false, peakDay: null, peakRatio: 1, peakIndex: -1, maxValViews: 0, maxValActions: 0 };
    }
    
    let maxV = 0;
    let maxA = 0;
    let peakIdx = 0;
    let sumV = 0;
    let nonZeroViews: number[] = [];

    trends.forEach((t, idx) => {
      const v = t.store_views || 0;
      const a = t.total_actions ?? t.wa_clicks ?? 0;
      sumV += v;
      if (v > 0) nonZeroViews.push(v);
      if (v > maxV) {
        maxV = v;
        peakIdx = idx;
      }
      if (a > maxA) {
        maxA = a;
      }
    });

    const avgV = trends.length ? sumV / trends.length : 0;
    const ratio = avgV > 0 ? maxV / avgV : 1;
    const minNonZero = nonZeroViews.length ? Math.min(...nonZeroViews) : 0;
    
    // Detect high disparity: peak is > 3x average and max >= 15, or massive disparity between high and low days
    const isHigh = maxV >= 15 && (ratio >= 3 || (minNonZero > 0 && maxV / minNonZero >= 15));

    return {
      isDisparityHigh: isHigh,
      peakDay: trends[peakIdx] || null,
      peakRatio: ratio,
      peakIndex: peakIdx,
      maxValViews: maxV,
      maxValActions: maxA
    };
  }, [trends]);
  
  // Calculate dynamic max scale with clean step & nice numbers algorithm for extreme spikes / disparities
  const chartMaxVal = useMemo(() => {
    if (!trends.length) return 4;
    let maxVal = 0;
    if (metricFocus === 'views') {
      maxVal = maxValViews;
    } else if (metricFocus === 'actions') {
      maxVal = maxValActions;
    } else {
      maxVal = Math.max(maxValViews, maxValActions);
    }

    if (maxVal <= 0) return 4;
    if (maxVal <= 2) return 3;
    if (maxVal <= 4) return 5;
    if (maxVal <= 6) return 8;
    if (maxVal <= 10) return 12; // When maxVal is 10, ceiling is 12 (occupies 83% of height, not squashed 50%)
    if (maxVal <= 15) return 18;
    if (maxVal <= 20) return 24;
    if (maxVal <= 30) return 36;
    if (maxVal <= 50) return 60;
    if (maxVal <= 80) return 100;
    if (maxVal <= 120) return 150;

    // Nice numbers step for large spikes (Wilkinson / Heckbert)
    const exponent = Math.floor(Math.log10(maxVal));
    const power = Math.pow(10, exponent);
    const fraction = maxVal / power;
    let niceFraction: number;
    if (fraction <= 1.2) niceFraction = 1.4;
    else if (fraction <= 1.8) niceFraction = 2.0;
    else if (fraction <= 2.5) niceFraction = 3.0;
    else if (fraction <= 4) niceFraction = 5.0;
    else if (fraction <= 7) niceFraction = 8.0;
    else niceFraction = 10.0;

    return Math.ceil(niceFraction * power);
  }, [trends, metricFocus, maxValViews, maxValActions]);

  // Normalized value to height ratio [0, 1] with soft-log adaptive scaling support for extreme disparities
  const getNormalizedRatio = useCallback((val: number): number => {
    if (!val || val <= 0 || chartMaxVal <= 0) return 0;
    const clamped = Math.min(chartMaxVal, Math.max(0, val));
    
    if (scaleMode === 'adaptive' && chartMaxVal > 10) {
      // Bi-symmetric pseudo-log: log10(1 + 9 * (clamped / chartMaxVal))
      return Math.log10(1 + 9 * (clamped / chartMaxVal));
    }
    
    return clamped / chartMaxVal;
  }, [chartMaxVal, scaleMode]);

  // Y-Axis reference grid ticks with clean integer levels
  const yGridTicks = useMemo(() => {
    if (chartMaxVal <= 3) return [0, 1, 2, 3];
    if (chartMaxVal <= 5) return [0, 2, 4];
    if (chartMaxVal <= 8) return [0, 4, 8];
    if (chartMaxVal === 12) return [0, 4, 8, 12];
    if (chartMaxVal === 18) return [0, 6, 12, 18];
    if (chartMaxVal === 24) return [0, 8, 16, 24];
    if (chartMaxVal === 36) return [0, 12, 24, 36];
    if (chartMaxVal === 60) return [0, 20, 40, 60];
    if (chartMaxVal === 100) return [0, 25, 50, 75, 100];
    const half = Math.round(chartMaxVal / 2);
    return [0, half, chartMaxVal];
  }, [chartMaxVal]);

  // Point coordinates for SVG Area / Line chart (740x165) with strict boundary clamping & min elevation for small values
  const { viewsPoints, actionsPoints } = useMemo(() => {
    const vPts: { x: number; y: number; val: number }[] = [];
    const aPts: { x: number; y: number; val: number }[] = [];
    const N = trends.length;
    if (N === 0) return { viewsPoints: vPts, actionsPoints: aPts };

    const padLeft = 44; // Ideal left gutter for Y-axis numbers
    const padRight = 16; // Ideal right margin matching card boundary
    const innerW = Math.max(100, chartWidth - padLeft - padRight);
    const padTop = 16;
    const innerH = 114;
    const bottomY = padTop + innerH; // 130
    const minElevation = 3; // Subtle clearance for non-zero points

    trends.forEach((t, i) => {
      const x = N === 1 ? padLeft + innerW / 2 : padLeft + (i / (N - 1)) * innerW;
      
      const vVal = t.store_views || 0;
      const vRatio = getNormalizedRatio(vVal);
      const vY = vVal <= 0 
        ? bottomY 
        : Math.max(padTop, bottomY - minElevation - (vRatio * (innerH - minElevation)));

      const aVal = t.total_actions ?? t.wa_clicks ?? 0;
      const aRatio = getNormalizedRatio(aVal);
      const aY = aVal <= 0 
        ? bottomY 
        : Math.max(padTop, bottomY - minElevation - (aRatio * (innerH - minElevation)));

      vPts.push({ x, y: vY, val: vVal });
      aPts.push({ x, y: aY, val: aVal });
    });

    return { viewsPoints: vPts, actionsPoints: aPts };
  }, [trends, getNormalizedRatio, chartWidth]);

  // Monotone Cubic Spline Path Generator (Fritsch-Carlson) - strictly avoids overshoot/undershoot on extreme data disparities
  const getBezierPath = (points: { x: number; y: number }[]): string => {
    const n = points.length;
    if (n === 0) return '';
    if (n === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    if (n === 2) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;

    // 1. Calculate secant slopes (delta)
    const deltas: number[] = [];
    const dxs: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = points[i + 1].x - points[i].x;
      const dy = points[i + 1].y - points[i].y;
      dxs.push(dx);
      deltas.push(dx === 0 ? 0 : dy / dx);
    }

    // 2. Calculate initial tangent slopes (m)
    const m: number[] = new Array(n).fill(0);
    m[0] = deltas[0];
    m[n - 1] = deltas[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (deltas[i - 1] * deltas[i] <= 0) {
        m[i] = 0; // Local extremum (peak/valley): tangent is 0 to prevent overshoot
      } else {
        m[i] = (deltas[i - 1] + deltas[i]) / 2;
      }
    }

    // 3. Fritsch-Carlson monotonicity check & correction
    for (let i = 0; i < n - 1; i++) {
      if (deltas[i] === 0) {
        m[i] = 0;
        m[i + 1] = 0;
      } else {
        const alpha = m[i] / deltas[i];
        const beta = m[i + 1] / deltas[i];
        const dist = alpha * alpha + beta * beta;
        if (dist > 9) {
          const tau = 3 / Math.sqrt(dist);
          m[i] = tau * alpha * deltas[i];
          m[i + 1] = tau * beta * deltas[i];
        }
      }
    }

    // 4. Build smooth cubic bezier SVG path string
    let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const dx = dxs[i] / 3;

      let cp1x = p1.x + dx;
      let cp1y = p1.y + m[i] * dx;
      let cp2x = p2.x - dx;
      let cp2y = p2.y - m[i + 1] * dx;

      // Strict clamping against local bounds to prevent any overshoot/undershoot below baseline
      const minY = Math.min(p1.y, p2.y);
      const maxY = Math.max(p1.y, p2.y);
      cp1y = Math.max(minY, Math.min(maxY, cp1y));
      cp2y = Math.max(minY, Math.min(maxY, cp2y));

      path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }

    return path;
  };

  // Closed Area Path Generator
  const getAreaPath = (points: { x: number; y: number }[], bottomY: number): string => {
    if (points.length === 0) return '';
    const linePath = getBezierPath(points);
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${bottomY} L ${first.x.toFixed(1)} ${bottomY} Z`;
  };

  // Product type tabs definitions
  const productTypeTabs = [
    { key: 'all', label: 'Semua Tipe', icon: Layers },
    { key: 'physical', label: 'Produk Fisik', icon: ShoppingBag },
    { key: 'service', label: 'Layanan / Jasa', icon: Briefcase },
    { key: 'digital', label: 'File Digital', icon: Download },
    { key: 'food', label: 'Kuliner & FnB', icon: UtensilsCrossed },
    { key: 'property', label: 'Properti', icon: Home },
    { key: 'automotive', label: 'Otomotif', icon: Layers },
    { key: 'fauna', label: 'Hewan', icon: Heart },
    { key: 'plant', label: 'Tanaman', icon: Sprout }
  ];

  // Standard sort options for item performance (no emojis)
  const sortOptions = [
    { id: 'views', label: 'Terbanyak Dilihat', desc: 'Urutan item berdasarkan jumlah tayangan terbanyak' },
    { id: 'actions', label: 'Aksi Terbanyak', desc: 'Urutan berdasarkan total klik pesan & aksi peminat' },
    { id: 'ctr', label: 'Rasio Konversi (CTR)', desc: 'Urutan berdasarkan persentase konversi peminat tertinggi' },
    { id: 'price_desc', label: 'Harga Tertinggi', desc: 'Urutan dari harga paling tinggi ke rendah' },
    { id: 'price_asc', label: 'Harga Terendah', desc: 'Urutan dari harga paling hemat' }
  ];

  // Dynamic count of products per type (server-side with fallback)
  const fallbackProductTypeCounts = useMemo(() => {
    const list = analyticsData?.top_products || [];
    const counts: Record<string, number> = { all: list.length };
    list.forEach(p => {
      const pType = p.product_type || 'physical';
      counts[pType] = (counts[pType] || 0) + 1;
    });
    return counts;
  }, [analyticsData?.top_products]);

  const productTypeCounts = serverTypeCounts || fallbackProductTypeCounts;

  // Number of distinct product types with > 0 items in the catalog
  const distinctTypesCount = useMemo(() => {
    if (!productTypeCounts) return 0;
    return Object.entries(productTypeCounts).filter(
      ([key, count]) => key !== 'all' && typeof count === 'number' && count > 0
    ).length;
  }, [productTypeCounts]);

  // Auto-reset filter if only 1 or 0 distinct types exist
  if (distinctTypesCount <= 1 && selectedProductType !== 'all') {
    setSelectedProductType('all');
  }

  // Helper for product type badge styling
  const getProductTypeBadge = (type?: string) => {
    switch (type) {
      case 'service':
        return { label: 'Layanan', bg: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6', border: 'rgba(139, 92, 246, 0.25)' };
      case 'digital':
        return { label: 'Digital', bg: 'rgba(6, 182, 212, 0.12)', color: '#06b6d4', border: 'rgba(6, 182, 212, 0.25)' };
      case 'food':
        return { label: 'Kuliner', bg: 'rgba(249, 115, 22, 0.12)', color: '#f97316', border: 'rgba(249, 115, 22, 0.25)' };
      case 'property':
        return { label: 'Properti', bg: 'rgba(236, 72, 153, 0.12)', color: '#ec4899', border: 'rgba(236, 72, 153, 0.25)' };
      case 'fauna':
        return { label: 'Hewan', bg: 'var(--primary-glow)', color: 'var(--primary)', border: 'var(--border-light)' };
      case 'plant':
        return { label: 'Tanaman', bg: 'var(--primary-glow)', color: 'var(--primary)', border: 'var(--border-light)' };
      case 'physical':
      default:
        return { label: 'Fisik', bg: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', border: 'rgba(59, 130, 246, 0.25)' };
    }
  };

  // Filtered and sorted products for local fallback
  const filteredProducts = useMemo(() => {
    const list = analyticsData?.top_products || [];
    let res = list.filter(p => {
      // Filter by product type
      if (selectedProductType !== 'all') {
        const pType = p.product_type || 'physical';
        if (pType !== selectedProductType) return false;
      }
      // Filter by search query
      if (!productSearch.trim()) return true;
      const q = productSearch.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.class && p.class.toLowerCase().includes(q)) ||
        (p.product_type && p.product_type.toLowerCase().includes(q))
      );
    });

    res = [...res].sort((a, b) => {
      const actA = a.total_actions_count ?? a.wa_clicks_count ?? 0;
      const actB = b.total_actions_count ?? b.wa_clicks_count ?? 0;

      if (productSort === 'views') return (b.view_count || 0) - (a.view_count || 0);
      if (productSort === 'actions') return actB - actA;
      if (productSort === 'ctr') return (b.conversion_rate_percent || 0) - (a.conversion_rate_percent || 0);
      if (productSort === 'price_desc') return (b.price || 0) - (a.price || 0);
      if (productSort === 'price_asc') return (a.price || 0) - (b.price || 0);
      return 0;
    });

    return res;
  }, [analyticsData?.top_products, selectedProductType, productSearch, productSort]);

  // Server-side + Client fallback pagination calculations
  const isUsingServerData = serverProducts !== null;
  const totalItems = isUsingServerData ? (serverTotal ?? 0) : filteredProducts.length;
  const totalPages = isUsingServerData ? Math.max(1, serverTotalPages) : Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    if (isUsingServerData) {
      return serverProducts;
    }
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [isUsingServerData, serverProducts, filteredProducts, safePage, pageSize]);

  // Helper for pagination numbers with ellipsis
  const getPaginationRange = (current: number, total: number) => {
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (current <= 3) {
      return [1, 2, 3, 4, '...', total];
    }
    if (current >= total - 2) {
      return [1, '...', total - 3, total - 2, total - 1, total];
    }
    return [1, '...', current - 1, current, current + 1, '...', total];
  };

  if (waitingForData) return <MerchantPageLoading />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }} className="merchant-analytics animate-fade-in">
      
      {/* 1. Header & Timeframe Controls Bar */}
      <div
        className="glass-panel"
        style={{
          padding: '1.25rem 1.5rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          background: 'var(--card-bg-gradient)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--primary-glow)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-light)',
                flexShrink: 0
              }}
            >
              <BarChart3 size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Analitika & Performa Katalog
              </h2>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Statistik & trafik katalog <strong style={{ color: 'var(--text-primary)' }}>{storeTitle || 'Catavor'}</strong> • Khusus Profil Aktif Ini
              </span>
            </div>
          </div>

          {/* Bot Defense Shield Badge */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.35rem 0.75rem',
              borderRadius: '20px',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'var(--status-success-text, #047857)'
            }}
            title="Sistem secara otomatis mendeteksi dan memblokir bot web scraper, crawler mesin pencari, serta spam refresh agar data kunjungan Anda 100% murni manusia."
          >
            <ShieldCheck size={14} />
            <span>Anti-Bot & Anti-Spam Aktif</span>
          </div>
        </div>

        {/* Period Selector & Refresh */}
        <div className="analytics-tools" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--bg-deep)', padding: '0.25rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)' }}>
            {(['7d', '30d', '90d'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => onPeriodChange(p)}
                style={{
                  padding: '0.4rem 0.9rem',
                  fontSize: '0.78rem',
                  fontWeight: period === p ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: period === p ? 'var(--primary)' : 'transparent',
                  color: period === p ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                {p === '7d' ? '7 Hari Terakhir' : p === '30d' ? '30 Hari Terakhir' : '90 Hari Terakhir'}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              disabled={isExportingCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.95rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                borderRadius: '0.5rem',
                border: '1px solid rgba(59, 130, 246, 0.4)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                color: 'var(--primary-strong, #1d4ed8)',
                cursor: 'pointer',
                transition: 'var(--transition-fast)'
              }}
              title="Unduh rekap performa metrik toko dalam format CSV Spreadsheet"
            >
              <Download size={14} className={isExportingCsv ? 'animate-spin' : ''} />
              <span>{isExportingCsv ? 'Menyiapkan...' : 'Ekspor CSV'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMarketIntel(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 1rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                borderRadius: '0.5rem',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: 'var(--status-success-text, #047857)',
                cursor: 'pointer'
              }}
            >
              <Globe size={15} />
              <span>Tren Pasar Nasional</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.9rem',
                fontSize: '0.78rem',
                fontWeight: 600,
                borderRadius: '0.5rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Segarkan Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Summary Grid (Symmetric 3x2 Desktop Grid) */}
      <div className="analytics-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>
        
        {/* Total Kunjungan Toko */}
        <div
          className="glass-panel"
          style={{
            padding: '1.1rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Kunjungan Katalog</span>
            <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={16} />
            </div>
          </div>
          <div 
            title={`Total Kunjungan: ${storeViews.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.75rem', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricDesktop(storeViews)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              Rata-rata {avgViewsPerDay} /hari
            </span>
            {analyticsData?.growth && (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  padding: '0.1rem 0.4rem',
                  borderRadius: '10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  backgroundColor: analyticsData.growth.store_views_growth_percent > 0 ? 'rgba(16, 185, 129, 0.12)' : analyticsData.growth.store_views_growth_percent < 0 ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-deep)',
                  color: analyticsData.growth.store_views_growth_percent > 0 ? 'var(--status-success-text, #047857)' : analyticsData.growth.store_views_growth_percent < 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-secondary)'
                }}
              >
                {analyticsData.growth.store_views_growth_percent > 0 ? (
                  <>
                    <TrendingUp size={11} />
                    <span>+{analyticsData.growth.store_views_growth_percent.toFixed(1)}%</span>
                  </>
                ) : analyticsData.growth.store_views_growth_percent < 0 ? (
                  <>
                    <TrendingDown size={11} />
                    <span>{analyticsData.growth.store_views_growth_percent.toFixed(1)}%</span>
                  </>
                ) : (
                  <span>0%</span>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Total Eksplorasi Produk */}
        <div
          className="glass-panel"
          style={{
            padding: '1.1rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Tayangan Produk</span>
            <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', backgroundColor: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Eye size={16} />
            </div>
          </div>
          <div 
            title={`Total Tayangan Produk: ${productViews.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.75rem', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricDesktop(productViews)}
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            ~{viewsPerVisitor} produk per pengunjung
          </span>
        </div>

        {/* Total Aksi & Leads (WA + Marketplace + Rekber + Video) */}
        <div
          className="glass-panel"
          title={`Total Peminat & Aksi: ${totalActions.toLocaleString('id-ID')} (WA: ${directWa}, Platform: ${marketplaceClicks}, Rekber: ${rekberClicks}, Video: ${videoViews})`}
          style={{
            padding: '1.1rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Total Peminat & Aksi</span>
            <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Zap size={16} />
            </div>
          </div>
          <div 
            title={`Total Peminat & Aksi: ${totalActions.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.75rem', 
              fontWeight: 800, 
              color: 'var(--status-success-text, #047857)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricDesktop(totalActions)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              Rata-rata {avgActionsPerDay} /hari
            </span>
            {analyticsData?.growth && (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  padding: '0.1rem 0.4rem',
                  borderRadius: '10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  backgroundColor: analyticsData.growth.total_actions_growth_percent > 0 ? 'rgba(16, 185, 129, 0.12)' : analyticsData.growth.total_actions_growth_percent < 0 ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-deep)',
                  color: analyticsData.growth.total_actions_growth_percent > 0 ? 'var(--status-success-text, #047857)' : analyticsData.growth.total_actions_growth_percent < 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-secondary)'
                }}
              >
                {analyticsData.growth.total_actions_growth_percent > 0 ? (
                  <>
                    <TrendingUp size={11} />
                    <span>+{analyticsData.growth.total_actions_growth_percent.toFixed(1)}%</span>
                  </>
                ) : analyticsData.growth.total_actions_growth_percent < 0 ? (
                  <>
                    <TrendingDown size={11} />
                    <span>{analyticsData.growth.total_actions_growth_percent.toFixed(1)}%</span>
                  </>
                ) : (
                  <span>0%</span>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Rasio Konversi Keseluruhan */}
        <div
          className="glass-panel"
          title="Rasio total aksi peminat (Chat WA, Tautan Platform, Rekber, & Video) dibanding total kunjungan katalog"
          style={{
            padding: '1.1rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Rasio Konversi</span>
            <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Target size={16} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.02em' }}>
            {conversionRate.toFixed(1)}%
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            {conversionRate >= 5 ? 'Tingkat Sangat Optimal' : conversionRate >= 2 ? 'Standar Sehat Retail' : 'Peluang Optimasi'} • Semua aksi/kunjungan
          </span>
        </div>

        {/* Pengunjung Unik (Unique Visitors) */}
        <div
          className="glass-panel"
          style={{
            padding: '1.1rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Pengunjung Unik</span>
            <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={16} />
            </div>
          </div>
          <div 
            title={`Pengunjung Unik: ${uniqueVisitors.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.75rem', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricDesktop(uniqueVisitors)}
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            Perangkat terverifikasi (HMAC Zero-PII)
          </span>
        </div>

        {/* Rasio Pentalan (Bounce Rate) */}
        <div
          className="glass-panel"
          style={{
            padding: '1.1rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Rasio Pentalan</span>
            <div style={{ width: '28px', height: '28px', borderRadius: '0.4rem', backgroundColor: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Activity size={16} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: bounceRate > 50 ? 'var(--status-warning-text, #92400e)' : 'var(--status-success-text, #047857)', letterSpacing: '-0.02em' }}>
            {bounceRate.toFixed(1)}%
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            {bounces} sesi langsung keluar ({bounceRate < 40 ? 'Retensi Sangat Baik' : 'Normal'})
          </span>
        </div>
      </div>

      {/* 3. Multi-Channel Conversion Distribution Cards */}
      <div
        className="glass-panel"
        style={{
          padding: '1.25rem 1.5rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)'
        }}
      >
        <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 1rem 0' }}>
          Distribusi Kanal Konversi Pembeli
        </h3>

        <div className="analytics-channels" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
          {/* Direct WA */}
          <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--status-success-text, #047857)', marginBottom: '0.35rem' }}>
              <MessageCircle size={16} />
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>WhatsApp Langsung</span>
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {directWa} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>chat leads</span>
            </div>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Order retail, booking jasa & janji survey</span>
          </div>

          {/* Marketplace */}
          <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--status-warning-text, #92400e)', marginBottom: '0.35rem' }}>
              <ShoppingBag size={16} />
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Marketplace Pihak ke-3</span>
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {marketplaceClicks} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>klik</span>
            </div>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Tautan platform &amp; marketplace luar</span>
          </div>

          {/* Rekber Syariah */}
          <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary-strong, #1d4ed8)', marginBottom: '0.35rem' }}>
              <ShieldCheck size={16} />
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Rekber Syariah</span>
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {rekberClicks} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>peminat</span>
            </div>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Escrow & transaksi bernilai tinggi</span>
          </div>

          {/* Video Engagement */}
          <div style={{ padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--status-info-text, #0369a1)', marginBottom: '0.35rem' }}>
              <Video size={16} />
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Video / Tour Clicks</span>
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {videoViews} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>tonton</span>
            </div>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Virtual tour properti, demo & unboxing</span>
          </div>
        </div>
      </div>

      {/* 4. Daily Trends Chart */}
      <div
        className="analytics-trend glass-panel"
        style={{
          padding: '1rem 1.25rem 0.75rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)'
        }}
      >
        {/* Header Row: Title, Subtitle, Metric Focus, Scale Mode & Chart Type Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Activity size={17} style={{ color: 'var(--primary)' }} />
              Tren Kunjungan & Aksi Harian
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              ({period === '7d' ? '7 hari terakhir' : period === '30d' ? '30 hari terakhir' : '90 hari terakhir'})
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            {/* Metric Focus Filter Tabs */}
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-deep)', padding: '2px', borderRadius: '0.5rem', border: '1px solid var(--border-light)' }}>
              <button
                type="button"
                onClick={() => setMetricFocus('all')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.24rem 0.6rem',
                  fontSize: '0.73rem',
                  fontWeight: metricFocus === 'all' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: metricFocus === 'all' ? 'var(--bg-card)' : 'transparent',
                  color: metricFocus === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  boxShadow: metricFocus === 'all' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <span>Semua</span>
              </button>
              <button
                type="button"
                onClick={() => setMetricFocus('views')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.24rem 0.6rem',
                  fontSize: '0.73rem',
                  fontWeight: metricFocus === 'views' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: metricFocus === 'views' ? 'var(--bg-card)' : 'transparent',
                  color: metricFocus === 'views' ? '#2563eb' : 'var(--text-secondary)',
                  boxShadow: metricFocus === 'views' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#3b82f6' }} />
                <span>Kunjungan</span>
              </button>
              <button
                type="button"
                onClick={() => setMetricFocus('actions')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.24rem 0.6rem',
                  fontSize: '0.73rem',
                  fontWeight: metricFocus === 'actions' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: metricFocus === 'actions' ? 'var(--bg-card)' : 'transparent',
                  color: metricFocus === 'actions' ? '#059669' : 'var(--text-secondary)',
                  boxShadow: metricFocus === 'actions' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                <span>Aksi / Leads</span>
              </button>
            </div>

            {/* Smart Adaptive Scale Mode Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-deep)', padding: '2px', borderRadius: '0.5rem', border: '1px solid var(--border-light)' }}>
              <button
                type="button"
                onClick={() => setScaleMode('linear')}
                title="Skala Linier: Proporsional riil matematis"
                style={{
                  padding: '0.24rem 0.55rem',
                  fontSize: '0.72rem',
                  fontWeight: scaleMode === 'linear' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: scaleMode === 'linear' ? 'var(--bg-card)' : 'transparent',
                  color: scaleMode === 'linear' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  boxShadow: scaleMode === 'linear' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                Linier
              </button>
              <button
                type="button"
                onClick={() => setScaleMode('adaptive')}
                title="Skala Adaptif: Mengoptimalkan fluktuasi hari normal saat terjadi lonjakan masif"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.24rem 0.55rem',
                  fontSize: '0.72rem',
                  fontWeight: scaleMode === 'adaptive' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: scaleMode === 'adaptive' ? 'var(--bg-card)' : 'transparent',
                  color: scaleMode === 'adaptive' ? '#2563eb' : 'var(--text-secondary)',
                  boxShadow: scaleMode === 'adaptive' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <Sparkles size={11} style={{ color: scaleMode === 'adaptive' ? '#2563eb' : 'inherit' }} />
                <span>Adaptif</span>
              </button>
            </div>

            {/* Chart View Toggle: Line/Area vs Bar */}
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-deep)', padding: '2px', borderRadius: '0.5rem', border: '1px solid var(--border-light)' }}>
              <button
                type="button"
                onClick={() => setChartType('area')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.24rem 0.6rem',
                  fontSize: '0.73rem',
                  fontWeight: chartType === 'area' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: chartType === 'area' ? 'var(--bg-card)' : 'transparent',
                  color: chartType === 'area' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  boxShadow: chartType === 'area' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <TrendingUp size={13} style={{ color: chartType === 'area' ? '#2563eb' : 'inherit' }} />
                <span>Garis</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.24rem 0.6rem',
                  fontSize: '0.73rem',
                  fontWeight: chartType === 'bar' ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: chartType === 'bar' ? 'var(--bg-card)' : 'transparent',
                  color: chartType === 'bar' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  boxShadow: chartType === 'bar' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <BarChart3 size={13} style={{ color: chartType === 'bar' ? '#2563eb' : 'inherit' }} />
                <span>Batang</span>
              </button>
            </div>
          </div>
        </div>

        {/* High Disparity Insight Notification Pill (Non-intrusive) */}
        {isDisparityHigh && peakDay && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.35rem 0.75rem',
              marginBottom: '0.65rem',
              borderRadius: '0.5rem',
              backgroundColor: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.2)',
              fontSize: '0.72rem',
              color: 'var(--text-primary)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span>
                <strong>Lonjakan Trafik:</strong> Terjadi puncak <strong>{peakDay.store_views.toLocaleString('id-ID')} kunjungan</strong> ({peakRatio.toFixed(1)}x rata-rata) pada {formatShortDate(peakDay.date)}.
              </span>
            </div>
            {scaleMode === 'linear' && (
              <button
                type="button"
                onClick={() => setScaleMode('adaptive')}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  color: 'var(--primary-strong, var(--primary))',
                  fontWeight: 700,
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  padding: 0,
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem'
                }}
              >
                <span>Aktifkan Skala Adaptif</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        )}

        {/* Desktop Chart Container with generous vertical height and clean padding */}
        <div ref={chartContainerRef} style={{ position: 'relative', width: '100%', height: '200px', minHeight: '200px' }}>
          {chartType === 'area' ? (
            /* SVG Area & Smooth Curve Line Chart */
            <svg
              className="analytics-plot"
              viewBox={`0 0 ${chartWidth} 165`}
              style={{ width: '100%', height: '100%', overflow: 'visible' }}
            >
              <defs>
                <linearGradient id="viewsGradientDesktop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="actionsGradientDesktop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
                <filter id="glowLine" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#3b82f6" floodOpacity="0.25" />
                </filter>
              </defs>

              {/* Grid Lines & Y-Axis Labels */}
              {yGridTicks.map(tick => {
                const ratio = getNormalizedRatio(tick);
                const yPos = 16 + 114 - (ratio * 114);
                const isBase = tick === 0;
                return (
                  <g key={tick}>
                    <line
                      x1={44}
                      y1={yPos}
                      x2={Math.max(100, chartWidth - 16)}
                      y2={yPos}
                      stroke="var(--border-light)"
                      strokeDasharray={isBase ? 'none' : '4 4'}
                      strokeWidth={isBase ? 1.2 : 0.8}
                      strokeOpacity={isBase ? 0.9 : 0.45}
                    />
                    <text
                      x={36}
                      y={yPos + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fontWeight="600"
                      fill="var(--text-secondary)"
                      fontFamily="inherit"
                    >
                      {formatCompactNumber(tick)}
                    </text>
                  </g>
                );
              })}

              {/* Area Fills */}
              {trends.length > 0 && (
                <>
                  {metricFocus !== 'actions' && (
                    <path
                      d={getAreaPath(viewsPoints, 130)}
                      fill="url(#viewsGradientDesktop)"
                    />
                  )}
                  {metricFocus !== 'views' && (
                    <path
                      d={getAreaPath(actionsPoints, 130)}
                      fill="url(#actionsGradientDesktop)"
                    />
                  )}
                  
                  {/* Curves */}
                  {metricFocus !== 'actions' && (
                    <path
                      d={getBezierPath(viewsPoints)}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      filter="url(#glowLine)"
                    />
                  )}
                  {metricFocus !== 'views' && (
                    <path
                      d={getBezierPath(actionsPoints)}
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </>
              )}

              {/* Data Points & Interactive Triggers */}
              {trends.map((t, idx) => {
                const ptV = viewsPoints[idx];
                const ptA = actionsPoints[idx];
                const isHovered = hoveredPointIndex === idx;
                const isLatest = idx === trends.length - 1;
                const isPeak = idx === peakIndex && isDisparityHigh;
                if (!ptV || !ptA) return null;

                const showDateLabel = compactChart
                    ? showCompactDate(idx, trends.length, chartWidth)
                    : period === '7d' || (period === '30d' && idx % 4 === 0) || (period === '90d' && idx % 10 === 0) || isLatest;
                const slotW = Math.max(10, (chartWidth - 44 - 16) / Math.max(1, trends.length));

                return (
                  <g key={t.date}>
                    {/* Hover vertical reference hairline */}
                    {isHovered && (
                      <line
                        x1={ptV.x}
                        y1={16}
                        x2={ptV.x}
                        y2={130}
                        stroke="var(--primary)"
                        strokeDasharray="3 3"
                        strokeWidth="1.2"
                        strokeOpacity={0.75}
                      />
                    )}

                    {/* Peak Outlier Beacon Halo */}
                    {isPeak && metricFocus !== 'actions' && (
                      <circle
                        cx={ptV.x}
                        cy={ptV.y}
                        r={isHovered ? 10 : 8}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="1.6"
                        strokeDasharray="3 2"
                      />
                    )}

                    {/* Point circles with subtle sizing for zeros */}
                    {metricFocus !== 'actions' && (
                      <circle
                        cx={ptV.x}
                        cy={ptV.y}
                        r={isHovered ? 6 : isPeak ? 5.5 : t.store_views > 0 ? 4 : 2.5}
                        fill={isPeak ? '#f59e0b' : '#3b82f6'}
                        stroke="#ffffff"
                        strokeWidth={t.store_views > 0 || isHovered ? 2 : 1}
                        opacity={t.store_views > 0 || isHovered ? 1 : 0.4}
                      />
                    )}
                    {metricFocus !== 'views' && (
                      <circle
                        cx={ptA.x}
                        cy={ptA.y}
                        r={isHovered ? 6 : (t.total_actions ?? t.wa_clicks ?? 0) > 0 ? 4 : 2.5}
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth={(t.total_actions ?? t.wa_clicks ?? 0) > 0 || isHovered ? 2 : 1}
                        opacity={(t.total_actions ?? t.wa_clicks ?? 0) > 0 || isHovered ? 1 : 0.4}
                      />
                    )}

                    {/* X-Axis Date Label with edge alignment */}
                    {showDateLabel && (
                      <text
                        x={ptV.x}
                        y={150}
                        textAnchor={idx === 0 ? 'start' : isLatest ? 'end' : 'middle'}
                        fontSize="9.5"
                        fill={isHovered ? 'var(--primary)' : isLatest ? 'var(--text-primary)' : 'var(--text-secondary)'}
                        fontWeight={isLatest || isHovered ? '700' : '500'}
                        fontFamily="inherit"
                      >
                        {formatShortDate(t.date)}
                      </text>
                    )}

                    {/* Transparent touch/click trigger area */}
                    <rect
                      x={ptV.x - slotW / 2}
                      y={0}
                      width={slotW}
                      height={165}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredPointIndex(idx)}
                      onMouseLeave={() => setHoveredPointIndex(null)}
                    />
                  </g>
                );
              })}
            </svg>
          ) : (
            /* Bar Chart Visualization with full-height slot hover & solid baseline */
            <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
              {/* Background Grid Lines */}
              <div style={{ position: 'absolute', top: '16px', left: '44px', right: '16px', bottom: '34px', pointerEvents: 'none' }}>
                {yGridTicks.map(tick => {
                  const bottomPct = getNormalizedRatio(tick) * 100;
                  return (
                    <div
                      key={tick}
                      style={{
                        position: 'absolute',
                        bottom: `${bottomPct}%`,
                        left: 0,
                        right: 0,
                        borderBottom: tick === 0 ? '1px solid var(--border-light)' : '1px dashed var(--border-light)',
                        opacity: tick === 0 ? 0.9 : 0.5,
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <span style={{ position: 'absolute', right: '100%', marginRight: '8px', fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-secondary)', transform: 'translateY(50%)' }}>
                        {formatCompactNumber(tick)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Bars Row */}
              <div className="analytics-bars" data-period={period} style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: 'calc(100% - 34px)', paddingLeft: '44px', paddingRight: '16px', paddingTop: '16px' }}>
                {trends.map((t, idx) => {
                  const vRatio = getNormalizedRatio(t.store_views || 0);
                  const maxBarH = 135;
                  const vHeight = t.store_views > 0
                    ? Math.max(5, Math.min(maxBarH, Math.round(vRatio * maxBarH)))
                    : 3;
                  const actCount = t.total_actions ?? t.wa_clicks ?? 0;
                  const aRatio = getNormalizedRatio(actCount);
                  const aHeight = actCount > 0
                    ? Math.max(5, Math.min(maxBarH, Math.round(aRatio * maxBarH)))
                    : 3;
                  const isHovered = hoveredPointIndex === idx;

                  // Bar widths based on period
                  const isSingleMetric = metricFocus !== 'all' || actCount === 0 || t.store_views === 0;
                  const barWidth = period === '7d' 
                    ? (isSingleMetric ? '28px' : '18px') 
                    : period === '30d' 
                      ? (isSingleMetric ? '11px' : '7px') 
                      : '4px';

                  return (
                    <div
                      key={t.date}
                      onMouseEnter={() => setHoveredPointIndex(idx)}
                      onMouseLeave={() => setHoveredPointIndex(null)}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        cursor: 'pointer',
                        position: 'relative',
                        borderRadius: '0.5rem',
                        backgroundColor: isHovered ? 'rgba(59, 130, 246, 0.05)' : 'transparent',
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', width: '100%', justifyContent: 'center', paddingBottom: '1px' }}>
                        {/* Views Bar */}
                        {metricFocus !== 'actions' && (
                          <div
                            style={{
                              width: barWidth,
                              height: `${vHeight}px`,
                              background: t.store_views > 0
                                ? (isHovered 
                                    ? 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)' 
                                    : 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)')
                                : 'var(--border-light)',
                              borderRadius: t.store_views > 0 ? '5px 5px 0 0' : '2px',
                              opacity: t.store_views > 0 ? 1 : 0.5,
                              boxShadow: isHovered && t.store_views > 0 ? '0 0 12px rgba(59, 130, 246, 0.45)' : 'none',
                              transition: 'all 0.2s ease'
                            }}
                          />
                        )}
                        {/* Actions Bar */}
                        {metricFocus !== 'views' && (
                          <div
                            style={{
                              width: barWidth,
                              height: `${aHeight}px`,
                              background: actCount > 0
                                ? (isHovered 
                                    ? 'linear-gradient(180deg, #34d399 0%, #059669 100%)' 
                                    : 'linear-gradient(180deg, #10b981 0%, #047857 100%)')
                                : 'var(--border-light)',
                              borderRadius: actCount > 0 ? '5px 5px 0 0' : '2px',
                              opacity: actCount > 0 ? 1 : 0.5,
                              boxShadow: isHovered && actCount > 0 ? '0 0 12px rgba(16, 185, 129, 0.45)' : 'none',
                              transition: 'all 0.2s ease'
                            }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Date Labels Row with ample gutter */}
              <div className="analytics-dates" style={{ display: 'flex', paddingLeft: '44px', paddingRight: '16px', height: '34px', alignItems: 'center' }}>
                {trends.map((t, idx) => {
                  const isLatest = idx === trends.length - 1;
                  const showDateLabel = compactChart
                    ? showCompactDate(idx, trends.length, chartWidth)
                    : period === '7d' || (period === '30d' && idx % 4 === 0) || (period === '90d' && idx % 10 === 0) || isLatest;
                  const isHovered = hoveredPointIndex === idx;

                  return (
                    <div key={t.date} style={{ flex: 1, textAlign: 'center' }}>
                      {showDateLabel && (
                        <span style={{ fontSize: '0.72rem', color: isHovered ? 'var(--primary)' : isLatest ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: isLatest || isHovered ? 700 : 500, whiteSpace: 'nowrap' }}>
                          {formatShortDate(t.date)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Floating Glass Tooltip when Hovered */}
          {hoveredPointIndex !== null && trends[hoveredPointIndex] && (
            <div
              style={{
                position: 'absolute',
                top: '8px',
                left: viewsPoints[hoveredPointIndex]
                  ? `${Math.min(chartWidth - 110, Math.max(110, viewsPoints[hoveredPointIndex].x))}px`
                  : `${Math.min(78, Math.max(16, ((hoveredPointIndex + 0.5) / Math.max(1, trends.length)) * 100))}%`,
                transform: 'translateX(-50%)',
                backgroundColor: 'rgba(15, 23, 42, 0.96)',
                color: '#ffffff',
                padding: '0.6rem 0.9rem',
                borderRadius: '0.65rem',
                fontSize: '0.75rem',
                zIndex: 30,
                boxShadow: '0 8px 22px -4px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.15)',
                pointerEvents: 'none',
                backdropFilter: 'blur(10px)',
                minWidth: '185px'
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: '0.35rem', color: '#f8fafc', borderBottom: '1px solid rgba(255,255,255,0.15)', paddingBottom: '0.25rem', fontSize: '0.78rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>{formatDetailedDate(trends[hoveredPointIndex].date)}</span>
                {hoveredPointIndex === peakIndex && isDisparityHigh && (
                  <span style={{ fontSize: '0.65rem', color: '#f59e0b', fontWeight: 800, backgroundColor: 'rgba(245, 158, 11, 0.15)', padding: '0.12rem 0.4rem', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                    <Star size={11} style={{ fill: 'currentColor' }} />
                    <span>Puncak</span>
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', margin: '0.25rem 0' }}>
                <span style={{ color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#3b82f6' }} />
                  Kunjungan:
                </span>
                <strong style={{ color: '#60a5fa', fontSize: '0.82rem' }}>
                  {trends[hoveredPointIndex].store_views.toLocaleString('id-ID')}
                </strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', margin: '0.25rem 0' }}>
                <span style={{ color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                  Total Aksi:
                </span>
                <strong style={{ color: '#34d399', fontSize: '0.82rem' }}>
                  {(trends[hoveredPointIndex].total_actions ?? trends[hoveredPointIndex].wa_clicks ?? 0).toLocaleString('id-ID')}
                </strong>
              </div>
              {/* Day Conversion Rate */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', marginTop: '0.3rem', paddingTop: '0.25rem', borderTop: '1px dashed rgba(255,255,255,0.1)', fontSize: '0.7rem', color: '#94a3b8' }}>
                <span>Konversi Hari Ini:</span>
                <span style={{ color: '#e2e8f0', fontWeight: 700 }}>
                  {trends[hoveredPointIndex].store_views > 0
                    ? `${(((trends[hoveredPointIndex].total_actions ?? trends[hoveredPointIndex].wa_clicks ?? 0) / trends[hoveredPointIndex].store_views) * 100).toFixed(1)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          )}

          {/* Zero Data Indicator Watermark (when total store views in selected period is 0) */}
          {storeViews === 0 && (
            <div
              style={{
                position: 'absolute',
                top: '42%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                padding: '0.55rem 1.15rem',
                borderRadius: '25px',
                pointerEvents: 'none',
                boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
                zIndex: 10
              }}
            >
              <TrendingUp size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Menunggu Data Kunjungan • Bagikan link katalog Anda untuk mencatat grafik real-time
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 4b. Traffic Source Attribution & Conversion Funnel Cards */}
      <div className="analytics-sources" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1rem' }}>
        {/* Traffic Sources Breakdown Card */}
        <div
          className="glass-panel"
          style={{
            padding: '1.25rem 1.5rem',
            borderRadius: '0.85rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Globe size={16} style={{ color: 'var(--primary)' }} />
                <span>Sumber Trafik & Kampanye</span>
              </h3>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                Kanal kedatangan calon pembeli ke katalog toko Anda
              </span>
            </div>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.15rem 0.55rem', borderRadius: '12px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
              {analyticsData?.traffic_sources?.length || 0} Kanal
            </span>
          </div>

          <div
            className="catavor-custom-scrollbar"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              maxHeight: '275px',
              overflowY: 'auto',
              paddingRight: '0.35rem',
              flex: 1
            }}
          >
            {analyticsData?.traffic_sources && analyticsData.traffic_sources.length > 0 ? (
              analyticsData.traffic_sources.slice().sort((a, b) => (b.views || 0) - (a.views || 0)).map(ts => {
                const getSourceColor = (s: string) => {
                  if (s === 'instagram') return '#e1306c';
                  if (s === 'tiktok') return '#06b6d4';
                  if (s === 'whatsapp') return '#25d366';
                  if (s === 'facebook') return '#1877f2';
                  if (s === 'google') return '#ea4335';
                  if (s === 'marketplace') return '#f97316';
                  return '#64748b';
                };
                const col = getSourceColor(ts.source);

                return (
                  <div key={ts.source} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: col }} />
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{ts.name}</strong>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 800 }}>{ts.views.toLocaleString('id-ID')} tayangan</span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>({ts.percentage.toFixed(1)}%)</span>
                        <span style={{ fontSize: '0.7rem', color: ts.conversion_rate_percent > 0 ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)', fontWeight: 700, backgroundColor: 'var(--bg-deep)', padding: '0.1rem 0.35rem', borderRadius: '4px', border: '1px solid var(--border-light)' }}>
                          {ts.conversion_rate_percent.toFixed(1)}% CR
                        </span>
                      </div>
                    </div>
                    {/* Progress Bar */}
                    <div style={{ width: '100%', height: '6px', borderRadius: '3px', backgroundColor: 'var(--bg-deep)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(3, Math.min(100, ts.percentage))}%`, height: '100%', backgroundColor: col, borderRadius: '3px', transition: 'width 0.4s ease' }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ margin: 'auto 0', padding: '1.5rem 1rem', textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-deep)', borderRadius: '0.65rem', border: '1px dashed var(--border-light)' }}>
                Belum ada data sumber trafik &amp; rujukan pada periode ini.
              </div>
            )}
          </div>
        </div>

        {/* Conversion Funnel Card */}
        <div
          className="glass-panel"
          style={{
            padding: '1.25rem 1.5rem',
            borderRadius: '0.85rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem'
          }}
        >
          <div>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Target size={16} style={{ color: '#10b981' }} />
              <span>Corong Konversi (Funnel)</span>
            </h3>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
              Alur pengunjung melihat katalog hingga klik tindakan
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {/* Step 1: Kunjungan Toko */}
            <div style={{ padding: '0.6rem 0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'rgba(59, 130, 246, 0.15)', color: 'var(--primary-strong, #1d4ed8)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>1</span>
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>Kunjungan Katalog</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Total Kunjungan Toko</span>
                </div>
              </div>
              <strong title={`Total: ${storeViews.toLocaleString('id-ID')}`} style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricDesktop(storeViews)}</strong>
            </div>

            {/* Dropdown rate 1 -> 2 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', paddingLeft: '1.25rem', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              <span style={{ width: '1.5px', height: '14px', backgroundColor: 'var(--border-light)' }} />
              <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
                {analyticsData?.funnel?.view_to_product_rate ? `${analyticsData.funnel.view_to_product_rate.toFixed(1)}%` : storeViews > 0 ? `${((productViews / storeViews) * 100).toFixed(1)}%` : '0%'}
              </span>
              <span>pengunjung lanjut mengeksplorasi produk</span>
            </div>

            {/* Step 2: Eksplorasi Produk */}
            <div style={{ padding: '0.6rem 0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: 'rgba(139, 92, 246, 0.15)', color: 'var(--primary-strong, #6d28d9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>2</span>
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>Detail Produk Dilihat</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Minat Terhadap Item Tertentu</span>
                </div>
              </div>
              <strong title={`Total: ${productViews.toLocaleString('id-ID')}`} style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--primary-strong, #6d28d9)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricDesktop(productViews)}</strong>
            </div>

            {/* Dropdown rate 2 -> 3 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', paddingLeft: '1.25rem', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              <span style={{ width: '1.5px', height: '14px', backgroundColor: 'var(--border-light)' }} />
              <span style={{ color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                {analyticsData?.funnel?.product_to_action_rate ? `${analyticsData.funnel.product_to_action_rate.toFixed(1)}%` : productViews > 0 ? `${((totalActions / productViews) * 100).toFixed(1)}%` : '0%'}
              </span>
              <span>lanjut klik aksi (WA, platform, rekber, video)</span>
            </div>

            {/* Step 3: Total Aksi Direct & Kontak */}
            <div
              title={`Gabungan klik Chat WA (${directWa}), Tautan Platform (${marketplaceClicks}), Rekber (${rekberClicks}), dan Video (${videoViews})`}
              style={{ padding: '0.6rem 0.85rem', borderRadius: '0.65rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#047857', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>3</span>
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>Total Klik Direct &amp; Kontak</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--status-success-text, #047857)', fontWeight: 600 }}>Gabungan WA, Tautan Platform, Rekber &amp; Video</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <strong title={`Total: ${totalActions.toLocaleString('id-ID')}`} style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--status-success-text, #047857)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricDesktop(totalActions)}</strong>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block' }}>CR: {conversionRate.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Audience Geography & Devices Intelligence Section */}
      <div
        className="glass-panel"
        style={{
          padding: '1.25rem 1.5rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Users size={16} style={{ color: '#3b82f6' }} />
              <span>Karakteristik & Asal Audiens</span>
            </h3>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
              Distribusi perangkat, sistem operasi, peramban & kota asal (Standar Privasi Zero-PII)
            </span>
          </div>
        </div>

        {/* Sub-grid of Audience Dimensions (Equal Height Clamped, Authentic Empty States) */}
        {(() => {
          const locationsResult = aggregateTopNDimensions(analyticsData?.locations || [], 5, 'Kota Lainnya');
          const browsersResult = aggregateTopNDimensions(analyticsData?.browsers || [], 5, 'Peramban Lainnya');
          const devicesResult = aggregateTopNDimensions(analyticsData?.devices || [], 4, 'Perangkat Lainnya');
          const hourlyHeatmap = analyticsData?.hourly_heatmap || [];
          const hasHourlyData = hourlyHeatmap.length > 0 && hourlyHeatmap.some(p => (p.views || 0) > 0);

          const allOs = analyticsData?.operating_systems || [];
          const visibleOs = isOsExpanded ? allOs : allOs.slice(0, 4);
          const remainingOsCount = Math.max(0, allOs.length - 4);

          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {/* Card 1: Devices & OS Breakdown */}
              <div style={{ padding: '1rem 1.15rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: '340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Smartphone size={15} style={{ color: '#3b82f6' }} />
                    <span>Perangkat &amp; Sistem Operasi</span>
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                    {devicesResult.totalItemsCount} perangkat
                  </span>
                </div>

                {/* Devices list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', flex: 1 }}>
                  {devicesResult.displayItems.length > 0 ? devicesResult.displayItems.map(dev => (
                    <div key={dev.dimension_value} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{dev.name || dev.dimension_value}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{dev.views.toLocaleString('id-ID')} ({dev.percentage.toFixed(0)}%)</span>
                          {(dev.conversion_rate_percent || 0) > 0 && (
                            <span style={{ fontSize: '0.68rem', color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                              {(dev.conversion_rate_percent || 0).toFixed(0)}% CR
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ width: '100%', height: '5px', borderRadius: '3px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.max(4, Math.min(100, dev.percentage))}%`, height: '100%', backgroundColor: '#3b82f6', borderRadius: '3px' }} />
                      </div>
                    </div>
                  )) : (
                    <div style={{ margin: 'auto 0', textAlign: 'center', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      Belum ada data perangkat pada periode ini.
                    </div>
                  )}
                </div>

                {/* Controlled OS chips */}
                {allOs.length > 0 && (
                  <div style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        Sistem Operasi ({allOs.length})
                      </span>
                      {allOs.length > 4 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDimension({
                              type: 'operating_systems',
                              title: 'Sistem Operasi Pengunjung',
                              items: allOs
                            });
                            setDimensionModalOpen(true);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#3b82f6',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem'
                          }}
                        >
                          <span>Lihat Semua</span>
                          <ArrowUpRight size={12} />
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {visibleOs.map(os => (
                        <span key={os.dimension_value} style={{ fontSize: '0.68rem', padding: '0.15rem 0.5rem', borderRadius: '6px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}>
                          <strong style={{ color: 'var(--text-primary)' }}>{os.name}</strong>: {os.percentage.toFixed(0)}%
                        </span>
                      ))}
                      {!isOsExpanded && remainingOsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setIsOsExpanded(true)}
                          style={{
                            fontSize: '0.68rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '6px',
                            backgroundColor: 'rgba(59, 130, 246, 0.1)',
                            border: '1px solid rgba(59, 130, 246, 0.25)',
                            color: '#3b82f6',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          +{remainingOsCount} Lainnya
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Card 2: Browsers & In-App Social (Top 5 + Roll-up Lainnya) */}
              <div style={{ padding: '1rem 1.15rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: '340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Globe size={15} style={{ color: '#10b981' }} />
                    <span>Peramban &amp; In-App Social</span>
                  </span>
                  {browsersResult.totalItemsCount > 5 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDimension({
                          type: 'browsers',
                          title: 'Peramban & Webview In-App Sosial',
                          items: analyticsData?.browsers || []
                        });
                        setDimensionModalOpen(true);
                      }}
                      style={{
                        padding: '0.15rem 0.5rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--status-success-text, #047857)',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      <span>Lihat Semua ({browsersResult.totalItemsCount})</span>
                      <ArrowUpRight size={12} />
                    </button>
                  ) : (
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                      {browsersResult.totalItemsCount} peramban
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', flex: 1 }}>
                  {browsersResult.displayItems.length > 0 ? browsersResult.displayItems.map(br => {
                    const isInApp = br.dimension_value.includes('in-app') || br.name.toLowerCase().includes('in-app');
                    const isOthers = br.dimension_value === '__others__';
                    return (
                      <div
                        key={br.dimension_value}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.2rem',
                          cursor: isOthers ? 'pointer' : 'default'
                        }}
                        onClick={() => {
                          if (isOthers) {
                            setSelectedDimension({
                              type: 'browsers',
                              title: 'Peramban & Webview In-App Sosial',
                              items: analyticsData?.browsers || []
                            });
                            setDimensionModalOpen(true);
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                          <span style={{ color: isOthers ? 'var(--status-success-text, #047857)' : 'var(--text-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span>{br.name || br.dimension_value}</span>
                            {isInApp && (
                              <span style={{ fontSize: '0.6rem', padding: '0.05rem 0.35rem', borderRadius: '4px', backgroundColor: 'rgba(236, 72, 153, 0.15)', color: 'var(--status-danger-text, #be185d)', fontWeight: 700 }}>
                                In-App
                              </span>
                            )}
                            {isOthers && <ArrowUpRight size={12} style={{ color: 'var(--status-success-text, #047857)' }} />}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>{br.views.toLocaleString('id-ID')} ({br.percentage.toFixed(0)}%)</span>
                            {(br.conversion_rate_percent || 0) > 0 && (
                              <span style={{ fontSize: '0.68rem', color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                                {(br.conversion_rate_percent || 0).toFixed(0)}% CR
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ width: '100%', height: '5px', borderRadius: '3px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.max(4, Math.min(100, br.percentage))}%`, height: '100%', backgroundColor: isInApp ? '#ec4899' : '#10b981', borderRadius: '3px' }} />
                        </div>
                      </div>
                    );
                  }) : (
                    <div style={{ margin: 'auto 0', textAlign: 'center', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      Belum ada data peramban pada periode ini.
                    </div>
                  )}
                </div>
              </div>

              {/* Card 3: Top Visitor Locations / Cities (Top 5 + Roll-up Lainnya) */}
              <div style={{ padding: '1rem 1.15rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: '340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Compass size={15} style={{ color: '#f59e0b' }} />
                    <span>Asal Kota Pengunjung</span>
                  </span>
                  {locationsResult.totalItemsCount > 5 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDimension({
                          type: 'locations',
                          title: 'Asal Kota Pengunjung (Coarse Geo)',
                          items: analyticsData?.locations || []
                        });
                        setDimensionModalOpen(true);
                      }}
                      style={{
                        padding: '0.15rem 0.5rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--status-warning-text, #92400e)',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      <span>Lihat Semua ({locationsResult.totalItemsCount})</span>
                      <ArrowUpRight size={12} />
                    </button>
                  ) : (
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                      Zero-PII Coarse Geo
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', flex: 1 }}>
                  {locationsResult.displayItems.length > 0 ? locationsResult.displayItems.map(loc => {
                    const isOthers = loc.dimension_value === '__others__';
                    return (
                      <div
                        key={loc.dimension_value}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.2rem',
                          cursor: isOthers ? 'pointer' : 'default'
                        }}
                        onClick={() => {
                          if (isOthers) {
                            setSelectedDimension({
                              type: 'locations',
                              title: 'Asal Kota Pengunjung (Coarse Geo)',
                              items: analyticsData?.locations || []
                            });
                            setDimensionModalOpen(true);
                          }
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                          <span style={{ color: isOthers ? 'var(--status-warning-text, #92400e)' : 'var(--text-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span>{loc.name || loc.dimension_value}</span>
                            {isOthers && <ArrowUpRight size={12} style={{ color: 'var(--status-warning-text, #92400e)' }} />}
                          </span>
                          <span style={{ color: 'var(--text-secondary)' }}>{loc.views.toLocaleString('id-ID')} ({loc.percentage.toFixed(0)}%)</span>
                        </div>
                        <div style={{ width: '100%', height: '5px', borderRadius: '3px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.max(4, Math.min(100, loc.percentage))}%`, height: '100%', backgroundColor: '#f59e0b', borderRadius: '3px' }} />
                        </div>
                      </div>
                    );
                  }) : (
                    <div style={{ margin: 'auto 0', textAlign: 'center', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      Belum ada data kota pengunjung pada periode ini.
                    </div>
                  )}
                </div>
              </div>

              {/* Card 4: 24-Hour Peak Heatmap Card */}
              <div style={{ padding: '1rem 1.15rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: '340px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Clock size={15} style={{ color: '#8b5cf6' }} />
                    <span>Puncak Kunjungan 24-Jam</span>
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                    Zona Toko ({analyticsData?.timezone_label || resolveTimezoneShortLabel(analyticsData?.timezone || 'Asia/Jakarta')})
                  </span>
                </div>

                {/* 24 bars mini spark-heatmap */}
                {hasHourlyData ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '180px', paddingTop: '1rem', flex: 1 }}>
                      {hourlyHeatmap.map(hPoint => {
                        const maxHViews = Math.max(1, ...hourlyHeatmap.map(p => p.views));
                        const heightPercent = Math.max(8, Math.min(100, (hPoint.views / maxHViews) * 100));
                        const isPeakHour = hPoint.views === maxHViews && hPoint.views > 0;
                        const tzLbl = analyticsData?.timezone_label || resolveTimezoneShortLabel(analyticsData?.timezone || 'Asia/Jakarta');
                        return (
                          <div
                            key={hPoint.hour}
                            title={`Jam ${hPoint.hour}:00 ${tzLbl} - ${hPoint.views} tayangan`}
                            style={{
                              flex: 1,
                              height: `${heightPercent}%`,
                              backgroundColor: isPeakHour ? '#8b5cf6' : hPoint.views > 0 ? 'rgba(139, 92, 246, 0.5)' : 'var(--border-light)',
                              borderRadius: '3px 3px 0 0',
                              transition: 'height 0.2s ease',
                              cursor: 'pointer'
                            }}
                          />
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-secondary)', paddingTop: '0.25rem', borderTop: '1px solid var(--border-light)' }}>
                      <span>00:00</span>
                      <span>06:00</span>
                      <span>12:00</span>
                      <span>18:00</span>
                      <span>23:00</span>
                    </div>
                  </>
                ) : (
                  <div style={{ margin: 'auto 0', textAlign: 'center', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Belum ada distribusi jam sibuk pengunjung pada periode ini.
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Real-time Live Visitors Feed with Event Type Filter */}
        {analyticsData?.recent_visitors && analyticsData.recent_visitors.length > 0 && (
          <div style={{ marginTop: '0.5rem', padding: '1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Radio size={15} style={{ color: '#10b981' }} />
                  <span>Aktivitas Pengunjung Terkini (Real-Time Live Feed)</span>
                </span>
                <span style={{ fontSize: '0.68rem', padding: '0.15rem 0.5rem', borderRadius: '10px', backgroundColor: 'rgba(16, 185, 129, 0.15)', color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                  Ring Buffer Aktif
                </span>
              </div>

              {/* In-Stream Quick Filter Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {[
                  { key: 'all', label: `Semua (${analyticsData.recent_visitors.length})` },
                  { key: 'store_view', label: 'Katalog' },
                  { key: 'product_view', label: 'Item Produk' },
                  { key: 'action_wa', label: 'WhatsApp' },
                  { key: 'rekber_click', label: 'Rekber' }
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setLiveEventFilter(f.key as any)}
                    style={{
                      padding: '0.2rem 0.55rem',
                      borderRadius: '0.4rem',
                      border: `1px solid ${liveEventFilter === f.key ? '#10b981' : 'var(--border-light)'}`,
                      backgroundColor: liveEventFilter === f.key ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                      color: liveEventFilter === f.key ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
                      fontSize: '0.7rem',
                      fontWeight: liveEventFilter === f.key ? 700 : 500,
                      cursor: 'pointer'
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="catavor-custom-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '220px', overflowY: 'auto', paddingRight: '0.3rem' }}>
              {analyticsData.recent_visitors
                .filter(rv => {
                  if (liveEventFilter === 'all') return true;
                  if (liveEventFilter === 'action_wa') return rv.event === 'action_wa' || rv.event === 'direct_wa_click';
                  return rv.event === liveEventFilter;
                })
                .slice(0, 25)
                .map(rv => (
                  <div key={rv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', fontSize: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: rv.event.includes('click') || rv.event.includes('action') ? '#10b981' : '#3b82f6', flexShrink: 0 }} />
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                          {rv.event === 'store_view' ? 'Melihat Beranda Katalog' :
                           rv.event === 'product_view' ? `Melihat Item ${rv.product_name || ''}` :
                           rv.event === 'direct_wa_click' || rv.event === 'action_wa' ? `Klik Chat WhatsApp ${rv.product_name ? `(${rv.product_name})` : ''}` :
                           rv.event === 'rekber_click' ? `Klik Rekber Syariah ${rv.product_name ? `(${rv.product_name})` : ''}` :
                           rv.event === 'marketplace_click' ? `Klik Marketplace ${rv.product_name ? `(${rv.product_name})` : ''}` :
                           rv.event === 'video_view' ? `Menonton Video Demo` : rv.event}
                        </strong>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block' }}>
                          {rv.device_type} • {rv.browser || rv.os} • {rv.city} • via {rv.source}
                        </span>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap', marginLeft: '0.75rem' }}>
                      {rv.time_ago}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Dimension Inspector Modal */}
        {selectedDimension && (
          <AnalyticsDimensionModal
            isOpen={dimensionModalOpen}
            onClose={() => setDimensionModalOpen(false)}
            title={selectedDimension.title}
            dimensionType={selectedDimension.type}
            items={selectedDimension.items}
            totalViews={storeViews}
          />
        )}
      </div>

      {/* 5. Product Type Filter Tabs & Top Performing Products */}
      <div
        className="glass-panel"
        style={{
          padding: '1.25rem 1.5rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        {/* Header with Title, Count Badge & Search / Sort Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Performa Item per Tipe Katalog
              </h3>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.55rem',
                  borderRadius: '12px',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  border: '1px solid var(--border-light)'
                }}
              >
                {totalItems} item
              </span>
            </div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Analisa item paling diminati calon pembeli dan efisiensi konversinya
            </span>
          </div>

          {/* Search Box & Sort Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', width: '220px' }}>
              <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                aria-label="Cari item katalog pada daftar analitik"
                placeholder="Cari item katalog..."
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.45rem 2rem 0.45rem 2.1rem',
                  fontSize: '0.78rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  outline: 'none'
                }}
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => setProductSearch('')}
                  style={{
                    position: 'absolute',
                    right: '0.5rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '2px'
                  }}
                  title="Hapus pencarian"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Standard Dropdown Menu Popover */}
            <div ref={sortDropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
              <button
                type="button"
                onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)',
                  whiteSpace: 'nowrap'
                }}
              >
                <ArrowUpDown size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <span>{sortOptions.find(o => o.id === productSort)?.label || 'Terbanyak Dilihat'}</span>
                <ChevronDown size={13} style={{ color: 'var(--text-secondary)', transform: isSortDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }} />
              </button>

              {isSortDropdownOpen && (
                <div
                  className="glass-panel"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    width: '280px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-light)',
                    borderRadius: '0.75rem',
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
                    zIndex: 1000,
                    padding: '0.4rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem',
                    animation: 'fadeIn 0.15s ease'
                  }}
                >
                  <div style={{ padding: '0.4rem 0.6rem 0.25rem', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Urutkan Item Berdasarkan
                  </div>
                  {sortOptions.map((opt) => {
                    const isSelected = productSort === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setProductSort(opt.id as any);
                          setCurrentPage(1);
                          setIsSortDropdownOpen(false);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          padding: '0.55rem 0.65rem',
                          borderRadius: '0.5rem',
                          border: 'none',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'transparent',
                          color: isSelected ? 'var(--primary)' : 'var(--text-primary)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'var(--transition-fast)'
                        }}
                        onMouseEnter={e => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--bg-deep)';
                        }}
                        onMouseLeave={e => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: isSelected ? 700 : 500 }}>
                            {opt.label}
                          </span>
                          <span style={{ fontSize: '0.68rem', color: isSelected ? 'var(--primary)' : 'var(--text-secondary)', opacity: 0.85 }}>
                            {opt.desc}
                          </span>
                        </div>
                        {isSelected && (
                          <Check size={14} strokeWidth={3} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Product Type Switcher Pills with Dynamic Item Counts - only shown if store has multiple catalog types */}
        {distinctTypesCount > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              overflowX: 'auto',
              paddingBottom: '0.35rem',
              scrollbarWidth: 'none'
            }}
          >
            {productTypeTabs
              .filter(tab => tab.key === 'all' || (productTypeCounts[tab.key] || 0) > 0)
              .map(tab => {
                const TabIcon = tab.icon;
                const isSelected = selectedProductType === tab.key;
                const count = productTypeCounts[tab.key] || 0;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedProductType(tab.key)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.4rem 0.85rem',
                      fontSize: '0.78rem',
                      fontWeight: isSelected ? 700 : 500,
                      borderRadius: '20px',
                      border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: isSelected ? 'var(--primary)' : 'var(--bg-deep)',
                      color: isSelected ? 'var(--on-primary, #ffffff)' : count > 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    <TabIcon size={14} />
                    <span>{tab.label}</span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.05rem 0.45rem',
                        borderRadius: '10px',
                        backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.25)' : 'var(--bg-card)',
                        color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                        border: isSelected ? 'none' : '1px solid var(--border-light)'
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
          </div>
        )}

        {/* Active Filter Notice Banner (if filtered or searched) */}
        {(selectedProductType !== 'all' || productSearch.trim()) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.45rem 0.85rem',
              borderRadius: '0.5rem',
              backgroundColor: 'var(--bg-deep)',
              border: '1px solid var(--border-light)',
              fontSize: '0.75rem',
              color: 'var(--text-secondary)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <span>Menampilkan filter:</span>
              {selectedProductType !== 'all' && (
                <span style={{ fontWeight: 700, color: 'var(--primary)', backgroundColor: 'var(--primary-glow)', padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                  Tipe: {productTypeTabs.find(t => t.key === selectedProductType)?.label}
                </span>
              )}
              {productSearch.trim() && (
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', backgroundColor: 'var(--bg-card)', padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                  Kata Kunci: "{productSearch.trim()}"
                </span>
              )}
              <span>({totalItems} ditemukan)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedProductType('all');
                setProductSearch('');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.75rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem'
              }}
            >
              <X size={12} />
              <span>Reset Filter</span>
            </button>
          </div>
        )}

        {/* Top Products Table / Card List */}
        {totalItems === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3rem 1.5rem',
              borderRadius: '0.75rem',
              backgroundColor: 'var(--bg-deep)',
              border: '1px dashed var(--border-light)',
              textAlign: 'center',
              gap: '0.75rem'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: 'var(--bg-card)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-light)'
              }}
            >
              <PackageSearch size={22} />
            </div>
            <div>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
                Tidak Ada Item Ditemukan
              </h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, maxWidth: '340px' }}>
                {productSearch.trim() || selectedProductType !== 'all'
                  ? `Tidak ditemukan item yang cocok dengan kriteria pencarian "${productSearch}" atau filter tipe saat ini.`
                  : 'Belum ada data aktivitas item pada katalog ini.'}
              </p>
            </div>
            {(productSearch.trim() || selectedProductType !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setProductSearch('');
                  setSelectedProductType('all');
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.4rem 0.9rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  borderRadius: '0.5rem',
                  border: '1px solid var(--primary)',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  marginTop: '0.35rem'
                }}
              >
                <RefreshCw size={13} />
                <span>Reset Filter & Pencarian</span>
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {paginatedProducts.map((prod, index) => {
              const itemActions = prod.total_actions_count ?? prod.wa_clicks_count ?? 0;
              const ctr = prod.conversion_rate_percent ?? 0;
              const globalRank = (safePage - 1) * pageSize + index + 1;
              const typeBadge = getProductTypeBadge(prod.product_type);

              // Rank medal style
              const getRankBadgeStyle = (rank: number) => {
                if (rank === 1) {
                  return {
                    bg: 'linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(217, 119, 6, 0.1))',
                    border: '1px solid rgba(245, 158, 11, 0.45)',
                    color: '#d97706',
                    text: '#1'
                  };
                }
                if (rank === 2) {
                  return {
                    bg: 'linear-gradient(135deg, rgba(148, 163, 184, 0.22), rgba(100, 116, 139, 0.1))',
                    border: '1px solid rgba(148, 163, 184, 0.45)',
                    color: '#64748b',
                    text: '#2'
                  };
                }
                if (rank === 3) {
                  return {
                    bg: 'linear-gradient(135deg, rgba(217, 119, 6, 0.18), rgba(180, 83, 9, 0.08))',
                    border: '1px solid rgba(217, 119, 6, 0.35)',
                    color: '#b45309',
                    text: '#3'
                  };
                }
                return {
                  bg: 'var(--bg-card)',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  text: `#${rank}`
                };
              };

              const rankStyle = getRankBadgeStyle(globalRank);

              return (
                <div
                  key={prod.id}
                  onClick={() => onViewProduct?.(prod.id)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    padding: '0.9rem 1.1rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    cursor: onViewProduct ? 'pointer' : 'default',
                    transition: 'var(--transition-fast)'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.borderColor = 'var(--primary)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = 'var(--border-light)';
                  }}
                >
                  {/* Top Section: Rank, Image, Title & Conversion Badge */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                      {/* Rank Badge */}
                      <div
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '7px',
                          background: rankStyle.bg,
                          color: rankStyle.color,
                          border: rankStyle.border,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          flexShrink: 0
                        }}
                      >
                        {rankStyle.text}
                      </div>

                      {/* Thumbnail */}
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          style={{ width: '42px', height: '42px', borderRadius: '0.5rem', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-light)' }}
                        />
                      ) : (
                        <div style={{ width: '42px', height: '42px', borderRadius: '0.5rem', backgroundColor: 'var(--bg-card)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexShrink: 0, border: '1px solid var(--border-light)' }}>
                          <ShoppingBag size={18} />
                        </div>
                      )}

                      {/* Title, Price & Type Badge */}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {prod.name}
                          </span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: typeBadge.color,
                              backgroundColor: typeBadge.bg,
                              border: `1px solid ${typeBadge.border}`,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '4px',
                              flexShrink: 0
                            }}
                          >
                            {typeBadge.label}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 700 }}>
                          {formatPrice(prod.price)}
                        </span>
                      </div>
                    </div>

                    {/* Conversion Badge */}
                    <div style={{ flexShrink: 0 }}>
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          color: ctr >= 5 ? 'var(--status-success-text, #047857)' : ctr >= 2 ? 'var(--primary-strong, var(--primary))' : 'var(--status-warning-text, #92400e)',
                          backgroundColor: ctr >= 5 ? 'rgba(16, 185, 129, 0.12)' : ctr >= 2 ? 'var(--primary-glow)' : 'rgba(245, 158, 11, 0.12)',
                          border: ctr >= 5 ? '1px solid rgba(16, 185, 129, 0.3)' : ctr >= 2 ? '1px solid var(--border-light)' : '1px solid rgba(245, 158, 11, 0.3)',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '20px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <Target size={12} />
                        <span>{ctr.toFixed(1)}% CTR</span>
                      </span>
                    </div>
                  </div>

                  {/* Bottom Section: Category Tag + Metrics Stats Pills */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.45rem', borderTop: '1px solid var(--border-light)' }}>
                    {/* Category badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {prod.class ? (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-secondary)',
                            backgroundColor: 'var(--bg-card)',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '6px',
                            border: '1px solid var(--border-light)',
                            fontWeight: 500
                          }}
                        >
                          {prod.class}
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Umum</span>
                      )}
                    </div>

                    {/* Metrics: Views & Actions */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-card)', padding: '0.2rem 0.55rem', borderRadius: '6px', border: '1px solid var(--border-light)' }}>
                        <Eye size={13} style={{ color: '#3b82f6' }} />
                        <span title={`Tayangan: ${prod.view_count.toLocaleString('id-ID')}`} style={{ fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricDesktop(prod.view_count)}</span>
                        <span>tayangan</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-card)', padding: '0.2rem 0.55rem', borderRadius: '6px', border: '1px solid var(--border-light)' }}>
                        <Zap size={13} style={{ color: '#10b981' }} />
                        <span title={`Aksi: ${itemActions.toLocaleString('id-ID')}`} style={{ fontWeight: 700, color: 'var(--status-success-text, #047857)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricDesktop(itemActions)}</span>
                        <span>aksi peminat</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 5.1 Pagination Navigation Bar */}
        {totalItems > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              paddingTop: '0.75rem',
              borderTop: '1px solid var(--border-light)'
            }}
          >
            {/* Page status & Page size selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              <span>
                Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{(safePage - 1) * pageSize + 1}</strong> - <strong style={{ color: 'var(--text-primary)' }}>{Math.min(safePage * pageSize, totalItems)}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{totalItems}</strong> item
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <span>Tampilkan:</span>
                <DesktopCustomSelect
                  value={String(pageSize)}
                  onChange={(val) => setPageSize(Number(val))}
                  options={[
                    { value: '5', label: '5 / hal' },
                    { value: '6', label: '6 / hal' },
                    { value: '10', label: '10 / hal' },
                    { value: '20', label: '20 / hal' },
                    { value: '50', label: '50 / hal' },
                  ]}
                  ariaLabel="Baris per halaman"
                  direction="up"
                  style={{ width: 'auto', minWidth: '92px' }}
                  triggerStyle={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '0.45rem', minHeight: '28px', height: '28px' }}
                />
              </div>
            </div>

            {/* Page Navigation Buttons */}
            {totalPages > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage(1)}
                  title="Halaman Pertama"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: safePage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                    cursor: safePage === 1 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: safePage === 1 ? 0.35 : 1
                  }}
                >
                  <ChevronsLeft size={14} />
                </button>

                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  title="Halaman Sebelumnya"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: safePage === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                    cursor: safePage === 1 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: safePage === 1 ? 0.35 : 1
                  }}
                >
                  <ChevronLeft size={14} />
                </button>

                {getPaginationRange(safePage, totalPages).map((pNum, pIdx) => {
                  if (pNum === '...') {
                    return (
                      <span key={`ellipsis-${pIdx}`} style={{ padding: '0 0.3rem', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                        ...
                      </span>
                    );
                  }
                  const isCurrent = pNum === safePage;
                  return (
                    <button
                      key={`page-${pNum}`}
                      type="button"
                      onClick={() => setCurrentPage(pNum as number)}
                      style={{
                        minWidth: '28px',
                        height: '28px',
                        padding: '0 0.35rem',
                        borderRadius: '6px',
                        border: isCurrent ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: isCurrent ? 'var(--primary)' : 'var(--bg-deep)',
                        color: isCurrent ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)',
                        fontWeight: isCurrent ? 700 : 500,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'var(--transition-fast)'
                      }}
                    >
                      {pNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  title="Halaman Berikutnya"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: safePage === totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                    cursor: safePage === totalPages ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: safePage === totalPages ? 0.35 : 1
                  }}
                >
                  <ChevronRight size={14} />
                </button>

                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  title="Halaman Terakhir"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-deep)',
                    color: safePage === totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                    cursor: safePage === totalPages ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: safePage === totalPages ? 0.35 : 1
                  }}
                >
                  <ChevronsRight size={14} />
                </button>
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const input = ev.currentTarget.elements.namedItem('topProductsQuickJump') as HTMLInputElement | null;
                    const raw = parseInt(input?.value || '', 10);
                    if (!Number.isNaN(raw)) {
                      setCurrentPage(Math.min(totalPages, Math.max(1, raw)));
                      if (input) input.value = '';
                    }
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginLeft: '0.35rem' }}
                >
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Ke hal:</span>
                  <input
                    name="topProductsQuickJump"
                    type="number"
                    min={1}
                    max={totalPages}
                    placeholder={String(safePage)}
                    aria-label="Lompat ke halaman produk terpopuler"
                    style={{
                      width: '50px',
                      height: '28px',
                      padding: '0 0.35rem',
                      fontSize: '0.75rem',
                      borderRadius: '6px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)'
                    }}
                  />
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Smart Actionable Insights Panel */}
      {analyticsData?.insights && analyticsData.insights.length > 0 && (
        <div
          className="glass-panel"
          style={{
            padding: '1.25rem 1.5rem',
            borderRadius: '0.85rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <Lightbulb size={18} style={{ color: 'var(--primary)' }} />
            <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Wawasan & Rekomendasi Pintar Bisnis
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.75rem' }}>
            {analyticsData.insights.map((ins, i) => (
              <div
                key={i}
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  backgroundColor: ins.type === 'success' ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-deep)',
                  border: ins.type === 'success' ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem'
                }}
              >
                {ins.type === 'success' ? (
                  <CheckCircle2 size={18} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                ) : (
                  <AlertCircle size={18} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                )}
                <div>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.2rem 0' }}>
                    {ins.title}
                  </h4>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {ins.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Export Analytics Modal */}
      {showExportModal && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 12000,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowExportModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ekspor laporan analitik"
            className="glass-panel animate-scale-up"
            style={{
              width: '100%',
              maxWidth: '540px',
              maxHeight: '90vh',
              backgroundColor: 'var(--bg-card)',
              borderRadius: '1rem',
              border: '1px solid var(--border-light)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1.15rem 1.5rem',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--card-bg-gradient)',
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '0.6rem',
                    backgroundColor: 'rgba(59, 130, 246, 0.15)',
                    color: '#3b82f6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Download size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    Ekspor Laporan Analitika (CSV)
                  </h3>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                    Katalog {storeTitle || 'Catavor'} • Standar Format Spreadsheet
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px',
                  display: 'flex'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="catavor-custom-scrollbar" style={{ padding: '1.15rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', flex: 1, minHeight: 0 }}>
              {/* Option 1: Pilihan Rentang Waktu */}
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem' }}>
                  1. Pilih Rentang Waktu
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                  {[
                    { key: 'all', label: 'Sepanjang Waktu (All-Time)', desc: 'Seluruh riwayat toko sejak awal' },
                    { key: '90d', label: '90 Hari Terakhir', desc: 'Rekapitulasi 3 bulan terakhir' },
                    { key: '30d', label: '30 Hari Terakhir', desc: 'Evaluasi 1 bulan terakhir' },
                    { key: '7d', label: '7 Hari Terakhir', desc: 'Aktivitas 1 minggu terakhir' }
                  ].map((pOpt) => {
                    const isSelected = exportPeriod === pOpt.key;
                    return (
                      <div
                        key={pOpt.key}
                        onClick={() => setExportPeriod(pOpt.key as any)}
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.6rem',
                          border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          cursor: 'pointer',
                          transition: 'var(--transition-fast)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? 'var(--primary)' : 'var(--text-primary)' }}>
                            {pOpt.label}
                          </span>
                          {isSelected && <Check size={14} style={{ color: 'var(--primary)' }} />}
                        </div>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                          {pOpt.desc}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Option 2: Pilihan Jenis Laporan */}
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem' }}>
                  2. Pilih Format & Cakupan Data
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {[
                    {
                      key: 'package',
                      badge: 'Rekomendasi Utama',
                      title: 'Paket Lengkap Semua Data (.ZIP)',
                      desc: 'Arsip ZIP berisi 5 berkas CSV modular lengkap (Tren Harian, Performa Item, Sumber Trafik, Dimensi Audiens, dan Jam Ramai) beserta Ringkasan Eksekutif.'
                    },
                    {
                      key: 'daily',
                      badge: 'Tren Harian',
                      title: 'Tren Kunjungan & Keterlibatan Harian (.CSV)',
                      desc: 'Riwayat tanggal, pengunjung unik, tayangan toko & produk, pantulan (bounces), klik WA, marketplace, rekber, video, dan rasio konversi.'
                    },
                    {
                      key: 'products',
                      badge: 'Performa Produk',
                      title: 'Rincian Performa Katalog Item (.CSV)',
                      desc: 'ID, nama produk, tipe katalog, kategori, harga, status, tayangan, klik kontak (WA/Marketplace/Rekber), video, dan CTR %.'
                    },
                    {
                      key: 'traffic_sources',
                      badge: 'Atribusi Kanal',
                      title: 'Sumber Trafik & Saluran Rujukan (.CSV)',
                      desc: 'Kanal pengunjung (Instagram, TikTok, WhatsApp, Google Search, Marketplace, Direct), tayangan, pengunjung unik, dan konversi.'
                    },
                    {
                      key: 'audience',
                      badge: 'Segmentasi Pengunjung',
                      title: 'Dimensi Demografi & Teknologi Audiens (.CSV)',
                      desc: 'Distribusi perangkat (Desktop/Mobile/Tablet), sistem operasi, browser, kota/lokasi, dan kampanye promosi.'
                    },
                    {
                      key: 'hourly',
                      badge: 'Pola Waktu',
                      title: 'Peta Distribusi Jam Sibuk 24 Jam (.CSV)',
                      desc: 'Distribusi kunjungan per jam (00:00 - 23:00) untuk menentukan waktu tayang dan promosi paling efektif.'
                    }
                  ].map((tOpt) => {
                    const isSelected = exportType === tOpt.key;
                    return (
                      <div
                        key={tOpt.key}
                        onClick={() => setExportType(tOpt.key as any)}
                        style={{
                          padding: '0.75rem 0.95rem',
                          borderRadius: '0.6rem',
                          border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '0.65rem',
                          transition: 'var(--transition-fast)'
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: isSelected ? 800 : 700, color: isSelected ? 'var(--primary)' : 'var(--text-primary)' }}>
                              {tOpt.title}
                            </span>
                            <span
                              style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.4rem',
                                borderRadius: '10px',
                                backgroundColor: isSelected ? 'var(--primary)' : 'var(--bg-card)',
                                color: isSelected ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)'
                              }}
                            >
                              {tOpt.badge}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.35, display: 'block' }}>
                            {tOpt.desc}
                          </span>
                        </div>
                        <div
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            border: isSelected ? '2px solid var(--primary)' : '2px solid var(--border-light)',
                            backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px'
                          }}
                        >
                          {isSelected && <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ffffff' }} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sub-option if Products chosen: Apply UI Active Filters */}
              {exportType === 'products' && (
                <div
                  style={{
                    padding: '0.75rem 0.95rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.65rem'
                  }}
                >
                  <input
                    type="checkbox"
                    id="apply-active-filters-cb"
                    checked={applyActiveFilters}
                    onChange={(e) => setApplyActiveFilters(e.target.checked)}
                    style={{
                      width: '16px',
                      height: '16px',
                      accentColor: 'var(--primary)',
                      marginTop: '2px',
                      cursor: 'pointer'
                    }}
                  />
                  <label htmlFor="apply-active-filters-cb" style={{ fontSize: '0.72rem', color: 'var(--text-primary)', lineHeight: 1.4, cursor: 'pointer' }}>
                    <strong>Terapkan filter katalog aktif saat ini:</strong> Ekspor hanya item yang sesuai dengan tipe{' '}
                    <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
                      {selectedProductType === 'all' ? 'Semua Tipe' : selectedProductType}
                    </span>
                    {debouncedSearch ? (
                      <>
                        {' '}dan kata kunci pencarian <span style={{ color: 'var(--primary)', fontWeight: 700 }}>"{debouncedSearch}"</span>
                      </>
                    ) : ''}
                    {' '}(Urutan: <strong>{productSort}</strong>).
                  </label>
                </div>
              )}

              {/* Error Alert if any */}
              {exportError && (
                <div
                  style={{
                    padding: '0.65rem 0.85rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem'
                  }}
                >
                  <AlertCircle size={16} style={{ color: '#ef4444', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.72rem', color: '#ef4444', lineHeight: 1.35 }}>
                    {exportError}
                  </span>
                </div>
              )}

              {/* Excel Compatibility Callout */}
              <div
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '0.6rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem'
                }}
              >
                <CheckCircle2 size={16} style={{ color: '#10b981', flexShrink: 0 }} />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-primary)', lineHeight: 1.35 }}>
                  <strong>Kompatibilitas Penuh Microsoft Excel:</strong> Dilengkapi header <strong>UTF-8 BOM</strong> otomatis dan perlindungan formula injection RFC 4180 agar kolom dan data langsung rapi saat dibuka di Excel Windows/Mac.
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '0.95rem 1.5rem',
                borderTop: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '0.65rem',
                flexShrink: 0
              }}
            >
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{
                  padding: '0.5rem 1rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleExportStoreCsv(exportPeriod, exportType)}
                disabled={isExportingCsv}
                style={{
                  padding: '0.5rem 1.25rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  borderRadius: '0.5rem',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  boxShadow: '0 4px 12px var(--primary-glow)'
                }}
              >
                <Download size={15} className={isExportingCsv ? 'animate-spin' : ''} />
                <span>{isExportingCsv ? 'Menyiapkan Berkas...' : exportType === 'package' ? 'Unduh Paket ZIP' : 'Unduh Berkas CSV'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Market Intelligence Anonymized Macro Trends Modal */}
      <MarketIntelligenceModal
        isOpen={showMarketIntel}
        onClose={() => setShowMarketIntel(false)}
        apiBase=""
      />
    </div>
  );
};
