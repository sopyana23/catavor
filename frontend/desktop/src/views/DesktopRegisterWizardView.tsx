import { PasswordInput } from '../../../shared/auth/PasswordInput';
import React from 'react';
import {
  clearEphemeralRegistrationCredentials,
  clearGoogleRegistrationOnServer,
  clearStorelessGoogleLocalSession,
  persistSafeRegistrationDraft,
  stripGoogleRegistrationFields,
} from '../../../shared/auth/ephemeralRegistrationCredentials';
import {
  clearStoredRegistrationToken,
  getOtpResendCooldownSeconds,
  getStoredRegistrationToken,
  normalizeRegEmail,
  sendRegistrationOtpApi,
  setStoredRegistrationToken,
} from '../../../shared/auth/registrationOtp';
import { SharedRegistrationOtpPanel } from '../../../shared/auth/SharedRegistrationOtpPanel';
import { type DynamicSubscriptionPlan, getPlanFeaturesList, resolvePlanHighlight, resolvePlanPricing } from '../../../shared/subscription/planHelpers';
import { PlanPriceDisplay } from '../../../shared/subscription/PlanPricingBadge';
import { StoreWhatsAppField } from '../../../shared/whatsapp/StoreWhatsAppField';
import { API_BASE } from '../utils/apiClient';
import { AlertCircle, AlertTriangle, ArrowRight, Calendar, Check, CheckCircle, ChevronLeft, ChevronRight, Crown, Home, Loader2, Sparkles, Star, Store, Zap } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopRegisterWizardViewProps {
  agreeTerms: any;
  agreeTermsError: any;
  dynamicPlatformLightLogo: any;
  fieldErrors: any;
  goToRegisterStep: any;
  handleGoogleSSO: any;
  handleOpenPolicy: any;
  handleRegisterSubmit: any;
  platformBranding: any;
  regOTPCooldown: number;
  regOtpNextAction: 'step2' | 'free_submit';
  regOtpNotice: string | null;
  registerError: any;
  registerForm: any;
  registerLoading: any;
  registerPlan: any;
  registerStep: any;
  resetRegisterFormState: any;
  setActivePolicyModal: FlexibleSetter;
  setAgreeTerms: FlexibleSetter;
  setAgreeTermsError: FlexibleSetter;
  setFieldErrors: FlexibleSetter;
  setLoginForm: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  setRegOTPCooldown: FlexibleSetter;
  setRegOtpNextAction: FlexibleSetter;
  setRegOtpNotice: FlexibleSetter;
  setRegisterError: FlexibleSetter;
  setRegisterForm: FlexibleSetter;
  setRegisterLoading: FlexibleSetter;
  setRegisterPlan: FlexibleSetter;
  setShowRegOTPModal: FlexibleSetter;
  setSlugStatus: FlexibleSetter;
  setVerificationToken: FlexibleSetter;
  showRegOTPModal: boolean;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  slugChecking: any;
  slugStatus: any;
  subscriptionPlans: any[];
  validateStep1: any;
  validateStep2: any;
  verificationToken: any;
}

