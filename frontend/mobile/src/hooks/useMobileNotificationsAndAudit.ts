import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import type { PendingNotificationDeleteAction } from '../../../shared/broadcast/notificationDeleteConfirm';
import { classifyMerchantNotificationBucket, type NotificationCategoryFilterKey } from '../../../shared/broadcast/notificationHelpers';
import { useModalBackHandler } from '../utils/navigation';
import { isPlatformAdminPathname, resolveActiveStoreSlug } from '../utils/mobileAppConstants';
import { subscribeSharedNotificationStream } from '../../../shared/realtime/sharedNotificationStream';
import { notifyUnauthorized } from '../utils/apiClient';

export function useMobileNotificationsAndAudit(ctx: Record<string, any>, fwdRef: React.MutableRefObject<Record<string, any>>) {
  const {
    portalTab,
    storeSlug,
  } = ctx;
  const ctxFwdRef = useRef({ ctx, fwdRef });
  useLayoutEffect(() => {
    ctxFwdRef.current = { ctx, fwdRef };
  });

const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [notifPage, setNotifPage] = useState<number>(1);
  const [notifHasMore, setNotifHasMore] = useState<boolean>(true);
  const [notifLoadingMore, setNotifLoadingMore] = useState<boolean>(false);
  const [notifInitialLoading, setNotifInitialLoading] = useState<boolean>(false);
  const [notifTotal, setNotifTotal] = useState<number>(0);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [notifSecurityCountState, setNotifSecurityCountState] = useState<number | null>(null);
  const [notifSupportCountState, setNotifSupportCountState] = useState<number | null>(null);
  const [notifBillingCountState, setNotifBillingCountState] = useState<number | null>(null);
  const [notifSystemCountState, setNotifSystemCountState] = useState<number | null>(null);
  const [notifSearchQuery, setNotifSearchQuery] = useState<string>('');
  const [notifDebouncedSearch, setNotifDebouncedSearch] = useState<string>('');
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<NotificationCategoryFilterKey>('all');
  const notifSentinelRef = useRef<HTMLDivElement | null>(null);
  const notifSearchInitialMount = useRef<boolean>(true);

  // Debounce search query (300ms) for server-side search (Mobile)
  useEffect(() => {
    const timer = setTimeout(() => {
      setNotifDebouncedSearch(notifSearchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [notifSearchQuery]);

  // Realtime Notifications Synchronizer & API Handlers (Mobile)
  const fetchNotificationsFromBackend = useCallback(async (
    pageToFetch: number = 1,
    append: boolean = false,
    categoryToUse: NotificationCategoryFilterKey = notifCategoryFilter,
    searchToUse: string = notifDebouncedSearch
  ) => {
    try {
      const token = getClientSessionMarker();
      if (!token) {
        setNotifInitialLoading(false);
        setNotifLoadingMore(false);
        return;
      }
      if (pageToFetch === 1 && !append) {
        setNotifInitialLoading(true);
      } else {
        setNotifLoadingMore(true);
      }
      const slug = storeSlug || ctxFwdRef.current.ctx.getStoreSlug() || '';
      const filterParam = (categoryToUse === 'unread' || categoryToUse === 'read') ? categoryToUse : 'all';
      const categoryParam = categoryToUse;
      const searchParam = encodeURIComponent(searchToUse.trim());

      const res = await fetch(`/api/notifications?page=${pageToFetch}&limit=15&filter=${filterParam}&category=${categoryParam}${searchParam ? `&q=${searchParam}` : ''}${slug ? `&slug=${encodeURIComponent(slug)}` : ''}`, {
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
          ctxFwdRef.current.ctx.setNotifications((prev: any) => {
            const existingIds = new Set(prev.map((n: any) => String(n.id)));
            const newItems = dataList.filter((n: any) => !existingIds.has(String(n.id)));
            return [...prev, ...newItems];
          });
        } else {
          ctxFwdRef.current.ctx.setNotifications(dataList);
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

  const handleNotifFilterChange = useCallback((newFilter: NotificationCategoryFilterKey) => {
    if (newFilter === 'all' || newFilter === 'unread' || newFilter === 'read') {
      setNotifFilter(newFilter);
      setNotifCategoryFilter(newFilter);
    } else {
      setNotifFilter('all');
      setNotifCategoryFilter(newFilter);
    }
    setNotifPage(1);
    fetchNotificationsFromBackend(1, false, newFilter, notifDebouncedSearch);
  }, [fetchNotificationsFromBackend, notifDebouncedSearch]);

  const latestNotifSyncRef = useRef({ notifCategoryFilter, fetchNotificationsFromBackend });
  useLayoutEffect(() => {
    latestNotifSyncRef.current = { notifCategoryFilter, fetchNotificationsFromBackend };
  });

  // Sync debounced search to backend (Mobile)
  useEffect(() => {
    if (notifSearchInitialMount.current) {
      notifSearchInitialMount.current = false;
      return;
    }
    setNotifPage(1);
    void latestNotifSyncRef.current.fetchNotificationsFromBackend(
      1,
      false,
      latestNotifSyncRef.current.notifCategoryFilter,
      notifDebouncedSearch
    );
  }, [notifDebouncedSearch]);

  // Reset stale notifications immediately when switching active catalog slug
  const prevNotifStoreSlugRef = useRef<string | null>(storeSlug || null);
  useEffect(() => {
    const normalizedNext = storeSlug || null;
    if (prevNotifStoreSlugRef.current === normalizedNext) return;
    prevNotifStoreSlugRef.current = normalizedNext;
    ctxFwdRef.current.ctx.setNotifications([]);
    ctxFwdRef.current.ctx.setSelectedNotification?.(null);
    setNotifUnreadCount(0);
    setNotifPage(1);
    setNotifHasMore(false);
    if (normalizedNext) {
      void latestNotifSyncRef.current.fetchNotificationsFromBackend(
        1,
        false,
        latestNotifSyncRef.current.notifCategoryFilter,
        notifDebouncedSearch
      );
    }
  }, [storeSlug, notifDebouncedSearch]);

  const handleMarkAsRead = useCallback(async (notifId: string | number) => {
    const { ctx: c, fwdRef: f } = ctxFwdRef.current;
    let prevListSnapshot: any[] = [];
    let wasUnread = false;
    c.setNotifications((prev: any) => {
      prevListSnapshot = prev;
      wasUnread = Boolean(prev.find((n: any) => n.id === notifId && !n.read));
      return prev.map((n: any) => n.id === notifId ? { ...n, read: true } : n);
    });
    if (wasUnread) {
      setNotifUnreadCount(prev => Math.max(0, prev - 1));
    }
    try {
      const slug = storeSlug || c.getStoreSlug() || '';
      const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      c.setNotifications(prevListSnapshot);
      if (wasUnread) setNotifUnreadCount(prev => prev + 1);
      f.current.showToast('Gagal menandai notifikasi dibaca', 'error');
      console.warn('Failed to mark read on server:', err);
    }
  }, [storeSlug]);

  const handleTrackNotifClick = useCallback(async (notifId: string | number) => {
    try {
      const slug = storeSlug || ctxFwdRef.current.ctx.getStoreSlug() || '';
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

  const handleDismissNotification = useCallback(async (notifId: string | number) => {
    const { ctx: c, fwdRef: f } = ctxFwdRef.current;
    const targetId = String(notifId);
    let prevSnapshot: any[] = [];
    let removedItem: any = null;
    c.setNotifications((prev: any) => {
      prevSnapshot = prev;
      removedItem = prev.find((n: any) => String(n.id) === targetId);
      if (removedItem) {
        if (!removedItem.read) setNotifUnreadCount(cnt => Math.max(0, cnt - 1));
        setNotifTotal(cnt => Math.max(0, cnt - 1));
      }
      return prev.filter((n: any) => String(n.id) !== targetId);
    });
    c.setSelectedNotification((prev: any) => (prev && String(prev.id) === targetId ? null : prev));
    try {
      const slug = storeSlug || c.getStoreSlug() || '';
      const res = await fetch(`/api/notifications/${encodeURIComponent(notifId)}/dismiss`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      f.current.showToast('Notifikasi diabaikan');
    } catch (err) {
      c.setNotifications(prevSnapshot);
      if (removedItem) {
        if (!removedItem.read) setNotifUnreadCount(cnt => cnt + 1);
        setNotifTotal(cnt => cnt + 1);
      }
      f.current.showToast('Gagal mengabaikan notifikasi', 'error');
      console.warn('Failed to dismiss notification on server:', err);
    }
  }, [storeSlug]);

  const handleMarkAllAsRead = useCallback(async () => {
    const { ctx: c, fwdRef: f } = ctxFwdRef.current;
    let prevSnapshot: any[] = [];
    const prevUnread = notifUnreadCount;
    c.setNotifications((prev: any) => {
      prevSnapshot = prev;
      return prev.map((n: any) => ({ ...n, read: true }));
    });
    setNotifUnreadCount(0);
    try {
      const slug = storeSlug || c.getStoreSlug() || '';
      const res = await fetch('/api/notifications/read-all', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      f.current.showToast('Semua notifikasi telah ditandai dibaca!');
    } catch (err) {
      c.setNotifications(prevSnapshot);
      setNotifUnreadCount(prevUnread);
      f.current.showToast('Gagal menandai semua notifikasi', 'error');
      console.warn('Failed to mark all read on server:', err);
    }
  }, [storeSlug, notifUnreadCount]);

  const handleClearReadNotifications = useCallback(async () => {
    const { ctx: c, fwdRef: f } = ctxFwdRef.current;
    let prevSnapshot: any[] = [];
    c.setNotifications((prev: any) => {
      prevSnapshot = prev;
      return prev.filter((n: any) => !n.read);
    });
    try {
      const slug = storeSlug || c.getStoreSlug() || '';
      const res = await fetch('/api/notifications/clear-read', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      f.current.showToast('Riwayat notifikasi terbaca telah dibersihkan!');
      fetchNotificationsFromBackend(1, false);
    } catch (err) {
      c.setNotifications(prevSnapshot);
      f.current.showToast('Gagal membersihkan riwayat notifikasi terbaca', 'error');
      console.warn('Failed to clear read notifications on server:', err);
    }
  }, [storeSlug, fetchNotificationsFromBackend]);

  const [pendingNotifDelete, setPendingNotifDelete] = useState<PendingNotificationDeleteAction | null>(null);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityTotal, setActivityTotal] = useState<number>(0);
  const [activityPage, setActivityPage] = useState<number>(1);
  const [activityHasMore, setActivityHasMore] = useState<boolean>(true);
  const [activityLoading, setActivityLoading] = useState<boolean>(false);
  const [activityCategory, setActivityCategory] = useState<string>('all');
  const [activitySearch, setActivitySearch] = useState<string>('');
  const [activitySearchInput, setActivitySearchInput] = useState<string>('');
  const [activitySelectedLog, setActivitySelectedLog] = useState<any | null>(null);
  const [isExportingActivity, setIsExportingActivity] = useState<boolean>(false);
  const activitySearchTimerRef = useRef<number | null>(null);
  const activityRequestSeqRef = useRef<number>(0);

  useModalBackHandler({
    isOpen: Boolean(activitySelectedLog),
    onClose: () => setActivitySelectedLog(null),
    modalId: 'mobile-merchant-audit-diff-sheet',
  });

  const fetchActivityLogs = useCallback(async (pageToFetch: number = 1, append: boolean = false, category: string = activityCategory, search: string = activitySearch) => {
    const reqSeq = ++activityRequestSeqRef.current;
    try {
      const { ctx: c, fwdRef: f } = ctxFwdRef.current;
      if (f.current.settings.dormancy_status === 'suspended' || f.current.settings.is_suspended) {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
        return;
      }
      const token = getClientSessionMarker();
      if (!token) {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
        return;
      }
      const slug = storeSlug || c.getStoreSlug() || '';
      if (isPlatformAdminPathname() || !slug || c.isReservedStoreSlug(slug)) {
        if (reqSeq === activityRequestSeqRef.current) {
          setActivityLoading(false);
        }
        return;
      }
      setActivityLoading(true);
      const endpoint = '/api/activity-logs';

      const queryParams = new URLSearchParams({
        page: String(pageToFetch),
        limit: '15',
        category: category,
        q: search,
      });

      const res = await fetch(`${endpoint}?${queryParams.toString()}`, {
        headers: {
          'Accept': 'application/json',
          ...(slug ? { 'X-Store-Slug': slug } : {})
        }
      });
      if (reqSeq !== activityRequestSeqRef.current) return;
      if (res.ok) {
        const json = await res.json();
        if (reqSeq !== activityRequestSeqRef.current) return;
        const dataList = Array.isArray(json.data) ? json.data : [];
        if (append) {
          setActivityLogs(prev => {
            const existingIds = new Set(prev.map(item => item.id));
            const newItems = dataList.filter((item: any) => !existingIds.has(item.id));
            return [...prev, ...newItems];
          });
        } else {
          setActivityLogs(dataList);
        }
        setActivityPage(pageToFetch);
        setActivityTotal(json.total || 0);
        setActivityHasMore(Boolean(json.has_more));
      }
    } catch (err) {
      if (reqSeq === activityRequestSeqRef.current) {
        console.warn('Failed to fetch activity logs:', err);
      }
    } finally {
      if (reqSeq === activityRequestSeqRef.current) {
        setActivityLoading(false);
      }
    }
  }, [storeSlug, activityCategory, activitySearch]);

  const mobileActiveTicketRef = useRef<string | number | null>(null);
  const mobileFetchTicketDetailsRef = useRef<((id: string | number) => void) | null>(null);
  const mobileFetchSupportTicketsRef = useRef<((silent?: boolean) => void) | null>(null);
  const mobileFetchTicketsPingRef = useRef<(() => void) | null>(null);
  const mobileIsFetchingTicketsRef = useRef<boolean>(false);
  const mobileLastTicketsFetchTimeRef = useRef<number>(0);
  const mobileIsFetchingTicketDetailsRef = useRef<boolean>(false);
  const mobileCheckAuthResponseRef = useRef<((res: Response, data?: any) => boolean) | null>(null);
  const mobileHandleStoreBannedEvictionRef = useRef<((bannedSlug?: string, customMessage?: string) => void) | null>(null);
  // checkTokenValidity dideklarasikan setelah effect resync, jadi aksesnya via ref
  const mobileCheckTokenValidityRef = useRef<((force?: boolean) => void) | null>(null);
  const mobileFetchMyQuotaRef = useRef<((force?: boolean, overrideSlug?: string) => void) | null>(null);
  const mobileApplyQuotaSnapshotRef = useRef<((quotaData: any) => void) | null>(null);
  const mobileVerifiedTokenRef = useRef<string | null>(null);
  const mobileLastTokenCheckTimeRef = useRef<number>(0);
  const mobileLastQuotaFetchTimeRef = useRef<number>(0);
  const mobileLastTicketsPingTimeRef = useRef<number>(0);
  const mobileLastLoadedSlugRef = useRef<string | null>(null);
  const mobileLastLoadedTimeRef = useRef<number>(0);
  const portalTabRef = useRef(portalTab);
  const storeSlugRef = useRef(storeSlug);
  useLayoutEffect(() => {
    portalTabRef.current = portalTab;
    storeSlugRef.current = storeSlug;
  });
  const mobileLastStoresFetchTimeRef = useRef<number>(0);
  const mobileTicketReplyDebounceRef = useRef<any>(null);
  const mobileRecentNotifEventsRef = useRef<Set<string>>(new Set());
  const mobileLastStoreStatusToastTimeRef = useRef<number>(0);
  const [sseAuthEpoch, setSseAuthEpoch] = useState<number>(0);
  const sseAuthInitRef = useRef<boolean>(false);

  // Hook for initial load and SSE real-time stream subscription (Mobile)
  useEffect(() => {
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
    if (!token) return;

    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void latestNotifSyncRef.current.fetchNotificationsFromBackend(1, false);
    });

    const slug = storeSlug || ctxFwdRef.current.ctx.getStoreSlug() || '';
    if (!token) return;

    let unsubscribeStream: () => void = () => {};
    unsubscribeStream = subscribeSharedNotificationStream({
      slug,
      onMessage: (_raw, payload) => {
        try {
            const { ctx: c, fwdRef: f } = ctxFwdRef.current;
            if (payload && payload.event === 'session_revoked') {
              unsubscribeStream();
              notifyUnauthorized('Sesi Anda telah dicabut dari perangkat lain.');
              return;
            }
            const currentSlug = (storeSlug || resolveActiveStoreSlug() || '').toLowerCase();

            if (payload && (payload.event === 'ticket_reply_from_staff' || payload.event === 'ticket_reply_from_user')) {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              // If the reply belongs to another store, do NOT alert or increment unread badge on this store's screen
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }

              const incomingTicketId = payload.ticket?.ticket_id || payload.ticket?.id;
              const isViewingThisTicket = mobileActiveTicketRef.current && (
                String(mobileActiveTicketRef.current) === String(incomingTicketId)
              );

              // Alert user only if not actively viewing this exact ticket thread
              if (!isViewingThisTicket) {
                if (typeof f.current.playSupportChime === 'function') {
                  f.current.playSupportChime();
                }
                f.current.showToast('1 pesan masuk', 'info');
              }

              // Event-Driven Instant Reactivity: Debounce refresh to eliminate request storms across multi-event streams
              if (mobileTicketReplyDebounceRef.current) {
                clearTimeout(mobileTicketReplyDebounceRef.current);
              }
              mobileTicketReplyDebounceRef.current = setTimeout(() => {
                if (mobileActiveTicketRef.current && mobileFetchTicketDetailsRef.current) {
                  mobileFetchTicketDetailsRef.current(mobileActiveTicketRef.current);
                }
                if (mobileFetchSupportTicketsRef.current) {
                  mobileFetchSupportTicketsRef.current(true);
                }
                if (mobileFetchTicketsPingRef.current) {
                  mobileFetchTicketsPingRef.current();
                }
              }, 350);
            } else if (payload && payload.event === 'ticket_status_updated') {
              const eventSlug = (payload.ticket?.store_slug || payload.ticket?.store?.slug || '').toLowerCase();
              if (eventSlug && currentSlug && eventSlug !== currentSlug) {
                return;
              }
              f.current.showToast('Status tiket bantuan telah diperbarui', 'info');
              if (mobileActiveTicketRef.current && mobileFetchTicketDetailsRef.current) {
                mobileFetchTicketDetailsRef.current(mobileActiveTicketRef.current);
              }
              if (mobileFetchSupportTicketsRef.current) {
                mobileFetchSupportTicketsRef.current(true);
              }
              if (mobileFetchTicketsPingRef.current) {
                mobileFetchTicketsPingRef.current();
              }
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
                  const bannedMsg = payload.store?.message || payload.message;
                  mobileLastStoreStatusToastTimeRef.current = Date.now();
                  if (mobileHandleStoreBannedEvictionRef.current) {
                    mobileHandleStoreBannedEvictionRef.current(eventSlug || currentSlug, bannedMsg);
                  } else {
                    f.current.handleStoreBannedEviction(eventSlug || currentSlug, bannedMsg);
                  }
                  return;
                }

                const isRestored = payload.store ? (payload.store.is_suspended === false || payload.store.dormancy_status === 'active') : true;
                if (isRestored) {
                  mobileLastStoreStatusToastTimeRef.current = Date.now();
                  f.current.showToast('Akun toko Anda telah dipulihkan oleh Tim Kepatuhan platform.', 'info');
                  try {
                    sessionStorage.removeItem('catavor_merchant_active_ticket_id');
                    sessionStorage.removeItem('catavor_merchant_active_ticket_data');
                    sessionStorage.removeItem('catavor_active_appeal_ticket');
                    sessionStorage.removeItem('catavor_active_desktop_notification_id');
                    sessionStorage.removeItem('catavor_active_desktop_notification_data');
                  } catch { }
                  if (typeof window !== 'undefined') {
                    const p = window.location.pathname.toLowerCase();
                    if (p.endsWith('/appeal') || p.endsWith('/banding')) {
                      const cleanSlug = currentSlug || eventSlug;
                      window.location.href = cleanSlug ? `/${cleanSlug}/admin` : '/admin';
                    } else {
                      window.location.reload();
                    }
                  }
                } else {
                  // REAL-TIME STORE SUSPENSION HANDLER (INSTANT ISOLATION)
                  const reason = payload.store?.suspension_reason || 'moderation_violation';
                  const suspendedMessage = payload.store?.message || 'Akun profil katalog Anda ditangguhkan sementara oleh Tim Kepatuhan platform.';
                  mobileLastStoreStatusToastTimeRef.current = Date.now();
                  f.current.showToast(suspendedMessage, 'error');

                  f.current.setSettings((prev: any) => ({
                    ...prev,
                    is_suspended: true,
                    dormancy_status: 'suspended',
                    suspension_reason: reason,
                    dormancy_suspended_at: payload.store?.dormancy_suspended_at || new Date().toISOString()
                  }));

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
                  } catch { }

                  f.current.setUserStores((prev: any) => prev.map((s: any) => {
                    if (s.slug?.toLowerCase() === (currentSlug || eventSlug)) {
                      return { ...s, is_suspended: true, dormancy_status: 'suspended', suspension_reason: reason };
                    }
                    return s;
                  }));
                }
              }
            } else if (payload && payload.event === 'notification_deleted' && payload.notification_id) {
              const delId = String(payload.notification_id);
              c.setNotifications((prev: any) => {
                const existed = prev.find((n: any) => String(n.id) === delId);
                if (existed) {
                  if (!existed.read) setNotifUnreadCount(cnt => Math.max(0, cnt - 1));
                  setNotifTotal(cnt => Math.max(0, cnt - 1));
                  const bucket = classifyMerchantNotificationBucket(existed);
                  if (bucket === 'security') setNotifSecurityCountState(cnt => cnt === null ? null : Math.max(0, cnt - 1));
                  else if (bucket === 'support') setNotifSupportCountState(cnt => cnt === null ? null : Math.max(0, cnt - 1));
                  else if (bucket === 'billing') setNotifBillingCountState(cnt => cnt === null ? null : Math.max(0, cnt - 1));
                  else if (bucket === 'system') setNotifSystemCountState(cnt => cnt === null ? null : Math.max(0, cnt - 1));
                }
                return prev.filter((n: any) => String(n.id) !== delId);
              });
              c.setSelectedNotification((prev: any) => (prev && String(prev.id) === delId ? null : prev));
            } else if (payload && payload.notification) {
              const newNotif = payload.notification;
              const activeSlugLower = String(storeSlug || c.getStoreSlug?.() || '').trim().toLowerCase();
              const eventNotifSlug = String(newNotif.store_slug || payload.store_slug || '').trim().toLowerCase();
              if (eventNotifSlug && activeSlugLower && eventNotifSlug !== activeSlugLower) {
                return;
              }
              const notifIdStr = String(newNotif.id || '');

              // Deduplicate rapid re-broadcasts or multi-connection delivery
              if (notifIdStr && mobileRecentNotifEventsRef.current.has(notifIdStr)) {
                return;
              }
              if (notifIdStr) {
                if (mobileRecentNotifEventsRef.current.size >= 100) {
                  const oldest = mobileRecentNotifEventsRef.current.values().next().value;
                  if (oldest) mobileRecentNotifEventsRef.current.delete(oldest);
                }
                mobileRecentNotifEventsRef.current.add(notifIdStr);
                setTimeout(() => {
                  mobileRecentNotifEventsRef.current.delete(notifIdStr);
                }, 15000);
              }

              const isTicketNotif = newNotif.type === 'ticket' || (newNotif.link_sub_tab || newNotif.linkSubTab) === 'help' || (newNotif.title && (newNotif.title.includes('CS Catavor') || newNotif.title.includes('Balasan Baru')));
              const isStoreStatusNotif = newNotif.category === 'KEAMANAN' && (
                newNotif.title?.includes('Ditangguhkan') || newNotif.title?.includes('Dibekukan') || newNotif.title?.includes('Permanen') || newNotif.title?.includes('Pemulihan')
              );
              const recentlyShowedStoreStatusToast = Date.now() - mobileLastStoreStatusToastTimeRef.current < 4000;

              if (!isTicketNotif && !(isStoreStatusNotif && recentlyShowedStoreStatusToast)) {
                f.current.showToast(`Notifikasi Baru: ${newNotif.title}`);
              }

              c.setNotifications((prev: any) => {
                const isAlreadyPresent = prev.some((n: any) => String(n.id) === notifIdStr || (
                  Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
                ));
                const filtered = prev.filter((n: any) => String(n.id) !== notifIdStr && !(
                  Boolean(newNotif.action_url) && n.action_url === newNotif.action_url && n.title === newNotif.title
                ));
                if (!isAlreadyPresent) {
                  setNotifUnreadCount(cnt => cnt + 1);
                  setNotifTotal(cnt => cnt + 1);
                  const bucket = classifyMerchantNotificationBucket(newNotif);
                  if (bucket === 'security') setNotifSecurityCountState(cnt => cnt === null ? null : cnt + 1);
                  else if (bucket === 'support') setNotifSupportCountState(cnt => cnt === null ? null : cnt + 1);
                  else if (bucket === 'billing') setNotifBillingCountState(cnt => cnt === null ? null : cnt + 1);
                  else if (bucket === 'system') setNotifSystemCountState(cnt => cnt === null ? null : cnt + 1);
                }
                return [newNotif, ...filtered];
              });
            } else if (payload && payload.event === 'quota_updated') {
              if (payload.quota) {
                mobileLastQuotaFetchTimeRef.current = Date.now();
                if (mobileApplyQuotaSnapshotRef.current) {
                  mobileApplyQuotaSnapshotRef.current(payload.quota);
                } else {
                  f.current.setStoreQuota(payload.quota);
                }
              }
            }
        } catch { }
      },
    });

    return () => {
      cancelled = true;
      unsubscribeStream();
    };
  }, [storeSlug, sseAuthEpoch]);

  // IntersectionObserver for Notifications Infinite Scroll (Mobile)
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
    activityLoading,
    activityLogs,
    activityPage,
    activitySearch,
    activitySearchInput,
    activitySearchTimerRef,
    activitySelectedLog,
    activityTotal,
    fetchActivityLogs,
    fetchNotificationsFromBackend,
    handleClearReadNotifications,
    handleDismissNotification,
    handleMarkAllAsRead,
    handleMarkAsRead,
    handleNotifFilterChange,
    handleTrackNotifClick,
    isExportingActivity,
    loadMoreNotifications,
    mobileActiveTicketRef,
    mobileApplyQuotaSnapshotRef,
    mobileCheckAuthResponseRef,
    mobileCheckTokenValidityRef,
    mobileFetchMyQuotaRef,
    mobileFetchSupportTicketsRef,
    mobileFetchTicketDetailsRef,
    mobileFetchTicketsPingRef,
    mobileHandleStoreBannedEvictionRef,
    mobileIsFetchingTicketDetailsRef,
    mobileIsFetchingTicketsRef,
    mobileLastLoadedSlugRef,
    mobileLastLoadedTimeRef,
    mobileLastQuotaFetchTimeRef,
    mobileLastStoresFetchTimeRef,
    mobileLastTicketsFetchTimeRef,
    mobileLastTicketsPingTimeRef,
    mobileLastTokenCheckTimeRef,
    mobileVerifiedTokenRef,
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
    pendingNotifDelete,
    portalTabRef,
    setActivityCategory,
    setActivityPage,
    setActivitySearch,
    setActivitySearchInput,
    setActivitySelectedLog,
    setIsExportingActivity,
    setNotifCategoryFilter,
    setNotifFilter,
    setNotifPage,
    setNotifSearchQuery,
    setPendingNotifDelete,
    setSseAuthEpoch,
    sseAuthInitRef,
    storeSlugRef,
  };
}
