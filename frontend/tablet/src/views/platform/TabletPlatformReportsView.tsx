import React, { useState } from 'react';
import { formatReportActionLabel, formatReportStatusLabel } from '../../../../shared/moderation/itemModerationBadge';
import { AdminAppealsQueuePanel } from '../../../../shared/admin/AdminAppealsQueuePanel';
import { ImpactConfirmDialog } from '../../../../shared/admin/ImpactConfirmDialog';
import {
  getDefaultActionForDecision,
  getModerationActionLabel,
  getModerationDecisionContextCopy,
  isHighImpactModerationAction,
  requiresMandatoryOfficialReason,
} from '../../../../shared/admin/humanLabels';
import { SafeImage } from '../../components/SafeImage';
import { TabletCustomSelect } from '../../components/TabletCustomSelect';
import type { TabletSelectOption } from '../../components/TabletCustomSelect';
import { TabletMasterDetailView } from '../../components/TabletMasterDetailView';
import { TabletSegmentedPagination } from '../../components/TabletSegmentedPagination';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Copy, ExternalLink, FileText, Info, Layers, Package, RefreshCw, Scale, Search, ShieldAlert, ShieldCheck, Store as StoreIcon, Tag, User } from 'lucide-react';

export interface TabletPlatformReportsViewProps {
  actionReason: any;
  canManageReports: any;
  canSuspendStores: any;
  debouncedReportsSearch: any;
  fetchReports: any;
  formatCatalogType: any;
  handleCopyReportWarning: any;
  handleUpdateReportStatus: any;
  isDark: any;
  isSubmittingModeration: any;
  loadPlatformStats: any;
  moderationAction: any;
  moderationStatus: any;
  officialReason: any;
  openDocumentPreview: any;
  reportActiveEvidence: any;
  reportMetrics: any;
  reportPriorHistory: any;
  reportStatusOptions: any;
  reportTargetOptions: any;
  reports: any;
  reportsFilter: any;
  reportsLoading: any;
  reportsPagination: any;
  reportsSearchQuery: any;
  reportsTargetFilter: any;
  selectedReportDetail: any;
  selectedReportDetailLoading: any;
  selectedReportId: any;
  setActionReason: any;
  setBannedConfirmAcknowledged: any;
  setBannedConfirmModalReport: any;
  setModerationAction: any;
  setModerationStatus: any;
  setOfficialReason: any;
  setReportsFilter: any;
  setReportsSearchQuery: any;
  setReportsTargetFilter: any;
  setSelectedReportDetail: any;
  setSelectedReportId: any;
  setShowModerationConfirmModal: any;
  setSuspendDurationDays: any;
  showToast: any;
  suspendDurationDays: any;
}

