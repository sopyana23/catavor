import { type UserStoreSummary, resolveActiveStoreSlug } from '../../utils/mobileAppConstants';
import { CookieConsentBanner } from '../../../../shared/monetization/CookieConsentBanner';
import { SwipeableToast } from '../SwipeableToast';
import { MessageCircle, X, ChevronLeft, Store, ShieldCheck, Layers, ArrowRight, Menu, ChevronRight, HelpCircle, Loader2, Lock, AlertCircle, Home, Plus, Check, AlertTriangle, Trash2 } from 'lucide-react';
import type { PolicyKey } from '../MobilePoliciesView';
import { isPlatformAdmin } from '../../utils/rbac';
import { scrollToStickyAnchor } from '../../../../shared/navigation/scrollAnchor';
import React from 'react';
import { CatalogFieldError } from '../../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../../shared/catalog/catalogFieldValidationStyles';
import { deriveAutoStoreSlug } from '../../../../shared/validation/commonFormValidation';
import { extractReusableStoreWhatsApp } from '../../../../shared/whatsapp/quickStoreWhatsApp';
import { StoreWhatsAppField } from '../../../../shared/whatsapp/StoreWhatsAppField';

const SharedPublicHelpPage = React.lazy(() => import('../../../../shared/support/SharedPublicHelpPage').then((m) => ({ default: m.SharedPublicHelpPage })));
const SharedPublicAboutContactPage = React.lazy(() => import('../../../../shared/platform/SharedPublicAboutContactPage').then((m) => ({ default: m.SharedPublicAboutContactPage })));
import { getStoreChooserAdminTheme } from '../../../../shared/theme/storeChooserTheme';
import { PUBLIC_PALETTES } from '../../../../shared/theme/storefrontThemeStudio';
import { useMerchantAdminTheme } from '../../../../shared/theme/merchantAdminTheme';
const StoreChooserSheet = React.lazy(() => import('../StoreChooserSheet').then((m) => ({ default: m.StoreChooserSheet })));

const MobileLandingHomeView = React.lazy(() => import('./MobileLandingHomeView').then((m) => ({ default: m.MobileLandingHomeView })));
const MobileRegisterWizardView = React.lazy(() => import('./MobileRegisterWizardView').then((m) => ({ default: m.MobileRegisterWizardView })));
const MobileCheckoutView = React.lazy(() => import('./MobileCheckoutView').then((m) => ({ default: m.MobileCheckoutView })));

export interface MobilePublicPortalShellProps {
  ctx: Record<string, any>;
}

