import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { requestGoogleStepUpReauth } from './googleStepUpReauth';

export interface GoogleStepUpReauthCardProps {
  userEmail?: string | null;
  apiBase?: string;
  reauthToken: string;
  onTokenChange: (nextToken: string) => void;
  disabled?: boolean;
  compact?: boolean;
  actionLabel?: string;
}

export const GoogleStepUpReauthCard: React.FC<GoogleStepUpReauthCardProps> = ({
  userEmail,
  apiBase = '/api',
  reauthToken,
  onTokenChange,
  disabled = false,
  compact = false,
  actionLabel = 'melanjutkan tindakan keamanan ini',
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isVerified = Boolean(reauthToken.trim());

  const handleVerifyGoogle = async () => {
    if (loading || disabled) return;
    setLoading(true);
    setError(null);
    try {
      const result = await requestGoogleStepUpReauth({
        apiBase,
        expectedEmail: userEmail,
      });
      onTokenChange(result.googleReauthToken);
    } catch (err: any) {
      onTokenChange('');
      setError(err?.message || 'Verifikasi ulang akun Google gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="google-stepup-reauth-card"
      data-verified={isVerified ? 'true' : 'false'}
      style={{
        padding: compact ? '0.85rem' : '0.95rem 1rem',
        borderRadius: '0.75rem',
        border: isVerified
          ? '1.5px solid rgba(16, 185, 129, 0.45)'
          : '1px solid var(--border-light, rgba(148, 163, 184, 0.25))',
        backgroundColor: isVerified
          ? 'rgba(16, 185, 129, 0.08)'
          : 'var(--btn-secondary-bg, rgba(37, 99, 235, 0.06))',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
        marginBottom: compact ? '0.9rem' : '1.1rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            backgroundColor: isVerified ? 'rgba(16, 185, 129, 0.16)' : 'rgba(37, 99, 235, 0.12)',
            color: isVerified ? 'var(--status-success-text, #047857)' : 'var(--primary-strong, var(--primary))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {isVerified ? <CheckCircle2 size={16} /> : <ShieldCheck size={16} />}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: compact ? '0.78rem' : '0.82rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {isVerified ? 'Identitas Google Terverifikasi' : 'Verifikasi Ulang Akun Google Diperlukan'}
          </div>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: compact ? '0.72rem' : '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {isVerified
              ? `Kepemilikan akun Google (${userEmail || 'akun SSO'}) telah dikonfirmasi dan siap digunakan (berlaku 5 menit).`
              : `Akun SSO tanpa kata sandi wajib mengonfirmasi ulang kepemilikan akun Google (${userEmail || 'terdaftar'}) sebelum ${actionLabel}.`}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.45rem',
            padding: '0.55rem 0.7rem',
            borderRadius: '0.55rem',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: 'var(--status-danger-text, #b91c1c)',
            fontSize: '0.74rem',
            lineHeight: 1.4,
          }}
        >
          <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleVerifyGoogle}
          disabled={loading || disabled}
          style={{
            minHeight: '44px',
            padding: '0.55rem 1rem',
            borderRadius: '0.6rem',
            border: '1px solid var(--btn-secondary-border, var(--border-light))',
            backgroundColor: isVerified ? 'var(--bg-card)' : 'var(--bg-card)',
            color: 'var(--text-primary)',
            fontSize: compact ? '0.78rem' : '0.82rem',
            fontWeight: 700,
            cursor: loading || disabled ? 'not-allowed' : 'pointer',
            opacity: loading || disabled ? 0.6 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            width: compact ? '100%' : 'auto',
          }}
        >
          {loading ? (
            <>
              <RefreshCw size={15} className="animate-spin" />
              <span>Memverifikasi Google...</span>
            </>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>{isVerified ? 'Verifikasi Ulang Lagi' : 'Verifikasi Ulang dengan Google'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
