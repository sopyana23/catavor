import React, { useMemo, useRef } from 'react';
import { classifyMerchantNotificationBucket } from '../../../shared/broadcast/notificationHelpers';
import { normalizeNotification } from '../utils/notificationHelpers';
import { DesktopNotificationReadingPane } from './DesktopNotificationReadingPane';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Inbox,
  LifeBuoy,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Store,
  Trash2,
  Wrench,
  X
} from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopMerchantNotificationsViewProps {
  extractTicketFromNotif: any;
  fetchNotificationsFromBackend: (...args: any[]) => any;
  fetchTicketDetails: (...args: any[]) => any;
  filteredNotifications: any[];
  getStoreSlug: () => string | null;
  handleClearSelectedNotification: any;
  handleMarkAllAsRead: any;
  handleMarkAsRead: any;
  handleNavigateToTicketFromNotif: any;
  handleNotifFilterChange: any;
  handleOpenAppealTicket: any;
  handleOpenFixItem: any;
  handleSafeExternalRedirect: any;
  handleTrackNotifClick: any;
  loadMoreNotifications: any;
  notifCategoryFilter: any;
  notifFilter: any;
  notifHasMore: any;
  notifInitialLoading: any;
  notifLoadingMore: any;
  notifPage: any;
  notifSearchQuery: any;
  notifSecurityCount: any;
  notifSupportCount: any;
  notifBillingCount: any;
  notifSentinelRef: any;
  notifSystemCount: any;
  notifications: any[];
  parseModerationCase: any;
  readCount: any;
  selectedNotificationDetail: any;
  setAdminTab: FlexibleSetter;
  setNewTicketForm: FlexibleSetter;
  setNotifSearchQuery: FlexibleSetter;
  setPendingNotifDelete: FlexibleSetter;
  setSelectedNotificationDetail: FlexibleSetter;
  setSelectedTicket: FlexibleSetter;
  setSettingsSubTab: (sub: 'general' | 'contact' | 'about' | 'theme' | 'domain') => void;
  setShowCreateTicketModal: FlexibleSetter;
  settings: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeSlug: any;
  tickets: any[];
  totalNotificationsCount: any;
  unreadCount: any;
}

