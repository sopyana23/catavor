import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  LifeBuoy,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

export interface PlatformNotificationItem {
  id: string;
  title: string;
  message: string;
  category?: string;
  type?: string;
  link_sub_tab?: string;
  is_read?: boolean;
  created_at?: string;
}

export interface PlatformNotificationBellProps {
  device: 'desktop' | 'tablet' | 'mobile';
  isDark: boolean;
  refreshSignal?: number;
  onNavigateSubTab?: (subTab: string, item: PlatformNotificationItem) => void;
}

function formatRelativeTimeID(iso?: string): string {
  if (!iso) return 'Baru saja';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Baru saja';
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const PlatformNotificationBell: React.FC<PlatformNotificationBellProps> = ({
  device,
  isDark,
  refreshSignal = 0,
  onNavigateSubTab,
}) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PlatformNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  // Mobile sheet drag physics
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const closingViaPopRef = useRef(false);

  const isMobile = device === 'mobile';

  const fetchPlatformNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/notifications?scope=platform&limit=15', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const json = await res.json();
      const rows = Array.isArray(json?.data) ? json.data : [];
      setItems(rows);
      setUnreadCount(typeof json?.unread_count === 'number' ? json.unread_count : rows.filter((r: any) => !r.is_read).length);
    } catch {
      // Keep previous list on transient offline state
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchPlatformNotifications(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchPlatformNotifications]);

  useEffect(() => {
    if (refreshSignal <= 0) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchPlatformNotifications(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshSignal, fetchPlatformNotifications]);

  const closePanel = useCallback(() => {
    setOpen(false);
    setDragY(0);
    setIsDragging(false);
  }, []);

  // Desktop/Tablet outside-click + Escape handler
  useEffect(() => {
    if (!open || isMobile) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        closePanel();
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') closePanel();
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, isMobile, closePanel]);

  // Mobile hardware/browser back interception (LIFO)
  useEffect(() => {
    if (!isMobile) return;
    if (open) {
      try {
        window.history.pushState({ __catavorPlatformNotifSheet: true }, '');
        pushedHistoryRef.current = true;
      } catch {
        pushedHistoryRef.current = false;
      }
      const onPopState = () => {
        if (pushedHistoryRef.current) {
          pushedHistoryRef.current = false;
          closingViaPopRef.current = true;
          closePanel();
          setTimeout(() => {
            closingViaPopRef.current = false;
          }, 0);
        }
      };
      window.addEventListener('popstate', onPopState);
      return () => {
        window.removeEventListener('popstate', onPopState);
        if (pushedHistoryRef.current && !closingViaPopRef.current) {
          pushedHistoryRef.current = false;
          try {
            window.history.back();
          } catch {}
        }
      };
    }
  }, [open, isMobile, closePanel]);

  const handleItemClick = async (item: PlatformNotificationItem) => {
    if (!item.is_read) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      fetch(`/api/notifications/${encodeURIComponent(item.id)}/read?scope=platform`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      }).catch(() => {});
    }
    closePanel();
    if (item.link_sub_tab && onNavigateSubTab) {
      onNavigateSubTab(item.link_sub_tab, item);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch('/api/notifications/read-all?scope=platform', {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
        setUnreadCount(0);
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const borderCol = isDark ? 'rgba(148, 163, 184, 0.2)' : '#e2e8f0';
  const surfaceBg = isDark ? '#0f172a' : '#ffffff';
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.72)' : '#f8fafc';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';

  const renderCategoryIcon = (item: PlatformNotificationItem) => {
    const cat = (item.category || '').toUpperCase();
    if (cat === 'KEUANGAN' || item.link_sub_tab === 'finance') {
      return (
        <div style={{
          width: '32px',
          height: '32px',
          borderRadius: '0.55rem',
          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5',
          border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0'}`,
          color: isDark ? '#34d399' : '#047857',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}>
          <CreditCard size={15} />
        </div>
      );
    }
    if (item.type === 'ticket' || item.link_sub_tab === 'support') {
      return (
        <div style={{
          width: '32px',
          height: '32px',
          borderRadius: '0.55rem',
          backgroundColor: isDark ? 'rgba(56, 189, 248, 0.16)' : '#eff6ff',
          border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : '#bfdbfe'}`,
          color: isDark ? '#38bdf8' : '#2563eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}>
          <LifeBuoy size={15} />
        </div>
      );
    }
    return (
      <div style={{
        width: '32px',
        height: '32px',
        borderRadius: '0.55rem',
        backgroundColor: isDark ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9',
        border: `1px solid ${borderCol}`,
        color: textSecondary,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}>
        <ShieldCheck size={15} />
      </div>
    );
  };

  const renderListBody = () => (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '0.45rem',
      padding: '0.75rem',
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch',
      overscrollBehavior: 'contain',
      maxHeight: isMobile ? '58vh' : '380px',
    }}>
      {loading && items.length === 0 ? (
        <div style={{ padding: '2rem 1rem', textAlign: 'center', fontSize: '0.78rem', color: textSecondary }}>
          Memuat notifikasi sistem platform...
        </div>
      ) : items.length === 0 ? (
        <div style={{
          padding: '2rem 1rem',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.45rem',
          color: textSecondary,
        }}>
          <CheckCircle2 size={24} style={{ opacity: 0.55 }} />
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: textPrimary }}>
            Belum Ada Notifikasi Platform
          </div>
          <div style={{ fontSize: '0.73rem', lineHeight: 1.5, maxWidth: '280px' }}>
            Pemberitahuan transaksi lunas dari Aulaa, pembayaran iklan, dan eskalasi platform akan muncul otomatis di sini.
          </div>
        </div>
      ) : (
        items.map((item) => {
          const unread = !item.is_read;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleItemClick(item)}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem',
                padding: '0.7rem 0.75rem',
                borderRadius: '0.7rem',
                border: `1px solid ${unread ? (isDark ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0') : borderCol}`,
                backgroundColor: unread ? (isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4') : cardBg,
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
              }}
            >
              {renderCategoryIcon(item)}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                  <span style={{
                    fontSize: '0.78rem',
                    fontWeight: unread ? 800 : 700,
                    color: textPrimary,
                    lineHeight: 1.3,
                  }}>
                    {item.title}
                  </span>
                  {unread && (
                    <span style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '9999px',
                      backgroundColor: '#10b981',
                      flexShrink: 0,
                    }} />
                  )}
                </div>
                <p style={{
                  margin: 0,
                  fontSize: '0.73rem',
                  color: textSecondary,
                  lineHeight: 1.48,
                  wordBreak: 'break-word',
                }}>
                  {item.message}
                </p>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  marginTop: '0.15rem',
                  fontSize: '0.67rem',
                  color: textSecondary,
                }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Clock size={11} />
                    {formatRelativeTimeID(item.created_at)}
                  </span>
                  {item.link_sub_tab && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      fontWeight: 700,
                      color: isDark ? '#38bdf8' : '#0369a1',
                    }}>
                      <span>Buka</span>
                      <ExternalLink size={10} />
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );

  const buttonSize = device === 'desktop' ? '36px' : '44px';

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        data-testid="platform-notification-bell"
        aria-label={`Notifikasi Platform${unreadCount > 0 ? ` (${unreadCount} belum dibaca)` : ''}`}
        title="Notifikasi Platform"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchPlatformNotifications(true);
        }}
        style={{
          position: 'relative',
          width: buttonSize,
          height: buttonSize,
          minWidth: buttonSize,
          minHeight: buttonSize,
          borderRadius: device === 'mobile' ? '0.75rem' : '0.65rem',
          border: `1px solid ${open ? (isDark ? 'rgba(56, 189, 248, 0.5)' : '#0369a1') : borderCol}`,
          backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : (device === 'mobile' ? '#f1f5f9' : '#ffffff'),
          color: unreadCount > 0 ? (isDark ? '#38bdf8' : '#0369a1') : textPrimary,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
        }}
      >
        <Bell size={device === 'desktop' ? 16 : 18} />
        {unreadCount > 0 && (
          <span
            data-testid="platform-notification-badge"
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              minWidth: '18px',
              height: '18px',
              padding: '0 4px',
              borderRadius: '9999px',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              fontSize: '0.64rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `2px solid ${surfaceBg}`,
              lineHeight: 1,
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Desktop & Tablet Dropdown Popover */}
      {open && !isMobile && (
        <div
          data-testid="platform-notification-panel"
          role="dialog"
          aria-label="Pusat Notifikasi Platform"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: device === 'tablet' ? '370px' : '400px',
            maxWidth: 'calc(100vw - 24px)',
            borderRadius: '0.9rem',
            backgroundColor: surfaceBg,
            border: `1px solid ${borderCol}`,
            boxShadow: isDark
              ? '0 20px 50px rgba(0, 0, 0, 0.6)'
              : '0 18px 45px rgba(15, 23, 42, 0.14)',
            zIndex: 1200,
            overflow: 'hidden',
          }}
        >
          <div style={{
            padding: '0.8rem 0.9rem',
            borderBottom: `1px solid ${borderCol}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Bell size={15} style={{ color: isDark ? '#38bdf8' : '#0369a1' }} />
              <span style={{ fontSize: '0.84rem', fontWeight: 800, color: textPrimary }}>
                Notifikasi Platform
              </span>
              {unreadCount > 0 && (
                <span style={{
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  padding: '0.1rem 0.45rem',
                  borderRadius: '9999px',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.18)' : '#dcfce7',
                  color: isDark ? '#34d399' : '#047857',
                }}>
                  {unreadCount} baru
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <button
                type="button"
                onClick={() => fetchPlatformNotifications(false)}
                title="Muat ulang notifikasi"
                style={{
                  minWidth: device === 'tablet' ? '44px' : '30px',
                  height: device === 'tablet' ? '44px' : '30px',
                  borderRadius: '0.45rem',
                  border: `1px solid ${borderCol}`,
                  backgroundColor: 'transparent',
                  color: textSecondary,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={markingAll}
                  style={{
                    height: device === 'tablet' ? '44px' : '30px',
                    padding: '0 0.55rem',
                    borderRadius: '0.45rem',
                    border: `1px solid ${borderCol}`,
                    backgroundColor: 'transparent',
                    color: isDark ? '#38bdf8' : '#0369a1',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    cursor: markingAll ? 'wait' : 'pointer',
                  }}
                >
                  <CheckCheck size={13} />
                  <span>Tandai Dibaca</span>
                </button>
              )}
            </div>
          </div>

          {renderListBody()}
        </div>
      )}

      {/* Mobile Native Slide-Up Bottom Sheet (Zero 'X' button in header, drag-down & backdrop close) */}
      {open && isMobile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pusat Notifikasi Platform"
          onClick={closePanel}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99980,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <div
            data-testid="platform-notification-panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90dvh',
              backgroundColor: surfaceBg,
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              borderTop: `1px solid ${borderCol}`,
              boxShadow: '0 -12px 36px rgba(0, 0, 0, 0.35)',
              transform: `translateY(${dragY}px)`,
              transition: isDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
              paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Solid bottom apron for upward rubber-band overdrag */}
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: '-40px', height: '40px', backgroundColor: surfaceBg, pointerEvents: 'none' }} />
            {/* Drag Handle & Clean Header (Strictly NO 'X' button per Mobile Native Standard) */}
            <div
              onTouchStart={(e) => {
                dragStartYRef.current = e.touches[0].clientY;
                setIsDragging(true);
              }}
              onTouchMove={(e) => {
                if (dragStartYRef.current === null) return;
                const delta = e.touches[0].clientY - dragStartYRef.current;
                setDragY(delta < 0 ? -24 * (1 - Math.exp(delta / 120)) : delta);
              }}
              onTouchEnd={() => {
                setIsDragging(false);
                if (dragY >= 70) {
                  closePanel();
                } else {
                  setDragY(0);
                }
                dragStartYRef.current = null;
              }}
              style={{
                touchAction: 'none',
                padding: '0.6rem 1rem 0.75rem',
                borderBottom: `1px solid ${borderCol}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
              }}
            >
              <div style={{
                width: '38px',
                height: '4px',
                borderRadius: '9999px',
                backgroundColor: isDark ? 'rgba(148, 163, 184, 0.38)' : '#cbd5e1',
                margin: '0 auto',
              }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Bell size={17} style={{ color: isDark ? '#38bdf8' : '#0369a1' }} />
                  <div>
                    <div style={{ fontSize: '0.9rem', fontWeight: 800, color: textPrimary }}>
                      Notifikasi Platform
                    </div>
                    <div style={{ fontSize: '0.7rem', color: textSecondary }}>
                      Transaksi gateway, pembayaran, & aktivitas sistem
                    </div>
                  </div>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    disabled={markingAll}
                    style={{
                      minHeight: '44px',
                      padding: '0 0.75rem',
                      borderRadius: '0.55rem',
                      border: `1px solid ${borderCol}`,
                      backgroundColor: cardBg,
                      color: isDark ? '#38bdf8' : '#0369a1',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                    }}
                  >
                    <CheckCheck size={14} />
                    <span>Baca Semua</span>
                  </button>
                )}
              </div>
            </div>

            {renderListBody()}

            <div style={{
              padding: '0.75rem 1rem',
              borderTop: `1px solid ${borderCol}`,
            }}>
              <button
                type="button"
                onClick={closePanel}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  borderRadius: '0.7rem',
                  border: `1px solid ${borderCol}`,
                  backgroundColor: cardBg,
                  color: textPrimary,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