export const MobilePublicPortalShell: React.FC<MobilePublicPortalShellProps> = ({ ctx }) => {
  const { adminDataTheme: merchantAdminDataTheme } = useMerchantAdminTheme(false);
  const {
    POLICY_TAB_LABELS,
    adminUser,
    cancelDragY,
    checkCreateStoreSlug,
    closeCancelModalWithAnimation,
    createStoreError,
    createStoreFieldErrors,
    createStoreForm,
    createStoreLoading,
    createStoreSlugChecking,
    createStoreSlugStatus,
    dynamicFaqs,
    dynamicPlatformLandingMobileLogo,
    dynamicPlatformLightLogo,
    fetchMyQuota,
    fetchMyStores,
    handleCancelDragStart,
    handleCloseStoreChooserModal,
    handleConfirmMobileCancel,
    handleCreateStoreSubmit,
    handleGoogleSSO,
    handleLandingPlanSelect,
    handleLoginSubmit,
    handleLogout,
    handlePolicyBack,
    handleSheetDragEnd,
    handleSheetDragMove,
    handleSheetDragStart,
    handleSwitchStore,
    isCancelDragging,
    isClosingCancelModal,
    isFirstTimeLogin,
    isReservedStoreSlug,
    isSheetDragging,
    loadData,
    loginError,
    loginFieldErrors,
    loginForm,
    loginLoading,
    loginRedirectPortal,
    mobileIdentity,
    openForgotPasswordModal,
    platformBranding,
    platformSettings,
    portalTab,
    renderMobileForgotPasswordModal,
    renderMobileRegOtpModal,
    renderPolicyPage,
    setActiveTab,
    setAdminSubTab,
    setCreateStoreFieldErrors,
    setCreateStoreForm,
    setIsFirstTimeLogin,
    setLoginError,
    setLoginFieldErrors,
    setLoginForm,
    setPortalTab,
    setRegisterStep,
    setShowCreateStoreModal,
    setShowMobilePortalMenu,
    setShowStoreSwitcherModal,
    setSimulatedOrderToast,
    setStoreSlug,
    setToast,
    setView,
    settings,
    settingsForm,
    sheetDragY,
    showCreateStoreModal,
    showMobileCancelModal,
    showMobilePortalMenu,
    showStoreSwitcherModal,
    simulatedOrderToast,
    storeChooserComplianceAlert,
    storeSlug,
    switchingStoreSlug,
    toast,
    token,
    userStores,
  } = ctx;

    return (
      <>
        <CookieConsentBanner
          settings={{ ...platformSettings, ...settings }}
          storePlan={settings?.plan}
          isAdminView={false}
          isPublicCatalog={false}
        />
        {/* Mobile Swipeable Toast Notification */}
        <SwipeableToast toast={toast} onClose={() => setToast(null)} position="top" />

        <div className="portal-container" style={{ minHeight: '100vh', color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", position: 'relative' }}>
          {/* Mobile Toast Notification */}
          {simulatedOrderToast && (
            <div style={{ position: 'fixed', bottom: '1rem', left: '1rem', right: '1rem', zIndex: 99999, background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: '#ffffff', padding: '0.85rem 1rem', borderRadius: '0.85rem', boxShadow: '0 15px 35px rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', gap: '0.65rem', border: '1px solid rgba(255,255,255,0.25)', animation: 'slideUpBottomSheet 0.3s ease' }}>
              <MessageCircle size={20} style={{ flexShrink: 0 }} />
              <div style={{ flex: 1, fontSize: '0.76rem', lineHeight: 1.35 }}>
                <div style={{ fontWeight: 800, fontSize: '0.8rem', marginBottom: '0.1rem' }}>Simulasi Pesanan WhatsApp</div>
                {simulatedOrderToast}
              </div>
              <button
                type="button"
                aria-label="Tutup notifikasi simulasi"
                onClick={() => setSimulatedOrderToast(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ffffff',
                  cursor: 'pointer',
                  opacity: 0.9,
                  minWidth: '44px',
                  minHeight: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginRight: '-0.5rem'
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Mobile Header (Shown on Home, Help, About, Contact, and Policy Pages) */}
          {(portalTab === 'home' || portalTab === 'help' || portalTab === 'about' || portalTab === 'contact' || ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab)) && (
            <header className={`portal-mobile-header${
              (portalTab === 'help' || portalTab === 'about' || portalTab === 'contact' || ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab))
                ? ' portal-mobile-header--policy'
                : ''
            }`}>
              <div className="container">
                {(portalTab === 'help' || portalTab === 'about' || portalTab === 'contact' || ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab)) ? (
                  <div className="mobile-header-bar" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <button type="button" onClick={handlePolicyBack} className="btn-back-circle btn-back-circle--policy" aria-label="Kembali" title="Kembali" style={{ minWidth: '44px', minHeight: '44px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a' }}>
                      <ChevronLeft size={20} />
                    </button>
                    <span style={{ color: '#cbd5e1' }}>|</span>
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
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
                  <div className="mobile-header-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                    <div
                      style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', minWidth: 0, flexShrink: 1 }}
                      onClick={() => {
                        setShowMobilePortalMenu(false);
                        setPortalTab('home');
                      }}
                    >
                      {dynamicPlatformLandingMobileLogo ? (
                        <img
                          src={dynamicPlatformLandingMobileLogo}
                          alt={mobileIdentity.brandName}
                          width={148}
                          height={30}
                          decoding="async"
                          style={{ height: '30px', width: 'auto', maxWidth: '148px', objectFit: 'contain', display: 'block' }}
                        />
                      ) : (
                        <span style={{ fontSize: '1.22rem', fontWeight: 800, color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                          {mobileIdentity.brandName}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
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
                        let btnIcon = <Store size={14} style={{ flexShrink: 0 }} />;

                        if (isStaff) {
                          btnText = 'Konsol';
                          btnIcon = <ShieldCheck size={14} style={{ flexShrink: 0 }} />;
                        } else if (isMultipleUnselected) {
                          btnText = 'Pilih Katalog';
                          btnIcon = <Layers size={14} style={{ flexShrink: 0 }} />;
                        } else if (storesList.length > 1 && isSessionStoreValid) {
                          btnText = 'Kelola Toko';
                          btnIcon = <Store size={14} style={{ flexShrink: 0 }} />;
                        } else if (isSingleStore) {
                          btnText = 'Kelola Toko';
                          btnIcon = <Store size={14} style={{ flexShrink: 0 }} />;
                        } else if (storesList.length === 0) {
                          btnText = 'Buat Katalog';
                          btnIcon = <Store size={14} style={{ flexShrink: 0 }} />;
                        }

                        const handleClick = () => {
                          setShowMobilePortalMenu(false);
                          if (isStaff) {
                            setActiveTab('admin');
                            setStoreSlug(null);
                            window.history.pushState({}, '', '/admin');
                          } else if (isMultipleUnselected) {
                            setStoreSlug(null);
                            setIsFirstTimeLogin(true);
                            setShowStoreSwitcherModal(true);
                            fetchMyStores();
                            document.documentElement.setAttribute('data-theme', 'navy');
                            document.body.setAttribute('data-theme', 'navy');
                            window.history.pushState({ chooser: true }, '', '/catalogs');
                          } else if (storesList.length > 1 && isSessionStoreValid) {
                            const activeSlug = selectedSessionSlug!;
                            setStoreSlug(activeSlug);
                            setView('tabs');
                            setActiveTab('admin');
                            setAdminSubTab('menu');
                            window.history.pushState({}, '', `/${activeSlug}/admin`);
                            loadData(activeSlug);
                            fetchMyQuota(true, activeSlug);
                            fetchMyStores(true);
                          } else if (isSingleStore) {
                            const singleSlug = storesList[0].slug;
                            try {
                              sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
                              localStorage.setItem('catavor_active_slug', singleSlug);
                            } catch { }
                            setStoreSlug(singleSlug);
                            setView('tabs');
                            setActiveTab('admin');
                            setAdminSubTab('menu');
                            window.history.pushState({}, '', `/${singleSlug}/admin`);
                            loadData(singleSlug);
                            fetchMyQuota(true, singleSlug);
                            fetchMyStores(true);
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
                              minHeight: '44px',
                              height: '44px',
                              padding: '0 0.78rem',
                              fontSize: '0.76rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              borderRadius: '0.55rem',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              boxShadow: '0 1px 3px rgba(37, 99, 235, 0.2)',
                              cursor: 'pointer'
                            }}
                          >
                            {btnIcon}
                            <span>{btnText}</span>
                            <ArrowRight size={13} style={{ flexShrink: 0 }} />
                          </button>
                        );
                      })() : (
                        <button
                          type="button"
                          onClick={() => {
                            setShowMobilePortalMenu(false);
                            setPortalTab('login');
                          }}
                          style={{
                            minHeight: '44px',
                            height: '44px',
                            padding: '0 0.85rem',
                            borderRadius: '0.55rem',
                            border: '1px solid #e2e8f0',
                            backgroundColor: '#f8fafc',
                            color: '#0f172a',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          Masuk
                        </button>
                      )}
                      <button
                        id="mobile-toggle-portal-nav"
                        type="button"
                        aria-label={showMobilePortalMenu ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                        aria-expanded={showMobilePortalMenu}
                        onClick={() => setShowMobilePortalMenu((v: any) => !v)}
                        style={{
                          width: '44px',
                          height: '44px',
                          minWidth: '44px',
                          borderRadius: '0.55rem',
                          border: showMobilePortalMenu ? '1px solid #bfdbfe' : '1px solid transparent',
                          backgroundColor: showMobilePortalMenu ? '#eff6ff' : 'transparent',
                          color: showMobilePortalMenu ? '#2563eb' : '#334155',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                          transition: 'background-color 0.15s ease, color 0.15s ease',
                        }}
                      >
                        {showMobilePortalMenu ? <X size={20} /> : <Menu size={20} />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {portalTab === 'home' && showMobilePortalMenu && (
                <nav
                  aria-label="Navigasi Halaman Mobile"
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    zIndex: 95,
                    borderTop: '1px solid #e2e8f0',
                    backgroundColor: 'rgba(255, 255, 255, 0.98)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    padding: '0.5rem 1.125rem 1rem',
                    maxHeight: 'calc(100dvh - 60px)',
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                    boxShadow: '0 14px 28px -8px rgba(15, 23, 42, 0.14)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {[
                      { id: 'catalog-types-mobile', label: 'Tipe Katalog' },
                      { id: 'features-mobile', label: 'Keunggulan' },
                      { id: 'steps-mobile', label: 'Cara Kerja' },
                      ...(platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false'
                        ? [{ id: 'escrow-partner-mobile', label: 'Transaksi Aman' }]
                        : []),
                      { id: 'pricing-mobile', label: 'Paket & Harga' },
                      { id: 'faq-mobile', label: 'FAQ' },
                    ].map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setShowMobilePortalMenu(false);
                          requestAnimationFrame(() => {
                            scrollToStickyAnchor({
                              sectionId: item.id,
                              headerSelectorOrEl: '.portal-mobile-header',
                              breathingGapPx: 20,
                            });
                          });
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0.5rem 0.25rem',
                          borderBottom: '1px solid #f1f5f9',
                          color: '#0f172a',
                          fontSize: '0.86rem',
                          fontWeight: 600,
                          textDecoration: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          boxSizing: 'border-box',
                        }}
                      >
                        <span>{item.label}</span>
                        <ChevronRight size={15} style={{ color: '#94a3b8', flexShrink: 0 }} />
                      </a>
                    ))}
                    <a
                      href="/bantuan"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowMobilePortalMenu(false);
                        setPortalTab('help');
                        window.history.pushState({ tab: 'help' }, '', '/bantuan');
                      }}
                      style={{
                        minHeight: '44px',
                        padding: '0.5rem 0.25rem',
                        color: '#2563eb',
                        fontSize: '0.86rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        boxSizing: 'border-box',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                        <HelpCircle size={15} />
                        <span>Pusat Bantuan</span>
                      </span>
                      <ChevronRight size={15} style={{ color: '#60a5fa', flexShrink: 0 }} />
                    </a>
                  </div>
                  {!token && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        paddingTop: '0.75rem',
                        borderTop: '1px solid #e2e8f0',
                        display: 'grid',
                        gridTemplateColumns: 'auto minmax(0, 1fr)',
                        gap: '0.6rem',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowMobilePortalMenu(false);
                          setPortalTab('login');
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0 1.15rem',
                          borderRadius: '0.55rem',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#0f172a',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                        }}
                      >
                        Masuk
                      </button>
                      <button
                        type="button"
                        className="btn-portal-primary"
                        onClick={() => {
                          setShowMobilePortalMenu(false);
                          handleLandingPlanSelect('free');
                        }}
                        style={{
                          minHeight: '44px',
                          padding: '0 0.9rem',
                          borderRadius: '0.55rem',
                          fontSize: '0.82rem',
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer',
                        }}
                      >
                        <span>Buat Katalog Gratis</span>
                        <ArrowRight size={14} style={{ flexShrink: 0 }} />
                      </button>
                    </div>
                  )}
                </nav>
              )}
            </header>
          )}

          {portalTab === 'home' && (
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', fontSize: '0.84rem', color: '#64748b' }}>Memuat halaman...</div>}>
              <MobileLandingHomeView ctx={ctx} />
            </React.Suspense>
          )}

          {/* LOGIN TAB VIEW MOBILE - CLEAN MODERN COMMERCE */}
          {portalTab === 'login' && (
            token ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '5rem 1.25rem', minHeight: 'calc(100vh - 120px)', alignItems: 'center' }}>
                <div style={{ textAlign: 'center' }}>
                  <Loader2 size={32} className="animate-spin" style={{ color: '#2563eb', margin: '0 auto 1rem' }} />
                  <p style={{ color: '#64748b', fontSize: '0.85rem', fontWeight: 600 }}>Mengarahkan ke dashboard...</p>
                </div>
              </div>
            ) : (
              <div style={{ padding: '2.5rem 1.25rem', maxWidth: '420px', margin: '0 auto' }}>
                <div style={{ width: '100%', padding: '2.25rem 1.6rem', borderRadius: '1.25rem', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', boxShadow: '0 12px 35px -8px rgba(15, 23, 42, 0.08)' }} className="animate-fade-in">
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    {dynamicPlatformLightLogo ? (
                      <img
                        src={dynamicPlatformLightLogo}
                        alt={platformBranding.siteTitle || 'Catavor'}
                        width={190}
                        height={42}
                        decoding="async"
                        style={{ height: '42px', width: 'auto', maxWidth: '190px', objectFit: 'contain', display: 'block', margin: '0 auto 0.75rem auto' }}
                      />
                    ) : (
                      <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto', border: '1px solid #dbeafe', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.1)' }}>
                        <Lock size={22} />
                      </div>
                    )}
                    <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.25rem 0', letterSpacing: '-0.02em' }}>
                      Masuk Administrator
                    </h2>
                    <p style={{ color: '#64748b', fontSize: '0.8rem', margin: 0, lineHeight: 1.45 }}>
                      Kelola profil katalog &amp; pesanan bisnis Anda
                    </p>
                  </div>

                  {loginError && (
                    <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '0.85rem 0.95rem', borderRadius: '0.75rem', fontSize: '0.82rem', marginBottom: '1.25rem', fontWeight: 600 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span style={{ lineHeight: 1.45 }}>{loginError}</span>
                      </div>
                      {loginRedirectPortal && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed #fca5a5' }}>
                          <button
                            type="button"
                            onClick={() => {
                              window.location.href = loginRedirectPortal;
                            }}
                            style={{
                              width: '100%',
                              minHeight: '44px',
                              padding: '0.6rem 0.85rem',
                              borderRadius: '0.5rem',
                              backgroundColor: '#b91c1c',
                              color: '#ffffff',
                              border: 'none',
                              fontWeight: 700,
                              fontSize: '0.78rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.4rem',
                              cursor: 'pointer'
                            }}
                          >
                            <span>{loginRedirectPortal === '/admin' ? 'Buka Portal Konsol Pengelola (/admin)' : 'Buka Portal Merchant (/login)'}</span>
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Google SSO Login Button Mobile */}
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
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.65rem',
                      marginBottom: '1.25rem',
                      cursor: 'pointer',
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
                    <span>Masuk dengan Google</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', margin: '1.25rem 0', gap: '0.5rem' }}>
                    <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
                    <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU MASUK MANUAL</span>
                    <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }} />
                  </div>

                  <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div data-field-key="login_email">
                      <label htmlFor="mobile-portal-login-email" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.35rem', display: 'block' }}>Email Administrator</label>
                      <input
                        id="mobile-portal-login-email"
                        type="email"
                        autoComplete="email"
                        placeholder="nama@email.com"
                        value={loginForm.email}
                        onChange={(e) => {
                          setLoginForm({ ...loginForm, email: e.target.value });
                          if (loginFieldErrors.email) setLoginFieldErrors((prev: any) => ({ ...prev, email: undefined }));
                        }}
                        style={{
                          width: '100%',
                          minHeight: '46px',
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.15rem' }}>
                        <label htmlFor="mobile-portal-login-password" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1e293b', margin: 0, display: 'block' }}>Kata Sandi</label>
                        <button
                          type="button"
                          onClick={() => openForgotPasswordModal(loginForm.email || '')}
                          style={{
                            background: 'none',
                            border: 'none',
                            minHeight: '44px',
                            padding: '0 0.35rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            fontSize: '0.74rem',
                            color: '#1d4ed8',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Lupa Kata Sandi?
                        </button>
                      </div>
                      <input
                        id="mobile-portal-login-password"
                        type="password"
                        autoComplete="current-password"
                        placeholder="Ketik kata sandi..."
                        value={loginForm.password}
                        onChange={(e) => {
                          setLoginForm({ ...loginForm, password: e.target.value });
                          if (loginFieldErrors.password) setLoginFieldErrors((prev: any) => ({ ...prev, password: undefined }));
                        }}
                        style={{
                          width: '100%',
                          minHeight: '46px',
                          padding: '0.75rem 0.9rem',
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
                      <CatalogFieldError message={loginFieldErrors.password} />
                    </div>
                    <button
                      type="submit"
                      disabled={loginLoading}
                      style={{
                        width: '100%',
                        minHeight: '48px',
                        padding: '0.8rem',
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
                        minHeight: '46px',
                        padding: '0.7rem',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        borderRadius: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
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
                      <Home size={15} />
                      <span>Kembali ke Beranda</span>
                    </button>
                  </form>
                  <div style={{ textAlign: 'center', marginTop: '0.9rem', fontSize: '0.78rem', color: '#475569' }}>
                    Belum punya akun?{' '}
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
                      onClick={() => { setRegisterStep(1); setPortalTab('register'); }}
                    >
                      Daftar Gratis
                    </button>
                  </div>
                </div>
              </div>
            )
          )}

          {/* REGISTER TAB VIEW MOBILE - CLEAN MODERN COMMERCE */}
          {portalTab === 'register' && (
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', fontSize: '0.84rem', color: '#64748b' }}>Memuat pendaftaran...</div>}>
              <MobileRegisterWizardView ctx={ctx} />
            </React.Suspense>
          )}

          {/* CHECKOUT TAB VIEW MOBILE - CLEAN MODERN COMMERCE */}
          {portalTab === 'checkout' && (
            <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', fontSize: '0.84rem', color: '#64748b' }}>Memuat checkout...</div>}>
              <MobileCheckoutView ctx={ctx} />
            </React.Suspense>
          )}

          {['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(portalTab) && renderPolicyPage(portalTab as any)}
          {portalTab === 'help' && (
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><SharedPublicHelpPage
              formFactor="mobile"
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
            /></React.Suspense>
          )}
          {(portalTab === 'about' || portalTab === 'contact') && (
            <React.Suspense fallback={<div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Memuat...</div>}><SharedPublicAboutContactPage
              mode={portalTab === 'contact' ? 'contact' : 'about'}
              formFactor="mobile"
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
            /></React.Suspense>
          )}
        </div>

        {/* ==========================================================
         STORE CHOOSER & SWITCHER BOTTOM SHEET (PORTAL / FRESH LOGIN)
         ========================================================== */}
        {Boolean(token) && showStoreSwitcherModal && !showCreateStoreModal && (
          <React.Suspense fallback={null}><StoreChooserSheet
            isOpen={Boolean(token) && showStoreSwitcherModal && !showCreateStoreModal}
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
          onClose={handleCloseStoreChooserModal}
          onLogout={handleLogout}
          switchingSlug={switchingStoreSlug}
          isFirstTimeLogin={isFirstTimeLogin}
        /></React.Suspense>
        )}

        {/* CREATE NEW STORE BOTTOM SHEET (MOBILE STANDARD WITH DRAG) */}
        {showCreateStoreModal && (() => {
          const createAdminTheme = getStoreChooserAdminTheme(merchantAdminDataTheme);
          return (
          <div
            data-theme={createAdminTheme.themeId}
            data-create-store-theme={createAdminTheme.themeId}
            className="bottom-sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-portal-create-store-title"
            style={{
              ...(createAdminTheme.cssVars as React.CSSProperties),
              fontFamily: createAdminTheme.fontFamily,
              zIndex: 100005,
            }}
            onClick={() => {
              if (!createStoreLoading) setShowCreateStoreModal(false);
            }}
          >
            <div
              className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`}
              onClick={(e) => e.stopPropagation()}
              style={{
                transform: `translateY(${Math.max(0, sheetDragY)}px)`,
                transition: isSheetDragging ? 'none' : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                maxHeight: '88vh',
                padding: '0.65rem 1.15rem calc(1.25rem + env(safe-area-inset-bottom, 0px))'
              }}
            >
              <div
                className="bottom-sheet-handle-bar"
                style={{ touchAction: 'none' }}
                onTouchStart={(e) => { if (!createStoreLoading) handleSheetDragStart(e.touches[0].clientY); }}
                onTouchMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.touches[0].clientY); }}
                onTouchEnd={() => handleSheetDragEnd('create_store')}
                onMouseDown={(e) => { if (!createStoreLoading) handleSheetDragStart(e.clientY); }}
                onMouseMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.clientY); }}
                onMouseUp={() => handleSheetDragEnd('create_store')}
              >
                <div className="bottom-sheet-handle" />
              </div>

              <div
                className="bottom-sheet-header"
                style={{ touchAction: 'none' }}
                onTouchStart={(e) => { if (!createStoreLoading) handleSheetDragStart(e.touches[0].clientY); }}
                onTouchMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.touches[0].clientY); }}
                onTouchEnd={() => handleSheetDragEnd('create_store')}
                onMouseDown={(e) => { if (!createStoreLoading) handleSheetDragStart(e.clientY); }}
                onMouseMove={(e) => { if (!createStoreLoading) handleSheetDragMove(e.clientY); }}
                onMouseUp={() => handleSheetDragEnd('create_store')}
              >
                <div className="bottom-sheet-title-box">
                  <Plus size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  <div>
                    <h3 id="mobile-portal-create-store-title" className="bottom-sheet-title">Buat Profil Katalog Baru</h3>
                  </div>
                </div>
              </div>

              {createStoreError && (
                <div
                  role="alert"
                  aria-live="assertive"
                  style={{ margin: '0.5rem 0.15rem 0', padding: '0.65rem 0.85rem', borderRadius: '0.6rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', fontSize: '0.75rem', fontWeight: 600 }}
                >
                  {createStoreError}
                </div>
              )}

              <div className="bottom-sheet-scrollable-body" style={{ maxHeight: '58vh', padding: '0.65rem 0.15rem', overscrollBehavior: 'contain' }}>
                <form id="create-store-portal-form" noValidate onSubmit={handleCreateStoreSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }} data-field-key="create_store_store_name">
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Nama Katalog / Brand / Usaha *
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      aria-invalid={Boolean(createStoreFieldErrors.store_name)}
                      disabled={createStoreLoading}
                      placeholder="Contoh: Studio Foto Kayu, Kedai Kopi Dua"
                      value={createStoreForm.store_name}
                      onChange={(e) => {
                        const name = e.target.value;
                        const prevAuto = deriveAutoStoreSlug(createStoreForm.store_name || '');
                        const shouldAutoUpdateSlug = !createStoreForm.store_slug || createStoreForm.store_slug === prevAuto;
                        const nextSlug = shouldAutoUpdateSlug ? deriveAutoStoreSlug(name) : createStoreForm.store_slug;
                        setCreateStoreForm((prev: any) => ({
                          ...prev,
                          store_name: name,
                          store_slug: nextSlug
                        }));
                        if (createStoreFieldErrors.store_name || createStoreFieldErrors.store_slug) {
                          setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_name: undefined, store_slug: undefined }));
                        }
                        if (shouldAutoUpdateSlug) checkCreateStoreSlug(nextSlug);
                      }}
                      style={{ fontSize: '0.85rem', padding: '0.65rem 0.85rem', borderRadius: '0.6rem', ...catalogInvalidInputStyle(createStoreFieldErrors.store_name) }}
                    />
                    <CatalogFieldError message={createStoreFieldErrors.store_name} />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }} data-field-key="create_store_store_slug">
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Link / URL Katalog *
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        className="form-input"
                        aria-invalid={Boolean(createStoreFieldErrors.store_slug)}
                        disabled={createStoreLoading}
                        placeholder="nama-katalog"
                        value={createStoreForm.store_slug}
                        onChange={(e) => {
                          const slugVal = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                          setCreateStoreForm((prev: any) => ({ ...prev, store_slug: slugVal }));
                          if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_slug: undefined }));
                          checkCreateStoreSlug(slugVal);
                        }}
                        style={{
                          fontSize: '0.85rem',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '0.6rem',
                          borderColor: createStoreFieldErrors.store_slug ? 'var(--danger)' : createStoreSlugStatus?.available === true ? 'var(--primary)' : createStoreSlugStatus?.available === false ? 'var(--danger)' : undefined,
                          ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug)
                        }}
                      />
                    </div>
                    <CatalogFieldError message={createStoreFieldErrors.store_slug} />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.25rem', fontSize: '0.68rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        catavor.com/<strong>{createStoreForm.store_slug || 'nama-katalog'}</strong>
                      </span>
                      {createStoreSlugChecking && <span style={{ color: 'var(--text-secondary)' }}>Mengecek...</span>}
                      {!createStoreSlugChecking && createStoreSlugStatus?.available === true && (
                        <span style={{ color: 'var(--primary)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          <Check size={11} />
                          <span>Tersedia</span>
                        </span>
                      )}
                      {!createStoreSlugChecking && createStoreSlugStatus?.available === false && (
                        <span style={{ color: 'var(--danger)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          <X size={11} />
                          <span>Sudah dipakai</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Slogan / Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Contoh: Jasa Pemotretan & Event Kreatif"
                      value={createStoreForm.store_slogan}
                      onChange={(e) => setCreateStoreForm((prev: any) => ({ ...prev, store_slogan: e.target.value }))}
                      style={{ fontSize: '0.85rem', padding: '0.65rem 0.85rem', borderRadius: '0.6rem' }}
                    />
                  </div>

                  <StoreWhatsAppField
                    id="mobile-portal-create-store-whatsapp"
                    dataFieldKey="create_store_whatsapp_number"
                    surface="themed"
                    compact
                    value={createStoreForm.whatsapp_number || ''}
                    onChange={(nextVal) => {
                      setCreateStoreForm((prev: any) => ({ ...prev, whatsapp_number: nextVal }));
                      if (createStoreFieldErrors.whatsapp_number) {
                        setCreateStoreFieldErrors((prev: any) => ({ ...prev, whatsapp_number: undefined }));
                      }
                    }}
                    error={createStoreFieldErrors.whatsapp_number}
                    disabled={createStoreLoading}
                    enterKeyHint="done"
                    reuseSuggestion={extractReusableStoreWhatsApp(userStores, storeSlug, settings?.whatsapp_number || settingsForm?.whatsapp_number)}
                  />

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
                      Tema Warna Tampilan
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.4rem' }}>
                      {PUBLIC_PALETTES.map(tm => {
                        const edge = tm.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
                        return (
                        <button
                          key={tm.id}
                          type="button"
                          onClick={() => setCreateStoreForm((prev: any) => ({ ...prev, store_theme: tm.id }))}
                          style={{
                            minHeight: '44px',
                            padding: '0.45rem 0.55rem',
                            borderRadius: '0.5rem',
                            border: createStoreForm.store_theme === tm.id ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                            backgroundColor: createStoreForm.store_theme === tm.id ? 'var(--primary-glow)' : 'var(--bg-deep)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', padding: '2px 3px', borderRadius: '5px', backgroundColor: tm.bgDeep, border: `1px solid ${edge}`, flexShrink: 0 }}>
                            <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: tm.bgCard, border: `1px solid ${edge}` }} />
                            <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: tm.primary }} />
                          </span>
                          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tm.name}</span>
                        </button>
                        );
                      })}
                    </div>
                  </div>
                </form>
              </div>

              <div style={{
                paddingTop: '0.65rem',
                borderTop: '1px solid var(--border-light)',
                marginTop: '0.35rem',
                display: 'flex',
                gap: '0.65rem',
                flexShrink: 0
              }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateStoreModal(false)}
                  disabled={createStoreLoading}
                  style={{ flex: 1, minHeight: '44px', padding: '0.75rem', borderRadius: '0.75rem', fontSize: '0.84rem', fontWeight: 700, cursor: createStoreLoading ? 'not-allowed' : 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="create-store-portal-form"
                  className="btn-primary"
                  disabled={createStoreLoading || createStoreSlugChecking}
                  style={{ flex: 2, minHeight: '44px', padding: '0.75rem', borderRadius: '0.75rem', fontSize: '0.84rem', fontWeight: 800, cursor: createStoreLoading ? 'not-allowed' : 'pointer', boxShadow: '0 4px 14px var(--primary-glow)' }}
                >
                  {createStoreLoading ? 'Membuat Profil...' : 'Buat Katalog & Buka'}
                </button>
              </div>
            </div>
          </div>
          );
        })()}

        {/* ==========================================================
         MOBILE CANCEL REGISTRATION BOTTOM SHEET (PORTAL / CHECKOUT)
         ========================================================== */}
        {showMobileCancelModal && (
          <div
            className={`bottom-sheet-backdrop ${isClosingCancelModal ? 'is-closing' : ''}`}
            style={{ zIndex: 100015 }}
            onClick={closeCancelModalWithAnimation}
          >
            <div
              className={`bottom-sheet-content ${isClosingCancelModal ? 'is-closing' : ''}`}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                if ((e.target as HTMLElement).closest('button, a, input')) return;
                handleCancelDragStart(e.touches[0].clientY);
              }}
              onMouseDown={(e) => {
                if ((e.target as HTMLElement).closest('button, a, input')) return;
                handleCancelDragStart(e.clientY);
              }}
              style={{
                transform: isClosingCancelModal ? 'translateY(100%)' : `translateY(${Math.max(0, cancelDragY)}px)`,
                transition: isCancelDragging ? 'none' : 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                maxHeight: '88vh',
                padding: '0.65rem 0 calc(1.75rem + env(safe-area-inset-bottom, 16px)) 0',
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                borderTopLeftRadius: '1.5rem',
                borderTopRightRadius: '1.5rem',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#ffffff',
                cursor: isCancelDragging ? 'grabbing' : 'default',
                userSelect: isCancelDragging ? 'none' : 'auto'
              }}
            >
              {/* Smooth Drag Handle Area */}
              <div
                className="bottom-sheet-handle-bar"
                style={{
                  touchAction: 'none',
                  cursor: isCancelDragging ? 'grabbing' : 'grab',
                  padding: '0.35rem 0 0.65rem'
                }}
              >
                <div className="bottom-sheet-handle" style={{ backgroundColor: '#cbd5e1' }} />
              </div>

              {/* Header (Interactive Drag Area with Vector Icon & Title) */}
              <div
                className="bottom-sheet-header"
                style={{
                  padding: '0 1.25rem 0.75rem',
                  borderBottom: '1px solid #e2e8f0',
                  cursor: isCancelDragging ? 'grabbing' : 'grab',
                  touchAction: 'none',
                  userSelect: 'none'
                }}
              >
                <div className="bottom-sheet-title-box" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fee2e2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <AlertTriangle size={18} color="#dc2626" />
                  </div>
                  <div>
                    <h3 className="bottom-sheet-title" style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
                      Batalkan Pendaftaran?
                    </h3>
                  </div>
                </div>
              </div>

              {/* Sheet Body Content */}
              <div style={{ padding: '1rem 1.25rem 0.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <p style={{
                  margin: 0,
                  fontSize: '0.85rem',
                  color: '#64748b',
                  lineHeight: 1.5
                }}>
                  Seluruh data profil usaha dan draf paket yang telah Anda isi akan dihapus. Anda akan diarahkan kembali ke Beranda.
                </p>

                {/* Action Buttons Stack */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.35rem' }}>
                  {/* Destructive Primary: Ya, Batalkan Pendaftaran */}
                  <button
                    type="button"
                    onClick={handleConfirmMobileCancel}
                    style={{
                      height: '46px',
                      width: '100%',
                      borderRadius: '0.85rem',
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 4px 14px rgba(220, 38, 38, 0.3)',
                      WebkitTapHighlightColor: 'transparent'
                    }}
                  >
                    <Trash2 size={17} />
                    <span>Ya, Batalkan Pendaftaran</span>
                  </button>

                  {/* Secondary: Lanjutkan Pembayaran */}
                  <button
                    type="button"
                    onClick={closeCancelModalWithAnimation}
                    style={{
                      height: '44px',
                      width: '100%',
                      borderRadius: '0.85rem',
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      color: '#334155',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      WebkitTapHighlightColor: 'transparent'
                    }}
                  >
                    <span>Lanjutkan Pembayaran</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {renderMobileRegOtpModal()}
        {renderMobileForgotPasswordModal()}
      </>
    );
  
};

export default MobilePublicPortalShell;