function formatCompactTime(raw: string | number | undefined): string {
  if (!raw) return 'Baru saja';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam`;
  const diffDays = Math.floor(diffHour / 24);
  if (diffDays === 1) return 'Kemarin';
  if (diffDays < 7) return `${diffDays} hr`;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export const DesktopMerchantNotificationsView: React.FC<DesktopMerchantNotificationsViewProps> = ({
  fetchNotificationsFromBackend,
  fetchTicketDetails,
  filteredNotifications,
  getStoreSlug,
  handleClearSelectedNotification,
  handleMarkAllAsRead,
  handleMarkAsRead,
  handleNavigateToTicketFromNotif,
  handleNotifFilterChange,
  handleOpenAppealTicket,
  handleOpenFixItem,
  handleSafeExternalRedirect,
  handleTrackNotifClick,
  loadMoreNotifications,
  notifCategoryFilter,
  notifFilter,
  notifHasMore,
  notifInitialLoading,
  notifLoadingMore,
  notifPage,
  notifSearchQuery,
  notifSecurityCount,
  notifSupportCount,
  notifBillingCount,
  notifSentinelRef,
  notifSystemCount,
  notifications,
  parseModerationCase,
  readCount,
  selectedNotificationDetail,
  setAdminTab,
  setNewTicketForm,
  setNotifSearchQuery,
  setPendingNotifDelete,
  setSelectedNotificationDetail,
  setSelectedTicket,
  setSettingsSubTab,
  setShowCreateTicketModal,
  settings,
  showToast,
  storeSlug,
  tickets,
  totalNotificationsCount,
  unreadCount
}) => {
  const rowButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const normalizedRows = useMemo(
    () => (filteredNotifications || []).map((item) => normalizeNotification(item)),
    [filteredNotifications]
  );

  // Resolve the active notification displayed in the Right Reading Inspector Pane.
  // Syncs live read/unread state from `notifications`, and falls back to the first visible
  // row so wide Desktop screens never show an awkward blank pane.
  const activeNotification = useMemo(() => {
    const hasNarrowFilter = Boolean(notifSearchQuery.trim()) || notifCategoryFilter !== 'all';

    if (selectedNotificationDetail) {
      const selectedId = String(selectedNotificationDetail.id);
      const liveInAll = (notifications || []).find((n) => String(n.id) === selectedId);
      const liveInFiltered = (filteredNotifications || []).find((n) => String(n.id) === selectedId);

      if (liveInFiltered) return liveInFiltered;
      if (!hasNarrowFilter) return liveInAll || selectedNotificationDetail;
    }

    return filteredNotifications.length > 0 ? filteredNotifications[0] : null;
  }, [selectedNotificationDetail, notifications, filteredNotifications, notifSearchQuery, notifCategoryFilter]);

  const activeId = activeNotification ? String(activeNotification.id) : null;

  const handleSelectRow = (item: any, isAlreadyRead: boolean) => {
    if (!isAlreadyRead) {
      handleMarkAsRead(item.id);
    }
    const nextSelected = !isAlreadyRead ? { ...item, read: true, is_read: true } : item;
    setSelectedNotificationDetail(nextSelected);
    try {
      sessionStorage.setItem('catavor_active_desktop_notification_id', String(item.id));
      sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(nextSelected));
    } catch {}
    const slug = storeSlug || getStoreSlug();
    if (slug) {
      window.history.replaceState({}, '', `/${slug}/admin/notifications?id=${encodeURIComponent(String(item.id))}`);
    }
  };

  const handleRowKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (normalizedRows.length === 0) return;
    let targetIdx: number | null = null;
    if (e.key === 'ArrowDown') {
      targetIdx = Math.min(idx + 1, normalizedRows.length - 1);
    } else if (e.key === 'ArrowUp') {
      targetIdx = Math.max(idx - 1, 0);
    } else if (e.key === 'Home') {
      targetIdx = 0;
    } else if (e.key === 'End') {
      targetIdx = normalizedRows.length - 1;
    }

    if (targetIdx !== null && targetIdx !== idx) {
      e.preventDefault();
      const targetNorm = normalizedRows[targetIdx];
      handleSelectRow(targetNorm.item, targetNorm.read);
      rowButtonRefs.current[String(targetNorm.id)]?.focus();
    }
  };

  const renderCategoryIcon = (norm: ReturnType<typeof normalizeNotification>) => {
    if (norm.modCase.isRestored) return <CheckCircle2 size={15} color="#10b981" />;
    if (norm.modCase.actionTaken === 'warning_issued') return <AlertTriangle size={15} color="#f59e0b" />;
    if (norm.modCase.actionTaken === 'item_needs_fix') return <Wrench size={15} color="#f59e0b" />;
    if (norm.isModerationNotif) return <ShieldAlert size={15} color="#ef4444" />;
    if (norm.isTicketNotif) return <LifeBuoy size={15} color="#0284c7" />;
    if (norm.category === 'PROMOSI' || norm.type === 'success') return <Sparkles size={15} color="#a855f7" />;
    if (norm.category === 'INVENTARIS' || norm.type === 'order') return <Package size={15} color="#10b981" />;
    return <Bell size={15} color={norm.read ? 'var(--text-muted)' : 'var(--primary)'} />;
  };

  const hasActiveSearch = Boolean(String(notifSearchQuery || '').trim());
  const searchMatchedRows = useMemo(() => {
    if (!hasActiveSearch) return null;
    const q = String(notifSearchQuery || '').toLowerCase().trim();
    const seen = new Set<string>();
    return (notifications || []).filter((n) => {
      const idKey = String(n?.id || '');
      if (!idKey || seen.has(idKey)) return false;
      seen.add(idKey);
      const title = String(n?.title || '').toLowerCase();
      const msg = String(n?.message || '').toLowerCase();
      const cat = String(n?.category || '').toLowerCase();
      const storeLabel = String(n?.store_title || n?.store_slug || '').toLowerCase();
      return title.includes(q) || msg.includes(q) || cat.includes(q) || storeLabel.includes(q);
    });
  }, [hasActiveSearch, notifications, notifSearchQuery]);

  const effectiveAllCount = searchMatchedRows ? searchMatchedRows.length : totalNotificationsCount;
  const effectiveUnreadTabCount = searchMatchedRows
    ? searchMatchedRows.filter((n) => !n.read && !n.is_read).length
    : unreadCount;
  const effectiveReadTabCount = searchMatchedRows
    ? searchMatchedRows.filter((n) => Boolean(n.read || n.is_read)).length
    : readCount;
  const effectiveSecurityTabCount = searchMatchedRows
    ? searchMatchedRows.filter((n) => classifyMerchantNotificationBucket(n) === 'security').length
    : notifSecurityCount;
  const effectiveSupportTabCount = searchMatchedRows
    ? searchMatchedRows.filter((n) => classifyMerchantNotificationBucket(n) === 'support').length
    : notifSupportCount;
  const effectiveBillingTabCount = searchMatchedRows
    ? searchMatchedRows.filter((n) => classifyMerchantNotificationBucket(n) === 'billing').length
    : notifBillingCount;
  const effectiveSystemTabCount = searchMatchedRows
    ? searchMatchedRows.filter((n) => classifyMerchantNotificationBucket(n) === 'system').length
    : notifSystemCount;

  const filterTabs = [
    { id: 'all', label: 'Semua', count: effectiveAllCount },
    { id: 'unread', label: 'Belum Dibaca', count: effectiveUnreadTabCount, accent: '#ef4444' },
    { id: 'security', label: 'Keamanan', count: effectiveSecurityTabCount, accent: '#f43f5e' },
    { id: 'support', label: 'Bantuan', count: effectiveSupportTabCount, accent: '#0284c7' },
    { id: 'billing', label: 'Tagihan', count: effectiveBillingTabCount, accent: '#b45309' },
    { id: 'system', label: 'Info & Panduan', count: effectiveSystemTabCount },
    { id: 'read', label: 'Terbaca', count: effectiveReadTabCount, accent: '#10b981' }
  ];

  const activeFilterTotal = hasActiveSearch
    ? filteredNotifications.length
    : notifFilter === 'unread' || notifCategoryFilter === 'unread'
      ? unreadCount
      : notifFilter === 'read' || notifCategoryFilter === 'read'
        ? readCount
        : notifCategoryFilter === 'security'
          ? notifSecurityCount
          : notifCategoryFilter === 'support'
            ? notifSupportCount
            : notifCategoryFilter === 'billing'
              ? notifBillingCount
              : notifCategoryFilter === 'system'
                ? notifSystemCount
                : totalNotificationsCount;

  const hasReadItems = notifications.some((n) => n.read || n.is_read);

  return (
    <section
      aria-label="Kotak Masuk Notifikasi"
      className="animate-fade-in"
      style={{
        width: '100%',
        maxWidth: '1380px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.9rem'
      }}
    >
      {/* Compact Single-Row Executive Command Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          padding: '0.1rem 0.15rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '0.72rem',
              backgroundColor: 'var(--primary-glow)',
              border: '1px solid var(--border-hover, var(--border-light))',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Bell size={18} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                Kotak Masuk Notifikasi
              </h1>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.16rem 0.52rem',
                  borderRadius: '999px',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-light)'
                }}
              >
                <Clock size={11} style={{ color: 'var(--primary)' }} />
                <span>Retensi 30 Hari</span>
              </span>
            </div>
            <p style={{ fontSize: '0.77rem', color: 'var(--text-muted)', margin: '0.14rem 0 0 0' }}>
              {unreadCount > 0 ? (
                <>
                  <strong style={{ color: 'var(--status-danger-text, #b91c1c)' }}>{unreadCount} belum dibaca</strong>
                  {' • '}
                  {totalNotificationsCount} total aktivitas
                </>
              ) : (
                <>Semua terbaca • {totalNotificationsCount} total aktivitas</>
              )}
            </p>
          </div>
        </div>

        {/* Clean Action Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="catavor-inbox-btn"
            onClick={() => fetchNotificationsFromBackend(1, false)}
            disabled={notifInitialLoading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.38rem',
              padding: '0.45rem 0.8rem',
              borderRadius: '0.58rem',
              fontSize: '0.76rem',
              fontWeight: 700,
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-secondary)',
              cursor: notifInitialLoading ? 'wait' : 'pointer'
            }}
          >
            <RefreshCw size={13} className={notifInitialLoading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              className="btn-primary catavor-inbox-btn"
              onClick={handleMarkAllAsRead}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                padding: '0.45rem 0.9rem',
                borderRadius: '0.58rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                backgroundColor: 'var(--primary)',
                color: 'var(--on-primary, #ffffff)',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              <CheckCheck size={14} />
              <span>Tandai Semua Dibaca</span>
            </button>
          )}

          {hasReadItems && (
            <button
              type="button"
              className="catavor-inbox-btn"
              onClick={() =>
                setPendingNotifDelete({
                  kind: 'clear_read',
                  readCount: notifications.filter((n) => n.read || n.is_read).length
                })
              }
              title="Bersihkan riwayat notifikasi yang sudah dibaca"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                padding: '0.45rem 0.82rem',
                borderRadius: '0.58rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={13} />
              <span>Bersihkan Terbaca</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Desktop Split-Pane Master-Detail Inbox */}
      <div
        className="catavor-inbox-split"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(335px, 390px) minmax(0, 1fr)',
          height: 'clamp(540px, calc(100vh - 182px), 840px)',
          borderRadius: '1rem',
          border: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-card)',
          overflow: 'hidden',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.08)'
        }}
      >
        {/* LEFT PANE: Compact Scannable Master List */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            minWidth: 0,
            borderRight: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)'
          }}
        >
          {/* Sticky Search & Filter Header inside Left Pane */}
          <div
            style={{
              padding: '0.8rem 0.85rem 0.65rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              flexShrink: 0
            }}
          >
            {/* Search Input */}
            <div style={{ position: 'relative' }}>
              <label htmlFor="desktop-notif-search" className="catavor-sr-only">
                Cari notifikasi
              </label>
              <Search
                size={14}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '0.72rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none'
                }}
              />
              <input
                id="desktop-notif-search"
                type="text"
                placeholder="Cari judul, pesan, atau kategori..."
                value={notifSearchQuery}
                onChange={(e) => setNotifSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.48rem 2rem 0.48rem 2.1rem',
                  borderRadius: '0.58rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  fontSize: '0.79rem',
                  boxSizing: 'border-box'
                }}
              />
              {notifSearchQuery && (
                <button
                  type="button"
                  className="catavor-inbox-btn"
                  onClick={() => setNotifSearchQuery('')}
                  aria-label="Bersihkan pencarian notifikasi"
                  style={{
                    position: 'absolute',
                    right: '0.45rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '24px',
                    height: '24px',
                    borderRadius: '0.35rem'
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Compact Filter Pills */}
            <div
              role="group"
              aria-label="Filter kategori notifikasi"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                flexWrap: 'wrap'
              }}
            >
              {filterTabs.map((tab) => {
                const isActive = notifCategoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className="catavor-inbox-btn"
                    aria-pressed={isActive}
                    onClick={() => handleNotifFilterChange(tab.id as any)}
                    style={{
                      padding: '0.28rem 0.56rem',
                      borderRadius: '0.48rem',
                      fontSize: '0.71rem',
                      fontWeight: 700,
                      border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                      backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-deep)',
                      color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.32rem',
                      transition: 'all 0.14s ease'
                    }}
                  >
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.04rem 0.34rem',
                          borderRadius: '999px',
                          backgroundColor: isActive
                            ? 'rgba(255, 255, 255, 0.24)'
                            : tab.accent
                              ? `${tab.accent}22`
                              : 'var(--bg-card-hover)',
                          color: isActive ? '#ffffff' : tab.accent || 'var(--text-muted)'
                        }}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Notification Feed List */}
          <div
            className="catavor-inbox-scroll"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '0.45rem'
            }}
          >
            {notifInitialLoading && notifications.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.35rem' }}>
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      height: '78px',
                      borderRadius: '0.68rem',
                      backgroundColor: 'var(--bg-card-hover)',
                      border: '1px solid var(--border-light)',
                      opacity: 0.7 - idx * 0.12
                    }}
                  />
                ))}
              </div>
            ) : normalizedRows.length === 0 ? (
              <div
                style={{
                  padding: '2.5rem 1.25rem',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.55rem'
                }}
              >
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '0.75rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)'
                  }}
                >
                  {notifSearchQuery.trim() ? <Search size={18} /> : <Inbox size={18} />}
                </div>
                <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                  {notifSearchQuery.trim() ? 'Tidak ditemukan' : 'Daftar kosong'}
                </strong>
                <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45 }}>
                  {notifSearchQuery.trim()
                    ? `Tidak ada hasil untuk "${notifSearchQuery}".`
                    : 'Belum ada notifikasi pada filter ini.'}
                </p>
                {(notifSearchQuery.trim() || notifCategoryFilter !== 'all') && (
                  <button
                    type="button"
                    className="catavor-inbox-btn"
                    onClick={() => {
                      setNotifSearchQuery('');
                      if (notifCategoryFilter !== 'all') handleNotifFilterChange('all');
                    }}
                    style={{
                      marginTop: '0.25rem',
                      padding: '0.36rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--primary)',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Tampilkan Semua
                  </button>
                )}
              </div>
            ) : (
              <>
                <ul
                  role="list"
                  aria-label="Daftar notifikasi"
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.32rem'
                  }}
                >
                  {normalizedRows.map((norm, idx) => {
                    const isSelected = activeId === String(norm.id);
                    const previewText = (norm.message || '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*\*/g, '');
                    const canDeleteRow = norm.id !== 'system_suspended_notice';

                    return (
                      <li
                        key={norm.id}
                        className="catavor-inbox-item"
                        style={{
                          backgroundColor: isSelected
                            ? 'var(--primary-glow)'
                            : !norm.read
                              ? 'var(--bg-card-hover)'
                              : 'transparent',
                          border: isSelected
                            ? '1px solid var(--primary)'
                            : !norm.read
                              ? '1px solid var(--border-hover, var(--border-light))'
                              : '1px solid transparent'
                        }}
                      >
                        <button
                          ref={(el) => {
                            rowButtonRefs.current[String(norm.id)] = el;
                          }}
                          type="button"
                          className="catavor-inbox-row-btn"
                          aria-current={isSelected ? 'true' : undefined}
                          onClick={() => handleSelectRow(norm.item, norm.read)}
                          onKeyDown={(e) => handleRowKeyDown(e, idx)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: canDeleteRow ? '0.7rem 2.6rem 0.7rem 0.75rem' : '0.7rem 0.75rem',
                            borderRadius: '0.72rem',
                            border: 'none',
                            background: 'transparent',
                            color: 'inherit',
                            font: 'inherit',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem'
                          }}
                        >
                          {/* Category Icon */}
                          <div
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '0.52rem',
                              backgroundColor: norm.categoryBg,
                              border: `1px solid ${norm.categoryBorder}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              marginTop: '0.08rem'
                            }}
                          >
                            {renderCategoryIcon(norm)}
                          </div>

                          {/* Row Body */}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '0.4rem',
                                marginBottom: '0.18rem'
                              }}
                            >
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', minWidth: 0, flexWrap: 'wrap' }}>
                                <span
                                  style={{
                                    fontSize: '0.61rem',
                                    fontWeight: 800,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.04em',
                                    color: norm.categoryColor,
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                  }}
                                >
                                  {norm.category}
                                </span>
                                {(norm.item?.store_title || norm.item?.store_slug) && (
                                  <span
                                    title={norm.item?.store_title || norm.item?.store_slug}
                                    style={{
                                      fontSize: '0.6rem',
                                      fontWeight: 700,
                                      padding: '0.08rem 0.38rem',
                                      borderRadius: '0.32rem',
                                      backgroundColor: 'var(--bg-deep)',
                                      color: 'var(--text-secondary)',
                                      border: '1px solid var(--border-light)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                      maxWidth: '130px',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    <Store size={10} style={{ flexShrink: 0 }} />
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {norm.item?.store_title || norm.item?.store_slug}
                                    </span>
                                  </span>
                                )}
                              </div>
                              <span style={{ fontSize: '0.67rem', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                                {formatCompactTime(norm.item.created_at || norm.item.timestamp || norm.time)}
                              </span>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                marginBottom: '0.18rem'
                              }}
                            >
                              {!norm.read && (
                                <span
                                  aria-label="Belum dibaca"
                                  style={{
                                    width: '7px',
                                    height: '7px',
                                    borderRadius: '50%',
                                    backgroundColor: 'var(--primary)',
                                    flexShrink: 0
                                  }}
                                />
                              )}
                              <span
                                style={{
                                  fontSize: '0.82rem',
                                  fontWeight: !norm.read || isSelected ? 800 : 600,
                                  color: 'var(--text-primary)',
                                  lineHeight: 1.32,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {norm.title}
                              </span>
                            </div>

                            <p
                              style={{
                                margin: 0,
                                fontSize: '0.73rem',
                                color: 'var(--text-secondary)',
                                lineHeight: 1.42,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                                wordBreak: 'break-word'
                              }}
                            >
                              {previewText}
                            </p>
                          </div>
                        </button>

                        {canDeleteRow && (
                          <button
                            type="button"
                            className="catavor-inbox-item-delete catavor-inbox-btn"
                            aria-label={`Abaikan notifikasi ${norm.title}`}
                            title="Abaikan notifikasi"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingNotifDelete({ kind: 'single', id: norm.id, title: norm.title });
                            }}
                            style={{
                              position: 'absolute',
                              top: '0.52rem',
                              right: '0.45rem',
                              width: '26px',
                              height: '26px',
                              borderRadius: '0.42rem',
                              border: '1px solid transparent',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* Infinite Scroll Sentinel + Manual Load More */}
                <div ref={notifSentinelRef} style={{ padding: '0.65rem 0.4rem 0.5rem', textAlign: 'center' }}>
                  {notifHasMore ? (
                    <button
                      type="button"
                      className="catavor-inbox-btn"
                      disabled={notifLoadingMore}
                      onClick={() => loadMoreNotifications(notifPage + 1)}
                      style={{
                        width: '100%',
                        padding: '0.46rem 0.75rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-secondary)',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: notifLoadingMore ? 'wait' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <ChevronDown size={14} />
                      <span>{notifLoadingMore ? 'Memuat...' : 'Muat Lainnya'}</span>
                    </button>
                  ) : (
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Menampilkan {normalizedRows.length} dari {activeFilterTotal} notifikasi (30 hari terakhir)
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT PANE: Dedicated Reading & Action Inspector */}
        <DesktopNotificationReadingPane
          notification={activeNotification}
          isLoading={Boolean(notifInitialLoading && notifications.length === 0)}
          hasSearchQuery={Boolean(notifSearchQuery.trim())}
          notifSearchQuery={notifSearchQuery}
          notifCategoryFilter={notifCategoryFilter}
          notifFilter={notifFilter}
          getStoreSlug={getStoreSlug}
          handleClearSelectedNotification={handleClearSelectedNotification}
          handleMarkAsRead={handleMarkAsRead}
          handleNavigateToTicketFromNotif={handleNavigateToTicketFromNotif}
          handleOpenAppealTicket={handleOpenAppealTicket}
          handleOpenFixItem={handleOpenFixItem}
          handleSafeExternalRedirect={handleSafeExternalRedirect}
          handleTrackNotifClick={handleTrackNotifClick}
          parseModerationCase={parseModerationCase}
          fetchTicketDetails={fetchTicketDetails}
          setAdminTab={setAdminTab}
          setNewTicketForm={setNewTicketForm}
          setPendingNotifDelete={setPendingNotifDelete}
          setSelectedTicket={setSelectedTicket}
          setSettingsSubTab={setSettingsSubTab}
          setShowCreateTicketModal={setShowCreateTicketModal}
          settings={settings}
          showToast={showToast}
          storeSlug={storeSlug}
          tickets={tickets}
        />
      </div>
    </section>
  );
};

export default DesktopMerchantNotificationsView;
