/**
 * Shared Cross-Tab & In-Tab SSE Notification Multiplexer.
 *
 * Collapses concurrent EventSource connections for the same scope (store slug,
 * platform staff console, or account-level route) into ONE single upstream
 * `/api/notifications/stream` connection per browser profile using:
 *   1. In-tab subscriber registry (deduplicates sibling components in the same tab)
 *   2. Web Locks API (`navigator.locks`) exclusive leader election with instant failover
 *   3. Same-origin `BroadcastChannel` frame fan-out & status propagation
 *   4. Graceful per-tab fallback when `navigator.locks` or `BroadcastChannel` is unavailable
 */

import { hasClientSessionMarker } from '../auth/cookieSession';
import { isCurrentTabBuildStale } from '../auth/buildVersionSync';

export type SharedSSEStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

export interface SharedSSEOptions {
  /** Store slug for merchant/storefront scoped streams (e.g. 'dfauna'). */
  slug?: string | null;
  /** Set true for platform staff console streams (superadmin / support). */
  isPlatform?: boolean;
  onOpen?: () => void;
  onStatusChange?: (status: SharedSSEStatus) => void;
  onMessage: (rawData: string, parsedPayload: any) => void;
  onUnauthorized?: (message?: string) => void;
}

type SharedSSEBusMessage =
  | { type: 'SSE_HELLO'; senderTabId: string }
  | { type: 'SSE_STATUS'; leaderTabId: string; status: SharedSSEStatus }
  | { type: 'SSE_FRAME'; leaderTabId: string; frameId: string; rawData: string };

interface InTabScopeGroup {
  scopeKey: string;
  slug: string;
  subscribers: Set<SharedSSEOptions>;
  status: SharedSSEStatus;
  isLeader: boolean;
  disposed: boolean;
  revoked: boolean;
  retryCount: number;
  lastPeerHelloAt: number;
  eventSource: EventSource | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  requeueTimer: ReturnType<typeof setTimeout> | null;
  channel: BroadcastChannel | null;
  abortController: AbortController;
  releaseLeadership: (() => void) | null;
  seenFrameIds: Set<string>;
  onVisibilityChange: (() => void) | null;
  onPageHide: (() => void) | null;
}

const LOCK_PREFIX = 'catavor_sse_leader_v1:';
const BUS_PREFIX = 'catavor_sse_bus_v1:';
const MAX_SEEN_FRAMES = 128;

