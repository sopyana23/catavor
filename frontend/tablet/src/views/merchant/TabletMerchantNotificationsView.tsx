import React, { useMemo } from 'react';
import { FormattedText } from '../../components/FormattedText';
import { TabletSegmentedPagination } from '../../components/TabletSegmentedPagination';
import { classifyMerchantNotificationBucket, normalizeNotification } from '../../utils/notificationHelpers';
import { safeOpenUrl } from '../../utils/urlSecurity';
import { ArrowRight, Bell, CheckCheck, CheckCircle, ChevronLeft, ChevronRight, Edit3, ExternalLink, FileText, Layers, MessageSquare, RefreshCw, Scale, Search, ShieldAlert, Store as StoreIcon, Trash2, X } from 'lucide-react';

export interface TabletMerchantNotificationsViewProps {
  fetchNotifications: any;
  handleMarkAllNotifsRead: any;
  handleMarkNotifRead: any;
  handleNavigateSubTabFromNotif: any;
  handleNavigateTicketFromNotif: any;
  handleNotifFilterChange: any;
  handleOpenAppealFromNotif: any;
  handleOpenFixItemFromNotif: any;
  handleTrackNotifClick: any;
  notifBillingCount: any;
  notifDebouncedSearch: any;
  notifFilter: any;
  notifFilteredTotal: any;
  notifLimit: any;
  notifLoading: any;
  notifPage: any;
  notifReadCount: any;
  notifSearchQuery: any;
  notifSecurityCount: any;
  notifSupportCount: any;
  notifSystemCount: any;
  notifTotal: any;
  notifUnreadCount: any;
  notifications: any;
  selectedNotif: any;
  setNotifSearchQuery: any;
  setPendingNotifDelete: any;
  setSelectedNotif: any;
  storeSlug: any;
  totalNotifUnread: any;
}

