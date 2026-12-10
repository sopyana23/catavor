import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Key, X } from 'lucide-react';
import { CatalogFieldError } from '../catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../catalog/catalogFieldValidationStyles';
import {
  focusFieldByKey,
  validateForgotPasswordEmail,
  validateForgotPasswordReset,
  type FieldErrors,
} from '../validation/commonFormValidation';
import { requestForgotPasswordOtpApi, resetForgotPasswordApi } from './forgotPassword';

export interface SharedForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiBase?: string;
  device?: 'desktop' | 'tablet' | 'mobile';
  initialEmail?: string;
  initialOtp?: string;
  initialStep?: 1 | 2;
  onResetSuccess?: (result: {
    email: string;
    newPassword: string;
    authenticated?: boolean;
    mfaRequired: boolean;
    mfaSetupRequired: boolean;
  }) => void;
}

export const SharedForgotPasswordModal: React.FC<SharedForgotPasswordModalProps> = ({
  isOpen,
  onClose,
  apiBase = '/api',
  device = 'desktop',
  initialEmail = '',
  initialOtp = '',
  initialStep = 1,
  onResetSuccess,
}) => {
  const [step, setStep] = useState<1 | 2>(initialStep);
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState(initialOtp);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'otp' | 'new_password' | 'confirm_password'>>({});
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Fisika drag-to-dismiss 1:1 khusus bottom sheet mobile.
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [prevOpenSync, setPrevOpenSync] = useState({
    isOpen,
    initialEmail,
    initialOtp,
    initialStep,
  });
  if (
    prevOpenSync.isOpen !== isOpen ||
    prevOpenSync.initialEmail !== initialEmail ||
    prevOpenSync.initialOtp !== initialOtp ||
    prevOpenSync.initialStep !== initialStep
  ) {
    setPrevOpenSync({ isOpen, initialEmail, initialOtp, initialStep });
    if (isOpen) {
      setStep(initialStep);
      setEmail(initialEmail || '');
      setOtp(initialOtp || '');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
      setSuccessMsg(null);
      setFieldErrors({});
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setDragY(0);
      setIsDragging(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    dragStartYRef.current = null;
  }, [isOpen, initialEmail, initialOtp, initialStep]);

  useEffect(() => {
    if (!isOpen || cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, cooldown]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !loading) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const isMobile = device === 'mobile';
  const isTouch = device === 'tablet' || device === 'mobile';

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const validation = validateForgotPasswordEmail(email);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setErrorMsg(validation.errors.email || null);
      focusFieldByKey('forgot_email', document);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    const result = await requestForgotPasswordOtpApi(apiBase, email);
    setLoading(false);
    if (result.ok) {
      setStep(2);
      setCooldown(60);
      setSuccessMsg(result.message);
    } else {
      setErrorMsg(result.message);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateForgotPasswordReset({
      otp,
      newPassword,
      confirmPassword,
    });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      if (validation.firstErrorKey) {
        setErrorMsg(validation.errors[validation.firstErrorKey] || null);
        focusFieldByKey(`forgot_${validation.firstErrorKey}`, document);
      }
      return;
    }
    setFieldErrors({});
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    const result = await resetForgotPasswordApi(apiBase, {
      email,
      otp,
      newPassword,
      confirmPassword,
    });
    setLoading(false);
    if (result.ok) {
      setSuccessMsg(result.message);
      const trimmedEmail = email.trim();
      const submittedPassword = newPassword;
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = setTimeout(() => {
        onResetSuccess?.({
          email: trimmedEmail,
          newPassword: submittedPassword,
          authenticated: result.authenticated,
          mfaRequired: result.mfaRequired,
          mfaSetupRequired: result.mfaSetupRequired,
        });
        onClose();
      }, 900);
    } else {
      setErrorMsg(result.message);
    }
  };

  const startDrag = (clientY: number) => {
    if (!isMobile || loading) return;
    dragStartYRef.current = clientY;
    setIsDragging(true);
  };

  const moveDrag = (clientY: number) => {
    if (!isMobile || !isDragging || dragStartYRef.current === null) return;
    const delta = clientY - dragStartYRef.current;
    // Asymptotic upward rubber-banding (-24px max), 1:1 downward tracking.
    setDragY(delta < 0 ? -24 * (1 - Math.exp(delta / 80)) : delta);
  };

  const endDrag = () => {
    if (!isMobile || !isDragging) return;
    setIsDragging(false);
    dragStartYRef.current = null;
    if (dragY >= 70) {
      setDragY(typeof window !== 'undefined' ? window.innerHeight : 720);
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = setTimeout(() => {
        setDragY(0);
        onClose();
      }, 240);
      return;
    }
    setDragY(0);
  };

  const inputSurfaceBg = isMobile ? '#ffffff' : 'var(--bg-deep)';
  const inputTextColor = isMobile ? '#0f172a' : 'var(--text-primary)';
  const cardSurfaceBg = isMobile ? '#ffffff' : 'var(--bg-card)';
  const titleColor = isMobile ? '#0f172a' : 'var(--text-primary)';
  const mutedColor = isMobile ? '#64748b' : 'var(--text-secondary)';
  const borderCol = isMobile ? '#cbd5e1' : 'var(--border-light)';

  const formContent = (
    <>
      <div style={{ textAlign: 'center', marginBottom: isMobile ? '1.15rem' : '1.4rem' }}>
        <div
          style={{
            width: isMobile ? '48px' : '52px',
            height: isMobile ? '48px' : '52px',
            borderRadius: isMobile ? '999px' : '14px',
            backgroundColor: isMobile ? '#fef3c7' : 'var(--primary-glow)',
            color: isMobile ? '#b45309' : 'var(--primary-strong, var(--primary))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 0.75rem auto',
            border: isMobile ? '1px solid #fde68a' : '1px solid var(--border-light)',
          }}
        >
          <Key size={isMobile ? 22 : 24} />
        </div>
        <h3
          style={{
            fontSize: isMobile ? '1.12rem' : '1.25rem',
            fontWeight: 800,
            color: titleColor,
            margin: 0,
            letterSpacing: '-0.01em',
          }}
        >
          {step === 1 ? 'Pemulihan Kata Sandi Akun' : 'Atur Kata Sandi Baru'}
        </h3>
        <p
          style={{
            fontSize: '0.82rem',
            color: mutedColor,
            marginTop: '0.4rem',
            marginBottom: 0,
            lineHeight: 1.5,
          }}
        >
          {step === 1
            ? 'Masukkan email akun terdaftar Anda untuk menerima kode OTP pemulihan sandi.'
            : `Kode verifikasi telah dikirim ke ${email}. Silakan buat kata sandi baru.`}
        </p>
      </div>

      {successMsg && (
        <div
          role="status"
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '0.7rem',
            backgroundColor: '#f0fdf4',
            color: '#15803d',
            border: '1px solid #bbf7d0',
            fontSize: '0.8rem',
            fontWeight: 600,
            marginBottom: '1rem',
            lineHeight: 1.45,
          }}
        >
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '0.7rem',
            backgroundColor: '#fef2f2',
            color: '#b91c1c',
            border: '1px solid #fecaca',
            fontSize: '0.8rem',
            fontWeight: 600,
            marginBottom: '1rem',
            lineHeight: 1.45,
          }}
        >
          {errorMsg}
        </div>
      )}

      {step === 1 ? (
        <form noValidate onSubmit={handleSendOtp}>
          <div style={{ marginBottom: '1.15rem' }} data-field-key="forgot_email">
            <label
              htmlFor="shared-forgot-email"
              style={{
                display: 'block',
                color: titleColor,
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: '0.35rem',
              }}
            >
              Alamat Email Terdaftar
            </label>
            <input
              id="shared-forgot-email"
              type="email"
              autoComplete="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              style={{
                width: '100%',
                minHeight: isTouch ? '46px' : '42px',
                padding: '0.72rem 0.9rem',
                borderRadius: '0.75rem',
                backgroundColor: inputSurfaceBg,
                color: inputTextColor,
                border: `1.5px solid ${borderCol}`,
                fontSize: '0.9rem',
                outline: 'none',
                boxSizing: 'border-box',
                ...catalogInvalidInputStyle(fieldErrors.email),
              }}
            />
            <CatalogFieldError message={fieldErrors.email} />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              minHeight: isTouch ? '46px' : '42px',
              padding: '0.75rem 1rem',
              fontWeight: 800,
              fontSize: '0.88rem',
              borderRadius: '0.75rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.65 : 1,
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.28)',
            }}
          >
            {loading ? 'Mengirim Kode...' : 'Kirim Kode Pemulihan'}
          </button>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: '100%',
              minHeight: '44px',
              marginTop: '0.65rem',
              padding: '0.7rem 1rem',
              fontWeight: 700,
              fontSize: '0.84rem',
              borderRadius: '0.75rem',
              backgroundColor: isMobile ? '#f8fafc' : 'var(--bg-deep)',
              color: isMobile ? '#475569' : mutedColor,
              border: `1px solid ${borderCol}`,
              cursor: 'pointer',
            }}
          >
            Kembali ke Login
          </button>
        </form>
      ) : (
        <form noValidate onSubmit={handleResetPassword}>
          <div style={{ marginBottom: '0.9rem' }} data-field-key="forgot_otp">
            <label
              htmlFor="shared-forgot-otp"
              style={{
                display: 'block',
                color: titleColor,
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: '0.35rem',
              }}
            >
              Kode OTP 6-Digit
            </label>
            <input
              id="shared-forgot-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="------"
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, ''));
                if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: undefined }));
              }}
              style={{
                width: '100%',
                minHeight: '48px',
                padding: '0.7rem',
                borderRadius: '0.75rem',
                fontSize: '1.35rem',
                fontWeight: 800,
                letterSpacing: '8px',
                textAlign: 'center',
                fontFamily: 'monospace',
                backgroundColor: inputSurfaceBg,
                border: '1.5px solid #1d4ed8',
                color: isMobile ? '#1d4ed8' : 'var(--primary-strong, #1d4ed8)',
                outline: 'none',
                boxSizing: 'border-box',
                ...catalogInvalidInputStyle(fieldErrors.otp),
              }}
            />
            <CatalogFieldError message={fieldErrors.otp} />
          </div>

          <div style={{ marginBottom: '0.85rem' }} data-field-key="forgot_new_password">
            <label
              htmlFor="shared-forgot-new-password"
              style={{
                display: 'block',
                color: titleColor,
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: '0.35rem',
              }}
            >
              Kata Sandi Baru
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="shared-forgot-new-password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimal 10 karakter"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.new_password) setFieldErrors((prev) => ({ ...prev, new_password: undefined }));
                }}
                style={{
                  width: '100%',
                  minHeight: isTouch ? '46px' : '42px',
                  padding: '0.72rem 3rem 0.72rem 0.9rem',
                  borderRadius: '0.75rem',
                  backgroundColor: inputSurfaceBg,
                  color: inputTextColor,
                  border: `1.5px solid ${borderCol}`,
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                  ...catalogInvalidInputStyle(fieldErrors.new_password),
                }}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((v) => !v)}
                aria-label={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                style={{
                  position: 'absolute',
                  right: '0.2rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  width: isTouch ? '44px' : '36px',
                  height: isTouch ? '44px' : '36px',
                  padding: 0,
                  cursor: 'pointer',
                  color: mutedColor,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title={showNewPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <CatalogFieldError message={fieldErrors.new_password} />
          </div>

          <div style={{ marginBottom: '1.15rem' }} data-field-key="forgot_confirm_password">
            <label
              htmlFor="shared-forgot-confirm-password"
              style={{
                display: 'block',
                color: titleColor,
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: '0.35rem',
              }}
            >
              Konfirmasi Kata Sandi Baru
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="shared-forgot-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirm_password) setFieldErrors((prev) => ({ ...prev, confirm_password: undefined }));
                }}
                style={{
                  width: '100%',
                  minHeight: isTouch ? '46px' : '42px',
                  padding: '0.72rem 3rem 0.72rem 0.9rem',
                  borderRadius: '0.75rem',
                  backgroundColor: inputSurfaceBg,
                  color: inputTextColor,
                  border: `1.5px solid ${borderCol}`,
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                  ...catalogInvalidInputStyle(fieldErrors.confirm_password),
                }}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                style={{
                  position: 'absolute',
                  right: '0.2rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  width: isTouch ? '44px' : '36px',
                  height: isTouch ? '44px' : '36px',
                  padding: 0,
                  cursor: 'pointer',
                  color: mutedColor,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title={showConfirmPassword ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <CatalogFieldError message={fieldErrors.confirm_password} />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              minHeight: isTouch ? '46px' : '42px',
              padding: '0.75rem 1rem',
              fontWeight: 800,
              fontSize: '0.88rem',
              borderRadius: '0.75rem',
              backgroundColor: '#15803d',
              color: '#ffffff',
              border: 'none',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.65 : 1,
              boxShadow: '0 4px 14px rgba(21, 128, 61, 0.25)',
            }}
          >
            {loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
          </button>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '0.9rem',
              paddingTop: '0.75rem',
              borderTop: `1px solid ${borderCol}`,
              gap: '0.5rem',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setErrorMsg(null);
                setSuccessMsg(null);
                setFieldErrors({});
              }}
              style={{
                background: 'none',
                border: 'none',
                color: mutedColor,
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                minHeight: isTouch ? '44px' : '36px',
                minWidth: isTouch ? '44px' : undefined,
                padding: '0 0.35rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              Ubah Email
            </button>
            <button
              type="button"
              onClick={() => handleSendOtp()}
              disabled={cooldown > 0 || loading}
              style={{
                background: 'none',
                border: 'none',
                color: cooldown > 0 ? '#64748b' : '#1d4ed8',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: cooldown > 0 ? 'default' : 'pointer',
                minHeight: isTouch ? '44px' : '36px',
                minWidth: isTouch ? '44px' : undefined,
                padding: '0 0.35rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : 'Kirim Ulang OTP'}
            </button>
            {isMobile && (
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'none',
                  border: 'none',
                  color: mutedColor,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  minHeight: '44px',
                  minWidth: '44px',
                  padding: '0 0.45rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                Tutup
              </button>
            )}
          </div>
        </form>
      )}
    </>
  );

  if (isMobile) {
    return (
      <div
        onClick={() => {
          if (!loading) onClose();
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 100020,
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pemulihan Kata Sandi"
          data-bottom-sheet="true"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: '520px',
            maxHeight: '90dvh',
            backgroundColor: cardSurfaceBg,
            borderTopLeftRadius: '1.5rem',
            borderTopRightRadius: '1.5rem',
            boxShadow: '0 -12px 36px rgba(15, 23, 42, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'visible',
            position: 'relative',
            transform: `translateY(${dragY}px)`,
            transition: isDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div
            onTouchStart={(e) => startDrag(e.touches[0].clientY)}
            onTouchMove={(e) => moveDrag(e.touches[0].clientY)}
            onTouchEnd={endDrag}
            onMouseDown={(e) => startDrag(e.clientY)}
            onMouseMove={(e) => moveDrag(e.clientY)}
            onMouseUp={endDrag}
            style={{
              padding: '0.75rem 0 0.5rem',
              display: 'flex',
              justifyContent: 'center',
              touchAction: 'none',
              cursor: isDragging ? 'grabbing' : 'grab',
              flexShrink: 0,
            }}
          >
            <div style={{ width: '40px', height: '4px', borderRadius: '999px', backgroundColor: '#cbd5e1' }} />
          </div>
          <div
            data-sheet-footer="true"
            style={{
              display: 'block',
              width: '100%',
              boxSizing: 'border-box',
              padding: '0.35rem 1.25rem calc(1.35rem + env(safe-area-inset-bottom, 0px))',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              flex: '1 1 auto',
            }}
          >
            {formContent}
          </div>
          <div
            data-sheet-apron="true"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: '-64px',
              height: '65px',
              backgroundColor: cardSurfaceBg,
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => {
        if (!loading) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100020,
        backgroundColor: 'rgba(15, 23, 42, 0.68)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pemulihan Kata Sandi"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: device === 'tablet' ? '460px' : '440px',
          padding: device === 'tablet' ? '2rem' : '1.85rem',
          borderRadius: '1.25rem',
          border: '1px solid var(--border-light)',
          backgroundColor: cardSurfaceBg,
          boxShadow: '0 24px 48px rgba(15, 23, 42, 0.25)',
          position: 'relative',
          maxHeight: '92vh',
          overflowY: 'auto',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          title="Tutup Modal"
          aria-label="Tutup Modal"
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            width: isTouch ? '44px' : '34px',
            height: isTouch ? '44px' : '34px',
            borderRadius: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={18} />
        </button>
        {formContent}
      </div>
    </div>
  );
};
