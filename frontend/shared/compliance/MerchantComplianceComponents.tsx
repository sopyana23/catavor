import React, { useEffect, useState, useCallback } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileWarning,
  Mail,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useMobileBottomSheetPhysics } from '../admin/useMobileBottomSheetPhysics';

export interface BannedStoreSummary {
  id: number;
  slug: string;
  store_title: string;
  store_logo_url?: string;
  plan?: string;
  plan_status?: string;
  plan_expires_at?: string | null;
  dormancy_status?: string;
  banned_at?: string | null;
  case_number?: string;
  reason_category?: string;
  reason_label?: string;
  official_reason?: string;
  data_impact?: string;
  appeal_email?: string;
  appeal_guidance?: string;
}

export interface MerchantComplianceData {
  store_id: number;
  slug: string;
  store_title: string;
  dormancy_status: string;
  is_suspended: boolean;
  suspension_reason: string;
  dormancy_suspended_at?: string | null;
  suspended_until?: string | null;
  suspend_days_remaining: number;
  strike_count: number;
  strike_max: number;
  strike_acknowledged_count: number;
  has_unacknowledged_strike: boolean;
  last_strike_at?: string | null;
  sla_estimate: string;
  active_appeal?: {
    id: number;
    ticket_number: string;
    subject: string;
    status: string;
    stage: 'submitted' | 'reviewing' | 'decided';
    decision?: 'approved' | 'rejected' | '';
    official_reason?: string;
    decided_at?: string | null;
    decided_by?: string;
    sla_estimate: string;
    created_at: string;
    updated_at: string;
    resolved_at?: string | null;
  } | null;
  appeal_policy?: {
    can_reappeal: boolean;
    blocked_code?: string;
    reappeal_blocked_reason?: string;
    reappeal_available_at?: string | null;
    attempt_count: number;
    max_attempts: number;
    cooldown_hours: number;
  } | null;
  history: Array<{
    id: number;
    case_number: string;
    target_type: string;
    entity_name: string;
    reason_category: string;
    reason_label: string;
    official_reason: string;
    action_taken: string;
    action_label: string;
    status: string;
    suspend_duration_days?: number;
    issued_at: string;
  }>;
}

