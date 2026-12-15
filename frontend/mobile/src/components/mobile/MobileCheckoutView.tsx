import { useCheckoutStart } from '../../../../shared/navigation/useCheckoutStart';
import { hasRegistrationCheckoutDraft } from '../../../../shared/navigation/portalTabRoute';
import { ArrowLeft, Sparkles, AlertTriangle, Check, ShieldAlert, Loader2, CheckCircle2, LogIn, ArrowRight, Zap, Upload, Send, HelpCircle, MessageCircle, Mail, CheckCircle } from 'lucide-react';
import { resolvePlanPricing } from '../../../../shared/subscription/planHelpers';
import { buildCouponInputProps } from '../../../../shared/coupon/couponInputProps';
import { resolveEnabledPaymentFamilies, resolveEffectiveCheckoutFamily, buildGatewayIssueCopy, manualMethodNeedsUniqueCode } from '../../../../shared/finance/checkoutPaymentUtils';
import { CombinedPaymentMethodPicker } from '../../../../shared/finance/PaymentChannelSelectors';
import { GatewayProcessingStepperCard, GatewayDisruptionPanel } from '../../../../shared/finance/GatewayCheckoutExperience';
import { ManualPaymentDestinationBox } from '../../../../shared/finance/ManualPaymentDestinationBox';
import { focusFieldByKey } from '../../../../shared/validation/commonFormValidation';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { normalizeQuickWANumber, formatWhatsAppPreview } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { useModalBackHandler } from '../../utils/navigation';
import { readSafeLocalJson } from '../../../../shared/feedback/lazyWithRetry';
import React from 'react';

const SharedCheckoutOnboardingGate = React.lazy(() => import('../../../../shared/subscription/SharedCheckoutOnboardingGate').then((m) => ({ default: m.SharedCheckoutOnboardingGate })));

export interface MobileCheckoutViewProps {
  ctx: Record<string, any>;
}