const STREAM_TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `sse_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;

const inTabGroups = new Map<string, InTabScopeGroup>();

function resolveScope(options: SharedSSEOptions): { scopeKey: string; slug: string } {
  if (options.isPlatform) {
    return { scopeKey: 'platform', slug: '' };
  }
  const cleanSlug = (options.slug || '').trim().toLowerCase();
  if (cleanSlug) {
    return { scopeKey: `store:${cleanSlug}`, slug: cleanSlug };
  }
  return { scopeKey: 'account', slug: '' };
}

function generateFrameId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${STREAM_TAB_ID}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function recordSeenFrame(group: InTabScopeGroup, frameId: string): boolean {
  if (group.seenFrameIds.has(frameId)) return false;
  group.seenFrameIds.add(frameId);
  if (group.seenFrameIds.size > MAX_SEEN_FRAMES) {
    const oldest = group.seenFrameIds.values().next().value;
    if (oldest !== undefined) group.seenFrameIds.delete(oldest);
  }
  return true;
}

function hasAnyClientAuthHint(): boolean {
  if (hasClientSessionMarker()) return true;
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem('catavor_user') !== null;
  } catch {
    return false;
  }
}

function setGroupStatus(group: InTabScopeGroup, nextStatus: SharedSSEStatus, broadcast: boolean): void {
  const prev = group.status;
  group.status = nextStatus;

  group.subscribers.forEach((sub) => {
    try {
      sub.onStatusChange?.(nextStatus);
      if (nextStatus === 'connected' && prev !== 'connected') {
        sub.onOpen?.();
      }
    } catch (err) {
      console.error('[SharedSSE] Status callback error:', err);
    }
  });

  if (broadcast && group.channel && !group.disposed) {
    try {
      const msg: SharedSSEBusMessage = {
        type: 'SSE_STATUS',
        leaderTabId: STREAM_TAB_ID,
        status: nextStatus,
      };
      group.channel.postMessage(msg);
    } catch {
      // Ignore closed channel
    }
  }
}

function deliverFrameLocally(group: InTabScopeGroup, rawData: string, parsedPayload: any): void {
  group.subscribers.forEach((sub) => {
    try {
      sub.onMessage(rawData, parsedPayload);
    } catch (err) {
      console.error('[SharedSSE] Message callback error:', err);
    }
  });
}

function closeLeaderEventSource(group: InTabScopeGroup): void {
  if (group.eventSource) {
    try {
      group.eventSource.close();
    } catch {
      // Ignore close errors
    }
    group.eventSource = null;
  }
}

function clearLeaderTimers(group: InTabScopeGroup): void {
  if (group.reconnectTimer !== null) {
    clearTimeout(group.reconnectTimer);
    group.reconnectTimer = null;
  }
  if (group.requeueTimer !== null) {
    clearTimeout(group.requeueTimer);
    group.requeueTimer = null;
  }
}

function scheduleLeaderReconnect(group: InTabScopeGroup, customDelayMs?: number): void {
  if (group.disposed || group.revoked || !group.isLeader) return;
  if (group.reconnectTimer !== null) return;

  const delay =
    customDelayMs !== undefined
      ? customDelayMs
      : Math.min(30_000, Math.round(1000 * Math.pow(2, group.retryCount)));
  if (customDelayMs === undefined) {
    group.retryCount = Math.min(group.retryCount + 1, 6);
  }

  setGroupStatus(group, 'reconnecting', true);
  group.reconnectTimer = setTimeout(() => {
    group.reconnectTimer = null;
    if (!group.disposed && !group.revoked && group.isLeader) {
      void connectLeaderSSE(group);
    }
  }, delay);
}

async function connectLeaderSSE(group: InTabScopeGroup): Promise<void> {
  if (group.disposed || group.revoked || !group.isLeader || group.eventSource) {
    return;
  }
  if (!hasAnyClientAuthHint()) {
    scheduleLeaderReconnect(group, 4000);
    return;
  }

  setGroupStatus(group, group.retryCount > 0 ? 'reconnecting' : 'connecting', true);

  try {
    let ticket = '';
    try {
      const tRes = await fetch('/api/notifications/ticket', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        ...(group.slug ? { body: JSON.stringify({ slug: group.slug }) } : {}),
      });

      if (group.disposed || group.revoked || !group.isLeader) return;

      if (tRes.status === 401) {
        try {
          const verifyRes = await fetch('/api/auth/verify', {
            method: 'GET',
            credentials: 'include',
            headers: { Accept: 'application/json' },
          });
          if (group.disposed || group.revoked || !group.isLeader) return;
          if (verifyRes.ok) {
            scheduleLeaderReconnect(group, 300);
            return;
          }
          if (verifyRes.status === 401 || verifyRes.status === 403) {
            group.revoked = true;
            group.subscribers.forEach((sub) => {
              try {
                sub.onUnauthorized?.('Sesi Anda telah dicabut atau berakhir.');
              } catch (err) {
                console.error('[SharedSSE] Unauthorized callback error:', err);
              }
            });
            releaseGroupLeadership(group);
            return;
          }
        } catch {
          scheduleLeaderReconnect(group);
          return;
        }
        scheduleLeaderReconnect(group);
        return;
      }

      if (tRes.ok) {
        const tJson = await tRes.json().catch(() => ({}));
        ticket = String(tJson?.ticket || tJson?.data?.ticket || '');
      }
    } catch {
      // Network hiccup: fall through to exponential backoff retry
    }

    if (group.disposed || group.revoked || !group.isLeader) return;
    if (!ticket) {
      scheduleLeaderReconnect(group);
      return;
    }

    const qs = new URLSearchParams({ ticket });
    if (group.slug) {
      qs.set('slug', group.slug);
    }
    const streamUrl = `/api/notifications/stream?${qs.toString()}`;
    const es = new EventSource(streamUrl);
    group.eventSource = es;

    es.onopen = () => {
      if (group.disposed || group.eventSource !== es) return;
      group.retryCount = 0;
      setGroupStatus(group, 'connected', true);
    };

    es.onmessage = (e: MessageEvent<string>) => {
      if (group.disposed || group.eventSource !== es) return;
      const rawData = typeof e.data === 'string' ? e.data : '';
      if (!rawData || !rawData.trim() || rawData.startsWith(':')) return;

      let parsed: any = null;
      try {
        parsed = JSON.parse(rawData);
      } catch {
        return;
      }

      const frameId = generateFrameId();
      recordSeenFrame(group, frameId);

      // Fan out to sibling follower tabs first so even session_revoked reaches all tabs reliably.
      if (group.channel) {
        try {
          const msg: SharedSSEBusMessage = {
            type: 'SSE_FRAME',
            leaderTabId: STREAM_TAB_ID,
            frameId,
            rawData,
          };
          group.channel.postMessage(msg);
        } catch {
          // Ignore closed channel
        }
      }

      deliverFrameLocally(group, rawData, parsed);

      if (parsed && parsed.event === 'session_revoked') {
        group.revoked = true;
        clearLeaderTimers(group);
        closeLeaderEventSource(group);
        releaseGroupLeadership(group);
      }
    };

    es.onerror = () => {
      // Unconditionally close so browser EventSource never auto-replays a consumed single-use ?ticket=.
      if (group.eventSource === es) {
        closeLeaderEventSource(group);
      } else {
        try {
          es.close();
        } catch {
          // Ignore
        }
      }
      if (group.disposed || group.revoked || !group.isLeader) return;

      // If this leader tab is running a stale build and another peer tab is active, yield leadership.
      if (isCurrentTabBuildStale() && Date.now() - group.lastPeerHelloAt < 60_000) {
        releaseGroupLeadership(group);
        group.requeueTimer = setTimeout(() => {
          group.requeueTimer = null;
          if (!group.disposed && !group.revoked && group.subscribers.size > 0) {
            acquireLeadershipLoop(group);
          }
        }, 500);
        return;
      }

      scheduleLeaderReconnect(group);
    };
  } catch (err) {
    console.warn('[SharedSSE] Connection error:', err);
    scheduleLeaderReconnect(group);
  }
}

function releaseGroupLeadership(group: InTabScopeGroup): void {
  group.isLeader = false;
  closeLeaderEventSource(group);
  const release = group.releaseLeadership;
  group.releaseLeadership = null;
  if (release) {
    release();
  }
}

function acquireLeadershipLoop(group: InTabScopeGroup): void {
  if (group.disposed || group.revoked || group.subscribers.size === 0) return;

  const canUseWebLocks =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.locks) &&
    typeof navigator.locks.request === 'function' &&
    typeof BroadcastChannel !== 'undefined';

  if (!canUseWebLocks) {
    group.isLeader = true;
    void connectLeaderSSE(group);
    return;
  }

  group.abortController = new AbortController();
  const lockName = `${LOCK_PREFIX}${group.scopeKey}`;

  navigator.locks
    .request(lockName, { signal: group.abortController.signal }, async () => {
      if (group.disposed || group.revoked || group.subscribers.size === 0) {
        return;
      }
      group.isLeader = true;
      const leadershipPromise = new Promise<void>((resolve) => {
        group.releaseLeadership = resolve;
      });
      void connectLeaderSSE(group);
      await leadershipPromise;
    })
    .catch(() => {
      // Expected AbortError when a queued follower unmounts before acquiring leadership
    });
}

function createInTabGroup(scopeKey: string, slug: string, initialSubscriber: SharedSSEOptions): InTabScopeGroup {
  const group: InTabScopeGroup = {
    scopeKey,
    slug,
    subscribers: new Set<SharedSSEOptions>([initialSubscriber]),
    status: 'connecting',
    isLeader: false,
    disposed: false,
    revoked: false,
    retryCount: 0,
    lastPeerHelloAt: 0,
    eventSource: null,
    reconnectTimer: null,
    requeueTimer: null,
    channel: null,
    abortController: new AbortController(),
    releaseLeadership: null,
    seenFrameIds: new Set<string>(),
    onVisibilityChange: null,
    onPageHide: null,
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(`${BUS_PREFIX}${scopeKey}`);
      ch.onmessage = (e: MessageEvent<SharedSSEBusMessage>) => {
        const msg = e.data;
        if (!msg || group.disposed) return;

        if (msg.type === 'SSE_HELLO') {
          if (msg.senderTabId === STREAM_TAB_ID) return;
          group.lastPeerHelloAt = Date.now();
          if (group.isLeader && group.channel) {
            try {
              const reply: SharedSSEBusMessage = {
                type: 'SSE_STATUS',
                leaderTabId: STREAM_TAB_ID,
                status: group.status,
              };
              group.channel.postMessage(reply);
            } catch {
              // Ignore closed channel
            }
          }
          return;
        }

        if (msg.type === 'SSE_STATUS') {
          if (msg.leaderTabId === STREAM_TAB_ID || group.isLeader) return;
          setGroupStatus(group, msg.status, false);
          return;
        }

        if (msg.type === 'SSE_FRAME') {
          if (msg.leaderTabId === STREAM_TAB_ID) return;
          if (!recordSeenFrame(group, msg.frameId)) return;
          let parsed: any = null;
          try {
            parsed = JSON.parse(msg.rawData);
          } catch {
            return;
          }
          deliverFrameLocally(group, msg.rawData, parsed);
          if (parsed && parsed.event === 'session_revoked') {
            group.revoked = true;
            group.abortController.abort();
          }
        }
      };
      group.channel = ch;
      ch.postMessage({ type: 'SSE_HELLO', senderTabId: STREAM_TAB_ID } as SharedSSEBusMessage);
    } catch {
      group.channel = null;
    }
  }

  if (typeof document !== 'undefined') {
    const handleVis = () => {
      if (
        document.visibilityState === 'visible' &&
        group.isLeader &&
        !group.eventSource &&
        !group.disposed &&
        !group.revoked
      ) {
        if (group.reconnectTimer !== null) {
          clearTimeout(group.reconnectTimer);
          group.reconnectTimer = null;
        }
        group.retryCount = 0;
        void connectLeaderSSE(group);
      }
    };
    group.onVisibilityChange = handleVis;
    document.addEventListener('visibilitychange', handleVis);
  }

  if (typeof window !== 'undefined') {
    const handlePageHide = () => {
      if (group.isLeader) {
        closeLeaderEventSource(group);
      }
    };
    group.onPageHide = handlePageHide;
    window.addEventListener('pagehide', handlePageHide);
  }

  acquireLeadershipLoop(group);
  return group;
}

function disposeInTabGroup(group: InTabScopeGroup): void {
  group.disposed = true;
  clearLeaderTimers(group);

  if (group.onVisibilityChange && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', group.onVisibilityChange);
    group.onVisibilityChange = null;
  }
  if (group.onPageHide && typeof window !== 'undefined') {
    window.removeEventListener('pagehide', group.onPageHide);
    group.onPageHide = null;
  }

  try {
    group.abortController.abort();
  } catch {
    // Ignore abort errors
  }

  releaseGroupLeadership(group);

  if (group.channel) {
    try {
      group.channel.close();
    } catch {
      // Ignore close errors
    }
    group.channel = null;
  }

  inTabGroups.delete(group.scopeKey);
}

/**
 * Subscribes a component to the shared SSE notification stream for the requested scope.
 * Returns an idempotent unsubscribe cleanup function.
 */
export function subscribeSharedNotificationStream(options: SharedSSEOptions): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const { scopeKey, slug } = resolveScope(options);
  let group = inTabGroups.get(scopeKey);
  const isNewGroup = !group || group.disposed;
  if (isNewGroup) {
    group = createInTabGroup(scopeKey, slug, options);
    inTabGroups.set(scopeKey, group);
  } else {
    group!.subscribers.add(options);
  }

  // Immediately synchronize status for subscribers.
  try {
    options.onStatusChange?.(group!.status);
    if (group!.status === 'connected') {
      options.onOpen?.();
    }
  } catch (err) {
    console.error('[SharedSSE] Initial status callback error:', err);
  }

  let unsubscribed = false;
  return () => {
    if (unsubscribed) return;
    unsubscribed = true;
    const currentGroup = inTabGroups.get(scopeKey);
    if (!currentGroup) return;
    currentGroup.subscribers.delete(options);
    if (currentGroup.subscribers.size === 0) {
      disposeInTabGroup(currentGroup);
    }
  };
}