function formatWibDateShort(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

/**
 * Read-only explanation modal / bottom sheet for permanently banned catalogs (QA #3).
 * Follows mobile bottom-sheet standard (no X button in mobile header, safe-area footer).
 */
export const MerchantBannedExplanationModal: React.FC<{
  store: BannedStoreSummary | null;
  onClose: () => void;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
}> = ({ store, onClose, device, isDark = false }) => {
  const isMobile = device === 'mobile';
  const sheet = useMobileBottomSheetPhysics(isMobile, Boolean(store), onClose);
  const dismissStore = sheet.dismissSmoothly;

  useEffect(() => {
    if (!store) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissStore();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [store, dismissStore]);

  if (!store) return null;
  const appealEmail = store.appeal_email || 'hello@catavor.com';
  const mailtoHref = `mailto:${encodeURIComponent(appealEmail)}?subject=${encodeURIComponent(
    `Keberatan Resmi Katalog @${store.slug}${store.case_number ? ` (#${store.case_number})` : ''}`
  )}`;

  const bg = isDark ? '#0f172a' : '#ffffff';
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.7)' : '#f8fafc';
  const border = isDark ? 'rgba(148, 163, 184, 0.2)' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Penjelasan Penonaktifan Permanen Katalog"
      onClick={sheet.dismissSmoothly}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10020,
        backgroundColor: 'rgba(2, 6, 23, 0.74)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : '1rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '540px',
          maxHeight: '90dvh',
          backgroundColor: bg,
          border: `1px solid ${border}`,
          borderRadius: isMobile ? '1.5rem 1.5rem 0 0' : '1rem',
          display: 'flex',
          flexDirection: 'column',
          overflow: isMobile ? 'visible' : 'hidden',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.4)',
          ...sheet.surfaceStyle,
        }}
      >
        <div
          {...(isMobile ? sheet.dragHandlers : {})}
          style={isMobile ? { touchAction: 'none', cursor: 'grab' } : undefined}
        >
        {isMobile && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '0.65rem 0 0.25rem', touchAction: 'none' }}>
            <div style={{ width: '44px', height: '5px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.28)' }} />
          </div>
        )}

        <div
          style={{
            padding: isMobile ? '0.75rem 1.15rem 0.9rem' : '1.15rem 1.35rem',
            borderBottom: `1px solid ${border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '0.7rem',
                backgroundColor: 'rgba(225, 29, 72, 0.14)',
                color: '#e11d48',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Ban size={19} />
            </div>
            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: '#e11d48',
                  textTransform: 'uppercase',
                }}
              >
                DIBLOKIR PERMANEN
              </span>
              <h3 style={{ margin: '0.1rem 0 0', fontSize: '0.98rem', fontWeight: 800, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {store.store_title} (@{store.slug})
              </h3>
            </div>
          </div>

          {!isMobile && (
            <button
              type="button"
              onClick={sheet.dismissSmoothly}
              aria-label="Tutup"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '0.55rem',
                border: `1px solid ${border}`,
                backgroundColor: 'transparent',
                color: textSecondary,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        </div>

        <div
          style={{
            padding: isMobile ? '1rem 1.15rem' : '1.25rem 1.35rem',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            minHeight: 0,
            flex: 1,
          }}
        >
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.75rem',
              backgroundColor: cardBg,
              border: `1px solid ${border}`,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.65rem',
              fontSize: '0.8rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.7rem', color: textSecondary }}>Nomor Kasus</div>
              <div style={{ fontWeight: 700, color: textPrimary, fontFamily: 'monospace' }}>
                {store.case_number ? `#${store.case_number}` : 'Keputusan Sistem'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.7rem', color: textSecondary }}>Tanggal Penonaktifan</div>
              <div style={{ fontWeight: 700, color: textPrimary }}>{formatWibDateShort(store.banned_at)}</div>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <div style={{ fontSize: '0.7rem', color: textSecondary }}>Kategori Pelanggaran</div>
              <div style={{ fontWeight: 700, color: '#e11d48', marginTop: '2px' }}>
                {store.reason_label || 'Pelanggaran berat pedoman komunitas'}
              </div>
            </div>
            {store.official_reason && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '0.7rem', color: textSecondary }}>Alasan Resmi Tim Kepatuhan</div>
                <div style={{ color: textPrimary, marginTop: '3px', lineHeight: 1.5 }}>{store.official_reason}</div>
              </div>
            )}
          </div>

          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.75rem',
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.1)' : '#fffbeb',
              border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.25)' : '#fde68a'}`,
              fontSize: '0.79rem',
              lineHeight: 1.55,
              color: textPrimary,
            }}
          >
            <strong style={{ display: 'block', marginBottom: '0.3rem', color: isDark ? '#fbbf24' : '#92400e' }}>
              Dampak pada Data, Slug, Paket &amp; Pembuatan Katalog Baru
            </strong>
            <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', color: textSecondary }}>
              <li>Etalase publik dinonaktifkan permanen dan slug <strong>@{store.slug}</strong> dikunci permanen.</li>
              <li>Paket langganan ({store.plan || 'free'}) untuk katalog ini dihentikan otomatis.</li>
              <li>Pembuatan katalog baru pada akun ini diblokir selama tercatat memiliki pemblokiran permanen.</li>
              <li>Data bukti disimpan dalam retensi audit 90 hari sesuai ketentuan layanan.</li>
            </ul>
          </div>

          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '0.75rem',
              backgroundColor: isDark ? 'rgba(37, 99, 235, 0.1)' : '#eff6ff',
              border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.28)' : '#bfdbfe'}`,
              fontSize: '0.79rem',
              lineHeight: 1.55,
              color: textPrimary,
            }}
          >
            <strong style={{ display: 'block', marginBottom: '0.25rem', color: isDark ? '#60a5fa' : '#1d4ed8' }}>
              Jalur Keberatan Resmi
            </strong>
            <p style={{ margin: 0, color: textSecondary }}>
              {store.appeal_guidance ||
                `Apabila Anda meyakini keputusan ini keliru, kirimkan surat keberatan resmi beserta nomor kasus dan bukti pendukung ke ${appealEmail}.`}
            </p>
          </div>
        </div>

        <div
          style={{
            padding: isMobile ? '0.85rem 1.15rem calc(20px + env(safe-area-inset-bottom, 0px))' : '0.9rem 1.35rem',
            borderTop: `1px solid ${border}`,
            display: 'flex',
            gap: '0.6rem',
            justifyContent: isMobile ? 'stretch' : 'flex-end',
          }}
        >
          <a
            href={mailtoHref}
            style={{
              flex: isMobile ? 1.2 : undefined,
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '0.65rem',
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              textDecoration: 'none',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
            }}
          >
            <Mail size={15} />
            <span>Ajukan Keberatan ({appealEmail})</span>
          </a>
          <button
            type="button"
            onClick={sheet.dismissSmoothly}
            style={{
              flex: isMobile ? 0.8 : undefined,
              minHeight: '44px',
              padding: '0 1rem',
              borderRadius: '0.65rem',
              border: `1px solid ${border}`,
              backgroundColor: 'transparent',
              color: textPrimary,
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Tutup
          </button>
        </div>
        {isMobile && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '100%',
              height: '64px',
              backgroundColor: bg,
            }}
          />
        )}
      </div>
    </div>
  );
};

