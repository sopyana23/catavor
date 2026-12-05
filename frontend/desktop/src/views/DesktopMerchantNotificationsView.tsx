import React from 'react';
import { FormattedText } from '../components/FormattedText';
import { normalizeNotification } from '../utils/notificationHelpers';
import { AlertTriangle, ArrowRight, BadgeCheck, Bell, CheckCircle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, Copy, ExternalLink, Eye, FileText, Layers, LifeBuoy, Loader, Lock, MessageSquare, Package, PackageCheck, RefreshCw, Scale, Search, ShieldAlert, Sparkles, Trash2, Wrench, X } from 'lucide-react';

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

export const DesktopMerchantNotificationsView: React.FC<DesktopMerchantNotificationsViewProps> = ({
  extractTicketFromNotif,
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
  return (
    (
                <div className="glass-panel animate-fade-in" style={{ padding: '1.75rem', borderRadius: '1.1rem', border: '1px solid var(--border-light)' }}>
                  {selectedNotificationDetail ? (() => {
                    const modCase = parseModerationCase(selectedNotificationDetail);
                    if (modCase.isModeration) {
                      return (
                        <div key={`desktop-notif-detail-mod-${selectedNotificationDetail.id}`} id="desktop-notification-detail-view" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                          {/* Top Back Navigation Bar */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => handleClearSelectedNotification(true)}
                              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 1rem', borderRadius: '0.65rem', fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              <ChevronLeft size={16} />
                              <span>Kembali ke Daftar Notifikasi</span>
                            </button>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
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
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                {modCase.issuedDateStr}
                              </span>
                            </div>
                          </div>

                          {/* Desktop Case Sheet Container - Sleek Professional Document Layout */}
                          <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '1.25rem'
                          }}>
                            {/* Incident or Recovery Header Banner */}
                            <div style={{
                              padding: '1.25rem 1.5rem',
                              borderRadius: '0.85rem',
                              background: modCase.isRestored 
                                ? 'rgba(16, 185, 129, 0.08)' 
                                : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix')
                                ? 'rgba(245, 158, 11, 0.08)'
                                : modCase.actionTaken === 'item_banned' 
                                ? 'rgba(239, 68, 68, 0.08)' 
                                : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned') 
                                ? 'rgba(153, 27, 27, 0.1)' 
                                : 'rgba(244, 63, 94, 0.08)',
                              border: modCase.isRestored 
                                ? '1px solid rgba(16, 185, 129, 0.25)' 
                                : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix')
                                ? '1px solid rgba(245, 158, 11, 0.3)'
                                : modCase.actionTaken === 'item_banned' 
                                ? '1px solid rgba(239, 68, 68, 0.28)' 
                                : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned') 
                                ? '1px solid rgba(153, 27, 27, 0.35)' 
                                : '1px solid rgba(244, 63, 94, 0.22)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '1.25rem'
                            }}>
                              <div style={{
                                width: '46px',
                                height: '46px',
                                borderRadius: '0.75rem',
                                backgroundColor: modCase.isRestored 
                                  ? 'rgba(16, 185, 129, 0.15)' 
                                  : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix')
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : 'rgba(239, 68, 68, 0.15)',
                                border: modCase.isRestored 
                                  ? '1px solid rgba(16, 185, 129, 0.35)' 
                                  : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix')
                                  ? '1px solid rgba(245, 158, 11, 0.35)'
                                  : '1px solid rgba(239, 68, 68, 0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                color: modCase.isRestored ? '#10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '#f59e0b' : '#ef4444'
                              }}>
                                {modCase.isRestored ? (
                                  <CheckCircle2 size={24} style={{ strokeWidth: 2.3 }} />
                                ) : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? (
                                  <AlertTriangle size={24} style={{ strokeWidth: 2.3 }} />
                                ) : modCase.actionTaken === 'item_banned' ? (
                                  <Trash2 size={24} style={{ strokeWidth: 2.3 }} />
                                ) : (
                                  <ShieldAlert size={24} style={{ strokeWidth: 2.3 }} />
                                )}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em',
                                    color: modCase.isRestored ? '#10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '#f59e0b' : '#ef4444',
                                    backgroundColor: modCase.isRestored ? 'rgba(16, 185, 129, 0.12)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? 'rgba(245, 158, 11, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                                    border: modCase.isRestored ? '1px solid rgba(16, 185, 129, 0.25)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '1px solid rgba(245, 158, 11, 0.28)' : '1px solid rgba(239, 68, 68, 0.28)',
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '0.35rem'
                                  }}>
                                    {modCase.isRestored 
                                      ? 'Trust & Safety • Surat Resmi Pemulihan Operasional' 
                                      : modCase.actionTaken === 'warning_issued'
                                      ? 'Trust & Safety • Surat Resmi Peringatan Kepatuhan'
                                      : modCase.actionTaken === 'item_needs_fix'
                                      ? 'Trust & Safety • Pemberitahuan Penyesuaian Data Item'
                                      : modCase.actionTaken === 'item_banned'
                                      ? 'Trust & Safety • Surat Resmi Pemblokiran & Penghapusan Item (Final)'
                                      : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                      ? 'Trust & Safety • Surat Resmi Penonaktifan Permanen Akun (Final)'
                                      : 'Trust & Safety • Lembar Kasus Kepatuhan'}
                                  </span>
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: 'var(--text-secondary)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem'
                                  }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: modCase.statusColor, boxShadow: `0 0 6px ${modCase.statusColor}` }} />
                                    Status: {modCase.statusBadge}
                                  </span>
                                </div>
                                <h2 style={{
                                  fontSize: '1.35rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  margin: '0 0 0.35rem 0',
                                  lineHeight: 1.3
                                }}>
                                  {selectedNotificationDetail.title}
                                </h2>
                                <p style={{
                                  fontSize: '0.84rem',
                                  color: 'var(--text-secondary)',
                                  margin: 0,
                                  lineHeight: 1.55
                                }}>
                                  {modCase.isRestored 
                                    ? 'Pemberitahuan resmi pencabutan sanksi penangguhan operasional. Seluruh layanan profil katalog dan etalase publik toko Anda telah aktif normal.'
                                    : modCase.actionTaken === 'warning_issued'
                                    ? 'Pemberitahuan resmi pembinaan kepatuhan pedoman komunitas Catavor. Status operasional katalog dan item Anda tetap aktif.'
                                    : modCase.actionTaken === 'item_needs_fix'
                                    ? 'Pemberitahuan resmi kesempatan penyesuaian data item katalog. Anda dapat memperbarui data atribut item dan mengajukan peninjauan kembali.'
                                    : modCase.actionTaken === 'item_banned'
                                    ? 'Pemberitahuan resmi penetapan sanksi fatal dan penghapusan permanen item katalog dari inventaris toko. Kuota inventaris dan beban penyimpanan toko Anda telah dipulihkan. Keputusan bersifat tetap tanpa hak pengajuan banding.'
                                    : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                    ? 'Pemberitahuan resmi penutupan permanen akun toko dan seluruh item katalog. Keputusan bersifat tetap tanpa hak pengajuan banding.'
                                    : 'Pemberitahuan resmi hasil audit penegakan kepatuhan ekosistem pasar Catavor. Data di bawah ini bersifat valid dan tercatat dalam sistem audit integritas platform.'}
                                </p>
                              </div>
                            </div>

                            {/* Case Reference Strip */}
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '0.75rem 1.15rem',
                              borderRadius: '0.75rem',
                              backgroundColor: 'var(--bg-card-hover)',
                              border: '1px solid var(--border-light)',
                              flexWrap: 'wrap',
                              gap: '0.85rem'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <FileText size={15} color="var(--primary)" />
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>ID Berkas Resmi:</span>
                                <span style={{
                                  fontFamily: 'monospace',
                                  fontSize: '0.86rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  backgroundColor: 'var(--bg-card)',
                                  padding: '0.15rem 0.55rem',
                                  borderRadius: '0.35rem',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  #{modCase.reportNumber || 'RPT-MODERASI'}
                                </span>
                                {modCase.reportNumber && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigator.clipboard?.writeText(modCase.reportNumber);
                                      showToast(`Nomor berkas #${modCase.reportNumber} disalin!`);
                                    }}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      color: 'var(--text-muted)',
                                      cursor: 'pointer',
                                      padding: '0.2rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      transition: 'color 0.15s ease'
                                    }}
                                    title="Salin Nomor Berkas"
                                  >
                                    <Copy size={13} />
                                  </button>
                                )}
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                <span>Tanggal Terbit: <strong style={{ color: 'var(--text-primary)' }}>{modCase.issuedDateStr}</strong></span>
                                <span>Kategori: <strong style={{ color: modCase.isRestored ? '#10b981' : modCase.actionTaken === 'item_banned' ? '#ef4444' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '#f59e0b' : 'var(--text-primary)' }}>
                                  {modCase.isRestored ? 'Pemulihan Layanan' : modCase.actionTaken === 'warning_issued' ? 'Peringatan Resmi Kepatuhan' : modCase.actionTaken === 'item_needs_fix' ? 'Penyesuaian Data Item' : modCase.actionTaken === 'item_banned' ? 'Sanksi Fatal Kepatuhan (Item)' : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned') ? 'Sanksi Fatal Akun & Seluruh Item' : 'Audit Moderasi Katalog'}
                                </strong></span>
                              </div>
                            </div>

                            {/* 4-Column Structured Metric Cards */}
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                              gap: '0.85rem'
                            }}>
                              {/* Card 1: Entitas */}
                              <div style={{
                                padding: '1rem 1.15rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'var(--bg-card-hover)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.35rem'
                              }}>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Entitas Terkait
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <Package size={16} color={modCase.isRestored ? '#10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '#f59e0b' : modCase.actionTaken === 'item_banned' ? '#ef4444' : 'var(--primary)'} style={{ flexShrink: 0 }} />
                                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                                    {(modCase.targetName || 'Profil Katalog').replace(/\*\*/g, '').replace(/^["'*]+|["'*]+$/g, '').trim()}
                                  </span>
                                </div>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  Tipe: {modCase.targetType === 'store' ? 'Profil Katalog Publik' : 'Item Katalog'}
                                  {modCase.actionTaken === 'warning_issued' && (
                                    <strong style={{ color: '#f59e0b', marginLeft: '0.35rem' }}>• Status Item Tetap Aktif</strong>
                                  )}
                                  {modCase.actionTaken === 'item_banned' && (
                                    <strong style={{ color: '#ef4444', marginLeft: '0.35rem' }}>• Dihapus dari Inventaris</strong>
                                  )}
                                </span>
                              </div>

                              {/* Card 2: Pelanggaran / Status Peninjauan */}
                              <div style={{
                                padding: '1rem 1.15rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'var(--bg-card-hover)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.35rem'
                              }}>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  {modCase.isRestored ? 'Status Evaluasi' : modCase.actionTaken === 'warning_issued' ? 'Kategori Dugaan Pelanggaran' : 'Kategori Pelanggaran'}
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {modCase.isRestored ? (
                                    <CheckCircle size={16} color="#10b981" style={{ flexShrink: 0 }} />
                                  ) : modCase.actionTaken === 'item_banned' ? (
                                    <AlertTriangle size={16} color="#ef4444" style={{ flexShrink: 0 }} />
                                  ) : (
                                    <AlertTriangle size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
                                  )}
                                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: modCase.isRestored ? '#10b981' : modCase.actionTaken === 'item_banned' ? '#ef4444' : 'var(--text-primary)', wordBreak: 'break-word' }}>
                                    {modCase.isRestored ? 'Lulus Kepatuhan & Dipulihkan' : (modCase.reason || '').replace(/\*\*/g, '').replace(/^\*+|\*+$/g, '').trim()}
                                  </span>
                                </div>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  {modCase.isRestored ? 'Verifikasi Berkas Selesai' : modCase.actionTaken === 'warning_issued' ? 'Evaluasi Pembinaan Kepatuhan Konten' : modCase.actionTaken === 'item_banned' ? 'Pelanggaran Fatal Kebijakan Komunitas' : 'Kepatuhan Regulasi & Komunitas'}
                                </span>
                              </div>

                              {/* Card 3: Status Visibilitas */}
                              <div style={{
                                padding: '1rem 1.15rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'var(--bg-card-hover)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.35rem'
                              }}>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  Status Visibilitas
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {modCase.isRestored ? (
                                    <Eye size={16} color="#10b981" style={{ flexShrink: 0 }} />
                                  ) : modCase.actionTaken === 'warning_issued' ? (
                                    <Eye size={16} color="#10b981" style={{ flexShrink: 0 }} />
                                  ) : modCase.actionTaken === 'item_banned' ? (
                                    <Lock size={16} color="#ef4444" style={{ flexShrink: 0 }} />
                                  ) : (
                                    <Lock size={16} color={modCase.statusColor} style={{ flexShrink: 0 }} />
                                  )}
                                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: (modCase.isRestored || modCase.actionTaken === 'warning_issued') ? '#10b981' : modCase.statusColor }}>
                                    {modCase.isRestored ? 'Aktif & Terbuka Publik' : modCase.actionTaken === 'warning_issued' ? 'Tetap Aktif di Etalase' : modCase.actionTaken === 'item_banned' ? 'Dihapus Permanen (Takedown)' : modCase.statusBadge}
                                  </span>
                                </div>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  {modCase.isRestored 
                                    ? 'Dapat Diakses Seluruh Pengunjung' 
                                    : modCase.actionTaken === 'warning_issued'
                                    ? 'Item tetap tampil & dapat diakses publik normal'
                                    : modCase.actionTaken === 'item_banned'
                                    ? 'Dihapus dari inventaris & kuota item dipulihkan'
                                    : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                    ? 'Akses akun & seluruh item ditutup permanen'
                                    : 'Disembunyikan dari Publik'}
                                </span>
                              </div>

                              {/* Card 4: Hak Banding / Kanal Transaksi */}
                              <div style={{
                                padding: '1rem 1.15rem',
                                borderRadius: '0.75rem',
                                backgroundColor: 'var(--bg-card-hover)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.35rem'
                              }}>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  {modCase.isRestored ? 'Kanal Transaksi & Fitur' : modCase.actionTaken === 'warning_issued' ? 'Tipe Tindakan & Sanksi' : 'Hak Banding & Status Sanksi'}
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {modCase.isRestored ? (
                                    <Sparkles size={16} color="#10b981" style={{ flexShrink: 0 }} />
                                  ) : modCase.actionTaken === 'warning_issued' ? (
                                    <AlertTriangle size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
                                  ) : modCase.actionTaken === 'item_banned' ? (
                                    <ShieldAlert size={16} color="#ef4444" style={{ flexShrink: 0 }} />
                                  ) : modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned' ? (
                                    <ShieldAlert size={16} color="#991b1b" style={{ flexShrink: 0 }} />
                                  ) : (
                                    <Scale size={16} color={modCase.isAppealEligible ? '#10b981' : 'var(--text-muted)'} style={{ flexShrink: 0 }} />
                                  )}
                                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: modCase.isRestored ? '#10b981' : modCase.actionTaken === 'warning_issued' ? '#f59e0b' : modCase.actionTaken === 'item_banned' ? '#ef4444' : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned') ? '#991b1b' : (modCase.isAppealEligible ? '#10b981' : 'var(--text-muted)') }}>
                                    {modCase.isRestored 
                                      ? 'Normal & Berfungsi Penuh' 
                                      : modCase.actionTaken === 'warning_issued'
                                      ? 'Peringatan Keras (Tanpa Sanksi)'
                                      : modCase.actionTaken === 'item_banned' 
                                      ? 'Keputusan Final (Item Dihapus)' 
                                      : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                      ? 'Keputusan Final (Permanen)'
                                      : modCase.actionTaken === 'item_needs_fix'
                                      ? 'Perbaikan Mandiri di Inventaris'
                                      : (modCase.isAppealEligible ? 'Terbuka & Dijamin' : 'Tidak Tersedia')}
                                  </span>
                                </div>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  {modCase.isRestored 
                                    ? 'Etalase Publik & Katalog Aktif' 
                                    : modCase.actionTaken === 'warning_issued'
                                    ? 'Tidak ada suspend atau pemblokiran item'
                                    : modCase.actionTaken === 'item_banned'
                                    ? 'Beban kuota item & storage katalog langsung dipulihkan (0 byte)'
                                    : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                    ? 'Akun & seluruh item dinonaktifkan permanen'
                                    : modCase.actionTaken === 'item_needs_fix'
                                    ? 'Tersedia 30 hari untuk perbaikan mandiri'
                                    : (modCase.isAppealEligible ? 'SLA evaluasi: < 24 jam kerja' : 'Keputusan penegakan bersifat final')}
                                </span>
                              </div>
                            </div>

                            {/* Verified Examiner Findings Callout Box - High Contrast & Crisp Hierarchy */}
                            <div style={{
                              padding: '1.25rem 1.4rem',
                              borderRadius: '0.85rem',
                              backgroundColor: modCase.isRestored ? 'rgba(16, 185, 129, 0.05)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? 'rgba(245, 158, 11, 0.05)' : 'rgba(244, 63, 94, 0.05)',
                              border: modCase.isRestored ? '1px solid rgba(16, 185, 129, 0.22)' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '1px solid rgba(245, 158, 11, 0.22)' : '1px solid rgba(244, 63, 94, 0.22)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.75rem'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                <BadgeCheck size={18} color={modCase.isRestored ? '#10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '#f59e0b' : 'var(--primary)'} />
                                <span style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  {modCase.isRestored ? 'Pernyataan Resmi Pemulihan & Catatan Kepatuhan' : modCase.actionTaken === 'warning_issued' ? 'Catatan Resmi Peringatan Kepatuhan Konten' : 'Temuan Audit & Catatan Resmi Tim Trust & Safety'}
                                </span>
                              </div>

                              <div style={{
                                padding: '0.95rem 1.25rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-card)',
                                borderLeft: modCase.isRestored ? '3.5px solid #10b981' : (modCase.actionTaken === 'warning_issued' || modCase.actionTaken === 'item_needs_fix') ? '3.5px solid #f59e0b' : '3.5px solid #f43f5e',
                                borderTop: '1px solid var(--border-light)',
                                borderRight: '1px solid var(--border-light)',
                                borderBottom: '1px solid var(--border-light)',
                                fontSize: '0.88rem',
                                color: 'var(--text-primary)',
                                lineHeight: 1.65,
                                fontStyle: 'italic'
                              }}>
                                "{modCase.notes || (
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
                                    : 'Penonaktifan sementara atas dasar kepatuhan kebijakan.'
                                )}"
                              </div>

                              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                                {modCase.isRestored 
                                  ? 'Berdasarkan peninjauan komprehensif, profil katalog dan etalase digital Anda telah dinyatakan selaras dengan Standar Komunitas Catavor dan diizinkan beroperasi secara normal.'
                                  : modCase.actionTaken === 'item_banned'
                                  ? 'Sesuai Standar Komunitas Catavor & Regulasi Komoditas Terlarang UU ITE, pemblokiran dan penghapusan item ini bersifat final. Profil katalog tetap beroperasi normal untuk item lainnya.'
                                  : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                  ? 'Sesuai Standar Integritas Komunitas Catavor, sanksi pemblokiran tingkat akun ini berdampak pada seluruh item katalog dan bersifat final.'
                                  : modCase.actionTaken === 'item_needs_fix'
                                  ? 'Item disembunyikan sementara dari etalase publik agar Anda dapat mengoreksi foto, deskripsi, harga, atau dokumen kelengkapan di menu inventaris.'
                                  : modCase.actionTaken === 'warning_issued'
                                  ? 'Peringatan ini bersifat teguran pembinaan resmi tanpa penonaktifan item. Profil katalog dan etalase item tetap aktif normal. Tidak memerlukan mekanisme pengajuan banding.'
                                  : 'Sesuai Standar Komunitas Platform Catavor, tindakan penghentian tayang sementara diberlakukan guna melindungi pengguna dan integritas ekosistem katalog.'}
                              </div>
                            </div>

                            {/* Advisory Guide Box */}
                            <div style={{
                              padding: '1.05rem 1.25rem',
                              borderRadius: '0.85rem',
                              backgroundColor: modCase.isRestored 
                                ? 'rgba(16, 185, 129, 0.08)' 
                                : modCase.actionTaken === 'item_banned' || modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned'
                                ? 'rgba(239, 68, 68, 0.08)'
                                : modCase.actionTaken === 'item_needs_fix' || modCase.actionTaken === 'warning_issued'
                                ? 'rgba(245, 158, 11, 0.08)'
                                : 'rgba(59, 130, 246, 0.08)',
                              border: modCase.isRestored 
                                ? '1px solid rgba(16, 185, 129, 0.22)' 
                                : modCase.actionTaken === 'item_banned' || modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned'
                                ? '1px solid rgba(239, 68, 68, 0.25)'
                                : modCase.actionTaken === 'item_needs_fix' || modCase.actionTaken === 'warning_issued'
                                ? '1px solid rgba(245, 158, 11, 0.25)'
                                : '1px solid rgba(59, 130, 246, 0.22)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '0.85rem'
                            }}>
                              {modCase.isRestored ? (
                                <Sparkles size={18} color="#10b981" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                              ) : modCase.actionTaken === 'item_banned' || modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned' ? (
                                <ShieldAlert size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                              ) : modCase.actionTaken === 'item_needs_fix' || modCase.actionTaken === 'warning_issued' ? (
                                <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                              ) : (
                                <LifeBuoy size={18} color="#3b82f6" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                              )}
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                                <strong style={{ 
                                  color: modCase.isRestored 
                                  ? '#10b981' 
                                  : modCase.actionTaken === 'item_banned' || modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned'
                                  ? '#ef4444'
                                  : modCase.actionTaken === 'item_needs_fix' || modCase.actionTaken === 'warning_issued'
                                  ? '#f59e0b'
                                  : '#3b82f6', 
                                  display: 'block', 
                                  marginBottom: '0.2rem', 
                                  fontSize: '0.84rem' 
                                }}>
                                  {modCase.isRestored 
                                    ? 'Panduan Operasional Pasca-Pemulihan:' 
                                    : modCase.actionTaken === 'item_banned'
                                    ? 'Status Pemblokiran Item Katalog (Keputusan Final):'
                                    : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                    ? 'Status Penonaktifan Akun & Seluruh Item (Keputusan Final):'
                                    : modCase.actionTaken === 'item_needs_fix'
                                    ? 'Panduan Perbaikan Mandiri Item Katalog:'
                                    : modCase.actionTaken === 'warning_issued'
                                    ? 'Pemberitahuan Peringatan Kepatuhan Resmi:'
                                    : 'Panduan Pengajuan Banding Kepatuhan:'}
                                </strong>
                                {modCase.isRestored 
                                  ? 'Selamat! Profil katalog dan etalase digital Anda kini telah aktif kembali. Anda dapat langsung mengelola item, menyelaraskan informasi katalog, serta membagikan tautan etalase publik kepada pelanggan tanpa batasan.'
                                  : modCase.actionTaken === 'item_banned'
                                  ? 'Item katalog ini telah diblokir secara permanen dan dihapus dari inventaris profil katalog Anda. Sanksi ini berlaku khusus pada item terkait, sedangkan profil katalog Anda tetap beroperasi normal untuk item lainnya. Beban kuota item dan kapasitas penyimpanan katalog Anda telah langsung dipulihkan kembali (0 byte terhitung). Sesuai Kebijakan Platform & UU ITE, sanksi pemblokiran atas komoditas yang dilarang bersifat tetap dan tidak tersedia opsi sanggahan banding.'
                                  : (modCase.actionTaken === 'account_banned' || modCase.actionTaken === 'catalog_banned')
                                  ? 'Profil katalog, akun pengelola, dan seluruh item katalog terkait telah dinonaktifkan secara permanen dari ekosistem platform Catavor karena pelanggaran berat terhadap pedoman komunitas. Keputusan penegakan sanksi ini bersifat final dan tidak lagi dibuka pengajuan banding.'
                                  : modCase.actionTaken === 'item_needs_fix'
                                  ? 'Item katalog disembunyikan sementara dari etalase publik agar Anda dapat mengoreksi foto, deskripsi, harga, atau dokumen legalitas. Buka formulir edit item di menu Inventaris, lalu tekan tombol "Simpan & Ajukan Tinjauan Ulang" untuk dievaluasi oleh Tim Kepatuhan dalam 1x24 jam kerja.'
                                  : modCase.actionTaken === 'warning_issued'
                                  ? 'Peringatan ini merupakan teguran resmi dari Tim Kepatuhan agar Anda meninjau dan memastikan kepatuhan atribut konten item (foto, deskripsi, harga, spesifikasi) terhadap Pedoman Komunitas Catavor. Tidak ada sanksi pembekuan (suspend) atau penonaktifan terhadap item ini, dan tindakan ini tidak memerlukan pengajuan banding. Pastikan untuk menjaga kesesuaian konten guna mencegah penjatuhan sanksi di masa mendatang.'
                                  : 'Jika Anda meyakini terdapat kekeliruan klasifikasi atau telah memperbarui dokumen legalitas resmi, silakan gunakan tombol "Ajukan Banding Kepatuhan" di bawah. Permohonan Anda akan diteruskan langsung ke antrean prioritas tim verifikasi kepatuhan Catavor dengan template data yang telah terisi otomatis.'}
                              </div>
                            </div>

                            {/* Action Buttons */}
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'flex-end',
                              gap: '0.85rem',
                              paddingTop: '1.25rem',
                              borderTop: '1px solid var(--border-light)',
                              flexWrap: 'wrap'
                            }}>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => handleClearSelectedNotification(true)}
                                style={{
                                  padding: '0.65rem 1.35rem',
                                  borderRadius: '0.65rem',
                                  fontSize: '0.85rem',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                Tutup Rincian
                              </button>

                              {modCase.actionTaken === 'warning_issued' && (
                                <button
                                  type="button"
                                  className="btn-primary"
                                  onClick={() => {
                                    handleClearSelectedNotification(false);
                                    setAdminTab('items');
                                    const slug = storeSlug || getStoreSlug();
                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                                  }}
                                  style={{
                                    padding: '0.65rem 1.4rem',
                                    borderRadius: '0.65rem',
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                    backgroundColor: 'var(--primary)',
                                    color: '#ffffff',
                                    border: 'none',
                                    boxShadow: '0 4px 14px var(--primary-glow)'
                                  }}
                                >
                                  <Package size={16} />
                                  <span>Tinjau Item di Inventaris</span>
                                </button>
                              )}

                              {modCase.actionTaken === 'item_banned' && (
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  onClick={() => {
                                    handleClearSelectedNotification(false);
                                    setAdminTab('items');
                                    const slug = storeSlug || getStoreSlug();
                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                                  }}
                                  style={{
                                    padding: '0.65rem 1.35rem',
                                    borderRadius: '0.65rem',
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem'
                                  }}
                                >
                                  <Package size={16} />
                                  <span>Buka Inventaris Item</span>
                                </button>
                              )}

                              {modCase.isRestored && (
                                <>
                                  <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => {
                                      handleClearSelectedNotification(false);
                                      setAdminTab('items');
                                      const slug = storeSlug || getStoreSlug();
                                      if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                                    }}
                                    style={{
                                      padding: '0.65rem 1.35rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.85rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.45rem'
                                    }}
                                  >
                                    <PackageCheck size={16} color="#10b981" />
                                    <span>Kelola Produk Katalog</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={() => {
                                      const slug = storeSlug || getStoreSlug();
                                      if (slug) window.open(`/${slug}`, '_blank', 'noopener,noreferrer');
                                      else showToast('Toko telah aktif');
                                    }}
                                    style={{
                                      padding: '0.65rem 1.5rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.88rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      backgroundColor: '#10b981',
                                      color: '#ffffff',
                                      border: 'none',
                                      boxShadow: '0 4px 18px rgba(16, 185, 129, 0.35)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.5rem'
                                    }}
                                  >
                                    <ExternalLink size={16} />
                                    <span>Lihat Etalase Toko Publik</span>
                                  </button>
                                </>
                              )}

                              {modCase.actionTaken === 'item_needs_fix' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenFixItem(selectedNotificationDetail)}
                                  style={{
                                    padding: '0.68rem 1.6rem',
                                    borderRadius: '0.65rem',
                                    fontSize: '0.88rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    backgroundColor: '#f59e0b',
                                    color: '#ffffff',
                                    border: '1px solid rgba(245, 158, 11, 0.6)',
                                    boxShadow: '0 4px 18px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.55rem',
                                    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                                    textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#d97706';
                                    e.currentTarget.style.transform = 'translateY(-1px)';
                                    e.currentTarget.style.boxShadow = '0 6px 22px rgba(245, 158, 11, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.4)';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = '#f59e0b';
                                    e.currentTarget.style.transform = 'none';
                                    e.currentTarget.style.boxShadow = '0 4px 18px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3)';
                                  }}
                                >
                                  <Wrench size={16} style={{ strokeWidth: 2.2 }} />
                                  <span>Perbaiki Item Sekarang</span>
                                  <ArrowRight size={15} style={{ strokeWidth: 2.2 }} />
                                </button>
                              )}

                              {!modCase.isRestored && modCase.isAppealEligible && (() => {
                                const activeAppeal = tickets.find(t => 
                                  (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
                                  t.status !== 'closed' && t.status !== 'resolved'
                                );

                                if (activeAppeal) {
                                  return (
                                    <button
                                      type="button"
                                      className="btn-primary"
                                      onClick={() => handleOpenAppealTicket(selectedNotificationDetail)}
                                      style={{
                                        padding: '0.65rem 1.5rem',
                                        borderRadius: '0.65rem',
                                        fontSize: '0.88rem',
                                        fontWeight: 800,
                                        cursor: 'pointer',
                                        backgroundColor: 'var(--primary)',
                                        color: '#ffffff',
                                        border: 'none',
                                        boxShadow: '0 4px 18px var(--primary-glow)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.5rem'
                                      }}
                                    >
                                      <MessageSquare size={16} />
                                      <span>Buka Obrolan Banding (Tiket #{activeAppeal.id})</span>
                                      <ArrowRight size={15} />
                                    </button>
                                  );
                                }

                                return (
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={() => handleOpenAppealTicket(selectedNotificationDetail)}
                                    style={{
                                      padding: '0.65rem 1.5rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.88rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      backgroundColor: 'var(--primary)',
                                      color: '#ffffff',
                                      border: 'none',
                                      boxShadow: '0 4px 18px var(--primary-glow)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.5rem'
                                    }}
                                  >
                                    <Scale size={16} />
                                    <span>Ajukan Banding Kepatuhan</span>
                                    <ArrowRight size={15} />
                                  </button>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={`desktop-notif-detail-${selectedNotificationDetail.id}`} id="desktop-notification-detail-view" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {/* Top Back Navigation Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => handleClearSelectedNotification(true)}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 1rem', borderRadius: '0.65rem', fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}
                          >
                            <ChevronLeft size={16} />
                            <span>Kembali ke Daftar Notifikasi</span>
                          </button>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <span style={{
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              padding: '0.2rem 0.65rem',
                              borderRadius: '0.4rem',
                              color: selectedNotificationDetail.type === 'warning' ? '#d97706' : selectedNotificationDetail.type === 'success' ? '#059669' : selectedNotificationDetail.type === 'order' ? '#2563eb' : 'var(--primary)',
                              backgroundColor: selectedNotificationDetail.type === 'warning' ? 'rgba(217, 119, 6, 0.12)' : selectedNotificationDetail.type === 'success' ? 'rgba(5, 150, 105, 0.12)' : selectedNotificationDetail.type === 'order' ? 'rgba(37, 99, 235, 0.12)' : 'var(--primary-glow)',
                              border: '1px solid currentColor'
                            }}>
                              {selectedNotificationDetail.category || (selectedNotificationDetail.type === 'warning' ? 'PANDUAN' : selectedNotificationDetail.type === 'success' ? 'PROMOSI' : selectedNotificationDetail.type === 'order' ? 'INVENTARIS' : 'SISTEM')}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                              {selectedNotificationDetail.timestamp || selectedNotificationDetail.time || 'Baru saja'}
                            </span>
                          </div>
                        </div>

                        {/* Detail Body Container - Clean Document Flow */}
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1.25rem'
                        }}>
                          <div style={{
                            padding: '1.5rem 1.75rem',
                            borderRadius: '0.85rem',
                            backgroundColor: 'var(--bg-card-hover)',
                            border: '1px solid var(--border-light)'
                          }}>
                            <h2 style={{
                              fontSize: '1.45rem',
                              fontWeight: 800,
                              margin: '0 0 1rem 0',
                              color: 'var(--text-primary)',
                              lineHeight: 1.35,
                              letterSpacing: '-0.01em',
                              borderBottom: '1px solid var(--border-light)',
                              paddingBottom: '0.85rem'
                            }}>
                              {selectedNotificationDetail.title}
                            </h2>
                            <div style={{
                              fontSize: '0.94rem',
                              color: 'var(--text-primary)',
                              lineHeight: 1.8,
                              wordBreak: 'break-word',
                              letterSpacing: '0.01em'
                            }}>
                              <FormattedText text={selectedNotificationDetail.detail_content || selectedNotificationDetail.message} />
                            </div>
                          </div>

                          {/* CTA Actions */}
                          {(() => {
                            const norm = (() => {
                              const ticketRef = extractTicketFromNotif(selectedNotificationDetail);
                              let rawSubTab = selectedNotificationDetail.link_sub_tab || selectedNotificationDetail.linkSubTab || '';
                              if (rawSubTab === 'support') rawSubTab = 'help';
                              if (rawSubTab === 'products') rawSubTab = 'items';

                              const isTicketNotif = Boolean(ticketRef) || selectedNotificationDetail.type === 'ticket' || rawSubTab === 'help' || (selectedNotificationDetail.title && (selectedNotificationDetail.title.includes('CS Catavor') || selectedNotificationDetail.title.includes('Balasan Baru')));
                              const rawSettingsTab = selectedNotificationDetail.link_settings_sub_tab || selectedNotificationDetail.linkSettingsSubTab || selectedNotificationDetail.link_mobile_settings_tab || selectedNotificationDetail.linkMobileSettingsTab || '';
                              
                              const actionUrl = selectedNotificationDetail.action_url || selectedNotificationDetail.actionUrl || '';
                              const rawActionLabel = selectedNotificationDetail.action_label || selectedNotificationDetail.actionLabel || '';
                              const detailContent = selectedNotificationDetail.detail_content || selectedNotificationDetail.detailContent || '';

                              let cleanLabel = (rawActionLabel || '').replace(/[→↗›>]/g, '').trim();
                              if (
                                cleanLabel.toLowerCase().includes('pengumuman lengkap') || 
                                cleanLabel.toLowerCase() === 'buka pengumuman' || 
                                cleanLabel.toLowerCase() === 'buka menu terkait' || 
                                cleanLabel.toLowerCase() === 'buka tautan luar' ||
                                cleanLabel.toLowerCase() === 'kunjungi tautan'
                              ) {
                                cleanLabel = '';
                              }

                              let rawActionType = selectedNotificationDetail.action_type || selectedNotificationDetail.actionType;
                              if (!rawActionType || rawActionType === 'none') {
                                if (isTicketNotif) rawActionType = 'navigate';
                                else if (actionUrl) rawActionType = 'external_link';
                                else if (rawSubTab) rawActionType = 'navigate';
                                else if (detailContent) rawActionType = 'detail';
                                else rawActionType = 'none';
                              }

                              const isDirectNav = (rawActionType === 'navigate' && Boolean(rawSubTab)) || isTicketNotif;
                              const isExternal = rawActionType === 'external_link' && Boolean(actionUrl);

                              const tabLabels: Record<string, string> = {
                                settings: 'Pengaturan Toko',
                                items: 'Katalog Produk',
                                subscription: 'Paket Langganan',
                                help: 'Pusat Bantuan & Tiket CS',
                                analytics: 'Statistik Toko',
                                share: 'Bagikan Toko / QR',
                                articles: 'Artikel & Berita',
                                policies: 'Kebijakan Toko',
                                profile: 'Profil Pengguna',
                                audit_logs: 'Log Aktivitas',
                                rbac: 'Hak Akses Tim'
                              };

                              let btnLabel = '';
                              if (isTicketNotif) {
                                btnLabel = cleanLabel ? `${cleanLabel} →` : (ticketRef ? `Lihat Tiket #${ticketRef} →` : 'Buka Pusat Bantuan CS →');
                              } else if (isDirectNav && rawSubTab) {
                                btnLabel = cleanLabel ? `${cleanLabel} →` : `Buka ${tabLabels[rawSubTab] || rawSubTab} →`;
                              } else if (isExternal && actionUrl) {
                                if (cleanLabel) {
                                  btnLabel = `${cleanLabel} ↗`;
                                } else {
                                  try {
                                    const fullUrl = actionUrl.startsWith('http') ? actionUrl : `https://${actionUrl}`;
                                    const parsed = new URL(fullUrl);
                                    btnLabel = `Kunjungi ${parsed.hostname.replace(/^www\./, '')} ↗`;
                                  } catch {
                                    btnLabel = 'Kunjungi Tautan Luar ↗';
                                  }
                                }
                              }

                              return {
                                ticketRef,
                                isTicketNotif,
                                subTab: rawSubTab,
                                settingsTab: rawSettingsTab,
                                actionUrl,
                                btnLabel,
                                isDirectNav,
                                isExternal
                              };
                            })();

                            const notifTitleLower = (selectedNotificationDetail.title || '').toLowerCase();
                            const notifMsgLower = (selectedNotificationDetail.message || '').toLowerCase();
                            const isBannedNotif = notifTitleLower.includes('banned') || 
                              notifTitleLower.includes('permanen') || 
                              notifMsgLower.includes('banned') || 
                              notifMsgLower.includes('diblokir permanen');

                            const isSuspensionNotif = !isBannedNotif && (
                              selectedNotificationDetail.id === 'system_suspended_notice' || 
                              (selectedNotificationDetail.category || '').toUpperCase() === 'KEPATUHAN' ||
                              notifTitleLower.includes('dibekukan') ||
                              notifTitleLower.includes('suspend')
                            );

                            const activeAppeal = tickets.find(t => 
                              (t.category === 'catalog_help' || (t.subject || '').toLowerCase().includes('banding') || (t.subject || '').toLowerCase().includes('pembekuan') || (t.subject || '').toLowerCase().includes('suspend') || (t.category || '').toLowerCase() === 'compliance') &&
                              t.status !== 'closed' && t.status !== 'resolved'
                            ) || (tickets.length > 0 ? tickets[0] : null);

                            if (isSuspensionNotif) {
                              return (
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)' }}>
                                  <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => handleClearSelectedNotification(true)}
                                    style={{
                                      padding: '0.65rem 1.25rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.85rem',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    ← Kembali ke Daftar Notifikasi
                                  </button>

                                  {activeAppeal ? (
                                    <button
                                      type="button"
                                      className="btn-primary"
                                      onClick={() => {
                                        setSelectedTicket(activeAppeal);
                                        fetchTicketDetails(activeAppeal.id);
                                        handleClearSelectedNotification(false);
                                        setAdminTab('help');
                                        const slug = storeSlug || getStoreSlug();
                                        if (slug) window.history.pushState({}, '', `/${slug}/admin/help?ticket=${activeAppeal.id}`);
                                      }}
                                      style={{
                                        padding: '0.65rem 1.5rem',
                                        borderRadius: '0.65rem',
                                        fontSize: '0.88rem',
                                        fontWeight: 800,
                                        backgroundColor: 'var(--primary)',
                                        color: '#ffffff',
                                        boxShadow: '0 4px 16px var(--primary-glow)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      <MessageSquare size={16} />
                                      <span>Buka Ruang Obrolan Banding (Tiket #{activeAppeal.id})</span>
                                      <ArrowRight size={15} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn-primary"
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
                                        padding: '0.65rem 1.5rem',
                                        borderRadius: '0.65rem',
                                        fontSize: '0.88rem',
                                        fontWeight: 800,
                                        backgroundColor: 'var(--primary)',
                                        color: '#ffffff',
                                        boxShadow: '0 4px 16px var(--primary-glow)',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.5rem',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      <Scale size={16} />
                                      <span>Ajukan Banding Kepatuhan</span>
                                      <ArrowRight size={15} />
                                    </button>
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-light)' }}>
                                <button
                                  type="button"
                                  onClick={() => setPendingNotifDelete({ kind: 'single', id: selectedNotificationDetail.id, title: selectedNotificationDetail.title })}
                                  style={{
                                    padding: '0.6rem 1.05rem',
                                    borderRadius: '0.65rem',
                                    fontSize: '0.82rem',
                                    fontWeight: 700,
                                    border: '1px solid rgba(239, 68, 68, 0.3)',
                                    backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                    color: '#ef4444',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem'
                                  }}
                                >
                                  <Trash2 size={14} />
                                  <span>Abaikan</span>
                                </button>

                                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  onClick={() => handleClearSelectedNotification(true)}
                                  style={{
                                    padding: '0.65rem 1.25rem',
                                    borderRadius: '0.65rem',
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                    cursor: 'pointer'
                                  }}
                                >
                                  Tutup Rincian
                                </button>

                                {norm.isDirectNav && (
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={() => {
                                      handleTrackNotifClick(selectedNotificationDetail.id);
                                      if (norm.isTicketNotif) {
                                        handleNavigateToTicketFromNotif(selectedNotificationDetail);
                                        return;
                                      }
                                      handleClearSelectedNotification(false);
                                      if (norm.subTab) {
                                        setAdminTab(norm.subTab as any);
                                        if (norm.settingsTab) setSettingsSubTab(norm.settingsTab as any);
                                        const slug = getStoreSlug();
                                        if (slug) window.history.pushState({}, '', `/${slug}/admin/${norm.subTab}`);
                                      }
                                    }}
                                    style={{
                                      padding: '0.65rem 1.5rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.88rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      boxShadow: '0 4px 16px var(--primary-glow)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem'
                                    }}
                                  >
                                    <span>{norm.btnLabel}</span>
                                  </button>
                                )}

                                {norm.isExternal && (
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={() => {
                                      handleTrackNotifClick(selectedNotificationDetail.id);
                                      if (norm.actionUrl) {
                                        handleSafeExternalRedirect(norm.actionUrl);
                                      }
                                    }}
                                    style={{
                                      padding: '0.65rem 1.5rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.88rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      boxShadow: '0 4px 16px var(--primary-glow)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem'
                                    }}
                                  >
                                    <span>{norm.btnLabel}</span>
                                  </button>
                                )}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })() : (
                      <div key="desktop-notif-list-view">
                        <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                          <div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              <Bell size={20} style={{ color: 'var(--primary)' }} />
                              <span>Pusat Notifikasi &amp; Aktivitas</span>
                            </h3>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>Pantau keamanan, moderasi, pembaruan tiket CS, dan aktivitas toko Anda secara real-time.</p>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            {unreadCount > 0 && (
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={handleMarkAllAsRead}
                                style={{ fontSize: '0.78rem', padding: '0.45rem 1rem', borderRadius: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}
                              >
                                <CheckCircle size={14} />
                                <span>Tandai Semua Dibaca</span>
                              </button>
                            )}
                            {notifications.some(n => n.read) && (
                              <button
                                type="button"
                                onClick={() => setPendingNotifDelete({ kind: 'clear_read', readCount: notifications.filter(n => n.read).length })}
                                style={{
                                  fontSize: '0.78rem',
                                  padding: '0.45rem 0.9rem',
                                  borderRadius: '0.65rem',
                                  border: '1px solid var(--border-light)',
                                  background: 'rgba(255, 255, 255, 0.04)',
                                  color: 'var(--text-secondary)',
                                  cursor: 'pointer',
                                  fontWeight: 700,
                                  transition: 'all 0.2s ease'
                                }}
                                title="Bersihkan riwayat notifikasi yang sudah dibaca"
                              >
                                Bersihkan Terbaca
                              </button>
                            )}
                          </div>
                        </div>

                        {/* 30-Day Retention & Quick Filter Widget */}
                        <div style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.65rem',
                          padding: '0.85rem 1rem',
                          borderRadius: '0.85rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'rgba(255, 255, 255, 0.02)',
                          marginBottom: '1rem'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.2rem 0.55rem',
                                borderRadius: '999px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                backgroundColor: 'var(--primary-glow)',
                                color: 'var(--primary)',
                                border: '1px solid var(--border-light)'
                              }}>
                                <Clock size={12} />
                                <span>Retensi 30 Hari</span>
                              </span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Akumulasi total aktivitas toko 30 hari terakhir
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => fetchNotificationsFromBackend(1, false)}
                              disabled={notifInitialLoading}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.25rem 0.65rem',
                                borderRadius: '0.5rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                border: '1px solid var(--border-light)',
                                background: 'transparent',
                                color: 'var(--text-secondary)',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <RefreshCw size={12} className={notifInitialLoading ? 'animate-spin' : ''} />
                              <span>Segarkan Data</span>
                            </button>
                          </div>

                          {/* 3 Metrics Clean Grid: Total Masuk, Belum Dibaca, Terbaca (Informative KPI Readout Only) */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
                            <div
                              style={{
                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.65rem',
                                border: '1px solid var(--border-light)',
                                textAlign: 'left'
                              }}
                            >
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'block', fontWeight: 700 }}>
                                Total Notifikasi Masuk
                              </span>
                              <strong style={{ fontSize: '1.2rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                                {totalNotificationsCount}
                              </strong>
                            </div>

                            <div
                              style={{
                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                padding: '0.65rem 0.85rem',
                                borderRadius: '0.65rem',
                                border: '1px solid var(--border-light)',
                                textAlign: 'left'
                              }}
                            >
                              <span style={{ fontSize: '0.7rem', color: unreadCount > 0 ? '#ef4444' : 'var(--text-secondary)', display: 'block', fontWeight: 700 }}>
                                Belum Dibaca
                              </span>
                              <strong style={{ fontSize: '1.2rem', color: unreadCount > 0 ? '#ef4444' : 'var(--text-primary)', fontWeight: 800 }}>
                                {unreadCount}
                              </strong>
                            </div>

                            <div style={{
                              backgroundColor: 'rgba(255, 255, 255, 0.03)',
                              padding: '0.65rem 0.85rem',
                              borderRadius: '0.65rem',
                              border: '1px solid var(--border-light)',
                              textAlign: 'left'
                            }}>
                              <span style={{ fontSize: '0.7rem', color: '#10b981', display: 'block', fontWeight: 700 }}>
                                Terbaca
                              </span>
                              <strong style={{ fontSize: '1.2rem', color: '#10b981', fontWeight: 800 }}>
                                {readCount}
                              </strong>
                            </div>
                          </div>

                          {/* Live Synchronizer Banner */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: 'var(--primary-glow)',
                            padding: '0.45rem 0.85rem',
                            borderRadius: '0.55rem',
                            border: '1px solid var(--border-light)',
                            fontSize: '0.75rem',
                            flexWrap: 'wrap',
                            gap: '0.35rem'
                          }}>
                            <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <Clock size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                              <span>Status Tampilan:</span>
                            </span>
                            <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                              {notifHasMore 
                                ? `Menampilkan ${filteredNotifications.length} dari ${
                                    (notifFilter === 'unread' || notifCategoryFilter === 'unread') 
                                      ? unreadCount 
                                      : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                        ? readCount
                                        : notifCategoryFilter === 'security' 
                                          ? notifSecurityCount 
                                          : notifCategoryFilter === 'system' 
                                            ? notifSystemCount 
                                            : totalNotificationsCount
                                  } notifikasi (Gulir atau klik untuk memuat lainnya)`
                                : `Menampilkan seluruh ${filteredNotifications.length} notifikasi aktif (30 hari terakhir)`
                              }
                            </span>
                          </div>
                        </div>

                        {/* Search Bar & Category Filter Pills */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
                            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                              type="text"
                              aria-label="Cari notifikasi"
                              placeholder="Cari judul, pesan, atau jenis notifikasi..."
                              value={notifSearchQuery}
                              onChange={(e) => setNotifSearchQuery(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '0.5rem 2rem 0.5rem 2.25rem',
                                borderRadius: '0.65rem',
                                border: '1px solid var(--border-light)',
                                background: 'rgba(255, 255, 255, 0.03)',
                                color: 'var(--text-primary)',
                                fontSize: '0.8rem',
                                outline: 'none'
                              }}
                            />
                            {notifSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setNotifSearchQuery('')}
                                aria-label="Bersihkan pencarian notifikasi"
                                style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.2rem' }}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {[
                              { id: 'all', label: 'Semua', count: totalNotificationsCount },
                              { id: 'unread', label: 'Belum Dibaca', count: unreadCount, badgeColor: '#ef4444' },
                              { id: 'read', label: 'Terbaca', count: readCount, badgeColor: '#10b981' },
                              { id: 'security', label: 'Keamanan & Moderasi', count: notifSecurityCount, badgeColor: '#f43f5e' },
                              { id: 'system', label: 'Sistem Toko', count: notifSystemCount }
                            ].map((tab) => {
                              const isActive = notifCategoryFilter === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => handleNotifFilterChange(tab.id as any)}
                                  style={{
                                    padding: '0.42rem 0.85rem',
                                    borderRadius: '0.65rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                    backgroundColor: isActive ? 'var(--primary)' : 'rgba(255, 255, 255, 0.03)',
                                    color: isActive ? '#ffffff' : 'var(--text-secondary)',
                                    boxShadow: isActive ? '0 2px 8px var(--primary-glow)' : 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem'
                                  }}
                                >
                                  <span>{tab.label}</span>
                                  <span style={{
                                    fontSize: '0.7rem',
                                    padding: '0.1rem 0.4rem',
                                    borderRadius: '999px',
                                    backgroundColor: isActive ? 'rgba(255, 255, 255, 0.25)' : (tab.badgeColor ? `${tab.badgeColor}22` : 'rgba(255, 255, 255, 0.08)'),
                                    color: isActive ? '#ffffff' : (tab.badgeColor || 'var(--text-muted)')
                                  }}>
                                    {tab.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {notifInitialLoading && notifications.length === 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem', gap: '0.85rem', color: 'var(--text-secondary)' }}>
                          <Loader size={28} className="animate-spin" style={{ color: 'var(--primary)' }} />
                          <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>Memuat notifikasi...</span>
                        </div>
                      ) : filteredNotifications.length === 0 ? (
                        notifSearchQuery.trim() ? (
                          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'rgba(255, 255, 255, 0.05)', border: '1px solid var(--border-light)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.85rem' }}>
                              <Search size={22} style={{ color: 'var(--text-secondary)' }} />
                            </div>
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>Tidak Ditemukan Notifikasi yang Cocok</h4>
                            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0 0 1rem 0' }}>Tidak ada riwayat notifikasi yang cocok dengan kata kunci "<strong>{notifSearchQuery}</strong>".</p>
                            <button
                              type="button"
                              onClick={() => setNotifSearchQuery('')}
                              style={{
                                padding: '0.45rem 1rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--primary)',
                                color: '#ffffff',
                                border: 'none',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.4rem'
                              }}
                            >
                              <span>Hapus Pencarian</span>
                            </button>
                          </div>
                        ) : (
                          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <Bell size={42} style={{ marginBottom: '0.85rem', opacity: 0.5 }} />
                            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                              {(notifFilter === 'unread' || notifCategoryFilter === 'unread')
                                ? 'Tidak Ada Notifikasi Belum Dibaca'
                                : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                  ? 'Belum Ada Notifikasi Terbaca'
                                  : 'Tidak Ada Notifikasi'}
                            </h4>
                            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0 }}>
                              {(notifFilter === 'unread' || notifCategoryFilter === 'unread')
                                ? 'Semua pemberitahuan Anda sudah dibaca.'
                                : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                  ? 'Notifikasi yang sudah Anda buka atau tandai dibaca akan tampil di sini.'
                                  : 'Semua pembaruan aktivitas akan ditampilkan di sini.'}
                            </p>
                          </div>
                        )
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                          {filteredNotifications.map((item) => {
                            const norm = normalizeNotification(item);

                            return (
                              <div
                                key={item.id}
                                className="glass-panel glass-panel-hover"
                                onClick={() => {
                                  // Mark as read in state & persist to backend database
                                  handleMarkAsRead(item.id);

                                  if (norm.hasDetailArticle) {
                                    setSelectedNotificationDetail(item);
                                    try {
                                      sessionStorage.setItem('catavor_active_desktop_notification_id', String(item.id));
                                      sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(item));
                                    } catch {}
                                    const slug = storeSlug || getStoreSlug();
                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications?id=${item.id}`);
                                  } else if (norm.isTicketNotif) {
                                    handleNavigateToTicketFromNotif(item);
                                  } else if (norm.isDirectNav && norm.subTab) {
                                    if ((settings.is_suspended || settings.dormancy_status === 'suspended') && norm.subTab !== 'help') {
                                      showToast('Aksi dinonaktifkan sementara karena status operasional toko sedang dibekukan.', 'error');
                                      return;
                                    }
                                    setAdminTab(norm.subTab as any);
                                    if (norm.settingsTab) {
                                      setSettingsSubTab(norm.settingsTab as any);
                                    }
                                    const slug = getStoreSlug();
                                    if (slug) window.history.pushState({}, '', `/${slug}/admin/${norm.subTab}`);
                                  } else if (norm.isExternal && norm.actionUrl) {
                                    handleSafeExternalRedirect(norm.actionUrl);
                                  }
                                }}
                                style={{
                                  padding: '1.25rem 1.45rem',
                                  borderRadius: '0.85rem',
                                  border: item.read 
                                    ? '1px solid var(--border-light)' 
                                    : `1.5px solid ${norm.categoryColor}`,
                                  borderLeft: !item.read 
                                    ? `4px solid ${norm.categoryColor}` 
                                    : '1px solid var(--border-light)',
                                  background: 'var(--card-bg-gradient)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  justifyContent: 'space-between',
                                  gap: '1rem',
                                  boxShadow: item.read 
                                    ? '0 1px 3px rgba(0,0,0,0.04)' 
                                    : `0 4px 18px ${norm.categoryBg}`,
                                  transition: 'background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease'
                                }}
                              >
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  {/* Top Meta Line: Category Badge + Timestamp */}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.4rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      {!item.read && (
                                        <span style={{
                                          width: '7px',
                                          height: '7px',
                                          borderRadius: '50%',
                                          backgroundColor: norm.categoryColor,
                                          display: 'inline-block'
                                        }} />
                                      )}
                                      <span style={{
                                        fontSize: '0.7rem',
                                        fontWeight: 800,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.04em',
                                        padding: '0.15rem 0.5rem',
                                        borderRadius: '0.35rem',
                                        color: norm.categoryColor,
                                        backgroundColor: norm.categoryBg,
                                        border: `1px solid ${norm.categoryBorder}`
                                      }}>
                                        {norm.category}
                                      </span>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                        {item.timestamp || item.time}
                                      </span>
                                      {item.read ? (
                                        <span style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 700, backgroundColor: 'rgba(16, 185, 129, 0.1)', padding: '0.1rem 0.45rem', borderRadius: '0.3rem' }}>
                                          Terbaca
                                        </span>
                                      ) : (
                                        <span style={{ fontSize: '0.68rem', color: 'var(--primary)', fontWeight: 800, backgroundColor: 'var(--primary-glow)', padding: '0.1rem 0.45rem', borderRadius: '0.3rem' }}>
                                          Baru
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        title="Abaikan notifikasi"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPendingNotifDelete({ kind: 'single', id: item.id, title: item.title });
                                        }}
                                        style={{
                                          padding: '0.25rem 0.4rem',
                                          borderRadius: '0.4rem',
                                          border: '1px solid var(--border-light)',
                                          backgroundColor: 'transparent',
                                          color: 'var(--text-muted)',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center'
                                        }}
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Full Title (Never truncated) */}
                                  <h4 style={{
                                    fontSize: '0.98rem',
                                    fontWeight: item.read ? 700 : 800,
                                    margin: '0 0 0.35rem 0',
                                    color: 'var(--text-primary)',
                                    lineHeight: 1.35
                                  }}>
                                    {item.title}
                                  </h4>

                                  {/* Message: Full text directly visible, never truncated */}
                                  <p style={{
                                    fontSize: '0.84rem',
                                    color: 'var(--text-secondary)',
                                    margin: 0,
                                    lineHeight: 1.55,
                                    wordBreak: 'break-word',
                                    whiteSpace: 'pre-wrap'
                                  }}>
                                    {(item.message || '').replace(/\*\*(.*?)\*\*/g, '$1')}
                                  </p>

                                  {/* Catatan Admin Pengelola Callout Box (if present) */}
                                  {norm.modCase?.notes && !norm.modCase.notes.startsWith('Ditemukan ketidaksesuaian') && (
                                    <div style={{
                                      padding: '0.55rem 0.85rem',
                                      borderRadius: '0.55rem',
                                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                      borderLeft: `3.5px solid ${norm.categoryColor}`,
                                      fontSize: '0.8rem',
                                      color: 'var(--text-primary)',
                                      fontStyle: 'italic',
                                      lineHeight: 1.45,
                                      marginTop: '0.45rem'
                                    }}>
                                      <span style={{ fontWeight: 800, fontStyle: 'normal', color: norm.categoryColor }}>
                                        Catatan Tim Admin:{" "}
                                      </span>
                                      "{norm.modCase.notes}"
                                    </div>
                                  )}

                                  {/* ACTION AREA ACCORDING TO NOTIFICATION TYPE */}
                                  {/* 1. Type B: Direct Action Button (Navigation or External Link, no article) */}
                                  {!norm.hasDetailArticle && (norm.isTicketNotif || norm.isDirectNav || norm.isExternal || norm.modCase?.actionTaken === 'item_needs_fix') && (
                                    <div style={{ marginTop: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                      {norm.modCase?.actionTaken === 'item_needs_fix' ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenFixItem(item);
                                          }}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.4rem',
                                            padding: '0.38rem 0.85rem',
                                            borderRadius: '0.5rem',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            backgroundColor: 'rgba(245, 158, 11, 0.16)',
                                            color: '#f59e0b',
                                            border: '1px solid rgba(245, 158, 11, 0.45)',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <Wrench size={12} style={{ strokeWidth: 2.5 }} />
                                          <span>Perbaiki Item Sekarang</span>
                                          <ArrowRight size={12} style={{ strokeWidth: 2.5 }} />
                                        </button>
                                      ) : norm.isTicketNotif ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleNavigateToTicketFromNotif(item);
                                          }}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.4rem',
                                            padding: '0.38rem 0.85rem',
                                            borderRadius: '0.5rem',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            backgroundColor: 'rgba(2, 132, 199, 0.14)',
                                            color: '#0284c7',
                                            border: '1px solid rgba(2, 132, 199, 0.4)',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <MessageSquare size={12} style={{ strokeWidth: 2.5 }} />
                                          <span>{norm.ticketRef ? `Buka Ruang Tiket CS #${norm.ticketRef}` : 'Buka Pusat Bantuan CS'}</span>
                                          <ArrowRight size={12} style={{ strokeWidth: 2.5 }} />
                                        </button>
                                      ) : norm.isDirectNav && norm.subTab ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleTrackNotifClick(item.id);
                                            setAdminTab(norm.subTab as any);
                                            if (norm.settingsTab) setSettingsSubTab(norm.settingsTab as any);
                                            const slug = getStoreSlug();
                                            if (slug) window.history.pushState({}, '', `/${slug}/admin/${norm.subTab}`);
                                          }}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.4rem',
                                            padding: '0.38rem 0.85rem',
                                            borderRadius: '0.5rem',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            backgroundColor: 'var(--primary-glow)',
                                            color: 'var(--primary)',
                                            border: '1px solid var(--border-light)',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <Layers size={12} style={{ strokeWidth: 2.5 }} />
                                          <span>{norm.btnLabel || norm.displayLabel || 'Buka Menu Terkait'}</span>
                                          <ArrowRight size={12} style={{ strokeWidth: 2.5 }} />
                                        </button>
                                      ) : norm.isExternal && norm.actionUrl ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleTrackNotifClick(item.id);
                                            handleSafeExternalRedirect(norm.actionUrl);
                                          }}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.4rem',
                                            padding: '0.38rem 0.85rem',
                                            borderRadius: '0.5rem',
                                            fontSize: '0.76rem',
                                            fontWeight: 700,
                                            backgroundColor: 'rgba(59, 130, 246, 0.14)',
                                            color: '#3b82f6',
                                            border: '1px solid rgba(59, 130, 246, 0.4)',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <ExternalLink size={12} style={{ strokeWidth: 2.5 }} />
                                          <span>{norm.btnLabel || norm.displayLabel || 'Kunjungi Tautan Luar'}</span>
                                          <ExternalLink size={12} style={{ strokeWidth: 2.5 }} />
                                        </button>
                                      ) : null}
                                    </div>
                                  )}

                                  {/* 2. Type C: Editorial Article / Formal Moderation Document */}
                                  {norm.hasDetailArticle && (
                                    <div style={{ marginTop: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleMarkAsRead(item.id);
                                          handleTrackNotifClick(item.id);
                                          setSelectedNotificationDetail(item);
                                          try {
                                            sessionStorage.setItem('catavor_active_desktop_notification_id', String(item.id));
                                            sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(item));
                                          } catch {}
                                          const slug = storeSlug || getStoreSlug();
                                          if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications?id=${item.id}`);
                                        }}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.4rem',
                                          padding: '0.38rem 0.95rem',
                                          borderRadius: '0.5rem',
                                          fontSize: '0.76rem',
                                          fontWeight: 700,
                                          backgroundColor: 'var(--primary)',
                                          color: '#ffffff',
                                          border: 'none',
                                          boxShadow: '0 2px 8px var(--primary-glow)',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        <FileText size={12} style={{ strokeWidth: 2.5 }} />
                                        <span>
                                          {norm.modCase?.actionTaken === 'item_banned' || norm.modCase?.actionTaken === 'account_banned' || norm.modCase?.actionTaken === 'catalog_banned'
                                            ? 'Buka Salinan Keputusan Sanksi'
                                            : norm.isModerationNotif && norm.modCase.isAppealEligible
                                            ? 'Ajukan Banding Kepatuhan'
                                            : 'Baca Artikel Lengkap'}
                                        </span>
                                        <ChevronRight size={12} style={{ strokeWidth: 2.5 }} />
                                      </button>
                                    </div>
                                  )}

                                  {/* 3. Type A: Notifikasi Singkat */}
                                  {/* Full text directly readable above, without clutter or blank pages */}
                                </div>

                                {/* Trailing Action Icon Indicator */}
                                {(norm.hasDetailArticle || norm.isDirectNav || norm.isExternal) && (
                                  <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '0.55rem',
                                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                    border: '1px solid var(--border-light)',
                                    color: norm.isModerationNotif ? '#f43f5e' : norm.isExternal ? '#3b82f6' : 'var(--primary)',
                                    marginLeft: '0.5rem'
                                  }}>
                                    {norm.isModerationNotif ? <Scale size={16} /> : norm.isExternal ? <ExternalLink size={16} /> : norm.hasDetailArticle ? <FileText size={16} /> : <ArrowRight size={16} />}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Infinite Scroll Bottom Loader with Micro-Card Shimmer */}
                          {notifLoadingMore && (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '0.85rem 1.25rem',
                              borderRadius: '0.85rem',
                              border: '1px solid var(--border-light)',
                              background: 'var(--card-bg-gradient)',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                              marginTop: '0.25rem'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <Loader size={16} className="animate-spin" style={{ color: 'var(--primary)', flexShrink: 0 }} />
                                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>Memuat notifikasi lainnya...</span>
                              </div>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Menarik halaman {notifPage + 1}</span>
                            </div>
                          )}

                          {/* Sentinel element to trigger next page load */}
                          <div ref={notifSentinelRef} style={{ height: '20px', width: '100%', pointerEvents: 'none' }} />

                          {/* Fallback Manual Load More Button if more notifications exist */}
                          {notifHasMore && !notifLoadingMore && filteredNotifications.length > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.75rem', marginBottom: '0.5rem' }}>
                              <button
                                type="button"
                                onClick={loadMoreNotifications}
                                style={{
                                  padding: '0.5rem 1.15rem',
                                  borderRadius: '0.65rem',
                                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                                  border: '1px solid var(--border-light)',
                                  color: 'var(--primary)',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.45rem',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <ChevronDown size={14} />
                                <span>Muat Notifikasi Lainnya ({filteredNotifications.length} dari {
                                  (notifFilter === 'unread' || notifCategoryFilter === 'unread') 
                                    ? unreadCount 
                                    : (notifFilter === 'read' || notifCategoryFilter === 'read')
                                      ? readCount
                                      : notifCategoryFilter === 'security' 
                                        ? notifSecurityCount 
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
                              marginTop: '1rem',
                              marginBottom: '0.5rem',
                              padding: '0.85rem 1.25rem',
                              borderRadius: '0.85rem',
                              backgroundColor: 'rgba(255, 255, 255, 0.03)',
                              border: '1px dashed var(--border-light)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.75rem',
                              color: 'var(--text-muted)',
                              fontSize: '0.78rem',
                              lineHeight: 1.5,
                              textAlign: 'left'
                            }}>
                              <Clock size={16} style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
                              <span>Seluruh riwayat notifikasi aktif 30 hari terakhir telah ditampilkan ({filteredNotifications.length} notifikasi). Sistem secara otomatis mengarsipkan aktivitas lama untuk menjaga performa akun.</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
  );
};
