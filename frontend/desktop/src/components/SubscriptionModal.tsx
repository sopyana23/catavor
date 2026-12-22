import { useCheckoutProof } from '../../../shared/subscription/useCheckoutProof';
import { useCheckoutStart } from '../../../shared/navigation/useCheckoutStart';
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { buildCouponInputProps } from '../../../shared/coupon/couponInputProps';
import { normalizeQuickWANumber, applyPhoneInputWithCaret, formatPhoneInputText } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { 
  Check, 
  X, 
  Sparkles, 
  Crown, 
  HardDrive, 
  Package, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight,
  ChevronLeft,
  CreditCard,
  QrCode,
  Copy,
  Upload,
  Receipt,
  FileText,
  Zap,
  Calendar,
  RotateCcw,
  Archive,
  ShieldAlert,
  ExternalLink,
  RefreshCw,
  Settings2,
  Tag,
  Building2,
  Eye,
  AlertCircle,
  XCircle,
  Info,
  Lock
} from 'lucide-react';
import { ProofLightbox } from './ProofLightbox';
import { useModalBackHandler } from '../utils/navigation';
import { AuthenticatedProofImage } from '../../../shared/finance/AuthenticatedProofImage';
import { SubscriptionPendingStatusCard } from '../../../shared/finance/SubscriptionPendingStatusCard';
import { isDarkThemeName, useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme';
import { getPlanFeaturesList, resolvePlanHighlight, resolvePlanPricing, resolveSubscriptionSubViewFromLocation, type DynamicSubscriptionPlan } from '../../../shared/subscription/planHelpers';
import { PlanPriceDisplay } from '../../../shared/subscription/PlanPricingBadge';
import {
  fetchPublicAulaaMethods,
  isGatewayOrderSessionMissing,
  manualMethodNeedsUniqueCode,
  pickFallbackAulaaChannel,
  resolveAvailableAulaaCategories,
  resolveAvailableManualMethods,
  resolveEffectiveCheckoutFamily,
  buildGatewayIssueCopy,
  resolveEnabledPaymentFamilies,
  resolveOrderPaymentModeForManual,
  type ActiveCheckoutFamily,
  type AulaaGatewayReadinessStatus,
  type AulaaMethodOption,
  type ManualMethodId,
} from '../../../shared/finance/checkoutPaymentUtils';
import { CombinedPaymentMethodPicker } from '../../../shared/finance/PaymentChannelSelectors';
import {
  GatewayDisruptionPanel,
  GatewayProcessingStepperCard,
  GatewaySyncFeedbackBanner,
  UninitializedGatewayOrderNotice,
  type GatewayDisruptionState,
  type GatewayFlowPhase,
  type GatewaySyncFeedback,
} from '../../../shared/finance/GatewayCheckoutExperience';
import { ManualPaymentDestinationBox } from '../../../shared/finance/ManualPaymentDestinationBox';
import { downloadManualQrisPoster } from '../../../shared/finance/qrisPosterDownload';
import { resolveManualQrisDisplayData } from '../../../shared/finance/qrisPosterTemplate';

import { resolveProofImageUrl } from '../utils/proofImageUrl';

export interface SubscriptionPlanData extends DynamicSubscriptionPlan {
  id: number;
  badge_label: string;
  description: string;
  price_annual: number;
}

export interface StoreQuotaData {
  store_id: number;
  store_slug: string;
  store_title: string;
  plan: SubscriptionPlanData;
  next_plan?: SubscriptionPlanData | null;
  plan_status: string;
  plan_expires_at?: string | null;
  grace_period_until?: string | null;
  days_remaining: number;
  is_in_grace_period: boolean;
  remaining_credit_amount?: number;
  pending_order?: any;
  active_items_count: number;
  archived_items_count: number;
  max_items: number;
  storage_used_bytes: number;
  storage_limit_bytes: number;
  storage_usage_percent: number;
  items_usage_percent: number;
  is_storage_over_limit: boolean;
  is_items_over_limit: boolean;
  custom_domain?: string | null;
  custom_domain_status: string;
  // Aliases for compatibility
  plan_name?: string;
  max_active_products?: number;
  active_products_count?: number;
  archived_products_count?: number;
  max_images_per_product?: number;
}

export interface SubscriptionModalProps {
  isOpen?: boolean;
  initialPlan?: 'pro_business';
  onClose?: () => void;
  onBack?: () => void;
  isPage?: boolean;
  quota?: StoreQuotaData | null;
  currentQuota?: StoreQuotaData | null;
  plans: SubscriptionPlanData[];
  settings?: any;
  onUpgradeOrRenew?: (planCode: string, durationMonths: number) => Promise<void>;
  onScheduleDowngrade?: (planCode: string) => Promise<void>;
  onUpdateDomain?: (domain: string) => Promise<void>;
  onSuccessUpgrade?: () => void;
  onOpenHelp?: () => void;
  apiBase?: string;
  token?: string | null;
  isLoading?: boolean;
  initialOrders?: any[];
  initialSelectedOrder?: any;
  initialProofUrl?: string | null;
}

const getPlanLevel = (code?: string): number => {
  if (code === 'pro_business') return 3;
  if (code === 'pro_starter') return 2;
  return 1;
};

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen = true,
  initialPlan,
  onClose,
  isPage = false,
  quota,
  currentQuota,
  plans,
  settings = {},
  onSuccessUpgrade,
  onOpenHelp,
  apiBase = 'http://localhost:8000/api',
  token,
  isLoading = false,
  initialOrders,
  initialSelectedOrder,
  initialProofUrl
}) => {
  const effectiveQuota = currentQuota || quota;
  const activeStoreSlug = effectiveQuota?.store_slug || '';
  const { isDarkAdmin } = useMerchantAdminTheme(false);
  const docDataTheme = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
  const isDark = docDataTheme ? isDarkThemeName(docDataTheme) : isDarkAdmin;
  const sem = {
    emerald: isDark ? '#6ee7b7' : '#047857',
    emeraldBg: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(4, 120, 87, 0.10)',
    emeraldBorder: isDark ? 'rgba(52, 211, 153, 0.34)' : 'rgba(4, 120, 87, 0.28)',
    amber: isDark ? '#fcd34d' : '#92400e',
    amberBg: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(180, 83, 9, 0.10)',
    amberBorder: isDark ? 'rgba(251, 191, 36, 0.34)' : 'rgba(180, 83, 9, 0.28)',
    blue: isDark ? '#93c5fd' : '#1d4ed8',
    blueBg: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(29, 78, 216, 0.09)',
    blueBorder: isDark ? 'rgba(147, 197, 253, 0.34)' : 'rgba(29, 78, 216, 0.25)',
    sky: isDark ? '#7dd3fc' : '#0369a1',
    skyBg: isDark ? 'rgba(14, 165, 233, 0.15)' : 'rgba(3, 105, 161, 0.09)',
    skyBorder: isDark ? 'rgba(125, 211, 252, 0.34)' : 'rgba(3, 105, 161, 0.25)',
    red: isDark ? '#fca5a5' : '#b91c1c',
    redBg: isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(185, 28, 28, 0.09)',
    redBorder: isDark ? 'rgba(252, 165, 165, 0.34)' : 'rgba(185, 28, 28, 0.25)',
    slate: isDark ? '#cbd5e1' : '#334155',
    slateBg: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(51, 65, 85, 0.09)',
    slateBorder: isDark ? 'rgba(203, 213, 225, 0.30)' : 'rgba(51, 65, 85, 0.24)',
    subtleSurface: isDark ? 'rgba(255, 255, 255, 0.04)' : 'var(--bg-deep, #f8fafc)',
  };
  const [modalView, setModalView] = useState<'plans' | 'checkout' | 'downgrade_confirm' | 'orders'>(() => {
    return resolveSubscriptionSubViewFromLocation();
  });
  const billingCycle = 'monthly' as const;
  const [restoringArchived, setRestoringArchived] = useState(false);
  const [selectedTargetPlan, setSelectedTargetPlan] = useState<SubscriptionPlanData | null>(null);
  const checkoutRoot = useCheckoutStart(isOpen && modalView === 'checkout' && !!selectedTargetPlan, !isPage);
  const [checkoutType, setCheckoutType] = useState<'upgrade' | 'renewal'>('upgrade');
  
  // Checkout Form State
  const [paymentMethod, setPaymentMethod] = useState<ManualMethodId>('qris');
  const [aulaaChannel, setAulaaChannel] = useState<string>('qris');
  const [selectedPaymentFamily, setSelectedPaymentFamily] = useState<ActiveCheckoutFamily>('gateway_aulaa');
  const [liveAulaaMethods, setLiveAulaaMethods] = useState<AulaaMethodOption[] | null>(null);
  const [aulaaGatewayReady, setAulaaGatewayReady] = useState<boolean | undefined>(undefined);
  const [aulaaGatewayStatus, setAulaaGatewayStatus] = useState<AulaaGatewayReadinessStatus>('loading');
  const [userPickedFamily, setUserPickedFamily] = useState(false);
  const [gatewayPhase, setGatewayPhase] = useState<GatewayFlowPhase>('idle');
  const [gatewayRedirectUrl, setGatewayRedirectUrl] = useState<string | null>(null);
  const [gatewayDisruption, setGatewayDisruption] = useState<GatewayDisruptionState | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<GatewaySyncFeedback | null>(null);

  const handleSelectPaymentFamily = (next: ActiveCheckoutFamily) => {
    setUserPickedFamily(true);
    setSelectedPaymentFamily(next);
    setGatewayDisruption(null);
    setGatewayPhase('idle');
    setActionError(null);
  };

  const handleSelectAulaaChannel = (next: string) => {
    setUserPickedFamily(true);
    setAulaaChannel(next);
    setGatewayDisruption(null);
    setGatewayPhase('idle');
  };
  const [senderAccountName, setSenderAccountName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const { beginProofUpload, clearProof, paymentProofUrl, proofPreview, isUploadingProof } = useCheckoutProof(
    activeStoreSlug, selectedTargetPlan?.code, selectedTargetPlan ? resolvePlanPricing(selectedTargetPlan).effectivePrice : 0,
    Number(effectiveQuota?.remaining_credit_amount || 0), appliedCoupon,
  );
  const [couponMsg, setCouponMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Invoices / Orders State
  const [orders, setOrders] = useState<any[]>(() => initialOrders || []);
  const ordersRef = useRef<any[]>([]);
  useLayoutEffect(() => {
    ordersRef.current = orders;
  });
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [syncingOrderId, setSyncingOrderId] = useState<number | null>(null);
  const [selectedDesktopOrder, setSelectedDesktopOrder] = useState<any | null>(() => {
    // Only initialize if explicitly provided and NOT viewing proof on reload
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('proof')) return null;
    }
    return initialSelectedOrder || null;
  });
  const [copiedDesktopRefToast, setCopiedDesktopRefToast] = useState(false);
  const [previewDesktopProofImg, setPreviewDesktopProofImg] = useState<string | null>(() => initialProofUrl || null);

  // Clean standalone ?order= param on reload/mount if not viewing proof
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('order') && !params.has('proof')) {
        params.delete('order');
        const q = params.toString();
        window.history.replaceState(
          { ...window.history.state, subView: 'orders', orderId: undefined },
          '',
          `${window.location.pathname}${q ? '?' + q : ''}`
        );
      }
    }
  }, []);

  // Action Feedback
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [internalLoading, setInternalLoading] = useState(false);

  // Live Platform Payment Settings (dynamically synced with /api/settings)
  const [livePlatformSettings, setLivePlatformSettings] = useState<Record<string, any>>({});

  const fetchFreshPlatformSettings = async () => {
    try {
      const [res, methodsRes] = await Promise.all([
        fetch(`${apiBase}/settings`, { headers: { 'Accept': 'application/json' }, cache: 'no-store' }),
        fetchPublicAulaaMethods(),
      ]);
      if (res.ok) {
        const json = await res.json();
        const data = json.data || json;
        if (data && typeof data === 'object') {
          setLivePlatformSettings(data);
        }
      }
      if (methodsRes) {
        if (methodsRes.methods) {
          setLiveAulaaMethods(methodsRes.methods);
        }
        if (typeof methodsRes.gateway_ready === 'boolean') {
          setAulaaGatewayReady(methodsRes.gateway_ready);
        }
        if (methodsRes.gateway_status) {
          setAulaaGatewayStatus(methodsRes.gateway_status);
        } else if (typeof methodsRes.gateway_ready === 'boolean') {
          setAulaaGatewayStatus(methodsRes.gateway_ready ? 'ready' : 'unconfigured');
        }
      }
    } catch {
      // Fallback to prop settings if offline
    }
  };

  const fetchFreshPlatformSettingsRef = useRef(fetchFreshPlatformSettings);
  useLayoutEffect(() => {
    fetchFreshPlatformSettingsRef.current = fetchFreshPlatformSettings;
  });

  useEffect(() => {
    if (!isOpen && !isPage) return;
    void modalView;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchFreshPlatformSettingsRef.current();
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isPage, modalView]);

  const mergedPaymentSettings = { ...(settings || {}), ...(livePlatformSettings || {}) };
  const enabledPaymentFamilies = resolveEnabledPaymentFamilies(mergedPaymentSettings);
  if (
    !userPickedFamily &&
    enabledPaymentFamilies.isCombined &&
    enabledPaymentFamilies.manualEnabled &&
    aulaaGatewayReady === false &&
    selectedPaymentFamily !== 'manual'
  ) {
    setSelectedPaymentFamily('manual');
  }

  useEffect(() => {
    if (!isOpen && !isPage) return;
    const handleSyncSettings = () => {
      fetchFreshPlatformSettingsRef.current();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'catavor_platform_settings_updated') {
        fetchFreshPlatformSettingsRef.current();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchFreshPlatformSettingsRef.current();
      }
    };
    window.addEventListener('focus', handleSyncSettings);
    window.addEventListener('catavor_platform_settings_updated', handleSyncSettings);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleSyncSettings);
      window.removeEventListener('catavor_platform_settings_updated', handleSyncSettings);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isOpen, isPage]);

  const effectiveSettings = { ...settings, ...livePlatformSettings };

  const availableManual = resolveAvailableManualMethods(effectiveSettings);
  if (availableManual.length > 0 && !availableManual.includes(paymentMethod)) {
    setPaymentMethod(availableManual[0]);
  }
  const availability = resolveAvailableAulaaCategories(effectiveSettings, liveAulaaMethods);
  const nextChannel = pickFallbackAulaaChannel(aulaaChannel, availability, liveAulaaMethods);
  if (nextChannel !== aulaaChannel) {
    setAulaaChannel(nextChannel);
  }

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      const urlSubView = resolveSubscriptionSubViewFromLocation();
      if (urlSubView !== 'orders') {
        setModalView('plans');
      } else {
        setModalView('orders');
      }
      setActionSuccess(null);
      setActionError(null);
      setAppliedCoupon(null);
      setCouponInput('');
      setCouponMsg(null);
      clearProof();
      setSenderAccountName('');
      setSenderPhone('');
      setAulaaChannel('qris');
    }
  }

  // Hook rules-of-hooks compliance:
  // useModalBackHandler dan useEffect di bawah ini wajib dieksekusi tanpa syarat
  // di setiap render cycle, sehingga early return (!isOpen && !isPage) dipindahkan
  // ke render gate di bagian akhir sebelum innerModalContent dikembalikan.

  const currentPlanCode = effectiveQuota?.plan?.code || 'free';
  const activePendingOrder =
    effectiveQuota?.pending_order ||
    orders.find((o: any) => ['pending', 'pending_verification'].includes(String(o.payment_status || '').toLowerCase())) ||
    null;
  const hasActivePendingOrder = Boolean(activePendingOrder);
  const isPendingVerifying = String(activePendingOrder?.payment_status || '').toLowerCase() === 'pending_verification';
  const pendingTargetPlanCode = String(activePendingOrder?.plan_code || '').toLowerCase();
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const canRenewCurrentPlan = Boolean(
    effectiveQuota?.is_in_grace_period ||
    effectiveQuota?.plan_status === 'grace_period' ||
    effectiveQuota?.plan_status === 'expired' ||
    (effectiveQuota?.days_remaining !== undefined && effectiveQuota.days_remaining <= 3) ||
    (effectiveQuota?.plan_expires_at && (new Date(effectiveQuota.plan_expires_at).getTime() - nowMs <= 3 * 24 * 60 * 60 * 1000))
  );

  const formatRupiah = (amount: number): string => {
    if (amount === 0) return 'Gratis';
    return `Rp ${amount.toLocaleString('id-ID')}`;
  };

  const handleOpenPendingOrderDetail = async () => {
    changeView('orders');
    const matchedLocal = orders.find(
      (o: any) =>
        o.id === activePendingOrder?.id ||
        String(o.order_number || '').toLowerCase() === String(activePendingOrder?.order_number || '').toLowerCase()
    );
    if (matchedLocal) {
      handleOpenDesktopOrder(matchedLocal);
      return;
    }
    try {
      const res = await fetch(`${apiBase}/subscription/orders`, {
        headers: {
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const list = data.data || data.orders || [];
        setOrders(list);
        const found = list.find(
          (o: any) =>
            o.id === activePendingOrder?.id ||
            String(o.order_number || '').toLowerCase() === String(activePendingOrder?.order_number || '').toLowerCase()
        );
        if (found) handleOpenDesktopOrder(found);
      }
    } catch {}
  };

  const handleCancelPendingOrder = async (orderId: number) => {
    setCancellingOrderId(orderId);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`${apiBase}/subscription/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal membatalkan tagihan langganan.');
      }
      setActionSuccess(data.message || 'Tagihan berhasil dibatalkan. Anda kini dapat memilih paket lain.');
      setSyncFeedback(null);
      if (selectedDesktopOrder && selectedDesktopOrder.id === orderId) {
        setSelectedDesktopOrder(null);
      }
      await fetchOrders();
      if (onSuccessUpgrade) onSuccessUpgrade();
    } catch (err: any) {
      setActionError(err.message || 'Gagal membatalkan tagihan.');
    } finally {
      setCancellingOrderId(null);
    }
  };

  const openCheckout = (targetPlan: SubscriptionPlanData, type: 'upgrade' | 'renewal') => {
    if (hasActivePendingOrder) {
      setActionError(
        `Tagihan ${activePendingOrder.order_number} masih aktif (${isPendingVerifying ? 'dalam verifikasi Tim Finance' : 'menunggu pembayaran'}). Harap selesaikan atau tunggu verifikasi selesai sebelum memilih paket lain.`
      );
      setModalView('plans');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('view');
        url.searchParams.delete('plan');
        url.searchParams.delete('type');
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
      }
      return;
    }
    setSelectedTargetPlan(targetPlan);
    setCheckoutType(type);
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMsg(null);
    clearProof();
    setModalView('checkout');
    setGatewayPhase('idle');
    setGatewayDisruption(null);
    setGatewayRedirectUrl(null);
    setActionSuccess(null);
    setActionError(null);
  };

  const requestedPlan = useRef(initialPlan);
  const openCheckoutRef = useRef(openCheckout);
  useLayoutEffect(() => {
    openCheckoutRef.current = openCheckout;
  });

  useEffect(() => {
    // Detect ?plan= query param to auto-open checkout
    if (typeof window === 'undefined' || !plans || plans.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const planParam = requestedPlan.current || params.get('plan');
    if (!planParam) return;
    const matched = plans.find(p => p.code?.toLowerCase() === planParam.toLowerCase());
    if (!matched || matched.code === 'free') return;

    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      requestedPlan.current = undefined;
      openCheckoutRef.current(matched, 'upgrade');
      if (!params.has('plan')) return;
      const url = new URL(window.location.href);
      url.searchParams.delete('plan');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    });
    return () => {
      cancelled = true;
    };
  }, [plans]);

  const openDowngradeConfirm = (targetPlan: SubscriptionPlanData) => {
    if (hasActivePendingOrder) {
      setActionError(
        `Perubahan paket tidak dapat dijadwalkan saat tagihan ${activePendingOrder.order_number} sedang diproses.`
      );
      return;
    }
    setSelectedTargetPlan(targetPlan);
    setModalView('downgrade_confirm');
    setActionSuccess(null);
    setActionError(null);
  };

  const changeView = (nextView: 'plans' | 'checkout' | 'downgrade_confirm' | 'orders') => {
    setActionSuccess(null);
    setActionError(null);
    setModalView(nextView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextView === 'orders') {
        url.searchParams.set('view', 'orders');
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && parts[1] === 'admin') {
          url.pathname = `/${parts[0]}/admin/subscription`;
        }
      } else {
        url.searchParams.delete('view');
        url.searchParams.delete('order');
        url.searchParams.delete('proof');
      }
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    }
  };

  const handleOpenDesktopOrder = (ord: any) => {
    setSelectedDesktopOrder(ord);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'orders');
      url.searchParams.delete('order');
      url.searchParams.delete('proof');
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && parts[1] === 'admin') {
        url.pathname = `/${parts[0]}/admin/subscription`;
      }
      window.history.pushState(
        { subView: 'order_detail', orderId: ord.order_number || ord.id },
        '',
        url.pathname + (url.search ? url.search : '') + url.hash
      );
    }
  };

  const handleCloseDesktopOrder = () => {
    setSelectedDesktopOrder(null);
    setPreviewDesktopProofImg(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('order');
      url.searchParams.delete('proof');
      if (window.history.state?.subView === 'order_detail' && window.history.length > 1) {
        window.history.back();
        return;
      }
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    }
  };

  const handleOpenDesktopProof = (rawUrl?: string, ord?: any) => {
    const targetOrd = ord || selectedDesktopOrder;
    const finalUrl = resolveProofImageUrl(targetOrd, token) || rawUrl || '';
    if (!finalUrl) return;

    setPreviewDesktopProofImg(finalUrl);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'orders');
      if (targetOrd) {
        url.searchParams.set('order', String(targetOrd.order_number || targetOrd.id));
      }
      url.searchParams.set('proof', '1');
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && parts[1] === 'admin') {
        url.pathname = `/${parts[0]}/admin/subscription`;
      }
      window.history.pushState(
        { subView: 'order_proof', orderId: targetOrd?.order_number || targetOrd?.id },
        '',
        url.pathname + (url.search ? url.search : '') + url.hash
      );
    }
  };

  const handleCloseDesktopProof = () => {
    setPreviewDesktopProofImg(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (window.history.state?.subView === 'order_proof' && window.history.length > 1) {
        window.history.back();
        return;
      }
      url.searchParams.delete('proof');
      url.searchParams.delete('order');
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    }
  };

  useModalBackHandler({
    isOpen: Boolean(isOpen && !isPage),
    onClose: () => {
      if (onClose) onClose();
    },
    modalId: 'desktop_subscription_modal'
  });

  useModalBackHandler({
    isOpen: previewDesktopProofImg !== null,
    onClose: handleCloseDesktopProof,
    modalId: 'desktop_subscription_proof_lightbox'
  });

  useModalBackHandler({
    isOpen: selectedDesktopOrder !== null,
    onClose: handleCloseDesktopOrder,
    modalId: 'desktop_subscription_order_detail'
  });

  useEffect(() => {
    if ((modalView === 'checkout' || modalView === 'downgrade_confirm') && !selectedTargetPlan) {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const planParam = requestedPlan.current || params.get('plan');
        if (planParam && plans && plans.length > 0 && !hasActivePendingOrder) {
          return;
        }
        params.delete('view');
        params.delete('plan');
        params.delete('type');
        const q = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${q ? '?' + q : ''}${window.location.hash}`);
      }
      setModalView('plans');
    }
  }, [modalView, selectedTargetPlan, plans, hasActivePendingOrder]);

  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === 'undefined' || window.__catavor_is_modal_popping) return;
      const params = new URLSearchParams(window.location.search);
      const isOrdersUrl = resolveSubscriptionSubViewFromLocation(window.location) === 'orders';
      if (isOrdersUrl) {
        setModalView('orders');
        const proofParam = params.get('proof');
        if (!proofParam) {
          setPreviewDesktopProofImg(null);
        }
        if (window.history.state?.subView !== 'order_detail' && !proofParam) {
          setSelectedDesktopOrder(null);
        }
      } else {
        setModalView('plans');
        setSelectedDesktopOrder(null);
        setPreviewDesktopProofImg(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleApplyCoupon = async () => {
    setActionError(null);
    if (!couponInput.trim()) return;
    setCouponMsg(null);
    try {
      const res = await fetch(`${apiBase}/subscription/verify-coupon`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        },
        body: JSON.stringify({
          code: couponInput.trim().toUpperCase(),
          plan: selectedTargetPlan?.code,
          billing_cycle: billingCycle
        })
      });
      const data = await res.json();
      const couponObj = data.coupon || data.data;
      if (res.ok && (data.success || data.valid) && couponObj) {
        setAppliedCoupon(couponObj);
        const discountVal = Number(couponObj.discount || couponObj.discount_amount || couponObj.discount_value || 0);
        const discountLabel = couponObj.type === 'free' ? 'Gratis 100%' : `Potongan Rp ${discountVal.toLocaleString('id-ID')}`;
        setCouponMsg({ type: 'success', text: `Kupon "${couponObj.code}" aktif! (${couponObj.label || discountLabel})` });
      } else {
        setAppliedCoupon(null);
        setCouponMsg({ type: 'error', text: data.message || 'Kode promo/kupon tidak valid atau telah kedaluwarsa.' });
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg({ type: 'error', text: 'Gagal memverifikasi kupon. Periksa koneksi internet.' });
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMsg(null);
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setActionError('Ukuran file maksimal bukti transfer adalah 5 MB.');
      return;
    }

    const finishUpload = beginProofUpload(file);
    setActionError(null);

    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('category', 'billing');

      const res = await fetch(`${apiBase}/storage/upload?category=billing`, {
        method: 'POST',
        headers: {
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        },
        body: formData
      });

      const data = await res.json();
      const uploadedUrl = data.url || data.storage_key || data.key || (data.data && (data.data.url || data.data.storage_key || data.data.key));
      if (res.ok && data.success && uploadedUrl) {
        finishUpload(uploadedUrl);
      } else {
        throw new Error(data.message || 'Gagal mengupload bukti pembayaran.');
      }
    } catch (err: any) {
      if (!finishUpload()) return;
      setActionError(err.message || 'Gagal mengupload gambar bukti transfer.');
    }
  };

  const calculateFinalPrice = (plan: SubscriptionPlanData, _cycle: 'monthly' | 'annual') => {
    const originalPrice = resolvePlanPricing(plan).effectivePrice;
    const prorationCredit =
      checkoutType === 'upgrade' &&
      getPlanLevel(plan.code) > getPlanLevel(effectiveQuota?.plan?.code || 'free')
        ? Math.min(originalPrice, Number(effectiveQuota?.remaining_credit_amount || 0))
        : 0;
    const netBeforeCoupon = Math.max(0, originalPrice - prorationCredit);
    let discountAmount = 0;

    if (appliedCoupon) {
      if (appliedCoupon.type === 'free') {
        discountAmount = netBeforeCoupon;
      } else if (appliedCoupon.discount !== undefined && appliedCoupon.discount !== null) {
        discountAmount = Number(appliedCoupon.discount) || 0;
      } else if (appliedCoupon.discount_amount !== undefined && appliedCoupon.discount_amount !== null) {
        discountAmount = Number(appliedCoupon.discount_amount) || 0;
      } else if (appliedCoupon.discount_value !== undefined && appliedCoupon.discount_value !== null) {
        discountAmount = Number(appliedCoupon.discount_value) || 0;
      } else if (appliedCoupon.discount_percent !== undefined && appliedCoupon.discount_percent !== null) {
        discountAmount = Math.round((netBeforeCoupon * Number(appliedCoupon.discount_percent)) / 100);
      }
    }

    if (discountAmount > netBeforeCoupon) {
      discountAmount = netBeforeCoupon;
    }
    const finalAmount = Math.max(0, netBeforeCoupon - discountAmount);
    const discountPercent = netBeforeCoupon > 0 ? Math.round((discountAmount / netBeforeCoupon) * 100) : 0;

    return { originalPrice, prorationCredit, discountPercent, discountAmount, finalAmount };
  };

  const calculateFinalCheckoutPrice = () => {
    if (!selectedTargetPlan) return { originalPrice: 0, prorationCredit: 0, discountPercent: 0, discountAmount: 0, finalPrice: 0 };
    const { originalPrice, prorationCredit, discountPercent, discountAmount, finalAmount } = calculateFinalPrice(selectedTargetPlan, billingCycle);
    return { originalPrice, prorationCredit, discountPercent, discountAmount, finalPrice: finalAmount };
  };

  const handleSubmitOrder = async () => {
    if (!selectedTargetPlan) return;

    const { isMaintenance: maint } = resolveEnabledPaymentFamilies(effectiveSettings);
    if (maint) {
      setActionError('Sistem transaksi pembayaran sedang dalam masa pemeliharaan berkala.');
      return;
    }

    const activeFamily = resolveEffectiveCheckoutFamily(selectedPaymentFamily, effectiveSettings);
    const { finalPrice, discountAmount } = calculateFinalCheckoutPrice();
    const isGateway = finalPrice > 0 && activeFamily === 'gateway_aulaa';

    // For manual methods, proof is mandatory
    if (isUploadingProof) return;
    if (couponInput.trim() && !appliedCoupon) {
      setActionError('Terapkan kupon terlebih dahulu atau kosongkan kode untuk melanjutkan tanpa kupon.');
      return;
    }
    if (finalPrice > 0 && !isGateway && !paymentProofUrl) {
      setActionError('Harap unggah bukti transfer / pembayaran sebelum mengirim pesanan.');
      return;
    }

    if (finalPrice > 0 && !isGateway && !senderAccountName.trim()) {
      setActionError('Harap cantumkan nama akun rekening/e-wallet pengirim untuk mempermudah verifikasi mutasi.');
      return;
    }

    setActionError(null);
    setInternalLoading(true);
    if (isGateway) {
      setGatewayDisruption(null);
      setGatewayRedirectUrl(null);
      setGatewayPhase('connecting');
    }

    try {
      const durationMonths = billingCycle === 'monthly' ? 1 : 12;
      const orderPaymentMode = finalPrice === 0
        ? 'coupon_free'
        : isGateway
          ? 'gateway_aulaa'
          : resolveOrderPaymentModeForManual(paymentMethod);

      const orderPaymentMethod = finalPrice === 0
        ? 'coupon_free'
        : isGateway
          ? aulaaChannel
          : paymentMethod;

      const res = await fetch(`${apiBase}/subscription/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        },
        body: JSON.stringify({
          plan_code: selectedTargetPlan.code,
          order_type: checkoutType,
          type: checkoutType,
          duration_months: durationMonths,
          billing_cycle: billingCycle,
          payment_method: orderPaymentMethod,
          payment_mode: orderPaymentMode,
          sender_account_name: senderAccountName.trim(),
          sender_phone: normalizeQuickWANumber(senderPhone),
          payment_proof_url: finalPrice === 0 || isGateway ? '' : paymentProofUrl,
          redirect_url: window.location.href,
          coupon_code: appliedCoupon?.code || undefined,
          expected_unit_price: resolvePlanPricing(selectedTargetPlan).effectivePrice,
          expected_discount_amount: discountAmount,
          expected_final_amount: finalPrice,
          notes: `Checkout ${checkoutType} ke ${selectedTargetPlan.name} (${billingCycle}) via Web Dashboard`
        })
      });

      const data = await res.json();
      if (res.status === 409 && data?.code === 'PLAN_PRICE_CHANGED') {
        setGatewayPhase('idle');
        setGatewayDisruption(null);
        setGatewayRedirectUrl(null);
        clearProof();
        setAppliedCoupon(null);
        const notice = appliedCoupon
          ? 'Harga berubah. Terapkan ulang kupon dan periksa total terbaru. Jika sudah membayar, hubungi bantuan sebelum membayar lagi.'
          : 'Harga atau kredit berubah. Muat ulang halaman dan periksa tagihan terbaru sebelum melanjutkan.';
        setCouponMsg(appliedCoupon ? { type: 'error', text: notice } : null);
        setActionError(notice);
        return;
      }
      if (!res.ok || !data.success) {
        if (isGateway && (data?.gateway_error || data?.code === 'GATEWAY_NOT_CONFIGURED' || data?.code === 'GATEWAY_UNAVAILABLE')) {
          const copy = buildGatewayIssueCopy(effectiveSettings, 'disruption', {
            serverManualFallback: typeof data?.manual_fallback_available === 'boolean' ? data.manual_fallback_available : undefined
          });
          setGatewayDisruption({
            code: data?.code,
            channel: aulaaChannel,
            message: data?.message || copy.message,
            manualFallbackAvailable: copy.manualAvailable
          });
          setGatewayPhase('disrupted');
          return;
        }
        setGatewayPhase('idle');
        throw new Error(data.message || 'Gagal mengirim pesanan langganan.');
      }

      // If gateway payment link returned, show brief deliberate handoff then redirect
      if (data.order?.gateway_payment_link) {
        setGatewayRedirectUrl(data.order.gateway_payment_link);
        setGatewayPhase('redirecting');
        window.setTimeout(() => {
          window.location.href = data.order.gateway_payment_link;
        }, 450);
        return;
      }

      // If gateway order with non-zero price, but no gateway payment link was generated
      if (isGateway && finalPrice > 0) {
        const copy = buildGatewayIssueCopy(effectiveSettings, 'link_missing');
        setGatewayDisruption({
          code: 'GATEWAY_LINK_MISSING',
          channel: aulaaChannel,
          message: copy.message,
          manualFallbackAvailable: copy.manualAvailable
        });
        setGatewayPhase('disrupted');
        return;
      }

      const ordNumber = data.order?.order_number || data.order?.invoice_number || '';
      const uniqueMsg = data.order?.unique_code ? ` (termasuk kode unik transfer Rp ${data.order.unique_code})` : '';
      setActionSuccess(`Pesanan #${ordNumber} berhasil dibuat!${uniqueMsg} Verifikator akan memproses aktivasi paket Anda segera.`);
      setModalView('orders');
      fetchOrders();
      if (onSuccessUpgrade && finalPrice === 0) onSuccessUpgrade();
    } catch (err: any) {
      if (isGateway) {
        const copy = buildGatewayIssueCopy(effectiveSettings, 'network');
        setGatewayDisruption({
          code: 'NETWORK_ERROR',
          channel: aulaaChannel,
          message: err?.message || copy.message,
          manualFallbackAvailable: copy.manualAvailable
        });
        setGatewayPhase('disrupted');
      } else {
        setActionError(err.message || 'Gagal memproses pesanan.');
      }
    } finally {
      setInternalLoading(false);
    }
  };

  const handleProcessCheckout = handleSubmitOrder;

  const handleSyncOrder = async (orderId: number) => {
    setSyncingOrderId(orderId);
    setActionError(null);
    setSyncFeedback(null);
    try {
      const res = await fetch(`${apiBase}/subscription/orders/${orderId}/sync`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        }
      });
      const data = await res.json().catch(() => ({}));
      const updatedOrd = data.order || data.data;
      if (updatedOrd && selectedDesktopOrder && selectedDesktopOrder.id === orderId) {
        setSelectedDesktopOrder((prev: any) => (prev ? { ...prev, ...updatedOrd } : prev));
      }
      if (res.ok && data.success) {
        const msg = data.message || `Sinkronisasi berhasil: Status pesanan #${updatedOrd?.order_number || orderId} adalah ${(updatedOrd?.payment_status || 'UNKNOWN').toUpperCase()}.`;
        const syncedSt = String(updatedOrd?.payment_status || data.remote_status || '').toLowerCase();
        const isPaid = syncedSt === 'paid';
        const isSessionRecovered = data.sync_action === 'session_created';
        const isFailed = syncedSt === 'failed';
        const isExpired = syncedSt === 'expired';
        const isCancelled = syncedSt === 'cancelled' || syncedSt === 'canceled';
        setSyncFeedback({
          orderId,
          tone: isPaid || isSessionRecovered ? 'success' : isFailed ? 'error' : (isExpired || isCancelled) ? 'warning' : 'info',
          title: isPaid
            ? (data.plan_name ? `Pembayaran Selesai — Paket ${data.plan_name} Aktif` : 'Pembayaran Terverifikasi Lunas')
            : isSessionRecovered
              ? 'Sesi Pembayaran Aulaa Berhasil Diterbitkan'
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
        setActionSuccess(msg);
        fetchOrders();
        if (isPaid && onSuccessUpgrade) {
          onSuccessUpgrade();
        }
      } else {
        const errMsg = data.message || 'Gagal menyinkronkan status pesanan ke Gateway Aulaa.';
        setSyncFeedback({
          orderId,
          tone: data.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'warning' : 'error',
          title: data.code === 'GATEWAY_SESSION_UNINITIALIZED'
            ? 'Sesi Pembayaran Gateway Belum Terbentuk'
            : 'Sinkronisasi Gateway Gagal',
          message: errMsg
        });
        setActionError(errMsg);
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Gagal menghubungi server sinkronisasi.';
      setSyncFeedback({
        orderId,
        tone: 'error',
        title: 'Koneksi Sinkronisasi Terputus',
        message: errMsg
      });
      setActionError(errMsg);
    } finally {
      setSyncingOrderId(null);
    }
  };

  const fetchOrders = async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch(`${apiBase}/subscription/orders`, {
        headers: {
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const orderList = data.data || data.orders || [];
        setOrders(orderList);

        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const orderParam = params.get('order');
          const proofParam = params.get('proof');
          if (orderParam && orderList.length > 0) {
            const matched = orderList.find((o: any) => 
              String(o.order_number).toLowerCase() === orderParam.toLowerCase() || 
              String(o.id) === orderParam
            );
            if (matched) {
              if (proofParam) {
                setPreviewDesktopProofImg(resolveProofImageUrl(matched, token));
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed fetching subscription orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  };

  const fetchOrdersRef = useRef(fetchOrders);
  useLayoutEffect(() => {
    fetchOrdersRef.current = fetchOrders;
  });

  useEffect(() => {
    if (modalView === 'orders') {
      fetchOrdersRef.current();
    }
  }, [modalView]);

  const handleConfirmDowngrade = async () => {
    if (!selectedTargetPlan) return;
    setActionError(null);
    setInternalLoading(true);

    try {
      const res = await fetch(`${apiBase}/subscription/schedule-downgrade`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        },
        body: JSON.stringify({
          target_plan_code: selectedTargetPlan.code
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menjadwalkan penurunan paket.');
      }

      changeView('plans');
      setActionSuccess(data.message || 'Jadwal penurunan paket berhasil disimpan.');
      if (onSuccessUpgrade) onSuccessUpgrade();
    } catch (err: any) {
      setActionError(err.message || 'Gagal memproses penurunan paket.');
    } finally {
      setInternalLoading(false);
    }
  };

  const handleCancelDowngradeSchedule = async () => {
    setActionError(null);
    setInternalLoading(true);
    try {
      const res = await fetch(`${apiBase}/subscription/cancel-downgrade`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal membatalkan jadwal downgrade.');
      }

      if (modalView !== 'plans') {
        changeView('plans');
      }
      setActionSuccess('Jadwal downgrade berhasil dibatalkan. Langganan Anda tetap berlanjut.');
      if (onSuccessUpgrade) onSuccessUpgrade();
    } catch (err: any) {
      setActionError(err.message || 'Gagal membatalkan jadwal downgrade.');
    } finally {
      setInternalLoading(false);
    }
  };

  const handleRestoreArchived = async () => {
    setActionError(null);
    setRestoringArchived(true);
    try {
      const res = await fetch(`${apiBase}/products/restore-archived`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal memulihkan produk terarsip.');
      }
      setActionSuccess(data.message || `${data.restored_count || 0} produk terarsip berhasil dipulihkan.`);
      if (onSuccessUpgrade) onSuccessUpgrade();
    } catch (err: any) {
      setActionError(err.message || 'Gagal memulihkan produk terarsip.');
    } finally {
      setRestoringArchived(false);
    }
  };

  const { isMaintenance } = resolveEnabledPaymentFamilies(effectiveSettings);
  const activePaymentFamily = resolveEffectiveCheckoutFamily(selectedPaymentFamily, effectiveSettings);
  const maintenanceTitle = effectiveSettings?.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan';
  const maintenanceMessage = effectiveSettings?.payment_maintenance_message || 'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.';
  const {
    merchantName: manualQrisMerchant,
    imageUrl: manualQrisImage,
    version: manualQrisVersion,
    logoUrl: platformLogoUrl,
  } = resolveManualQrisDisplayData(effectiveSettings);

  const handleDownloadQRIS = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!manualQrisImage) return;
    await downloadManualQrisPoster({
      imageUrl: manualQrisImage,
      version: manualQrisVersion,
      merchantName: manualQrisMerchant,
      platformName: effectiveSettings?.store_title || 'Catavor',
      logoUrl: platformLogoUrl,
      paymentPurpose: 'Langganan Paket Catavor',
    });
  };

  const innerModalContent = (
    <div ref={checkoutRoot} style={{
      backgroundColor: 'var(--bg-card, #0f172a)',
      border: '1px solid var(--border-light, rgba(255,255,255,0.1))',
      borderRadius: '1.25rem',
      maxWidth: isPage ? '100%' : (modalView === 'plans' ? '1120px' : '880px'),
      width: '100%',
      maxHeight: isPage ? 'none' : '90vh',
      overflowY: isPage ? 'visible' : 'auto',
      boxShadow: isPage ? '0 8px 30px rgba(0,0,0,0.15)' : '0 25px 60px rgba(0,0,0,0.6)',
      color: 'var(--text-primary, #ffffff)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'max-width 0.3s ease'
    }}>
      {/* Header */}
      <div style={{
        padding: '1.25rem 2rem',
        borderBottom: '1px solid var(--border-light, rgba(255,255,255,0.1))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'linear-gradient(180deg, rgba(255,255,255,0.03) 0%, transparent 100%)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {modalView !== 'plans' && (
            <button
              type="button"
              onClick={initialPlan && modalView === 'checkout' && onClose ? onClose : () => changeView('plans')}
              style={{
                background: 'var(--btn-secondary-bg)',
                border: '1px solid var(--btn-secondary-border)',
                color: 'var(--btn-secondary-text)',
                borderRadius: '0.5rem',
                padding: '0.35rem 0.65rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <ChevronLeft size={16} />
              <span>Kembali</span>
            </button>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Crown size={20} style={{ color: 'var(--primary, #3b82f6)' }} />
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
                {modalView === 'plans' && 'Paket & Langganan Katalog'}
                {modalView === 'checkout' && (checkoutType === 'renewal' ? 'Checkout Perpanjangan Paket' : (selectedTargetPlan?.name ? `Upgrade ke ${selectedTargetPlan.name}` : 'Checkout Paket Langganan'))}
                {modalView === 'downgrade_confirm' && 'Konfirmasi Penjadwalan Penurunan Paket'}
                {modalView === 'orders' && 'Riwayat Tagihan & Transaksi Langganan'}
              </h2>
            </div>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary, #94a3b8)' }}>
              {modalView === 'plans' && 'Pilih paket sesuai skala bisnis. Tingkatkan kuota produk, kapasitas storage, & fitur domain kustom.'}
              {modalView === 'checkout' && 'Selesaikan pembayaran untuk mengaktifkan kapasitas dan fitur eksklusif paket pilihan Anda.'}
              {modalView === 'downgrade_confirm' && 'Pelajari rincian perlindungan masa aktif dan penyesuaian kuota katalog Anda.'}
              {modalView === 'orders' && 'Daftar invoice, status pembayaran, dan riwayat aktivasi paket katalog Anda.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {modalView === 'plans' && (
            <button
              type="button"
              onClick={() => {
                fetchOrders();
                changeView('orders');
              }}
              style={{
                background: 'var(--btn-secondary-bg)',
                border: '1px solid var(--btn-secondary-border)',
                color: 'var(--btn-secondary-text)',
                borderRadius: '0.55rem',
                padding: '0.45rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer'
              }}
            >
              <Receipt size={15} />
              <span>Riwayat Tagihan</span>
            </button>
          )}

          {modalView === 'orders' && (
            <button
              type="button"
              onClick={() => changeView('plans')}
              style={{
                background: 'var(--btn-secondary-bg)',
                border: '1px solid var(--btn-secondary-border)',
                color: 'var(--btn-secondary-text)',
                borderRadius: '0.55rem',
                padding: '0.45rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer'
              }}
            >
              <Crown size={15} />
              <span>Pilihan Paket</span>
            </button>
          )}

          {!isPage && onClose && (
            <button
              type="button"
              aria-label="Tutup modal langganan"
              onClick={onClose}
              style={{
                background: sem.subtleSurface,
                border: '1px solid var(--border-light)',
                color: 'var(--text-secondary)',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

        {/* Action Success Notice (di daftar paket & riwayat tagihan) */}
        {(modalView === 'plans' || modalView === 'orders') && actionSuccess && (
          <div style={{
            margin: '1rem 2rem 0',
            padding: '0.9rem 1.15rem',
            borderRadius: '0.8rem',
            background: 'color-mix(in srgb, var(--bg-card, #0f172a) 88%, #10b981 12%)',
            border: '1.5px solid rgba(16, 185, 129, 0.45)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
            boxShadow: '0 6px 18px rgba(16, 185, 129, 0.12)'
          }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '0.6rem',
              backgroundColor: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <CheckCircle2 size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0, paddingTop: '0.2rem' }}>
              <span style={{
                display: 'block',
                color: 'var(--text-primary, #f8fafc)',
                fontSize: '0.86rem',
                fontWeight: 700,
                lineHeight: 1.4
              }}>
                {actionSuccess}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActionSuccess(null)}
              aria-label="Tutup Pesan"
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '0.5rem',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                color: '#10b981',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Action Error Alert */}
        {actionError && (
          <div style={{
            margin: '1rem 2rem 0',
            padding: '0.9rem 1.15rem',
            borderRadius: '0.8rem',
            background: 'color-mix(in srgb, var(--bg-card, #0f172a) 88%, #ef4444 12%)',
            border: '1.5px solid rgba(239, 68, 68, 0.45)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
            boxShadow: '0 6px 18px rgba(239, 68, 68, 0.12)'
          }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '0.6rem',
              backgroundColor: 'rgba(239, 68, 68, 0.16)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <AlertTriangle size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0, paddingTop: '0.2rem' }}>
              <span style={{
                display: 'block',
                color: 'var(--text-primary, #f8fafc)',
                fontSize: '0.86rem',
                fontWeight: 700,
                lineHeight: 1.4
              }}>
                {actionError}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Tutup Peringatan"
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '0.5rem',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                color: '#ef4444',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Scheduled Downgrade Notice in Plans View */}
        {modalView === 'plans' && effectiveQuota?.next_plan && (
          <div style={{
            margin: '1rem 2rem 0',
            padding: '1rem 1.35rem',
            borderRadius: '0.75rem',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <Clock size={22} style={{ color: '#d97706', flexShrink: 0 }} />
              <div>
                <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                  Jadwal Penurunan Paket Aktif ({effectiveQuota.next_plan.name})
                </strong>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Paket Anda akan berganti ke {effectiveQuota.next_plan.name} saat periode masa aktif saat ini berakhir.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={internalLoading}
              onClick={handleCancelDowngradeSchedule}
              style={{
                padding: '0.5rem 1.15rem',
                borderRadius: '0.55rem',
                background: 'var(--bg-card)',
                border: '1px solid rgba(245, 158, 11, 0.5)',
                color: 'var(--text-primary)',
                fontWeight: 800,
                fontSize: '0.8rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
              }}
            >
              <RotateCcw size={14} style={{ color: '#d97706' }} />
              <span>{internalLoading ? 'Memproses...' : 'Batalkan Jadwal'}</span>
            </button>
          </div>
        )}

        {/* Grace Period Alert */}
        {modalView === 'plans' && effectiveQuota?.is_in_grace_period && (() => {
          const graceDaysLeft = effectiveQuota.grace_period_until
            ? Math.max(0, Math.ceil((new Date(effectiveQuota.grace_period_until).getTime() - nowMs) / 86400000))
            : 0;
          return (
          <div style={{
            margin: '1rem 2rem 0',
            padding: '1rem 1.25rem',
            borderRadius: '0.75rem',
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.18) 0%, rgba(245, 158, 11, 0.18) 100%)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <AlertTriangle size={24} style={{ color: '#ef4444', flexShrink: 0 }} />
              <div>
                <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                  Akun Dalam Masa Tenggang {graceDaysLeft > 0 ? `(Sisa ${graceDaysLeft} Hari)` : '(Berakhir Hari Ini)'}
                </strong>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Masa aktif langganan telah habis. Segera perpanjang sebelum domain kustom dinonaktifkan dan item berlebih diarsipkan otomatis.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openCheckout(effectiveQuota.plan, 'renewal')}
              style={{
                padding: '0.5rem 1.25rem',
                borderRadius: '0.5rem',
                background: '#ef4444',
                color: '#ffffff',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.84rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Perpanjang Sekarang
            </button>
          </div>
          );
        })()}

        {/* Bulk Restore Archived Products Banner */}
        {modalView === 'plans' && (effectiveQuota?.archived_items_count || 0) > 0 && !effectiveQuota?.is_items_over_limit && (
          <div style={{
            margin: '0.85rem 2rem 0',
            padding: '0.9rem 1.25rem',
            borderRadius: '0.75rem',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Archive size={20} style={{ color: sem.emerald, flexShrink: 0 }} />
              <div>
                <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  {effectiveQuota?.archived_items_count} Produk Terarsip Siap Dipulihkan
                </strong>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Kuota paket aktif Anda mencukupi untuk mengaktifkan kembali produk yang sebelumnya terarsip otomatis.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={restoringArchived}
              onClick={handleRestoreArchived}
              style={{
                padding: '0.5rem 1rem',
                borderRadius: '0.5rem',
                background: '#047857',
                color: '#ffffff',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.82rem',
                cursor: restoringArchived ? 'wait' : 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {restoringArchived ? 'Memulihkan...' : `Pulihkan ${effectiveQuota?.archived_items_count} Produk`}
            </button>
          </div>
        )}

        {/* VIEW 1: PLANS GRID */}
        {modalView === 'plans' && (
          <>
            {hasActivePendingOrder && (
              <SubscriptionPendingStatusCard
                device="desktop"
                isDark={isDark}
                manualFallbackAvailable={resolveEnabledPaymentFamilies(effectiveSettings).manualEnabled}
                pendingOrder={activePendingOrder}
                currentPlanCode={currentPlanCode}
                currentPlanName={effectiveQuota?.plan?.name}
                onViewOrderDetail={handleOpenPendingOrderDetail}
                onContactSupport={onOpenHelp}
                onCancelPendingOrder={handleCancelPendingOrder}
                cancelling={cancellingOrderId === activePendingOrder?.id}
              />
            )}

            {/* Transparent Prepaid Education Banner */}
            {currentPlanCode !== 'free' && (
              <div style={{
                margin: '1rem 2rem 0',
                padding: '0.85rem 1.15rem',
                borderRadius: '0.75rem',
                backgroundColor: 'rgba(37, 99, 235, 0.08)',
                border: '1px solid rgba(37, 99, 235, 0.25)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem',
                fontSize: '0.82rem',
                color: 'var(--text-secondary)'
              }}>
                <Info size={18} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.2rem' }}>
                    Sistem Langganan Prabayar Manual Catavor (Bebas Auto-Debit)
                  </strong>
                  Toko Anda aktif sebagai <strong>{effectiveQuota?.plan?.name || currentPlanCode}</strong> hingga{' '}
                  <strong>{effectiveQuota?.plan_expires_at ? new Date(effectiveQuota.plan_expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'akhir periode'}</strong> ({effectiveQuota?.days_remaining || 0} hari tersisa). Catavor tidak melakukan auto-debit kartu kredit. Jika Anda tidak ingin melanjutkan paket berbayar, Anda cukup mengabaikan pembayaran perpanjangan, dan toko Anda akan otomatis beralih ke paket Gratis Terbatas tanpa kehilangan data produk katalog.
                </div>
              </div>
            )}

            {/* Billing Cycle Switcher */}
            <div style={{
              padding: '1.25rem 2rem 0.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                background: 'var(--btn-secondary-bg)',
                padding: '0.45rem 1.25rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--btn-secondary-border)',
                color: 'var(--text-primary)',
                fontSize: '0.84rem',
                fontWeight: 700
              }}>
                <Calendar size={15} style={{ color: 'var(--primary)' }} />
                <span>Tagihan Bulanan (1 Bulan)</span>
              </div>
            </div>

            {/* Plans Grid */}
            <div style={{
              padding: '1.25rem 2rem 2.5rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '1.5rem',
              alignItems: 'stretch'
            }}>
              {plans.map((plan) => {
                const isCurrent = plan.code === currentPlanCode;
                const isPendingTarget = hasActivePendingOrder && plan.code.toLowerCase() === pendingTargetPlanCode;
                const isProBusiness = plan.code === 'pro_business';
                const pricing = resolvePlanPricing(plan);
                const hl = resolvePlanHighlight(plan, { isDark });
                const dynamicFeatures = getPlanFeaturesList(plan);
                const highlightLabel = hl.isHighlighted
                  ? (plan.badge_label || 'PAKET UNGGULAN')
                  : (plan.badge_label || '');
                const pendingAccent = isPendingVerifying ? '#b45309' : '#1d4ed8';
                const pendingTextColor = isPendingVerifying ? sem.amber : sem.blue;
                const pendingBg = isPendingVerifying ? sem.amberBg : sem.blueBg;

                return (
                  <div
                    key={plan.code}
                    style={{
                      borderRadius: '1rem',
                      padding: '1.5rem',
                      backgroundColor: isPendingTarget
                        ? pendingBg
                        : isCurrent
                          ? 'var(--primary-glow, rgba(16, 185, 129, 0.08))'
                          : hl.isHighlighted
                            ? hl.surfaceBg
                            : 'var(--card-bg, rgba(255, 255, 255, 0.02))',
                      border: isPendingTarget
                        ? `2px solid ${pendingAccent}`
                        : isCurrent
                          ? '2px solid var(--primary)'
                          : hl.isHighlighted
                            ? hl.borderStyle
                            : '1px solid var(--border-light)',
                      boxShadow: isPendingTarget
                        ? `0 10px 26px ${isPendingVerifying ? 'rgba(245, 158, 11, 0.16)' : 'rgba(37, 99, 235, 0.16)'}`
                        : isCurrent
                          ? '0 10px 30px var(--primary-glow)'
                          : hl.isHighlighted
                            ? hl.glowShadow
                            : 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      position: 'relative',
                      transition: 'all 0.25s ease'
                    }}
                  >
                    {/* Top Badge */}
                    {(hl.isHighlighted || Boolean(highlightLabel)) && highlightLabel && (
                      <div style={{
                        position: 'absolute',
                        top: '-12px',
                        right: '1.25rem',
                        background: hl.isHighlighted
                          ? hl.badgeBg
                          : '#334155',
                        color: hl.isHighlighted ? hl.badgeTextColor : '#ffffff',
                        fontSize: '0.68rem',
                        fontWeight: 900,
                        padding: '2px 10px',
                        borderRadius: '20px',
                        boxShadow: hl.isHighlighted ? hl.glowShadow : 'none'
                      }}>
                        {highlightLabel}
                      </div>
                    )}

                    <div>
                      {/* Plan Name & Active Tag */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                          {plan.name}
                        </h3>
                        {isPendingTarget ? (
                          <span style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: pendingAccent,
                            color: '#ffffff'
                          }}>
                            {isPendingVerifying ? 'Sedang Diverifikasi' : 'Menunggu Pembayaran'}
                          </span>
                        ) : isCurrent && (
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)'
                          }}>
                            {hasActivePendingOrder && plan.code === 'free' ? 'Aktif Sementara' : 'Paket Aktif'}
                          </span>
                        )}
                      </div>

                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0 0 1.25rem', minHeight: '36px', lineHeight: 1.45 }}>
                        {plan.description}
                      </p>

                      {/* Price */}
                      <div style={{ marginBottom: '1.25rem' }}>
                        <PlanPriceDisplay
                          plan={plan}
                          accentColor={isProBusiness ? '#d97706' : 'var(--text-primary)'}
                          priceColor="var(--text-primary)"
                          mutedColor="var(--text-muted)"
                          size="lg"
                          periodLabel={pricing.effectivePrice > 0 ? '/bulan' : ''}
                          freeLabel={formatRupiah(0)}
                        />
                      </div>

                      {/* Feature Checklist (Dynamic from Admin Pengelola) */}
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                        borderTop: '1px solid var(--border-light)',
                        paddingTop: '1.25rem',
                        marginBottom: '1.5rem',
                        fontSize: '0.82rem'
                      }}>
                        {dynamicFeatures.map((feat, fIdx) => (
                          <div
                            key={fIdx}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              color: feat.included ? 'var(--text-primary)' : 'var(--text-muted)',
                            }}
                          >
                            {feat.included ? (
                              <Check size={16} style={{ color: isProBusiness ? '#d97706' : 'var(--primary)', flexShrink: 0 }} />
                            ) : (
                              <X size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                            )}
                            <span style={{ fontWeight: feat.highlight ? 700 : 500 }}>{feat.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action CTA Button */}
                    <div>
                      {isPendingTarget ? (
                        <button
                          type="button"
                          onClick={handleOpenPendingOrderDetail}
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.55rem',
                            border: `1.5px solid ${pendingAccent}`,
                            backgroundColor: isPendingVerifying ? sem.amberBg : sem.blueBg,
                            color: pendingTextColor,
                            fontWeight: 800,
                            fontSize: '0.84rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.4rem'
                          }}
                        >
                          <CreditCard size={15} />
                          <span>{isPendingVerifying ? 'Lihat Detail Tagihan' : 'Lanjutkan Pembayaran'}</span>
                        </button>
                      ) : hasActivePendingOrder && !(isCurrent && plan.code === 'free') && plan.code !== 'free' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', textAlign: 'center' }}>
                          <button
                            type="button"
                            disabled={true}
                            data-testid={`locked-plan-btn-${plan.code}`}
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              borderRadius: '0.55rem',
                              background: 'rgba(148, 163, 184, 0.12)',
                              color: 'var(--text-muted)',
                              border: '1px solid var(--border-light)',
                              fontWeight: 700,
                              fontSize: '0.82rem',
                              cursor: 'not-allowed',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.4rem',
                              opacity: 0.78
                            }}
                          >
                            <Lock size={14} />
                            <span>{isPendingVerifying ? 'Terkunci Selama Verifikasi' : 'Selesaikan / Batalkan Tagihan Aktif'}</span>
                          </button>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                            Tersedia setelah tagihan {activePendingOrder?.order_number} selesai.
                          </span>
                        </div>
                      ) : isCurrent ? (
                        plan.code !== 'free' ? (
                          canRenewCurrentPlan ? (
                            <button
                              type="button"
                              disabled={isLoading || internalLoading}
                              onClick={() => openCheckout(plan, 'renewal')}
                              className="btn-primary"
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.75rem',
                                borderRadius: '0.55rem',
                                fontWeight: 800,
                                fontSize: '0.86rem',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.15rem'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <RotateCcw size={14} />
                                <span>Perpanjang Paket Ini</span>
                              </div>
                              <span style={{ fontSize: '0.7rem', opacity: 0.9, fontWeight: 600 }}>
                                {effectiveQuota?.is_in_grace_period 
                                  ? 'Masa Tenggang Aktif' 
                                  : (effectiveQuota?.days_remaining === 0 ? 'Kedaluwarsa Hari Ini' : `Sisa ${effectiveQuota?.days_remaining} hari lagi`)}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={true}
                              style={{
                                width: '100%',
                                padding: '0.65rem 0.75rem',
                                borderRadius: '0.55rem',
                                background: 'rgba(255, 255, 255, 0.04)',
                                color: 'var(--text-muted)',
                                border: '1px solid var(--border-light)',
                                fontWeight: 700,
                                fontSize: '0.84rem',
                                cursor: 'not-allowed',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.2rem',
                                opacity: 0.75
                              }}
                              title={`Paket masih aktif (${effectiveQuota?.days_remaining || 0} hari tersisa). Perpanjang paket baru dibuka saat memasuki masa kedaluwarsa (H-3) atau masa tenggang.`}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <Clock size={14} style={{ color: 'var(--text-muted)' }} />
                                <span>Perpanjang Paket Ini</span>
                              </div>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                Tersedia saat H-3 ({effectiveQuota?.days_remaining || 0} hari tersisa)
                              </span>
                            </button>
                          )
                        ) : (
                          <div style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.55rem',
                            background: 'var(--btn-secondary-bg)',
                            color: 'var(--btn-secondary-text)',
                            border: '1px solid var(--btn-secondary-border)',
                            fontWeight: 800,
                            fontSize: '0.84rem',
                            textAlign: 'center'
                          }}>
                            {hasActivePendingOrder ? 'Aktif Sementara Selama Verifikasi' : 'Paket Aktif Saat Ini'}
                          </div>
                        )
                      ) : getPlanLevel(plan.code) > getPlanLevel(currentPlanCode) ? (
                        <button
                          type="button"
                          disabled={isLoading || internalLoading}
                          onClick={() => openCheckout(plan, 'upgrade')}
                          className="btn-primary"
                          style={{
                            width: '100%',
                            padding: '0.75rem',
                            borderRadius: '0.55rem',
                            fontWeight: 800,
                            fontSize: '0.86rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.4rem',
                            backgroundColor: isProBusiness ? '#92400e' : undefined,
                            backgroundImage: isProBusiness ? 'linear-gradient(135deg, #b45309 0%, #92400e 100%)' : undefined,
                            color: isProBusiness ? '#ffffff' : undefined,
                            border: isProBusiness ? 'none' : undefined
                          }}
                        >
                          <Sparkles size={16} />
                          <span>Upgrade ke {plan.name}</span>
                        </button>
                      ) : plan.code === 'free' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', textAlign: 'center', width: '100%' }}>
                          <div style={{
                            width: '100%',
                            padding: '0.65rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid var(--border-light)',
                            color: 'var(--text-muted)',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.4rem'
                          }}>
                            <CheckCircle2 size={15} style={{ color: 'var(--text-muted)' }} />
                            <span>Status Dasar Otomatis</span>
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                            Otomatis aktif bila masa langganan berbayar berakhir.
                          </span>
                        </div>
                      ) : (() => {
                        const scheduledNextCode = String(effectiveQuota?.next_plan?.code || '').toLowerCase();
                        const isScheduledNextTarget = Boolean(scheduledNextCode && scheduledNextCode === String(plan.code || '').toLowerCase());
                        if (isScheduledNextTarget && canRenewCurrentPlan) {
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', width: '100%' }}>
                              <button
                                type="button"
                                disabled={isLoading || internalLoading}
                                onClick={() => openCheckout(plan, 'upgrade')}
                                className="btn-primary"
                                style={{
                                  width: '100%',
                                  padding: '0.7rem',
                                  borderRadius: '0.55rem',
                                  fontWeight: 800,
                                  fontSize: '0.84rem',
                                  cursor: 'pointer'
                                }}
                              >
                                Bayar &amp; Aktifkan {plan.name}
                              </button>
                              <button
                                type="button"
                                disabled={isLoading || internalLoading}
                                onClick={() => openDowngradeConfirm(plan)}
                                className="btn-secondary"
                                style={{
                                  width: '100%',
                                  padding: '0.55rem',
                                  borderRadius: '0.55rem',
                                  fontWeight: 700,
                                  fontSize: '0.78rem',
                                  borderColor: sem.amberBorder,
                                  color: sem.amber,
                                  cursor: 'pointer'
                                }}
                              >
                                Kelola / Batalkan Jadwal
                              </button>
                            </div>
                          );
                        }
                        if (isScheduledNextTarget) {
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', width: '100%' }}>
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.35rem',
                                padding: '0.32rem 0.65rem',
                                borderRadius: '0.5rem',
                                backgroundColor: sem.amberBg,
                                border: `1px solid ${sem.amberBorder}`,
                                color: sem.amber,
                                fontSize: '0.74rem',
                                fontWeight: 800
                              }}>
                                <Clock size={13} style={{ flexShrink: 0 }} />
                                <span>Terjadwal Siklus Berikutnya</span>
                              </div>
                              <button
                                type="button"
                                disabled={isLoading || internalLoading}
                                onClick={() => openDowngradeConfirm(plan)}
                                className="btn-secondary"
                                style={{
                                  width: '100%',
                                  padding: '0.7rem',
                                  borderRadius: '0.55rem',
                                  fontWeight: 800,
                                  fontSize: '0.82rem',
                                  borderColor: sem.amberBorder,
                                  color: sem.amber,
                                  cursor: 'pointer'
                                }}
                              >
                                Lihat / Batalkan Jadwal
                              </button>
                            </div>
                          );
                        }
                        return (
                          <button
                            type="button"
                            disabled={isLoading || internalLoading}
                            onClick={() => openDowngradeConfirm(plan)}
                            className="btn-secondary"
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              borderRadius: '0.55rem',
                              fontWeight: 800,
                              fontSize: '0.84rem',
                              cursor: 'pointer'
                            }}
                          >
                            {scheduledNextCode ? `Ganti Jadwal ke ${plan.name}` : 'Pilih untuk Siklus Berikutnya'}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* VIEW 2: CHECKOUT (BAYAR & AKTIFKAN) */}
        {modalView === 'checkout' && selectedTargetPlan && (
          <div style={{ padding: '1.75rem 2rem 2.5rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '1.75rem', alignItems: 'start' }}>
              {/* Left Column: Order Summary & Coupon */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-light)',
                borderRadius: '1rem',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.85rem' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>Ringkasan Tagihan</span>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: 'var(--primary-glow)',
                    color: 'var(--primary)',
                    border: '1px solid var(--border-light)'
                  }}>
                    {checkoutType === 'renewal' ? 'PERPANJANGAN' : 'UPGRADE'}
                  </span>
                </div>

                {/* Plan Info Card */}
                <div style={{
                  padding: '1rem',
                  borderRadius: '0.75rem',
                  background: 'var(--btn-secondary-bg)',
                  border: '1px solid var(--btn-secondary-border)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '0.5rem',
                    background: selectedTargetPlan.code === 'pro_business' ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: selectedTargetPlan.code === 'pro_business' ? '#ffffff' : 'var(--on-primary, #ffffff)',
                    flexShrink: 0
                  }}>
                    <Crown size={22} />
                  </div>
                  <div>
                    <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)', display: 'block' }}>{selectedTargetPlan.name}</strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Durasi: 1 Bulan
                    </span>
                  </div>
                </div>

                {/* Calculations */}
                {(() => {
                  const { originalPrice, prorationCredit, discountAmount, finalPrice } = calculateFinalCheckoutPrice();

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                        <span>Harga Paket:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>Rp {originalPrice.toLocaleString('id-ID')}</strong>
                      </div>

                      {prorationCredit > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0284c7', background: 'rgba(2, 132, 199, 0.1)', padding: '0.45rem 0.65rem', borderRadius: '0.45rem', border: '1px solid rgba(2, 132, 199, 0.25)' }}>
                          <span>Kredit Prorata Sisa Paket:</span>
                          <strong>- Rp {prorationCredit.toLocaleString('id-ID')}</strong>
                        </div>
                      )}

                      {discountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981', background: 'rgba(16, 185, 129, 0.1)', padding: '0.45rem 0.65rem', borderRadius: '0.45rem', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                          <span>Diskon Kupon ({appliedCoupon?.code}):</span>
                          <strong>- Rp {discountAmount.toLocaleString('id-ID')}</strong>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                        <span>Biaya Transaksi / Admin:</span>
                        <span style={{ color: '#10b981', fontWeight: 700 }}>Rp 0 (Gratis)</span>
                      </div>

                      <div style={{
                        borderTop: '1px dashed var(--border-light)',
                        paddingTop: '0.85rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline'
                      }}>
                        <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>Total Pembayaran:</span>
                        <div style={{ fontSize: '1.5rem', fontWeight: 900, color: finalPrice === 0 ? '#10b981' : 'var(--primary)' }}>
                          Rp {finalPrice.toLocaleString('id-ID')}
                          {finalPrice === 0 && <span style={{ fontSize: '0.74rem', color: '#10b981', marginLeft: '0.35rem' }}>(100% GRATIS)</span>}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Coupon Code Input (hidden when billing is in maintenance mode) */}
                {!isMaintenance && (
                <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '0.85rem' }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem', display: 'block' }}>
                    Punya Kode Kupon / Diskon?
                  </label>
                  {(() => {
                    const { discountAmount } = calculateFinalCheckoutPrice();
                    if (appliedCoupon) {
                      return (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <Check size={16} color="#10b981" />
                            <div>
                              <strong style={{ fontSize: '0.84rem', color: '#10b981' }}>{appliedCoupon.code}</strong>
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginLeft: '0.4rem' }}>
                                (Hemat Rp {discountAmount.toLocaleString('id-ID')})
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleRemoveCoupon}
                            style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', padding: '0.2rem 0.45rem' }}
                          >
                            Hapus
                          </button>
                        </div>
                      );
                    }
                    return (
                  <div style={{ display: 'flex', gap: '0.4rem', width: '100%', boxSizing: 'border-box' }}>
                    <input
                      {...buildCouponInputProps(setCouponInput, {
                        onAfterChange: () => {
                          if (couponMsg) setCouponMsg(null);
                        },
                      })}
                      placeholder="Contoh: CATAVOR100, GRATISPRO"
                      value={couponInput}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleApplyCoupon();
                            }
                          }}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '0.5rem 0.75rem',
                        fontSize: '0.8rem',
                        borderRadius: '0.5rem',
                        background: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        textTransform: 'uppercase'
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      style={{
                        padding: '0.5rem 0.85rem',
                        borderRadius: '0.5rem',
                        background: 'var(--primary-glow)',
                        border: '1px solid var(--primary)',
                        color: 'var(--primary)',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      Terapkan
                    </button>
                  </div>
                    );
                  })()}
                  {couponMsg && (
                    <div style={{
                      fontSize: '0.74rem',
                      color: couponMsg.type === 'success' ? '#10b981' : '#ef4444',
                      marginTop: '0.4rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}>
                      {couponMsg.type === 'success' ? <Check size={14} /> : <AlertTriangle size={14} />}
                      <span>{couponMsg.text}</span>
                    </div>
                  )}
                </div>
                )}
              </div>

              {/* Right Column: Payment Instructions & Proof Upload */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-light)',
                borderRadius: '1rem',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}>
                {(() => {
                  const { finalPrice } = calculateFinalCheckoutPrice();

                  // Scenario 1: Maintenance Mode
                  if (isMaintenance) {
                    return (
                      <div style={{
                        padding: '1.75rem',
                        borderRadius: '1rem',
                        background: 'rgba(239, 68, 68, 0.08)',
                        border: '1.5px solid rgba(239, 68, 68, 0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                        gap: '1rem'
                      }}>
                        <div style={{
                          width: '56px',
                          height: '56px',
                          borderRadius: '50%',
                          background: 'rgba(239, 68, 68, 0.15)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ef4444'
                        }}>
                          <ShieldAlert size={32} />
                        </div>
                        <div>
                          <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem' }}>
                            {maintenanceTitle}
                          </h4>
                          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                            {maintenanceMessage}
                          </p>
                        </div>
                        <div style={{
                          padding: '0.75rem 1rem',
                          borderRadius: '0.65rem',
                          background: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)',
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)'
                        }}>
                          Transaksi pembayaran checkout langganan ditangguhkan sementara demi keamanan dan peningkatan infrastruktur server.
                        </div>
                        <button
                          type="button"
                          disabled={true}
                          style={{
                            width: '100%',
                            padding: '0.85rem',
                            borderRadius: '0.65rem',
                            background: 'rgba(255, 255, 255, 0.05)',
                            color: 'var(--text-muted)',
                            border: '1px solid var(--border-light)',
                            fontWeight: 800,
                            fontSize: '0.86rem',
                            cursor: 'not-allowed'
                          }}
                        >
                          Pembayaran Sementara Ditangguhkan
                        </button>
                      </div>
                    );
                  }

                  // Scenario 2: 100% Free via Coupon
                  if (finalPrice === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', border: '2px solid #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Sparkles size={32} style={{ color: '#10b981' }} />
                        </div>
                        <div>
                          <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', margin: '0 0 0.4rem' }}>
                            Aktivasi Langganan 100% Bebas Biaya!
                          </h3>
                          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                            Kupon diskon Anda menanggung penuh biaya paket. Tidak perlu melakukan transfer pembayaran.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={internalLoading}
                          onClick={handleProcessCheckout}
                          className="btn-primary"
                          style={{
                            width: '100%',
                            padding: '0.85rem',
                            fontWeight: 800,
                            fontSize: '0.9rem',
                            borderRadius: '0.65rem',
                            marginTop: '0.5rem',
                            cursor: 'pointer'
                          }}
                        >
                          {internalLoading ? 'Mengaktifkan Paket...' : 'Aktifkan Paket Sekarang'}
                        </button>
                      </div>
                    );
                  }

                  const isGateway = activePaymentFamily === 'gateway_aulaa';

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                      <CombinedPaymentMethodPicker
                        selectedFamily={activePaymentFamily}
                        onSelectFamily={handleSelectPaymentFamily}
                        aulaaChannel={aulaaChannel}
                        onSelectAulaaChannel={handleSelectAulaaChannel}
                        manualMethod={paymentMethod}
                        onSelectManualMethod={setPaymentMethod}
                        settings={effectiveSettings}
                        liveMethods={liveAulaaMethods}
                        gatewayReady={aulaaGatewayReady}
                        gatewayStatus={aulaaGatewayStatus}
                      />

                      {isGateway ? (
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          {(gatewayPhase === 'connecting' || gatewayPhase === 'redirecting') && (
                            <GatewayProcessingStepperCard
                              phase={gatewayPhase}
                              channel={aulaaChannel}
                              planName={selectedTargetPlan?.name}
                              amountRupiah={finalPrice}
                              redirectUrl={gatewayRedirectUrl}
                            />
                          )}

                          {gatewayPhase === 'disrupted' && gatewayDisruption && (
                            <GatewayDisruptionPanel
                              disruption={gatewayDisruption}
                              retrying={internalLoading}
                              onSwitchToManual={
                                resolveEnabledPaymentFamilies(effectiveSettings).manualEnabled
                                  ? () => handleSelectPaymentFamily('manual')
                                  : undefined
                              }
                              onRetryGateway={handleProcessCheckout}
                            />
                          )}

                          {gatewayPhase === 'idle' && (
                            <>
                              <div style={{
                                padding: '1.25rem',
                                borderRadius: '0.85rem',
                                background: 'var(--bg-deep, #0f172a)',
                                border: aulaaGatewayReady === false ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid var(--border-light, #334155)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '1rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                    <div style={{
                                      width: '36px',
                                      height: '36px',
                                      borderRadius: '50%',
                                      backgroundColor: aulaaGatewayReady === false ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: aulaaGatewayReady === false ? '#f59e0b' : '#10b981'
                                    }}>
                                      <Zap size={20} />
                                    </div>
                                    <div>
                                      <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary, #f8fafc)', display: 'block' }}>
                                        {aulaaGatewayReady === false ? 'Gerbang Otomatis Aulaa Sedang Gangguan' : 'Gerbang Pembayaran Instan (Aulaa)'}
                                      </strong>
                                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted, #94a3b8)' }}>
                                        {aulaaGatewayReady === false ? 'Koneksi gateway sedang tidak tersedia sementara' : 'Aktivasi otomatis & terenkripsi 256-bit'}
                                      </span>
                                    </div>
                                  </div>
                                  <span style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '0.25rem 0.6rem',
                                    borderRadius: '9999px',
                                    backgroundColor: aulaaGatewayReady === false ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.12)',
                                    border: aulaaGatewayReady === false ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid rgba(16, 185, 129, 0.3)',
                                    color: aulaaGatewayReady === false ? '#f59e0b' : '#10b981',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem'
                                  }}>
                                    <CheckCircle2 size={12} /> {aulaaGatewayReady === false ? 'Gangguan Saluran' : 'Otomatis & Real-time'}
                                  </span>
                                </div>

                                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #cbd5e1)', margin: 0, lineHeight: 1.5 }}>
                                  {aulaaGatewayReady === false
                                    ? buildGatewayIssueCopy(effectiveSettings, 'advisory').message
                                    : 'Anda akan diarahkan ke halaman gerbang pembayaran resmi Aulaa sesuai saluran di atas. Paket toko Anda akan langsung aktif otomatis seketika setelah pembayaran berhasil tanpa perlu konfirmasi manual.'}
                                </p>
                              </div>

                              {/* Submit Button for Aulaa Gateway */}
                              <button
                                type="button"
                                disabled={internalLoading}
                                onClick={handleProcessCheckout}
                                className="btn-primary"
                                style={{
                                  width: '100%',
                                  padding: '0.85rem',
                                  fontWeight: 800,
                                  fontSize: '0.9rem',
                                  borderRadius: '0.65rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.5rem'
                                }}
                              >
                                <span>{internalLoading ? 'Menyiapkan Pembayaran...' : `Lanjut ke Pembayaran Aulaa (Rp ${finalPrice.toLocaleString('id-ID')})`}</span>
                                <ArrowRight size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <>
                          <ManualPaymentDestinationBox
                            method={paymentMethod}
                            settings={effectiveSettings}
                            onDownloadQris={handleDownloadQRIS}
                          />

                          {manualMethodNeedsUniqueCode(paymentMethod) && (
                            <div style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.55rem',
                              background: 'rgba(59, 130, 246, 0.08)',
                              border: '1px solid rgba(59, 130, 246, 0.25)',
                              fontSize: '0.74rem',
                              color: 'var(--text-secondary)',
                              textAlign: 'left',
                              lineHeight: 1.45
                            }}>
                              Kode unik nominal 3-digit akan dialokasikan otomatis pada tagihan Anda untuk mempermudah pengecekan mutasi {paymentMethod === 'ewallet' ? 'e-wallet' : 'transfer bank'} oleh tim admin.
                            </div>
                          )}

                          {/* Manual Verification Form: Sender Name, Phone & Proof Upload */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem', display: 'block' }}>
                                  Nama Akun / Rekening Pengirim: <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <input
                                  type="text"
                                  placeholder="Contoh: Budi Santoso / Akun ShopeePay"
                                  value={senderAccountName}
                                  onChange={(e) => setSenderAccountName(e.target.value)}
                                  style={{
                                    width: '100%',
                                    padding: '0.55rem 0.75rem',
                                    fontSize: '0.82rem',
                                    borderRadius: '0.5rem',
                                    background: 'var(--bg-deep)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem', display: 'block' }}>
                                  Nomor WhatsApp Pengirim:
                                </label>
                                <input
                                  type="tel"
                                  inputMode="tel"
                                  placeholder="Contoh: 0812 3456 7890"
                                  value={formatPhoneInputText(senderPhone)}
                                  onChange={(e) => {
                                    applyPhoneInputWithCaret(e.currentTarget, e.target.value, (formatted) =>
                                      setSenderPhone(formatted)
                                    );
                                  }}
                                  style={{
                                    width: '100%',
                                    padding: '0.55rem 0.75rem',
                                    fontSize: '0.82rem',
                                    fontVariantNumeric: 'tabular-nums',
                                    letterSpacing: '0.02em',
                                    borderRadius: '0.5rem',
                                    background: 'var(--bg-deep)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-primary)',
                                    boxSizing: 'border-box'
                                  }}
                                />
                              </div>

                              {/* Upload Proof */}
                              <div>
                                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem', display: 'block' }}>
                                  Unggah Bukti Transfer: <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <label style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: '1rem',
                                  borderRadius: '0.65rem',
                                  border: '2px dashed var(--border-light)',
                                  background: 'var(--bg-deep)',
                                  cursor: 'pointer',
                                  gap: '0.4rem'
                                }}>
                                  <input type="file" accept="image/*" onChange={handleProofUpload} style={{ display: 'none' }} />
                                  {proofPreview ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                      <img src={proofPreview} alt="Bukti" style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px' }} />
                                      <div style={{ textAlign: 'left' }}>
                                        <span style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 700, display: 'block' }}>
                                          Bukti Berhasil Dipilih
                                        </span>
                                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Klik untuk mengganti gambar</span>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <Upload size={20} style={{ color: 'var(--primary)' }} />
                                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                        {isUploadingProof ? 'Mengunggah...' : 'Klik untuk Pilih File Foto / Struk'}
                                      </span>
                                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Format JPG, PNG, atau WebP (Maks. 5MB)</span>
                                    </>
                                  )}
                                </label>
                              </div>
                            </div>

                          {/* Submit Button for Manual Payment */}
                          <button
                            type="button"
                            disabled={internalLoading || isUploadingProof}
                            onClick={handleProcessCheckout}
                            className="btn-primary"
                            style={{
                              width: '100%',
                              padding: '0.85rem',
                              fontWeight: 800,
                              fontSize: '0.88rem',
                              borderRadius: '0.65rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.45rem'
                            }}
                          >
                                <Sparkles size={16} />
                            <span>{internalLoading ? 'Memproses Aktivasi...' : `Kirim Bukti Pembayaran (Rp ${finalPrice.toLocaleString('id-ID')})`}</span>
                          </button>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: BILLING TRANSITION SHEET (DOWNGRADE ANTAR-TIER) */}
        {modalView === 'downgrade_confirm' && selectedTargetPlan && (() => {
          const activeItemsCount = effectiveQuota?.active_items_count || 0;
          const targetMaxItems = selectedTargetPlan.max_items;
          const isUnlimited = targetMaxItems === -1;
          const isOverQuota = !isUnlimited && activeItemsCount > targetMaxItems;
          const overQuotaCount = isOverQuota ? activeItemsCount - targetMaxItems : 0;
          const targetEffPrice = resolvePlanPricing(selectedTargetPlan).effectivePrice;
          const targetPriceStr = targetEffPrice > 0
            ? `Rp ${targetEffPrice.toLocaleString('id-ID')} / bulan`
            : 'Gratis';
          const expirationDateStr = effectiveQuota?.plan_expires_at
            ? new Date(effectiveQuota.plan_expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : 'akhir periode aktif';
          const scheduledNextCode = String(effectiveQuota?.next_plan?.code || '').toLowerCase();
          const isAlreadyScheduledTarget = Boolean(
            scheduledNextCode && scheduledNextCode === String(selectedTargetPlan.code || '').toLowerCase()
          );
          const isSwitchingSchedule = Boolean(
            scheduledNextCode && scheduledNextCode !== String(selectedTargetPlan.code || '').toLowerCase()
          );

          return (
            <div style={{ padding: '2rem 2.5rem 2.5rem', maxWidth: '640px', margin: '0 auto' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                <div style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: isAlreadyScheduledTarget ? 'rgba(245, 158, 11, 0.14)' : 'rgba(37, 99, 235, 0.12)',
                  border: isAlreadyScheduledTarget ? '2px solid #f59e0b' : '2px solid #3b82f6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem',
                  color: isAlreadyScheduledTarget ? '#d97706' : '#3b82f6'
                }}>
                  {isAlreadyScheduledTarget ? <Clock size={28} /> : <Calendar size={28} />}
                </div>

                <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.45rem' }}>
                  {isAlreadyScheduledTarget
                    ? `Jadwal Penurunan Aktif: ${selectedTargetPlan.name}`
                    : isSwitchingSchedule
                    ? `Ubah Jadwal Siklus ke: ${selectedTargetPlan.name}`
                    : `Pemesanan Siklus Berikutnya: ${selectedTargetPlan.name}`}
                </h3>

                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  {isAlreadyScheduledTarget ? (
                    <>
                      Perubahan ke paket <strong>{selectedTargetPlan.name}</strong> sudah terjadwal dan akan mulai berlaku otomatis saat masa aktif {effectiveQuota?.plan?.name} berakhir pada <strong>{expirationDateStr}</strong>.
                    </>
                  ) : (
                    <>
                      Penyesuaian paket ke <strong>{selectedTargetPlan.name}</strong> akan dijadwalkan dan mulai berlaku saat masa aktif paket Anda saat ini berakhir pada <strong>{expirationDateStr}</strong>.
                    </>
                  )}
                </p>
              </div>

              {isSwitchingSchedule && effectiveQuota?.next_plan && (
                <div style={{
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.38)',
                  borderRadius: '0.85rem',
                  padding: '0.95rem 1.15rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  marginBottom: '1.15rem',
                  textAlign: 'left'
                }}>
                  <Clock size={18} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Anda sudah memiliki jadwal peralihan ke <strong>{effectiveQuota.next_plan.name}</strong>. Mengonfirmasi pilihan ini akan mengganti jadwal sebelumnya ke <strong>{selectedTargetPlan.name}</strong>.
                  </span>
                </div>
              )}

              {/* Live Product Quota Impact Calculator Card */}
              <div style={{
                background: isOverQuota ? 'rgba(245, 158, 11, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                border: isOverQuota ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid rgba(16, 185, 129, 0.35)',
                borderRadius: '0.85rem',
                padding: '1.25rem',
                marginBottom: '1.25rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  {isOverQuota ? (
                    <AlertTriangle size={20} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                  ) : (
                    <CheckCircle2 size={20} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                  )}
                  <div>
                    <strong style={{ fontSize: '0.9rem', color: isOverQuota ? '#f59e0b' : '#10b981', display: 'block', marginBottom: '0.35rem' }}>
                      {isOverQuota ? 'Perhatian: Penyesuaian Kuota Produk' : 'Kalkulator Kuota: Aman 100%'}
                    </strong>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      {isOverQuota ? (
                        <>
                          Toko Anda saat ini memiliki <strong>{activeItemsCount} produk aktif</strong>, sedangkan batas kuota paket {selectedTargetPlan.name} adalah <strong>{targetMaxItems} item</strong>. Sebanyak <strong>{overQuotaCount} produk terlama</strong> akan diarsipkan otomatis saat transisi {expirationDateStr}. Foto &amp; spesifikasi produk tetap tersimpan aman di database dan dapat dipulihkan sewaktu-waktu saat Anda melakukan upgrade.
                        </>
                      ) : (
                        <>
                          Toko Anda memiliki <strong>{activeItemsCount} produk aktif</strong>. Seluruh produk berada di dalam batas kuota <strong>{isUnlimited ? 'Unlimited' : targetMaxItems} item</strong> pada paket {selectedTargetPlan.name}. <strong>Tidak ada produk yang akan diarsipkan.</strong>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Rights and Financial Details */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--border-light)',
                borderRadius: '0.85rem',
                padding: '1.15rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                marginBottom: '1.5rem',
                fontSize: '0.82rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <Check size={16} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                  <span><strong>Sisa Hari Penuh:</strong> Fitur paket {effectiveQuota?.plan?.name} Anda ({effectiveQuota?.days_remaining || 0} hari tersisa) tetap aktif 100% hingga {expirationDateStr} tanpa diputus di tengah jalan.</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <CreditCard size={16} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
                  <span><strong>Biaya Siklus Depan:</strong> {targetPriceStr}. Pembayaran perpanjangan dilakukan secara manual melalui QRIS / Transfer Bank saat jatuh tempo (tanpa auto-debit).</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                  <RotateCcw size={16} style={{ color: '#a855f7', flexShrink: 0, marginTop: '2px' }} />
                  <span><strong>Bisa Dibatalkan Kapan Saja:</strong> Jadwal perubahan paket ini dapat Anda batalkan sewaktu-waktu sebelum tanggal {expirationDateStr} melalui dashboard langganan.</span>
                </div>
              </div>

              {isAlreadyScheduledTarget ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {canRenewCurrentPlan && selectedTargetPlan.code !== 'free' && (
                    <button
                      type="button"
                      disabled={internalLoading}
                      onClick={() => openCheckout(selectedTargetPlan, 'upgrade')}
                      className="btn-primary"
                      style={{
                        width: '100%',
                        padding: '0.8rem',
                        borderRadius: '0.55rem',
                        fontWeight: 800,
                        fontSize: '0.86rem',
                        cursor: internalLoading ? 'not-allowed' : 'pointer'
                      }}
                    >
                      Bayar &amp; Aktifkan {selectedTargetPlan.name}
                    </button>
                  )}
                  <div style={{ display: 'flex', gap: '0.85rem' }}>
                    <button
                      type="button"
                      onClick={() => changeView('plans')}
                      className="btn-secondary"
                      style={{ flex: 1, padding: '0.75rem', borderRadius: '0.55rem', fontWeight: 700, fontSize: '0.86rem', cursor: 'pointer' }}
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={internalLoading}
                      onClick={handleCancelDowngradeSchedule}
                      style={{
                        flex: 1.35,
                        padding: '0.75rem',
                        borderRadius: '0.55rem',
                        fontWeight: 800,
                        fontSize: '0.86rem',
                        backgroundColor: 'rgba(239, 68, 68, 0.14)',
                        border: '1.5px solid rgba(239, 68, 68, 0.45)',
                        color: '#ef4444',
                        cursor: internalLoading ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {internalLoading ? 'Membatalkan...' : 'Batalkan Jadwal Penurunan'}
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '0.85rem' }}>
                  <button
                    type="button"
                    onClick={() => changeView('plans')}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '0.75rem', borderRadius: '0.55rem', fontWeight: 700, fontSize: '0.86rem', cursor: 'pointer' }}
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    disabled={internalLoading}
                    onClick={handleConfirmDowngrade}
                    className="btn-primary"
                    style={{
                      flex: 1.3,
                      padding: '0.75rem',
                      borderRadius: '0.55rem',
                      fontWeight: 800,
                      fontSize: '0.86rem',
                      cursor: 'pointer'
                    }}
                  >
                    {internalLoading
                      ? 'Menyimpan Jadwal...'
                      : isSwitchingSchedule
                      ? `Ganti Jadwal ke ${selectedTargetPlan.name}`
                      : 'Konfirmasi Jadwal Penyesuaian'}
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* VIEW 4: ORDER HISTORY / RIWAYAT TAGIHAN */}
        {modalView === 'orders' && (
          <div style={{ padding: '1.5rem 2rem 2.5rem' }}>
            {loadingOrders ? (
              <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.6rem', display: 'block', opacity: 0.7 }} />
                Memuat riwayat transaksi langganan...
              </div>
            ) : orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
                <Receipt size={38} style={{ color: 'var(--text-muted)', opacity: 0.5 }} />
                <strong style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>Belum Ada Riwayat Transaksi</strong>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Transaksi invoice dan bukti pembayaran langganan Anda akan tercatat di sini.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {orders.map((ord: any) => {
                  const status = String(ord.payment_status || ord.status || 'pending').toLowerCase();
                  const isPaid = status === 'paid';
                  const isPending = status === 'pending';
                  const isPendingVerification = status === 'pending_verification';
                  const isRejected = status === 'rejected';
                  const isFailed = status === 'failed';
                  const isExpired = status === 'expired';
                  const isCancelled = status === 'cancelled' || status === 'canceled';

                  const statusBg = isPaid ? sem.emeraldBg : isPending ? sem.amberBg : isPendingVerification ? sem.blueBg : (isRejected || isFailed) ? sem.redBg : sem.slateBg;
                  const statusColor = isPaid ? sem.emerald : isPending ? sem.amber : isPendingVerification ? sem.blue : (isRejected || isFailed) ? sem.red : sem.slate;
                  const statusBorder = isPaid ? sem.emeraldBorder : isPending ? sem.amberBorder : isPendingVerification ? sem.blueBorder : (isRejected || isFailed) ? sem.redBorder : sem.slateBorder;
                  const statusLabel = isPaid ? 'Lunas / Aktif' : isPending ? 'Menunggu Pembayaran' : isPendingVerification ? 'Menunggu Verifikasi Admin' : isRejected ? 'Ditolak' : isFailed ? 'Pembayaran Gagal' : isExpired ? 'Kedaluwarsa' : isCancelled ? 'Dibatalkan' : status;

                  const mode = ord.payment_mode || (ord.final_amount === 0 ? 'coupon_free' : 'gateway_aulaa');
                  const isCoupon = mode === 'coupon_free' || ord.final_amount === 0;
                  const isGateway = mode === 'gateway_aulaa';
                  const isManualBank = mode === 'manual_bank' || ord.payment_method === 'bank';

                  let modeLabel = 'Manual QRIS';
                  let ModeIcon = QrCode;
                  let modeColor = sem.emerald;
                  let modeBg = sem.emeraldBg;
                  let modeBorder = sem.emeraldBorder;

                  if (isCoupon) {
                    modeLabel = 'Kupon Promo';
                    ModeIcon = Tag;
                    modeColor = sem.emerald;
                    modeBg = sem.emeraldBg;
                    modeBorder = sem.emeraldBorder;
                  } else if (isGateway) {
                    modeLabel = 'Gateway Aulaa';
                    ModeIcon = Zap;
                    modeColor = sem.sky;
                    modeBg = sem.skyBg;
                    modeBorder = sem.skyBorder;
                  } else if (isManualBank) {
                    modeLabel = 'Transfer Bank';
                    ModeIcon = Building2;
                    modeColor = sem.slate;
                    modeBg = sem.slateBg;
                    modeBorder = sem.slateBorder;
                  }

                  const planName = (() => {
                    switch (ord.plan_code) {
                      case 'free': return 'Gratis Terbatas';
                      case 'pro_starter': return 'Pro Starter';
                      case 'pro_business': return 'Pro Bisnis';
                      default: return ord.plan_code || 'Paket Langganan';
                    }
                  })();

                  return (
                    <div
                      key={ord.id || ord.order_number}
                      style={{
                        padding: '1.15rem 1.35rem',
                        borderRadius: '0.85rem',
                        background: 'rgba(255, 255, 255, 0.02)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '1.25rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '0.6rem',
                          background: modeBg,
                          color: modeColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <ModeIcon size={20} />
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.94rem', color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                              {ord.order_number}
                            </strong>
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: statusBg,
                              color: statusColor,
                              border: `1px solid ${statusBorder}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem'
                            }}>
                              {isPaid && <CheckCircle2 size={11} />}
                              {isPendingVerification && <Clock size={11} />}
                              {isPending && <AlertCircle size={11} />}
                              {isRejected && <XCircle size={11} />}
                              <span>{statusLabel}</span>
                            </span>
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              background: modeBg,
                              color: modeColor,
                              border: `1px solid ${modeBorder}`
                            }}>
                              {modeLabel}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Paket: <strong style={{ color: 'var(--text-primary)' }}>{planName}</strong> ({ord.billing_cycle === 'annual' ? 'Tahunan' : 'Bulanan'}) • Dipesan: {new Date(ord.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </div>
                          {isRejected && ord.rejection_reason && (
                            <div style={{ fontSize: '0.74rem', color: sem.red, marginTop: '0.25rem', fontWeight: 700 }}>
                              Alasan Penolakan: {ord.rejection_reason}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.45rem' }}>
                        <div>
                          <div style={{ fontSize: '1.08rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                            {ord.final_amount === 0 ? 'Rp 0 (Gratis)' : `Rp ${ord.final_amount?.toLocaleString('id-ID')}`}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleOpenDesktopOrder(ord)}
                            style={{
                              minHeight: '34px',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '0.45rem',
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <FileText size={13} />
                            <span>Rincian Transaksi</span>
                          </button>

                          {isPending && isGateway && ord.gateway_payment_link && (
                            <a
                              href={ord.gateway_payment_link}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                minHeight: '34px',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '0.45rem',
                                background: 'var(--primary)',
                                color: 'var(--on-primary, #ffffff)',
                                fontSize: '0.74rem',
                                fontWeight: 800,
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <ExternalLink size={13} />
                              <span>Bayar Online</span>
                            </a>
                          )}

                          {isPending && isGateway && ord.gateway_reference && (
                            <button
                              type="button"
                              disabled={syncingOrderId === ord.id}
                              onClick={() => handleSyncOrder(ord.id)}
                              style={{
                                minHeight: '34px',
                                padding: '0.35rem 0.75rem',
                                borderRadius: '0.45rem',
                                background: 'var(--btn-secondary-bg)',
                                border: '1px solid var(--btn-secondary-border)',
                                color: 'var(--btn-secondary-text)',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <RefreshCw size={13} className={syncingOrderId === ord.id ? 'animate-spin' : ''} />
                              <span>{syncingOrderId === ord.id ? 'Sinkron...' : 'Cek Status'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* DESKTOP DETAIL INSPECTOR MODAL */}
            {selectedDesktopOrder && !previewDesktopProofImg && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.75)',
                  backdropFilter: 'blur(5px)',
                  WebkitBackdropFilter: 'blur(5px)',
                  zIndex: 999999,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '2rem',
                  animation: 'fadeIn 0.2s ease'
                }}
                onClick={handleCloseDesktopOrder}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Detail Pesanan Langganan"
                  style={{
                    width: '100%',
                    maxWidth: '680px',
                    maxHeight: '90vh',
                    backgroundColor: 'var(--bg-card, #1e293b)',
                    borderRadius: '1rem',
                    border: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                    overflow: 'hidden'
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* MODAL HEADER */}
                  <div style={{
                    padding: '1.25rem 1.5rem',
                    borderBottom: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '0.5rem',
                        background: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--primary, #10b981)'
                      }}>
                        <Receipt size={22} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                          Rincian Transaksi Langganan
                        </h4>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          #{selectedDesktopOrder.order_number}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Tutup rincian transaksi"
                      onClick={handleCloseDesktopOrder}
                      style={{
                        padding: '0.4rem',
                        borderRadius: '0.4rem',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      <X size={20} />
                    </button>
                  </div>

                  {/* MODAL BODY */}
                  <div style={{
                    padding: '1.35rem 1.5rem',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1.1rem'
                  }}>
                    {selectedDesktopOrder._isHydrating ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0' }}>
                        <div style={{ height: '90px', borderRadius: '0.75rem', background: 'rgba(255,255,255,0.05)', animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: '120px', borderRadius: '0.75rem', background: 'rgba(255,255,255,0.05)', animation: 'pulse 1.5s infinite' }} />
                        <div style={{ height: '150px', borderRadius: '0.75rem', background: 'rgba(255,255,255,0.05)', animation: 'pulse 1.5s infinite' }} />
                      </div>
                    ) : (
                      <>
                        {/* FINANCIAL SUMMARY */}
                    <div style={{
                      padding: '1.1rem',
                      borderRadius: '0.75rem',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid var(--border-light, #334155)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.6rem'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Paket Langganan</span>
                        <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                          {(() => {
                            switch (selectedDesktopOrder.plan_code) {
                              case 'free': return 'Gratis Terbatas';
                              case 'pro_starter': return 'Pro Starter';
                              case 'pro_business': return 'Pro Bisnis';
                              default: return selectedDesktopOrder.plan_code || 'Paket Langganan';
                            }
                          })()}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Siklus Penagihan</span>
                        <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                          {selectedDesktopOrder.billing_cycle === 'annual' ? 'Tahunan (12 Bulan)' : 'Bulanan (1 Bulan)'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Waktu Pemesanan</span>
                        <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                          {new Date(selectedDesktopOrder.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                      {selectedDesktopOrder.paid_at && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Waktu Lunas</span>
                          <span style={{ fontSize: '0.84rem', color: sem.emerald, fontWeight: 700 }}>
                            {new Date(selectedDesktopOrder.paid_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                      )}
                      <div style={{ height: '1px', backgroundColor: 'var(--border-light, #334155)', margin: '0.25rem 0' }} />
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Harga Paket Asli</span>
                        <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                          Rp {Number(selectedDesktopOrder.original_amount || selectedDesktopOrder.final_amount || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                      {selectedDesktopOrder.discount_amount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.82rem', color: sem.emerald }}>Potongan Diskon Kupon</span>
                          <span style={{ fontSize: '0.86rem', color: sem.emerald, fontWeight: 700 }}>
                            -Rp {Number(selectedDesktopOrder.discount_amount).toLocaleString('id-ID')}
                          </span>
                        </div>
                      )}
                      {selectedDesktopOrder.unique_code > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '0.82rem', color: 'var(--primary)' }}>Kode Unik Transfer</span>
                          <span style={{ fontSize: '0.86rem', color: 'var(--primary)', fontWeight: 700 }}>
                            +Rp {selectedDesktopOrder.unique_code}
                          </span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.2rem' }}>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>Total Pembayaran</strong>
                        <strong style={{ fontSize: '1.15rem', color: 'var(--primary)', fontWeight: 900 }}>
                          {selectedDesktopOrder.final_amount === 0 ? 'Rp 0' : `Rp ${Number(selectedDesktopOrder.final_amount || 0).toLocaleString('id-ID')}`}
                        </strong>
                      </div>
                    </div>

                    {/* CONTEXTUAL BLOCK */}
                    {(() => {
                      const mode = selectedDesktopOrder.payment_mode || (selectedDesktopOrder.final_amount === 0 ? 'coupon_free' : 'gateway_aulaa');
                      const isGateway = mode === 'gateway_aulaa';
                      const isCoupon = mode === 'coupon_free' || selectedDesktopOrder.final_amount === 0;
                      const isManual = !isGateway && !isCoupon;

                      const st = selectedDesktopOrder.payment_status || selectedDesktopOrder.status;
                      const isPending = st === 'pending';
                      const isPaid = st === 'paid';
                      const isPendingVerif = st === 'pending_verification';
                      const isRejected = st === 'rejected';

                      if (isGateway) {
                        return (
                          <div style={{
                            padding: '1.1rem',
                            borderRadius: '0.75rem',
                            background: 'rgba(14, 165, 233, 0.04)',
                            border: '1px solid rgba(14, 165, 233, 0.2)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.85rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <Zap size={18} color={sem.sky} />
                              <strong style={{ fontSize: '0.88rem', color: sem.sky }}>
                                Saluran Gateway: Aulaa.co Payment Gateway
                              </strong>
                            </div>

                            {selectedDesktopOrder.gateway_reference && (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: isDark ? 'rgba(0,0,0,0.25)' : 'var(--bg-deep, #f8fafc)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                              }}>
                                <div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ID Transaksi Gateway Aulaa</div>
                                  <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)', fontFamily: 'monospace', fontWeight: 700 }}>
                                    {selectedDesktopOrder.gateway_reference}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (navigator.clipboard) {
                                      navigator.clipboard.writeText(selectedDesktopOrder.gateway_reference);
                                      setCopiedDesktopRefToast(true);
                                      setTimeout(() => setCopiedDesktopRefToast(false), 2000);
                                    }
                                  }}
                                  style={{
                                    padding: '0.4rem 0.8rem',
                                    borderRadius: '0.45rem',
                                    border: '1px solid var(--border-light)',
                                    background: 'var(--bg-card)',
                                    color: copiedDesktopRefToast ? sem.emerald : 'var(--text-primary)',
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.4rem'
                                  }}
                                >
                                  {copiedDesktopRefToast ? <Check size={13} /> : <Copy size={13} />}
                                  <span>{copiedDesktopRefToast ? 'Tersalin' : 'Salin ID'}</span>
                                </button>
                              </div>
                            )}

                            {isPending && isGatewayOrderSessionMissing(selectedDesktopOrder) && (
                              <UninitializedGatewayOrderNotice
                                orderNumber={selectedDesktopOrder.order_number}
                                cancelling={cancellingOrderId === selectedDesktopOrder.id}
                                onCancelOrder={() => handleCancelPendingOrder(selectedDesktopOrder.id)}
                                manualFallbackAvailable={resolveEnabledPaymentFamilies(effectiveSettings).manualEnabled}
                              />
                            )}

                            {syncFeedback && syncFeedback.orderId === selectedDesktopOrder.id && (
                              <GatewaySyncFeedbackBanner
                                feedback={syncFeedback}
                                onDismiss={() => setSyncFeedback(null)}
                              />
                            )}

                            {isPending && (
                              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                                {selectedDesktopOrder.gateway_payment_link && (
                                  <a
                                    href={selectedDesktopOrder.gateway_payment_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      flex: 1,
                                      minHeight: '42px',
                                      padding: '0.5rem 1rem',
                                      borderRadius: '0.5rem',
                                      background: 'var(--primary)',
                                      color: 'var(--on-primary, #ffffff)',
                                      fontSize: '0.84rem',
                                      fontWeight: 800,
                                      textDecoration: 'none',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.4rem'
                                    }}
                                  >
                                    <ExternalLink size={15} />
                                    <span>Buka Halaman Pembayaran Aulaa</span>
                                  </a>
                                )}
                                <button
                                  type="button"
                                  disabled={syncingOrderId === selectedDesktopOrder.id}
                                  onClick={() => handleSyncOrder(selectedDesktopOrder.id)}
                                  style={{
                                    minHeight: '42px',
                                    padding: '0.5rem 1.25rem',
                                    borderRadius: '0.5rem',
                                    background: 'rgba(255,255,255,0.08)',
                                    border: '1px solid rgba(255,255,255,0.15)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.82rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.4rem'
                                  }}
                                >
                                  <RefreshCw size={14} className={syncingOrderId === selectedDesktopOrder.id ? 'animate-spin' : ''} />
                                  <span>{syncingOrderId === selectedDesktopOrder.id ? 'Menyinkronkan...' : 'Sinkronkan Status Gateway'}</span>
                                </button>
                                {!isGatewayOrderSessionMissing(selectedDesktopOrder) && (
                                  <button
                                    type="button"
                                    disabled={cancellingOrderId === selectedDesktopOrder.id}
                                    onClick={() => handleCancelPendingOrder(selectedDesktopOrder.id)}
                                    style={{
                                      minHeight: '42px',
                                      padding: '0.5rem 1rem',
                                      borderRadius: '0.5rem',
                                      background: sem.redBg,
                                      border: `1px solid ${sem.redBorder}`,
                                      color: sem.red,
                                      fontSize: '0.8rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.4rem'
                                    }}
                                  >
                                    <XCircle size={14} />
                                    <span>{cancellingOrderId === selectedDesktopOrder.id ? 'Membatalkan...' : 'Batalkan Tagihan'}</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {isPaid && (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.emeraldBg,
                                border: `1px solid ${sem.emeraldBorder}`,
                                color: sem.emerald,
                                fontSize: '0.82rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <CheckCircle2 size={16} />
                                <span>Pembayaran telah berhasil diverifikasi oleh sistem gateway Aulaa.</span>
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (isManual) {
                        const isBank = mode === 'manual_bank' || selectedDesktopOrder.payment_method === 'bank';
                        return (
                          <div style={{
                            padding: '1.1rem',
                            borderRadius: '0.75rem',
                            background: 'rgba(16, 185, 129, 0.04)',
                            border: '1px solid rgba(16, 185, 129, 0.2)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.85rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              {isBank ? <Building2 size={18} color="var(--primary)" /> : <QrCode size={18} color="var(--primary)" />}
                              <strong style={{ fontSize: '0.88rem', color: 'var(--primary)' }}>
                                Metode: {isBank ? 'Transfer Bank' : 'Manual QRIS'} (Verifikasi Tim Catavor)
                              </strong>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.82rem' }}>
                              <div>
                                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.76rem' }}>Nama Pemilik Rekening / Akun:</span>
                                <strong style={{ color: 'var(--text-primary)' }}>{selectedDesktopOrder.sender_account_name || '-'}</strong>
                              </div>
                              <div>
                                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.76rem' }}>No. WhatsApp / Kontak:</span>
                                <span style={{ color: 'var(--text-primary)' }}>{selectedDesktopOrder.sender_phone || '-'}</span>
                              </div>
                            </div>

                            {/* PROOF PREVIEW */}
                            {(() => {
                              const resolvedProof = resolveProofImageUrl(selectedDesktopOrder, token);
                              return (
                                <div>
                                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.45rem' }}>
                                    Foto Bukti Pembayaran:
                                  </span>
                                  {resolvedProof ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                      <div
                                        onClick={() => handleOpenDesktopProof(resolvedProof)}
                                        style={{
                                          width: '90px',
                                          height: '90px',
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
                                          storeSlug={activeStoreSlug}
                                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                        <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                          Bukti Transfer Tersimpan
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenDesktopProof(resolvedProof)}
                                          style={{
                                            minHeight: '34px',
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
                                            gap: '0.4rem'
                                          }}
                                        >
                                          <Eye size={13} />
                                          <span>Perbesar Foto Bukti</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{
                                      padding: '0.75rem',
                                      borderRadius: '0.5rem',
                                      background: sem.amberBg,
                                      border: `1px dashed ${sem.amberBorder}`,
                                      color: sem.amber,
                                      fontSize: '0.78rem'
                                    }}>
                                      Belum ada foto bukti pembayaran yang diunggah.
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {/* STATUS CALLOUTS */}
                            {isPendingVerif && (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.blueBg,
                                border: `1px solid ${sem.blueBorder}`,
                                color: sem.blue,
                                fontSize: '0.8rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <Clock size={16} />
                                <span>Bukti transfer sedang dalam antrean verifikasi staf keuangan Catavor (1x24 jam kerja).</span>
                              </div>
                            )}

                            {isRejected && (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.redBg,
                                border: `1px solid ${sem.redBorder}`,
                                color: sem.red,
                                fontSize: '0.8rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.25rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800 }}>
                                  <XCircle size={16} />
                                  <span>Pembayaran Ditolak Admin</span>
                                </div>
                                <div style={{ fontSize: '0.76rem', marginTop: '0.2rem' }}>
                                  Alasan: <strong>{selectedDesktopOrder.rejection_reason || 'Bukti transfer tidak valid atau dana belum masuk mutasi.'}</strong>
                                </div>
                              </div>
                            )}

                            {isPaid && (
                              <div style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '0.5rem',
                                background: sem.emeraldBg,
                                border: `1px solid ${sem.emeraldBorder}`,
                                color: sem.emerald,
                                fontSize: '0.8rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}>
                                <CheckCircle2 size={16} />
                                <span>Pembayaran telah diverifikasi sah oleh admin dan paket toko aktif.</span>
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (isCoupon) {
                        return (
                          <div style={{
                            padding: '1.1rem',
                            borderRadius: '0.75rem',
                            background: sem.emeraldBg,
                            border: `1px solid ${sem.emeraldBorder}`,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.7rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <Tag size={18} color={sem.emerald} />
                              <strong style={{ fontSize: '0.88rem', color: sem.emerald }}>
                                Promosi Kupon Diskon 100%
                              </strong>
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                              Kode Voucher: <strong style={{ color: sem.emerald }}>{selectedDesktopOrder.coupon_code || 'PROMO100'}</strong>
                            </div>
                            <div style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: sem.emeraldBg,
                              border: `1px solid ${sem.emeraldBorder}`,
                              color: sem.emerald,
                              fontSize: '0.78rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem'
                            }}>
                              <CheckCircle2 size={15} />
                              <span>Paket langganan aktif seketika tanpa pembayaran tunai.</span>
                            </div>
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
                    padding: '1rem 1.5rem',
                    borderTop: '1px solid var(--border-light, #334155)',
                    backgroundColor: 'var(--bg-deep, #0f172a)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '0.75rem'
                  }}>
                    <button
                      type="button"
                      onClick={handleCloseDesktopOrder}
                      style={{
                        minHeight: '40px',
                        padding: '0.5rem 1.85rem',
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

            {/* INTERACTIVE LIGHTBOX MODAL WITH ZOOM / PAN */}
            {previewDesktopProofImg && createPortal(
              <ProofLightbox
                imageUrl={previewDesktopProofImg}
                onClose={handleCloseDesktopProof}
                isMobile={false}
              />,
              document.body
            )}
          </div>
        )}
    </div>
  );

  if (!isOpen && !isPage) return null;

  if (isPage) {
    return (
      <div style={{
        width: '100%',
        maxWidth: modalView === 'plans' ? '1240px' : '960px',
        margin: '0 auto',
        padding: '0.25rem 0 3rem',
        animation: 'fadeIn 0.25s ease',
        transition: 'max-width 0.3s ease'
      }}>
        {innerModalContent}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paket Langganan dan Pembayaran"
      style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.82)',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 999999,
      padding: '1.25rem'
    }}>
      {innerModalContent}
    </div>
  );
};

export const SubscriptionPage: React.FC<Omit<SubscriptionModalProps, 'isOpen'> & { isOpen?: boolean }> = (props) => {
  return <SubscriptionModal {...props} isOpen={true} isPage={true} />;
};

export const QuotaDashboardWidget: React.FC<{
  quota: StoreQuotaData | null;
  onOpenUpgrade: () => void;
}> = ({ quota, onOpenUpgrade }) => {
  if (!quota) return null;

  const planName = quota.plan?.name || 'Gratis Terbatas';
  const isFree = quota.plan?.code === 'free';
  const hasPendingOrder = Boolean(quota.pending_order && ['pending', 'pending_verification'].includes(String(quota.pending_order.payment_status || '').toLowerCase()));
  const isUnlimited = quota.max_items === -1;
  const maxImagesPerItem = Math.max(1, Number(quota.plan?.max_images_per_item || 10));
  const showFupWarning = Boolean(quota.is_storage_over_limit || (quota.storage_usage_percent ?? 0) >= 90);

  return (
    <div style={{
      padding: '1.25rem 1.5rem',
      borderRadius: '1rem',
      background: 'var(--card-bg, var(--bg-card, rgba(255, 255, 255, 0.03)))',
      border: '1px solid var(--border-light)',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.06)',
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem'
    }}>
      {/* Top row: Plan Badge & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '0.6rem',
            background: isFree ? 'var(--btn-secondary-bg, rgba(255,255,255,0.06))' : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isFree ? 'var(--text-secondary)' : '#ffffff'
          }}>
            <Crown size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <strong style={{ fontSize: '0.98rem', color: 'var(--text-primary)' }}>{planName}</strong>
              {quota.plan?.has_verified_badge && (
                <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: '#3b82f6', color: '#fff' }}>
                  ✓ Terverifikasi
                </span>
              )}
            </div>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {isFree ? 'Katalog digital esensial kuota 15 item' : (quota.days_remaining > 0 ? `Sisa masa aktif: ${quota.days_remaining} hari` : 'Perlu diperpanjang')}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenUpgrade}
          className={hasPendingOrder ? "btn-secondary" : (isFree ? "btn-primary" : "btn-secondary")}
          style={{
            padding: '0.45rem 1rem',
            borderRadius: '0.5rem',
            fontSize: '0.82rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            ...(hasPendingOrder ? {
              borderColor: 'rgba(217,119,6,0.45)',
              color: 'var(--brand)',
            } : {}),
          }}
        >
          {hasPendingOrder ? (
            <>
              <Clock size={14} style={{ flexShrink: 0 }} />
              <span>Cek Status Tagihan</span>
            </>
          ) : isFree ? (
            <>
              <Sparkles size={14} style={{ flexShrink: 0 }} />
              <span>Upgrade ke Pro</span>
            </>
          ) : (
            <>
              <Settings2 size={14} style={{ flexShrink: 0 }} />
              <span>Kelola Langganan</span>
            </>
          )}
        </button>
      </div>

      {/* Focused Quota Bar: Active Items + Automatic WebP Optimization */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', paddingTop: '0.25rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.82rem', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
              <Package size={14} style={{ color: 'var(--primary)' }} /> Kuota Item Aktif
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '3px' }}>
              <strong style={{ color: 'var(--text-primary)', fontSize: '0.9rem', fontWeight: 800 }}>
                {quota.active_items_count?.toLocaleString('id-ID') ?? '—'}
              </strong>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem', fontWeight: 600 }}>
                / {isUnlimited ? '∞' : `${quota.max_items?.toLocaleString('id-ID') ?? '—'} Item`}
              </span>
            </div>
          </div>
          <div style={{ height: '6px', borderRadius: '3px', background: 'var(--border-light, rgba(0,0,0,0.06))', overflow: 'hidden' }}>
            {isUnlimited ? (
              <div style={{
                height: '100%',
                width: '100%',
                background: 'var(--primary)',
                borderRadius: '3px',
                opacity: 0.85
              }} />
            ) : (
              <div style={{
                height: '100%',
                width: `${Math.min(quota.items_usage_percent ?? 0, 100)}%`,
                background: quota.is_items_over_limit ? '#ef4444' : quota.items_usage_percent > 80 ? '#f59e0b' : 'var(--primary)',
                borderRadius: '3px',
                transition: 'width 0.3s ease'
              }} />
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.1rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
              <Sparkles size={11} style={{ color: 'var(--primary)' }} />
              <span>{`Hingga ${maxImagesPerItem} foto HD/item (kompresi WebP otomatis)`}</span>
            </span>
            {quota.archived_items_count > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700, color: 'var(--status-warning-text, #92400e)' }}>
                <Archive size={11} strokeWidth={2.2} /> {quota.archived_items_count.toLocaleString('id-ID')} Diarsipkan
              </span>
            )}
          </div>
        </div>

        {/* Fair-Usage Warning Banner: shown ONLY in rare emergency >= 90% or over FUP limit */}
        {showFupWarning && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.5rem 0.7rem',
            borderRadius: '0.55rem',
            background: quota.is_storage_over_limit ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            border: `1px solid ${quota.is_storage_over_limit ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
            color: quota.is_storage_over_limit ? 'var(--status-danger-text, #b91c1c)' : 'var(--status-warning-text, #92400e)',
            fontSize: '0.74rem',
            fontWeight: 700,
          }}>
            <HardDrive size={13} style={{ flexShrink: 0 }} />
            <span>
              {quota.is_storage_over_limit
                ? 'Batas penggunaan wajar (Fair Usage) media tercapai. Hapus foto tidak terpakai atau upgrade paket.'
                : 'Penggunaan media mendekati batas wajar (Fair Usage). Hapus foto lama yang tidak terpakai atau upgrade paket.'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