/**
 * Persistent yellow Strike banner + Compliance History modal + Desktop header compliance pill (QA #8).
 */
interface MerchantComplianceWidgetProps {
  storeSlug?: string | null;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
  mode?: 'banner' | 'header_pill';
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function MerchantComplianceWidget(props: MerchantComplianceWidgetProps) {
  return <StoreComplianceWidget key={props.storeSlug} {...props} />;
}

const StoreComplianceWidget: React.FC<MerchantComplianceWidgetProps> = ({ storeSlug, device, isDark = false, mode = 'banner', onToast }) => {
  const [data, setData] = useState<MerchantComplianceData | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [acking, setAcking] = useState(false);
  const isMobile = device === 'mobile';
  const closeHistory = useCallback(() => setShowHistory(false), []);
  const historySheet = useMobileBottomSheetPhysics(isMobile, showHistory, closeHistory);
  const dismissHistory = historySheet.dismissSmoothly;

  useEffect(() => {
    const cleanSlug = (storeSlug || '').trim();
    if (!cleanSlug) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetch('/api/stores/compliance', {
      credentials: 'include',
      signal,
      headers: {
        Accept: 'application/json',
        'X-Store-Slug': cleanSlug,
      },
    })
      .then((res) => res.ok ? res.json() : null)
      .then((json) => {
        if (!signal.aborted && json?.success && json?.data) setData(json.data);
      })
      .catch(() => {}); // Optional banner must not block the workspace.
    return () => controller.abort();
  }, [storeSlug]);

  useEffect(() => {
    if (!showHistory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissHistory();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showHistory, dismissHistory]);

  const handleAcknowledge = async () => {
    if (acking || !storeSlug) return;
    setAcking(true);
    try {
      const res = await fetch('/api/stores/compliance/acknowledge-strike', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Store-Slug': storeSlug,
        },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                strike_acknowledged_count: prev.strike_count,
                has_unacknowledged_strike: false,
              }
            : prev
        );
        onToast?.('Peringatan kepatuhan telah dikonfirmasi.', 'success');
      }
    } catch {
      onToast?.('Gagal menyimpan konfirmasi peringatan.', 'error');
    } finally {
      setAcking(false);
    }
  };

  if (!data) return null;

  const modalBg = isDark ? '#0f172a' : '#ffffff';
  const modalBorder = isDark ? 'rgba(148, 163, 184, 0.22)' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';

  const historyModal = showHistory ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Riwayat Kepatuhan Katalog"
      onClick={historySheet.dismissSmoothly}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10020,
        backgroundColor: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: isMobile ? 'flex-end' : 'center',
        justifyContent: 'center',
        padding: isMobile ? 0 : '1rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '560px',
          maxHeight: '88dvh',
          backgroundColor: modalBg,
          border: `1px solid ${modalBorder}`,
          borderRadius: isMobile ? '1.5rem 1.5rem 0 0' : '1rem',
          display: 'flex',
          flexDirection: 'column',
          overflow: isMobile ? 'visible' : 'hidden',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.38)',
          ...historySheet.surfaceStyle,
        }}
      >
        <div
          {...(isMobile ? historySheet.dragHandlers : {})}
          style={isMobile ? { touchAction: 'none', cursor: 'grab' } : undefined}
        >
        {isMobile && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '0.65rem 0 0.2rem', touchAction: 'none' }}>
            <div style={{ width: '44px', height: '5px', borderRadius: '999px', backgroundColor: isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.28)' }} />
          </div>
        )}
        <div
          style={{
            padding: isMobile ? '0.7rem 1.15rem 0.85rem' : '1.1rem 1.3rem',
            borderBottom: `1px solid ${modalBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <ShieldAlert size={19} style={{ color: data.strike_count > 0 ? '#d97706' : '#059669' }} />
            <div>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: textPrimary }}>
                Riwayat Kepatuhan &amp; Strike
              </h3>
              <p style={{ margin: '0.12rem 0 0', fontSize: '0.75rem', color: textSecondary }}>
                Status: {data.is_suspended ? 'Ditangguhkan Sementara' : 'Aktif'} • Strike Aktif: {data.strike_count}/{data.strike_max || 3}
              </p>
            </div>
          </div>
          {!isMobile && (
            <button
              type="button"
              onClick={historySheet.dismissSmoothly}
              aria-label="Tutup"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '0.55rem',
                border: `1px solid ${modalBorder}`,
                backgroundColor: 'transparent',
                color: textSecondary,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        </div>

        <div
          style={{
            padding: isMobile ? '0.95rem 1.15rem' : '1.15rem 1.3rem',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            minHeight: 0,
            flex: 1,
          }}
        >
          {data.history.length === 0 ? (
            <div
              style={{
                padding: '1.5rem 1rem',
                textAlign: 'center',
                borderRadius: '0.75rem',
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.08)' : '#f0fdf4',
                border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.2)' : '#bbf7d0'}`,
                color: textPrimary,
              }}
            >
              <ShieldCheck size={24} style={{ color: '#059669', marginBottom: '0.4rem' }} />
              <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Katalog Anda dalam Status Bersih</div>
              <div style={{ fontSize: '0.76rem', color: textSecondary, marginTop: '0.2rem' }}>
                Belum ada peringatan resmi, penangguhan, atau catatan pelanggaran kepatuhan.
              </div>
            </div>
          ) : (
            data.history.map((h) => (
              <div
                key={h.id}
                style={{
                  padding: '0.8rem 0.95rem',
                  borderRadius: '0.75rem',
                  border: `1px solid ${modalBorder}`,
                  backgroundColor: isDark ? 'rgba(30, 41, 59, 0.55)' : '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: h.action_taken === 'warning_issued' ? '#d97706' : h.action_taken === 'catalog_reactivated' || h.action_taken === 'item_restored' ? '#059669' : '#e11d48' }}>
                    {h.action_label || h.action_taken}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: textSecondary, fontFamily: 'monospace' }}>
                    #{h.case_number} • {formatWibDateShort(h.issued_at)}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: textPrimary }}>{h.reason_label}</div>
                {h.official_reason && (
                  <div style={{ fontSize: '0.76rem', color: textSecondary, lineHeight: 1.5 }}>{h.official_reason}</div>
                )}
              </div>
            ))
          )}
        </div>

        <div
          style={{
            padding: isMobile ? '0.8rem 1.15rem calc(20px + env(safe-area-inset-bottom, 0px))' : '0.85rem 1.3rem',
            borderTop: `1px solid ${modalBorder}`,
            display: 'flex',
            justifyContent: isMobile ? 'stretch' : 'flex-end',
          }}
        >
          <button
            type="button"
            onClick={historySheet.dismissSmoothly}
            style={{
              width: isMobile ? '100%' : 'auto',
              minHeight: '44px',
              padding: '0 1.2rem',
              borderRadius: '0.65rem',
              border: `1px solid ${modalBorder}`,
              backgroundColor: 'transparent',
              color: textPrimary,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Tutup
          </button>
        </div>
        {isMobile && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '100%',
              height: '64px',
              backgroundColor: modalBg,
            }}
          />
        )}
      </div>
    </div>
  ) : null;

  if (mode === 'header_pill') {
    const isWarn = data.strike_count > 0 || data.is_suspended;
    return (
      <>
        <button
          type="button"
          onClick={() => setShowHistory(true)}
          title="Lihat status dan riwayat kepatuhan katalog"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.3rem 0.65rem',
            borderRadius: '999px',
            border: `1px solid ${
              data.is_suspended
                ? 'rgba(225, 29, 72, 0.35)'
                : isWarn
                  ? 'rgba(217, 119, 6, 0.35)'
                  : 'rgba(16, 185, 129, 0.3)'
            }`,
            backgroundColor: data.is_suspended
              ? 'rgba(225, 29, 72, 0.12)'
              : isWarn
                ? 'rgba(245, 158, 11, 0.12)'
                : 'rgba(16, 185, 129, 0.1)',
            color: data.is_suspended ? '#e11d48' : isWarn ? '#d97706' : '#059669',
            fontSize: '0.73rem',
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {isWarn ? <AlertTriangle size={13} /> : <ShieldCheck size={13} />}
          <span>
            {data.is_suspended
              ? 'Ditangguhkan'
              : data.strike_count > 0
                ? `Strike ${data.strike_count}/${data.strike_max || 3}`
                : 'Kepatuhan Baik'}
          </span>
        </button>
        {historyModal}
      </>
    );
  }

  // Banner mode: show persistent yellow banner when strike > 0 and unacknowledged (or compact history link if acknowledged)
  if (data.strike_count <= 0) return null;
  if (!data.has_unacknowledged_strike) return historyModal;

  return (
    <>
      <div
        role="alert"
        data-testid="merchant-strike-banner"
        style={{
          margin: device === 'mobile' ? '0.6rem 0.75rem' : '0 0 1rem 0',
          padding: device === 'mobile' ? '0.85rem 0.95rem' : '0.95rem 1.15rem',
          borderRadius: '0.85rem',
          backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
          border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.4)' : '#fcd34d'}`,
          display: 'flex',
          flexDirection: device === 'mobile' ? 'column' : 'row',
          alignItems: device === 'mobile' ? 'stretch' : 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
          <FileWarning size={20} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: isDark ? '#fde68a' : '#92400e' }}>
              Peringatan Resmi Kepatuhan (Strike {data.strike_count} dari {data.strike_max || 3})
            </div>
            <div style={{ fontSize: '0.77rem', color: isDark ? '#fef3c7' : '#78350f', marginTop: '0.18rem', lineHeight: 1.48 }}>
              Katalog Anda menerima peringatan resmi dari Tim Kepatuhan. Mohon pastikan seluruh konten memenuhi Pedoman Komunitas untuk mencegah penangguhan otomatis.
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            style={{
              minHeight: '44px',
              padding: '0 0.85rem',
              borderRadius: '0.6rem',
              border: `1px solid ${isDark ? 'rgba(251, 191, 36, 0.4)' : '#f59e0b'}`,
              backgroundColor: 'transparent',
              color: isDark ? '#fde68a' : '#92400e',
              fontSize: '0.77rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Riwayat Kepatuhan
          </button>
          <button
            type="button"
            disabled={acking}
            onClick={() => void handleAcknowledge()}
            style={{
              minHeight: '44px',
              padding: '0 0.95rem',
              borderRadius: '0.6rem',
              border: 'none',
              backgroundColor: '#d97706',
              color: '#ffffff',
              fontSize: '0.77rem',
              fontWeight: 800,
              cursor: acking ? 'wait' : 'pointer',
            }}
          >
            {acking ? 'Menyimpan...' : 'Saya Mengerti'}
          </button>
        </div>
      </div>
      {historyModal}
    </>
  );
};

