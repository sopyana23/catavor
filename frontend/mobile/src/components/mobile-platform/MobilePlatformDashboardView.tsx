import { AlertTriangle, CheckCircle2, HelpCircle, ChevronRight, ShieldAlert, CreditCard } from 'lucide-react';
import React from 'react';

export interface MobilePlatformDashboardViewProps {
  ctx: Record<string, any>;
}

export const MobilePlatformDashboardView: React.FC<MobilePlatformDashboardViewProps> = ({ ctx }) => {
  const {
    actionRequiredTicketsCount,
    activeView,
    canAccessCompliance,
    canAccessFinance,
    canAccessSupport,
    dashboardGridItems,
    dashboardModuleGroups,
    dormancyMetrics,
    financeSummary,
    handleSwitchView,
    isDark,
    openTicketsCount,
    pendingOrdersCount,
    pendingReportsCount,
    reports,
    theme,
    tickets,
  } = ctx;

  return (
    <>
{activeView === 'dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Quick Metrics Strip */}
          {(canAccessCompliance || canAccessFinance || canAccessSupport) && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(75px, 1fr))',
              gap: '0.45rem',
              width: '100%',
              boxSizing: 'border-box'
            }}>
              {canAccessCompliance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.2rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, minWidth: 0, boxSizing: 'border-box' }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Toko</span>
                  <strong style={{ fontSize: '1.1rem', color: isDark ? '#38bdf8' : '#0369a1', fontWeight: 900, display: 'block' }}>{dormancyMetrics?.active_stores ?? 0}</strong>
                </div>
              )}
              {canAccessFinance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.2rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, minWidth: 0, boxSizing: 'border-box' }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Order</span>
                  <strong style={{ fontSize: '1.1rem', color: isDark ? '#34d399' : '#047857', fontWeight: 900, display: 'block' }}>{financeSummary.total}</strong>
                </div>
              )}
              {canAccessCompliance && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.2rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, minWidth: 0, boxSizing: 'border-box' }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Laporan</span>
                  <strong style={{ fontSize: '1.1rem', color: pendingReportsCount > 0 ? (isDark ? '#fda4af' : '#be123c') : (isDark ? '#fbbf24' : '#92400e'), fontWeight: 900, display: 'block' }}>{reports.length}</strong>
                </div>
              )}
              {canAccessSupport && (
                <div style={{ backgroundColor: theme.surface, padding: '0.7rem 0.2rem', borderRadius: '0.85rem', textAlign: 'center', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow, minWidth: 0, boxSizing: 'border-box' }}>
                  <span style={{ fontSize: '0.64rem', color: theme.textSecondary, display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em', marginBottom: '0.2rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Tiket</span>
                  <strong style={{ fontSize: '1.1rem', color: openTicketsCount > 0 ? (isDark ? '#22d3ee' : '#0e7490') : theme.textPrimary, fontWeight: 900, display: 'block' }}>{tickets.length}</strong>
                </div>
              )}
            </div>
          )}

          {/* Executive Operational Action Center / Perlu Tindakan Administrator */}
          <div style={{
            padding: '1rem 1.1rem',
            borderRadius: '1.25rem',
            backgroundColor: isDark ? 'rgba(30, 41, 59, 0.7)' : '#ffffff',
            border: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0)
              ? (isDark ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(239, 68, 68, 0.25)')
              : `1px solid ${theme.border}`,
            boxShadow: theme.cardShadow,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.8rem'
          }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '0.65rem',
                  backgroundColor: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0)
                    ? 'rgba(239, 68, 68, 0.15)'
                    : (isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)'),
                  color: (pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0) ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#34d399' : '#047857'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  {(pendingReportsCount > 0 || actionRequiredTicketsCount > 0 || openTicketsCount > 0 || pendingOrdersCount > 0)
                    ? <AlertTriangle size={17} />
                    : <CheckCircle2 size={17} />}
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.2 }}>
                    Perlu Tindakan Administrator
                  </h4>
                  <span style={{ fontSize: '0.66rem', color: theme.textSecondary }}>
                    {(pendingReportsCount + (actionRequiredTicketsCount || openTicketsCount) + pendingOrdersCount) > 0
                      ? `${pendingReportsCount + (actionRequiredTicketsCount || openTicketsCount) + pendingOrdersCount} antrean tugas aktif`
                      : 'Semua antrean operasional telah ditangani'}
                  </span>
                </div>
              </div>

              {(canAccessCompliance ? pendingReportsCount : 0) + (canAccessSupport ? (actionRequiredTicketsCount || openTicketsCount) : 0) + (canAccessFinance ? pendingOrdersCount : 0) > 0 ? (
                <span style={{
                  padding: '0.2rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontSize: '0.65rem',
                  fontWeight: 900,
                  boxShadow: '0 2px 6px rgba(220, 38, 38, 0.4)'
                }}>
                  {(canAccessCompliance ? pendingReportsCount : 0) + (canAccessSupport ? (actionRequiredTicketsCount || openTicketsCount) : 0) + (canAccessFinance ? pendingOrdersCount : 0)} Prioritas
                </span>
              ) : (
                <span style={{
                  padding: '0.2rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : '#ecfdf5',
                  color: isDark ? '#34d399' : '#047857',
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  border: isDark ? '1px solid rgba(52, 211, 153, 0.3)' : '1px solid #a7f3d0'
                }}>
                  Terkendali
                </span>
              )}
            </div>

            {/* Action Items List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {canAccessSupport && (actionRequiredTicketsCount > 0 || openTicketsCount > 0) && (
                <div
                  onClick={() => handleSwitchView('support')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(2, 132, 199, 0.1)' : '#f0f9ff',
                    border: isDark ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid #bae6fd',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(2, 132, 199, 0.25)' : '#e0f2fe',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <HelpCircle size={15} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                        Helpdesk Tiket Merchant
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary, lineHeight: 1.3 }}>
                        {actionRequiredTicketsCount || openTicketsCount} tiket butuh respon tim CS
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1' }}>Buka</span>
                    <ChevronRight size={14} color={isDark ? '#38bdf8' : '#0369a1'} />
                  </div>
                </div>
              )}

              {canAccessCompliance && pendingReportsCount > 0 && (
                <div
                  onClick={() => handleSwitchView('reports')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(244, 63, 94, 0.1)' : '#fff1f2',
                    border: isDark ? '1px solid rgba(244, 63, 94, 0.25)' : '1px solid #fecdd3',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(244, 63, 94, 0.25)' : '#ffe4e6',
                      color: isDark ? '#fda4af' : '#be123c',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <ShieldAlert size={15} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                        Laporan Pelanggaran
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary, lineHeight: 1.3 }}>
                        {pendingReportsCount} laporan kepatuhan menunggu review
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#fda4af' : '#be123c' }}>Tinjau</span>
                    <ChevronRight size={14} color={isDark ? '#fda4af' : '#be123c'} />
                  </div>
                </div>
              )}

              {canAccessFinance && pendingOrdersCount > 0 && (
                <div
                  onClick={() => handleSwitchView('finance')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(16, 185, 129, 0.1)' : '#ecfdf5',
                    border: isDark ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid #a7f3d0',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <div style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '0.5rem',
                      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.25)' : '#d1fae5',
                      color: isDark ? '#34d399' : '#047857',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <CreditCard size={15} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                        Verifikasi Pembayaran Paket
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary, lineHeight: 1.3 }}>
                        {pendingOrdersCount} bukti transfer menunggu konfirmasi
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#34d399' : '#047857' }}>Proses</span>
                    <ChevronRight size={14} color={isDark ? '#34d399' : '#047857'} />
                  </div>
                </div>
              )}

              {/* State ketika tidak ada tindakan pending */}
              {(pendingReportsCount === 0 && (actionRequiredTicketsCount || openTicketsCount) === 0 && pendingOrdersCount === 0) && (
                <div style={{
                  padding: '0.75rem',
                  borderRadius: '0.85rem',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                  border: `1px dashed ${theme.border}`,
                  textAlign: 'center',
                  color: theme.textSecondary,
                  fontSize: '0.72rem'
                }}>
                  Semua tiket dan laporan operasional telah selesai ditangani.
                </div>
              )}
            </div>
          </div>

          {/* Section Heading: Platform & System Management */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 0.15rem', width: '100%', boxSizing: 'border-box' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.01em', lineHeight: 1.25 }}>
                Kelola Platform & Sistem
              </h3>
              <span style={{ fontSize: '0.7rem', color: theme.textSecondary, display: 'block', lineHeight: 1.3 }}>Konfigurasi lanjutan dan tata kelola platform</span>
            </div>
            <span style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              color: theme.textSecondary,
              backgroundColor: theme.cardAlt,
              border: `1px solid ${theme.border}`,
              padding: '0.2rem 0.55rem',
              borderRadius: '999px',
              flexShrink: 0,
              marginLeft: '0.5rem'
            }}>
              {dashboardGridItems.length} Modul
            </span>
          </div>

          {/* 4-Group Specialized Management Sections */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%', boxSizing: 'border-box' }}>
            {dashboardModuleGroups.map((group: any) => (
              <div key={group.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 0.15rem'
                }}>
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: theme.textMuted,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em'
                  }}>
                    {group.label}
                  </span>
                  <span style={{
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    color: theme.textMuted
                  }}>
                    {group.items.length} Modul
                  </span>
                </div>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '0.75rem',
                  width: '100%',
                  boxSizing: 'border-box'
                }}>
                  {group.items.map((item: any) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSwitchView(item.id)}
                      style={{
                        width: '100%',
                        minWidth: 0,
                        boxSizing: 'border-box',
                        padding: '0.95rem 0.85rem',
                        borderRadius: '1.15rem',
                        backgroundColor: theme.surface,
                        border: `1px solid ${theme.border}`,
                        boxShadow: theme.cardShadow,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        textAlign: 'left',
                        cursor: 'pointer',
                        position: 'relative',
                        minHeight: '105px',
                        overflow: 'hidden',
                        transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                      }}
                    >
                      {/* Top of Card: Icon & Badge/Chevron */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%', minWidth: 0 }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '0.8rem',
                          backgroundColor: item.bg,
                          color: item.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: `1px solid ${item.border}`,
                          flexShrink: 0
                        }}>
                          {item.icon}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                          {item.badge > 0 && (
                            <span style={{
                              padding: '0.15rem 0.45rem',
                              borderRadius: '999px',
                              backgroundColor: '#dc2626',
                              color: '#ffffff',
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
                            }}>
                              {item.badge}
                            </span>
                          )}
                          <ChevronRight size={15} style={{ color: theme.textMuted }} />
                        </div>
                      </div>

                      {/* Bottom of Card: Title & Subtitle */}
                      <div style={{ minWidth: 0, width: '100%' }}>
                        <div style={{
                          fontSize: '0.84rem',
                          fontWeight: 800,
                          color: theme.textPrimary,
                          marginBottom: '0.2rem',
                          lineHeight: 1.25,
                          whiteSpace: 'normal',
                          overflowWrap: 'break-word'
                        }}>
                          {item.title}
                        </div>
                        <div style={{
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          color: theme.textSecondary,
                          lineHeight: 1.3,
                          whiteSpace: 'normal',
                          overflowWrap: 'break-word'
                        }}>
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

export default MobilePlatformDashboardView;