export const MobileCheckoutView: React.FC<MobileCheckoutViewProps> = ({ ctx }) => {
  const checkoutRoot = useCheckoutStart(true);
  const {
    appliedCoupon,
    aulaaGatewayReady,
    aulaaGatewayStatus,
    couponInput,
    couponMsg,
    couponValidating,
    handleBackToPlanSelect,
    handleCancelRegistration,
    handleSelectMobilePaymentFamily,
    isUserNavRef,
    liveAulaaMethods,
    mobileAulaaChannel,
    mobileGatewayDisruption,
    mobileGatewayPhase,
    mobileGatewayRedirectUrl,
    mobilePickedFamilyRef,
    paymentMethod,
    paymentProofError,
    paymentProofNote,
    paymentProofPreview,
    platformSettings,
    portalTab,
    processCheckoutSubmission,
    registerError,
    registerForm,
    registerLoading,
    registerPlan,
    selectedPaymentFamily,
    setActiveTab,
    setAppliedCoupon,
    setCouponInput,
    setCouponMsg,
    setCouponValidating,
    setMobileAulaaChannel,
    setMobileGatewayDisruption,
    setMobileGatewayPhase,
    setPaymentMethod,
    setPaymentProofError,
    setPaymentProofNote,
    setPaymentProofPreview,
    setPortalTab,
    setRegisterStep,
    setShowPaymentSuccessModal,
    setStoreSlug,
    settings,
    showPaymentSuccessModal,
    showToast,
    subscriptionPlans,
  } = ctx;
  const [successSheetDragY, setSuccessSheetDragY] = React.useState(0);
  const [isSuccessSheetDragging, setIsSuccessSheetDragging] = React.useState(false);
  const [isSuccessSheetClosing, setIsSuccessSheetClosing] = React.useState(false);
  const [prevSuccessOpen, setPrevSuccessOpen] = React.useState<boolean>(Boolean(showPaymentSuccessModal));
  const successSheetStartYRef = React.useRef<number | null>(null);
  const successSheetCloseTimerRef = React.useRef<number | null>(null);

  if (prevSuccessOpen !== Boolean(showPaymentSuccessModal)) {
    setPrevSuccessOpen(Boolean(showPaymentSuccessModal));
    if (!showPaymentSuccessModal) {
      setSuccessSheetDragY(0);
      setIsSuccessSheetDragging(false);
      setIsSuccessSheetClosing(false);
    }
  }

  React.useEffect(() => {
    if (!showPaymentSuccessModal) {
      successSheetStartYRef.current = null;
    }
    return () => {
      if (successSheetCloseTimerRef.current !== null) {
        window.clearTimeout(successSheetCloseTimerRef.current);
        successSheetCloseTimerRef.current = null;
      }
    };
  }, [showPaymentSuccessModal]);

  const dismissPaymentSuccessSheet = React.useCallback(() => {
    if (isSuccessSheetClosing) return;
    setIsSuccessSheetDragging(false);
    setIsSuccessSheetClosing(true);
    successSheetCloseTimerRef.current = window.setTimeout(() => {
      successSheetCloseTimerRef.current = null;
      setIsSuccessSheetClosing(false);
      setSuccessSheetDragY(0);
      setShowPaymentSuccessModal(false);
      setPortalTab('home');
    }, 240);
  }, [isSuccessSheetClosing, setPortalTab, setShowPaymentSuccessModal]);

  useModalBackHandler({
    isOpen: Boolean(showPaymentSuccessModal),
    onClose: dismissPaymentSuccessSheet,
    modalId: 'mobile_checkout_payment_success',
  });

  return (
    <>
      {portalTab === 'checkout' && !hasRegistrationCheckoutDraft(registerForm) && (
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><SharedCheckoutOnboardingGate
              formFactor="mobile"
              selectedPlan={registerPlan}
              onStartRegister={() => {
                isUserNavRef.current = true;
                setPortalTab('register');
                setRegisterStep(1);
              }}
              onGoToLogin={() => {
                isUserNavRef.current = true;
                setPortalTab('login');
              }}
              onBackHome={() => {
                isUserNavRef.current = true;
                setPortalTab('home');
              }}
            /></React.Suspense>
          )}

          {portalTab === 'checkout' && hasRegistrationCheckoutDraft(registerForm) && (
            <div ref={checkoutRoot} style={{ width: '100%', padding: '1.25rem clamp(0.75rem, 3.5vw, 1rem) 3rem clamp(0.75rem, 3.5vw, 1rem)', maxWidth: '460px', margin: '0 auto', boxSizing: 'border-box', animation: 'fadeIn 0.3s ease-in-out' }}>
              {/* Top Navigation & Smart Back Bar */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <button
                  type="button"
                  onClick={handleBackToPlanSelect}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: '0.5rem',
                    minHeight: '44px',
                    padding: '0.45rem 0.8rem',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#334155',
                    whiteSpace: 'nowrap',
                    boxSizing: 'border-box',
                    cursor: 'pointer'
                  }}
                >
                  <ArrowLeft size={14} style={{ flexShrink: 0 }} />
                  <span>Ubah Paket</span>
                </button>

                <button
                  type="button"
                  onClick={handleCancelRegistration}
                  style={{
                    minHeight: '44px',
                    padding: '0 0.55rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    background: 'none',
                    border: 'none',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#475569',
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                  title="Batalkan pendaftaran dan hapus draf"
                >
                  Batalkan
                </button>
              </div>

              <div className="portal-card" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                <div style={{ textAlign: 'center' }}>
                  <div className="hero-pill-badge-clean" style={{ marginBottom: '0.5rem', background: registerPlan === 'pro_business' ? '#fef3c7' : '#e0f2fe', color: registerPlan === 'pro_business' ? '#b45309' : '#0369a1' }}>
                    <Sparkles size={12} />
                    <span>Aktivasi {registerPlan === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter'}</span>
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f172a', margin: '0 0 0.25rem 0' }}>
                    Konfirmasi Pembayaran
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '0.76rem', margin: 0, lineHeight: 1.4 }}>
                    Transfer sesuai nominal berikut untuk langsung mengaktifkan fitur premium katalog Anda.
                  </p>
                </div>

                {registerError && (
                  <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.65rem', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '0.78rem', fontWeight: 600, display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>{registerError}</span>
                  </div>
                )}

                {/* Price Calculations Mobile */}
                {(() => {
                  const matchedPlan = subscriptionPlans.find((p: any) => p.code === registerPlan);
                  const pricing = resolvePlanPricing(
                    matchedPlan || {
                      code: registerPlan,
                      price_monthly: registerPlan === 'pro_business' ? 129000 : 30000
                    }
                  );
                  const originalPrice = pricing.effectivePrice;
                  const hasPlanPromo = pricing.hasActivePromo;
                  const compareAtPrice = pricing.compareAtPrice;
                  const planSavings = pricing.savingsAmount;
                  const discountAmount = appliedCoupon ? (appliedCoupon.type === 'free' ? originalPrice : Number(appliedCoupon.discount || (appliedCoupon as any).discount_amount || (appliedCoupon as any).discount_value || 0)) : 0;
                  const finalPrice = Math.max(0, originalPrice - discountAmount);
                  const maxItemsLabel = matchedPlan?.max_items === -1
                    ? 'Unlimited'
                    : `${matchedPlan?.max_items ?? (registerPlan === 'pro_business' ? 'Unlimited' : '150')} Item`;

                  return (
                    <>
                      <div style={{ padding: '0.9rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        {(registerForm?.name || registerForm?.email) && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', fontSize: '0.78rem', color: '#64748b' }}>
                            <span style={{ flexShrink: 0 }}>Pemilik:</span>
                            <strong style={{ color: '#0f172a', textAlign: 'right', overflowWrap: 'anywhere', minWidth: 0 }}>
                              {registerForm?.name && registerForm?.email
                                ? `${registerForm.name} (${registerForm.email})`
                                : (registerForm?.name || registerForm?.email)}
                            </strong>
                          </div>
                        )}
                        {registerForm?.store_name && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', fontSize: '0.78rem', color: '#64748b' }}>
                            <span style={{ flexShrink: 0 }}>Katalog:</span>
                            <strong style={{ color: '#0f172a', textAlign: 'right', overflowWrap: 'anywhere', minWidth: 0 }}>{registerForm.store_name}</strong>
                          </div>
                        )}
                        {registerForm?.store_slug && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', fontSize: '0.78rem', color: '#64748b' }}>
                            <span style={{ flexShrink: 0 }}>Domain:</span>
                            <span style={{ color: '#1d4ed8', fontWeight: 700, textAlign: 'right', overflowWrap: 'anywhere', minWidth: 0 }}>
                              catavor.com/{registerForm.store_slug}
                            </span>
                          </div>
                        )}
                        {registerForm?.whatsapp_number && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', fontSize: '0.78rem', color: '#64748b' }}>
                            <span style={{ flexShrink: 0 }}>WhatsApp Bisnis:</span>
                            <strong style={{ color: '#047857', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', textAlign: 'right', overflowWrap: 'anywhere', minWidth: 0 }}>
                              {formatWhatsAppPreview(registerForm.whatsapp_number)}
                            </strong>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#64748b' }}>
                          <span>Paket:</span>
                          <strong style={{ color: '#0f172a' }}>
                            {matchedPlan?.name || (registerPlan === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter')} ({maxItemsLabel})
                          </strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#64748b' }}>
                          <span>Periode Sewa:</span>
                          <strong style={{ color: '#0f172a' }}>
                            1 Bulan (30 Hari)
                          </strong>
                        </div>
                        {hasPlanPromo && compareAtPrice > originalPrice ? (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#64748b' }}>
                              <span>Harga Normal:</span>
                              <span style={{ textDecoration: 'line-through' }}>Rp {compareAtPrice.toLocaleString('id-ID')}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#047857' }}>
                              <span>{pricing.promoBadge || 'Diskon Promo'}:</span>
                              <strong>- Rp {planSavings.toLocaleString('id-ID')}</strong>
                            </div>
                          </>
                        ) : (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#64748b' }}>
                            <span>Harga Paket:</span>
                            <strong style={{ color: '#0f172a' }}>Rp {originalPrice.toLocaleString('id-ID')}</strong>
                          </div>
                        )}
                        {appliedCoupon && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: '#047857', backgroundColor: '#f0fdf4', padding: '0.45rem 0.65rem', borderRadius: '0.45rem', border: '1px solid #bbf7d0' }}>
                            <div>
                              <span style={{ fontWeight: 700 }}>Kupon ({appliedCoupon.code}):</span>
                              <div style={{ fontSize: '0.7rem', color: '#065f46' }}>{appliedCoupon.label}</div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <strong>- Rp {discountAmount.toLocaleString('id-ID')}</strong>
                              <button
                                type="button"
                                onClick={() => {
                                  setAppliedCoupon(null);
                                  setCouponMsg(null);
                                  setCouponInput('');
                                }}
                                style={{ minHeight: '44px', padding: '0 0.65rem', display: 'inline-flex', alignItems: 'center', background: 'none', border: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: '0.74rem', fontWeight: 700 }}
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Input Box Kode Kupon / Voucher Mobile */}
                        <div style={{ marginTop: '0.25rem', paddingTop: '0.65rem', borderTop: '1px dashed #cbd5e1' }}>
                          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem', display: 'block' }}>Punya Kode Kupon / Voucher?</label>
                          <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.4rem', width: '100%', boxSizing: 'border-box' }}>
                            <input
                              {...buildCouponInputProps(setCouponInput, {
                                onAfterChange: () => {
                                  if (couponMsg) setCouponMsg(null);
                                },
                              })}
                              className="form-input"
                              placeholder="Contoh: CATAVOR100, GRATISPRO"
                              value={couponInput}
                              style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box', minHeight: '44px', padding: '0.55rem 0.65rem', fontSize: '0.78rem', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0.5rem', color: '#0f172a', textTransform: 'uppercase' }}
                            />
                            <button
                              type="button"
                              disabled={couponValidating}
                              onClick={async () => {
                                const cleanCode = couponInput.trim().toUpperCase();
                                if (!cleanCode) {
                                  setCouponMsg({ type: 'error', text: 'Masukkan kode kupon terlebih dahulu.' });
                                  return;
                                }
                                setCouponValidating(true);
                                try {
                                  const res = await fetch('/api/subscription/verify-coupon', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      code: cleanCode,
                                      plan: registerPlan,
                                      amount: originalPrice,
                                    }),
                                  });
                                  const data = await res.json();
                                  if (res.ok && data.valid && data.coupon) {
                                    setAppliedCoupon(data.coupon);
                                    setCouponMsg({ type: 'success', text: `Kupon ${data.coupon.code} Berhasil! (${data.coupon.label})` });
                                  } else {
                                    setCouponMsg({ type: 'error', text: data.message || `Kode kupon "${cleanCode}" tidak berlaku.` });
                                  }
                                } catch {
                                  setCouponMsg({ type: 'error', text: 'Gagal memverifikasi kupon.' });
                                } finally {
                                  setCouponValidating(false);
                                }
                              }}
                              style={{ flexShrink: 0, minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '0.5rem', backgroundColor: couponValidating ? '#94a3b8' : '#eff6ff', border: '1px solid #bfdbfe', color: couponValidating ? '#ffffff' : '#1d4ed8', fontSize: '0.78rem', fontWeight: 800, cursor: couponValidating ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                            >
                              {couponValidating ? '...' : 'Terapkan'}
                            </button>
                          </div>

                          {couponMsg && (
                            <div style={{ fontSize: '0.72rem', color: couponMsg.type === 'success' ? '#16a34a' : '#dc2626', marginTop: '0.35rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              {couponMsg.type === 'success' ? <Check size={13} /> : <AlertTriangle size={13} />}
                              <span>{couponMsg.text}</span>
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.5rem', borderTop: '1px solid #e2e8f0', fontSize: '0.9rem', fontWeight: 900, color: '#0f172a' }}>
                          <span>Total Tagihan:</span>
                          <div style={{ textAlign: 'right' }}>
                            <span style={{ fontSize: '1.15rem', color: finalPrice === 0 ? '#16a34a' : '#2563eb' }}>
                              Rp {finalPrice.toLocaleString('id-ID')}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500, marginLeft: '0.2rem' }}>/ bulan</span>
                            {finalPrice === 0 && (
                              <span style={{ fontSize: '0.72rem', color: '#16a34a', marginLeft: '0.35rem', fontWeight: 800 }}>(GRATIS)</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {finalPrice === 0 ? (
                        /* Instant 100% Free Activation Card Mobile */
                        <div style={{ padding: '1.25rem 1rem', borderRadius: '0.75rem', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
                          <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Sparkles size={24} />
                          </div>
                          <div>
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#14532d', margin: '0 0 0.25rem 0' }}>Aktivasi 100% Gratis!</h3>
                            <p style={{ fontSize: '0.76rem', color: '#166534', margin: 0, lineHeight: 1.4 }}>
                              Kupon Anda berhasil membebaskan biaya pendaftaran paket {registerPlan === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter'}. Klik tombol di bawah ini untuk langsung masuk ke Dashboard.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="btn-portal-primary"
                            onClick={() => processCheckoutSubmission(true)}
                            style={{ width: '100%', minHeight: '44px', padding: '0.7rem 1rem', justifyContent: 'center', fontSize: '0.85rem', whiteSpace: 'nowrap', boxSizing: 'border-box', background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', border: 'none' }}
                            disabled={registerLoading}
                          >
                            <Sparkles size={16} style={{ flexShrink: 0 }} />
                            <span>{registerLoading ? 'Mengaktifkan...' : 'Aktifkan Paket Gratis'}</span>
                          </button>
                          <div style={{ display: 'flex', gap: '0.5rem', width: '100%', boxSizing: 'border-box' }}>
                            <button
                              type="button"
                              className="btn-portal-secondary"
                              style={{ flex: 1, minWidth: 0, minHeight: '44px', padding: '0.65rem 0.85rem', justifyContent: 'center', fontSize: '0.78rem', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                              onClick={handleBackToPlanSelect}
                            >
                              <ArrowLeft size={14} style={{ flexShrink: 0 }} />
                              <span>Ubah Paket</span>
                            </button>
                            <button
                              type="button"
                              className="btn-portal-secondary"
                              style={{ flexShrink: 0, minHeight: '44px', padding: '0.65rem 0.9rem', justifyContent: 'center', fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                              onClick={handleCancelRegistration}
                              title="Hapus draf pendaftaran dan kembali ke Beranda"
                            >
                              <span>Batal</span>
                            </button>
                          </div>
                        </div>
                      ) : (() => {
                        const mergedCheckoutSettings = { ...(settings || {}), ...platformSettings };
                        const { isMaintenance } = resolveEnabledPaymentFamilies(mergedCheckoutSettings);
                        const activeCheckoutFamily = resolveEffectiveCheckoutFamily(selectedPaymentFamily, mergedCheckoutSettings);
                        const isAulaa = !isMaintenance && activeCheckoutFamily === 'gateway_aulaa';

                        // 1. Maintenance Mode with Best-Practice Guidance & Action CTAs
                        if (isMaintenance) {
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                              {/* Alert Box: Maintenance Status */}
                              <div style={{
                                padding: '1rem 0.95rem',
                                borderRadius: '0.75rem',
                                backgroundColor: '#fffbeb',
                                border: '1.5px solid #fde68a',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '0.75rem'
                              }}>
                                <div style={{
                                  width: '36px',
                                  height: '36px',
                                  borderRadius: '50%',
                                  backgroundColor: '#fef3c7',
                                  color: '#d97706',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0
                                }}>
                                  <ShieldAlert size={20} />
                                </div>
                                <div style={{ flex: 1 }}>
                                  <h4 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#92400e', margin: '0 0 0.25rem 0' }}>
                                    {platformSettings.payment_maintenance_title || 'Sistem Pembayaran Sedang Dalam Pemeliharaan'}
                                  </h4>
                                  <p style={{ fontSize: '0.74rem', color: '#b45309', margin: 0, lineHeight: 1.45 }}>
                                    {platformSettings.payment_maintenance_message || 'Layanan transaksi pembayaran pendaftaran dan langganan paket saat ini sedang dinonaktifkan sementara untuk peningkatan kualitas layanan berkala.'}
                                  </p>
                                </div>
                              </div>

                              {/* Recommendation & Solution Card: Start with Free Tier */}
                              <div style={{
                                padding: '0.95rem',
                                borderRadius: '0.75rem',
                                backgroundColor: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.8rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                  <div style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '0.45rem',
                                    backgroundColor: '#dcfce7',
                                    color: '#15803d',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                  }}>
                                    <Sparkles size={15} />
                                  </div>
                                  <div>
                                    <h5 style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                                      Tetap Dapat Membuka Toko Hari Ini
                                    </h5>
                                    <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                                      Mulai kelola katalog dengan Paket Gratis (Rp 0)
                                    </span>
                                  </div>
                                </div>

                                <div style={{
                                  padding: '0.75rem 0.85rem',
                                  borderRadius: '0.55rem',
                                  backgroundColor: '#ffffff',
                                  border: '1px solid #f1f5f9',
                                  fontSize: '0.74rem',
                                  color: '#334155',
                                  lineHeight: 1.5,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.4rem'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}>
                                    <Check size={14} style={{ color: '#16a34a', flexShrink: 0, marginTop: '2px' }} />
                                    <span>
                                      Anda dapat melanjutkan pendaftaran menggunakan <strong>Paket Gratis (Rp 0)</strong> sekarang juga untuk mulai mengamankan link toko dan mengunggah produk.
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}>
                                    <Check size={14} style={{ color: '#16a34a', flexShrink: 0, marginTop: '2px' }} />
                                    <span>
                                      Setelah sistem pembayaran normal, Anda dapat melakukan <strong>upgrade ke paket berbayar kapan saja</strong> langsung dari Dashboard Toko Anda.
                                    </span>
                                  </div>
                                </div>

                                {/* Primary Button: Lanjut dengan Paket Gratis (Touch target >= 44px) */}
                                <button
                                  type="button"
                                  disabled={registerLoading}
                                  onClick={() => processCheckoutSubmission(true, undefined, 'free')}
                                  style={{
                                    width: '100%',
                                    minHeight: '46px',
                                    padding: '0.75rem 1rem',
                                    borderRadius: '0.6rem',
                                    backgroundColor: '#16a34a',
                                    color: '#ffffff',
                                    border: 'none',
                                    fontWeight: 800,
                                    fontSize: '0.84rem',
                                    cursor: registerLoading ? 'wait' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.45rem',
                                    boxShadow: '0 4px 14px rgba(22, 163, 74, 0.25)'
                                  }}
                                >
                                  {registerLoading ? (
                                    <>
                                      <Loader2 size={16} className="animate-spin" />
                                      <span>Mengaktifkan Toko Gratis...</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 size={16} />
                                      <span>Daftar / Beralih ke Paket Gratis (Rp 0)</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              {/* Dedicated Mobile Card: Sudah Memiliki Akun Toko */}
                              <div style={{
                                padding: '1rem',
                                borderRadius: '0.75rem',
                                backgroundColor: '#ffffff',
                                border: '1.5px solid #e2e8f0',
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.85rem'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                  <div style={{
                                    width: '38px',
                                    height: '38px',
                                    borderRadius: '0.55rem',
                                    backgroundColor: '#eff6ff',
                                    border: '1px solid #dbeafe',
                                    color: '#2563eb',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                  }}>
                                    <LogIn size={18} />
                                  </div>
                                  <div>
                                    <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a' }}>
                                      Sudah Memiliki Akun Toko?
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.1rem', lineHeight: 1.35 }}>
                                      Masuk langsung ke dashboard untuk mengelola katalog tanpa daftar ulang
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setPortalTab('login')}
                                  style={{
                                    width: '100%',
                                    minHeight: '44px',
                                    padding: '0.65rem 1rem',
                                    borderRadius: '0.55rem',
                                    backgroundColor: '#eff6ff',
                                    border: '1.5px solid #2563eb',
                                    color: '#1d4ed8',
                                    fontSize: '0.82rem',
                                    fontWeight: 800,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.45rem',
                                    cursor: 'pointer',
                                    boxShadow: '0 1px 3px rgba(37, 99, 235, 0.08)'
                                  }}
                                >
                                  <span>Masuk ke Akun Toko</span>
                                  <ArrowRight size={15} />
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            <CombinedPaymentMethodPicker
                              selectedFamily={activeCheckoutFamily}
                              onSelectFamily={handleSelectMobilePaymentFamily}
                              aulaaChannel={mobileAulaaChannel}
                              onSelectAulaaChannel={(ch) => {
                                mobilePickedFamilyRef.current = true;
                                setMobileAulaaChannel(ch);
                                setMobileGatewayDisruption(null);
                                setMobileGatewayPhase('idle');
                                try { sessionStorage.setItem('catavor_aulaa_channel', ch); } catch {}
                              }}
                              manualMethod={paymentMethod}
                              onSelectManualMethod={setPaymentMethod}
                              settings={mergedCheckoutSettings}
                              liveMethods={liveAulaaMethods}
                              gatewayReady={aulaaGatewayReady}
                              gatewayStatus={aulaaGatewayStatus}
                              compact
                            />

                            {isAulaa ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                {(mobileGatewayPhase === 'connecting' || mobileGatewayPhase === 'redirecting') && (
                                  <GatewayProcessingStepperCard
                                    phase={mobileGatewayPhase}
                                    channel={mobileAulaaChannel}
                                    planName={registerPlan === 'pro_business' ? 'Pro Bisnis' : 'Pro Starter'}
                                    redirectUrl={mobileGatewayRedirectUrl}
                                    compact
                                  />
                                )}

                                {mobileGatewayPhase === 'disrupted' && mobileGatewayDisruption && (
                                  <GatewayDisruptionPanel
                                    disruption={mobileGatewayDisruption}
                                    retrying={registerLoading}
                                    onSwitchToManual={
                                      resolveEnabledPaymentFamilies(mergedCheckoutSettings).manualEnabled
                                        ? () => handleSelectMobilePaymentFamily('manual')
                                        : undefined
                                    }
                                    onRetryGateway={() => processCheckoutSubmission(false)}
                                    onContinueFreePlan={() => processCheckoutSubmission(true, undefined, 'free')}
                                    compact
                                  />
                                )}

                                {mobileGatewayPhase === 'idle' && (
                                  <>
                                    {/* Banner Aulaa Mobile */}
                                    <div style={{
                                      padding: '0.85rem',
                                      borderRadius: '0.65rem',
                                      backgroundColor: aulaaGatewayReady === false ? '#fffbeb' : '#f0fdf4',
                                      border: aulaaGatewayReady === false ? '1px solid #fde68a' : '1px solid #bbf7d0',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.35rem'
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem' }}>
                                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: aulaaGatewayReady === false ? '#92400e' : '#166534' }}>
                                          {aulaaGatewayReady === false ? 'Gerbang Otomatis Sedang Gangguan' : 'Gerbang Pembayaran Instan'}
                                        </span>
                                        <span style={{
                                          fontSize: '0.65rem',
                                          fontWeight: 700,
                                          padding: '0.2rem 0.5rem',
                                          borderRadius: '9999px',
                                          backgroundColor: aulaaGatewayReady === false ? '#fef3c7' : '#dcfce7',
                                          color: aulaaGatewayReady === false ? '#b45309' : '#15803d',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.25rem'
                                        }}>
                                          <Zap size={11} /> {aulaaGatewayReady === false ? 'Gangguan Koneksi' : 'Otomatis & Terenkripsi'}
                                        </span>
                                      </div>
                                      <p style={{ fontSize: '0.72rem', color: aulaaGatewayReady === false ? '#92400e' : '#14532d', margin: 0, lineHeight: 1.4 }}>
                                        {aulaaGatewayReady === false
                                          ? buildGatewayIssueCopy(mergedCheckoutSettings, 'advisory').message
                                          : 'Pembayaran diproses instan melalui Aulaa Gateway. Anda akan diarahkan ke halaman tujuan pembayaran dan akun langsung aktif setelah terkonfirmasi.'}
                                      </p>
                                    </div>

                                    <button
                                      type="button"
                                      className="btn-portal-primary"
                                      style={{
                                        width: '100%',
                                        minHeight: '44px',
                                        padding: '0.7rem 1rem',
                                        justifyContent: 'center',
                                        fontSize: '0.85rem',
                                        fontWeight: 800,
                                        background: '#2563eb',
                                        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
                                        border: 'none',
                                        whiteSpace: 'nowrap',
                                        boxSizing: 'border-box',
                                        cursor: registerLoading ? 'not-allowed' : 'pointer'
                                      }}
                                      onClick={() => processCheckoutSubmission(false)}
                                      disabled={registerLoading}
                                    >
                                      {registerLoading ? <Loader2 size={16} className="animate-spin" style={{ flexShrink: 0 }} /> : <Zap size={16} style={{ flexShrink: 0 }} />}
                                      <span>{registerLoading ? 'Menghubungkan Aulaa...' : 'Lanjut Pembayaran'}</span>
                                    </button>
                                  </>
                                )}

                                <div style={{ display: 'flex', gap: '0.5rem', width: '100%', boxSizing: 'border-box' }}>
                                  <button
                                    type="button"
                                    className="btn-portal-secondary"
                                    style={{ flex: 1, minWidth: 0, minHeight: '44px', padding: '0.65rem 0.85rem', justifyContent: 'center', fontSize: '0.78rem', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                                    onClick={handleBackToPlanSelect}
                                  >
                                    <ArrowLeft size={14} style={{ flexShrink: 0 }} />
                                    <span>Ubah Paket</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-portal-secondary"
                                    style={{ flexShrink: 0, minHeight: '44px', padding: '0.65rem 0.9rem', justifyContent: 'center', fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                                    onClick={handleCancelRegistration}
                                    title="Hapus draf pendaftaran dan kembali ke Beranda"
                                  >
                                    <span>Batal</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              /* Manual Pembayaran Dinamis (Transfer Bank, QRIS, E-Wallet) */
                              <>
                                <ManualPaymentDestinationBox
                                  method={paymentMethod}
                                  settings={mergedCheckoutSettings}
                                  compact
                                />

                            {/* Unique nominal info for manual transfer/e-wallet verification */}
                            {manualMethodNeedsUniqueCode(paymentMethod) && (
                              <div style={{ padding: '0.65rem 0.75rem', borderRadius: '0.5rem', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '0.72rem', color: '#1e40af', lineHeight: 1.45 }}>
                                <strong>Catatan Kode Unik:</strong> Nominal pembayaran akan dialokasikan tambahan kode unik 3 digit acak otomatis oleh sistem untuk verifikasi mutasi cepat ({paymentMethod === 'ewallet' ? 'e-wallet' : 'transfer bank'}).
                              </div>
                            )}

                            {/* Form Upload Bukti Transfer Mobile */}
                            <form
                              noValidate
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!paymentProofPreview) {
                                  const msg = 'Bukti transfer / pembayaran wajib diunggah terlebih dahulu.';
                                  setPaymentProofError(msg);
                                  focusFieldByKey('payment_proof_file', document);
                                  showToast(msg, 'error');
                                  return;
                                }
                                setPaymentProofError(null);
                                processCheckoutSubmission(false);
                              }}
                              style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
                            >
                              <div className="form-group" data-field-key="payment_proof_file">
                                <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem', display: 'block', textTransform: 'none', letterSpacing: 'normal' }}>Unggah Bukti Transfer / Scan *</label>
                                <div
                                  style={{
                                    border: paymentProofError ? '2px solid #dc2626' : paymentProofPreview ? '2px solid #2563eb' : '2px dashed #cbd5e1',
                                    borderRadius: '0.65rem',
                                    padding: '1rem',
                                    textAlign: 'center',
                                    position: 'relative',
                                    backgroundColor: paymentProofPreview ? '#eff6ff' : '#ffffff',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        if (file.size > 5 * 1024 * 1024) {
                                          const sizeErr = 'Ukuran file maksimal adalah 5MB.';
                                          setPaymentProofError(sizeErr);
                                          showToast(sizeErr, 'error');
                                          return;
                                        }
                                        setPaymentProofError(null);
                                        const reader = new FileReader();
                                        reader.onloadend = () => setPaymentProofPreview(reader.result as string);
                                        reader.readAsDataURL(file);
                                      }
                                    }}
                                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
                                  />
                                  {paymentProofPreview ? (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                      <img src={paymentProofPreview} alt="Bukti Transfer" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #2563eb' }} />
                                      <div style={{ textAlign: 'left' }}>
                                        <span style={{ fontSize: '0.74rem', color: '#16a34a', fontWeight: 700, display: 'block' }}>Foto Bukti Siap</span>
                                        <span style={{ fontSize: '0.66rem', color: '#64748b' }}>Klik untuk mengganti</span>
                                      </div>
                                    </div>
                                  ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem' }}>
                                      <Upload size={20} style={{ color: '#2563eb' }} />
                                      <span style={{ fontSize: '0.74rem', color: '#334155', fontWeight: 700 }}>Pilih Foto Bukti Transfer</span>
                                      <span style={{ fontSize: '0.68rem', color: '#64748b' }}>JPG, PNG, WEBP (Maks 5MB)</span>
                                    </div>
                                  )}
                                </div>
                                <CatalogFieldError message={paymentProofError} />
                              </div>

                              <div className="form-group">
                                <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem', display: 'block', textTransform: 'none', letterSpacing: 'normal' }}>Nomor WA / Catatan Pengirim (Opsional)</label>
                                <input
                                  type="text"
                                  className="form-input"
                                  placeholder="Contoh: WA 0812 3456 789 - a.n Budi"
                                  value={paymentProofNote}
                                  onChange={(e) => setPaymentProofNote(e.target.value)}
                                />
                              </div>

                              <button
                                type="submit"
                                className="btn-portal-primary"
                                style={{
                                  width: '100%',
                                  minHeight: '44px',
                                  padding: '0.7rem 1rem',
                                  justifyContent: 'center',
                                  fontSize: '0.84rem',
                                  whiteSpace: 'nowrap',
                                  boxSizing: 'border-box',
                                  background: !paymentProofPreview ? '#94a3b8' : '#2563eb',
                                  cursor: !paymentProofPreview ? 'not-allowed' : (registerLoading ? 'wait' : 'pointer')
                                }}
                                disabled={registerLoading || !paymentProofPreview}
                              >
                                {registerLoading ? (
                                  <>
                                    <Loader2 size={15} className="animate-spin" style={{ flexShrink: 0 }} />
                                    <span>Memproses...</span>
                                  </>
                                ) : !paymentProofPreview ? (
                                  <>
                                    <Upload size={15} style={{ flexShrink: 0 }} />
                                    <span>Unggah Bukti Bayar</span>
                                  </>
                                ) : (
                                  <>
                                    <Send size={15} style={{ flexShrink: 0 }} />
                                    <span>Kirim Konfirmasi</span>
                                  </>
                                )}
                              </button>

                              <div style={{ display: 'flex', gap: '0.5rem', width: '100%', boxSizing: 'border-box' }}>
                                <button
                                  type="button"
                                  className="btn-portal-secondary"
                                  style={{ flex: 1, minWidth: 0, minHeight: '44px', padding: '0.65rem 0.85rem', justifyContent: 'center', fontSize: '0.78rem', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                                  onClick={handleBackToPlanSelect}
                                >
                                  <ArrowLeft size={14} style={{ flexShrink: 0 }} />
                                  <span>Ubah Paket</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn-portal-secondary"
                                  style={{ flexShrink: 0, minHeight: '44px', padding: '0.65rem 0.9rem', justifyContent: 'center', fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap', boxSizing: 'border-box' }}
                                  onClick={handleCancelRegistration}
                                  title="Hapus draf pendaftaran dan kembali ke Beranda"
                                >
                                  <span>Batal</span>
                                </button>
                              </div>
                            </form>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </>
                  );
                })()}
              </div>

              {/* Mobile Support & Assistance Card */}
              {(() => {
                const officialWa = platformSettings.platform_official_whatsapp || platformSettings.contact_whatsapp || platformSettings.rekber_wa_number || '62811220227';
                const officialEmail = platformSettings.platform_official_email || platformSettings.contact_email || 'support@catavor.com';
                const cleanWaNumber = normalizeQuickWANumber(officialWa);
                const waUrl = `https://wa.me/${cleanWaNumber}?text=${encodeURIComponent('Halo Tim Support Catavor, saya membutuhkan bantuan terkait proses checkout pembayaran pendaftaran toko.')}`;

                return (
                  <div style={{
                    marginTop: '1rem',
                    padding: '1.1rem 1rem',
                    borderRadius: '1rem',
                    backgroundColor: '#ffffff',
                    border: '1.5px solid #e2e8f0',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '0.65rem',
                        backgroundColor: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        color: '#2563eb',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <HelpCircle size={20} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                          Butuh Bantuan Teknis atau Kendala Pembayaran?
                        </h4>
                        <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', color: '#64748b', lineHeight: 1.45 }}>
                          Tim support resmi Catavor siap membantu jika Anda mengalami kendala transfer atau verifikasi.
                        </p>
                      </div>
                    </div>

                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      width: '100%'
                    }}>
                      {cleanWaNumber && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            padding: '0.65rem 1rem',
                            borderRadius: '0.65rem',
                            backgroundColor: '#047857',
                            color: '#ffffff',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                            minHeight: '44px',
                            boxShadow: '0 2px 6px rgba(4, 120, 87, 0.25)'
                          }}
                        >
                          <MessageCircle size={16} />
                          <span>Bantuan WhatsApp Resmi</span>
                        </a>
                      )}

                      {officialEmail && (
                        <a
                          href={`mailto:${officialEmail}?subject=${encodeURIComponent('Bantuan Pembayaran Catavor')}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            padding: '0.65rem 1rem',
                            borderRadius: '0.65rem',
                            backgroundColor: '#f8fafc',
                            color: '#334155',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                            border: '1px solid #cbd5e1',
                            minHeight: '44px'
                          }}
                        >
                          <Mail size={16} />
                          <span>Email Support Resmi</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Bottom Sheet Sukses Konfirmasi Pembayaran Mobile */}
              {showPaymentSuccessModal && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="mobile-checkout-success-title"
                  onClick={dismissPaymentSuccessSheet}
                  style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(15, 23, 42, 0.62)',
                    backdropFilter: 'blur(6px)',
                    WebkitBackdropFilter: 'blur(6px)',
                    zIndex: 99999,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      width: '100%',
                      maxWidth: '520px',
                      maxHeight: '90dvh',
                      overflowY: 'auto',
                      overscrollBehavior: 'contain',
                      WebkitOverflowScrolling: 'touch',
                      backgroundColor: '#ffffff',
                      borderTopLeftRadius: '1.5rem',
                      borderTopRightRadius: '1.5rem',
                      padding: '0.75rem 1.25rem calc(1.35rem + env(safe-area-inset-bottom, 0px))',
                      boxShadow: '0 -12px 36px rgba(15, 23, 42, 0.28)',
                      textAlign: 'center',
                      boxSizing: 'border-box',
                      transform: isSuccessSheetClosing ? 'translateY(105%)' : `translateY(${successSheetDragY}px)`,
                      transition: isSuccessSheetDragging
                        ? 'none'
                        : isSuccessSheetClosing
                          ? 'transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)'
                          : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  >
                    <div
                      onTouchStart={(e) => {
                        successSheetStartYRef.current = e.touches[0].clientY;
                        setIsSuccessSheetDragging(true);
                      }}
                      onTouchMove={(e) => {
                        if (!isSuccessSheetDragging || successSheetStartYRef.current === null) return;
                        const delta = e.touches[0].clientY - successSheetStartYRef.current;
                        setSuccessSheetDragY(delta < 0 ? Math.max(-24, delta * 0.18) : delta);
                      }}
                      onTouchEnd={() => {
                        if (!isSuccessSheetDragging) return;
                        setIsSuccessSheetDragging(false);
                        successSheetStartYRef.current = null;
                        if (successSheetDragY >= 70) {
                          dismissPaymentSuccessSheet();
                        } else {
                          setSuccessSheetDragY(0);
                        }
                      }}
                      style={{ touchAction: 'none', paddingBottom: '0.65rem', cursor: isSuccessSheetDragging ? 'grabbing' : 'grab', userSelect: 'none' }}
                    >
                      <div style={{ width: '40px', height: '4px', borderRadius: '9999px', backgroundColor: 'rgba(100, 116, 139, 0.42)', margin: '0 auto 0.9rem auto' }} />
                      <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#dcfce7', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.85rem auto' }}>
                        <CheckCircle size={30} />
                      </div>
                      <h3 id="mobile-checkout-success-title" style={{ fontSize: '1.18rem', fontWeight: 900, color: '#0f172a', margin: '0 0 0.35rem 0' }}>
                        Bukti Pembayaran Berhasil!
                      </h3>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
                      Terima kasih telah mengonfirmasi. Tim Admin Catavor akan memverifikasi transaksi. Akses <strong>{registerPlan === 'pro_business' ? 'Plan Pro Bisnis' : 'Plan Pro Starter'}</strong> Anda akan aktif maksimal dalam <strong>1x24 Jam</strong>.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      <button
                        type="button"
                        className="btn-portal-primary"
                        style={{ minHeight: '46px', padding: '0.75rem', fontSize: '0.84rem', justifyContent: 'center' }}
                        onClick={() => {
                          const user = readSafeLocalJson<any>('catavor_user', {});
                          if (user?.store_slug) {
                            setStoreSlug(user.store_slug);
                            setActiveTab('admin');
                          } else {
                            setPortalTab('home');
                          }
                          setShowPaymentSuccessModal(false);
                        }}
                      >
                        <span>Lanjut ke Dashboard</span>
                        <ArrowRight size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn-portal-secondary"
                        style={{ minHeight: '46px', padding: '0.65rem', fontSize: '0.8rem', justifyContent: 'center' }}
                        onClick={dismissPaymentSuccessSheet}
                      >
                        <span>Kembali ke Beranda</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
    </>
  );
};

export default MobileCheckoutView;
