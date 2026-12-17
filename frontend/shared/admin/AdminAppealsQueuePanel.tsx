import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  Scale,
  Search,
  XCircle,
} from 'lucide-react';
import { ImpactConfirmDialog } from './ImpactConfirmDialog';

export interface AdminAppealItem {
  id: number;
  ticket_number: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  appeal_decision?: 'approved' | 'rejected' | '';
  decision_official_reason?: string;
  decided_at?: string | null;
  decided_by?: string;
  store_id?: number;
  store_slug: string;
  store_title: string;
  store_status: string;
  store_is_suspended: boolean;
  store_is_banned: boolean;
  suspended_until?: string | null;
  strike_count: number;
  merchant_name: string;
  merchant_email: string;
  merchant_statement: string;
  case_number: string;
  case_reason_category: string;
  case_reason_label: string;
  case_action_taken: string;
  case_official_reason: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string | null;
}

export interface AdminAppealsQueuePanelProps {
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onDecisionApplied?: () => void;
}

/**
 * Dedicated Appeals Queue panel for Platform Admin Console across Desktop, Tablet, and Mobile (QA #12).
 */
export const AdminAppealsQueuePanel: React.FC<AdminAppealsQueuePanelProps> = ({
  device,
  isDark = true,
  onToast,
  onDecisionApplied,
}) => {
  const [items, setItems] = useState<AdminAppealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'pending' | 'resolved' | 'all'>('pending');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [metrics, setMetrics] = useState({ pending: 0, resolved: 0, total: 0 });
  const [decisionModal, setDecisionModal] = useState<{
    item: AdminAppealItem;
    decision: 'approve' | 'reject';
    officialReason: string;
    internalNotes: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setSearchQuery(searchInput.trim()), 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const fetchAppeals = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: statusFilter, page: '1', limit: '30' });
      if (searchQuery) params.set('q', searchQuery);
      const res = await fetch(`/api/admin/appeals?${params.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setItems(Array.isArray(json.data) ? json.data : []);
        if (json.metrics) setMetrics(json.metrics);
      }
    } catch {
      onToast?.('Gagal memuat antrean banding kepatuhan.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery, onToast]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void fetchAppeals();
    });
    return () => { cancelled = true; };
  }, [fetchAppeals]);

  const handleConfirmDecision = async () => {
    if (!decisionModal || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/appeals/${decisionModal.item.id}/decide`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: decisionModal.decision,
          official_reason: decisionModal.officialReason.trim(),
          internal_notes: decisionModal.internalNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Gagal memproses keputusan banding.');
      }
      onToast?.(json.message || 'Keputusan banding berhasil diterapkan.', 'success');
      setDecisionModal(null);
      await fetchAppeals();
      onDecisionApplied?.();
    } catch (err: any) {
      onToast?.(err?.message || 'Gagal memproses keputusan banding.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = isDark ? 'rgba(15, 23, 42, 0.72)' : '#ffffff';
  const subBg = isDark ? 'rgba(30, 41, 59, 0.65)' : '#f8fafc';
  const border = isDark ? 'rgba(148, 163, 184, 0.2)' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {/* Header & Filter Bar */}
      <div
        style={{
          padding: device === 'mobile' ? '0.9rem' : '1rem 1.15rem',
          borderRadius: '0.85rem',
          backgroundColor: cardBg,
          border: `1px solid ${border}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '0.65rem', backgroundColor: 'rgba(37, 99, 235, 0.14)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Scale size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: textPrimary }}>
                Antrean Banding Kepatuhan
              </h3>
              <p style={{ margin: '0.12rem 0 0', fontSize: '0.75rem', color: textSecondary }}>
                Terima banding otomatis memulihkan katalog &amp; menutup tiket; Tolak banding menutup tiket &amp; mengirim alasan resmi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchAppeals()}
            style={{
              minHeight: '44px',
              padding: '0 0.85rem',
              borderRadius: '0.6rem',
              border: `1px solid ${border}`,
              backgroundColor: subBg,
              color: textPrimary,
              fontSize: '0.77rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Muat Ulang</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'pending', label: `Menunggu (${metrics.pending})` },
                { id: 'resolved', label: `Diputuskan (${metrics.resolved})` },
                { id: 'all', label: `Semua (${metrics.total})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  style={{
                    minHeight: '40px',
                    padding: '0 0.8rem',
                    borderRadius: '0.6rem',
                    border: `1px solid ${active ? '#2563eb' : border}`,
                    backgroundColor: active ? 'rgba(37, 99, 235, 0.16)' : subBg,
                    color: active ? (isDark ? '#93c5fd' : '#1d4ed8') : textSecondary,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative', flex: device === 'mobile' ? '1 1 100%' : '0 1 280px' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: textSecondary }} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari tiket, slug, atau merchant..."
              style={{
                width: '100%',
                minHeight: '40px',
                padding: '0.45rem 0.75rem 0.45rem 2.1rem',
                borderRadius: '0.6rem',
                border: `1px solid ${border}`,
                backgroundColor: subBg,
                color: textPrimary,
                fontSize: '0.8rem',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>
      </div>

      {/* Queue List */}
      {loading && items.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: textSecondary, fontSize: '0.84rem' }}>
          Memuat antrean banding kepatuhan...
        </div>
      ) : items.length === 0 ? (
        <div
          style={{
            padding: '2.2rem 1.2rem',
            textAlign: 'center',
            borderRadius: '0.85rem',
            backgroundColor: cardBg,
            border: `1px solid ${border}`,
            color: textSecondary,
          }}
        >
          <Scale size={28} style={{ opacity: 0.45, marginBottom: '0.5rem' }} />
          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: textPrimary }}>
            Tidak ada pengajuan banding pada filter ini
          </div>
          <div style={{ fontSize: '0.77rem', marginTop: '0.2rem' }}>
            Banding baru dari merchant yang ditangguhkan akan muncul otomatis di antrean ini.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {items.map((item) => {
            const isFinal = item.status === 'resolved' || item.status === 'closed';
            return (
              <div
                key={item.id}
                style={{
                  padding: device === 'mobile' ? '0.9rem' : '1.05rem 1.2rem',
                  borderRadius: '0.85rem',
                  backgroundColor: cardBg,
                  border: `1px solid ${border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.7rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 800, fontFamily: 'monospace', color: '#3b82f6' }}>
                        #{item.ticket_number}
                      </span>
                      {item.case_number && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.14rem 0.5rem', borderRadius: '999px', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#d97706' }}>
                          Kasus #{item.case_number}
                        </span>
                      )}
                      {(() => {
                        const isRejected = isFinal && item.appeal_decision === 'rejected';
                        const isApproved = isFinal && item.appeal_decision === 'approved';
                        const badgeBg = isRejected
                          ? 'rgba(225, 29, 72, 0.14)'
                          : isApproved
                            ? 'rgba(16, 185, 129, 0.14)'
                            : isFinal
                              ? 'rgba(100, 116, 139, 0.14)'
                              : 'rgba(59, 130, 246, 0.14)';
                        const badgeColor = isRejected
                          ? '#fb7185'
                          : isApproved
                            ? '#10b981'
                            : isFinal
                              ? textSecondary
                              : '#3b82f6';
                        const badgeLabel = isRejected
                          ? 'Banding Ditolak'
                          : isApproved
                            ? 'Banding Diterima'
                            : isFinal
                              ? 'Selesai Diputuskan'
                              : 'Menunggu Keputusan';
                        return (
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '0.14rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: badgeBg,
                              color: badgeColor,
                            }}
                          >
                            {badgeLabel}
                          </span>
                        );
                      })()}
                      {item.strike_count > 0 && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.14rem 0.5rem', borderRadius: '999px', backgroundColor: 'rgba(225, 29, 72, 0.14)', color: '#fb7185' }}>
                          Strike {item.strike_count}
                        </span>
                      )}
                    </div>
                    <h4 style={{ margin: '0.3rem 0 0', fontSize: '0.92rem', fontWeight: 800, color: textPrimary }}>
                      {item.store_title || item.subject} {item.store_slug ? `(@${item.store_slug})` : ''}
                    </h4>
                    <div style={{ fontSize: '0.75rem', color: textSecondary, marginTop: '0.15rem' }}>
                      Pemilik: {item.merchant_name || '-'} ({item.merchant_email || '-'})
                    </div>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={13} />
                    <span>
                      {new Date(item.created_at).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Jakarta',
                      })}{' '}
                      WIB
                    </span>
                  </div>
                </div>

                {item.case_reason_label && (
                  <div style={{ padding: '0.6rem 0.8rem', borderRadius: '0.6rem', backgroundColor: subBg, border: `1px solid ${border}`, fontSize: '0.77rem', color: textSecondary }}>
                    <strong style={{ color: textPrimary }}>Dasar Sanksi Awal:</strong> {item.case_reason_label}
                    {item.case_official_reason ? ` — "${item.case_official_reason}"` : ''}
                  </div>
                )}

                <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.65rem', backgroundColor: subBg, border: `1px solid ${border}` }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: textSecondary, marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <FileText size={13} />
                    <span>Pernyataan Banding Merchant</span>
                  </div>
                  <div style={{ fontSize: '0.81rem', color: textPrimary, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                    {item.merchant_statement || item.subject}
                  </div>
                </div>

                {isFinal && (item.appeal_decision === 'rejected' || item.appeal_decision === 'approved') && (
                  <div
                    style={{
                      padding: '0.68rem 0.85rem',
                      borderRadius: '0.65rem',
                      backgroundColor:
                        item.appeal_decision === 'rejected'
                          ? isDark
                            ? 'rgba(225, 29, 72, 0.12)'
                            : '#fff1f2'
                          : isDark
                            ? 'rgba(16, 185, 129, 0.12)'
                            : '#ecfdf5',
                      border: `1px solid ${
                        item.appeal_decision === 'rejected'
                          ? 'rgba(225, 29, 72, 0.35)'
                          : 'rgba(16, 185, 129, 0.35)'
                      }`,
                      fontSize: '0.77rem',
                      lineHeight: 1.55,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 800,
                        color: item.appeal_decision === 'rejected' ? (isDark ? '#fda4af' : '#be123c') : isDark ? '#6ee7b7' : '#047857',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                        marginBottom: item.decision_official_reason ? '0.25rem' : 0,
                      }}
                    >
                      <span>
                        {item.appeal_decision === 'rejected'
                          ? 'Keputusan: Permohonan Banding Ditolak'
                          : 'Keputusan: Permohonan Banding Disetujui'}
                      </span>
                      {(item.decided_by || item.decided_at) && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 600, color: textSecondary }}>
                          {item.decided_by ? `Oleh ${item.decided_by}` : ''}
                          {item.decided_at
                            ? `${item.decided_by ? ' • ' : ''}${new Date(item.decided_at).toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                                timeZone: 'Asia/Jakarta',
                              })} WIB`
                            : ''}
                        </span>
                      )}
                    </div>
                    {item.decision_official_reason && (
                      <div style={{ color: textPrimary }}>
                        <strong>Alasan Resmi:</strong> {item.decision_official_reason}
                      </div>
                    )}
                  </div>
                )}

                {!isFinal && (
                  <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', justifyContent: device === 'mobile' ? 'stretch' : 'flex-end' }}>
                    <button
                      type="button"
                      disabled={item.store_is_banned}
                      onClick={() =>
                        setDecisionModal({
                          item,
                          decision: 'approve',
                          officialReason: '',
                          internalNotes: '',
                        })
                      }
                      style={{
                        flex: device === 'mobile' ? 1 : undefined,
                        minHeight: '44px',
                        padding: '0 1rem',
                        borderRadius: '0.65rem',
                        border: 'none',
                        backgroundColor: item.store_is_banned ? '#64748b' : '#059669',
                        color: '#ffffff',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        cursor: item.store_is_banned ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <CheckCircle2 size={15} />
                      <span>{item.store_is_banned ? 'Banned Permanen' : 'Terima Banding & Pulihkan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDecisionModal({
                          item,
                          decision: 'reject',
                          officialReason: '',
                          internalNotes: '',
                        })
                      }
                      style={{
                        flex: device === 'mobile' ? 1 : undefined,
                        minHeight: '44px',
                        padding: '0 1rem',
                        borderRadius: '0.65rem',
                        border: '1px solid rgba(225, 29, 72, 0.4)',
                        backgroundColor: 'rgba(225, 29, 72, 0.12)',
                        color: isDark ? '#fda4af' : '#be123c',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <XCircle size={15} />
                      <span>Tolak Banding</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ImpactConfirmDialog
        open={Boolean(decisionModal)}
        device={device}
        isDark={isDark}
        tone={decisionModal?.decision === 'approve' ? 'success' : 'danger'}
        title={
          decisionModal?.decision === 'approve'
            ? 'Terima Banding & Pulihkan Katalog?'
            : 'Tolak Permohonan Banding?'
        }
        subtitle={
          decisionModal
            ? `${decisionModal.item.store_title} (@${decisionModal.item.store_slug}) • Tiket #${decisionModal.item.ticket_number}`
            : ''
        }
        details={
          decisionModal
            ? [
                { label: 'Katalog', value: `${decisionModal.item.store_title} (@${decisionModal.item.store_slug})` },
                { label: 'Nomor Kasus', value: decisionModal.item.case_number ? `#${decisionModal.item.case_number}` : '-' },
                {
                  label: 'Keputusan',
                  value: decisionModal.decision === 'approve' ? 'Terima & Pulihkan Katalog' : 'Tolak Banding',
                  tone: decisionModal.decision === 'approve' ? 'success' : 'danger',
                },
              ]
            : []
        }
        impactList={
          decisionModal?.decision === 'approve'
            ? [
                'Status penangguhan katalog langsung dicabut dan etalase publik tayang kembali.',
                'Laporan pelanggaran terkait diselesaikan dan tiket banding ditutup otomatis.',
                'Email pemulihan + notifikasi in-app (KEAMANAN) dan log Telegram dikirim otomatis.',
              ]
            : [
                'Status penangguhan katalog tetap berlaku sesuai keputusan awal.',
                'Tiket banding ditutup otomatis dengan pesan keputusan resmi.',
                'Email penolakan banding + notifikasi in-app dan log Telegram dikirim otomatis.',
              ]
        }
        requireReason={decisionModal?.decision === 'reject'}
        reasonLabel={
          decisionModal?.decision === 'approve'
            ? 'Catatan Resmi Pemulihan ke Merchant'
            : 'Alasan Resmi Penolakan Banding ke Merchant'
        }
        reasonPlaceholder={
          decisionModal?.decision === 'approve'
            ? 'Opsional: pesan resmi yang disampaikan kepada merchant...'
            : 'Wajib diisi: jelaskan alasan resmi mengapa banding ditolak...'
        }
        reasonValue={decisionModal?.officialReason || ''}
        onReasonChange={(val) =>
          setDecisionModal((prev) => (prev ? { ...prev, officialReason: val } : prev))
        }
        confirmLabel={
          decisionModal?.decision === 'approve' ? 'Ya, Pulihkan Katalog' : 'Ya, Tolak Banding'
        }
        busy={submitting}
        onConfirm={() => void handleConfirmDecision()}
        onCancel={() => setDecisionModal(null)}
      />
    </div>
  );
};
