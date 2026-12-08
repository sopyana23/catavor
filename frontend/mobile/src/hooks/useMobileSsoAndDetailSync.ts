import React, { useEffect, useCallback, useRef } from 'react';
import { hasGoogleRegistrationState, validateStrictOAuthState, purgeOAuthBroadcastStorage } from '../../../shared/auth/ephemeralRegistrationCredentials';
import { ensureGoogleIdentityClient } from '../../../shared/auth/googleIdentityLoader';
import { smartBack } from '../utils/navigation';
import { clearStoredRegistrationToken } from '../../../shared/auth/registrationOtp';
import { clearRegistrationDrafts, hasValidSessionToken, resolveAuthenticatedRedirect, appendViewParam, broadcastAuthEvent, saveUserActiveSlug, getSavedUserSlug } from '../utils/authSync';
import { resolveActiveStoreSlug, type ItemCategoryType, getItemTypeFormConfig, CULINARY_SMART_PRESETS, getAvailabilityStatusOptions, type Fauna, DEFAULT_MASTER_CATEGORIES } from '../utils/mobileAppConstants';
import { COOKIE_SESSION_MARKER, markClientSessionActive } from '../../../shared/auth/cookieSession';
import { isPlatformAdmin, isSuperAdmin } from '../utils/rbac';
import { buildPublicStorePath } from '../../../shared/custom-domain/hostContext';
import apiClient, { API_BASE } from '../utils/apiClient';
import { formatCatalogPrice } from '../../../shared/catalog/itemFormValidation';
import { restoreTypeDraft } from '../utils/catalogDraftBuffer';
import { resolveRecommendationsList } from '../../../shared/catalog/catalogMetricsFacets';
import { applyPublicStoreTheme } from '../../../shared/theme/merchantAdminTheme';