export const DesktopRegisterWizardView: React.FC<DesktopRegisterWizardViewProps> = ({
  agreeTerms,
  agreeTermsError,
  dynamicPlatformLightLogo,
  fieldErrors,
  goToRegisterStep,
  handleGoogleSSO,
  handleOpenPolicy,
  handleRegisterSubmit,
  platformBranding,
  regOTPCooldown,
  regOtpNextAction,
  regOtpNotice,
  registerError,
  registerForm,
  registerLoading,
  registerPlan,
  registerStep,
  resetRegisterFormState,
  setActivePolicyModal,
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
  verificationToken
}) => {
  return (
    (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem 1.5rem', minHeight: 'calc(100vh - 120px)', alignItems: 'center' }}>
            <div style={{ width: '100%', maxWidth: '520px', padding: '2.5rem 2.25rem', borderRadius: '1.25rem', background: '#ffffff', border: '1px solid #e2e8f0', boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.1), 0 0 1px rgba(15, 23, 42, 0.08)' }} className="animate-fade-in">
              {/* Header Branding */}
              <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
                {dynamicPlatformLightLogo ? (
                  <img
                    src={dynamicPlatformLightLogo}
                    alt={platformBranding.siteTitle || 'Catavor'}
                    style={{ height: '46px', maxWidth: '200px', objectFit: 'contain', display: 'block', margin: '0 auto 0.85rem auto' }}
                  />
                ) : (
                  <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#eff6ff', color: '#2563eb', border: '1px solid #dbeafe', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.85rem auto', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)' }}>
                    <Store size={22} />
                  </div>
                )}
                <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem 0', letterSpacing: '-0.02em' }}>
                  Buat Katalog Bisnis
                </h2>
                <p style={{ color: '#64748b', fontSize: '0.82rem', margin: 0, lineHeight: 1.45 }}>
                  Katalog online &amp; biolink profesional terhubung langsung ke WhatsApp
                </p>
              </div>

              {/* 3-Step Progress Indicator */}
              <div style={{ marginBottom: '1.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', padding: '0 0.15rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: registerStep >= 1 ? 800 : 600, color: registerStep >= 1 ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: registerStep >= 1 ? '#1d4ed8' : '#f1f5f9', color: registerStep >= 1 ? '#ffffff' : '#475569', border: registerStep >= 1 ? 'none' : '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800 }}>1</span>
                    Akun Pengelola
                  </span>
                  <span style={{ fontSize: '0.74rem', fontWeight: registerStep >= 2 ? 800 : 600, color: registerStep >= 2 ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: registerStep >= 2 ? '#1d4ed8' : '#f1f5f9', color: registerStep >= 2 ? '#ffffff' : '#475569', border: registerStep >= 2 ? 'none' : '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800 }}>2</span>
                    Profil Toko
                  </span>
                  <span style={{ fontSize: '0.74rem', fontWeight: registerStep === 3 ? 800 : 600, color: registerStep === 3 ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: registerStep === 3 ? '#1d4ed8' : '#f1f5f9', color: registerStep === 3 ? '#ffffff' : '#475569', border: registerStep === 3 ? 'none' : '1px solid #cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800 }}>3</span>
                    Pilih Paket
                  </span>
                </div>
                <div style={{ width: '100%', height: '4px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: registerStep === 1 ? '33.3%' : registerStep === 2 ? '66.6%' : '100%', height: '100%', backgroundColor: '#2563eb', borderRadius: '999px', transition: 'all 0.3s ease-in-out' }} />
                </div>
              </div>

              {registerError && !fieldErrors.email && (
                <div 
                  id="register-error-banner"
                  style={{ 
                    marginBottom: '1.25rem', 
                    fontSize: '0.8rem', 
                    borderRadius: '0.75rem', 
                    padding: '0.85rem 1rem',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#b91c1c',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.65rem',
                    lineHeight: 1.45,
                    fontWeight: 600
                  }}
                >
                  <AlertTriangle size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: '0.1rem' }} />
                  <div style={{ flex: 1 }}>{registerError}</div>
                </div>
              )}

              {/* STEP 1: Identitas & Email / Google SSO (berubah inline menjadi verifikasi OTP untuk email manual) */}
              {registerStep === 1 && (showRegOTPModal && regOtpNextAction === 'step2' ? (
                <SharedRegistrationOtpPanel
                  mode="inline"
                  device="desktop"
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
                      const el = document.getElementById('register-email-input');
                      if (el) el.focus();
                    }, 50);
                  }}
                  onVerified={(verifiedToken) => {
                    setStoredRegistrationToken(registerForm.email, verifiedToken);
                    setVerificationToken(verifiedToken);
                    setShowRegOTPModal(false);
                    setRegOtpNotice(null);
                    showToast('Email berhasil diverifikasi!');
                    goToRegisterStep(2);
                  }}
                />
              ) : (
                <div>
                  {/* Google SSO Register Button */}
                  <button 
                    type="button" 
                    onClick={handleGoogleSSO}
                    style={{ 
                      width: '100%', 
                      padding: '0.75rem 1rem', 
                      borderRadius: '0.75rem', 
                      backgroundColor: '#ffffff', 
                      border: '1.5px solid #cbd5e1', 
                      color: '#1e293b', 
                      fontSize: '0.86rem', 
                      fontWeight: 700, 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      gap: '0.65rem', 
                      marginBottom: '1.25rem',
                      cursor: 'pointer',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>Daftar Cepat dengan Google</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1.25rem', gap: '0.75rem' }}>
                    <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
                    <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU DAFTAR MANUAL</span>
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
                          setFieldErrors(prev => ({ ...prev, email: errMsg }));
                          setRegisterError(null);
                          setTimeout(() => {
                            const el = document.getElementById('register-email-input');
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
                    style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
                  >
                    <div>
                      <label htmlFor="desktop-register-name" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem', display: 'block' }}>Nama Lengkap Pemilik *</label>
                      <input 
                        id="desktop-register-name"
                        type="text" 
                        autoComplete="name"
                        placeholder="Contoh: Dzikri Muhammad" 
                        value={registerForm.name} 
                        onChange={(e) => {
                          setRegisterForm({ ...registerForm, name: e.target.value });
                          if (fieldErrors.name) setFieldErrors(prev => ({ ...prev, name: '' }));
                        }}
                        style={{ width: '100%', borderRadius: '0.75rem', padding: '0.75rem 0.9rem', fontSize: '0.88rem', backgroundColor: '#ffffff', border: fieldErrors.name ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1', color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
                      />
                      {fieldErrors.name && (
                        <div style={{ fontSize: '0.74rem', color: '#dc2626', marginTop: '0.35rem', fontWeight: 600 }}>
                          {fieldErrors.name}
                        </div>
                      )}
                    </div>

                    <div>
                      <label htmlFor="register-email-input" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem', display: 'block' }}>Alamat Email *</label>
                      <input 
                        type="email" 
                        id="register-email-input"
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
                            setVerificationToken('');
                          }
                          if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: '' }));
                        }}
                        style={{
                          width: '100%',
                          borderRadius: '0.75rem',
                          padding: '0.75rem 0.9rem',
                          fontSize: '0.88rem',
                          backgroundColor: '#ffffff',
                          border: fieldErrors.email ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                          boxShadow: fieldErrors.email ? '0 0 0 3px rgba(220, 38, 38, 0.1)' : 'none',
                          color: '#0f172a',
                          outline: 'none',
                          boxSizing: 'border-box',
                          transition: 'all 0.15s ease'
                        }}
                      />
                      {fieldErrors.email && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.45rem',
                          marginTop: '0.45rem',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.65rem',
                          backgroundColor: '#fef2f2',
                          border: '1px solid #fee2e2',
                          color: '#b91c1c',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          lineHeight: 1.45,
                          animation: 'fadeIn 0.2s ease-in-out'
                        }}>
                          <AlertCircle size={15} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
                          <div style={{ flex: 1 }}>
                            <div>{fieldErrors.email}</div>
                            {fieldErrors.email.toLowerCase().includes('sudah terdaftar') && (
                              <div style={{ marginTop: '0.45rem' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const prefillEmail = registerForm.email.trim();
                                    resetRegisterFormState();
                                    setLoginForm(prev => ({ ...prev, email: prefillEmail }));
                                    setPortalTab('login');
                                    window.history.pushState({ tab: 'login' }, '', '/login');
                                    window.scrollTo({ top: 0, behavior: 'instant' });
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    backgroundColor: '#ffffff',
                                    color: '#2563eb',
                                    border: '1px solid #bfdbfe',
                                    padding: '0.4rem 0.8rem',
                                    borderRadius: '0.5rem',
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    boxShadow: '0 1px 2px rgba(37, 99, 235, 0.08)',
                                    transition: 'all 0.15s ease'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = '#eff6ff';
                                    e.currentTarget.style.borderColor = '#93c5fd';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = '#ffffff';
                                    e.currentTarget.style.borderColor = '#bfdbfe';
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
                      <label htmlFor="desktop-register-password" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem', display: 'block' }}>Kata Sandi Akun *</label>
                      <PasswordInput
                        id="desktop-register-password"
                        autoComplete="new-password"
                        placeholder="Minimal 10 karakter" 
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
                          if (fieldErrors.password) setFieldErrors(prev => ({ ...prev, password: '' }));
                        }}
                        style={{ width: '100%', borderRadius: '0.75rem', padding: '0.75rem 0.9rem', fontSize: '0.88rem', backgroundColor: '#ffffff', border: fieldErrors.password ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1', color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
                      />
                      {fieldErrors.password && (
                        <div style={{ fontSize: '0.74rem', color: '#dc2626', marginTop: '0.35rem', fontWeight: 600 }}>
                          {fieldErrors.password}
                        </div>
                      )}
                    </div>

                    <button 
                      type="submit" 
                      disabled={registerLoading}
                      style={{ 
                        width: '100%',
                        marginTop: '0.35rem', 
                        padding: '0.85rem', 
                        fontWeight: 800, 
                        fontSize: '0.88rem', 
                        borderRadius: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        backgroundColor: registerLoading ? '#94a3b8' : '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        cursor: registerLoading ? 'wait' : 'pointer',
                        boxShadow: registerLoading ? 'none' : '0 4px 14px rgba(37, 99, 235, 0.3)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {registerLoading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Memverifikasi Akun...</span>
                        </>
                      ) : (
                        <>
                          <span>Lanjut ke Informasi Usaha</span>
                          <ChevronRight size={16} />
                        </>
                      )}
                    </button>

                    <div style={{ textAlign: 'center', marginTop: '0.5rem', fontSize: '0.76rem', color: '#64748b', lineHeight: 1.5 }}>
                      Dengan mendaftar, Anda menyetujui{' '}
                      <button type="button" onClick={() => setActivePolicyModal('terms')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', fontWeight: 700, padding: 0 }}>
                        Syarat &amp; Ketentuan
                      </button>{' '}
                      dan{' '}
                      <button type="button" onClick={() => setActivePolicyModal('privacy')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', fontWeight: 700, padding: 0 }}>
                        Kebijakan Privasi
                      </button>{' '}
                      Catavor.
                    </div>
                    <button 
                      type="button" 
                      style={{ 
                        width: '100%',
                        padding: '0.75rem', 
                        fontWeight: 700, 
                        fontSize: '0.82rem', 
                        borderRadius: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        backgroundColor: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        color: '#475569',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onClick={() => {
                        resetRegisterFormState();
                        setPortalTab('home');
                      }}
                    >
                      <Home size={16} />
                      <span>Kembali ke Halaman Utama</span>
                    </button>
                  </form>
                </div>
              ))}

              {/* STEP 2: Store Information (Nama & Username Toko) */}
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
                        const errMsg = 'Link username toko sudah digunakan oleh toko lain. Silakan pilih username lain.';
                        setRegisterError(errMsg);
                        setFieldErrors(prev => ({ ...prev, store_slug: `Link username "${registerForm.store_slug}" sudah digunakan.` }));
                        setSlugStatus({ available: false, message: `Link username "${registerForm.store_slug}" sudah digunakan.` });
                        setTimeout(() => {
                          const el = document.getElementById('register-error-banner');
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 50);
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
                  style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
                >
                  {registerForm.email && (
                    <div style={{ padding: '0.65rem 0.9rem', borderRadius: '0.65rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '0.78rem', color: '#1d4ed8', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                      <Check size={14} style={{ color: '#2563eb' }} />
                      <span>Akun Terverifikasi: <strong>{registerForm.email}</strong></span>
                    </div>
                  )}

                  <div data-field-key="register_store_name">
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem', display: 'block' }}>Nama Katalog / Usaha *</label>
                    <input 
                      type="text" 
                      placeholder="Contoh: Kopi Senja Roastery" 
                      value={registerForm.store_name} 
                      onChange={(e) => {
                        setRegisterForm({ ...registerForm, store_name: e.target.value });
                        if (fieldErrors.store_name) setFieldErrors(prev => ({ ...prev, store_name: '' }));
                      }}
                      style={{ width: '100%', borderRadius: '0.75rem', padding: '0.75rem 0.9rem', fontSize: '0.88rem', backgroundColor: '#ffffff', border: fieldErrors.store_name ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1', color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
                    />
                    {fieldErrors.store_name && (
                      <div style={{ fontSize: '0.74rem', color: '#dc2626', marginTop: '0.35rem', fontWeight: 600 }}>
                        {fieldErrors.store_name}
                      </div>
                    )}
                  </div>

                  <div data-field-key="register_store_slug">
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem', display: 'block' }}>Link Tautan Katalog (ID Unik) *</label>
                    <div style={{ display: 'flex', alignItems: 'stretch' }}>
                      <span style={{
                        padding: '0.75rem 0.9rem',
                        background: '#f8fafc',
                        border: '1.5px solid #cbd5e1',
                        borderRight: 'none',
                        borderRadius: '0.75rem 0 0 0.75rem',
                        fontSize: '0.84rem',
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
                        type="text" 
                        placeholder="toko-saya" 
                        value={registerForm.store_slug} 
                        onChange={(e) => {
                          setRegisterForm({ ...registerForm, store_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') });
                          if (fieldErrors.store_slug) setFieldErrors(prev => ({ ...prev, store_slug: '' }));
                        }}
                        style={{
                          flex: 1,
                          padding: '0.75rem 0.9rem',
                          borderRadius: '0 0.75rem 0.75rem 0',
                          border: fieldErrors.store_slug ? '1.5px solid #dc2626' : (slugStatus ? (slugStatus.available ? '1.5px solid #16a34a' : '1.5px solid #dc2626') : '1.5px solid #cbd5e1'),
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontFamily: 'monospace',
                          fontSize: '0.88rem',
                          outline: 'none'
                        }}
                      />
                    </div>
                    {slugChecking && (
                      <div style={{ fontSize: '0.74rem', color: '#2563eb', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                        <Sparkles size={13} style={{ color: '#2563eb' }} />
                        <span>Memeriksa ketersediaan tautan catavor.com/{registerForm.store_slug}...</span>
                      </div>
                    )}
                    {!slugChecking && slugStatus && (
                      <div style={{ fontSize: '0.74rem', color: slugStatus.available ? '#15803d' : '#b91c1c', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                        {slugStatus.available && <Check size={14} style={{ color: '#15803d' }} />}
                        <span>{slugStatus.message}</span>
                      </div>
                    )}
                    {!slugChecking && !slugStatus && fieldErrors.store_slug && (
                      <div style={{ fontSize: '0.74rem', color: '#dc2626', marginTop: '0.35rem', fontWeight: 600 }}>
                        {fieldErrors.store_slug}
                      </div>
                    )}
                    <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '0.38rem 0 0 0', lineHeight: 1.45 }}>
                      Tautan publik resmi katalog Anda (huruf kecil, angka, dan tanda hubung). Masih dapat diubah kapan saja nanti di Pengaturan Katalog.
                    </p>
                  </div>

                  <StoreWhatsAppField
                    id="desktop-register-whatsapp"
                    dataFieldKey="register_whatsapp_number"
                    surface="light"
                    value={registerForm.whatsapp_number || ''}
                    onChange={(nextVal) => {
                      setRegisterForm({ ...registerForm, whatsapp_number: nextVal });
                      if (fieldErrors.whatsapp_number) setFieldErrors(prev => ({ ...prev, whatsapp_number: '' }));
                    }}
                    error={fieldErrors.whatsapp_number}
                    disabled={registerLoading}
                    enterKeyHint="next"
                  />

                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button 
                      type="button" 
                      style={{ 
                        padding: '0.8rem 1.15rem', 
                        fontSize: '0.82rem', 
                        borderRadius: '0.75rem', 
                        backgroundColor: '#ffffff', 
                        border: '1.5px solid #cbd5e1', 
                        color: '#475569', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        cursor: 'pointer', 
                        fontWeight: 700 
                      }}
                      onClick={() => goToRegisterStep(1)}
                    >
                      <ChevronLeft size={16} />
                      <span>Kembali</span>
                    </button>
                    <button 
                      type="submit" 
                      style={{ 
                        flex: 1, 
                        padding: '0.85rem', 
                        fontWeight: 800, 
                        fontSize: '0.88rem', 
                        borderRadius: '0.75rem', 
                        border: 'none', 
                        cursor: 'pointer', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        gap: '0.5rem', 
                        backgroundColor: '#2563eb', 
                        color: '#ffffff', 
                        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>Lanjut ke Pemilihan Paket</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: Plan Selection (Free vs Pro Starter vs Pro Bisnis) */}
              {registerStep === 3 && (
                <form noValidate onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Billing / Free Forever Pill Indicator */}
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.25rem' }}>
                    {registerPlan === 'free' ? (
                      <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.4rem 1.15rem',
                        borderRadius: '999px',
                        backgroundColor: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        color: '#15803d',
                        fontSize: '0.8rem',
                        fontWeight: 700
                      }}>
                        <Check size={14} />
                        <span>Gratis selamanya · Tanpa kartu kredit</span>
                      </div>
                    ) : (
                      <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.4rem 1.15rem',
                        borderRadius: '999px',
                        backgroundColor: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        color: '#1d4ed8',
                        fontSize: '0.8rem',
                        fontWeight: 700
                      }}>
                        <Calendar size={14} />
                        <span>Periode Sewa: Bulanan (1 Bulan)</span>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {(() => {
                      const freeMeta: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'free') || {
                        code: 'free', name: 'Gratis (Free)', badge_label: 'Gratis', price_monthly: 0, max_items: 15, storage_limit_bytes: 100 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: false, has_verified_badge: false, has_priority_search: false, has_priority_support: false
                      };
                      const starterMeta: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'pro_starter') || {
                        code: 'pro_starter', name: 'Pro Starter', badge_label: 'POPULER', price_monthly: 30000, max_items: 150, storage_limit_bytes: 2 * 1024 * 1024 * 1024, max_images_per_item: 10, has_custom_domain: false, has_verified_badge: true, has_priority_search: true, has_priority_support: false
                      };
                      const bizMeta: Partial<DynamicSubscriptionPlan> = subscriptionPlans.find(p => p.code === 'pro_business') || {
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
                    {/* Plan Gratis Option Card */}
                    <div 
                      onClick={() => setRegisterPlan('free')}
                      data-plan-code="free"
                      data-highlighted={freeHL.isHighlighted ? 'true' : 'false'}
                      style={{ 
                        padding: '1rem 1.15rem', 
                        borderRadius: '0.85rem', 
                        border: registerPlan === 'free' ? '2px solid #16a34a' : freeHL.borderStyle, 
                        backgroundColor: registerPlan === 'free' ? '#f0fdf4' : freeHL.surfaceBg, 
                        cursor: 'pointer',
                        position: 'relative',
                        transition: 'all 0.15s ease',
                        boxShadow: registerPlan === 'free' ? '0 4px 15px rgba(22, 163, 74, 0.08)' : freeHL.glowShadow
                      }}
                    >
                      {freeHL.isHighlighted && (
                        <div style={{ position: 'absolute', top: '-10px', right: '14px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: freeHL.badgeBg, color: freeHL.badgeTextColor, fontSize: '0.62rem', fontWeight: 800, padding: '0.15rem 0.55rem', borderRadius: '999px', boxShadow: '0 2px 6px rgba(22,163,74,0.28)', textTransform: 'uppercase' }}>
                            <Star size={10} /> {freeHL.badgeText}
                          </span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: registerPlan === 'free' ? '5px solid #15803d' : '2px solid #94a3b8', backgroundColor: '#ffffff', transition: 'all 0.15s ease' }} />
                          <span style={{ fontSize: '0.92rem', fontWeight: 800, color: registerPlan === 'free' ? '#15803d' : (freeHL.isHighlighted ? freeHL.accentColor : '#0f172a') }}>{freeMeta.name || 'Gratis (Free)'}</span>
                        </div>
                        <PlanPriceDisplay
                          plan={freeMeta}
                          accentColor="#15803d"
                          priceColor="#0f172a"
                          mutedColor="#64748b"
                          size="sm"
                          periodLabel={freePricing.effectivePrice > 0 ? '/bulan' : '/selamanya'}
                          freeLabel="Rp 0"
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem 0.75rem', paddingLeft: '1.65rem' }}>
                        {freeSummary.map((feat, idx) => (
                          <div key={idx} style={{ fontSize: '0.74rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Check size={14} style={{ color: '#16a34a', flexShrink: 0 }} /> {feat.label}
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: '0.5rem', paddingLeft: '1.65rem', fontSize: '0.72rem', fontWeight: 600, color: '#15803d' }}>
                        Gratis selamanya · Tanpa kartu kredit · Bisa upgrade kapan saja
                      </div>
                    </div>

                    {/* Plan Pro Starter Option Card */}
                    <div 
                      onClick={() => setRegisterPlan('pro_starter')}
                      data-plan-code="pro_starter"
                      data-highlighted={starterHL.isHighlighted ? 'true' : 'false'}
                      style={{ 
                        padding: '1rem 1.15rem', 
                        borderRadius: '0.85rem', 
                        border: registerPlan === 'pro_starter' ? '2px solid #0284c7' : starterHL.borderStyle, 
                        backgroundColor: registerPlan === 'pro_starter' ? '#f0f9ff' : starterHL.surfaceBg, 
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        position: 'relative',
                        boxShadow: registerPlan === 'pro_starter' ? '0 4px 15px rgba(2, 132, 199, 0.08)' : starterHL.glowShadow
                      }}
                    >
                      {(starterHL.isHighlighted || Boolean(starterMeta.badge_label)) && (
                        <div style={{ position: 'absolute', top: '-10px', right: '14px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: starterHL.isHighlighted ? starterHL.badgeBg : '#f1f5f9', color: starterHL.isHighlighted ? starterHL.badgeTextColor : '#475569', border: starterHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.62rem', fontWeight: 800, padding: '0.15rem 0.55rem', borderRadius: '999px', boxShadow: starterHL.isHighlighted ? '0 2px 6px rgba(2,132,199,0.3)' : 'none', textTransform: 'uppercase' }}>
                            <Zap size={10} /> {starterHL.isHighlighted ? starterHL.badgeText : starterMeta.badge_label}
                          </span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: registerPlan === 'pro_starter' ? '5px solid #0369a1' : '2px solid #94a3b8', backgroundColor: '#ffffff', transition: 'all 0.15s ease' }} />
                          <span style={{ fontSize: '0.92rem', fontWeight: 800, color: registerPlan === 'pro_starter' ? '#0369a1' : '#0f172a' }}>{starterMeta.name || 'Pro Starter'}</span>
                        </div>
                        <PlanPriceDisplay
                          plan={starterMeta}
                          accentColor="#0369a1"
                          priceColor="#0369a1"
                          mutedColor="#64748b"
                          size="sm"
                          periodLabel={starterPricing.effectivePrice > 0 ? '/bulan' : ''}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem 0.75rem', paddingLeft: '1.65rem' }}>
                        {starterSummary.map((feat, idx) => (
                          <div key={idx} style={{ fontSize: '0.74rem', color: '#334155', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Check size={14} style={{ color: '#0284c7', flexShrink: 0 }} /> {feat.label}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Plan Pro Business Option Card */}
                    <div 
                      onClick={() => setRegisterPlan('pro_business')}
                      data-plan-code="pro_business"
                      data-highlighted={bizHL.isHighlighted ? 'true' : 'false'}
                      style={{ 
                        padding: '1rem 1.15rem', 
                        borderRadius: '0.85rem', 
                        border: registerPlan === 'pro_business' ? '2px solid #d97706' : bizHL.borderStyle, 
                        backgroundColor: registerPlan === 'pro_business' ? '#fffbeb' : bizHL.surfaceBg, 
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        position: 'relative',
                        boxShadow: registerPlan === 'pro_business' ? '0 4px 15px rgba(217, 119, 6, 0.08)' : bizHL.glowShadow
                      }}
                    >
                      {(bizHL.isHighlighted || Boolean(bizMeta.badge_label)) && (
                        <div style={{ position: 'absolute', top: '-10px', right: '14px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: bizHL.isHighlighted ? bizHL.badgeBg : '#f1f5f9', color: bizHL.isHighlighted ? bizHL.badgeTextColor : '#475569', border: bizHL.isHighlighted ? 'none' : '1px solid #cbd5e1', fontSize: '0.62rem', fontWeight: 800, padding: '0.15rem 0.55rem', borderRadius: '999px', boxShadow: bizHL.isHighlighted ? '0 2px 6px rgba(217,119,6,0.3)' : 'none', textTransform: 'uppercase' }}>
                            <Crown size={10} /> {bizHL.isHighlighted ? bizHL.badgeText : bizMeta.badge_label}
                          </span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: registerPlan === 'pro_business' ? '5px solid #b45309' : '2px solid #94a3b8', backgroundColor: '#ffffff', transition: 'all 0.15s ease' }} />
                          <span style={{ fontSize: '0.92rem', fontWeight: 800, color: registerPlan === 'pro_business' ? '#b45309' : '#0f172a' }}>{bizMeta.name || 'Pro Bisnis'}</span>
                        </div>
                        <PlanPriceDisplay
                          plan={bizMeta}
                          accentColor="#b45309"
                          priceColor="#b45309"
                          mutedColor="#64748b"
                          size="sm"
                          periodLabel={bizPricing.effectivePrice > 0 ? '/bulan' : ''}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem 0.75rem', paddingLeft: '1.65rem' }}>
                        {bizSummary.map((feat, idx) => (
                          <div key={idx} style={{ fontSize: '0.74rem', color: '#334155', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Check size={14} style={{ color: '#d97706', flexShrink: 0 }} /> {feat.label}
                          </div>
                        ))}
                      </div>
                    </div>
                        </>
                      );
                    })()}
                  </div>

                  <div style={{ margin: '0.5rem 0 0.25rem 0', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.65rem',
                      fontSize: '0.8rem',
                      color: agreeTermsError && !agreeTerms ? '#991b1b' : '#334155',
                      lineHeight: 1.5,
                      backgroundColor: agreeTermsError && !agreeTerms ? '#fef2f2' : '#f8fafc',
                      padding: '0.85rem 1rem',
                      borderRadius: '0.85rem',
                      border: agreeTermsError && !agreeTerms ? '1.5px solid #ef4444' : '1px solid #e2e8f0',
                      boxShadow: agreeTermsError && !agreeTerms ? '0 0 0 3px rgba(239, 68, 68, 0.12)' : 'none',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                    }}>
                      <input 
                        type="checkbox" 
                        id="desktop-register-agree" 
                        checked={agreeTerms} 
                        onChange={(e) => { setAgreeTerms(e.target.checked); if (e.target.checked) setAgreeTermsError(false); }} 
                        style={{ marginTop: '0.15rem', accentColor: '#2563eb', cursor: 'pointer', flexShrink: 0, width: '18px', height: '18px' }} 
                      />
                      <label htmlFor="desktop-register-agree" style={{ cursor: 'pointer', userSelect: 'none' }}>
                        Saya menyetujui <span style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'underline' }} onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleOpenPolicy('terms'); }}>Syarat &amp; Ketentuan</span> serta <span style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'underline' }} onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleOpenPolicy('privacy'); }}>Kebijakan Privasi</span> Catavor.
                      </label>
                    </div>
                    {agreeTermsError && !agreeTerms && (
                      <div style={{
                        fontSize: '0.76rem',
                        color: '#dc2626',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontWeight: 700,
                        padding: '0.35rem 0.65rem',
                        borderRadius: '0.5rem',
                        backgroundColor: '#fef2f2',
                        border: '1px solid #fee2e2',
                        animation: 'fadeIn 0.2s ease-in-out'
                      }}>
                        <AlertCircle size={15} style={{ color: '#dc2626', flexShrink: 0 }} />
                        <span>Harap centang persetujuan Syarat &amp; Ketentuan di atas untuk melanjutkan ke pembayaran.</span>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button 
                      type="button" 
                      style={{ 
                        padding: '0.8rem 1.15rem', 
                        fontSize: '0.82rem', 
                        borderRadius: '0.75rem', 
                        backgroundColor: '#ffffff', 
                        border: '1.5px solid #cbd5e1', 
                        color: '#475569', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        cursor: 'pointer', 
                        fontWeight: 700 
                      }}
                      onClick={() => goToRegisterStep(2)}
                    >
                      <ChevronLeft size={16} />
                      <span>Edit Info Toko</span>
                    </button>
                    <button 
                      type="submit" 
                      style={{ 
                        flex: 1, 
                        padding: '0.85rem', 
                        fontWeight: 800, 
                        fontSize: '0.88rem', 
                        borderRadius: '0.75rem', 
                        border: 'none', 
                        cursor: registerLoading ? 'not-allowed' : 'pointer', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        gap: '0.5rem', 
                        backgroundColor: '#2563eb', 
                        color: '#ffffff', 
                        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
                        transition: 'all 0.15s ease'
                      }}
                      disabled={registerLoading}
                    >
                      <span>
                        {registerLoading 
                          ? 'Mendaftarkan Toko...' 
                          : (registerPlan === 'free' ? 'Selesaikan & Buka Toko' : 'Lanjut ke Pembayaran')}
                      </span>
                      <CheckCircle size={16} />
                    </button>
                  </div>
                </form>
              )}

              <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.82rem', color: '#475569' }}>
                Sudah punya akun?{' '}
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', padding: 0, color: '#1d4ed8', cursor: 'pointer', fontWeight: 800, fontSize: 'inherit' }}
                  onClick={() => {
                    resetRegisterFormState();
                    setPortalTab('login');
                  }}
                >
                  Login Admin
                </button>
              </div>
            </div>
          </div>
        )
  );
};
