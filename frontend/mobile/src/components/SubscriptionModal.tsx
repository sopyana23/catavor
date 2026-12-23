import { useCheckoutProof } from '../../../shared/subscription/useCheckoutProof';
import { useCheckoutStart } from '../../../shared/navigation/useCheckoutStart';
import { normalizeQuickWANumber } from '../../../shared/whatsapp/quickStoreWhatsApp';
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { buildCouponInputProps } from '../../../shared/coupon/couponInputProps';
import { 
  Crown, 
  Package, 
  AlertTriangle, 
  CheckCircle2, 
  Sparkles,
  Check,
  X,
  CreditCard,
  QrCode,
  Copy,
  Upload,
  Receipt,
  Clock,
  RotateCcw,
  Archive,
  ShieldAlert,
  Zap,
  ExternalLink,
  RefreshCw,
  Calendar,
  Tag,
  Building2,
  XCircle,
  Eye,
  Info,
  Lock
} from 'lucide-react';
import { ProofLightbox } from './ProofLightbox';
import { AuthenticatedProofImage } from '../../../shared/finance/AuthenticatedProofImage';
import { SubscriptionPendingStatusCard } from '../../../shared/finance/SubscriptionPendingStatusCard';
import { isDarkThemeName, useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme';
import { resolveSubscriptionSubViewFromLocation } from '../../../shared/subscription/planHelpers';
import { getPlanFeaturesList, resolvePlanHighlight, resolvePlanPricing } from '../../../shared/subscription/planHelpers';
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

import { resolveProofImageUrl, getPlanLevel } from '../utils/mobileSubscriptionHelpers';
import {
  MobileQuotaWidget,
  type SubscriptionPlanData,
  type StoreQuotaData,
  type SubscriptionPageProps,
  type SubscriptionModalProps,
} from './MobileQuotaWidget';
export {
  MobileQuotaWidget,
  type SubscriptionPlanData,
  type StoreQuotaData,
  type SubscriptionPageProps,
  type SubscriptionModalProps,
};

export const SubscriptionPage: React.FC<SubscriptionPageProps> = ({
  quota,
  currentQuota,
  plans,
  settings = {},
  onScheduleDowngrade,
  onSuccessUpgrade,
  onOpenHelp,
  activeView,
  onViewChange,
  apiBase = 'http://localhost:8000/api',
  token,
  isLoading = false,
  initialOrders,
  initialSelectedOrder,
  initialProofUrl
}) => {
  const effectiveQuota = currentQuota || quota;
  const activeStoreSlug = (effectiveQuota as any)?.store_slug || '';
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
    subtleSurface: isDark ? 'rgba(255, 255, 255, 0.05)' : 'var(--bg-deep, #f8fafc)',
    insetSurface: isDark ? 'rgba(0, 0, 0, 0.25)' : 'var(--bg-deep, #f8fafc)',
  };
  const [modalView, setModalView] = useState<'plans' | 'checkout' | 'downgrade_confirm' | 'orders'>(() => {
    const resolved = resolveSubscriptionSubViewFromLocation();
    return resolved !== 'plans' ? resolved : (activeView || 'plans');
  });
  const billingCycle = 'monthly' as const;
  const [restoringArchived, setRestoringArchived] = useState(false);
  const [selectedTargetPlan, setSelectedTargetPlan] = useState<SubscriptionPlanData | null>(null);
  const checkoutRoot = useCheckoutStart(modalView === 'checkout' && !!selectedTargetPlan);
  const [checkoutType, setCheckoutType] = useState<'upgrade' | 'renewal'>('upgrade');

  // Invoices / Orders State
  const [orders, setOrders] = useState<any[]>(() => initialOrders || []);
  const ordersRef = useRef<any[]>(orders);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [syncingOrderId, setSyncingOrderId] = useState<number | null>(null);

  // Detail Inspector & LightBox State (Mobile Order History)
  const [selectedDetailOrder, setSelectedDetailOrder] = useState<any | null>(() => initialSelectedOrder || null);
  const [copiedRefToast, setCopiedRefToast] = useState(false);
  const [previewProofImg, setPreviewProofImg] = useState<string | null>(() => initialProofUrl || null);
  const [isHydratingInitialOrder, setIsHydratingInitialOrder] = useState<boolean>(() => {
    if (initialProofUrl) return false;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('order') && params.get('proof') && !initialProofUrl);
    }
    return false;
  });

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

  const fetchOrdersRef = useRef<() => void>(() => {});
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Sync external activeView changes
  const [prevActiveView, setPrevActiveView] = useState(activeView);
  if (prevActiveView !== activeView) {
    setPrevActiveView(activeView);
    if (activeView && activeView !== modalView) {
      setModalView(activeView);
    }
  }

  const changeView = (
    nextView: 'plans' | 'checkout' | 'downgrade_confirm' | 'orders',
    targetPlan?: SubscriptionPlanData | null,
    checkoutMode?: 'upgrade' | 'renewal',
    replaceEntry = false
  ) => {
    setActionSuccess(null);
    setActionError(null);
    setModalView(nextView);
    if (onViewChange) {
      onViewChange(nextView);
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (nextView === 'plans') {
        params.delete('view');
        params.delete('plan');
        params.delete('type');
        params.delete('order');
        params.delete('proof');
        const q = params.toString();
        const targetUrl = `${window.location.pathname}${q ? '?' + q : ''}`;
        if (window.history.state?.subView) {
          window.history.replaceState({ ...window.history.state, subView: null }, '', targetUrl);
        }
      } else {
        params.set('view', nextView === 'downgrade_confirm' ? 'downgrade' : nextView);
        if (nextView !== 'orders') {
          params.delete('order');
          params.delete('proof');
        }
        const activePlan = targetPlan || selectedTargetPlan;
        if (activePlan?.code) {
          params.set('plan', activePlan.code);
        }
        if (checkoutMode) {
          params.set('type', checkoutMode);
        } else if (nextView === 'checkout' && checkoutType) {
          params.set('type', checkoutType);
        }
        const q = params.toString();
        const targetUrl = `${window.location.pathname}?${q}`;
        window.history[replaceEntry ? 'replaceState' : 'pushState'](
          {
            subView: nextView,
            plan: activePlan?.code,
            type: checkoutMode || checkoutType
          },
          '',
          targetUrl
        );
      }
    }
  };

  const activePendingOrderRef = useRef<boolean>(false);
  const isPendingVerifyingRef = useRef<boolean>(false);

  // Real-time synchronization on browser Back / gesture navigation
  useEffect(() => {
    const handleSubPopState = () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const resolvedSub = resolveSubscriptionSubViewFromLocation(window.location);
      const planParam = params.get('plan');
      const typeParam = params.get('type') as 'upgrade' | 'renewal' | null;
      const proofParam = params.get('proof');

      if (resolvedSub === 'checkout') {
        const matched = (planParam && plans && plans.length > 0)
          ? plans.find(p => p.code?.toLowerCase() === planParam.toLowerCase())
          : undefined;
        if (!matched || matched.code === 'free' || activePendingOrderRef.current) {
          setModalView('plans');
          if (onViewChange) onViewChange('plans');
          if (activePendingOrderRef.current) {
            setActionError(
              isPendingVerifyingRef.current
                ? 'Anda masih memiliki pembayaran paket yang sedang diverifikasi admin.'
                : 'Selesaikan atau batalkan tagihan aktif terlebih dahulu sebelum memilih paket lain.'
            );
          }
          params.delete('view');
          params.delete('plan');
          params.delete('type');
          const q = params.toString();
          window.history.replaceState({ ...window.history.state, subView: null }, '', `${window.location.pathname}${q ? '?' + q : ''}`);
          return;
        }
        setSelectedTargetPlan(matched);
        setModalView('checkout');
        if (onViewChange) onViewChange('checkout');
        if (typeParam) setCheckoutType(typeParam);
      } else if (resolvedSub === 'downgrade_confirm') {
        const matched = (planParam && plans && plans.length > 0)
          ? plans.find(p => p.code?.toLowerCase() === planParam.toLowerCase())
          : undefined;
        if (!matched) {
          setModalView('plans');
          if (onViewChange) onViewChange('plans');
          return;
        }
        setSelectedTargetPlan(matched);
        setModalView('downgrade_confirm');
        if (onViewChange) onViewChange('downgrade_confirm');
      } else if (resolvedSub === 'orders') {
        setModalView('orders');
        if (onViewChange) onViewChange('orders');
        if (!proofParam) {
          setPreviewProofImg(null);
        }
        if (window.history.state?.subView !== 'order_detail' && !proofParam) {
          setSelectedDetailOrder(null);
        }
        if (orders.length === 0) {
          fetchOrdersRef.current();
        }
      } else {
        setModalView('plans');
        if (onViewChange) onViewChange('plans');
        setSelectedDetailOrder(null);
        setPreviewProofImg(null);
        setActionError(null);
      }
    };

    window.addEventListener('popstate', handleSubPopState);
    return () => window.removeEventListener('popstate', handleSubPopState);
  }, [plans, onViewChange, orders.length]);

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
  const [senderPhone] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const { beginProofUpload, clearProof, paymentProofUrl, proofPreview, isUploadingProof } = useCheckoutProof(
    activeStoreSlug, selectedTargetPlan?.code, selectedTargetPlan ? resolvePlanPricing(selectedTargetPlan).effectivePrice : 0,
    Number(effectiveQuota?.remaining_credit_amount || 0), appliedCoupon,
  );
  const [couponMsg, setCouponMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Lock body scroll when overlay/modal is open
  useEffect(() => {
    if (previewProofImg !== null || selectedDetailOrder !== null || isHydratingInitialOrder) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [previewProofImg, selectedDetailOrder, isHydratingInitialOrder]);

  // Gesture physics for Apple-Style Bottom Sheet Detail
  const [detailSheetDragY, setDetailSheetDragY] = useState(0);
  const [isDetailSheetDragging, setIsDetailSheetDragging] = useState(false);
  const [isDetailSheetClosing, setIsDetailSheetClosing] = useState(false);
  const detailDragStartYRef = useRef(0);
  const detailSheetCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (detailSheetCloseTimerRef.current !== null) {
        window.clearTimeout(detailSheetCloseTimerRef.current);
        detailSheetCloseTimerRef.current = null;
      }
    };
  }, []);

  // URL State Synced Modal & LightBox Navigation Handlers
  const handleOpenOrderDetail = (ord: any) => {
    setSelectedDetailOrder(ord);
    setDetailSheetDragY(0);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.set('view', 'orders');
      params.delete('order');
      params.delete('proof');
      const q = params.toString();
      window.history.pushState(
        { subView: 'order_detail', orderId: ord.order_number || ord.id },
        '',
        `${window.location.pathname}?${q}`
      );
    }
  };

  const handleCloseOrderDetail = () => {
    setSelectedDetailOrder(null);
    setPreviewProofImg(null);
    setDetailSheetDragY(0);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (window.history.state?.subView === 'order_detail' && window.history.length > 1) {
        window.history.back();
        return;
      }
      if (params.has('order') || params.has('proof')) {
        params.delete('order');
        params.delete('proof');
        const q = params.toString();
        window.history.replaceState(
          { ...window.history.state, subView: 'orders' },
          '',
          `${window.location.pathname}${q ? '?' + q : ''}`
        );
      }
    }
  };

  const handleOpenProofLightbox = (rawUrl?: string, ord?: any) => {
    const targetOrd = ord || selectedDetailOrder;
    const finalUrl = resolveProofImageUrl(targetOrd, token) || rawUrl || '';
    if (!finalUrl) return;

    setPreviewProofImg(finalUrl);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.set('view', 'orders');
      if (targetOrd) {
        params.set('order', targetOrd.order_number || String(targetOrd.id));
      }
      params.set('proof', '1');
      const q = params.toString();
      window.history.pushState(
        { subView: 'order_proof', orderId: targetOrd?.order_number || targetOrd?.id },
        '',
        `${window.location.pathname}?${q}`
      );
    }
  };

  const handleCloseProofLightbox = () => {
    setPreviewProofImg(null);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (window.history.state?.subView === 'order_proof' && window.history.length > 1) {
        window.history.back();
        return;
      }
      params.delete('proof');
      params.delete('order');
      const q = params.toString();
      window.history.replaceState(
        { ...window.history.state, subView: 'orders' },
        '',
        `${window.location.pathname}${q ? '?' + q : ''}`
      );
      setSelectedDetailOrder(null);
    }
  };

  const handleDetailTouchStart = (e: React.TouchEvent) => {
    if (isDetailSheetClosing) return;
    detailDragStartYRef.current = e.touches[0].clientY;
    setIsDetailSheetDragging(true);
  };

  const handleDetailTouchMove = (e: React.TouchEvent) => {
    if (!isDetailSheetDragging) return;
    const currentY = e.touches[0].clientY;
    const delta = currentY - detailDragStartYRef.current;
    setDetailSheetDragY(delta < 0 ? Math.max(-24, delta * 0.18) : delta);
  };

  const handleDetailDismissAnimated = () => {
    if (isDetailSheetClosing) return;
    setIsDetailSheetDragging(false);
    setIsDetailSheetClosing(true);
    detailSheetCloseTimerRef.current = window.setTimeout(() => {
      detailSheetCloseTimerRef.current = null;
      setIsDetailSheetClosing(false);
      handleCloseOrderDetail();
    }, 240);
  };

  const handleDetailTouchEnd = () => {
    setIsDetailSheetDragging(false);
    if (detailSheetDragY >= 70) {
      handleDetailDismissAnimated();
    } else {
      setDetailSheetDragY(0);
    }
  };

  const handleCopyGatewayRef = (refId: string) => {
    if (!refId) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(refId);
      setCopiedRefToast(true);
      setTimeout(() => setCopiedRefToast(false), 2000);
    }
  };

  // Action Feedback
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
    void modalView;
    void activeView;
    void apiBase;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchFreshPlatformSettingsRef.current();
    });
    return () => {
      cancelled = true;
    };
  }, [modalView, activeView, apiBase]);

  const [prevFamilyCheck, setPrevFamilyCheck] = useState<{
    aulaaGatewayReady: boolean | undefined;
    livePlatformSettings: Record<string, any>;
    settings: Record<string, any>;
  } | null>(null);
  if (
    !prevFamilyCheck ||
    prevFamilyCheck.aulaaGatewayReady !== aulaaGatewayReady ||
    prevFamilyCheck.livePlatformSettings !== livePlatformSettings ||
    prevFamilyCheck.settings !== settings
  ) {
    setPrevFamilyCheck({ aulaaGatewayReady, livePlatformSettings, settings });
    if (!userPickedFamily) {
      const merged = { ...(settings || {}), ...(livePlatformSettings || {}) };
      const fam = resolveEnabledPaymentFamilies(merged);
      if (fam.isCombined && fam.manualEnabled && aulaaGatewayReady === false) {
        setSelectedPaymentFamily('manual');
      }
    }
  }

  useEffect(() => {
    const handleSyncSettings = () => {
      void fetchFreshPlatformSettingsRef.current();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'catavor_platform_settings_updated') {
        void fetchFreshPlatformSettingsRef.current();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchFreshPlatformSettingsRef.current();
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
  }, []);

  const effectiveSettings = { ...settings, ...livePlatformSettings };

  const availableManualKey = `${String(effectiveSettings?.payment_manual_qris_enabled)}|${String(effectiveSettings?.payment_manual_bank_enabled)}|${String(effectiveSettings?.payment_manual_ewallet_enabled)}`;
  const aulaaChannelConfigKey = `${String(effectiveSettings?.payment_aulaa_channel_qris)}|${String(effectiveSettings?.payment_aulaa_channel_va)}|${String(effectiveSettings?.payment_aulaa_channel_ewallet)}|${String(effectiveSettings?.payment_aulaa_channel_cc)}`;
  const [prevPaymentConstraintKey, setPrevPaymentConstraintKey] = useState<{
    availableManualKey: string;
    aulaaChannelConfigKey: string;
    liveAulaaMethods: AulaaMethodOption[] | null;
    paymentMethod: ManualMethodId;
    aulaaChannel: string;
  } | null>(null);
  if (
    !prevPaymentConstraintKey ||
    prevPaymentConstraintKey.availableManualKey !== availableManualKey ||
    prevPaymentConstraintKey.aulaaChannelConfigKey !== aulaaChannelConfigKey ||
    prevPaymentConstraintKey.liveAulaaMethods !== liveAulaaMethods ||
    prevPaymentConstraintKey.paymentMethod !== paymentMethod ||
    prevPaymentConstraintKey.aulaaChannel !== aulaaChannel
  ) {
    setPrevPaymentConstraintKey({
      availableManualKey,
      aulaaChannelConfigKey,
      liveAulaaMethods,
      paymentMethod,
      aulaaChannel,
    });
    const availableManual = resolveAvailableManualMethods(effectiveSettings);
    if (availableManual.length > 0 && !availableManual.includes(paymentMethod)) {
      setPaymentMethod(availableManual[0]);
    }
    const availability = resolveAvailableAulaaCategories(effectiveSettings, liveAulaaMethods);
    const nextChannel = pickFallbackAulaaChannel(aulaaChannel, availability, liveAulaaMethods);
    if (nextChannel !== aulaaChannel) {
      setAulaaChannel(nextChannel);
    }
  }

  const currentPlanCode = effectiveQuota?.plan?.code || 'free';
  const activePendingOrder = effectiveQuota?.pending_order || null;
  const hasActivePendingOrder = Boolean(
    activePendingOrder &&
    ['pending', 'pending_verification'].includes(String(activePendingOrder.payment_status || '').toLowerCase())
  );
  const isPendingVerifying = String(activePendingOrder?.payment_status || '').toLowerCase() === 'pending_verification';
  useLayoutEffect(() => {
    activePendingOrderRef.current = Boolean(hasActivePendingOrder);
    isPendingVerifyingRef.current = isPendingVerifying;
  });

  useEffect(() => {
    if ((modalView === 'checkout' || modalView === 'downgrade_confirm') && !selectedTargetPlan) {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const planParam = params.get('plan');
        if (planParam && plans && plans.length > 0 && !hasActivePendingOrder) {
          return;
        }
        params.delete('view');
        params.delete('plan');
        params.delete('type');
        const q = params.toString();
        window.history.replaceState({ ...window.history.state, subView: null }, '', `${window.location.pathname}${q ? '?' + q : ''}`);
      }
      const timer = window.setTimeout(() => {
        setModalView('plans');
        if (onViewChange) onViewChange('plans');
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [modalView, selectedTargetPlan, plans, hasActivePendingOrder, onViewChange]);
  const pendingTargetPlanCode = String(activePendingOrder?.plan_code || '').toLowerCase();
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);

  const handleOpenPendingOrderDetail = async () => {
    changeView('orders');
    if (activePendingOrder) {
      let matched = ordersRef.current.find(
        (o: any) =>
          Number(o.id) === Number(activePendingOrder.id) ||
          (activePendingOrder.order_number && String(o.order_number) === String(activePendingOrder.order_number))
      );
      if (!matched) {
        try {
          const res = await fetch(`${apiBase}/subscription/orders`, {
            headers: {
              'Accept': 'application/json',
            }
          });
          const data = await res.json();
          if (res.ok && data.success) {
            const list = data.data || data.orders || [];
            setOrders(list);
            matched = list.find(
              (o: any) =>
                Number(o.id) === Number(activePendingOrder.id) ||
                (activePendingOrder.order_number && String(o.order_number) === String(activePendingOrder.order_number))
            );
          }
        } catch {
          // Gunakan ringkasan pending_order sebagai fallback jika gagal mengambil daftar
        }
      }
      const orderObj = matched || {
        ...activePendingOrder,
        plan: { code: activePendingOrder.plan_code, name: activePendingOrder.plan_name }
      };
      setSelectedDetailOrder(orderObj);
      setPreviewProofImg(resolveProofImageUrl(orderObj, token));
    }
  };

  const handleCancelPendingOrder = async (orderId: number) => {
    setCancellingOrderId(orderId);
    setActionError(null);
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
      if (selectedDetailOrder && selectedDetailOrder.id === orderId) {
        setSelectedDetailOrder(null);
      }
      await fetchOrders();
      if (onSuccessUpgrade) onSuccessUpgrade();
    } catch (err: any) {
      setActionError(err.message || 'Gagal membatalkan tagihan.');
    } finally {
      setCancellingOrderId(null);
    }
  };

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

  const openCheckout = (targetPlan: SubscriptionPlanData, type: 'upgrade' | 'renewal', replaceEntry = false) => {
    if (hasActivePendingOrder) {
      setActionError(
        isPendingVerifying
          ? 'Anda masih memiliki pembayaran paket yang sedang diverifikasi admin.'
          : 'Selesaikan atau batalkan tagihan aktif terlebih dahulu sebelum memilih paket lain.'
      );
      setModalView('plans');
      if (onViewChange) onViewChange('plans');
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        params.delete('view');
        params.delete('plan');
        params.delete('type');
        const q = params.toString();
        window.history.replaceState({ ...window.history.state, subView: null }, '', `${window.location.pathname}${q ? '?' + q : ''}`);
      }
      return;
    }
    setSelectedTargetPlan(targetPlan);
    setCheckoutType(type);
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMsg(null);
    clearProof();
    setActionSuccess(null);
    setActionError(null);
    changeView('checkout', targetPlan, type, replaceEntry);
  };

  const openedInitialPlan = useRef(false);
  const openCheckoutRef = useRef(openCheckout);
  useLayoutEffect(() => {
    openCheckoutRef.current = openCheckout;
  });

  useEffect(() => {
    // Detect ?plan= query param to auto-open checkout
    if (typeof window === 'undefined' || !plans || plans.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const planParam = params.get('plan');
    if (!planParam) return;
    const matched = plans.find(p => p.code?.toLowerCase() === planParam.toLowerCase());
    if (!matched || matched.code === 'free' || openedInitialPlan.current) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      openedInitialPlan.current = true;
      openCheckoutRef.current(matched, params.get('type') === 'renewal' ? 'renewal' : 'upgrade', true);
    });
    return () => {
      cancelled = true;
    };
  }, [plans]);

  const openDowngradeConfirm = (targetPlan: SubscriptionPlanData) => {
    if (hasActivePendingOrder) {
      setActionError('Selesaikan atau batalkan tagihan langganan aktif terlebih dahulu sebelum menjadwalkan perubahan paket.');
      return;
    }
    setSelectedTargetPlan(targetPlan);
    setActionSuccess(null);
    setActionError(null);
    changeView('downgrade_confirm');
  };

  const fetchOrders = async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch(`${apiBase}/subscription/orders`, {
        headers: {
          'Accept': 'application/json',
        }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const orderList = data.data || data.orders || [];
        setOrders(orderList);

        // Re-hydrate proof lightbox on load / refresh ONLY if viewing proof detail
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const orderParam = params.get('order');
          const proofParam = params.get('proof');
          if (orderParam && proofParam && orderList.length > 0) {
            const matched = orderList.find((o: any) =>
              String(o.order_number).toLowerCase() === orderParam.toLowerCase() ||
              String(o.id) === orderParam
            );
            if (matched) {
              setSelectedDetailOrder(matched);
              setPreviewProofImg(resolveProofImageUrl(matched, token));
            } else {
              setSelectedDetailOrder(null);
              setPreviewProofImg(null);
            }
          } else if (orderParam && !proofParam) {
            params.delete('order');
            const q = params.toString();
            window.history.replaceState(
              { ...window.history.state, subView: 'orders' },
              '',
              `${window.location.pathname}${q ? '?' + q : ''}`
            );
            setSelectedDetailOrder(null);
            setPreviewProofImg(null);
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch subscription orders', err);
    } finally {
      setLoadingOrders(false);
      setIsHydratingInitialOrder(false);
    }
  };
  const isHydratingInitialOrderRef = useRef(isHydratingInitialOrder);
  useLayoutEffect(() => {
    ordersRef.current = orders;
    fetchOrdersRef.current = fetchOrders;
    isHydratingInitialOrderRef.current = isHydratingInitialOrder;
  });

  // Auto-fetch orders on mount or when switching to 'orders' view or when hydrating from URL
  useEffect(() => {
    if (modalView === 'orders' || activeView === 'orders' || isHydratingInitialOrderRef.current) {
      if (ordersRef.current.length === 0) {
        fetchOrdersRef.current();
      }
    }
  }, [modalView, activeView]);

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setActionError('File bukti transfer harus berupa gambar (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setActionError('Ukuran file maksimal 5MB.');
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
        if (!finishUpload()) return;
        setActionError(data.message || 'Gagal mengunggah bukti pembayaran ke server. Silakan coba lagi.');
      }
    } catch {
      if (!finishUpload()) return;
      setActionError('Gagal mengunggah bukti pembayaran ke server. Periksa koneksi lalu coba ulang.');
    }
  };

  const handleApplyCoupon = async () => {
    setActionError(null);
    const cleanCode = couponInput.trim().toUpperCase();
    if (!cleanCode) {
      setCouponMsg({ type: 'error', text: 'Masukkan kode kupon terlebih dahulu.' });
      return;
    }

    if (!selectedTargetPlan) return;

    try {
      const res = await fetch(`${apiBase}/subscription/verify-coupon`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        },
        body: JSON.stringify({
          code: cleanCode,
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
        return;
      }
      setAppliedCoupon(null);
      setCouponMsg({ type: 'error', text: data.message || `Kode kupon tidak valid atau tidak dapat digunakan.` });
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

  const calculateFinalCheckoutPrice = () => {
    if (!selectedTargetPlan) return { originalPrice: 0, prorationCredit: 0, discountAmount: 0, finalPrice: 0 };

    const originalPrice = resolvePlanPricing(selectedTargetPlan).effectivePrice;
    const prorationCredit =
      checkoutType === 'upgrade' &&
      getPlanLevel(selectedTargetPlan.code) > getPlanLevel(effectiveQuota?.plan?.code || 'free')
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

    if (discountAmount > netBeforeCoupon) discountAmount = netBeforeCoupon;
    const finalPrice = Math.max(0, netBeforeCoupon - discountAmount);

    return { originalPrice, prorationCredit, discountAmount, finalPrice };
  };

  const handleProcessCheckout = async () => {
    if (!selectedTargetPlan) return;

    const { isMaintenance: maint } = resolveEnabledPaymentFamilies(effectiveSettings);
    if (maint) {
      setActionError('Sistem transaksi pembayaran sedang dalam masa pemeliharaan berkala.');
      return;
    }

    setActionError(null);

    const activeFamily = resolveEffectiveCheckoutFamily(selectedPaymentFamily, effectiveSettings);
    const { finalPrice, discountAmount } = calculateFinalCheckoutPrice();
    const isGateway = finalPrice > 0 && activeFamily === 'gateway_aulaa';

    if (isUploadingProof) return;
    if (couponInput.trim() && !appliedCoupon) {
      setActionError('Terapkan kupon terlebih dahulu atau kosongkan kode untuk melanjutkan tanpa kupon.');
      return;
    }
    if (finalPrice > 0 && !isGateway && !paymentProofUrl) {
      setActionError('Mohon unggah bukti transfer pembayaran hingga selesai terlebih dahulu.');
      return;
    }

    if (finalPrice > 0 && !isGateway && !senderAccountName.trim()) {
      setActionError('Mohon isi nama akun pengirim untuk verifikasi mutasi.');
      return;
    }

    setInternalLoading(true);
    if (isGateway) {
      setGatewayDisruption(null);
      setGatewayRedirectUrl(null);
      setGatewayPhase('connecting');
    }

    try {
      const orderPaymentMode = finalPrice === 0
        ? 'coupon_free'
        : isGateway
          ? 'gateway_aulaa'
          : resolveOrderPaymentModeForManual(paymentMethod);

      const durationMonths = 1;

      const res = await fetch(`${apiBase}/subscription/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
        },
        body: JSON.stringify({
          plan_code: selectedTargetPlan.code,
          expected_unit_price: resolvePlanPricing(selectedTargetPlan).effectivePrice,
          expected_discount_amount: discountAmount,
          expected_final_amount: finalPrice,
          order_type: checkoutType,
          type: checkoutType,
          duration_months: durationMonths,
          billing_cycle: billingCycle,
          coupon_code: appliedCoupon ? appliedCoupon.code : '',
          payment_method: finalPrice === 0 ? 'coupon_free' : (isGateway ? aulaaChannel : paymentMethod),
          payment_mode: finalPrice === 0 ? 'coupon_free' : orderPaymentMode,
          sender_account_name: senderAccountName.trim(),
          sender_phone: normalizeQuickWANumber(senderPhone),
          payment_proof_url: finalPrice === 0 || isGateway ? '' : paymentProofUrl,
          redirect_url: window.location.href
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
        throw new Error(data.message || 'Gagal memproses transaksi langganan.');
      }

      if (data.order?.gateway_payment_link) {
        setGatewayRedirectUrl(data.order.gateway_payment_link);
        setGatewayPhase('redirecting');
        window.setTimeout(() => {
          window.location.href = data.order.gateway_payment_link;
        }, 450);
        return;
      }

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

      if (finalPrice === 0) {
        setActionSuccess(
          checkoutType === 'renewal'
            ? `Paket ${selectedTargetPlan.name} berhasil diperpanjang.`
            : `Katalog Anda kini aktif pada paket ${selectedTargetPlan.name}.`
        );
        setModalView('plans');
        if (onSuccessUpgrade) onSuccessUpgrade();
      } else {
        const ordNum = data.order?.order_number || data.order?.invoice_number || '';
        const uniqueMsg = data.order?.unique_code ? ` (termasuk kode unik +Rp ${data.order.unique_code})` : '';
        setActionSuccess(`Pesanan #${ordNum} berhasil dibuat!${uniqueMsg} Verifikator akan memproses aktivasi paket Anda.`);
        setModalView('orders');
        fetchOrders();
      }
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
        setActionError(err.message || 'Terjadi kesalahan sistem.');
      }
    } finally {
      setInternalLoading(false);
    }
  };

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
      if (updatedOrd && selectedDetailOrder && selectedDetailOrder.id === orderId) {
        setSelectedDetailOrder((prev: any) => (prev ? { ...prev, ...updatedOrd } : prev));
      }
      if (res.ok && data.success) {
        const msg = data.message || 'Sinkronisasi status berhasil.';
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
        setActionSuccess(msg);
        fetchOrders();
        if (isPaid && onSuccessUpgrade) {
          onSuccessUpgrade();
        }
      } else {
        const errMsg = data.message || 'Gagal menyinkronkan status pesanan.';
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

  const handleConfirmDowngrade = async () => {
    if (!selectedTargetPlan) return;

    setActionError(null);
    setInternalLoading(true);
    try {
      if (onScheduleDowngrade) {
        await onScheduleDowngrade(selectedTargetPlan.code);
      } else {
        const res = await fetch(`${apiBase}/subscription/schedule-downgrade`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...(activeStoreSlug ? { 'X-Store-Slug': activeStoreSlug } : {})
          },
          body: JSON.stringify({ target_plan_code: selectedTargetPlan.code })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Gagal menjadwalkan penurunan paket.');
        }
      }

      changeView('plans');
      setActionSuccess(`Perubahan ke paket ${selectedTargetPlan.name} berhasil dijadwalkan pada akhir periode langganan.`);
      if (onSuccessUpgrade) onSuccessUpgrade();
    } catch (err: any) {
      setActionError(err.message || 'Terjadi kesalahan saat menjadwalkan downgrade.');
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

  if (isHydratingInitialOrder) {
    return (
      <div style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'var(--bg-deep)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '1rem',
        color: 'var(--text-primary)',
        fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif"
      }}>
        <div style={{
          width: '54px',
          height: '54px',
          borderRadius: '1rem',
          background: 'var(--primary-soft)',
          border: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
        }}>
          <Receipt size={26} className="animate-pulse" style={{ color: '#10b981' }} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <h3 style={{ fontSize: '0.98rem', fontWeight: 800, margin: '0 0 0.3rem 0', color: '#f8fafc' }}>
            Memuat Bukti Pembayaran...
          </h3>
          <p style={{ fontSize: '0.76rem', color: '#94a3b8', margin: 0 }}>
            Menyiapkan informasi bukti transfer transaksi
          </p>
        </div>
        <div style={{
          width: '160px',
          height: '3px',
          borderRadius: '999px',
          backgroundColor: 'rgba(255,255,255,0.08)',
          overflow: 'hidden',
          position: 'relative'
        }}>
          <div style={{
            position: 'absolute',
            inset: 0,
            width: '40%',
            borderRadius: '999px',
            background: 'linear-gradient(90deg, #10b981, #38bdf8)',
            animation: 'loaderSlide 1.2s infinite ease-in-out'
          }} />
        </div>
        <style>{`
          @keyframes loaderSlide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(350%); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div 
      ref={checkoutRoot}
      className="subscription-page-container animate-fade-in"
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
        paddingBottom: '2.5rem'
      }}
    >
      {/* Top Segmented Navigation Tabs (Pilihan Paket vs Riwayat Tagihan) - Only displayed in Plans & Orders view */}
      {(modalView === 'plans' || modalView === 'orders') && (
        <div 
          style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 1fr',
            gap: '0.35rem',
            padding: '0.3rem', 
            background: 'var(--card-bg-gradient, var(--bg-card))',
            border: '1px solid var(--border-light)',
            borderRadius: '0.85rem',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
          }}
        >
          <button
            type="button"
            onClick={() => changeView('plans')}
            style={{
              minHeight: '44px',
              padding: '0.55rem 0.75rem',
              borderRadius: '0.65rem',
              border: modalView === 'plans' ? `1px solid ${sem.blueBorder}` : '1px solid transparent',
              background: modalView === 'plans' ? sem.blueBg : 'transparent',
              color: modalView === 'plans' ? sem.blue : 'var(--text-secondary)',
              fontWeight: 800,
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease'
            }}
          >
            <Crown size={16} />
            <span>Paket</span>
          </button>

          <button
            type="button"
            onClick={() => {
              fetchOrders();
              changeView('orders');
            }}
            style={{
              minHeight: '44px',
              padding: '0.55rem 0.75rem',
              borderRadius: '0.65rem',
              border: modalView === 'orders' ? `1px solid ${sem.blueBorder}` : '1px solid transparent',
              background: modalView === 'orders' ? sem.blueBg : 'transparent',
              color: modalView === 'orders' ? sem.blue : 'var(--text-secondary)',
              fontWeight: 800,
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease'
            }}
          >
            <Receipt size={16} />
            <span>Riwayat</span>
          </button>
        </div>
      )}

      {/* Main Page Content Body */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem'
      }}>
          {/* Action Success Notice (di daftar paket & riwayat tagihan) */}
          {(modalView === 'plans' || modalView === 'orders') && actionSuccess && (
            <div style={{
              padding: '0.85rem 0.9rem',
              borderRadius: '0.8rem',
              background: 'color-mix(in srgb, var(--bg-card, #0f172a) 88%, #10b981 12%)',
              border: '1.5px solid rgba(16, 185, 129, 0.45)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '0.7rem',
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
              <div style={{ flex: 1, minWidth: 0, paddingTop: '0.1rem' }}>
                <span style={{
                  display: 'block',
                  color: 'var(--text-primary, #f8fafc)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  lineHeight: 1.4,
                  overflowWrap: 'break-word'
                }}>
                  {actionSuccess}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActionSuccess(null)}
                aria-label="Tutup Pesan"
                style={{
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '0.5rem',
                  border: `1px solid ${sem.emeraldBorder}`,
                  backgroundColor: sem.emeraldBg,
                  color: sem.emerald,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Action Error Alert */}
          {actionError && (
            <div style={{
              padding: '0.85rem 0.9rem',
              borderRadius: '0.8rem',
              background: 'color-mix(in srgb, var(--bg-card, #0f172a) 88%, #ef4444 12%)',
              border: '1.5px solid rgba(239, 68, 68, 0.45)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '0.7rem',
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
              <div style={{ flex: 1, minWidth: 0, paddingTop: '0.1rem' }}>
                <span style={{
                  display: 'block',
                  color: 'var(--text-primary, #f8fafc)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  lineHeight: 1.4,
                  overflowWrap: 'break-word'
                }}>
                  {actionError}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Tutup Peringatan"
                style={{
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '0.5rem',
                  border: `1px solid ${sem.redBorder}`,
                  backgroundColor: sem.redBg,
                  color: sem.red,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Scheduled Downgrade Notice */}
          {modalView === 'plans' && effectiveQuota?.next_plan && (
            <div style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.75rem',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={18} style={{ color: '#d97706', flexShrink: 0 }} />
                <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                  Jadwal Turun Paket Aktif
                </strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Katalog akan beralih ke <strong>{effectiveQuota.next_plan.name}</strong> setelah masa aktif saat ini berakhir.
              </p>
              <button
                type="button"
                disabled={internalLoading}
                onClick={handleCancelDowngradeSchedule}
                style={{
                  alignSelf: 'flex-start',
                  marginTop: '0.25rem',
                  minHeight: '44px',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '0.5rem',
                  background: sem.amberBg,
                  border: `1px solid ${sem.amberBorder}`,
                  color: sem.amber,
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <RotateCcw size={14} />
                <span>Batalkan Penurunan Paket</span>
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
              padding: '0.85rem 1rem',
              borderRadius: '0.65rem',
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.18) 0%, rgba(245, 158, 11, 0.18) 100%)',
              border: '1px solid rgba(239, 68, 68, 0.4)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <AlertTriangle size={17} style={{ color: '#ef4444' }} />
                <strong style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                  Masa Tenggang Aktif {graceDaysLeft > 0 ? `(Sisa ${graceDaysLeft} Hari)` : '(Berakhir Hari Ini)'}
                </strong>
              </div>
              <p style={{ margin: '0 0 0.65rem', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Masa langganan telah berakhir. Segera perpanjang agar produk katalog tidak diarsipkan otomatis.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => openCheckout(effectiveQuota.plan, 'renewal')}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0.55rem',
                  borderRadius: '0.45rem',
                  fontWeight: 800,
                  fontSize: '0.8rem'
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
              padding: '0.85rem 1rem',
              borderRadius: '0.65rem',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Archive size={16} style={{ color: '#10b981', flexShrink: 0 }} />
                <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                  {effectiveQuota?.archived_items_count} Produk Terarsip Siap Dipulihkan
                </strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Kuota paket aktif mencukupi untuk mengaktifkan kembali produk yang terarsip sistem.
              </p>
              <button
                type="button"
                disabled={restoringArchived}
                onClick={handleRestoreArchived}
                className="btn-primary"
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0.55rem',
                  borderRadius: '0.45rem',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  backgroundColor: '#047857',
                  color: '#ffffff',
                  border: 'none'
                }}
              >
                {restoringArchived ? 'Memulihkan...' : `Pulihkan ${effectiveQuota?.archived_items_count} Produk`}
              </button>
            </div>
          )}

          {/* VIEW 1: PLANS */}
          {modalView === 'plans' && (
            <>
              {hasActivePendingOrder && (
                <SubscriptionPendingStatusCard
                  device="mobile"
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
                  padding: '0.75rem 0.85rem',
                  borderRadius: '0.65rem',
                  backgroundColor: 'rgba(37, 99, 235, 0.08)',
                  border: '1px solid rgba(37, 99, 235, 0.25)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.55rem',
                  fontSize: '0.76rem',
                  color: 'var(--text-secondary)'
                }}>
                  <Info size={16} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.15rem' }}>
                      Sistem Langganan Prabayar Manual (Bebas Auto-Debit)
                    </strong>
                    Toko Anda aktif sebagai <strong>{effectiveQuota?.plan?.name || currentPlanCode}</strong> hingga{' '}
                    <strong>{effectiveQuota?.plan_expires_at ? new Date(effectiveQuota.plan_expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'akhir periode'}</strong> ({effectiveQuota?.days_remaining || 0} hari tersisa). Catavor tidak melakukan auto-debit kartu. Jika tidak diperpanjang, toko otomatis kembali ke paket Gratis Terbatas tanpa kehilangan data produk.
                  </div>
                </div>
              )}

              {/* Billing Cycle Locked Badge */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                padding: '0.5rem 1rem',
                background: 'var(--card-bg-gradient, var(--bg-card))',
                border: '1px solid var(--border-light)',
                borderRadius: '0.75rem',
                width: '100%',
                color: 'var(--text-primary)',
                fontSize: '0.8rem',
                fontWeight: 700
              }}>
                <Calendar size={14} style={{ color: 'var(--primary)' }} />
                <span>Tagihan Bulanan (1 Bulan)</span>
                <span style={{
                  fontSize: '0.68rem',
                  padding: '0.14rem 0.55rem',
                  borderRadius: '9999px',
                  background: sem.blueBg,
                  color: sem.blue,
                  fontWeight: 800,
                  marginLeft: '0.25rem'
                }}>
                  30 Hari
                </span>
              </div>

              {/* Plan Cards List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {plans.map((plan) => {
                  const isCurrent = currentPlanCode === plan.code;
                  const isProBusiness = plan.code === 'pro_business';
                  const isProStarter = plan.code === 'pro_starter';
                  const isPendingTarget = hasActivePendingOrder && plan.code.toLowerCase() === pendingTargetPlanCode;
                  const isSoftLocked = hasActivePendingOrder && !isPendingTarget && !(plan.code === 'free' && isCurrent);
                  const pricing = resolvePlanPricing(plan);
                  const hl = resolvePlanHighlight(plan, { isDark });
                  const price = pricing.effectivePrice;
                  const dynamicFeatures = getPlanFeaturesList(plan);

                  return (
                    <div
                      key={plan.code}
                      className="glass-panel"
                      style={{
                        padding: '1.1rem',
                        marginTop: hl.isHighlighted ? '0.45rem' : 0,
                        borderRadius: '0.95rem',
                        border: isPendingTarget
                          ? `2px solid ${isPendingVerifying ? '#d97706' : '#3b82f6'}`
                          : isCurrent
                          ? '2px solid var(--primary)'
                          : hl.isHighlighted
                          ? hl.borderStyle
                          : '1px solid var(--border-light)',
                        background: isPendingTarget
                          ? (isPendingVerifying ? 'rgba(217, 119, 6, 0.06)' : 'rgba(59, 130, 246, 0.06)')
                          : hl.isHighlighted
                          ? hl.surfaceBg
                          : 'var(--card-bg-gradient, var(--bg-card))',
                        position: 'relative',
                        opacity: isSoftLocked && !isCurrent ? 0.72 : 1,
                        boxShadow: isCurrent
                          ? '0 4px 16px var(--primary-glow)'
                          : hl.isHighlighted
                            ? hl.glowShadow
                            : '0 2px 8px rgba(0,0,0,0.04)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem'
                      }}
                    >
                      {hl.isHighlighted && hl.badgeText && (
                        <div style={{
                          position: 'absolute',
                          top: '-10px',
                          right: '14px',
                          background: hl.badgeBg,
                          color: hl.badgeTextColor,
                          fontSize: '0.62rem',
                          fontWeight: 900,
                          padding: '2px 10px',
                          borderRadius: '999px',
                          textTransform: 'uppercase',
                          boxShadow: hl.glowShadow
                        }}>
                          {hl.badgeText}
                        </div>
                      )}
                      {/* Top Badges */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '0.5rem',
                            background: isProBusiness ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : isProStarter ? 'var(--primary)' : 'var(--bg-deep)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: isProBusiness || isProStarter ? '#ffffff' : 'var(--text-secondary)'
                          }}>
                            {isProBusiness ? <Crown size={18} /> : isProStarter ? <Sparkles size={18} /> : <Package size={18} />}
                          </div>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              {plan.name}
                            </h4>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                              {plan.badge_label || (plan.code === 'free' ? 'Pemula' : 'Bisnis')}
                            </span>
                          </div>
                        </div>

                        {isPendingTarget ? (
                          <span style={{
                            padding: '0.2rem 0.55rem',
                            borderRadius: '9999px',
                            background: isPendingVerifying ? sem.amberBg : sem.blueBg,
                            color: isPendingVerifying ? sem.amber : sem.blue,
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            border: `1px solid ${isPendingVerifying ? sem.amberBorder : sem.blueBorder}`
                          }}>
                            {isPendingVerifying ? 'Sedang Diverifikasi' : 'Menunggu Pembayaran'}
                          </span>
                        ) : isCurrent && (
                          <span style={{
                            padding: '0.2rem 0.55rem',
                            borderRadius: '9999px',
                            background: sem.blueBg,
                            color: sem.blue,
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            border: `1px solid ${sem.blueBorder}`
                          }}>
                            {hasActivePendingOrder && plan.code === 'free' ? 'Aktif Sementara' : 'Aktif'}
                          </span>
                        )}
                      </div>

                      {/* Price Section */}
                      <div style={{ padding: '0.4rem 0', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)' }}>
                        <PlanPriceDisplay
                          plan={plan}
                          accentColor={isProBusiness ? sem.amber : 'var(--text-primary)'}
                          priceColor={isProBusiness ? sem.amber : 'var(--text-primary)'}
                          mutedColor="var(--text-secondary)"
                          size="md"
                          periodLabel={price > 0 ? '/bulan' : ''}
                          freeLabel={formatRupiah(0)}
                        />
                      </div>

                      {/* Quota Highlights (Dynamic from Admin Pengelola) */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.74rem' }}>
                        {dynamicFeatures.map((feat, fIdx) => (
                          <div
                            key={fIdx}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              color: feat.included ? 'var(--text-primary)' : 'var(--text-muted)'
                            }}
                          >
                            {feat.included ? (
                              <Check size={13} style={{ color: isProBusiness ? '#d97706' : '#10b981', flexShrink: 0 }} />
                            ) : (
                              <X size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                            )}
                            <span style={{ fontWeight: feat.highlight ? 700 : 500 }}>{feat.label}</span>
                          </div>
                        ))}
                      </div>

                      {/* Action CTA Button */}
                      {isPendingTarget ? (
                        <button
                          type="button"
                          onClick={handleOpenPendingOrderDetail}
                          className="btn-primary"
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.65rem',
                            borderRadius: '0.55rem',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            cursor: 'pointer',
                            background: isPendingVerifying ? '#b45309' : '#1d4ed8',
                            color: '#ffffff'
                          }}
                        >
                          <Clock size={14} style={{ flexShrink: 0 }} />
                          <span>{isPendingVerifying ? 'Lihat Detail Tagihan' : 'Lanjutkan Pembayaran'}</span>
                        </button>
                      ) : (hasActivePendingOrder && isCurrent && plan.code === 'free') ? (
                        <div style={{
                          width: '100%',
                          padding: '0.6rem',
                          borderRadius: '0.55rem',
                          background: 'var(--btn-secondary-bg)',
                          color: 'var(--btn-secondary-text)',
                          border: '1px solid var(--btn-secondary-border)',
                          fontWeight: 800,
                          fontSize: '0.78rem',
                          textAlign: 'center'
                        }}>
                          Aktif Sementara
                        </div>
                      ) : (hasActivePendingOrder && !(plan.code === 'free' && getPlanLevel(currentPlanCode) > 0)) ? (
                        <button
                          type="button"
                          disabled={true}
                          style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem 0.75rem',
                            borderRadius: '0.55rem',
                            background: 'rgba(255, 255, 255, 0.04)',
                            color: 'var(--text-muted)',
                            border: '1px solid var(--border-light)',
                            fontWeight: 700,
                            fontSize: '0.76rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            cursor: 'not-allowed',
                            opacity: 0.75
                          }}
                        >
                          <Lock size={14} style={{ flexShrink: 0 }} />
                          <span>{isPendingVerifying ? 'Terkunci Selama Verifikasi' : 'Ada Tagihan Aktif'}</span>
                        </button>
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
                                minHeight: '44px',
                                padding: '0.65rem',
                                borderRadius: '0.55rem',
                                fontWeight: 800,
                                fontSize: '0.82rem',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.15rem',
                                cursor: 'pointer'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <RotateCcw size={14} />
                                <span>Perpanjang Masa Aktif</span>
                              </div>
                              <span style={{ fontSize: '0.68rem', opacity: 0.9 }}>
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
                                minHeight: '44px',
                                padding: '0.65rem',
                                borderRadius: '0.55rem',
                                background: 'rgba(255, 255, 255, 0.04)',
                                color: 'var(--text-muted)',
                                border: '1px solid var(--border-light)',
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.15rem',
                                cursor: 'not-allowed',
                                opacity: 0.75
                              }}
                              title={`Paket masih aktif (${effectiveQuota?.days_remaining || 0} hari tersisa). Perpanjangan baru dapat dilakukan saat memasuki masa kedaluwarsa (H-3).`}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <Clock size={14} style={{ color: 'var(--text-muted)' }} />
                                <span>Perpanjang Paket Ini</span>
                              </div>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                                Tersedia saat H-3 ({effectiveQuota?.days_remaining || 0} hari tersisa)
                              </span>
                            </button>
                          )
                        ) : (
                          <div style={{
                            width: '100%',
                            minHeight: '44px',
                            padding: '0.6rem',
                            borderRadius: '0.55rem',
                            background: 'var(--btn-secondary-bg)',
                            color: 'var(--btn-secondary-text)',
                            border: '1px solid var(--btn-secondary-border)',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            boxSizing: 'border-box',
                          }}>
                            <Check size={15} strokeWidth={2.25} />
                            <span>Paket Aktif Saat Ini</span>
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
                            minHeight: '44px',
                            padding: '0.65rem',
                            borderRadius: '0.55rem',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem',
                            cursor: 'pointer',
                            backgroundColor: isProBusiness ? '#92400e' : undefined,
                            backgroundImage: isProBusiness ? 'linear-gradient(135deg, #b45309 0%, #92400e 100%)' : undefined,
                            color: isProBusiness ? '#ffffff' : undefined,
                            border: isProBusiness ? 'none' : undefined,
                            boxShadow: isProBusiness ? '0 4px 14px rgba(146, 64, 14, 0.32)' : undefined
                          }}
                        >
                          <Sparkles size={14} style={{ flexShrink: 0 }} />
                          <span>Upgrade ke {plan.name}</span>
                        </button>
                      ) : plan.code === 'free' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem', textAlign: 'center', width: '100%' }}>
                          <div style={{
                            width: '100%',
                            padding: '0.55rem 0.65rem',
                            borderRadius: '0.55rem',
                            backgroundColor: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid var(--border-light)',
                            color: 'var(--text-muted)',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.35rem'
                          }}>
                            <CheckCircle2 size={14} style={{ color: 'var(--text-muted)' }} />
                            <span>Status Dasar Otomatis</span>
                          </div>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                            Otomatis aktif bila langganan berbayar berakhir.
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
                                  minHeight: '44px',
                                  padding: '0.65rem',
                                  borderRadius: '0.55rem',
                                  fontWeight: 800,
                                  fontSize: '0.8rem',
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
                                  minHeight: '44px',
                                  padding: '0.5rem',
                                  borderRadius: '0.55rem',
                                  fontWeight: 700,
                                  fontSize: '0.76rem',
                                  color: sem.amber,
                                  borderColor: sem.amberBorder,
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
                                padding: '0.32rem 0.6rem',
                                borderRadius: '0.5rem',
                                backgroundColor: sem.amberBg,
                                border: `1px solid ${sem.amberBorder}`,
                                color: sem.amber,
                                fontSize: '0.72rem',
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
                                  minHeight: '44px',
                                  padding: '0.65rem',
                                  borderRadius: '0.55rem',
                                  fontWeight: 800,
                                  fontSize: '0.78rem',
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
                              minHeight: '44px',
                              padding: '0.65rem',
                              borderRadius: '0.55rem',
                              fontWeight: 800,
                              fontSize: '0.8rem',
                              cursor: 'pointer'
                            }}
                          >
                            {scheduledNextCode ? `Ganti Jadwal ke ${plan.name}` : 'Pilih untuk Siklus Berikutnya'}
                          </button>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* VIEW 2: CHECKOUT */}
          {modalView === 'checkout' && selectedTargetPlan && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              
              {/* 1. Selected Plan Banner Card */}
              <div 
                className="glass-panel" 
                style={{
                  padding: '1.1rem',
                  borderRadius: '0.85rem',
                  background: 'var(--card-bg-gradient, var(--bg-card))',
                  border: '1px solid var(--border-light)',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem'
                }}
              >
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '0.75rem',
                  background: selectedTargetPlan.code === 'pro_business' ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: selectedTargetPlan.code === 'pro_business' ? '#ffffff' : 'var(--on-primary, #ffffff)',
                  boxShadow: selectedTargetPlan.code === 'pro_business' ? '0 4px 12px rgba(245, 158, 11, 0.35)' : '0 4px 12px var(--primary-glow)',
                  flexShrink: 0
                }}>
                  <Crown size={22} />
                </div>
                
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.2rem' }}>
                    <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                      {selectedTargetPlan.name}
                    </h3>
                    <span style={{ 
                      fontSize: '0.68rem', 
                      fontWeight: 800, 
                      color: selectedTargetPlan.code === 'pro_business' ? '#d97706' : 'var(--primary)',
                      background: selectedTargetPlan.code === 'pro_business' ? 'rgba(245, 158, 11, 0.12)' : 'var(--primary-glow)',
                      padding: '0.2rem 0.55rem',
                      borderRadius: '9999px',
                      border: '1px solid var(--border-light)'
                    }}>
                      {checkoutType === 'renewal' ? 'PERPANJANGAN' : 'UPGRADE'}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Periode Sewa: 1 Bulan (30 Hari)
                  </span>
                </div>
              </div>

              {/* 2. Price Breakdown & Order Summary */}
              {(() => {
                const { originalPrice, prorationCredit, discountAmount, finalPrice } = calculateFinalCheckoutPrice();

                return (
                  <div 
                    className="glass-panel" 
                    style={{
                      padding: '1.1rem',
                      borderRadius: '0.85rem',
                      background: 'var(--card-bg-gradient, var(--bg-card))',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.15rem' }}>
                      <Receipt size={14} style={{ color: 'var(--primary)' }} />
                      <span>Rincian Biaya Tagihan</span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <span>Harga Paket:</span>
                      <strong style={{ color: 'var(--text-primary)' }}>Rp {originalPrice.toLocaleString('id-ID')}</strong>
                    </div>

                    {prorationCredit > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#0284c7', background: 'rgba(2, 132, 199, 0.1)', padding: '0.4rem 0.6rem', borderRadius: '0.5rem', border: '1px solid rgba(2, 132, 199, 0.25)' }}>
                        <span>Kredit Prorata Sisa Paket:</span>
                        <strong>- Rp {prorationCredit.toLocaleString('id-ID')}</strong>
                      </div>
                    )}

                    {discountAmount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.1)', padding: '0.4rem 0.6rem', borderRadius: '0.5rem', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <CheckCircle2 size={13} />
                          <span>Kupon ({appliedCoupon?.code}):</span>
                        </span>
                        <strong>- Rp {discountAmount.toLocaleString('id-ID')}</strong>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      <span>Biaya Layanan &amp; Verifikasi:</span>
                      <span style={{ color: '#10b981', fontWeight: 700 }}>Gratis</span>
                    </div>

                    <div style={{
                      borderTop: '1px dashed var(--border-light)',
                      paddingTop: '0.75rem',
                      marginTop: '0.2rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline'
                    }}>
                      <div>
                        <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)', display: 'block' }}>Total Pembayaran:</span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Termasuk aktivasi instan</span>
                      </div>
                      <div style={{ fontSize: '1.45rem', fontWeight: 900, color: finalPrice === 0 ? '#10b981' : 'var(--primary)', letterSpacing: '-0.02em' }}>
                        Rp {finalPrice.toLocaleString('id-ID')}
                        {finalPrice === 0 && <span style={{ fontSize: '0.72rem', color: '#10b981', marginLeft: '0.35rem' }}>(100% GRATIS)</span>}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 3. Kupon Diskon Voucher */}
              {!isMaintenance && (() => {
                const { discountAmount } = calculateFinalCheckoutPrice();
                return (
              <div 
                className="glass-panel" 
                style={{
                  padding: '1rem 1.1rem',
                  borderRadius: '0.85rem',
                  background: 'var(--card-bg-gradient, var(--bg-card))',
                  border: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                }}
              >
                <label style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Sparkles size={14} style={{ color: 'var(--primary)' }} />
                  <span>Punya Kode Kupon Promo?</span>
                </label>
                    {appliedCoupon ? (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', borderRadius: '0.55rem', backgroundColor: sem.emeraldBg, border: `1px solid ${sem.emeraldBorder}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <CheckCircle2 size={15} color={sem.emerald} />
                          <div>
                            <strong style={{ fontSize: '0.82rem', color: sem.emerald }}>{appliedCoupon.code}</strong>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginLeft: '0.4rem' }}>
                              (Hemat Rp {discountAmount.toLocaleString('id-ID')})
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveCoupon}
                          style={{ minHeight: '44px', padding: '0 0.65rem', display: 'inline-flex', alignItems: 'center', background: 'none', border: 'none', color: sem.red, fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Hapus
                        </button>
                      </div>
                    ) : (
                <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.45rem', width: '100%', boxSizing: 'border-box' }}>
                  <input
                    {...buildCouponInputProps(setCouponInput, {
                      onAfterChange: () => {
                        if (couponMsg) setCouponMsg(null);
                      },
                    })}
                    className="mobile-field"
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
                      minHeight: '44px',
                      padding: '0.55rem 0.75rem',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      borderRadius: '0.6rem',
                      background: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)',
                      color: 'var(--text-primary)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="btn-primary"
                    style={{
                      flexShrink: 0,
                      minHeight: '44px',
                      padding: '0.55rem 0.9rem',
                      borderRadius: '0.6rem',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Terapkan
                  </button>
                </div>
                    )}
                {couponMsg && (
                  <div style={{ 
                    fontSize: '0.74rem', 
                    color: couponMsg.type === 'success' ? '#10b981' : '#ef4444', 
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    marginTop: '0.15rem'
                  }}>
                    {couponMsg.type === 'success' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                    <span>{couponMsg.text}</span>
                  </div>
                )}
              </div>
                );
              })()}

              {/* 4. Payment Method & Instructions */}
              {(() => {
                const { finalPrice } = calculateFinalCheckoutPrice();

                // 1. Maintenance Mode Box
                if (isMaintenance) {
                  return (
                    <div 
                      className="glass-panel" 
                      style={{
                        padding: '1.25rem',
                        borderRadius: '0.85rem',
                        background: 'rgba(239, 68, 68, 0.08)',
                        border: '1.5px solid rgba(239, 68, 68, 0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                        gap: '0.75rem'
                      }}
                    >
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
                        <ShieldAlert size={26} />
                      </div>
                      <div>
                        <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)', display: 'block', marginBottom: '0.2rem' }}>
                          {maintenanceTitle}
                        </strong>
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
                          {maintenanceMessage}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={true}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.75rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(255, 255, 255, 0.05)',
                          color: 'var(--text-muted)',
                          border: '1px solid var(--border-light)',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          cursor: 'not-allowed',
                          marginTop: '0.25rem'
                        }}
                      >
                        Pembayaran Ditangguhkan
                      </button>
                    </div>
                  );
                }

                // 2. 100% Free Coupon Activation
                if (finalPrice === 0) {
                  return (
                    <button
                      type="button"
                      disabled={internalLoading}
                      onClick={handleProcessCheckout}
                      className="btn-primary"
                      style={{
                        width: '100%',
                        minHeight: '46px',
                        padding: '0.85rem',
                        fontWeight: 800,
                        fontSize: '0.9rem',
                        borderRadius: '0.75rem',
                        marginTop: '0.35rem',
                        cursor: 'pointer',
                        boxShadow: '0 4px 16px var(--primary-glow)'
                      }}
                    >
                      {internalLoading ? 'Mengaktifkan...' : 'Aktifkan Paket'}
                    </button>
                  );
                }

                const isGateway = activePaymentFamily === 'gateway_aulaa';

                return (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.95rem'
                  }}>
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
                      compact
                    />

                    {isGateway ? (
                      <>
                        {(gatewayPhase === 'connecting' || gatewayPhase === 'redirecting') && (
                          <GatewayProcessingStepperCard
                            phase={gatewayPhase}
                            channel={aulaaChannel}
                            planName={selectedTargetPlan?.name}
                            amountRupiah={finalPrice}
                            redirectUrl={gatewayRedirectUrl}
                            compact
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
                            compact
                          />
                        )}

                        {gatewayPhase === 'idle' && (
                          <>
                            <div style={{
                              padding: '1.1rem',
                              borderRadius: '0.85rem',
                              background: 'var(--bg-deep)',
                              border: aulaaGatewayReady === false ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid var(--border-light)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.85rem'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.45rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                  <div style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '50%',
                                    backgroundColor: aulaaGatewayReady === false ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: aulaaGatewayReady === false ? '#f59e0b' : '#10b981'
                                  }}>
                                    <Zap size={18} />
                                  </div>
                                  <div>
                                    <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)', display: 'block' }}>
                                      {aulaaGatewayReady === false ? 'Gerbang Otomatis Aulaa Sedang Gangguan' : 'Gerbang Pembayaran Instan (Aulaa)'}
                                    </strong>
                                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                      {aulaaGatewayReady === false ? 'Saluran pembayaran otomatis sementara tidak tersedia' : 'Aktivasi otomatis & terenkripsi 256-bit'}
                                    </span>
                                  </div>
                                </div>
                                <span style={{
                                  fontSize: '0.65rem',
                                  fontWeight: 700,
                                  padding: '0.2rem 0.5rem',
                                  borderRadius: '9999px',
                                  backgroundColor: aulaaGatewayReady === false ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.12)',
                                  border: aulaaGatewayReady === false ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid rgba(16, 185, 129, 0.3)',
                                  color: aulaaGatewayReady === false ? '#f59e0b' : '#10b981',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}>
                                  <CheckCircle2 size={11} /> {aulaaGatewayReady === false ? 'Gangguan' : 'Otomatis'}
                                </span>
                              </div>

                              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
                                {aulaaGatewayReady === false
                                  ? buildGatewayIssueCopy(effectiveSettings, 'advisory').message
                                  : 'Anda akan diarahkan ke halaman resmi Aulaa sesuai saluran di atas. Paket toko aktif otomatis seketika setelah pembayaran berhasil tanpa unggah bukti manual.'}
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
                                minHeight: '48px',
                                padding: '0.85rem',
                                fontWeight: 800,
                                fontSize: '0.88rem',
                                borderRadius: '0.75rem',
                                cursor: internalLoading ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.45rem',
                                boxShadow: '0 4px 16px var(--primary-glow)'
                              }}
                            >
                              <Zap size={16} />
                              <span>{internalLoading ? 'Menyiapkan...' : `Bayar Aulaa (${formatRupiah(finalPrice)})`}</span>
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <div
                        className="glass-panel"
                        style={{
                          padding: '1.1rem',
                          borderRadius: '0.85rem',
                          background: 'var(--card-bg-gradient, var(--bg-card))',
                          border: '1px solid var(--border-light)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.85rem',
                          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                        }}
                      >
                        <ManualPaymentDestinationBox
                          method={paymentMethod}
                          settings={effectiveSettings}
                          onDownloadQris={handleDownloadQRIS}
                          compact
                        />

                        {manualMethodNeedsUniqueCode(paymentMethod) && (
                          <div style={{
                            padding: '0.55rem 0.7rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'rgba(59, 130, 246, 0.08)',
                            border: '1px solid rgba(59, 130, 246, 0.25)',
                            fontSize: '0.7rem',
                            color: 'var(--text-secondary)',
                            lineHeight: 1.45
                          }}>
                            Kode unik nominal 3-digit akan dialokasikan otomatis pada tagihan Anda untuk mempermudah pengecekan mutasi {paymentMethod === 'ewallet' ? 'e-wallet' : 'transfer bank'} oleh admin verifikator.
                          </div>
                        )}

                        {/* SENDER INPUTS & PROOF UPLOAD (For manual methods) */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                            <div>
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.25rem' }}>
                                Nama Akun / Rekening Pengirim: <span style={{ color: '#ef4444' }}>*</span>
                              </label>
                              <input
                                type="text"
                                placeholder="Contoh: Budi Santoso / ShopeePay"
                                value={senderAccountName}
                                onChange={(e) => setSenderAccountName(e.target.value)}
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.5rem 0.75rem',
                                  borderRadius: '0.55rem',
                                  background: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.8rem',
                                  boxSizing: 'border-box'
                                }}
                              />
                            </div>

                            {/* Proof Upload Dropzone */}
                            <div>
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.25rem' }}>
                                Unggah Bukti Transfer: <span style={{ color: '#ef4444' }}>*</span>
                              </label>
                              <label style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.4rem',
                                minHeight: '52px',
                                padding: '0.85rem',
                                borderRadius: '0.75rem',
                                border: '2px dashed var(--border-light)',
                                background: 'var(--bg-deep)',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease'
                              }}>
                                <input type="file" accept="image/*" onChange={handleProofUpload} style={{ display: 'none' }} />
                                {proofPreview ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                    <img src={proofPreview} alt="Bukti" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border-light)' }} />
                                    <div style={{ textAlign: 'left' }}>
                                      <span style={{ fontSize: '0.76rem', color: '#10b981', fontWeight: 800, display: 'block' }}>Foto Bukti Dipilih</span>
                                      <span style={{ fontSize: '0.68rem', color: 'var(--primary)', textDecoration: 'underline' }}>Klik ganti foto</span>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <Upload size={20} style={{ color: 'var(--primary)' }} />
                                    <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {isUploadingProof ? 'Mengunggah...' : 'Pilih Foto Bukti / Struk'}
                                    </span>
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
                            minHeight: '48px',
                            padding: '0.85rem',
                            fontWeight: 800,
                            fontSize: '0.88rem',
                            borderRadius: '0.75rem',
                            cursor: (internalLoading || isUploadingProof) ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            marginTop: '0.25rem',
                            boxShadow: '0 4px 16px var(--primary-glow)'
                          }}
                        >
                              <Sparkles size={16} />
                          <span>{internalLoading ? 'Memproses...' : `Kirim Bukti (${formatRupiah(finalPrice)})`}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* VIEW 3: BILLING TRANSITION SHEET (DOWNGRADE ANTAR-TIER) */}
          {modalView === 'downgrade_confirm' && selectedTargetPlan && (() => {
            const activeItemsCount = effectiveQuota?.active_items_count || 0;
            const targetMaxItems = selectedTargetPlan.max_items;
            const isUnlimited = targetMaxItems === -1;
            const isOverQuota = !isUnlimited && activeItemsCount > targetMaxItems;
            const overQuotaCount = isOverQuota ? activeItemsCount - targetMaxItems : 0;
            const targetEffectivePrice = resolvePlanPricing(selectedTargetPlan).effectivePrice;
            const targetPriceStr = targetEffectivePrice > 0
              ? `Rp ${targetEffectivePrice.toLocaleString('id-ID')} / bulan`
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
              <div 
                className="glass-panel"
                style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '1.15rem', 
                  padding: '1.25rem',
                  borderRadius: '0.85rem',
                  background: 'var(--card-bg-gradient, var(--bg-card))',
                  border: '1px solid var(--border-light)',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                }}
              >
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '50%',
                    background: isAlreadyScheduledTarget ? 'rgba(245, 158, 11, 0.14)' : 'rgba(37, 99, 235, 0.12)',
                    border: isAlreadyScheduledTarget ? '2px solid #f59e0b' : '2px solid #3b82f6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.75rem',
                    color: isAlreadyScheduledTarget ? '#d97706' : '#3b82f6'
                  }}>
                    {isAlreadyScheduledTarget ? <Clock size={26} /> : <Calendar size={26} />}
                  </div>

                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem' }}>
                    {isAlreadyScheduledTarget
                      ? `Jadwal Penurunan Aktif: ${selectedTargetPlan.name}`
                      : isSwitchingSchedule
                      ? `Ubah Jadwal Siklus ke: ${selectedTargetPlan.name}`
                      : `Pemesanan Siklus Berikutnya: ${selectedTargetPlan.name}`}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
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
                    borderRadius: '0.75rem',
                    padding: '0.85rem 0.95rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.6rem',
                    textAlign: 'left'
                  }}>
                    <Clock size={17} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      Anda sudah memiliki jadwal peralihan ke <strong>{effectiveQuota.next_plan.name}</strong>. Mengonfirmasi pilihan ini akan mengganti jadwal sebelumnya ke <strong>{selectedTargetPlan.name}</strong>.
                    </span>
                  </div>
                )}

                {/* Live Product Quota Impact Calculator Card */}
                <div style={{
                  background: isOverQuota ? 'rgba(245, 158, 11, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                  border: isOverQuota ? '1px solid rgba(245, 158, 11, 0.35)' : '1px solid rgba(16, 185, 129, 0.35)',
                  borderRadius: '0.75rem',
                  padding: '1rem',
                  textAlign: 'left'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                    {isOverQuota ? (
                      <AlertTriangle size={18} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
                    ) : (
                      <CheckCircle2 size={18} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                    )}
                    <div>
                      <strong style={{ fontSize: '0.84rem', color: isOverQuota ? '#f59e0b' : '#10b981', display: 'block', marginBottom: '0.25rem' }}>
                        {isOverQuota ? 'Perhatian: Penyesuaian Kuota Produk' : 'Kalkulator Kuota: Aman 100%'}
                      </strong>
                      <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        {isOverQuota ? (
                          <>
                            Toko Anda memiliki <strong>{activeItemsCount} produk aktif</strong>, sedangkan batas kuota paket {selectedTargetPlan.name} adalah <strong>{targetMaxItems} item</strong>. Sebanyak <strong>{overQuotaCount} produk terlama</strong> akan diarsipkan otomatis saat transisi {expirationDateStr}. Foto &amp; spesifikasi tetap tersimpan aman di database tanpa terhapus.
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
                  background: 'var(--bg-deep)',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.75rem',
                  padding: '0.9rem',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                  fontSize: '0.76rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                    <Check size={15} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ color: 'var(--text-primary)' }}><strong>Sisa Hari Penuh:</strong> Fitur paket {effectiveQuota?.plan?.name} Anda ({effectiveQuota?.days_remaining || 0} hari tersisa) tetap aktif 100% hingga {expirationDateStr}.</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                    <CreditCard size={15} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ color: 'var(--text-primary)' }}><strong>Biaya Siklus Depan:</strong> {targetPriceStr}. Dibayar manual via QRIS / Bank Transfer saat jatuh tempo (bebas auto-debit).</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
                    <RotateCcw size={15} style={{ color: '#a855f7', flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ color: 'var(--text-primary)' }}><strong>Bisa Dibatalkan Kapan Saja:</strong> Jadwal perubahan paket ini dapat Anda batalkan sewaktu-waktu sebelum tanggal {expirationDateStr}.</span>
                  </div>
                </div>

                {isAlreadyScheduledTarget ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginTop: '0.25rem' }}>
                    {canRenewCurrentPlan && selectedTargetPlan.code !== 'free' && (
                      <button
                        type="button"
                        disabled={internalLoading}
                        onClick={() => openCheckout(selectedTargetPlan, 'upgrade')}
                        className="btn-primary"
                        style={{
                          minHeight: '44px',
                          padding: '0.75rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.82rem',
                          fontWeight: 800,
                          cursor: internalLoading ? 'not-allowed' : 'pointer'
                        }}
                      >
                        Bayar &amp; Aktifkan {selectedTargetPlan.name}
                      </button>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr', gap: '0.65rem' }}>
                      <button
                        type="button"
                        onClick={() => changeView('plans')}
                        className="btn-secondary"
                        style={{ minHeight: '44px', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Kembali
                      </button>
                      <button
                        type="button"
                        disabled={internalLoading}
                        onClick={handleCancelDowngradeSchedule}
                        style={{
                          minHeight: '44px',
                          padding: '0.75rem',
                          borderRadius: '0.65rem',
                          fontSize: '0.82rem',
                          fontWeight: 800,
                          backgroundColor: 'rgba(239, 68, 68, 0.14)',
                          border: '1.5px solid rgba(239, 68, 68, 0.45)',
                          color: '#ef4444',
                          cursor: internalLoading ? 'not-allowed' : 'pointer'
                        }}
                      >
                        {internalLoading ? 'Membatalkan...' : 'Batalkan Jadwal'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '0.65rem', marginTop: '0.25rem' }}>
                    <button
                      type="button"
                      onClick={() => changeView('plans')}
                      className="btn-secondary"
                      style={{ minHeight: '44px', padding: '0.75rem', borderRadius: '0.65rem', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={internalLoading}
                      onClick={handleConfirmDowngrade}
                      className="btn-primary"
                      style={{ 
                        minHeight: '44px',
                        padding: '0.75rem', 
                        borderRadius: '0.65rem', 
                        fontSize: '0.82rem', 
                        fontWeight: 800, 
                        cursor: internalLoading ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {internalLoading ? 'Menyimpan Jadwal...' : (isSwitchingSchedule ? 'Ganti Jadwal' : 'Konfirmasi Jadwal')}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {/* VIEW 4: ORDERS HISTORY */}
          {modalView === 'orders' && (
            <div>
              {loadingOrders ? (
                <div style={{ textAlign: 'center', padding: '2rem 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Memuat riwayat transaksi...
                </div>
              ) : orders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  Belum ada riwayat transaksi langganan.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {orders.map((ord: any) => {
                    const status = String(ord.payment_status || ord.status || 'pending').toLowerCase();
                    const isPaid = status === 'paid';
                    const isPendingVerification = status === 'pending_verification';
                    const isPending = status === 'pending';
                    const isRejected = status === 'rejected';
                    const isFailed = status === 'failed';
                    const isExpired = status === 'expired';
                    const isCancelled = status === 'cancelled' || status === 'canceled';

                    let badgeColor = '#f59e0b';
                    let badgeBg = 'rgba(245, 158, 11, 0.12)';
                    let badgeLabel = 'Menunggu Bayar';

                    let badgeBorder = sem.amberBorder;
                    if (isPaid) {
                      badgeColor = sem.emerald;
                      badgeBg = sem.emeraldBg;
                      badgeBorder = sem.emeraldBorder;
                      badgeLabel = 'Lunas';
                    } else if (isPendingVerification) {
                      badgeColor = sem.blue;
                      badgeBg = sem.blueBg;
                      badgeBorder = sem.blueBorder;
                      badgeLabel = 'Menunggu Verifikasi';
                    } else if (isRejected) {
                      badgeColor = sem.red;
                      badgeBg = sem.redBg;
                      badgeBorder = sem.redBorder;
                      badgeLabel = 'Ditolak';
                    } else if (isFailed) {
                      badgeColor = sem.red;
                      badgeBg = sem.redBg;
                      badgeBorder = sem.redBorder;
                      badgeLabel = 'Gagal';
                    } else if (isExpired) {
                      badgeColor = sem.slate;
                      badgeBg = sem.slateBg;
                      badgeBorder = sem.slateBorder;
                      badgeLabel = 'Kedaluwarsa';
                    } else if (isCancelled) {
                      badgeColor = sem.slate;
                      badgeBg = sem.slateBg;
                      badgeBorder = sem.slateBorder;
                      badgeLabel = 'Dibatalkan';
                    } else {
                      badgeColor = sem.amber;
                      badgeBg = sem.amberBg;
                      badgeBorder = sem.amberBorder;
                    }

                    const planTitle = (() => {
                      switch (ord.plan_code?.toLowerCase()) {
                        case 'free': return 'Gratis Terbatas';
                        case 'pro_starter': return 'Pro Starter';
                        case 'pro_business': return 'Pro Bisnis';
                        default: return ord.plan_code ? ord.plan_code.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : 'Paket Langganan';
                      }
                    })();

                    const cycleTitle = ord.billing_cycle === 'annual' ? 'Tahunan (Hemat 20%)' : 'Bulanan';

                    const paymentMethodLabel = (() => {
                      if (ord.payment_mode === 'coupon_free' || ord.final_amount === 0) return 'Kupon 100%';
                      if (ord.payment_mode === 'gateway_aulaa') return 'Gateway Aulaa';
                      if (ord.payment_method === 'bank') return 'Transfer Bank';
                      if (ord.payment_method === 'qris') return 'QRIS';
                      return ord.payment_method ? ord.payment_method.toUpperCase() : 'Manual';
                    })();

                    return (
                      <div
                        key={ord.id || ord.order_number}
                        style={{
                          padding: '0.95rem 1rem',
                          borderRadius: '0.75rem',
                          background: 'var(--bg-card, rgba(255,255,255,0.03))',
                          border: '1px solid var(--border-light, rgba(255,255,255,0.1))',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.7rem',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                        }}
                      >
                        {/* ROW 1: PLAN NAME & STATUS BADGE */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                            <div style={{
                              width: '30px',
                              height: '30px',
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
                                fontSize: '0.88rem',
                                fontWeight: 800,
                                color: 'var(--text-primary, #f8fafc)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}>
                                {planTitle}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)' }}>
                                {cycleTitle}
                              </div>
                            </div>
                          </div>

                          {/* Dedicated Status Badge with zero overlap risk */}
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: badgeBg,
                            color: badgeColor,
                            border: `1px solid ${badgeBorder}`,
                            flexShrink: 0,
                            letterSpacing: '0.02em'
                          }}>
                            {badgeLabel}
                          </span>
                        </div>

                        {/* ROW 2: INVOICE IDENTIFIER & DATE SUB-BAR */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.45rem 0.65rem',
                          borderRadius: '0.5rem',
                          background: sem.subtleSurface,
                          border: '1px solid var(--border-light)',
                          gap: '0.5rem',
                          flexWrap: 'wrap'
                        }}>
                          <span style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-secondary)',
                            fontFamily: 'monospace',
                            fontWeight: 600,
                            wordBreak: 'break-all'
                          }}>
                            #{ord.order_number}
                          </span>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {ord.created_at ? new Date(ord.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                          </span>
                        </div>

                        {/* ROW 3: PAYMENT METHOD & NOMINAL AMOUNT */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Metode Pembayaran</span>
                            <span style={{
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              color: sem.slate,
                              padding: '0.15rem 0.5rem',
                              borderRadius: '0.35rem',
                              background: sem.slateBg,
                              border: `1px solid ${sem.slateBorder}`,
                              display: 'inline-block',
                              width: 'fit-content'
                            }}>
                              {paymentMethodLabel}
                            </span>
                          </div>

                          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted, #94a3b8)' }}>Total Tagihan</span>
                            <strong style={{ fontSize: '1rem', fontWeight: 900, color: 'var(--primary, #10b981)' }}>
                              Rp {Number(ord.final_amount ?? ord.total_amount ?? ord.amount ?? 0).toLocaleString('id-ID')}
                            </strong>
                          </div>
                        </div>

                        {/* ROW 4: UNIQUE CODE NOTE (IF ANY) */}
                        {ord.unique_code > 0 && (
                          <div style={{
                            fontSize: '0.7rem',
                            color: 'var(--primary, #10b981)',
                            fontWeight: 600,
                            background: 'rgba(16, 185, 129, 0.06)',
                            padding: '0.35rem 0.6rem',
                            borderRadius: '0.4rem',
                            border: '1px solid rgba(16, 185, 129, 0.15)'
                          }}>
                            Termasuk kode unik transfer: <strong>+Rp {ord.unique_code}</strong>
                          </div>
                        )}

                        {/* REJECTION REASON (IF REJECTED) */}
                        {isRejected && ord.rejection_reason && (
                          <div style={{
                            fontSize: '0.7rem',
                            color: '#ef4444',
                            fontWeight: 700,
                            background: 'rgba(239, 68, 68, 0.08)',
                            padding: '0.4rem 0.6rem',
                            borderRadius: '0.4rem',
                            border: '1px solid rgba(239, 68, 68, 0.2)'
                          }}>
                            Alasan Penolakan: {ord.rejection_reason}
                          </div>
                        )}

                        {/* ROW 5: ACTION BUTTONS FOOTER */}
                        <div style={{
                          display: 'flex',
                          gap: '0.45rem',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          paddingTop: '0.5rem',
                          borderTop: '1px solid var(--border-light)',
                          flexWrap: 'wrap'
                        }}>
                          <button
                            type="button"
                            onClick={() => handleOpenOrderDetail(ord)}
                            style={{
                              minHeight: '44px',
                              padding: '0.45rem 0.9rem',
                              borderRadius: '0.5rem',
                              background: sem.subtleSurface,
                              border: '1px solid var(--border-light)',
                              color: 'var(--text-primary)',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <Receipt size={14} />
                            <span>Rincian</span>
                          </button>

                          {(ord.payment_proof_url || ord.proof_url) && (
                            <button
                              type="button"
                              onClick={() => handleOpenProofLightbox(resolveProofImageUrl(ord, token), ord)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.9rem',
                                borderRadius: '0.5rem',
                                background: sem.blueBg,
                                border: `1px solid ${sem.blueBorder}`,
                                color: sem.blue,
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <Eye size={14} />
                              <span>Bukti Bayar</span>
                            </button>
                          )}

                          {isPending && ord.gateway_payment_link && (
                            <a
                              href={ord.gateway_payment_link}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.9rem',
                                borderRadius: '0.5rem',
                                background: 'var(--primary)',
                                color: 'var(--on-primary, #ffffff)',
                                fontSize: '0.76rem',
                                fontWeight: 800,
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <ExternalLink size={14} />
                              <span>Bayar Online</span>
                            </a>
                          )}

                          {(isPending || isPendingVerification) && (
                            <button
                              type="button"
                              disabled={syncingOrderId === ord.id}
                              onClick={() => handleSyncOrder(ord.id)}
                              style={{
                                minHeight: '44px',
                                padding: '0.45rem 0.9rem',
                                borderRadius: '0.5rem',
                                background: 'var(--btn-secondary-bg, var(--bg-card))',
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
                              <RefreshCw size={14} className={syncingOrderId === ord.id ? 'animate-spin' : ''} />
                              <span>{syncingOrderId === ord.id ? 'Sinkron...' : 'Cek Status'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MOBILE ORDER DETAIL BOTTOM SHEET (Zero 'X' in Header, High Contrast Footer, Apple-style Drag Physics) */}
          {selectedDetailOrder && !previewProofImg && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Rincian Transaksi Langganan"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 999998,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                backgroundColor: 'rgba(15, 23, 42, 0.65)',
                backdropFilter: 'blur(4px)',
                WebkitBackdropFilter: 'blur(4px)',
                touchAction: 'none'
              }}
              onClick={handleDetailDismissAnimated}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  maxHeight: '90dvh',
                  backgroundColor: 'var(--bg-card)',
                  borderTopLeftRadius: '1.5rem',
                  borderTopRightRadius: '1.5rem',
                  borderTop: '1px solid var(--border-light)',
                  boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.42)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  transform: isDetailSheetClosing
                    ? 'translateY(105%)'
                    : `translateY(${detailSheetDragY}px)`,
                  transition: isDetailSheetDragging
                    ? 'none'
                    : isDetailSheetClosing
                      ? 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)'
                      : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                {/* DRAG HANDLE BAR */}
                <div
                  onTouchStart={handleDetailTouchStart}
                  onTouchMove={handleDetailTouchMove}
                  onTouchEnd={handleDetailTouchEnd}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0 0.25rem',
                    display: 'flex',
                    justifyContent: 'center',
                    touchAction: 'none',
                    cursor: 'grab'
                  }}
                >
                  <div
                    data-testid="mobile-order-detail-handle"
                    style={{
                      width: '42px',
                      height: '4px',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(100, 116, 139, 0.42)'
                    }}
                  />
                </div>

                {/* HEADER (CLEAN, NO 'X' BUTTON) */}
                <div
                  onTouchStart={handleDetailTouchStart}
                  onTouchMove={handleDetailTouchMove}
                  onTouchEnd={handleDetailTouchEnd}
                  style={{
                    padding: '0.2rem 1.25rem 0.85rem',
                    borderBottom: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    touchAction: 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '0.5rem',
                      background: 'var(--primary-glow, rgba(16, 185, 129, 0.15))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--primary, #10b981)'
                    }}>
                      <Receipt size={18} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary, #f8fafc)' }}>
                        Rincian Transaksi
                      </h4>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)', fontFamily: 'monospace' }}>
                        {selectedDetailOrder.order_number}
                      </span>
                    </div>
                  </div>

                  {(() => {
                    const status = String(selectedDetailOrder.payment_status || selectedDetailOrder.status || 'pending').toLowerCase();
                    const isPaid = status === 'paid';
                    const isPendingVerif = status === 'pending_verification';
                    const isRejected = status === 'rejected';
                    const isFailed = status === 'failed';
                    const isExpired = status === 'expired';
                    const isCancelled = status === 'cancelled' || status === 'canceled';

                    if (isPaid) {
                      return (
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: sem.emeraldBg,
                          color: sem.emerald,
                          border: `1px solid ${sem.emeraldBorder}`
                        }}>
                          Lunas
                        </span>
                      );
                    }
                    if (isPendingVerif) {
                      return (
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: sem.blueBg,
                          color: sem.blue,
                          border: `1px solid ${sem.blueBorder}`
                        }}>
                          Verifikasi
                        </span>
                      );
                    }
                    if (isRejected || isFailed) {
                      return (
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: sem.redBg,
                          color: sem.red,
                          border: `1px solid ${sem.redBorder}`
                        }}>
                          {isFailed ? 'Gagal' : 'Ditolak'}
                        </span>
                      );
                    }
                    if (isExpired || isCancelled) {
                      return (
                        <span style={{
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: sem.slateBg,
                          color: sem.slate,
                          border: `1px solid ${sem.slateBorder}`
                        }}>
                          {isExpired ? 'Kedaluwarsa' : 'Dibatalkan'}
                        </span>
                      );
                    }
                    return (
                      <span style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: sem.amberBg,
                        color: sem.amber,
                        border: `1px solid ${sem.amberBorder}`
                      }}>
                        Menunggu
                      </span>
                    );
                  })()}
                </div>

                {/* SCROLLABLE BODY */}
                <div style={{
                  padding: '1rem 1.25rem',
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  flex: 1
                }}>
                  {/* FINANCIAL BREAKDOWN */}
                  <div style={{
                    padding: '0.9rem 1rem',
                    borderRadius: '0.75rem',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-light, #334155)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted, #94a3b8)' }}>Paket Langganan</span>
                      <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary, #f8fafc)' }}>
                        {(() => {
                          switch (selectedDetailOrder.plan_code) {
                            case 'free': return 'Gratis Terbatas';
                            case 'pro_starter': return 'Pro Starter';
                            case 'pro_business': return 'Pro Bisnis';
                            default: return selectedDetailOrder.plan_code || 'Paket Langganan';
                          }
                        })()}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted, #94a3b8)' }}>Siklus Penagihan</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                        {selectedDetailOrder.billing_cycle === 'annual' ? 'Tahunan (12 Bulan)' : 'Bulanan (1 Bulan)'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted, #94a3b8)' }}>Waktu Pemesanan</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                        {selectedDetailOrder.created_at ? new Date(selectedDetailOrder.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : '-'}
                      </span>
                    </div>
                    {selectedDetailOrder.paid_at && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Waktu Pelunasan</span>
                        <span style={{ fontSize: '0.78rem', color: sem.emerald, fontWeight: 700 }}>
                          {new Date(selectedDetailOrder.paid_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    )}
                    <div style={{
                      height: '1px',
                      backgroundColor: 'var(--border-light)',
                      margin: '0.2rem 0'
                    }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Harga Paket</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        Rp {Number(selectedDetailOrder.original_amount || selectedDetailOrder.final_amount || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                    {selectedDetailOrder.discount_amount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.76rem', color: sem.emerald }}>Potongan Diskon Kupon</span>
                        <span style={{ fontSize: '0.8rem', color: sem.emerald, fontWeight: 700 }}>
                          -Rp {Number(selectedDetailOrder.discount_amount).toLocaleString('id-ID')}
                        </span>
                      </div>
                    )}
                    {selectedDetailOrder.unique_code > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.76rem', color: 'var(--primary, #10b981)' }}>Kode Unik Transfer</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--primary, #10b981)', fontWeight: 700 }}>
                          +Rp {selectedDetailOrder.unique_code}
                        </span>
                      </div>
                    )}
                    <div style={{
                      height: '1px',
                      backgroundColor: 'var(--border-light, #334155)',
                      margin: '0.2rem 0'
                    }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary, #f8fafc)' }}>Total Tagihan</strong>
                      <strong style={{ fontSize: '1rem', color: 'var(--primary, #10b981)' }}>
                        Rp {Number(selectedDetailOrder.final_amount || 0).toLocaleString('id-ID')}
                      </strong>
                    </div>
                  </div>

                  {/* CONTEXTUAL PAYMENT MODE BLOCK */}
                  {(() => {
                    const mode = selectedDetailOrder.payment_mode || (selectedDetailOrder.final_amount === 0 ? 'coupon_free' : 'gateway_aulaa');
                    const isAulaa = mode === 'gateway_aulaa' || mode === 'aulaa';
                    const isManual = mode === 'manual_qris' || mode === 'manual_bank';
                    const isCoupon = mode === 'coupon_free' || selectedDetailOrder.final_amount === 0;
                    const st = selectedDetailOrder.payment_status || selectedDetailOrder.status;
                    const isPending = st === 'pending';
                    const isPaid = st === 'paid';
                    const isPendingVerif = st === 'pending_verification';

                    if (isAulaa) {
                      return (
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          background: 'rgba(56, 189, 248, 0.04)',
                          border: '1px solid rgba(56, 189, 248, 0.2)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.65rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <CreditCard size={16} color={sem.sky} />
                            <strong style={{ fontSize: '0.82rem', color: sem.sky }}>
                              Metode: Pembayaran Online Aulaa ({selectedDetailOrder.payment_method?.toUpperCase() || 'QRIS / VA'})
                            </strong>
                          </div>

                          {selectedDetailOrder.gateway_reference && (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.5rem',
                              background: sem.insetSurface,
                              padding: '0.45rem 0.65rem',
                              borderRadius: '0.45rem',
                              border: '1px solid var(--border-light)'
                            }}>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', minWidth: 0, overflowWrap: 'anywhere' }}>
                                Ref Gateway: <strong style={{ color: sem.sky, fontFamily: 'monospace' }}>{selectedDetailOrder.gateway_reference}</strong>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyGatewayRef(selectedDetailOrder.gateway_reference)}
                                style={{
                                  padding: '0.4rem 0.75rem',
                                  borderRadius: '0.45rem',
                                  border: '1px solid var(--border-light)',
                                  background: 'var(--bg-card)',
                                  color: copiedRefToast ? sem.emerald : 'var(--text-primary)',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  minHeight: '44px',
                                  flexShrink: 0
                                }}
                              >
                                {copiedRefToast ? <Check size={13} /> : <Copy size={13} />}
                                <span>{copiedRefToast ? 'Tersalin' : 'Salin'}</span>
                              </button>
                            </div>
                          )}

                          {isPending && isGatewayOrderSessionMissing(selectedDetailOrder) && (
                            <UninitializedGatewayOrderNotice
                              orderNumber={selectedDetailOrder.order_number}
                              cancelling={cancellingOrderId === selectedDetailOrder.id}
                              onCancelOrder={() => handleCancelPendingOrder(selectedDetailOrder.id)}
                              manualFallbackAvailable={resolveEnabledPaymentFamilies(effectiveSettings).manualEnabled}
                              compact
                            />
                          )}

                          {syncFeedback && syncFeedback.orderId === selectedDetailOrder.id && (
                            <GatewaySyncFeedbackBanner
                              feedback={syncFeedback}
                              onDismiss={() => setSyncFeedback(null)}
                            />
                          )}

                          {isPending && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.2rem' }}>
                              {selectedDetailOrder.gateway_payment_link && (
                                <a
                                  href={selectedDetailOrder.gateway_payment_link}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    minHeight: '44px',
                                    padding: '0.5rem 1rem',
                                    borderRadius: '0.5rem',
                                    background: 'var(--primary, #10b981)',
                                    color: '#ffffff',
                                    fontSize: '0.82rem',
                                    fontWeight: 800,
                                    textDecoration: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.4rem'
                                  }}
                                >
                                  <ExternalLink size={15} />
                                  <span>Buka Pembayaran Online Aulaa</span>
                                </a>
                              )}
                              <button
                                type="button"
                                disabled={syncingOrderId === selectedDetailOrder.id}
                                onClick={() => handleSyncOrder(selectedDetailOrder.id)}
                                style={{
                                  minHeight: '44px',
                                  padding: '0.5rem 1rem',
                                  borderRadius: '0.5rem',
                                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.08))',
                                  border: '1px solid var(--btn-secondary-border, rgba(255,255,255,0.15))',
                                  color: 'var(--btn-secondary-text, var(--text-primary))',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.4rem'
                                }}
                              >
                                <RefreshCw size={14} className={syncingOrderId === selectedDetailOrder.id ? 'animate-spin' : ''} />
                                <span>{syncingOrderId === selectedDetailOrder.id ? 'Menyinkronkan...' : 'Sinkronkan Status Gateway'}</span>
                              </button>
                              {!isGatewayOrderSessionMissing(selectedDetailOrder) && (
                                <button
                                  type="button"
                                  disabled={cancellingOrderId === selectedDetailOrder.id}
                                  onClick={() => handleCancelPendingOrder(selectedDetailOrder.id)}
                                  style={{
                                    minHeight: '44px',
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
                                    justifyContent: 'center',
                                    gap: '0.4rem'
                                  }}
                                >
                                  <XCircle size={14} />
                                  <span>{cancellingOrderId === selectedDetailOrder.id ? 'Membatalkan...' : 'Batalkan Tagihan'}</span>
                                </button>
                              )}
                            </div>
                          )}

                          {isPaid && (
                            <div style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: sem.emeraldBg,
                              border: `1px solid ${sem.emeraldBorder}`,
                              color: sem.emerald,
                              fontSize: '0.76rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem'
                            }}>
                              <CheckCircle2 size={15} />
                              <span>Pembayaran terverifikasi otomatis oleh gateway Aulaa dan paket telah aktif.</span>
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (isManual) {
                      const isBank = mode === 'manual_bank' || selectedDetailOrder.payment_method === 'bank';
                      return (
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          background: 'rgba(16, 185, 129, 0.04)',
                          border: '1px solid rgba(16, 185, 129, 0.2)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.75rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {isBank ? <Building2 size={16} color="var(--primary)" /> : <QrCode size={16} color="var(--primary)" />}
                            <strong style={{ fontSize: '0.82rem', color: 'var(--primary)' }}>
                              Metode: {isBank ? 'Transfer Bank' : 'Manual QRIS'} (Verifikasi Tim Catavor)
                            </strong>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.78rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span style={{ color: 'var(--text-muted, #94a3b8)' }}>Nama Pengirim / Pemilik:</span>
                              <strong style={{ color: 'var(--text-primary, #f8fafc)' }}>
                                {selectedDetailOrder.sender_account_name || '-'}
                              </strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span style={{ color: 'var(--text-muted, #94a3b8)' }}>No. WhatsApp / HP:</span>
                              <span style={{ color: 'var(--text-primary, #f8fafc)' }}>
                                {selectedDetailOrder.sender_phone || '-'}
                              </span>
                            </div>
                          </div>

                          {/* PROOF THUMBNAIL */}
                          {(() => {
                            const resolvedProof = resolveProofImageUrl(selectedDetailOrder, token);
                            return (
                              <div>
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted, #94a3b8)', display: 'block', marginBottom: '0.4rem' }}>
                                  Bukti Pembayaran:
                                </span>
                                {resolvedProof ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                    <div
                                      onClick={() => handleOpenProofLightbox(resolvedProof, selectedDetailOrder)}
                                      style={{
                                        width: '74px',
                                        height: '74px',
                                        borderRadius: '0.5rem',
                                        overflow: 'hidden',
                                        border: '1px solid var(--border-light, #334155)',
                                        cursor: 'pointer',
                                        backgroundColor: '#000000',
                                        flexShrink: 0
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
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                      <span style={{ fontSize: '0.76rem', color: 'var(--text-primary, #f8fafc)', fontWeight: 600 }}>
                                        Foto Bukti Transfer
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenProofLightbox(resolvedProof, selectedDetailOrder)}
                                        style={{
                                          minHeight: '44px',
                                          padding: '0.4rem 0.8rem',
                                          borderRadius: '0.45rem',
                                          background: sem.subtleSurface,
                                          border: '1px solid var(--border-light)',
                                          color: 'var(--text-primary)',
                                          fontSize: '0.76rem',
                                          fontWeight: 700,
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.35rem'
                                        }}
                                      >
                                        <Eye size={14} />
                                        <span>Perbesar Foto</span>
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div style={{
                                    padding: '0.65rem',
                                    borderRadius: '0.5rem',
                                    background: sem.amberBg,
                                    border: `1px dashed ${sem.amberBorder}`,
                                    color: sem.amber,
                                    fontSize: '0.74rem'
                                  }}>
                                    Belum ada foto bukti pembayaran yang diunggah.
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* VERIFICATION STATUS CALLOUT */}
                          {isPendingVerif && (
                            <div style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: sem.blueBg,
                              border: `1px solid ${sem.blueBorder}`,
                              color: sem.blue,
                              fontSize: '0.74rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem'
                            }}>
                              <Clock size={15} />
                              <span>Bukti transfer sedang diverifikasi oleh tim Catavor (estimasi 10–30 menit kerja).</span>
                            </div>
                          )}

                          {isPaid && (
                            <div style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.5rem',
                              background: sem.emeraldBg,
                              border: `1px solid ${sem.emeraldBorder}`,
                              color: sem.emerald,
                              fontSize: '0.74rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem'
                            }}>
                              <CheckCircle2 size={15} />
                              <span>Pembayaran telah disetujui sah oleh staf platform dan paket toko aktif.</span>
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (isCoupon) {
                      return (
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          background: sem.emeraldBg,
                          border: `1px solid ${sem.emeraldBorder}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.6rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Tag size={16} color={sem.emerald} />
                            <strong style={{ fontSize: '0.82rem', color: sem.emerald }}>
                              Aktivasi Kupon Promosi 100%
                            </strong>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                            Kode Kupon: <strong style={{ color: sem.emerald }}>{selectedDetailOrder.coupon_code || 'PROMO100'}</strong>
                          </div>
                          <div style={{
                            padding: '0.55rem 0.75rem',
                            borderRadius: '0.5rem',
                            background: sem.emeraldBg,
                            border: `1px solid ${sem.emeraldBorder}`,
                            color: sem.emerald,
                            fontSize: '0.74rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem'
                          }}>
                            <CheckCircle2 size={15} />
                            <span>Paket aktif tanpa tagihan tunai melalui kupon diskon 100%.</span>
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })()}
                </div>

                {/* FOOTER (NO 'X' IN HEADER, HIGH CONTRAST BUTTON IN FOOTER) */}
                <div style={{
                  padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                  borderTop: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)'
                }}>
                  <button
                    type="button"
                    onClick={handleDetailDismissAnimated}
                    style={{
                      width: '100%',
                      minHeight: '46px',
                      borderRadius: '0.65rem',
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#0f172a',
                      fontSize: '0.88rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem'
                    }}
                  >
                    <span>Tutup Rincian</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LIGHTBOX FOR TRANSFER PROOF */}
          {previewProofImg && createPortal(
            <ProofLightbox
              imageUrl={previewProofImg}
              onClose={handleCloseProofLightbox}
              isMobile={true}
            />,
            document.body
          )}
        </div>
    </div>
  );
};

export const SubscriptionModal: React.FC<SubscriptionModalProps> = (props) => {
  if (props.isOpen === false) return null;
  return <SubscriptionPage {...props} onBack={props.onClose} />;
};
