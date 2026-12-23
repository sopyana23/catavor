import '../../../shared/analytics/merchantAnalytics.css';
import { showCompactDate } from '../../../shared/analytics/trendLabels';
import { MerchantPageLoading } from '../../../shared/navigation/MerchantPageBoundary';
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  TrendingUp,
  Users,
  Eye,
  MessageCircle,
  ArrowUpRight,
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
  Sparkles,
  Activity,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Check,
  X,
  ArrowUpDown,
  PackageSearch,
  Globe,
  Smartphone,
  Clock,
  Compass,
  Radio
} from 'lucide-react';
import { MarketIntelligenceModal } from './MarketIntelligenceModal';
import { useModalBackHandler } from '../utils/navigation';
import { MobileDimensionSheet } from './MobileDimensionSheet';
import { aggregateTopNDimensions, computeHourlyTimeBands, type DimensionalMetric } from '../utils/telemetryHelpers';
import { extractDownloadFilename, getStoreDateStamp, triggerBlobDownload } from '../../../shared/marketIntel/model';
import { resolveTimezoneShortLabel } from '../../../shared/timezone/timezoneHelpers';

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
  isMobile = true,
  onViewProduct
}) => {
  const [productSearch, setProductSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProductType, setSelectedProductType] = useState<string>('all');
  const [productSort, setProductSort] = useState<'views' | 'actions' | 'ctr' | 'price_desc' | 'price_asc'>('views');
  const [showSortModal, setShowSortModal] = useState<boolean>(false);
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
  const [showMarketIntel, setShowMarketIntel] = useState<boolean>(false);
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [exportPeriod, setExportPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('all');
  const [exportType, setExportType] = useState<'package' | 'daily' | 'products' | 'traffic_sources' | 'audience' | 'hourly'>('package');
  const [applyActiveFilters, setApplyActiveFilters] = useState<boolean>(true);
  const [exportError, setExportError] = useState<string | null>(null);

  // Scalable Dimensional Sheet & Mobile Filter State
  const [dimensionSheetOpen, setDimensionSheetOpen] = useState(false);
  const [selectedDimension, setSelectedDimension] = useState<{
    type: 'locations' | 'browsers' | 'operating_systems' | 'devices';
    title: string;
    items: DimensionalMetric[];
  } | null>(null);
  const [liveEventFilter, setLiveEventFilter] = useState<'all' | 'store_view' | 'product_view' | 'action_wa' | 'rekber_click'>('all');
  const [isOsExpanded, setIsOsExpanded] = useState(false);
  const [heatmapViewMode, setHeatmapViewMode] = useState<'24h' | 'time_bands'>('24h');

  useModalBackHandler({
    isOpen: showExportModal,
    onClose: () => setShowExportModal(false),
    modalId: 'export-analytics-bottomsheet'
  });

  useModalBackHandler({
    isOpen: showSortModal,
    onClose: () => setShowSortModal(false),
    modalId: 'sort-analytics-bottomsheet'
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

  // Mobile Drag-to-Dismiss Gesture for Bottom Sheet Modal
  const [sheetDragY, setSheetDragY] = useState<number>(0);
  const [isSheetDragging, setIsSheetDragging] = useState<boolean>(false);
  const touchStartY = useRef<number>(0);

  const handleSheetDragStart = (clientY: number) => {
    touchStartY.current = clientY;
    setIsSheetDragging(true);
  };

  const handleSheetDragMove = (clientY: number) => {
    if (!isSheetDragging) return;
    const delta = clientY - touchStartY.current;
    if (delta > 0) {
      setSheetDragY(delta);
    } else {
      setSheetDragY(0);
    }
  };

  const handleSheetDragEnd = () => {
    if (!isSheetDragging) return;
    setIsSheetDragging(false);
    if (sheetDragY > 75) {
      setShowSortModal(false);
      setShowExportModal(false);
    }
    setSheetDragY(0);
  };

  // Reset page when filter or sort changes
  const [prevProductFilterKey, setPrevProductFilterKey] = useState({
    selectedProductType,
    debouncedSearch,
    productSort,
    pageSize,
  });
  if (
    prevProductFilterKey.selectedProductType !== selectedProductType ||
    prevProductFilterKey.debouncedSearch !== debouncedSearch ||
    prevProductFilterKey.productSort !== productSort ||
    prevProductFilterKey.pageSize !== pageSize
  ) {
    setPrevProductFilterKey({ selectedProductType, debouncedSearch, productSort, pageSize });
    setCurrentPage(1);
  }

  // Server-side paginated products fetch with AbortController
  useEffect(() => {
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

  const formatMobileChartDate = (dateStr: string, periodType: '7d' | '30d' | '90d') => {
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
        const isToday =
          d.getDate() === today.getDate() &&
          d.getMonth() === today.getMonth() &&
          d.getFullYear() === today.getFullYear();

        if (isToday) {
          return 'Hari Ini';
        }

        if (periodType === '7d') {
          return dayNames[d.getDay()] || '';
        }

        if (periodType === '30d') {
          return `${day}`;
        }

        return `${day} ${monthNames[month] || ''}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Format compact number standar Indonesia (rb / jt / M)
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

  // Helper tampilan kartu metrik di mobile: jika angka < 10.000 tampilkan angka penuh (misal 9.850),
  // jika >= 10.000 gunakan format ringkas ramah layar mobile (misal 15,4 rb, 1,2 jt)
  const formatMetricMobile = (num?: number | null): string => {
    if (!num) return '0';
    if (num < 10000) return num.toLocaleString('id-ID');
    return formatCompactNumber(num);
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

  const avgViewsPerDay = (storeViews / daysCount).toFixed(1);
  const viewsPerVisitor = storeViews > 0 ? (productViews / storeViews).toFixed(1) : '0';

  // Trends calculation
  const trends = useMemo(() => analyticsData?.trends ?? [], [analyticsData?.trends]);

  // Disparity & Spike Analysis (Detects extreme single-day outliers e.g. 100 views vs 2-3 views normal)
  const peakInfo = useMemo(() => {
    if (!trends.length) return { peakVal: 0, nonPeakMedian: 0, peakRatio: 1, isDisparityHigh: false, peakDay: null, peakIndex: -1 };
    
    let maxVal = 0;
    let maxIdx = -1;
    let peakDayObj: AnalyticsTrendPoint | null = null;
    const values: number[] = [];

    trends.forEach((t, idx) => {
      const v = Math.max(t.store_views || 0, (t.total_actions || t.wa_clicks || 0));
      values.push(v);
      if (v > maxVal) {
        maxVal = v;
        maxIdx = idx;
        peakDayObj = t;
      }
    });

    if (maxVal <= 5 || values.length < 3) {
      return { peakVal: maxVal, nonPeakMedian: maxVal, peakRatio: 1, isDisparityHigh: false, peakDay: peakDayObj, peakIndex: maxIdx };
    }

    // Calculate median of non-zero baseline
    const nonZeroValues = values.filter(v => v > 0).sort((a, b) => a - b);
    const median = nonZeroValues.length > 0 ? nonZeroValues[Math.floor(nonZeroValues.length / 2)] : 1;
    const ratio = median > 0 ? maxVal / median : maxVal;
    
    // Disparity is high if single peak is >= 4x the typical baseline
    const isDisparityHigh = ratio >= 4 && maxVal >= 10;

    return {
      peakVal: maxVal,
      nonPeakMedian: median,
      peakRatio: ratio,
      isDisparityHigh,
      peakDay: peakDayObj,
      peakIndex: maxIdx
    };
  }, [trends]);

  // Dynamic scale calculation with clean step & nice numbers algorithm for extreme spikes / disparities
  const chartMaxVal = useMemo(() => {
    if (!trends.length) return 4;
    const maxVal = Math.max(...trends.map(t => {
      if (metricFocus === 'views') return t.store_views || 0;
      if (metricFocus === 'actions') return t.total_actions || t.wa_clicks || 0;
      return Math.max(t.store_views || 0, (t.total_actions || t.wa_clicks || 0));
    }));
    if (maxVal <= 0) return 4;
    if (maxVal <= 2) return 4;
    if (maxVal <= 4) return 6;
    if (maxVal <= 8) return 10;
    if (maxVal <= 15) return 20;
    if (maxVal <= 30) return 40;
    if (maxVal <= 60) return 80;
    if (maxVal <= 100) return 120;

    // Nice numbers step for large spikes (Wilkinson / Heckbert)
    const exponent = Math.floor(Math.log10(maxVal));
    const fraction = maxVal / Math.pow(10, exponent);
    let niceFraction: number;
    if (fraction <= 1.2) niceFraction = 1.5;
    else if (fraction <= 2) niceFraction = 2.5;
    else if (fraction <= 3) niceFraction = 4;
    else if (fraction <= 5) niceFraction = 6;
    else if (fraction <= 8) niceFraction = 10;
    else niceFraction = 12;

    return Math.ceil(niceFraction * Math.pow(10, exponent));
  }, [trends, metricFocus]);

  // Y-Axis reference grid ticks (3 tiers: 0, mid, max)
  const yGridTicks = useMemo(() => {
    if (chartMaxVal === 4) return [0, 2, 4];
    if (chartMaxVal === 6) return [0, 3, 6];
    if (chartMaxVal <= 10) return [0, 5, 10];
    const half = Math.round(chartMaxVal / 2);
    return [
      0,
      half,
      chartMaxVal
    ];
  }, [chartMaxVal]);

  // Scale normalization helper (supports Linear and Adaptive Log-Scaled Compression)
  const getNormalizedRatio = useCallback((val: number): number => {
    if (val <= 0 || chartMaxVal <= 0) return 0;
    if (scaleMode === 'linear') {
      return Math.min(1, val / chartMaxVal);
    }
    // Adaptive mode: Logarithmic compression preserves visibility for small daily numbers while capping huge peaks
    const logVal = Math.log1p(val);
    const logMax = Math.log1p(chartMaxVal);
    return Math.min(1, logVal / logMax);
  }, [chartMaxVal, scaleMode]);

  // Point coordinates for compact SVG chart (Mobile: 340x120) with strict boundary clamping & disparity normalization
  const { viewsPoints, actionsPoints } = useMemo(() => {
    const vPts: { x: number; y: number }[] = [];
    const aPts: { x: number; y: number }[] = [];
    const N = trends.length;
    if (N === 0) return { viewsPoints: vPts, actionsPoints: aPts };

    const padLeft = 20;
    const innerW = 306;
    const padTop = 10;
    const innerH = 82;
    const bottomY = padTop + innerH;

    trends.forEach((t, i) => {
      const x = N === 1 ? padLeft + innerW / 2 : padLeft + (i / (N - 1)) * innerW;
      const vRatio = getNormalizedRatio(t.store_views || 0);
      const rawVY = padTop + innerH - (vRatio * innerH);

      const act = t.total_actions ?? t.wa_clicks ?? 0;
      const aRatio = getNormalizedRatio(act);
      const rawAY = padTop + innerH - (aRatio * innerH);

      // Safe clamp inside chart box to prevent any coordinate overflow
      const vY = Math.max(padTop, Math.min(bottomY, rawVY));
      const aY = Math.max(padTop, Math.min(bottomY, rawAY));

      vPts.push({ x, y: vY });
      aPts.push({ x, y: aY });
    });

    return { viewsPoints: vPts, actionsPoints: aPts };
  }, [trends, getNormalizedRatio]);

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

  // Product count by type for badges
  const fallbackProductTypeCounts = useMemo(() => {
    const list = analyticsData?.top_products || [];
    const counts: Record<string, number> = { all: list.length };
    list.forEach(p => {
      const t = p.product_type || 'physical';
      counts[t] = (counts[t] || 0) + 1;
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
  const [prevDistinctTypeCheck, setPrevDistinctTypeCheck] = useState({ distinctTypesCount, selectedProductType });
  if (
    prevDistinctTypeCheck.distinctTypesCount !== distinctTypesCount ||
    prevDistinctTypeCheck.selectedProductType !== selectedProductType
  ) {
    setPrevDistinctTypeCheck({ distinctTypesCount, selectedProductType });
    if (distinctTypesCount <= 1 && selectedProductType !== 'all') {
      setSelectedProductType('all');
    }
  }

  // Filtered and sorted products (used for local fallback when server-side data is loading or offline)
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
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedProducts = useMemo(() => {
    if (isUsingServerData) {
      return serverProducts;
    }
    return filteredProducts.slice(startIndex, endIndex);
  }, [isUsingServerData, serverProducts, filteredProducts, startIndex, endIndex]);

  if (loading && !analyticsData) return <MerchantPageLoading />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }} className="merchant-analytics animate-fade-in">
      
      {/* 1. Header & Timeframe Controls Bar */}
      <div
        className="glass-panel"
        style={{
          padding: '1.1rem 1.15rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          background: 'var(--card-bg-gradient)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '0.65rem',
                backgroundColor: 'var(--primary-glow)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-light)',
                flexShrink: 0
              }}
            >
              <BarChart3 size={18} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Analitika & Performa Katalog
              </h2>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                Statistik & trafik katalog <strong style={{ color: 'var(--text-primary)' }}>{storeTitle || 'Catavor'}</strong> • Khusus Profil Aktif Ini
              </span>
            </div>
          </div>

          {/* Bot Defense Shield Badge */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.65rem',
              borderRadius: '999px',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              color: 'var(--status-success-text, #047857)',
              fontSize: '0.7rem',
              fontWeight: 700,
              letterSpacing: '0.02em',
              alignSelf: 'flex-start'
            }}
          >
            <ShieldCheck size={13} style={{ flexShrink: 0 }} />
            <span>Anti-Bot Aktif: Data Kunjungan Asli & Akurat</span>
          </div>
        </div>

        {/* Period Selector & Refresh */}
        <div className="analytics-tools" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', backgroundColor: 'var(--bg-deep)', padding: '0.2rem', borderRadius: '0.5rem', border: '1px solid var(--border-light)', flexShrink: 0 }}>
            {(['7d', '30d', '90d'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => onPeriodChange(p)}
                style={{
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0.35rem 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: period === p ? 700 : 500,
                  borderRadius: '0.4rem',
                  border: 'none',
                  backgroundColor: period === p ? 'var(--primary)' : 'transparent',
                  color: period === p ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'var(--transition-fast)'
                }}
              >
                {p === '7d' ? '7 Hari' : p === '30d' ? '30 Hari' : '90 Hari'}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              disabled={isExportingCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                minHeight: '44px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.74rem',
                fontWeight: 700,
                borderRadius: '0.5rem',
                border: '1px solid rgba(59, 130, 246, 0.4)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                color: 'var(--primary-strong, #1d4ed8)',
                cursor: 'pointer'
              }}
              title="Unduh rekap performa metrik toko dalam format CSV Spreadsheet"
            >
              <Download size={13} className={isExportingCsv ? 'animate-spin' : ''} />
              <span>{isExportingCsv ? 'Unduh...' : 'Ekspor CSV'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMarketIntel(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                minHeight: '44px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.74rem',
                fontWeight: 700,
                borderRadius: '0.5rem',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: 'var(--status-success-text, #047857)',
                cursor: 'pointer'
              }}
            >
              <Globe size={13} />
              <span>Tren Pasar</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                minHeight: '44px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.74rem',
                fontWeight: 600,
                borderRadius: '0.5rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Summary Grid (4 Cards) */}
      <div className="analytics-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
        
        {/* Total Kunjungan Toko */}
        <div
          className="glass-panel"
          style={{
            padding: '0.9rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Kunjungan Katalog</span>
            <div style={{ width: '24px', height: '24px', borderRadius: '0.4rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={14} />
            </div>
          </div>
          <div 
            title={`Total Kunjungan: ${storeViews.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.45rem', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricMobile(storeViews)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
              Rata-rata {avgViewsPerDay}/hari
            </span>
            {analyticsData?.growth && (
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 800,
                  padding: '0.06rem 0.35rem',
                  borderRadius: '10px',
                  backgroundColor: analyticsData.growth.store_views_growth_percent > 0 ? 'rgba(16, 185, 129, 0.12)' : analyticsData.growth.store_views_growth_percent < 0 ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-deep)',
                  color: analyticsData.growth.store_views_growth_percent > 0 ? 'var(--status-success-text, #047857)' : analyticsData.growth.store_views_growth_percent < 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-secondary)'
                }}
              >
                {analyticsData.growth.store_views_growth_percent > 0 ? `+${analyticsData.growth.store_views_growth_percent.toFixed(0)}%` : analyticsData.growth.store_views_growth_percent < 0 ? `${analyticsData.growth.store_views_growth_percent.toFixed(0)}%` : '0%'}
              </span>
            )}
          </div>
        </div>

        {/* Total Eksplorasi Produk */}
        <div
          className="glass-panel"
          style={{
            padding: '0.9rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Tayangan Produk</span>
            <div style={{ width: '24px', height: '24px', borderRadius: '0.4rem', backgroundColor: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Eye size={14} />
            </div>
          </div>
          <div 
            title={`Total Tayangan Produk: ${productViews.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.45rem', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricMobile(productViews)}
          </div>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
            ~{viewsPerVisitor} item per pengunjung
          </span>
        </div>

        {/* Total Aksi & Leads (WA + Marketplace + Rekber) */}
        <div
          className="glass-panel"
          style={{
            padding: '0.9rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            minWidth: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Total Peminat & Aksi</span>
            <div style={{ width: '24px', height: '24px', borderRadius: '0.4rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Zap size={14} />
            </div>
          </div>
          <div 
            title={`Total Peminat & Aksi: ${totalActions.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.45rem', 
              fontWeight: 800, 
              color: 'var(--status-success-text, #047857)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricMobile(totalActions)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
              WA, Platform, Rekber &amp; Video
            </span>
            {analyticsData?.growth && (
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 800,
                  padding: '0.06rem 0.35rem',
                  borderRadius: '10px',
                  backgroundColor: analyticsData.growth.total_actions_growth_percent > 0 ? 'rgba(16, 185, 129, 0.12)' : analyticsData.growth.total_actions_growth_percent < 0 ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-deep)',
                  color: analyticsData.growth.total_actions_growth_percent > 0 ? 'var(--status-success-text, #047857)' : analyticsData.growth.total_actions_growth_percent < 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-secondary)'
                }}
              >
                {analyticsData.growth.total_actions_growth_percent > 0 ? `+${analyticsData.growth.total_actions_growth_percent.toFixed(0)}%` : analyticsData.growth.total_actions_growth_percent < 0 ? `${analyticsData.growth.total_actions_growth_percent.toFixed(0)}%` : '0%'}
              </span>
            )}
          </div>
        </div>

        {/* Rasio Konversi Keseluruhan */}
        <div
          className="glass-panel"
          title="Rasio total aksi peminat (Chat WA, Tautan Platform, Rekber, & Video) dibanding total kunjungan katalog"
          style={{
            padding: '0.9rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Rasio Konversi</span>
            <div style={{ width: '24px', height: '24px', borderRadius: '0.4rem', backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Target size={14} />
            </div>
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.02em' }}>
            {conversionRate.toFixed(1)}%
          </div>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
            {conversionRate >= 5 ? 'Sangat Optimal' : conversionRate >= 2 ? 'Standar Retail' : 'Peluang Optimasi'} • Semua aksi/kunjungan
          </span>
        </div>

        {/* Pengunjung Unik (Unique Visitors) */}
        <div
          className="glass-panel"
          style={{
            padding: '0.9rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Pengunjung Unik</span>
            <div style={{ width: '24px', height: '24px', borderRadius: '0.4rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={14} />
            </div>
          </div>
          <div 
            title={`Pengunjung Unik: ${uniqueVisitors.toLocaleString('id-ID')}`}
            style={{ 
              fontSize: '1.45rem', 
              fontWeight: 800, 
              color: 'var(--text-primary)', 
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatMetricMobile(uniqueVisitors)}
          </div>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
            Perangkat terverifikasi
          </span>
        </div>

        {/* Rasio Pentalan (Bounce Rate) */}
        <div
          className="glass-panel"
          style={{
            padding: '0.9rem',
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Rasio Pentalan</span>
            <div style={{ width: '24px', height: '24px', borderRadius: '0.4rem', backgroundColor: 'rgba(139, 92, 246, 0.1)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Activity size={14} />
            </div>
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: bounceRate > 50 ? 'var(--status-warning-text, #92400e)' : 'var(--status-success-text, #047857)', letterSpacing: '-0.02em' }}>
            {bounceRate.toFixed(1)}%
          </div>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
            {bounces} sesi langsung keluar
          </span>
        </div>
      </div>

      {/* 3. Multi-Channel Conversion Distribution Cards */}
      <div
        className="glass-panel"
        style={{
          padding: '1rem 1.15rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)'
        }}
      >
        <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.85rem 0' }}>
          Distribusi Kanal Konversi Pembeli
        </h3>

        <div className="analytics-channels" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.65rem' }}>
          {/* Direct WA */}
          <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-success-text, #047857)', marginBottom: '0.25rem' }}>
              <MessageCircle size={14} />
              <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>WhatsApp Langsung</span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {directWa} <span style={{ fontSize: '0.68rem', fontWeight: 500, color: 'var(--text-secondary)' }}>chat</span>
            </div>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)' }}>Order, booking & survey</span>
          </div>

          {/* Marketplace */}
          <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-orange-text, #c2410c)', marginBottom: '0.25rem' }}>
              <ShoppingBag size={14} />
              <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Marketplace Pihak ke-3</span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {marketplaceClicks} <span style={{ fontSize: '0.68rem', fontWeight: 500, color: 'var(--text-secondary)' }}>klik</span>
            </div>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)' }}>Tautan platform &amp; marketplace luar</span>
          </div>

          {/* Rekber Syariah */}
          <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary)', marginBottom: '0.25rem' }}>
              <ShieldCheck size={14} />
              <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Rekber Syariah</span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {rekberClicks} <span style={{ fontSize: '0.68rem', fontWeight: 500, color: 'var(--text-secondary)' }}>peminat</span>
            </div>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)' }}>Escrow & transaksi bernilai</span>
          </div>

          {/* Video Engagement */}
          <div style={{ padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-accent-text, #6d28d9)', marginBottom: '0.25rem' }}>
              <Video size={14} />
              <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Video / Tour Clicks</span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {videoViews} <span style={{ fontSize: '0.68rem', fontWeight: 500, color: 'var(--text-secondary)' }}>tonton</span>
            </div>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)' }}>Virtual tour & demo produk</span>
          </div>
        </div>
      </div>

      {/* 4. Daily Trends Chart (Mobile Proportions with Disparity Handling) */}
      <div
        className="analytics-trend glass-panel"
        style={{
          padding: '0.9rem 1rem 0.65rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)'
        }}
      >
        {/* Header Row: Title & View/Scale Toggles */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', marginBottom: '0.45rem', flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            Tren Harian
            {peakInfo.isDisparityHigh && (
              <span style={{ fontSize: '0.62rem', padding: '0.1rem 0.35rem', borderRadius: '4px', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--status-danger-text, #b91c1c)', fontWeight: 700 }}>
                Spike
              </span>
            )}
          </h3>

          {/* Controls: Scale mode & Chart Type */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            {/* Scale mode toggle */}
            <button
              type="button"
              onClick={() => setScaleMode(scaleMode === 'linear' ? 'adaptive' : 'linear')}
              title={scaleMode === 'linear' ? 'Aktifkan Skala Adaptif untuk menyeimbangkan spike' : 'Kembali ke Skala Linier'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.25rem',
                minHeight: '44px',
                minWidth: '44px',
                padding: '0 0.65rem',
                fontSize: '0.7rem',
                fontWeight: 700,
                borderRadius: '0.45rem',
                border: scaleMode === 'adaptive' ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid var(--border-light)',
                backgroundColor: scaleMode === 'adaptive' ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-deep)',
                color: scaleMode === 'adaptive' ? 'var(--primary-strong, var(--primary))' : 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'var(--transition-fast)'
              }}
            >
              <Activity size={12} />
              <span>{scaleMode === 'adaptive' ? 'Adaptif' : 'Linier'}</span>
            </button>

            {/* Chart View Toggle: Line/Area vs Bar */}
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-deep)', padding: '0.15rem', borderRadius: '0.45rem', border: '1px solid var(--border-light)' }}>
              <button
                type="button"
                onClick={() => setChartType('area')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.25rem',
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0 0.65rem',
                  fontSize: '0.7rem',
                  fontWeight: chartType === 'area' ? 700 : 500,
                  borderRadius: '0.35rem',
                  border: 'none',
                  backgroundColor: chartType === 'area' ? 'var(--primary)' : 'transparent',
                  color: chartType === 'area' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <TrendingUp size={12} />
                <span>Garis</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.25rem',
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0 0.65rem',
                  fontSize: '0.7rem',
                  fontWeight: chartType === 'bar' ? 700 : 500,
                  borderRadius: '0.35rem',
                  border: 'none',
                  backgroundColor: chartType === 'bar' ? 'var(--primary)' : 'transparent',
                  color: chartType === 'bar' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)'
                }}
              >
                <BarChart3 size={12} />
                <span>Batang</span>
              </button>
            </div>
          </div>
        </div>

        {/* Metric Focus & Legend Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.68rem', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.35rem' }}>
          {/* Metric Filter Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setMetricFocus('all')}
              style={{
                minHeight: '44px',
                minWidth: '44px',
                padding: '0 0.65rem',
                fontSize: '0.7rem',
                fontWeight: metricFocus === 'all' ? 700 : 500,
                borderRadius: '0.4rem',
                border: 'none',
                backgroundColor: metricFocus === 'all' ? 'var(--bg-deep)' : 'transparent',
                color: metricFocus === 'all' ? 'var(--text-primary)' : 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setMetricFocus('views')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.25rem',
                minHeight: '44px',
                minWidth: '44px',
                padding: '0 0.65rem',
                fontSize: '0.7rem',
                fontWeight: metricFocus === 'views' ? 700 : 500,
                borderRadius: '0.4rem',
                border: 'none',
                backgroundColor: metricFocus === 'views' ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                color: metricFocus === 'views' ? 'var(--primary-strong, #1d4ed8)' : 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#3b82f6' }} />
              Kunjungan
            </button>
            <button
              type="button"
              onClick={() => setMetricFocus('actions')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.25rem',
                minHeight: '44px',
                minWidth: '44px',
                padding: '0 0.65rem',
                fontSize: '0.7rem',
                fontWeight: metricFocus === 'actions' ? 700 : 500,
                borderRadius: '0.4rem',
                border: 'none',
                backgroundColor: metricFocus === 'actions' ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                color: metricFocus === 'actions' ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
              Aksi
            </button>
          </div>

          {/* Inline Active Day Metric Pill */}
          {trends.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.68rem', color: 'var(--text-primary)', backgroundColor: 'var(--bg-deep)', padding: '0.2rem 0.5rem', borderRadius: '0.35rem', border: '1px solid var(--border-light)' }}>
              {(metricFocus === 'all' || metricFocus === 'views') && (
                <span style={{ color: 'var(--primary-strong, #1d4ed8)' }}>
                  {(hoveredPointIndex !== null ? trends[hoveredPointIndex]?.store_views : trends[trends.length - 1]?.store_views) || 0} Kunjungan
                </span>
              )}
              {metricFocus === 'all' && <span style={{ color: 'var(--border-light)' }}>•</span>}
              {(metricFocus === 'all' || metricFocus === 'actions') && (
                <span style={{ color: 'var(--status-success-text, #047857)' }}>
                  {(hoveredPointIndex !== null ? (trends[hoveredPointIndex]?.total_actions ?? trends[hoveredPointIndex]?.wa_clicks) : (trends[trends.length - 1]?.total_actions ?? trends[trends.length - 1]?.wa_clicks)) || 0} Aksi
                </span>
              )}
            </div>
          )}
        </div>

        {/* Spike / Disparity Intelligent Notification Banner */}
        {peakInfo.isDisparityHigh && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.4rem',
              padding: '0.35rem 0.6rem',
              borderRadius: '0.5rem',
              backgroundColor: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.2)',
              marginBottom: '0.5rem',
              fontSize: '0.68rem',
              flexWrap: 'wrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-primary)' }}>
              <Sparkles size={11} style={{ color: 'var(--primary-strong, #1d4ed8)', flexShrink: 0 }} />
              <span>
                Puncak tertinggi <strong>{peakInfo.peakVal}</strong> ({peakInfo.peakRatio.toFixed(1)}x rata-rata).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setScaleMode(scaleMode === 'linear' ? 'adaptive' : 'linear')}
              style={{
                minHeight: '44px',
                minWidth: '44px',
                border: 'none',
                background: 'transparent',
                color: 'var(--primary-strong, var(--primary))',
                fontWeight: 700,
                fontSize: '0.72rem',
                cursor: 'pointer',
                padding: '0 0.35rem',
                textDecoration: 'underline',
                whiteSpace: 'nowrap'
              }}
            >
              {scaleMode === 'linear' ? 'Skala Adaptif' : 'Skala Normal'}
            </button>
          </div>
        )}

        {/* Standard Mobile Chart Container */}
        <div style={{ position: 'relative', width: '100%', height: '140px', minHeight: '140px' }}>
          {chartType === 'area' ? (
            /* Compact SVG Area & Curve Line Chart for Mobile */
            <svg
              className="analytics-plot"
              viewBox="-18 0 362 120"
              style={{ width: '100%', height: '100%', overflow: 'visible' }}
            >
              <defs>
                <linearGradient id="viewsGradientMobile" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="actionsGradientMobile" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
                <filter id="glowLineMobile" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#3b82f6" floodOpacity="0.3" />
                </filter>
              </defs>

              {/* Grid Lines & Y-Axis Labels */}
              {yGridTicks.map(tick => {
                const yPos = 10 + 82 - (getNormalizedRatio(tick) * 82);
                const isBase = tick === 0;
                return (
                  <g key={tick}>
                    <line
                      x1={20}
                      y1={yPos}
                      x2={326}
                      y2={yPos}
                      stroke={isBase ? 'var(--border-light)' : 'var(--border-light)'}
                      strokeDasharray={isBase ? 'none' : '3 3'}
                      strokeWidth={isBase ? 1.2 : 0.8}
                      strokeOpacity={isBase ? 0.85 : 0.5}
                    />
                    <text
                      x={13}
                      y={yPos + 3}
                      textAnchor="end"
                      fontSize="8"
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
                  {(metricFocus === 'all' || metricFocus === 'views') && (
                    <path
                      d={getAreaPath(viewsPoints, 92)}
                      fill="url(#viewsGradientMobile)"
                    />
                  )}
                  {(metricFocus === 'all' || metricFocus === 'actions') && (
                    <path
                      d={getAreaPath(actionsPoints, 92)}
                      fill="url(#actionsGradientMobile)"
                    />
                  )}
                  
                  {/* Lines */}
                  {(metricFocus === 'all' || metricFocus === 'views') && (
                    <path
                      d={getBezierPath(viewsPoints)}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      filter="url(#glowLineMobile)"
                    />
                  )}
                  {(metricFocus === 'all' || metricFocus === 'actions') && (
                    <path
                      d={getBezierPath(actionsPoints)}
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </>
              )}

              {/* Data Points & Touch Targets */}
              {trends.map((t, idx) => {
                const ptV = viewsPoints[idx];
                const ptA = actionsPoints[idx];
                const isHovered = hoveredPointIndex === idx;
                const isLatest = idx === trends.length - 1;
                const isPeak = peakInfo.isDisparityHigh && peakInfo.peakIndex === idx;
                if (!ptV || !ptA) return null;

                const showDateLabel = period === '7d' || showCompactDate(idx, trends.length, 340);
                const labelAnchor = idx === 0 ? 'start' : isLatest ? 'end' : 'middle';

                return (
                  <g key={t.date}>
                    {/* Hover vertical reference line */}
                    {isHovered && (
                      <line
                        x1={ptV.x}
                        y1={10}
                        x2={ptV.x}
                        y2={92}
                        stroke="var(--primary)"
                        strokeDasharray="2 2"
                        strokeWidth="1.2"
                        strokeOpacity={0.8}
                      />
                    )}

                    {/* Peak Beacon Halo (Mobile) */}
                    {isPeak && (
                      <circle
                        cx={ptV.x}
                        cy={ptV.y}
                        r="8"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="1.2"
                        strokeDasharray="2 2"
                        opacity="0.9"
                      />
                    )}

                    {/* Point circles */}
                    {(metricFocus === 'all' || metricFocus === 'views') && (
                      <circle
                        cx={ptV.x}
                        cy={ptV.y}
                        r={isHovered ? 5 : isPeak ? 4.5 : 3}
                        fill={isPeak ? '#f59e0b' : '#3b82f6'}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    )}
                    {(metricFocus === 'all' || metricFocus === 'actions') && (
                      <circle
                        cx={ptA.x}
                        cy={ptA.y}
                        r={isHovered ? 5 : 3}
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* X-Axis Date Label */}
                    {showDateLabel && (
                      <text
                        x={ptV.x}
                        y={110}
                        textAnchor={labelAnchor}
                        fontSize="8.5"
                        fill={isHovered ? 'var(--primary)' : isLatest ? 'var(--text-primary)' : 'var(--text-secondary)'}
                        fontWeight={isLatest || isHovered ? '700' : '500'}
                        fontFamily="inherit"
                      >
                        {formatMobileChartDate(t.date, period)}
                      </text>
                    )}

                    {/* Transparent touch/click trigger area */}
                    <rect
                      x={ptV.x - (306 / Math.max(1, trends.length)) / 2}
                      y={0}
                      width={306 / Math.max(1, trends.length)}
                      height={120}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredPointIndex(idx)}
                      onMouseLeave={() => setHoveredPointIndex(null)}
                      onClick={() => setHoveredPointIndex(hoveredPointIndex === idx ? null : idx)}
                    />
                  </g>
                );
              })}
            </svg>
          ) : (
            /* Bar Chart Visualization for Mobile */
            <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
              {/* Background Grid Lines */}
              <div style={{ position: 'absolute', top: '10px', left: '24px', right: '10px', bottom: '24px', pointerEvents: 'none' }}>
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
                        borderBottom: '1px dashed var(--border-light)',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <span style={{ position: 'absolute', right: '100%', marginRight: '5px', fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-secondary)', transform: 'translateY(50%)' }}>
                        {formatCompactNumber(tick)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Bars Row */}
              <div className="analytics-bars" data-period={period} style={{ display: 'flex', alignItems: 'flex-end', gap: '0.25rem', height: 'calc(100% - 24px)', paddingLeft: '24px', paddingRight: '10px' }}>
                {trends.map((t, idx) => {
                  const vHeight = t.store_views > 0
                    ? Math.max(3, Math.min(85, Math.round(getNormalizedRatio(t.store_views) * 85)))
                    : 0;
                  const actCount = t.total_actions ?? t.wa_clicks ?? 0;
                  const aHeight = actCount > 0
                    ? Math.max(3, Math.min(85, Math.round(getNormalizedRatio(actCount) * 85)))
                    : 0;
                  const isHovered = hoveredPointIndex === idx;
                  const isPeak = peakInfo.isDisparityHigh && peakInfo.peakIndex === idx;

                  return (
                    <div
                      key={t.date}
                      onMouseEnter={() => setHoveredPointIndex(idx)}
                      onMouseLeave={() => setHoveredPointIndex(null)}
                      onClick={() => setHoveredPointIndex(hoveredPointIndex === idx ? null : idx)}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        cursor: 'pointer',
                        position: 'relative'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', width: '100%', justifyContent: 'center' }}>
                        {/* Views Bar */}
                        {(metricFocus === 'all' || metricFocus === 'views') && (
                          <div
                            style={{
                              width: metricFocus === 'all' ? '45%' : '80%',
                              maxWidth: '14px',
                              height: `${vHeight}px`,
                              background: isPeak
                                ? 'linear-gradient(180deg, #fbbf24 0%, #d97706 100%)'
                                : isHovered
                                  ? 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)'
                                  : 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)',
                              borderRadius: '3px 3px 0 0',
                              transition: 'height 0.25s ease'
                            }}
                          />
                        )}
                        {/* Actions Bar */}
                        {(metricFocus === 'all' || metricFocus === 'actions') && (
                          <div
                            style={{
                              width: metricFocus === 'all' ? '45%' : '80%',
                              maxWidth: '14px',
                              height: `${aHeight}px`,
                              background: isHovered ? 'linear-gradient(180deg, #34d399 0%, #059669 100%)' : 'linear-gradient(180deg, #10b981 0%, #047857 100%)',
                              borderRadius: '3px 3px 0 0',
                              transition: 'height 0.25s ease'
                            }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Date Labels Row */}
              <div className="analytics-dates" style={{ display: 'flex', paddingLeft: '24px', paddingRight: '10px', height: '22px', alignItems: 'center' }}>
                {trends.map((t, idx) => {
                  const isLatest = idx === trends.length - 1;
                  const showDateLabel = showCompactDate(idx, trends.length, 340);
                  const isHovered = hoveredPointIndex === idx;

                  return (
                    <div key={t.date} style={{ flex: 1, textAlign: idx === 0 ? 'left' : isLatest ? 'right' : 'center' }}>
                      {showDateLabel && (
                        <span style={{ fontSize: '0.62rem', color: isHovered ? 'var(--primary)' : isLatest ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: isLatest || isHovered ? 700 : 500, whiteSpace: 'nowrap' }}>
                          {formatMobileChartDate(t.date, period)}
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
                top: '5px',
                left: `${Math.min(75, Math.max(25, ((hoveredPointIndex + 0.5) / Math.max(1, trends.length)) * 100))}%`,
                transform: 'translateX(-50%)',
                backgroundColor: 'rgba(15, 23, 42, 0.96)',
                color: '#ffffff',
                padding: '0.45rem 0.7rem',
                borderRadius: '0.5rem',
                fontSize: '0.7rem',
                zIndex: 30,
                boxShadow: '0 6px 16px -3px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.15)',
                pointerEvents: 'none',
                backdropFilter: 'blur(8px)',
                minWidth: '150px'
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: '0.2rem', color: '#f8fafc', borderBottom: '1px solid rgba(255,255,255,0.15)', paddingBottom: '0.15rem', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>{formatDetailedDate(trends[hoveredPointIndex].date)}</span>
                {peakInfo.isDisparityHigh && peakInfo.peakIndex === hoveredPointIndex && (
                  <span style={{ fontSize: '0.58rem', padding: '0.1rem 0.3rem', borderRadius: '3px', backgroundColor: 'rgba(245, 158, 11, 0.25)', color: '#fbbf24', fontWeight: 700 }}>
                    Puncak
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', margin: '0.15rem 0' }}>
                <span style={{ color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#3b82f6' }} />
                  Kunjungan:
                </span>
                <strong style={{ color: '#60a5fa', fontSize: '0.78rem' }}>{trends[hoveredPointIndex].store_views}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', margin: '0.15rem 0' }}>
                <span style={{ color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                  Total Aksi:
                </span>
                <strong style={{ color: '#34d399', fontSize: '0.78rem' }}>{trends[hoveredPointIndex].total_actions ?? trends[hoveredPointIndex].wa_clicks ?? 0}</strong>
              </div>
              {trends[hoveredPointIndex].store_views > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', margin: '0.15rem 0', paddingTop: '0.15rem', borderTop: '1px dashed rgba(255,255,255,0.1)' }}>
                  <span style={{ color: '#94a3b8', fontSize: '0.62rem' }}>Konversi Harian:</span>
                  <strong style={{ color: '#f59e0b', fontSize: '0.68rem' }}>
                    {(((trends[hoveredPointIndex].total_actions ?? trends[hoveredPointIndex].wa_clicks ?? 0) / trends[hoveredPointIndex].store_views) * 100).toFixed(1)}%
                  </strong>
                </div>
              )}
            </div>
          )}

          {/* Zero Data Indicator Watermark (when total store views in selected period is 0) */}
          {storeViews === 0 && (
            <div
              style={{
                position: 'absolute',
                top: '40%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                padding: '0.45rem 0.9rem',
                borderRadius: '20px',
                pointerEvents: 'none',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                zIndex: 10,
                maxWidth: '90%',
                textAlign: 'center'
              }}
            >
              <TrendingUp size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Menunggu Kunjungan Pertama • Bagikan link katalog Anda
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 4b. Mobile Traffic Sources & Funnel Cards */}
      <div className="analytics-sources" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Traffic Sources Breakdown Card */}
        <div
          className="glass-panel"
          style={{
            padding: '1.1rem 1.15rem',
            borderRadius: '0.85rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.8rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Globe size={15} style={{ color: 'var(--primary)' }} />
                <span>Sumber Trafik & Kampanye</span>
              </h3>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                Kanal kedatangan calon pembeli ke katalog Anda
              </span>
            </div>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '10px', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', border: '1px solid var(--border-light)' }}>
              {analyticsData?.traffic_sources?.length || 0} Kanal
            </span>
          </div>

          <div
            className="catavor-custom-scrollbar"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              maxHeight: '235px',
              overflowY: 'auto',
              paddingRight: '0.25rem'
            }}
          >
            {(analyticsData?.traffic_sources && analyticsData.traffic_sources.length > 0) ? (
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
                <div key={ts.source} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: col }} />
                      <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{ts.name}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span title={`Tayangan: ${ts.views.toLocaleString('id-ID')}`} style={{ color: 'var(--text-primary)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatMetricMobile(ts.views)}</span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>({ts.percentage.toFixed(0)}%)</span>
                      <span style={{ fontSize: '0.68rem', color: ts.conversion_rate_percent > 0 ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)', fontWeight: 700, backgroundColor: 'var(--bg-deep)', padding: '0.05rem 0.3rem', borderRadius: '4px' }}>
                        {ts.conversion_rate_percent.toFixed(0)}% CR
                      </span>
                    </div>
                  </div>
                  {/* Progress Bar */}
                  <div style={{ width: '100%', height: '5px', borderRadius: '3px', backgroundColor: 'var(--bg-deep)', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(4, Math.min(100, ts.percentage))}%`, height: '100%', backgroundColor: col, borderRadius: '3px' }} />
                  </div>
                </div>
              );
            })
            ) : (
              <div style={{ padding: '1rem 0.75rem', textAlign: 'center', fontSize: '0.74rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-deep)', borderRadius: '0.65rem', border: '1px dashed var(--border-light)' }}>
                Belum ada data sumber trafik &amp; rujukan pada periode ini.
              </div>
            )}
          </div>
        </div>

        {/* Mobile Conversion Funnel Card */}
        <div
          className="glass-panel"
          style={{
            padding: '1.1rem 1.15rem',
            borderRadius: '0.85rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem'
          }}
        >
          <div>
            <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Target size={15} style={{ color: '#10b981' }} />
              <span>Corong Konversi (Funnel)</span>
            </h3>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              Alur pengunjung melihat katalog hingga klik tindakan
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {/* Step 1: Kunjungan Toko */}
            <div style={{ padding: '0.5rem 0.75rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: 'rgba(59, 130, 246, 0.15)', color: 'var(--primary-strong, #1d4ed8)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800 }}>1</span>
                <div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>Kunjungan Katalog</span>
                  <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>Total Kunjungan Toko</span>
                </div>
              </div>
              <strong title={`Total: ${storeViews.toLocaleString('id-ID')}`} style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricMobile(storeViews)}</strong>
            </div>

            {/* Dropdown rate 1 -> 2 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', paddingLeft: '1.1rem', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
                {analyticsData?.funnel?.view_to_product_rate ? `${analyticsData.funnel.view_to_product_rate.toFixed(0)}%` : storeViews > 0 ? `${((productViews / storeViews) * 100).toFixed(0)}%` : '0%'}
              </span>
              <span>pengunjung lanjut lihat detail item</span>
            </div>

            {/* Step 2: Eksplorasi Produk */}
            <div style={{ padding: '0.5rem 0.75rem', borderRadius: '0.55rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: 'rgba(139, 92, 246, 0.15)', color: 'var(--primary-strong, #6d28d9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800 }}>2</span>
                <div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>Detail Item Dilihat</span>
                  <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>Eksplorasi Katalog</span>
                </div>
              </div>
              <strong title={`Total: ${productViews.toLocaleString('id-ID')}`} style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--primary-strong, #6d28d9)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricMobile(productViews)}</strong>
            </div>

            {/* Dropdown rate 2 -> 3 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', paddingLeft: '1.1rem', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              <span style={{ color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                {analyticsData?.funnel?.product_to_action_rate ? `${analyticsData.funnel.product_to_action_rate.toFixed(0)}%` : productViews > 0 ? `${((totalActions / productViews) * 100).toFixed(0)}%` : '0%'}
              </span>
              <span>lanjut klik aksi (WA, platform, rekber, video)</span>
            </div>

            {/* Step 3: Total Aksi Direct & Kontak (CTA Gabungan) */}
            <div
              title={`Gabungan klik Chat WA (${directWa}), Tautan Platform (${marketplaceClicks}), Rekber (${rekberClicks}), dan Video (${videoViews})`}
              style={{ padding: '0.5rem 0.75rem', borderRadius: '0.55rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: '#047857', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800, flexShrink: 0 }}>3</span>
                <div style={{ minWidth: 0 }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>Total Klik Direct &amp; Kontak</span>
                  <span style={{ fontSize: '0.62rem', color: 'var(--status-success-text, #047857)', fontWeight: 600, display: 'block' }}>Gabungan WA, Platform, Rekber &amp; Video</span>
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <strong title={`Total: ${totalActions.toLocaleString('id-ID')}`} style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--status-success-text, #047857)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricMobile(totalActions)}</strong>
                <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', display: 'block' }}>CR: {conversionRate.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Audience Geography & Devices Intelligence Section */}
      <div
        className="glass-panel"
        style={{
          padding: '1.1rem 1.15rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.9rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
          <div>
            <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Users size={15} style={{ color: '#3b82f6' }} />
              <span>Karakteristik & Asal Audiens</span>
            </h3>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              Distribusi perangkat, sistem operasi, peramban & kota asal
            </span>
          </div>
        </div>

        {/* Sub-grid of Audience Dimensions (Equal Height Clamped) */}
        {(() => {
          const locationsResult = aggregateTopNDimensions(
            analyticsData?.locations || [],
            5,
            'Kota Lainnya'
          );

          const browsersResult = aggregateTopNDimensions(
            analyticsData?.browsers || [],
            5,
            'Peramban Lainnya'
          );

          const devicesResult = aggregateTopNDimensions(
            analyticsData?.devices || [],
            3,
            'Perangkat Lainnya'
          );

          const allOs = analyticsData?.operating_systems || [];
          const visibleOs = isOsExpanded ? allOs : allOs.slice(0, 3);
          const remainingOsCount = Math.max(0, allOs.length - 3);

          const hourlyHeatmap =
            analyticsData?.hourly_heatmap && analyticsData.hourly_heatmap.length === 24
              ? analyticsData.hourly_heatmap
              : [];
          const hasHourlyTraffic = hourlyHeatmap.some((h) => (h.views || 0) > 0);
          const timeBands = computeHourlyTimeBands(hourlyHeatmap);

          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem' }}>
              {/* Card 1: Devices & OS Breakdown */}
              <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Smartphone size={14} style={{ color: '#3b82f6' }} />
                    <span>Perangkat &amp; Sistem Operasi</span>
                  </span>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
                    {devicesResult.totalItemsCount} perangkat
                  </span>
                </div>

                {/* Devices list */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {devicesResult.displayItems.length > 0 ? (
                    devicesResult.displayItems.map(dev => (
                      <div key={dev.dimension_value} style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                          <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{dev.name || dev.dimension_value}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ color: 'var(--text-secondary)' }}>{dev.views.toLocaleString('id-ID')} ({dev.percentage.toFixed(0)}%)</span>
                            {(dev.conversion_rate_percent || 0) > 0 && (
                              <span style={{ fontSize: '0.64rem', color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                                {(dev.conversion_rate_percent || 0).toFixed(0)}% CR
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ width: '100%', height: '4px', borderRadius: '2px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.max(4, Math.min(100, dev.percentage))}%`, height: '100%', backgroundColor: '#3b82f6', borderRadius: '2px' }} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', padding: '0.75rem 0', textAlign: 'center' }}>
                      Belum ada data perangkat pada periode ini.
                    </div>
                  )}
                </div>

                {/* Controlled OS chips */}
                {allOs.length > 0 && (
                  <div style={{ paddingTop: '0.4rem', borderTop: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        Sistem Operasi ({allOs.length})
                      </span>
                      {allOs.length > 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDimension({
                              type: 'operating_systems',
                              title: 'Sistem Operasi Pengunjung',
                              items: allOs
                            });
                            setDimensionSheetOpen(true);
                          }}
                          style={{
                            minHeight: '44px',
                            minWidth: '44px',
                            background: 'none',
                            border: 'none',
                            color: 'var(--primary-strong, #1d4ed8)',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: '0 0.35rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem'
                          }}
                        >
                          <span>Lihat Semua</span>
                          <ArrowUpRight size={11} />
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                      {visibleOs.map(os => (
                        <span key={os.dimension_value} style={{ fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: '6px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}>
                          <strong style={{ color: 'var(--text-primary)' }}>{os.name}</strong>: {os.percentage.toFixed(0)}%
                        </span>
                      ))}
                      {!isOsExpanded && remainingOsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setIsOsExpanded(true)}
                          style={{
                            minHeight: '44px',
                            minWidth: '44px',
                            fontSize: '0.72rem',
                            padding: '0 0.7rem',
                            borderRadius: '6px',
                            backgroundColor: 'rgba(59, 130, 246, 0.1)',
                            border: '1px solid rgba(59, 130, 246, 0.25)',
                            color: 'var(--primary-strong, #1d4ed8)',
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

              {/* Card 2: Browsers & In-App Social */}
              <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Globe size={14} style={{ color: '#10b981' }} />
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
                        setDimensionSheetOpen(true);
                      }}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--status-success-text, #047857)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      <span>Lihat ({browsersResult.totalItemsCount})</span>
                      <ArrowUpRight size={11} />
                    </button>
                  ) : (
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
                      {browsersResult.totalItemsCount} peramban
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {browsersResult.displayItems.length > 0 ? (
                    browsersResult.displayItems.map(br => {
                      const isInApp = br.dimension_value.includes('in-app') || br.name.toLowerCase().includes('in-app');
                      const isOthers = br.dimension_value === '__others__';
                      return (
                        <div
                          key={br.dimension_value}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.15rem',
                            cursor: isOthers ? 'pointer' : 'default'
                          }}
                          onClick={() => {
                            if (isOthers) {
                              setSelectedDimension({
                                type: 'browsers',
                                title: 'Peramban & Webview In-App Sosial',
                                items: analyticsData?.browsers || []
                              });
                              setDimensionSheetOpen(true);
                            }
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                            <span style={{ color: isOthers ? 'var(--status-success-text, #047857)' : 'var(--text-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <span>{br.name || br.dimension_value}</span>
                              {isInApp && (
                                <span style={{ fontSize: '0.58rem', padding: '0.05rem 0.3rem', borderRadius: '4px', backgroundColor: 'rgba(236, 72, 153, 0.15)', color: 'var(--status-danger-text, #be185d)', fontWeight: 700 }}>
                                  In-App
                                </span>
                              )}
                              {isOthers && <ArrowUpRight size={11} />}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{ color: 'var(--text-secondary)' }}>{br.views.toLocaleString('id-ID')} ({br.percentage.toFixed(0)}%)</span>
                              {(br.conversion_rate_percent || 0) > 0 && (
                                <span style={{ fontSize: '0.64rem', color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                                  {(br.conversion_rate_percent || 0).toFixed(0)}% CR
                                </span>
                              )}
                            </div>
                          </div>
                          <div style={{ width: '100%', height: '4px', borderRadius: '2px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(4, Math.min(100, br.percentage))}%`, height: '100%', backgroundColor: isInApp ? '#ec4899' : '#10b981', borderRadius: '2px' }} />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', padding: '0.75rem 0', textAlign: 'center' }}>
                      Belum ada data peramban pada periode ini.
                    </div>
                  )}
                </div>
              </div>

              {/* Card 3: Top Visitor Locations / Cities */}
              <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Compass size={14} style={{ color: '#f59e0b' }} />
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
                        setDimensionSheetOpen(true);
                      }}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--status-warning-text, #92400e)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.2rem'
                      }}
                    >
                      <span>Lihat ({locationsResult.totalItemsCount})</span>
                      <ArrowUpRight size={11} />
                    </button>
                  ) : (
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
                      Zero-PII Geo
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {locationsResult.displayItems.length > 0 ? (
                    locationsResult.displayItems.map(loc => {
                      const isOthers = loc.dimension_value === '__others__';
                      return (
                        <div
                          key={loc.dimension_value}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.15rem',
                            cursor: isOthers ? 'pointer' : 'default'
                          }}
                          onClick={() => {
                            if (isOthers) {
                              setSelectedDimension({
                                type: 'locations',
                                title: 'Asal Kota Pengunjung (Coarse Geo)',
                                items: analyticsData?.locations || []
                              });
                              setDimensionSheetOpen(true);
                            }
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                            <span style={{ color: isOthers ? 'var(--status-warning-text, #92400e)' : 'var(--text-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <span>{loc.name || loc.dimension_value}</span>
                              {isOthers && <ArrowUpRight size={11} />}
                            </span>
                            <span style={{ color: 'var(--text-secondary)' }}>{loc.views.toLocaleString('id-ID')} ({loc.percentage.toFixed(0)}%)</span>
                          </div>
                          <div style={{ width: '100%', height: '4px', borderRadius: '2px', backgroundColor: 'var(--border-light)', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(4, Math.min(100, loc.percentage))}%`, height: '100%', backgroundColor: '#f59e0b', borderRadius: '2px' }} />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', padding: '0.75rem 0', textAlign: 'center' }}>
                      Belum ada data kota pengunjung pada periode ini.
                    </div>
                  )}
                </div>
              </div>

              {/* Card 4: 24-Hour Peak Heatmap Card with Mobile Time-Band Toggle */}
              <div style={{ padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Clock size={14} style={{ color: '#8b5cf6' }} />
                    <span>Puncak Kunjungan ({analyticsData?.timezone_label || resolveTimezoneShortLabel(analyticsData?.timezone || 'Asia/Jakarta')})</span>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-card)', padding: '2px', borderRadius: '5px', border: '1px solid var(--border-light)' }}>
                    <button
                      type="button"
                      onClick={() => setHeatmapViewMode('24h')}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0 0.55rem',
                        fontSize: '0.68rem',
                        fontWeight: heatmapViewMode === '24h' ? 700 : 500,
                        border: 'none',
                        borderRadius: '4px',
                        backgroundColor: heatmapViewMode === '24h' ? 'rgba(139, 92, 246, 0.14)' : 'transparent',
                        color: heatmapViewMode === '24h' ? 'var(--primary-strong, #6d28d9)' : 'var(--text-secondary)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      24 Jam
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeatmapViewMode('time_bands')}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0 0.55rem',
                        fontSize: '0.68rem',
                        fontWeight: heatmapViewMode === 'time_bands' ? 700 : 500,
                        border: 'none',
                        borderRadius: '4px',
                        backgroundColor: heatmapViewMode === 'time_bands' ? 'rgba(139, 92, 246, 0.14)' : 'transparent',
                        color: heatmapViewMode === 'time_bands' ? 'var(--primary-strong, #6d28d9)' : 'var(--text-secondary)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      4 Blok
                    </button>
                  </div>
                </div>

                {!hasHourlyTraffic ? (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', padding: '0.75rem 0', textAlign: 'center' }}>
                    Belum ada data distribusi jam sibuk pengunjung pada periode ini.
                  </div>
                ) : heatmapViewMode === '24h' ? (
                  <>
                    {/* 24 bars mini spark-heatmap */}
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '52px', paddingTop: '0.3rem' }}>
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
                              backgroundColor: isPeakHour ? '#8b5cf6' : hPoint.views > 0 ? 'rgba(139, 92, 246, 0.45)' : 'var(--border-light)',
                              borderRadius: '2px 2px 0 0',
                              transition: 'height 0.2s ease',
                              cursor: 'pointer'
                            }}
                          />
                        );
                      })}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', color: 'var(--text-secondary)' }}>
                      <span>00:00</span>
                      <span>06:00</span>
                      <span>12:00</span>
                      <span>18:00</span>
                      <span>23:00</span>
                    </div>
                  </>
                ) : (
                  /* 4 Ergonomic Time-Bands */
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem', paddingTop: '0.2rem' }}>
                    {timeBands.bands.map((band) => (
                      <div
                        key={band.key}
                        style={{
                          padding: '0.45rem 0.55rem',
                          borderRadius: '0.45rem',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.15rem'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem' }}>
                          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{band.label}</span>
                          <span style={{ color: '#8b5cf6', fontWeight: 800 }}>{band.percentage.toFixed(0)}%</span>
                        </div>
                        <div style={{ fontSize: '0.62rem', color: 'var(--text-secondary)' }}>
                          {band.range} • {band.views.toLocaleString('id-ID')} tayangan
                        </div>
                        <div style={{ width: '100%', height: '4px', borderRadius: '2px', backgroundColor: 'var(--border-light)', overflow: 'hidden', marginTop: '0.15rem' }}>
                          <div style={{ width: `${Math.max(4, Math.min(100, band.percentage))}%`, height: '100%', backgroundColor: '#8b5cf6', borderRadius: '2px' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Real-time Live Visitors Feed with Event Type Filter */}
        {analyticsData?.recent_visitors && analyticsData.recent_visitors.length > 0 && (
          <div style={{ marginTop: '0.5rem', padding: '0.85rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Radio size={14} style={{ color: '#10b981' }} />
                <span>Aktivitas Pengunjung (Live)</span>
              </span>
              <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '10px', backgroundColor: 'rgba(16, 185, 129, 0.15)', color: 'var(--status-success-text, #047857)', fontWeight: 700 }}>
                Live Buffer
              </span>
            </div>

            {/* In-Stream Quick Filter Scrollable Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', overflowX: 'auto', paddingBottom: '0.2rem' }}>
              {[
                { key: 'all', label: `Semua (${analyticsData.recent_visitors.length})` },
                { key: 'store_view', label: 'Katalog' },
                { key: 'product_view', label: 'Item' },
                { key: 'action_wa', label: 'WhatsApp' },
                { key: 'rekber_click', label: 'Rekber' }
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setLiveEventFilter(f.key as any)}
                  style={{
                    minHeight: '44px',
                    minWidth: '44px',
                    padding: '0 0.7rem',
                    borderRadius: '0.45rem',
                    border: `1px solid ${liveEventFilter === f.key ? '#10b981' : 'var(--border-light)'}`,
                    backgroundColor: liveEventFilter === f.key ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-card)',
                    color: liveEventFilter === f.key ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
                    fontSize: '0.72rem',
                    fontWeight: liveEventFilter === f.key ? 700 : 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="catavor-custom-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '180px', overflowY: 'auto', paddingRight: '0.2rem' }}>
              {analyticsData.recent_visitors
                .filter(rv => {
                  if (liveEventFilter === 'all') return true;
                  if (liveEventFilter === 'action_wa') return rv.event === 'action_wa' || rv.event === 'direct_wa_click';
                  return rv.event === liveEventFilter;
                })
                .slice(0, 20)
                .map(rv => (
                  <div key={rv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0.55rem', borderRadius: '0.45rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', fontSize: '0.72rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: rv.event.includes('click') || rv.event.includes('action') ? '#10b981' : '#3b82f6', flexShrink: 0 }} />
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                          {rv.event === 'store_view' ? 'Melihat Beranda Katalog' :
                           rv.event === 'product_view' ? `Melihat Item ${rv.product_name || ''}` :
                           rv.event === 'direct_wa_click' || rv.event === 'action_wa' ? `Klik Chat WhatsApp ${rv.product_name ? `(${rv.product_name})` : ''}` :
                           rv.event === 'rekber_click' ? `Klik Rekber Syariah ${rv.product_name ? `(${rv.product_name})` : ''}` :
                           rv.event === 'marketplace_click' ? `Klik Marketplace ${rv.product_name ? `(${rv.product_name})` : ''}` :
                           rv.event === 'video_view' ? `Menonton Video Demo` : rv.event}
                        </strong>
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', display: 'block' }}>
                          {rv.device_type} • {rv.browser || rv.os} • {rv.city} • via {rv.source}
                        </span>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap', marginLeft: '0.5rem' }}>
                      {rv.time_ago}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* 5. Product Type Filter Tabs & Top Performing Products */}
      <div
        className="glass-panel"
        style={{
          padding: '1.1rem 1.15rem',
          borderRadius: '0.85rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
          <div>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Performa Item per Tipe Katalog
            </h3>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              {totalItems} item ditemukan • Urutkan dan telusuri konversi aksi
            </span>
          </div>

          {/* Search & Sort Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: isMobile ? '100%' : 'auto', flexWrap: 'wrap' }}>
            {/* Search Box */}
            <div style={{ position: 'relative', flex: 1, minWidth: '160px' }}>
              <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                aria-label="Cari nama atau kategori item"
                placeholder="Cari nama, kelas..."
                value={productSearch}
                onChange={e => {
                  setProductSearch(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0.45rem 2.2rem 0.45rem 2rem',
                  fontSize: '0.8rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setProductSearch('');
                    setCurrentPage(1);
                  }}
                  style={{
                    position: 'absolute',
                    right: '0.5rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Standard Dropdown Modal Trigger Button */}
            <button
              type="button"
              onClick={() => setShowSortModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                minHeight: '44px',
                padding: '0.45rem 0.85rem',
                fontSize: '0.74rem',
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
              <ArrowUpDown size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <span>{sortOptions.find(o => o.id === productSort)?.label || 'Terbanyak Dilihat'}</span>
              <ChevronDown size={12} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            </button>
          </div>
        </div>

        {/* Product Type Switcher Pills - only shown if store has multiple catalog types */}
        {distinctTypesCount > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              overflowX: 'auto',
              paddingBottom: '0.35rem',
              scrollbarWidth: 'none'
            }}
          >
            {productTypeTabs
              .filter(tab => tab.key === 'all' || (productTypeCounts[tab.key] ?? 0) > 0)
              .map(tab => {
                const TabIcon = tab.icon;
                const isSelected = selectedProductType === tab.key;
                const count = productTypeCounts[tab.key] ?? 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setSelectedProductType(tab.key);
                      setCurrentPage(1);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.35rem 0.8rem',
                      fontSize: '0.74rem',
                      fontWeight: isSelected ? 700 : 500,
                      borderRadius: '20px',
                      border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: isSelected ? 'var(--primary)' : 'var(--bg-deep)',
                      color: isSelected ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    <TabIcon size={13} />
                    <span>{tab.label}</span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        padding: '0.05rem 0.35rem',
                        borderRadius: '10px',
                        backgroundColor: isSelected ? 'rgba(0,0,0,0.16)' : 'var(--bg-card)',
                        color: isSelected ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                        fontWeight: 700
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
          </div>
        )}

        {/* Top Products Table / Card List */}
        {filteredProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-secondary)', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
            <PackageSearch size={28} style={{ opacity: 0.4 }} />
            <span>Tidak ada produk yang cocok dengan pencarian atau filter ini.</span>
            {(productSearch || selectedProductType !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setProductSearch('');
                  setSelectedProductType('all');
                  setCurrentPage(1);
                }}
                style={{
                  padding: '0.3rem 0.75rem',
                  fontSize: '0.72rem',
                  borderRadius: '0.45rem',
                  border: '1px solid var(--primary)',
                  backgroundColor: 'var(--primary-glow)',
                  color: 'var(--primary)',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {paginatedProducts.map((prod, index) => {
              const globalIndex = startIndex + index;
              const itemActions = prod.total_actions_count ?? prod.wa_clicks_count ?? 0;
              const ctr = prod.conversion_rate_percent ?? 0;

              return (
                <div
                  key={prod.id}
                  onClick={() => onViewProduct?.(prod.id)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem',
                    padding: '0.8rem 0.95rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    cursor: onViewProduct ? 'pointer' : 'default',
                    transition: 'var(--transition-fast)'
                  }}
                >
                  {/* Top Section: Rank, Image, Title & Conversion Badge */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                      {/* Rank Badge */}
                      <div
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '6px',
                          backgroundColor: globalIndex < 3 ? 'var(--primary-glow)' : 'var(--bg-card)',
                          color: globalIndex < 3 ? 'var(--primary)' : 'var(--text-secondary)',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          flexShrink: 0
                        }}
                      >
                        #{globalIndex + 1}
                      </div>

                      {/* Thumbnail */}
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          style={{ width: '38px', height: '38px', borderRadius: '0.45rem', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-light)' }}
                        />
                      ) : (
                        <div style={{ width: '38px', height: '38px', borderRadius: '0.45rem', backgroundColor: 'var(--bg-card)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexShrink: 0, border: '1px solid var(--border-light)' }}>
                          <ShoppingBag size={16} />
                        </div>
                      )}

                      {/* Title & Price */}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {prod.name}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 700 }}>
                          {formatPrice(prod.price)}
                        </span>
                      </div>
                    </div>

                    {/* Conversion Badge */}
                    <div style={{ flexShrink: 0 }}>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: ctr >= 5 ? '#10b981' : ctr >= 2 ? 'var(--primary)' : '#f59e0b',
                          backgroundColor: ctr >= 5 ? 'rgba(16, 185, 129, 0.12)' : ctr >= 2 ? 'var(--primary-glow)' : 'rgba(245, 158, 11, 0.12)',
                          border: ctr >= 5 ? '1px solid rgba(16, 185, 129, 0.3)' : ctr >= 2 ? '1px solid var(--border-light)' : '1px solid rgba(245, 158, 11, 0.3)',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '20px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <Target size={11} />
                        <span>{ctr.toFixed(1)}%</span>
                      </span>
                    </div>
                  </div>

                  {/* Bottom Section: Category Tag + Metrics Stats */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap', paddingTop: '0.4rem', borderTop: '1px solid var(--border-light)' }}>
                    {/* Category badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {prod.class ? (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            color: 'var(--text-secondary)',
                            backgroundColor: 'var(--bg-card)',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '5px',
                            border: '1px solid var(--border-light)',
                            fontWeight: 500
                          }}
                        >
                          {prod.class}
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>Umum</span>
                      )}
                    </div>

                    {/* Metrics: Views & Actions */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.7rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-card)', padding: '0.15rem 0.45rem', borderRadius: '5px', border: '1px solid var(--border-light)' }}>
                        <Eye size={11} style={{ color: '#3b82f6' }} />
                        <span title={`Tayangan: ${prod.view_count.toLocaleString('id-ID')}`} style={{ fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{formatMetricMobile(prod.view_count)}</span>
                        <span>views</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-card)', padding: '0.15rem 0.45rem', borderRadius: '5px', border: '1px solid var(--border-light)' }}>
                        <Zap size={11} style={{ color: '#10b981' }} />
                        <span title={`Aksi: ${itemActions.toLocaleString('id-ID')}`} style={{ fontWeight: 700, color: '#10b981', fontVariantNumeric: 'tabular-nums' }}>{formatMetricMobile(itemActions)}</span>
                        <span>aksi</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Pagination Controls */}
            {totalItems > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                  paddingTop: '0.85rem',
                  borderTop: '1px solid var(--border-light)',
                  marginTop: '0.5rem',
                  width: '100%'
                }}
              >
                {/* Baris 1: Informasi Ringkasan & Kontrol Jumlah Baris */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    width: '100%'
                  }}
                >
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                    Menampilkan <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{startIndex + 1}–{endIndex}</strong> dari <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{totalItems}</strong> item
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Tampil:</span>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '2px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)'
                      }}
                    >
                      {[10, 25, 50].map(sz => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            setPageSize(sz);
                            setCurrentPage(1);
                          }}
                          style={{
                            padding: '0.18rem 0.45rem',
                            fontSize: '0.68rem',
                            fontWeight: pageSize === sz ? 800 : 500,
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: pageSize === sz ? 'var(--primary)' : 'transparent',
                            color: pageSize === sz ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Baris 2: Tombol Navigasi Halaman (Hanya muncul jika lebih dari 1 halaman) */}
                {totalPages > 1 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                      width: '100%'
                    }}
                  >
                    {/* Tombol Sebelumnya */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      {totalPages > 2 && (
                        <button
                          type="button"
                          onClick={() => setCurrentPage(1)}
                          disabled={validCurrentPage <= 1}
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '0.5rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            color: validCurrentPage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                            cursor: validCurrentPage <= 1 ? 'not-allowed' : 'pointer',
                            opacity: validCurrentPage <= 1 ? 0.35 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.15s ease'
                          }}
                          title="Halaman Pertama"
                        >
                          <ChevronsLeft size={14} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={validCurrentPage <= 1}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          height: '32px',
                          padding: '0 0.65rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: validCurrentPage <= 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: validCurrentPage <= 1 ? 'not-allowed' : 'pointer',
                          opacity: validCurrentPage <= 1 ? 0.35 : 1,
                          transition: 'all 0.15s ease'
                        }}
                        title="Halaman Sebelumnya"
                      >
                        <ChevronLeft size={14} />
                        <span>Prev</span>
                      </button>
                    </div>

                    {/* Indikator Halaman Terpilih */}
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0.25rem 0.65rem',
                        borderRadius: '0.5rem',
                        backgroundColor: 'var(--primary-glow)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--primary)',
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        letterSpacing: '0.02em',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <span>Hal {validCurrentPage}</span>
                      <span style={{ opacity: 0.5, margin: '0 0.25rem' }}>/</span>
                      <span>{totalPages}</span>
                    </div>

                    {/* Tombol Berikutnya */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <button
                        type="button"
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={validCurrentPage >= totalPages}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          height: '32px',
                          padding: '0 0.65rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: validCurrentPage >= totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: validCurrentPage >= totalPages ? 'not-allowed' : 'pointer',
                          opacity: validCurrentPage >= totalPages ? 0.35 : 1,
                          transition: 'all 0.15s ease'
                        }}
                        title="Halaman Berikutnya"
                      >
                        <span>Next</span>
                        <ChevronRight size={14} />
                      </button>

                      {totalPages > 2 && (
                        <button
                          type="button"
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={validCurrentPage >= totalPages}
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '0.5rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-deep)',
                            color: validCurrentPage >= totalPages ? 'var(--text-muted)' : 'var(--text-primary)',
                            cursor: validCurrentPage >= totalPages ? 'not-allowed' : 'pointer',
                            opacity: validCurrentPage >= totalPages ? 0.35 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.15s ease'
                          }}
                          title="Halaman Terakhir"
                        >
                          <ChevronsRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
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
            padding: '1.1rem 1.15rem',
            borderRadius: '0.85rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Lightbulb size={16} style={{ color: 'var(--primary)' }} />
            <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Wawasan & Rekomendasi Pintar
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {analyticsData.insights.map((ins, i) => (
              <div
                key={i}
                style={{
                  padding: '0.75rem 0.85rem',
                  borderRadius: '0.65rem',
                  backgroundColor: ins.type === 'success' ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-deep)',
                  border: ins.type === 'success' ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid var(--border-light)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem'
                }}
              >
                {ins.type === 'success' ? (
                  <CheckCircle2 size={16} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                ) : (
                  <AlertCircle size={16} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
                )}
                <div>
                  <h4 style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.15rem 0' }}>
                    {ins.title}
                  </h4>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                    {ins.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LUXURY MOBILE BOTTOM SHEET: SORT OPTIONS MODAL PICKER */}
      {showSortModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="bottom-sheet-backdrop" 
          style={{ zIndex: 12000 }}
          onClick={() => {
            setShowSortModal(false);
            setSheetDragY(0);
          }}
        >
          <div 
            className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`} 
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'var(--bg-card, #ffffff)',
              background: 'var(--bg-card, #ffffff)',
              transform: `translateY(${Math.max(0, sheetDragY)}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            {/* Smooth Drag Handle Area (Touch & Mouse Drag to Dismiss) */}
            <div 
              className="bottom-sheet-handle-bar"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleSheetDragEnd}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={handleSheetDragEnd}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header with Drag Listeners */}
            <div 
              className="bottom-sheet-header"
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleSheetDragEnd}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={handleSheetDragEnd}
            >
              <div className="bottom-sheet-title-box">
                <ArrowUpDown size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <h3 className="bottom-sheet-title">Urutkan Performa Item</h3>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="bottom-sheet-scrollable-body" style={{ maxHeight: '60vh' }}>
              {sortOptions.map((opt) => {
                const isSelected = productSort === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`bottom-sheet-item ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      setProductSort(opt.id as any);
                      setCurrentPage(1);
                      setShowSortModal(false);
                      setSheetDragY(0);
                    }}
                  >
                    <div className="bottom-sheet-item-left">
                      <div className="bottom-sheet-item-col">
                        <span className="bottom-sheet-item-name">
                          {opt.label}
                        </span>
                        {opt.desc && (
                          <span className="bottom-sheet-item-desc">{opt.desc}</span>
                        )}
                      </div>
                    </div>
                    <div className={`bottom-sheet-radio ${isSelected ? 'selected' : ''}`}>
                      {isSelected && (
                        <Check size={12} strokeWidth={3.5} style={{ display: 'block', margin: 'auto' }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Export Analytics Bottom Sheet Modal */}
      {showExportModal && typeof document !== 'undefined' && createPortal(
        <div
          className="bottom-sheet-backdrop"
          style={{
            zIndex: 12000,
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onClick={() => {
            setShowExportModal(false);
            setSheetDragY(0);
          }}
        >
          <div
            className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`}
            style={{
              backgroundColor: 'var(--bg-card, #ffffff)',
              background: 'var(--bg-card, #ffffff)',
              borderTop: '1px solid var(--border-light)',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              padding: '0.65rem 1.15rem max(1.5rem, env(safe-area-inset-bottom))',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 -12px 48px rgba(0, 0, 0, 0.6)',
              width: '100%',
              boxSizing: 'border-box',
              overflow: 'hidden',
              transform: `translateY(${Math.max(0, sheetDragY)}px)`,
              transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Drag Handle Bar */}
            <div 
              className="bottom-sheet-handle-bar"
              style={{ touchAction: 'none' }}
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleSheetDragEnd}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={handleSheetDragEnd}
            >
              <div className="bottom-sheet-handle" />
            </div>

            {/* Header */}
            <div
              className="bottom-sheet-header"
              style={{ padding: '0.2rem 0 0.75rem', touchAction: 'none', flexShrink: 0 }}
              onTouchStart={(e) => handleSheetDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleSheetDragMove(e.touches[0].clientY)}
              onTouchEnd={handleSheetDragEnd}
              onMouseDown={(e) => handleSheetDragStart(e.clientY)}
              onMouseMove={(e) => handleSheetDragMove(e.clientY)}
              onMouseUp={handleSheetDragEnd}
            >
              <div className="bottom-sheet-title-box">
                <div style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(59, 130, 246, 0.12)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#3b82f6',
                  flexShrink: 0
                }}>
                  <Download size={18} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 className="bottom-sheet-title" style={{ fontSize: '0.98rem' }}>Ekspor Laporan Analitika (CSV)</h3>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', display: 'block', marginTop: '1px' }}>
                    Unduh data performa & konversi katalog
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div
              className="bottom-sheet-scrollable-body"
              style={{
                flex: 1,
                minHeight: 0,
                padding: '0.85rem 0.15rem 0.85rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.1rem',
                overflowY: 'auto',
                overscrollBehavior: 'contain'
              }}
            >
              {/* Option 1: Rentang Waktu */}
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem' }}>
                  1. Pilih Rentang Waktu
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.55rem' }}>
                  {[
                    { key: 'all', label: 'All-Time (Semua)', sub: 'Seluruh riwayat toko' },
                    { key: '90d', label: '90 Hari', sub: '3 bulan terakhir' },
                    { key: '30d', label: '30 Hari', sub: '1 bulan terakhir' },
                    { key: '7d', label: '7 Hari', sub: '1 minggu terakhir' }
                  ].map((pOpt) => {
                    const isSelected = exportPeriod === pOpt.key;
                    return (
                      <div
                        key={pOpt.key}
                        onClick={() => setExportPeriod(pOpt.key as any)}
                        style={{
                          padding: '0.7rem 0.8rem',
                          borderRadius: '0.65rem',
                          border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.15rem' }}>
                          <span style={{ fontSize: '0.76rem', fontWeight: isSelected ? 800 : 700, color: isSelected ? 'var(--primary)' : 'var(--text-primary)' }}>
                            {pOpt.label}
                          </span>
                          {isSelected && <Check size={13} style={{ color: 'var(--primary)' }} />}
                        </div>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', display: 'block' }}>{pOpt.sub}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Option 2: Format & Cakupan Data */}
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block', marginBottom: '0.5rem' }}>
                  2. Pilih Format & Cakupan Data
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {[
                    { key: 'package', title: 'Paket Lengkap Semua Data (.ZIP)', desc: 'Arsip ZIP berisi 5 berkas CSV modular lengkap beserta Ringkasan Eksekutif.' },
                    { key: 'daily', title: 'Tren Kunjungan & Interaksi Harian (.CSV)', desc: 'Pengunjung unik, tayangan toko & produk, pantulan, klik kontak, dan CTR.' },
                    { key: 'products', title: 'Rincian Performa Katalog Item (.CSV)', desc: 'Nama item, tipe katalog, harga, views, klik WA/Marketplace/Rekber, & konversi.' },
                    { key: 'traffic_sources', title: 'Sumber Trafik & Saluran Rujukan (.CSV)', desc: 'Kanal pengunjung (IG, TikTok, WhatsApp, Google Search, Direct) & CTR.' },
                    { key: 'audience', title: 'Demografi & Teknologi Audiens (.CSV)', desc: 'Distribusi perangkat, sistem operasi, browser, kota/lokasi, & kampanye.' },
                    { key: 'hourly', title: 'Peta Distribusi Jam Sibuk 24 Jam (.CSV)', desc: 'Pola waktu kunjungan per jam (00:00 - 23:00) untuk efektivitas promosi.' }
                  ].map((tOpt) => {
                    const isSelected = exportType === tOpt.key;
                    return (
                      <div
                        key={tOpt.key}
                        onClick={() => setExportType(tOpt.key as any)}
                        style={{
                          padding: '0.75rem 0.85rem',
                          borderRadius: '0.65rem',
                          border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                          backgroundColor: isSelected ? 'var(--primary-glow)' : 'var(--bg-deep)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.65rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.15rem' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: isSelected ? 800 : 700, color: isSelected ? 'var(--primary)' : 'var(--text-primary)' }}>
                              {tOpt.title}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.67rem', color: 'var(--text-secondary)', display: 'block', lineHeight: 1.35 }}>
                            {tOpt.desc}
                          </span>
                        </div>
                        <div
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            border: isSelected ? '2px solid var(--primary)' : '2px solid var(--border-light)',
                            backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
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
                    padding: '0.7rem 0.85rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.65rem'
                  }}
                >
                  <input
                    type="checkbox"
                    id="mobile-apply-filters-cb"
                    checked={applyActiveFilters}
                    onChange={(e) => setApplyActiveFilters(e.target.checked)}
                    style={{
                      width: '18px',
                      height: '18px',
                      accentColor: 'var(--primary)',
                      marginTop: '2px',
                      cursor: 'pointer'
                    }}
                  />
                  <label htmlFor="mobile-apply-filters-cb" style={{ fontSize: '0.72rem', color: 'var(--text-primary)', lineHeight: 1.35, cursor: 'pointer' }}>
                    <strong>Terapkan filter katalog aktif saat ini:</strong> Ekspor hanya item tipe{' '}
                    <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
                      {selectedProductType === 'all' ? 'Semua Tipe' : selectedProductType}
                    </span>
                    {debouncedSearch ? (
                      <>
                        {' '}dan kata kunci <span style={{ color: 'var(--primary)', fontWeight: 700 }}>"{debouncedSearch}"</span>
                      </>
                    ) : ''}
                    {' '}(Urut: <strong>{productSort}</strong>).
                  </label>
                </div>
              )}

              {/* Error Alert if any */}
              {exportError && (
                <div
                  style={{
                    padding: '0.65rem 0.8rem',
                    borderRadius: '0.65rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <AlertCircle size={16} style={{ color: '#ef4444', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.72rem', color: '#ef4444', lineHeight: 1.35 }}>
                    {exportError}
                  </span>
                </div>
              )}

              {/* Callout */}
              <div style={{
                padding: '0.65rem 0.8rem',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <CheckCircle2 size={16} style={{ color: '#10b981', flexShrink: 0 }} />
                <span style={{ fontSize: '0.7rem', color: 'var(--text-primary)', lineHeight: 1.35 }}>
                  Dilengkapi <strong>UTF-8 BOM</strong> & sanitasi RFC 4180 untuk kompatibilitas penuh Excel & Google Sheets.
                </span>
              </div>
            </div>

            {/* Sticky Action Buttons Footer */}
            <div style={{ display: 'flex', gap: '0.6rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-light)', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => {
                  setShowExportModal(false);
                  setSheetDragY(0);
                }}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0.75rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  borderRadius: '0.65rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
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
                  flex: 2,
                  minHeight: '44px',
                  padding: '0.75rem',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  cursor: isExportingCsv ? 'not-allowed' : 'pointer',
                  opacity: isExportingCsv ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  boxShadow: '0 4px 14px var(--primary-glow)'
                }}
              >
                <Download size={15} className={isExportingCsv ? 'animate-spin' : ''} />
                <span>{isExportingCsv ? 'Mengunduh...' : exportType === 'package' ? 'Unduh Paket ZIP' : 'Unduh Berkas CSV'}</span>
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

      {/* Scalable Dimension Bottom Sheet */}
      {selectedDimension && (
        <MobileDimensionSheet
          isOpen={dimensionSheetOpen}
          onClose={() => setDimensionSheetOpen(false)}
          title={selectedDimension.title}
          dimensionType={selectedDimension.type}
          items={selectedDimension.items}
          totalViews={storeViews}
        />
      )}
    </div>
  );
};
