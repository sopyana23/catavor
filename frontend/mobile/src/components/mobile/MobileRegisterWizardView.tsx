import { RegistrationPolicies } from '../../../../shared/auth/RegistrationPolicies';
import { setupModalBackInterceptor } from '../../utils/navigation';
import { PasswordInput } from '../../../../shared/auth/PasswordInput';
import { Store, AlertTriangle, AlertCircle, ArrowRight, Loader2, ChevronRight, Home, ChevronLeft, Calendar, Star, Check, Zap, Crown, CheckCircle } from 'lucide-react';
import { API_BASE } from '../../utils/apiClient';
import {
  clearEphemeralRegistrationCredentials,
  clearGoogleRegistrationOnServer,
  clearStorelessGoogleLocalSession,
  persistSafeRegistrationDraft,
  stripGoogleRegistrationFields,
} from '../../../../shared/auth/ephemeralRegistrationCredentials';
import {
  clearStoredRegistrationToken,
  getOtpResendCooldownSeconds,
  getStoredRegistrationToken,
  sendRegistrationOtpApi,
  setStoredRegistrationToken,
  normalizeRegEmail,
} from '../../../../shared/auth/registrationOtp';
import { SharedRegistrationOtpPanel } from '../../../../shared/auth/SharedRegistrationOtpPanel';
import { type DynamicSubscriptionPlan, resolvePlanPricing, resolvePlanHighlight, getPlanFeaturesList } from '../../../../shared/subscription/planHelpers';
import { PlanPriceDisplay } from '../../../../shared/subscription/PlanPricingBadge';
import { StoreWhatsAppField } from '../../../../shared/whatsapp/StoreWhatsAppField';
import React from 'react';

export interface MobileRegisterWizardViewProps {
  ctx: Record<string, any>;
}

