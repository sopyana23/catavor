import React from 'react';
import {
  Store as StoreIcon,
  LogOut,
  Lock,
  ShieldAlert,
  EyeOff,
  CheckCircle2,
  RefreshCw,
  Scale,
  ArrowLeft,
  Sun,
  Moon
} from 'lucide-react';
import type { CatalogStoreItem } from './StoreChooserModal';
const TabletHelpdeskView = React.lazy(() => import('./TabletHelpdeskView').then(m => ({ default: m.TabletHelpdeskView })));
const StoreChooserModal = React.lazy(() => import('./StoreChooserModal').then(m => ({ default: m.StoreChooserModal })));
import { SwipeableToast, type ToastItem } from './SwipeableToast';
import {
  MerchantSuspendTimelineCard,
  type BannedStoreSummary,
  type MerchantComplianceData,
} from '../../../shared/compliance/MerchantComplianceComponents';

export interface TabletSuspendedLockViewProps {
  token: string;
  storeSlug: string;
  storeSettings: any;
  currentUser: any;
  userStores: CatalogStoreItem[];
  suspendedViewMode: 'summary' | 'appeal';
  setSuspendedViewMode: (mode: 'summary' | 'appeal') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  toast: ToastItem | null;
  onCloseToast?: () => void;
  openStoreChooserModal: () => void;
  showStoreChooserModal: boolean;
  handleCloseStoreChooserModal: () => void;
  handleSwitchStore: (store: CatalogStoreItem) => void;
  onCreateNewStore?: () => void;
  switchingSlug: string | null;
  onLogout: () => void;
  onRefreshStatus: () => void;
  onExtendActivity?: () => void;
  extendingActivity?: boolean;
  onUpdateUnreadCount: (cnt: number) => void;
  isDarkAdmin?: boolean;
  adminDataTheme?: 'admin-light' | 'admin-dark';
  onToggleAdminTheme?: () => void;
  isUserStoresLoading?: boolean;
  bannedStores?: BannedStoreSummary[];
  canCreateStore?: boolean;
  isCreateStoreOpen?: boolean;
  createStoreContent?: React.ReactNode;
  onCancelCreateStore?: () => void;
  createStoreLoading?: boolean;
  createStoreTitleId?: string;
}

