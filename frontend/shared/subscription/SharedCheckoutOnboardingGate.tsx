import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, LogIn, UserPlus } from 'lucide-react';

export interface SharedCheckoutOnboardingGateProps {
  formFactor: 'desktop' | 'tablet' | 'mobile';
  selectedPlan?: string;
  onStartRegister: () => void;
  onGoToLogin: () => void;
  onBackHome: () => void;
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Gratis',
  pro_starter: 'Pro Starter',
  pro_business: 'Pro Bisnis',
};

/**
 * Informative onboarding gate displayed at /checkout when a visitor accesses checkout
 * directly without an active session or completed Step 1 & Step 2 registration draft.
 */
export const SharedCheckoutOnboardingGate: React.FC<SharedCheckoutOnboardingGateProps> = ({
  formFactor,
  selectedPlan = 'free',
  onStartRegister,
  onGoToLogin,
  onBackHome,
}) => {
  const isCompact = formFactor === 'mobile';
  const planLabel = PLAN_LABELS[selectedPlan] || '';

  return (
    <div
      style={{
        minHeight: isCompact ? '68vh' : '72vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isCompact ? '1.25rem 0.9rem 2.5rem' : '2rem 1.5rem 3rem',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: isCompact ? '440px' : '560px',
          backgroundColor: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-light, #e2e8f0)',
          borderRadius: '1.25rem',
          padding: isCompact ? '1.35rem 1.15rem' : '2rem 2rem',
          boxShadow: '0 12px 32px rgba(15, 23, 42, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.32rem 0.85rem',
              borderRadius: '9999px',
              backgroundColor: 'rgba(30, 58, 138, 0.07)',
              border: '1px solid rgba(30, 58, 138, 0.14)',
              color: 'var(--primary, #1e3a8a)',
              fontSize: '0.75rem',
              fontWeight: 700,
              letterSpacing: '0.03em',
              textTransform: 'uppercase',
            }}
          >
            <CreditCard size={14} />
            Checkout Langganan Catavor
          </span>

          {planLabel && selectedPlan !== 'free' && (
            <span
              style={{
                padding: '0.28rem 0.75rem',
                borderRadius: '9999px',
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#1d4ed8',
                fontSize: '0.76rem',
                fontWeight: 700,
              }}
            >
              Paket Dipilih: {planLabel}
            </span>
          )}
        </div>

        <div>
          <h1
            style={{
              margin: '0 0 0.45rem 0',
              fontSize: isCompact ? '1.28rem' : '1.5rem',
              fontWeight: 800,
              color: 'var(--text-primary, #0f172a)',
              letterSpacing: '-0.02em',
              lineHeight: 1.25,
            }}
          >
            Lengkapi Data Akun & Katalog Sebelum Checkout
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: isCompact ? '0.86rem' : '0.92rem',
              color: 'var(--text-muted, #475569)',
              lineHeight: 1.6,
            }}
          >
            Langganan Catavor terikat langsung dengan akun pengelola dan URL katalog Anda. Lengkapi pendaftaran singkat terlebih dahulu atau masuk jika katalog sudah terdaftar.
          </p>
        </div>

        <div
          style={{
            backgroundColor: 'var(--bg-inset, #f8fafc)',
            border: '1px solid var(--border-light, #e2e8f0)',
            borderRadius: '0.9rem',
            padding: '0.9rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          {[
            'Isi data akun pemilik katalog dan nama tautan toko (~60 detik).',
            'Pilih paket gratis atau berbayar, lalu lanjut otomatis ke pembayaran.',
            'Sudah punya katalog? Masuk ke dashboard untuk mengaktifkan atau upgrade paket.',
          ].map((stepText, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
              <CheckCircle2 size={16} style={{ color: '#2563eb', flexShrink: 0, marginTop: '0.15rem' }} />
              <span style={{ fontSize: '0.83rem', color: 'var(--text-secondary, #334155)', lineHeight: 1.45 }}>
                {stepText}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: isCompact ? 'column' : 'row',
            gap: '0.7rem',
            marginTop: '0.25rem',
          }}
        >
          <button
            type="button"
            onClick={onStartRegister}
            style={{
              flex: isCompact ? undefined : 1,
              minHeight: '46px',
              padding: '0.7rem 1.2rem',
              borderRadius: '0.75rem',
              border: 'none',
              backgroundColor: 'var(--primary, #1e3a8a)',
              color: '#ffffff',
              fontSize: '0.88rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              boxShadow: '0 4px 12px rgba(30, 58, 138, 0.2)',
            }}
          >
            <UserPlus size={17} />
            <span>Daftar & Buat Katalog</span>
            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={onGoToLogin}
            style={{
              minHeight: '46px',
              padding: '0.7rem 1.15rem',
              borderRadius: '0.75rem',
              border: '1px solid var(--border-light, #cbd5e1)',
              backgroundColor: 'var(--bg-card, #ffffff)',
              color: 'var(--text-primary, #0f172a)',
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
            }}
          >
            <LogIn size={16} />
            <span>Masuk ke Akun</span>
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: isCompact ? 'center' : 'flex-start' }}>
          <button
            type="button"
            onClick={onBackHome}
            style={{
              minHeight: '44px',
              padding: '0.4rem 0.25rem',
              border: 'none',
              background: 'none',
              color: 'var(--text-muted, #64748b)',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <ArrowLeft size={15} />
            <span>Kembali ke Halaman Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
};