export const MobileRegisterWizardView: React.FC<MobileRegisterWizardViewProps> = ({ ctx }) => {
  const {
    agreeTerms,
    agreeTermsError,
    dynamicPlatformLightLogo,
    fieldErrors,
    goToRegisterStep,
    handleGoogleSSO,
    handleRegisterSubmit,
    platformBranding,
    portalTab,
    regOTPCooldown,
    regOtpNextAction,
    regOtpNotice,
    registerError,
    registerForm,
    registerLoading,
    registerPlan,
    registerStep,
    resetRegisterFormState,
    setAgreeTerms,
    setAgreeTermsError,
    setFieldErrors,
    setLoginForm,
    setPortalTab,
    setRegOTPCooldown,
    setRegOtpNextAction,
    setRegOtpNotice,
    setRegisterError,
    setRegisterForm,
    setRegisterLoading,
    setRegisterPlan,
    setShowRegOTPModal,
    setSlugStatus,
    setVerificationToken,
    showRegOTPModal,
    showToast,
    slugChecking,
    slugStatus,
    subscriptionPlans,
    validateStep1,
    validateStep2,
    verificationToken,
  } = ctx;
  return (
    <>
      {portalTab === 'register' && (
            <div style={{ width: '100%', padding: '1.5rem clamp(0.75rem, 3.5vw, 1.25rem)', maxWidth: '460px', margin: '0 auto', boxSizing: 'border-box' }}>
              <div style={{ width: '100%', maxWidth: '100%', padding: '1.5rem clamp(1rem, 4.5vw, 1.5rem)', borderRadius: '1.25rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', boxShadow: '0 12px 35px -8px rgba(15, 23, 42, 0.08)', boxSizing: 'border-box' }} className="animate-fade-in">
                <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                  {dynamicPlatformLightLogo ? (
                    <img
                      src={dynamicPlatformLightLogo}
                      alt={platformBranding.siteTitle || 'Catavor'}
                      style={{ height: '42px', maxWidth: '190px', objectFit: 'contain', display: 'block', margin: '0 auto 0.75rem auto' }}
                    />
                  ) : (
                    <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto', border: '1px solid #dbeafe', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)' }}>
                      <Store size={22} />
                    </div>
                  )}
                  <h2 style={{ fontSize: 'clamp(1.2rem, 5vw, 1.35rem)', fontWeight: 800, color: '#0f172a', margin: '0 0 0.25rem 0', letterSpacing: '-0.02em' }}>
                    Buat Katalog Bisnis
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '0.78rem', margin: 0, lineHeight: 1.45 }}>
                    Katalog online &amp; biolink terhubung langsung ke WhatsApp
                  </p>
                </div>

                {/* 3-Step Progress Indicator Clean Mobile */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem', padding: '0 0.1rem' }}>
                    <span style={{ fontSize: 'clamp(0.66rem, 2.8vw, 0.72rem)', fontWeight: registerStep >= 1 ? 800 : 600, color: registerStep >= 1 ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
                      <span style={{ width: '20px', height: '20px', flexShrink: 0, borderRadius: '50%', backgroundColor: registerStep >= 1 ? '#2563eb' : '#f1f5f9', color: registerStep >= 1 ? '#ffffff' : '#475569', border: registerStep >= 1 ? 'none' : '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800 }}>1</span>
                      Akun
                    </span>
                    <span style={{ fontSize: 'clamp(0.66rem, 2.8vw, 0.72rem)', fontWeight: registerStep >= 2 ? 800 : 600, color: registerStep >= 2 ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
                      <span style={{ width: '20px', height: '20px', flexShrink: 0, borderRadius: '50%', backgroundColor: registerStep >= 2 ? '#2563eb' : '#f1f5f9', color: registerStep >= 2 ? '#ffffff' : '#475569', border: registerStep >= 2 ? 'none' : '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800 }}>2</span>
                      Profil Toko
                    </span>
                    <span style={{ fontSize: 'clamp(0.66rem, 2.8vw, 0.72rem)', fontWeight: registerStep === 3 ? 800 : 600, color: registerStep === 3 ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap' }}>
                      <span style={{ width: '20px', height: '20px', flexShrink: 0, borderRadius: '50%', backgroundColor: registerStep === 3 ? '#2563eb' : '#f1f5f9', color: registerStep === 3 ? '#ffffff' : '#475569', border: registerStep === 3 ? 'none' : '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800 }}>3</span>
                      Pilih Paket
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '4px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: registerStep === 1 ? '33.3%' : registerStep === 2 ? '66.6%' : '100%', height: '100%', backgroundColor: '#2563eb', borderRadius: '999px', transition: 'all 0.3s ease-in-out' }} />
                  </div>
                </div>

                {registerError && !fieldErrors.email && (
                  <div
                    id="register-error-banner-mobile"
                    role="alert"
                    style={{
                      marginBottom: '1rem',
                      fontSize: '0.76rem',
                      borderRadius: '0.75rem',
                      padding: '0.75rem 0.85rem',
                      backgroundColor: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#b91c1c',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      lineHeight: 1.4,
                      fontWeight: 600
                    }}
                  >
                    <AlertTriangle size={16} style={{ color: '#b91c1c', flexShrink: 0, marginTop: '0.1rem' }} />
                    <div style={{ flex: 1 }}>{registerError}</div>
                  </div>
                )}

                {/* STEP 1: Account & Email / Google SSO Mobile (berubah inline menjadi verifikasi OTP untuk email manual) */}
                {registerStep === 1 && (showRegOTPModal && regOtpNextAction === 'step2' ? (
                  <SharedRegistrationOtpPanel
                    mode="inline"
                    device="mobile"
                    email={registerForm.email}
                    recipientName={registerForm.name}
                    apiBase={API_BASE}
                    initialCooldown={regOTPCooldown}
                    initialNotice={regOtpNotice}
                    submitLabel="Verifikasi & Lanjutkan"
                    cancelLabel="Ubah Email"
                    onCancel={() => {
                      setShowRegOTPModal(false);
                      setRegOtpNotice(null);
                      setTimeout(() => {
                        const el = document.getElementById('mobile-register-email-input');
                        if (el) el.focus();
                      }, 50);
                    }}
                    onVerified={(verifiedToken) => {
                      setStoredRegistrationToken(registerForm.email, verifiedToken);
                      setVerificationToken(verifiedToken);
                      setShowRegOTPModal(false);
                      setRegOtpNotice(null);
                      showToast?.('Email berhasil diverifikasi!');
                      goToRegisterStep(2);
                    }}
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {/* Google SSO Register Button Mobile */}
                    <button
                      type="button"
                      onClick={handleGoogleSSO}
                      style={{
                        width: '100%',
                        minHeight: '44px',
                        padding: '0.7rem 1rem',
                        borderRadius: '0.75rem',
                        backgroundColor: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        color: '#1e293b',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.65rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxSizing: 'border-box',
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Daftar dengan Google</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
                      <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU DAFTAR MANUAL</span>
                      <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
                    </div>

                    <form
                      noValidate
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!validateStep1()) {
                          setRegisterError(null);
                          return;
                        }
                        setRegisterLoading(true);
                        setRegisterError(null);
                        try {
                          const checkRes = await fetch(`${API_BASE}/auth/check-email`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: registerForm.email.trim().toLowerCase() })
                          });
                          const checkData = await checkRes.json();
                          if (!checkData.available) {
                            const errMsg = checkData.message || 'Alamat email ini sudah terdaftar dalam sistem. Silakan gunakan alamat email lain atau masuk ke akun yang sudah terdaftar.';
                            setFieldErrors((prev: any) => ({ ...prev, email: errMsg }));
                            setRegisterError(null);
                            setTimeout(() => {
                              const el = document.getElementById('mobile-register-email-input');
                              if (el) {
                                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                el.focus();
                              }
                            }, 50);
                            return;
                          }
                          setRegisterError(null);
                          setFieldErrors({});
                          persistSafeRegistrationDraft(registerForm);
                          const existingVerifiedToken = getStoredRegistrationToken(registerForm.email);
                          if (registerForm.google_id || existingVerifiedToken) {
                            if (existingVerifiedToken) setVerificationToken(existingVerifiedToken);
                            goToRegisterStep(2);
                            return;
                          }
                          const remainingCooldown = getOtpResendCooldownSeconds(registerForm.email);
                          if (remainingCooldown > 0) {
                            setRegOtpNotice('Kode verifikasi sebelumnya masih aktif untuk alamat email ini. Masukkan kode 6 digit atau tunggu hitung mundur untuk mengirim ulang.');
                            setRegOTPCooldown(remainingCooldown);
                            setRegOtpNextAction('step2');
                            setShowRegOTPModal(true);
                            return;
                          }
                          const otpRes = await sendRegistrationOtpApi(API_BASE, registerForm.email, registerForm.name);
                          if (!otpRes.ok && otpRes.status !== 429) {
                            setRegisterError(otpRes.message);
                            return;
                          }
                          setRegOtpNotice(otpRes.status === 429 ? otpRes.message : null);
                          setRegOTPCooldown(otpRes.ok ? (getOtpResendCooldownSeconds(registerForm.email) || 60) : (getOtpResendCooldownSeconds(registerForm.email) || 30));
                          setRegOtpNextAction('step2');
                          setShowRegOTPModal(true);
                        } catch {
                          setRegisterError('Gagal memverifikasi ketersediaan alamat email. Periksa koneksi internet Anda.');
                        } finally {
                          setRegisterLoading(false);
                        }
                      }}
                      style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
                    >
                      <div>
                        <label htmlFor="mobile-register-name-input" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>Nama Lengkap Pemilik *</label>
                        <input
                          id="mobile-register-name-input"
                          type="text"
                          autoComplete="name"
                          placeholder="Contoh: Budi Santoso"
                          value={registerForm.name}
                          onChange={(e) => {
                            setRegisterForm({ ...registerForm, name: e.target.value });
                            if (fieldErrors.name) setFieldErrors((prev: any) => ({ ...prev, name: '' }));
                          }}
                          style={{
                            width: '100%',
                            minHeight: '46px',
                            padding: '0.75rem 0.9rem',
                            borderRadius: '0.75rem',
                            border: fieldErrors.name ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#0f172a',
                            fontSize: '0.88rem',
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                        {fieldErrors.name && (
                          <div style={{ fontSize: '0.72rem', color: '#b91c1c', marginTop: '0.3rem', fontWeight: 600 }}>{fieldErrors.name}</div>
                        )}
                      </div>

                      <div>
                        <label htmlFor="mobile-register-email-input" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>Email *</label>
                        <input
                          type="email"
                          id="mobile-register-email-input"
                          autoComplete="email"
                          placeholder="nama@domain.com"
                          value={registerForm.email}
                          onChange={(e) => {
                            const nextEmail = e.target.value;
                            const hadGoogle = Boolean(registerForm.google_id || registerForm.google_registration_token);
                            const nextForm = hadGoogle
                              ? stripGoogleRegistrationFields({ ...registerForm, email: nextEmail })
                              : { ...registerForm, email: nextEmail };
                            setRegisterForm(nextForm);
                            if (hadGoogle) {
                              clearEphemeralRegistrationCredentials();
                              clearStoredRegistrationToken();
                              clearStorelessGoogleLocalSession();
                              clearGoogleRegistrationOnServer(API_BASE);
                            }
                            if (verificationToken && normalizeRegEmail(nextEmail) !== normalizeRegEmail(registerForm.email)) {
                              setVerificationToken(null);
                            }
                            if (fieldErrors.email) setFieldErrors((prev: any) => ({ ...prev, email: '' }));
                          }}
                          style={{
                            width: '100%',
                            minHeight: '46px',
                            padding: '0.75rem 0.9rem',
                            borderRadius: '0.75rem',
                            border: fieldErrors.email ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                            boxShadow: fieldErrors.email ? '0 0 0 3px rgba(220, 38, 38, 0.1)' : 'none',
                            backgroundColor: '#ffffff',
                            color: '#0f172a',
                            fontSize: '0.88rem',
                            outline: 'none',
                            boxSizing: 'border-box',
                            transition: 'all 0.15s ease'
                          }}
                        />
                        {fieldErrors.email && (
                          <div style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.4rem',
                            marginTop: '0.4rem',
                            padding: '0.55rem 0.75rem',
                            borderRadius: '0.55rem',
                            backgroundColor: '#fef2f2',
                            border: '1px solid #fee2e2',
                            color: '#b91c1c',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            lineHeight: 1.45,
                            animation: 'fadeIn 0.2s ease-in-out'
                          }}>
                            <AlertCircle size={14} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
                            <div style={{ flex: 1 }}>
                              <div>{fieldErrors.email}</div>
                              {fieldErrors.email.toLowerCase().includes('sudah terdaftar') && (
                                <div style={{ marginTop: '0.4rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const prefillEmail = registerForm.email.trim();
                                      resetRegisterFormState();
                                      setLoginForm((prev: any) => ({ ...prev, email: prefillEmail }));
                                      setPortalTab('login');
                                      window.history.pushState({ tab: 'login' }, '', '/login');
                                      window.scrollTo({ top: 0, behavior: 'instant' });
                                    }}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      minHeight: '44px',
                                      backgroundColor: '#ffffff',
                                      color: '#1d4ed8',
                                      border: '1px solid #bfdbfe',
                                      padding: '0.55rem 0.9rem',
                                      borderRadius: '0.55rem',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      boxShadow: '0 1px 2px rgba(37, 99, 235, 0.08)',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <span>Masuk ke Akun Anda</span>
                                    <ArrowRight size={13} style={{ color: '#2563eb' }} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <label htmlFor="mobile-register-password-input" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>Kata Sandi *</label>
                        <PasswordInput
                          id="mobile-register-password-input"
                          autoComplete="new-password"
                          placeholder="Minimal 10 karakter..."
                          value={registerForm.password}
                          onChange={(e) => {
                            const nextPassword = e.target.value;
                            const hadGoogle = Boolean(registerForm.google_id || registerForm.google_registration_token);
                            setRegisterForm(
                              hadGoogle
                                ? stripGoogleRegistrationFields({ ...registerForm, password: nextPassword })
                                : { ...registerForm, password: nextPassword }
                            );
                            if (hadGoogle) {
                              clearEphemeralRegistrationCredentials();
                              clearStorelessGoogleLocalSession();
                              clearGoogleRegistrationOnServer(API_BASE);
                            }
                            if (fieldErrors.password) setFieldErrors((prev: any) => ({ ...prev, password: '' }));
                          }}
                          style={{
                            width: '100%',
                            minHeight: '46px',
                            padding: '0.75rem 0.9rem',
                            borderRadius: '0.75rem',
                            border: fieldErrors.password ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#0f172a',
                            fontSize: '0.88rem',
                            outline: 'none',
                            boxSizing: 'border-box'
                          }}
                        />
                        {fieldErrors.password && (
                          <div style={{ fontSize: '0.72rem', color: '#b91c1c', marginTop: '0.3rem', fontWeight: 600 }}>{fieldErrors.password}</div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={registerLoading}
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.7rem 1rem',
                          justifyContent: 'center',
                          fontSize: '0.86rem',
                          marginTop: '0.35rem',
                          backgroundColor: registerLoading ? '#94a3b8' : '#2563eb',
                          color: '#ffffff',
                          fontWeight: 800,
                          border: 'none',
                          borderRadius: '0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          whiteSpace: 'nowrap',
                          boxSizing: 'border-box',
                          cursor: registerLoading ? 'not-allowed' : 'pointer',
                          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)'
                        }}
                      >
                        {registerLoading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" style={{ flexShrink: 0 }} />
                            <span>Memeriksa...</span>
                          </>
                        ) : (
                          <>
                            <span>Lanjut</span>
                            <ChevronRight size={15} style={{ flexShrink: 0 }} />
                          </>
                        )}
                      </button>
                      <RegistrationPolicies mobile interceptBack={setupModalBackInterceptor} loadReader={loadPolicyReader} />
                      <button
                        type="button"
                        style={{
                          width: '100%',
                          minHeight: '44px',
                          padding: '0.7rem 1rem',
                          justifyContent: 'center',
                          fontSize: '0.8rem',
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          color: '#475569',
                          fontWeight: 700,
                          borderRadius: '0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          whiteSpace: 'nowrap',
                          boxSizing: 'border-box',
                          cursor: 'pointer'
                        }}
                        onClick={() => {
                          resetRegisterFormState();
                          setPortalTab('home');
                        }}
                      >
                        <Home size={15} style={{ flexShrink: 0 }} />
                        <span>Kembali ke Beranda</span>
                      </button>
                    </form>
                  </div>
                ))}

                {/* STEP 2: Store Information Mobile */}
                {registerStep === 2 && (
                  <form
                    noValidate
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!validateStep2()) {
                        setRegisterError(null);
                        return;
                      }

                      setRegisterLoading(true);
                      setRegisterError(null);
                      try {
                        const res = await fetch(`${API_BASE}/check-slug/${registerForm.store_slug.toLowerCase()}`);
                        const data = await res.json();
                        if (!data.available) {
                          const errMsg = `Link username "${registerForm.store_slug}" sudah digunakan. Silakan pilih username lain.`;
                          setRegisterError(errMsg);
                          setFieldErrors((prev: any) => ({ ...prev, store_slug: errMsg }));
                          setSlugStatus({ available: false, message: errMsg });
                          return;
                        }
                        setRegisterError(null);
                        setFieldErrors({});
                        persistSafeRegistrationDraft(registerForm);
                        goToRegisterStep(3);
                      } catch {
                        setRegisterError('Gagal memeriksa ketersediaan username. Silakan coba lagi.');
                      } finally {
                        setRegisterLoading(false);
                      }
                    }}
                    style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
                  >
                    <div data-field-key="mobile_register_store_name">
                      <label htmlFor="mobile-register-store-name-input" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>Nama Katalog / Usaha *</label>
                      <input
                        id="mobile-register-store-name-input"
                        type="text"
                        autoComplete="organization"
                        placeholder="Contoh: Kopi Senja Roastery"
                        value={registerForm.store_name}
                        onChange={(e) => {
                          setRegisterForm({ ...registerForm, store_name: e.target.value });
                          if (fieldErrors.store_name) setFieldErrors((prev: any) => ({ ...prev, store_name: '' }));
                        }}
                        style={{
                          width: '100%',
                          minHeight: '46px',
                          padding: '0.75rem 0.9rem',
                          borderRadius: '0.75rem',
                          border: fieldErrors.store_name ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontSize: '0.88rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                      {fieldErrors.store_name && (
                        <div style={{ fontSize: '0.72rem', color: '#b91c1c', marginTop: '0.3rem', fontWeight: 600 }}>{fieldErrors.store_name}</div>
                      )}
                    </div>

                    <div data-field-key="mobile_register_store_slug">
                      <label htmlFor="mobile-register-store-slug-input" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>Link Tautan Katalog (ID Unik) *</label>
                      <div style={{
                        display: 'flex',
                        alignItems: 'stretch',
                        width: '100%',
                        maxWidth: '100%',
                        boxSizing: 'border-box',
                        borderRadius: '0.75rem',
                        overflow: 'hidden',
                        backgroundColor: '#ffffff',
                        border: fieldErrors.store_slug ? '1.5px solid #dc2626' : (slugStatus ? (slugStatus.available ? '1.5px solid #15803d' : '1.5px solid #dc2626') : '1.5px solid #cbd5e1')
                      }}>
                        <span style={{
                          flexShrink: 0,
                          whiteSpace: 'nowrap',
                          padding: '0.7rem 0.65rem',
                          background: '#f8fafc',
                          borderRight: '1px solid #e2e8f0',
                          fontSize: '0.78rem',
                          color: '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          fontWeight: 700,
                          userSelect: 'none',
                          fontFamily: 'monospace'
                        }}>
                          catavor.com/
                        </span>
                        <input
                          id="mobile-register-store-slug-input"
                          type="text"
                          autoComplete="off"
                          placeholder="toko-saya"
                          value={registerForm.store_slug}
                          onChange={(e) => {
                            setRegisterForm({ ...registerForm, store_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') });
                            if (fieldErrors.store_slug) setFieldErrors((prev: any) => ({ ...prev, store_slug: '' }));
                          }}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            width: '100%',
                            minHeight: '46px',
                            padding: '0.7rem 0.75rem',
                            border: 'none',
                            backgroundColor: 'transparent',
                            color: '#0f172a',
                            fontSize: '0.86rem',
                            outline: 'none',
                            fontFamily: 'monospace',
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>
                      {slugChecking && (
                        <div style={{ fontSize: '0.72rem', color: '#1d4ed8', marginTop: '0.3rem', fontWeight: 600, overflowWrap: 'anywhere' }}>Memeriksa ketersediaan username...</div>
                      )}
                      {!slugChecking && slugStatus && (
                        <div style={{ fontSize: '0.72rem', color: slugStatus.available ? '#15803d' : '#b91c1c', marginTop: '0.3rem', fontWeight: 600, overflowWrap: 'anywhere' }}>
                          {slugStatus.message}
                        </div>
                      )}
                      {!slugChecking && !slugStatus && fieldErrors.store_slug && (
                        <div style={{ fontSize: '0.72rem', color: '#b91c1c', marginTop: '0.3rem', fontWeight: 600 }}>
                          {fieldErrors.store_slug}
                        </div>
                      )}
                      <p style={{ fontSize: '0.71rem', color: '#64748b', margin: '0.35rem 0 0 0', lineHeight: 1.45 }}>
                        Tautan publik resmi katalog Anda (huruf kecil, angka, dan tanda hubung). Masih dapat diubah kapan saja nanti di Pengaturan Katalog.
                      </p>
                    </div>

                    <StoreWhatsAppField
                      id="mobile-register-whatsapp"
                      dataFieldKey="mobile_register_whatsapp_number"
                      surface="light"
                      compact
                      value={registerForm.whatsapp_number || ''}
                      onChange={(nextVal) => {
                        setRegisterForm({ ...registerForm, whatsapp_number: nextVal });
                        if (fieldErrors.whatsapp_number) setFieldErrors((prev: any) => ({ ...prev, whatsapp_number: '' }));
                      }}
                      error={fieldErrors.whatsapp_number}
                      disabled={registerLoading}
                      enterKeyHint="next"
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.35rem', width: '100%', boxSizing: 'border-box' }}>
                      <button
                        type="button"
                        style={{
                          flexShrink: 0,
                          minHeight: '44px',
                          padding: '0.65rem 0.9rem',
                          fontSize: '0.82rem',
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          color: '#475569',
                          fontWeight: 700,
                          borderRadius: '0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                          boxSizing: 'border-box',
                          cursor: 'pointer'
                        }}
                        onClick={() => goToRegisterStep(1)}
                      >
                        <ChevronLeft size={15} style={{ flexShrink: 0 }} />
                        <span>Kembali</span>
                      </button>
                      <button
                        type="submit"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          minHeight: '44px',
                          padding: '0.65rem 0.95rem',
                          justifyContent: 'center',
                          fontSize: '0.84rem',
                          backgroundColor: '#2563eb',
                          color: '#ffffff',
                          fontWeight: 800,
                          border: 'none',
                          borderRadius: '0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          whiteSpace: 'nowrap',
                          boxSizing: 'border-box',
                          cursor: registerLoading ? 'not-allowed' : 'pointer',
                          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)'
                        }}
                        disabled={registerLoading}
                      >
                        <span>{registerLoading ? 'Memeriksa...' : 'Pilih Paket'}</span>
                        <ChevronRight size={15} style={{ flexShrink: 0 }} />
                      </button>
                    </div>
                  </form>
                )}

                {/* STEP 3: Plan Selection Mobile */}
                {registerStep === 3 && (
                  <form noValidate onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {/* Free Forever / Billing Cycle Pill Indicator Mobile */}
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      {registerPlan === 'free' ? (
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.35rem 0.85rem',
                          borderRadius: '999px',
                          backgroundColor: '#f0fdf4',
                          border: '1px solid #bbf7d0',
                          color: '#15803d',
                          fontSize: '0.74rem',
                          fontWeight: 700
                        }}>
                          <Check size={13} />
                          <span>Gratis selamanya · Tanpa kartu kredit</span>
                        </div>
                      ) : (
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.35rem 0.85rem',
                          borderRadius: '999px',
                          backgroundColor: '#eff6ff',
                          border: '1px solid #bfdbfe',
                          color: '#1d4ed8',
                          fontSize: '0.74rem',
                          fontWeight: 700
                        }}>
                          <Calendar size={13} />
                          <span>Periode Sewa: Bulanan (1 Bulan)</span>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {(() => {
                        const freeMeta: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find((p: any) => p.code === 'free') || {
                          code: 'free', name: 'Gratis (Free)', badge_label: 'Gratis', price_monthly: 0, max_items: 15, storage_limit_bytes: 100 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: false, has_verified_badge: false, has_priority_search: false, has_priority_support: false
                        };
                        const starterMeta: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find((p: any) => p.code === 'pro_starter') || {
                          code: 'pro_starter', name: 'Pro Starter', badge_label: 'POPULER', price_monthly: 30000, max_items: 150, storage_limit_bytes: 2 * 1024 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: false, has_verified_badge: true, has_priority_search: true, has_priority_support: false
                        };
                        const bizMeta: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find((p: any) => p.code === 'pro_business') || {
                          code: 'pro_business', name: 'Pro Bisnis', badge_label: 'PRO BISNIS', price_monthly: 129000, max_items: -1, storage_limit_bytes: 10 * 1024 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: true, has_verified_badge: true, has_priority_search: true, has_priority_support: true
                        };
                        const freePricing = resolvePlanPricing(freeMeta);
                        const starterPricing = resolvePlanPricing(starterMeta);
                        const bizPricing = resolvePlanPricing(bizMeta);
                        const freeHL = resolvePlanHighlight(freeMeta);
                        const starterHL = resolvePlanHighlight(starterMeta);
                        const bizHL = resolvePlanHighlight(bizMeta);
                        const freeSummary = getPlanFeaturesList(freeMeta).filter(f => f.included).slice(0, 4);
                        const starterSummary = getPlanFeaturesList(starterMeta).filter(f => f.included).slice(0, 4);
                        const bizSummary = getPlanFeaturesList(bizMeta).filter(f => f.included).slice(0, 4);
                        return (
                          <>
                      {/* Free Plan Card Mobile */}
                      <div
                        onClick={() => setRegisterPlan('free')}
                        data-plan-code="free"
                        data-highlighted={freeHL.isHighlighted ? 'true' : 'false'}
                        style={{
                          padding: '0.95rem 1.05rem',
                          borderRadius: '0.85rem',
                          border: registerPlan === 'free' ? '2px solid #15803d' : freeHL.borderStyle,
                          backgroundColor: registerPlan === 'free' ? '#f0fdf4' : freeHL.surfaceBg,
                          cursor: 'pointer',
                          position: 'relative',
                          transition: 'all 0.15s ease',
                          boxShadow: registerPlan === 'free' ? '0 4px 15px rgba(21, 128, 61, 0.08)' : freeHL.glowShadow,
                          boxSizing: 'border-box'
                        }}
                      >
                        {freeHL.isHighlighted && (
                          <div style={{ position: 'absolute', top: '-9px', right: '12px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: freeHL.badgeBg, color: freeHL.badgeTextColor, fontSize: '0.6rem', fontWeight: 800, padding: '0.12rem 0.5rem', borderRadius: '999px', textTransform: 'uppercase' }}>
                              <Star size={10} /> {freeHL.badgeText}
                            </span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <div style={{ width: '16px', height: '16px', flexShrink: 0, borderRadius: '50%', border: registerPlan === 'free' ? '5px solid #15803d' : '2px solid #94a3b8', backgroundColor: '#ffffff' }} />
                            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: registerPlan === 'free' ? '#15803d' : (freeHL.isHighlighted ? freeHL.accentColor : '#0f172a') }}>{freeMeta.name || 'Gratis (Free)'}</span>
                          </div>
                          <PlanPriceDisplay
                            plan={freeMeta}
                            accentColor="#15803d"
                            priceColor="#0f172a"
                            mutedColor="#64748b"
                            size="sm"
                            periodLabel={freePricing.effectivePrice > 0 ? '/bln' : '/selamanya'}
                            freeLabel="Rp 0"
                          />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '0.25rem 0.5rem', paddingLeft: '1.25rem' }}>
                          {freeSummary.map((feat, idx) => (
                            <div key={idx} style={{ fontSize: '0.72rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Check size={13} style={{ color: '#15803d', flexShrink: 0 }} /> {feat.label}
                            </div>
                          ))}
                        </div>
                        <div style={{ marginTop: '0.45rem', paddingLeft: '1.25rem', fontSize: '0.68rem', fontWeight: 600, color: '#15803d' }}>
                          Gratis selamanya · Tanpa kartu kredit
                        </div>
                      </div>

                      {/* Pro Starter Plan Card Mobile */}
                      <div
                        onClick={() => setRegisterPlan('pro_starter')}
                        data-plan-code="pro_starter"
                        data-highlighted={starterHL.isHighlighted ? 'true' : 'false'}
                        style={{
                          padding: '0.95rem 1.05rem',
                          borderRadius: '0.85rem',
                          border: registerPlan === 'pro_starter' ? '2px solid #0369a1' : starterHL.borderStyle,
                          backgroundColor: registerPlan === 'pro_starter' ? '#f0f9ff' : starterHL.surfaceBg,
                          cursor: 'pointer',
                          position: 'relative',
                          transition: 'all 0.15s ease',
                          boxShadow: registerPlan === 'pro_starter' ? '0 4px 15px rgba(3, 105, 161, 0.08)' : starterHL.glowShadow,
                          boxSizing: 'border-box'
                        }}
                      >
                        {(starterHL.isHighlighted || Boolean(starterMeta.badge_label)) && (
                          <div style={{ position: 'absolute', top: '-9px', right: '12px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: starterHL.isHighlighted ? starterHL.badgeBg : '#f1f5f9', color: starterHL.isHighlighted ? starterHL.badgeTextColor : '#475569', border: starterHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.6rem', fontWeight: 800, padding: '0.12rem 0.5rem', borderRadius: '999px', textTransform: 'uppercase' }}>
                              <Zap size={10} /> {starterHL.isHighlighted ? starterHL.badgeText : starterMeta.badge_label}
                            </span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <div style={{ width: '16px', height: '16px', flexShrink: 0, borderRadius: '50%', border: registerPlan === 'pro_starter' ? '5px solid #0369a1' : '2px solid #94a3b8', backgroundColor: '#ffffff' }} />
                            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: registerPlan === 'pro_starter' ? '#0369a1' : '#0f172a' }}>{starterMeta.name || 'Pro Starter'}</span>
                          </div>
                          <PlanPriceDisplay
                            plan={starterMeta}
                            accentColor="#0369a1"
                            priceColor="#0f172a"
                            mutedColor="#64748b"
                            size="sm"
                            periodLabel={starterPricing.effectivePrice > 0 ? '/bln' : ''}
                          />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '0.25rem 0.5rem', paddingLeft: '1.25rem' }}>
                          {starterSummary.map((feat, idx) => (
                            <div key={idx} style={{ fontSize: '0.72rem', color: '#334155', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Check size={13} style={{ color: '#0369a1', flexShrink: 0 }} /> {feat.label}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Pro Business Plan Card Mobile */}
                      <div
                        onClick={() => setRegisterPlan('pro_business')}
                        data-plan-code="pro_business"
                        data-highlighted={bizHL.isHighlighted ? 'true' : 'false'}
                        style={{
                          padding: '0.95rem 1.05rem',
                          borderRadius: '0.85rem',
                          border: registerPlan === 'pro_business' ? '2px solid #b45309' : bizHL.borderStyle,
                          backgroundColor: registerPlan === 'pro_business' ? '#fffbeb' : bizHL.surfaceBg,
                          cursor: 'pointer',
                          position: 'relative',
                          transition: 'all 0.15s ease',
                          boxShadow: registerPlan === 'pro_business' ? '0 4px 15px rgba(180, 83, 9, 0.08)' : bizHL.glowShadow,
                          boxSizing: 'border-box'
                        }}
                      >
                        {(bizHL.isHighlighted || Boolean(bizMeta.badge_label)) && (
                          <div style={{ position: 'absolute', top: '-9px', right: '12px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: bizHL.isHighlighted ? bizHL.badgeBg : '#f1f5f9', color: bizHL.isHighlighted ? bizHL.badgeTextColor : '#475569', border: bizHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.6rem', fontWeight: 800, padding: '0.12rem 0.5rem', borderRadius: '999px', textTransform: 'uppercase' }}>
                              <Crown size={10} /> {bizHL.isHighlighted ? bizHL.badgeText : bizMeta.badge_label}
                            </span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <div style={{ width: '16px', height: '16px', flexShrink: 0, borderRadius: '50%', border: registerPlan === 'pro_business' ? '5px solid #b45309' : '2px solid #94a3b8', backgroundColor: '#ffffff' }} />
                            <span style={{ fontSize: '0.88rem', fontWeight: 800, color: registerPlan === 'pro_business' ? '#b45309' : '#0f172a' }}>{bizMeta.name || 'Pro Bisnis'}</span>
                          </div>
                          <PlanPriceDisplay
                            plan={bizMeta}
                            accentColor="#b45309"
                            priceColor="#0f172a"
                            mutedColor="#64748b"
                            size="sm"
                            periodLabel={bizPricing.effectivePrice > 0 ? '/bln' : ''}
                          />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '0.25rem 0.5rem', paddingLeft: '1.25rem' }}>
                          {bizSummary.map((feat, idx) => (
                            <div key={idx} style={{ fontSize: '0.72rem', color: '#334155', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Check size={13} style={{ color: '#b45309', flexShrink: 0 }} /> {feat.label}
                            </div>
                          ))}
                        </div>
                      </div>
                          </>
                        );
                      })()}
                    </div>

                    <div style={{ margin: '0.45rem 0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.6rem',
                        fontSize: '0.78rem',
                        color: agreeTermsError && !agreeTerms ? '#991b1b' : '#334155',
                        lineHeight: 1.45,
                        backgroundColor: agreeTermsError && !agreeTerms ? '#fef2f2' : '#f8fafc',
                        padding: '0.75rem 0.85rem',
                        borderRadius: '0.75rem',
                        border: agreeTermsError && !agreeTerms ? '1.5px solid #ef4444' : '1px solid #e2e8f0',
                        boxShadow: agreeTermsError && !agreeTerms ? '0 0 0 3px rgba(239, 68, 68, 0.12)' : 'none',
                        transition: 'all 0.2s ease'
                      }}>
                        <input
                          type="checkbox"
                          aria-label="Saya menyetujui Syarat & Ketentuan dan Kebijakan Privasi Catavor"
                          id="mobile-register-agree"
                          checked={agreeTerms}
                          onChange={(e) => { setAgreeTerms(e.target.checked); if (e.target.checked) setAgreeTermsError(false); }}
                          style={{ marginTop: '0.15rem', accentColor: '#2563eb', cursor: 'pointer', flexShrink: 0, width: '18px', height: '18px' }}
                        />
                        <RegistrationPolicies mobile interceptBack={setupModalBackInterceptor} loadReader={loadPolicyReader} agreementFor="mobile-register-agree" />
                      </div>
                      {agreeTermsError && !agreeTerms && (
                        <div role="alert" style={{
                          fontSize: '0.74rem',
                          color: '#b91c1c',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontWeight: 700,
                          padding: '0.35rem 0.6rem',
                          borderRadius: '0.5rem',
                          backgroundColor: '#fef2f2',
                          border: '1px solid #fee2e2'
                        }}>
                          <AlertCircle size={14} style={{ color: '#b91c1c', flexShrink: 0 }} />
                          <span>Harap centang persetujuan di atas untuk melanjutkan ke pembayaran.</span>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.35rem', width: '100%', boxSizing: 'border-box' }}>
                      <button
                        type="button"
                        style={{
                          flexShrink: 0,
                          minHeight: '44px',
                          padding: '0.65rem 0.9rem',
                          fontSize: '0.82rem',
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #cbd5e1',
                          color: '#475569',
                          fontWeight: 700,
                          borderRadius: '0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap',
                          boxSizing: 'border-box',
                          cursor: 'pointer'
                        }}
                        onClick={() => goToRegisterStep(2)}
                      >
                        <ChevronLeft size={15} style={{ flexShrink: 0 }} />
                        <span>Kembali</span>
                      </button>
                      <button
                        type="submit"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          minHeight: '44px',
                          padding: '0.65rem 0.95rem',
                          justifyContent: 'center',
                          fontSize: '0.84rem',
                          backgroundColor: '#2563eb',
                          color: '#ffffff',
                          fontWeight: 800,
                          border: 'none',
                          borderRadius: '0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          whiteSpace: 'nowrap',
                          boxSizing: 'border-box',
                          cursor: registerLoading ? 'not-allowed' : 'pointer',
                          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)'
                        }}
                        disabled={registerLoading}
                      >
                        <span>
                          {registerLoading
                            ? 'Memproses...'
                            : (registerPlan === 'free' ? 'Buat Katalog' : 'Lanjut Bayar')}
                        </span>
                        <CheckCircle size={15} style={{ flexShrink: 0 }} />
                      </button>
                    </div>
                  </form>
                )}

                <div style={{ textAlign: 'center', marginTop: '0.9rem', fontSize: '0.78rem', color: '#475569' }}>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      minHeight: '44px',
                      padding: '0 0.35rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      color: '#1d4ed8',
                      cursor: 'pointer',
                      fontWeight: 800,
                      fontSize: 'inherit'
                    }}
                    onClick={() => {
                      resetRegisterFormState();
                      setPortalTab('login');
                    }}
                  >
                    Masuk Admin
                  </button>
                </div>
              </div>
            </div>
          )}
    </>
  );
};

export default MobileRegisterWizardView;

const loadPolicyReader = () => import('../../utils/policyShared');
