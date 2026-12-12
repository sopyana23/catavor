import { Tag, ExternalLink, Package, Store, AlertCircle, AlertTriangle, Clock, CheckCircle2, ShieldAlert, XCircle, Lock, FileText, ChevronDown, Info, User, Copy, RefreshCw, ShieldCheck, Search, Layers, Sliders, Scale } from 'lucide-react';
import { formatReportStatusLabel, formatReportActionLabel } from '../../../../shared/moderation/itemModerationBadge';
import {
  getDefaultActionForDecision,
  getModerationActionLabel,
  getModerationDecisionContextCopy,
  isHighImpactModerationAction,
  requiresMandatoryOfficialReason,
} from '../../../../shared/admin/humanLabels';
import { ImpactConfirmDialog } from '../../../../shared/admin/ImpactConfirmDialog';
import { AdminAppealsQueuePanel } from '../../../../shared/admin/AdminAppealsQueuePanel';
import { MobileCustomSelect } from '../MobileCustomSelect';
import React, { useState } from 'react';

export interface MobilePlatformReportsViewProps {
  ctx: Record<string, any>;
}

export const MobilePlatformReportsView: React.FC<MobilePlatformReportsViewProps> = ({ ctx }) => {
  const {
    activeView,
    canAccessCompliance,
    canManageReports,
    canSuspendStores,
    fetchReportsList,
    formatCatalogType,
    handleCloseModerationPage,
    handleCopyReportWarning,
    handleOpenModerationPage,
    handleUpdateReportStatus,
    isDark,
    isSubmittingModeration,
    mobileReportStatusOptions,
    mobileReportTargetOptions,
    moderationAction,
    moderationModalReport,
    moderationNotes,
    moderationOfficialReason,
    moderationStatus,
    moderationSuspendDays,
    reportActiveEvidence,
    reportMetrics,
    reportPriorHistory,
    reports,
    reportsFilter,
    reportsLoading,
    reportsPagination,
    reportsSearchQuery,
    reportsTargetFilter,
    setBannedConfirmAcknowledged,
    setBannedConfirmModalReport,
    setCrudDropdownPicker,
    setModerationAction,
    setModerationNotes,
    setModerationOfficialReason,
    setModerationStatus,
    setModerationSuspendDays,
    setReportsFilter,
    setReportsSearchQuery,
    setReportsTargetFilter,
    setShowModerationConfirmModal,
    showToast,
    theme,
  } = ctx;

  const [reportsSubTab, setReportsSubTab] = useState<'reports' | 'appeals'>('reports');
  const [showImpactConfirm, setShowImpactConfirm] = useState(false);

  const decisionCopy = getModerationDecisionContextCopy(moderationStatus);
  const officialReasonRequired = requiresMandatoryOfficialReason(moderationAction);
  const isPermanentBanAction =
    moderationAction === 'item_banned' ||
    moderationAction === 'catalog_banned' ||
    moderationAction === 'account_banned' ||
    moderationStatus === 'banned';

  return (
    <>
{activeView === 'reports' && canAccessCompliance && (
        moderationModalReport ? (
          /* ========================================================================= */
          /* 3A. DEDICATED REPORT MODERATION & ENFORCEMENT ACTION PAGE                */
          /* ========================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingBottom: '0' }}>
            {/* Section 1: Entity Profile & Evidence Card */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              {/* Card Meta Row: Target Badge + Ticket + Inspeksi Publik */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '0.22rem 0.55rem',
                    borderRadius: '0.45rem',
                    backgroundColor: moderationModalReport.target_type === 'catalog' ? 'rgba(168, 85, 247, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                    color: moderationModalReport.target_type === 'catalog' ? (isDark ? '#d8b4fe' : '#7e22ce') : (isDark ? '#38bdf8' : '#0369a1'),
                    border: `1px solid ${moderationModalReport.target_type === 'catalog' ? 'rgba(168, 85, 247, 0.3)' : 'rgba(14, 165, 233, 0.3)'}`,
                    letterSpacing: '0.02em'
                  }}>
                    {moderationModalReport.target_type === 'catalog' ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                  </span>
                  {moderationModalReport.target_type === 'item' && (
                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      padding: '0.22rem 0.55rem',
                      borderRadius: '0.45rem',
                      backgroundColor: 'rgba(14, 165, 233, 0.12)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`,
                      letterSpacing: '0.02em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem'
                    }}>
                      <Tag size={11} />
                      {formatCatalogType(moderationModalReport.item_type || moderationModalReport.fauna?.product_type || moderationModalReport.product_type)}
                    </span>
                  )}
                  <span style={{
                    fontFamily: 'monospace',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: theme.textSecondary,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '0.45rem',
                    border: `1px solid ${theme.border}`
                  }}>
                    {moderationModalReport.report_number || `#RPT-${moderationModalReport.id}`}
                  </span>
                </div>

                {moderationModalReport.store_slug && (
                  <a
                    href={`/${moderationModalReport.store_slug}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      minHeight: '44px',
                      padding: '0.3rem 0.75rem',
                      borderRadius: '0.55rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(3, 105, 161, 0.08)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(3, 105, 161, 0.2)'}`,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                      flexShrink: 0
                    }}
                  >
                    <ExternalLink size={13} />
                    <span>Inspeksi Publik</span>
                  </a>
                )}
              </div>

              {/* Entity Title */}
              <div>
                <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 800, color: theme.textMuted, letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                  Entitas Terlapor
                </div>
                <div style={{
                  fontSize: '0.96rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.45rem',
                  lineHeight: 1.35
                }}>
                  {moderationModalReport.target_type === 'item' ? (
                    <>
                      <Package size={17} style={{ color: '#0ea5e9', flexShrink: 0, marginTop: '2px' }} />
                      <span>{moderationModalReport.item_name || 'Item Tanpa Nama'}</span>
                    </>
                  ) : (
                    <>
                      <Store size={17} style={{ color: '#a855f7', flexShrink: 0, marginTop: '2px' }} />
                      <span>{moderationModalReport.store_title || moderationModalReport.store_slug || 'Profil Katalog'}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Details Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.75rem 1rem',
                padding: '0.85rem',
                borderRadius: '0.75rem',
                backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                border: `1px solid ${theme.border}`
              }}>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Profil Bisnis / Usaha</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary, wordBreak: 'break-word' }}>
                    {moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog'}
                  </span>
                </div>
                {moderationModalReport.target_type === 'item' ? (
                  <div>
                    <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Jenis / Tipe Katalog</span>
                    <span style={{
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      color: isDark ? '#38bdf8' : '#0369a1',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(14, 165, 233, 0.1)',
                      padding: '0.12rem 0.5rem',
                      borderRadius: '0.4rem',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      width: 'fit-content'
                    }}>
                      <Tag size={11} />
                      {formatCatalogType(moderationModalReport.item_type || moderationModalReport.fauna?.product_type || moderationModalReport.product_type)}
                    </span>
                  </div>
                ) : (
                  <div>
                    <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Jenis Entitas</span>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary }}>
                      Profil Katalog Lengkap
                    </span>
                  </div>
                )}
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Kategori Pelanggaran</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c', wordBreak: 'break-word', lineHeight: 1.3 }}>
                    {moderationModalReport.reason_label || moderationModalReport.reason_category || 'Lainnya'}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Status Peninjauan</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: theme.textPrimary }}>
                    {formatReportStatusLabel(moderationModalReport.status)}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Email Pelapor</span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: theme.textSecondary, wordBreak: 'break-all' }}>
                    {moderationModalReport.reporter_email || '-'}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Alamat IP Pelapor</span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: theme.textSecondary }}>
                    {moderationModalReport.reporter_ip || '-'}
                  </span>
                </div>
              </div>

              {/* Evidence Quote */}
              {moderationModalReport.description && (
                <div style={{
                  padding: '0.75rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(244, 63, 94, 0.08)' : 'rgba(244, 63, 94, 0.04)',
                  border: `1px solid ${isDark ? 'rgba(244, 63, 94, 0.25)' : 'rgba(244, 63, 94, 0.15)'}`
                }}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <AlertCircle size={13} />
                    <span>Kutipan Barang Bukti & Keluhan Pelapor:</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: theme.textPrimary, lineHeight: 1.5, fontStyle: 'italic' }}>
                    "{moderationModalReport.description}"
                  </p>
                </div>
              )}

              {/* Multi-Reporter Active Evidence Timeline */}
              {reportActiveEvidence && reportActiveEvidence.length > 0 && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.05)',
                  border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.3)' : 'rgba(239, 68, 68, 0.2)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <AlertTriangle size={14} />
                      <span>{reportActiveEvidence.length} Laporan Lain untuk Entitas Ini</span>
                    </div>
                    <span style={{ fontSize: '0.64rem', padding: '0.1rem 0.4rem', borderRadius: '0.35rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: isDark ? '#fca5a5' : '#b91c1c', fontWeight: 800 }}>
                      KASUS JAMAK
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                    Pengguna lain juga melaporkan entitas ini. Menindak kasus ini akan otomatis memperbarui seluruh laporan terkait.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.2rem' }}>
                    {reportActiveEvidence.map((ae: any, idx: number) => (
                      <div key={ae.id || idx} style={{
                        padding: '0.65rem',
                        borderRadius: '0.6rem',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.8)',
                        border: `1px solid ${theme.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: theme.textPrimary }}>
                            {ae.report_number || `#RPT-${ae.id}`}
                          </span>
                          <span style={{ color: theme.textMuted }}>
                            {ae.created_at ? new Date(ae.created_at).toLocaleString('id-ID') : '-'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c' }}>
                          {ae.reason_label || ae.reason_category}
                        </div>
                        {ae.description && (
                          <div style={{ fontSize: '0.72rem', color: theme.textSecondary, fontStyle: 'italic', lineHeight: 1.35 }}>
                            "{ae.description}"
                          </div>
                        )}
                        <div style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                          Pelapor: {ae.reporter_email || ae.reporter_ip || 'Anonim'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Prior Review History Ledger (Audit Context) */}
              {reportPriorHistory && reportPriorHistory.length > 0 && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(14, 165, 233, 0.08)' : 'rgba(14, 165, 233, 0.04)',
                  border: `1px solid ${isDark ? 'rgba(14, 165, 233, 0.25)' : 'rgba(14, 165, 233, 0.18)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Clock size={14} />
                    <span>Rekam Jejak Peninjauan Terdahulu ({reportPriorHistory.length})</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textSecondary, lineHeight: 1.35 }}>
                    Entitas ini pernah dilaporkan dan diselesaikan sebelumnya:
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {reportPriorHistory.map((ph: any, pidx: number) => (
                      <div key={ph.id || pidx} style={{
                        padding: '0.55rem 0.65rem',
                        borderRadius: '0.55rem',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#ffffff',
                        border: `1px solid ${theme.border}`,
                        fontSize: '0.7rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, color: theme.textPrimary }}>
                            {ph.report_number || `#RPT-${ph.id}`} • Status: <strong style={{ color: ph.status === 'dismissed' ? (isDark ? '#cbd5e1' : '#475569') : (ph.status === 'action_taken' ? (isDark ? '#fda4af' : '#be123c') : (isDark ? '#34d399' : '#047857')) }}>{formatReportStatusLabel(ph.status)}</strong>
                          </span>
                          <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                            {ph.reviewed_at ? new Date(ph.reviewed_at).toLocaleDateString('id-ID') : '-'}
                          </span>
                        </div>
                        {ph.action_taken && ph.action_taken !== 'none' && (
                          <div style={{ fontSize: '0.68rem', color: isDark ? '#fda4af' : '#be123c', fontWeight: 700 }}>
                            Sanksi Diterapkan: {formatReportActionLabel(ph.action_taken)}
                          </div>
                        )}
                        {ph.admin_notes && (
                          <div style={{ fontSize: '0.68rem', color: theme.textSecondary, fontStyle: 'italic' }}>
                            Catatan Admin: "{ph.admin_notes}"
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Update Status Laporan */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} style={{ color: '#f59e0b' }} />
                  <span>Status Peninjauan Laporan</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: theme.textMuted }}>
                  Tentukan status progres investigasi laporan kepatuhan ini.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.55rem' }}>
                {[
                  { value: 'investigating', label: 'Investigasi Aktif', color: isDark ? '#fbbf24' : '#92400e', desc: 'Audit sedang berjalan & verifikasi bukti' },
                  { value: 'action_taken', label: 'Sanksi Sementara', color: isDark ? '#fda4af' : '#be123c', desc: 'Peringatan resmi, perbaikan item, atau suspend sementara' },
                  { value: 'banned', label: 'Banned Permanen', color: isDark ? '#fca5a5' : '#b91c1c', desc: 'Sanksi final pemblokiran permanen katalog & blokir buat katalog baru' },
                  { value: 'resolved', label: 'Selesai & Pulih', color: isDark ? '#34d399' : '#047857', desc: 'Kasus selesai & sanksi dipulihkan' },
                  { value: 'dismissed', label: 'Ditolak (Dismiss)', color: isDark ? '#cbd5e1' : '#475569', desc: 'Laporan tidak valid atau palsu' }
                ].map(opt => {
                  const isSelected = moderationStatus === opt.value;
                  const targetType = moderationModalReport?.target_type === 'item' ? 'item' : 'catalog';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setModerationStatus(opt.value);
                        setModerationAction(getDefaultActionForDecision(opt.value, targetType));
                      }}
                      style={{
                        padding: '0.75rem',
                        borderRadius: '0.75rem',
                        border: isSelected ? `2px solid ${opt.color}` : `1px solid ${theme.border}`,
                        backgroundColor: isSelected ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.03)') : 'transparent',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 800, color: isSelected ? opt.color : theme.textPrimary }}>
                          {opt.label}
                        </span>
                        {isSelected && (
                          <CheckCircle2 size={15} style={{ color: opt.color }} />
                        )}
                      </div>
                      <span style={{ fontSize: '0.67rem', color: theme.textMuted, lineHeight: 1.35 }}>
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Tindakan Penegakan Sistem (Real-time Enforcement) */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldAlert size={16} style={{ color: '#f43f5e' }} />
                  <span>{decisionCopy.sectionTitle}</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: theme.textMuted }}>
                  {decisionCopy.needsActionPicker
                    ? 'Pilih sanksi atau pemulihan yang sesuai dengan keputusan peninjauan di atas.'
                    : 'Tahap ini hanya memperbarui status laporan tanpa menjatuhkan sanksi otomatis.'}
                </p>
              </div>

              {/* Dropdown Modal Trigger (hanya tampil saat keputusan memerlukan pemilihan sanksi/pemulihan) */}
              {decisionCopy.needsActionPicker && (() => {
                const getModerationActionConfig = (action: string) => {
                  switch (action) {
                    case 'warning_issued':
                      return {
                        label: 'Terbitkan Peringatan Resmi (Strike)',
                        desc: 'Notifikasi peringatan kepatuhan dikirim ke pengelola katalog',
                        icon: AlertTriangle,
                        color: '#f59e0b',
                        badge: 'PERINGATAN',
                        badgeColor: '#f59e0b'
                      };
                    case 'item_needs_fix':
                      return {
                        label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki',
                        desc: 'Disembunyikan, pengelola diizinkan edit data untuk diajukan ulang',
                        icon: AlertTriangle,
                        color: '#f59e0b',
                        badge: 'PERLU EDIT',
                        badgeColor: '#f59e0b'
                      };
                    case 'item_locked':
                    case 'item_hidden':
                      return {
                        label: 'Nonaktifkan & Kunci: Pelanggaran Keras',
                        desc: 'Disembunyikan & kunci edit (read-only), hanya klarifikasi banding atau hapus',
                        icon: XCircle,
                        color: '#ef4444',
                        badge: 'TERKUNCI',
                        badgeColor: '#ef4444'
                      };
                    case 'item_banned':
                      return {
                        label: 'Blokir & Hapus Item (Banned Permanen)',
                        desc: 'Hapus permanen dari inventaris katalog & pulihkan kuota pengelola seketika',
                        icon: ShieldAlert,
                        color: '#ef4444',
                        badge: 'BANNED ITEM',
                        badgeColor: '#ef4444'
                      };
                    case 'item_restored':
                      return {
                        label: 'Pulihkan / Aktifkan Item',
                        desc: 'Item dipulihkan dan dapat kembali diakses publik',
                        icon: CheckCircle2,
                        color: '#10b981',
                        badge: 'AKTIF',
                        badgeColor: '#10b981'
                      };
                    case 'catalog_suspended':
                      return {
                        label: 'Tangguhkan Sementara Katalog (Suspend)',
                        desc: 'Seluruh etalase profil katalog dibekukan sementara sesuai durasi yang dipilih',
                        icon: Lock,
                        color: '#dc2626',
                        badge: 'SUSPEND',
                        badgeColor: '#dc2626'
                      };
                    case 'catalog_banned':
                      return {
                        label: 'Blokir Permanen Katalog (Banned)',
                        desc: 'Blokir permanen katalog ini & blokir pembuatan katalog baru pada akun pemilik (bukan pemblokiran akun penuh)',
                        icon: ShieldAlert,
                        color: '#b91c1c',
                        badge: 'BANNED KATALOG',
                        badgeColor: '#b91c1c'
                      };
                    case 'account_banned':
                      return {
                        label: 'Blokir Permanen Akun & Seluruh Katalog',
                        desc: 'Nonaktifkan permanen akun pemilik beserta seluruh katalog yang dimiliki akun tersebut',
                        icon: ShieldAlert,
                        color: '#991b1b',
                        badge: 'BANNED AKUN',
                        badgeColor: '#991b1b'
                      };
                    case 'catalog_reactivated':
                      return {
                        label: 'Pulihkan / Aktifkan Profil Katalog',
                        desc: 'Cabut sanksi penangguhan dan buka etalase profil katalog',
                        icon: Store,
                        color: '#10b981',
                        badge: 'PULIHKAN',
                        badgeColor: '#10b981'
                      };
                    case 'none':
                    default:
                      return {
                        label: 'Tanpa Sanksi Otomatis',
                        desc: 'Hanya mencatat investigasi tanpa mengubah status',
                        icon: FileText,
                        color: theme.textSecondary,
                        badge: 'CATATAN',
                        badgeColor: '#64748b'
                      };
                  }
                };

                const activeCfg = getModerationActionConfig(moderationAction);
                const ActiveIcon = activeCfg.icon;
                const isItem = moderationModalReport.target_type === 'item';

                const getAllowedActionsForDecision = (): Array<{ value: string; label: string; desc: string }> => {
                  const allMap: Record<string, { value: string; label: string; desc: string }> = {
                    none: {
                      value: 'none',
                      label: 'Tanpa Sanksi Otomatis',
                      desc: 'Catat temuan investigasi & perbarui status tanpa sanksi otomatis pada profil katalog maupun item'
                    },
                    warning_issued: {
                      value: 'warning_issued',
                      label: 'Terbitkan Peringatan Resmi (Strike)',
                      desc: 'Kirim surat notifikasi peringatan resmi kepatuhan ke pengelola katalog'
                    },
                    item_needs_fix: {
                      value: 'item_needs_fix',
                      label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki',
                      desc: 'Sembunyikan dari publik namun pengelola diizinkan mengedit foto/deskripsi/spesifikasi untuk diajukan ulang'
                    },
                    item_locked: {
                      value: 'item_locked',
                      label: 'Nonaktifkan & Kunci: Pelanggaran Kebijakan Keras',
                      desc: 'Sembunyikan dari publik dan kunci fitur edit (read-only) karena indikasi pelanggaran kebijakan keras/fatal. Hanya banding atau hapus'
                    },
                    item_banned: {
                      value: 'item_banned',
                      label: 'Blokir atau Hapus Item (Banned Permanen)',
                      desc: 'Hapus permanen dari inventaris katalog & pulihkan kuota pengelola seketika. Bukti forensik disimpan 90 hari tanpa hak banding'
                    },
                    item_restored: {
                      value: 'item_restored',
                      label: 'Pulihkan / Aktifkan Item',
                      desc: 'Memulihkan item agar dapat kembali dilihat dan diakses publik secara normal'
                    },
                    catalog_suspended: {
                      value: 'catalog_suspended',
                      label: 'Tangguhkan Sementara Katalog (Suspend)',
                      desc: 'Seluruh etalase profil katalog dan item dibekukan sementara dari akses publik secara real-time'
                    },
                    catalog_banned: {
                      value: 'catalog_banned',
                      label: 'Blokir Permanen Katalog (Banned)',
                      desc: 'Blokir permanen katalog ini dan blokir pembuatan katalog baru oleh pemilik. Katalog lain yang bersih tetap tidak ikut diblokir (gunakan Blokir Permanen Akun bila seluruh akun harus diblokir)'
                    },
                    account_banned: {
                      value: 'account_banned',
                      label: 'Blokir Permanen Akun & Seluruh Katalog',
                      desc: 'Blokir permanen akun pemilik beserta seluruh katalog yang dimiliki akun tersebut tanpa hak pemulihan'
                    },
                    catalog_reactivated: {
                      value: 'catalog_reactivated',
                      label: 'Pulihkan / Aktifkan Profil Katalog',
                      desc: 'Cabut status penangguhan dan buka kembali akses publik seluruh etalase profil katalog'
                    },
                  };

                  let keys: string[] = [];
                  if (moderationStatus === 'banned') {
                    keys = isItem
                      ? ['item_banned']
                      : (canSuspendStores ? ['catalog_banned', 'account_banned'] : ['warning_issued']);
                  } else if (moderationStatus === 'resolved') {
                    keys = isItem
                      ? ['none', 'item_restored']
                      : (canSuspendStores ? ['none', 'catalog_reactivated'] : ['none']);
                  } else {
                    keys = isItem
                      ? ['warning_issued', 'item_needs_fix', 'item_locked']
                      : ['warning_issued', ...(canSuspendStores ? ['catalog_suspended'] : [])];
                  }
                  return keys.map(k => allMap[k]).filter(Boolean);
                };

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const actionOptions = getAllowedActionsForDecision();
                        setCrudDropdownPicker({
                          title: decisionCopy.sectionTitle,
                          subtitle: 'Pilih sanksi atau tindakan kepatuhan yang sesuai keputusan peninjauan',
                          icon: ShieldAlert,
                          selectedValue: moderationAction,
                          options: actionOptions,
                          onSelect: (val: any) => {
                            setModerationAction(val);
                            if (val === 'item_banned' || val === 'catalog_banned' || val === 'account_banned') {
                              setModerationStatus('banned');
                            } else if (val === 'item_locked' || val === 'item_needs_fix' || val === 'catalog_suspended' || val === 'warning_issued') {
                              if (moderationStatus !== 'banned') {
                                setModerationStatus('action_taken');
                              }
                            } else if (val === 'item_restored' || val === 'catalog_reactivated') {
                              setModerationStatus('resolved');
                            }
                          }
                        });
                      }}
                      style={{
                        width: '100%',
                        padding: '0.8rem 0.95rem',
                        borderRadius: '0.75rem',
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.textPrimary,
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'border-color 0.18s ease, box-shadow 0.18s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '0.55rem',
                          backgroundColor: `${activeCfg.badgeColor}18`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: activeCfg.color,
                          flexShrink: 0
                        }}>
                          <ActiveIcon size={16} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                          <span style={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: theme.textPrimary,
                            lineHeight: 1.28,
                            whiteSpace: 'normal',
                            overflowWrap: 'break-word'
                          }}>
                            {activeCfg.label}
                          </span>
                          <span style={{
                            fontSize: '0.68rem',
                            color: theme.textMuted,
                            fontWeight: 500,
                            lineHeight: 1.3,
                            marginTop: '0.1rem',
                            whiteSpace: 'normal',
                            overflowWrap: 'break-word'
                          }}>
                            {activeCfg.desc}
                          </span>
                        </div>
                      </div>
                      <ChevronDown size={17} color={theme.textMuted} style={{ flexShrink: 0 }} />
                    </button>

                    {/* Pemilih Durasi Suspend (7 / 14 / 30 hari) */}
                    {moderationAction === 'catalog_suspended' && (
                      <div style={{
                        padding: '0.75rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(220, 38, 38, 0.08)' : '#fef2f2',
                        border: `1px solid ${isDark ? 'rgba(220, 38, 38, 0.3)' : '#fecaca'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem'
                      }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                          Durasi Penangguhan Sementara (Suspend)
                        </span>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                          {[7, 14, 30].map((days) => {
                            const selected = Number(moderationSuspendDays) === days;
                            return (
                              <button
                                key={days}
                                type="button"
                                onClick={() => setModerationSuspendDays(days)}
                                style={{
                                  minHeight: '44px',
                                  borderRadius: '0.6rem',
                                  border: selected ? '2px solid #dc2626' : `1px solid ${theme.border}`,
                                  backgroundColor: selected ? 'rgba(220, 38, 38, 0.16)' : theme.surface,
                                  color: selected ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textPrimary,
                                  fontSize: '0.78rem',
                                  fontWeight: 800,
                                  cursor: 'pointer'
                                }}
                              >
                                {days} Hari
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '0.7rem',
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
                border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.15)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <Info size={15} style={{ color: isDark ? '#38bdf8' : '#0284c7', flexShrink: 0 }} />
                <span style={{ fontSize: '0.7rem', color: theme.textSecondary, lineHeight: 1.4 }}>
                  {decisionCopy.infoText}
                </span>
              </div>
            </div>

            {/* Section 4: Alasan Resmi ke Merchant & Catatan Internal Audit Admin (Dipisah #14) */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.95rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              {/* Textarea 1: Alasan Resmi ke Merchant */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <AlertTriangle size={15} style={{ color: '#d97706' }} />
                    <span>
                      Alasan Resmi ke Merchant {officialReasonRequired ? <span style={{ color: '#e11d48' }}>*</span> : '(Opsional)'}
                    </span>
                  </h4>
                  <span style={{ fontSize: '0.64rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: isDark ? '#fbbf24' : '#92400e' }}>
                    Tampil ke Merchant
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textMuted, lineHeight: 1.4 }}>
                  Pesan resmi ini ditampilkan di dashboard &amp; email notifikasi merchant. {officialReasonRequired ? 'Wajib diisi untuk tindakan sanksi berat.' : 'Kosongkan bila tidak perlu catatan khusus untuk merchant.'}
                </p>
                <textarea
                  value={moderationOfficialReason}
                  onChange={e => setModerationOfficialReason(e.target.value)}
                  rows={3}
                  placeholder="Tuliskan alasan resmi pelanggaran & langkah perbaikan yang disampaikan ke merchant..."
                  style={{
                    width: '100%',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '0.75rem',
                    border: `1px solid ${officialReasonRequired && !moderationOfficialReason.trim() ? '#e11d48' : theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    fontSize: '0.8rem',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    lineHeight: 1.5
                  }}
                />
              </div>

              {/* Textarea 2: Catatan Internal Audit Admin */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', paddingTop: '0.5rem', borderTop: `1px dashed ${theme.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <FileText size={15} style={{ color: '#0ea5e9' }} />
                    <span>Catatan Internal Audit Admin</span>
                  </h4>
                  <span style={{ fontSize: '0.64rem', fontWeight: 700, padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: isDark ? 'rgba(148, 163, 184, 0.16)' : '#f1f5f9', color: theme.textSecondary }}>
                    Internal • Tidak Dikirim ke Merchant
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.7rem', color: theme.textMuted, lineHeight: 1.4 }}>
                  Dokumentasikan temuan investigasi, nomor tiket referensi, atau kronologi bukti khusus untuk log internal tim kepatuhan.
                </p>
                <textarea
                  value={moderationNotes}
                  onChange={e => setModerationNotes(e.target.value)}
                  rows={3}
                  placeholder="Catatan internal audit tim kepatuhan (tidak pernah ditampilkan ke merchant)..."
                  style={{
                    width: '100%',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '0.75rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    fontSize: '0.8rem',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    lineHeight: 1.5
                  }}
                />
              </div>

              {moderationModalReport.reviewed_by && (
                <div style={{ fontSize: '0.7rem', color: theme.textMuted, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <User size={12} />
                  <span>Terakhir ditinjau oleh Admin ID: <strong>{moderationModalReport.reviewed_by}</strong></span>
                  {moderationModalReport.reviewed_at && (
                    <span>pada {new Date(moderationModalReport.reviewed_at).toLocaleDateString('id-ID')}</span>
                  )}
                </div>
              )}
            </div>

            {/* Section 5: Action Buttons */}
            <div style={{
              display: 'flex',
              gap: '0.6rem',
              flexWrap: 'wrap',
              paddingTop: '0.5rem'
            }}>
              <button
                type="button"
                onClick={handleCloseModerationPage}
                style={{
                  flex: '1 1 90px',
                  minHeight: '44px',
                  padding: '0.7rem 0.9rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleCopyReportWarning(moderationModalReport)}
                style={{
                  flex: '1 1 135px',
                  minHeight: '44px',
                  padding: '0.7rem 0.9rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textSecondary,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem'
                }}
              >
                <Copy size={15} />
                <span>Salin Peringatan</span>
              </button>
              <button
                type="button"
                disabled={isSubmittingModeration || !canManageReports}
                onClick={() => {
                  if (!canManageReports) {
                    showToast('Akun Anda tidak memiliki wewenang penegakan sanksi laporan (compliance:reports:manage)', 'error');
                    return;
                  }
                  const effectiveAction = decisionCopy.needsActionPicker ? moderationAction : 'none';
                  if (isPermanentBanAction) {
                    if (requiresMandatoryOfficialReason(effectiveAction) && !moderationOfficialReason.trim()) {
                      showToast('Alasan resmi ke merchant wajib diisi sebelum menjatuhkan pemblokiran permanen.', 'error');
                      return;
                    }
                    setBannedConfirmModalReport(moderationModalReport);
                    setBannedConfirmAcknowledged(false);
                    setShowModerationConfirmModal(true);
                  } else if (isHighImpactModerationAction(effectiveAction)) {
                    setShowImpactConfirm(true);
                  } else {
                    handleUpdateReportStatus(
                      moderationModalReport.id,
                      moderationStatus,
                      effectiveAction,
                      moderationNotes,
                      true,
                      moderationOfficialReason,
                      moderationSuspendDays
                    );
                  }
                }}
                style={{
                  flex: '2 1 180px',
                  minHeight: '44px',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  backgroundColor: !canManageReports ? (isDark ? '#334155' : '#475569') : '#be123c',
                  color: '#ffffff',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: (isSubmittingModeration || !canManageReports) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  opacity: (isSubmittingModeration || !canManageReports) ? 0.7 : 1,
                  boxShadow: !canManageReports ? 'none' : '0 4px 16px rgba(190, 18, 60, 0.35)'
                }}
              >
                {isSubmittingModeration ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <ShieldCheck size={16} />
                )}
                <span>{!canManageReports ? 'Mode Hanya Baca' : 'Terapkan Tindakan'}</span>
              </button>
            </div>
            {/* Impact Confirmation Bottom Sheet for High-Impact Non-Ban Sanctions (#11) */}
            <ImpactConfirmDialog
              open={showImpactConfirm}
              device="mobile"
              isDark={isDark}
              tone={moderationAction === 'item_needs_fix' ? 'warning' : 'danger'}
              title={`Konfirmasi ${getModerationActionLabel(moderationAction)}?`}
              subtitle={`Kasus ${moderationModalReport.report_number || `#RPT-${moderationModalReport.id}`} • ${moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog'}`}
              details={[
                {
                  label: 'Target',
                  value: moderationModalReport.target_type === 'item'
                    ? (moderationModalReport.item_name || 'Item Katalog')
                    : (moderationModalReport.store_title || moderationModalReport.store_slug || 'Profil Katalog'),
                },
                {
                  label: 'Tindakan',
                  value: getModerationActionLabel(moderationAction),
                  tone: moderationAction === 'item_needs_fix' ? 'warning' : 'danger',
                },
                ...(moderationAction === 'catalog_suspended'
                  ? [{ label: 'Durasi Penangguhan', value: `${moderationSuspendDays} Hari`, tone: 'danger' as const }]
                  : []),
              ]}
              impactList={
                moderationAction === 'catalog_suspended'
                  ? [
                      `Etalase publik katalog langsung ditangguhkan selama ${moderationSuspendDays} hari.`,
                      'Pengunjung publik tidak dapat mengakses etalase selama masa penangguhan.',
                      'Merchant menerima email resmi, notifikasi in-app, serta akses mengajukan banding.',
                    ]
                  : moderationAction === 'item_needs_fix'
                    ? [
                        'Item langsung disembunyikan dari etalase publik sampai merchant mengirim revisi.',
                        'Merchant dapat mengedit detail item dan mengajukan tinjauan ulang.',
                      ]
                    : [
                        'Item langsung disembunyikan dari etalase publik dan dikunci (read-only).',
                        'Merchant hanya dapat mengajukan klarifikasi banding atau menghapus item.',
                        'Keputusan langsung dicatat ke Audit Trail kepatuhan.',
                      ]
              }
              requireReason={requiresMandatoryOfficialReason(moderationAction)}
              reasonLabel="Alasan Resmi ke Merchant"
              reasonPlaceholder="Tuliskan alasan resmi yang jelas untuk disampaikan ke merchant..."
              reasonValue={moderationOfficialReason}
              onReasonChange={setModerationOfficialReason}
              confirmLabel="Ya, Terapkan Sanksi"
              busy={isSubmittingModeration}
              onConfirm={async () => {
                await handleUpdateReportStatus(
                  moderationModalReport.id,
                  moderationStatus,
                  moderationAction,
                  moderationNotes,
                  true,
                  moderationOfficialReason,
                  moderationSuspendDays
                );
                setShowImpactConfirm(false);
              }}
              onCancel={() => {
                if (!isSubmittingModeration) setShowImpactConfirm(false);
              }}
            />
          </div>
        ) : (
          /* ========================================================================= */
          /* 3B. ANTREAN & DAFTAR LAPORAN PELANGGARAN + ANTREAN BANDING                */
          /* ========================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
            <style>{`
              .mobile-reports-kpi-grid {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 0.45rem;
              }
              @media (max-width: 419px) {
                .mobile-reports-kpi-grid {
                  grid-template-columns: repeat(2, minmax(0, 1fr));
                }
              }
            `}</style>

            {/* Sub-Tab Switcher: Laporan Pelanggaran | Antrean Banding */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.4rem',
              padding: '0.3rem',
              borderRadius: '0.85rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`
            }}>
              <button
                type="button"
                onClick={() => setReportsSubTab('reports')}
                style={{
                  minHeight: '44px',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: reportsSubTab === 'reports' ? (isDark ? 'rgba(244, 63, 94, 0.2)' : '#fff1f2') : 'transparent',
                  color: reportsSubTab === 'reports' ? (isDark ? '#fda4af' : '#be123c') : theme.textSecondary,
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem'
                }}
              >
                <ShieldAlert size={15} />
                <span>Laporan Pelanggaran</span>
              </button>
              <button
                type="button"
                onClick={() => setReportsSubTab('appeals')}
                style={{
                  minHeight: '44px',
                  borderRadius: '0.65rem',
                  border: 'none',
                  backgroundColor: reportsSubTab === 'appeals' ? (isDark ? 'rgba(59, 130, 246, 0.2)' : '#eff6ff') : 'transparent',
                  color: reportsSubTab === 'appeals' ? (isDark ? '#93c5fd' : '#1d4ed8') : theme.textSecondary,
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem'
                }}
              >
                <Scale size={15} />
                <span>Antrean Banding</span>
              </button>
            </div>

            {reportsSubTab === 'appeals' ? (
              <AdminAppealsQueuePanel
                device="mobile"
                isDark={isDark}
                onToast={showToast}
                onDecisionApplied={() => {
                  void fetchReportsList(reportsPagination.page);
                }}
              />
            ) : (
            <>
            {/* Quick Metrics Bar (2x2 on < 420px compact mobile, 4 columns on >= 420px) */}
            <div className="mobile-reports-kpi-grid">
              <div data-testid="mobile-metric-pending" style={{ padding: '0.55rem 0.65rem', borderRadius: '0.85rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontSize: '0.62rem', color: theme.textSecondary, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Menunggu</span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e' }}>
                  {reportMetrics ? (reportMetrics.pending || 0) : reports.filter((r: any) => r.status === 'pending').length}
                </span>
              </div>
              <div data-testid="mobile-metric-investigating" style={{ padding: '0.55rem 0.65rem', borderRadius: '0.85rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontSize: '0.62rem', color: theme.textSecondary, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Investigasi</span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1' }}>
                  {reportMetrics ? ((reportMetrics.investigating || 0) + (reportMetrics.re_review || 0)) : reports.filter((r: any) => r.status === 'investigating' || r.status === 'in_review' || r.status === 're_review').length}
                </span>
              </div>
              <div data-testid="mobile-metric-action" style={{ padding: '0.55rem 0.65rem', borderRadius: '0.85rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontSize: '0.62rem', color: theme.textSecondary, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sanksi Aktif</span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#fda4af' : '#be123c' }}>
                  {reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter((r: any) => (r.status === 'action_taken' || (r.action_taken && r.action_taken !== 'none')) && r.status !== 'banned' && r.action_taken !== 'catalog_banned').length}
                </span>
              </div>
              <div data-testid="mobile-metric-banned" style={{ padding: '0.55rem 0.65rem', borderRadius: '0.85rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                <span style={{ fontSize: '0.62rem', color: theme.textSecondary, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Banned</span>
                <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                  {reportMetrics ? (reportMetrics.banned || 0) : reports.filter((r: any) => r.status === 'banned' || r.action_taken === 'catalog_banned').length}
                </span>
              </div>
            </div>

            {/* Search Box */}
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted }} />
              <input
                type="text"
                placeholder="Cari nomor tiket (#RPT-...), toko, item, atau email..."
                value={reportsSearchQuery}
                onChange={(e) => setReportsSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0.65rem 0.85rem 0.65rem 2.35rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textPrimary,
                  fontSize: '0.78rem',
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Mobile Native Dropdowns for Reports */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <MobileCustomSelect
                value={reportsFilter}
                onChange={(val) => setReportsFilter(val as any)}
                options={mobileReportStatusOptions}
                title="Status Laporan Kepatuhan"
                subtitle="Filter berdasarkan status penanganan"
                placeholder="Filter Status Laporan"
                icon={<ShieldAlert size={15} />}
              />

              <MobileCustomSelect
                value={reportsTargetFilter}
                onChange={(val) => setReportsTargetFilter(val as any)}
                options={mobileReportTargetOptions}
                title="Target Laporan"
                subtitle="Filter item atau katalog merchant"
                placeholder="Filter Target"
                icon={<Layers size={15} />}
              />
            </div>

            {/* Filtered Reports Feed */}
            {reportsLoading && reports.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                <RefreshCw size={28} color={isDark ? '#38bdf8' : '#0369a1'} className="animate-spin" style={{ margin: '0 auto 0.65rem' }} />
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: theme.textSecondary }}>Memuat antrean laporan kepatuhan...</div>
              </div>
            ) : reports
              .filter((r: any) => {
                if (reportsFilter !== 'all') {
                  if (reportsFilter === 'investigating') {
                    if (r.status !== 'investigating' && r.status !== 'in_review') return false;
                  } else if (reportsFilter === 're_review') {
                    if (r.status !== 're_review') return false;
                  } else if (reportsFilter === 'banned') {
                    if (r.status !== 'banned' && r.action_taken !== 'catalog_banned') return false;
                  } else if (reportsFilter === 'action_taken') {
                    if (r.status !== 'action_taken' || r.action_taken === 'catalog_banned' || r.status === 'banned') return false;
                  } else if (r.status !== reportsFilter) {
                    return false;
                  }
                }
                if (reportsTargetFilter !== 'all') {
                  const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                  if (reportsTargetFilter === 'catalog' && !isCatalog) return false;
                  if (reportsTargetFilter === 'item' && isCatalog) return false;
                }
                if (reportsSearchQuery.trim()) {
                  const q = reportsSearchQuery.toLowerCase();
                  const num = (r.report_number || '').toLowerCase();
                  const store = (r.store_title || r.store_slug || '').toLowerCase();
                  const item = (r.item_name || '').toLowerCase();
                  const reason = (r.reason_label || r.reason_category || '').toLowerCase();
                  const email = (r.reporter_email || '').toLowerCase();
                  if (!num.includes(q) && !store.includes(q) && !item.includes(q) && !reason.includes(q) && !email.includes(q)) {
                    return false;
                  }
                }
                return true;
              })
              .length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', backgroundColor: theme.surface, borderRadius: '1.15rem', border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}>
                <ShieldCheck size={36} color="#10b981" style={{ margin: '0 auto 0.65rem' }} />
                <h4 style={{ margin: 0, color: theme.textPrimary, fontSize: '0.92rem', fontWeight: 800 }}>Tidak Ada Laporan Ditemukan</h4>
                <p style={{ margin: '0.25rem 0 0', color: theme.textSecondary, fontSize: '0.76rem' }}>
                  {reportsSearchQuery ? 'Tidak ada laporan yang sesuai dengan kriteria pencarian.' : 'Seluruh toko dan item mematuhi aturan kepatuhan platform.'}
                </p>
              </div>
            ) : (
              reports
                .filter((r: any) => {
                  if (reportsFilter !== 'all') {
                    if (reportsFilter === 'investigating') {
                      if (r.status !== 'investigating' && r.status !== 'in_review') return false;
                    } else if (reportsFilter === 're_review') {
                      if (r.status !== 're_review') return false;
                    } else if (reportsFilter === 'banned') {
                      if (r.status !== 'banned' && r.action_taken !== 'catalog_banned') return false;
                    } else if (reportsFilter === 'action_taken') {
                      if (r.status !== 'action_taken' || r.action_taken === 'catalog_banned' || r.status === 'banned') return false;
                    } else if (r.status !== reportsFilter) {
                      return false;
                    }
                  }
                  if (reportsTargetFilter !== 'all') {
                    const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                    if (reportsTargetFilter === 'catalog' && !isCatalog) return false;
                    if (reportsTargetFilter === 'item' && isCatalog) return false;
                  }
                  if (reportsSearchQuery.trim()) {
                    const q = reportsSearchQuery.toLowerCase();
                    const num = (r.report_number || '').toLowerCase();
                    const store = (r.store_title || r.store_slug || '').toLowerCase();
                    const item = (r.item_name || '').toLowerCase();
                    const reason = (r.reason_label || r.reason_category || '').toLowerCase();
                    const email = (r.reporter_email || '').toLowerCase();
                    if (!num.includes(q) && !store.includes(q) && !item.includes(q) && !reason.includes(q) && !email.includes(q)) {
                      return false;
                    }
                  }
                  return true;
                })
                .map((r: any) => {
                  const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                  const statusBadgeMap: Record<string, { label: string; bg: string; text: string; border: string }> = {
                    pending: { label: 'Menunggu Review', bg: 'rgba(245, 158, 11, 0.15)', text: isDark ? '#fbbf24' : '#92400e', border: 'rgba(245, 158, 11, 0.35)' },
                    investigating: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0369a1', border: 'rgba(56, 189, 248, 0.35)' },
                    in_review: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0369a1', border: 'rgba(56, 189, 248, 0.35)' },
                    re_review: { label: 'Revisi Masuk', bg: 'rgba(16, 185, 129, 0.18)', text: isDark ? '#34d399' : '#047857', border: 'rgba(16, 185, 129, 0.45)' },
                    action_taken: { label: 'Ditindak Sanksi', bg: 'rgba(244, 63, 94, 0.15)', text: isDark ? '#fda4af' : '#be123c', border: 'rgba(244, 63, 94, 0.35)' },
                    banned: { label: 'Banned Permanen', bg: 'rgba(239, 68, 68, 0.2)', text: isDark ? '#fca5a5' : '#b91c1c', border: 'rgba(239, 68, 68, 0.55)' },
                    dismissed: { label: 'Laporan Ditolak', bg: isDark ? 'rgba(148, 163, 184, 0.15)' : 'rgba(100, 116, 139, 0.1)', text: isDark ? '#cbd5e1' : '#475569', border: 'rgba(148, 163, 184, 0.25)' },
                    resolved: { label: 'Selesai', bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#047857', border: 'rgba(16, 185, 129, 0.35)' }
                  };
                  const currentBadge = (r.status === 'banned' || r.action_taken === 'catalog_banned')
                    ? statusBadgeMap.banned
                    : (statusBadgeMap[r.status] || statusBadgeMap.pending);

                  const hasAction = r.action_taken && r.action_taken !== 'none';
                  const isRestored = hasAction && (r.action_taken.includes('restored') || r.action_taken.includes('reactivated'));
                  const actionLabel = r.action_taken === 'item_banned'
                    ? 'Item Dibanned Permanen'
                    : r.action_taken === 'item_needs_fix'
                      ? 'Perlu Perbaikan'
                      : (r.action_taken === 'item_locked' || r.action_taken === 'item_hidden')
                        ? 'Item Dikunci'
                        : r.action_taken === 'catalog_suspended'
                          ? 'Katalog Dibekukan'
                          : r.action_taken === 'catalog_banned'
                            ? 'Katalog Dibanned Permanen'
                            : r.action_taken === 'warning_issued'
                              ? 'Diberi Peringatan'
                              : r.action_taken === 'item_restored'
                                ? 'Item Dipulihkan'
                                : (r.action_taken || '');

                  const isItemBanned = r.status === 'banned' || r.action_taken === 'catalog_banned' || r.action_taken === 'item_banned';

                  return (
                    <div
                      key={r.id}
                      style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.95rem',
                        backgroundColor: theme.surface,
                        border: isItemBanned
                          ? '1px solid rgba(239, 68, 68, 0.55)'
                          : (r.status === 're_review'
                            ? '1px solid rgba(16, 185, 129, 0.65)'
                            : (r.status === 'pending'
                              ? '1px solid rgba(245, 158, 11, 0.4)'
                              : (r.status === 'action_taken' ? '1px solid rgba(244, 63, 94, 0.4)' : `1px solid ${theme.border}`))),
                        boxShadow: isItemBanned
                          ? '0 4px 14px rgba(239, 68, 68, 0.12)'
                          : (r.status === 're_review' ? '0 4px 14px rgba(16, 185, 129, 0.12)' : theme.cardShadow),
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                        transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
                      }}
                    >
                      {/* Header Row: Ticket # + Target Type Pill + Date & Status Badge */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span style={{
                            fontFamily: 'monospace',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: theme.textPrimary,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                            padding: '0.15rem 0.45rem',
                            borderRadius: '0.4rem',
                            border: `1px solid ${theme.border}`
                          }}>
                            {r.report_number || `#RPT-${r.id}`}
                          </span>

                          <span style={{
                            fontSize: '0.62rem',
                            fontWeight: 800,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '0.4rem',
                            backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                            color: isCatalog ? (isDark ? '#d8b4fe' : '#7e22ce') : (isDark ? '#38bdf8' : '#0369a1'),
                            border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`
                          }}>
                            {isCatalog ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                          </span>

                          {!isCatalog && (
                            <span style={{
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.45rem',
                              borderRadius: '0.4rem',
                              backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                              color: theme.textSecondary,
                              border: `1px solid ${theme.border}`
                            }}>
                              {formatCatalogType(r.item_type || r.fauna?.product_type)}
                            </span>
                          )}

                          <span style={{ fontSize: '0.66rem', color: theme.textMuted }}>
                            • {r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID') : 'Baru'}
                          </span>
                        </div>

                        <span style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          backgroundColor: currentBadge.bg,
                          color: currentBadge.text,
                          border: `1px solid ${currentBadge.border}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem'
                        }}>
                          {currentBadge.label}
                        </span>
                      </div>

                      {/* Middle Row: Entity Target & Violation Tags */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '160px' }}>
                          <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '0.55rem',
                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            {isCatalog ? <Store size={16} color="var(--primary)" /> : <Package size={16} color="var(--primary)" />}
                          </div>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                              {isCatalog
                                ? (r.store_title || `Katalog /${r.store_slug}`)
                                : (r.item_name || 'Item Produk')}
                            </h4>
                            <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                              {isCatalog ? `/${r.store_slug || '-'}` : (r.store_title ? `${r.store_title} (/${r.store_slug || '-'})` : `/${r.store_slug || '-'}`)}
                            </span>
                          </div>
                        </div>

                        {/* Chips / Pills: Violation Reason & Active Action */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.45rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: isDark ? '#fca5a5' : '#b91c1c',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            <ShieldAlert size={12} color={isDark ? '#fca5a5' : '#b91c1c'} />
                            <span>{r.reason_label || r.reason_category || 'Pelanggaran Aturan'}</span>
                          </span>

                          {hasAction && (
                            <span style={{
                              padding: '0.2rem 0.5rem',
                              borderRadius: '0.45rem',
                              backgroundColor: isRestored
                                ? 'rgba(16, 185, 129, 0.12)'
                                : (r.action_taken === 'catalog_banned' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(244, 63, 94, 0.12)'),
                              border: `1px solid ${isRestored
                                ? 'rgba(16, 185, 129, 0.3)'
                                : (r.action_taken === 'catalog_banned' ? 'rgba(239, 68, 68, 0.45)' : 'rgba(244, 63, 94, 0.3)')}`,
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              color: isRestored
                                ? (isDark ? '#34d399' : '#047857')
                                : (r.action_taken === 'catalog_banned' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#fda4af' : '#be123c')),
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}>
                              <span>{actionLabel}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {r.status === 're_review' && (
                        <div style={{
                          padding: '0.45rem 0.65rem',
                          borderRadius: '0.65rem',
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem'
                        }}>
                          <RefreshCw size={13} color={isDark ? '#34d399' : '#047857'} />
                          <span style={{ fontSize: '0.72rem', color: isDark ? '#34d399' : '#047857', fontWeight: 600 }}>
                            Pemilik toko telah mengajukan perbaikan item/katalog dan siap ditinjau ulang.
                          </span>
                        </div>
                      )}

                      {/* Footer Row: Clean Action Buttons */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        paddingTop: '0.5rem',
                        borderTop: `1px solid ${theme.border}`,
                        gap: '0.45rem'
                      }}>
                        {r.store_slug && (
                          <a
                            href={`/${r.store_slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              minHeight: '44px',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '0.55rem',
                              backgroundColor: isDark ? '#334155' : '#f1f5f9',
                              border: `1px solid ${theme.border}`,
                              color: theme.textPrimary,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              transition: 'opacity 0.15s ease'
                            }}
                          >
                            <ExternalLink size={12} />
                            <span>Inspeksi</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenModerationPage(r)}
                          style={{
                            minHeight: '44px',
                            padding: '0.35rem 0.85rem',
                            borderRadius: '0.55rem',
                            backgroundColor: '#be123c',
                            border: '1px solid #be123c',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            boxShadow: '0 2px 8px rgba(190, 18, 60, 0.25)',
                            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                          }}
                        >
                          <Sliders size={12} />
                          <span>Kelola Tindakan</span>
                        </button>
                      </div>
                    </div>
                  );
                })
            )}

            {/* Compliance Reports Pagination */}
            {reportsPagination && reportsPagination.total_pages > 1 && (
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.8rem 1rem',
                backgroundColor: theme.surface,
                borderRadius: '0.9rem',
                border: `1px solid ${theme.border}`,
                marginTop: '0.5rem'
              }}>
                <button
                  type="button"
                  disabled={reportsPagination.page <= 1}
                  onClick={() => fetchReportsList(reportsPagination.page - 1)}
                  style={{
                    minHeight: '44px',
                    padding: '0.4rem 0.8rem',
                    borderRadius: '0.55rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: reportsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                    opacity: reportsPagination.page <= 1 ? 0.4 : 1
                  }}
                >
                  Sebelumnya
                </button>
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: theme.textSecondary }}>
                  Halaman <strong>{reportsPagination.page}</strong> dari {reportsPagination.total_pages} ({reportsPagination.total} Laporan)
                </span>
                <button
                  type="button"
                  disabled={reportsPagination.page >= reportsPagination.total_pages}
                  onClick={() => fetchReportsList(reportsPagination.page + 1)}
                  style={{
                    minHeight: '44px',
                    padding: '0.4rem 0.8rem',
                    borderRadius: '0.55rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc',
                    color: theme.textPrimary,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: reportsPagination.page >= reportsPagination.total_pages ? 'not-allowed' : 'pointer',
                    opacity: reportsPagination.page >= reportsPagination.total_pages ? 0.4 : 1
                  }}
                >
                  Selanjutnya
                </button>
              </div>
            )}
            </>
            )}
          </div>
        )
      )}
    </>
  );
};

export default MobilePlatformReportsView;
