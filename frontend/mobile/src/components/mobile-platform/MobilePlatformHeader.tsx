import React from 'react';
import { resolveBrandingAssetSrc } from '../../../../shared/branding/platformBranding';
import appLogoImg from '../../assets/logo.png';
import { PlatformNotificationBell } from '../../../../shared/finance/PlatformNotificationBell';
import { MoreVertical, ChevronLeft } from 'lucide-react';
import { smartBack } from '../../utils/navigation';
import { getStoreDisplayName } from './platformPortalHelpers';

export const MobilePlatformHeader: React.FC<{ ctx: Record<string, any> }> = ({ ctx }) => {
  const {
    actionRequiredTicketsCount,
    activeView,
    allModules,
    auditLogs,
    broadcastActiveCount,
    broadcastSubViewState,
    canAccessFinance,
    canAccessSupport,
    cannedTemplates,
    currentUser,
    dormancyMetrics,
    handleCloseModerationPage,
    handleCloseTicketChat,
    handleSwitchView,
    headerConfig,
    isDark,
    masterSubView,
    moderationModalReport,
    pendingOrdersCount,
    pendingReportsCount,
    platformBranding,
    platformNotifRefreshSignal,
    roleBadge,
    selectedTicket,
    setMasterSubView,
    setShowOptionsMenu,
    theme,
    tickets,
    updatePlatformUrl,
  } = ctx;

  return (
    <>
{activeView === 'dashboard' && (
        <>
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            width: '100%',
            zIndex: 1000,
            boxSizing: 'border-box',
            borderRadius: 0,
            backgroundColor: isDark
              ? 'rgba(15, 23, 42, 0.96)'
              : 'rgba(255, 255, 255, 0.96)',
            borderTop: 'none',
            borderLeft: 'none',
            borderRight: 'none',
            borderBottom: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : '#cbd5e1'}`,
            padding: '0.72rem 1rem',
            boxShadow: isDark
              ? '0 12px 35px rgba(0, 0, 0, 0.65), 0 0 18px rgba(56, 189, 248, 0.18)'
              : '0 8px 25px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0,0,0,0.04)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem'
          }}>
            {/* Left Side: Avatar & Profile Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
              {/* Brand Logo with Live Online Dot */}
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '0.85rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff',
                  border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  padding: '3px',
                  boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.5)' : '0 2px 8px rgba(0,0,0,0.06)'
                }}>
                  <img
                    src={resolveBrandingAssetSrc(platformBranding, isDark ? 'dark' : 'light') || appLogoImg}
                    alt={platformBranding.siteTitle || 'Catavor Logo'}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      borderRadius: '0.6rem'
                    }}
                  />
                </div>
                {/* Live Online Dot */}
                <span style={{
                  position: 'absolute',
                  bottom: '-2px',
                  right: '-2px',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: '#10b981',
                  border: `2px solid ${theme.surface}`,
                  boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)'
                }} />
              </div>

              {/* Identity Stack */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', minWidth: 0, flex: 1, overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'nowrap', minWidth: 0 }}>
                  <h1 style={{
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    margin: 0,
                    color: theme.textPrimary,
                    letterSpacing: '-0.01em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    minWidth: 0
                  }}>
                    Catavor Executive
                  </h1>
                  <span style={{
                    padding: '0.05rem 0.35rem',
                    borderRadius: '999px',
                    fontSize: '0.55rem',
                    fontWeight: 800,
                    backgroundColor: roleBadge.bg,
                    color: roleBadge.color,
                    border: `1px solid ${roleBadge.border}`,
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}>
                    {roleBadge.label}
                  </span>
                </div>

                <span style={{
                  fontSize: '0.66rem',
                  color: theme.textSecondary,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: '220px'
                }}>
                  {currentUser?.email || 'admin@catavor.com'}
                </span>
              </div>
            </div>

            {/* Right Side: Platform Notifications, Contextual Options Menu & Primary Action */}
            {headerConfig.showMenu && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                <PlatformNotificationBell
                  device="mobile"
                  isDark={isDark}
                  refreshSignal={platformNotifRefreshSignal}
                  onNavigateSubTab={(sub) => {
                    if (sub === 'finance' && canAccessFinance) handleSwitchView('finance', null, 'orders');
                    else if (sub === 'support' && canAccessSupport) handleSwitchView('support');
                  }}
                />
                {headerConfig.primaryAction && (
                  <button
                    type="button"
                    onClick={headerConfig.primaryAction.onClick}
                    title={headerConfig.primaryAction.title}
                    aria-label={headerConfig.primaryAction.title}
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.3)'}`,
                      color: isDark ? '#38bdf8' : '#0369a1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {headerConfig.primaryAction.icon}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowOptionsMenu(true)}
                  title={headerConfig.title || "Menu Opsi"}
                  aria-label={headerConfig.title || "Menu Opsi"}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '0.75rem',
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                    border: `1px solid ${theme.border}`,
                    color: theme.textPrimary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <MoreVertical size={17} />
                </button>
              </div>
            )}
          </div>
          {/* Header Spacer for Fixed Float & Ideal Content Separation */}
          <div style={{ height: '62px', marginBottom: '0.5rem', flexShrink: 0 }} aria-hidden="true" />
        </>
      )}

      {/* ========================================================================= */}
      {/* 2. DEDICATED EXCLUSIVE SUBPAGE HEADER (When in a specific sub-module)       */}
      {/* ========================================================================= */}
      {activeView !== 'dashboard' && (() => {
        const currentItem = allModules[activeView];
        const isFooterTab = ['reports', 'support', 'finance'].includes(activeView);
        const subStatusText =
          activeView === 'monetization' ? 'Google AdSense & GA4' :
            activeView === 'rbac' ? 'Matriks & Izin Staf' :
              activeView === 'stores' ? `${dormancyMetrics?.active_stores || 1} Toko Terdaftar` :
                activeView === 'reports' ? `${pendingReportsCount} Laporan Pending` :
                  activeView === 'support' ? (actionRequiredTicketsCount > 0 ? `${actionRequiredTicketsCount} Perlu Respon Tim` : (tickets.filter((t: any) => t.status !== 'resolved' && t.status !== 'closed').length > 0 ? `${tickets.filter((t: any) => t.status !== 'resolved' && t.status !== 'closed').length} Tiket Aktif` : `${tickets.length} Total Tiket`)) :
                    activeView === 'finance' ? `${pendingOrdersCount} Order Pending` :
                      activeView === 'broadcast' ? `${broadcastActiveCount} Siaran Aktif` :
                        activeView === 'audit' ? `${auditLogs.length} Log Aktivitas` :
                          currentItem?.subtitle || '';

        return (
          <>
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              width: '100%',
              zIndex: 1000,
              boxSizing: 'border-box',
              borderRadius: 0,
              backgroundColor: isDark
                ? 'rgba(15, 23, 42, 0.96)'
                : 'rgba(255, 255, 255, 0.96)',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              borderBottom: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.3)' : '#cbd5e1'}`,
              padding: '0.72rem 1rem',
              boxShadow: isDark
                ? '0 12px 35px rgba(0, 0, 0, 0.65), 0 0 18px rgba(56, 189, 248, 0.18)'
                : '0 8px 25px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0,0,0,0.04)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem'
            }}>
              {/* Left Side: Brand Logo for Footer Tabs OR Pure Icon Back Button for Secondary Modules / Ticket Detail / Report Moderation */}
              {(isFooterTab && !(activeView === 'support' && selectedTicket) && !(activeView === 'reports' && moderationModalReport)) ? (
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '0.85rem',
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff',
                  border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  padding: '3px',
                  flexShrink: 0,
                  boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 6px rgba(0,0,0,0.05)'
                }}>
                  <img
                    src={resolveBrandingAssetSrc(platformBranding, isDark ? 'dark' : 'light') || appLogoImg}
                    alt={platformBranding.siteTitle || 'Catavor Logo'}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      borderRadius: '0.6rem'
                    }}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="Kembali"
                  onClick={() => {
                    if (activeView === 'reports' && moderationModalReport) {
                      handleCloseModerationPage();
                    } else if (activeView === 'support' && selectedTicket) {
                      handleCloseTicketChat();
                    } else if (activeView === 'broadcast' && broadcastSubViewState !== 'list') {
                      const backEvent = new CustomEvent('catavor:broadcast-request-back', { cancelable: true });
                      window.dispatchEvent(backEvent);
                      if (!backEvent.defaultPrevented) {
                        smartBack(() => handleSwitchView('broadcast'));
                      }
                    } else if (activeView === 'master_data' && masterSubView !== 'menu') {
                      setMasterSubView('menu');
                      updatePlatformUrl('master_data', null, null);
                    } else {
                      handleSwitchView('dashboard');
                    }
                  }}
                  title={
                    activeView === 'reports' && moderationModalReport
                      ? "Kembali ke Antrean Laporan"
                      : activeView === 'support' && selectedTicket
                        ? "Kembali ke Daftar Tiket"
                        : (activeView === 'broadcast' && broadcastSubViewState !== 'list')
                          ? "Kembali ke Riwayat Siaran"
                          : (activeView === 'master_data' && masterSubView !== 'menu')
                            ? "Kembali ke Menu Master"
                            : "Kembali ke Dashboard"
                  }
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '0.75rem',
                    backgroundColor: (activeView === 'broadcast' && broadcastSubViewState !== 'list')
                      ? (isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.1)')
                      : (isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)'),
                    border: `1px solid ${(activeView === 'broadcast' && broadcastSubViewState !== 'list')
                      ? (isDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(245, 158, 11, 0.25)')
                      : (isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.2)')}`,
                    color: (activeView === 'broadcast' && broadcastSubViewState !== 'list') ? (isDark ? '#fbbf24' : '#92400e') : (isDark ? '#38bdf8' : '#0369a1'),
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'transform 0.15s ease'
                  }}
                >
                  <ChevronLeft size={19} />
                </button>
              )}

              {/* Center: Module Title & Status (Clean, No Entity Icon) */}
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, paddingLeft: '0.15rem' }}>
                <h2 style={{
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  margin: 0,
                  color: theme.textPrimary,
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {activeView === 'reports' && moderationModalReport
                    ? 'Kelola Laporan'
                    : activeView === 'support' && selectedTicket
                      ? (selectedTicket.ticket_number || `#TCK-${selectedTicket.id}`)
                      : (activeView === 'broadcast' && broadcastSubViewState === 'create')
                        ? 'Buat Siaran Baru'
                        : (activeView === 'broadcast' && broadcastSubViewState === 'edit')
                          ? 'Edit Siaran'
                          : (activeView === 'broadcast' && broadcastSubViewState === 'detail')
                            ? 'Rincian Siaran'
                            : (activeView === 'master_data' && masterSubView === 'company')
                              ? 'Profil PT & Kontak'
                              : (activeView === 'master_data' && masterSubView === 'faq')
                                ? 'Master FAQ Platform'
                                : (activeView === 'master_data' && masterSubView === 'branding')
                                  ? 'Branding & Logo'
                                  : (activeView === 'master_data' && masterSubView === 'domains')
                                    ? 'Master Domain Aman'
                                    : (activeView === 'master_data' && masterSubView === 'templates')
                                      ? 'Template Pesan Cepat'
                                      : (activeView === 'master_data' && masterSubView === 'rekber')
                                        ? 'Mitra Rekber Syariah'
                                        : (activeView === 'master_data' && masterSubView === 'policies')
                                          ? 'Kebijakan Platform'
                                          : (currentItem?.title || 'Panel Modul')}
                </h2>
                {(() => {
                  const subText = activeView === 'reports' && moderationModalReport
                    ? (moderationModalReport.report_number || `#RPT-${moderationModalReport.id}`)
                    : activeView === 'support' && selectedTicket
                      ? (getStoreDisplayName(selectedTicket) || 'Bantuan Merchant')
                      : (activeView === 'broadcast' && broadcastSubViewState !== 'list')
                        ? ''
                        : (activeView === 'master_data' && masterSubView === 'domains')
                          ? 'Whitelist URL'
                          : (activeView === 'master_data' && masterSubView === 'templates')
                            ? `${cannedTemplates.length} Template CS`
                            : (activeView === 'master_data' && masterSubView === 'rekber')
                              ? 'rekbersyariah.com'
                              : (activeView === 'master_data' && masterSubView === 'menu')
                                ? ''
                                : subStatusText;

                  return subText ? (
                    <span style={{
                      fontSize: '0.67rem',
                      color: theme.textSecondary,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      fontWeight: 600
                    }}>
                      {subText}
                    </span>
                  ) : null;
                })()}
              </div>

              {/* Right: Platform Notifications + Contextual Quick Actions + Options Menu Button */}
              {(headerConfig.primaryAction || headerConfig.showMenu) ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                  <PlatformNotificationBell
                    device="mobile"
                    isDark={isDark}
                    refreshSignal={platformNotifRefreshSignal}
                    onNavigateSubTab={(sub) => {
                      if (sub === 'finance' && canAccessFinance) handleSwitchView('finance', null, 'orders');
                      else if (sub === 'support' && canAccessSupport) handleSwitchView('support');
                    }}
                  />
                  {headerConfig.primaryAction && (
                    <button
                      type="button"
                      onClick={headerConfig.primaryAction.onClick}
                      title={headerConfig.primaryAction.title}
                      aria-label={headerConfig.primaryAction.title}
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
                        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.3)'}`,
                        color: isDark ? '#38bdf8' : '#0369a1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {headerConfig.primaryAction.icon}
                    </button>
                  )}
                  {headerConfig.showMenu && (
                    <button
                      type="button"
                      onClick={() => setShowOptionsMenu(true)}
                      title={headerConfig.title || "Menu Opsi"}
                      aria-label={headerConfig.title || "Menu Opsi"}
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                        border: `1px solid ${theme.border}`,
                        color: theme.textPrimary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <MoreVertical size={17} />
                    </button>
                  )}
                </div>
              ) : null}
            </div>
            {/* Header Spacer for Fixed Float & Ideal Content Separation */}
            <div style={{ height: '72px', marginBottom: '0.5rem', flexShrink: 0 }} aria-hidden="true" />
          </>
        );
      })()}
    </>
  );
};
