import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import type { PendingNotificationDeleteAction } from '../../../shared/broadcast/notificationDeleteConfirm';
import { notifyUnauthorized } from '../utils/apiClient';
import { checkIsStoreSuspended } from '../utils/appRouteHelpers';
import { useModalBackHandler } from '../utils/navigation';
import { normalizeNotification } from '../utils/notificationHelpers';
import { classifyMerchantNotificationBucket, type NotificationCategoryFilterKey } from '../../../shared/broadcast/notificationHelpers';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export function useMerchantNotifications(ctx: {
  desktopApplyQuotaSnapshotRef: React.MutableRefObject<any>;
  desktopFetchMyQuotaRef: React.MutableRefObject<any>;
  getStoreSlug: (...args: any[]) => any;
  platformSettings: any;
  portalTab: any;
  setSettings: FlexibleSetter;
  setStoreSlug: FlexibleSetter;
  settings: any;
  storeSlug: any;
}, fwdRef: React.MutableRefObject<any>) {
  const { portalTab, storeSlug } = ctx;
  const notifLatestRef = useRef({
    ctx,
    fwdRef,
    notifCategoryFilter: 'all' as NotificationCategoryFilterKey,
    fetchNotificationsFromBackend: async (
      _pageToFetch?: number,
      _append?: boolean,
      _categoryToUse?: NotificationCategoryFilterKey,
      _searchToUse?: string
    ) => {},
  });

  const [notifications, setNotifications] = useState<any[]>([]);
  const [selectedNotificationDetail, setSelectedNotificationDetail] = useState<any | null>(() => {
      try {
        if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          const urlId = urlParams.get('id');
          if (urlId) {
            const savedId = sessionStorage.getItem('catavor_active_desktop_notification_id');
            const savedData = sessionStorage.getItem('catavor_active_desktop_notification_data');
            if (savedData && savedId === urlId) {
              return JSON.parse(savedData);
            }
          }
        }
      } catch {}
      return null;
    });
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<NotificationCategoryFilterKey>('all');
  const [notifSearchQuery, setNotifSearchQuery] = useState<string>('');
  const [notifDebouncedSearch, setNotifDebouncedSearch] = useState<string>('');
  const [notifPage, setNotifPage] = useState<number>(1);
  const [notifHasMore, setNotifHasMore] = useState<boolean>(true);
  const [notifLoadingMore, setNotifLoadingMore] = useState<boolean>(false);
  const [notifInitialLoading, setNotifInitialLoading] = useState<boolean>(false);
  const [notifTotal, setNotifTotal] = useState<number>(0);
  const [popoverNotifications, setPopoverNotifications] = useState<any[]>([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [notifSecurityCountState, setNotifSecurityCountState] = useState<number | null>(null);
  const [notifSupportCountState, setNotifSupportCountState] = useState<number | null>(null);
  const [notifBillingCountState, setNotifBillingCountState] = useState<number | null>(null);
  const [notifSystemCountState, setNotifSystemCountState] = useState<number | null>(null);
  const notifSentinelRef = useRef<HTMLDivElement | null>(null);
  const notifSearchInitialMount = useRef<boolean>(true);
  const desktopFetchingNotifIdRef = useRef<string | null>(null);
  useEffect(() => {
      const timer = setTimeout(() => {
        setNotifDebouncedSearch(notifSearchQuery.trim());
      }, 300);
      return () => clearTimeout(timer);
    }, [notifSearchQuery]);
  const fetchNotificationsFromBackend = useCallback(async (
      pageToFetch: number = 1,
      append: boolean = false,
      categoryToUse: NotificationCategoryFilterKey = notifCategoryFilter,
      searchToUse: string = notifDebouncedSearch
    ) => {
      try {
        const token = getClientSessionMarker();
        const hasUserSession = Boolean(token || localStorage.getItem('catavor_user'));
        if (!hasUserSession) {
          setNotifInitialLoading(false);
          setNotifLoadingMore(false);
          return;
        }
        if (pageToFetch === 1 && !append) {
          setNotifInitialLoading(true);
        } else {
          setNotifLoadingMore(true);
        }
        const slug = storeSlug || notifLatestRef.current.ctx.getStoreSlug() || '';
        const filterParam = (categoryToUse === 'unread' || categoryToUse === 'read') ? categoryToUse : 'all';
        const categoryParam = categoryToUse;
        const searchParam = encodeURIComponent(searchToUse.trim());
  
        const res = await fetch(`/api/notifications?page=${pageToFetch}&limit=20&filter=${filterParam}&category=${categoryParam}${searchParam ? `&q=${searchParam}` : ''}${slug ? `&slug=${encodeURIComponent(slug)}` : ''}`, {
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
        if (res.ok) {
          const json = await res.json();
          const dataList = Array.isArray(json.data) ? json.data : [];
          if (append) {
            setNotifications(prev => {
              const existingIds = new Set(prev.map(n => String(n.id)));
              const newItems = dataList.filter((n: any) => !existingIds.has(String(n.id)));
              return [...prev, ...newItems];
            });
          } else {
            setNotifications(dataList);
            if (pageToFetch === 1 && categoryToUse === 'all' && !searchToUse.trim()) {
              setPopoverNotifications(dataList);
            }
          }
          setNotifPage(pageToFetch);
          setNotifHasMore(Boolean(json.has_more));
          if (typeof json.unread_count === 'number') {
            setNotifUnreadCount(json.unread_count);
          }
          if (typeof json.security_count === 'number') {
            setNotifSecurityCountState(json.security_count);
          }
          if (typeof json.support_count === 'number') {
            setNotifSupportCountState(json.support_count);
          }
          if (typeof json.billing_count === 'number') {
            setNotifBillingCountState(json.billing_count);
          }
          if (typeof json.system_count === 'number') {
            setNotifSystemCountState(json.system_count);
          }
          if (typeof json.total_all === 'number') {
            setNotifTotal(json.total_all);
          } else if (typeof json.total === 'number') {
            setNotifTotal(json.total);
          }
        } else {
          // Safe Circuit Breaker: Stop infinite scroll immediately on 403 or non-200 responses
          setNotifHasMore(false);
        }
      } catch (err) {
        setNotifHasMore(false);
        console.warn('Silent fallback for notifications API:', err);
      } finally {
        setNotifInitialLoading(false);
        setNotifLoadingMore(false);
      }
    }, [storeSlug, notifCategoryFilter, notifDebouncedSearch]);
  const loadMoreNotifications = useCallback(() => {
      if (notifLoadingMore || notifInitialLoading || !notifHasMore) return;
      fetchNotificationsFromBackend(notifPage + 1, true, notifCategoryFilter, notifDebouncedSearch);
    }, [notifLoadingMore, notifInitialLoading, notifHasMore, notifPage, notifCategoryFilter, notifDebouncedSearch, fetchNotificationsFromBackend]);
  const handleNotifFilterChange = useCallback((newCategory: NotificationCategoryFilterKey) => {
      setNotifCategoryFilter(newCategory);
      setNotifFilter((newCategory === 'unread' || newCategory === 'read') ? newCategory : 'all');
      setNotifPage(1);
      fetchNotificationsFromBackend(1, false, newCategory, notifDebouncedSearch);
    }, [fetchNotificationsFromBackend, notifDebouncedSearch]);
  useEffect(() => {
      if (notifSearchInitialMount.current) {
        notifSearchInitialMount.current = false;
        return;
      }
      setNotifPage(1);
      notifLatestRef.current.fetchNotificationsFromBackend(1, false, notifLatestRef.current.notifCategoryFilter, notifDebouncedSearch);
    }, [notifDebouncedSearch]);
  const handleMarkAsRead = useCallback(async (notifId: string | number) => {
      const { runHandleMarkAsRead } = await import('../actions/desktopDeferredActions');
      const { ctx: latestCtx, fwdRef: latestFwdRef } = notifLatestRef.current;
      const latestShowToast = (...args: any[]) => latestFwdRef.current.showToast(...args);
      return runHandleMarkAsRead(notifId, { getStoreSlug: latestCtx.getStoreSlug, notifUnreadCount, notifications, popoverNotifications, setNotifUnreadCount, setNotifications, setPopoverNotifications, showToast: latestShowToast, storeSlug });
    }, [storeSlug, notifications, popoverNotifications, notifUnreadCount]);
  const handleTrackNotifClick = useCallback(async (notifId: string | number) => {
      try {
        const token = getClientSessionMarker();
        if (!token && !localStorage.getItem('catavor_user')) return;
        const slug = storeSlug || notifLatestRef.current.ctx.getStoreSlug() || '';
        await fetch(`/api/notifications/${encodeURIComponent(notifId)}/click`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            ...(slug ? { 'X-Store-Slug': slug } : {})
          }
        });
      } catch {}
    }, [storeSlug]);
  const prevNotifStoreSlugRef = useRef<string>(String(storeSlug || '').toLowerCase());
  useEffect(() => {
    const nextSlug = String(storeSlug || '').toLowerCase();
    if (prevNotifStoreSlugRef.current === nextSlug) return;
    prevNotifStoreSlugRef.current = nextSlug;
    // Clear stale cross-catalog notifications immediately when switching stores (QA #2)
    setPopoverNotifications([]);
    setNotifications([]);
    setNotifUnreadCount(0);
    setNotifPage(1);
    if (nextSlug && (getClientSessionMarker() || localStorage.getItem('catavor_user'))) {
      void notifLatestRef.current.fetchNotificationsFromBackend(1, false, 'all', '');
    }
  }, [storeSlug]);

  const handleMarkAllAsRead = useCallback(async () => {
      const { runHandleMarkAllAsRead } = await import('../actions/desktopDeferredActions');
      const { ctx: latestCtx, fwdRef: latestFwdRef } = notifLatestRef.current;
      const latestShowToast = (...args: any[]) => latestFwdRef.current.showToast(...args);
      return runHandleMarkAllAsRead({ getStoreSlug: latestCtx.getStoreSlug, notifUnreadCount, notifications, popoverNotifications, setNotifUnreadCount, setNotifications, setPopoverNotifications, showToast: latestShowToast, storeSlug });
    }, [storeSlug, notifications, popoverNotifications, notifUnreadCount]);
  const handleClearReadNotifications = useCallback(async () => {
      const { runHandleClearReadNotifications } = await import('../actions/desktopDeferredActions');
      const { ctx: latestCtx, fwdRef: latestFwdRef } = notifLatestRef.current;
      const latestShowToast = (...args: any[]) => latestFwdRef.current.showToast(...args);
      return runHandleClearReadNotifications({ fetchNotificationsFromBackend, getStoreSlug: latestCtx.getStoreSlug, notifTotal, notifications, popoverNotifications, setNotifTotal, setNotifications, setPopoverNotifications, showToast: latestShowToast, storeSlug });
    }, [storeSlug, fetchNotificationsFromBackend, notifications, popoverNotifications, notifTotal]);
  const [pendingNotifDelete, setPendingNotifDelete] = useState<PendingNotificationDeleteAction | null>(null);
  useModalBackHandler({
      isOpen: Boolean(pendingNotifDelete),
      onClose: () => setPendingNotifDelete(null),
      modalId: 'desktop-notif-delete-confirm',
    });
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityTotal, setActivityTotal] = useState<number>(0);
  const [activityPage, setActivityPage] = useState<number>(1);
  const [activityLimit, setActivityLimit] = useState<number>(15);
  const [activityHasMore, setActivityHasMore] = useState<boolean>(true);
  const [activityLoading, setActivityLoading] = useState<boolean>(false);
  const [activityCategory, setActivityCategory] = useState<string>('all');
  const [activitySearch, setActivitySearch] = useState<string>('');
  const [activitySearchInput, setActivitySearchInput] = useState<string>('');
  const [activitySelectedLog, setActivitySelectedLog] = useState<any | null>(null);
  const [isExportingActivity, setIsExportingActivity] = useState<boolean>(false);
  const [copiedActivityDiff, setCopiedActivityDiff] = useState<boolean>(false);
  const activitySearchTimerRef = useRef<number | null>(null);
  const activityRequestSeqRef = useRef<number>(0);
  useModalBackHandler({
      isOpen: Boolean(activitySelectedLog),
      onClose: () => setActivitySelectedLog(null),
      modalId: 'desktop-merchant-audit-diff-modal',
    });
  const fetchActivityLogs = useCallback(async (pageToFetch: number = 1, append: boolean = false, category: string = activityCategory, search: string = activitySearch, limit: number = activityLimit) => {
      const { runFetchActivityLogs } = await import('../actions/desktopDeferredActions');
      const { getStoreSlug: latestGetStoreSlug, settings: latestSettings } = notifLatestRef.current.ctx;
      return runFetchActivityLogs(pageToFetch, append, category, search, limit, { activityCategory, activityLimit, activityRequestSeqRef, activitySearch, getStoreSlug: latestGetStoreSlug, setActivityHasMore, setActivityLoading, setActivityLogs, setActivityPage, setActivityTotal, settings: latestSettings, storeSlug });
    }, [storeSlug, activityCategory, activitySearch, activityLimit]);
  const [extendingActivity, setExtendingActivity] = useState<boolean>(false);
  const handleExtendStoreActivity = useCallback(async () => {
      const { runHandleExtendStoreActivity } = await import('../actions/desktopDeferredActions');
      const { ctx: latestCtx, fwdRef: latestFwdRef } = notifLatestRef.current;
      const latestShowToast = (...args: any[]) => latestFwdRef.current.showToast(...args);
      const latestSetUserStores = (...args: any[]) => latestFwdRef.current.setUserStores(...args);
      return runHandleExtendStoreActivity({ getStoreSlug: latestCtx.getStoreSlug, setExtendingActivity, setSettings: latestCtx.setSettings, setUserStores: latestSetUserStores, showToast: latestShowToast, storeSlug });
    }, [storeSlug]);
  useEffect(() => {
      try {
        const { ctx: latestCtx, fwdRef: latestFwdRef, fetchNotificationsFromBackend: latestFetchNotifs } = notifLatestRef.current;
        const { desktopApplyQuotaSnapshotRef, desktopFetchMyQuotaRef, platformSettings, setSettings, settings } = latestCtx;
        const setGatewayActivationSuccess = (...args: any[]) => latestFwdRef.current.setGatewayActivationSuccess(...args);
        const setGatewayOrderTerminal = (...args: any[]) => latestFwdRef.current.setGatewayOrderTerminal(...args);
        const setStoreQuota = (...args: any[]) => latestFwdRef.current.setStoreQuota(...args);
        const showToast = (...args: any[]) => latestFwdRef.current.showToast(...args);
        const params = new URLSearchParams(window.location.search);
        if (params.get('reactivated') === 'true') {
          showToast('Selamat! Katalog Anda berhasil diaktifkan kembali. Masa aktif diperpanjang 45 hari.');
          params.delete('reactivated');
          const newQuery = params.toString() ? `?${params.toString()}` : '';
          window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
          const nowIso = new Date().toISOString();
          setSettings(prev => ({
            ...prev,
            dormancy_status: 'active',
            is_suspended: false,
            suspension_reason: 'none',
            dormancy_suspended_at: undefined,
            last_activity_at: nowIso
          }));
        }
  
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
                  if (desktopApplyQuotaSnapshotRef.current) {
                    desktopApplyQuotaSnapshotRef.current(data.quota);
                  } else {
                    setStoreQuota(data.quota);
                  }
                }
                if (desktopFetchMyQuotaRef.current) {
                  desktopFetchMyQuotaRef.current(true);
                }
                const resolvedPlanName = data?.plan_name || data?.quota?.plan?.name || (ordObj?.plan_code === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter');
                if (isPaid) {
                  latestFetchNotifs(1, false);
                  const { describeAulaaChannelLabel } = await import('../../../shared/finance/checkoutPaymentUtils');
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
                  latestFetchNotifs(1, false);
                  const { describeActiveManualChannels, describeAulaaChannelLabel, resolveEnabledPaymentFamilies } = await import('../../../shared/finance/checkoutPaymentUtils');
                  let liveSettings: Record<string, any> = { ...settings, ...platformSettings };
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
                  latestFetchNotifs(1, false);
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
    }, []);
  const desktopActiveTicketRef = useRef<string | number | null>(null);
  const desktopFetchTicketDetailsRef = useRef<((id: string | number) => void) | null>(null);
  const desktopFetchSupportTicketsRef = useRef<((silent?: boolean, page?: number) => void) | null>(null);
  const desktopFetchTicketsPingRef = useRef<(() => void) | null>(null);
  const desktopCheckTokenValidityRef = useRef<((force?: boolean) => void) | null>(null);
  const desktopVerifiedTokenRef = useRef<string | null>(null);
  const desktopLastTokenCheckTimeRef = useRef<number>(0);
  const desktopLastQuotaFetchTimeRef = useRef<number>(0);
  const desktopLastLoadedSlugRef = useRef<string | null>(null);
  const desktopLastLoadedTimeRef = useRef<number>(0);
  const portalTabRef = useRef(portalTab);
  const storeSlugRef = useRef(storeSlug);
  useLayoutEffect(() => {
    portalTabRef.current = portalTab;
    storeSlugRef.current = storeSlug;
    notifLatestRef.current = {
      ctx,
      fwdRef,
      notifCategoryFilter,
      fetchNotificationsFromBackend,
    };
  });
  const desktopIsFetchingTicketsRef = useRef<boolean>(false);
  const desktopLastTicketsFetchTimeRef = useRef<number>(0);
  const desktopIsFetchingTicketDetailsRef = useRef<string | number | null>(null);
  const desktopTicketReplyDebounceRef = useRef<any>(null);
  const desktopNotifBucketRefreshRef = useRef<any>(null);
  const desktopRecentNotifEventsRef = useRef<Set<string>>(new Set());
  const desktopLastStoreStatusToastTimeRef = useRef<number>(0);
  const [sseAuthEpoch, setSseAuthEpoch] = useState<number>(0);
  const sseAuthInitRef = useRef<boolean>(false);
  useEffect(() => {
      void portalTab;
      void sseAuthEpoch;
      const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
      const isPlatformPortalRoute =
        curPath === '/admin' ||
        curPath.startsWith('/admin/') ||
        curPath === '/platform' ||
        curPath.startsWith('/platform/') ||
        curPath === '/ops' ||
        curPath.startsWith('/ops/');
      if (isPlatformPortalRoute) return;
  
      const token = getClientSessionMarker();
      const hasUserSession = Boolean(token || localStorage.getItem('catavor_user'));
      if (!hasUserSession) return;
  
      let cancelled = false;
      void Promise.resolve().then(() => {
        if (!cancelled) void notifLatestRef.current.fetchNotificationsFromBackend(1, false);
      });
  
      const slug = storeSlug || notifLatestRef.current.ctx.getStoreSlug() || '';
  
      let unsubscribeStream: () => void = () => {};
      void import('../../../shared/realtime/sharedNotificationStream').then(({ subscribeSharedNotificationStream }) => {
        if (cancelled) return;
        unsubscribeStream = subscribeSharedNotificationStream({
        slug,
        onMessage: (_raw, payload) => {
          try {
            const { ctx: latestCtx, fwdRef: latestFwdRef } = notifLatestRef.current;
            const { desktopApplyQuotaSnapshotRef, getStoreSlug, setSettings, setStoreSlug } = latestCtx;
            const fetchMyStores = (...args: any[]) => latestFwdRef.current.fetchMyStores(...args);
            const loadData = (...args: any[]) => latestFwdRef.current.loadData(...args);
            const playSupportChime = (...args: any[]) => latestFwdRef.current.playSupportChime(...args);
            const setActivePolicyModal = (...args: any[]) => latestFwdRef.current.setActivePolicyModal(...args);
            const setAdminTab = (...args: any[]) => latestFwdRef.current.setAdminTab(...args);
            const setArchiveConfirmModal = (...args: any[]) => latestFwdRef.current.setArchiveConfirmModal(...args);
            const setDesktopSuspendedView = (...args: any[]) => latestFwdRef.current.setDesktopSuspendedView(...args);
            const setEditId = (...args: any[]) => latestFwdRef.current.setEditId(...args);
            const setRenameMasterModalData = (...args: any[]) => latestFwdRef.current.setRenameMasterModalData(...args);
            const setReportModalData = (...args: any[]) => latestFwdRef.current.setReportModalData(...args);
            const setSelectedFauna = (...args: any[]) => latestFwdRef.current.setSelectedFauna(...args);
            const setShowCreateStoreModal = (...args: any[]) => latestFwdRef.current.setShowCreateStoreModal(...args);
            const setShowCrudModal = (...args: any[]) => latestFwdRef.current.setShowCrudModal(...args);
            const setShowQRModal = (...args: any[]) => latestFwdRef.current.setShowQRModal(...args);
            const setShowQuickPolicyModal = (...args: any[]) => latestFwdRef.current.setShowQuickPolicyModal(...args);
            const setShowRekberExplainerModal = (...args: any[]) => latestFwdRef.current.setShowRekberExplainerModal(...args);
            const setShowStoreDropdown = (...args: any[]) => latestFwdRef.current.setShowStoreDropdown(...args);
            const setShowStoreSwitcherModal = (...args: any[]) => latestFwdRef.current.setShowStoreSwitcherModal(...args);
            const setStoreChooserComplianceAlert = (...args: any[]) => latestFwdRef.current.setStoreChooserComplianceAlert(...args);
            const setStoreQuota = (...args: any[]) => latestFwdRef.current.setStoreQuota(...args);
            const setUserStores = (...args: any[]) => latestFwdRef.current.setUserStores(...args);
            const showToast = (...args: any[]) => latestFwdRef.current.showToast(...args);
            if (payload && payload.event === 'session_revoked') {
              unsubscribeStream();
              notifyUnauthorized('Sesi Anda telah dicabut dari perangkat lain.');
              return;
            }
            const currentSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
  
            if (payload && (payload.event === 'ticket_reply_from_staff' || payload.event === 'ticket_reply_from_user')) {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              // If the reply belongs to another store, do NOT alert or increment unread badge on this store's screen
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
  
              const incomingTicketId = payload.ticket?.ticket_id || payload.ticket?.id;
              const isViewingThisTicket = desktopActiveTicketRef.current && (
                String(desktopActiveTicketRef.current) === String(incomingTicketId)
              );
  
              // Alert user only if not actively viewing this exact ticket thread
              if (!isViewingThisTicket) {
                if (typeof playSupportChime === 'function') {
                  playSupportChime();
                }
                showToast('1 pesan masuk', 'info');
              }
  
              // Event-Driven Instant Reactivity: Debounce refresh to eliminate request storms across multi-event streams
              if (desktopTicketReplyDebounceRef.current) {
                clearTimeout(desktopTicketReplyDebounceRef.current);
              }
              desktopTicketReplyDebounceRef.current = setTimeout(() => {
                if (desktopActiveTicketRef.current && desktopFetchTicketDetailsRef.current) {
                  desktopFetchTicketDetailsRef.current(desktopActiveTicketRef.current);
                }
                if (desktopFetchSupportTicketsRef.current) {
                  desktopFetchSupportTicketsRef.current(true);
                }
                if (desktopFetchTicketsPingRef.current) {
                  desktopFetchTicketsPingRef.current();
                }
              }, 350);
            } else if (payload && payload.event === 'ticket_status_updated') {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              showToast('Status tiket bantuan telah diperbarui', 'info');
              if (desktopTicketReplyDebounceRef.current) {
                clearTimeout(desktopTicketReplyDebounceRef.current);
              }
              desktopTicketReplyDebounceRef.current = setTimeout(() => {
                if (desktopActiveTicketRef.current && desktopFetchTicketDetailsRef.current) {
                  desktopFetchTicketDetailsRef.current(desktopActiveTicketRef.current);
                }
                if (desktopFetchSupportTicketsRef.current) {
                  desktopFetchSupportTicketsRef.current(true);
                }
                if (desktopFetchTicketsPingRef.current) {
                  desktopFetchTicketsPingRef.current();
                }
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
                if (isBannedEvent) {
                  // REAL-TIME STORE BANNED HANDLER (INSTANT EVICTION TO CATALOG CHOOSER)
                  const bannedMessage = payload.store?.message || `Profil katalog '${eventSlug || currentSlug}' telah dinonaktifkan secara permanen karena pelanggaran pedoman platform.`;
                  desktopLastStoreStatusToastTimeRef.current = Date.now();
                  showToast(bannedMessage, 'error');
  
                  setStoreChooserComplianceAlert({
                    type: 'banned',
                    message: bannedMessage,
                    bannedSlug: eventSlug || currentSlug
                  });
  
                  try {
                    const targetSlug = currentSlug || eventSlug;
                    if (targetSlug) {
                      sessionStorage.removeItem(`catavor_store_suspended_${targetSlug}`);
                      localStorage.removeItem(`catavor_store_${targetSlug}`);
                    }
                    sessionStorage.removeItem('catavor_active_slug_selected');
                    localStorage.removeItem('catavor_active_slug');
                  } catch {}
  
                  applyPublicStoreTheme('navy', { forcePublic: true });
                  setStoreSlug(null);
                  fetchMyStores();
  
                  window.history.pushState({ chooser: true }, '', '/catalogs');
                  setShowStoreSwitcherModal(true);
                  return;
                }
  
                const isSuspendedEvent = payload.store 
                  ? (payload.store.is_suspended === true || payload.store.dormancy_status === 'suspended')
                  : (payload.notification && (
                      payload.notification.category === 'PENANGGUHAN' ||
                      payload.notification.category === 'SUSPEND' ||
                      payload.notification.title?.includes('Ditangguhkan') ||
                      payload.notification.title?.includes('Penangguhan') ||
                      payload.notification.title?.includes('Dibekukan')
                    ));
                const isRestored = !isSuspendedEvent;
  
                if (isRestored) {
                  desktopLastStoreStatusToastTimeRef.current = Date.now();
                  showToast('Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.', 'success');
                  try {
                    const targetSlug = currentSlug || eventSlug;
                    if (targetSlug) {
                      sessionStorage.removeItem(`catavor_store_suspended_${targetSlug}`);
                    }
                    sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                    sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                    sessionStorage.removeItem('catavor_active_appeal_ticket');
                    sessionStorage.removeItem('catavor_active_desktop_notification_id');
                    sessionStorage.removeItem('catavor_active_desktop_notification_data');
                  } catch {}
                  if (typeof window !== 'undefined') {
                    const p = window.location.pathname.toLowerCase();
                    if (p.endsWith('/appeal') || p.endsWith('/banding')) {
                      const cleanSlug = currentSlug || eventSlug;
                      window.history.replaceState({}, '', cleanSlug ? `/${cleanSlug}/admin` : '/admin');
                    }
                  }
                  setDesktopSuspendedView('hub');
                  const targetSlug = currentSlug || eventSlug;
                  if (targetSlug) {
                    loadData(targetSlug);
                  }
                  fetchMyStores();
                } else {
                  // REAL-TIME STORE SUSPENSION HANDLER (INSTANT ISOLATION & CLEANUP)
                  const reason = payload.store?.suspension_reason || 'moderation_violation';
                  const suspendedMessage = payload.store?.message || payload.notification?.message || 'Akun toko Anda telah ditangguhkan sementara oleh Tim Kepatuhan platform.';
                  desktopLastStoreStatusToastTimeRef.current = Date.now();
                  showToast(suspendedMessage, 'error');
  
                  // 1. Mutate settings state immediately
                  setSettings(prev => ({
                    ...prev,
                    is_suspended: true,
                    dormancy_status: 'suspended',
                    suspension_reason: reason,
                    dormancy_suspended_at: payload.store?.dormancy_suspended_at || new Date().toISOString()
                  }));
  
                  // 2. Persist to storage & update userStores
                  try {
                    const targetSlug = currentSlug || eventSlug;
                    if (targetSlug) {
                      sessionStorage.setItem(`catavor_store_suspended_${targetSlug}`, '1');
                      const cached = localStorage.getItem(`catavor_store_${targetSlug}`);
                      if (cached) {
                        const p = JSON.parse(cached);
                        p.is_suspended = true;
                        p.dormancy_status = 'suspended';
                        p.suspension_reason = reason;
                        localStorage.setItem(`catavor_store_${targetSlug}`, JSON.stringify(p));
                      }
                    }
                    const settingsRaw = localStorage.getItem('catavor_settings');
                    if (settingsRaw) {
                      const p = JSON.parse(settingsRaw);
                      p.is_suspended = true;
                      p.dormancy_status = 'suspended';
                      p.suspension_reason = reason;
                      localStorage.setItem('catavor_settings', JSON.stringify(p));
                    }
                  } catch {}
  
                  setUserStores((prev: any[]) => prev.map((s: any) => {
                    if (s.slug?.toLowerCase() === (currentSlug || eventSlug)) {
                      return { ...s, is_suspended: true, dormancy_status: 'suspended', suspension_reason: reason };
                    }
                    return s;
                  }));
  
                  // 3. Instant Overlays Cleanup - close all open modals/drawers
                  setShowCrudModal(false);
                  setEditId(null);
                  setSelectedFauna(null);
                  setShowQRModal(false);
                  setArchiveConfirmModal(null);
                  setShowStoreSwitcherModal(false);
                  setShowCreateStoreModal(false);
                  setShowRekberExplainerModal(false);
                  setReportModalData(null);
                  setActivePolicyModal(null);
                  setShowQuickPolicyModal(null);
                  setRenameMasterModalData(null);
                  setShowStoreDropdown(false);
  
                  // 4. Force view and tab into isolated suspension hub
                  setAdminTab('items');
                  setDesktopSuspendedView('hub');
  
                  // 5. Update browser URL to standard admin path
                  const slug = currentSlug || eventSlug;
                  if (slug && typeof window !== 'undefined') {
                    window.history.replaceState({}, '', `/${slug}/admin`);
                  }
  
                  // 6. Refresh tickets to pull latest appeal tickets/messages
                  if (desktopFetchSupportTicketsRef.current) {
                    desktopFetchSupportTicketsRef.current(true);
                  }
                  if (desktopFetchTicketsPingRef.current) {
                    desktopFetchTicketsPingRef.current();
                  }
                }
              }
            } else if (payload && payload.event === 'notification_deleted' && payload.notification_id) {
              const delId = String(payload.notification_id);
              setNotifications(prev => {
                const existed = prev.find(n => String(n.id) === delId);
                if (existed) {
                  if (!existed.read) setNotifUnreadCount(c => Math.max(0, c - 1));
                  setNotifTotal(c => Math.max(0, c - 1));
                  const bucket = classifyMerchantNotificationBucket(existed);
                  if (bucket === 'security') setNotifSecurityCountState(c => (typeof c === 'number' ? Math.max(0, c - 1) : c));
                  else if (bucket === 'support') setNotifSupportCountState(c => (typeof c === 'number' ? Math.max(0, c - 1) : c));
                  else if (bucket === 'billing') setNotifBillingCountState(c => (typeof c === 'number' ? Math.max(0, c - 1) : c));
                  else if (bucket === 'system') setNotifSystemCountState(c => (typeof c === 'number' ? Math.max(0, c - 1) : c));
                }
                return prev.filter(n => String(n.id) !== delId);
              });
              setPopoverNotifications(prev => prev.filter(n => String(n.id) !== delId));
              setSelectedNotificationDetail((prev: any) => (prev && String(prev.id) === delId ? null : prev));
              if (desktopNotifBucketRefreshRef.current) clearTimeout(desktopNotifBucketRefreshRef.current);
              desktopNotifBucketRefreshRef.current = setTimeout(() => {
                void notifLatestRef.current.fetchNotificationsFromBackend(1, false);
              }, 450);
            } else if (payload && payload.notification) {
              const newNotif = payload.notification;
              const notifIdStr = String(newNotif.id || '');
              const notifStoreSlug = String(newNotif.store_slug || newNotif.store?.slug || '').trim().toLowerCase();
              const isOtherStoreNotif = Boolean(notifStoreSlug && currentSlug && notifStoreSlug !== currentSlug);

              // Do not leak another catalog's notification into the active catalog's popover/list
              if (isOtherStoreNotif) {
                return;
              }
  
              // Deduplicate rapid re-broadcasts or multi-connection delivery
              if (notifIdStr && desktopRecentNotifEventsRef.current.has(notifIdStr)) {
                return;
              }
              if (notifIdStr) {
                if (desktopRecentNotifEventsRef.current.size >= 100) {
                  const firstVal = desktopRecentNotifEventsRef.current.values().next().value;
                  if (firstVal !== undefined) desktopRecentNotifEventsRef.current.delete(firstVal);
                }
                desktopRecentNotifEventsRef.current.add(notifIdStr);
                setTimeout(() => {
                  desktopRecentNotifEventsRef.current.delete(notifIdStr);
                }, 15000);
              }
  
              const isTicketNotif = newNotif.type === 'ticket' || (newNotif.link_sub_tab || newNotif.linkSubTab) === 'help' || (newNotif.title && (newNotif.title.includes('CS Catavor') || newNotif.title.includes('Balasan Baru')));
              const isStoreStatusNotif = newNotif.category === 'KEAMANAN' && (
                newNotif.title?.includes('Ditangguhkan') || newNotif.title?.includes('Dibekukan') || newNotif.title?.includes('Permanen') || newNotif.title?.includes('Pemulihan')
              );
              const recentlyShowedStoreStatusToast = Date.now() - desktopLastStoreStatusToastTimeRef.current < 4000;
  
              if (!isTicketNotif && !(isStoreStatusNotif && recentlyShowedStoreStatusToast)) {
                showToast(`Notifikasi Baru: ${newNotif.title}`);
              }
  
              setNotifications(prev => {
                const isAlreadyPresent = prev.some(n => String(n.id) === notifIdStr || (
                  Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
                ));
                const filtered = prev.filter(n => String(n.id) !== notifIdStr && !(
                  Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
                ));
                if (!isAlreadyPresent) {
                  setNotifUnreadCount(c => c + 1);
                  setNotifTotal(c => c + 1);
                  const bucket = classifyMerchantNotificationBucket(newNotif);
                  if (bucket === 'security') setNotifSecurityCountState(c => (typeof c === 'number' ? c + 1 : c));
                  else if (bucket === 'support') setNotifSupportCountState(c => (typeof c === 'number' ? c + 1 : c));
                  else if (bucket === 'billing') setNotifBillingCountState(c => (typeof c === 'number' ? c + 1 : c));
                  else if (bucket === 'system') setNotifSystemCountState(c => (typeof c === 'number' ? c + 1 : c));
                }
                return [newNotif, ...filtered];
              });
              setPopoverNotifications(prev => {
                const filtered = prev.filter(n => String(n.id) !== notifIdStr && !(
                  Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
                ));
                return [newNotif, ...filtered].slice(0, 20);
              });
              if (desktopNotifBucketRefreshRef.current) clearTimeout(desktopNotifBucketRefreshRef.current);
              desktopNotifBucketRefreshRef.current = setTimeout(() => {
                void notifLatestRef.current.fetchNotificationsFromBackend(1, false);
              }, 450);
            } else if (payload && payload.event === 'quota_updated') {
              if (payload.quota) {
                desktopLastQuotaFetchTimeRef.current = Date.now();
                if (desktopApplyQuotaSnapshotRef.current) {
                  desktopApplyQuotaSnapshotRef.current(payload.quota);
                } else {
                  setStoreQuota(payload.quota);
                }
              }
            }
          } catch {}
        },
      });
      });
  
      return () => {
        cancelled = true;
        if (desktopNotifBucketRefreshRef.current) {
          clearTimeout(desktopNotifBucketRefreshRef.current);
          desktopNotifBucketRefreshRef.current = null;
        }
        unsubscribeStream();
      };
    }, [storeSlug, portalTab, sseAuthEpoch]);
  useEffect(() => {
      const sentinel = notifSentinelRef.current;
      if (!sentinel) return;
  
      const observer = new IntersectionObserver((entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && notifHasMore && !notifLoadingMore && !notifInitialLoading) {
          loadMoreNotifications();
        }
      }, {
        root: null,
        rootMargin: '120px',
        threshold: 0.1
      });
  
      observer.observe(sentinel);
      return () => {
        observer.disconnect();
      };
    }, [loadMoreNotifications, notifHasMore, notifLoadingMore, notifInitialLoading]);

  return {
    activityCategory,
    activityHasMore,
    activityLimit,
    activityLoading,
    activityLogs,
    activityPage,
    activitySearch,
    activitySearchInput,
    activitySearchTimerRef,
    activitySelectedLog,
    activityTotal,
    copiedActivityDiff,
    desktopActiveTicketRef,
    desktopCheckTokenValidityRef,
    desktopFetchSupportTicketsRef,
    desktopFetchTicketDetailsRef,
    desktopFetchTicketsPingRef,
    desktopFetchingNotifIdRef,
    desktopIsFetchingTicketDetailsRef,
    desktopIsFetchingTicketsRef,
    desktopLastLoadedSlugRef,
    desktopLastLoadedTimeRef,
    desktopLastQuotaFetchTimeRef,
    desktopLastTicketsFetchTimeRef,
    desktopLastTokenCheckTimeRef,
    desktopVerifiedTokenRef,
    extendingActivity,
    fetchActivityLogs,
    fetchNotificationsFromBackend,
    handleClearReadNotifications,
    handleExtendStoreActivity,
    handleMarkAllAsRead,
    handleMarkAsRead,
    handleNotifFilterChange,
    handleTrackNotifClick,
    isExportingActivity,
    loadMoreNotifications,
    notifCategoryFilter,
    notifDebouncedSearch,
    notifFilter,
    notifHasMore,
    notifInitialLoading,
    notifLoadingMore,
    notifPage,
    notifSearchQuery,
    notifSecurityCountState,
    notifSentinelRef,
    notifSupportCountState,
    notifBillingCountState,
    notifSystemCountState,
    notifTotal,
    notifUnreadCount,
    notifications,
    pendingNotifDelete,
    popoverNotifications,
    portalTabRef,
    selectedNotificationDetail,
    setActivityCategory,
    setActivityLimit,
    setActivityPage,
    setActivitySearch,
    setActivitySearchInput,
    setActivitySelectedLog,
    setCopiedActivityDiff,
    setIsExportingActivity,
    setNotifCategoryFilter,
    setNotifFilter,
    setNotifPage,
    setNotifSearchQuery,
    setNotifTotal,
    setNotifUnreadCount,
    setNotifications,
    setPendingNotifDelete,
    setPopoverNotifications,
    setSelectedNotificationDetail,
    setSseAuthEpoch,
    sseAuthInitRef,
    storeSlugRef,
  };
}

export function useMerchantNotificationDetail(ctx: {
  adminTab: any;
  desktopFetchingNotifIdRef: React.MutableRefObject<any>;
  fetchNotificationsFromBackend: (...args: any[]) => any;
  getStoreSlug: (...args: any[]) => any;
  notifCategoryFilter: any;
  notifDebouncedSearch: any;
  notifFilter: any;
  notifSearchQuery: any;
  notifSecurityCountState: any;
  notifSupportCountState: any;
  notifBillingCountState: any;
  notifSystemCountState: any;
  notifTotal: any;
  notifUnreadCount: any;
  notifications: any[];
  popoverNotifications: any[];
  selectedNotificationDetail: any;
  setAdminTab: FlexibleSetter;
  setNotifCategoryFilter: FlexibleSetter;
  setNotifFilter: FlexibleSetter;
  setNotifPage: FlexibleSetter;
  setNotifTotal: FlexibleSetter;
  setNotifUnreadCount: FlexibleSetter;
  setNotifications: FlexibleSetter;
  setPopoverNotifications: FlexibleSetter;
  setSelectedNotificationDetail: FlexibleSetter;
  settings: any;
  showToast: (...args: any[]) => any;
  storeSlug: any;
  userStores: any[];
  view: any;
}, _fwdRef: React.MutableRefObject<any>) {
  const { adminTab, fetchNotificationsFromBackend, getStoreSlug, notifCategoryFilter, notifDebouncedSearch, notifFilter, notifSearchQuery, notifSecurityCountState, notifSupportCountState, notifBillingCountState, notifSystemCountState, notifTotal, notifUnreadCount, notifications, popoverNotifications, selectedNotificationDetail, settings, storeSlug, userStores, view } = ctx;
  const detailLatestRef = useRef({
    ctx,
    handleClearSelectedNotification: (_updateUrl?: boolean) => {},
  });

  const resolvedStoreSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
  const isSuspendedAccount = useMemo(() => {
      if (checkIsStoreSuspended(storeSlug)) return true;
      if (settings.dormancy_status === 'suspended' || settings.is_suspended) return true;
      let currentSlug = resolvedStoreSlug;
      if (!currentSlug && typeof window !== 'undefined') {
        try {
          const userRaw = localStorage.getItem('catavor_user');
          if (userRaw) {
            const userObj = JSON.parse(userRaw);
            if (userObj?.store_slug) currentSlug = userObj.store_slug.toLowerCase();
          }
          if (!currentSlug) {
            const activeSlug = localStorage.getItem('catavor_active_slug') || sessionStorage.getItem('catavor_active_slug_selected');
            if (activeSlug) currentSlug = activeSlug.toLowerCase();
          }
        } catch {}
      }
  
      if (currentSlug) {
        if (userStores && userStores.length > 0) {
          const match = userStores.find(s => s.slug?.toLowerCase() === currentSlug);
          if (match && (Boolean(match.is_suspended) || match.dormancy_status === 'suspended')) return true;
        }
        if (typeof window !== 'undefined') {
          try {
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              const parsedStores = JSON.parse(rawStores);
              if (Array.isArray(parsedStores)) {
                const match = parsedStores.find((s: any) => s.slug?.toLowerCase() === currentSlug);
                if (match && (Boolean(match.is_suspended) || match.dormancy_status === 'suspended')) return true;
              }
            }
            const cachedRaw = localStorage.getItem(`catavor_store_${currentSlug}`);
            if (cachedRaw) {
              const parsed = JSON.parse(cachedRaw);
              if (parsed && (Boolean(parsed.is_suspended) || parsed.dormancy_status === 'suspended')) return true;
            }
          } catch {}
        }
      } else {
        if (userStores && userStores.length > 0) {
          const firstStore = userStores[0];
          if (firstStore && (Boolean(firstStore.is_suspended) || firstStore.dormancy_status === 'suspended')) return true;
        }
        if (typeof window !== 'undefined') {
          try {
            const rawStores = localStorage.getItem('catavor_stores');
            if (rawStores) {
              const parsedStores = JSON.parse(rawStores);
              if (Array.isArray(parsedStores) && parsedStores.length > 0) {
                const first = parsedStores[0];
                if (first && (Boolean(first.is_suspended) || first.dormancy_status === 'suspended')) return true;
              }
            }
          } catch {}
        }
      }
      return false;
    }, [settings.dormancy_status, settings.is_suspended, storeSlug, resolvedStoreSlug, userStores]);
  const [desktopSuspendedView, setDesktopSuspendedView] = useState<'hub' | 'chat'>(() => {
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase();
        if (p.endsWith('/appeal') || p.endsWith('/banding')) return 'chat';
      }
      return 'hub';
    });
  useEffect(() => {
      try {
        if (selectedNotificationDetail) {
          sessionStorage.setItem('catavor_active_desktop_notification_id', String(selectedNotificationDetail.id));
          sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(selectedNotificationDetail));
        } else {
          sessionStorage.removeItem('catavor_active_desktop_notification_id');
          sessionStorage.removeItem('catavor_active_desktop_notification_data');
        }
      } catch {}
    }, [selectedNotificationDetail]);
  const handleClearSelectedNotification = useCallback((updateUrl: boolean = true) => {
      const { desktopFetchingNotifIdRef, getStoreSlug: latestGetStoreSlug, setSelectedNotificationDetail } = detailLatestRef.current.ctx;
      setSelectedNotificationDetail(null);
      desktopFetchingNotifIdRef.current = null;
      try {
        sessionStorage.removeItem('catavor_active_desktop_notification_id');
        sessionStorage.removeItem('catavor_active_desktop_notification_data');
      } catch {}
      if (updateUrl && typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (url.searchParams.has('id')) {
          url.searchParams.delete('id');
          window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
        } else {
          const slug = storeSlug || latestGetStoreSlug();
          if (slug && url.pathname.includes('/admin/notifications')) {
            window.history.pushState({}, '', `/${slug}/admin/notifications`);
          }
        }
      }
    }, [storeSlug]);
  useLayoutEffect(() => {
    detailLatestRef.current = {
      ctx,
      handleClearSelectedNotification,
    };
  });
  const handleDismissNotification = useCallback(async (notifId: string | number) => {
      const { runHandleDismissNotification } = await import('../actions/desktopDeferredActions');
      const { getStoreSlug: latestGetStoreSlug, setNotifTotal, setNotifUnreadCount, setNotifications, setPopoverNotifications, setSelectedNotificationDetail, showToast } = detailLatestRef.current.ctx;
      return runHandleDismissNotification(notifId, { getStoreSlug: latestGetStoreSlug, handleClearSelectedNotification, notifTotal, notifUnreadCount, notifications, popoverNotifications, selectedNotificationDetail, setNotifTotal, setNotifUnreadCount, setNotifications, setPopoverNotifications, setSelectedNotificationDetail, showToast, storeSlug });
    }, [selectedNotificationDetail, storeSlug, handleClearSelectedNotification, notifications, popoverNotifications, notifUnreadCount, notifTotal]);
  const handleSelectAdminTab = useCallback((tab: any) => {
      if (tab === 'notifications' || adminTab === 'notifications') {
        handleClearSelectedNotification(true);
      }
      detailLatestRef.current.ctx.setAdminTab(tab);
    }, [adminTab, handleClearSelectedNotification]);
  const hasSelectedNotifDetail = Boolean(selectedNotificationDetail);
  const selectedNotifDetailId = selectedNotificationDetail?.id ?? null;
  useEffect(() => {
      if (hasSelectedNotifDetail) {
        void selectedNotifDetailId;
        const scrollDesktopToTop = () => {
          try {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          } catch {
            window.scrollTo(0, 0);
          }
          if (document.documentElement) document.documentElement.scrollTop = 0;
          if (document.body) document.body.scrollTop = 0;
          const mainEl = document.querySelector('main');
          if (mainEl) mainEl.scrollTop = 0;
          const notifDetailEl = document.getElementById('desktop-notification-detail-view');
          if (notifDetailEl) notifDetailEl.scrollTop = 0;
        };
  
        scrollDesktopToTop();
        const rafId = requestAnimationFrame(() => {
          scrollDesktopToTop();
          setTimeout(scrollDesktopToTop, 30);
          setTimeout(scrollDesktopToTop, 100);
        });
        return () => cancelAnimationFrame(rafId);
      }
    }, [hasSelectedNotifDetail, selectedNotifDetailId]);
  useEffect(() => {
      const { desktopFetchingNotifIdRef, getStoreSlug: latestGetStoreSlug, selectedNotificationDetail: latestSelectedDetail, setSelectedNotificationDetail } = detailLatestRef.current.ctx;
      const latestClearNotif = detailLatestRef.current.handleClearSelectedNotification;
      const urlParams = new URLSearchParams(window.location.search);
      const notifId = urlParams.get('id');
      const path = window.location.pathname.toLowerCase();
      const isNotifPage = path.includes('/admin/notifications') || adminTab === 'notifications' || urlParams.get('tab') === 'notifications' || (urlParams.get('tab') === 'admin' && urlParams.get('sub') === 'notifications');
  
      if (isNotifPage) {
        if (!notifId) {
          if (latestSelectedDetail) {
            latestClearNotif(false);
          }
        } else if (!latestSelectedDetail || String(latestSelectedDetail.id) !== String(notifId)) {
          if (desktopFetchingNotifIdRef.current === notifId) return;
          const found = notifications.find(n => String(n.id) === String(notifId));
          if (found) {
            desktopFetchingNotifIdRef.current = null;
            setSelectedNotificationDetail(found);
          } else {
            // If not in first batch of state, attempt to fetch directly from backend API
            const token = getClientSessionMarker();
            if (!token) return;
            desktopFetchingNotifIdRef.current = notifId;
            const slug = storeSlug || latestGetStoreSlug() || '';
            fetch(`/api/notifications/${encodeURIComponent(notifId)}`, {
              credentials: 'include',
              headers: {
                'Accept': 'application/json',
                ...(slug ? { 'X-Store-Slug': slug } : {})
              }
            })
              .then(res => res.ok ? res.json() : null)
              .then(resData => {
                desktopFetchingNotifIdRef.current = null;
                if (resData && (resData.data || resData.notification)) {
                  setSelectedNotificationDetail(resData.data || resData.notification);
                }
              })
              .catch(() => {
                desktopFetchingNotifIdRef.current = null;
              });
          }
        }
      }
    }, [adminTab, notifications, storeSlug]);
  useEffect(() => {
      const handlePopState = () => {
        if (typeof window !== 'undefined' && (window as any).__catavor_is_modal_popping) {
          return;
        }
        const { setSelectedNotificationDetail } = detailLatestRef.current.ctx;
        const path = window.location.pathname.toLowerCase();
        const urlParams = new URLSearchParams(window.location.search);
        const notifId = urlParams.get('id');
        const isNotifPage = path.includes('/admin/notifications') || urlParams.get('tab') === 'notifications' || (urlParams.get('tab') === 'admin' && urlParams.get('sub') === 'notifications') || adminTab === 'notifications';
  
        if (isNotifPage) {
          if (!notifId) {
            handleClearSelectedNotification(false);
          } else if (notifId) {
            const found = notifications.find(n => String(n.id) === String(notifId));
            if (found) {
              setSelectedNotificationDetail(found);
            } else {
              const savedData = sessionStorage.getItem('catavor_active_desktop_notification_data');
              const savedId = sessionStorage.getItem('catavor_active_desktop_notification_id');
              if (savedData && savedId === notifId) {
                try {
                  setSelectedNotificationDetail(JSON.parse(savedData));
                } catch {}
              }
            }
          }
        }
      };
      window.addEventListener('popstate', handlePopState);
      return () => window.removeEventListener('popstate', handlePopState);
    }, [notifications, adminTab, handleClearSelectedNotification]);
  const isStoreSuspended = isSuspendedAccount;
  const suspendedFilteredList = useMemo(() => {
      // Deduplicate notifications strictly by unique ID
      const seenIds = new Set<string>();
      const deduplicated = (notifications || []).filter(n => {
        const idKey = String(n.id || '');
        if (!idKey || seenIds.has(idKey)) return false;
        seenIds.add(idKey);
        return true;
      });
  
      if (isStoreSuspended) {
        let list = deduplicated.filter(n => {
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
            n.type === 'ticket' ||
            n.type === 'danger' ||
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
      if (isStoreSuspended) return suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'security').length;
      return typeof notifSecurityCountState === 'number' ? notifSecurityCountState : suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'security').length;
    }, [isStoreSuspended, suspendedFilteredList, notifSecurityCountState]);
  const notifSupportCount = useMemo(() => {
      if (isStoreSuspended) return suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'support').length;
      return typeof notifSupportCountState === 'number' ? notifSupportCountState : suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'support').length;
    }, [isStoreSuspended, suspendedFilteredList, notifSupportCountState]);
  const notifBillingCount = useMemo(() => {
      if (isStoreSuspended) return suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'billing').length;
      return typeof notifBillingCountState === 'number' ? notifBillingCountState : suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'billing').length;
    }, [isStoreSuspended, suspendedFilteredList, notifBillingCountState]);
  const notifSystemCount = useMemo(() => {
      if (isStoreSuspended) return suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'system').length;
      return typeof notifSystemCountState === 'number' ? notifSystemCountState : suspendedFilteredList.filter(n => classifyMerchantNotificationBucket(n) === 'system').length;
    }, [isStoreSuspended, suspendedFilteredList, notifSystemCountState]);
  const filteredNotifications = useMemo(() => {
      let list = suspendedFilteredList;
      if (notifFilter === 'unread' || notifCategoryFilter === 'unread') {
        list = list.filter(n => !n.read);
      } else if (notifFilter === 'read' || notifCategoryFilter === 'read') {
        list = list.filter(n => n.read);
      } else if (notifCategoryFilter === 'security' || notifCategoryFilter === 'support' || notifCategoryFilter === 'billing' || notifCategoryFilter === 'system') {
        list = list.filter(n => classifyMerchantNotificationBucket(n) === notifCategoryFilter);
      }
  
      if (notifSearchQuery.trim()) {
        const q = notifSearchQuery.toLowerCase().trim();
        list = list.filter(n => {
          const title = (n.title || '').toLowerCase();
          const msg = (n.message || '').toLowerCase();
          const cat = (n.category || '').toLowerCase();
          return title.includes(q) || msg.includes(q) || cat.includes(q);
        });
      }
      return list;
    }, [suspendedFilteredList, notifFilter, notifCategoryFilter, notifSearchQuery]);
  const totalNotificationsCount = useMemo(() => {
      if (isStoreSuspended) return suspendedFilteredList.length;
      return notifTotal > 0 ? notifTotal : suspendedFilteredList.length;
    }, [isStoreSuspended, suspendedFilteredList.length, notifTotal]);
  const unreadCount = useMemo(() => {
      if (isStoreSuspended) {
        return suspendedFilteredList.filter(n => !n.read).length;
      }
      return notifUnreadCount;
    }, [notifUnreadCount, isStoreSuspended, suspendedFilteredList]);
  const readCount = useMemo(() => {
      if (isStoreSuspended) {
        return suspendedFilteredList.filter(n => n.read).length;
      }
      return Math.max(0, totalNotificationsCount - unreadCount);
    }, [isStoreSuspended, suspendedFilteredList, totalNotificationsCount, unreadCount]);
  const prevAdminTabForNotifRef = useRef<string>(adminTab);
  useEffect(() => {
      if (adminTab === 'notifications' && prevAdminTabForNotifRef.current !== 'notifications') {
        const { setNotifCategoryFilter, setNotifFilter, setNotifPage } = detailLatestRef.current.ctx;
        setNotifFilter('all');
        setNotifCategoryFilter('all');
        setNotifPage(1);
        fetchNotificationsFromBackend(1, false, 'all', notifDebouncedSearch);
      }
      prevAdminTabForNotifRef.current = adminTab;
    }, [adminTab, fetchNotificationsFromBackend, notifDebouncedSearch]);
  useEffect(() => {
      if (isSuspendedAccount && view === 'admin') {
        const { getStoreSlug: latestGetStoreSlug, setAdminTab } = detailLatestRef.current.ctx;
        if (adminTab !== 'help' && adminTab !== 'items') {
          setAdminTab('items');
        }
        const slug = storeSlug || latestGetStoreSlug();
        if (slug && typeof window !== 'undefined') {
          const path = window.location.pathname.toLowerCase();
          if (desktopSuspendedView === 'chat') {
            if (!path.endsWith('/appeal')) {
              window.history.replaceState({}, '', `/${slug}/admin/appeal`);
            }
          } else {
            if (path !== `/${slug}/admin` && path !== `/${slug}/admin/`) {
              window.history.replaceState({}, '', `/${slug}/admin`);
            }
          }
        }
      }
    }, [isSuspendedAccount, view, adminTab, desktopSuspendedView, storeSlug]);

  return {
    desktopSuspendedView,
    filteredNotifications,
    handleClearSelectedNotification,
    handleDismissNotification,
    handleSelectAdminTab,
    isStoreSuspended,
    isSuspendedAccount,
    notifBillingCount,
    notifSecurityCount,
    notifSupportCount,
    notifSystemCount,
    readCount,
    setDesktopSuspendedView,
    totalNotificationsCount,
    unreadCount,
  };
}
