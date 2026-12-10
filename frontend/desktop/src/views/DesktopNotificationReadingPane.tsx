import React from 'react';
import { FormattedText } from '../components/FormattedText';
import { normalizeNotification } from '../utils/notificationHelpers';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bell,
  CheckCircle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Inbox,
  LifeBuoy,
  Lock,
  MessageSquare,
  Package,
  PackageCheck,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench
} from 'lucide-react';

export interface DesktopNotificationReadingPaneProps {
  notification: any | null;
  isLoading?: boolean;
  hasSearchQuery: boolean;
  notifSearchQuery: string;
  notifCategoryFilter: string;
  notifFilter: string;
  getStoreSlug: () => string | null;
  handleClearSelectedNotification: (updateUrl?: boolean) => void;
  handleMarkAsRead: (id: string | number) => void;
  handleNavigateToTicketFromNotif: (notif: any) => void;
  handleOpenAppealTicket: (notif: any) => void;
  handleOpenFixItem: (notif: any) => void;
  handleSafeExternalRedirect: (url: string) => void;
  handleTrackNotifClick: (id: string | number) => void;
  parseModerationCase: (notif: any) => any;
  fetchTicketDetails: (...args: any[]) => any;
  setAdminTab: (tab: any) => void;
  setNewTicketForm: (form: any) => void;
  setPendingNotifDelete: (payload: any) => void;
  setSelectedTicket: (ticket: any) => void;
  setSettingsSubTab: (sub: 'general' | 'contact' | 'about' | 'theme' | 'domain') => void;
  setShowCreateTicketModal: (show: boolean) => void;
  settings: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  storeSlug: any;
  tickets: any[];
}