/**
 * Suspend countdown + 3-stage Appeal Timeline + SLA Estimate card (QA Saran Merchant Suspend).
 */
export const MerchantSuspendTimelineCard: React.FC<{
  storeSlug?: string | null;
  isDark?: boolean;
  onComplianceLoaded?: (data: MerchantComplianceData) => void;
  onOpenAppealChat?: (ticketNumber: string) => void;
}> = (props) => {
  return <MerchantSuspendTimelineCardInner key={props.storeSlug || 'none'} {...props} />;
};

const MerchantSuspendTimelineCardInner: React.FC<{
  storeSlug?: string | null;
  isDark?: boolean;
  onComplianceLoaded?: (data: MerchantComplianceData) => void;
  onOpenAppealChat?: (ticketNumber: string) => void;
}> = ({ storeSlug, isDark = false, onComplianceLoaded, onOpenAppealChat }) => {
  const [comp, setComp] = useState<MerchantComplianceData | null>(null);

  useEffect(() => {
    const cleanSlug = (storeSlug || '').trim();
    if (!cleanSlug) return;
    let active = true;
    fetch('/api/stores/compliance', {
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-Store-Slug': cleanSlug },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.success && json?.data) {
          setComp(json.data);
          onComplianceLoaded?.(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storeSlug, onComplianceLoaded]);

  if (!comp) return null;

  const border = isDark ? 'rgba(148, 163, 184, 0.2)' : '#e2e8f0';
  const bg = isDark ? 'rgba(15, 23, 42, 0.7)' : '#f8fafc';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';
  const stage = comp.active_appeal?.stage;
  const appealDecision = comp.active_appeal?.decision;
  const isAppealRejected = stage === 'decided' && appealDecision === 'rejected';
  const isAppealApproved = stage === 'decided' && appealDecision === 'approved';

  const steps: Array<{ key: 'submitted' | 'reviewing' | 'decided'; label: string }> = [
    { key: 'submitted', label: 'Diajukan' },
    { key: 'reviewing', label: 'Ditinjau' },
    {
      key: 'decided',
      label: isAppealRejected ? 'Ditolak' : isAppealApproved ? 'Diterima' : 'Keputusan',
    },
  ];
  const activeIdx = stage === 'decided' ? 2 : stage === 'reviewing' ? 1 : stage === 'submitted' ? 0 : -1;

  return (
    <div
      style={{
        padding: '0.95rem 1.05rem',
        borderRadius: '0.85rem',
        backgroundColor: bg,
        border: `1px solid ${border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        textAlign: 'left',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 800, color: textPrimary }}>
          <Clock size={16} style={{ color: '#d97706' }} />
          <span>
            {comp.suspend_days_remaining > 0
              ? `Sisa Waktu Penangguhan / Masa Banding: ${comp.suspend_days_remaining} hari`
              : 'Status Penangguhan Sedang Aktif'}
          </span>
        </div>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2563eb' }}>
          Estimasi SLA Banding: {comp.sla_estimate || 'Maksimal 2x24 jam kerja'}
        </span>
      </div>

      {/* 3-Step Appeal Timeline */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
        {steps.map((st, idx) => {
          const reached = activeIdx >= idx;
          const stepRejected = st.key === 'decided' && isAppealRejected;
          const stepApproved = st.key === 'decided' && isAppealApproved;
          const stepBorder = stepRejected
            ? 'rgba(225, 29, 72, 0.45)'
            : stepApproved
              ? 'rgba(16, 185, 129, 0.45)'
              : reached
                ? 'rgba(37, 99, 235, 0.35)'
                : border;
          const stepBg = stepRejected
            ? isDark
              ? 'rgba(225, 29, 72, 0.16)'
              : '#fff1f2'
            : stepApproved
              ? isDark
                ? 'rgba(16, 185, 129, 0.16)'
                : '#ecfdf5'
              : reached
                ? isDark
                  ? 'rgba(37, 99, 235, 0.16)'
                  : '#eff6ff'
                : 'transparent';
          const stepColor = stepRejected
            ? isDark
              ? '#fda4af'
              : '#be123c'
            : stepApproved
              ? isDark
                ? '#6ee7b7'
                : '#047857'
              : reached
                ? isDark
                  ? '#93c5fd'
                  : '#1d4ed8'
                : textSecondary;
          return (
            <div
              key={st.key}
              style={{
                padding: '0.5rem 0.6rem',
                borderRadius: '0.6rem',
                border: `1px solid ${stepBorder}`,
                backgroundColor: stepBg,
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.73rem',
                fontWeight: reached ? 700 : 500,
                color: stepColor,
              }}
            >
              {stepRejected ? (
                <XCircle size={14} style={{ flexShrink: 0 }} />
              ) : (
                <CheckCircle2 size={14} style={{ opacity: reached ? 1 : 0.35, flexShrink: 0 }} />
              )}
              <span>{st.label}</span>
            </div>
          );
        })}
      </div>

      {isAppealRejected && comp.active_appeal && (
        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '0.7rem',
            backgroundColor: isDark ? 'rgba(225, 29, 72, 0.12)' : '#fff1f2',
            border: '1px solid rgba(225, 29, 72, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.77rem', fontWeight: 800, color: isDark ? '#fda4af' : '#be123c', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <XCircle size={15} />
              <span>Keputusan Resmi: Banding #{comp.active_appeal.ticket_number} Ditolak</span>
            </span>
            {comp.active_appeal.decided_at && (
              <span style={{ fontSize: '0.71rem', color: textSecondary }}>
                {formatWibDateShort(comp.active_appeal.decided_at)}
              </span>
            )}
          </div>
          {comp.active_appeal.official_reason && (
            <div style={{ fontSize: '0.76rem', color: textPrimary, lineHeight: 1.55 }}>
              <strong>Alasan Tim Kepatuhan:</strong> {comp.active_appeal.official_reason}
            </div>
          )}
          {comp.appeal_policy && !comp.appeal_policy.can_reappeal && comp.appeal_policy.reappeal_blocked_reason && (
            <div style={{ fontSize: '0.73rem', fontWeight: 600, color: isDark ? '#fcd34d' : '#92400e' }}>
              {comp.appeal_policy.reappeal_blocked_reason}
            </div>
          )}
          {onOpenAppealChat && (
            <div style={{ marginTop: '0.2rem' }}>
              <button
                type="button"
                onClick={() => onOpenAppealChat(comp.active_appeal!.ticket_number)}
                style={{
                  minHeight: '36px',
                  padding: '0 0.75rem',
                  borderRadius: '0.55rem',
                  border: `1px solid ${isDark ? 'rgba(248, 113, 113, 0.35)' : 'rgba(190, 18, 60, 0.25)'}`,
                  backgroundColor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#ffffff',
                  color: isDark ? '#fda4af' : '#be123c',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Lihat Riwayat Obrolan Banding
              </button>
            </div>
          )}
        </div>
      )}

      {comp.active_appeal && !isAppealRejected && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.74rem', color: textSecondary }}>
          <span>
            Tiket banding {comp.active_appeal.stage === 'decided' ? 'terakhir' : 'aktif'}:{' '}
            <strong style={{ color: textPrimary }}>#{comp.active_appeal.ticket_number}</strong> • Diperbarui {formatWibDateShort(comp.active_appeal.updated_at)}
          </span>
          {onOpenAppealChat && (
            <button
              type="button"
              onClick={() => onOpenAppealChat(comp.active_appeal!.ticket_number)}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#2563eb',
                fontSize: '0.74rem',
                fontWeight: 700,
                padding: 0,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Buka Tiket
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Dedicated full-page read-only Banned Explanation & Objection Lock View rendered directly on /:bannedSlug/admin (QA #3/#4).
 * Prevents silent generic redirects when an owner visits their permanently banned catalog dashboard.
 */
export const MerchantBannedLockView: React.FC<{
  store: BannedStoreSummary;
  device: 'desktop' | 'tablet' | 'mobile';
  isDark?: boolean;
  hasOtherStores?: boolean;
  onBackToCatalogs: () => void;
}> = ({ store, device, isDark = false, hasOtherStores = false, onBackToCatalogs }) => {
  const isMobile = device === 'mobile';
  const appealEmail = store.appeal_email || 'hello@catavor.com';
  const mailtoHref = `mailto:${encodeURIComponent(appealEmail)}?subject=${encodeURIComponent(
    `Keberatan Resmi Katalog @${store.slug}${store.case_number ? ` (#${store.case_number})` : ''}`
  )}`;

  const surfaceBg = isDark ? '#0f172a' : '#ffffff';
  const pageBg = isDark ? '#020617' : '#f8fafc';
  const cardBg = isDark ? 'rgba(30, 41, 59, 0.72)' : '#f8fafc';
  const border = isDark ? 'rgba(148, 163, 184, 0.22)' : '#e2e8f0';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';

  return (
    <div
      data-testid="merchant-banned-lock-view"
      style={{
        minHeight: '100dvh',
        backgroundColor: pageBg,
        color: textPrimary,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isMobile ? '1rem 0.85rem calc(24px + env(safe-area-inset-bottom, 0px))' : '2rem 1.25rem',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          backgroundColor: surfaceBg,
          border: `1px solid ${border}`,
          borderRadius: isMobile ? '1.15rem' : '1.25rem',
          boxShadow: isDark ? '0 24px 60px rgba(0,0,0,0.45)' : '0 20px 50px rgba(15, 23, 42, 0.08)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            padding: isMobile ? '1.1rem 1rem' : '1.35rem 1.5rem',
            borderBottom: `1px solid ${border}`,
            backgroundColor: isDark ? 'rgba(225, 29, 72, 0.09)' : '#fff1f2',
            display: 'flex',
            alignItems: 'center',
            gap: '0.85rem',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '0.85rem',
              backgroundColor: 'rgba(225, 29, 72, 0.16)',
              color: '#e11d48',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Ban size={22} />
          </div>
          <div style={{ minWidth: 0 }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.68rem',
                fontWeight: 800,
                letterSpacing: '0.07em',
                color: '#e11d48',
                textTransform: 'uppercase',
              }}
            >
              DIBLOKIR PERMANEN
            </span>
            <h1 style={{ margin: '0.15rem 0 0', fontSize: isMobile ? '1.05rem' : '1.2rem', fontWeight: 800, color: textPrimary }}>
              {store.store_title || store.slug} (@{store.slug})
            </h1>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: textSecondary }}>
              Dashboard dan etalase publik katalog ini telah dinonaktifkan secara permanen oleh Tim Kepatuhan Catavor.
            </p>
          </div>
        </div>

        <div style={{ padding: isMobile ? '1rem' : '1.4rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div
            style={{
              padding: '0.95rem 1.05rem',
              borderRadius: '0.85rem',
              backgroundColor: cardBg,
              border: `1px solid ${border}`,
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
              gap: '0.75rem',
              fontSize: '0.82rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', color: textSecondary }}>Nomor Kasus</div>
              <div style={{ fontWeight: 800, color: textPrimary, fontFamily: 'monospace', marginTop: '2px' }}>
                {store.case_number ? `#${store.case_number}` : 'Keputusan Sistem'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: textSecondary }}>Tanggal Penonaktifan</div>
              <div style={{ fontWeight: 700, color: textPrimary, marginTop: '2px' }}>
                {formatWibDateShort(store.banned_at)}
              </div>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <div style={{ fontSize: '0.72rem', color: textSecondary }}>Kategori Pelanggaran</div>
              <div style={{ fontWeight: 800, color: '#e11d48', marginTop: '2px' }}>
                {store.reason_label || 'Pelanggaran berat pedoman komunitas'}
              </div>
            </div>
            {store.official_reason && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '0.72rem', color: textSecondary }}>Alasan Resmi Tim Kepatuhan</div>
                <div style={{ color: textPrimary, marginTop: '4px', lineHeight: 1.55 }}>{store.official_reason}</div>
              </div>
            )}
          </div>

          <div
            style={{
              padding: '0.95rem 1.05rem',
              borderRadius: '0.85rem',
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.1)' : '#fffbeb',
              border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.28)' : '#fde68a'}`,
              fontSize: '0.8rem',
              lineHeight: 1.55,
            }}
          >
            <strong style={{ display: 'block', marginBottom: '0.35rem', color: isDark ? '#fbbf24' : '#92400e' }}>
              Dampak pada Data, Slug, Paket &amp; Pembuatan Katalog Baru
            </strong>
            <ul style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.28rem', color: textSecondary }}>
              <li>Etalase publik dinonaktifkan permanen dan alamat slug <strong>@{store.slug}</strong> dikunci permanen.</li>
              <li>Paket langganan ({store.plan || 'free'}) untuk katalog ini dihentikan otomatis.</li>
              <li>Pembuatan katalog baru pada akun ini diblokir selama tercatat memiliki pemblokiran permanen.</li>
              <li>Salinan keputusan resmi telah dikirimkan ke email akun Anda dan data bukti disimpan dalam retensi audit 90 hari.</li>
            </ul>
          </div>

          <div
            style={{
              padding: '0.95rem 1.05rem',
              borderRadius: '0.85rem',
              backgroundColor: isDark ? 'rgba(37, 99, 235, 0.1)' : '#eff6ff',
              border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.28)' : '#bfdbfe'}`,
              fontSize: '0.8rem',
              lineHeight: 1.55,
            }}
          >
            <strong style={{ display: 'block', marginBottom: '0.3rem', color: isDark ? '#60a5fa' : '#1d4ed8' }}>
              Jalur Keberatan Resmi
            </strong>
            <p style={{ margin: 0, color: textSecondary }}>
              {store.appeal_guidance ||
                `Apabila Anda meyakini keputusan ini keliru, kirimkan surat keberatan resmi beserta nomor kasus dan bukti pendukung ke ${appealEmail}.`}
            </p>
          </div>
        </div>

        <div
          style={{
            padding: isMobile ? '0.95rem 1rem' : '1rem 1.5rem',
            borderTop: `1px solid ${border}`,
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            gap: '0.65rem',
            justifyContent: 'space-between',
            alignItems: isMobile ? 'stretch' : 'center',
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : '#f8fafc',
          }}
        >
          <button
            type="button"
            onClick={onBackToCatalogs}
            style={{
              minHeight: '44px',
              padding: '0 1.1rem',
              borderRadius: '0.7rem',
              border: `1px solid ${border}`,
              backgroundColor: surfaceBg,
              color: textPrimary,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {hasOtherStores ? 'Kelola Katalog Lain (/catalogs)' : 'Kembali ke Daftar Katalog'}
          </button>
          <a
            href={mailtoHref}
            style={{
              minHeight: '44px',
              padding: '0 1.2rem',
              borderRadius: '0.7rem',
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              textDecoration: 'none',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
            }}
          >
            <Mail size={15} />
            <span>Ajukan Keberatan ({appealEmail})</span>
          </a>
        </div>
      </div>
    </div>
  );
};
