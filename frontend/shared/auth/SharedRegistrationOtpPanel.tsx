import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Loader2, Mail, ShieldCheck } from 'lucide-react';
import {
  getOtpResendCooldownSeconds,
  sendRegistrationOtpApi,
  verifyRegistrationOtpApi,
} from './registrationOtp';

export interface SharedRegistrationOtpPanelProps {
  email: string;
  recipientName?: string;
  apiBase?: string;
  device?: 'desktop' | 'tablet' | 'mobile';
  mode?: 'inline' | 'modal';
  initialCooldown?: number;
  initialNotice?: string | null;
  submitLabel?: string;
  cancelLabel?: string;
  title?: string;
  titleId?: string;
  onVerified: (verificationToken: string) => void;
  onCancel: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export const SharedRegistrationOtpPanel: React.FC<SharedRegistrationOtpPanelProps> = ({
  email,
  recipientName = '',
  apiBase = '/api',
  device = 'desktop',
  mode = 'inline',
  initialCooldown = 60,
  initialNotice = null,
  submitLabel = 'Verifikasi & Lanjutkan',
  cancelLabel,
  title = 'Verifikasi Alamat Email',
  titleId,
  onVerified,
  onCancel,
  onLoadingChange,
}) => {
  const autoId = useId();
  const inputId = `reg-otp-input-${autoId}`;
  const hintId = `reg-otp-hint-${autoId}`;
  const errorId = `reg-otp-error-${autoId}`;
  const inputRef = useRef<HTMLInputElement | null>(null);

  const resolveStartingCooldown = () => {
    const persisted = getOtpResendCooldownSeconds(email);
    if (persisted > 0) return persisted;
    return Math.max(0, Math.ceil(initialCooldown));
  };

  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(initialNotice || null);
  const [cooldown, setCooldown] = useState<number>(resolveStartingCooldown);

  const onCancelRef = useRef(onCancel);
  useLayoutEffect(() => {
    onCancelRef.current = onCancel;
  });
  const isBusyRef = useRef(false);

  const [prevOtpReset, setPrevOtpReset] = useState({ email, initialNotice, initialCooldown });
  if (
    prevOtpReset.email !== email ||
    prevOtpReset.initialNotice !== initialNotice ||
    prevOtpReset.initialCooldown !== initialCooldown
  ) {
    setPrevOtpReset({ email, initialNotice, initialCooldown });
    setOtpCode('');
    setErrorMsg(null);
    setInfoMsg(initialNotice || null);
    setCooldown(resolveStartingCooldown());
  }

  useEffect(() => {
    void email;
    void initialNotice;
    void initialCooldown;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(focusTimer);
  }, [email, initialNotice, initialCooldown]);

  useEffect(() => {
    const busyNow = loading || resending;
    isBusyRef.current = busyNow;
    onLoadingChange?.(busyNow);
  }, [loading, resending, onLoadingChange]);

  // Inline Step 1 Back Interceptor: pressing browser/hardware Back while inline OTP is active
  // returns cleanly to the Step 1 identity form without locking page scroll or leaving /register.
  useEffect(() => {
    if (mode !== 'inline' || typeof window === 'undefined') return;

    const otpKey = `inline_otp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let closedByPop = false;
    let ignoringProgrammaticPop = false;

    const currentUrl = window.location.pathname + window.location.search + window.location.hash;
    window.history.pushState({ ...window.history.state, __catavor_inline_otp: true, otpKey }, '', currentUrl);

    const handlePopState = (event: PopStateEvent) => {
      if (ignoringProgrammaticPop) {
        ignoringProgrammaticPop = false;
        event.stopImmediatePropagation();
        return;
      }
      if (closedByPop) return;
      if (isBusyRef.current) {
        // Re-push guard state if verification request is currently in-flight
        window.history.pushState({ __catavor_inline_otp: true, otpKey }, '', currentUrl);
        event.stopImmediatePropagation();
        return;
      }
      closedByPop = true;
      event.stopImmediatePropagation();
      onCancelRef.current();
    };

    window.addEventListener('popstate', handlePopState, true);

    return () => {
      if (!closedByPop && window.history.state?.otpKey === otpKey) {
        ignoringProgrammaticPop = true;
        const winAny = window as any;
        winAny.__catavor_is_modal_popping = true;
        window.history.back();
        setTimeout(() => {
          window.removeEventListener('popstate', handlePopState, true);
          winAny.__catavor_is_modal_popping = false;
        }, 120);
      } else {
        window.removeEventListener('popstate', handlePopState, true);
      }
    };
  }, [mode]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      const persisted = getOtpResendCooldownSeconds(email);
      setCooldown((prev) => (persisted > 0 ? persisted : Math.max(0, prev - 1)));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown, email]);

  const isMobile = device === 'mobile';
  const isTouch = device === 'mobile' || device === 'tablet';
  const isModal = mode === 'modal';
  const isBusy = loading || resending;
  const isComplete = otpCode.length === 6;
  const resolvedCancelLabel = cancelLabel || (isModal ? 'Batal' : 'Ubah Email');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const cleanedOtp = otpCode.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setErrorMsg('Masukkan 6 digit kode verifikasi angka yang dikirimkan ke email Anda.');
      inputRef.current?.focus();
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const result = await verifyRegistrationOtpApi(apiBase, email, cleanedOtp);
    setLoading(false);
    if (result.ok && result.verification_token) {
      onVerified(result.verification_token);
    } else {
      setErrorMsg(result.message || 'Kode verifikasi tidak valid atau telah kedaluwarsa.');
      inputRef.current?.focus();
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isBusy) return;
    setResending(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const result = await sendRegistrationOtpApi(apiBase, email, recipientName);
    setResending(false);
    if (result.ok) {
      const nextSeconds = getOtpResendCooldownSeconds(email) || 60;
      setCooldown(nextSeconds);
      setInfoMsg('Kode verifikasi baru telah dikirimkan ke kotak masuk Anda.');
      inputRef.current?.focus();
    } else {
      if (result.status === 429) {
        setCooldown(getOtpResendCooldownSeconds(email) || 30);
      }
      setErrorMsg(result.message || 'Gagal mengirim ulang kode verifikasi.');
    }
  };

  const describedBy = errorMsg ? `${hintId} ${errorId}` : hintId;

  return (
    <div
      data-testid="registration-otp-panel"
      data-otp-mode={mode}
      style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '0.9rem' : '1.05rem' }}
    >
      {/* Modal header badge only in modal fallback mode (Step 1 card already has top branding & stepper) */}
      {isModal ? (
        <div style={{ textAlign: 'center', marginBottom: '0.1rem' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              backgroundColor: '#eff6ff',
              color: '#2563eb',
              border: '1px solid #bfdbfe',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.65rem',
            }}
          >
            <ShieldCheck size={22} strokeWidth={2} />
          </div>
          <h3
            id={titleId}
            style={{
              fontSize: isMobile ? '1.05rem' : '1.15rem',
              fontWeight: 800,
              color: '#0f172a',
              margin: '0 0 0.3rem 0',
              letterSpacing: '-0.015em',
            }}
          >
            {title}
          </h3>
          <p style={{ fontSize: isMobile ? '0.78rem' : '0.82rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
            Masukkan 6 digit kode verifikasi untuk menyelesaikan pendaftaran katalog Anda.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
          <h3
            id={titleId}
            style={{
              fontSize: isMobile ? '0.98rem' : '1.05rem',
              fontWeight: 800,
              color: '#0f172a',
              margin: 0,
              letterSpacing: '-0.015em',
            }}
          >
            {title}
          </h3>
          <p style={{ fontSize: isMobile ? '0.76rem' : '0.8rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
            Masukkan 6 digit kode verifikasi yang kami kirimkan ke email berikut untuk melanjutkan ke profil toko.
          </p>
        </div>
      )}

      {/* Email target context card — 2-row layout gives long email addresses full horizontal breathing room */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
          padding: isMobile ? '0.75rem 0.85rem' : '0.82rem 0.95rem',
          borderRadius: '0.8rem',
          backgroundColor: '#f8fafc',
          border: '1px solid #e2e8f0',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: '0.66rem',
              fontWeight: 700,
              color: '#64748b',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            Tujuan Kode Verifikasi
          </span>
          <span
            style={{
              fontSize: '0.67rem',
              fontWeight: 700,
              padding: '0.16rem 0.52rem',
              borderRadius: '999px',
              backgroundColor: '#eff6ff',
              color: '#1d4ed8',
              border: '1px solid #bfdbfe',
              whiteSpace: 'nowrap',
            }}
          >
            Menunggu Verifikasi
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
          <div
            aria-hidden="true"
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '0.55rem',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#2563eb',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Mail size={15} strokeWidth={2} />
          </div>
          <div
            data-testid="registration-otp-email"
            style={{
              fontSize: isMobile ? '0.83rem' : '0.87rem',
              fontWeight: 800,
              color: '#0f172a',
              overflowWrap: 'anywhere',
              lineHeight: 1.35,
              minWidth: 0,
              flex: 1,
            }}
          >
            {email}
          </div>
        </div>
      </div>

      {/* Info notice (e.g. resend confirmation or active OTP reminder) */}
      {infoMsg && (
        <div
          role="status"
          style={{
            padding: '0.62rem 0.82rem',
            borderRadius: '0.65rem',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e40af',
            fontSize: isMobile ? '0.74rem' : '0.78rem',
            fontWeight: 600,
            lineHeight: 1.45,
          }}
        >
          {infoMsg}
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '0.85rem' : '1rem' }}
      >
        <div>
          <label
            htmlFor={inputId}
            style={{
              fontSize: isMobile ? '0.78rem' : '0.8rem',
              fontWeight: 700,
              color: '#1e293b',
              marginBottom: '0.3rem',
              display: 'block',
            }}
          >
            Kode Verifikasi (6 Digit) <span aria-hidden="true" style={{ color: '#dc2626' }}>*</span>
          </label>
          {/* Hint placed above input per modern-web-guidance so mobile keyboard/autofill never obscures it */}
          <p
            id={hintId}
            style={{
              margin: '0 0 0.5rem 0',
              fontSize: isMobile ? '0.71rem' : '0.74rem',
              color: '#64748b',
              lineHeight: 1.45,
            }}
          >
            Periksa kotak masuk atau folder spam (kode berlaku 5 menit). Jika email ini sudah terdaftar sebelumnya, instruksi masuk telah dikirimkan ke kotak masuk Anda.
          </p>

          <input
            ref={inputRef}
            id={inputId}
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            enterKeyHint="done"
            spellCheck={false}
            required
            disabled={isBusy}
            aria-invalid={errorMsg ? 'true' : 'false'}
            aria-describedby={describedBy}
            placeholder="------"
            value={otpCode}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
              setOtpCode(cleaned);
              if (errorMsg) setErrorMsg(null);
            }}
            style={{
              width: '100%',
              minHeight: '52px',
              padding: isMobile ? '0.7rem 0.8rem 0.7rem 1.25rem' : '0.8rem 0.95rem 0.8rem 1.5rem',
              borderRadius: '0.75rem',
              fontSize: isMobile ? '1.5rem' : '1.65rem',
              fontWeight: 800,
              letterSpacing: isMobile ? '0.45rem' : '0.55rem',
              textAlign: 'center',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              backgroundColor: '#ffffff',
              border: errorMsg
                ? '1.5px solid #dc2626'
                : isComplete
                  ? '1.5px solid #2563eb'
                  : '1.5px solid #cbd5e1',
              boxShadow: errorMsg
                ? '0 0 0 3px rgba(220, 38, 38, 0.1)'
                : isComplete
                  ? '0 0 0 3px rgba(37, 99, 235, 0.1)'
                  : 'none',
              color: '#0f172a',
              outline: 'none',
              boxSizing: 'border-box',
              transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
            }}
          />

          {/* Uniform icon-free validation error message */}
          {errorMsg && (
            <div
              id={errorId}
              role="alert"
              style={{
                fontSize: isMobile ? '0.72rem' : '0.74rem',
                color: '#dc2626',
                fontWeight: 600,
                lineHeight: 1.4,
                marginTop: '0.38rem',
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Calm resend utility row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              flexWrap: 'wrap',
              marginTop: '0.55rem',
              fontSize: isMobile ? '0.74rem' : '0.78rem',
              color: '#64748b',
            }}
          >
            <span>Belum menerima kode?</span>
            {cooldown > 0 ? (
              <span
                data-testid="registration-otp-cooldown"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  fontWeight: 700,
                  color: '#64748b',
                }}
              >
                <Clock size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>Kirim ulang dalam {cooldown} dtk</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={isBusy}
                style={{
                  minHeight: isTouch ? '44px' : '32px',
                  minWidth: isTouch ? '44px' : undefined,
                  padding: '0.2rem 0.45rem',
                  background: 'none',
                  border: 'none',
                  color: '#1d4ed8',
                  fontSize: isMobile ? '0.76rem' : '0.78rem',
                  fontWeight: 700,
                  cursor: isBusy ? 'not-allowed' : 'pointer',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {resending ? 'Mengirim ulang...' : 'Kirim Ulang Kode'}
              </button>
            )}
          </div>
        </div>

        {/* Form-factor native action buttons: vertical thumb-zone stack on Mobile, horizontal bar on Desktop/Tablet */}
        {isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.15rem' }}>
            <button
              type="submit"
              disabled={isBusy || !isComplete}
              style={{
                width: '100%',
                minHeight: '46px',
                padding: '0.72rem 1rem',
                fontWeight: 800,
                fontSize: '0.86rem',
                borderRadius: '0.75rem',
                border: 'none',
                backgroundColor: isBusy || !isComplete ? '#94a3b8' : '#2563eb',
                color: '#ffffff',
                cursor: isBusy || !isComplete ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                boxShadow: isBusy || !isComplete ? 'none' : '0 4px 14px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease',
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" style={{ flexShrink: 0 }} />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>{submitLabel}</span>
                  <ChevronRight size={15} style={{ flexShrink: 0 }} />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCancel}
              disabled={isBusy}
              style={{
                width: '100%',
                minHeight: '44px',
                padding: '0.68rem 1rem',
                fontWeight: 700,
                fontSize: '0.82rem',
                borderRadius: '0.75rem',
                backgroundColor: '#ffffff',
                border: '1.5px solid #cbd5e1',
                color: '#475569',
                cursor: isBusy ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                transition: 'all 0.15s ease',
              }}
            >
              <ChevronLeft size={15} style={{ flexShrink: 0 }} />
              <span>{resolvedCancelLabel}</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.2rem' }}>
            <button
              type="button"
              onClick={onCancel}
              disabled={isBusy}
              style={{
                minHeight: isTouch ? '48px' : '44px',
                padding: '0.78rem 1.1rem',
                fontSize: isTouch ? '0.85rem' : '0.82rem',
                borderRadius: '0.75rem',
                backgroundColor: '#ffffff',
                border: '1.5px solid #cbd5e1',
                color: '#475569',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                cursor: isBusy ? 'not-allowed' : 'pointer',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                transition: 'all 0.15s ease',
              }}
            >
              <ChevronLeft size={16} style={{ flexShrink: 0 }} />
              <span>{resolvedCancelLabel}</span>
            </button>

            <button
              type="submit"
              disabled={isBusy || !isComplete}
              style={{
                flex: 1,
                minHeight: isTouch ? '48px' : '44px',
                padding: '0.8rem 1.15rem',
                fontWeight: 800,
                fontSize: isTouch ? '0.9rem' : '0.88rem',
                borderRadius: '0.75rem',
                border: 'none',
                backgroundColor: isBusy || !isComplete ? '#94a3b8' : '#2563eb',
                color: '#ffffff',
                cursor: isBusy || !isComplete ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                boxShadow: isBusy || !isComplete ? 'none' : '0 4px 14px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease',
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" style={{ flexShrink: 0 }} />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>{submitLabel}</span>
                  <ChevronRight size={16} style={{ flexShrink: 0 }} />
                </>
              )}
            </button>
          </div>
        )}
      </form>
    </div>
  );
};

export default SharedRegistrationOtpPanel;
