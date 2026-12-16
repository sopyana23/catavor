import { PasswordInput } from '../../../shared/auth/PasswordInput';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ShieldCheck, ShieldOff, ShieldAlert, Copy, Check, AlertCircle, Lock, ArrowRight } from 'lucide-react';
import { broadcastAuthEvent } from '../utils/authSync';
import {
  COOKIE_SESSION_MARKER,
  buildCookieSessionHeaders,
  clearClientSessionMarker,
  markClientSessionActive,
} from '../../../shared/auth/cookieSession';

type Props = {
  token: string;
  apiBase: string;
  showToast: (type: 'success' | 'error', message: string) => void;
  onTokenUpdate?: (newToken: string) => void;
};

type MFAStatus = {
  enabled: boolean;
  enforced: boolean;
  mandatory_for_role?: boolean;
  staff_policy_required?: boolean;
  can_manage_staff_policy?: boolean;
  backup_codes_left: number;
  enrolled_at?: string | null;
  needs_reauth?: boolean;
  has_password?: boolean;
};

type Enrollment = {
  secret: string;
  otpauth_url: string;
  qr_data_url?: string;
  setup_jti?: string;
  issuer?: string;
  account?: string;
};

class MFARequestError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

function ToggleSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.5rem',
        minWidth: '44px',
        minHeight: '44px',
        padding: '0.2rem',
        border: 0,
        background: 'transparent',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <span
        style={{
          width: '44px',
          height: '24px',
          borderRadius: '999px',
          backgroundColor: checked ? '#10b981' : 'rgba(148, 163, 184, 0.35)',
          border: checked ? '1px solid #059669' : '1px solid var(--border-light)',
          padding: '2px',
          display: 'inline-flex',
          alignItems: 'center',
          boxSizing: 'border-box',
          transition: 'background-color 0.18s ease, border-color 0.18s ease',
        }}
      >
        <span
          style={{
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.28)',
            transform: checked ? 'translateX(20px)' : 'translateX(0)',
            transition: 'transform 0.18s ease',
          }}
        />
      </span>
    </button>
  );
}

