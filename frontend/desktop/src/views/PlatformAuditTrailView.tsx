import React from 'react';
import { exportAuditLogsFile, PLATFORM_AUDIT_CATEGORIES, PLATFORM_AUDIT_ROLES, verifyAuditChainApi } from '../../../shared/audit/auditHelpers';
import { formatAuditActionLabel, formatAuditEntityTypeLabel, formatAuditRoleLabel } from '../../../shared/admin/humanLabels';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { Activity, AlertTriangle, Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy, CreditCard, Download, Eye, History, Search, Server, Shield, ShieldAlert, ShieldCheck, ShoppingBag, Store, TrendingUp, User, X } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface PlatformAuditTrailViewProps {
  auditCategoryFilter: any;
  auditLimit: any;
  auditLogs: any[];
  auditPage: any;
  auditRoleFilter: any;
  auditSearchInput: any;
  auditTotal: any;
  auditVerifyReport: any;
  copiedAuditPayload: any;
  debouncedAuditSearch: any;
  isDark: any;
  isExportingAudit: any;
  isLoadingAudit: any;
  isVerifyingAudit: any;
  quickJumpPageInput: any;
  selectedAuditLog: any;
  setAuditCategoryFilter: FlexibleSetter;
  setAuditLimit: FlexibleSetter;
  setAuditPage: FlexibleSetter;
  setAuditRoleFilter: FlexibleSetter;
  setAuditSearchInput: FlexibleSetter;
  setAuditVerifyReport: FlexibleSetter;
  setCopiedAuditPayload: FlexibleSetter;
  setIsExportingAudit: FlexibleSetter;
  setIsVerifyingAudit: FlexibleSetter;
  setQuickJumpPageInput: FlexibleSetter;
  setSelectedAuditLog: FlexibleSetter;
  setShowAuditDetailModal: FlexibleSetter;
  showAuditDetailModal: any;
  showToast: (...args: any[]) => any;
  theme: any;
  token: any;
}