export const TabletMerchantNotificationsView: React.FC<TabletMerchantNotificationsViewProps> = ({
  fetchNotifications,
  handleMarkAllNotifsRead,
  handleMarkNotifRead,
  handleNavigateSubTabFromNotif,
  handleNavigateTicketFromNotif,
  handleNotifFilterChange,
  handleOpenAppealFromNotif,
  handleOpenFixItemFromNotif,
  handleTrackNotifClick,
  notifBillingCount,
  notifDebouncedSearch,
  notifFilter,
  notifFilteredTotal,
  notifLimit,
  notifLoading,
  notifPage,
  notifReadCount,
  notifSearchQuery,
  notifSecurityCount,
  notifSupportCount,
  notifSystemCount,
  notifTotal,
  notifUnreadCount,
  notifications,
  selectedNotif,
  setNotifSearchQuery,
  setPendingNotifDelete,
  setSelectedNotif,
  storeSlug,
  totalNotifUnread,
}) => {
  const isSearchActive = Boolean(String(notifSearchQuery || '').trim() || String(notifDebouncedSearch || '').trim());
  const searchScopedCounts = useMemo(() => {
    if (!isSearchActive) return null;
    const list = Array.isArray(notifications) ? notifications : [];
    let unread = 0;
    let read = 0;
    let security = 0;
    let support = 0;
    let billing = 0;
    let system = 0;
    for (const item of list) {
      const isRead = Boolean(item?.read ?? item?.is_read);
      if (isRead) read++;
      else unread++;
      const bucket = classifyMerchantNotificationBucket(item);
      if (bucket === 'security') security++;
      else if (bucket === 'support') support++;
      else if (bucket === 'billing') billing++;
      else system++;
    }
    return {
      all: notifFilteredTotal ?? list.length,
      unread,
      read,
      security,
      support,
      billing,
      system,
    };
  }, [isSearchActive, notifications, notifFilteredTotal]);

  return (
    (
          <div style={{
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            <div style={{
              padding: '1.25rem 1.25rem 4rem 1.25rem',
              maxWidth: '1080px',
              margin: '0 auto',
              width: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem'
            }}>
            {selectedNotif && normalizeNotification(selectedNotif).hasDetailArticle ? (() => {
              const norm = normalizeNotification(selectedNotif);
              const modCase = norm.modCase;

              if (modCase.isModeration) {
                return (
                  <div key={`tablet-notif-detail-mod-${selectedNotif.id}`} className="glass-panel" style={{ padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Top Navigation Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedNotif(null);
                          if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          padding: '0.5rem 1rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <ChevronLeft size={16} />
                        <span style={{ whiteSpace: 'nowrap' }}>Daftar Notifikasi</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          padding: '0.2rem 0.65rem',
                          borderRadius: '0.4rem',
                          color: modCase.statusColor,
                          backgroundColor: `${modCase.statusColor}18`,
                          border: `1px solid ${modCase.statusColor}40`
                        }}>
                          {modCase.statusBadge}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          • {modCase.issuedDateStr}
                        </span>
                      </div>
                    </div>

                    {/* Incident Banner */}
                    <div style={{
                      padding: '1.25rem',
                      borderRadius: '0.85rem',
                      backgroundColor: modCase.isRestored
                        ? 'rgba(16, 185, 129, 0.08)'
                        : modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix'
                        ? 'rgba(245, 158, 11, 0.08)'
                        : 'rgba(239, 68, 68, 0.08)',
                      border: `1px solid ${modCase.statusColor}40`,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '1rem'
                    }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.75rem',
                        backgroundColor: `${modCase.statusColor}20`,
                        border: `1px solid ${modCase.statusColor}50`,
                        color: modCase.statusColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        {modCase.isRestored ? <CheckCircle size={22} /> : modCase.actionTaken === 'item_needs_fix' ? <Edit3 size={22} /> : <ShieldAlert size={22} />}
                      </div>
                      <div>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                          {modCase.statusHeadline}
                        </h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                          {selectedNotif.message}
                        </p>
                      </div>
                    </div>

                    {/* Target & Report Info Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                      <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Entitas Terkait</span>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>{modCase.targetName || (modCase.targetType === 'store' ? 'Profil Toko' : 'Item Katalog')}</strong>
                      </div>
                      <div style={{ padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Nomor Berkas / Laporan</span>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>#{modCase.reportNumber || 'RPT-MODERASI'}</strong>
                      </div>
                      <div style={{ gridColumn: 'span 2', padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Kategori Pelanggaran / Evaluasi</span>
                        <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{modCase.reason}</strong>
                      </div>
                    </div>

                    {/* Admin Notes Quote Box */}
                    {modCase.notes && (
                      <div style={{
                        padding: '1rem 1.25rem',
                        borderRadius: '0.75rem',
                        backgroundColor: `${modCase.statusColor}10`,
                        borderLeft: `4px solid ${modCase.statusColor}`,
                        fontSize: '0.85rem',
                        lineHeight: 1.55,
                        fontStyle: 'italic',
                        color: 'var(--text-primary)'
                      }}>
                        <span style={{ fontWeight: 800, fontStyle: 'normal', color: modCase.statusColor }}>Catatan Tim Kepatuhan: </span>
                        "{modCase.notes}"
                      </div>
                    )}

                    {/* Detail Content (FormattedText) */}
                    {selectedNotif.detail_content && (
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.7, padding: '0.5rem 0' }}>
                        <FormattedText text={selectedNotif.detail_content} />
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedNotif(null);
                          if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-secondary)',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer'
                        }}
                      >
                        Tutup Rincian
                      </button>

                      {modCase.actionTaken === 'item_needs_fix' && (
                        <button
                          type="button"
                          onClick={() => handleOpenFixItemFromNotif(selectedNotif)}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.35rem',
                            borderRadius: '0.65rem',
                            backgroundColor: '#f59e0b',
                            color: '#ffffff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            boxShadow: '0 4px 14px rgba(245, 158, 11, 0.35)'
                          }}
                        >
                          <Edit3 size={16} />
                          <span>Perbaiki Item Sekarang</span>
                          <ArrowRight size={16} />
                        </button>
                      )}

                      {modCase.isAppealEligible && (
                        <button
                          type="button"
                          onClick={() => handleOpenAppealFromNotif(selectedNotif)}
                          style={{
                            minHeight: '44px',
                            padding: '0.65rem 1.35rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            boxShadow: '0 4px 14px var(--primary-glow)'
                          }}
                        >
                          <Scale size={16} />
                          <span>Ajukan Banding Kepatuhan</span>
                          <ArrowRight size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              // Standard Editorial Notification Article View
              return (
                <div key={`tablet-notif-detail-${selectedNotif.id}`} className="glass-panel" style={{ padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Top Navigation Bar */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNotif(null);
                        if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.5rem 1rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <ChevronLeft size={16} />
                      <span style={{ whiteSpace: 'nowrap' }}>Daftar Notifikasi</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        padding: '0.2rem 0.65rem',
                        borderRadius: '0.4rem',
                        color: norm.categoryColor,
                        backgroundColor: norm.categoryBg,
                        border: `1px solid ${norm.categoryBorder}`
                      }}>
                        {norm.category}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        • {norm.time}
                      </span>
                    </div>
                  </div>

                  {/* Title */}
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, lineHeight: 1.35 }}>
                    {norm.title}
                  </h2>

                  {/* Executive Lead Summary (if distinct from detail) */}
                  {norm.detailContent && norm.message && norm.detailContent.trim() !== norm.message.trim() && (
                    <div style={{
                      padding: '0.95rem 1.25rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      borderLeft: `4px solid ${norm.categoryColor}`,
                      marginBottom: '0.25rem'
                    }}>
                      <p style={{
                        fontSize: '0.88rem',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        lineHeight: 1.55,
                        margin: 0
                      }}>
                        {norm.message.replace(/\*\*(.*?)\*\*/g, '$1')}
                      </p>
                    </div>
                  )}

                  {/* Full Body / Formatted Message */}
                  <div style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.75, padding: '0.5rem 0' }}>
                    <FormattedText text={norm.detailContent || norm.message} />
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)' }}>
                    <button
                      type="button"
                      onClick={() => setPendingNotifDelete({ kind: 'single', id: selectedNotif.id, title: selectedNotif.title })}
                      style={{
                        minHeight: '44px',
                        padding: '0.65rem 1.15rem',
                        borderRadius: '0.65rem',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                        color: '#ef4444',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem'
                      }}
                    >
                      <Trash2 size={15} />
                      <span>Abaikan</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNotif(null);
                        if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications`);
                      }}
                      style={{
                        minHeight: '44px',
                        padding: '0.65rem 1.35rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-secondary)',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      Tutup Rincian
                    </button>

                    {norm.isTicketNotif && (
                      <button
                        type="button"
                        onClick={() => {
                          handleTrackNotifClick(selectedNotif.id);
                          handleNavigateTicketFromNotif(selectedNotif);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--primary)',
                          color: 'var(--on-primary, #ffffff)',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        <MessageSquare size={16} />
                        <span>{norm.ticketRef ? `Lihat Tiket CS #${norm.ticketRef}` : 'Buka Pusat Bantuan CS'}</span>
                        <ArrowRight size={16} />
                      </button>
                    )}

                    {norm.isDirectNav && norm.subTab && !norm.isTicketNotif && (
                      <button
                        type="button"
                        onClick={() => {
                          handleTrackNotifClick(selectedNotif.id);
                          handleNavigateSubTabFromNotif(norm.subTab, selectedNotif);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'var(--primary)',
                          color: 'var(--on-primary, #ffffff)',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          boxShadow: '0 4px 14px var(--primary-glow)'
                        }}
                      >
                        <span>{norm.btnLabel || norm.displayLabel || 'Buka Menu Terkait'}</span>
                        <ArrowRight size={16} />
                      </button>
                    )}

                    {norm.isExternal && norm.actionUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          handleTrackNotifClick(selectedNotif.id);
                          safeOpenUrl(norm.actionUrl);
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.65rem 1.35rem',
                          borderRadius: '0.65rem',
                          backgroundColor: '#3b82f6',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)'
                        }}
                      >
                        <ExternalLink size={16} />
                        <span>{norm.btnLabel || norm.displayLabel || 'Kunjungi Tautan Luar'}</span>
                      </button>
                    )}
                    </div>
                  </div>
                </div>
              );
            })() : (
              /* Single-Flow Full-Width Notification Center Feed */
              <div key="tablet-notif-list" className="glass-panel" style={{ padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {/* Header Bar */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Bell size={20} style={{ color: 'var(--primary)' }} />
                      <span>Pusat Notifikasi Toko</span>
                    </h2>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                      Pantau pesanan, moderasi, pembaruan tiket CS, dan aktivitas toko Anda secara real-time.
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    {totalNotifUnread > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifsRead}
                        style={{
                          minHeight: '44px',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--primary)',
                          backgroundColor: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <CheckCheck size={15} />
                        <span>Tandai Semua Dibaca</span>
                      </button>
                    )}
                    {notifications.some((n: any) => n.read) && (
                      <button
                        type="button"
                        onClick={() => setPendingNotifDelete({ kind: 'clear_read', readCount: notifications.filter((n: any) => n.read).length })}
                        style={{
                          minHeight: '44px',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-secondary)',
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                        title="Bersihkan riwayat notifikasi yang sudah dibaca"
                      >
                        <Trash2 size={14} />
                        <span>Bersihkan Terbaca</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fetchNotifications(1, notifFilter, notifDebouncedSearch)}
                      disabled={notifLoading}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.45rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-secondary)',
                        cursor: notifLoading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Segarkan notifikasi"
                      aria-label="Segarkan notifikasi"
                    >
                      <RefreshCw size={15} className={notifLoading ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                {/* 3 Metric Cards Grid (Informative KPI Readout Only) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block' }}>
                      Total Notifikasi Masuk
                    </span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {notifTotal || notifications.length}
                    </strong>
                  </div>

                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: notifUnreadCount > 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-muted)', display: 'block' }}>
                      Belum Dibaca
                    </span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 800, color: notifUnreadCount > 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-primary)' }}>
                      {notifUnreadCount}
                    </strong>
                  </div>

                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1px solid var(--border-light)'
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--status-success-text, #047857)', display: 'block' }}>
                      Terbaca
                    </span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--status-success-text, #047857)' }}>
                      {notifReadCount}
                    </strong>
                  </div>
                </div>

                {/* Search Bar & Filter Tabs */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ position: 'relative', width: '100%' }}>
                    <Search size={15} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      aria-label="Cari judul, pesan, atau nomor laporan notifikasi"
                      placeholder="Cari judul, pesan, nomor laporan..."
                      value={notifSearchQuery}
                      onChange={(e) => setNotifSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.6rem 2.2rem 0.6rem 2.4rem',
                        borderRadius: '0.65rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontSize: '0.84rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    {notifSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setNotifSearchQuery('')}
                        aria-label="Bersihkan pencarian notifikasi"
                        style={{
                          position: 'absolute',
                          right: '0.75rem',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.25rem'
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '2px', WebkitOverflowScrolling: 'touch' }}>
                    {[
                      { key: 'all', label: 'Semua', count: searchScopedCounts ? searchScopedCounts.all : (notifTotal || notifications.length) },
                      { key: 'unread', label: 'Belum Dibaca', count: searchScopedCounts ? searchScopedCounts.unread : notifUnreadCount, badgeColor: '#ef4444', badgeText: 'var(--status-danger-text, #b91c1c)' },
                      { key: 'security', label: 'Keamanan', count: searchScopedCounts ? searchScopedCounts.security : notifSecurityCount, badgeColor: '#f43f5e', badgeText: 'var(--status-danger-text, #b91c1c)' },
                      { key: 'support', label: 'Bantuan', count: searchScopedCounts ? searchScopedCounts.support : notifSupportCount, badgeColor: '#0284c7', badgeText: 'var(--status-info-text, #0369a1)' },
                      { key: 'billing', label: 'Tagihan', count: searchScopedCounts ? searchScopedCounts.billing : notifBillingCount, badgeColor: '#b45309', badgeText: 'var(--status-warning-text, #b45309)' },
                      { key: 'system', label: 'Info & Panduan', count: searchScopedCounts ? searchScopedCounts.system : notifSystemCount },
                      { key: 'read', label: 'Terbaca', count: searchScopedCounts ? searchScopedCounts.read : notifReadCount, badgeColor: '#10b981', badgeText: 'var(--status-success-text, #065f46)' }
                    ].map(f => {
                      const isActive = notifFilter === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => handleNotifFilterChange(f.key as any)}
                          style={{
                            minHeight: '44px',
                            padding: '0.45rem 0.9rem',
                            borderRadius: '999px',
                            border: '1px solid',
                            borderColor: isActive ? 'var(--primary)' : 'var(--border-light)',
                            backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-deep)',
                            color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <span>{f.label}</span>
                          <span style={{
                            fontSize: '0.68rem',
                            padding: '0.1rem 0.4rem',
                            borderRadius: '999px',
                            backgroundColor: isActive ? 'rgba(15, 23, 42, 0.18)' : (f.badgeColor ? `${f.badgeColor}22` : 'rgba(148, 163, 184, 0.14)'),
                            color: isActive ? 'var(--on-primary, #ffffff)' : (f.badgeText || 'var(--text-secondary)'),
                            fontWeight: 800
                          }}>
                            {f.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Notifications Feed */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {notifLoading && notifications.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3.5rem 1rem', gap: '0.75rem', color: 'var(--text-muted)' }}>
                      <RefreshCw size={24} className="animate-spin" style={{ color: 'var(--primary)' }} />
                      <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Memuat notifikasi...</span>
                    </div>
                  ) : notifications.length === 0 ? (
                    notifSearchQuery.trim() ? (
                      <div style={{ padding: '2.5rem 1rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px dashed var(--border-light)', backgroundColor: 'var(--bg-deep)' }}>
                        <Search size={28} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, margin: '0 0 0.3rem 0' }}>Tidak Ditemukan Notifikasi</h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 0.75rem 0' }}>
                          Tidak ada riwayat yang cocok dengan kata kunci "{notifSearchQuery}".
                        </p>
                        <button
                          type="button"
                          onClick={() => setNotifSearchQuery('')}
                          style={{
                            padding: '0.45rem 1rem',
                            borderRadius: '0.5rem',
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary, #ffffff)',
                            border: 'none',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Hapus Pencarian
                        </button>
                      </div>
                    ) : (
                      <div style={{ padding: '3rem 1.5rem', textAlign: 'center', borderRadius: '0.85rem', border: '1px dashed var(--border-light)', backgroundColor: 'var(--bg-deep)', color: 'var(--text-muted)' }}>
                        <Bell size={32} style={{ marginBottom: '0.65rem', opacity: 0.6 }} />
                        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.3rem 0' }}>
                          {notifFilter === 'unread'
                            ? 'Tidak Ada Notifikasi Belum Dibaca'
                            : notifFilter === 'read'
                              ? 'Belum Ada Notifikasi Terbaca'
                              : 'Tidak Ada Notifikasi'}
                        </h4>
                        <p style={{ fontSize: '0.8rem', margin: 0 }}>
                          {notifFilter === 'unread'
                            ? 'Semua pemberitahuan Anda sudah dibaca.'
                            : notifFilter === 'read'
                              ? 'Notifikasi yang sudah Anda buka atau tandai dibaca akan tampil di sini.'
                              : 'Semua pembaruan sistem dan aktivitas toko Anda akan tampil di sini.'}
                        </p>
                      </div>
                    )
                  ) : (
                    notifications.map((rawNotif: any) => {
                      const norm = normalizeNotification(rawNotif);
                      const isBannedNotif = norm.modCase?.actionTaken === 'item_banned' || norm.modCase?.actionTaken === 'account_banned' || norm.modCase?.actionTaken === 'catalog_banned';
                      const isWarningNotif = norm.modCase?.actionTaken === 'warning_issued' || norm.modCase?.actionTaken === 'item_needs_fix' || rawNotif.type === 'warning';

                      return (
                        <div
                          key={rawNotif.id}
                          onClick={() => {
                            handleMarkNotifRead(rawNotif.id);
                            if (norm.hasDetailArticle) {
                              handleTrackNotifClick(rawNotif.id);
                              setSelectedNotif(rawNotif);
                              if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications?id=${rawNotif.id}`);
                            } else if (norm.isTicketNotif) {
                              handleTrackNotifClick(rawNotif.id);
                              handleNavigateTicketFromNotif(rawNotif);
                            } else if (norm.isDirectNav && norm.subTab) {
                              handleTrackNotifClick(rawNotif.id);
                              handleNavigateSubTabFromNotif(norm.subTab, rawNotif);
                            } else if (norm.isExternal && norm.actionUrl) {
                              handleTrackNotifClick(rawNotif.id);
                              safeOpenUrl(norm.actionUrl);
                            }
                          }}
                          style={{
                            padding: '1.15rem 1.35rem',
                            borderRadius: '0.85rem',
                            backgroundColor: norm.read ? 'var(--bg-card)' : 'var(--card-bg-gradient)',
                            border: norm.read
                              ? '1px solid var(--border-light)'
                              : isBannedNotif
                              ? '1.5px solid #ef4444'
                              : isWarningNotif
                              ? '1.5px solid #f59e0b'
                              : `1.5px solid ${norm.categoryColor}`,
                            borderLeft: !norm.read
                              ? (isBannedNotif ? '4px solid #ef4444' : isWarningNotif ? '4px solid #f59e0b' : `4px solid ${norm.categoryColor}`)
                              : '1px solid var(--border-light)',
                            boxShadow: !norm.read ? `0 4px 18px ${norm.categoryBg}` : '0 2px 6px rgba(0, 0, 0, 0.03)',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem',
                            transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                          }}
                        >
                          {/* Top Meta Line: Badge, Read Indicator & Timestamp */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              {!norm.read && (
                                <span style={{
                                  width: '7px',
                                  height: '7px',
                                  borderRadius: '50%',
                                  backgroundColor: isBannedNotif ? '#ef4444' : isWarningNotif ? '#f59e0b' : norm.categoryColor,
                                  display: 'inline-block'
                                }} />
                              )}
                              <span style={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                padding: '0.12rem 0.5rem',
                                borderRadius: '0.35rem',
                                color: isBannedNotif ? '#ef4444' : norm.categoryColor,
                                backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.12)' : norm.categoryBg,
                                border: isBannedNotif ? '1px solid rgba(239, 68, 68, 0.35)' : `1px solid ${norm.categoryBorder}`
                              }}>
                                {isBannedNotif ? 'KEAMANAN • SANKSI' : norm.category}
                              </span>
                              {(rawNotif.store_title || rawNotif.store_slug) && (
                                <span style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  padding: '0.12rem 0.5rem',
                                  borderRadius: '0.35rem',
                                  color: 'var(--text-secondary)',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem'
                                }}>
                                  <StoreIcon size={11} />
                                  <span>{rawNotif.store_title || `@${rawNotif.store_slug}`}</span>
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                {norm.time}
                              </span>
                              {norm.read ? (
                                <span style={{ fontSize: '0.68rem', color: 'var(--status-success-text, #047857)', fontWeight: 700, backgroundColor: 'rgba(16, 185, 129, 0.1)', padding: '0.1rem 0.45rem', borderRadius: '0.3rem' }}>
                                  Terbaca
                                </span>
                              ) : (
                                <span style={{ fontSize: '0.68rem', color: isBannedNotif ? 'var(--status-danger-text, #b91c1c)' : 'var(--primary)', fontWeight: 800, backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.1)' : 'var(--primary-soft)', padding: '0.1rem 0.45rem', borderRadius: '0.3rem' }}>
                                  Baru
                                </span>
                              )}
                              <button
                                type="button"
                                title="Abaikan notifikasi"
                                aria-label="Abaikan notifikasi"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingNotifDelete({ kind: 'single', id: rawNotif.id, title: rawNotif.title || norm.title });
                                }}
                                style={{
                                  minWidth: '44px',
                                  minHeight: '44px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderRadius: '0.5rem',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'transparent',
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer'
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {/* Full Title (Never truncated) */}
                          <h3 style={{
                            fontSize: '0.98rem',
                            fontWeight: norm.read ? 700 : 800,
                            color: 'var(--text-primary)',
                            margin: 0,
                            lineHeight: 1.35
                          }}>
                            {norm.title}
                          </h3>

                          {/* Message Body: FULL TEXT SHOWN DIRECTLY, NO TRUNCATION! */}
                          <p style={{
                            fontSize: '0.84rem',
                            color: 'var(--text-secondary)',
                            margin: 0,
                            lineHeight: 1.55,
                            wordBreak: 'break-word',
                            whiteSpace: 'pre-wrap'
                          }}>
                            {(norm.message || '').replace(/\*\*(.*?)\*\*/g, '$1')}
                          </p>

                          {/* Catatan Admin Pengelola Callout Box (if present) */}
                          {norm.modCase?.notes && !norm.modCase.notes.startsWith('Ditemukan ketidaksesuaian') && (
                            <div style={{
                              padding: '0.5rem 0.75rem',
                              borderRadius: '0.5rem',
                              backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.08)' : isWarningNotif ? 'rgba(245, 158, 11, 0.08)' : 'rgba(255, 255, 255, 0.04)',
                              borderLeft: isBannedNotif ? '3.5px solid #ef4444' : isWarningNotif ? '3.5px solid #f59e0b' : '3.5px solid var(--primary)',
                              fontSize: '0.78rem',
                              color: 'var(--text-primary)',
                              fontStyle: 'italic',
                              lineHeight: 1.45,
                              marginTop: '0.2rem'
                            }}>
                              <span style={{ fontWeight: 800, fontStyle: 'normal', color: isBannedNotif ? '#ef4444' : isWarningNotif ? '#f59e0b' : 'var(--primary)' }}>
                                Catatan Tim Admin:{" "}
                              </span>
                              "{norm.modCase.notes}"
                            </div>
                          )}

                          {/* ACTION BUTTON AREA */}
                          {/* 1. Type B: Direct Action / Navigation / External Link */}
                          {(norm.isTicketNotif || norm.isDirectNav || norm.isExternal || norm.modCase?.actionTaken === 'item_needs_fix') && !norm.hasDetailArticle && (
                            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              {norm.modCase?.actionTaken === 'item_needs_fix' ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenFixItemFromNotif(rawNotif);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    minHeight: '44px',
                                    padding: '0.5rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(245, 158, 11, 0.16)',
                                    color: 'var(--status-warning-text, #92400e)',
                                    border: '1px solid rgba(245, 158, 11, 0.45)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <Edit3 size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>Perbaiki Item Sekarang</span>
                                  <ArrowRight size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : norm.isTicketNotif ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleNavigateTicketFromNotif(rawNotif);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    minHeight: '44px',
                                    padding: '0.5rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(2, 132, 199, 0.14)',
                                    color: 'var(--primary-strong, #1d4ed8)',
                                    border: '1px solid rgba(2, 132, 199, 0.4)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <MessageSquare size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>{norm.ticketRef ? `Buka Ruang Tiket CS #${norm.ticketRef}` : 'Buka Pusat Bantuan CS'}</span>
                                  <ArrowRight size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : norm.isDirectNav && norm.subTab ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTrackNotifClick(rawNotif.id);
                                    handleNavigateSubTabFromNotif(norm.subTab, rawNotif);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    minHeight: '44px',
                                    padding: '0.5rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'var(--primary-glow)',
                                    color: 'var(--primary-strong, var(--primary))',
                                    border: '1px solid var(--border-light)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <Layers size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>{norm.btnLabel || norm.displayLabel || 'Buka Menu Terkait'}</span>
                                  <ArrowRight size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : norm.isExternal && norm.actionUrl ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleTrackNotifClick(rawNotif.id);
                                    safeOpenUrl(norm.actionUrl);
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    minHeight: '44px',
                                    padding: '0.5rem 0.95rem',
                                    borderRadius: '0.55rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    backgroundColor: 'rgba(59, 130, 246, 0.14)',
                                    color: 'var(--primary-strong, #1d4ed8)',
                                    border: '1px solid rgba(59, 130, 246, 0.4)',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <ExternalLink size={13} style={{ strokeWidth: 2.5 }} />
                                  <span>{norm.btnLabel || norm.displayLabel || 'Kunjungi Tautan Luar'}</span>
                                  <ExternalLink size={13} style={{ strokeWidth: 2.5 }} />
                                </button>
                              ) : null}
                            </div>
                          )}

                          {/* 2. Type C: Editorial Article / Formal Moderation Decision */}
                          {norm.hasDetailArticle && (
                            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMarkNotifRead(rawNotif.id);
                                  handleTrackNotifClick(rawNotif.id);
                                  setSelectedNotif(rawNotif);
                                  if (storeSlug) window.history.pushState({}, '', `/${storeSlug}/admin/notifications?id=${rawNotif.id}`);
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.4rem',
                                  minHeight: '44px',
                                  padding: '0.5rem 0.95rem',
                                  borderRadius: '0.55rem',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  backgroundColor: isBannedNotif ? 'rgba(239, 68, 68, 0.14)' : 'var(--primary)',
                                  color: isBannedNotif ? 'var(--status-danger-text, #b91c1c)' : 'var(--on-primary, #ffffff)',
                                  border: isBannedNotif ? '1px solid rgba(239, 68, 68, 0.4)' : 'none',
                                  boxShadow: isBannedNotif ? 'none' : '0 2px 8px var(--primary-glow)',
                                  cursor: 'pointer'
                                }}
                              >
                                <FileText size={13} style={{ strokeWidth: 2.5 }} />
                                <span>
                                  {norm.modCase?.actionTaken === 'item_banned' || norm.modCase?.actionTaken === 'account_banned' || norm.modCase?.actionTaken === 'catalog_banned'
                                    ? 'Buka Salinan Keputusan Sanksi'
                                    : norm.isModerationNotif && norm.modCase.isAppealEligible
                                    ? 'Ajukan Banding Kepatuhan'
                                    : 'Baca Artikel Lengkap'}
                                </span>
                                <ChevronRight size={13} style={{ strokeWidth: 2.5 }} />
                              </button>
                            </div>
                          )}

                          {/* 3. Type A: Notifikasi Singkat */}
                          {/* Teks lengkap sudah tampil di atas tanpa terpotong, tanpa tombol palsu */}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Segmented Pagination at Bottom */}
                <TabletSegmentedPagination
                  currentPage={notifPage}
                  totalPages={Math.max(1, Math.ceil(notifFilteredTotal / notifLimit))}
                  totalRecords={notifFilteredTotal}
                  pageSize={notifLimit}
                  onPageChange={(p) => fetchNotifications(p, notifFilter, notifDebouncedSearch)}
                  isLoading={notifLoading}
                />
              </div>
            )}
            </div>
          </div>
        )
  );
};

export default TabletMerchantNotificationsView;
