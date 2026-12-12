import React, { useState } from 'react';
import { formatReportActionLabel, formatReportStatusLabel } from '../../../shared/moderation/itemModerationBadge';
import {
  getDefaultActionForDecision,
  getModerationActionLabel,
  getModerationDecisionContextCopy,
  isHighImpactModerationAction,
  requiresMandatoryOfficialReason,
} from '../../../shared/admin/humanLabels';
import { ImpactConfirmDialog } from '../../../shared/admin/ImpactConfirmDialog';
import { AdminAppealsQueuePanel } from '../../../shared/admin/AdminAppealsQueuePanel';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Copy, ExternalLink, FileText, Info, Layers, Lock, Package, RefreshCw, Scale, Search, ShieldAlert, ShieldCheck, Sliders, Store, Tag, User, XCircle } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface PlatformReportsComplianceViewProps {
  canManageReports: any;
  canSuspendStores: any;
  fetchReportsList: (...args: any[]) => any;
  formatCatalogType: (...args: any[]) => any;
  handleCloseModerationPage: (...args: any[]) => any;
  handleCopyReportWarning: (...args: any[]) => any;
  handleOpenModerationPage: (...args: any[]) => any;
  handleUpdateReportStatus: (...args: any[]) => any;
  isDark: any;
  isSubmittingModeration: any;
  moderationAction: any;
  moderationModalReport: any;
  moderationNotes: any;
  moderationOfficialReason?: string;
  moderationStatus: any;
  moderationSuspendDays?: number;
  reportActiveEvidence: any[];
  reportMetrics: any;
  reportPriorHistory: any[];
  reportStatusOptions: any;
  reportTargetOptions: any;
  reports: any[];
  reportsFilter: any;
  reportsJumpPage: any;
  reportsLoading?: boolean;
  reportsPagination: any;
  reportsSearchQuery: any;
  reportsTargetFilter: any;
  setBannedConfirmAcknowledged: FlexibleSetter;
  setBannedConfirmModalReport: FlexibleSetter;
  setCrudDropdownPicker: FlexibleSetter;
  setModerationAction: FlexibleSetter;
  setModerationNotes: FlexibleSetter;
  setModerationOfficialReason?: FlexibleSetter;
  setModerationStatus: FlexibleSetter;
  setModerationSuspendDays?: FlexibleSetter;
  setReportsFilter: FlexibleSetter;
  setReportsJumpPage: FlexibleSetter;
  setReportsSearchQuery: FlexibleSetter;
  setReportsTargetFilter: FlexibleSetter;
  setShowModerationConfirmModal: FlexibleSetter;
  showToast: (...args: any[]) => any;
  theme: any;
}

