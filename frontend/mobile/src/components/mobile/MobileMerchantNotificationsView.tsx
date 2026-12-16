import { MerchantPageLoading } from '../../../../shared/navigation/MerchantPageBoundary';
import { Copy, ArrowRight, MessageSquare, Scale, Trash2, Bell, RefreshCw, Clock, Search, X, Loader, Edit3, ChevronRight, ExternalLink, ChevronDown } from 'lucide-react';
import { normalizeNotification, getMobileNotificationDescription } from '../../utils/notificationHelpers';
import { classifyMerchantNotificationBucket } from '../../../../shared/broadcast/notificationHelpers';
import { FormattedText } from '../FormattedText';
import React from 'react';
import type { NormalizedNotification } from '../../utils/notificationHelpers';
import '../../styles/mobileNotifications.css';

const destinations: Record<string, string> = {
  items: 'Kelola katalog', settings: 'Buka pengaturan', subscription: 'Lihat paket dan tagihan',
  help: 'Buka pusat bantuan', analytics: 'Lihat statistik', share: 'Bagikan katalog',
  articles: 'Buka artikel', policies: 'Lihat kebijakan', profile: 'Buka profil',
  audit_logs: 'Lihat log aktivitas', rbac: 'Kelola akses tim'
};

function cleanAction(label: string) {
  return label.replace(/\s*-+\s*$/, '').trim();
}

// Limit the structured view to known free onboarding messages. Other articles keep their original text.
function freeWelcome(item: NormalizedNotification['item']) {
  if (!String(item.id).startsWith('notif_welcome_') || item.category !== 'PANDUAN' ||
      item.title !== 'Selamat Datang di Catavor (Paket Gratis Terbatas)') return;
  const text = String(item.detail_content || item.detailContent || '');
  const quota = text.match(/(?:Kuota item: |Kapasitas Katalog: Maksimal )(\d+ item aktif|Tanpa Batas \(Unlimited\))/)?.[1];
  const photos = text.match(/hingga (\d+) foto/i)?.[1];
  if (!quota || !photos) return;
  return {
    title: 'Selamat datang di Catavor', quota, photos,
    summary: `Katalog Anda sudah aktif. Paket Gratis Terbatas mencakup ${quota} dengan optimasi foto otomatis.`
  };
}

function actionLabel(item: NormalizedNotification['item'], norm: NormalizedNotification) {
  if (item.action_enabled === false) return '';
  if (freeWelcome(item)) return destinations.items;
  if (norm.isTicketNotif) return norm.ticketRef ? 'Buka tiket' : destinations.help;
  if (norm.actionType === 'external_link' && norm.actionUrl) return cleanAction(norm.btnLabel) || 'Buka tautan';
  if (!Object.hasOwn(destinations, norm.subTab)) return '';
  return norm.settingsTab === 'domain' ? 'Atur domain' : destinations[norm.subTab];
}

function NoticeMeta({ item, norm, unread }: {
  item: NormalizedNotification['item'];
  norm: NormalizedNotification;
  unread?: boolean;
}) {
  const guide = norm.category === 'PANDUAN';
  return (
    <div className="notice-meta">
      {unread && <span className="notice-unread" role="img" aria-label="Belum dibaca" />}
      <span className="notice-category" style={guide ? undefined : { color: norm.categoryColor, background: norm.categoryBg }}>
        {norm.category}
      </span>
      <span className="notice-time">{item.timestamp || item.time || 'Baru saja'}</span>
      {(item.store_title || item.store_slug) && (
        <span className="notice-store">{item.store_title || `@${item.store_slug}`}</span>
      )}
    </div>
  );
}

export interface MobileMerchantNotificationsViewProps {
  ctx: Record<string, any>;
}