export const TabletSuspendedLockView: React.FC<TabletSuspendedLockViewProps> = ({
  token,
  storeSlug,
  storeSettings,
  currentUser,
  userStores,
  suspendedViewMode,
  setSuspendedViewMode,
  showToast,
  toast,
  onCloseToast,
  openStoreChooserModal,
  showStoreChooserModal,
  handleCloseStoreChooserModal,
  handleSwitchStore,
  onCreateNewStore,
  switchingSlug,
  onLogout,
  onRefreshStatus,
  onExtendActivity,
  extendingActivity = false,
  onUpdateUnreadCount,
  isDarkAdmin = false,
  adminDataTheme = 'admin-light',
  onToggleAdminTheme,
  isUserStoresLoading = false,
  bannedStores = [],
  canCreateStore = true,
  isCreateStoreOpen = false,
  createStoreContent,
  onCancelCreateStore,
  createStoreLoading = false,
  createStoreTitleId,
}) => {
  const suspensionCaseId = `SUSP-${storeSettings.id || '0'}-${(storeSlug || 'CAT').toUpperCase().slice(0, 8)}`;
  const isModerationViolation = storeSettings.suspension_reason === 'moderation_violation';
  const isDormancySuspension = !isModerationViolation && storeSettings.suspension_reason === 'dormancy';
  const [complianceData, setComplianceData] = React.useState<MerchantComplianceData | null>(null);
  const [selectedAppealTicketId, setSelectedAppealTicketId] = React.useState<string | number | null>(null);
  const handleComplianceLoaded = React.useCallback((data: MerchantComplianceData) => {
    setComplianceData(data);
    if (data?.active_appeal?.id) {
      setSelectedAppealTicketId(data.active_appeal.id);
    }
  }, []);
  const handleOpenAppealHistory = React.useCallback((ticketIdOrNumber?: string | number | null) => {
    const target = ticketIdOrNumber ?? complianceData?.active_appeal?.id ?? complianceData?.active_appeal?.ticket_number ?? null;
    setSelectedAppealTicketId(target);
    setSuspendedViewMode('appeal');
  }, [complianceData, setSuspendedViewMode]);

  return (
    <div
      data-testid="tablet-suspended-lock-workspace"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100dvh',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-deep)',
        color: 'var(--text-primary)'
      }}
    >
      <SwipeableToast toast={toast} onClose={() => onCloseToast?.()} position="top" />

      {/* Top Bar Tablet */}
      <header style={{
        minHeight: '64px',
        padding: '0.75rem 1.25rem',
        backgroundColor: 'var(--bg-card)',
        borderBottom: '1px solid var(--border-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        flexWrap: 'wrap',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '0.65rem',
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--status-warning-text, #92400e)',
            flexShrink: 0,
            overflow: 'hidden'
          }}>
            {storeSettings.logo_url ? (
              <img
                src={storeSettings.logo_url}
                alt={storeSettings.name || 'Logo'}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <ShieldAlert size={20} strokeWidth={1.75} />
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{
                fontWeight: 800,
                fontSize: '0.95rem',
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '240px'
              }}>
                {storeSettings.name || storeSlug}
              </span>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                color: 'var(--status-warning-text, #92400e)',
                border: '1px solid rgba(245, 158, 11, 0.3)'
              }}>
                <Lock size={12} strokeWidth={1.75} />
                Katalog Ditangguhkan
              </span>
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              /{storeSlug} - Akses operasional dikunci sementara
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
          {suspendedViewMode === 'appeal' && (
            <button
              type="button"
              onClick={() => setSuspendedViewMode('summary')}
              style={{
                minHeight: '44px',
                padding: '0 0.95rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={16} strokeWidth={1.75} />
              Kembali ke Ringkasan Status
            </button>
          )}
          {onToggleAdminTheme && (
            <button
              type="button"
              data-testid="merchant-admin-theme-toggle"
              onClick={onToggleAdminTheme}
              aria-pressed={isDarkAdmin}
              aria-label={isDarkAdmin ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
              title={isDarkAdmin ? 'Beralih ke Mode Terang (Biru Putih)' : 'Beralih ke Mode Gelap'}
              style={{
                minHeight: '44px',
                padding: '0 0.85rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-deep)',
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                cursor: 'pointer'
              }}
            >
              {isDarkAdmin ? <Sun size={16} style={{ color: '#fbbf24' }} /> : <Moon size={16} style={{ color: 'var(--primary)' }} />}
              <span>{isDarkAdmin ? 'Terang' : 'Gelap'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openStoreChooserModal}
            style={{
              minHeight: '44px',
              padding: '0 0.95rem',
              borderRadius: '0.65rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-deep)',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              cursor: 'pointer'
            }}
          >
            <StoreIcon size={16} strokeWidth={1.75} />
            Ganti Profil Katalog
          </button>
          <button
            type="button"
            onClick={onLogout}
            style={{
              minHeight: '44px',
              padding: '0 0.9rem',
              borderRadius: '0.65rem',
              border: '1px solid rgba(239, 68, 68, 0.28)',
              backgroundColor: 'rgba(239, 68, 68, 0.08)',
              color: 'var(--status-danger-text, var(--status-closed-text, #991b1b))',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              cursor: 'pointer'
            }}
          >
            <LogOut size={16} strokeWidth={1.75} />
            Keluar
          </button>
        </div>
      </header>

      {/* Body Content */}
      {suspendedViewMode === 'appeal' ? (
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <TabletHelpdeskView
              token={token}
              storeSlug={storeSlug}
              settings={storeSettings}
              currentUser={currentUser}
              userStores={userStores}
              initialSelectedTicketId={selectedAppealTicketId ?? complianceData?.active_appeal?.id ?? null}
              showToast={(msg, type) => showToast(msg, type === 'error' ? 'error' : 'success')}
              onUpdateUnreadCount={onUpdateUnreadCount}
              isNavExpanded={false}
            />
        </div>
      ) : (
        <div style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          padding: '2rem 1.5rem 3.5rem 1.5rem',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '760px',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '1.15rem',
            border: '1px solid var(--border-light)',
            boxShadow: '0 20px 45px rgba(0, 0, 0, 0.14)',
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.35rem',
            boxSizing: 'border-box'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '0.9rem',
                backgroundColor: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: 'var(--status-warning-text, #92400e)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <ShieldAlert size={28} strokeWidth={1.75} />
              </div>
              <div style={{ flex: 1, minWidth: '240px' }}>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  color: 'var(--status-warning-text, #92400e)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  letterSpacing: '0.03em',
                  marginBottom: '0.55rem'
                }}>
                  ID KASUS: {suspensionCaseId}
                </div>
                <h1 style={{
                  margin: '0 0 0.45rem 0',
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  lineHeight: 1.25
                }}>
                  Katalog Ditangguhkan Sementara
                </h1>
                <p style={{
                  margin: 0,
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.6
                }}>
                  {isModerationViolation
                    ? `Operasional katalog "${storeSettings.name || storeSlug}" sedang dibekukan sementara oleh Tim Kepatuhan platform karena laporan pelanggaran yang perlu ditinjau.`
                    : isDormancySuspension
                      ? `Katalog "${storeSettings.name || storeSlug}" dinonaktifkan sementara karena tidak ada aktivitas selama 45 hari. Data dan foto Anda tetap aman dan bisa langsung diaktifkan kembali tanpa biaya.`
                      : `Katalog "${storeSettings.name || storeSlug}" sedang dalam status penangguhan sementara. Silakan ajukan permohonan pemulihan atau banding kepatuhan melalui Pusat Bantuan.`}{' '}
                  Jika Anda memiliki profil katalog lain yang aktif, gunakan tombol <strong>Ganti Profil Katalog</strong> di bilah atas.
                </p>
              </div>
            </div>

            <MerchantSuspendTimelineCard
              storeSlug={storeSettings?.slug || storeSlug}
              isDark={isDarkAdmin}
              onComplianceLoaded={handleComplianceLoaded}
              onOpenAppealChat={() => handleOpenAppealHistory()}
            />

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '0.85rem'
            }}>
              <div style={{
                padding: '1rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--status-danger-text, var(--status-closed-text, #991b1b))', fontWeight: 700, fontSize: '0.82rem' }}>
                  <EyeOff size={16} strokeWidth={1.75} />
                  Etalase Publik Dinonaktifkan
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  Pengunjung publik tidak dapat mengakses katalog maupun daftar item selama masa penangguhan.
                </p>
              </div>

              <div style={{
                padding: '1rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--status-warning-text, #92400e)', fontWeight: 700, fontSize: '0.82rem' }}>
                  <Lock size={16} strokeWidth={1.75} />
                  Pengelolaan Item Dikunci
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  Penambahan, pengeditan inventaris, dan perubahan pengaturan toko ditangguhkan hingga kasus selesai.
                </p>
              </div>

              <div style={{
                padding: '1rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--status-success-text, var(--status-open-text, #065f46))', fontWeight: 700, fontSize: '0.82rem' }}>
                  <CheckCircle2 size={16} strokeWidth={1.75} />
                  Data &amp; Media Tetap Aman
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  Seluruh data produk dan aset media Anda tetap tersimpan utuh dan siap pulih jika banding disetujui.
                </p>
              </div>
            </div>

            <div style={{
              paddingTop: '0.75rem',
              borderTop: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap'
            }}>
              <button
                type="button"
                onClick={onRefreshStatus}
                style={{
                  minHeight: '48px',
                  padding: '0 1.2rem',
                  borderRadius: '0.75rem',
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)',
                  color: 'var(--text-primary)',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer'
                }}
              >
                <RefreshCw size={16} strokeWidth={1.75} />
                Muat Ulang Status
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                {isDormancySuspension && onExtendActivity && (
                  <button
                    type="button"
                    data-testid="btn-tablet-dormancy-reactivate"
                    onClick={onExtendActivity}
                    disabled={extendingActivity}
                    style={{
                      minHeight: '48px',
                      padding: '0 1.45rem',
                      borderRadius: '0.75rem',
                      border: 'none',
                      backgroundColor: '#047857',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      cursor: extendingActivity ? 'not-allowed' : 'pointer',
                      opacity: extendingActivity ? 0.7 : 1,
                      boxShadow: '0 8px 20px rgba(16, 185, 129, 0.25)'
                    }}
                  >
                    <RefreshCw size={18} strokeWidth={1.75} className={extendingActivity ? 'animate-spin' : undefined} />
                    {extendingActivity ? 'Mengaktifkan...' : 'Aktifkan Kembali Katalog Gratis (1-Klik)'}
                  </button>
                )}

                {complianceData?.active_appeal?.decision === 'rejected' ? (
                  <>
                    <button
                      type="button"
                      data-testid="btn-tablet-suspended-appeal"
                      onClick={() => handleOpenAppealHistory()}
                      style={{
                        minHeight: '48px',
                        padding: '0 1.45rem',
                        borderRadius: '0.75rem',
                        border: isDormancySuspension ? '1px solid var(--border-light)' : 'none',
                        backgroundColor: isDormancySuspension ? 'var(--bg-deep)' : 'var(--primary)',
                        color: isDormancySuspension ? 'var(--text-primary)' : 'var(--on-primary)',
                        fontWeight: 800,
                        fontSize: '0.88rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        cursor: 'pointer',
                        boxShadow: isDormancySuspension ? 'none' : '0 8px 20px var(--primary-glow)'
                      }}
                    >
                      <Scale size={18} strokeWidth={1.75} />
                      Lihat Riwayat Obrolan Banding
                    </button>
                    {complianceData?.appeal_policy && (
                      <button
                        type="button"
                        disabled={!complianceData.appeal_policy.can_reappeal}
                        onClick={() => {
                          if (!complianceData.appeal_policy?.can_reappeal) return;
                          setSelectedAppealTicketId('new');
                          setSuspendedViewMode('appeal');
                        }}
                        style={{
                          minHeight: '48px',
                          padding: '0 1.25rem',
                          borderRadius: '0.75rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: complianceData.appeal_policy.can_reappeal ? 'var(--text-primary)' : 'var(--text-muted)',
                          fontWeight: 800,
                          fontSize: '0.84rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          cursor: complianceData.appeal_policy.can_reappeal ? 'pointer' : 'not-allowed',
                          opacity: complianceData.appeal_policy.can_reappeal ? 1 : 0.65,
                        }}
                      >
                        {complianceData.appeal_policy.can_reappeal
                          ? 'Ajukan Banding Ulang'
                          : complianceData.appeal_policy.blocked_code === 'max_attempts_reached'
                            ? `Batas Banding Tercapai (${complianceData.appeal_policy.attempt_count}/${complianceData.appeal_policy.max_attempts})`
                            : 'Banding Ulang Belum Tersedia'}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-tablet-suspended-appeal"
                    onClick={() => handleOpenAppealHistory()}
                    style={{
                      minHeight: '48px',
                      padding: '0 1.45rem',
                      borderRadius: '0.75rem',
                      border: isDormancySuspension ? '1px solid var(--border-light)' : 'none',
                      backgroundColor: isDormancySuspension ? 'var(--bg-deep)' : 'var(--primary)',
                      color: isDormancySuspension ? 'var(--text-primary)' : 'var(--on-primary)',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer',
                      boxShadow: isDormancySuspension ? 'none' : '0 8px 20px var(--primary-glow)'
                    }}
                  >
                    <Scale size={18} strokeWidth={1.75} />
                    {isDormancySuspension
                      ? 'Butuh Bantuan CS?'
                      : complianceData?.active_appeal
                        ? 'Buka Obrolan Banding'
                        : 'Ajukan Banding Kepatuhan'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showStoreChooserModal && (
        <React.Suspense fallback={null}>
          <StoreChooserModal
            isOpen={showStoreChooserModal}
            onClose={handleCloseStoreChooserModal}
            user={currentUser}
            stores={userStores}
            activeSlug={storeSlug}
            onSelectStore={handleSwitchStore}
            onCreateNewStore={() => {
              if (onCreateNewStore) {
                onCreateNewStore();
              }
            }}
            onLogout={onLogout}
            switchingSlug={switchingSlug}
            activeTheme={adminDataTheme}
            loading={isUserStoresLoading}
            bannedStores={bannedStores}
            canCreateStore={canCreateStore}
            isCreateStoreOpen={isCreateStoreOpen}
            createStoreContent={createStoreContent}
            onCancelCreateStore={onCancelCreateStore}
            createStoreLoading={createStoreLoading}
            createStoreTitleId={createStoreTitleId}
          />
        </React.Suspense>
      )}
    </div>
  );
};