export const PlatformReportsComplianceView: React.FC<PlatformReportsComplianceViewProps> = ({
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
  moderationAction,
  moderationModalReport,
  moderationNotes,
  moderationOfficialReason = '',
  moderationStatus,
  moderationSuspendDays = 7,
  reportActiveEvidence,
  reportMetrics,
  reportPriorHistory,
  reportStatusOptions,
  reportTargetOptions,
  reports,
  reportsFilter,
  reportsJumpPage,
  reportsLoading = false,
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
  setReportsJumpPage,
  setReportsSearchQuery,
  setReportsTargetFilter,
  setShowModerationConfirmModal,
  showToast,
  theme,
}) => {
  const [activeComplianceTab, setActiveComplianceTab] = useState<'reports' | 'appeals'>('reports');
  const [showImpactConfirmDialog, setShowImpactConfirmDialog] = useState<boolean>(false);

  const decisionCtx = getModerationDecisionContextCopy(moderationStatus);
  const officialReasonRequired = requiresMandatoryOfficialReason(moderationAction);
  const isOfficialReasonMissing = officialReasonRequired && !String(moderationOfficialReason || '').trim();

  return (
    <>
      {moderationModalReport ? (
          /* ========================================================================= */
          /* 3A. DEDICATED REPORT MODERATION & ENFORCEMENT ACTION PAGE                */
          /* ========================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingBottom: '0', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Section 1: Entity Profile & Evidence Card */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              {/* Card Meta Row: Target Badge + Ticket + Inspeksi Publik */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    padding: '0.25rem 0.6rem',
                    borderRadius: '0.45rem',
                    backgroundColor: moderationModalReport.target_type === 'catalog' ? 'rgba(168, 85, 247, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                    color: moderationModalReport.target_type === 'catalog' ? (isDark ? '#c084fc' : '#9333ea') : (isDark ? '#38bdf8' : '#0ea5e9'),
                    border: `1px solid ${moderationModalReport.target_type === 'catalog' ? 'rgba(168, 85, 247, 0.3)' : 'rgba(14, 165, 233, 0.3)'}`,
                    letterSpacing: '0.02em'
                  }}>
                    {moderationModalReport.target_type === 'catalog' ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                  </span>
                  {moderationModalReport.target_type === 'item' && (
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '0.25rem 0.6rem',
                      borderRadius: '0.45rem',
                      backgroundColor: 'rgba(14, 165, 233, 0.12)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`,
                      letterSpacing: '0.02em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}>
                      <Tag size={12} />
                      {formatCatalogType(moderationModalReport.item_type || moderationModalReport.fauna?.product_type || moderationModalReport.product_type)}
                    </span>
                  )}
                  <span style={{
                    fontFamily: 'monospace',
                    fontSize: '0.74rem',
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
                      padding: '0.35rem 0.75rem',
                      borderRadius: '0.55rem',
                      backgroundColor: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(2, 132, 199, 0.08)',
                      color: isDark ? '#38bdf8' : '#0369a1',
                      border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.2)'}`,
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                      flexShrink: 0
                    }}
                  >
                    <ExternalLink size={14} />
                    <span>Inspeksi Publik</span>
                  </a>
                )}
              </div>

              {/* Entity Title */}
              <div>
                <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: theme.textMuted, letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                  Entitas Terlapor
                </div>
                <div style={{
                  fontSize: '1.05rem',
                  fontWeight: 800,
                  color: theme.textPrimary,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.45rem',
                  lineHeight: 1.35
                }}>
                  {moderationModalReport.target_type === 'item' ? (
                    <>
                      <Package size={18} style={{ color: '#0ea5e9', flexShrink: 0, marginTop: '2px' }} />
                      <span>{moderationModalReport.item_name || 'Item Tanpa Nama'}</span>
                    </>
                  ) : (
                    <>
                      <Store size={18} style={{ color: isDark ? '#d8b4fe' : '#7e22ce', flexShrink: 0, marginTop: '2px' }} />
                      <span>{moderationModalReport.store_title || moderationModalReport.store_slug || 'Profil Katalog'}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Details Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '0.65rem',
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
                {moderationModalReport.target_type === 'item' && (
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
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: theme.textSecondary, wordBreak: 'break-all' }}>
                    {moderationModalReport.reporter_email || '-'}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: '0.66rem', color: theme.textMuted, display: 'block', marginBottom: '0.15rem' }}>Alamat IP Pelapor</span>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: theme.textSecondary }}>
                    {moderationModalReport.reporter_ip || '-'}
                  </span>
                </div>
              </div>

              {/* Evidence Quote */}
              {moderationModalReport.description && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  backgroundColor: isDark ? 'rgba(244, 63, 94, 0.08)' : 'rgba(244, 63, 94, 0.04)',
                  border: `1px solid ${isDark ? 'rgba(244, 63, 94, 0.25)' : 'rgba(244, 63, 94, 0.15)'}`
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <AlertCircle size={14} />
                    <span>Kutipan Barang Bukti & Keluhan Pelapor:</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: theme.textPrimary, lineHeight: 1.55, fontStyle: 'italic' }}>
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
                            {ph.report_number || `#RPT-${ph.id}`} • Status: <strong style={{ color: ph.status === 'dismissed' ? '#94a3b8' : (ph.status === 'action_taken' ? '#f43f5e' : '#10b981') }}>{formatReportStatusLabel(ph.status)}</strong>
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
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Clock size={16} style={{ color: '#f59e0b' }} />
                  <span>Status Peninjauan Laporan</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                  Tentukan status progres investigasi laporan kepatuhan ini.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.55rem' }}>
                {[
                  { value: 'investigating', label: 'Investigasi Aktif', color: '#f59e0b', desc: 'Audit sedang berjalan & verifikasi bukti' },
                  { value: 'action_taken', label: 'Sanksi Ditindak', color: isDark ? '#fda4af' : '#be123c', desc: 'Sanksi sementara/teguran dijatuhkan' },
                  { value: 'banned', label: 'Banned Permanen', color: isDark ? '#fca5a5' : '#b91c1c', desc: 'Blokir permanen seluruh akses merchant/item' },
                  { value: 'resolved', label: 'Diselesaikan', color: isDark ? '#34d399' : '#047857', desc: 'Ditutup/dipulihkan tanpa sanksi lanjutan' },
                  { value: 'dismissed', label: 'Ditolak (Dismiss)', color: '#64748b', desc: 'Laporan tidak valid atau palsu' }
                ].map(opt => {
                  const isSelected = moderationStatus === opt.value;
                  const isItem = moderationModalReport?.target_type === 'item';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setModerationStatus(opt.value);
                        const defaultAct = getDefaultActionForDecision(
                          opt.value,
                          isItem ? 'item' : 'catalog'
                        );
                        setModerationAction(defaultAct);
                      }}
                      style={{
                        padding: '0.85rem',
                        borderRadius: '0.75rem',
                        border: isSelected ? `2px solid ${opt.color}` : `1px solid ${theme.border}`,
                        backgroundColor: isSelected ? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.03)') : 'transparent',
                        textAlign: 'left',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: isSelected ? opt.color : theme.textPrimary }}>
                          {opt.label}
                        </span>
                        {isSelected && (
                          <CheckCircle2 size={16} style={{ color: opt.color }} />
                        )}
                      </div>
                      <span style={{ fontSize: '0.68rem', color: theme.textMuted, lineHeight: 1.35 }}>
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
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldAlert size={16} style={{ color: isDark ? '#fda4af' : '#be123c' }} />
                  <span>{decisionCtx.sectionTitle}</span>
                </h4>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                  {decisionCtx.infoText}
                </p>
              </div>

              {/* Dropdown Modal Trigger (filtered by moderationStatus) */}
              {decisionCtx.needsActionPicker && (() => {
                const getModerationActionConfig = (action: string) => {
                  switch (action) {
                    case 'warning_issued':
                      return {
                        label: 'Terbitkan Peringatan Resmi (Strike)',
                        desc: 'Notifikasi peringatan kepatuhan dikirim ke pengelola katalog',
                        icon: AlertTriangle,
                        color: '#f59e0b',
                        badge: 'PERINGATAN',
                        badgeColor: '#f59e0b',
                        info: 'Mengirimkan notifikasi peringatan pelanggaran kepatuhan resmi ke pengelola katalog. Status profil katalog dan item tetap aktif namun tercatat memiliki riwayat teguran kepatuhan.'
                      };
                    case 'item_needs_fix':
                      return {
                        label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki',
                        desc: 'Disembunyikan, pengelola diizinkan edit data untuk diajukan ulang',
                        icon: AlertTriangle,
                        color: '#f59e0b',
                        badge: 'PERLU EDIT',
                        badgeColor: '#f59e0b',
                        info: 'Item disembunyikan dari etalase publik (IsActive=False, ModerationStatus=needs_fix). Pengelola diberikan hak mengoreksi atribut item (foto, deskripsi, harga, spesifikasi) dan dapat mengajukan peninjauan ulang secara tertib.'
                      };
                    case 'item_locked':
                    case 'item_hidden':
                      return {
                        label: 'Nonaktifkan & Kunci: Pelanggaran Keras',
                        desc: 'Disembunyikan & kunci edit (read-only), hanya klarifikasi banding atau hapus',
                        icon: XCircle,
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        badge: 'TERKUNCI',
                        badgeColor: '#ef4444',
                        info: 'Item dinonaktifkan dan dikunci permanen (ModerationStatus=locked) karena terindikasi komoditas terlarang/berbahaya. Pengelola dilarang mengedit item untuk mencegah peredaran materi terlarang. Hanya tersedia hak banding resmi atau hapus item.'
                      };
                    case 'item_banned':
                      return {
                        label: 'Blokir & Hapus Item (Banned Permanen)',
                        desc: 'Hapus permanen dari inventaris katalog & pulihkan kuota pengelola seketika',
                        icon: ShieldAlert,
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        badge: 'BANNED ITEM',
                        badgeColor: '#ef4444',
                        info: 'Item diblokir dan dihapus seketika dari inventaris profil katalog. Beban kuota item dan storage katalog langsung dipulihkan (0 byte terhitung). Dokumen & berkas digital diarsipkan 90 hari di vault forensik kepatuhan (PP 71/2019) dan tidak dapat diajukan banding.'
                      };
                    case 'item_restored':
                      return {
                        label: 'Pulihkan / Aktifkan Item',
                        desc: 'Item dipulihkan dan dapat kembali diakses publik',
                        icon: CheckCircle2,
                        color: isDark ? '#34d399' : '#047857',
                        badge: 'AKTIF',
                        badgeColor: '#10b981',
                        info: 'Seketika mengubah database item menjadi IsActive=True. Item dipulihkan dan dapat kembali diakses serta ditampilkan secara publik seperti biasa.'
                      };
                    case 'catalog_suspended':
                      return {
                        label: 'Bekukan / Suspend Profil Katalog',
                        desc: 'Seluruh etalase profil katalog dibekukan sementara dari akses publik',
                        icon: Lock,
                        color: '#dc2626',
                        badge: 'SUSPEND',
                        badgeColor: '#dc2626',
                        info: 'Seketika mengubah status dormansi profil katalog menjadi Suspended sesuai durasi yang dipilih. Seluruh etalase katalog dan itemnya dinonaktifkan sementara dari akses publik secara real-time.'
                      };
                    case 'catalog_banned':
                      return {
                        label: 'Blokir / Banned Permanen Katalog Ini',
                        desc: 'Katalog & slug diblokir permanen serta pemilik diblokir membuat katalog baru',
                        icon: ShieldAlert,
                        color: '#b91c1c',
                        badge: 'BANNED KATALOG',
                        badgeColor: '#b91c1c',
                        info: 'Katalog dan slug diblokir permanen tanpa dapat dipulihkan, dan akun pemilik diblokir membuat katalog baru. Gunakan Banned Akun jika seluruh katalog lain milik pemilik juga harus diblokir sekaligus.'
                      };
                    case 'account_banned':
                      return {
                        label: 'Blokir Permanen Akun & Seluruh Katalog',
                        desc: 'Memblokir akun pemilik beserta seluruh katalog yang dimilikinya secara permanen',
                        icon: ShieldAlert,
                        color: '#991b1b',
                        badge: 'BANNED AKUN',
                        badgeColor: '#991b1b',
                        info: 'Memblokir akun pemilik secara permanen sekaligus menonaktifkan permanen seluruh katalog yang terhubung dengan akun tersebut dan mengunci seluruh slug terkait.'
                      };
                    case 'catalog_reactivated':
                      return {
                        label: 'Pulihkan / Aktifkan Profil Katalog',
                        desc: 'Cabut sanksi penangguhan dan buka etalase profil katalog',
                        icon: Store,
                        color: isDark ? '#34d399' : '#047857',
                        badge: 'PULIHKAN',
                        badgeColor: '#10b981',
                        info: 'Seketika memulihkan status dormansi profil katalog menjadi Active. Mencabut status pembekuan dan membuka kembali seluruh etalase profil katalog ke publik.'
                      };
                    case 'none':
                    default:
                      return {
                        label: 'Tanpa Sanksi Otomatis',
                        desc: 'Hanya mencatat investigasi tanpa mengubah status',
                        icon: FileText,
                        color: theme.textSecondary,
                        badge: 'CATATAN',
                        badgeColor: '#64748b',
                        info: 'Laporan diproses dan temuan investigasi dicatat dalam audit trail internal tanpa memberikan sanksi ataupun mengubah status publik profil katalog atau item.'
                      };
                  }
                };

                const activeCfg = getModerationActionConfig(moderationAction);
                const ActiveIcon = activeCfg.icon;
                const isItem = moderationModalReport.target_type === 'item';

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const actionOptions: Array<{
                          value: string;
                          label: string;
                          desc: string;
                          info: string;
                        }> =
                          moderationStatus === 'banned'
                            ? [
                                ...(isItem
                                  ? [
                                      {
                                        value: 'item_banned',
                                        label: 'Blokir atau Hapus Item (Banned Permanen)',
                                        desc: 'Hapus permanen dari inventaris katalog & pulihkan kuota pengelola seketika. Bukti forensik disimpan 90 hari tanpa hak banding',
                                        info: 'Item diblokir dan dihapus seketika dari inventaris profil katalog. Beban kuota item dan storage katalog langsung dipulihkan (0 byte terhitung). Dokumen & berkas digital diarsipkan 90 hari di vault forensik kepatuhan (PP 71/2019) dan tidak dapat diajukan banding.'
                                      }
                                    ]
                                  : []),
                                ...(canSuspendStores
                                  ? [
                                      {
                                        value: 'catalog_banned',
                                        label: 'Blokir / Banned Permanen Katalog Ini',
                                        desc: 'Katalog & slug diblokir permanen serta pemilik diblokir membuat katalog baru (berbeda dari Banned Akun)',
                                        info: 'Katalog ini dan slug-nya diblokir permanen tanpa dapat dipulihkan, dan akun pemilik diblokir membuat katalog baru. Katalog aktif lain milik akun tidak otomatis dibanned kecuali menggunakan Banned Akun.'
                                      },
                                      {
                                        value: 'account_banned',
                                        label: 'Blokir Permanen Akun & Seluruh Katalog',
                                        desc: 'Memblokir akun pemilik beserta seluruh katalog yang dimilikinya secara permanen',
                                        info: 'Menonaktifkan akun pemilik secara permanen serta memblokir seluruh katalog yang terhubung dengan akun tersebut secara permanen.'
                                      }
                                    ]
                                  : [])
                              ]
                            : moderationStatus === 'resolved'
                              ? [
                                  {
                                    value: 'none',
                                    label: 'Tanpa Sanksi Otomatis',
                                    desc: 'Selesaikan laporan tanpa mengubah status katalog maupun item',
                                    info: 'Laporan diselesaikan dan dicatat dalam audit trail internal tanpa perubahan status katalog atau item.'
                                  },
                                  ...(isItem
                                    ? [
                                        {
                                          value: 'item_restored',
                                          label: 'Pulihkan / Aktifkan Item',
                                          desc: 'Memulihkan item agar dapat kembali dilihat dan diakses publik secara normal',
                                          info: 'Seketika mengubah database item menjadi IsActive=True. Item dipulihkan dan dapat kembali diakses serta ditampilkan secara publik seperti biasa.'
                                        }
                                      ]
                                    : []),
                                  ...(canSuspendStores
                                    ? [
                                        {
                                          value: 'catalog_reactivated',
                                          label: 'Pulihkan / Aktifkan Profil Katalog',
                                          desc: 'Cabut status penangguhan dan buka kembali akses publik seluruh etalase profil katalog',
                                          info: 'Seketika memulihkan status dormansi profil katalog menjadi Active. Mencabut status pembekuan dan membuka kembali seluruh etalase profil katalog ke publik.'
                                        }
                                      ]
                                    : [])
                                ]
                              : [
                                  {
                                    value: 'warning_issued',
                                    label: 'Terbitkan Peringatan Resmi (Strike)',
                                    desc: 'Kirim surat notifikasi peringatan resmi kepatuhan ke pengelola katalog',
                                    info: 'Mengirimkan notifikasi peringatan pelanggaran kepatuhan resmi ke pengelola katalog. Status profil katalog dan item tetap aktif namun tercatat memiliki riwayat teguran kepatuhan.'
                                  },
                                  ...(isItem
                                    ? [
                                        {
                                          value: 'item_needs_fix',
                                          label: 'Nonaktifkan: Beri Kesempatan Edit & Perbaiki',
                                          desc: 'Sembunyikan dari publik namun pengelola diizinkan mengedit foto/deskripsi/spesifikasi untuk diajukan ulang',
                                          info: 'Item disembunyikan dari etalase publik (IsActive=False, ModerationStatus=needs_fix). Pengelola diberikan hak mengoreksi atribut item (foto, deskripsi, harga, spesifikasi) dan dapat mengajukan peninjauan ulang secara tertib.'
                                        },
                                        {
                                          value: 'item_locked',
                                          label: 'Nonaktifkan & Kunci: Pelanggaran Kebijakan Keras',
                                          desc: 'Sembunyikan dari publik dan kunci fitur edit (read-only) karena indikasi pelanggaran kebijakan keras/fatal. Hanya banding atau hapus',
                                          info: 'Item dinonaktifkan dan dikunci permanen (ModerationStatus=locked) karena terindikasi komoditas terlarang/berbahaya. Pengelola dilarang mengedit item untuk mencegah peredaran materi terlarang. Hanya tersedia hak banding resmi atau hapus item.'
                                        }
                                      ]
                                    : []),
                                  ...(canSuspendStores
                                    ? [
                                        {
                                          value: 'catalog_suspended',
                                          label: 'Bekukan / Suspend Profil Katalog',
                                          desc: 'Seluruh etalase profil katalog dan item dibekukan sementara dari akses publik secara real-time',
                                          info: 'Seketika mengubah status dormansi profil katalog menjadi Suspended sesuai durasi yang dipilih. Seluruh etalase katalog dan itemnya dinonaktifkan sementara dari akses publik secara real-time.'
                                        }
                                      ]
                                    : [])
                                ];

                        setCrudDropdownPicker({
                          title: 'Tindakan Penegakan Sistem',
                          subtitle: 'Pilih sanksi atau tindakan kepatuhan yang sesuai dengan status keputusan',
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
                        padding: '0.75rem 0.95rem',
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

                    {/* Suspend Duration Selector (only when catalog_suspended is chosen) */}
                    {moderationAction === 'catalog_suspended' && (
                      <div style={{
                        padding: '0.85rem 1rem',
                        borderRadius: '0.75rem',
                        backgroundColor: isDark ? 'rgba(220, 38, 38, 0.08)' : '#fef2f2',
                        border: `1px solid ${isDark ? 'rgba(220, 38, 38, 0.3)' : '#fecaca'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.55rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#991b1b', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Clock size={14} />
                            <span>Durasi Penangguhan Sementara (Suspend)</span>
                          </span>
                          <span style={{ fontSize: '0.71rem', color: theme.textSecondary }}>
                            Default 7 hari kalender
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {[7, 14, 30].map((days) => {
                            const selected = moderationSuspendDays === days;
                            return (
                              <button
                                key={days}
                                type="button"
                                onClick={() => setModerationSuspendDays?.(days)}
                                style={{
                                  minHeight: '38px',
                                  padding: '0 1rem',
                                  borderRadius: '0.6rem',
                                  border: selected ? '1.5px solid #dc2626' : `1px solid ${theme.border}`,
                                  backgroundColor: selected
                                    ? (isDark ? 'rgba(220, 38, 38, 0.22)' : '#fee2e2')
                                    : theme.surface,
                                  color: selected ? (isDark ? '#fca5a5' : '#b91c1c') : theme.textPrimary,
                                  fontSize: '0.78rem',
                                  fontWeight: selected ? 800 : 600,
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
                padding: '0.7rem 0.95rem',
                borderRadius: '0.75rem',
                backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.05)',
                border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(2, 132, 199, 0.15)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem'
              }}>
                <Info size={16} style={{ color: isDark ? '#38bdf8' : '#0369a1', flexShrink: 0 }} />
                <span style={{ fontSize: '0.72rem', color: theme.textSecondary, lineHeight: 1.45 }}>
                  {decisionCtx.infoText}
                </span>
              </div>
            </div>

            {/* Section 4: Pisahkan 2 Textarea Eksplisit (#14) */}
            <div style={{
              backgroundColor: theme.surface,
              borderRadius: '1rem',
              border: `1px solid ${theme.border}`,
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1rem',
              boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)'
            }}>
              {/* Textarea 1: Alasan Resmi ke Merchant */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <AlertTriangle size={16} style={{ color: officialReasonRequired ? '#ef4444' : '#f59e0b' }} />
                    <span>Alasan Resmi ke Merchant (Tampil di Email &amp; Dashboard)</span>
                    {officialReasonRequired && (
                      <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '0.12rem 0.45rem', borderRadius: '999px', backgroundColor: 'rgba(239, 68, 68, 0.14)', color: '#ef4444' }}>
                        Wajib Diisi
                      </span>
                    )}
                  </h4>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                    Teks ini dikirim langsung ke email dan dashboard kepatuhan merchant. Gunakan bahasa formal, objektif, dan tanpa catatan sensitif internal.
                  </p>
                </div>

                <textarea
                  value={moderationOfficialReason}
                  onChange={e => setModerationOfficialReason?.(e.target.value)}
                  rows={3}
                  placeholder="Contoh: Item tidak sesuai pedoman komunitas karena memuat klaim menyesatkan. Mohon perbaiki deskripsi atau ajukan banding melalui pusat bantuan..."
                  style={{
                    width: '100%',
                    padding: '0.8rem 1rem',
                    borderRadius: '0.75rem',
                    border: `1px solid ${isOfficialReasonMissing ? '#ef4444' : theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    lineHeight: 1.55
                  }}
                />
                {isOfficialReasonMissing && (
                  <span style={{ fontSize: '0.72rem', color: '#ef4444', fontWeight: 600 }}>
                    Alasan resmi ke merchant wajib diisi untuk sanksi {getModerationActionLabel(moderationAction)}.
                  </span>
                )}
              </div>

              {/* Textarea 2: Catatan Internal Audit Admin */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingTop: '0.85rem', borderTop: `1px solid ${theme.border}` }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: theme.textPrimary, display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <Lock size={15} style={{ color: '#0ea5e9' }} />
                    <span>Catatan Internal Audit Admin (Khusus Internal — Tidak Dikirim ke Merchant)</span>
                  </h4>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: theme.textMuted }}>
                    Dokumentasi temuan investigasi, nomor tiket referensi, dan dasar keputusan khusus untuk arsip audit internal platform.
                  </p>
                </div>

                <textarea
                  value={moderationNotes}
                  onChange={e => setModerationNotes(e.target.value)}
                  rows={3}
                  placeholder="Tuliskan temuan audit internal, catatan koordinasi tim, atau referensi forensik (tidak pernah ditampilkan ke merchant)..."
                  style={{
                    width: '100%',
                    padding: '0.8rem 1rem',
                    borderRadius: '0.75rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    fontSize: '0.82rem',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    lineHeight: 1.55
                  }}
                />
              </div>

              {moderationModalReport.reviewed_by && (
                <div style={{ fontSize: '0.72rem', color: theme.textMuted, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <User size={13} />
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
              gap: '0.85rem',
              paddingTop: '0.5rem'
            }}>
              <button
                type="button"
                onClick={handleCloseModerationPage}
                style={{
                  flex: 1,
                  padding: '0.8rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: 'transparent',
                  color: theme.textSecondary,
                  fontSize: '0.84rem',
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
                  padding: '0.8rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.surface,
                  color: theme.textSecondary,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <Copy size={15} />
                <span>Salin Format Peringatan</span>
              </button>
              <button
                type="button"
                disabled={isSubmittingModeration || !canManageReports}
                title={!canManageReports ? 'Memerlukan izin compliance:reports:manage' : undefined}
                onClick={() => {
                  if (!canManageReports) {
                    showToast('Akun Anda tidak memiliki wewenang penegakan sanksi laporan (compliance:reports:manage)', 'error');
                    return;
                  }
                  if (moderationAction === 'item_banned' || moderationAction === 'catalog_banned' || moderationAction === 'account_banned' || moderationStatus === 'banned') {
                    if (requiresMandatoryOfficialReason(moderationAction) && !String(moderationOfficialReason || '').trim()) {
                      showToast('Alasan Resmi ke Merchant wajib diisi sebelum menerapkan pemblokiran permanen.', 'error');
                      return;
                    }
                    setBannedConfirmModalReport(moderationModalReport);
                    setBannedConfirmAcknowledged(false);
                    setShowModerationConfirmModal(true);
                  } else if (isHighImpactModerationAction(moderationAction)) {
                    setShowImpactConfirmDialog(true);
                  } else {
                    handleUpdateReportStatus(
                      moderationModalReport.id,
                      moderationStatus,
                      moderationAction,
                      moderationNotes,
                      true,
                      {
                        officialReason: String(moderationOfficialReason || '').trim(),
                        internalNotes: String(moderationNotes || '').trim(),
                        suspendDurationDays: moderationAction === 'catalog_suspended' ? moderationSuspendDays : undefined,
                      }
                    );
                  }
                }}
                style={{
                  flex: 2,
                  padding: '0.8rem 1.25rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  backgroundColor: !canManageReports ? (isDark ? '#334155' : '#94a3b8') : '#f43f5e',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: (isSubmittingModeration || !canManageReports) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  opacity: (isSubmittingModeration || !canManageReports) ? 0.7 : 1,
                  boxShadow: !canManageReports ? 'none' : '0 4px 16px rgba(244, 63, 94, 0.35)'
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
          </div>
        ) : (
          /* ========================================================================= */
          /* 3B. ANTREAN & DAFTAR LAPORAN PELANGGARAN + ANTREAN BANDING                */
          /* ========================================================================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
            {/* Top Tab Switcher: Laporan Pelanggaran | Antrean Banding */}
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.32rem',
              borderRadius: '0.85rem',
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              alignSelf: 'flex-start'
            }}>
              <button
                type="button"
                onClick={() => setActiveComplianceTab('reports')}
                style={{
                  minHeight: '38px',
                  padding: '0 1rem',
                  borderRadius: '0.62rem',
                  border: 'none',
                  backgroundColor: activeComplianceTab === 'reports'
                    ? (isDark ? 'rgba(244, 63, 94, 0.18)' : '#fff1f2')
                    : 'transparent',
                  color: activeComplianceTab === 'reports'
                    ? (isDark ? '#fda4af' : '#be123c')
                    : theme.textSecondary,
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <ShieldAlert size={15} />
                <span>Laporan Pelanggaran</span>
                {Number(reportMetrics?.pending ?? 0) > 0 && (
                  <span style={{
                    padding: '0.1rem 0.45rem',
                    borderRadius: '999px',
                    backgroundColor: '#e11d48',
                    color: '#ffffff',
                    fontSize: '0.68rem',
                    fontWeight: 800
                  }}>
                    {Number(reportMetrics?.pending ?? 0)}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveComplianceTab('appeals')}
                style={{
                  minHeight: '38px',
                  padding: '0 1rem',
                  borderRadius: '0.62rem',
                  border: 'none',
                  backgroundColor: activeComplianceTab === 'appeals'
                    ? (isDark ? 'rgba(37, 99, 235, 0.2)' : '#eff6ff')
                    : 'transparent',
                  color: activeComplianceTab === 'appeals'
                    ? (isDark ? '#93c5fd' : '#1d4ed8')
                    : theme.textSecondary,
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Scale size={15} />
                <span>Antrean Banding</span>
              </button>
            </div>

            {activeComplianceTab === 'appeals' ? (
              <AdminAppealsQueuePanel
                device="desktop"
                isDark={isDark}
                onToast={showToast}
                onDecisionApplied={() => {
                  void fetchReportsList(reportsPagination.page);
                }}
              />
            ) : (
            <>
          {/* Quick Metrics Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.55rem' }}>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Menunggu Review</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f59e0b' }}>
                {reportMetrics ? reportMetrics.pending : reports.filter(r => r.status === 'pending').length}
              </span>
            </div>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Investigasi Aktif</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#38bdf8' }}>
                {reportMetrics ? reportMetrics.investigating : reports.filter(r => r.status === 'investigating' || r.status === 'in_review').length}
              </span>
            </div>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: theme.textSecondary, fontWeight: 700 }}>Sanksi Ditindak</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#fda4af' : '#be123c' }}>
                {reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter(r => (r.status === 'action_taken' || (r.action_taken && r.action_taken !== 'none')) && r.action_taken !== 'catalog_banned' && r.status !== 'banned').length}
              </span>
            </div>
            <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.9rem', backgroundColor: theme.surface, border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.66rem', color: isDark ? '#fca5a5' : '#b91c1c', fontWeight: 700 }}>Banned Permanen</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                {reportMetrics ? (reportMetrics.banned || 0) : reports.filter(r => r.status === 'banned' || r.action_taken === 'catalog_banned').length}
              </span>
            </div>
          </div>

          {/* Search Box & Dropdown Filters Bar */}
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted }} />
              <input
                type="text"
                placeholder="Cari nomor tiket (#RPT-...), merchant, item, atau email..."
                value={reportsSearchQuery}
                onChange={(e) => setReportsSearchQuery(e.target.value)}
                style={{
                  width: '100%',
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

            {/* Status Dropdown (Standardized DesktopCustomSelect) */}
            <div style={{ minWidth: '220px', flexShrink: 0 }}>
              <DesktopCustomSelect
                value={reportsFilter}
                onChange={(val) => setReportsFilter(val as any)}
                options={reportStatusOptions}
                icon={<ShieldAlert size={14} />}
                placeholder="Filter Status Laporan"
                highlight={reportsFilter !== 'all'}
              />
            </div>

            {/* Target Dropdown (Standardized DesktopCustomSelect) */}
            <div style={{ minWidth: '180px', flexShrink: 0 }}>
              <DesktopCustomSelect
                value={reportsTargetFilter}
                onChange={(val) => setReportsTargetFilter(val as any)}
                options={reportTargetOptions}
                icon={<Layers size={14} />}
                placeholder="Filter Target"
                highlight={reportsTargetFilter !== 'all'}
              />
            </div>
          </div>

          {/* Filtered Reports Feed */}
          {reportsLoading && reports.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '1.15rem 1.25rem',
                    borderRadius: '0.95rem',
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    opacity: 0.65
                  }}
                >
                  <div style={{ height: '14px', width: '28%', borderRadius: '6px', backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0' }} />
                  <div style={{ height: '18px', width: '55%', borderRadius: '6px', backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9' }} />
                  <div style={{ height: '12px', width: '40%', borderRadius: '6px', backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9' }} />
                </div>
              ))}
            </div>
          ) : reports
            .filter(r => {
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
                {reportsSearchQuery ? 'Tidak ada laporan yang sesuai dengan kriteria pencarian.' : 'Seluruh merchant dan item mematuhi aturan kepatuhan platform.'}
              </p>
            </div>
          ) : (
            reports
              .filter(r => {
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
              .map(r => {
                const isCatalog = r.target_type === 'catalog' || r.target_type === 'store';
                const statusBadgeMap: Record<string, { label: string; bg: string; text: string; border: string }> = {
                  pending: { label: 'Menunggu Review', bg: 'rgba(245, 158, 11, 0.15)', text: isDark ? '#fbbf24' : '#92400e', border: 'rgba(245, 158, 11, 0.35)' },
                  re_review: { label: 'Revisi Masuk', bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#047857', border: 'rgba(16, 185, 129, 0.35)' },
                  investigating: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0369a1', border: 'rgba(56, 189, 248, 0.35)' },
                  in_review: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.15)', text: isDark ? '#38bdf8' : '#0369a1', border: 'rgba(56, 189, 248, 0.35)' },
                  action_taken: { label: 'Ditindak Sanksi', bg: 'rgba(244, 63, 94, 0.15)', text: isDark ? '#fda4af' : '#be123c', border: 'rgba(244, 63, 94, 0.35)' },
                  banned: { label: 'Banned Permanen', bg: 'rgba(239, 68, 68, 0.2)', text: isDark ? '#fca5a5' : '#b91c1c', border: 'rgba(239, 68, 68, 0.55)' },
                  dismissed: { label: 'Laporan Ditolak', bg: isDark ? 'rgba(148, 163, 184, 0.15)' : 'rgba(100, 116, 139, 0.1)', text: isDark ? '#cbd5e1' : '#475569', border: 'rgba(148, 163, 184, 0.25)' },
                  resolved: { label: 'Selesai', bg: 'rgba(16, 185, 129, 0.15)', text: isDark ? '#34d399' : '#047857', border: 'rgba(16, 185, 129, 0.35)' }
                };
                const isPermanentBanAction = r.action_taken === 'catalog_banned' || r.action_taken === 'account_banned' || r.action_taken === 'item_banned';
                const currentBadge = (r.status === 'banned' || r.action_taken === 'catalog_banned' || r.action_taken === 'account_banned')
                  ? statusBadgeMap.banned
                  : (statusBadgeMap[r.status] || statusBadgeMap.pending);

                const hasAction = r.action_taken && r.action_taken !== 'none';
                const isRestored = hasAction && (r.action_taken.includes('restored') || r.action_taken.includes('reactivated'));
                const actionLabel = hasAction ? getModerationActionLabel(r.action_taken) : '';

                const isItemBanned = r.status === 'banned' || isPermanentBanAction;

                return (
                  <div
                    key={r.id}
                    style={{
                      padding: '0.9rem 1.1rem',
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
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
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '0.4rem',
                          backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                          color: isCatalog ? (isDark ? '#c084fc' : '#9333ea') : (isDark ? '#38bdf8' : '#0369a1'),
                          border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`
                        }}>
                          {isCatalog ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                        </span>

                        {!isCatalog && (
                          <span style={{
                            fontSize: '0.64rem',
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

                        <span style={{ fontSize: '0.68rem', color: theme.textMuted }}>
                          • {r.created_at ? new Date(r.created_at).toLocaleDateString('id-ID') : 'Baru'}
                        </span>
                      </div>

                      <span style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        backgroundColor: currentBadge.bg,
                        color: currentBadge.text,
                        border: `1px solid ${currentBadge.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}>
                        {currentBadge.label}
                      </span>
                    </div>

                    {/* Middle Row: Entity Target & Violation Tags */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '180px' }}>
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
                          <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                            {isCatalog 
                              ? (r.store_title || `Katalog /${r.store_slug}`) 
                              : (r.item_name || 'Item')}
                          </h4>
                          <span style={{ fontSize: '0.7rem', color: theme.textMuted }}>
                            {isCatalog ? `/${r.store_slug || '-'}` : (r.store_title ? `${r.store_title} (/${r.store_slug || '-'})` : `/${r.store_slug || '-'}`)}
                          </span>
                        </div>
                      </div>

                      {/* Chips / Pills: Violation Reason & Active Action */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{
                          padding: '0.22rem 0.55rem',
                          borderRadius: '0.45rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.25)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: isDark ? '#fca5a5' : '#b91c1c',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}>
                          <ShieldAlert size={12} color="#ef4444" />
                          <span>{r.reason_label || r.reason_category || 'Pelanggaran Aturan'}</span>
                        </span>

                        {hasAction && (
                          <span style={{
                            padding: '0.22rem 0.55rem',
                            borderRadius: '0.45rem',
                            backgroundColor: isRestored 
                              ? 'rgba(16, 185, 129, 0.12)' 
                              : (isPermanentBanAction ? 'rgba(239, 68, 68, 0.18)' : 'rgba(244, 63, 94, 0.12)'),
                            border: `1px solid ${isRestored 
                              ? 'rgba(16, 185, 129, 0.3)' 
                              : (isPermanentBanAction ? 'rgba(239, 68, 68, 0.45)' : 'rgba(244, 63, 94, 0.3)')}`,
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: isRestored 
                              ? (isDark ? '#34d399' : '#047857') 
                              : (isPermanentBanAction ? '#ef4444' : '#f43f5e'),
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}>
                            {isPermanentBanAction ? <AlertTriangle size={12} /> : <ShieldAlert size={12} />}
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
                        <RefreshCw size={13} color="#10b981" />
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#34d399' : '#047857', fontWeight: 600 }}>
                          Pemilik merchant telah mengajukan perbaikan item/katalog dan siap ditinjau ulang.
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
                            padding: '0.35rem 0.65rem',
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
                        onClick={() => handleOpenModerationPage(r)}
                        style={{
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.55rem',
                          backgroundColor: '#be123c',
                          border: '1px solid #f43f5e',
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          boxShadow: '0 2px 8px rgba(244, 63, 94, 0.25)',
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

          {/* Desktop Enterprise Data Table Pagination Bar */}
          {reportsPagination && reportsPagination.total > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.85rem 1rem',
                backgroundColor: theme.surface,
                borderRadius: '0.9rem',
                border: `1px solid ${theme.border}`,
                marginTop: '0.75rem',
                boxShadow: theme.cardShadow,
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}
            >
              {/* Left: Summary & Per-Page Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', color: theme.textSecondary }}>
                  Menampilkan <strong>{Math.min((reportsPagination.page - 1) * reportsPagination.limit + 1, reportsPagination.total)}</strong> – <strong>{Math.min(reportsPagination.page * reportsPagination.limit, reportsPagination.total)}</strong> dari <strong>{reportsPagination.total}</strong> laporan
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.72rem', color: theme.textMuted }}>Baris:</span>
                  <select
                    value={reportsPagination.limit}
                    onChange={(e) => {
                      const newLimit = Number(e.target.value);
                      fetchReportsList(1, reportsFilter, reportsTargetFilter, reportsSearchQuery, newLimit);
                    }}
                    style={{
                      padding: '0.25rem 0.5rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                      color: theme.textPrimary,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      outline: 'none'
                    }}
                  >
                    {[10, 20, 50, 100].map(sz => (
                      <option key={sz} value={sz}>{sz}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Right: Numbered Page Navigation & Quick Jump */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                {/* First Page */}
                <button
                  type="button"
                  title="Halaman Pertama"
                  disabled={reportsPagination.page <= 1}
                  onClick={() => fetchReportsList(1, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page <= 1 ? 0.4 : 1
                  }}
                >
                  <ChevronsLeft size={15} />
                </button>

                {/* Previous Page */}
                <button
                  type="button"
                  title="Halaman Sebelumnya"
                  disabled={reportsPagination.page <= 1}
                  onClick={() => fetchReportsList(reportsPagination.page - 1, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page <= 1 ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page <= 1 ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page <= 1 ? 0.4 : 1
                  }}
                >
                  <ChevronLeft size={15} />
                </button>

                {/* Numbered Page Buttons */}
                {(() => {
                  const totalP = reportsPagination.total_pages || 1;
                  const curP = reportsPagination.page;
                  const btns: (number | string)[] = [];
                  if (totalP <= 7) {
                    for (let i = 1; i <= totalP; i++) btns.push(i);
                  } else {
                    btns.push(1);
                    if (curP > 3) btns.push('...');
                    const start = Math.max(2, curP - 1);
                    const end = Math.min(totalP - 1, curP + 1);
                    for (let i = start; i <= end; i++) btns.push(i);
                    if (curP < totalP - 2) btns.push('...');
                    btns.push(totalP);
                  }

                  return btns.map((b, idx) => {
                    if (b === '...') {
                      return (
                        <span key={`dots-${idx}`} style={{ padding: '0 0.25rem', fontSize: '0.74rem', color: theme.textMuted }}>
                          ...
                        </span>
                      );
                    }
                    const isCur = b === curP;
                    return (
                      <button
                        key={`page-${b}`}
                        type="button"
                        onClick={() => fetchReportsList(Number(b), reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                        style={{
                          minWidth: '32px',
                          height: '32px',
                          padding: '0 0.5rem',
                          borderRadius: '0.5rem',
                          border: isCur ? '1px solid #f43f5e' : `1px solid ${theme.border}`,
                          backgroundColor: isCur ? '#f43f5e' : theme.surface,
                          color: isCur ? '#ffffff' : theme.textPrimary,
                          fontSize: '0.75rem',
                          fontWeight: isCur ? 800 : 600,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {b}
                      </button>
                    );
                  });
                })()}

                {/* Next Page */}
                <button
                  type="button"
                  title="Halaman Selanjutnya"
                  disabled={reportsPagination.page >= reportsPagination.total_pages}
                  onClick={() => fetchReportsList(reportsPagination.page + 1, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page >= reportsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page >= reportsPagination.total_pages ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page >= reportsPagination.total_pages ? 0.4 : 1
                  }}
                >
                  <ChevronRight size={15} />
                </button>

                {/* Last Page */}
                <button
                  type="button"
                  title="Halaman Terakhir"
                  disabled={reportsPagination.page >= reportsPagination.total_pages}
                  onClick={() => fetchReportsList(reportsPagination.total_pages, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.5rem',
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.surface,
                    color: reportsPagination.page >= reportsPagination.total_pages ? theme.textMuted : theme.textPrimary,
                    cursor: reportsPagination.page >= reportsPagination.total_pages ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: reportsPagination.page >= reportsPagination.total_pages ? 0.4 : 1
                  }}
                >
                  <ChevronsRight size={15} />
                </button>

                {/* Quick Jump Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const p = parseInt(reportsJumpPage, 10);
                    if (!isNaN(p) && p >= 1 && p <= (reportsPagination.total_pages || 1)) {
                      fetchReportsList(p, reportsFilter, reportsTargetFilter, reportsSearchQuery, reportsPagination.limit);
                      setReportsJumpPage('');
                    }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.4rem' }}
                >
                  <input
                    type="number"
                    min={1}
                    max={reportsPagination.total_pages || 1}
                    placeholder="Hal"
                    value={reportsJumpPage}
                    onChange={(e) => setReportsJumpPage(e.target.value)}
                    style={{
                      width: '48px',
                      height: '32px',
                      padding: '0 0.35rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                      color: theme.textPrimary,
                      fontSize: '0.74rem',
                      textAlign: 'center',
                      outline: 'none'
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!reportsJumpPage}
                    style={{
                      height: '32px',
                      padding: '0 0.65rem',
                      borderRadius: '0.45rem',
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.surface,
                      color: !reportsJumpPage ? theme.textMuted : theme.textPrimary,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: !reportsJumpPage ? 'not-allowed' : 'pointer',
                      opacity: !reportsJumpPage ? 0.5 : 1
                    }}
                  >
                    Lompat
                  </button>
                </form>
              </div>
            </div>
          )}
            </>
            )}
          </div>
        )}

      <ImpactConfirmDialog
        open={Boolean(showImpactConfirmDialog && moderationModalReport)}
        device="desktop"
        isDark={isDark}
        tone={
          moderationAction === 'catalog_suspended' ||
          moderationAction === 'item_locked' ||
          moderationAction === 'item_hidden'
            ? 'danger'
            : 'warning'
        }
        title={`Konfirmasi ${getModerationActionLabel(moderationAction)}?`}
        subtitle={
          moderationModalReport
            ? `${moderationModalReport.target_type === 'item' ? (moderationModalReport.item_name || 'Item') : (moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog')} • Kasus ${moderationModalReport.report_number || `#RPT-${moderationModalReport.id}`}`
            : ''
        }
        details={
          moderationModalReport
            ? [
                {
                  label: moderationModalReport.target_type === 'item' ? 'Nama Item' : 'Nama Katalog',
                  value:
                    moderationModalReport.target_type === 'item'
                      ? moderationModalReport.item_name || 'Item Tanpa Nama'
                      : moderationModalReport.store_title || moderationModalReport.store_slug || 'Katalog',
                },
                ...(moderationModalReport.store_slug
                  ? [{ label: 'Katalog', value: `${moderationModalReport.store_title || ''} (/${moderationModalReport.store_slug})`.trim() }]
                  : []),
                {
                  label: 'Tindakan Sanksi',
                  value: getModerationActionLabel(moderationAction),
                  tone: moderationAction === 'item_needs_fix' ? 'warning' : 'danger',
                },
                ...(moderationAction === 'catalog_suspended'
                  ? [{ label: 'Durasi Penangguhan', value: `${moderationSuspendDays} Hari`, tone: 'danger' as const }]
                  : []),
              ]
            : []
        }
        impactList={
          moderationAction === 'catalog_suspended'
            ? [
                `Etalase publik katalog ditangguhkan sementara selama ${moderationSuspendDays} hari dan tidak dapat diakses pengunjung.`,
                'Pemilik katalog masuk mode terkunci sementara dan dapat mengajukan banding melalui pusat bantuan.',
                'Email pemberitahuan beserta Alasan Resmi ke Merchant & notifikasi in-app dikirim otomatis.',
              ]
            : moderationAction === 'item_locked' || moderationAction === 'item_hidden'
              ? [
                  'Item langsung disembunyikan dari etalase publik dan dikunci read-only (tidak dapat diedit merchant).',
                  'Merchant hanya dapat mengajukan banding resmi atau menghapus item tersebut.',
                  'Email pemberitahuan beserta Alasan Resmi ke Merchant dikirim otomatis.',
                ]
              : [
                  'Item disembunyikan sementara dari etalase publik agar merchant melakukan perbaikan.',
                  'Merchant dapat mengedit atribut item lalu mengajukan peninjauan ulang (re-review).',
                  'Pemberitahuan beserta catatan resmi dikirim otomatis ke dashboard merchant.',
                ]
        }
        requireReason={requiresMandatoryOfficialReason(moderationAction)}
        reasonLabel="Alasan Resmi ke Merchant (Tampil di Email & Dashboard)"
        reasonPlaceholder="Tuliskan alasan resmi yang objektif dan jelas untuk disampaikan kepada merchant..."
        reasonValue={moderationOfficialReason}
        onReasonChange={(val) => setModerationOfficialReason?.(val)}
        confirmLabel={`Ya, Terapkan ${getModerationActionLabel(moderationAction)}`}
        busy={Boolean(isSubmittingModeration)}
        onConfirm={() => {
          if (!moderationModalReport) return;
          setShowImpactConfirmDialog(false);
          handleUpdateReportStatus(
            moderationModalReport.id,
            moderationStatus,
            moderationAction,
            moderationNotes,
            true,
            {
              officialReason: String(moderationOfficialReason || '').trim(),
              internalNotes: String(moderationNotes || '').trim(),
              suspendDurationDays: moderationAction === 'catalog_suspended' ? moderationSuspendDays : undefined,
            }
          );
        }}
        onCancel={() => setShowImpactConfirmDialog(false)}
      />
    </>
  );
};