export const MobileMerchantNotificationsView: React.FC<MobileMerchantNotificationsViewProps> = ({ ctx }) => {
  const {
    adminSubTab,
    fetchNotificationsFromBackend,
    filteredNotifications,
    getStoreSlug,
    handleMarkAllAsRead,
    handleMarkAsRead,
    handleNavigateToTicketFromNotif,
    handleNotifFilterChange,
    handleOpenAppealTicket,
    handleOpenFixItem,
    handleSafeExternalRedirect,
    handleStartOrOpenAppeal,
    handleTrackNotifClick,
    isSuspendedAccountState,
    loadMoreNotifications,
    notifCategoryFilter,
    notifFilter,
    notifHasMore,
    notifInitialLoading,
    notifLoadingMore,
    notifPage,
    notifSearchQuery,
    notifSecurityCount,
    notifSentinelRef,
    notifSupportCount,
    notifBillingCount,
    notifSystemCount,
    notifications,
    parseModerationCase,
    readCount,
    selectedNotification,
    setAdminSubTab,
    setMobileSettingsTab,
    setNotifSearchQuery,
    setPendingNotifDelete,
    setSelectedNotification,
    settings,
    showToast,
    storeSlug,
    suspendedAppealInfo,
    tickets,
    totalNotificationsCount,
    unreadCount,
  } = ctx;

  function followAction(item: NormalizedNotification['item'], norm: NormalizedNotification) {
    const tab = freeWelcome(item) ? 'items' : norm.subTab;
    if (norm.isTicketNotif) {
      handleTrackNotifClick(item.id);
      handleNavigateToTicketFromNotif(item);
      return;
    }
    if (norm.actionType === 'external_link' && norm.actionUrl) {
      handleTrackNotifClick(item.id);
      handleSafeExternalRedirect(norm.actionUrl);
      return;
    }
    if (!Object.hasOwn(destinations, tab)) return;
    if ((settings.is_suspended || settings.dormancy_status === 'suspended') && tab !== 'help') {
      showToast('Aksi dinonaktifkan sementara karena toko sedang dibekukan.', 'error');
      return;
    }
    handleTrackNotifClick(item.id);
    setSelectedNotification(null);
    setAdminSubTab(tab);
    const section = tab === 'settings' ? norm.settingsTab : '';
    if (section) setMobileSettingsTab(section);
    const slug = storeSlug || getStoreSlug();
    if (slug) window.history.pushState({}, '', `/${slug}/admin/${tab}${section ? '/' + encodeURIComponent(section) : ''}`);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  return (
    <>
      {adminSubTab === 'notifications' && (
                                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.25rem' }}>
                                  {selectedNotification ? (
                                    /* ==========================================================
                                       VIEW 1: FULL-PAGE NOTIFICATION DETAIL (PAGE VIEW)
                                       ========================================================== */
                                    <div key={`mobile-notif-detail-${selectedNotification.id}`} id="mobile-notification-detail-view" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingBottom: '2.5rem' }}>
                                      {(() => {
                                        const modCase = parseModerationCase(selectedNotification);
                                        if (modCase.isModeration) {
                                          return (
                                            <div className="glass-panel" style={{
                                              padding: '1.25rem 1.15rem',
                                              borderRadius: '1rem',
                                              border: modCase.isRestored ? '1px solid rgba(16, 185, 129, 0.35)' : `1px solid ${modCase.statusColor}35`,
                                              background: modCase.isRestored
                                                ? 'radial-gradient(ellipse at top left, rgba(16, 185, 129, 0.12) 0%, var(--card-bg-gradient) 70%)'
                                                : 'var(--card-bg-gradient)',
                                              boxShadow: modCase.isRestored
                                                ? '0 8px 32px rgba(0, 0, 0, 0.3), 0 0 20px rgba(16, 185, 129, 0.15)'
                                                : `0 8px 32px rgba(0, 0, 0, 0.3), 0 0 1px ${modCase.statusColor}50`,
                                              display: 'flex',
                                              flexDirection: 'column',
                                              gap: '1.15rem'
                                            }}>
                                              {/* Incident or Recovery Header Banner */}
                                              {(() => {
                                                const singleStatusBadge = modCase.isRestored
                                                  ? (modCase.targetType === 'store' ? 'KATALOG RESMI DIPULIHKAN' : 'ITEM RESMI DIPULIHKAN')
                                                  : modCase.actionTaken === 'item_banned'
                                                    ? 'SANKSI FATAL (FINAL)'
                                                    : modCase.actionTaken === 'item_needs_fix'
                                                      ? 'PERLU PERBAIKAN ITEM'
                                                      : modCase.actionTaken === 'warning_issued'
                                                        ? 'PERINGATAN RESMI'
                                                        : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                          ? 'AKUN DINONAKTIFKAN'
                                                          : (modCase.statusBadge || 'KEAMANAN & KEPATUHAN');

                                                return (
                                                  <div style={{
                                                    padding: '1rem',
                                                    borderRadius: '0.85rem',
                                                    backgroundColor: modCase.isRestored ? 'rgba(16, 185, 129, 0.12)' : `${modCase.statusColor}12`,
                                                    border: modCase.isRestored ? '1px solid rgba(16, 185, 129, 0.32)' : `1px solid ${modCase.statusColor}35`
                                                  }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.45rem' }}>
                                                      <span style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '0.35rem',
                                                        padding: '0.2rem 0.6rem',
                                                        borderRadius: '999px',
                                                        fontSize: '0.68rem',
                                                        fontWeight: 800,
                                                        letterSpacing: '0.04em',
                                                        textTransform: 'uppercase',
                                                        backgroundColor: modCase.isRestored ? 'rgba(16, 185, 129, 0.18)' : `${modCase.statusColor}25`,
                                                        color: modCase.isRestored ? '#10b981' : modCase.statusColor,
                                                        border: modCase.isRestored ? '1px solid rgba(16, 185, 129, 0.4)' : `1px solid ${modCase.statusColor}45`
                                                      }}>
                                                        <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: modCase.isRestored ? '#10b981' : modCase.statusColor, boxShadow: `0 0 8px ${modCase.isRestored ? '#10b981' : modCase.statusColor}` }} />
                                                        {singleStatusBadge}
                                                      </span>
                                                    </div>
                                                    <h2 style={{
                                                      fontSize: '1.12rem',
                                                      fontWeight: 800,
                                                      color: 'var(--text-primary)',
                                                      margin: 0,
                                                      lineHeight: 1.35
                                                    }}>
                                                      {selectedNotification.title}
                                                    </h2>
                                                  </div>
                                                );
                                              })()}

                                              {/* Metadata Reference Strip */}
                                              <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                flexWrap: 'wrap',
                                                gap: '0.6rem',
                                                padding: '0.65rem 0.85rem',
                                                borderRadius: '0.65rem',
                                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                                border: '1px solid var(--border-light)',
                                                fontSize: '0.75rem'
                                              }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                                                  <span>No. Kasus:</span>
                                                  <strong style={{ color: 'var(--primary)', letterSpacing: '0.02em' }}>#{modCase.reportNumber || 'RPT-MODERASI'}</strong>
                                                  {modCase.reportNumber && (
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        navigator.clipboard?.writeText(modCase.reportNumber);
                                                        showToast(`Nomor kasus #${modCase.reportNumber} disalin ke clipboard.`, 'success');
                                                      }}
                                                      title="Salin Nomor Kasus"
                                                      style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        padding: '0.15rem',
                                                        color: 'var(--text-secondary)',
                                                        cursor: 'pointer',
                                                        display: 'inline-flex',
                                                        alignItems: 'center'
                                                      }}
                                                    >
                                                      <Copy size={13} />
                                                    </button>
                                                  )}
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)' }}>
                                                  <span>{modCase.issuedDateStr}</span>
                                                </div>
                                              </div>

                                              {/* Incident Breakdown Matrix (2x2 Structured Grid) */}
                                              <div style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                                gap: '0.75rem'
                                              }}>
                                                <div style={{
                                                  padding: '0.85rem',
                                                  borderRadius: '0.75rem',
                                                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                                                  border: '1px solid var(--border-light)'
                                                }}>
                                                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '0.35rem' }}>
                                                    <span>Entitas Terdampak</span>
                                                  </div>
                                                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)', wordBreak: 'break-word', lineHeight: 1.35 }}>
                                                    {(modCase.targetName || 'Item Terkait').replace(/\*\*/g, '').replace(/^["'*]+|["'*]+$/g, '').trim()}
                                                  </div>
                                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                                                    Tipe: {modCase.targetType === 'store' ? 'Profil Katalog' : 'Item Katalog'}
                                                    {modCase.actionTaken === 'warning_issued' && (
                                                      <strong style={{ color: '#f59e0b', marginLeft: '0.3rem' }}>â€¢ Tetap Aktif</strong>
                                                    )}
                                                    {modCase.actionTaken === 'item_banned' && (
                                                      <strong style={{ color: '#ef4444', marginLeft: '0.3rem' }}>â€¢ Dihapus</strong>
                                                    )}
                                                  </div>
                                                </div>

                                                <div style={{
                                                  padding: '0.85rem',
                                                  borderRadius: '0.75rem',
                                                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                                                  border: '1px solid var(--border-light)'
                                                }}>
                                                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '0.35rem' }}>
                                                    <span>{modCase.isRestored ? 'Kategori Evaluasi' : modCase.actionTaken === 'warning_issued' ? 'Kategori Dugaan Pelanggaran' : 'Kategori Pelanggaran'}</span>
                                                  </div>
                                                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: modCase.isRestored ? '#10b981' : modCase.actionTaken === 'item_banned' ? '#ef4444' : '#f59e0b', wordBreak: 'break-word', lineHeight: 1.35 }}>
                                                    {modCase.isRestored ? 'Pemulihan Akses Penuh' : (modCase.reason || '').replace(/\*\*/g, '').replace(/^\*+|\*+$/g, '').trim()}
                                                  </div>
                                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                                                    {modCase.isRestored ? 'Status Kepatuhan Terverifikasi' : modCase.actionTaken === 'warning_issued' ? 'Evaluasi Pembinaan Kepatuhan Konten' : modCase.actionTaken === 'item_banned' ? 'Pelanggaran Fatal Kebijakan Komunitas' : 'Standar Kebijakan Platform'}
                                                  </div>
                                                </div>

                                                <div style={{
                                                  padding: '0.85rem',
                                                  borderRadius: '0.75rem',
                                                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                                                  border: '1px solid var(--border-light)'
                                                }}>
                                                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '0.35rem' }}>
                                                    <span>Status Visibilitas</span>
                                                  </div>
                                                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: (modCase.isRestored || modCase.actionTaken === 'warning_issued') ? '#10b981' : modCase.statusColor, wordBreak: 'break-word', lineHeight: 1.35 }}>
                                                    {modCase.isRestored
                                                      ? 'Aktif & Pulih Penuh'
                                                      : modCase.actionTaken === 'warning_issued'
                                                        ? 'Tetap Aktif di Etalase'
                                                        : modCase.actionTaken === 'item_banned'
                                                          ? 'Dihapus Permanen'
                                                          : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                            ? 'Dinonaktifkan Permanen'
                                                            : modCase.actionTaken === 'catalog_suspended'
                                                              ? 'Operasional Ditangguhkan'
                                                              : 'Disembunyikan (Takedown)'}
                                                  </div>
                                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                                                    {modCase.isRestored
                                                      ? 'Akses etalase publik dan pesanan aktif'
                                                      : modCase.actionTaken === 'warning_issued'
                                                        ? 'Item tetap tampil & dapat diakses publik normal'
                                                        : modCase.actionTaken === 'item_banned'
                                                          ? 'Dihapus dari inventaris & kuota dipulihkan'
                                                          : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                            ? 'Akses akun & seluruh item ditutup'
                                                            : 'Akses etalase publik dinonaktifkan'}
                                                  </div>
                                                </div>

                                                <div style={{
                                                  padding: '0.85rem',
                                                  borderRadius: '0.75rem',
                                                  backgroundColor: 'rgba(255, 255, 255, 0.02)',
                                                  border: '1px solid var(--border-light)'
                                                }}>
                                                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '0.35rem' }}>
                                                    <span>{modCase.isRestored ? 'Status Berkas' : modCase.actionTaken === 'warning_issued' ? 'Tipe Tindakan & Sanksi' : 'Hak Banding & Sanksi'}</span>
                                                  </div>
                                                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: modCase.isRestored ? '#10b981' : modCase.actionTaken === 'warning_issued' ? '#f59e0b' : modCase.actionTaken === 'item_banned' ? '#ef4444' : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned') ? '#991b1b' : modCase.isAppealEligible ? '#10b981' : 'var(--text-muted)', wordBreak: 'break-word', lineHeight: 1.35 }}>
                                                    {modCase.isRestored
                                                      ? 'Selesai & Tertutup'
                                                      : modCase.actionTaken === 'warning_issued'
                                                        ? 'Peringatan Keras (Tanpa Sanksi)'
                                                        : modCase.actionTaken === 'item_banned'
                                                          ? 'Keputusan Final (Dihapus)'
                                                          : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                            ? 'Permanen (Ditutup)'
                                                            : modCase.actionTaken === 'item_needs_fix'
                                                              ? 'Perbaikan Mandiri'
                                                              : modCase.isAppealEligible
                                                                ? `Tersedia (${modCase.daysRemainingForAppeal || 30} Hari)`
                                                                : 'Tidak Tersedia'}
                                                  </div>
                                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                                                    {modCase.isRestored
                                                      ? 'Sanksi telah dicabut secara resmi'
                                                      : modCase.actionTaken === 'warning_issued'
                                                        ? 'Tidak ada suspend atau pemblokiran item'
                                                        : modCase.actionTaken === 'item_banned'
                                                          ? 'Kuota item & kuota storage katalog langsung dipulihkan (0 byte)'
                                                          : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                            ? 'Akun & seluruh item dinonaktifkan permanen'
                                                            : modCase.actionTaken === 'item_needs_fix'
                                                              ? 'Koreksi foto/deskripsi di menu inventaris'
                                                              : modCase.isAppealEligible ? 'SLA Evaluasi: < 24 Jam Kerja' : 'Keputusan penegakan bersifat final'}
                                                  </div>
                                                </div>
                                              </div>

                                              {/* Examiner Verified Findings Callout Box */}
                                              <div style={{
                                                padding: '1.05rem',
                                                borderRadius: '0.85rem',
                                                backgroundColor: modCase.isRestored ? 'rgba(16, 185, 129, 0.05)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? 'rgba(245, 158, 11, 0.05)' : 'rgba(244, 63, 94, 0.05)',
                                                borderLeft: modCase.isRestored ? '4px solid #10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '4px solid #f59e0b' : '4px solid #f43f5e',
                                                borderTop: `1px solid ${modCase.isRestored ? 'rgba(16, 185, 129, 0.25)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? 'rgba(245, 158, 11, 0.25)' : 'rgba(244, 63, 94, 0.2)'}`,
                                                borderRight: `1px solid ${modCase.isRestored ? 'rgba(16, 185, 129, 0.25)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? 'rgba(245, 158, 11, 0.25)' : 'rgba(244, 63, 94, 0.2)'}`,
                                                borderBottom: `1px solid ${modCase.isRestored ? 'rgba(16, 185, 129, 0.25)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? 'rgba(245, 158, 11, 0.25)' : 'rgba(244, 63, 94, 0.2)'}`,
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.6rem'
                                              }}>
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                                                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: modCase.isRestored ? '#10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '#f59e0b' : '#f43f5e' }}>
                                                    <span>{modCase.isRestored ? 'Pernyataan Resmi Pemulihan & Catatan Kepatuhan' : modCase.actionTaken === 'warning_issued' ? 'Catatan Resmi Peringatan Kepatuhan Konten' : 'Temuan Audit & Catatan Resmi Tim Trust & Safety'}</span>
                                                  </div>
                                                  <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-secondary)', padding: '0.15rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(255,255,255,0.06)' }}>
                                                    {modCase.isRestored ? 'Pemulihan Terverifikasi' : 'Audit Terverifikasi'}
                                                  </span>
                                                </div>
                                                <div style={{
                                                  fontSize: '0.88rem',
                                                  color: 'var(--text-primary)',
                                                  lineHeight: 1.6,
                                                  fontStyle: 'italic',
                                                  padding: '0.5rem 0.75rem',
                                                  borderRadius: '0.5rem',
                                                  backgroundColor: 'rgba(0,0,0,0.2)'
                                                }}>
                                                  "{(modCase.notes || '').replace(/\*\*(.*?)\*\*/g, '$1') || (
                                                    modCase.isRestored
                                                      ? 'Penangguhan operasional resmi dicabut. Seluruh akses katalog dan manajemen profil katalog Anda telah dipulihkan secara penuh.'
                                                      : modCase.actionTaken === 'item_banned'
                                                        ? 'Item katalog diblokir secara permanen dan dihapus dari inventaris katalog karena pelanggaran fatal pedoman platform / komoditas terlarang.'
                                                        : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                          ? 'Akses akun pemilik dan seluruh profil katalog dinonaktifkan secara permanen karena pelanggaran berat terhadap standar integritas komunitas.'
                                                          : modCase.actionTaken === 'item_needs_fix'
                                                            ? 'Item katalog disembunyikan sementara dari etalase publik untuk perbaikan mandiri data item oleh merchant.'
                                                            : modCase.actionTaken === 'item_locked'
                                                              ? 'Item katalog dinonaktifkan dan dikunci sementara sehubungan dengan dugaan komoditas keras. Merchant berhak mengajukan banding resmi kepatuhan.'
                                                              : modCase.actionTaken === 'catalog_suspended'
                                                                ? 'Operasional profil katalog ditangguhkan sementara sehubungan dengan proses evaluasi kepatuhan.'
                                                                : modCase.actionTaken === 'warning_issued'
                                                                  ? 'Peringatan kepatuhan konten diterbitkan sebagai teguran resmi. Status operasional item dan etalase profil katalog tetap aktif normal.'
                                                                  : 'Penonaktifan sementara atas dasar kepatuhan kebijakan katalog dan perlindungan ekosistem belanja.'
                                                  )}"
                                                </div>
                                                <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', margin: 0 }}>
                                                  {modCase.isRestored
                                                    ? 'Catatan ini diterbitkan oleh Tim Kepatuhan Catavor sebagai konfirmasi resmi status aktif profil katalog.'
                                                    : modCase.actionTaken === 'item_banned'
                                                      ? 'Sesuai Standar Komunitas Catavor & Regulasi Komoditas Terlarang UU ITE, pemblokiran dan penghapusan item ini bersifat final. Profil katalog tetap beroperasi normal untuk item lainnya.'
                                                      : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                                        ? 'Sesuai Standar Integritas Komunitas Catavor, sanksi pemblokiran tingkat akun ini berdampak pada seluruh item katalog dan bersifat final.'
                                                        : modCase.actionTaken === 'item_needs_fix'
                                                          ? 'Item disembunyikan sementara dari etalase publik agar Anda dapat mengoreksi data item di menu inventaris.'
                                                          : 'Catatan ini diterbitkan berdasarkan hasil evaluasi terhadap laporan kepatuhan yang masuk ke sistem.'}
                                                </p>
                                              </div>

                                              {/* Right to Appeal or Restoration Guide */}
                                              {modCase.isRestored ? (
                                                <div style={{
                                                  padding: '1rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'rgba(16, 185, 129, 0.05)',
                                                  border: '1px solid rgba(16, 185, 129, 0.25)',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.45rem'
                                                }}>
                                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#10b981' }}>
                                                    <span>Informasi Operasional Pasca-Pemulihan</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                                    Profil katalog Anda telah sepenuhnya dipulihkan. Pengunjung umum kini dapat kembali mengakses tautan profil publik dan melakukan pemesanan via WhatsApp seperti biasa. Pastikan untuk selalu mematuhi pedoman komunitas Catavor.
                                                  </p>
                                                </div>
                                              ) : modCase.actionTaken === 'item_banned' ? (
                                                <div style={{
                                                  padding: '1rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'rgba(239, 68, 68, 0.05)',
                                                  border: '1px solid rgba(239, 68, 68, 0.25)',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.45rem'
                                                }}>
                                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#ef4444' }}>
                                                    <span>Status Pemblokiran Item Katalog (Keputusan Final)</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                                    Item katalog ini telah diblokir secara permanen dan dihapus dari inventaris katalog Anda. Sanksi ini berlaku khusus pada item terkait, sedangkan profil katalog Anda tetap beroperasi normal untuk item lainnya. Kuota inventaris dan beban kuota storage katalog telah langsung dipulihkan kembali (0 byte). Sesuai Kebijakan Platform & UU ITE, sanksi pemblokiran atas komoditas yang dilarang bersifat tetap dan tidak tersedia opsi sanggahan banding.
                                                  </p>
                                                </div>
                                              ) : modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned' ? (
                                                <div style={{
                                                  padding: '1rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'rgba(153, 27, 27, 0.08)',
                                                  border: '1px solid rgba(153, 27, 27, 0.3)',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.45rem'
                                                }}>
                                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#dc2626' }}>
                                                    <span>Status Penonaktifan Akun & Seluruh Item (Keputusan Final)</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                                    Profil katalog, akun pengelola, dan seluruh item katalog terkait telah dinonaktifkan secara permanen dari ekosistem platform Catavor karena pelanggaran berat terhadap pedoman komunitas. Keputusan sanksi ini bersifat final dan tidak lagi dibuka pengajuan banding.
                                                  </p>
                                                </div>
                                              ) : modCase.actionTaken === 'item_needs_fix' ? (
                                                <div style={{
                                                  padding: '1rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'rgba(245, 158, 11, 0.06)',
                                                  border: '1px solid rgba(245, 158, 11, 0.25)',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.45rem'
                                                }}>
                                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f59e0b' }}>
                                                    <span>Panduan Perbaikan Mandiri Item Katalog</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                                    Item disembunyikan sementara dari etalase publik agar Anda dapat mengoreksi foto, deskripsi, harga, atau dokumen legalitas. Buka formulir edit item di menu Inventaris, lalu tekan tombol "Simpan & Ajukan Tinjauan Ulang" untuk dievaluasi oleh Tim Kepatuhan dalam 1x24 jam kerja.
                                                  </p>
                                                </div>
                                              ) : modCase.actionTaken === 'warning_issued' ? (
                                                <div style={{
                                                  padding: '1rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'rgba(245, 158, 11, 0.06)',
                                                  border: '1px solid rgba(245, 158, 11, 0.25)',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.45rem'
                                                }}>
                                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f59e0b' }}>
                                                    <span>Pemberitahuan Peringatan Kepatuhan Resmi</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                                    Status operasional profil katalog dan seluruh item Anda tetap aktif normal. Mohon pelajari catatan penguji dan lakukan peninjauan mandiri terhadap atribut konten agar senantiasa selaras dengan pedoman komunitas Catavor.
                                                  </p>
                                                </div>
                                              ) : (
                                                <div style={{
                                                  padding: '1rem',
                                                  borderRadius: '0.85rem',
                                                  backgroundColor: 'rgba(59, 130, 246, 0.05)',
                                                  border: '1px solid rgba(59, 130, 246, 0.2)',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '0.45rem'
                                                }}>
                                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#3b82f6' }}>
                                                    <span>Prosedur Pengajuan Banding Kepatuhan (Right to Appeal)</span>
                                                  </div>
                                                  <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                                                    Platform Catavor berkomitmen menjaga iklim usaha yang adil dan transparan. Jika Anda memiliki bukti bahwa item telah sesuai standar regulasi atau telah melakukan koreksi data, silakan ajukan banding resmi. Tim Kepatuhan Senior akan meninjau ulang permohonan Anda secara prioritas.
                                                  </p>
                                                </div>
                                              )}

                                              {/* Case Sheet Actions */}
                                              <div style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '0.75rem',
                                                paddingTop: '0.5rem',
                                                borderTop: '1px solid var(--border-light)'
                                              }}>
                                                {modCase.isRestored ? (
                                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                    <div style={{
                                                      padding: '0.85rem 1rem',
                                                      borderRadius: '0.75rem',
                                                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                                      border: '1px solid rgba(16, 185, 129, 0.35)',
                                                      color: '#10b981',
                                                      fontSize: '0.8rem',
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      gap: '0.5rem',
                                                      lineHeight: 1.45
                                                    }}>
                                                      <span>
                                                        Pemulihan selesai. Berkas pengawasan ditutup dan etalase katalog aktif normal.
                                                      </span>
                                                    </div>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        setSelectedNotification(null);
                                                        const slug = storeSlug || getStoreSlug();
                                                        if (slug) {
                                                          window.location.href = `/${slug}/admin`;
                                                        }
                                                      }}
                                                      style={{
                                                        padding: '0.85rem 1.25rem',
                                                        borderRadius: '0.75rem',
                                                        fontSize: '0.88rem',
                                                        fontWeight: 800,
                                                        cursor: 'pointer',
                                                        border: 'none',
                                                        backgroundColor: '#047857',
                                                        color: '#ffffff',
                                                        boxShadow: '0 4px 16px rgba(4, 120, 87, 0.35)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.55rem',
                                                        width: '100%',
                                                        transition: 'all 0.2s ease'
                                                      }}
                                                    >
                                                      <span>Ke Dashboard</span>
                                                      <ArrowRight size={15} />
                                                    </button>
                                                  </div>
                                                ) : !modCase.isAppealEligible ? (
                                                  modCase.actionTaken === 'item_banned' ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                      <div style={{
                                                        padding: '0.85rem 1rem',
                                                        borderRadius: '0.75rem',
                                                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                                        border: '1px solid rgba(239, 68, 68, 0.25)',
                                                        color: '#ef4444',
                                                        fontSize: '0.8rem',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '0.5rem',
                                                        lineHeight: 1.45
                                                      }}>
                                                        <span>
                                                          Item katalog ini telah dihapus dari inventaris katalog. Kuota &amp; kuota storage katalog telah dipulihkan. Keputusan bersifat final tanpa opsi pengajuan banding.
                                                        </span>
                                                      </div>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedNotification(null);
                                                          setAdminSubTab('items');
                                                          const slug = storeSlug || getStoreSlug();
                                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                                                        }}
                                                        style={{
                                                          padding: '0.85rem 1.25rem',
                                                          borderRadius: '0.75rem',
                                                          fontSize: '0.88rem',
                                                          fontWeight: 800,
                                                          cursor: 'pointer',
                                                          border: '1px solid var(--border-light)',
                                                          backgroundColor: 'var(--bg-card)',
                                                          color: 'var(--text-primary)',
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.55rem',
                                                          width: '100%'
                                                        }}
                                                      >
                                                        <span>Buka Inventaris Item</span>
                                                      </button>
                                                    </div>
                                                  ) : modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned' ? (
                                                    <div style={{
                                                      padding: '0.85rem 1rem',
                                                      borderRadius: '0.75rem',
                                                      backgroundColor: 'rgba(153, 27, 27, 0.12)',
                                                      border: '1px solid rgba(153, 27, 27, 0.35)',
                                                      color: '#f87171',
                                                      fontSize: '0.8rem',
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      gap: '0.5rem',
                                                      lineHeight: 1.45
                                                    }}>
                                                      <span>
                                                        Akun dan seluruh item katalog telah ditangguhkan secara permanen. Pengajuan banding tidak lagi dibuka.
                                                      </span>
                                                    </div>
                                                  ) : modCase.actionTaken === 'item_needs_fix' ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleOpenFixItem(selectedNotification)}
                                                        style={{
                                                          padding: '0.85rem 1.25rem',
                                                          borderRadius: '0.75rem',
                                                          fontSize: '0.88rem',
                                                          fontWeight: 800,
                                                          cursor: 'pointer',
                                                          border: '1px solid rgba(180, 83, 9, 0.6)',
                                                          backgroundColor: '#b45309',
                                                          color: '#ffffff',
                                                          boxShadow: '0 4px 18px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3)',
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.55rem',
                                                          width: '100%',
                                                          textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)',
                                                          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                                                        }}
                                                      >
                                                        <span>Perbaiki Item Sekarang</span>
                                                        <ArrowRight size={15} style={{ strokeWidth: 2.2 }} />
                                                      </button>
                                                    </div>
                                                  ) : modCase.actionTaken === 'warning_issued' ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedNotification(null);
                                                          setAdminSubTab('items');
                                                          const slug = storeSlug || getStoreSlug();
                                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                                                        }}
                                                        style={{
                                                          padding: '0.85rem 1.25rem',
                                                          borderRadius: '0.75rem',
                                                          fontSize: '0.88rem',
                                                          fontWeight: 800,
                                                          cursor: 'pointer',
                                                          border: 'none',
                                                          backgroundColor: 'var(--primary)',
                                                          color: 'var(--on-primary, #ffffff)',
                                                          boxShadow: '0 4px 16px var(--primary-glow)',
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.55rem',
                                                          width: '100%',
                                                          transition: 'all 0.2s ease'
                                                        }}
                                                      >
                                                        <span>Tinjau Item di Inventaris</span>
                                                        <ArrowRight size={15} />
                                                      </button>
                                                    </div>
                                                  ) : (
                                                    <div style={{
                                                      padding: '0.85rem 1rem',
                                                      borderRadius: '0.75rem',
                                                      backgroundColor: 'rgba(153, 27, 27, 0.12)',
                                                      border: '1px solid rgba(153, 27, 27, 0.35)',
                                                      color: '#f87171',
                                                      fontSize: '0.8rem',
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      gap: '0.5rem',
                                                      lineHeight: 1.45
                                                    }}>
                                                      <span>
                                                        Masa tenggang banding 30 hari telah berakhir. Akses pengajuan banding otomatis ditutup.
                                                      </span>
                                                    </div>
                                                  )
                                                ) : null}

                                                {modCase.isAppealEligible && (() => {
                                                  const activeAppeal = isSuspendedAccountState
                                                    ? suspendedAppealInfo.activeAppeal
                                                    : tickets.find((t: any) =>
                                                      (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
                                                      t.status !== 'closed' && t.status !== 'resolved'
                                                    );

                                                  const handleClick = () => {
                                                    if (isSuspendedAccountState) {
                                                      handleStartOrOpenAppeal();
                                                    } else {
                                                      handleOpenAppealTicket(selectedNotification);
                                                    }
                                                  };

                                                  if (activeAppeal) {
                                                    return (
                                                      <button
                                                        type="button"
                                                        className="btn-primary"
                                                        onClick={handleClick}
                                                        style={{
                                                          padding: '0.85rem 1.25rem',
                                                          borderRadius: '0.75rem',
                                                          fontSize: '0.88rem',
                                                          fontWeight: 800,
                                                          cursor: 'pointer',
                                                          border: 'none',
                                                          backgroundColor: 'var(--primary)',
                                                          color: 'var(--on-primary, #ffffff)',
                                                          boxShadow: '0 4px 16px var(--primary-glow)',
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.55rem',
                                                          width: '100%',
                                                          transition: 'all 0.2s ease'
                                                        }}
                                                      >
                                                        <span>Buka Obrolan Banding</span>
                                                        <ArrowRight size={15} />
                                                      </button>
                                                    );
                                                  }

                                                  return (
                                                    <button
                                                      type="button"
                                                      className="btn-primary"
                                                      onClick={handleClick}
                                                      style={{
                                                        padding: '0.85rem 1.25rem',
                                                        borderRadius: '0.75rem',
                                                        fontSize: '0.88rem',
                                                        fontWeight: 800,
                                                        cursor: 'pointer',
                                                        border: 'none',
                                                        backgroundColor: 'var(--primary)',
                                                        color: 'var(--on-primary, #ffffff)',
                                                        boxShadow: '0 4px 16px var(--primary-glow)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.55rem',
                                                        width: '100%',
                                                        transition: 'all 0.2s ease'
                                                      }}
                                                    >
                                                      <span>Ajukan Banding Kepatuhan</span>
                                                      <ArrowRight size={15} />
                                                    </button>
                                                  );
                                                })()}
                                              </div>
                                            </div>
                                          );
                                        }

                                        // Standard Editorial Notification View
                                        const norm = normalizeNotification(selectedNotification);
                                        const welcome = freeWelcome(selectedNotification);
                                        const destination = actionLabel(selectedNotification, norm);
                                        const body = norm.detailContent.trim();
                                        const lead = norm.message.trim();
                                        return (
                                          <div className="merchant-notice notice-detail">
                                            <NoticeMeta item={selectedNotification} norm={norm} />
                                            <h2>{welcome?.title || selectedNotification.title}</h2>
                                            {welcome ? (
                                              <>
                                                <p>Katalog Anda sudah aktif. Tambahkan item pertama agar pelanggan bisa melihatnya di etalase.</p>
                                                <section className="notice-plan">
                                                  <h3>Ringkasan paket</h3>
                                                  <dl>
                                                    <dt>Paket</dt><dd>Gratis Terbatas</dd>
                                                    <dt>Kuota item</dt><dd>{welcome.quota}</dd>
                                                    <dt>Foto per item</dt><dd>Hingga {welcome.photos} foto</dd>
                                                    <dt>Optimasi foto</dt><dd>WebP otomatis</dd>
                                                  </dl>
                                                </section>
                                                <section>
                                                  <h3>Langkah selanjutnya</h3>
                                                  <ol>
                                                    <li>Lengkapi kontak dan jam operasional toko.</li>
                                                    <li>Tambahkan item pertama beserta fotonya.</li>
                                                    <li>Bagikan tautan katalog kepada pelanggan.</li>
                                                  </ol>
                                                </section>
                                              </>
                                            ) : body && lead && !body.includes(lead) && (
                                              <p>{lead.replace(/\*\*(.*?)\*\*/g, '$1')}</p>
                                            )}
                                            {!welcome && <div className="notice-body">
                                              <FormattedText
                                                text={norm.detailContent.trim() || norm.message}
                                                onNavigate={(targetPath) => {
                                                  const cleanPath = targetPath.startsWith('/') ? targetPath.substring(1) : targetPath;
                                                  const slug = getStoreSlug();
                                                  if (['items', 'settings', 'subscription', 'help', 'analytics', 'share'].includes(cleanPath)) {
                                                    setSelectedNotification(null);
                                                    setAdminSubTab(cleanPath as any);
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/${cleanPath}`);
                                                  } else if (cleanPath.startsWith('admin/')) {
                                                    const sub = cleanPath.replace('admin/', '');
                                                    setSelectedNotification(null);
                                                    setAdminSubTab(sub as any);
                                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/${sub}`);
                                                  } else if (slug && cleanPath.startsWith(`${slug}/admin/`)) {
                                                    const sub = cleanPath.replace(`${slug}/admin/`, '');
                                                    setSelectedNotification(null);
                                                    setAdminSubTab(sub as any);
                                                    window.history.pushState({}, '', `/${slug}/admin/${sub}`);
                                                  } else {
                                                    if (targetPath.startsWith('/')) {
                                                      window.history.pushState({}, '', targetPath);
                                                      window.dispatchEvent(new PopStateEvent('popstate'));
                                                    } else {
                                                      window.location.href = targetPath;
                                                    }
                                                  }
                                                }}
                                              />
                                            </div>}

                                            {/* Action Section & Dedicated Bottom Footer */}
                                            {(() => {

                                              const isSuspensionNotif = selectedNotification.id === 'system_suspended_notice' ||
                                                (selectedNotification.category || '').toUpperCase() === 'KEPATUHAN' ||
                                                (selectedNotification.title || '').toLowerCase().includes('dibekukan') ||
                                                (selectedNotification.title || '').toLowerCase().includes('suspend');

                                              const activeAppeal = tickets.find((t: any) =>
                                                (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
                                                t.status !== 'closed' && t.status !== 'resolved'
                                              ) || (tickets.length > 0 ? tickets[0] : null);

                                              if (isSuspensionNotif) {
                                                const effectiveAppeal = suspendedAppealInfo.activeAppeal || activeAppeal;
                                                return (
                                                  <div style={{
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '0.75rem',
                                                    marginTop: '0.5rem',
                                                    paddingTop: '1.15rem',
                                                    borderTop: '1px solid var(--border-light)'
                                                  }}>
                                                    {effectiveAppeal ? (
                                                      <button
                                                        type="button"
                                                        className="btn-primary"
                                                        onClick={() => {
                                                          setSelectedNotification(null);
                                                          handleStartOrOpenAppeal();
                                                        }}
                                                        style={{
                                                          padding: '0.85rem 1.25rem',
                                                          borderRadius: '0.75rem',
                                                          fontSize: '0.9rem',
                                                          fontWeight: 800,
                                                          cursor: 'pointer',
                                                          boxShadow: '0 4px 14px var(--primary-glow)',
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.45rem',
                                                          width: '100%'
                                                        }}
                                                      >
                                                        <MessageSquare size={16} />
                                                        <span>Buka Obrolan Banding</span>
                                                        <ArrowRight size={15} />
                                                      </button>
                                                    ) : (
                                                      <button
                                                        type="button"
                                                        className="btn-primary"
                                                        onClick={() => {
                                                          setSelectedNotification(null);
                                                          handleStartOrOpenAppeal();
                                                        }}
                                                        style={{
                                                          padding: '0.85rem 1.25rem',
                                                          borderRadius: '0.75rem',
                                                          fontSize: '0.9rem',
                                                          fontWeight: 800,
                                                          cursor: 'pointer',
                                                          boxShadow: '0 4px 14px var(--primary-glow)',
                                                          display: 'flex',
                                                          alignItems: 'center',
                                                          justifyContent: 'center',
                                                          gap: '0.45rem',
                                                          width: '100%'
                                                        }}
                                                      >
                                                        <Scale size={16} />
                                                        <span>Ajukan Banding Kepatuhan</span>
                                                        <ArrowRight size={15} />
                                                      </button>
                                                    )}

                                                    <button
                                                      type="button"
                                                      className="btn-secondary"
                                                      onClick={() => {
                                                        setSelectedNotification(null);
                                                        const slug = getStoreSlug();
                                                        if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications`);
                                                      }}
                                                      style={{
                                                        minHeight: '44px',
                                                        padding: '0.7rem 1rem',
                                                        borderRadius: '0.75rem',
                                                        fontSize: '0.84rem',
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                        width: '100%',
                                                        textAlign: 'center',
                                                        border: '1px solid var(--border-light)',
                                                        backgroundColor: 'rgba(255, 255, 255, 0.04)'
                                                      }}
                                                    >
                                                      Tutup
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => setPendingNotifDelete({ kind: 'single', id: selectedNotification.id, title: selectedNotification.title })}
                                                      style={{
                                                        minHeight: '44px',
                                                        padding: '0.7rem 1rem',
                                                        borderRadius: '0.75rem',
                                                        fontSize: '0.84rem',
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                        width: '100%',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '0.4rem',
                                                        border: '1px solid rgba(239, 68, 68, 0.3)',
                                                        backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                                        color: '#ef4444'
                                                      }}
                                                    >
                                                      <Trash2 size={15} />
                                                      <span>Abaikan Notifikasi</span>
                                                    </button>
                                                  </div>
                                                );
                                              }

                                              return (
                                                <div className="notice-footer">
                                                  {destination && (
                                                    <button type="button" className="btn-primary" onClick={() => followAction(selectedNotification, norm)}>
                                                      {destination}
                                                      {norm.actionType === 'external_link' ? <ExternalLink size={16} /> : <ArrowRight size={16} />}
                                                    </button>
                                                  )}
                                                  <button type="button" className="notice-remove"
                                                    onClick={() => setPendingNotifDelete({ kind: 'single', id: selectedNotification.id, title: selectedNotification.title })}>
                                                    <Trash2 size={15} /> Abaikan notifikasi
                                                  </button>
                                                </div>
                                              );
                                            })()}
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  ) : (
                                    /* ==========================================================
                                       VIEW 2: NOTIFICATIONS LIST FEED (CLEAN LUXURY LAYOUT)
                                       ========================================================== */
                                    <div key="mobile-notif-list-view" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                      {/* Top Summary & Accumulation Widget (30-Day Window) */}
                                      <div className="glass-panel" style={{
                                        padding: '1rem 1.15rem',
                                        borderRadius: '1rem',
                                        border: '1px solid var(--border-light)',
                                        background: 'var(--card-bg-gradient)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.85rem',
                                        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)'
                                      }}>
                                        {/* Header Row with Icon, Title, and Refresh Button */}
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                            <div style={{
                                              width: '36px',
                                              height: '36px',
                                              borderRadius: '0.65rem',
                                              backgroundColor: 'var(--primary-glow)',
                                              border: '1px solid var(--primary)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              color: 'var(--primary)',
                                              flexShrink: 0
                                            }}>
                                              <Bell size={18} />
                                            </div>
                                            <div>
                                              <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                                                Pusat Notifikasi &amp; Aktivitas
                                              </h3>
                                              <p style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0 0' }}>
                                                Akumulasi riwayat pesan 30 hari terakhir
                                              </p>
                                            </div>
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() => fetchNotificationsFromBackend(1, false)}
                                            disabled={notifInitialLoading}
                                            className="btn-secondary"
                                            style={{
                                              minHeight: '44px',
                                              padding: '0.45rem 0.75rem',
                                              fontSize: '0.74rem',
                                              display: 'flex',
                                              alignItems: 'center',
                                              gap: '0.3rem',
                                              cursor: 'pointer',
                                              borderRadius: '0.5rem'
                                            }}
                                          >
                                            <RefreshCw size={12} className={notifInitialLoading ? 'animate-spin' : ''} />
                                            <span>Segarkan</span>
                                          </button>
                                        </div>

                                        {/* 3 Metrics Clean Grid: Total Masuk, Belum Dibaca, Terbaca (Informative KPI Readout Only) */}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                                          <div
                                            style={{
                                              backgroundColor: 'var(--bg-deep)',
                                              padding: '0.6rem 0.45rem',
                                              borderRadius: '0.65rem',
                                              border: '1px solid var(--border-light)',
                                              textAlign: 'center'
                                            }}
                                          >
                                            <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)', display: 'block', fontWeight: 700 }}>
                                              Total Masuk
                                            </span>
                                            <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                                              {totalNotificationsCount}
                                            </strong>
                                          </div>

                                          <div
                                            style={{
                                              backgroundColor: 'var(--bg-deep)',
                                              padding: '0.6rem 0.45rem',
                                              borderRadius: '0.65rem',
                                              border: '1px solid var(--border-light)',
                                              textAlign: 'center'
                                            }}
                                          >
                                            <span style={{ fontSize: '0.64rem', color: unreadCount > 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-secondary)', display: 'block', fontWeight: 700 }}>
                                              Belum Dibaca
                                            </span>
                                            <strong style={{ fontSize: '1.05rem', color: unreadCount > 0 ? 'var(--status-danger-text, #b91c1c)' : 'var(--text-primary)', fontWeight: 800 }}>
                                              {unreadCount}
                                            </strong>
                                          </div>

                                          <div style={{
                                            backgroundColor: 'var(--bg-deep)',
                                            padding: '0.6rem 0.45rem',
                                            borderRadius: '0.65rem',
                                            border: '1px solid var(--border-light)',
                                            textAlign: 'center'
                                          }}>
                                            <span style={{ fontSize: '0.64rem', color: 'var(--status-success-text, #047857)', display: 'block', fontWeight: 700 }}>
                                              Terbaca
                                            </span>
                                            <strong style={{ fontSize: '1.05rem', color: 'var(--status-success-text, #047857)', fontWeight: 800 }}>
                                              {readCount}
                                            </strong>
                                          </div>
                                        </div>

                                        {/* Live Synchronizer Banner: Explains current count vs accumulated count */}
                                        <div style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          backgroundColor: 'var(--primary-glow)',
                                          padding: '0.45rem 0.75rem',
                                          borderRadius: '0.55rem',
                                          border: '1px solid var(--border-light)',
                                          fontSize: '0.72rem',
                                          flexWrap: 'wrap',
                                          gap: '0.35rem'
                                        }}>
                                          <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                            <Clock size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                            <span>Status Tampilan:</span>
                                          </span>
                                          <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                                            {notifHasMore
                                              ? `Menampilkan ${filteredNotifications.length} dari ${(notifFilter === 'unread' || notifCategoryFilter === 'unread')
                                                ? unreadCount
                                                : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                                  ? readCount
                                                  : notifCategoryFilter === 'security'
                                                    ? notifSecurityCount
                                                    : notifCategoryFilter === 'support'
                                                      ? notifSupportCount
                                                      : notifCategoryFilter === 'billing'
                                                        ? notifBillingCount
                                                        : notifCategoryFilter === 'system'
                                                          ? notifSystemCount
                                                          : totalNotificationsCount
                                              } notifikasi (Gulir atau klik untuk memuat lainnya)`
                                              : `Menampilkan seluruh ${filteredNotifications.length} notifikasi aktif (30 hari terakhir)`
                                            }
                                          </span>
                                        </div>
                                      </div>

                                      {/* Search Bar & Quick Filter Chips */}
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                                        {/* Search Bar */}
                                        <div style={{ position: 'relative', width: '100%' }}>
                                          <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                          <input
                                            type="text"
                                            aria-label="Cari notifikasi"
                                            placeholder="Cari notifikasi..."
                                            value={notifSearchQuery}
                                            onChange={(e) => setNotifSearchQuery(e.target.value)}
                                            style={{
                                              width: '100%',
                                              minHeight: '44px',
                                              padding: '0.55rem 2rem 0.55rem 2.2rem',
                                              borderRadius: '0.65rem',
                                              border: '1px solid var(--border-light)',
                                              background: 'var(--bg-deep)',
                                              color: 'var(--text-primary)',
                                              fontSize: '0.78rem',
                                              outline: 'none',
                                              boxSizing: 'border-box'
                                            }}
                                          />
                                          {notifSearchQuery && (
                                            <button
                                              type="button"
                                              aria-label="Hapus pencarian notifikasi"
                                              onClick={() => setNotifSearchQuery('')}
                                              style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0.2rem' }}
                                            >
                                              <X size={14} />
                                            </button>
                                          )}
                                        </div>

                                        {/* Action Bar / High-Contrast Filter Tabs */}
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', overflowX: 'auto', paddingBottom: '2px', WebkitOverflowScrolling: 'touch' }}>
                                            {(() => {
                                              const trimmedSearch = notifSearchQuery.trim().toLowerCase();
                                              const searchMatched = trimmedSearch
                                                ? notifications.filter((n: any) =>
                                                    (n.title && n.title.toLowerCase().includes(trimmedSearch)) ||
                                                    (n.message && n.message.toLowerCase().includes(trimmedSearch)) ||
                                                    (n.category && n.category.toLowerCase().includes(trimmedSearch)) ||
                                                    (n.store_title && n.store_title.toLowerCase().includes(trimmedSearch)) ||
                                                    (n.store_slug && n.store_slug.toLowerCase().includes(trimmedSearch))
                                                  )
                                                : null;
                                              const tabAllCount = searchMatched ? searchMatched.length : totalNotificationsCount;
                                              const tabUnreadCount = searchMatched ? searchMatched.filter((n: any) => !n.read).length : unreadCount;
                                              const tabReadCount = searchMatched ? searchMatched.filter((n: any) => Boolean(n.read)).length : readCount;
                                              const tabSecurityCount = searchMatched ? searchMatched.filter((n: any) => classifyMerchantNotificationBucket(n) === 'security').length : notifSecurityCount;
                                              const tabSupportCount = searchMatched ? searchMatched.filter((n: any) => classifyMerchantNotificationBucket(n) === 'support').length : notifSupportCount;
                                              const tabBillingCount = searchMatched ? searchMatched.filter((n: any) => classifyMerchantNotificationBucket(n) === 'billing').length : notifBillingCount;
                                              const tabSystemCount = searchMatched ? searchMatched.filter((n: any) => classifyMerchantNotificationBucket(n) === 'system').length : notifSystemCount;
                                              return [
                                                { id: 'all', label: 'Semua', count: tabAllCount },
                                                { id: 'unread', label: 'Belum Dibaca', count: tabUnreadCount, badgeColor: '#ef4444', badgeText: 'var(--status-danger-text, #b91c1c)' },
                                                { id: 'security', label: 'Keamanan', count: tabSecurityCount, badgeColor: '#f43f5e', badgeText: 'var(--status-danger-text, #b91c1c)' },
                                                { id: 'support', label: 'Bantuan', count: tabSupportCount, badgeColor: '#0284c7', badgeText: 'var(--status-info-text, #0369a1)' },
                                                { id: 'billing', label: 'Tagihan', count: tabBillingCount, badgeColor: '#b45309', badgeText: 'var(--status-warning-text, #b45309)' },
                                                { id: 'system', label: 'Info & Panduan', count: tabSystemCount },
                                                { id: 'read', label: 'Terbaca', count: tabReadCount, badgeColor: '#10b981', badgeText: 'var(--status-success-text, #065f46)' }
                                              ];
                                            })().map((tab) => {
                                              const isActive = (tab.id === 'all' && notifFilter === 'all' && notifCategoryFilter === 'all') ||
                                                (tab.id === 'unread' && (notifFilter === 'unread' || notifCategoryFilter === 'unread')) ||
                                                (tab.id === 'read' && (notifFilter === 'read' || notifCategoryFilter === 'read')) ||
                                                (tab.id === notifCategoryFilter && tab.id !== 'all' && tab.id !== 'unread' && tab.id !== 'read');
                                              return (
                                                <button
                                                  key={tab.id}
                                                  type="button"
                                                  onClick={() => handleNotifFilterChange(tab.id as any)}
                                                  style={{
                                                    minHeight: '44px',
                                                    padding: '0.45rem 0.78rem',
                                                    borderRadius: '9999px',
                                                    fontSize: '0.72rem',
                                                    fontWeight: 800,
                                                    border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                                    backgroundColor: isActive ? 'var(--primary)' : 'var(--bg-deep)',
                                                    color: isActive ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)',
                                                    boxShadow: isActive ? '0 2px 8px var(--primary-glow)' : 'none',
                                                    cursor: 'pointer',
                                                    whiteSpace: 'nowrap',
                                                    transition: 'all 0.15s ease',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.35rem'
                                                  }}
                                                >
                                                  <span>{tab.label}</span>
                                                  <span style={{
                                                    fontSize: '0.66rem',
                                                    padding: '0.08rem 0.35rem',
                                                    borderRadius: '999px',
                                                    backgroundColor: isActive ? 'rgba(15, 23, 42, 0.18)' : (tab.badgeColor ? `${tab.badgeColor}22` : 'rgba(148, 163, 184, 0.14)'),
                                                    color: isActive ? 'var(--on-primary, #ffffff)' : (tab.badgeText || 'var(--text-secondary)')
                                                  }}>
                                                    {tab.count}
                                                  </span>
                                                </button>
                                              );
                                            })}
                                          </div>

                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0, marginLeft: 'auto' }}>
                                            {unreadCount > 0 && (
                                              <button
                                                type="button"
                                                onClick={handleMarkAllAsRead}
                                                style={{
                                                  minHeight: '44px',
                                                  padding: '0 0.4rem',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  fontSize: '0.74rem',
                                                  fontWeight: 800,
                                                  color: 'var(--primary)',
                                                  background: 'none',
                                                  border: 'none',
                                                  cursor: 'pointer',
                                                  whiteSpace: 'nowrap'
                                                }}
                                              >
                                                Tandai Dibaca
                                              </button>
                                            )}
                                            {notifications.some((n: any) => n.read) && (
                                              <button
                                                type="button"
                                                onClick={() => setPendingNotifDelete({ kind: 'clear_read', readCount: notifications.filter((n: any) => n.read).length })}
                                                style={{
                                                  minHeight: '44px',
                                                  padding: '0 0.4rem',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  fontSize: '0.74rem',
                                                  fontWeight: 700,
                                                  color: 'var(--text-secondary)',
                                                  background: 'none',
                                                  border: 'none',
                                                  cursor: 'pointer',
                                                  whiteSpace: 'nowrap'
                                                }}
                                                title="Bersihkan riwayat notifikasi yang sudah dibaca"
                                              >
                                                Hapus Terbaca
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      </div>

                                      {/* Notifications List */}
                                      {notifInitialLoading && notifications.length === 0 ? (
                                        <MerchantPageLoading />
                                      ) : filteredNotifications.length === 0 ? (
                                        notifSearchQuery.trim() ? (
                                          <div className="glass-panel" style={{ padding: '2.5rem 1.25rem', textAlign: 'center', borderRadius: '1rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient)' }}>
                                            <div style={{ width: '42px', height: '42px', borderRadius: '50%', backgroundColor: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border-light)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem' }}>
                                              <Search size={20} style={{ color: 'var(--text-secondary)' }} />
                                            </div>
                                            <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>Tidak Ditemukan Notifikasi yang Cocok</h4>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0 0 0.85rem 0' }}>Tidak ada riwayat yang cocok dengan "<strong>{notifSearchQuery}</strong>".</p>
                                            <button
                                              type="button"
                                              onClick={() => setNotifSearchQuery('')}
                                              style={{
                                                padding: '0.4rem 0.95rem',
                                                borderRadius: '0.6rem',
                                                backgroundColor: 'var(--primary)',
                                                color: 'var(--on-primary, #ffffff)',
                                                border: 'none',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                cursor: 'pointer'
                                              }}
                                            >
                                              Hapus Pencarian
                                            </button>
                                          </div>
                                        ) : (
                                          <div className="glass-panel" style={{ padding: '3rem 1.5rem', textAlign: 'center', borderRadius: '1rem', border: '1px solid var(--border-light)', background: 'var(--card-bg-gradient)' }}>
                                            <Bell size={36} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                                            <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                                              {(notifFilter === 'unread' || notifCategoryFilter === 'unread')
                                                ? 'Tidak Ada Notifikasi Belum Dibaca'
                                                : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                                  ? 'Belum Ada Notifikasi Terbaca'
                                                  : 'Tidak Ada Notifikasi'}
                                            </h4>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>
                                              {(notifFilter === 'unread' || notifCategoryFilter === 'unread')
                                                ? 'Semua pemberitahuan Anda sudah dibaca.'
                                                : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                                  ? 'Notifikasi yang sudah Anda buka atau tandai dibaca akan tampil di sini.'
                                                  : 'Semua pembaruan dan notifikasi aktivitas akan tampil di sini.'}
                                            </p>
                                          </div>
                                        )
                                      ) : (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                          {filteredNotifications.map((item: any) => {
                                            const norm = normalizeNotification(item);

                                            const isBannedNotif = norm.modCase?.actionTaken === 'item_banned' ||
                                              norm.modCase?.actionTaken === 'account_banned' ||
                                              norm.modCase?.actionTaken === 'catalog_banned' ||
                                              (item.type as any) === 'danger' ||
                                              (item.category || '').toUpperCase() === 'BAHAYA' ||
                                              (item.category || '').toUpperCase() === 'DANGER';
                                            const welcome = freeWelcome(item);
                                            const description = welcome?.summary || getMobileNotificationDescription(item, norm.modCase);
                                            const fix = norm.modCase?.actionTaken === 'item_needs_fix';
                                            const appeal = norm.isModerationNotif && norm.modCase.isAppealEligible;
                                            const quickAction = fix || appeal;
                                            const label = norm.hasDetailArticle ? 'Lihat detail' : cleanAction(norm.displayLabel);
                                            const compact = norm.hasDetailArticle && !isBannedNotif && !norm.isModerationNotif &&
                                              item.type !== 'warning' && classifyMerchantNotificationBucket(item) === 'system' &&
                                              !/tenggat|batas waktu|berakhir|kedaluwarsa|jatuh tempo/i.test(item.title + ' ' + description);

                                            function openNotification() {
                                              handleMarkAsRead(item.id);
                                              if (norm.hasDetailArticle) {
                                                setSelectedNotification(item);
                                                const slug = getStoreSlug();
                                                if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications?id=${encodeURIComponent(item.id)}`);
                                                window.scrollTo({ top: 0, behavior: 'instant' });
                                              } else if (norm.displayType) {
                                                followAction(item, norm);
                                              }
                                            }

                                            return (
                                              <article key={item.id} className="merchant-notice" data-critical={isBannedNotif}>
                                                <NoticeMeta item={item} norm={norm} unread={!item.read} />
                                                <button type="button" className="notice-dismiss" aria-label={`Abaikan notifikasi ${item.title}`}
                                                  onClick={() => setPendingNotifDelete({ kind: 'single', id: item.id, title: item.title })}>
                                                  <Trash2 size={16} strokeWidth={1.65} />
                                                </button>
                                                <h3>
                                                  <button className="notice-open" type="button" onClick={openNotification}>
                                                    {welcome?.title || item.title}
                                                  </button>
                                                </h3>
                                                {description && <p className={compact ? 'notice-excerpt' : undefined}>{description}</p>}
                                                {norm.modCase?.notes && !description.includes(norm.modCase.notes) &&
                                                  !norm.modCase.notes.startsWith('Ditemukan ketidaksesuaian kebijakan') && (
                                                    <p><strong>Catatan admin</strong> {norm.modCase.notes}</p>
                                                  )}
                                                {quickAction ? (
                                                  <button type="button" className="notice-action" onClick={() => {
                                                    handleMarkAsRead(item.id);
                                                    if (fix) handleOpenFixItem(item);
                                                    else handleOpenAppealTicket(item);
                                                  }}>
                                                    {fix ? <Edit3 size={15} /> : <Scale size={15} />}
                                                    {fix ? 'Perbaiki item' : 'Ajukan banding'}
                                                  </button>
                                                ) : label && (
                                                  <span className="notice-action" aria-hidden="true">
                                                    {label}
                                                    {norm.isExternal ? <ExternalLink size={14} /> : <ChevronRight size={15} />}
                                                  </span>
                                                )}
                                              </article>
                                            );
                                          })}

                                          {/* Infinite Scroll Bottom Loader with Micro-Card */}
                                          {notifLoadingMore && (
                                            <div style={{
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'space-between',
                                              padding: '0.75rem 1rem',
                                              borderRadius: '0.75rem',
                                              border: '1px solid var(--border-light)',
                                              background: 'var(--card-bg-gradient)',
                                              boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                                              marginTop: '0.15rem'
                                            }}>
                                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                                <Loader size={14} className="animate-spin" style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>Memuat lebih banyak...</span>
                                              </div>
                                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Hal {notifPage + 1}</span>
                                            </div>
                                          )}

                                          {/* Sentinel element to trigger next page load */}
                                          <div ref={notifSentinelRef} style={{ height: '20px', width: '100%', pointerEvents: 'none' }} />

                                          {/* Fallback Manual Load More Button if more notifications exist */}
                                          {notifHasMore && !notifLoadingMore && filteredNotifications.length > 0 && (
                                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.65rem', marginBottom: '0.45rem' }}>
                                              <button
                                                type="button"
                                                onClick={loadMoreNotifications}
                                                style={{
                                                  padding: '0.45rem 1rem',
                                                  borderRadius: '0.6rem',
                                                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                                  border: '1px solid var(--border-light)',
                                                  color: 'var(--primary)',
                                                  fontSize: '0.74rem',
                                                  fontWeight: 700,
                                                  cursor: 'pointer',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  gap: '0.4rem',
                                                  transition: 'all 0.15s ease'
                                                }}
                                              >
                                                <ChevronDown size={13} />
                                                <span>Muat Notifikasi Lainnya ({filteredNotifications.length} dari {
                                                  (notifFilter === 'unread' || notifCategoryFilter === 'unread')
                                                    ? unreadCount
                                                    : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                                      ? readCount
                                                      : notifCategoryFilter === 'security'
                                                        ? notifSecurityCount
                                                        : notifCategoryFilter === 'support'
                                                          ? notifSupportCount
                                                          : notifCategoryFilter === 'billing'
                                                            ? notifBillingCount
                                                            : notifCategoryFilter === 'system'
                                                              ? notifSystemCount
                                                              : totalNotificationsCount
                                                } termuat)</span>
                                              </button>
                                            </div>
                                          )}

                                          {/* End of list banner: ONLY displayed when all notifications have been loaded */}
                                          {!notifHasMore && filteredNotifications.length > 0 && (
                                            <div style={{
                                              marginTop: '0.75rem',
                                              marginBottom: '0.5rem',
                                              padding: '0.75rem 0.9rem',
                                              borderRadius: '0.75rem',
                                              backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                              border: '1px dashed var(--border-light)',
                                              display: 'flex',
                                              alignItems: 'center',
                                              gap: '0.6rem',
                                              color: 'var(--text-muted)',
                                              fontSize: '0.72rem',
                                              lineHeight: 1.45,
                                              textAlign: 'left'
                                            }}>
                                              <Clock size={15} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                                              <span>Seluruh riwayat notifikasi aktif 30 hari terakhir telah ditampilkan ({filteredNotifications.length} notifikasi). Sistem secara otomatis mengarsipkan aktivitas lama untuk menjaga performa akun.</span>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
    </>
  );
};

export default MobileMerchantNotificationsView;
