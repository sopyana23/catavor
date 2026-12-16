import { createPortal } from 'react-dom';
import { MerchantPageBoundary } from '../../../shared/navigation/MerchantPageBoundary';
import '../styles/publicLanding.css';
import '../styles/tabletWorkspace.css';
import '../styles/tabletAbout.css';
import '../../../shared/theme/storefrontAboutLayouts.css';
import { COOKIE_SESSION_MARKER, getClientSessionMarker, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { readSafeRegistrationDraft } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { buildPreviewStorePath, buildPublicStorePath, isPreviewPathname } from '../../../shared/custom-domain/hostContext';
import { sanitizeInternalNextPath, verifyStoreOwnershipForSlug } from '../../../shared/auth/storeOwnership';
import { fetchStorePreviewProfile } from '../../../shared/store/storeProfileFetcher';
import { hasRegistrationCheckoutDraft, resolvePortalTabPath } from '../../../shared/navigation/portalTabRoute';
import { hasPendingCatalogChooserNotice } from '../../../shared/store/catalogLifecycleSync';
import { lazyWithRetry, readSafeLocalJson } from '../../../shared/feedback/lazyWithRetry';
const CookieConsentBanner = lazyWithRetry(() => import('../../../shared/monetization/CookieConsentBanner').then(m => ({ default: m.CookieConsentBanner })));
const SharedCheckoutOnboardingGate = lazyWithRetry(() => import('../../../shared/subscription/SharedCheckoutOnboardingGate').then(m => ({ default: m.SharedCheckoutOnboardingGate })));
import { ErrorBoundary } from '../components/ErrorBoundary';
import { isTokenExpired } from '../utils/auth';
import { appendViewParam, broadcastAuthEvent, clearRegistrationDrafts, hasValidSessionToken, resolveAuthenticatedRedirect, saveUserActiveSlug } from '../utils/authSync';
import { smartBack } from '../utils/navigation';
import { isPlatformAdmin } from '../utils/rbac';
import type { UserRBACInfo } from '../utils/rbac';
import { ChevronLeft } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RESERVED_SLUGS } from '../utils/tabletRouteHelpers';
import { TabletGlobalSecurityModal, TabletAppInitializingGate } from '../components/TabletAppShellGates';
import { useTabletLifecycleAndRouting } from '../hooks/useTabletLifecycleAndRouting';
import { useTabletAuthSession } from '../hooks/useTabletAuthSession';
const MFAChallengeView = lazyWithRetry(() => import('../components/MFAChallengeView').then(m => ({ default: m.MFAChallengeView })));
const MFAOnboardingModal = lazyWithRetry(() => import('../components/MFAOnboardingModal').then(m => ({ default: m.MFAOnboardingModal })));
const SharedForgotPasswordModal = lazyWithRetry(() => import('../../../shared/auth/SharedForgotPasswordModal').then(m => ({ default: m.SharedForgotPasswordModal })));
const SharedPublicAboutContactPage = lazyWithRetry(() => import('../../../shared/platform/SharedPublicAboutContactPage').then(m => ({ default: m.SharedPublicAboutContactPage })));
const SharedPublicHelpPage = lazyWithRetry(() => import('../../../shared/support/SharedPublicHelpPage').then(m => ({ default: m.SharedPublicHelpPage })));
const TabletCheckoutView = lazyWithRetry(() => import('../components/TabletCheckoutView').then(m => ({ default: m.TabletCheckoutView })));
const TabletMerchantAdmin = lazyWithRetry(() => import('../components/TabletMerchantAdmin').then(m => ({ default: m.TabletMerchantAdmin })));
const TabletPlatformConsole = lazyWithRetry(() => import('../components/TabletPlatformConsole').then(m => ({ default: m.TabletPlatformConsole })));
const TabletPoliciesView = lazyWithRetry(() => import('../components/TabletPoliciesView').then(m => ({ default: m.TabletPoliciesView })));
const TabletPublicLanding = lazyWithRetry(() => import('../components/TabletPublicLanding').then(m => ({ default: m.TabletPublicLanding })));
const TabletRegisterView = lazyWithRetry(() => import('../components/TabletRegisterView').then(m => ({ default: m.TabletRegisterView })));
const TabletStoreCatalog = lazyWithRetry(() => import('../components/TabletStoreCatalog').then(m => ({ default: m.TabletStoreCatalog })));
const TabletAuthGatesView = lazyWithRetry(() => import('../views/TabletAuthGatesView').then(m => ({ default: m.TabletAuthGatesView })));

