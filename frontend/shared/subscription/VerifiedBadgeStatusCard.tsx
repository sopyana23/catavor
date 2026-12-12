import React from 'react';
import { BadgeCheck, Crown, ShieldCheck } from 'lucide-react';

export interface VerifiedBadgeStatusCardProps {
  planCode?: string | null;
  planName?: string | null;
  hasVerifiedBadge?: boolean | null;
  onOpenPlans?: () => void;
  compact?: boolean;
}

/**
 * Displays transparent store verification badge entitlement status inside merchant settings.
 * Verified badges are granted automatically on paid Pro plans (Pro Starter & Pro Bisnis)
 * without manual KYC submission.
 */
export const VerifiedBadgeStatusCard: React.FC<VerifiedBadgeStatusCardProps> = ({
  planCode,
  planName,
  hasVerifiedBadge,
  onOpenPlans,
  compact = false,
}) => {
  const cleanPlan = String(planCode || '').trim().toLowerCase();
  const isProByCode = ['pro_starter', 'pro_business', 'pro', 'enterprise'].includes(cleanPlan);
  const isActive = typeof hasVerifiedBadge === 'boolean' ? hasVerifiedBadge : isProByCode;

  const displayPlanName =
    String(planName || '').trim() ||
    (cleanPlan === 'pro_business'
      ? 'Pro Bisnis'
      : cleanPlan === 'pro_starter' || cleanPlan === 'pro'
        ? 'Pro Starter'
        : 'Gratis Terbatas');

  return (
    <section
      aria-label="Status Lencana Toko Terverifikasi"
      style={{
        padding: compact ? '0.9rem 1rem' : '1rem 1.15rem',
        borderRadius: '0.8rem',
        backgroundColor: isActive ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-deep)',
        border: isActive ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-light)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.65rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '0.55rem',
              backgroundColor: isActive ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
              color: isActive ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {isActive ? <BadgeCheck size={17} /> : <ShieldCheck size={17} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Lencana Toko Terverifikasi
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              Paket saat ini: <strong style={{ color: 'var(--text-secondary)' }}>{displayPlanName}</strong>
            </div>
          </div>
        </div>

        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            padding: '0.2rem 0.6rem',
            borderRadius: '999px',
            backgroundColor: isActive ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
            color: isActive ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
            border: isActive ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid var(--border-light)',
            whiteSpace: 'nowrap',
          }}
        >
          {isActive ? 'Aktif Otomatis' : 'Belum Aktif'}
        </span>
      </div>

      <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        {isActive
          ? 'Profil katalog Anda otomatis menampilkan lencana terverifikasi resmi melalui paket Pro aktif. Tidak diperlukan pengajuan dokumen manual.'
          : 'Lencana Toko Terverifikasi aktif otomatis (tanpa pengajuan manual) untuk pengelola dengan paket Pro Starter atau Pro Bisnis.'}
      </p>

      {onOpenPlans && !isActive && (
        <div>
          <button
            type="button"
            onClick={onOpenPlans}
            className="btn-secondary"
            style={{
              minHeight: '44px',
              padding: '0.45rem 0.9rem',
              borderRadius: '0.55rem',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              cursor: 'pointer',
            }}
          >
            <Crown size={14} color="#f59e0b" />
            <span>Lihat Paket Pro</span>
          </button>
        </div>
      )}
    </section>
  );
};