export const PlatformAuditTrailView: React.FC<PlatformAuditTrailViewProps> = ({
  auditCategoryFilter,
  auditLimit,
  auditLogs,
  auditPage,
  auditRoleFilter,
  auditSearchInput,
  auditTotal,
  auditVerifyReport,
  copiedAuditPayload,
  debouncedAuditSearch,
  isDark,
  isExportingAudit,
  isLoadingAudit,
  isVerifyingAudit,
  quickJumpPageInput,
  selectedAuditLog,
  setAuditCategoryFilter,
  setAuditLimit,
  setAuditPage,
  setAuditRoleFilter,
  setAuditSearchInput,
  setAuditVerifyReport,
  setCopiedAuditPayload,
  setIsExportingAudit,
  setIsVerifyingAudit,
  setQuickJumpPageInput,
  setSelectedAuditLog,
  setShowAuditDetailModal,
  showAuditDetailModal,
  showToast,
  theme,
  token,
}) => {
  return (
    <>
      {<div style={{ maxWidth: '1440px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Integrated Filter Toolbar */}
          <div style={{
            padding: '1rem 1.25rem',
            borderRadius: '1rem',
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            boxShadow: theme.cardShadow,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem'
          }}>
            {/* Search Input */}
            <div style={{ position: 'relative', minWidth: '320px', flex: 1 }}>
              <Search size={16} color={theme.textMuted} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                value={auditSearchInput}
                onChange={(e) => setAuditSearchInput(e.target.value)}
                placeholder="Cari slug, nama katalog, ID, aktor, atau aksi..."
                style={{
                  width: '100%',
                  padding: '0.6rem 2.25rem 0.6rem 2.45rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.82rem',
                  boxSizing: 'border-box',
                  outline: 'none'
                }}
              />
              {auditSearchInput && (
                <button
                  type="button"
                  onClick={() => setAuditSearchInput('')}
                  style={{
                    position: 'absolute',
                    right: '0.65rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: theme.textMuted,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Select Filter Dropdowns & Compliance Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              {/* Category Select (Standardized DesktopCustomSelect) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textMuted }}>Kategori:</span>
                <DesktopCustomSelect
                  value={auditCategoryFilter}
                  onChange={(val) => {
                    setAuditCategoryFilter(val);
                    setAuditPage(1);
                  }}
                  highlight={auditCategoryFilter !== 'all'}
                  options={PLATFORM_AUDIT_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))}
                  placeholder="Semua Kategori"
                  style={{ width: 'auto', minWidth: '165px' }}
                  triggerStyle={{
                    height: '36px',
                    padding: '0 0.7rem',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: '0.65rem'
                  }}
                  dropdownStyle={{ minWidth: '205px' }}
                />
              </div>

              {/* Role Select (Standardized DesktopCustomSelect) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: theme.textMuted }}>Aktor:</span>
                <DesktopCustomSelect
                  value={auditRoleFilter}
                  onChange={(val) => {
                    setAuditRoleFilter(val);
                    setAuditPage(1);
                  }}
                  highlight={auditRoleFilter !== 'all'}
                  options={PLATFORM_AUDIT_ROLES.map((r) => ({ value: r.value, label: r.label }))}
                  placeholder="Semua Aktor"
                  style={{ width: 'auto', minWidth: '145px' }}
                  triggerStyle={{
                    height: '36px',
                    padding: '0 0.7rem',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: '0.65rem'
                  }}
                  dropdownStyle={{ minWidth: '175px' }}
                />
              </div>

              {/* Verify Hash Chain Button */}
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
                        ? `Rantai hash utuh (${report.chained_count} rekaman terverifikasi)`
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
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  height: '36px',
                  padding: '0 0.8rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${auditVerifyReport ? (auditVerifyReport.intact ? '#047857' : '#dc2626') : theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: isVerifyingAudit ? 'not-allowed' : 'pointer',
                  opacity: isVerifyingAudit ? 0.65 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                <ShieldCheck size={14} color={auditVerifyReport?.intact === false ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#34d399' : '#047857')} />
                <span>{isVerifyingAudit ? 'Memverifikasi...' : 'Verifikasi Rantai'}</span>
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
                    });
                    showToast(`Berhasil mengekspor ${filename}`, 'success');
                  } catch (err: any) {
                    showToast(err?.message || 'Gagal mengekspor CSV audit', 'error');
                  } finally {
                    setIsExportingAudit(false);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  height: '36px',
                  padding: '0 0.8rem',
                  borderRadius: '0.65rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: isExportingAudit ? 'not-allowed' : 'pointer',
                  opacity: isExportingAudit ? 0.65 : 1,
                  whiteSpace: 'nowrap'
                }}
              >
                <Download size={14} color="#3b82f6" />
                <span>{isExportingAudit ? 'Mengekspor...' : 'Ekspor CSV'}</span>
              </button>
            </div>
          </div>

          {/* Cryptographic Chain Verification Banner */}
          {auditVerifyReport && (
            <div style={{
              padding: '0.75rem 1.1rem',
              borderRadius: '0.85rem',
              border: `1px solid ${auditVerifyReport.intact ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.4)'}`,
              backgroundColor: auditVerifyReport.intact
                ? (isDark ? 'rgba(16, 185, 129, 0.1)' : '#ecfdf5')
                : (isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2'),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                {auditVerifyReport.intact
                  ? <CheckCircle2 size={16} color={isDark ? '#34d399' : '#047857'} />
                  : <AlertTriangle size={16} color={isDark ? '#fca5a5' : '#b91c1c'} />}
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: auditVerifyReport.intact ? (isDark ? '#34d399' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c') }}>
                  {auditVerifyReport.intact ? 'Integritas Rantai Audit Terverifikasi' : 'Anomali Integritas Rantai Terdeteksi'}
                </span>
                <span style={{ fontSize: '0.76rem', color: theme.textSecondary }}>
                  Terverifikasi {auditVerifyReport.chained_count} entri berantai (seq #{auditVerifyReport.last_chain_seq}, legacy {auditVerifyReport.unchained_legacy_count})
                </span>
                {auditVerifyReport.head_hash && (
                  <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: theme.textMuted }}>
                    Head: {auditVerifyReport.head_hash.slice(0, 16)}...
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAuditVerifyReport(null)}
                style={{ background: 'none', border: 'none', color: theme.textMuted, cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.2rem' }}
                aria-label="Tutup status verifikasi"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Enterprise Comprehensive Data Table */}
          <div style={{
            borderRadius: '1rem',
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            boxShadow: theme.cardShadow,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: '900px', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                    borderBottom: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em'
                  }}>
                    <th style={{ padding: '0.85rem 0.75rem', width: '106px' }}>Waktu &amp; Tanggal</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '166px' }}>Kode Aksi</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '112px' }}>Kategori</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '164px' }}>Aktor Pelaksana</th>
                    <th style={{ padding: '0.85rem 0.65rem' }}>Deskripsi &amp; Target</th>
                    <th style={{ padding: '0.85rem 0.65rem', width: '104px' }}>Alamat IP</th>
                    <th style={{ padding: '0.85rem 0.75rem', width: '112px', textAlign: 'center' }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingAudit && auditLogs.length === 0 ? (
                    [1, 2, 3, 4, 5].map((n) => (
                      <tr key={n} style={{ borderBottom: `1px solid ${theme.border}`, opacity: 0.5 }}>
                        <td colSpan={7} style={{ padding: '1rem 1.15rem' }}>
                          <div style={{ height: '16px', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)', borderRadius: '4px' }} />
                        </td>
                      </tr>
                    ))
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
                        <History size={42} color="#94a3b8" style={{ margin: '0 auto 0.75rem' }} />
                        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: theme.textPrimary }}>
                          Tidak ada rekaman audit ditemukan
                        </div>
                        <div style={{ fontSize: '0.78rem', color: theme.textSecondary, marginTop: '0.35rem' }}>
                          Ubah kata kunci pencarian atau sesuaikan filter kategori untuk melihat rekaman lainnya.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => {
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
                        catColor = isDark ? '#a5b4fc' : '#4338ca';
                        catBg = isDark ? 'rgba(99, 102, 241, 0.18)' : '#e0e7ff';
                        catIcon = Activity;
                        catLabel = 'Pengaturan';
                      } else if (cat === 'system') {
                        catColor = isDark ? '#67e8f9' : '#0e7490';
                        catBg = isDark ? 'rgba(6, 182, 212, 0.18)' : '#cffafe';
                        catIcon = Server;
                        catLabel = 'Sistem';
                      }
                      const CatIconComp = catIcon;

                      return (
                        <tr
                          key={log.id || log.created_at}
                          style={{
                            borderBottom: `1px solid ${theme.border}`,
                            transition: 'background-color 0.15s ease'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.015)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          {/* Waktu & Tanggal */}
                          <td style={{ padding: '0.8rem 0.75rem', whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 700, color: theme.textPrimary, fontFamily: 'monospace', fontSize: '0.76rem' }}>
                              {log.created_at ? new Date(log.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'}
                            </div>
                            <div style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                              {log.created_at ? new Date(log.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                            </div>
                          </td>

                          {/* Kode Aksi */}
                          <td style={{ padding: '0.8rem 0.65rem', wordBreak: 'break-word' }}>
                            <span
                              title={log.action || 'system.log'}
                              style={{
                                fontWeight: 700,
                                color: isDark ? '#93c5fd' : '#1d4ed8',
                                fontSize: '0.73rem',
                                backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(59, 130, 246, 0.08)',
                                padding: '0.22rem 0.5rem',
                                borderRadius: '6px',
                                display: 'inline-block',
                                maxWidth: '100%',
                                overflowWrap: 'anywhere'
                              }}
                            >
                              {formatAuditActionLabel(log.action)}
                            </span>
                          </td>

                          {/* Kategori */}
                          <td style={{ padding: '0.8rem 0.65rem' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '999px',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              backgroundColor: catBg,
                              color: catColor,
                              whiteSpace: 'nowrap'
                            }}>
                              <CatIconComp size={11} color={catColor} />
                              <span>{catLabel}</span>
                            </span>
                          </td>

                          {/* Aktor Pelaksana */}
                          <td style={{ padding: '0.8rem 0.65rem', overflow: 'hidden' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <div style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '50%',
                                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <User size={13} color={theme.textSecondary} />
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontWeight: 800, color: theme.textPrimary, fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {log.actor_name || log.actor_email || 'Sistem'}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: theme.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {log.actor_email || '-'}
                                </div>
                              </div>
                              <span
                                title={log.actor_role || 'staf'}
                                style={{
                                  padding: '0.08rem 0.38rem',
                                  borderRadius: '4px',
                                  fontSize: '0.62rem',
                                  fontWeight: 800,
                                  backgroundColor: log.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                                  color: log.actor_role === 'superadmin' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#93c5fd' : '#1d4ed8'),
                                  flexShrink: 0
                                }}
                              >
                                {formatAuditRoleLabel(log.actor_role)}
                              </span>
                            </div>
                          </td>

                          {/* Deskripsi & Target */}
                          <td style={{ padding: '0.8rem 0.65rem', overflowWrap: 'anywhere' }}>
                            <div style={{ color: theme.textPrimary, fontWeight: 500, lineHeight: 1.4, fontSize: '0.78rem' }}>
                              {log.description || log.entity_title || 'Tindakan sistem'}
                            </div>
                            {(log.entity_title || log.entity_type) && (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.68rem', color: theme.textMuted, marginTop: '0.18rem', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 700 }}>Target:</span>
                                {log.entity_type && (
                                  <span title={log.entity_type} style={{ color: theme.textSecondary, fontWeight: 700 }}>
                                    {formatAuditEntityTypeLabel(log.entity_type)}
                                  </span>
                                )}
                                {log.entity_title && (
                                  <span style={{ color: theme.textSecondary, fontWeight: 600 }}>
                                    {log.entity_type ? `• ${log.entity_title}` : log.entity_title}
                                  </span>
                                )}
                                {log.entity_id ? <span>(ID: #{log.entity_id})</span> : null}
                              </div>
                            )}
                          </td>

                          {/* Alamat IP */}
                          <td style={{ padding: '0.8rem 0.65rem', fontFamily: 'monospace', fontSize: '0.71rem', color: theme.textSecondary, wordBreak: 'break-all' }}>
                            {log.ip_address || '127.0.0.1'}
                          </td>

                          {/* Aksi: Tombol Detail */}
                          <td style={{ padding: '0.8rem 0.75rem', textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAuditLog(log);
                                setShowAuditDetailModal(true);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.32rem 0.62rem',
                                borderRadius: '0.5rem',
                                border: `1px solid ${theme.border}`,
                                backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc',
                                color: isDark ? '#93c5fd' : '#1d4ed8',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                whiteSpace: 'nowrap'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.15)';
                                e.currentTarget.style.borderColor = '#3b82f6';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc';
                                e.currentTarget.style.borderColor = theme.border;
                              }}
                            >
                              <Eye size={13} color={isDark ? '#93c5fd' : '#1d4ed8'} />
                              <span>Inspeksi</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Enterprise Pagination Bar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.85rem 1.25rem',
              borderTop: `1px solid ${theme.border}`,
              backgroundColor: isDark ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.01)',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}>
              {/* Rows Per Page Selector & Counter */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: theme.textSecondary }}>
                  <span>Tampilkan:</span>
                  <DesktopCustomSelect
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
                    style={{ width: 'auto', minWidth: '115px' }}
                    triggerStyle={{
                      height: '32px',
                      padding: '0 0.65rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      borderRadius: '0.45rem'
                    }}
                    dropdownStyle={{ minWidth: '120px' }}
                  />
                </div>

                <span style={{ fontSize: '0.78rem', color: theme.textMuted }}>
                  Menampilkan <strong style={{ color: theme.textPrimary }}>{auditLogs.length ? (auditPage - 1) * auditLimit + 1 : 0}</strong> –{' '}
                  <strong style={{ color: theme.textPrimary }}>{Math.min(auditPage * auditLimit, auditTotal)}</strong> dari{' '}
                  <strong style={{ color: theme.textPrimary }}>{auditTotal}</strong> rekaman data
                </span>
              </div>

              {/* Numbered Page Buttons & Quick Jump */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {/* First Page */}
                <button
                  type="button"
                  disabled={auditPage <= 1 || isLoadingAudit}
                  onClick={() => setAuditPage(1)}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: auditPage <= 1 ? 0.35 : 1
                  }}
                  title="Halaman Pertama"
                >
                  <ChevronsLeft size={16} />
                </button>

                {/* Prev Page */}
                <button
                  type="button"
                  disabled={auditPage <= 1 || isLoadingAudit}
                  onClick={() => setAuditPage(auditPage - 1)}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: auditPage <= 1 ? 0.35 : 1
                  }}
                  title="Halaman Sebelumnya"
                >
                  <ChevronLeft size={16} />
                </button>

                {/* Page Number Indicators */}
                {(() => {
                  const totalPages = Math.max(1, Math.ceil(auditTotal / auditLimit));
                  const pages: (number | string)[] = [];
                  if (totalPages <= 7) {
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

                  return pages.map((p, idx) => {
                    if (typeof p === 'string') {
                      return (
                        <span key={`el-${idx}`} style={{ padding: '0 0.25rem', color: theme.textMuted, fontSize: '0.78rem' }}>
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
                          minWidth: '32px',
                          height: '32px',
                          borderRadius: '0.5rem',
                          border: `1px solid ${isCur ? '#2563eb' : theme.border}`,
                          backgroundColor: isCur ? '#2563eb' : 'transparent',
                          color: isCur ? '#ffffff' : theme.textPrimary,
                          fontSize: '0.76rem',
                          fontWeight: isCur ? 800 : 600,
                          cursor: 'pointer'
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
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                    opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1
                  }}
                  title="Halaman Selanjutnya"
                >
                  <ChevronRight size={16} />
                </button>

                {/* Last Page */}
                <button
                  type="button"
                  disabled={auditPage >= Math.ceil(auditTotal / auditLimit) || isLoadingAudit}
                  onClick={() => setAuditPage(Math.max(1, Math.ceil(auditTotal / auditLimit)))}
                  style={{
                    padding: '0.35rem 0.55rem',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: auditPage >= Math.ceil(auditTotal / auditLimit) ? 'not-allowed' : 'pointer',
                    opacity: auditPage >= Math.ceil(auditTotal / auditLimit) ? 0.35 : 1
                  }}
                  title="Halaman Terakhir"
                >
                  <ChevronsRight size={16} />
                </button>

                {/* Quick Jump Input */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginLeft: '0.45rem' }}>
                  <span style={{ fontSize: '0.74rem', color: theme.textMuted }}>Lompat:</span>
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
                    style={{
                      width: '62px',
                      padding: '0.25rem 0.45rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.surface,
                      color: theme.textPrimary,
                      fontSize: '0.76rem',
                      textAlign: 'center',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* CENTERED FORENSIC MODAL INSPECTOR */}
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
                padding: '1.5rem',
                animation: 'fadeIn 0.2s ease-out'
              }}
              onClick={() => setShowAuditDetailModal(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Detail inspeksi log audit"
                style={{
                  backgroundColor: theme.surface,
                  borderRadius: '1.15rem',
                  border: `1px solid ${theme.border}`,
                  maxWidth: '820px',
                  width: '100%',
                  maxHeight: '88vh',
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
                  padding: '1.15rem 1.5rem',
                  borderBottom: `1px solid ${theme.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span
                      title={selectedAuditLog.action || 'system.log'}
                      style={{
                        fontSize: '0.96rem',
                        fontWeight: 800,
                        color: isDark ? '#93c5fd' : '#1d4ed8'
                      }}
                    >
                      {formatAuditActionLabel(selectedAuditLog.action)}
                    </span>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#dbeafe',
                      color: isDark ? '#93c5fd' : '#1d4ed8'
                    }}>
                      Log #{selectedAuditLog.id}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: theme.textMuted, fontFamily: 'monospace' }}>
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
                      color: theme.textMuted,
                      cursor: 'pointer',
                      padding: '0.35rem',
                      borderRadius: '0.5rem',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Modal Body */}
                <div style={{
                  padding: '1.35rem 1.5rem',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem'
                }}>
                  {/* Narrative Description Card */}
                  <div style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '0.85rem',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                    border: `1px solid ${theme.border}`
                  }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: theme.textMuted, marginBottom: '0.3rem' }}>
                      Deskripsi Rekaman Aktivitas:
                    </div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 600, color: theme.textPrimary, lineHeight: 1.5 }}>
                      {selectedAuditLog.description || selectedAuditLog.target || 'Tindakan operasional sistem'}
                    </div>
                  </div>

                  {/* 2-Column Grid: Actor & Network */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                    <div style={{
                      padding: '1rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.25rem' }}>
                        Aktor Pengguna (Pelaksana)
                      </div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary }}>
                        {selectedAuditLog.actor_name || selectedAuditLog.actor_email || 'Sistem'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: theme.textSecondary, marginTop: '0.1rem' }}>
                        {selectedAuditLog.actor_email || '-'}
                      </div>
                      <div style={{ marginTop: '0.45rem' }}>
                        <span
                          title={selectedAuditLog.actor_role || 'staf'}
                          style={{
                            padding: '0.15rem 0.5rem',
                            borderRadius: '4px',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            backgroundColor: selectedAuditLog.actor_role === 'superadmin' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                            color: selectedAuditLog.actor_role === 'superadmin' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#93c5fd' : '#1d4ed8')
                          }}
                        >
                          Role: {formatAuditRoleLabel(selectedAuditLog.actor_role)}
                        </span>
                      </div>
                    </div>

                    <div style={{
                      padding: '1rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.25rem' }}>
                        Alamat IP & Jaringan
                      </div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary, fontFamily: 'monospace' }}>
                        {selectedAuditLog.ip_address || '127.0.0.1'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: theme.textMuted, marginTop: '0.35rem' }}>
                        {selectedAuditLog.user_agent ? 'Browser Client' : 'Internal Service'}
                      </div>
                    </div>
                  </div>

                  {/* Target Entity Snapshot */}
                  {(selectedAuditLog.entity_type || selectedAuditLog.entity_title || selectedAuditLog.entity_id) && (
                    <div style={{
                      padding: '0.9rem 1.15rem',
                      borderRadius: '0.85rem',
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      border: `1px solid ${theme.border}`
                    }}>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.35rem' }}>
                        Entitas Sasaran (Target)
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <span
                          title={selectedAuditLog.entity_type || 'entity'}
                          style={{
                            padding: '0.2rem 0.6rem',
                            borderRadius: '6px',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#d1fae5',
                            color: isDark ? '#34d399' : '#065f46'
                          }}
                        >
                          {formatAuditEntityTypeLabel(selectedAuditLog.entity_type)}
                        </span>
                        <span style={{ fontSize: '0.88rem', fontWeight: 700, color: theme.textPrimary }}>
                          {selectedAuditLog.entity_title || `ID #${selectedAuditLog.entity_id}`}
                        </span>
                        {selectedAuditLog.entity_id && (
                          <span style={{ fontSize: '0.76rem', color: theme.textMuted, fontFamily: 'monospace' }}>
                            (ID: {selectedAuditLog.entity_id})
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Client User Agent */}
                  {selectedAuditLog.user_agent && (
                    <div>
                      <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: 700, marginBottom: '0.3rem' }}>
                        Client User-Agent:
                      </div>
                      <div style={{
                        padding: '0.65rem 0.85rem',
                        borderRadius: '0.6rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : '#f8fafc',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.72rem',
                        color: theme.textSecondary,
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
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: theme.textPrimary }}>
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
                            color: isDark ? '#93c5fd' : '#1d4ed8',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                        >
                          {copiedAuditPayload ? <Check size={14} color={isDark ? '#34d399' : '#047857'} /> : <Copy size={14} />}
                          <span>{copiedAuditPayload ? 'Tersalin' : 'Salin JSON'}</span>
                        </button>
                      </div>
                      <pre style={{
                        margin: 0,
                        padding: '1rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(0,0,0,0.45)' : '#0f172a',
                        color: '#38bdf8',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.76rem',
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
                  padding: '1rem 1.5rem',
                  borderTop: `1px solid ${theme.border}`,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.01)',
                  display: 'flex',
                  justifyContent: 'flex-end'
                }}>
                  <button
                    type="button"
                    onClick={() => setShowAuditDetailModal(false)}
                    style={{
                      padding: '0.6rem 1.25rem',
                      borderRadius: '0.65rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                      color: theme.textPrimary,
                      fontSize: '0.82rem',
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
        </div>}
    </>
  );
};
