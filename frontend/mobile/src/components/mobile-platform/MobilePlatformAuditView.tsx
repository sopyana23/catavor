import { RefreshCw, ShieldCheck, Download, CheckCircle2, AlertTriangle, X, Search, History, Shield, ShoppingBag, Store, CreditCard, ShieldAlert, TrendingUp, Server, Settings, Activity, User, Loader2, ArrowDown, Check, Copy } from 'lucide-react';
import { verifyAuditChainApi, exportAuditLogsFile, PLATFORM_AUDIT_CATEGORIES, PLATFORM_AUDIT_ROLES } from '../../../../shared/audit/auditHelpers';
import { formatAuditActionLabel, formatAuditRoleLabel, formatAuditEntityTypeLabel } from '../../../../shared/admin/humanLabels';
import { useModalBackHandler } from '../../utils/navigation';
import React, { useState, useRef, useCallback, useEffect } from 'react';

export interface MobilePlatformAuditViewProps {
  ctx: Record<string, any>;
}

export const MobilePlatformAuditView: React.FC<MobilePlatformAuditViewProps> = ({ ctx }) => {
  const {
    activeView,
    auditCategoryFilter,
    auditHasMore,
    auditLogs,
    auditPage,
    auditRoleFilter,
    auditSearchInput,
    auditTotal,
    auditVerifyReport,
    canAccessAudit,
    copiedAuditPayload,
    debouncedAuditSearch,
    fetchAuditLogs,
    isDark,
    isExportingAudit,
    isLoadingAudit,
    isLoadingMoreAudit,
    isVerifyingAudit,
    selectedAuditLog,
    setAuditCategoryFilter,
    setAuditRoleFilter,
    setAuditSearchInput,
    setAuditVerifyReport,
    setCopiedAuditPayload,
    setIsExportingAudit,
    setIsVerifyingAudit,
    setSelectedAuditLog,
    setShowAuditDetailSheet,
    showAuditDetailSheet,
    showToast,
    theme,
    token,
  } = ctx;

  const [auditSheetDragY, setAuditSheetDragY] = useState(0);
  const [isAuditSheetDragging, setIsAuditSheetDragging] = useState(false);
  const [isClosingAuditSheet, setIsClosingAuditSheet] = useState(false);
  const auditTouchStartYRef = useRef<number | null>(null);
  const auditSheetDragYRef = useRef(0);
  const isAuditSheetOpen = Boolean(showAuditDetailSheet && selectedAuditLog);

  const closeAuditSheet = useCallback(() => {
    if (isClosingAuditSheet) return;
    setIsAuditSheetDragging(false);
    setIsClosingAuditSheet(true);
    window.setTimeout(() => {
      setShowAuditDetailSheet(false);
      setIsClosingAuditSheet(false);
      setAuditSheetDragY(0);
      auditSheetDragYRef.current = 0;
    }, 240);
  }, [isClosingAuditSheet, setShowAuditDetailSheet]);

  useModalBackHandler({
    isOpen: isAuditSheetOpen,
    onClose: closeAuditSheet,
    modalId: 'mobile-platform-audit-forensic-sheet'
  });

  useEffect(() => {
    if (!isAuditSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuditSheet();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuditSheetOpen, closeAuditSheet]);

  const handleAuditDragStart = (clientY: number) => {
    auditTouchStartYRef.current = clientY;
    setIsAuditSheetDragging(true);
  };

  const handleAuditDragMove = (clientY: number) => {
    if (auditTouchStartYRef.current === null) return;
    const delta = clientY - auditTouchStartYRef.current;
    const nextY = delta < 0 ? -24 * (1 - Math.exp(delta / 120)) : delta;
    auditSheetDragYRef.current = nextY;
    setAuditSheetDragY(nextY);
  };

  const handleAuditDragEnd = () => {
    setIsAuditSheetDragging(false);
    auditTouchStartYRef.current = null;
    if (auditSheetDragYRef.current >= 70) {
      closeAuditSheet();
    } else {
      auditSheetDragYRef.current = 0;
      setAuditSheetDragY(0);
    }
  };

  const emText = isDark ? '#34d399' : '#047857';
  const redText = isDark ? '#fca5a5' : '#b91c1c';
  const bluText = isDark ? '#93c5fd' : '#1d4ed8';

  return (
    <>
{activeView === 'audit' && canAccessAudit && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Audit Header Bar & Compliance Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', padding: '0.25rem 0.2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ minWidth: 0 }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary, letterSpacing: '-0.01em' }}>
                  System-Wide Audit Trail
                </h4>
                <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.7rem', color: theme.textSecondary }}>
                  Jejak forensik &amp; kepatuhan seluruh tindakan administratif
                </p>
              </div>
              <button
                type="button"
                disabled={isLoadingAudit}
                onClick={() => fetchAuditLogs(1, false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  minHeight: '44px',
                  padding: '0.45rem 0.75rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  opacity: isLoadingAudit ? 0.6 : 1,
                  boxShadow: theme.cardShadow,
                  flexShrink: 0
                }}
              >
                <RefreshCw size={13} className={isLoadingAudit ? 'animate-spin' : ''} color="#3b82f6" />
                <span>Segarkan</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={isVerifyingAudit}
                onClick={async () => {
                  if (!token) return;
                  setIsVerifyingAudit(true);
                  try {
                    const report = await verifyAuditChainApi(token);
                    setAuditVerifyReport(report);
                    showToast(
                      report.intact
                        ? `Rantai hash utuh (${report.chained_count} entri terverifikasi)`
                        : `Peringatan integritas rantai: ${report.reason}`,
                      report.intact ? 'success' : 'error'
                    );
                  } catch (err: any) {
                    showToast(err?.message || 'Gagal memverifikasi rantai audit', 'error');
                  } finally {
                    setIsVerifyingAudit(false);
                  }
                }}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${auditVerifyReport ? (auditVerifyReport.intact ? emText : redText) : theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: isVerifyingAudit ? 'not-allowed' : 'pointer',
                  opacity: isVerifyingAudit ? 0.6 : 1,
                  boxShadow: theme.cardShadow
                }}
              >
                <ShieldCheck size={14} color={auditVerifyReport?.intact === false ? redText : emText} />
                <span>{isVerifyingAudit ? 'Verifikasi...' : 'Verifikasi Rantai'}</span>
              </button>
              <button
                type="button"
                disabled={isExportingAudit}
                onClick={async () => {
                  if (!token) return;
                  setIsExportingAudit(true);
                  try {
                    const filename = await exportAuditLogsFile({
                      endpoint: '/api/admin/audit-logs/export',
                      token,
                      format: 'csv',
                      category: auditCategoryFilter,
                      role: auditRoleFilter,
                      q: debouncedAuditSearch,
                    });
                    showToast(`Berhasil mengekspor ${filename}`, 'success');
                  } catch (err: any) {
                    showToast(err?.message || 'Gagal mengekspor CSV audit', 'error');
                  } finally {
                    setIsExportingAudit(false);
                  }
                }}
                style={{
                  flex: 1,
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: isExportingAudit ? 'not-allowed' : 'pointer',
                  opacity: isExportingAudit ? 0.6 : 1,
                  boxShadow: theme.cardShadow
                }}
              >
                <Download size={14} color="#3b82f6" />
                <span>{isExportingAudit ? 'Ekspor...' : 'Ekspor CSV'}</span>
              </button>
            </div>
          </div>

          {/* Hash Chain Verification Banner */}
          {auditVerifyReport && (
            <div style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '0.75rem',
              border: `1px solid ${auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.4)'}`,
              backgroundColor: auditVerifyReport.intact
                ? (isDark ? 'rgba(16, 185, 129, 0.12)' : '#ecfdf5')
                : (isDark ? 'rgba(239, 68, 68, 0.14)' : '#fef2f2'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                {auditVerifyReport.intact
                  ? <CheckCircle2 size={15} color={emText} style={{ flexShrink: 0 }} />
                  : <AlertTriangle size={15} color={redText} style={{ flexShrink: 0 }} />}
                <div style={{ fontSize: '0.7rem', color: theme.textPrimary, lineHeight: 1.35 }}>
                  <strong style={{ color: auditVerifyReport.intact ? emText : redText }}>
                    {auditVerifyReport.intact ? 'Rantai Utuh' : 'Rantai Bermasalah'}
                  </strong>
                  {' · '}
                  {auditVerifyReport.chained_count} entri terverifikasi (seq #{auditVerifyReport.last_chain_seq})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuditVerifyReport(null)}
                style={{ background: 'none', border: 'none', color: theme.textMuted, cursor: 'pointer', padding: 0, minWidth: '44px', minHeight: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                aria-label="Tutup banner verifikasi"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Search Bar Input */}
          <div style={{ position: 'relative' }}>
            <Search size={15} color={theme.textMuted} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              value={auditSearchInput}
              onChange={(e) => setAuditSearchInput(e.target.value)}
              placeholder="Cari slug, katalog, ID, aktor, aksi..."
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '0.55rem 2.75rem 0.55rem 2.25rem',
                borderRadius: '0.75rem',
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.surface,
                color: theme.textPrimary,
                fontSize: '0.78rem',
                boxSizing: 'border-box',
                outline: 'none',
                boxShadow: theme.cardShadow
              }}
            />
            {auditSearchInput && (
              <button
                type="button"
                aria-label="Bersihkan pencarian audit"
                onClick={() => setAuditSearchInput('')}
                style={{
                  position: 'absolute',
                  right: '0.15rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  minWidth: '44px',
                  minHeight: '44px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: theme.textMuted
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Horizontal Scrollable Category Filter Pills */}
          <div style={{
            display: 'flex',
            gap: '0.35rem',
            overflowX: 'auto',
            paddingBottom: '0.25rem',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none'
          }}>
            {PLATFORM_AUDIT_CATEGORIES.map((cat) => {
              const iconMap: Record<string, any> = {
                all: History,
                security: Shield,
                catalog: ShoppingBag,
                store: Store,
                billing: CreditCard,
                moderation: AlertTriangle,
                superadmin: ShieldAlert,
                market_intel: TrendingUp,
                system: Server
              };
              const isActive = auditCategoryFilter === cat.key;
              const IconComp = iconMap[cat.key] || Activity;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setAuditCategoryFilter(cat.key)}
                  style={{
                    minHeight: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.45rem 0.8rem',
                    borderRadius: '999px',
                    border: `1.5px solid ${isActive ? bluText : theme.border}`,
                    backgroundColor: isActive ? (isDark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.1)') : theme.surface,
                    color: isActive ? bluText : theme.textSecondary,
                    fontSize: '0.72rem',
                    fontWeight: isActive ? 800 : 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <IconComp size={13} color={isActive ? bluText : theme.textMuted} />
                  <span>{cat.shortLabel || cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Role Filter Pills */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            overflowX: 'auto',
            paddingBottom: '0.15rem'
          }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: theme.textMuted, marginRight: '0.2rem', whiteSpace: 'nowrap' }}>
              Aktor:
            </span>
            {PLATFORM_AUDIT_ROLES.map((r) => {
              const isActive = auditRoleFilter === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setAuditRoleFilter(r.value)}
                  style={{
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${isActive ? (isDark ? '#60a5fa' : '#3b82f6') : theme.border}`,
                    backgroundColor: isActive ? (isDark ? 'rgba(59, 130, 246, 0.25)' : 'rgba(59, 130, 246, 0.12)') : 'transparent',
                    color: isActive ? (isDark ? '#93c5fd' : '#1d4ed8') : theme.textMuted,
                    fontSize: '0.68rem',
                    fontWeight: isActive ? 800 : 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* Audit Card List Stream */}
          {isLoadingAudit && auditLogs.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '1rem 0' }}>
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  style={{
                    padding: '1rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                    opacity: 0.6
                  }}
                >
                  <div style={{ height: '14px', width: '40%', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)', borderRadius: '4px' }} />
                  <div style={{ height: '12px', width: '85%', backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', borderRadius: '4px' }} />
                  <div style={{ height: '12px', width: '60%', backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', borderRadius: '4px' }} />
                </div>
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <div style={{ padding: '3rem 1.5rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
              <History size={38} color="#94a3b8" style={{ margin: '0 auto 0.75rem' }} />
              <div style={{ fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary, marginBottom: '0.25rem' }}>
                Tidak ada rekaman audit
              </div>
              <p style={{ margin: 0, color: theme.textSecondary, fontSize: '0.74rem', lineHeight: 1.4 }}>
                {debouncedAuditSearch || auditCategoryFilter !== 'all' || auditRoleFilter !== 'all'
                  ? 'Tidak ada log aktivitas yang sesuai dengan kriteria filter saat ini.'
                  : 'Belum ada log audit keamanan atau aktivitas staf yang tercatat.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {auditLogs.map((log: any) => {
                const cat = (log.category || '').toLowerCase();
                let catColor = isDark ? '#cbd5e1' : '#475569';
                let catBg = isDark ? 'rgba(100, 116, 139, 0.15)' : '#f1f5f9';
                let catIcon = Activity;
                let catLabel = 'Aktivitas';

                if (cat === 'security') {
                  catColor = isDark ? '#fbbf24' : '#92400e';
                  catBg = isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7';
                  catIcon = Shield;
                  catLabel = 'Keamanan';
                } else if (cat === 'catalog') {
                  catColor = isDark ? '#34d399' : '#065f46';
                  catBg = isDark ? 'rgba(16, 185, 129, 0.18)' : '#d1fae5';
                  catIcon = ShoppingBag;
                  catLabel = 'Katalog';
                } else if (cat === 'store') {
                  catColor = isDark ? '#93c5fd' : '#1d4ed8';
                  catBg = isDark ? 'rgba(59, 130, 246, 0.18)' : '#dbeafe';
                  catIcon = Store;
                  catLabel = 'Toko';
                } else if (cat === 'billing') {
                  catColor = isDark ? '#c4b5fd' : '#6d28d9';
                  catBg = isDark ? 'rgba(139, 92, 246, 0.18)' : '#ede9fe';
                  catIcon = CreditCard;
                  catLabel = 'Finansial';
                } else if (cat === 'moderation') {
                  catColor = isDark ? '#fca5a5' : '#b91c1c';
                  catBg = isDark ? 'rgba(239, 68, 68, 0.18)' : '#fee2e2';
                  catIcon = AlertTriangle;
                  catLabel = 'Moderasi';
                } else if (cat === 'superadmin') {
                  catColor = isDark ? '#fca5a5' : '#b91c1c';
                  catBg = isDark ? 'rgba(220, 38, 38, 0.18)' : '#fee2e2';
                  catIcon = ShieldAlert;
                  catLabel = 'Superadmin';
                } else if (cat === 'market_intel') {
                  catColor = isDark ? '#38bdf8' : '#0369a1';
                  catBg = isDark ? 'rgba(2, 132, 199, 0.18)' : '#e0f2fe';
                  catIcon = TrendingUp;
                  catLabel = 'Riset Pasar';
                } else if (cat === 'settings') {
                  catColor = isDark ? '#fbbf24' : '#b45309';
                  catBg = isDark ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7';
                  catIcon = Settings;
                  catLabel = 'Pengaturan';
                } else if (cat === 'system') {
                  catColor = isDark ? '#22d3ee' : '#0e7490';
                  catBg = isDark ? 'rgba(6, 182, 212, 0.18)' : '#cffafe';
                  catIcon = Server;
                  catLabel = 'Sistem';
                }
                const CatIconComp = catIcon;

                return (
                  <div
                    key={log.id || log.created_at}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedAuditLog(log);
                      setShowAuditDetailSheet(true);
                    }}
                    style={{
                      padding: '0.95rem',
                      borderRadius: '1rem',
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                      boxShadow: theme.cardShadow,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      cursor: 'pointer',
                      transition: 'transform 0.15s ease, border-color 0.15s ease'
                    }}
                  >
                    {/* Card Header: Category Badge, Action, Timestamp */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          padding: '0.15rem 0.5rem',
                          borderRadius: '999px',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          backgroundColor: catBg,
                          color: catColor
                        }}>
                          <CatIconComp size={11} color={catColor} />
                          <span>{catLabel}</span>
                        </span>
                        <span style={{
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          color: bluText
                        }}>
                          {formatAuditActionLabel(log.action)}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.66rem', color: theme.textMuted, whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                        {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>

                    {/* Card Body: Description */}
                    <div style={{ fontSize: '0.76rem', color: theme.textPrimary, lineHeight: 1.45, fontWeight: 500 }}>
                      {log.description || log.entity_title || 'Tindakan operasional sistem'}
                    </div>

                    {/* Entity Snapshot (if present) */}
                    {(log.entity_title || log.entity_type) && (
                      <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '0.5rem',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                        fontSize: '0.68rem',
                        color: theme.textSecondary,
                        width: 'fit-content'
                      }}>
                        <span style={{ fontWeight: 700, color: theme.textMuted }}>Target:</span>
                        <span style={{ fontWeight: 600 }}>{log.entity_title || formatAuditEntityTypeLabel(log.entity_type)}</span>
                        {log.entity_id ? <span style={{ color: theme.textMuted }}>#{log.entity_id}</span> : null}
                      </div>
                    )}

                    {/* Card Footer: Actor, Role, IP */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '0.2rem',
                      paddingTop: '0.45rem',
                      borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'}`,
                      fontSize: '0.68rem',
                      color: theme.textMuted
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0, overflow: 'hidden' }}>
                        <User size={12} color={theme.textMuted} />
                        <span style={{ fontWeight: 700, color: theme.textSecondary, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          {log.actor_name || log.actor_email || log.user_email || 'Sistem'}
                        </span>
                        <span style={{
                          padding: '0.05rem 0.35rem',
                          borderRadius: '4px',
                          fontSize: '0.6rem',
                          fontWeight: 800,
                          backgroundColor: log.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.12)',
                          color: log.actor_role === 'superadmin' ? redText : bluText
                        }}>
                          {formatAuditRoleLabel(log.actor_role)}
                        </span>
                      </div>
                      {log.ip_address && (
                        <span style={{ fontFamily: 'monospace', fontSize: '0.64rem', color: theme.textMuted }}>
                          {log.ip_address}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Progressive Load More Action Bar */}
              <div style={{ padding: '0.5rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ fontSize: '0.7rem', color: theme.textMuted }}>
                  Menampilkan {auditLogs.length} dari {auditTotal || auditLogs.length} rekaman audit
                </span>
                {auditHasMore ? (
                  <button
                    type="button"
                    disabled={isLoadingMoreAudit}
                    onClick={() => fetchAuditLogs(auditPage + 1, true)}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.7rem 1rem',
                      borderRadius: '0.85rem',
                      border: `1.5px solid ${theme.border}`,
                      backgroundColor: theme.surface,
                      color: bluText,
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      boxShadow: theme.cardShadow
                    }}
                  >
                    {isLoadingMoreAudit ? (
                      <>
                        <Loader2 size={15} className="animate-spin" color={bluText} />
                        <span>Memuat Rekaman Berikutnya...</span>
                      </>
                    ) : (
                      <>
                        <ArrowDown size={15} color={bluText} />
                        <span>Muat 15 Log Berikutnya</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div style={{
                    padding: '0.4rem 0.85rem',
                    borderRadius: '999px',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                    color: theme.textMuted,
                    fontSize: '0.68rem',
                    fontWeight: 600
                  }}>
                    Seluruh rekaman audit telah dimuat
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SLIDE-UP FORENSIC BOTTOM SHEET (DETAIL INSPECTOR) */}
          {showAuditDetailSheet && selectedAuditLog && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: isClosingAuditSheet ? 'rgba(0, 0, 0, 0)' : 'rgba(0, 0, 0, 0.65)',
                backdropFilter: 'blur(6px)',
                WebkitBackdropFilter: 'blur(6px)',
                zIndex: 99999,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                transition: 'background-color 0.24s ease',
                animation: 'fadeIn 0.2s ease-out'
              }}
              onClick={closeAuditSheet}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Detail inspeksi log audit"
                data-mobile-bottom-sheet="true"
                style={{
                  position: 'relative',
                  backgroundColor: theme.surface,
                  borderTopLeftRadius: '1.5rem',
                  borderTopRightRadius: '1.5rem',
                  border: `1px solid ${theme.border}`,
                  borderBottom: 'none',
                  maxHeight: '90dvh',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'visible',
                  boxShadow: '0 -10px 40px rgba(0,0,0,0.4)',
                  transform: isClosingAuditSheet ? 'translateY(100%)' : `translateY(${auditSheetDragY}px)`,
                  transition: isAuditSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                  willChange: 'transform'
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Solid Bottom Apron for Upward Overdrag Rubber-Banding */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: '-64px',
                    height: '64px',
                    backgroundColor: theme.surface,
                    pointerEvents: 'none'
                  }}
                />
                {/* Drag Handle + Clean Header (Zero X per Mobile Standard) */}
                <div
                  data-sheet-drag-handle="true"
                  onTouchStart={(e) => handleAuditDragStart(e.touches[0].clientY)}
                  onTouchMove={(e) => handleAuditDragMove(e.touches[0].clientY)}
                  onTouchEnd={handleAuditDragEnd}
                  onMouseDown={(e) => handleAuditDragStart(e.clientY)}
                  onMouseMove={(e) => { if (isAuditSheetDragging) handleAuditDragMove(e.clientY); }}
                  onMouseUp={handleAuditDragEnd}
                  style={{
                    touchAction: 'none',
                    userSelect: 'none',
                    cursor: 'grab'
                  }}
                >
                  <div
                    style={{
                      padding: '0.65rem 0 0.35rem',
                      display: 'flex',
                      justifyContent: 'center'
                    }}
                  >
                    <div style={{ width: '40px', height: '4px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.18)' }} />
                  </div>

                  {/* Sheet Header */}
                  <div style={{
                    padding: '0.65rem 1.15rem 0.85rem',
                    borderBottom: `1px solid ${theme.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem'
                  }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: '0.85rem',
                          fontWeight: 800,
                          color: bluText
                        }}>
                          {formatAuditActionLabel(selectedAuditLog.action)}
                        </span>
                        <span style={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.1rem 0.45rem',
                          borderRadius: '999px',
                          backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#dbeafe',
                          color: bluText
                        }}>
                          ID #{selectedAuditLog.id}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.68rem', color: theme.textMuted, marginTop: '0.15rem', fontFamily: 'monospace' }}>
                        {selectedAuditLog.created_at ? new Date(selectedAuditLog.created_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' }) : '-'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sheet Body (Scrollable Container) */}
                <div style={{
                  padding: '1.15rem',
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem'
                }}>
                  {/* Section 1: Narrative Description */}
                  <div style={{
                    padding: '0.85rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                    border: `1px solid ${theme.border}`
                  }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: theme.textMuted, marginBottom: '0.25rem' }}>
                      Deskripsi Rekaman:
                    </div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: theme.textPrimary, lineHeight: 1.5 }}>
                      {selectedAuditLog.description || selectedAuditLog.target || 'Tindakan operasional sistem'}
                    </div>
                  </div>

                  {/* Section 2: Actor & Network Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                    <div style={{
                      padding: '0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.64rem', color: theme.textMuted, fontWeight: 700 }}>Aktor Pelaksana</div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: theme.textPrimary, marginTop: '0.2rem' }}>
                        {selectedAuditLog.actor_name || selectedAuditLog.actor_email || 'Sistem'}
                      </div>
                      <div style={{ fontSize: '0.66rem', color: theme.textSecondary, textOverflow: 'ellipsis', overflow: 'hidden' }}>
                        {selectedAuditLog.actor_email || '-'}
                      </div>
                      <div style={{ marginTop: '0.3rem' }}>
                        <span style={{
                          padding: '0.1rem 0.4rem',
                          borderRadius: '4px',
                          fontSize: '0.6rem',
                          fontWeight: 800,
                          backgroundColor: selectedAuditLog.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                          color: selectedAuditLog.actor_role === 'superadmin' ? redText : bluText
                        }}>
                          {formatAuditRoleLabel(selectedAuditLog.actor_role)}
                        </span>
                      </div>
                    </div>

                    <div style={{
                      padding: '0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.64rem', color: theme.textMuted, fontWeight: 700 }}>Alamat IP & Jaringan</div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: theme.textPrimary, fontFamily: 'monospace', marginTop: '0.2rem' }}>
                        {selectedAuditLog.ip_address || '127.0.0.1'}
                      </div>
                      <div style={{ fontSize: '0.62rem', color: theme.textMuted, marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {selectedAuditLog.user_agent ? 'Browser Client' : 'Internal Service'}
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Entity Snapshot */}
                  {(selectedAuditLog.entity_type || selectedAuditLog.entity_title || selectedAuditLog.entity_id) && (
                    <div style={{
                      padding: '0.75rem',
                      borderRadius: '0.75rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.64rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.35rem' }}>
                        Entitas Sasaran (Target)
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '0.15rem 0.5rem',
                          borderRadius: '6px',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#d1fae5',
                          color: isDark ? '#34d399' : '#065f46'
                        }}>
                          {formatAuditEntityTypeLabel(selectedAuditLog.entity_type)}
                        </span>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary }}>
                          {selectedAuditLog.entity_title || `ID #${selectedAuditLog.entity_id}`}
                        </span>
                        {selectedAuditLog.entity_id && (
                          <span style={{ fontSize: '0.68rem', color: theme.textMuted, fontFamily: 'monospace' }}>
                            (ID: {selectedAuditLog.entity_id})
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Section 4: User Agent (if present) */}
                  {selectedAuditLog.user_agent && (
                    <div>
                      <div style={{ fontSize: '0.66rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.25rem' }}>
                        Client User-Agent:
                      </div>
                      <div style={{
                        padding: '0.55rem 0.75rem',
                        borderRadius: '0.5rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : '#f8fafc',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.66rem',
                        color: theme.textSecondary,
                        fontFamily: 'monospace',
                        wordBreak: 'break-all'
                      }}>
                        {selectedAuditLog.user_agent}
                      </div>
                    </div>
                  )}

                  {/* Section 5: Payload / Changes Data Forensik */}
                  {(selectedAuditLog.changes || selectedAuditLog.payload) && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: theme.textPrimary }}>
                          Data Perubahan / Payload Forensik:
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const raw = selectedAuditLog.changes || selectedAuditLog.payload;
                            const text = typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2);
                            navigator.clipboard.writeText(text);
                            setCopiedAuditPayload(true);
                            showToast('Payload audit disalin ke clipboard');
                            setTimeout(() => setCopiedAuditPayload(false), 2000);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: bluText,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            minHeight: '44px',
                            padding: '0 0.5rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem'
                          }}
                        >
                          {copiedAuditPayload ? <Check size={12} color={emText} /> : <Copy size={12} />}
                          <span>{copiedAuditPayload ? 'Tersalin' : 'Salin JSON'}</span>
                        </button>
                      </div>
                      <pre style={{
                        margin: 0,
                        padding: '0.85rem',
                        borderRadius: '0.65rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.45)' : '#0f172a',
                        color: '#38bdf8',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.7rem',
                        fontFamily: 'monospace',
                        overflowX: 'auto',
                        maxHeight: '220px'
                      }}>
                        {typeof (selectedAuditLog.changes || selectedAuditLog.payload) === 'string'
                          ? (selectedAuditLog.changes || selectedAuditLog.payload)
                          : JSON.stringify(selectedAuditLog.changes || selectedAuditLog.payload, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Sheet Footer: Dismiss Button */}
                <div style={{
                  padding: '0.85rem 1.15rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                  borderTop: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface
                }}>
                  <button
                    type="button"
                    onClick={closeAuditSheet}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.75rem',
                      borderRadius: '0.85rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      color: theme.textPrimary,
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Tutup Detail Forensik
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default MobilePlatformAuditView;