export function useMobileSsoAndDetailSync(ctx: Record<string, any>) {
  const {
    MAX_PRODUCT_PHOTOS,
    actionCtxRef,
    activeDetailItemIdRef,
    activeMobileDetailRequestIdRef,
    activeTab,
    adminUser,
    catalogScrollYRef,
    catalogStickySentinelRef,
    crudImageFiles,
    crudImages,
    detailHeaderRef,
    detailRecommendations,
    exitProductTypeSelectorRef,
    faunas,
    faunasRef,
    getAuthHeaders,
    getStoreSlug,
    handleUnauthorized,
    isChangingTypeInEditor,
    isDetailActive,
    isDetailActiveRef,
    isReservedStoreSlug,
    isStoreOwner,
    isUserNavRef,
    lastDetailScrollYRef,
    lastFilterScrollYRef,
    loadData,
    markUserNavigation,
    masterCategories,
    masterCategoryContextTab,
    masterHabitats,
    masterShippingCoverages,
    masterStatuses,
    mfaChallenge,
    mobileLastTokenCheckTimeRef,
    mobileTopStackRef,
    mobileVerifiedTokenRef,
    platformSettings,
    registerBillingCycle,
    registerForm,
    registerPlan,
    registerStep,
    resetCrudState,
    resetRegisterFormState,
    selectedFauna,
    serverAdminItems,
    serverCatalogItems,
    setActionMenuData,
    setActiveImageIndex,
    setActiveTab,
    setAdminSubTab,
    setAdminUser,
    setAppliedCoupon,
    setArchiveConfirmModal,
    setCrudError,
    setCrudFieldErrors,
    setCrudForm,
    setCrudImageFiles,
    setCrudImages,
    setCustomClass,
    setDeleteMasterModalData,
    setDetailRecommendations,
    setFirstPasswordForm,
    setIsChangingTypeInEditor,
    setIsCreatingTicket,
    setIsDetailActive,
    setIsDetailHeaderHidden,
    setIsFilterHidden,
    setIsPasswordChanged,
    setLoginError,
    setLoginForm,
    setMfaChallenge,
    setNewTicketForm,
    setPaymentProofPreview,
    setPortalTab,
    setPreviousPortalTab,
    setProfileForm,
    setRegisterBillingCycle,
    setRegisterPlan,
    setRegisterStep,
    setReportModalData,
    setSelectedFauna,
    setSelectedNotification,
    setSelectedTicket,
    setSettings,
    setSettingsForm,
    setShowAdminFilterSheet,
    setShowCategorySheet,
    setShowCreateStoreModal,
    setShowCustomClassInput,
    setShowDiscardConfirmSheet,
    setShowFilterSheet,
    setShowLightbox,
    setShowMobileCancelModal,
    setShowProductTypeSelector,
    setShowPurchaseOptions,
    setShowSortSheet,
    setShowStoreSwitcherModal,
    setStoreSlug,
    setToken,
    setUserStores,
    setView,
    settings,
    showToast,
    storeQuota,
    storeSlug,
    typeDraftsRef,
  } = ctx;

useEffect(() => {
    let accumulatedUp = 0;
    let accumulatedDown = 0;
    let rafId: number | null = null;

    if (isDetailActive) {
      const initialY = Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0);
      lastDetailScrollYRef.current = initialY;
      if (initialY <= 36) {
        setIsDetailHeaderHidden(false);
      }
    } else {
      const initialY = Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0);
      lastFilterScrollYRef.current = initialY;
      if (initialY <= 30) {
        setIsFilterHidden(false);
      }
    }

    const handleSmartFilterScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const currentScrollY = Math.max(0, window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0);
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

        if (isDetailActive) {
          const hasPreviewOffset = Boolean(isStoreOwner && activeTab !== 'admin' && !window.location.pathname.toLowerCase().includes('/admin'));
          const detailHdrH = detailHeaderRef.current?.offsetHeight || 68;
          const minDetailHideY = detailHdrH + (hasPreviewOffset ? 34 : 0) + 12;

          if (currentScrollY <= minDetailHideY || maxScroll <= minDetailHideY + 24) {
            setIsDetailHeaderHidden(false);
            accumulatedUp = 0;
            accumulatedDown = 0;
            lastDetailScrollYRef.current = currentScrollY;
            return;
          }

          const delta = currentScrollY - lastDetailScrollYRef.current;
          if (delta > 0) {
            accumulatedUp = 0;
            accumulatedDown += delta;
            if (accumulatedDown > 12) {
              setIsDetailHeaderHidden(true);
            }
          } else if (delta < 0) {
            accumulatedDown = 0;
            accumulatedUp += Math.abs(delta);
            const isNearBottomBounce = maxScroll > 48 && currentScrollY >= maxScroll - 24;
            const revealThreshold = isNearBottomBounce ? 24 : 6;
            if (accumulatedUp > revealThreshold) {
              setIsDetailHeaderHidden(false);
            }
          }

          lastDetailScrollYRef.current = currentScrollY;
          return;
        }

        // Prevent hiding sticky header/search while still sitting in-flow above the catalog items
        // (avoids an empty gap between the CTA banner and the product grid on short scroll or 1-item catalogs).
        const previewOffset = isStoreOwner ? ((document.querySelector('.mobile-preview-bar') as HTMLElement | null)?.offsetHeight || 0) : 0;
        let hasScrolledPastStickySlot = false;
        if (catalogStickySentinelRef.current) {
          const sentinelTop = catalogStickySentinelRef.current.getBoundingClientRect().top;
          hasScrolledPastStickySlot = sentinelTop <= (previewOffset + 12);
        } else {
          const topStackH = mobileTopStackRef.current?.offsetHeight || 64;
          hasScrolledPastStickySlot = currentScrollY > (topStackH + previewOffset + 16);
        }

        if (currentScrollY <= 30 || !hasScrolledPastStickySlot) {
          setIsFilterHidden(false);
          accumulatedUp = 0;
          accumulatedDown = 0;
          lastFilterScrollYRef.current = currentScrollY;
          return;
        }

        const delta = currentScrollY - lastFilterScrollYRef.current;

        if (delta > 0) {
          // User is scrolling DOWN past the sticky slot
          accumulatedUp = 0;
          accumulatedDown += delta;
          if (accumulatedDown > 10) {
            setIsFilterHidden(true);
          }
        } else if (delta < 0) {
          // User is scrolling UP (instant reveal on slight scroll up, ignoring bottom overscroll bounce)
          accumulatedDown = 0;
          accumulatedUp += Math.abs(delta);
          const isNearBottomBounce = maxScroll > 48 && currentScrollY >= maxScroll - 24;
          const revealThreshold = isNearBottomBounce ? 24 : 5;
          if (accumulatedUp > revealThreshold) {
            setIsFilterHidden(false);
          }
        }

        lastFilterScrollYRef.current = currentScrollY;
      });
    };

    window.addEventListener('scroll', handleSmartFilterScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleSmartFilterScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isDetailActive, selectedFauna?.id, activeTab, isStoreOwner]);

  // Sync profile when adminUser loads
  useEffect(() => {
    if (adminUser) {
      setProfileForm((prev: any) => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email
      }))
      setFirstPasswordForm((prev: any) => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email
      }))
    }
  }, [adminUser])

  // Real Google OAuth 2.0 SSO Handler Mobile (Google Accounts Popup Window & GSI API)
  const processGoogleUserPayload = async (googleUser: { email?: string; name?: string; google_id?: string; avatar?: string; token?: string; credential?: string }) => {
    const { runProcessGoogleUserPayload } = await import('../actions/mobileDeferredActions');
    return runProcessGoogleUserPayload(actionCtxRef.current, googleUser);
  };

  useEffect(() => {
    if (ctx.token) return;
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isAuthRoute = (!ctx.storeSlug && (curPath === '/login' || curPath.startsWith('/login/') || curPath.startsWith('/register') || curPath === '/admin' || curPath.startsWith('/platform') || curPath.startsWith('/ops'))) || curPath.endsWith('/login');
    if (isAuthRoute) {
      void ensureGoogleIdentityClient();
    }
  }, [ctx.token, ctx.storeSlug, ctx.portalTab]);

  const handleGoogleSSO = () => {
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || String(platformSettings?.google_client_id || '').trim() || (window as any).GOOGLE_CLIENT_ID || '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

    if (!(window as any).google?.accounts?.oauth2) {
      void ensureGoogleIdentityClient();
    }

    // 1. Try Google Identity Services GSI Token Client SDK
    if ((window as any).google?.accounts?.oauth2) {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          callback: async (tokenResponse: any) => {
            if (tokenResponse.access_token) {
              try {
                const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                });
                if (userInfoRes.ok) {
                  const googleUser = await userInfoRes.json();
                  if (googleUser && googleUser.email) {
                    processGoogleUserPayload({
                      email: googleUser.email,
                      name: googleUser.name,
                      google_id: googleUser.sub,
                      avatar: googleUser.picture,
                      token: tokenResponse.access_token
                    });
                    return;
                  }
                }
                // Backend fallback using access token directly
                processGoogleUserPayload({
                  email: '',
                  name: '',
                  google_id: '',
                  token: tokenResponse.access_token
                });
              } catch (err) {
                console.error('UserInfo fetch failed:', err);
                processGoogleUserPayload({
                  email: '',
                  name: '',
                  google_id: '',
                  token: tokenResponse.access_token
                });
              }
            }
          }
        });
        client.requestAccessToken();
        return;
      } catch (err) {
        console.warn('GSI Token Client init error, switching to OAuth Popup:', err);
      }
    }

    // 2. Real Google OAuth 2.0 Popup Window with State Nonce (RFC 6749 CSRF Prevention)
    const redirectUri = encodeURIComponent(window.location.origin);
    const scope = encodeURIComponent('email profile openid');
    const oauthState = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem('catavor_oauth_state', oauthState); } catch (_) {}
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${googleClientId}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}&state=${oauthState}`;

    const width = 520;
    const height = 640;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const popup = window.open(authUrl, 'google_oauth_popup', `width=${width},height=${height},left=${left},top=${top}`);

    if (!popup) {
      showToast('Popup diblokir oleh browser Anda. Silakan izinkan popup untuk login dengan Google.', 'error');
      return;
    }

    const checkPopup = setInterval(() => {
      try {
        if (!popup) {
          clearInterval(checkPopup);
          return;
        }

        let isClosed = false;
        try {
          isClosed = popup.closed;
        } catch (_) { }

        if (isClosed) {
          clearInterval(checkPopup);
          return;
        }

        let currentHref = '';
        try {
          currentHref = popup.location?.href || '';
        } catch (_) {
          // Cross-origin restriction while on accounts.google.com is normal
        }

        if (currentHref && currentHref.includes('access_token=')) {
          const hash = popup.location.hash.substring(1);
          const params = new URLSearchParams(hash);
          const accessToken = params.get('access_token');
          const returnedState = params.get('state');
          try { popup.close(); } catch (_) { }
          clearInterval(checkPopup);

          if (!validateStrictOAuthState(returnedState)) {
            console.error('OAuth state CSRF validation failed');
            return;
          }

          if (accessToken) {
            fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${accessToken}` }
            })
              .then(async (res) => {
                if (res.ok) {
                  const googleUser = await res.json();
                  if (googleUser && googleUser.email) {
                    processGoogleUserPayload({
                      email: googleUser.email,
                      name: googleUser.name,
                      google_id: googleUser.sub,
                      avatar: googleUser.picture,
                      token: accessToken
                    });
                    return;
                  }
                }
                // Backend fallback using access token directly
                processGoogleUserPayload({
                  email: '',
                  name: '',
                  google_id: '',
                  token: accessToken
                });
              })
              .catch(err => {
                console.error(err);
                processGoogleUserPayload({
                  email: '',
                  name: '',
                  google_id: '',
                  token: accessToken
                });
              });
          }
        }
      } catch (e) {
        // Cross-origin check before OAuth redirect is expected
      }
    }, 400);
  };

  // Listen for Google OAuth callback from popup message, BroadcastChannel, localStorage, or direct hash redirect
  useEffect(() => {
    let processedToken: string | null = null;

    const handleOAuthToken = async (accessToken: string) => {
      if (!accessToken || accessToken === processedToken) return;
      processedToken = accessToken;
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (res.ok) {
          const googleUser = await res.json();
          if (googleUser && googleUser.email) {
            processGoogleUserPayload({
              email: googleUser.email,
              name: googleUser.name,
              google_id: googleUser.sub,
              avatar: googleUser.picture,
              token: accessToken
            });
            return;
          }
        }
      } catch (err) {
        console.error('Failed to fetch userinfo from Google token:', err);
      }
      processGoogleUserPayload({
        email: '',
        name: '',
        google_id: '',
        token: accessToken
      });
    };

    const validateOAuthState = (returnedState: string | null): boolean => {
      const ok = validateStrictOAuthState(returnedState);
      if (!ok) {
        console.error('OAuth state CSRF validation failed');
      }
      return ok;
    };

    // 1. window message listener (from popup opener.postMessage)
    const handleAuthMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'CATAVOR_GOOGLE_AUTH_CALLBACK') {
        const hash = event.data.hash ? event.data.hash.replace(/^#/, '') : '';
        const search = event.data.search ? event.data.search.replace(/^\?/, '') : '';
        const params = new URLSearchParams(hash || search);
        const accessToken = params.get('access_token');
        const state = params.get('state') || event.data.state || null;
        if (accessToken) {
          if (!validateOAuthState(state)) return;
          handleOAuthToken(accessToken);
        }
      }
    };
    window.addEventListener('message', handleAuthMessage);

    // 2. BroadcastChannel listener (works across all windows/popups even without opener)
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('catavor_oauth_channel');
        bc.onmessage = (event) => {
          if (event.data?.type === 'CATAVOR_GOOGLE_AUTH_CALLBACK') {
            const hash = event.data.hash ? event.data.hash.replace(/^#/, '') : '';
            const search = event.data.search ? event.data.search.replace(/^\?/, '') : '';
            const params = new URLSearchParams(hash || search);
            const accessToken = params.get('access_token');
            const state = params.get('state') || event.data.state || null;
            if (accessToken) {
              if (!validateOAuthState(state)) return;
              handleOAuthToken(accessToken);
            }
          }
        };
      } catch (_) { }
    }

    // 3. localStorage storage event listener (cross-window fallback)
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'catavor_oauth_broadcast' && e.newValue) {
        purgeOAuthBroadcastStorage();
        try {
          const payload = JSON.parse(e.newValue);
          if (payload && (payload.hash || payload.search)) {
            const hash = payload.hash ? payload.hash.replace(/^#/, '') : '';
            const search = payload.search ? payload.search.replace(/^\?/, '') : '';
            const params = new URLSearchParams(hash || search);
            const accessToken = params.get('access_token');
            const state = params.get('state') || payload.state || null;
            if (accessToken) {
              if (!validateOAuthState(state)) return;
              handleOAuthToken(accessToken);
            }
          }
        } catch (_) { }
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // 4. Direct window hash redirect
    if (window.location.hash && window.location.hash.includes('access_token=')) {
      const hash = window.location.hash.replace(/^#/, '');
      const params = new URLSearchParams(hash);
      const accessToken = params.get('access_token');
      const state = params.get('state');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (accessToken) {
        if (!validateOAuthState(state)) return;
        handleOAuthToken(accessToken);
      }
    }

    return () => {
      window.removeEventListener('message', handleAuthMessage);
      window.removeEventListener('storage', handleStorageEvent);
      if (bc) {
        try { bc.close(); } catch (_) { }
      }
    };
  }, []);

  // Handle Login Submit

  const handleRegisterSubmit = async (e?: React.FormEvent, overrideToken?: string) => {
    if (e) e.preventDefault();
    const { runHandleRegisterSubmit } = await import('../actions/mobileDeferredActions');
    return runHandleRegisterSubmit(actionCtxRef.current, e, overrideToken);
  };

  const processCheckoutSubmission = async (isFreeCoupon: boolean, overrideToken?: string, planOverride?: string) => {
    const { runProcessCheckoutSubmission } = await import('../actions/mobileDeferredActions');
    return runProcessCheckoutSubmission(actionCtxRef.current, isFreeCoupon, overrideToken, planOverride);
  };

  // Profile In-Place OTP Handler (Mobile)
  const handleRequestProfileOtp = async () => {
    const { runHandleRequestProfileOtp } = await import('../actions/mobileDeferredActions');
    return runHandleRequestProfileOtp(actionCtxRef.current);
  };

  // Mobile Backup Password Handler
  const handleSaveBackupPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleSaveBackupPassword } = await import('../actions/mobileDeferredActions');
    return runHandleSaveBackupPassword(actionCtxRef.current, e);
  };

  // Dedicated Navigation for Multi-Step Registration & Checkout Flow
  // Ensures deterministic step transitions (Checkout -> Step 3 -> Step 2 -> Step 1 -> Home)
  // without relying on unpredictable browser history stack traversal that could bounce back to Checkout.
  const goToRegisterStep = (targetStep: 1 | 2 | 3) => {
    if (targetStep === 1 && hasGoogleRegistrationState(registerForm)) {
      resetRegisterFormState();
    }
    setRegisterStep(targetStep);
    setPortalTab('register');
    const targetUrl = targetStep === 1
      ? '/register'
      : targetStep === 2
        ? '/register/step-2'
        : `/register/step-3${registerPlan !== 'free' ? '?plan=' + registerPlan : ''}`;

    if (typeof window !== 'undefined') {
      // Use replaceState specifically when stepping backward in the onboarding wizard
      // so that forward steps (like /checkout) are completely superseded and never trapped in history.back()
      window.history.replaceState(
        { tab: 'register', step: targetStep, plan: registerPlan, billing: registerBillingCycle },
        '',
        targetUrl
      );
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  };

  const handleBackToPlanSelect = () => {
    // Preserve user inputs! Navigate back to Step 3 so user can change plan or edit info
    goToRegisterStep(3);
  };

  const handleOpenPolicy = (type: 'terms' | 'privacy' | 'acceptable_use') => {
    setPreviousPortalTab('register');
    sessionStorage.setItem('catavor_policy_return_tab', 'register');
    sessionStorage.setItem('catavor_policy_return_step', String(registerStep || 3));
    sessionStorage.setItem('catavor_policy_return_plan', registerPlan);
    isUserNavRef.current = true;

    const currentStepUrl = registerStep === 1
      ? '/register'
      : registerStep === 2
        ? '/register/step-2'
        : `/register/step-3${registerPlan !== 'free' ? '?plan=' + registerPlan : ''}`;

    if (typeof window !== 'undefined') {
      window.history.replaceState(
        { tab: 'register', step: registerStep || 3, plan: registerPlan, billing: registerBillingCycle },
        '',
        currentStepUrl
      );

      const targetPolicyUrl = type === 'terms' ? '/terms' : type === 'privacy' ? '/privacy' : '/acceptable-use';
      window.history.pushState(
        { tab: type, fromTab: 'register', fromStep: registerStep || 3, plan: registerPlan },
        '',
        targetPolicyUrl
      );
    }

    setPortalTab(type);
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
  };

  const handlePolicyBack = () => {
    const returnTab = sessionStorage.getItem('catavor_policy_return_tab');
    const returnStep = sessionStorage.getItem('catavor_policy_return_step');

    if (returnTab === 'register') {
      sessionStorage.removeItem('catavor_policy_return_tab');
      sessionStorage.removeItem('catavor_policy_return_step');
      sessionStorage.removeItem('catavor_policy_return_plan');
      const targetStep = (Number(returnStep) === 1 ? 1 : Number(returnStep) === 2 ? 2 : 3) as 1 | 2 | 3;
      goToRegisterStep(targetStep);
      return;
    }

    smartBack('/');
  };

  const handleCancelRegistration = () => {
    setShowMobileCancelModal(true);
  };

  const handleConfirmMobileCancel = () => {
    setShowMobileCancelModal(false);
    resetRegisterFormState();
    setAppliedCoupon(null);
    setPaymentProofPreview(null);
    clearStoredRegistrationToken();
    clearRegistrationDrafts();
    setPortalTab('home');
    window.history.pushState(null, '', '/');
  };

  const handleCancelCheckout = handleBackToPlanSelect;

  const handleLandingPlanSelect = (plan: 'free' | 'pro_starter' | 'pro_business') => {
    const isAuth = hasValidSessionToken();
    if (isAuth) {
      clearRegistrationDrafts();
      const destination = resolveAuthenticatedRedirect(adminUser);
      if (plan === 'free') {
        window.location.replace(destination);
      } else {
        const rawStores = localStorage.getItem('catavor_stores');
        let storesList: any[] = [];
        if (rawStores) {
          try { storesList = JSON.parse(rawStores); } catch {}
        }
        if (!storesList.length && (adminUser as any)?.stores?.length) {
          storesList = (adminUser as any).stores;
        }
        const activeSlug = resolveActiveStoreSlug() || (adminUser as any)?.store_slug || storesList[0]?.slug;
        if (activeSlug && !isReservedStoreSlug(activeSlug)) {
          window.location.replace(appendViewParam(`/${activeSlug}/admin/subscription?plan=${plan}`));
        } else {
          window.location.replace(destination);
        }
      }
    } else {
      setRegisterStep(1);
      setRegisterPlan(plan);
      setRegisterBillingCycle('monthly');
      setPortalTab('register');
      window.history.pushState({ tab: 'register', step: 1 }, '', `/register?plan=${plan}`);
    }
  };

  // Menyelesaikan sesi login setelah kredensial valid: dipakai jalur password maupun MFA.
  const finalizeLogin = (data: any, currentRequestedSlug: string | null) => {
      mobileLastTokenCheckTimeRef.current = Date.now();
      mobileVerifiedTokenRef.current = COOKIE_SESSION_MARKER;
      markClientSessionActive()
      localStorage.setItem('catavor_user', JSON.stringify(data.user))
      if (data.stores && Array.isArray(data.stores)) {
        localStorage.setItem('catavor_stores', JSON.stringify(data.stores));
        setUserStores(data.stores);
      }
      const actSlug = (data.active_store?.slug || data.user?.store_slug || currentRequestedSlug || '').toLowerCase();
      const isLoginStoreSusp = Boolean(
        data.active_store?.is_suspended ||
        data.active_store?.dormancy_status === 'suspended' ||
        (data.stores && Array.isArray(data.stores) && data.stores.some((s: any) => (actSlug ? s.slug?.toLowerCase() === actSlug : true) && (s.is_suspended || s.dormancy_status === 'suspended')))
      );
      if (isLoginStoreSusp) {
        if (actSlug) {
          try { sessionStorage.setItem(`catavor_store_suspended_${actSlug}`, '1'); } catch { }
        }
        setSettings((prev: any) => ({
          ...prev,
          is_suspended: true,
          dormancy_status: 'suspended'
        }));
      }
      const isPassChanged = Boolean(
        data.user?.email === 'admin@catavor.local' && (data.is_password_changed === false || data.user?.is_password_changed === false)
          ? false
          : true
      );
      localStorage.setItem('catavor_password_changed', isPassChanged ? 'true' : 'false');

      const loginTheme = data.active_store?.store_theme || data.user?.store_theme || 'navy';
      applyPublicStoreTheme(loginTheme);
      setSettingsForm((prev: any) => ({ ...prev, store_theme: loginTheme }));

      setToken(COOKIE_SESSION_MARKER)
      setAdminUser(data.user)
      setIsPasswordChanged(isPassChanged)
      setLoginForm({ email: '', password: '' })

      if (isPlatformAdmin(data.user)) {
        localStorage.removeItem('catavor_active_slug');
        sessionStorage.removeItem('catavor_active_slug_selected');
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        setStoreSlug(null);
        setPortalTab('home');
        setView('tabs');
        setActiveTab('admin');
        window.history.pushState({}, '', '/admin?tab=dashboard');
        showToast('Selamat datang di Platform Console!', 'success');
        return;
      }

      // Case 1: Specific store login (e.g. /adidas/login or /adidas/admin)
      if (currentRequestedSlug) {
        sessionStorage.removeItem('catavor_auth_redirect');
        const targetSlug = currentRequestedSlug;
        saveUserActiveSlug(data.user.id, targetSlug);
        localStorage.setItem('catavor_active_slug', targetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        window.location.href = `/${targetSlug}/admin`;
        return;
      }

      // Case 2: Restored redirect
      try {
        const savedRedirect = sessionStorage.getItem('catavor_auth_redirect');
        if (savedRedirect) {
          sessionStorage.removeItem('catavor_auth_redirect');
          const parsed = JSON.parse(savedRedirect);
          if (parsed.path && parsed.path.includes('/admin')) {
            const pathSlug = parsed.path.split('/').filter(Boolean)[0];
            if (pathSlug && !isReservedStoreSlug(pathSlug)) {
              saveUserActiveSlug(data.user.id, pathSlug);
              localStorage.setItem('catavor_active_slug', pathSlug);
            }
            broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
            window.location.href = parsed.path;
            return;
          }
        }
      } catch (e) { }

      // Case 3: Target Store Resolution for Merchants (single, remembered, active, or user store_slug)
      const availableStores = (data.stores && Array.isArray(data.stores)) ? data.stores : [];
      const rememberedSlug = getSavedUserSlug(data.user.id);
      const resolvedTargetSlug =
        data.active_store?.slug ||
        data.user?.store_slug ||
        (rememberedSlug && availableStores.some((s: any) => s.slug === rememberedSlug) ? rememberedSlug : null) ||
        (availableStores.length > 0 ? availableStores[0]?.slug : null) ||
        localStorage.getItem('catavor_active_slug');

      if (resolvedTargetSlug && !isReservedStoreSlug(resolvedTargetSlug)) {
        saveUserActiveSlug(data.user.id, resolvedTargetSlug);
        localStorage.setItem('catavor_active_slug', resolvedTargetSlug);
        broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
        window.location.href = `/${resolvedTargetSlug}/admin`;
        return;
      }

      broadcastAuthEvent({ type: 'LOGIN_SUCCESS', userId: data.user.id, token: COOKIE_SESSION_MARKER });
      window.location.href = '/catalogs';
      return;
  }

  const handleMFAVerified = (data: any) => {
    const pending = mfaChallenge;
    setMfaChallenge(null);
    if (!pending || !data?.user) { setLoginError('Respons verifikasi tidak lengkap. Silakan login ulang.'); return; }
    finalizeLogin(data, pending.slug);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleLoginSubmit } = await import('../actions/mobileDeferredActions');
    return runHandleLoginSubmit(actionCtxRef.current, e);
  };

  // Handle First Time Password change
  const handleFirstPasswordSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleFirstPasswordSubmit } = await import('../actions/mobileDeferredActions');
    return runHandleFirstPasswordSubmit(actionCtxRef.current, e);
  };

  // Atomic transient overlay and modal cleanup helper (Task 1.4)
  const closeAllTransientOverlays = useCallback(() => {
    setShowLightbox(false);
    setSelectedFauna(null);
    setIsDetailActive(false);
    setIsDetailHeaderHidden(false);
    lastDetailScrollYRef.current = 0;
    activeDetailItemIdRef.current = null;
    isDetailActiveRef.current = false;
    setActionMenuData(null);
    setShowStoreSwitcherModal(false);
    setShowCreateStoreModal(false);
    setIsCreatingTicket(false);
    setSelectedTicket(null);
    setSelectedNotification(null);
    try {
      sessionStorage.removeItem('catavor_merchant_active_ticket_id');
      sessionStorage.removeItem('catavor_merchant_active_ticket_data');
      sessionStorage.removeItem('catavor_active_notification_id');
      sessionStorage.removeItem('catavor_active_notification_data');
    } catch { }
    setShowCategorySheet(false);
    setShowSortSheet(false);
    setShowFilterSheet(false);
    setShowAdminFilterSheet(false);
    setShowProductTypeSelector(false);
    setReportModalData(null);
    setShowPurchaseOptions(false);
    setShowDiscardConfirmSheet(false);
    setArchiveConfirmModal(null);
  }, []);

  // Navigation helpers
  const goToCatalog = () => {
    closeAllTransientOverlays()
    setActiveTab('catalog')
    const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
    if (slug) window.history.pushState({}, '', appendViewParam(buildPublicStorePath(slug)));
  }

  const goToAbout = () => {
    closeAllTransientOverlays()
    setActiveTab('about')
    const slug = storeSlug || getStoreSlug() || resolveActiveStoreSlug();
    if (slug) window.history.pushState({}, '', appendViewParam(buildPublicStorePath(slug, '/about')));
  }

  // Handle Logout
  const handleLogout = async (customRedirectUrl?: string | React.MouseEvent) => {
    const isStaff = isPlatformAdmin(adminUser) || isSuperAdmin(adminUser);
    const curPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase().split('?')[0].replace(/\/+$/, '') : '';
    const isPlatformAdminPath = curPath === '/admin' || curPath.startsWith('/admin/') || curPath === '/platform' || curPath === '/ops';
    const redirectUrlStr = typeof customRedirectUrl === 'string' ? customRedirectUrl : undefined;
    const targetLoginUrl = redirectUrlStr || (isStaff || isPlatformAdminPath ? '/admin' : '/login');
    try {
      await fetch(`${API_BASE}/logout`, {
        method: 'POST',
        headers: getAuthHeaders()
      })
    } catch (err) {
      console.error(err)
    } finally {
      setShowStoreSwitcherModal(false)
      setStoreSlug(null)
      broadcastAuthEvent({ type: 'LOGOUT', explicit: true })
      handleUnauthorized('Sesi telah ditutup.', false, false, targetLoginUrl)
      setPortalTab('login')
      if (typeof window !== 'undefined') {
        window.location.href = targetLoginUrl;
      }
    }
  }

  const handleLogoutRef = useRef(handleLogout);
  handleLogoutRef.current = handleLogout;
  const handleStableLogout = useCallback(() => {
    void handleLogoutRef.current();
  }, []);

  // Handle Upgrade Plan to Pro
  const handleUpgradeToPro = async () => {
    try {
      const res = await fetch(`${API_BASE}/stores/upgrade-plan`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ plan: 'pro' })
      })
      const data = await res.json()
      if (data.success) {
        showToast('Selamat! Katalog Anda telah berhasil di-upgrade ke Plan Pro (Unlimited)!')
        loadData()
      } else {
        showToast(data.message || 'Gagal upgrade plan', 'error')
      }
    } catch (err) {
      showToast('Terjadi kesalahan saat upgrade plan', 'error')
    }
  }

  // Handle Profile Update
  const handleProfileUpdate = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleProfileUpdate } = await import('../actions/mobileDeferredActions');
    return runHandleProfileUpdate(actionCtxRef.current, e);
  };

  // Extract YouTube ID
  const getYoutubeEmbedUrl = (url: string | null) => {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11)
      ? `https://www.youtube.com/embed/${match[2]}`
      : '';
  }

  // Rupiah Formatter
  const formatRupiah = (num: number) => {
    return formatCatalogPrice(num)
  }

  // Save Settings
  const handleSettingsSave = async (e?: React.FormEvent, forceConfirmSlug: boolean = false) => {
    if (e) e.preventDefault();
    const { runHandleSettingsSave } = await import('../actions/mobileDeferredActions');
    return runHandleSettingsSave(actionCtxRef.current, e, forceConfirmSlug);
  };

  const handleThemeSelect = async (themeId: string, themeName: string, themeConfig?: any) => {
    const { runHandleThemeSelect } = await import('../actions/mobileDeferredActions');
    return runHandleThemeSelect(actionCtxRef.current, themeId, themeName, themeConfig);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const { runHandleLogoUpload } = await import('../actions/mobileDeferredActions');
    return runHandleLogoUpload(actionCtxRef.current, e);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const { runHandleCoverUpload } = await import('../actions/mobileDeferredActions');
    return runHandleCoverUpload(actionCtxRef.current, e);
  };

  // Open Add Form
  // Open Create Form with Dynamic Quota Guard
  const openCreateSheet = () => {
    if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
      showToast('Tambah item nonaktif: toko dibekukan', 'error');
      return;
    }
    const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
    const currentActive = storeQuota?.active_items_count ?? faunas.filter((f: any) => (f as any).is_active !== false).length;
    if (maxActive !== -1 && currentActive >= maxActive) {
      showToast(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
      setActiveTab('admin');
      setAdminSubTab('subscription');
      const slug = getStoreSlug();
      if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
      return;
    }
    resetCrudState('physical')
    setShowProductTypeSelector(true)
    setView('product-type-selector')
  }

  const handleSelectProductType = (type: ItemCategoryType) => {
    setShowProductTypeSelector(false)
    const typeConfig = getItemTypeFormConfig(type);
    const foodPreset = type === 'food' ? CULINARY_SMART_PRESETS['Makanan Siap Santap'] : null;

    // If changing type from within an active form session, adapt type & defaults while preserving user input
    if (isChangingTypeInEditor) {
      const targetDraft = restoreTypeDraft(type, typeDraftsRef.current);
      setCrudForm((prev: any) => {
        return {
          ...prev,
          product_type: type,
          class: targetDraft.class || typeConfig.defaultCategory,
          shipping_coverage: targetDraft.shipping_coverage || typeConfig.deliveryOptions[0] || 'Bisa Kirim se-Indonesia',
          conservation_status: targetDraft.conservation_status || getAvailabilityStatusOptions(type)[0].value,
          ...(type === 'fauna' ? {
            habitat: targetDraft.attributes?.habitat ?? prev.habitat ?? '',
            diet: targetDraft.attributes?.diet ?? prev.diet ?? '',
            native_region: targetDraft.attributes?.native_region ?? prev.native_region ?? '',
            age: targetDraft.attributes?.age ?? prev.age ?? '',
            lifespan: targetDraft.attributes?.lifespan ?? prev.lifespan ?? '',
            length: targetDraft.attributes?.length ?? prev.length ?? '',
            weight: targetDraft.attributes?.weight ?? prev.weight ?? '',
            width: targetDraft.attributes?.width ?? prev.width ?? '',
            height: targetDraft.attributes?.height ?? prev.height ?? '',
          } : {}),
          attributes: {
            ...prev.attributes,
            ...targetDraft.attributes
          }
        };
      });

      if (targetDraft.customClass) {
        setCustomClass(targetDraft.customClass);
        setShowCustomClassInput(true);
      } else {
        setCustomClass('');
        setShowCustomClassInput(false);
      }

      setIsChangingTypeInEditor(false);
      setCrudFieldErrors({});
      setView('fauna-editor');
      showToast(`Format katalog beralih ke ${typeConfig.typeName}. Data umum & foto dipertahankan.`, 'info');
      return;
    }

    // New item creation: completely fresh reset for the selected type
    markUserNavigation()
    resetCrudState(type)
    setView('fauna-editor')
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }

  const handleExitProductTypeSelector = () => {
    setShowProductTypeSelector(false)
    if (isChangingTypeInEditor) {
      setView('fauna-editor')
      setIsChangingTypeInEditor(false)
    } else {
      resetCrudState('physical')
      setView('tabs')
      setActiveTab('admin')
      setAdminSubTab('items')
    }
  }
  exitProductTypeSelectorRef.current = handleExitProductTypeSelector

  // Open Item Clarification Ticket for Moderated/Hidden Items
  const handleOpenItemClarificationTicket = (item: any) => {
    const slug = getStoreSlug();
    const itemId = item.id;
    const itemName = item.name;
    const reason = item.moderation_reason || 'Penonaktifan oleh Tim Kepatuhan Platform';
    const reportCode = `ITM-${itemId}`;

    const appealSubject = `[Klarifikasi Produk] Penonaktifan Item ${itemName} (#${itemId})`;
    const appealMessage = `Yth. Tim Kepatuhan & Dukungan Catavor,

Saya bermaksud mengajukan permohonan klarifikasi / peninjauan kembali terkait produk katalog kami yang dinonaktifkan oleh moderasi:
• ID Produk: #${itemId}
• Nama Produk: ${itemName}
• Alasan Moderasi: "${reason}"

---
Penjelasan / Klarifikasi dari Pengelola Toko:
[Silakan tuliskan penjelasan, kepemilikan izin resmi, atau klarifikasi Anda di sini...]

Dokumen Pendukung:
[Saya bersedia melampirkan foto fisik produk asli / bukti sertifikasi resmi pada tiket ini jika diperlukan]

Mohon bantuan untuk meninjau kembali produk kami. Terima kasih atas pengertian dan kerjasamanya.`;

    setNewTicketForm({
      subject: appealSubject,
      category: 'compliance',
      priority: 'high',
      message: appealMessage
    });

    setIsDetailActive(false);
    setActiveTab('admin');
    setAdminSubTab('help');
    setIsCreatingTicket(true);
    setSelectedTicket(null);
    setSelectedNotification(null);
    showToast('Formulir klarifikasi produk telah disiapkan.', 'success');
    if (slug) {
      window.history.pushState({}, '', `/${slug}/admin/help?action=appeal&report=${reportCode}`);
    }
  };

  // Open Edit Form with Anti-Cheat Protection + On-Demand Single-Item Hydration
  const openEditSheet = async (rawItem: Fauna) => {
    const { runOpenEditSheet } = await import('../actions/mobileDeferredActions');
    return runOpenEditSheet(actionCtxRef.current, rawItem);
  };

  // Save Item with Deferred Upload Architecture (Zero Storage Leak on Cancel/DC)
  const handleFaunaSubmit = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    const { runHandleFaunaSubmit } = await import('../actions/mobileDeferredActions');
    return runHandleFaunaSubmit(actionCtxRef.current, e);
  };

  // Format storage helper for UI
  const formatStorageValue = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    const mb = bytes / (1024 * 1024);
    if (mb < 1024) return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(1)} GB`;
  };

  // Helper to normalize storage URL to root-relative path for reliable loading & CSP compliance
  const normalizeUploadedUrl = (rawUrl?: string): string => {
    if (!rawUrl) return '';
    const idx = rawUrl.indexOf('/storage/');
    if (idx !== -1) {
      return rawUrl.substring(idx);
    }
    return rawUrl;
  };

  const BROKEN_IMG_FALLBACK = "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2264%22%20height%3D%2264%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%221.5%22%3E%3Crect%20width%3D%2218%22%20height%3D%2218%22%20x%3D%223%22%20y%3D%223%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Ccircle%20cx%3D%229%22%20cy%3D%229%22%20r%3D%222%22%2F%3E%3Cpath%20d%3D%22m21%2015-3.086-3.086a2%202%200%200%200-2.828%200L6%2021%22%2F%3E%3Cline%20x1%3D%222%22%20y1%3D%222%22%20x2%3D%2222%22%20y2%3D%2222%22%20stroke%3D%22%23ef4444%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E";

  // Handle Single File Selection with Instant Local Preview (Deferred Upload: 0 Network, 0 Storage Leak)
  const handleImageUpload = (index: number, file: File) => {
    setCrudError(null)
    const localUrl = URL.createObjectURL(file)
    const newImages = [...crudImages]
    const oldUrl = newImages[index]
    if (oldUrl && oldUrl.startsWith('blob:')) {
      try { URL.revokeObjectURL(oldUrl); } catch { }
    }
    newImages[index] = localUrl
    setCrudImages(newImages)

    const newFiles = [...crudImageFiles]
    newFiles[index] = file
    setCrudImageFiles(newFiles)
  }

  // Handle Multiple Files Selection at once with Instant Local Previews (Deferred Upload: 0 Network, 0 Storage Leak)
  const handleBatchImageUpload = (files: FileList) => {
    if (!files || files.length === 0) return
    setCrudError(null)

    const fileArray = Array.from(files)
    if (fileArray.length > MAX_PRODUCT_PHOTOS) {
      showToast(`Maksimal ${MAX_PRODUCT_PHOTOS} foto. Hanya ${MAX_PRODUCT_PHOTOS} foto pertama yang akan diproses.`, 'info')
    }
    const filesToUpload = fileArray.slice(0, MAX_PRODUCT_PHOTOS)

    const newBlobUrls: string[] = []
    const newFiles: File[] = []
    filesToUpload.forEach(f => {
      newBlobUrls.push(URL.createObjectURL(f))
      newFiles.push(f)
    })

    // Combine with existing non-empty images
    const existingPairs: { url: string; file: File | null }[] = []
    crudImages.forEach((u: any, i: any) => {
      if (u.trim()) {
        existingPairs.push({ url: u, file: crudImageFiles[i] || null })
      }
    })

    const combinedPairs = [...existingPairs, ...newBlobUrls.map((u, i) => ({ url: u, file: newFiles[i] }))].slice(0, MAX_PRODUCT_PHOTOS)
    if (combinedPairs.length === 0) {
      setCrudImages([''])
      setCrudImageFiles([null])
    } else {
      setCrudImages(combinedPairs.map(p => p.url))
      setCrudImageFiles(combinedPairs.map(p => p.file))
    }

    showToast(`${filesToUpload.length} foto dipilih (preview instan, siap disimpan saat Anda klik Simpan Item)!`, 'info')
  }

  // Formatter helper for Rupiah with dots thousands separator
  const formatRupiahInput = (num?: number | string | null) => {
    if (num === undefined || num === null || num === '') return '0';
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const parseRupiahInput = (val: string) => {
    const clean = val.replace(/\D/g, '')
    return parseInt(clean) || 0
  }

  // Context-isolated Category Options per Product Type & User Master
  const getCategoryOptionsForType = (productType: ItemCategoryType = 'physical'): string[] => {
    const fromMaster = masterCategories[productType] || [];
    const fromDefaults = DEFAULT_MASTER_CATEGORIES[productType as ItemCategoryType] || [];

    // Collect defaults from other product types so cross-industry defaults don't accidentally leak into this type
    const otherDefaults = new Set<string>();
    (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(otherType => {
      if (otherType !== productType) {
        (DEFAULT_MASTER_CATEGORIES[otherType as ItemCategoryType] || []).forEach(c => otherDefaults.add(c));
      }
    });

    const customUsed = faunas
      .filter((f: any) => (f.product_type || 'physical') === productType && f.class)
      .map((f: any) => f.class)
      .filter((c: any) => !otherDefaults.has(c));

    const merged = Array.from(new Set([...fromDefaults, ...fromMaster, ...customUsed])).filter(Boolean);
    return merged.length > 0 ? merged : ['Lainnya'];
  };

  // Get unique options for active master context
  const getUniqueClasses = () => {
    return getCategoryOptionsForType(masterCategoryContextTab);
  }

  const getUniqueHabitats = () => {
    return Array.isArray(masterHabitats) ? masterHabitats : []
  }

  const getUniqueConservationStatuses = () => {
    return Array.isArray(masterStatuses) ? masterStatuses : []
  }

  const getUniqueShippingCoverages = () => {
    return Array.isArray(masterShippingCoverages) ? masterShippingCoverages : []
  }

  const handleDeleteMasterOption = (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string) => {
    if (field === 'class' && (DEFAULT_MASTER_CATEGORIES[masterCategoryContextTab as ItemCategoryType] || []).includes(value)) {
      showToast(`Kategori "${value}" adalah standar bawaan sistem dan tidak dapat dihapus.`, 'error')
      return
    }

    // Determine the list of available options for replacement
    let options: string[] = []
    if (field === 'class') options = getUniqueClasses()
    else if (field === 'habitat') options = getUniqueHabitats()
    else if (field === 'conservation_status') options = getUniqueConservationStatuses()
    else if (field === 'shipping_coverage') options = getUniqueShippingCoverages()

    // Filter out the value to delete and any "+ Tambah Baru..." or "__NEW__" items
    const replacementOptions = options.filter(opt => opt !== value && opt !== '+ Tambah Baru...' && opt !== '__NEW__')

    if (replacementOptions.length === 0) {
      showToast('Tidak ada opsi pengganti lain yang tersedia untuk menghapus opsi ini.', 'error')
      return
    }

    setDeleteMasterModalData({
      field,
      value,
      replacementOptions,
      selectedReplacement: replacementOptions[0]
    })
  }

  const handleAddMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string, resetInput: (val: string) => void) => {
    const { runHandleAddMasterOption } = await import('../actions/mobileDeferredActions');
    return runHandleAddMasterOption(actionCtxRef.current, field, value, resetInput);
  };

  const handleRenameMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', oldValue: string, newValue: string) => {
    const { runHandleRenameMasterOption } = await import('../actions/mobileDeferredActions');
    return runHandleRenameMasterOption(actionCtxRef.current, field, oldValue, newValue);
  };

  const handleApplyPreset = async (presetKey: string) => {
    const { runHandleApplyPreset } = await import('../actions/mobileDeferredActions');
    return runHandleApplyPreset(actionCtxRef.current, presetKey);
  };

  // Delete Item
  const handleFaunaDelete = async (id: number) => {
    const { runHandleFaunaDelete } = await import('../actions/mobileDeferredActions');
    return runHandleFaunaDelete(actionCtxRef.current, id);
  };

  // Open Details Sheet with Scroll Position Memory
  const openDetailsSheet = async (id: number, options?: { fromPopState?: boolean; initialItem?: Fauna }) => {
    try {
      // Explicit user navigation intent: opening an item detail must PUSH a history
      // entry (unless hydrating via popstate), preserving multi-item recommendation back navigation.
      if (!options?.fromPopState) {
        markUserNavigation();
      }
      activeDetailItemIdRef.current = String(id);
      activeMobileDetailRequestIdRef.current = id;
      setDetailRecommendations(null);
      // Only capture catalog scroll position when entering detail from the catalog grid/list
      const enteringFromList = !isDetailActiveRef.current;
      // 1. Instant optimistic load from explicit item or already-loaded server catalog items
      const listSnapshot = [...serverCatalogItems, ...(serverAdminItems || []), ...(faunasRef.current || [])];
      const localItem = options?.initialItem || listSnapshot.find(f => f && f.id === id);
      if (localItem) {
        if (enteringFromList) {
          catalogScrollYRef.current = window.scrollY;
        }
        setSelectedFauna(localItem);
        setActiveImageIndex(0);
        setIsDetailHeaderHidden(false);
        lastDetailScrollYRef.current = 0;
        setIsDetailActive(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
      }

      // 2. Fetch fresh detailed item + recommendations in parallel via apiClient
      const currentSlug = storeSlug || getStoreSlug() || '';
      const [res, recRes] = await Promise.all([
        apiClient.get<any>(`/products/${id}`, { slug: currentSlug }),
        apiClient.get<any>(`/products/${id}/recommendations`, { slug: currentSlug }).catch(() => null),
      ]);
      if (activeMobileDetailRequestIdRef.current !== id) return;
      if (recRes && recRes.success && Array.isArray(recRes.data)) {
        setDetailRecommendations(recRes.data);
      }
      if (res && res.success && res.data) {
        if (!localItem) {
          if (enteringFromList) {
            catalogScrollYRef.current = window.scrollY;
          }
          setActiveImageIndex(0);
          setIsDetailHeaderHidden(false);
          lastDetailScrollYRef.current = 0;
          setIsDetailActive(true);
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        setSelectedFauna(res.data);
        activeDetailItemIdRef.current = String(res.data.id);
      } else if (!localItem) {
        showToast?.(res?.message || 'Item tidak ditemukan atau sedang dinonaktifkan.', 'error');
        handleCloseDetailSheet();
      }
    } catch (err: any) {
      if (activeMobileDetailRequestIdRef.current !== id) return;
      console.error(err);
      if (!serverCatalogItems.some((f: any) => f.id === id) && !faunas.some((f: any) => f.id === id)) {
        showToast?.(err?.message || 'Gagal memuat detail item.', 'error');
        handleCloseDetailSheet();
      }
    }
  }

  // Close Details Sheet with Clean Scroll to Top (Specifically when returning from item detail page)
  const handleCloseDetailSheet = () => {
    const wasDetail = isDetailActiveRef.current || !!activeDetailItemIdRef.current || isDetailActive;
    closeAllTransientOverlays();
    setIsFilterHidden(false)

    if (wasDetail) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      });
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      }, 50);
      setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      }, 150);
    }
  }

  // Get recommendations for mobile (Server /recommendations API first, local fallback)
  const getRecommendations = (fauna: Fauna) => {
    return resolveRecommendationsList(detailRecommendations, fauna, serverCatalogItems);
  }

  return {
    BROKEN_IMG_FALLBACK,
    closeAllTransientOverlays,
    finalizeLogin,
    formatRupiah,
    formatStorageValue,
    getCategoryOptionsForType,
    getRecommendations,
    goToAbout,
    goToCatalog,
    goToRegisterStep,
    handleAddMasterOption,
    handleApplyPreset,
    handleBackToPlanSelect,
    handleBatchImageUpload,
    handleCancelRegistration,
    handleCloseDetailSheet,
    handleConfirmMobileCancel,
    handleDeleteMasterOption,
    handleExitProductTypeSelector,
    handleFaunaDelete,
    handleFaunaSubmit,
    handleFirstPasswordSubmit,
    handleGoogleSSO,
    handleImageUpload,
    handleLandingPlanSelect,
    handleLoginSubmit,
    handleCoverUpload,
    handleLogoUpload,
    handleLogout,
    handleMFAVerified,
    handleOpenPolicy,
    handlePolicyBack,
    handleProfileUpdate,
    handleRegisterSubmit,
    handleRenameMasterOption,
    handleSaveBackupPassword,
    handleSelectProductType,
    handleSettingsSave,
    handleStableLogout,
    handleThemeSelect,
    normalizeUploadedUrl,
    openCreateSheet,
    openDetailsSheet,
    openEditSheet,
    parseRupiahInput,
    processCheckoutSubmission,
  };
}