export const TabletFullWorkspaceApp: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => getClientSessionMarker() || '');
  const [currentUser, setCurrentUser] = useState<UserRBACInfo | null>(() => readSafeLocalJson('catavor_user', null));
  const handleUnauthorizedRef = useRef<(msg?: string, redirectUrl?: string) => void>(() => {});

  const {
    activeSlug,
    currentPath,
    dynamicPlatformDarkLogo,
    dynamicPlatformLightLogo,
    forgotEmail,
    forgotOtpPrefill,
    forgotPasswordStep,
    handleThemeChange,
    initialProofUrl,
    initialSubscriptionOrders,
    isAppInitializing,
    isPlatformAdminPath,
    navigateTo,
    openForgotPasswordModal,
    platformBranding,
    platformFaqs,
    platformSettings,
    rekberSettings,
    setActiveSlug,
    setShowForgotPasswordModal,
    setStoreTheme,
    setTabletCatalogAdCtx,
    showForgotPasswordModal,
    storeInfo,
    storeTheme,
    subscriptionPlans,
    tabletCatalogAdCtx,
  } = useTabletLifecycleAndRouting({
    token,
    setToken,
    currentUser,
    setCurrentUser,
    handleUnauthorizedRef,
  });

  const {
    handleAdminLogout,
    handleGoogleSSO,
    handleLoginSubmit,
    handleLogout,
    handleMFAVerified,
    handleUnauthorized,
    isAboutRoute,
    isCatalogChooser,
    isCheckoutRoute,
    isContactRoute,
    isHelpRoute,
    isLoginRoute,
    isPolicyRoute,
    isRegisterRoute,
    isStoreAdminRoute,
    loginEmail,
    loginError,
    loginFieldErrors,
    loginLoading,
    loginPassword,
    loginRedirectPortal,
    merchantSlug,
    mfaChallenge,
    mfaSetupPending,
    setLoginEmail,
    setLoginError,
    setLoginFieldErrors,
    setLoginPassword,
    setMfaChallenge,
    setMfaSetupPending,
  } = useTabletAuthSession({
    activeSlug,
    currentPath,
    currentUser,
    isPlatformAdminPath,
    navigateTo,
    platformSettings,
    setActiveSlug,
    setCurrentUser,
    setStoreTheme,
    setToken,
    token,
  });

  useLayoutEffect(() => {
    handleUnauthorizedRef.current = handleUnauthorized;
  });

  // Safe post-render redirects for auth/route guards (never mutate router state during render).
  useEffect(() => {
    if (isAppInitializing) return;
    if (isCatalogChooser && !token) {
      navigateTo('/login');
      return;
    }
    if (isCatalogChooser && token) {
      let storesList: any[] = readSafeLocalJson<any[]>('catavor_stores', []);
      if (!Array.isArray(storesList) || storesList.length === 0) {
        storesList = Array.isArray((currentUser as any)?.stores) ? (currentUser as any).stores : [];
      }
      storesList = storesList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
      const bannedStoresList = readSafeLocalJson<any[]>('catavor_banned_stores', []);
      const hasBannedStores = Array.isArray(bannedStoresList) && bannedStoresList.length > 0;
      if (!hasPendingCatalogChooserNotice() && !hasBannedStores && storesList.length === 1) {
        const singleSlug = storesList[0].slug;
        try {
          sessionStorage.setItem('catavor_active_slug_selected', singleSlug);
          localStorage.setItem('catavor_active_slug', singleSlug);
        } catch { }
        navigateTo(`/${singleSlug}/admin`);
        return;
      }
    }
    if ((isCheckoutRoute || isRegisterRoute) && hasValidSessionToken()) {
      clearRegistrationDrafts();
      navigateTo(resolveAuthenticatedRedirect(currentUser));
      return;
    }
    if (isLoginRoute) {
      const curToken = token || getClientSessionMarker();
      if (curToken && !isTokenExpired(curToken)) {
        navigateTo(resolveAuthenticatedRedirect(currentUser));
      }
    }
  }, [isAppInitializing, isCatalogChooser, isCheckoutRoute, isRegisterRoute, isLoginRoute, token, currentUser, navigateTo]);

  const isStorePreviewRoute = Boolean(activeSlug) && isPreviewPathname(currentPath);
  const [previewVerifyState, setPreviewVerifyState] = useState<{ slug: string | null; status: 'idle' | 'checking' | 'allowed' | 'forbidden' }>({
    slug: null,
    status: 'idle',
  });

  useEffect(() => {
    if (!isStorePreviewRoute || !activeSlug) {
      setPreviewVerifyState((prev) => (prev.status === 'idle' && prev.slug === null ? prev : { slug: null, status: 'idle' }));
      return;
    }
    if (isAppInitializing) return;

    const cleanSlug = activeSlug.trim().toLowerCase();
    if (!token) {
      const nextSafe = sanitizeInternalNextPath(window.location.pathname + window.location.search) || buildPreviewStorePath(cleanSlug);
      setPreviewVerifyState({ slug: cleanSlug, status: 'forbidden' });
      navigateTo(`/${cleanSlug}/login?next=${encodeURIComponent(nextSafe)}`);
      return;
    }

    let parsedUserStores: any[] = [];
    try {
      const raw = localStorage.getItem('catavor_stores');
      if (raw) parsedUserStores = JSON.parse(raw);
    } catch {}

    if (currentUser && !verifyStoreOwnershipForSlug({ slug: cleanSlug, token, adminUser: currentUser, userStores: parsedUserStores })) {
      setPreviewVerifyState({ slug: cleanSlug, status: 'forbidden' });
      window.location.replace(`${buildPublicStorePath(cleanSlug)}${window.location.search}`);
      return;
    }

    let cancelled = false;
    setPreviewVerifyState({ slug: cleanSlug, status: 'checking' });
    void fetchStorePreviewProfile(cleanSlug).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setPreviewVerifyState({ slug: cleanSlug, status: 'allowed' });
      } else if (res.status === 401) {
        const nextSafe = sanitizeInternalNextPath(window.location.pathname + window.location.search) || buildPreviewStorePath(cleanSlug);
        setPreviewVerifyState({ slug: cleanSlug, status: 'forbidden' });
        navigateTo(`/${cleanSlug}/login?next=${encodeURIComponent(nextSafe)}`);
      } else if (res.status === 403 || res.status === 404) {
        setPreviewVerifyState({ slug: cleanSlug, status: 'forbidden' });
        window.location.replace(`${buildPublicStorePath(cleanSlug)}${window.location.search}`);
      } else {
        setPreviewVerifyState({
          slug: cleanSlug,
          status: verifyStoreOwnershipForSlug({ slug: cleanSlug, token, adminUser: currentUser, userStores: parsedUserStores })
            ? 'allowed'
            : 'forbidden',
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isStorePreviewRoute, activeSlug, isAppInitializing, token, currentUser, navigateTo]);

  const initializingGateNode = (
    <TabletAppInitializingGate
      activeSlug={activeSlug}
      currentPath={currentPath}
      isMerchantAdmin={Boolean(isStoreAdminRoute)}
      storeInfo={storeInfo}
      storeTheme={storeTheme}
      dynamicPlatformLightLogo={dynamicPlatformLightLogo}
      dynamicPlatformDarkLogo={dynamicPlatformDarkLogo}
      platformBranding={platformBranding}
    />
  );

  const renderContent = () => {
  // 1. PUBLIC STORE CATALOG ROUTE (e.g. /:slug and not admin, platform, ops, or login)

  if (activeSlug && !isStoreAdminRoute && !isLoginRoute && !isPlatformAdminPath) {
    if (isStorePreviewRoute) {
      if (previewVerifyState.status !== 'allowed') {
        return initializingGateNode;
      }
      return (
        <React.Suspense fallback={initializingGateNode}>
          <TabletStoreCatalog
            slug={activeSlug}
            isPreviewMode={true}
            onBackToAdmin={() => navigateTo(`/${activeSlug}/admin/items`)}
            onBackToExplore={() => smartBack('/')}
            onAdContextChange={setTabletCatalogAdCtx}
          />
        </React.Suspense>
      );
    }
    return (
      <ErrorBoundary sectionName="Katalog Toko">
        <React.Suspense fallback={initializingGateNode}>
          <TabletStoreCatalog
            slug={activeSlug}
            isPreviewMode={false}
            onBackToExplore={() => smartBack('/')}
            onAdContextChange={setTabletCatalogAdCtx}
          />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  // 2. DEDICATED PLATFORM ADMIN CONSOLE & LOGIN (/admin, /platform, /ops)
  if (isPlatformAdminPath) {
    // 2A. Authenticated Platform Staff
    if (token && isPlatformAdmin(currentUser)) {
      return (
        <ErrorBoundary sectionName="Konsol Pengelola">
          <React.Suspense fallback={initializingGateNode}>
            <TabletPlatformConsole
              token={token}
              currentUser={currentUser}
              onLogout={handleAdminLogout}
            />
          </React.Suspense>
        </ErrorBoundary>
      );
    }

    // 2B. Authenticated but NON-PLATFORM STAFF (Merchant logged in attempting /admin access)
    if (token && currentUser && !isPlatformAdmin(currentUser)) {
      const merchantSlug = currentUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
      // Pure ops & internal platform admin paths require platform staff privileges
      if (currentPath === '/platform' || currentPath.startsWith('/platform/') || currentPath === '/ops' || currentPath.startsWith('/ops/')) {
        return (
          <ErrorBoundary sectionName="Akses Dibatasi">
            <React.Suspense fallback={initializingGateNode}>
              <TabletAuthGatesView mode="platform_denied" activeSlug={activeSlug} currentUser={currentUser} dynamicPlatformDarkLogo={dynamicPlatformDarkLogo} dynamicPlatformLightLogo={dynamicPlatformLightLogo} handleGoogleSSO={handleGoogleSSO} handleLoginSubmit={handleLoginSubmit} handleLogout={handleLogout} loginEmail={loginEmail} loginError={loginError} loginFieldErrors={loginFieldErrors} loginLoading={loginLoading} loginPassword={loginPassword} loginRedirectPortal={loginRedirectPortal} merchantSlug={merchantSlug} navigateTo={navigateTo} openForgotPasswordModal={openForgotPasswordModal} platformBranding={platformBranding} setLoginEmail={setLoginEmail} setLoginError={setLoginError} setLoginFieldErrors={setLoginFieldErrors} setLoginPassword={setLoginPassword} storeInfo={storeInfo} />
            </React.Suspense>
          </ErrorBoundary>
        );
      }

      // Seamless Merchant Experience: When merchant visits generic /admin, auto-redirect directly to their dashboard!
      const redirectUrl = resolveAuthenticatedRedirect(currentUser, merchantSlug);
      const pathOnly = redirectUrl.split('?')[0].toLowerCase();
      if (pathOnly !== '/admin') {
        window.location.replace(redirectUrl);
      } else {
        window.location.replace(appendViewParam(merchantSlug ? `/${merchantSlug}/admin` : '/catalogs'));
      }
      return (
        <div style={{
          minHeight: '100vh',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--bg-deep)',
          color: 'var(--text-primary)'
        }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Mengarahkan ke dashboard katalog...</div>
        </div>
      );
    }

    // 2C. Unauthenticated on Platform Admin Route -> Dedicated Platform Staff Login Screen
    return (
      <ErrorBoundary sectionName="Halaman Masuk Staf">
        <React.Suspense fallback={initializingGateNode}>
          <TabletAuthGatesView mode="platform_login" activeSlug={activeSlug} currentUser={currentUser} dynamicPlatformDarkLogo={dynamicPlatformDarkLogo} dynamicPlatformLightLogo={dynamicPlatformLightLogo} handleGoogleSSO={handleGoogleSSO} handleLoginSubmit={handleLoginSubmit} handleLogout={handleLogout} loginEmail={loginEmail} loginError={loginError} loginFieldErrors={loginFieldErrors} loginLoading={loginLoading} loginPassword={loginPassword} loginRedirectPortal={loginRedirectPortal} merchantSlug={merchantSlug} navigateTo={navigateTo} openForgotPasswordModal={openForgotPasswordModal} platformBranding={platformBranding} setLoginEmail={setLoginEmail} setLoginError={setLoginError} setLoginFieldErrors={setLoginFieldErrors} setLoginPassword={setLoginPassword} storeInfo={storeInfo} />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  // 3. STORE ADMIN ROUTE (/:slug/admin) & CATALOG CHOOSER (/catalogs)
  if (isStoreAdminRoute || isCatalogChooser) {
    if (!token) {
      if (isCatalogChooser) {
        return initializingGateNode;
      }
      return (
        <ErrorBoundary sectionName="Halaman Masuk Toko">
          <React.Suspense fallback={initializingGateNode}>
            <TabletAuthGatesView mode="store_admin_login" activeSlug={activeSlug} currentUser={currentUser} dynamicPlatformDarkLogo={dynamicPlatformDarkLogo} dynamicPlatformLightLogo={dynamicPlatformLightLogo} handleGoogleSSO={handleGoogleSSO} handleLoginSubmit={handleLoginSubmit} handleLogout={handleLogout} loginEmail={loginEmail} loginError={loginError} loginFieldErrors={loginFieldErrors} loginLoading={loginLoading} loginPassword={loginPassword} loginRedirectPortal={loginRedirectPortal} merchantSlug={merchantSlug} navigateTo={navigateTo} openForgotPasswordModal={openForgotPasswordModal} platformBranding={platformBranding} setLoginEmail={setLoginEmail} setLoginError={setLoginError} setLoginFieldErrors={setLoginFieldErrors} setLoginPassword={setLoginPassword} storeInfo={storeInfo} />
          </React.Suspense>
        </ErrorBoundary>
      );
    }

    if (isCatalogChooser) {
      let storesList: any[] = readSafeLocalJson<any[]>('catavor_stores', []);
      if (!Array.isArray(storesList) || !storesList.length) {
        storesList = Array.isArray((currentUser as any)?.stores) ? (currentUser as any).stores : [];
      }
      storesList = storesList.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted);
      const bannedStoresList = readSafeLocalJson<any[]>('catavor_banned_stores', []);
      const hasBannedStores = Array.isArray(bannedStoresList) && bannedStoresList.length > 0;
      if (!hasPendingCatalogChooserNotice() && !hasBannedStores && storesList.length === 1) {
        return initializingGateNode;
      }
    }

    return (
      <ErrorBoundary sectionName="Panel Admin Toko">
        <MerchantPageBoundary fallback={createPortal(initializingGateNode, document.body)}>
          <TabletMerchantAdmin
          token={token}
          currentUser={currentUser}
          storeSlug={isCatalogChooser ? '' : (activeSlug || merchantSlug || '')}
          initialOpenStoreChooser={isCatalogChooser}
          onLogout={() => handleLogout('/login')}
          onUnauthorized={(msg) => handleUnauthorized(msg, '/login')}
          onTokenUpdate={() => {
            markClientSessionActive();
            setToken(COOKIE_SESSION_MARKER);
          }}
          onViewPublicCatalog={() => navigateTo(activeSlug ? buildPreviewStorePath(activeSlug) : '/')}
          onThemeChange={handleThemeChange}
          initialProofUrl={initialProofUrl}
          initialOrders={initialSubscriptionOrders}
        />
      </MerchantPageBoundary>
      </ErrorBoundary>
    );
  }

  // 3B. DEDICATED CHECKOUT ROUTE (/checkout)
  if (isCheckoutRoute) {
    if (hasValidSessionToken()) {
      return initializingGateNode;
    }
    const registerForm: any = readSafeRegistrationDraft() || {};
    const qPlan = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('plan') : null;
    const qBilling = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('billing') : null;
    const resolvedPlan = (qPlan === 'pro_business' || qPlan === 'pro_starter' || qPlan === 'free')
      ? qPlan
      : ((sessionStorage.getItem('catavor_register_plan') as any) || 'free');
    const resolvedBilling = (qBilling === 'annual' || qBilling === 'monthly')
      ? qBilling
      : ((sessionStorage.getItem('catavor_register_billing') as any) || 'monthly');

    if (!hasRegistrationCheckoutDraft(registerForm)) {
      const regTarget = resolvedPlan && resolvedPlan !== 'free'
        ? `/register?plan=${resolvedPlan}`
        : '/register';
      return (
        <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-deep, #f8fafc)', color: 'var(--text-primary, #0f172a)' }}>
          <ErrorBoundary sectionName="Checkout Langganan">
            <React.Suspense fallback={null}>
            <SharedCheckoutOnboardingGate
              formFactor="tablet"
              selectedPlan={resolvedPlan}
              onStartRegister={() => navigateTo(regTarget)}
              onGoToLogin={() => navigateTo('/login')}
              onBackHome={() => navigateTo('/')}
            />
            </React.Suspense>
          </ErrorBoundary>
        </div>
      );
    }

    return (
      <ErrorBoundary sectionName="Checkout Langganan">
        <React.Suspense fallback={initializingGateNode}>
          <TabletCheckoutView
          initialPlan={resolvedPlan}
          initialBilling={resolvedBilling}
          onBack={() => {
            navigateTo(`/register/step-3?plan=${resolvedPlan}`);
          }}
          onNavigateToLogin={() => navigateTo('/login')}
          onCancel={() => {
            clearRegistrationDrafts();
            navigateTo('/');
          }}
          onSuccess={(regUser) => {
            const savedToken = getClientSessionMarker() || '';
            if (savedToken) setToken(savedToken);
            if (regUser) setCurrentUser(regUser);
            setStoreTheme(regUser?.store_theme || 'navy');
            clearRegistrationDrafts();
            const targetSlug = regUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
            if (targetSlug) {
              if (regUser?.id) saveUserActiveSlug(regUser.id, targetSlug);
              localStorage.setItem('catavor_active_slug', targetSlug);
              try { sessionStorage.setItem('catavor_active_slug_selected', targetSlug); } catch {}
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: regUser?.id || '0', token: savedToken });
              navigateTo(appendViewParam(`/${targetSlug}/admin`));
            } else {
              navigateTo(appendViewParam('/login'));
            }
          }}
        />
      </React.Suspense>
      </ErrorBoundary>
    );
  }

  // 3C. DEDICATED MULTI-STEP REGISTRATION ROUTE (/register, /register/step-2, /register/step-3)
  if (isRegisterRoute) {
    if (hasValidSessionToken()) {
      return initializingGateNode;
    }

    let regStep: 1 | 2 | 3 = 1;
    if (currentPath === '/register/step-2') regStep = 2;
    else if (currentPath === '/register/step-3') regStep = 3;

    return (
      <ErrorBoundary sectionName="Pendaftaran Katalog">
        <React.Suspense fallback={initializingGateNode}>
          <TabletRegisterView
          initialStep={regStep}
          onNavigateStep={(step) => {
            if (step === 1) navigateTo('/register');
            else if (step === 2) navigateTo('/register/step-2');
            else if (step === 3) {
              const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
              navigateTo(`/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
            }
          }}
          onProceedToCheckout={(plan) => {
            navigateTo(`/checkout?plan=${plan}&billing=monthly`);
          }}
          onCancel={() => {
            clearRegistrationDrafts();
            navigateTo('/');
          }}
          onLoginClick={(email) => {
            if (email) setLoginEmail(email);
            navigateTo('/login');
          }}
          onSuccess={(regUser) => {
            const savedToken = getClientSessionMarker() || '';
            if (savedToken) setToken(savedToken);
            if (regUser) setCurrentUser(regUser);
            setStoreTheme(regUser?.store_theme || 'navy');
            clearRegistrationDrafts();
            const targetSlug = regUser?.store_slug || localStorage.getItem('catavor_active_slug') || '';
            if (targetSlug) {
              if (regUser?.id) saveUserActiveSlug(regUser.id, targetSlug);
              localStorage.setItem('catavor_active_slug', targetSlug);
              try { sessionStorage.setItem('catavor_active_slug_selected', targetSlug); } catch {}
              broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: regUser?.id || '0', token: savedToken });
              navigateTo(appendViewParam(`/${targetSlug}/admin`));
            } else {
              navigateTo(appendViewParam('/login'));
            }
          }}
          onGoogleSSO={handleGoogleSSO}
          onOpenPolicy={(type) => {
            sessionStorage.setItem('catavor_policy_return_tab', 'register');
            sessionStorage.setItem('catavor_policy_return_step', String(regStep || 3));
            const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
            window.history.replaceState({}, '', `/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
            const targetUrl = type === 'terms' ? '/terms' : '/privacy';
            navigateTo(targetUrl);
          }}
        />
      </React.Suspense>
      </ErrorBoundary>
    );
  }

  // 3D. DEDICATED LEGAL & POLICY ROUTE (/terms, /privacy, /syarat-ketentuan, /kebijakan-privasi, /acceptable-use)
  if (isPolicyRoute) {
    const policyKey: 'terms' | 'prohibited' | 'privacy' | 'moderation' | 'transactions' | 'subscription' | 'acceptable_use' =
      (currentPath === '/privacy' || currentPath === '/kebijakan-privasi') ? 'privacy' :
      // /acceptable-use and /barang-terlarang are DIFFERENT documents. They used to
      // share one branch, so clicking Ketentuan Penggunaan rendered Barang Terlarang.
      (currentPath === '/acceptable-use' || currentPath === '/acceptable_use' || currentPath === '/ketentuan-penggunaan') ? 'acceptable_use' :
      (currentPath === '/prohibited' || currentPath === '/barang-terlarang') ? 'prohibited' :
      (currentPath === '/subscription' || currentPath === '/ketentuan-langganan') ? 'subscription' :
      (currentPath === '/transactions' || currentPath === '/pedoman-transaksi') ? 'transactions' :
      (currentPath === '/moderation' || currentPath === '/standar-moderasi') ? 'moderation' : 'terms';
    const isFromRegister = typeof window !== 'undefined' && sessionStorage.getItem('catavor_policy_return_tab') === 'register';

    const handlePolicyBack = () => {
      const returnTab = sessionStorage.getItem('catavor_policy_return_tab');
      const returnStep = sessionStorage.getItem('catavor_policy_return_step');

      if (returnTab === 'register') {
        sessionStorage.removeItem('catavor_policy_return_tab');
        sessionStorage.removeItem('catavor_policy_return_step');
        sessionStorage.removeItem('catavor_policy_return_plan');
        const targetStep = (Number(returnStep) === 1 ? 1 : Number(returnStep) === 2 ? 2 : 3);
        if (targetStep === 1) navigateTo('/register');
        else if (targetStep === 2) navigateTo('/register/step-2');
        else {
          const plan = sessionStorage.getItem('catavor_register_plan') || 'free';
          navigateTo(`/register/step-3${plan !== 'free' ? '?plan=' + plan : ''}`);
        }
        return;
      }

      smartBack('/');
    };

    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-deep)', color: 'var(--text-primary)' }}>
        {/* Tablet Policy Header */}
        <header style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          backgroundColor: 'var(--bg-card, #0f172a)',
          borderBottom: '1px solid var(--border-light, rgba(255, 255, 255, 0.1))',
          padding: '0.85rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backdropFilter: 'blur(8px)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={handlePolicyBack}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.5rem 0.85rem',
                minHeight: '44px',
                borderRadius: '0.65rem',
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid var(--border-light, rgba(255, 255, 255, 0.15))',
                color: 'var(--text-primary, #ffffff)',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Kembali"
            >
              <ChevronLeft size={18} />
              <span>{isFromRegister ? 'Kembali ke Pilih Paket' : 'Kembali ke Beranda'}</span>
            </button>
            <span style={{ color: 'var(--text-muted, #64748b)' }}>|</span>
            <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary, #ffffff)' }}>
              {policyKey === 'privacy' ? 'Kebijakan Privasi' :
               policyKey === 'acceptable_use' ? 'Ketentuan Penggunaan' :
               policyKey === 'prohibited' ? 'Komoditas Terlarang' :
               policyKey === 'subscription' ? 'Ketentuan Langganan' :
               policyKey === 'transactions' ? 'Pedoman Transaksi' :
               policyKey === 'moderation' ? 'Standar Moderasi' : 'Syarat & Ketentuan'}
            </span>
          </div>
        </header>

        <main style={{ padding: '1rem 0 3rem 0' }}>
          <ErrorBoundary sectionName="Kebijakan Platform">
            <React.Suspense fallback={initializingGateNode}>
              <TabletPoliciesView
                initialKey={policyKey}
                onSelectKey={(nextKey) => {
                  const canonicalTarget = resolvePortalTabPath({ portalTab: nextKey, currentPath });
                  if (canonicalTarget && canonicalTarget !== currentPath) {
                    navigateTo(appendViewParam(canonicalTarget), { replace: true });
                  }
                }}
              />
            </React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    );
  }

  // 3E. DEDICATED PUBLIC HELP CENTER ROUTE (/bantuan, /help, /support)
  if (isHelpRoute) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a' }}>
        <header style={{
          borderBottom: '1px solid #e2e8f0',
          padding: '0.85rem 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          WebkitBackdropFilter: 'blur(16px)',
          backdropFilter: 'blur(16px)'
        }}>
          <div style={{ maxWidth: '1024px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => smartBack('/')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.9rem',
                minHeight: '44px',
                borderRadius: '0.6rem',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Kembali"
            >
              <ChevronLeft size={18} />
              <span>Kembali ke Beranda</span>
            </button>
            <span style={{ color: '#cbd5e1' }}>|</span>
            <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              Pusat Bantuan
            </span>
          </div>
        </header>

        <main style={{ padding: '0.5rem 0 3rem 0' }}>
          <ErrorBoundary sectionName="Pusat Bantuan">
            <React.Suspense fallback={initializingGateNode}>
<SharedPublicHelpPage
              formFactor="tablet"
              platformSettings={platformSettings}
              faqs={platformFaqs}
              onNavigate={(targetPath) => navigateTo(targetPath)}
            />
</React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    );
  }

  // 3F. DEDICATED ABOUT & CONTACT ROUTE (/tentang-kami, /kontak)
  if (isAboutRoute || isContactRoute) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a' }}>
        <header style={{
          borderBottom: '1px solid #e2e8f0',
          padding: '0.85rem 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(255, 255, 255, 0.96)',
          WebkitBackdropFilter: 'blur(16px)',
          backdropFilter: 'blur(16px)'
        }}>
          <div style={{ maxWidth: '1024px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => smartBack('/')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.9rem',
                minHeight: '44px',
                borderRadius: '0.6rem',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Kembali"
            >
              <ChevronLeft size={18} />
              <span>Kembali ke Beranda</span>
            </button>
            <span style={{ color: '#cbd5e1' }}>|</span>
            <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              {isContactRoute ? 'Kontak Resmi' : 'Tentang Kami'}
            </span>
          </div>
        </header>

        <div style={{ padding: '0.5rem 0 3rem 0' }}>
          <ErrorBoundary sectionName={isContactRoute ? 'Kontak Resmi' : 'Tentang Kami'}>
            <React.Suspense fallback={initializingGateNode}>
<SharedPublicAboutContactPage
              mode={isContactRoute ? 'contact' : 'about'}
              formFactor="tablet"
              platformSettings={platformSettings}
              onNavigate={(targetPath) => navigateTo(targetPath)}
            />
</React.Suspense>
          </ErrorBoundary>
        </div>
      </div>
    );
  }

  // 4. GENERAL LOGIN ROUTE (/login)
  if (isLoginRoute) {
    const curToken = token || getClientSessionMarker();
    if (curToken && !isTokenExpired(curToken)) {
      return initializingGateNode;
    }

    return (
      <ErrorBoundary sectionName="Halaman Masuk">
        <React.Suspense fallback={initializingGateNode}>
          <TabletAuthGatesView mode="general_login" activeSlug={activeSlug} currentUser={currentUser} dynamicPlatformDarkLogo={dynamicPlatformDarkLogo} dynamicPlatformLightLogo={dynamicPlatformLightLogo} handleGoogleSSO={handleGoogleSSO} handleLoginSubmit={handleLoginSubmit} handleLogout={handleLogout} loginEmail={loginEmail} loginError={loginError} loginFieldErrors={loginFieldErrors} loginLoading={loginLoading} loginPassword={loginPassword} loginRedirectPortal={loginRedirectPortal} merchantSlug={merchantSlug} navigateTo={navigateTo} openForgotPasswordModal={openForgotPasswordModal} platformBranding={platformBranding} setLoginEmail={setLoginEmail} setLoginError={setLoginError} setLoginFieldErrors={setLoginFieldErrors} setLoginPassword={setLoginPassword} storeInfo={storeInfo} />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  // 5. PUBLIC LANDING PAGE ROUTE FOR TABLET (Default)
  const tabletStoresList: any[] = (() => {
    try {
      const raw = localStorage.getItem('catavor_stores');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  })();
  const tabletSelectedSlug = typeof window !== 'undefined' ? sessionStorage.getItem('catavor_active_slug_selected') : null;
  const tabletHasValidSelectedSlug = Boolean(
    tabletSelectedSlug && tabletStoresList.some((s: any) => s?.slug?.toLowerCase() === tabletSelectedSlug.toLowerCase())
  );
  const tabletDashboardLabel = currentUser
    ? isPlatformAdmin(currentUser)
      ? 'Konsol Pengelola'
      : tabletStoresList.length > 1 && !tabletHasValidSelectedSlug
        ? 'Pilih Profil Katalog'
        : tabletStoresList.length === 0
          ? 'Buat Katalog'
          : 'Kelola Toko'
    : 'Dashboard Toko';

  return (
    <ErrorBoundary sectionName="Beranda Platform">
      <React.Suspense fallback={initializingGateNode}>
        <TabletPublicLanding
      rekberEnabled={platformSettings.rekber_enabled !== '0' && platformSettings.rekber_enabled !== 'false'}
      rekberLogoUrl={rekberSettings.logoUrl}
      rekberPartnerName={rekberSettings.partnerName}
      rekberWebsiteUrl={rekberSettings.websiteUrl}
      rekberWaNumber={rekberSettings.waNumber}
      subscriptionPlans={subscriptionPlans}
      platformSettings={platformSettings}
      faqs={platformFaqs}
      dashboardLabel={tabletDashboardLabel}
      onOpenDashboard={() => navigateTo(resolveAuthenticatedRedirect(currentUser))}
      onSelectStore={(slug) => navigateTo(`/${slug}`)}
      onOpenLogin={() => navigateTo('/login')}
      onRegister={() => {
        if (hasValidSessionToken()) {
          clearRegistrationDrafts();
          navigateTo(resolveAuthenticatedRedirect(currentUser));
        } else {
          navigateTo('/register');
        }
      }}
      onSelectPlan={(plan) => {
        if (hasValidSessionToken()) {
          clearRegistrationDrafts();
          const destination = resolveAuthenticatedRedirect(currentUser);
          if (plan === 'free') {
            navigateTo(destination);
          } else {
            const rawStores = localStorage.getItem('catavor_stores');
            let storesList: any[] = [];
            if (rawStores) {
              try { storesList = JSON.parse(rawStores); } catch {}
            }
            const selectedSessionSlug = typeof window !== 'undefined' ? sessionStorage.getItem('catavor_active_slug_selected') : null;
            const targetSlug = (selectedSessionSlug && storesList.some(s => s.slug?.toLowerCase() === selectedSessionSlug?.toLowerCase()))
              ? selectedSessionSlug
              : (storesList[0]?.slug || '');

            if (targetSlug) {
              navigateTo(`/${targetSlug}/admin/subscription?plan=${plan}`);
            } else {
              navigateTo(destination);
            }
          }
          return;
        }

        try {
          sessionStorage.setItem('catavor_register_plan', plan);
          sessionStorage.setItem('catavor_register_billing', 'monthly');
        } catch { }
        navigateTo(`/register?plan=${plan}`);
      }}
      currentUser={currentUser}
    />
      </React.Suspense>
    </ErrorBoundary>
  );
  };

  if (isAppInitializing) {
    return initializingGateNode;
  }

  return (
    <>
      {renderContent()}
      {Boolean(showForgotPasswordModal) && (
<React.Suspense fallback={null}>
<SharedForgotPasswordModal
        isOpen={showForgotPasswordModal}
        onClose={() => setShowForgotPasswordModal(false)}
        apiBase="/api"
        device="tablet"
        initialEmail={forgotEmail}
        initialOtp={forgotOtpPrefill}
        initialStep={forgotPasswordStep}
        onResetSuccess={(res) => {
          setLoginEmail(res.email);
          setLoginPassword(res.newPassword);
          setLoginError(null);
          if (res.authenticated && !res.mfaRequired && !res.mfaSetupRequired) {
            markClientSessionActive();
            setToken(COOKIE_SESSION_MARKER);
          }
        }}
      />
</React.Suspense>
)}
      {mfaChallenge && (
        <React.Suspense fallback={null}>
<MFAChallengeView
          challenge={mfaChallenge.challenge}
          email={mfaChallenge.email}
          apiBase="/api"
          onCancel={() => { setMfaChallenge(null); setLoginError(null); }}
          onVerified={handleMFAVerified}
        />
</React.Suspense>
      )}
      {mfaSetupPending && (
        <React.Suspense fallback={null}>
<MFAOnboardingModal
          setupToken={mfaSetupPending.setupToken}
          email={mfaSetupPending.email}
          apiBase="/api"
          onCancel={() => { setMfaSetupPending(null); setLoginError(null); }}
          onCompleted={(verifiedJson) => {
            const pending = mfaSetupPending;
            setMfaSetupPending(null);
            if (!verifiedJson?.user) {
              setLoginError('Respons aktivasi MFA tidak lengkap. Silakan login ulang.');
              return;
            }
            markClientSessionActive();
            localStorage.setItem('catavor_user', JSON.stringify(verifiedJson.user));
            const stores = Array.isArray(verifiedJson.stores)
              ? verifiedJson.stores.filter((s: any) => s && s.slug && !RESERVED_SLUGS.includes(s.slug.toLowerCase()) && s.dormancy_status !== 'banned' && !s.is_blacklisted)
              : [];
            localStorage.setItem('catavor_stores', JSON.stringify(stores));
            if (Array.isArray(verifiedJson.banned_stores)) {
              try { localStorage.setItem('catavor_banned_stores', JSON.stringify(verifiedJson.banned_stores)); } catch { }
            }
            if (typeof verifiedJson.can_create_store === 'boolean') {
              try { localStorage.setItem('catavor_can_create_store', String(verifiedJson.can_create_store)); } catch { }
            }
            setToken(COOKIE_SESSION_MARKER);
            setCurrentUser(verifiedJson.user);
            const targetSlug = pending?.slug || (stores.length === 1 ? stores[0].slug : null);
            const destination = resolveAuthenticatedRedirect(verifiedJson.user, targetSlug);
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: verifiedJson.user?.id || '0', token: COOKIE_SESSION_MARKER });
            navigateTo(destination);
          }}
        />
</React.Suspense>
      )}
      <React.Suspense fallback={null}>
      <CookieConsentBanner
        settings={platformSettings}
        storeTitle={storeInfo?.title}
        storePlan={storeInfo?.plan}
        surfaceStyle={storeInfo?.theme_config?.surface_style}
        isAdminView={
          currentPath === '/admin' ||
          currentPath.startsWith('/admin/') ||
          currentPath.includes('/admin') ||
          isStorePreviewRoute ||
          currentPath.startsWith('/platform') ||
          currentPath.startsWith('/ops')
        }
        isPublicCatalog={
          Boolean(activeSlug) &&
          !currentPath.includes('/admin') &&
          !isStorePreviewRoute &&
          !currentPath.startsWith('/platform') &&
          !currentPath.startsWith('/ops') &&
          tabletCatalogAdCtx.isPublicCatalogTab
        }
        isPublicStorefront={
          Boolean(activeSlug) &&
          !currentPath.includes('/admin') &&
          !isStorePreviewRoute &&
          !currentPath.startsWith('/platform') &&
          !currentPath.startsWith('/ops')
        }
        itemCount={tabletCatalogAdCtx.itemCount}
        isSuspended={Boolean(storeInfo?.is_suspended || tabletCatalogAdCtx.isSuspended)}
        dormancyStatus={tabletCatalogAdCtx.dormancyStatus ?? storeInfo?.dormancy_status}
        isBlacklisted={Boolean(storeInfo?.is_blacklisted || tabletCatalogAdCtx.isBlacklisted)}
      />
      </React.Suspense>
      <TabletGlobalSecurityModal />
    </>
  );
};

export default TabletFullWorkspaceApp;
