import React, { useState } from 'react';
import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { CookieConsentBanner } from '../../../shared/monetization/CookieConsentBanner';
import { hasRegistrationCheckoutDraft } from '../../../shared/navigation/portalTabRoute';
import { scrollToStickyAnchor } from '../../../shared/navigation/scrollAnchor';
import { SharedCheckoutOnboardingGate } from '../../../shared/subscription/SharedCheckoutOnboardingGate';
import { extractReusableStoreWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { type PolicyKey } from '../components/PlatformPoliciesView';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { DesktopLoadingGate } from '../components/DesktopLoadingGate';
import { lazyWithRetry } from '../../../shared/feedback/lazyWithRetry';
import { SwipeableToast } from '../components/SwipeableToast';
import { type UserStoreSummary } from '../constants/catalogDomainConstants';
import { appendViewParam, broadcastAuthEvent, clearRegistrationDrafts, hasValidSessionToken, resolveAuthenticatedRedirect, saveUserActiveSlug } from '../utils/authSync';
import { isPlatformAdmin } from '../utils/rbac';
import { checkUrlSecurity } from '../utils/urlSecurity';
import { applyMerchantAdminTheme, applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';
import { AlertCircle, ArrowRight, ChevronLeft, Eye, EyeOff, Home, Layers, Loader2, Lock, MessageCircle, ShieldCheck, Store, X } from 'lucide-react';

const DesktopLandingHomeView = lazyWithRetry(() => import('../views/DesktopLandingHomeView').then(m => ({ default: m.DesktopLandingHomeView })))
const DesktopRegisterWizardView = lazyWithRetry(() => import('../views/DesktopRegisterWizardView').then(m => ({ default: m.DesktopRegisterWizardView })))
const DesktopCheckoutView = lazyWithRetry(() => import('../components/DesktopCheckoutView').then(m => ({ default: m.DesktopCheckoutView })))
const SharedPublicHelpPage = lazyWithRetry(() => import('../../../shared/support/SharedPublicHelpPage').then(m => ({ default: m.SharedPublicHelpPage })))
const SharedPublicAboutContactPage = lazyWithRetry(() => import('../../../shared/platform/SharedPublicAboutContactPage').then(m => ({ default: m.SharedPublicAboutContactPage })))
const StoreChooserModal = lazyWithRetry(() => import('../components/StoreChooserModal').then(m => ({ default: m.StoreChooserModal })))
import { DesktopCreateStoreModal } from '../views/DesktopCreateStoreModal';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopPublicPortalShellProps {
  POLICY_TAB_LABELS: any;
  adminUser: any;
  agreeTerms: any;
  agreeTermsError: any;
  checkCreateStoreSlug: any;
  createStoreError: any;
  createStoreFieldErrors: any;
  createStoreForm: any;
  createStoreLoading: any;
  createStoreSlugChecking: any;
  createStoreSlugStatus: any;
  desktopIdentity: any;
  dynamicFaqs: any[];
  dynamicPlatformLandingDesktopLogo: any;
  dynamicPlatformLightLogo: any;
  expandedFaq: any;
  fetchMyQuota: any;
  fetchMyStores: any;
  fetchNotificationsFromBackend: any;
  fieldErrors: any;
  getCleanDomain: (url?: string) => string;
  goToRegisterStep: any;
  handleBackToPlanSelect: any;
  handleCancelCheckout: any;
  handleCloseStoreChooserModal: any;
  handleCreateStoreSubmit: any;
  handleGoogleSSO: any;
  handleLoginSubmit: any;
  handleLogout: any;
  handleOpenPolicy: any;
  handlePolicyBack: any;
  handleRegisterSubmit: any;
  handleSwitchStore: any;
  isFirstTimeLogin: any;
  isReservedStoreSlug: any;
  isUserNavRef: any;
  landingCategory: any;
  loadData: any;
  loginError: any;
  loginFieldErrors: any;
  loginForm: any;
  loginLoading: any;
  openForgotPasswordModal: any;
  platformBranding: any;
  platformSettings: any;
  portalTab: any;
  regOTPCooldown: number;
  regOtpNextAction: 'step2' | 'free_submit';
  regOtpNotice: string | null;
  registerBillingCycle: any;
  registerError: any;
  registerForm: any;
  registerLoading: any;
  registerPlan: any;
  registerStep: any;
  renderForgotPasswordModal: any;
  renderPolicyPage: any;
  renderRegOtpModal: any;
  resetRegisterFormState: any;
  resolveActiveStoreSlug: any;
  setActivePolicyModal: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setAdminUser: FlexibleSetter;
  setAgreeTerms: FlexibleSetter;
  setAgreeTermsError: FlexibleSetter;
  setCreateStoreFieldErrors: FlexibleSetter;
  setCreateStoreForm: FlexibleSetter;
  setExpandedFaq: FlexibleSetter;
  setFieldErrors: FlexibleSetter;
  setIsFirstTimeLogin: FlexibleSetter;
  setIsPasswordChanged: FlexibleSetter;
  setLoginError: FlexibleSetter;
  setLoginFieldErrors: FlexibleSetter;
  setLoginForm: FlexibleSetter;
  setPortalTab: FlexibleSetter;
  setRegOTPCooldown: FlexibleSetter;
  setRegOtpNextAction: FlexibleSetter;
  setRegOtpNotice: FlexibleSetter;
  setRegisterBillingCycle: FlexibleSetter;
  setRegisterError: FlexibleSetter;
  setRegisterForm: FlexibleSetter;
  setRegisterLoading: FlexibleSetter;
  setRegisterPlan: FlexibleSetter;
  setRegisterStep: FlexibleSetter;
  setSettingsForm: FlexibleSetter;
  setShowCreateStoreModal: FlexibleSetter;
  setShowRegOTPModal: FlexibleSetter;
  setShowStoreSwitcherModal: FlexibleSetter;
  setSimulatedOrderToast: FlexibleSetter;
  setSlugStatus: FlexibleSetter;
  setStoreSlug: FlexibleSetter;
  setToast: FlexibleSetter;
  setToken: FlexibleSetter;
  setUserStores: FlexibleSetter;
  setVerificationToken: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  settingsForm: any;
  showCreateStoreModal: any;
  showRegOTPModal: boolean;
  showStoreSwitcherModal: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  simulatedOrderToast: any;
  slugChecking: any;
  slugStatus: any;
  storeChooserComplianceAlert: any;
  storeSlug: any;
  subscriptionPlans: any[];
  switchingStoreSlug: any;
  toast: any;
  token: any;
  userStores: any[];
  validateStep1: any;
  validateStep2: any;
  verificationToken: any;
}

export const DesktopPublicPortalShell: React.FC<DesktopPublicPortalShellProps> = ({
  POLICY_TAB_LABELS,
  adminUser,
  agreeTerms,
  agreeTermsError,
  checkCreateStoreSlug,
  createStoreError,
  createStoreFieldErrors,
  createStoreForm,
  createStoreLoading,
  createStoreSlugChecking,
  createStoreSlugStatus,
  desktopIdentity,
  dynamicFaqs,
  dynamicPlatformLandingDesktopLogo,
  dynamicPlatformLightLogo,
  expandedFaq,
  fetchMyQuota,
  fetchMyStores,
  fetchNotificationsFromBackend,
  fieldErrors,
  getCleanDomain,
  goToRegisterStep,
  handleBackToPlanSelect,
  handleCancelCheckout,
  handleCloseStoreChooserModal,
  handleCreateStoreSubmit,
  handleGoogleSSO,
  handleLoginSubmit,
  handleLogout,
  handleOpenPolicy,
  handlePolicyBack,
  handleRegisterSubmit,
  handleSwitchStore,
  isFirstTimeLogin,
  isReservedStoreSlug,
  isUserNavRef,
  loadData,
  loginError,
  loginFieldErrors,
  loginForm,
  loginLoading,
  openForgotPasswordModal,
  platformBranding,
  platformSettings,
  portalTab,
  regOTPCooldown,
  regOtpNextAction,
  regOtpNotice,
  registerBillingCycle,
  registerError,
  registerForm,
  registerLoading,
  registerPlan,
  registerStep,
  renderForgotPasswordModal,
  renderPolicyPage,
  renderRegOtpModal,
  resetRegisterFormState,
  resolveActiveStoreSlug,
  setActivePolicyModal,
  setAdminTab,
  setAdminUser,
  setAgreeTerms,
  setAgreeTermsError,
  setCreateStoreFieldErrors,
  setCreateStoreForm,
  setExpandedFaq,
  setFieldErrors,
  setIsFirstTimeLogin,
  setIsPasswordChanged,
  setLoginError,
  setLoginFieldErrors,
  setLoginForm,
  setPortalTab,
  setRegOTPCooldown,
  setRegOtpNextAction,
  setRegOtpNotice,
  setRegisterBillingCycle,
  setRegisterError,
  setRegisterForm,
  setRegisterLoading,
  setRegisterPlan,
  setRegisterStep,
  setSettingsForm,
  setShowCreateStoreModal,
  setShowRegOTPModal,
  setShowStoreSwitcherModal,
  setSimulatedOrderToast,
  setSlugStatus,
  setStoreSlug,
  setToast,
  setToken,
  setUserStores,
  setVerificationToken,
  setView,
  settings,
  settingsForm,
  showCreateStoreModal,
  showRegOTPModal,
  showStoreSwitcherModal,
  showToast,
  simulatedOrderToast,
  slugChecking,
  slugStatus,
  storeChooserComplianceAlert,
  storeSlug,
  subscriptionPlans,
  switchingStoreSlug,
  toast,
  token,
  userStores,
  validateStep1,
  validateStep2,
  verificationToken
}) => {
    const [showPortalLoginPassword, setShowPortalLoginPassword] = useState(false);

    const portalGateFallback = (
      <DesktopLoadingGate
        storeSlug={null}
        settings={{}}
        settingsForm={{}}
        platformBranding={platformBranding}
        dynamicPlatformLightLogo={dynamicPlatformLightLogo}
        getStoreSlug={() => null}
        isMerchantAdmin={false}
      />
    );

    const safeRekberWebsiteSec = checkUrlSecurity(platformSettings.rekber_website_url || 'https://rekbersyariah.com');
    const safeRekberHref = (safeRekberWebsiteSec.isSafe && safeRekberWebsiteSec.sanitizedUrl !== '#') ? safeRekberWebsiteSec.sanitizedUrl : 'https://rekbersyariah.com';

    const handleLandingPlanSelect = (plan: 'free' | 'pro_starter' | 'pro_business') => {
      const isAuth = hasValidSessionToken();
      if (isAuth) {
        clearRegistrationDrafts();
        const destination = resolveAuthenticatedRedirect();
        if (plan === 'free') {
          window.location.replace(destination);
        } else {
          const storesList: UserStoreSummary[] = (userStores && userStores.length > 0) ? userStores : (() => {
            try {
              const raw = localStorage.getItem('catavor_stores');
              return raw ? JSON.parse(raw) : [];
            } catch {
              return [];
            }
          })();
          const selectedSessionSlug = typeof window !== 'undefined' ? sessionStorage.getItem('catavor_active_slug_selected') : null;
          const targetSlug = (selectedSessionSlug && storesList.some(s => s.slug?.toLowerCase() === selectedSessionSlug?.toLowerCase()))
            ? selectedSessionSlug
            : (storesList[0]?.slug || '');

          if (targetSlug) {
            window.location.replace(`/${targetSlug}/admin/subscription?plan=${plan}`);
          } else {
            window.location.replace(destination);
          }
        }
        return;
      }

      setRegisterStep(1);
      setRegisterPlan(plan);
      if (plan !== 'free') {
        setRegisterBillingCycle('monthly');
      }
      setPortalTab('register');
      window.history.pushState({}, '', '/register');
    };

    return (
      <>
        {/* Floating Toast Notification Desktop Portal */}
        <CookieConsentBanner
          settings={{ ...platformSettings, ...settings }}
          storePlan={settings?.plan}
          isAdminView={false}
          isPublicCatalog={false}
        />
      <SwipeableToast toast={toast} onClose={() => setToast(null)} position="top" />

        <div className="portal-container" style={{ minHeight: '100vh', overflowX: 'clip', color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", position: 'relative' }}>
        {/* Toast Notification for WhatsApp Simulator */}
        {simulatedOrderToast && (
          <div style={{ position: 'fixed', bottom: '2rem', right: '2rem', zIndex: 99999, background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', padding: '1rem 1.4rem', borderRadius: '0.85rem', boxShadow: '0 20px 40px rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', gap: '0.85rem', border: '1px solid rgba(255,255,255,0.25)', animation: 'slideUpBottomSheet 0.3s ease' }}>
            <MessageCircle size={22} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.86rem', lineHeight: 1.4 }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: '0.15rem' }}>Simulasi Pesanan WhatsApp</div>
              {simulatedOrderToast}
            </div>
            <button type="button" onClick={() => setSimulatedOrderToast(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', opacity: 0.85, padding: '0.2rem' }}>
              <X size={18} />
            </button>
          </div>
        )}

        {/* Header Navigation */}
        {(portalTab === 'home' || portalTab === 'help' || portalTab === 'about' || portalTab === 'contact' || ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab)) && (
          <header className="portal-desktop-header" style={{ position: 'sticky', top: 0, zIndex: 100, backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}>
            <div className="container header-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 2rem', maxWidth: '1280px', margin: '0 auto' }}>
              {(portalTab === 'help' || portalTab === 'about' || portalTab === 'contact' || ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab)) ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <button
                    type="button"
                    onClick={handlePolicyBack}
                    className="btn-portal-secondary"
                    style={{ padding: '0.55rem 0.85rem', borderRadius: '0.5rem', minHeight: '44px' }}
                    title="Kembali"
                  >
                    <ChevronLeft size={18} />
                    <span>{sessionStorage.getItem('catavor_policy_return_tab') === 'register' ? 'Kembali ke Pilih Paket' : 'Kembali ke Beranda'}</span>
                  </button>
                  <span style={{ color: '#cbd5e1' }}>|</span>
                  <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                    {portalTab === 'help'
                      ? 'Pusat Bantuan'
                      : portalTab === 'about'
                        ? 'Tentang Kami'
                        : portalTab === 'contact'
                          ? 'Kontak Resmi'
                          : (POLICY_TAB_LABELS[portalTab as PolicyKey] || 'Kebijakan Platform')}
                  </span>
                </div>
              ) : (
                <>
                  {/* Brand Wordmark / Landing Desktop Logo */}
                  <div style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }} onClick={() => setPortalTab('home')}>
                    {dynamicPlatformLandingDesktopLogo ? (
                      <img
                        src={dynamicPlatformLandingDesktopLogo}
                        alt={desktopIdentity.brandName}
                        width={210}
                        height={42}
                        decoding="async"
                        style={{ height: '42px', width: 'auto', maxWidth: '210px', objectFit: 'contain', display: 'block' }}
                      />
                    ) : (
                      <span style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em' }}>
                        {desktopIdentity.brandName}
                      </span>
                    )}
                  </div>

                  {/* Desktop Nav Links */}
                  <nav className="portal-desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    {[
                      { id: 'catalog-types', label: 'Tipe Katalog' },
                      { id: 'features-section', label: 'Keunggulan' },
                      { id: 'steps-section', label: 'Cara Kerja' },
                      ...(platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false'
                        ? [{ id: 'escrow-partner', label: 'Transaksi Aman' }]
                        : []),
                      { id: 'pricing-desktop', label: 'Paket & Harga' },
                      { id: 'faq-section', label: 'FAQ' },
                    ].map((navItem) => (
                      <a
                        key={navItem.id}
                        href={`#${navItem.id}`}
                        className="portal-nav-link"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToStickyAnchor({
                            sectionId: navItem.id,
                            headerSelectorOrEl: '.portal-desktop-header',
                            breathingGapPx: 24,
                          });
                        }}
                      >
                        {navItem.label}
                      </a>
                    ))}
                  </nav>

                  {/* Header Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {token ? (() => {
                      const user = adminUser || (() => {
                        try { return JSON.parse(localStorage.getItem('catavor_user') || '{}'); } catch { return {}; }
                      })();
                      const isStaff = isPlatformAdmin(user);

                      const storesList: UserStoreSummary[] = (userStores && userStores.length > 0) ? userStores : (() => {
                        try {
                          const raw = localStorage.getItem('catavor_stores');
                          return raw ? JSON.parse(raw) : [];
                        } catch {
                          return [];
                        }
                      })();

                      const selectedSessionSlug = typeof window !== 'undefined' ? sessionStorage.getItem('catavor_active_slug_selected') : null;
                      const isSessionStoreValid = Boolean(selectedSessionSlug && storesList.some(s => s.slug?.toLowerCase() === selectedSessionSlug?.toLowerCase()));

                      const isSingleStore = storesList.length === 1 && Boolean(storesList[0]?.slug);
                      const isMultipleUnselected = storesList.length > 1 && !isSessionStoreValid;

                      let btnText = 'Kelola Toko';
                      let btnIcon = <Store size={16} />;

                      if (isStaff) {
                        btnText = 'Konsol Pengelola';
                        btnIcon = <ShieldCheck size={16} />;
                      } else if (isMultipleUnselected) {
                        btnText = 'Pilih Profil Katalog';
                        btnIcon = <Layers size={16} />;
                      } else if (storesList.length > 1 && isSessionStoreValid) {
                        btnText = 'Kelola Toko';
                        btnIcon = <Store size={16} />;
                      } else if (isSingleStore) {
                        btnText = 'Kelola Toko';
                        btnIcon = <Store size={16} />;
                      } else if (storesList.length === 0) {
                        btnText = 'Buat Katalog';
                        btnIcon = <Store size={16} />;
                      }

                      const handleClick = () => {
                        if (isStaff) {
                          setView('admin');
                          setStoreSlug(null);
                          window.history.pushState({}, '', '/admin');
                        } else if (isMultipleUnselected) {
                          setStoreSlug(null);
                          setIsFirstTimeLogin(true);
                          setShowStoreSwitcherModal(true);
                          fetchMyStores();
                          applyPublicStoreTheme('navy', { forcePublic: true });
                          window.history.pushState({ chooser: true }, '', '/catalogs');
                        } else if (storesList.length > 1 && isSessionStoreValid) {
                          const activeSlug = selectedSessionSlug!;
                          setStoreSlug(activeSlug);
                          setView('admin');
                          setAdminTab('items');
                          window.history.pushState({}, '', `/${activeSlug}/admin/items`);
                          loadData(activeSlug);
                          fetchMyQuota(true, activeSlug);
                          fetchMyStores();
                        } else if (isSingleStore) {
                          const singleSlug = storesList[0].slug;
                          try {
                            sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
                            localStorage.setItem('catavor_active_slug', singleSlug);
                          } catch {}
                          setStoreSlug(singleSlug);
                          setView('admin');
                          setAdminTab('items');
                          window.history.pushState({}, '', `/${singleSlug}/admin/items`);
                          loadData(singleSlug);
                          fetchMyQuota(true, singleSlug);
                          fetchMyStores();
                        } else {
                          setShowStoreSwitcherModal(true);
                          window.history.pushState({ chooser: true }, '', '/catalogs');
                        }
                      };

                      return (
                        <button
                          type="button"
                          className="btn-portal-primary"
                          onClick={handleClick}
                          style={{
                            padding: '0.55rem 1.15rem',
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            borderRadius: '0.65rem',
                            fontWeight: 700,
                            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.22)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {btnIcon}
                          <span>{btnText}</span>
                          <ArrowRight size={15} />
                        </button>
                      );
                    })() : (
                      <>
                        <button 
                          type="button"
                          onClick={() => setPortalTab('login')} 
                          className="portal-nav-link"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                        >
                          Masuk
                        </button>
                        <button 
                          type="button"
                          className="btn-portal-primary" 
                          onClick={() => handleLandingPlanSelect('free')} 
                        >
                          <span>Buat Katalog — Gratis</span>
                          <ArrowRight size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </header>
        )}

        {portalTab === 'home' && (
          <ErrorBoundary sectionName="Beranda Platform">
          <React.Suspense fallback={portalGateFallback}>
            <DesktopLandingHomeView
              desktopIdentity={desktopIdentity}
              dynamicFaqs={dynamicFaqs}
              dynamicPlatformLightLogo={dynamicPlatformLightLogo}
              expandedFaq={expandedFaq}
              getCleanDomain={getCleanDomain}
              handleLandingPlanSelect={handleLandingPlanSelect}
              platformSettings={platformSettings}
              safeRekberHref={safeRekberHref}
              setExpandedFaq={setExpandedFaq}
              setPortalTab={setPortalTab}
              subscriptionPlans={subscriptionPlans}
            />
          </React.Suspense>
          </ErrorBoundary>
        )}

        {portalTab === 'login' && (
          <ErrorBoundary sectionName="Halaman Masuk">
          {Boolean(token) ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '5rem 1.5rem', minHeight: 'calc(100vh - 120px)', alignItems: 'center' }}>
            <div style={{ textAlign: 'center', color: '#475569' }}>
              <Loader2 size={32} className="animate-spin" style={{ color: '#2563eb', margin: '0 auto 0.85rem' }} />
              <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 600 }}>Menyiapkan daftar profil katalog Anda...</p>
            </div>
          </div>
          ) : (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '5rem 1.5rem', minHeight: 'calc(100vh - 120px)', alignItems: 'center' }}>
            <div style={{ width: '100%', maxWidth: '420px', padding: '2.5rem 2.25rem', borderRadius: '1.25rem', background: '#ffffff', border: '1px solid #e2e8f0', boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.1), 0 0 1px rgba(15, 23, 42, 0.08)' }} className="animate-fade-in">
              <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
                {dynamicPlatformLightLogo ? (
                  <img
                    src={dynamicPlatformLightLogo}
                    alt={platformBranding.siteTitle || 'Catavor'}
                    width={200}
                    height={46}
                    decoding="async"
                    style={{ height: '46px', width: 'auto', maxWidth: '200px', objectFit: 'contain', display: 'block', margin: '0 auto 0.85rem auto' }}
                  />
                ) : (
                  <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#eff6ff', color: '#2563eb', border: '1px solid #dbeafe', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.85rem auto', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)' }}>
                    <Lock size={22} />
                  </div>
                )}
                <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem 0', letterSpacing: '-0.02em' }}>
                  Masuk Administrator
                </h2>
                <p style={{ color: '#64748b', fontSize: '0.82rem', margin: 0, lineHeight: 1.45 }}>
                  Kelola profil katalog &amp; pesanan bisnis Anda
                </p>
              </div>
              
              {loginError && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '0.75rem 0.9rem', borderRadius: '0.75rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', fontWeight: 600 }}>
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{loginError}</span>
                </div>
              )}

              {/* Google SSO Login Button */}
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
                <span>Masuk dengan Google</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', margin: '1.25rem 0', gap: '0.75rem' }}>
                <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU MASUK MANUAL</span>
                <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
              </div>

              <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div data-field-key="login_email">
                  <label htmlFor="desktop-portal-login-email" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.4rem', display: 'block' }}>Email Administrator</label>
                  <input 
                    id="desktop-portal-login-email"
                    type="email" 
                    autoComplete="email"
                    placeholder="nama@email.com" 
                    value={loginForm.email} 
                    onChange={(e) => {
                      setLoginForm({ ...loginForm, email: e.target.value });
                      if (loginFieldErrors.email) setLoginFieldErrors(prev => ({ ...prev, email: undefined }));
                    }}
                    style={{
                      width: '100%',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '0.75rem',
                      border: '1.5px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontSize: '0.88rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                      ...catalogInvalidInputStyle(loginFieldErrors.email)
                    }}
                  />
                  <CatalogFieldError message={loginFieldErrors.email} />
                </div>
                <div data-field-key="login_password">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <label htmlFor="desktop-portal-login-password" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>Kata Sandi</label>
                    <button
                      type="button"
                      onClick={() => openForgotPasswordModal(loginForm.email || '')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#1d4ed8',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      Lupa Kata Sandi?
                    </button>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input 
                      id="desktop-portal-login-password"
                      type={showPortalLoginPassword ? 'text' : 'password'} 
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi..." 
                      value={loginForm.password} 
                      onChange={(e) => {
                        setLoginForm({ ...loginForm, password: e.target.value });
                        if (loginFieldErrors.password) setLoginFieldErrors(prev => ({ ...prev, password: undefined }));
                      }}
                      style={{
                        width: '100%',
                        padding: '0.75rem 2.75rem 0.75rem 0.9rem',
                        borderRadius: '0.75rem',
                        border: '1.5px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        color: '#0f172a',
                        fontSize: '0.88rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                        ...catalogInvalidInputStyle(loginFieldErrors.password)
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPortalLoginPassword((prev) => !prev)}
                      aria-label={showPortalLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      title={showPortalLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      style={{
                        position: 'absolute',
                        right: '0.35rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '36px',
                        height: '36px',
                        background: 'none',
                        border: 'none',
                        color: '#475569',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0
                      }}
                    >
                      {showPortalLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <CatalogFieldError message={loginFieldErrors.password} />
                </div>
                <button 
                  type="submit" 
                  disabled={loginLoading}
                  style={{
                    width: '100%',
                    padding: '0.85rem',
                    borderRadius: '0.75rem',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    border: 'none',
                    cursor: loginLoading ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {loginLoading ? 'Memproses...' : 'Masuk Dashboard'}
                </button>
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
                    setPortalTab('home');
                    setLoginError(null);
                  }}
                >
                  <Home size={16} />
                  <span>Kembali ke Halaman Utama</span>
                </button>
              </form>
              <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.82rem', color: '#475569' }}>
                Belum punya akun katalog?{' '}
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', padding: 0, color: '#1d4ed8', cursor: 'pointer', fontWeight: 800, fontSize: 'inherit' }}
                  onClick={() => { setRegisterStep(1); setPortalTab('register'); }}
                >
                  Daftar Baru
                </button>
              </div>
            </div>
          </div>
          )}
          </ErrorBoundary>
        )}

        {portalTab === 'register' && (
          <ErrorBoundary sectionName="Pendaftaran Katalog">
          <React.Suspense fallback={portalGateFallback}>
            <DesktopRegisterWizardView
              agreeTerms={agreeTerms}
              agreeTermsError={agreeTermsError}
              dynamicPlatformLightLogo={dynamicPlatformLightLogo}
              fieldErrors={fieldErrors}
              goToRegisterStep={goToRegisterStep}
              handleGoogleSSO={handleGoogleSSO}
              handleOpenPolicy={handleOpenPolicy}
              handleRegisterSubmit={handleRegisterSubmit}
              platformBranding={platformBranding}
              regOTPCooldown={regOTPCooldown}
              regOtpNextAction={regOtpNextAction}
              regOtpNotice={regOtpNotice}
              registerError={registerError}
              registerForm={registerForm}
              registerLoading={registerLoading}
              registerPlan={registerPlan}
              registerStep={registerStep}
              resetRegisterFormState={resetRegisterFormState}
              setActivePolicyModal={setActivePolicyModal}
              setAgreeTerms={setAgreeTerms}
              setAgreeTermsError={setAgreeTermsError}
              setFieldErrors={setFieldErrors}
              setLoginForm={setLoginForm}
              setPortalTab={setPortalTab}
              setRegOTPCooldown={setRegOTPCooldown}
              setRegOtpNextAction={setRegOtpNextAction}
              setRegOtpNotice={setRegOtpNotice}
              setRegisterError={setRegisterError}
              setRegisterForm={setRegisterForm}
              setRegisterLoading={setRegisterLoading}
              setRegisterPlan={setRegisterPlan}
              setShowRegOTPModal={setShowRegOTPModal}
              setSlugStatus={setSlugStatus}
              setVerificationToken={setVerificationToken}
              showRegOTPModal={showRegOTPModal}
              showToast={showToast}
              slugChecking={slugChecking}
              slugStatus={slugStatus}
              subscriptionPlans={subscriptionPlans}
              validateStep1={validateStep1}
              validateStep2={validateStep2}
              verificationToken={verificationToken}
            />
          </React.Suspense>
          </ErrorBoundary>
        )}

        {portalTab === 'checkout' && !hasRegistrationCheckoutDraft(registerForm) && (
          <ErrorBoundary sectionName="Checkout Langganan">
          <SharedCheckoutOnboardingGate
            formFactor="desktop"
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
          />
          </ErrorBoundary>
        )}

        {portalTab === 'checkout' && hasRegistrationCheckoutDraft(registerForm) && (
          <ErrorBoundary sectionName="Checkout Langganan">
          <React.Suspense fallback={portalGateFallback}>
          <DesktopCheckoutView
            initialPlan={registerPlan}
            initialBilling={registerBillingCycle}
            plans={subscriptionPlans}
            onPlanChange={setRegisterPlan}
            onBack={handleBackToPlanSelect}
            onCancel={handleCancelCheckout}
            onNavigateToLogin={() => {
              setPortalTab('login');
              window.history.pushState({ tab: 'login' }, '', '/login');
            }}
            onSuccess={(registeredUser) => {
              clearRegistrationDrafts();
              const savedToken = getClientSessionMarker() || '';
              if (savedToken) setToken(savedToken);
              if (registeredUser) setAdminUser(registeredUser);
              try {
                const rawStores = localStorage.getItem('catavor_stores');
                if (rawStores) {
                  const parsedStores = JSON.parse(rawStores);
                  if (Array.isArray(parsedStores)) setUserStores(parsedStores);
                }
              } catch {}
              setIsPasswordChanged(true);
              const initialTheme = registeredUser?.store_theme || 'navy';
              applyMerchantAdminTheme();
              setSettingsForm(prev => ({ ...prev, store_theme: initialTheme }));

              const slug = registeredUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
              if (slug) {
                if (registeredUser?.id) saveUserActiveSlug(registeredUser.id, slug);
                localStorage.setItem('catavor_active_slug', slug);
                try { sessionStorage.setItem('catavor_active_slug_selected', slug); } catch {}
                setStoreSlug(slug);
                setPortalTab('home');
                setView('admin');
                setAdminTab('items');
                window.history.pushState({}, '', appendViewParam(`/${slug}/admin/items`));
                broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: registeredUser?.id || '0', token: savedToken });
                loadData(slug);
                fetchMyQuota();
                fetchNotificationsFromBackend(1, false);
                showToast('Pendaftaran berhasil! Selamat datang di Dashboard Toko Anda.', 'success');
              } else {
                setPortalTab('home');
                window.history.pushState({}, '', appendViewParam('/catalogs'));
              }
            }}
            platformSettings={platformSettings}
          />
          </React.Suspense>
          </ErrorBoundary>
        )}

          {['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab) && renderPolicyPage(portalTab as any)}
          {portalTab === 'help' && (
            <ErrorBoundary sectionName="Pusat Bantuan">
            <React.Suspense fallback={portalGateFallback}>
            <SharedPublicHelpPage
              formFactor="desktop"
              platformSettings={platformSettings}
              faqs={dynamicFaqs}
              onNavigate={(targetPath) => {
                window.history.pushState({}, '', targetPath);
                if (targetPath === '/terms') setPortalTab('terms');
                else if (targetPath === '/privacy') setPortalTab('privacy');
                else if (targetPath === '/tentang-kami' || targetPath === '/about') setPortalTab('about');
                else if (targetPath === '/kontak' || targetPath === '/contact') setPortalTab('contact');
                else if (targetPath === '/forgot-password') {
                  setPortalTab('login');
                  openForgotPasswordModal(loginForm.email || '');
                } else if (targetPath === '/login') setPortalTab('login');
                else window.location.href = targetPath;
              }}
            />
            </React.Suspense>
            </ErrorBoundary>
          )}
          {(portalTab === 'about' || portalTab === 'contact') && (
            <ErrorBoundary sectionName={portalTab === 'contact' ? 'Kontak Resmi' : 'Tentang Kami'}>
            <React.Suspense fallback={portalGateFallback}>
            <SharedPublicAboutContactPage
              mode={portalTab === 'contact' ? 'contact' : 'about'}
              formFactor="desktop"
              platformSettings={platformSettings}
              onNavigate={(targetPath) => {
                if (targetPath === '/tentang-kami' || targetPath === '/about') setPortalTab('about');
                else if (targetPath === '/kontak' || targetPath === '/contact') setPortalTab('contact');
                else if (targetPath === '/bantuan') setPortalTab('help');
                else if (targetPath === '/terms') setPortalTab('terms');
                else if (targetPath === '/privacy') setPortalTab('privacy');
                else window.location.href = targetPath;
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
            />
            </React.Suspense>
            </ErrorBoundary>
          )}
        </div>

        {/* Multi-Catalog Store Chooser Hub Modal (Desktop Portal) */}
        {Boolean(token) && showStoreSwitcherModal && (
        <ErrorBoundary sectionName="Pemilih Katalog">
        <React.Suspense fallback={null}>
        <StoreChooserModal
          isOpen={Boolean(token) && showStoreSwitcherModal}
          onClose={handleCloseStoreChooserModal}
          user={adminUser}
          stores={userStores}
          activeSlug={(() => {
            if (storeChooserComplianceAlert) return null;
            const isValid = (s?: string | null) => Boolean(s && !isReservedStoreSlug(s));
            const resolved = 
              (isValid(storeSlug) ? storeSlug : null) ||
              (isValid(resolveActiveStoreSlug()) ? resolveActiveStoreSlug() : null) ||
              (isValid(adminUser?.store_slug) ? adminUser?.store_slug : null);
            if (resolved && isValid(resolved)) return resolved;
            return null;
          })()}
          complianceAlert={storeChooserComplianceAlert}
          onSelectStore={(targetStore) => handleSwitchStore(targetStore.slug)}
          onCreateNewStore={() => {
            setShowCreateStoreModal(true);
          }}
          onLogout={handleLogout}
          switchingSlug={switchingStoreSlug}
          isFirstTimeLogin={isFirstTimeLogin}
          isCreateStoreOpen={Boolean(showCreateStoreModal)}
          createStoreLoading={Boolean(createStoreLoading)}
          createStoreTitleId="desktop-portal-create-store-title"
          onCancelCreateStore={() => {
            if (!createStoreLoading) setShowCreateStoreModal(false);
          }}
          createStoreContent={
            <DesktopCreateStoreModal
              embedded
              titleId="desktop-portal-create-store-title"
              formId="desktop-portal-create-store-form"
              checkCreateStoreSlug={checkCreateStoreSlug}
              createStoreError={createStoreError}
              createStoreFieldErrors={createStoreFieldErrors}
              createStoreForm={createStoreForm}
              createStoreLoading={createStoreLoading}
              createStoreSlugChecking={createStoreSlugChecking}
              createStoreSlugStatus={createStoreSlugStatus}
              handleCreateStoreSubmit={handleCreateStoreSubmit}
              reusableStoreWA={extractReusableStoreWhatsApp(userStores, storeSlug, settings?.whatsapp_number || settingsForm?.whatsapp_number)}
              setCreateStoreFieldErrors={setCreateStoreFieldErrors}
              setCreateStoreForm={setCreateStoreForm}
              setShowCreateStoreModal={setShowCreateStoreModal}
            />
          }
        />
        </React.Suspense>
        </ErrorBoundary>
        )}

        {/* Create Store Modal (standalone fallback when chooser is closed) */}
        {showCreateStoreModal && !(Boolean(token) && showStoreSwitcherModal) && (
  <ErrorBoundary sectionName="Buat Katalog Baru">
  <React.Suspense fallback={null}>
    <DesktopCreateStoreModal
      checkCreateStoreSlug={checkCreateStoreSlug}
      createStoreError={createStoreError}
      createStoreFieldErrors={createStoreFieldErrors}
      createStoreForm={createStoreForm}
      createStoreLoading={createStoreLoading}
      createStoreSlugChecking={createStoreSlugChecking}
      createStoreSlugStatus={createStoreSlugStatus}
      handleCreateStoreSubmit={handleCreateStoreSubmit}
      reusableStoreWA={extractReusableStoreWhatsApp(userStores, storeSlug, settings?.whatsapp_number || settingsForm?.whatsapp_number)}
      setCreateStoreFieldErrors={setCreateStoreFieldErrors}
      setCreateStoreForm={setCreateStoreForm}
      setShowCreateStoreModal={setShowCreateStoreModal}
    />
  </React.Suspense>
  </ErrorBoundary>
)}
        {renderRegOtpModal()}
        {renderForgotPasswordModal()}
      </>
    );
  
};
