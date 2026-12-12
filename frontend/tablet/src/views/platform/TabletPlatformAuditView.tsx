import React from 'react';
import { PLATFORM_AUDIT_CATEGORIES, PLATFORM_AUDIT_ROLES, exportAuditLogsFile, verifyAuditChainApi } from '../../../../shared/audit/auditHelpers';
import { formatAuditActionLabel, formatAuditEntityTypeLabel, formatAuditRoleLabel } from '../../../../shared/admin/humanLabels';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import { Activity, AlertTriangle, Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy, CreditCard, Download, Eye, History, RefreshCw, Search, Server, Shield, ShieldAlert, ShieldCheck, ShoppingBag, Store as StoreIcon, TrendingUp, User, X } from 'lucide-react';

export interface TabletPlatformAuditViewProps {
  auditCategoryFilter: any;
  auditLimit: any;
  auditLogs: any;
  auditPage: any;
  auditRoleFilter: any;
  auditSearch: any;
  auditTotal: any;
  auditVerifyReport: any;
  authFetch: any;
  copiedAuditPayload: any;
  debouncedAuditSearch: any;
  fetchAuditLogs: any;
  isExportingAudit: any;
  isLoadingAudit: any;
  isNarrowScreen: any;
  isVerifyingAudit: any;
  quickJumpPageInput: any;
  selectedAuditLog: any;
  setAuditCategoryFilter: any;
  setAuditLimit: any;
  setAuditPage: any;
  setAuditRoleFilter: any;
  setAuditSearch: any;
  setAuditVerifyReport: any;
  setCopiedAuditPayload: any;
  setIsExportingAudit: any;
  setIsVerifyingAudit: any;
  setQuickJumpPageInput: any;
  setSelectedAuditLogId: any;
  setShowAuditDetailModal: any;
  showAuditDetailModal: any;
  showToast: any;
  token: any;
  isDark?: boolean;
}