export const TabletPlatformReportsView: React.FC<TabletPlatformReportsViewProps> = ({
  actionReason,
  canManageReports,
  canSuspendStores,
  debouncedReportsSearch,
  fetchReports,
  formatCatalogType,
  handleCopyReportWarning,
  handleUpdateReportStatus,
  isDark,
  isSubmittingModeration,
  loadPlatformStats,
  moderationAction,
  moderationStatus,
  officialReason,
  openDocumentPreview,
  reportActiveEvidence,
  reportMetrics,
  reportPriorHistory,
  reportStatusOptions,
  reportTargetOptions,
  reports,
  reportsFilter,
  reportsLoading,
  reportsPagination,
  reportsSearchQuery,
  reportsTargetFilter,
  selectedReportDetail,
  selectedReportDetailLoading,
  selectedReportId,
  setActionReason,
  setBannedConfirmAcknowledged,
  setBannedConfirmModalReport,
  setModerationAction,
  setModerationStatus,
  setOfficialReason,
  setReportsFilter,
  setReportsSearchQuery,
  setReportsTargetFilter,
  setSelectedReportDetail,
  setSelectedReportId,
  setShowModerationConfirmModal,
  setSuspendDurationDays,
  showToast,
  suspendDurationDays,
}) => {
  const [reportsSubTab, setReportsSubTab] = useState<'reports' | 'appeals'>('reports');
  const [impactConfirmTarget, setImpactConfirmTarget] = useState<any | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%', overflow: 'hidden' }}>
      {/* Top Sub-Tab Switcher: Laporan Pelanggaran | Antrean Banding */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.6rem',
        padding: '0.55rem 1rem',
        backgroundColor: 'var(--bg-card)',
        borderBottom: '1px solid var(--border-light)',
        flexShrink: 0,
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setReportsSubTab('reports')}
            style={{
              minHeight: '44px',
              padding: '0 0.95rem',
              borderRadius: '0.65rem',
              border: reportsSubTab === 'reports' ? '1.5px solid rgba(239, 68, 68, 0.45)' : '1px solid var(--border-light)',
              backgroundColor: reportsSubTab === 'reports' ? 'rgba(239, 68, 68, 0.12)' : 'var(--bg-deep)',
              color: reportsSubTab === 'reports' ? (isDark ? '#fca5a5' : '#b91c1c') : 'var(--text-secondary)',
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
            {typeof reportMetrics?.pending === 'number' && reportMetrics.pending > 0 && (
              <span style={{
                padding: '0.1rem 0.45rem',
                borderRadius: '999px',
                backgroundColor: '#ef4444',
                color: '#ffffff',
                fontSize: '0.68rem',
                fontWeight: 800
              }}>
                {reportMetrics.pending}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setReportsSubTab('appeals')}
            style={{
              minHeight: '44px',
              padding: '0 0.95rem',
              borderRadius: '0.65rem',
              border: reportsSubTab === 'appeals' ? '1.5px solid rgba(59, 130, 246, 0.45)' : '1px solid var(--border-light)',
              backgroundColor: reportsSubTab === 'appeals' ? 'rgba(59, 130, 246, 0.12)' : 'var(--bg-deep)',
              color: reportsSubTab === 'appeals' ? (isDark ? '#93c5fd' : '#1d4ed8') : 'var(--text-secondary)',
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
      </div>

      {reportsSubTab === 'appeals' ? (
        <div style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          padding: '1rem 1.25rem 3rem 1.25rem',
          boxSizing: 'border-box'
        }}>
          <AdminAppealsQueuePanel
            device="tablet"
            isDark={isDark}
            onToast={showToast}
            onDecisionApplied={() => {
              void fetchReports();
              void loadPlatformStats();
            }}
          />
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <TabletMasterDetailView
              title="Kepatuhan & Laporan Masyarakat"
              subtitle={`${reportsPagination.total || reports.length} antrean laporan pelanggaran`}
              selectedId={selectedReportId}
              onClearSelection={() => {
                setSelectedReportId(null);
                setSelectedReportDetail(null);
              }}
              hideHeaderTitle={true}
              masterPane={
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--bg-deep)' }}>
                  {/* Quick Metrics Bar (2x2 Touch Grid for Tablet Master Pane) */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: '0.45rem',
                    padding: '0.65rem 0.75rem',
                    backgroundColor: 'var(--bg-card)',
                    borderBottom: '1px solid var(--border-light)'
                  }}>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Menunggu</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e' }}>
                        {reportMetrics ? reportMetrics.pending : reports.filter((r: any) => r.status === 'pending').length}
                      </span>
                    </div>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Investigasi</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#38bdf8' : '#0369a1' }}>
                        {reportMetrics ? reportMetrics.investigating : reports.filter((r: any) => r.status === 'investigating' || r.status === 'in_review').length}
                      </span>
                    </div>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Sanksi Aktif</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#fda4af' : '#be123c' }}>
                        {reportMetrics ? (reportMetrics.action_taken || 0) : reports.filter((r: any) => (r.status === 'action_taken' || (r.action_taken && r.action_taken !== 'none')) && r.status !== 'banned' && r.action_taken !== 'catalog_banned').length}
                      </span>
                    </div>
                    <div style={{ padding: '0.45rem 0.55rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid rgba(239, 68, 68, 0.35)', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                      <span style={{ fontSize: '0.62rem', color: isDark ? '#fca5a5' : '#b91c1c', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Banned</span>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c' }}>
                        {reportMetrics ? (reportMetrics.banned || 0) : reports.filter((r: any) => r.status === 'banned' || r.action_taken === 'catalog_banned').length}
                      </span>
                    </div>
                  </div>

                  {/* Search and Filters Section */}
                  <div style={{ padding: '0.65rem 0.75rem', borderBottom: '1px solid var(--border-light)', backgroundColor: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {/* Search Input Box */}
                    <div style={{ position: 'relative', width: '100%' }}>
                      <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
                      <input
                        type="text"
                        placeholder="Cari tiket (#RPT-...), toko, item, email..."
                        value={reportsSearchQuery}
                        onChange={(e) => setReportsSearchQuery(e.target.value)}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.5rem 0.75rem 0.5rem 2.2rem',
                          borderRadius: '0.65rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          fontSize: '0.76rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    {/* Standardized Dropdown Filters for Tablet Reports */}
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: '180px', flex: 1 }}>
                        <TabletCustomSelect
                          value={reportsFilter}
                          onChange={(val) => setReportsFilter(val as any)}
                          options={reportStatusOptions}
                          icon={<ShieldAlert size={14} />}
                          placeholder="Filter Status Laporan"
                          ariaLabel="Filter Status Laporan"
                          variant="compact"
                          menuWidth={240}
                        />
                      </div>

                      <div style={{ minWidth: '150px', flexShrink: 0 }}>
                        <TabletCustomSelect
                          value={reportsTargetFilter}
                          onChange={(val) => setReportsTargetFilter(val as any)}
                          options={reportTargetOptions}
                          icon={<Layers size={14} />}
                          placeholder="Filter Target"
                          ariaLabel="Filter Target Laporan"
                          variant="compact"
                          menuWidth={180}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Master List of Reports */}
                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', padding: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {reportsLoading ? (
                      <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
                        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>Memuat antrean laporan...</div>
                      </div>
                    ) : reports.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                        <ShieldCheck size={36} color="#10b981" style={{ margin: '0 auto 0.5rem' }} />
                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)' }}>Tidak Ada Laporan Ditemukan</div>
                        <div style={{ fontSize: '0.74rem', marginTop: '0.25rem' }}>
                          {reportsSearchQuery ? 'Tidak ada laporan yang sesuai dengan kata kunci pencarian.' : 'Seluruh toko dan item mematuhi aturan kepatuhan platform.'}
                        </div>
                      </div>
                    ) : (
                      reports.map((rep: any) => {
                        const isSelected = selectedReportId === rep.id;
                        const isCatalog = rep.target_type === 'catalog' || rep.target_type === 'store';
                        const isItemBanned = rep.status === 'banned' || rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned';

                        const statusBadgeMap: Record<string, { label: string; bg: string; text: string; border: string }> = {
                          pending: { label: 'Menunggu', bg: 'rgba(245, 158, 11, 0.12)', text: isDark ? '#fbbf24' : '#92400e', border: 'rgba(245, 158, 11, 0.3)' },
                          investigating: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.12)', text: isDark ? '#38bdf8' : '#0369a1', border: 'rgba(56, 189, 248, 0.3)' },
                          in_review: { label: 'Investigasi', bg: 'rgba(56, 189, 248, 0.12)', text: isDark ? '#38bdf8' : '#0369a1', border: 'rgba(56, 189, 248, 0.3)' },
                          re_review: { label: 'Revisi Masuk', bg: 'rgba(16, 185, 129, 0.12)', text: isDark ? '#34d399' : '#047857', border: 'rgba(16, 185, 129, 0.35)' },
                          action_taken: { label: 'Ditindak', bg: 'rgba(244, 63, 94, 0.12)', text: isDark ? '#fda4af' : '#be123c', border: 'rgba(244, 63, 94, 0.3)' },
                          banned: { label: 'Banned', bg: 'rgba(239, 68, 68, 0.15)', text: isDark ? '#fca5a5' : '#b91c1c', border: 'rgba(239, 68, 68, 0.45)' },
                          dismissed: { label: 'Ditolak', bg: 'rgba(148, 163, 184, 0.12)', text: isDark ? '#cbd5e1' : '#475569', border: 'rgba(148, 163, 184, 0.25)' },
                          resolved: { label: 'Selesai', bg: 'rgba(16, 185, 129, 0.12)', text: isDark ? '#34d399' : '#047857', border: 'rgba(16, 185, 129, 0.3)' }
                        };
                        const currentBadge = (rep.status === 'banned' || rep.action_taken === 'catalog_banned')
                          ? statusBadgeMap.banned
                          : (statusBadgeMap[rep.status] || statusBadgeMap.pending);

                        const hasAction = rep.action_taken && rep.action_taken !== 'none';
                        const actionLabel = rep.action_taken === 'item_banned'
                          ? 'Item Dibanned'
                          : rep.action_taken === 'item_needs_fix'
                            ? 'Perlu Perbaikan'
                            : (rep.action_taken === 'item_locked' || rep.action_taken === 'item_hidden')
                              ? 'Item Dikunci'
                              : rep.action_taken === 'catalog_suspended'
                                ? 'Katalog Dibekukan'
                                : rep.action_taken === 'catalog_banned'
                                  ? 'Katalog Dibanned'
                                  : rep.action_taken === 'warning_issued'
                                    ? 'Diberi Peringatan'
                                    : rep.action_taken === 'item_restored'
                                      ? 'Item Dipulihkan'
                                      : (rep.action_taken || '');

                        return (
                          <div
                            key={rep.id}
                            onClick={() => setSelectedReportId(rep.id)}
                            style={{
                              padding: '0.75rem',
                              borderRadius: '0.75rem',
                              backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-card)',
                              border: isSelected
                                ? '1.5px solid var(--primary)'
                                : isItemBanned
                                  ? '1px solid rgba(239, 68, 68, 0.4)'
                                  : rep.status === 're_review'
                                    ? '1px solid rgba(16, 185, 129, 0.5)'
                                    : rep.status === 'pending'
                                      ? '1px solid rgba(245, 158, 11, 0.35)'
                                      : '1px solid var(--border-light)',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.4rem',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            {/* Card Meta Row: Ticket, Target pill, Status */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                <span style={{
                                  fontFamily: 'monospace',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  backgroundColor: 'var(--bg-deep)',
                                  padding: '0.12rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  border: '1px solid var(--border-light)'
                                }}>
                                  {rep.report_number || `#RPT-${rep.id}`}
                                </span>
                                <span style={{
                                  fontSize: '0.6rem',
                                  fontWeight: 800,
                                  padding: '0.12rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.12)' : 'rgba(14, 165, 233, 0.12)',
                                  color: isCatalog ? (isDark ? '#d8b4fe' : '#7e22ce') : (isDark ? '#38bdf8' : '#0369a1'),
                                  border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.25)' : 'rgba(14, 165, 233, 0.25)'}`
                                }}>
                                  {isCatalog ? 'PROFIL' : 'ITEM'}
                                </span>
                                {!isCatalog && (
                                  <span style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 700,
                                    padding: '0.12rem 0.4rem',
                                    borderRadius: '0.35rem',
                                    backgroundColor: 'var(--bg-deep)',
                                    color: isDark ? '#cbd5e1' : '#334155',
                                    border: '1px solid var(--border-light)'
                                  }}>
                                    {formatCatalogType(rep.item_type || rep.fauna?.product_type)}
                                  </span>
                                )}
                              </div>

                              <span style={{
                                padding: '0.15rem 0.45rem',
                                borderRadius: '999px',
                                fontSize: '0.64rem',
                                fontWeight: 800,
                                backgroundColor: currentBadge.bg,
                                color: currentBadge.text,
                                border: `1px solid ${currentBadge.border}`
                              }}>
                                {currentBadge.label}
                              </span>
                            </div>

                            {/* Entity Title & Icon */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <div style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '0.45rem',
                                backgroundColor: 'var(--bg-deep)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                {isCatalog ? <StoreIcon size={14} color="var(--primary)" /> : <Package size={14} color="var(--primary)" />}
                              </div>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{
                                  fontSize: '0.82rem',
                                  fontWeight: 800,
                                  color: 'var(--text-primary)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}>
                                  {isCatalog
                                    ? (rep.store_title || rep.target_store_name || `Katalog /${rep.store_slug || rep.target_store_id}`)
                                    : (rep.item_name || rep.target_item_title || 'Item Produk')}
                                </div>
                                <div style={{ fontSize: '0.66rem', color: isDark ? '#cbd5e1' : '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  /{rep.store_slug || rep.target_store_slug || '-'}
                                </div>
                              </div>
                            </div>

                            {/* Violation Reason & Action Pill */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                              <span style={{
                                padding: '0.15rem 0.4rem',
                                borderRadius: '0.35rem',
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: isDark ? '#fca5a5' : '#b91c1c',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}>
                                <ShieldAlert size={11} color={isDark ? '#fca5a5' : '#b91c1c'} />
                                <span>{rep.reason_label || rep.reason_category || 'Pelanggaran'}</span>
                              </span>

                              {hasAction && (
                                <span style={{
                                  padding: '0.15rem 0.4rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(244, 63, 94, 0.12)',
                                  border: `1px solid ${rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(244, 63, 94, 0.25)'}`,
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  color: rep.action_taken === 'catalog_banned' || rep.action_taken === 'item_banned' ? (isDark ? '#fca5a5' : '#b91c1c') : (isDark ? '#fda4af' : '#be123c')
                                }}>
                                  {actionLabel}
                                </span>
                              )}
                            </div>

                            {/* Re-review indicator if active */}
                            {rep.status === 're_review' && (
                              <div style={{
                                padding: '0.3rem 0.45rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                border: '1px solid rgba(16, 185, 129, 0.25)',
                                fontSize: '0.66rem',
                                color: isDark ? '#34d399' : '#047857',
                                fontWeight: 700,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}>
                                <RefreshCw size={11} color={isDark ? '#34d399' : '#047857'} />
                                <span>Toko mengajukan revisi</span>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Tablet Segmented Pagination Controls */}
                  <TabletSegmentedPagination
                    currentPage={reportsPagination.page}
                    totalPages={reportsPagination.total_pages}
                    totalRecords={reportsPagination.total}
                    pageSize={reportsPagination.limit}
                    isLoading={reportsLoading}
                    onPageChange={(newPage) => {
                      fetchReports(newPage, reportsFilter, reportsTargetFilter, debouncedReportsSearch);
                    }}
                  />
                </div>
              }
              detailPane={
                !selectedReportId ? (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    padding: '2rem',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                  }}>
                    <ShieldCheck size={48} color="#10b981" style={{ marginBottom: '0.75rem', opacity: 0.8 }} />
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                      Pilih Laporan untuk Moderasi
                    </h3>
                    <p style={{ fontSize: '0.78rem', maxWidth: '360px', margin: 0, lineHeight: 1.5 }}>
                      Pilih salah satu laporan pelanggaran dari daftar di sebelah kiri untuk memeriksa bukti forensik dan mengeksekusi sanksi penegakan kepatuhan.
                    </p>
                  </div>
                ) : selectedReportDetailLoading ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem', color: 'var(--text-muted)' }}>
                    <RefreshCw size={32} className="animate-spin" color="var(--primary)" style={{ marginBottom: '0.75rem' }} />
                    <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>Memuat rincian laporan & rekam jejak...</div>
                  </div>
                ) : (() => {
                  const activeRep = selectedReportDetail || reports.find((r: any) => r.id === selectedReportId);
                  if (!activeRep) return null;
                  const isCatalog = activeRep.target_type === 'catalog' || activeRep.target_type === 'store';

                  const itemOptions: TabletSelectOption[] = [
                    { value: 'none', label: 'Tanpa Sanksi Otomatis', description: 'Catat temuan investigasi & perbarui status tanpa sanksi otomatis', badge: 'CATATAN', badgeColor: isDark ? '#cbd5e1' : '#334155' },
                    { value: 'warning_issued', label: 'Terbitkan Peringatan Resmi (Strike)', description: 'Kirim surat peringatan resmi kepatuhan ke pemilik katalog', badge: 'PERINGATAN', badgeColor: isDark ? '#fbbf24' : '#92400e' },
                    { value: 'item_needs_fix', label: 'Minta Perbaikan Item', description: 'Sembunyikan dari publik, izinkan pengelola mengedit data untuk diajukan ulang', badge: 'PERLU EDIT', badgeColor: isDark ? '#fbbf24' : '#92400e' },
                    { value: 'item_locked', label: 'Sembunyikan & Kunci Item', description: 'Sembunyikan & kunci edit (read-only) karena indikasi pelanggaran berat', badge: 'TERKUNCI', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                    { value: 'item_banned', label: 'Blokir Permanen Item (Hapus)', description: 'Hapus permanen dari etalase & pulihkan kuota pengelola seketika', badge: 'BANNED ITEM', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                    { value: 'item_restored', label: 'Pulihkan / Aktifkan Item', description: 'Item dipulihkan dan dapat kembali diakses publik', badge: 'AKTIF', badgeColor: isDark ? '#34d399' : '#047857' },
                    ...(canSuspendStores ? [
                      { value: 'catalog_suspended', label: 'Tangguhkan Sementara Katalog (Suspend)', description: 'Seluruh etalase profil katalog dibekukan sementara sesuai durasi suspend', badge: 'SUSPEND', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                      { value: 'catalog_banned', label: 'Blokir Permanen Katalog (Banned)', description: 'Blokir permanen etalase & slug katalog ini serta blokir buat katalog baru (bukan hapus akun login)', badge: 'BANNED KATALOG', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                      { value: 'account_banned', label: 'Blokir Permanen Akun & Seluruh Katalog', description: 'Blokir permanen akun pemilik beserta seluruh katalog yang terhubung', badge: 'BANNED AKUN', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                      { value: 'catalog_reactivated', label: 'Pulihkan / Aktifkan Profil Katalog', description: 'Cabut status penangguhan dan buka kembali etalase profil katalog', badge: 'PULIHKAN', badgeColor: isDark ? '#34d399' : '#047857' },
                    ] : [])
                  ];

                  const catalogOptions: TabletSelectOption[] = [
                    { value: 'none', label: 'Tanpa Sanksi Otomatis', description: 'Catat temuan investigasi & perbarui status tanpa sanksi otomatis', badge: 'CATATAN', badgeColor: isDark ? '#cbd5e1' : '#334155' },
                    { value: 'warning_issued', label: 'Terbitkan Peringatan Resmi (Strike)', description: 'Kirim surat peringatan resmi kepatuhan ke pemilik katalog', badge: 'PERINGATAN', badgeColor: isDark ? '#fbbf24' : '#92400e' },
                    ...(canSuspendStores ? [
                      { value: 'catalog_suspended', label: 'Tangguhkan Sementara Katalog (Suspend)', description: 'Seluruh etalase profil katalog dibekukan sementara sesuai durasi suspend', badge: 'SUSPEND', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                      { value: 'catalog_banned', label: 'Blokir Permanen Katalog (Banned)', description: 'Blokir permanen etalase & slug katalog ini serta blokir buat katalog baru (bukan hapus akun login)', badge: 'BANNED KATALOG', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                      { value: 'account_banned', label: 'Blokir Permanen Akun & Seluruh Katalog', description: 'Blokir permanen akun pemilik beserta seluruh katalog yang terhubung', badge: 'BANNED AKUN', badgeColor: isDark ? '#fca5a5' : '#b91c1c' },
                      { value: 'catalog_reactivated', label: 'Pulihkan / Aktifkan Profil Katalog', description: 'Cabut status penangguhan dan buka kembali etalase profil katalog', badge: 'PULIHKAN', badgeColor: isDark ? '#34d399' : '#047857' },
                    ] : [])
                  ];

                  const allTargetOptions = isCatalog ? catalogOptions : itemOptions;
                  const decisionCtx = getModerationDecisionContextCopy(moderationStatus);
                  const filteredActionOptions = allTargetOptions.filter((opt) => {
                    if (moderationStatus === 'banned') {
                      return opt.value === 'item_banned' || opt.value === 'catalog_banned' || opt.value === 'account_banned';
                    }
                    if (moderationStatus === 'action_taken') {
                      return (
                        opt.value === 'warning_issued' ||
                        opt.value === 'item_needs_fix' ||
                        opt.value === 'item_locked' ||
                        opt.value === 'catalog_suspended' ||
                        opt.value === 'none'
                      );
                    }
                    if (moderationStatus === 'resolved') {
                      return opt.value === 'none' || opt.value === 'item_restored' || opt.value === 'catalog_reactivated';
                    }
                    return opt.value === 'none';
                  });
                  const officialReasonRequired = requiresMandatoryOfficialReason(moderationAction);

                  return (
                    <div style={{ flex: 1, minHeight: 0, padding: '1.25rem 1.25rem 3rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', boxSizing: 'border-box' }}>
                      {/* Section 1: Entity Profile & Evidence Card */}
                      <div style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        {/* Meta Row: Target pill + item type + ticket # + Public inspect button */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span style={{
                              fontSize: '0.66rem',
                              fontWeight: 800,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '0.45rem',
                              backgroundColor: isCatalog ? 'rgba(168, 85, 247, 0.15)' : 'rgba(14, 165, 233, 0.15)',
                              color: isCatalog ? (isDark ? '#d8b4fe' : '#7e22ce') : (isDark ? '#38bdf8' : '#0369a1'),
                              border: `1px solid ${isCatalog ? 'rgba(168, 85, 247, 0.3)' : 'rgba(14, 165, 233, 0.3)'}`
                            }}>
                              {isCatalog ? 'PROFIL KATALOG' : 'ITEM KATALOG'}
                            </span>
                            {!isCatalog && (
                              <span style={{
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                padding: '0.2rem 0.55rem',
                                borderRadius: '0.45rem',
                                backgroundColor: 'rgba(14, 165, 233, 0.12)',
                                color: isDark ? '#38bdf8' : '#0369a1',
                                border: '1px solid rgba(14, 165, 233, 0.25)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}>
                                <Tag size={11} />
                                {formatCatalogType(activeRep.item_type || activeRep.fauna?.product_type || activeRep.product_type)}
                              </span>
                            )}
                            <span style={{
                              fontFamily: 'monospace',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: 'var(--text-secondary)',
                              backgroundColor: 'var(--bg-deep)',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '0.45rem',
                              border: '1px solid var(--border-light)'
                            }}>
                              {activeRep.report_number || `#RPT-${activeRep.id}`}
                            </span>
                          </div>

                          {activeRep.store_slug && (
                            <a
                              href={`/${activeRep.store_slug}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                minHeight: '44px',
                                padding: '0.35rem 0.85rem',
                                borderRadius: '0.55rem',
                                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                color: 'var(--primary)',
                                border: '1px solid rgba(59, 130, 246, 0.25)',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                textDecoration: 'none'
                              }}
                            >
                              <ExternalLink size={13} />
                              <span>Inspeksi Publik</span>
                            </a>
                          )}
                        </div>

                        {/* Entity Title */}
                        <div>
                          <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>
                            Entitas Terlapor
                          </div>
                          <div style={{
                            fontSize: '1rem',
                            fontWeight: 800,
                            color: 'var(--text-primary)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.45rem',
                            lineHeight: 1.35
                          }}>
                            {isCatalog ? (
                              <>
                                <StoreIcon size={18} style={{ color: '#a855f7', flexShrink: 0, marginTop: '2px' }} />
                                <span>{activeRep.store_title || activeRep.target_store_name || `Katalog /${activeRep.store_slug || activeRep.target_store_id}`}</span>
                              </>
                            ) : (
                              <>
                                <Package size={18} style={{ color: '#0ea5e9', flexShrink: 0, marginTop: '2px' }} />
                                <span>{activeRep.item_name || activeRep.target_item_title || 'Item Tanpa Nama'}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Details Grid */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(2, 1fr)',
                          gap: '0.65rem 1rem',
                          padding: '0.85rem',
                          borderRadius: '0.75rem',
                          backgroundColor: 'var(--bg-deep)',
                          border: '1px solid var(--border-light)'
                        }}>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Profil Bisnis / Usaha</span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                              {activeRep.store_title || activeRep.target_store_name || activeRep.store_slug || 'Katalog'}
                            </span>
                          </div>
                          {!isCatalog ? (
                            <div>
                              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Jenis / Tipe Katalog</span>
                              <span style={{
                                fontSize: '0.74rem',
                                fontWeight: 800,
                                color: isDark ? '#38bdf8' : '#0369a1',
                                backgroundColor: 'rgba(14, 165, 233, 0.1)',
                                padding: '0.12rem 0.5rem',
                                borderRadius: '0.4rem',
                                border: '1px solid rgba(14, 165, 233, 0.25)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem'
                              }}>
                                <Tag size={11} />
                                {formatCatalogType(activeRep.item_type || activeRep.fauna?.product_type || activeRep.product_type)}
                              </span>
                            </div>
                          ) : (
                            <div>
                              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Jenis Entitas</span>
                              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                                Profil Katalog Lengkap
                              </span>
                            </div>
                          )}
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Kategori Pelanggaran</span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c', wordBreak: 'break-word', lineHeight: 1.3 }}>
                              {activeRep.reason_label || activeRep.reason_category || 'Lainnya'}
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Status Peninjauan</span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {formatReportStatusLabel(activeRep.status)}
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Email Pelapor</span>
                            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                              {activeRep.reporter_email || '-'}
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.15rem' }}>Alamat IP Pelapor</span>
                            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                              {activeRep.reporter_ip || '-'}
                            </span>
                          </div>
                        </div>

                        {/* Evidence Quote */}
                        {(activeRep.description || activeRep.details) && (
                          <div style={{
                            padding: '0.75rem 0.85rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(244, 63, 94, 0.06)',
                            border: '1px solid rgba(244, 63, 94, 0.2)'
                          }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <AlertCircle size={13} />
                              <span>Kutipan Barang Bukti & Keluhan Pelapor:</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.5, fontStyle: 'italic' }}>
                              "{activeRep.description || activeRep.details}"
                            </p>
                          </div>
                        )}

                        {/* Evidence Attachment Image Preview (only rendered when evidence exists) */}
                        {activeRep.evidence_image_url && (
                          <div style={{ marginTop: '0.25rem' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                              Lampiran Berkas / Foto Barang Bukti:
                            </div>
                            <div style={{ width: '120px', height: '120px', borderRadius: '0.65rem', overflow: 'hidden' }}>
                              <SafeImage
                                src={activeRep.evidence_image_url}
                                alt="Bukti Laporan"
                                emptyLabel="Tidak Ada Bukti"
                                emptySubLabel="Foto belum dilampirkan"
                                errorLabel="Foto Rusak"
                                errorSubLabel="Tidak terbaca"
                                showLabel={false}
                                compact={false}
                                objectFit="cover"
                                onPreview={() => {
                                  if (activeRep.evidence_image_url) {
                                    openDocumentPreview({
                                      file_url: activeRep.evidence_image_url,
                                      file_name: `Bukti_Laporan_${activeRep.report_number || `#RPT-${activeRep.id}`}.jpg`
                                    });
                                  }
                                }}
                                title="Klik untuk melihat pratinjau bukti"
                              />
                            </div>
                          </div>
                        )}

                        {/* Multi-Reporter Active Evidence Timeline */}
                        {reportActiveEvidence && reportActiveEvidence.length > 0 && (
                          <div style={{
                            padding: '0.85rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(239, 68, 68, 0.06)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: isDark ? '#fca5a5' : '#b91c1c', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <AlertTriangle size={14} />
                                <span>{reportActiveEvidence.length} Laporan Lain untuk Entitas Ini</span>
                              </div>
                              <span style={{ fontSize: '0.62rem', padding: '0.12rem 0.45rem', borderRadius: '0.35rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: isDark ? '#fca5a5' : '#b91c1c', fontWeight: 800 }}>
                                KASUS JAMAK
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                              Pengguna lain juga melaporkan entitas ini. Menindak kasus ini akan otomatis memperbarui seluruh laporan terkait.
                            </p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              {reportActiveEvidence.map((ae: any, idx: number) => (
                                <div key={ae.id || idx} style={{
                                  padding: '0.6rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.2rem'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.68rem' }}>
                                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {ae.report_number || `#RPT-${ae.id}`}
                                    </span>
                                    <span style={{ color: 'var(--text-muted)' }}>
                                      {ae.created_at ? new Date(ae.created_at).toLocaleString('id-ID') : '-'}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isDark ? '#fda4af' : '#be123c' }}>
                                    {ae.reason_label || ae.reason_category}
                                  </div>
                                  {ae.description && (
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontStyle: 'italic', lineHeight: 1.35 }}>
                                      "{ae.description}"
                                    </div>
                                  )}
                                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                                    Pelapor: {ae.reporter_email || ae.reporter_ip || 'Anonim'}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Prior Review History Ledger */}
                        {reportPriorHistory && reportPriorHistory.length > 0 && (
                          <div style={{
                            padding: '0.85rem',
                            borderRadius: '0.75rem',
                            backgroundColor: 'rgba(14, 165, 233, 0.06)',
                            border: '1px solid rgba(14, 165, 233, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.55rem'
                          }}>
                            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0284c7', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Clock size={14} />
                              <span>Rekam Jejak Peninjauan Terdahulu ({reportPriorHistory.length})</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                              Entitas ini pernah dilaporkan dan diselesaikan sebelumnya:
                            </p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                              {reportPriorHistory.map((ph: any, pidx: number) => (
                                <div key={ph.id || pidx} style={{
                                  padding: '0.55rem 0.65rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: 'var(--bg-deep)',
                                  border: '1px solid var(--border-light)',
                                  fontSize: '0.7rem',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.2rem'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {ph.report_number || `#RPT-${ph.id}`} • Status: <strong style={{ color: ph.status === 'dismissed' ? (isDark ? '#cbd5e1' : '#475569') : (ph.status === 'action_taken' ? (isDark ? '#fda4af' : '#be123c') : (isDark ? '#34d399' : '#047857')) }}>{formatReportStatusLabel(ph.status)}</strong>
                                    </span>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                                      {ph.reviewed_at ? new Date(ph.reviewed_at).toLocaleDateString('id-ID') : '-'}
                                    </span>
                                  </div>
                                  {ph.action_taken && ph.action_taken !== 'none' && (
                                    <div style={{ fontSize: '0.68rem', color: isDark ? '#fda4af' : '#be123c', fontWeight: 700 }}>
                                      Sanksi Diterapkan: {formatReportActionLabel(ph.action_taken)}
                                    </div>
                                  )}
                                  {ph.admin_notes && (
                                    <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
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
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <Clock size={16} style={{ color: '#f59e0b' }} />
                            <span>Status Peninjauan Laporan</span>
                          </h4>
                          <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Tentukan status progres investigasi laporan kepatuhan ini.
                          </p>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.55rem' }}>
                          {[
                            { value: 'investigating', label: 'Investigasi Aktif', color: isDark ? '#fbbf24' : '#92400e', desc: 'Audit berjalan & verifikasi' },
                            { value: 'action_taken', label: 'Sanksi Ditindak', color: isDark ? '#fda4af' : '#be123c', desc: 'Sanksi sementara/peringatan' },
                            { value: 'banned', label: 'Banned Permanen', color: isDark ? '#fca5a5' : '#b91c1c', desc: 'Blokir permanen katalog/item' },
                            { value: 'resolved', label: 'Selesai & Pulih', color: isDark ? '#34d399' : '#047857', desc: 'Kasus tuntas tanpa sanksi' },
                            { value: 'dismissed', label: 'Ditolak (Dismiss)', color: isDark ? '#cbd5e1' : '#475569', desc: 'Laporan tidak valid/palsu' }
                          ].map(opt => {
                            const isSelected = moderationStatus === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setModerationStatus(opt.value);
                                  const nextDefaultAction = getDefaultActionForDecision(
                                    opt.value,
                                    isCatalog ? 'catalog' : 'item'
                                  );
                                  setModerationAction(nextDefaultAction);
                                }}
                                style={{
                                  padding: '0.65rem 0.75rem',
                                  borderRadius: '0.65rem',
                                  border: isSelected ? `2px solid ${opt.color}` : '1px solid var(--border-light)',
                                  backgroundColor: isSelected ? 'var(--bg-deep)' : 'transparent',
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.2rem',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: isSelected ? opt.color : 'var(--text-primary)' }}>
                                    {opt.label}
                                  </span>
                                  {isSelected && <CheckCircle2 size={14} style={{ color: opt.color }} />}
                                </div>
                                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                                  {opt.desc}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Section 3: Tindakan Penegakan Sistem (Kontekstual) */}
                      <div style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem'
                      }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <ShieldAlert size={16} style={{ color: '#f43f5e' }} />
                            <span>{decisionCtx.sectionTitle}</span>
                          </h4>
                          <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {decisionCtx.needsActionPicker
                              ? 'Pilih tindakan sanksi atau pemulihan yang sesuai dengan hasil investigasi.'
                              : 'Status ini tidak menerapkan sanksi langsung pada katalog maupun item.'}
                          </p>
                        </div>

                        {decisionCtx.needsActionPicker && (
                          <TabletCustomSelect
                            value={moderationAction}
                            onChange={(val) => {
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
                            }}
                            options={filteredActionOptions.length > 0 ? filteredActionOptions : allTargetOptions}
                            ariaLabel="Pilih Tindakan Penegakan Sistem"
                            triggerStyle={{
                              minHeight: '44px',
                              backgroundColor: 'var(--bg-deep)'
                            }}
                          />
                        )}

                        {decisionCtx.needsActionPicker && moderationAction === 'catalog_suspended' && (
                          <div style={{
                            padding: '0.8rem 0.9rem',
                            borderRadius: '0.7rem',
                            backgroundColor: 'var(--bg-deep)',
                            border: '1px solid rgba(245, 158, 11, 0.35)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.5rem'
                          }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: isDark ? '#fbbf24' : '#92400e' }}>
                              Durasi Penangguhan Sementara (Suspend):
                            </span>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                              {[7, 14, 30].map((days) => {
                                const activeDur = Number(suspendDurationDays) === days;
                                return (
                                  <button
                                    key={days}
                                    type="button"
                                    onClick={() => setSuspendDurationDays(days)}
                                    style={{
                                      minHeight: '44px',
                                      flex: '1 1 90px',
                                      padding: '0 0.9rem',
                                      borderRadius: '0.6rem',
                                      border: activeDur ? '2px solid #d97706' : '1px solid var(--border-light)',
                                      backgroundColor: activeDur ? 'rgba(245, 158, 11, 0.16)' : 'var(--bg-card)',
                                      color: activeDur ? (isDark ? '#fde68a' : '#92400e') : 'var(--text-secondary)',
                                      fontSize: '0.8rem',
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

                        <div style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: 'rgba(59, 130, 246, 0.06)',
                          border: '1px solid rgba(59, 130, 246, 0.2)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem'
                        }}>
                          <Info size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                            {decisionCtx.infoText}
                          </span>
                        </div>
                      </div>

                      {/* Section 4: Alasan Resmi ke Merchant & Catatan Internal Audit Admin (Dipisah #14) */}
                      <div style={{
                        padding: '1.25rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '1rem'
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <AlertTriangle size={15} style={{ color: '#f59e0b' }} />
                              <span>
                                Alasan Resmi ke Merchant {officialReasonRequired ? <span style={{ color: '#ef4444' }}>*</span> : '(Opsional)'}
                              </span>
                            </h4>
                            <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              Dikirim langsung kepada pemilik katalog melalui email resmi, notifikasi kepatuhan, dan panel status sanksi.
                            </p>
                          </div>

                          <textarea
                            rows={3}
                            value={officialReason}
                            onChange={e => setOfficialReason(e.target.value)}
                            placeholder="Tuliskan penjelasan resmi pelanggaran dan langkah perbaikan yang jelas untuk merchant..."
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              borderRadius: '0.65rem',
                              border: `1px solid ${officialReasonRequired && !String(officialReason || '').trim() ? 'rgba(239, 68, 68, 0.6)' : 'var(--border-light)'}`,
                              backgroundColor: 'var(--bg-deep)',
                              color: 'var(--text-primary)',
                              fontSize: '0.82rem',
                              boxSizing: 'border-box',
                              outline: 'none',
                              fontFamily: 'inherit',
                              lineHeight: 1.5,
                              resize: 'vertical'
                            }}
                          />
                          {officialReasonRequired && !String(officialReason || '').trim() && (
                            <span style={{ fontSize: '0.7rem', color: '#ef4444', fontWeight: 600 }}>
                              Alasan resmi ke merchant wajib diisi untuk sanksi {getModerationActionLabel(moderationAction)}.
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', paddingTop: '0.65rem', borderTop: '1px dashed var(--border-light)' }}>
                          <div>
                            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <FileText size={15} style={{ color: '#0ea5e9' }} />
                              <span>Catatan Internal Audit Admin</span>
                            </h4>
                            <p style={{ margin: '0.2rem 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              Hanya untuk dokumentasi internal staf dan audit trail. Tidak pernah dikirim atau ditampilkan ke merchant.
                            </p>
                          </div>

                          <textarea
                            rows={2}
                            value={actionReason}
                            onChange={e => setActionReason(e.target.value)}
                            placeholder="Catatan investigasi internal, referensi tiket, bukti tambahan staf (tidak terlihat merchant)..."
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              borderRadius: '0.65rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-deep)',
                              color: 'var(--text-primary)',
                              fontSize: '0.82rem',
                              boxSizing: 'border-box',
                              outline: 'none',
                              fontFamily: 'inherit',
                              lineHeight: 1.5,
                              resize: 'vertical'
                            }}
                          />
                        </div>

                        {activeRep.reviewed_by && (
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <User size={12} />
                            <span>Terakhir ditinjau oleh Admin ID: <strong>{activeRep.reviewed_by}</strong></span>
                            {activeRep.reviewed_at && (
                              <span>pada {new Date(activeRep.reviewed_at).toLocaleDateString('id-ID')}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Section 5: Action Execution Buttons */}
                      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center', paddingBottom: '0.5rem' }}>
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
                              if (requiresMandatoryOfficialReason(moderationAction) && !String(officialReason || '').trim()) {
                                showToast('Isi Alasan Resmi ke Merchant terlebih dahulu sebelum konfirmasi pemblokiran permanen.', 'error');
                                return;
                              }
                              setBannedConfirmModalReport(activeRep);
                              setBannedConfirmAcknowledged(false);
                              setShowModerationConfirmModal(true);
                            } else if (isHighImpactModerationAction(moderationAction)) {
                              setImpactConfirmTarget(activeRep);
                            } else {
                              handleUpdateReportStatus(
                                activeRep.id,
                                moderationStatus,
                                moderationAction,
                                {
                                  officialReason,
                                  internalNotes: actionReason,
                                  suspendDurationDays,
                                  applyEnforcement: true,
                                }
                              );
                            }
                          }}
                          style={{
                            minHeight: '44px',
                            padding: '0 1.35rem',
                            borderRadius: '0.65rem',
                            border: 'none',
                            backgroundColor: !canManageReports ? (isDark ? '#334155' : '#475569') : '#be123c',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                            cursor: (isSubmittingModeration || !canManageReports) ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            boxShadow: !canManageReports ? 'none' : '0 3px 12px rgba(244, 63, 94, 0.3)',
                            opacity: (isSubmittingModeration || !canManageReports) ? 0.7 : 1
                          }}
                        >
                          {isSubmittingModeration ? (
                            <RefreshCw size={15} className="animate-spin" />
                          ) : (
                            <ShieldCheck size={16} />
                          )}
                          <span>{!canManageReports ? 'Mode Hanya Baca' : 'Terapkan Tindakan Moderasi'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyReportWarning(activeRep)}
                          style={{
                            minHeight: '44px',
                            padding: '0 1rem',
                            borderRadius: '0.65rem',
                            border: '1px solid var(--border-light)',
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--text-secondary)',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <Copy size={14} />
                          <span>Salin Format Peringatan</span>
                        </button>

                        {activeRep.store_slug && (
                          <a
                            href={`/${activeRep.store_slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              minHeight: '44px',
                              padding: '0 1rem',
                              borderRadius: '0.65rem',
                              border: '1px solid var(--border-light)',
                              backgroundColor: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <ExternalLink size={14} />
                            <span>Buka Halaman Publik</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()
              }
            />
        </div>
      )}

      {/* High-Impact Confirmation Dialog for Suspend, Item Lock, Item Needs Fix (#11) */}
      <ImpactConfirmDialog
        open={Boolean(impactConfirmTarget)}
        device="tablet"
        isDark={isDark}
        tone={moderationAction === 'item_needs_fix' ? 'warning' : 'danger'}
        title={
          moderationAction === 'catalog_suspended'
            ? 'Konfirmasi Penangguhan Katalog (Suspend)?'
            : moderationAction === 'item_locked' || moderationAction === 'item_hidden'
              ? 'Konfirmasi Sembunyikan & Kunci Item?'
              : 'Konfirmasi Minta Perbaikan Item?'
        }
        subtitle={
          impactConfirmTarget
            ? `${impactConfirmTarget.store_title || impactConfirmTarget.target_store_name || 'Katalog'} • ${impactConfirmTarget.report_number || `#RPT-${impactConfirmTarget.id}`}`
            : ''
        }
        details={
          impactConfirmTarget
            ? [
                {
                  label: 'Target',
                  value:
                    impactConfirmTarget.target_type === 'item'
                      ? (impactConfirmTarget.item_name || impactConfirmTarget.target_item_title || 'Item Katalog')
                      : (impactConfirmTarget.store_title || impactConfirmTarget.target_store_name || 'Profil Katalog'),
                },
                {
                  label: 'Tindakan',
                  value: getModerationActionLabel(moderationAction),
                  tone: moderationAction === 'item_needs_fix' ? 'warning' : 'danger',
                },
                ...(moderationAction === 'catalog_suspended'
                  ? [{ label: 'Durasi Suspend', value: `${suspendDurationDays || 7} Hari`, tone: 'warning' as const }]
                  : []),
              ]
            : []
        }
        impactList={
          moderationAction === 'catalog_suspended'
            ? [
                `Etalase publik katalog segera dinonaktifkan sementara selama ${suspendDurationDays || 7} hari.`,
                'Dashboard merchant terkunci ke mode Penangguhan dengan opsi pengajuan banding.',
                'Email resmi, notifikasi in-app kepatuhan, dan audit trail akan langsung dikirim.',
              ]
            : moderationAction === 'item_locked' || moderationAction === 'item_hidden'
              ? [
                  'Item segera disembunyikan dari etalase publik dan dikunci (read-only) di dashboard merchant.',
                  'Merchant tidak dapat mengedit item sampai tim kepatuhan memulihkannya.',
                  'Alasan resmi akan dikirim kepada pemilik katalog.',
                ]
              : [
                  'Item sementara disembunyikan dari etalase publik hingga merchant melakukan perbaikan.',
                  'Merchant tetap dapat mengedit data item dan mengajukan peninjauan ulang (re-review).',
                  'Notifikasi kepatuhan dan alasan resmi dikirim otomatis kepada pemilik katalog.',
                ]
        }
        requireReason={requiresMandatoryOfficialReason(moderationAction)}
        reasonLabel="Alasan Resmi ke Merchant"
        reasonPlaceholder="Tuliskan alasan resmi yang jelas untuk dikirimkan kepada merchant..."
        reasonValue={officialReason}
        onReasonChange={setOfficialReason}
        confirmLabel={`Ya, Terapkan ${getModerationActionLabel(moderationAction)}`}
        busy={isSubmittingModeration}
        onConfirm={async () => {
          if (!impactConfirmTarget) return;
          const targetId = impactConfirmTarget.id;
          await handleUpdateReportStatus(
            targetId,
            moderationStatus,
            moderationAction,
            {
              officialReason,
              internalNotes: actionReason,
              suspendDurationDays,
              applyEnforcement: true,
            }
          );
          setImpactConfirmTarget(null);
        }}
        onCancel={() => setImpactConfirmTarget(null)}
      />
    </div>
  );
};

export default TabletPlatformReportsView;