export const DesktopNotificationReadingPane: React.FC<DesktopNotificationReadingPaneProps> = ({
  notification,
  isLoading = false,
  hasSearchQuery,
  notifSearchQuery,
  notifCategoryFilter,
  notifFilter,
  getStoreSlug,
  handleClearSelectedNotification,
  handleMarkAsRead,
  handleNavigateToTicketFromNotif,
  handleOpenAppealTicket,
  handleOpenFixItem,
  handleSafeExternalRedirect,
  handleTrackNotifClick,
  parseModerationCase,
  fetchTicketDetails,
  setAdminTab,
  setNewTicketForm,
  setPendingNotifDelete,
  setSelectedTicket,
  setSettingsSubTab,
  setShowCreateTicketModal,
  settings,
  showToast,
  storeSlug,
  tickets
}) => {
  if (isLoading && !notification) {
    return (
      <div
        id="desktop-notification-detail-view"
        className="catavor-inbox-scroll"
        aria-busy="true"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '1.5rem 1.75rem',
          backgroundColor: 'var(--bg-deep)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        <div style={{ height: '24px', width: '40%', borderRadius: '0.45rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', opacity: 0.7 }} />
        <div style={{ height: '140px', maxWidth: '720px', borderRadius: '0.85rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', opacity: 0.6 }} />
      </div>
    );
  }

  if (!notification) {
    const isUnreadFilter = notifFilter === 'unread' || notifCategoryFilter === 'unread';
    const isReadFilter = notifFilter === 'read' || notifCategoryFilter === 'read';

    return (
      <div
        id="desktop-notification-detail-view"
        className="catavor-inbox-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2.5rem 2rem',
          textAlign: 'center',
          backgroundColor: 'var(--bg-deep)'
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '1rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isUnreadFilter ? 'var(--primary)' : 'var(--text-muted)',
            marginBottom: '1rem'
          }}
        >
          {hasSearchQuery ? <Search size={24} /> : isUnreadFilter ? <CheckCircle2 size={26} /> : <Inbox size={26} />}
        </div>
        <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
          {hasSearchQuery
            ? 'Tidak ada notifikasi yang cocok'
            : isUnreadFilter
              ? 'Semua notifikasi sudah terbaca'
              : isReadFilter
                ? 'Belum ada riwayat terbaca'
                : 'Belum ada notifikasi untuk ditampilkan'}
        </h2>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, maxWidth: '380px', lineHeight: 1.55 }}>
          {hasSearchQuery
            ? `Coba kata kunci lain atau hapus pencarian "${notifSearchQuery}" di panel kiri.`
            : isUnreadFilter
              ? 'Kotak masuk Anda bersih. Notifikasi baru terkait toko, tiket CS, dan kepatuhan akan muncul otomatis di daftar kiri.'
              : 'Pilih salah satu notifikasi dari daftar sebelah kiri untuk membaca isi lengkap dan tindakan lanjutan di sini.'}
        </p>
      </div>
    );
  }

  const norm = normalizeNotification(notification);
  const modCase = parseModerationCase(notification);
  const canDismiss = notification.id !== 'system_suspended_notice';

  const navigateToItems = () => {
    handleClearSelectedNotification(false);
    setAdminTab('items');
    const slug = storeSlug || getStoreSlug();
    if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
  };

  const renderTopUtilityActions = () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
      {!norm.read && (
        <button
          type="button"
          className="catavor-inbox-btn"
          onClick={() => handleMarkAsRead(notification.id)}
          style={{
            padding: '0.38rem 0.72rem',
            borderRadius: '0.5rem',
            border: '1px solid var(--border-hover, var(--border-light))',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--primary)',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}
        >
          <CheckCircle size={13} />
          <span>Tandai Dibaca</span>
        </button>
      )}
      {canDismiss && (
        <button
          type="button"
          className="catavor-inbox-btn"
          onClick={() => setPendingNotifDelete({ kind: 'single', id: notification.id, title: notification.title })}
          aria-label={`Abaikan notifikasi ${notification.title}`}
          title="Abaikan notifikasi ini"
          style={{
            padding: '0.38rem 0.68rem',
            borderRadius: '0.5rem',
            border: '1px solid rgba(239, 68, 68, 0.28)',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            color: 'var(--status-danger-text, #b91c1c)',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}
        >
          <Trash2 size={13} />
          <span>Abaikan</span>
        </button>
      )}
    </div>
  );

  // 1. TRUST & SAFETY MODERATION CASE SHEET
  if (modCase.isModeration) {
    const isWarningOrFix = modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix';
    const isPermanentBan = modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned';
    const activeAppeal = tickets.find(t =>
      (t.category === 'catalog_help' ||
        (t.subject || '').toLowerCase().includes('banding') ||
        (t.subject || '').toLowerCase().includes('pembekuan') ||
        (t.subject || '').toLowerCase().includes('suspend') ||
        (t.category || '').toLowerCase() === 'compliance') &&
      t.status !== 'closed' &&
      t.status !== 'resolved'
    );

    return (
      <div
        key={`desktop-notif-detail-mod-${notification.id}`}
        id="desktop-notification-detail-view"
        className="catavor-inbox-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '1.35rem 1.6rem 1.75rem',
          backgroundColor: 'var(--bg-deep)'
        }}
      >
        <div style={{ maxWidth: '860px', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {/* Inspector Top Meta Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
              paddingBottom: '0.85rem',
              borderBottom: '1px solid var(--border-light)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  padding: '0.2rem 0.58rem',
                  borderRadius: '0.38rem',
                  color: modCase.isRestored
                    ? 'var(--status-success-text, #047857)'
                    : isWarningOrFix
                      ? 'var(--status-warning-text, #92400e)'
                      : 'var(--status-danger-text, #b91c1c)',
                  backgroundColor: `${modCase.statusColor}18`,
                  border: `1px solid ${modCase.statusColor}40`
                }}
              >
                {modCase.statusBadge}
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Clock size={12} />
                {modCase.issuedDateStr}
              </span>
            </div>
            {renderTopUtilityActions()}
          </div>

          {/* Official Incident / Recovery Header Banner */}
          <div
            style={{
              padding: '1.15rem 1.3rem',
              borderRadius: '0.85rem',
              background: modCase.isRestored
                ? 'rgba(16, 185, 129, 0.08)'
                : isWarningOrFix
                  ? 'rgba(245, 158, 11, 0.08)'
                  : modCase.actionTaken === 'item_banned'
                    ? 'rgba(239, 68, 68, 0.08)'
                    : isPermanentBan
                      ? 'rgba(153, 27, 27, 0.1)'
                      : 'rgba(244, 63, 94, 0.08)',
              border: modCase.isRestored
                ? '1px solid rgba(16, 185, 129, 0.25)'
                : isWarningOrFix
                  ? '1px solid rgba(245, 158, 11, 0.3)'
                  : modCase.actionTaken === 'item_banned'
                    ? '1px solid rgba(239, 68, 68, 0.28)'
                    : isPermanentBan
                      ? '1px solid rgba(153, 27, 27, 0.35)'
                      : '1px solid rgba(244, 63, 94, 0.22)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '1rem'
            }}
          >
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '0.7rem',
                backgroundColor: modCase.isRestored
                  ? 'rgba(16, 185, 129, 0.15)'
                  : isWarningOrFix
                    ? 'rgba(245, 158, 11, 0.15)'
                    : 'rgba(239, 68, 68, 0.15)',
                border: modCase.isRestored
                  ? '1px solid rgba(16, 185, 129, 0.35)'
                  : isWarningOrFix
                    ? '1px solid rgba(245, 158, 11, 0.35)'
                    : '1px solid rgba(239, 68, 68, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                color: modCase.isRestored ? 'var(--status-success-text, #047857)' : isWarningOrFix ? 'var(--status-warning-text, #92400e)' : 'var(--status-danger-text, #b91c1c)'
              }}
            >
              {modCase.isRestored ? (
                <CheckCircle2 size={21} style={{ strokeWidth: 2.2 }} />
              ) : isWarningOrFix ? (
                <AlertTriangle size={21} style={{ strokeWidth: 2.2 }} />
              ) : modCase.actionTaken === 'item_banned' ? (
                <Trash2 size={21} style={{ strokeWidth: 2.2 }} />
              ) : (
                <ShieldAlert size={21} style={{ strokeWidth: 2.2 }} />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '0.67rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: modCase.isRestored ? 'var(--status-success-text, #047857)' : isWarningOrFix ? 'var(--status-warning-text, #92400e)' : 'var(--status-danger-text, #b91c1c)',
                  marginBottom: '0.35rem'
                }}
              >
                {modCase.isRestored
                  ? 'Trust & Safety • Surat Resmi Pemulihan Operasional'
                  : modCase.actionTaken === 'warning_issued'
                    ? 'Trust & Safety • Surat Resmi Peringatan Kepatuhan'
                    : modCase.actionTaken === 'item_needs_fix'
                      ? 'Trust & Safety • Pemberitahuan Penyesuaian Data Item'
                      : modCase.actionTaken === 'item_banned'
                        ? 'Trust & Safety • Pemblokiran & Penghapusan Item (Final)'
                        : isPermanentBan
                          ? 'Trust & Safety • Penonaktifan Permanen Akun (Final)'
                          : 'Trust & Safety • Lembar Kasus Kepatuhan'}
              </span>
              <h2
                style={{
                  fontSize: '1.18rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  margin: '0 0 0.3rem 0',
                  lineHeight: 1.32
                }}
              >
                {notification.title}
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                {modCase.isRestored
                  ? 'Pemberitahuan resmi pencabutan sanksi penangguhan operasional. Seluruh layanan profil katalog dan etalase publik toko Anda telah aktif normal.'
                  : modCase.actionTaken === 'warning_issued'
                    ? 'Pemberitahuan resmi pembinaan kepatuhan pedoman komunitas Catavor. Status operasional katalog dan item Anda tetap aktif.'
                    : modCase.actionTaken === 'item_needs_fix'
                      ? 'Pemberitahuan resmi kesempatan penyesuaian data item katalog. Anda dapat memperbarui data atribut item dan mengajukan peninjauan kembali.'
                      : modCase.actionTaken === 'item_banned'
                        ? 'Pemberitahuan resmi penetapan sanksi fatal dan penghapusan permanen item katalog dari inventaris toko. Kuota inventaris dan beban penyimpanan toko Anda telah dipulihkan.'
                        : isPermanentBan
                          ? 'Pemberitahuan resmi penutupan permanen akun toko dan seluruh item katalog. Keputusan bersifat tetap tanpa hak pengajuan banding.'
                          : 'Pemberitahuan resmi hasil audit penegakan kepatuhan ekosistem pasar Catavor. Data di bawah ini valid dan tercatat dalam sistem audit platform.'}
              </p>
            </div>
          </div>

          {/* Case Reference Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.68rem 1rem',
              borderRadius: '0.72rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              flexWrap: 'wrap',
              gap: '0.65rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <FileText size={14} color="var(--primary)" />
              <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>ID Berkas:</span>
              <span
                style={{
                  fontFamily: 'monospace',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-card-hover)',
                  padding: '0.12rem 0.5rem',
                  borderRadius: '0.35rem',
                  border: '1px solid var(--border-light)'
                }}
              >
                #{modCase.reportNumber || 'RPT-MODERASI'}
              </span>
              {modCase.reportNumber && (
                <button
                  type="button"
                  className="catavor-inbox-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(modCase.reportNumber);
                    showToast(`Nomor berkas #${modCase.reportNumber} disalin!`);
                  }}
                  aria-label={`Salin nomor berkas ${modCase.reportNumber}`}
                  title="Salin Nomor Berkas"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '0.25rem',
                    borderRadius: '0.35rem',
                    display: 'inline-flex',
                    alignItems: 'center'
                  }}
                >
                  <Copy size={13} />
                </button>
              )}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Kategori:{' '}
              <strong style={{ color: modCase.isRestored ? 'var(--status-success-text, #047857)' : modCase.actionTaken === 'item_banned' ? 'var(--status-danger-text, #b91c1c)' : isWarningOrFix ? 'var(--status-warning-text, #92400e)' : 'var(--text-primary)' }}>
                {modCase.isRestored
                  ? 'Pemulihan Layanan'
                  : modCase.actionTaken === 'warning_issued'
                    ? 'Peringatan Resmi Kepatuhan'
                    : modCase.actionTaken === 'item_needs_fix'
                      ? 'Penyesuaian Data Item'
                      : modCase.actionTaken === 'item_banned'
                        ? 'Sanksi Fatal Kepatuhan (Item)'
                        : isPermanentBan
                          ? 'Sanksi Fatal Akun & Seluruh Item'
                          : 'Audit Moderasi Katalog'}
              </strong>
            </span>
          </div>

          {/* 2x2 Structured Metric Cards (Balanced for Reading Pane Width) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
            {/* Card 1: Entitas */}
            <div style={{ padding: '0.9rem 1rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Entitas Terkait</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Package size={15} color={modCase.isRestored ? '#10b981' : isWarningOrFix ? '#f59e0b' : modCase.actionTaken === 'item_banned' ? '#ef4444' : 'var(--primary)'} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                  {(modCase.targetName || 'Profil Katalog').replace(/\*\*/g, '').replace(/^["'*]+|["'*]+$/g, '').trim()}
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                Tipe: {modCase.targetType === 'store' ? 'Profil Katalog Publik' : 'Item Katalog'}
                {modCase.actionTaken === 'warning_issued' && <strong style={{ color: 'var(--status-warning-text, #92400e)', marginLeft: '0.3rem' }}>• Tetap Aktif</strong>}
                {modCase.actionTaken === 'item_banned' && <strong style={{ color: 'var(--status-danger-text, #b91c1c)', marginLeft: '0.3rem' }}>• Dihapus</strong>}
              </span>
            </div>

            {/* Card 2: Pelanggaran / Evaluasi */}
            <div style={{ padding: '0.9rem 1rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {modCase.isRestored ? 'Status Evaluasi' : modCase.actionTaken === 'warning_issued' ? 'Kategori Dugaan Pelanggaran' : 'Kategori Pelanggaran'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                {modCase.isRestored ? (
                  <CheckCircle size={15} color="#10b981" style={{ flexShrink: 0 }} />
                ) : (
                  <AlertTriangle size={15} color={modCase.actionTaken === 'item_banned' ? '#ef4444' : '#f59e0b'} style={{ flexShrink: 0 }} />
                )}
                <span style={{ fontSize: '0.88rem', fontWeight: 800, color: modCase.isRestored ? 'var(--status-success-text, #047857)' : modCase.actionTaken === 'item_banned' ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-primary)', wordBreak: 'break-word' }}>
                  {modCase.isRestored ? 'Lulus Kepatuhan & Dipulihkan' : (modCase.reason || '').replace(/\*\*/g, '').replace(/^\*+|\*+$/g, '').trim()}
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {modCase.isRestored ? 'Verifikasi Berkas Selesai' : modCase.actionTaken === 'warning_issued' ? 'Evaluasi Pembinaan Konten' : modCase.actionTaken === 'item_banned' ? 'Pelanggaran Fatal Kebijakan' : 'Kepatuhan Regulasi & Komunitas'}
              </span>
            </div>

            {/* Card 3: Status Visibilitas */}
            <div style={{ padding: '0.9rem 1rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status Visibilitas</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                {modCase.isRestored || modCase.actionTaken === 'warning_issued' ? (
                  <Eye size={15} color="#10b981" style={{ flexShrink: 0 }} />
                ) : (
                  <Lock size={15} color={modCase.actionTaken === 'item_banned' ? '#ef4444' : modCase.statusColor} style={{ flexShrink: 0 }} />
                )}
                <span style={{ fontSize: '0.88rem', fontWeight: 800, color: modCase.isRestored || modCase.actionTaken === 'warning_issued' ? 'var(--status-success-text, #047857)' : 'var(--status-danger-text, #b91c1c)' }}>
                  {modCase.isRestored ? 'Aktif & Terbuka Publik' : modCase.actionTaken === 'warning_issued' ? 'Tetap Aktif di Etalase' : modCase.actionTaken === 'item_banned' ? 'Dihapus Permanen' : modCase.statusBadge}
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {modCase.isRestored
                  ? 'Dapat diakses seluruh pengunjung'
                  : modCase.actionTaken === 'warning_issued'
                    ? 'Tampil normal di etalase publik'
                    : modCase.actionTaken === 'item_banned'
                      ? 'Dihapus & kuota item dipulihkan'
                      : isPermanentBan
                        ? 'Akses akun & item ditutup permanen'
                        : 'Disembunyikan dari etalase publik'}
              </span>
            </div>

            {/* Card 4: Hak Banding / Sanksi */}
            <div style={{ padding: '0.9rem 1rem', borderRadius: '0.72rem', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {modCase.isRestored ? 'Kanal Transaksi' : modCase.actionTaken === 'warning_issued' ? 'Tipe Tindakan' : 'Hak Banding & Solusi'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                {modCase.isRestored ? (
                  <Sparkles size={15} color="#10b981" style={{ flexShrink: 0 }} />
                ) : modCase.actionTaken === 'warning_issued' ? (
                  <AlertTriangle size={15} color="#f59e0b" style={{ flexShrink: 0 }} />
                ) : modCase.actionTaken === 'item_banned' || isPermanentBan ? (
                  <ShieldAlert size={15} color="#ef4444" style={{ flexShrink: 0 }} />
                ) : (
                  <Scale size={15} color={modCase.isAppealEligible ? '#10b981' : 'var(--text-muted)'} style={{ flexShrink: 0 }} />
                )}
                <span
                  style={{
                    fontSize: '0.88rem',
                    fontWeight: 800,
                    color: modCase.isRestored
                      ? 'var(--status-success-text, #047857)'
                      : modCase.actionTaken === 'warning_issued'
                        ? 'var(--status-warning-text, #92400e)'
                        : modCase.actionTaken === 'item_banned' || isPermanentBan
                          ? 'var(--status-danger-text, #b91c1c)'
                          : modCase.isAppealEligible
                            ? 'var(--status-success-text, #047857)'
                            : 'var(--text-muted)'
                  }}
                >
                  {modCase.isRestored
                    ? 'Normal & Berfungsi Penuh'
                    : modCase.actionTaken === 'warning_issued'
                      ? 'Peringatan (Tanpa Sanksi)'
                      : modCase.actionTaken === 'item_banned'
                        ? 'Keputusan Final (Dihapus)'
                        : isPermanentBan
                          ? 'Keputusan Final (Permanen)'
                          : modCase.actionTaken === 'item_needs_fix'
                            ? 'Perbaikan Mandiri'
                            : modCase.isAppealEligible
                              ? 'Terbuka & Dijamin'
                              : 'Tidak Tersedia'}
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {modCase.isRestored
                  ? 'Etalase publik & katalog aktif'
                  : modCase.actionTaken === 'warning_issued'
                    ? 'Tanpa suspend atau blokir item'
                    : modCase.actionTaken === 'item_banned'
                      ? 'Kuota & storage dipulihkan (0 byte)'
                      : isPermanentBan
                        ? 'Akun & seluruh item ditutup'
                        : modCase.actionTaken === 'item_needs_fix'
                          ? 'Tersedia 30 hari untuk perbaikan'
                          : modCase.isAppealEligible
                            ? 'SLA evaluasi: < 24 jam kerja'
                            : 'Keputusan penegakan bersifat final'}
              </span>
            </div>
          </div>

          {/* Verified Examiner Findings Callout */}
          <div
            style={{
              padding: '1.05rem 1.2rem',
              borderRadius: '0.8rem',
              backgroundColor: modCase.isRestored ? 'rgba(16, 185, 129, 0.05)' : isWarningOrFix ? 'rgba(245, 158, 11, 0.05)' : 'rgba(244, 63, 94, 0.05)',
              border: modCase.isRestored ? '1px solid rgba(16, 185, 129, 0.22)' : isWarningOrFix ? '1px solid rgba(245, 158, 11, 0.22)' : '1px solid rgba(244, 63, 94, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <BadgeCheck size={17} color={modCase.isRestored ? '#10b981' : isWarningOrFix ? '#f59e0b' : 'var(--primary)'} />
              <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                {modCase.isRestored
                  ? 'Pernyataan Resmi Pemulihan & Catatan Kepatuhan'
                  : modCase.actionTaken === 'warning_issued'
                    ? 'Catatan Resmi Peringatan Kepatuhan Konten'
                    : 'Temuan Audit & Catatan Resmi Tim Trust & Safety'}
              </span>
            </div>
            <div
              style={{
                padding: '0.85rem 1.05rem',
                borderRadius: '0.6rem',
                backgroundColor: 'var(--bg-card)',
                borderLeft: modCase.isRestored ? '3.5px solid #10b981' : isWarningOrFix ? '3.5px solid #f59e0b' : '3.5px solid #f43f5e',
                borderTop: '1px solid var(--border-light)',
                borderRight: '1px solid var(--border-light)',
                borderBottom: '1px solid var(--border-light)',
                fontSize: '0.86rem',
                color: 'var(--text-primary)',
                lineHeight: 1.65,
                fontStyle: 'italic'
              }}
            >
              "{modCase.notes || (
                modCase.isRestored
                  ? 'Penangguhan operasional resmi dicabut. Seluruh akses katalog dan manajemen profil katalog Anda telah dipulihkan secara penuh.'
                  : modCase.actionTaken === 'item_banned'
                    ? 'Item katalog diblokir secara permanen dan dihapus dari inventaris katalog karena pelanggaran fatal pedoman platform / komoditas terlarang.'
                    : isPermanentBan
                      ? 'Akses akun pemilik dan seluruh profil katalog dinonaktifkan secara permanen karena pelanggaran berat terhadap standar integritas komunitas.'
                      : modCase.actionTaken === 'item_needs_fix'
                        ? 'Item katalog disembunyikan sementara dari etalase publik untuk perbaikan mandiri data item oleh merchant.'
                        : modCase.actionTaken === 'item_locked'
                          ? 'Item katalog dinonaktifkan dan dikunci sementara sehubungan dengan dugaan komoditas keras. Merchant berhak mengajukan banding resmi kepatuhan.'
                          : modCase.actionTaken === 'catalog_suspended'
                            ? 'Operasional profil katalog ditangguhkan sementara sehubungan dengan proses evaluasi kepatuhan.'
                            : modCase.actionTaken === 'warning_issued'
                              ? 'Peringatan kepatuhan konten diterbitkan sebagai teguran resmi. Status operasional item dan etalase profil katalog tetap aktif normal.'
                              : 'Penonaktifan sementara atas dasar kepatuhan kebijakan.'
              )}"
            </div>
          </div>

          {/* Advisory Guide Box */}
          <div
            style={{
              padding: '0.95rem 1.15rem',
              borderRadius: '0.8rem',
              backgroundColor: modCase.isRestored
                ? 'rgba(16, 185, 129, 0.08)'
                : modCase.actionTaken === 'item_banned' || isPermanentBan
                  ? 'rgba(239, 68, 68, 0.08)'
                  : isWarningOrFix
                    ? 'rgba(245, 158, 11, 0.08)'
                    : 'rgba(59, 130, 246, 0.08)',
              border: modCase.isRestored
                ? '1px solid rgba(16, 185, 129, 0.22)'
                : modCase.actionTaken === 'item_banned' || isPermanentBan
                  ? '1px solid rgba(239, 68, 68, 0.25)'
                  : isWarningOrFix
                    ? '1px solid rgba(245, 158, 11, 0.25)'
                    : '1px solid rgba(59, 130, 246, 0.22)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem'
            }}
          >
            {modCase.isRestored ? (
              <Sparkles size={17} color="#10b981" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            ) : modCase.actionTaken === 'item_banned' || isPermanentBan ? (
              <ShieldAlert size={17} color="#ef4444" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            ) : isWarningOrFix ? (
              <AlertTriangle size={17} color="#f59e0b" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            ) : (
              <LifeBuoy size={17} color="#3b82f6" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            )}
            <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              <strong
                style={{
                  color: modCase.isRestored
                    ? 'var(--status-success-text, #047857)'
                    : modCase.actionTaken === 'item_banned' || isPermanentBan
                      ? 'var(--status-danger-text, #b91c1c)'
                      : isWarningOrFix
                        ? 'var(--status-warning-text, #92400e)'
                        : 'var(--primary-strong, #1d4ed8)',
                  display: 'block',
                  marginBottom: '0.2rem',
                  fontSize: '0.82rem'
                }}
              >
                {modCase.isRestored
                  ? 'Panduan Operasional Pasca-Pemulihan'
                  : modCase.actionTaken === 'item_banned'
                    ? 'Status Pemblokiran Item Katalog (Keputusan Final)'
                    : isPermanentBan
                      ? 'Status Penonaktifan Akun & Seluruh Item (Keputusan Final)'
                      : modCase.actionTaken === 'item_needs_fix'
                        ? 'Panduan Perbaikan Mandiri Item Katalog'
                        : modCase.actionTaken === 'warning_issued'
                          ? 'Pemberitahuan Peringatan Kepatuhan Resmi'
                          : 'Panduan Pengajuan Banding Kepatuhan'}
              </strong>
              {modCase.isRestored
                ? 'Profil katalog dan etalase digital Anda kini aktif kembali. Anda dapat langsung mengelola item serta membagikan tautan etalase publik tanpa batasan.'
                : modCase.actionTaken === 'item_banned'
                  ? 'Item katalog ini telah diblokir permanen dan dihapus dari inventaris. Profil katalog tetap beroperasi normal untuk item lainnya dan beban kuota telah dipulihkan.'
                  : isPermanentBan
                    ? 'Profil katalog, akun pengelola, dan seluruh item katalog telah dinonaktifkan secara permanen. Keputusan ini bersifat final.'
                    : modCase.actionTaken === 'item_needs_fix'
                      ? 'Buka formulir edit item di menu Inventaris, perbarui foto/deskripsi/harga atau dokumen pendukung, lalu tekan "Simpan & Ajukan Tinjauan Ulang".'
                      : modCase.actionTaken === 'warning_issued'
                        ? 'Pastikan seluruh foto, deskripsi, harga, dan spesifikasi item mematuhi Pedoman Komunitas Catavor. Tidak ada penonaktifan item dan tidak memerlukan banding.'
                        : 'Jika Anda meyakini terdapat kekeliruan klasifikasi atau memiliki dokumen resmi pendukung, gunakan tombol "Ajukan Banding Kepatuhan" di bawah.'}
            </div>
          </div>

          {/* Primary Action Footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-light)',
              flexWrap: 'wrap'
            }}
          >
            {modCase.actionTaken === 'warning_issued' && (
              <button
                type="button"
                className="btn-primary catavor-inbox-btn"
                onClick={navigateToItems}
                style={{
                  padding: '0.6rem 1.25rem',
                  borderRadius: '0.6rem',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  border: 'none'
                }}
              >
                <Package size={15} />
                <span>Tinjau Item di Inventaris</span>
              </button>
            )}

            {modCase.actionTaken === 'item_banned' && (
              <button
                type="button"
                className="btn-secondary catavor-inbox-btn"
                onClick={navigateToItems}
                style={{
                  padding: '0.6rem 1.2rem',
                  borderRadius: '0.6rem',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Package size={15} />
                <span>Buka Inventaris Item</span>
              </button>
            )}

            {modCase.isRestored && (
              <>
                <button
                  type="button"
                  className="btn-secondary catavor-inbox-btn"
                  onClick={navigateToItems}
                  style={{
                    padding: '0.6rem 1.2rem',
                    borderRadius: '0.6rem',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <PackageCheck size={15} color="#10b981" />
                  <span>Kelola Produk Katalog</span>
                </button>
                <button
                  type="button"
                  className="btn-primary catavor-inbox-btn"
                  onClick={() => {
                    const slug = storeSlug || getStoreSlug();
                    if (slug) window.open(`/${slug}`, '_blank', 'noopener,noreferrer');
                    else showToast('Toko telah aktif');
                  }}
                  style={{
                    padding: '0.6rem 1.3rem',
                    borderRadius: '0.6rem',
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    backgroundColor: '#047857',
                    color: '#ffffff',
                    border: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <ExternalLink size={15} />
                  <span>Lihat Etalase Toko Publik</span>
                </button>
              </>
            )}

            {modCase.actionTaken === 'item_needs_fix' && (
              <button
                type="button"
                className="catavor-inbox-btn"
                onClick={() => handleOpenFixItem(notification)}
                style={{
                  padding: '0.62rem 1.35rem',
                  borderRadius: '0.6rem',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  backgroundColor: '#b45309',
                  color: '#ffffff',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Wrench size={15} />
                <span>Perbaiki Item Sekarang</span>
                <ArrowRight size={14} />
              </button>
            )}

            {!modCase.isRestored && modCase.isAppealEligible && (
              <button
                type="button"
                className="btn-primary catavor-inbox-btn"
                onClick={() => handleOpenAppealTicket(notification)}
                style={{
                  padding: '0.62rem 1.35rem',
                  borderRadius: '0.6rem',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  backgroundColor: 'var(--primary)',
                  color: 'var(--on-primary, #ffffff)',
                  border: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                {activeAppeal ? <MessageSquare size={15} /> : <Scale size={15} />}
                <span>{activeAppeal ? `Buka Obrolan Banding (Tiket #${activeAppeal.id})` : 'Ajukan Banding Kepatuhan'}</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. EDITORIAL ARTICLE / SUSPENSION / SHORT ACTION NOTIFICATION READING INSPECTOR
  const notifTitleLower = (notification.title || '').toLowerCase();
  const notifMsgLower = (notification.message || '').toLowerCase();
  const isBannedNotif =
    notifTitleLower.includes('banned') ||
    notifTitleLower.includes('permanen') ||
    notifMsgLower.includes('banned') ||
    notifMsgLower.includes('diblokir permanen');

  const isSuspensionNotif =
    !isBannedNotif &&
    (notification.id === 'system_suspended_notice' ||
      (notification.category || '').toUpperCase() === 'KEPATUHAN' ||
      notifTitleLower.includes('dibekukan') ||
      notifTitleLower.includes('suspend'));

  const activeAppeal =
    tickets.find(
      (t) =>
        (t.category === 'catalog_help' ||
          (t.subject || '').toLowerCase().includes('banding') ||
          (t.subject || '').toLowerCase().includes('pembekuan') ||
          (t.subject || '').toLowerCase().includes('suspend') ||
          (t.category || '').toLowerCase() === 'compliance') &&
        t.status !== 'closed' &&
        t.status !== 'resolved'
    ) || (tickets.length > 0 ? tickets[0] : null);

  const hasLongDetail = Boolean(norm.detailContent && norm.detailContent.trim().length > 0);
  const bodyText = hasLongDetail ? norm.detailContent : norm.message;
  const adminNotes = String(notification.admin_notes || notification.adminNotes || notification.notes || '').trim();

  const renderPrimaryCta = () => {
    if (isSuspensionNotif) {
      if (activeAppeal) {
        return (
          <button
            type="button"
            className="btn-primary catavor-inbox-btn"
            onClick={() => {
              setSelectedTicket(activeAppeal);
              fetchTicketDetails(activeAppeal.id);
              handleClearSelectedNotification(false);
              setAdminTab('help');
              const slug = storeSlug || getStoreSlug();
              if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${activeAppeal.id}`);
            }}
            style={{
              padding: '0.62rem 1.35rem',
              borderRadius: '0.6rem',
              fontSize: '0.84rem',
              fontWeight: 800,
              backgroundColor: 'var(--primary)',
              color: 'var(--on-primary, #ffffff)',
              border: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              cursor: 'pointer'
            }}
          >
            <MessageSquare size={15} />
            <span>Buka Ruang Obrolan Banding (Tiket #{activeAppeal.id})</span>
            <ArrowRight size={14} />
          </button>
        );
      }

      return (
        <button
          type="button"
          className="btn-primary catavor-inbox-btn"
          onClick={() => {
            handleClearSelectedNotification(false);
            setAdminTab('help');
            setNewTicketForm({
              subject: `Banding Kepatuhan: Peninjauan Pembekuan Toko (${settings.store_title || storeSlug || 'Katalog'})`,
              category: 'compliance',
              priority: 'high',
              message: `Halo Tim Kepatuhan & Bantuan Platform Catavor,\n\nSaya selaku pengelola toko mengajukan permohonan peninjauan kembali atas penangguhan/pembekuan pada katalog toko kami:\n- Nama Toko: ${settings.store_title || '-'}\n- Status Terdeteksi: ${settings.dormancy_status || 'suspended'}\n\nKami siap memberikan bukti kepatuhan atau melakukan perbaikan katalog yang diperlukan sesuai panduan komunitas platform.\n\nTerima kasih atas perhatian dan dukungannya.`
            });
            setShowCreateTicketModal(true);
            const slug = storeSlug || getStoreSlug();
            if (slug) window.history.pushState({}, '', `/${slug}/admin/help`);
          }}
          style={{
            padding: '0.62rem 1.35rem',
            borderRadius: '0.6rem',
            fontSize: '0.84rem',
            fontWeight: 800,
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            border: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            cursor: 'pointer'
          }}
        >
          <Scale size={15} />
          <span>Ajukan Banding Kepatuhan</span>
          <ArrowRight size={14} />
        </button>
      );
    }

    if (norm.isTicketNotif) {
      return (
        <button
          type="button"
          className="btn-primary catavor-inbox-btn"
          onClick={() => {
            handleTrackNotifClick(notification.id);
            handleNavigateToTicketFromNotif(notification);
          }}
          style={{
            padding: '0.62rem 1.35rem',
            borderRadius: '0.6rem',
            fontSize: '0.84rem',
            fontWeight: 800,
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            border: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            cursor: 'pointer'
          }}
        >
          <LifeBuoy size={15} />
          <span>{norm.ticketRef ? `Buka Ruang Tiket CS #${norm.ticketRef}` : 'Buka Pusat Bantuan & Tiket'}</span>
          <ArrowRight size={14} />
        </button>
      );
    }

    if (norm.subTab) {
      return (
        <button
          type="button"
          className="btn-primary catavor-inbox-btn"
          onClick={() => {
            handleTrackNotifClick(notification.id);
            handleClearSelectedNotification(false);
            setAdminTab(norm.subTab as any);
            if (norm.settingsTab) setSettingsSubTab(norm.settingsTab as any);
            const slug = storeSlug || getStoreSlug();
            if (slug) window.history.pushState({}, '', `/${slug}/admin/${norm.subTab}`);
          }}
          style={{
            padding: '0.62rem 1.35rem',
            borderRadius: '0.6rem',
            fontSize: '0.84rem',
            fontWeight: 800,
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            border: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            cursor: 'pointer'
          }}
        >
          <span>{norm.displayLabel || 'Buka Menu Terkait'}</span>
          <ArrowRight size={14} />
        </button>
      );
    }

    if (norm.actionUrl && (norm.isExternal || norm.actionType === 'external_link')) {
      return (
        <button
          type="button"
          className="btn-primary catavor-inbox-btn"
          onClick={() => {
            handleTrackNotifClick(notification.id);
            handleSafeExternalRedirect(norm.actionUrl);
          }}
          style={{
            padding: '0.62rem 1.35rem',
            borderRadius: '0.6rem',
            fontSize: '0.84rem',
            fontWeight: 800,
            backgroundColor: 'var(--primary)',
            color: 'var(--on-primary, #ffffff)',
            border: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            cursor: 'pointer'
          }}
        >
          <ExternalLink size={15} />
          <span>{norm.displayLabel || 'Buka Tautan Terkait'}</span>
        </button>
      );
    }

    return null;
  };

  const primaryCta = renderPrimaryCta();

  return (
    <div
      key={`desktop-notif-detail-${notification.id}`}
      id="desktop-notification-detail-view"
      className="catavor-inbox-scroll"
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: '1.35rem 1.6rem 1.75rem',
        backgroundColor: 'var(--bg-deep)'
      }}
    >
      <div style={{ maxWidth: '760px', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        {/* Inspector Top Meta Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
            paddingBottom: '0.85rem',
            borderBottom: '1px solid var(--border-light)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                padding: '0.2rem 0.58rem',
                borderRadius: '0.38rem',
                color: norm.categoryColor,
                backgroundColor: norm.categoryBg,
                border: `1px solid ${norm.categoryBorder}`
              }}
            >
              {norm.category}
            </span>
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '0.18rem 0.52rem',
                borderRadius: '999px',
                backgroundColor: !norm.read ? 'var(--primary)' : 'var(--bg-card)',
                color: !norm.read ? 'var(--on-primary, #ffffff)' : 'var(--text-muted)',
                border: !norm.read ? '1px solid var(--primary)' : '1px solid var(--border-light)'
              }}
            >
              {!norm.read ? 'Belum Dibaca' : 'Terbaca'}
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={12} />
              {norm.time}
            </span>
          </div>
          {renderTopUtilityActions()}
        </div>

        {/* Clean Reading Surface Card */}
        <article
          style={{
            padding: '1.45rem 1.6rem',
            borderRadius: '0.9rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-light)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.68rem',
                backgroundColor: norm.categoryBg,
                border: `1px solid ${norm.categoryBorder}`,
                color: norm.categoryColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '0.1rem'
              }}
            >
              {norm.isTicketNotif ? (
                <LifeBuoy size={18} />
              ) : norm.category === 'INVENTARIS' || norm.type === 'order' ? (
                <Package size={18} />
              ) : norm.category === 'PROMOSI' || norm.type === 'success' ? (
                <Sparkles size={18} />
              ) : norm.type === 'warning' ? (
                <AlertTriangle size={18} />
              ) : (
                <Bell size={18} />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2
                style={{
                  fontSize: '1.22rem',
                  fontWeight: 800,
                  margin: 0,
                  color: 'var(--text-primary)',
                  lineHeight: 1.35,
                  letterSpacing: '-0.01em'
                }}
              >
                {norm.title}
              </h2>
            </div>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border-light)',
              paddingTop: '1rem',
              fontSize: '0.9rem',
              color: 'var(--text-primary)',
              lineHeight: 1.75,
              wordBreak: 'break-word',
              maxWidth: '68ch'
            }}
          >
            <FormattedText text={bodyText || 'Tidak ada isi pesan tambahan untuk notifikasi ini.'} />
          </div>

          {adminNotes && (
            <div
              style={{
                marginTop: '0.25rem',
                padding: '0.85rem 1rem',
                borderRadius: '0.68rem',
                backgroundColor: 'var(--bg-card-hover)',
                borderLeft: '3px solid var(--primary)',
                borderTop: '1px solid var(--border-light)',
                borderRight: '1px solid var(--border-light)',
                borderBottom: '1px solid var(--border-light)'
              }}
            >
              <span
                style={{
                  display: 'block',
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: 'var(--text-muted)',
                  marginBottom: '0.25rem'
                }}
              >
                Catatan Tim Admin
              </span>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.55 }}>
                {adminNotes}
              </p>
            </div>
          )}

          {primaryCta && (
            <div
              style={{
                marginTop: '0.35rem',
                paddingTop: '1rem',
                borderTop: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '0.65rem',
                flexWrap: 'wrap'
              }}
            >
              {primaryCta}
            </div>
          )}
        </article>
      </div>
    </div>
  );
};

export default DesktopNotificationReadingPane;