export const TabletPlatformAuditView: React.FC<TabletPlatformAuditViewProps> = ({
  auditCategoryFilter,
  auditLimit,
  auditLogs,
  auditPage,
  auditRoleFilter,
  auditSearch,
  auditTotal,
  auditVerifyReport,
  authFetch,
  copiedAuditPayload,
  debouncedAuditSearch,
  fetchAuditLogs,
  isExportingAudit,
  isLoadingAudit,
  isNarrowScreen,
  isVerifyingAudit,
  quickJumpPageInput,
  selectedAuditLog,
  setAuditCategoryFilter,
  setAuditLimit,
  setAuditPage,
  setAuditRoleFilter,
  setAuditSearch,
  setAuditVerifyReport,
  setCopiedAuditPayload,
  setIsExportingAudit,
  setIsVerifyingAudit,
  setQuickJumpPageInput,
  setSelectedAuditLogId,
  setShowAuditDetailModal,
  showAuditDetailModal,
  showToast,
  token,
  isDark: isDarkProp,
}) => {
  const isDark = typeof isDarkProp === 'boolean'
    ? isDarkProp
    : (typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') !== 'admin-light' : true);
  return (
    (
            <div style={{
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflowY: 'auto',
              overflowX: 'hidden',
              width: '100%',
              boxSizing: 'border-box',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain'
            }}>
              <div style={{
                padding: '1.25rem 1.25rem 3.5rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.15rem',
                boxSizing: 'border-box'
              }}>
              {/* Integrated Filter Toolbar */}
              <div style={{
                padding: '0.85rem 1.15rem',
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem'
              }}>
                {/* Search Input */}
                <div style={{ position: 'relative', minWidth: '240px', flex: 1 }}>
                  <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Cari slug, nama katalog, ID, aktor, atau aksi..."
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      padding: '0.55rem 2.2rem 0.55rem 2.45rem',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box',
                      outline: 'none'
                    }}
                  />
                  {auditSearch && (
                    <button
                      type="button"
                      aria-label="Bersihkan pencarian audit"
                      onClick={() => setAuditSearch('')}
                      style={{
                        position: 'absolute',
                        right: '0.15rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minWidth: '44px',
                        minHeight: '44px',
                        padding: 0
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {/* Dropdown Filters, Compliance Actions & Refresh Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  {/* Category Select (Standardized TabletCustomSelect) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>Kategori:</span>
                    <TabletCustomSelect
                      value={auditCategoryFilter}
                      onChange={(val) => {
                        setAuditCategoryFilter(val);
                        setAuditPage(1);
                      }}
                      options={PLATFORM_AUDIT_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))}
                      variant="filter"
                      highlight={auditCategoryFilter !== 'all'}
                      placeholder="Semua Kategori"
                      triggerStyle={{
                        minHeight: '44px',
                        width: 'auto',
                        minWidth: '150px'
                      }}
                      menuWidth={210}
                      ariaLabel="Filter Kategori Audit"
                    />
                  </div>

                  {/* Role Select (Standardized TabletCustomSelect) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>Aktor:</span>
                    <TabletCustomSelect
                      value={auditRoleFilter}
                      onChange={(val) => {
                        setAuditRoleFilter(val);
                        setAuditPage(1);
                      }}
                      options={PLATFORM_AUDIT_ROLES.map((r) => ({ value: r.value, label: r.label }))}
                      variant="filter"
                      highlight={auditRoleFilter !== 'all'}
                      placeholder="Semua Aktor"
                      triggerStyle={{
                        minHeight: '44px',
                        width: 'auto',
                        minWidth: '140px'
                      }}
                      menuWidth={185}
                      ariaLabel="Filter Aktor Audit"
                    />
                  </div>

                  {/* Verify Chain Button */}
                  <button
                    type="button"
                    disabled={isVerifyingAudit}
                    onClick={async () => {
                      if (!token) return;
                      setIsVerifyingAudit(true);
                      try {
                        const report = await verifyAuditChainApi(token, authFetch);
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
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: `1px solid ${auditVerifyReport ? (auditVerifyReport.intact ? (isDark ? '#34d399' : '#047857') : (isDark ? '#f87171' : '#dc2626')) : 'var(--border-light)'}`,
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: isVerifyingAudit ? 'not-allowed' : 'pointer',
                      opacity: isVerifyingAudit ? 0.6 : 1,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <ShieldCheck size={14} color={auditVerifyReport?.intact === false ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#34d399' : '#047857')} />
                    <span>{isVerifyingAudit ? 'Memverifikasi...' : 'Verifikasi'}</span>
                  </button>

                  {/* Export CSV Button */}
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
                          fetcher: authFetch,
                        });
                        showToast(`Berhasil mengekspor ${filename}`, 'success');
                      } catch (err: any) {
                        showToast(err?.message || 'Gagal mengekspor CSV audit', 'error');
                      } finally {
                        setIsExportingAudit(false);
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: isExportingAudit ? 'not-allowed' : 'pointer',
                      opacity: isExportingAudit ? 0.6 : 1,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <Download size={14} color="var(--primary)" />
                    <span>{isExportingAudit ? 'Ekspor...' : 'Ekspor CSV'}</span>
                  </button>

                  {/* Refresh Button */}
                  <button
                    type="button"
                    disabled={isLoadingAudit}
                    onClick={() => fetchAuditLogs(1)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '0.65rem',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      opacity: isLoadingAudit ? 0.6 : 1
                    }}
                  >
                    <RefreshCw size={14} className={isLoadingAudit ? 'animate-spin' : ''} color="var(--primary)" />
                    <span>Segarkan</span>
                  </button>
                </div>
              </div>

              {/* Hash Chain Verification Banner */}
              {auditVerifyReport && (
                <div style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.4)'}`,
                  backgroundColor: auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {auditVerifyReport.intact
                      ? <CheckCircle2 size={15} color={isDark ? '#34d399' : '#047857'} />
                      : <AlertTriangle size={15} color={isDark ? '#fca5a5' : '#b91c1c'} />}
                    <span style={{ fontSize: '0.76rem', fontWeight: 800, color: auditVerifyReport.intact ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c') }}>
                      {auditVerifyReport.intact ? 'Rantai Audit Utuh' : 'Anomali Rantai Terdeteksi'}
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      {auditVerifyReport.chained_count} entri terverifikasi (seq #{auditVerifyReport.last_chain_seq})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuditVerifyReport(null)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, minWidth: '44px', minHeight: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    aria-label="Tutup banner verifikasi"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Adaptive Tablet Native View: Single-Column Touch Cards (Tablet Mini < 880px) vs Master-Detail Split View (Tablet Lebar >= 880px) */}
              <div style={{
                borderRadius: '0.85rem',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-light)',
                overflow: 'hidden',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column'
              }}>
                {isLoadingAudit && auditLogs.length === 0 ? (
                  <div style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} style={{ height: '72px', borderRadius: '0.75rem', backgroundColor: 'rgba(148,163,184,0.12)' }} />
                    ))}
                  </div>
                ) : auditLogs.length === 0 ? (
                  <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
                    <History size={40} color="var(--text-muted)" style={{ margin: '0 auto 0.75rem' }} />
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Tidak ada rekaman audit ditemukan
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                      Ubah kata kunci pencarian atau sesuaikan filter kategori untuk melihat rekaman lainnya.
                    </div>
                  </div>
                ) : (
                  (() => {
                    const getCatMeta = (rawCat: string) => {
                      const cat = (rawCat || '').toLowerCase();
                      if (cat === 'security') return { color: isDark ? '#fbbf24' : '#92400e', bg: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.14)', icon: Shield, label: 'Keamanan' };
                      if (cat === 'catalog') return { color: isDark ? '#34d399' : '#047857', bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.12)', icon: ShoppingBag, label: 'Katalog' };
                      if (cat === 'store') return { color: isDark ? '#93c5fd' : '#1d4ed8', bg: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(59, 130, 246, 0.12)', icon: StoreIcon, label: 'Toko' };
                      if (cat === 'billing') return { color: isDark ? '#c4b5fd' : '#6d28d9', bg: isDark ? 'rgba(139, 92, 246, 0.16)' : 'rgba(139, 92, 246, 0.12)', icon: CreditCard, label: 'Finansial' };
                      if (cat === 'moderation') return { color: isDark ? '#fca5a5' : '#b91c1c', bg: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.12)', icon: AlertTriangle, label: 'Moderasi' };
                      if (cat === 'superadmin') return { color: isDark ? '#fca5a5' : '#b91c1c', bg: isDark ? 'rgba(220, 38, 38, 0.18)' : 'rgba(220, 38, 38, 0.12)', icon: ShieldAlert, label: 'Superadmin' };
                      if (cat === 'market_intel') return { color: isDark ? '#38bdf8' : '#0369a1', bg: isDark ? 'rgba(2, 132, 199, 0.16)' : 'rgba(2, 132, 199, 0.12)', icon: TrendingUp, label: 'Riset Pasar' };
                      if (cat === 'system') return { color: isDark ? '#22d3ee' : '#0e7490', bg: isDark ? 'rgba(6, 182, 212, 0.16)' : 'rgba(6, 182, 212, 0.12)', icon: Server, label: 'Sistem' };
                      return { color: isDark ? '#cbd5e1' : '#475569', bg: 'rgba(100, 116, 139, 0.14)', icon: Activity, label: 'Aktivitas' };
                    };

                    if (isNarrowScreen) {
                      return (
                        <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          {auditLogs.map((log: any, idx: any) => {
                            const logId = log.id || log.created_at || idx;
                            const meta = getCatMeta(log.category);
                            const CatIconComp = meta.icon;
                            return (
                              <div
                                key={logId}
                                style={{
                                  padding: '0.95rem 1.05rem',
                                  borderRadius: '0.85rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.55rem'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                    <span style={{
                                      display: 'inline-flex', alignItems: 'center', gap: '0.28rem',
                                      padding: '0.18rem 0.52rem', borderRadius: '999px', fontSize: '0.7rem',
                                      fontWeight: 800, backgroundColor: meta.bg, color: meta.color
                                    }}>
                                      <CatIconComp size={12} color={meta.color} />
                                      <span>{meta.label}</span>
                                    </span>
                                    <span
                                      title={log.action || 'system.log'}
                                      style={{
                                        fontWeight: 800, color: 'var(--primary)', fontSize: '0.74rem',
                                        backgroundColor: 'rgba(59, 130, 246, 0.12)', padding: '0.18rem 0.48rem', borderRadius: '6px'
                                      }}
                                    >
                                      {formatAuditActionLabel(log.action)}
                                    </span>
                                  </div>
                                  <span style={{ fontFamily: 'monospace', fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                    {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
                                  </span>
                                </div>

                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                  {log.description || log.entity_title || 'Tindakan operasional sistem'}
                                </div>

                                {(log.entity_title || log.entity_type) && (
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                    Target: <strong style={{ color: 'var(--text-secondary)' }}>{log.entity_title || formatAuditEntityTypeLabel(log.entity_type)}</strong>
                                    {log.entity_type && log.entity_title ? ` (${formatAuditEntityTypeLabel(log.entity_type)})` : ''}
                                    {log.entity_id ? ` • ID #${log.entity_id}` : ''}
                                  </div>
                                )}

                                <div style={{
                                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap',
                                  borderTop: '1px dashed var(--border-light)', paddingTop: '0.55rem', marginTop: '0.1rem'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
                                    <User size={13} color="var(--text-muted)" />
                                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {log.actor_name || log.actor_email || 'Sistem'}
                                    </span>
                                    <span style={{
                                      padding: '0.1rem 0.38rem', borderRadius: '4px', fontSize: '0.62rem', fontWeight: 800,
                                      backgroundColor: log.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                                      color: log.actor_role === 'superadmin' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#93c5fd' : '#1d4ed8')
                                    }}>
                                      {formatAuditRoleLabel(log.actor_role)}
                                    </span>
                                    <span style={{ fontFamily: 'monospace', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                      IP: {log.ip_address || '127.0.0.1'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedAuditLogId(logId);
                                      setShowAuditDetailModal(true);
                                    }}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                      minHeight: '44px', padding: '0.4rem 0.85rem', borderRadius: '0.55rem',
                                      border: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)',
                                      color: 'var(--primary)', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer'
                                    }}
                                  >
                                    <Eye size={14} color="var(--primary)" />
                                    <span>Inspeksi</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    }

                    const activeDetail = selectedAuditLog || auditLogs[0];
                    return (
                      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 42%) 1fr', minHeight: '440px' }}>
                        {/* Left Master List */}
                        <div style={{
                          borderRight: '1px solid var(--border-light)',
                          maxHeight: 'min(64vh, 660px)',
                          overflowY: 'auto',
                          padding: '0.75rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.55rem'
                        }}>
                          {auditLogs.map((log: any, idx: any) => {
                            const logId = log.id || log.created_at || idx;
                            const isSelected = (activeDetail?.id || activeDetail?.created_at) === (log.id || log.created_at);
                            const meta = getCatMeta(log.category);
                            const CatIconComp = meta.icon;
                            return (
                              <button
                                key={logId}
                                type="button"
                                onClick={() => setSelectedAuditLogId(logId)}
                                style={{
                                  textAlign: 'left',
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.75rem 0.85rem',
                                  borderRadius: '0.75rem',
                                  border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border-light)'}`,
                                  backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.08)' : 'var(--bg-deep)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.35rem',
                                  boxSizing: 'border-box'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', width: '100%' }}>
                                  <span style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                                    padding: '0.12rem 0.45rem', borderRadius: '999px', fontSize: '0.66rem',
                                    fontWeight: 800, backgroundColor: meta.bg, color: meta.color
                                  }}>
                                    <CatIconComp size={11} color={meta.color} />
                                    <span>{meta.label}</span>
                                  </span>
                                  <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', color: isDark ? '#cbd5e1' : '#334155' }}>
                                    {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
                                  </span>
                                </div>
                                <div title={log.action || 'system.log'} style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--primary)' }}>
                                  {formatAuditActionLabel(log.action)}
                                </div>
                                <div style={{
                                  fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35,
                                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                                }}>
                                  {log.description || log.entity_title || 'Tindakan sistem'}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: isDark ? '#cbd5e1' : '#334155' }}>
                                  <span>{log.actor_name || log.actor_email || 'Sistem'}</span>
                                  <span style={{ fontFamily: 'monospace' }}>{log.ip_address || '127.0.0.1'}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Right Live Inspector Pane */}
                        <div style={{ padding: '1.15rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: 'min(64vh, 660px)', overflowY: 'auto' }}>
                          {activeDetail && (
                            <>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.75rem' }}>
                                <div>
                                  <div title={activeDetail.action || 'system.log'} style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--primary)' }}>
                                    {formatAuditActionLabel(activeDetail.action)}
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem', fontFamily: 'monospace' }}>
                                    Log #{activeDetail.id} - {activeDetail.created_at ? new Date(activeDetail.created_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' }) : '-'}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAuditLogId(activeDetail.id ?? activeDetail.created_at);
                                    setShowAuditDetailModal(true);
                                  }}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '0.35rem', minHeight: '44px',
                                    padding: '0.4rem 0.8rem', borderRadius: '0.55rem', border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-deep)', color: isDark ? '#93c5fd' : '#1d4ed8', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer'
                                  }}
                                >
                                  <Eye size={14} />
                                  <span>Modal Penuh</span>
                                </button>
                              </div>

                              <div style={{ padding: '0.85rem 1rem', borderRadius: '0.75rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Deskripsi Rekaman</div>
                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                  {activeDetail.description || activeDetail.entity_title || 'Tindakan operasional sistem'}
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                                <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.7rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Aktor Pelaksana</div>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.15rem' }}>
                                    {activeDetail.actor_name || activeDetail.actor_email || 'Sistem'}
                                  </div>
                                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                    Role: {formatAuditRoleLabel(activeDetail.actor_role)}
                                  </div>
                                </div>
                                <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.7rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)' }}>
                                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Alamat IP</div>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace', marginTop: '0.15rem' }}>
                                    {activeDetail.ip_address || '127.0.0.1'}
                                  </div>
                                  {activeDetail.chain_seq ? (
                                    <div style={{ fontSize: '0.68rem', color: isDark ? '#34d399' : '#047857', fontFamily: 'monospace' }}>
                                      Chain Seq #{activeDetail.chain_seq}
                                    </div>
                                  ) : null}
                                </div>
                              </div>

                              {(activeDetail.changes || activeDetail.payload) && (
                                <div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                                    <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-primary)' }}>Payload Forensik</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const raw = activeDetail.changes || activeDetail.payload;
                                        navigator.clipboard.writeText(typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2));
                                        setCopiedAuditPayload(true);
                                        showToast('Payload audit disalin ke clipboard');
                                        setTimeout(() => setCopiedAuditPayload(false), 2000);
                                      }}
                                      style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', minHeight: '44px', padding: '0 0.5rem' }}
                                    >
                                      {copiedAuditPayload ? <Check size={13} color={isDark ? '#34d399' : '#047857'} /> : <Copy size={13} />}
                                      <span>{copiedAuditPayload ? 'Tersalin' : 'Salin JSON'}</span>
                                    </button>
                                  </div>
                                  <pre style={{
                                    margin: 0, padding: '0.85rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)',
                                    color: isDark ? '#38bdf8' : '#0369a1', border: '1px solid var(--border-light)', fontSize: '0.72rem', fontFamily: 'monospace',
                                    overflowX: 'auto', maxHeight: '220px'
                                  }}>
                                    {typeof (activeDetail.changes || activeDetail.payload) === 'string'
                                      ? (activeDetail.changes || activeDetail.payload)
                                      : JSON.stringify(activeDetail.changes || activeDetail.payload, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}

                {/* Tablet Ergonomic Pagination Bar & Footer Information */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  padding: '1rem 1.25rem',
                  borderTop: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-deep)'
                }}>
                  {/* Row 1: Balanced Information Bar (Data Counter on Left, Rows-Per-Page Selector on Right) */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    width: '100%'
                  }}>
                    {/* Information Counter */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Menampilkan <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{auditLogs.length ? (auditPage - 1) * auditLimit + 1 : 0}</strong> –{' '}
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{Math.min(auditPage * auditLimit, auditTotal)}</strong> dari{' '}
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{auditTotal}</strong> rekaman data
                      </span>
                    </div>

                    {/* Rows Per Page Selector (Standardized TabletCustomSelect) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      <span>Tampilkan:</span>
                      <TabletCustomSelect
                        value={String(auditLimit)}
                        onChange={(val) => {
                          const newLim = Number(val);
                          setAuditLimit(newLim);
                          setAuditPage(1);
                        }}
                        options={[
                          { value: '15', label: '15 baris' },
                          { value: '25', label: '25 baris' },
                          { value: '50', label: '50 baris' },
                          { value: '100', label: '100 baris' }
                        ]}
                        variant="compact"
                        triggerStyle={{
                          minHeight: '44px',
                          padding: '0 0.65rem',
                          width: 'auto',
                          minWidth: '110px'
                        }}
                        menuWidth={130}
                        ariaLabel="Baris Per Halaman"
                      />
                    </div>
                  </div>

                  {/* Row 2: Centered Tablet Navigation Controls & Quick Jump */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                    gap: '0.45rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--border-light)',
                    width: '100%'
                  }}>
                    {/* First Page */}
                    <button
                      type="button"
                      disabled={auditPage <= 1 || isLoadingAudit}
                      onClick={() => setAuditPage(1)}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                        opacity: auditPage <= 1 ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Halaman Pertama"
                      aria-label="Halaman Pertama"
                    >
                      <ChevronsLeft size={16} />
                    </button>

                    {/* Prev Page */}
                    <button
                      type="button"
                      disabled={auditPage <= 1 || isLoadingAudit}
                      onClick={() => setAuditPage(auditPage - 1)}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                        opacity: auditPage <= 1 ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Halaman Sebelumnya"
                      aria-label="Halaman Sebelumnya"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    {/* Page Number Indicators */}
                    {(() => {
                      const totalPages = Math.max(1, Math.ceil(auditTotal / auditLimit));
                      const pages: (number | string)[] = [];
                      if (totalPages <= 5) {
                        for (let i = 1; i <= totalPages; i++) pages.push(i);
                      } else {
                        pages.push(1);
                        if (auditPage > 3) pages.push('...');
                        const start = Math.max(2, auditPage - 1);
                        const end = Math.min(totalPages - 1, auditPage + 1);
                        for (let i = start; i <= end; i++) pages.push(i);
                        if (auditPage < totalPages - 2) pages.push('...');
                        pages.push(totalPages);
                      }

                      return pages.map((p, pIdx) => {
                        if (typeof p === 'string') {
                          return (
                            <span key={`el-${pIdx}`} style={{ padding: '0 0.35rem', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
                              ...
                            </span>
                          );
                        }
                        const isCur = p === auditPage;
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setAuditPage(p)}
                            style={{
                              minWidth: '44px',
                              height: '44px',
                              borderRadius: '0.55rem',
                              border: `1px solid ${isCur ? '#2563eb' : 'var(--border-light)'}`,
                              backgroundColor: isCur ? '#2563eb' : 'var(--bg-card)',
                              color: isCur ? '#ffffff' : 'var(--text-primary)',
                              fontSize: '0.78rem',
                              fontWeight: isCur ? 800 : 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            {p}
                          </button>
                        );
                      });
                    })()}

                    {/* Next Page */}
                    <button
                      type="button"
                      disabled={auditPage >= Math.ceil(auditTotal / auditLimit) || isLoadingAudit}
                      onClick={() => setAuditPage(auditPage + 1)}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                        opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Halaman Selanjutnya"
                      aria-label="Halaman Selanjutnya"
                    >
                      <ChevronRight size={16} />
                    </button>

                    {/* Last Page */}
                    <button
                      type="button"
                      disabled={auditPage >= Math.ceil(auditTotal / auditLimit) || isLoadingAudit}
                      onClick={() => setAuditPage(Math.max(1, Math.ceil(auditTotal / auditLimit)))}
                      style={{
                        minHeight: '44px',
                        minWidth: '44px',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.55rem',
                        border: '1px solid var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                        opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.15s ease'
                      }}
                      title="Halaman Terakhir"
                      aria-label="Halaman Terakhir"
                    >
                      <ChevronsRight size={16} />
                    </button>

                    {/* Subtle Divider */}
                    <div style={{ width: '1px', height: '24px', backgroundColor: 'var(--border-light)', margin: '0 0.35rem' }} />

                    {/* Quick Jump Input */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 500 }}>Lompat:</span>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, Math.ceil(auditTotal / auditLimit))}
                        value={quickJumpPageInput}
                        onChange={(e) => setQuickJumpPageInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const targetP = parseInt(quickJumpPageInput, 10);
                            const maxP = Math.max(1, Math.ceil(auditTotal / auditLimit));
                            if (!isNaN(targetP) && targetP >= 1 && targetP <= maxP) {
                              setAuditPage(targetP);
                              setQuickJumpPageInput('');
                            }
                          }
                        }}
                        placeholder="Hal"
                        aria-label="Lompat ke halaman"
                        style={{
                          width: '62px',
                          minHeight: '44px',
                          padding: '0.25rem 0.4rem',
                          borderRadius: '0.55rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          textAlign: 'center',
                          outline: 'none'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* CENTERED FORENSIC MODAL INSPECTOR (TABLET) */}
              {showAuditDetailModal && selectedAuditLog && (
                <div
                  style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.65)',
                    backdropFilter: 'blur(4px)',
                    WebkitBackdropFilter: 'blur(4px)',
                    zIndex: 99999,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1.25rem',
                    animation: 'fadeIn 0.2s ease-out'
                  }}
                  onClick={() => setShowAuditDetailModal(false)}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Detail inspeksi log audit"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderRadius: '1rem',
                      border: '1px solid var(--border-light)',
                      maxWidth: '760px',
                      width: '100%',
                      maxHeight: '85vh',
                      display: 'flex',
                      flexDirection: 'column',
                      overflow: 'hidden',
                      boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
                      animation: 'scaleIn 0.22s ease-out'
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Modal Header */}
                    <div style={{
                      padding: '1.15rem 1.35rem',
                      borderBottom: '1px solid var(--border-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span
                          title={selectedAuditLog.action || 'system.log'}
                          style={{
                            fontSize: '0.95rem',
                            fontWeight: 800,
                            color: 'var(--primary)'
                          }}
                        >
                          {formatAuditActionLabel(selectedAuditLog.action)}
                        </span>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          padding: '0.12rem 0.5rem',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(59,130,246,0.18)',
                          color: 'var(--primary)'
                        }}>
                          Log #{selectedAuditLog.id}
                        </span>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {selectedAuditLog.created_at ? new Date(selectedAuditLog.created_at).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' }) : '-'}
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-label="Tutup detail log audit"
                        onClick={() => setShowAuditDetailModal(false)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '0.4rem',
                          borderRadius: '0.5rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          minHeight: '44px',
                          minWidth: '44px'
                        }}
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {/* Modal Body */}
                    <div style={{
                      padding: '1.25rem 1.35rem',
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1rem',
                      WebkitOverflowScrolling: 'touch'
                    }}>
                      {/* Narrative Description Card */}
                      <div style={{
                        padding: '0.95rem 1.15rem',
                        borderRadius: '0.75rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)'
                      }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                          Deskripsi Rekaman Aktivitas:
                        </div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                          {selectedAuditLog.description || selectedAuditLog.target || 'Tindakan operasional sistem'}
                        </div>
                      </div>

                      {/* 2-Column Grid: Actor & Network */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.25rem' }}>
                            Aktor Pengguna (Pelaksana)
                          </div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            {selectedAuditLog.actor_name || selectedAuditLog.actor_email || 'Sistem'}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                            {selectedAuditLog.actor_email || '-'}
                          </div>
                          <div style={{ marginTop: '0.4rem' }}>
                            <span style={{
                              padding: '0.12rem 0.45rem',
                              borderRadius: '4px',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              backgroundColor: selectedAuditLog.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                              color: selectedAuditLog.actor_role === 'superadmin' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#93c5fd' : '#1d4ed8')
                            }}>
                              Role: {formatAuditRoleLabel(selectedAuditLog.actor_role)}
                            </span>
                          </div>
                        </div>

                        <div style={{
                          padding: '0.85rem 1rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.25rem' }}>
                            Alamat IP & Jaringan
                          </div>
                          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                            {selectedAuditLog.ip_address || '127.0.0.1'}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                            {selectedAuditLog.user_agent ? 'Browser Client' : 'Internal Service'}
                          </div>
                        </div>
                      </div>

                      {/* Target Entity Snapshot */}
                      {(selectedAuditLog.entity_type || selectedAuditLog.entity_title || selectedAuditLog.entity_id) && (
                        <div style={{
                          padding: '0.85rem 1.15rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.35rem' }}>
                            Entitas Sasaran (Target)
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{
                              padding: '0.15rem 0.55rem',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              backgroundColor: 'rgba(16, 185, 129, 0.15)',
                              color: isDark ? '#34d399' : '#047857'
                            }}>
                              {formatAuditEntityTypeLabel(selectedAuditLog.entity_type)}
                            </span>
                            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {selectedAuditLog.entity_title || `ID #${selectedAuditLog.entity_id}`}
                            </span>
                            {selectedAuditLog.entity_id && (
                              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                (ID: {selectedAuditLog.entity_id})
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Client User Agent */}
                      {selectedAuditLog.user_agent && (
                        <div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: '0.25rem' }}>
                            Client User-Agent:
                          </div>
                          <div style={{
                            padding: '0.6rem 0.85rem',
                            borderRadius: '0.55rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid var(--border-light)',
                            fontSize: '0.7rem',
                            color: 'var(--text-secondary)',
                            fontFamily: 'monospace',
                            wordBreak: 'break-all'
                          }}>
                            {selectedAuditLog.user_agent}
                          </div>
                        </div>
                      )}

                      {/* Raw Payload / Changes Data Forensik */}
                      {(selectedAuditLog.changes || selectedAuditLog.payload) && (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-primary)' }}>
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
                                color: 'var(--primary)',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                minHeight: '44px',
                                padding: '0 0.55rem'
                              }}
                            >
                              {copiedAuditPayload ? <Check size={14} color={isDark ? '#34d399' : '#047857'} /> : <Copy size={14} />}
                              <span>{copiedAuditPayload ? 'Tersalin' : 'Salin JSON'}</span>
                            </button>
                          </div>
                          <pre style={{
                            margin: 0,
                            padding: '0.95rem',
                            borderRadius: '0.65rem',
                            backgroundColor: 'var(--bg-deep)',
                            color: isDark ? '#38bdf8' : '#0369a1',
                            border: '1px solid var(--border-light)',
                            fontSize: '0.74rem',
                            fontFamily: 'monospace',
                            overflowX: 'auto',
                            maxHeight: '260px'
                          }}>
                            {typeof (selectedAuditLog.changes || selectedAuditLog.payload) === 'string'
                              ? (selectedAuditLog.changes || selectedAuditLog.payload)
                              : JSON.stringify(selectedAuditLog.changes || selectedAuditLog.payload, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>

                    {/* Modal Footer */}
                    <div style={{
                      padding: '0.85rem 1.35rem',
                      borderTop: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-deep)',
                      display: 'flex',
                      justifyContent: 'flex-end'
                    }}>
                      <button
                        type="button"
                        onClick={() => setShowAuditDetailModal(false)}
                        style={{
                          minHeight: '44px',
                          padding: '0.55rem 1.25rem',
                          borderRadius: '0.6rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                </div>
              )}
              </div>
            </div>
          )
  );
};

export default TabletPlatformAuditView;