export function MFASettingsView({ token, apiBase, showToast, onTokenUpdate }: Props) {
  const [activeToken, setActiveToken] = useState(token);
  const [status, setStatus] = useState<MFAStatus | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [showEnrollReauthStep, setShowEnrollReauthStep] = useState(false);
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [code, setCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [needsReauth, setNeedsReauth] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [pendingStaffPolicy, setPendingStaffPolicy] = useState<boolean | null>(null);
  const [staffPolicyCode, setStaffPolicyCode] = useState('');
  const [staffPolicyPassword, setStaffPolicyPassword] = useState('');
  const [needsStaffPolicyReauth, setNeedsStaffPolicyReauth] = useState(false);
  const [staffPolicyBusy, setStaffPolicyBusy] = useState(false);
  const [staffPolicyError, setStaffPolicyError] = useState('');

  const activeTokenRef = useRef(activeToken);
  const onTokenUpdateRef = useRef(onTokenUpdate);
  useLayoutEffect(() => {
    activeTokenRef.current = activeToken;
    onTokenUpdateRef.current = onTokenUpdate;
  });

  const [prevToken, setPrevToken] = useState(token);
  if (prevToken !== token) {
    setPrevToken(token);
    if (token) {
      setActiveToken(token);
    }
  }

  const syncRotatedToken = useCallback(() => {
    activeTokenRef.current = COOKIE_SESSION_MARKER;
    setActiveToken(COOKIE_SESSION_MARKER);
    markClientSessionActive();
    broadcastAuthEvent({ type: 'LOGIN_SUCCESS', token: COOKIE_SESSION_MARKER });
    onTokenUpdateRef.current?.(COOKIE_SESSION_MARKER);
  }, []);

  const requestApi = useCallback(
    async (fullPath: string, method = 'GET', body?: object, overrideToken?: string, onReauthRequired?: () => void) => {
      const res = await fetch(`${apiBase}${fullPath}`, {
        method,
        credentials: 'include',
        headers: buildCookieSessionHeaders(
          {
            Accept: 'application/json',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          overrideToken || activeTokenRef.current
        ),
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const headerTok = res.headers.get('X-Refreshed-Token');
      const json = await res.json().catch(() => ({}));
      if (headerTok || (res.ok && json?.authenticated)) {
        syncRotatedToken();
      }
      if (!res.ok || !json.success) {
        if (json.code === 'REAUTH_REQUIRED') {
          onReauthRequired?.();
        }
        throw new MFARequestError(json.message || 'Permintaan keamanan gagal.', json.code);
      }
      return json;
    },
    [apiBase, syncRotatedToken]
  );

  const refresh = useCallback(
    async (overrideToken?: string) => {
      try {
        const json = await requestApi('/auth/mfa/status', 'GET', undefined, overrideToken);
        const nextStatus: MFAStatus | null = json.data || null;
        setStatus(nextStatus);
        if (nextStatus) {
          setNeedsReauth(Boolean(nextStatus.needs_reauth));
          setNeedsStaffPolicyReauth(Boolean(nextStatus.needs_reauth));
        }
        setError('');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Gagal memuat status MFA.');
      }
    },
    [requestApi]
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const start = async (overridePassword?: string) => {
    const pwdToUse = (overridePassword !== undefined ? overridePassword : currentPassword).trim();
    if (status?.needs_reauth && !pwdToUse) {
      setNeedsReauth(true);
      setShowEnrollReauthStep(true);
      setError('');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload = pwdToUse ? { current_password: pwdToUse } : {};
      const json = await requestApi('/auth/mfa/enroll', 'POST', payload, undefined, () => {
        setNeedsReauth(true);
        setShowEnrollReauthStep(true);
      });
      setEnrollment(json.data);
      setShowEnrollReauthStep(false);
      setShowDisableForm(false);
      setCode('');
      setBackupCodes([]);
    } catch (e) {
      if (e instanceof MFARequestError && e.code === 'REAUTH_REQUIRED') {
        setNeedsReauth(true);
        setShowEnrollReauthStep(true);
        setError('');
      } else {
        setError(e instanceof Error ? e.message : 'Gagal memulai pendaftaran MFA.');
      }
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload: Record<string, string> = {
        code: code.trim(),
        ...(enrollment?.setup_jti ? { setup_jti: enrollment.setup_jti } : {}),
        ...(currentPassword.trim() ? { current_password: currentPassword.trim() } : {}),
      };
      const json = await requestApi('/auth/mfa/confirm', 'POST', payload, undefined, () => setNeedsReauth(true));
      syncRotatedToken();
      setBackupCodes(json.data?.backup_codes || []);
      setEnrollment(null);
      setShowEnrollReauthStep(false);
      setShowDisableForm(false);
      setCode('');
      setCurrentPassword('');
      setNeedsReauth(false);
      await refresh();
      showToast('success', 'Verifikasi dua langkah berhasil diaktifkan. Simpan kode cadangan dengan aman.');
    } catch (err) {
      if (err instanceof MFARequestError && err.code === 'REAUTH_REQUIRED') {
        setNeedsReauth(true);
        setError('');
      } else {
        setError(err instanceof Error ? err.message : 'Kode verifikasi tidak valid.');
      }
    } finally {
      setBusy(false);
    }
  };

  const disable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload: Record<string, string> = {
        code: code.trim(),
        ...(currentPassword.trim() ? { current_password: currentPassword.trim() } : {}),
      };
      await requestApi('/auth/mfa/disable', 'POST', payload, undefined, () => setNeedsReauth(true));
      syncRotatedToken();
      setCode('');
      setCurrentPassword('');
      setNeedsReauth(false);
      setShowDisableForm(false);
      setBackupCodes([]);
      await refresh();
      showToast('success', 'Verifikasi dua langkah dinonaktifkan.');
    } catch (err) {
      if (err instanceof MFARequestError && err.code === 'REAUTH_REQUIRED') {
        setNeedsReauth(true);
        setError('');
      } else {
        setError(err instanceof Error ? err.message : 'Gagal menonaktifkan MFA.');
      }
    } finally {
      setBusy(false);
    }
  };

  const submitStaffPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingStaffPolicy === null) return;
    setStaffPolicyBusy(true);
    setStaffPolicyError('');
    try {
      const payload: Record<string, unknown> = {
        required: pendingStaffPolicy,
        ...(staffPolicyCode.trim() ? { code: staffPolicyCode.trim() } : {}),
        ...(staffPolicyPassword.trim() ? { current_password: staffPolicyPassword.trim() } : {}),
      };
      const json = await requestApi(
        '/admin/security/staff-mfa-policy',
        'POST',
        payload,
        undefined,
        () => setNeedsStaffPolicyReauth(true)
      );
      setPendingStaffPolicy(null);
      setStaffPolicyCode('');
      setStaffPolicyPassword('');
      setNeedsStaffPolicyReauth(false);
      showToast('success', json.message || 'Kebijakan MFA staf pengelola diperbarui.');
      if (json.reauth_setup_required) {
        clearClientSessionMarker();
        window.location.reload();
        return;
      }
      await refresh();
    } catch (err) {
      if (err instanceof MFARequestError && err.code === 'REAUTH_REQUIRED') {
        setNeedsStaffPolicyReauth(true);
        setStaffPolicyError('');
      } else {
        setStaffPolicyError(err instanceof Error ? err.message : 'Gagal memperbarui kebijakan MFA staf pengelola.');
      }
    } finally {
      setStaffPolicyBusy(false);
    }
  };

  const handlePersonalToggle = () => {
    if (busy || !status) return;
    if (status.enabled && status.enforced) return;
    setError('');
    if (status.enabled) {
      setShowDisableForm((prev) => {
        const next = !prev;
        if (next) {
          setNeedsReauth(Boolean(status.needs_reauth));
        }
        return next;
      });
      setCode('');
      return;
    }
    if (enrollment || showEnrollReauthStep) {
      setEnrollment(null);
      setShowEnrollReauthStep(false);
      setCode('');
      setCurrentPassword('');
      return;
    }
    void start();
  };

  const card: React.CSSProperties = {
    padding: '1.15rem 1.25rem',
    borderRadius: '0.8rem',
    border: '1px solid var(--border-light)',
    background: 'var(--surface, rgba(148,163,184,0.04))',
    marginBottom: '1rem',
  };
  const input: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '0.68rem 0.8rem',
    borderRadius: '0.55rem',
    border: '1px solid var(--border-light)',
    background: 'var(--background, transparent)',
    color: 'var(--text-primary)',
    fontSize: '0.95rem',
  };
  const button: React.CSSProperties = {
    width: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    border: 0,
    borderRadius: '0.55rem',
    padding: '0.62rem 1rem',
    fontWeight: 700,
    fontSize: '0.84rem',
    cursor: busy || staffPolicyBusy ? 'wait' : 'pointer',
    background: 'var(--primary, #2563eb)',
    color: 'var(--on-primary, #ffffff)',
  };
  const subPanel: React.CSSProperties = {
    marginTop: '0.75rem',
    padding: '0.95rem 1rem',
    borderRadius: '0.65rem',
    border: '1px solid var(--border-light)',
    background: 'var(--bg-card-hover, rgba(148, 163, 184, 0.05))',
    display: 'grid',
    gap: '0.8rem',
  };

  const personalSwitchOn = Boolean(status?.enabled || enrollment || showEnrollReauthStep);
  const staffPolicyRequired = Boolean(status?.staff_policy_required);
  const showPasswordRequirementForAccount = Boolean((needsReauth || status?.needs_reauth) && status?.has_password !== false);
  const oauthStaleSessionNotice = Boolean((needsReauth || status?.needs_reauth) && status?.has_password === false);

  return (
    <section aria-label="Verifikasi dua langkah" style={{ display: 'grid', gap: '0.6rem' }}>
      {status?.mandatory_for_role && (
        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <ShieldAlert size={19} strokeWidth={1.75} style={{ color: staffPolicyRequired ? '#10b981' : '#f59e0b' }} />
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Kebijakan Autentikasi Login Admin Pengelola</h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span
                style={{
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  background: staffPolicyRequired ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                  color: staffPolicyRequired ? 'var(--status-success-text, #047857)' : 'var(--status-warning-text, #92400e)',
                }}
              >
                {staffPolicyRequired ? 'Wajib (ON)' : 'Opsional (OFF)'}
              </span>
              {status.can_manage_staff_policy && (
                <ToggleSwitch
                  checked={staffPolicyRequired}
                  disabled={staffPolicyBusy}
                  label="Aktifkan atau nonaktifkan kewajiban MFA admin pengelola saat login"
                  onChange={() => {
                    setStaffPolicyError('');
                    setStaffPolicyCode('');
                    setStaffPolicyPassword('');
                    setNeedsStaffPolicyReauth(Boolean(status.needs_reauth));
                    setPendingStaffPolicy((prev) => (prev === null ? !staffPolicyRequired : null));
                  }}
                />
              )}
            </div>
          </div>

          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.84rem', lineHeight: 1.5 }}>
            {staffPolicyRequired
              ? 'Seluruh staf pengelola platform wajib melewati verifikasi dua langkah (Authenticator TOTP) saat login sebelum mengakses konsol pengelola.'
              : 'Kewajiban MFA global pengelola sedang nonaktif. Staf dapat login tanpa MFA atau mengaktifkan/menonaktifkan MFA akun secara mandiri di bawah.'}
          </p>

          {!status.can_manage_staff_policy && (
            <p style={{ margin: '0.55rem 0 0', color: 'var(--text-muted, var(--text-secondary))', fontSize: '0.78rem' }}>
              Pengaturan kewajiban global hanya dapat diubah oleh Superadmin.
            </p>
          )}

          {pendingStaffPolicy !== null && status.can_manage_staff_policy && (
            <form onSubmit={submitStaffPolicy} style={subPanel}>
              <div
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: '0.55rem',
                  background: pendingStaffPolicy ? 'rgba(37, 99, 235, 0.08)' : 'rgba(245, 158, 11, 0.1)',
                  border: pendingStaffPolicy ? '1px solid rgba(37, 99, 235, 0.25)' : '1px solid rgba(245, 158, 11, 0.35)',
                  fontSize: '0.82rem',
                  color: 'var(--text-primary)',
                  lineHeight: 1.45,
                }}
              >
                {pendingStaffPolicy
                  ? 'Mengaktifkan kembali kewajiban ini akan mencabut sesi aktif staf yang belum memasang Authenticator dan meminta pendaftaran saat login ulang.'
                  : 'Peringatan keamanan: menonaktifkan kewajiban MFA global menurunkan proteksi login akun pengelola dengan hak akses tinggi.'}
              </div>

              {(needsStaffPolicyReauth || status.needs_reauth) && (
                <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700 }}>
                  <label htmlFor="mfa-policy-password" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Lock size={14} strokeWidth={1.75} />
                    Konfirmasi Kata Sandi Superadmin (sesi &gt; 10 menit)
                  </label>
                  <PasswordInput
                    id="mfa-policy-password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi Superadmin"
                    required
                    value={staffPolicyPassword}
                    onChange={(e) => setStaffPolicyPassword(e.target.value)}
                    style={{ ...input, maxWidth: '340px' }}
                  />
                </div>
              )}

              {!pendingStaffPolicy && status.enabled && (
                <label style={{ display: 'grid', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700 }}>
                  Kode 6 Digit Authenticator atau Kode Cadangan Superadmin *
                  <input
                    autoComplete="one-time-code"
                    inputMode="text"
                    placeholder="6 digit TOTP atau kode cadangan"
                    required
                    value={staffPolicyCode}
                    onChange={(e) => setStaffPolicyCode(e.target.value)}
                    style={{ ...input, maxWidth: '320px', letterSpacing: '0.08em' }}
                  />
                </label>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  disabled={
                    staffPolicyBusy ||
                    (!pendingStaffPolicy && status.enabled && !staffPolicyCode.trim()) ||
                    (Boolean(needsStaffPolicyReauth || status.needs_reauth) && !staffPolicyPassword.trim())
                  }
                  style={{ ...button, background: pendingStaffPolicy ? 'var(--primary, #2563eb)' : '#b45309', color: pendingStaffPolicy ? 'var(--on-primary, #ffffff)' : '#ffffff' }}
                >
                  {staffPolicyBusy
                    ? 'Menyimpan...'
                    : pendingStaffPolicy
                      ? 'Konfirmasi Aktifkan Wajib MFA'
                      : 'Konfirmasi Nonaktifkan Wajib MFA'}
                </button>
                <button
                  type="button"
                  disabled={staffPolicyBusy}
                  onClick={() => {
                    setPendingStaffPolicy(null);
                    setStaffPolicyError('');
                    setStaffPolicyCode('');
                    setStaffPolicyPassword('');
                    setNeedsStaffPolicyReauth(Boolean(status.needs_reauth));
                  }}
                  style={{ ...button, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-light)' }}
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {staffPolicyError && (
            <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-danger-text, #b91c1c)', margin: '0.75rem 0 0', fontSize: '0.83rem' }}>
              <AlertCircle size={15} strokeWidth={1.75} />
              <span>{staffPolicyError}</span>
            </p>
          )}
        </div>
      )}

      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <ShieldCheck size={19} strokeWidth={1.75} style={{ color: status?.enabled ? '#10b981' : 'var(--text-secondary)' }} />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Verifikasi Dua Langkah (MFA / TOTP)</h3>
          </div>
          {status !== null && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span
                style={{
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  background: status.enabled ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.15)',
                  color: status.enabled ? 'var(--status-success-text, #047857)' : 'var(--text-secondary)',
                }}
              >
                {status.enabled
                  ? `Aktif${status.enforced ? ' · Wajib' : ''} (${status.backup_codes_left} kode)`
                  : enrollment
                    ? 'Menunggu Verifikasi'
                    : showEnrollReauthStep
                      ? 'Konfirmasi Keamanan'
                      : 'Nonaktif'}
              </span>
              <ToggleSwitch
                checked={personalSwitchOn}
                disabled={busy || Boolean(status.enabled && status.enforced)}
                label="Aktifkan atau nonaktifkan autentikasi dua langkah akun ini"
                onChange={handlePersonalToggle}
              />
            </div>
          )}
        </div>

        <p style={{ margin: '0 0 0.85rem', color: 'var(--text-secondary)', fontSize: '0.84rem', lineHeight: 1.5 }}>
          {status?.enabled
            ? 'Aplikasi authenticator TOTP aktif melindungi login akun Anda. Kode cadangan darurat berlaku sekali pakai.'
            : 'Default nonaktif untuk akun merchant. Gunakan saklar di kanan atas untuk mewajibkan kode 6 digit Authenticator saat login.'}
        </p>

        {status === null && (
          <p role="status" style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Memuat status MFA...
          </p>
        )}

        {status && !status.enabled && !enrollment && !showEnrollReauthStep && (
          <button type="button" disabled={busy} style={button} onClick={() => void start()}>
            <ShieldCheck size={16} strokeWidth={1.75} />
            {busy ? 'Memproses...' : 'Aktifkan MFA Sekarang'}
          </button>
        )}

        {showEnrollReauthStep && !enrollment && !status?.enabled && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void start(currentPassword);
            }}
            style={subPanel}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
              <Lock size={16} strokeWidth={1.85} style={{ color: 'var(--primary, #2563eb)', marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Konfirmasi Keamanan Sesi
                </div>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {oauthStaleSessionNotice
                    ? 'Akun Google Anda masuk lebih dari 10 menit yang lalu tanpa kata sandi lokal. Silakan keluar lalu masuk kembali dengan Google untuk mengaktifkan MFA.'
                    : 'Sesi Anda sudah aktif lebih dari 10 menit. Masukkan kata sandi saat ini agar dapat melanjutkan ke setup Authenticator.'}
                </p>
              </div>
            </div>

            {!oauthStaleSessionNotice && (
              <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700 }}>
                <label htmlFor="mfa-session-password">Kata Sandi Akun Saat Ini</label>
                <PasswordInput
                  id="mfa-session-password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi saat ini"
                  autoFocus
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{ ...input, maxWidth: '340px' }}
                />
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
              {!oauthStaleSessionNotice && (
                <button type="submit" disabled={busy || !currentPassword.trim()} style={button}>
                  {busy ? 'Memeriksa...' : 'Lanjutkan ke QR Setup'}
                  <ArrowRight size={15} strokeWidth={1.85} />
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowEnrollReauthStep(false);
                  setCurrentPassword('');
                  setError('');
                }}
                style={{ ...button, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-light)' }}
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {enrollment && (
          <form onSubmit={confirm} style={{ display: 'grid', gap: '0.85rem', marginTop: '0.6rem' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: enrollment.qr_data_url ? '156px 1fr' : '1fr',
                gap: '1rem',
                alignItems: 'center',
                padding: '0.9rem',
                borderRadius: '0.65rem',
                border: '1px solid var(--border-light)',
              }}
            >
              {enrollment.qr_data_url && (
                <div style={{ width: '156px', height: '156px', padding: '0.4rem', background: '#ffffff', borderRadius: '0.55rem', boxSizing: 'border-box' }}>
                  <img src={enrollment.qr_data_url} alt="QR Code Authenticator" style={{ width: '100%', height: '100%', display: 'block' }} />
                </div>
              )}
              <div style={{ display: 'grid', gap: '0.55rem', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: '0.83rem', lineHeight: 1.45 }}>
                  Pindai QR code di samping dengan aplikasi authenticator atau salin kunci secret manual di bawah ini:
                </p>
                <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                  <input
                    readOnly
                    aria-label="Kunci secret manual MFA"
                    value={enrollment.secret}
                    style={{ ...input, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.82rem' }}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(enrollment.secret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 1800);
                    }}
                    style={{ ...button, background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--border-light)' }}
                  >
                    {copiedSecret ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.75} />}
                    {copiedSecret ? 'Disalin' : 'Salin'}
                  </button>
                </div>
              </div>
            </div>

            {showPasswordRequirementForAccount && !currentPassword.trim() && (
              <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700 }}>
                <label htmlFor="mfa-setup-password" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Lock size={14} strokeWidth={1.75} />
                  Konfirmasi Kata Sandi Saat Ini
                </label>
                <PasswordInput
                  id="mfa-setup-password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi akun saat ini"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{ ...input, maxWidth: '340px' }}
                />
              </div>
            )}

            <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'grid', gap: '0.35rem' }}>
              Kode 6 Digit dari Aplikasi Authenticator
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ ...input, maxWidth: '240px', letterSpacing: '0.2em', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
              />
            </label>

            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
              <button type="submit" disabled={busy || code.length !== 6} style={button}>
                {busy ? 'Memverifikasi...' : 'Konfirmasi & Aktifkan'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEnrollment(null);
                  setShowEnrollReauthStep(false);
                  setCode('');
                  setError('');
                }}
                style={{ ...button, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-light)' }}
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {status?.enabled && status.enforced && (
          <div
            style={{
              padding: '0.65rem 0.8rem',
              borderRadius: '0.55rem',
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
            }}
          >
            Kebijakan keamanan Admin Pengelola mewajibkan MFA tetap aktif untuk akun ini. Matikan kebijakan global di atas bila ingin menjadikannya opsional.
          </div>
        )}

        {status?.enabled && !status.enforced && !showDisableForm && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setNeedsReauth(Boolean(status.needs_reauth));
              setShowDisableForm(true);
              setCode('');
              setError('');
            }}
            style={{ ...button, background: 'transparent', color: 'var(--status-danger-text, #b91c1c)', border: '1px solid rgba(220, 38, 38, 0.35)' }}
          >
            <ShieldOff size={15} strokeWidth={1.75} />
            Nonaktifkan MFA
          </button>
        )}

        {status?.enabled && !status.enforced && showDisableForm && (
          <form onSubmit={disable} style={subPanel}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
              <Lock size={16} strokeWidth={1.85} style={{ color: '#dc2626', marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Konfirmasi Penonaktifan MFA
                </div>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {oauthStaleSessionNotice
                    ? 'Sesi Google Anda lebih dari 10 menit. Login ulang dengan Google terlebih dahulu agar dapat menonaktifkan MFA.'
                    : showPasswordRequirementForAccount
                      ? 'Karena sesi lebih dari 10 menit, masukkan kata sandi akun beserta kode Authenticator untuk menonaktifkan.'
                      : 'Masukkan kode 6 digit Authenticator atau salah satu kode cadangan untuk menonaktifkan MFA.'}
                </p>
              </div>
            </div>

            {showPasswordRequirementForAccount && (
              <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700 }}>
                <label htmlFor="mfa-disable-password">Kata Sandi Akun Saat Ini</label>
                <PasswordInput
                  id="mfa-disable-password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi saat ini"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{ ...input, maxWidth: '340px' }}
                />
              </div>
            )}

            {!oauthStaleSessionNotice && (
              <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'grid', gap: '0.35rem' }}>
                Kode Authenticator atau Kode Cadangan
                <input
                  autoComplete="one-time-code"
                  inputMode="text"
                  placeholder="6 digit TOTP atau kode cadangan"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  style={{ ...input, maxWidth: '320px', letterSpacing: '0.08em' }}
                />
              </label>
            )}

            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
              {!oauthStaleSessionNotice && (
                <button
                  type="submit"
                  disabled={busy || !code.trim() || (showPasswordRequirementForAccount && !currentPassword.trim())}
                  style={{ ...button, background: '#dc2626', color: '#ffffff' }}
                >
                  <ShieldOff size={15} strokeWidth={1.75} />
                  {busy ? 'Memproses...' : 'Konfirmasi Nonaktifkan'}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowDisableForm(false);
                  setCode('');
                  setCurrentPassword('');
                  setError('');
                }}
                style={{ ...button, background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-light)' }}
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-danger-text, #b91c1c)', margin: '0.75rem 0 0', fontSize: '0.83rem' }}>
            <AlertCircle size={15} strokeWidth={1.75} />
            <span>{error}</span>
          </p>
        )}
      </div>

      {backupCodes.length > 0 && (
        <div style={{ ...card, borderColor: '#f59e0b' }}>
          <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.95rem' }}>Kode Cadangan Darurat — Hanya Ditampilkan Sekali</h4>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Simpan kode berikut di tempat aman. Setiap kode hanya berlaku satu kali pemakaian.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.45rem' }}>
            {backupCodes.map((item, i) => (
              <code
                key={`${i}-${item}`}
                style={{ padding: '0.45rem', background: 'rgba(148,163,184,0.12)', borderRadius: '0.35rem', textAlign: 'center', fontSize: '0.84rem' }}
              >
                {item}
              </code>
            ))}
          </div>
          <div style={{ marginTop: '0.8rem' }}>
            <button
              type="button"
              style={button}
              onClick={() => {
                void navigator.clipboard?.writeText(backupCodes.join('\n'));
                showToast('success', 'Kode cadangan berhasil disalin.');
              }}
            >
              <Copy size={15} strokeWidth={1.75} />
              Salin Semua Kode
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
