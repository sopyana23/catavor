import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { resolveRecommendationsList } from '../../../shared/catalog/catalogMetricsFacets';
import type { StagedImageSelection } from '../../../shared/upload/deferredImageUpload';
import type { FieldErrors } from '../../../shared/validation/commonFormValidation';
import type { MFAChallengeFactor } from '../components/MFAChallengeView';
import { DEFAULT_MASTER_CATEGORIES, getInitialCrudForm } from '../constants/catalogCoreDefaults';
import type { Fauna, ItemCategoryType, ShopSettings } from '../constants/catalogCoreDefaults';
import { API_BASE } from '../utils/apiClient';
import { isPlatformAdminPathname, isReservedStoreSlug } from '../utils/appRouteHelpers';
import { createInitialTypeDrafts, type MultiTypeDraftBuffer } from '../utils/catalogDraftBuffer';
import { useModalBackHandler } from '../utils/navigation';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export function useCatalogCrudState(ctx: {
  activityCategory: any;
  activityLimit: any;
  activitySearch: any;
  adminTab: any;
  adminUser: any;
  attachmentLightbox: any;
  closeAttachmentLightbox: (...args: any[]) => any;
  createStoreLoading?: boolean;
  docPreview: any;
  externalUrlWarning: any;
  fetchActivityLogs: (...args: any[]) => any;
  getStoreSlug: (...args: any[]) => any;
  isDetailActive: any;
  isSuspendedAccount: any;
  selectedFauna: any;
  setDocPreview: FlexibleSetter;
  setExternalUrlWarning: FlexibleSetter;
  setShowCreateStoreModal: FlexibleSetter;
  setShowCreateTicketModal: FlexibleSetter;
  setShowCrudModal: FlexibleSetter;
  setShowMarketplacesSubMenu: FlexibleSetter;
  setShowOfficialContactModal: FlexibleSetter;
  setShowPurchaseOptions: FlexibleSetter;
  setShowQRModal: FlexibleSetter;
  setShowRekberExplainerModal: FlexibleSetter;
  settings: any;
  showCreateStoreModal: any;
  showCreateTicketModal: any;
  showCrudModal: any;
  showOfficialContactModal: any;
  showPurchaseOptions: any;
  showQRModal: any;
  showRekberExplainerModal: any;
  showToast: (...args: any[]) => any;
  storeQuota: any;
  storeSlug: any;
  token: any;
  view: any;
}, fwdRef: React.MutableRefObject<any>) {
  const { activityCategory, activityLimit, activitySearch, adminTab, adminUser, attachmentLightbox, closeAttachmentLightbox, createStoreLoading, fetchActivityLogs, getStoreSlug, isDetailActive, isSuspendedAccount, selectedFauna, setShowCreateStoreModal, setShowCreateTicketModal, setShowCrudModal, setShowMarketplacesSubMenu, setShowOfficialContactModal, setShowPurchaseOptions, setShowQRModal, setShowRekberExplainerModal, settings, showCreateStoreModal, showCreateTicketModal, showCrudModal, showOfficialContactModal, showPurchaseOptions, showQRModal, showRekberExplainerModal, showToast, storeQuota, storeSlug, token, view } = ctx;
  const handleFaunaSubmit = (...args: any[]) => fwdRef.current.handleFaunaSubmit(...args);

  const [masterCategories, setMasterCategories] = useState<Record<ItemCategoryType, string[]>>(DEFAULT_MASTER_CATEGORIES)
  const [masterCategoryContextTab, setMasterCategoryContextTab] = useState<ItemCategoryType>('physical')
  const [, setMasterClasses] = useState<string[]>(['Ikan Hias', 'Mamalia', 'Mamalia Kecil', 'Reptil'])
  const [masterHabitats, setMasterHabitats] = useState<string[]>(['Air Tawar', 'Air Laut', 'Darat'])
  const [masterStatuses, setMasterStatuses] = useState<string[]>(['Tersedia (For Sale)', 'Habis Terjual (Sold Out)', 'Terbatas (Limited)'])
  const [masterShippingCoverages, setMasterShippingCoverages] = useState<string[]>(['Bisa Kirim se-Indonesia', 'Pulau Jawa Saja', 'Ambil Sendiri di Toko (No Shipping)'])
  const [newClassInput, setNewClassInput] = useState('')
  const [deleteMasterModalData, setDeleteMasterModalData] = useState<{
      field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage'
      value: string
      replacementOptions: string[]
      selectedReplacement: string
    } | null>(null)
  const [renameMasterModalData, setRenameMasterModalData] = useState<{
      field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage'
      fieldLabel: string
      oldValue: string
      newValue: string
    } | null>(null)
  const [archiveConfirmModal, setArchiveConfirmModal] = useState<{
      item: Fauna;
      targetActive: boolean;
    } | null>(null)
  useModalBackHandler({
      isOpen: Boolean(archiveConfirmModal),
      onClose: () => setArchiveConfirmModal(null),
      modalId: 'desktop-archive-confirmation-modal'
    })
  useModalBackHandler({
      isOpen: showCreateTicketModal,
      onClose: () => {
        setShowCreateTicketModal(false);
      },
      modalId: 'desktop-create-ticket-modal'
    })
  useModalBackHandler({
      isOpen: showOfficialContactModal,
      onClose: () => setShowOfficialContactModal(false),
      modalId: 'desktop-official-contact-modal'
    })
  const [itemToDelete, setItemToDelete] = useState<Fauna | null>(null)
  const [isDeletingItem, setIsDeletingItem] = useState<boolean>(false)
  useModalBackHandler({
      isOpen: Boolean(itemToDelete),
      onClose: () => {
        if (!isDeletingItem) setItemToDelete(null);
      },
      modalId: 'desktop-product-delete-confirmation-modal'
    })
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginFieldErrors, setLoginFieldErrors] = useState<FieldErrors<'email' | 'password'>>({})
  const [createStoreFieldErrors, setCreateStoreFieldErrors] = useState<FieldErrors<'store_name' | 'store_slug'>>({})
  const [settingsFieldErrors, setSettingsFieldErrors] = useState<FieldErrors<string>>({})
  const [ticketFieldErrors, setTicketFieldErrors] = useState<FieldErrors<'subject' | 'message'>>({})
  const [profileFieldErrors, setProfileFieldErrors] = useState<FieldErrors<'name'>>({})
  const [mfaChallenge, setMfaChallenge] = useState<{ challenge: string; email: string; slug: string } | null>(null)
  const [mfaSetupPending, setMfaSetupPending] = useState<{ setupToken: string; email: string; slug: string } | null>(null)
  const [mfaStepUpAction, setMfaStepUpAction] = useState<{
      email: string;
      execute: (code: string, factorType: MFAChallengeFactor) => Promise<void>;
    } | null>(null)
  const [firstPasswordForm, setFirstPasswordForm] = useState({
      name: 'Administrator',
      email: 'admin@catavor.com',
      password: '',
      confirm_password: ''
    })
  const [firstPasswordLoading, setFirstPasswordLoading] = useState(false)
  const [firstPasswordError, setFirstPasswordError] = useState<string | null>(null)
  const [firstPasswordFieldErrors, setFirstPasswordFieldErrors] = useState<FieldErrors<'name' | 'email' | 'password' | 'confirm_password'>>({})
  const [crudMode, setCrudMode] = useState<'create' | 'edit'>(() => {
      if (typeof window === 'undefined') return 'create';
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      if (p.includes('/admin/items/edit') || Boolean(q.get('edit')) || (q.get('action') === 'edit' && Boolean(q.get('id')))) {
        return 'edit';
      }
      return 'create';
    });
  const [editId, setEditId] = useState<number | null>(() => {
      if (typeof window === 'undefined') return null;
      const p = window.location.pathname.toLowerCase();
      const q = new URLSearchParams(window.location.search);
      const qEdit = q.get('edit') || q.get('id');
      if (qEdit) {
        const parsed = parseInt(qEdit, 10);
        if (!isNaN(parsed)) return parsed;
      }
      const parts = p.split('/').filter(Boolean);
      const editIdx = parts.indexOf('edit');
      if (editIdx !== -1 && parts.length > editIdx + 1) {
        const lastPart = parts[parts.length - 1];
        const parsed = parseInt(lastPart, 10);
        if (!isNaN(parsed)) return parsed;
      }
      return null;
    });
  const [crudForm, setCrudForm] = useState(() => {
      let initialType: ItemCategoryType = 'physical';
      if (typeof window !== 'undefined') {
        const p = window.location.pathname.toLowerCase();
        const q = new URLSearchParams(window.location.search);
        const qType = (q.get('type') || q.get('catalog_type') || '').toLowerCase();
        if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(qType)) {
          initialType = qType as ItemCategoryType;
        } else {
          const parts = p.split('/').filter(Boolean);
          const createIdx = parts.indexOf('create');
          if (createIdx !== -1 && parts[createIdx + 1]) {
            const typeCandidate = parts[createIdx + 1].toLowerCase();
            if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(typeCandidate)) {
              initialType = typeCandidate as ItemCategoryType;
            }
          }
          const editIdx = parts.indexOf('edit');
          if (editIdx !== -1 && parts[editIdx + 1]) {
            const typeCandidate = parts[editIdx + 1].toLowerCase();
            if (['physical', 'digital', 'service', 'food', 'fauna', 'property', 'plant', 'automotive'].includes(typeCandidate)) {
              initialType = typeCandidate as ItemCategoryType;
            }
          }
        }
      }
      return getInitialCrudForm(initialType);
    });
  const typeDraftsRef = useRef<MultiTypeDraftBuffer>(createInitialTypeDrafts('physical'));
  const [crudImages, setCrudImages] = useState<string[]>([''])
  const [crudImageFiles, setCrudImageFiles] = useState<(File | null)[]>([null])
  const [crudImageFocus, setCrudImageFocus] = useState<string[]>(['50% 50%'])
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null)
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0)
  const [uploadingIndex] = useState<number | null>(null)
  const [isBatchUploading, setIsBatchUploading] = useState<boolean>(false)
  const [isModalShaking, setIsModalShaking] = useState<boolean>(false)
  const [isFreePrice, setIsFreePrice] = useState<boolean>(false)
  const lastPaidPriceRef = useRef<number>(0)
  const [crudFieldErrors, setCrudFieldErrors] = useState<Record<string, string>>({})
  const clearCrudFieldError = useCallback((key: string) => {
      setCrudFieldErrors(prev => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, []);
  const isFormDirty = useCallback((): boolean => {
      if (!crudForm) return false;
      if (crudForm.name && crudForm.name.trim() !== '') return true;
      if (isFreePrice) return true;
      if (crudForm.price && Number(crudForm.price) > 0) return true;
      if (crudForm.description && crudForm.description.trim() !== '') return true;
      if (crudImages && crudImages.some(img => img && img.trim() !== '')) return true;
      if (crudImageFiles && crudImageFiles.some(f => f !== null)) return true;
      if (crudForm.video_url && crudForm.video_url.trim() !== '') return true;
      if (crudForm.scientific_name && crudForm.scientific_name.trim() !== '') return true;
      return false;
    }, [crudForm, crudImages, crudImageFiles, isFreePrice]);
  const handleOverlayClick = () => {
      if (!isFormDirty()) {
        setShowCrudModal(false);
        resetCrudState('physical');
        const slug = storeSlug || getStoreSlug() || '';
        if (slug) {
          const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
          window.history.replaceState({}, '', cleanUrl);
        }
        return;
      }
      // Prevent accidental close: trigger visual resistance cue (shake animation) + alert
      setIsModalShaking(true);
      setTimeout(() => setIsModalShaking(false), 500);
      showToast('Form memiliki perubahan yang belum disimpan. Klik "Batal" atau tombol ✕ jika ingin keluar.', 'info');
    };
  const [showDiscardConfirmModal, setShowDiscardConfirmModal] = useState<boolean>(false);
  useModalBackHandler({
      isOpen: showDiscardConfirmModal,
      onClose: () => setShowDiscardConfirmModal(false),
      modalId: 'desktop-discard-confirmation'
    });
  useModalBackHandler({
      isOpen: showCreateStoreModal,
      onClose: () => {
        if (!createStoreLoading) setShowCreateStoreModal(false);
      },
      modalId: 'desktop-create-store-modal'
    });
  useModalBackHandler({
      isOpen: Boolean(deleteMasterModalData),
      onClose: () => setDeleteMasterModalData(null),
      modalId: 'desktop-delete-master-modal'
    });
  useModalBackHandler({
      isOpen: Boolean(renameMasterModalData),
      onClose: () => setRenameMasterModalData(null),
      modalId: 'desktop-rename-master-modal'
    });
  useModalBackHandler({
      isOpen: Boolean(mfaStepUpAction),
      onClose: () => setMfaStepUpAction(null),
      modalId: 'desktop-mfa-step-up-modal'
    });
  useModalBackHandler({
      isOpen: showPurchaseOptions,
      onClose: () => {
        setShowPurchaseOptions(false);
        setShowMarketplacesSubMenu(false);
      },
      modalId: 'desktop-purchase-options-modal'
    });
  useModalBackHandler({
      isOpen: showRekberExplainerModal,
      onClose: () => setShowRekberExplainerModal(false),
      modalId: 'desktop-rekber-explainer-modal'
    });
  useModalBackHandler({
      isOpen: showQRModal,
      onClose: () => setShowQRModal(false),
      modalId: 'desktop-qr-code-modal'
    });
  useModalBackHandler({
      isOpen: Boolean(attachmentLightbox?.isOpen),
      onClose: closeAttachmentLightbox,
      modalId: 'desktop-attachment-lightbox'
    });
  useModalBackHandler({
      isOpen: showCrudModal,
      onClose: () => {
        if (isFormDirty()) {
          setShowDiscardConfirmModal(true);
        } else {
          setShowCrudModal(false);
          resetCrudState('physical');
          const slug = storeSlug || getStoreSlug() || '';
          if (slug) {
            const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
            window.history.replaceState({}, '', cleanUrl);
          }
        }
      },
      modalId: 'desktop-crud-modal'
    });
  const handleCloseModal = () => {
      if (isFormDirty()) {
        setShowDiscardConfirmModal(true);
        return;
      }
      setShowCrudModal(false);
      resetCrudState('physical');
      const slug = storeSlug || getStoreSlug() || '';
      if (slug) {
        const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
        window.history.replaceState({}, '', cleanUrl);
      }
    };
  const handleDesktopConfirmSaveAndExit = () => {
      setShowDiscardConfirmModal(false);
      handleFaunaSubmit({ preventDefault: () => {} } as React.FormEvent);
    };
  const handleConfirmDiscardAndExit = () => {
      setShowDiscardConfirmModal(false);
      setShowCrudModal(false);
      resetCrudState('physical');
      showToast('Perubahan dibatalkan.', 'info');
      const slug = storeSlug || getStoreSlug() || '';
      if (slug) {
        const cleanUrl = isDetailActive && selectedFauna?.id ? `/${slug}/admin/items?item=${selectedFauna.id}` : `/${slug}/admin/items`;
        window.history.replaceState({}, '', cleanUrl);
      }
    };
  const resetCrudState = (type: ItemCategoryType = 'physical') => {
      if (crudImages && Array.isArray(crudImages)) {
        crudImages.forEach(img => {
          if (img && img.startsWith('blob:')) {
            try { URL.revokeObjectURL(img); } catch {}
          }
        });
      }
      const initialForm = getInitialCrudForm(type);
      typeDraftsRef.current = createInitialTypeDrafts(
        type,
        initialForm.class,
        initialForm.attributes,
        initialForm.shipping_coverage,
        initialForm.conservation_status
      );
      setCrudForm(initialForm);
      setCrudImages(['']);
      setCrudImageFiles([null]);
      setCrudImageFocus(['50% 50%']);
      setUploadProgressText(null);
      setCustomClass('');
      setShowCustomClassInput(false);
      setCustomHabitat('');
      setShowCustomHabitatInput(false);
      setCustomConservationStatus('');
      setShowCustomConservationStatusInput(false);
      setCustomShippingCoverage('');
      setShowCustomShippingCoverageInput(false);
      setCrudError(null);
      setEditId(null);
      setCrudMode('create');
      setIsFreePrice(false);
      lastPaidPriceRef.current = 0;
      setCrudFieldErrors({});
      setEditingModerationMeta(null);
    };
  const [editingModerationMeta, setEditingModerationMeta] = useState<{ status: string; reason: string } | null>(null)
  const [customClass, setCustomClass] = useState<string>('')
  const [showCustomClassInput, setShowCustomClassInput] = useState<boolean>(false)
  const [customHabitat, setCustomHabitat] = useState<string>('')
  const [showCustomHabitatInput, setShowCustomHabitatInput] = useState<boolean>(false)
  const [customConservationStatus, setCustomConservationStatus] = useState<string>('')
  const [showCustomConservationStatusInput, setShowCustomConservationStatusInput] = useState<boolean>(false)
  const [customShippingCoverage, setCustomShippingCoverage] = useState<string>('')
  const [showCustomShippingCoverageInput, setShowCustomShippingCoverageInput] = useState<boolean>(false)
  const [showLightbox, setShowLightbox] = useState<boolean>(false)
  const [lightboxIndex, setLightboxIndex] = useState<number>(0)
  useModalBackHandler({
      isOpen: showLightbox,
      onClose: () => setShowLightbox(false),
      modalId: 'desktop-product-lightbox'
    });
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(() => ({
      slug: (settings as any)?.slug || storeSlug || '',
      whatsapp_number: '',
      store_slogan: '',
      promo_banner: '',
      about_title: '',
      about_slogan: '',
      about_description: '',
      about_cards: '',
      about_location: '',
      about_hours: '',
      about_disclaimer: '',
      store_title: '',
      store_logo_url: '',
      store_cover_url: '',
      store_cover_position: 'center',
      store_theme: (settings as any)?.store_theme || 'navy',
      default_is_comments_enabled: '1',
      default_require_comment_approval: '0',
      default_require_comment_email: '0',
      default_verify_comment_email_domain: '0'
    }))
  const [settingsLoading, setSettingsLoading] = useState<boolean>(false)
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null)
  const [settingsSubTab, setSettingsSubTabState] = useState<'general' | 'contact' | 'about' | 'theme' | 'domain'>('general')
  const effectiveSettingsSlug = ((settings as any)?.slug || storeSlug || '').toLowerCase();
  const [settingsSlug, setSettingsSlug] = useState<string>(() => effectiveSettingsSlug);
  const cleanSettingsSlug = settingsSlug.trim().toLowerCase();
  const slugSyncValidation = (() => {
    if (!cleanSettingsSlug || cleanSettingsSlug === effectiveSettingsSlug) {
      return { status: 'current' as const, message: 'Tautan saat ini', needsCheck: false };
    }
    if (cleanSettingsSlug.length < 3) {
      return { status: 'invalid' as const, message: 'Minimal 3 karakter.', needsCheck: false };
    }
    if (!/^[a-z0-9-]+$/.test(cleanSettingsSlug)) {
      return { status: 'invalid' as const, message: 'Hanya huruf kecil, angka, dan tanda hubung (-).', needsCheck: false };
    }
    if (cleanSettingsSlug.startsWith('-') || cleanSettingsSlug.endsWith('-')) {
      return { status: 'invalid' as const, message: 'Tidak boleh diawali atau diakhiri tanda hubung.', needsCheck: false };
    }
    return { status: 'checking' as const, message: '', needsCheck: true };
  })();
  const [slugCheckStatus, setSlugCheckStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'current'>(() => slugSyncValidation.status);
  const [slugCheckMessage, setSlugCheckMessage] = useState<string>(() => slugSyncValidation.message);
  const [showSlugConfirmModal, setShowSlugConfirmModal] = useState<boolean>(false);
  useModalBackHandler({
      isOpen: showSlugConfirmModal,
      onClose: () => setShowSlugConfirmModal(false),
      modalId: 'slug-confirm-desktop'
    });
  const [prevEffectiveSlug, setPrevEffectiveSlug] = useState(effectiveSettingsSlug);
  if (prevEffectiveSlug !== effectiveSettingsSlug) {
    setPrevEffectiveSlug(effectiveSettingsSlug);
    setSettingsSlug(effectiveSettingsSlug);
  }
  const slugValidationKey = `${cleanSettingsSlug}::${effectiveSettingsSlug}`;
  const [prevSlugValidationKey, setPrevSlugValidationKey] = useState(slugValidationKey);
  if (prevSlugValidationKey !== slugValidationKey) {
    setPrevSlugValidationKey(slugValidationKey);
    setSlugCheckStatus(slugSyncValidation.status);
    if (!slugSyncValidation.needsCheck) {
      setSlugCheckMessage(slugSyncValidation.message);
    }
  }
  useEffect(() => {
      if (!slugSyncValidation.needsCheck) return;
      let cancelled = false;
      const timer = setTimeout(async () => {
        try {
          const res = await fetch(`${API_BASE}/check-slug/${encodeURIComponent(cleanSettingsSlug)}`);
          if (cancelled) return;
          if (!res.ok) {
            setSlugCheckStatus('idle');
            setSlugCheckMessage('');
            return;
          }
          const data = await res.json().catch(() => null);
          if (cancelled || !data) {
            if (!cancelled) {
              setSlugCheckStatus('idle');
              setSlugCheckMessage('');
            }
            return;
          }
          if (data.available) {
            setSlugCheckStatus('available');
            setSlugCheckMessage('Tautan tersedia!');
          } else {
            setSlugCheckStatus('taken');
            setSlugCheckMessage(data.message || 'Tautan sudah digunakan oleh katalog lain.');
          }
        } catch {
          if (!cancelled) {
            setSlugCheckStatus('idle');
            setSlugCheckMessage('');
          }
        }
      }, 350);
  
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [cleanSettingsSlug, slugSyncValidation.needsCheck]);
  const setSettingsSubTab = (sub: 'general' | 'contact' | 'about' | 'theme' | 'domain') => {
      setSettingsSubTabState(sub);
      try { sessionStorage.setItem('catavor_last_settings_subtab', sub); } catch {}
    };
  const [, setCustomDomainInput] = useState<string>(() => storeQuota?.custom_domain || '');
  const [prevCustomDomain, setPrevCustomDomain] = useState(storeQuota?.custom_domain);
  if (prevCustomDomain !== storeQuota?.custom_domain) {
    setPrevCustomDomain(storeQuota?.custom_domain);
    setCustomDomainInput(storeQuota?.custom_domain || '');
  }
  const activeOnboardingSlug = (storeSlug || getStoreSlug() || 'default').toLowerCase();
  const readOnboardingDismissed = (slug: string) => {
    try {
      return localStorage.getItem(`catavor_about_onboarding_dismissed_${slug}`) === 'true';
    } catch {
      return false;
    }
  };
  const [dismissedAboutOnboarding, setDismissedAboutOnboarding] = useState<boolean>(() =>
    readOnboardingDismissed(activeOnboardingSlug)
  );
  const [prevOnboardingSlug, setPrevOnboardingSlug] = useState<string>(activeOnboardingSlug);
  if (prevOnboardingSlug !== activeOnboardingSlug) {
    setPrevOnboardingSlug(activeOnboardingSlug);
    setDismissedAboutOnboarding(readOnboardingDismissed(activeOnboardingSlug));
  }
  const showAboutOnboarding = useMemo(() => {
      if (dismissedAboutOnboarding) return false;
      const loc = settingsForm.about_location || (settings as any)?.about_location || '';
      const desc = settingsForm.about_description || (settings as any)?.about_description || '';
      return !loc || !desc;
    }, [dismissedAboutOnboarding, settingsForm, settings]);
  const dismissAboutOnboarding = () => {
      setDismissedAboutOnboarding(true);
      try {
        const slug = getStoreSlug() || 'default';
        localStorage.setItem(`catavor_about_onboarding_dismissed_${slug}`, 'true');
      } catch {}
    };
  const [profileSubTab, setProfileSubTab] = useState<'info' | 'security' | 'logs' | 'danger'>(() => {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const tab = (urlParams.get('tab') || '').toLowerCase();
        const sub = (urlParams.get('sub') || '').toLowerCase();
        const path = window.location.pathname.toLowerCase();
        if (
          ['audit_logs', 'audit', 'logs', 'riwayat'].includes(tab) ||
          ['audit_logs', 'audit', 'logs', 'audit-logs'].includes(sub) ||
          path.includes('/admin/audit-logs') ||
          path.includes('/admin/audit_logs') ||
          path.endsWith('/admin/logs') ||
          path.includes('/admin/riwayat-log') ||
          path.includes('/admin/riwayat-aktivitas') ||
          path.includes('/admin/activity-logs') ||
          path.includes('/admin/profile/audit-logs') ||
          path.includes('/admin/profile/logs')
        ) {
          return 'logs';
        }
        if (
          ['security', 'keamanan', 'devices', 'sesi'].includes(sub) ||
          path.includes('/admin/security') ||
          path.includes('/admin/profile/security') ||
          path.includes('/admin/profile/devices')
        ) {
          return 'security';
        }
        if (
          ['danger', 'bahaya'].includes(sub) ||
          path.includes('/admin/danger') ||
          path.includes('/admin/profile/danger')
        ) {
          return 'danger';
        }
      }
      return 'info';
    });
  const isDesktopAuditLogsVisible = Boolean(
      token &&
      view === 'admin' &&
      !isSuspendedAccount &&
      !isPlatformAdminPathname() &&
      storeSlug &&
      !isReservedStoreSlug(storeSlug) &&
      (adminTab === 'audit_logs' || (adminTab === 'profile' && profileSubTab === 'logs'))
    );
  const prevDesktopAuditLogsKeyRef = useRef<string>('');
  useEffect(() => {
      if (!isDesktopAuditLogsVisible) {
        prevDesktopAuditLogsKeyRef.current = '';
        return;
      }
      const activeKey = `${storeSlug || ''}:${token || ''}`;
      if (prevDesktopAuditLogsKeyRef.current !== activeKey) {
        prevDesktopAuditLogsKeyRef.current = activeKey;
        fetchActivityLogs(1, false, activityCategory, activitySearch, activityLimit);
      }
    }, [isDesktopAuditLogsVisible, storeSlug, token, activityCategory, activitySearch, activityLimit, fetchActivityLogs]);
  const [profileForm, setProfileForm] = useState({
      name: adminUser?.name || 'Administrator',
      email: adminUser?.email || 'admin@catavor.com',
      password: ''
    })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [prevAdminIdentity, setPrevAdminIdentity] = useState({
    name: adminUser?.name,
    email: adminUser?.email
  });
  if (prevAdminIdentity.name !== adminUser?.name || prevAdminIdentity.email !== adminUser?.email) {
    setPrevAdminIdentity({ name: adminUser?.name, email: adminUser?.email });
    if (adminUser?.name) {
      setProfileForm(prev => ({
        ...prev,
        name: adminUser.name,
        email: adminUser.email || prev.email
      }));
    }
  }
  const [crudLoading, setCrudLoading] = useState<boolean>(false)
  const [crudError, setCrudError] = useState<string | null>(null)
  const [inlineStoreWaNumber, setInlineStoreWaNumber] = useState<string>('')
  const [inlineStoreWaError, setInlineStoreWaError] = useState<string | null>(null)
  const inlineStoreWaInputRef = useRef<HTMLInputElement | null>(null)
  const [prevInlineWaResetKey, setPrevInlineWaResetKey] = useState({ showCrudModal, editId, crudMode });
  if (
    prevInlineWaResetKey.showCrudModal !== showCrudModal ||
    prevInlineWaResetKey.editId !== editId ||
    prevInlineWaResetKey.crudMode !== crudMode
  ) {
    setPrevInlineWaResetKey({ showCrudModal, editId, crudMode });
    setInlineStoreWaError(null);
    if (!showCrudModal) {
      setInlineStoreWaNumber('');
    }
  }

  return {
    activeImageIndex,
    archiveConfirmModal,
    clearCrudFieldError,
    createStoreFieldErrors,
    crudError,
    crudFieldErrors,
    crudForm,
    crudImageFiles,
    crudImageFocus,
    crudImages,
    crudLoading,
    crudMode,
    customClass,
    customConservationStatus,
    customHabitat,
    customShippingCoverage,
    deleteMasterModalData,
    dismissAboutOnboarding,
    editId,
    editingModerationMeta,
    firstPasswordError,
    firstPasswordFieldErrors,
    firstPasswordForm,
    firstPasswordLoading,
    handleCloseModal,
    handleConfirmDiscardAndExit,
    handleDesktopConfirmSaveAndExit,
    handleOverlayClick,
    inlineStoreWaError,
    inlineStoreWaInputRef,
    inlineStoreWaNumber,
    isBatchUploading,
    isDeletingItem,
    isFreePrice,
    isModalShaking,
    itemToDelete,
    lastPaidPriceRef,
    lightboxIndex,
    loginError,
    loginFieldErrors,
    loginForm,
    loginLoading,
    masterCategories,
    masterCategoryContextTab,
    masterHabitats,
    masterShippingCoverages,
    masterStatuses,
    mfaChallenge,
    mfaSetupPending,
    mfaStepUpAction,
    newClassInput,
    profileError,
    profileFieldErrors,
    profileForm,
    profileLoading,
    profileSubTab,
    profileSuccess,
    renameMasterModalData,
    resetCrudState,
    setActiveImageIndex,
    setArchiveConfirmModal,
    setCreateStoreFieldErrors,
    setCrudError,
    setCrudFieldErrors,
    setCrudForm,
    setCrudImageFiles,
    setCrudImageFocus,
    setCrudImages,
    setCrudLoading,
    setCrudMode,
    setCustomClass,
    setCustomConservationStatus,
    setCustomHabitat,
    setCustomShippingCoverage,
    setDeleteMasterModalData,
    setEditId,
    setEditingModerationMeta,
    setFirstPasswordError,
    setFirstPasswordFieldErrors,
    setFirstPasswordForm,
    setFirstPasswordLoading,
    setInlineStoreWaError,
    setInlineStoreWaNumber,
    setIsBatchUploading,
    setIsDeletingItem,
    setIsFreePrice,
    setItemToDelete,
    setLightboxIndex,
    setLoginError,
    setLoginFieldErrors,
    setLoginForm,
    setLoginLoading,
    setMasterCategories,
    setMasterCategoryContextTab,
    setMasterClasses,
    setMasterHabitats,
    setMasterShippingCoverages,
    setMasterStatuses,
    setMfaChallenge,
    setMfaSetupPending,
    setMfaStepUpAction,
    setNewClassInput,
    setProfileError,
    setProfileFieldErrors,
    setProfileForm,
    setProfileLoading,
    setProfileSubTab,
    setProfileSuccess,
    setRenameMasterModalData,
    setSettingsFieldErrors,
    setSettingsForm,
    setSettingsLoading,
    setSettingsSlug,
    setSettingsSubTab,
    setSettingsSuccess,
    setShowCustomClassInput,
    setShowCustomConservationStatusInput,
    setShowCustomHabitatInput,
    setShowCustomShippingCoverageInput,
    setShowDiscardConfirmModal,
    setShowLightbox,
    setShowSlugConfirmModal,
    setTicketFieldErrors,
    setUploadProgressText,
    settingsFieldErrors,
    settingsForm,
    settingsLoading,
    settingsSlug,
    settingsSubTab,
    settingsSuccess,
    showAboutOnboarding,
    showCustomClassInput,
    showCustomConservationStatusInput,
    showCustomHabitatInput,
    showCustomShippingCoverageInput,
    showDiscardConfirmModal,
    showLightbox,
    showSlugConfirmModal,
    slugCheckMessage,
    slugCheckStatus,
    ticketFieldErrors,
    typeDraftsRef,
    uploadProgressText,
    uploadingIndex,
  };
}

export function useCatalogCrudActions(ctx: {
  activeDetailItemIdRef: React.MutableRefObject<any>;
  activeDetailRequestIdRef: React.MutableRefObject<any>;
  activeEditHydrateIdRef: React.MutableRefObject<any>;
  adminTab: any;
  catalogMetrics: any;
  checkAuthResponse: (...args: any[]) => any;
  crudForm: any;
  crudImageFiles: any[];
  crudImageFocus?: string[];
  crudImages: any[];
  crudMode: any;
  customClass: any;
  customConservationStatus: any;
  customHabitat: any;
  desktopCatalogMetricsLastFetchRef: React.MutableRefObject<any>;
  detailActionDropdownRef: React.MutableRefObject<any>;
  detailRecommendations: any;
  editId: any;
  faunas: any[];
  fetchMyQuota: (...args: any[]) => any;
  getAuthHeaders: (...args: any[]) => any;
  getStoreSlug: (...args: any[]) => any;
  handleCloseDetail: (...args: any[]) => any;
  handleUnauthorized: (...args: any[]) => any;
  inlineStoreWaInputRef: React.MutableRefObject<any>;
  inlineStoreWaNumber: any;
  isDetailActive: any;
  isFreePrice: any;
  isStoreOwner: any;
  itemToDelete: any;
  lastPaidPriceRef: React.MutableRefObject<any>;
  loadData: (...args: any[]) => any;
  masterCategories: Record<ItemCategoryType, string[]>;
  masterCategoryContextTab: ItemCategoryType;
  masterHabitats: any[];
  masterShippingCoverages: any[];
  masterStatuses: any[];
  openCardActionMenuId: any;
  pendingStoreCover: any;
  pendingStoreLogo: any;
  platformSettings: any;
  resetCrudState: (...args: any[]) => any;
  selectedFauna: any;
  serverAdminItems: any;
  serverCatalogItems: any[];
  setActiveImageIndex: FlexibleSetter;
  setAdminItemsRefreshKey: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setArchiveConfirmModal: FlexibleSetter;
  setCrudError: FlexibleSetter;
  setCrudFieldErrors: FlexibleSetter;
  setCrudForm: FlexibleSetter;
  setCrudImageFiles: FlexibleSetter;
  setCrudImageFocus?: FlexibleSetter;
  setCrudImages: FlexibleSetter;
  setCrudLoading: FlexibleSetter;
  setCrudMode: FlexibleSetter;
  setCustomClass: FlexibleSetter;
  setCustomConservationStatus: FlexibleSetter;
  setCustomHabitat: FlexibleSetter;
  setCustomShippingCoverage: FlexibleSetter;
  setDeleteMasterModalData: FlexibleSetter;
  setDetailRecommendations: FlexibleSetter;
  setEditId: FlexibleSetter;
  setEditingModerationMeta: FlexibleSetter;
  setInlineStoreWaError: FlexibleSetter;
  setInlineStoreWaNumber: FlexibleSetter;
  setIsBatchUploading: FlexibleSetter;
  setIsDeletingItem: FlexibleSetter;
  setIsDetailActive: FlexibleSetter;
  setIsFreePrice: FlexibleSetter;
  setItemToDelete: FlexibleSetter;
  setOpenCardActionMenuId: FlexibleSetter;
  setPendingStoreCover: FlexibleSetter;
  setPendingStoreLogo: FlexibleSetter;
  setRenameMasterModalData: FlexibleSetter;
  setSelectedFauna: FlexibleSetter;
  setSettings: FlexibleSetter;
  setSettingsForm: FlexibleSetter;
  setShowCrudModal: FlexibleSetter;
  setShowCustomClassInput: FlexibleSetter;
  setShowCustomConservationStatusInput: FlexibleSetter;
  setShowCustomHabitatInput: FlexibleSetter;
  setShowCustomShippingCoverageInput: FlexibleSetter;
  setShowDetailActionDropdown: FlexibleSetter;
  setUploadProgressText: FlexibleSetter;
  setView: FlexibleSetter;
  settings: any;
  showCustomClassInput: any;
  showCustomConservationStatusInput: any;
  showCustomHabitatInput: any;
  showDetailActionDropdown: any;
  showToast: (...args: any[]) => any;
  storeQuota: any;
  storeSlug: any;
  storefrontWA: any;
  syncMasterOptionsFromStore: (...args: any[]) => any;
  token: any;
  typeDraftsRef: React.MutableRefObject<any>;
  view: any;
}, _fwdRef: React.MutableRefObject<any>) {
  const { activeDetailItemIdRef, activeDetailRequestIdRef, activeEditHydrateIdRef, adminTab, catalogMetrics, checkAuthResponse, crudForm, crudImageFiles, crudImageFocus, crudImages, crudMode, customClass, customConservationStatus, customHabitat, desktopCatalogMetricsLastFetchRef, detailActionDropdownRef, detailRecommendations, editId, faunas, fetchMyQuota, getAuthHeaders, getStoreSlug, handleCloseDetail, handleUnauthorized, inlineStoreWaInputRef, inlineStoreWaNumber, isDetailActive, isFreePrice, isStoreOwner, itemToDelete, lastPaidPriceRef, loadData, masterCategories, masterCategoryContextTab, masterHabitats, masterShippingCoverages, masterStatuses, openCardActionMenuId, pendingStoreCover, pendingStoreLogo, platformSettings, resetCrudState, selectedFauna, serverAdminItems, serverCatalogItems, setActiveImageIndex, setAdminItemsRefreshKey, setAdminTab, setArchiveConfirmModal, setCrudError, setCrudFieldErrors, setCrudForm, setCrudImageFiles, setCrudImageFocus, setCrudImages, setCrudLoading, setCrudMode, setCustomClass, setCustomConservationStatus, setCustomHabitat, setCustomShippingCoverage, setDeleteMasterModalData, setDetailRecommendations, setEditId, setEditingModerationMeta, setInlineStoreWaError, setInlineStoreWaNumber, setIsBatchUploading, setIsDeletingItem, setIsDetailActive, setIsFreePrice, setItemToDelete, setOpenCardActionMenuId, setPendingStoreCover, setPendingStoreLogo, setRenameMasterModalData, setSelectedFauna, setSettings, setSettingsForm, setShowCrudModal, setShowCustomClassInput, setShowCustomConservationStatusInput, setShowCustomHabitatInput, setShowCustomShippingCoverageInput, setShowDetailActionDropdown, setUploadProgressText, setView, settings, showCustomClassInput, showCustomConservationStatusInput, showCustomHabitatInput, showDetailActionDropdown, showToast, storeQuota, storeSlug, storefrontWA, syncMasterOptionsFromStore, token, typeDraftsRef, view } = ctx;

  const handleThemeSelect = async (themeId: string, themeName: string, themeConfig?: any) => {
      const { runHandleThemeSelect } = await import('../actions/desktopDeferredActions');
      return runHandleThemeSelect(themeId, themeName, { getAuthHeaders, getStoreSlug, handleUnauthorized, setSettings, setSettingsForm, settings, showToast, token }, themeConfig);
    };
  const [logoUploading, setLogoUploading] = useState<boolean>(false)
  const pendingStoreLogoRef = useRef<StagedImageSelection | null>(null)
  const [coverUploading, setCoverUploading] = useState<boolean>(false)
  const pendingStoreCoverRef = useRef<StagedImageSelection | null>(null)
  const actionsLatestRef = useRef({
    detailActionDropdownRef,
    setShowDetailActionDropdown,
    setOpenCardActionMenuId,
    getStoreSlug,
    showToast,
  })
  useLayoutEffect(() => {
    pendingStoreLogoRef.current = pendingStoreLogo
    pendingStoreCoverRef.current = pendingStoreCover
    actionsLatestRef.current = {
      detailActionDropdownRef,
      setShowDetailActionDropdown,
      setOpenCardActionMenuId,
      getStoreSlug,
      showToast,
    }
  })
  useEffect(() => {
      return () => {
        const url = pendingStoreLogoRef.current?.previewUrl
        if (url && url.startsWith('blob:')) {
          try { URL.revokeObjectURL(url) } catch {}
        }
        const coverUrl = pendingStoreCoverRef.current?.previewUrl
        if (coverUrl && coverUrl.startsWith('blob:')) {
          try { URL.revokeObjectURL(coverUrl) } catch {}
        }
      }
    }, [])
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return

      setCoverUploading(true)
      try {
        const { stageDeferredImageFile } = await import('../../../shared/upload/deferredImageUpload')
        const staged = await stageDeferredImageFile(file, {
          maxSizeBytes: 5 * 1024 * 1024,
          requireSquare: false,
          prevPreviewUrl: pendingStoreCoverRef.current?.previewUrl,
        })
        if (!staged.ok) {
          showToast(staged.error, 'error')
          return
        }
        setPendingStoreCover(staged.selection)
        setSettingsForm(prev => ({ ...prev, store_cover_url: staged.selection.previewUrl }))
        showToast('Sampul siap. Klik Simpan Pengaturan', 'info')
      } finally {
        setCoverUploading(false)
      }
    }
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
  
      setLogoUploading(true)
      try {
        const { stageDeferredImageFile } = await import('../../../shared/upload/deferredImageUpload')
        const staged = await stageDeferredImageFile(file, {
          maxSizeBytes: 10 * 1024 * 1024,
          requireSquare: true,
          nonSquareMessage: 'Logo/Ikon harus berukuran persegi (rasio 1:1, contoh: 512x512px atau 200x200px)!',
          prevPreviewUrl: pendingStoreLogoRef.current?.previewUrl,
        })
        if (!staged.ok) {
          showToast(staged.error, 'error')
          return
        }
        setPendingStoreLogo(staged.selection)
        setSettingsForm(prev => ({ ...prev, store_logo_url: staged.selection.previewUrl }))
        showToast('Logo siap. Klik Simpan Pengaturan', 'info')
      } finally {
        setLogoUploading(false)
      }
    }
  useEffect(() => {
      if (!showDetailActionDropdown) return;
      const handleClickOutside = (e: MouseEvent) => {
        const { detailActionDropdownRef: dropdownRef, setShowDetailActionDropdown: setShow } = actionsLatestRef.current;
        if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
          setShow(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          actionsLatestRef.current.setShowDetailActionDropdown(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [showDetailActionDropdown]);
  useEffect(() => {
      if (openCardActionMenuId === null) return;
      const handleClickOutside = (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (!target.closest('.card-action-popover-container')) {
          actionsLatestRef.current.setOpenCardActionMenuId(null);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          actionsLatestRef.current.setOpenCardActionMenuId(null);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [openCardActionMenuId]);
  const openArchiveConfirmModal = (item: Fauna, targetActive: boolean) => {
      if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
        showToast('Operasional toko sedang dibekukan sementara.', 'error');
        return;
      }
      setArchiveConfirmModal({ item, targetActive });
    };
  const handleToggleActiveStatus = async (item: Fauna, newActive: boolean) => {
      const { runHandleToggleActiveStatus } = await import('../actions/desktopDeferredActions');
      return runHandleToggleActiveStatus(item, newActive, { faunas, getAuthHeaders, getStoreSlug, loadData, setSelectedFauna, settings, showToast, storeQuota, storeSlug });
    };
  const handleExportCatalog = useCallback(async (format: 'csv' | 'json' = 'csv') => {
      const { runHandleExportCatalog } = await import('../actions/desktopDeferredActions');
      const { getStoreSlug: latestGetStoreSlug, showToast: latestShowToast } = actionsLatestRef.current;
      return runHandleExportCatalog(format, { getStoreSlug: latestGetStoreSlug, showToast: latestShowToast, storeSlug, token });
    }, [storeSlug, token]);
  const openCreateModal = (initialType: ItemCategoryType = 'physical') => {
      if (token && isStoreOwner) {
        fetchMyQuota();
      }
      if (settings.dormancy_status === 'suspended' || settings.is_suspended) {
        showToast('Tambah item nonaktif: toko dibekukan', 'error');
        return;
      }
      const maxActive = storeQuota?.max_items ?? (settings.plan === 'free' ? 15 : -1);
      const currentActive = storeQuota?.active_items_count ?? faunas.filter(f => (f as any).is_active !== false).length;
      if (maxActive !== -1 && currentActive >= maxActive) {
        showToast(`Kuota penuh (${maxActive} item). Upgrade paket`, 'error');
        setView('admin');
        setAdminTab('subscription');
        const slug = getStoreSlug();
        if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
        return;
      }
      resetCrudState(initialType);
      setShowCrudModal(true);
    };
  const openEditModal = async (rawItem: Fauna) => {
      const { runOpenEditModal } = await import('../actions/desktopDeferredActions');
      return runOpenEditModal(rawItem, { activeEditHydrateIdRef, catalogMetrics, getStoreSlug, isStoreOwner, lastPaidPriceRef, setAdminTab, setCrudError, setCrudFieldErrors, setCrudForm, setCrudImageFiles, setCrudImageFocus, setCrudImages, setCrudMode, setCustomClass, setCustomConservationStatus, setCustomHabitat, setCustomShippingCoverage, setEditId, setEditingModerationMeta, setIsFreePrice, setShowCrudModal, setShowCustomClassInput, setShowCustomConservationStatusInput, setShowCustomHabitatInput, setShowCustomShippingCoverageInput, setUploadProgressText, setView, settings, showToast, storeQuota, storeSlug, typeDraftsRef, view });
    };
  const handleFaunaSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const { runHandleFaunaSubmit } = await import('../actions/desktopDeferredActions');
      return runHandleFaunaSubmit(e, { adminTab, crudForm, crudImageFiles, crudImageFocus, crudImages, crudMode, customClass, customConservationStatus, customHabitat, desktopCatalogMetricsLastFetchRef, editId, fetchMyQuota, getAuthHeaders, getStoreSlug, handleUnauthorized, inlineStoreWaInputRef, inlineStoreWaNumber, isDetailActive, isFreePrice, loadData, normalizeUploadedUrl, platformSettings, resetCrudState, selectedFauna, setAdminItemsRefreshKey, setCrudError, setCrudFieldErrors, setCrudLoading, setInlineStoreWaError, setInlineStoreWaNumber, setSelectedFauna, setSettings, setSettingsForm, setShowCrudModal, setUploadProgressText, settings, showCustomClassInput, showCustomConservationStatusInput, showCustomHabitatInput, showToast, storeSlug, storefrontWA, token, view });
    };
  const normalizeUploadedUrl = (rawUrl?: string): string => {
      if (!rawUrl) return '';
      const idx = rawUrl.indexOf('/storage/');
      if (idx !== -1) {
        return rawUrl.substring(idx);
      }
      return rawUrl;
    };
  const BROKEN_IMG_FALLBACK = "data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22100%22%20height%3D%22100%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2394a3b8%22%20stroke-width%3D%221.5%22%3E%3Crect%20width%3D%2218%22%20height%3D%2218%22%20x%3D%223%22%20y%3D%223%22%20rx%3D%222%22%20ry%3D%222%22%2F%3E%3Ccircle%20cx%3D%229%22%20cy%3D%229%22%20r%3D%222%22%2F%3E%3Cpath%20d%3D%22m21%2015-3.086-3.086a2%202%200%200%200-2.828%200L6%2021%22%2F%3E%3Cline%20x1%3D%222%22%20y1%3D%222%22%20x2%3D%2222%22%20y2%3D%2222%22%20stroke%3D%22%23ef4444%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E";
  const handleImageUpload = (index: number, file: File) => {
      setCrudError(null)
      const previewUrl = URL.createObjectURL(file)
  
      setCrudImages(prev => {
        const next = [...prev]
        if (next[index] && next[index].startsWith('blob:')) {
          try { URL.revokeObjectURL(next[index]) } catch {}
        }
        next[index] = previewUrl
        return next
      })
  
      setCrudImageFiles(prev => {
        const next = [...prev]
        next[index] = file
        return next
      })
      setCrudImageFocus?.((prev: string[]) => {
        const next = Array.isArray(prev) ? [...prev] : [];
        next[index] = '50% 50%';
        return next;
      });
    }
  const handleBatchImageUpload = async (files: FileList | File[]) => {
      const { runHandleBatchImageUpload } = await import('../actions/desktopDeferredActions');
      return runHandleBatchImageUpload(files, { crudImageFiles, crudImageFocus, crudImages, setCrudError, setCrudImageFiles, setCrudImageFocus, setCrudImages, setIsBatchUploading, showToast });
    };
  const parseRupiahInput = (val: string) => {
      const clean = val.replace(/\D/g, '')
      return parseInt(clean) || 0
    }
  const getCategoryOptionsForType = (productType: ItemCategoryType = 'physical'): string[] => {
      const fromMaster = masterCategories[productType] || [];
      const fromDefaults = DEFAULT_MASTER_CATEGORIES[productType] || [];
  
      // Collect defaults from other product types so cross-industry defaults don't accidentally leak into this type
      const otherDefaults = new Set<string>();
      (Object.keys(DEFAULT_MASTER_CATEGORIES) as ItemCategoryType[]).forEach(otherType => {
        if (otherType !== productType) {
          (DEFAULT_MASTER_CATEGORIES[otherType] || []).forEach(c => otherDefaults.add(c));
        }
      });
  
      const customUsed = faunas
        .filter(f => (f.product_type || 'physical') === productType && f.class)
        .map(f => f.class)
        .filter(c => !otherDefaults.has(c));
      
      const merged = Array.from(new Set([...fromDefaults, ...fromMaster, ...customUsed])).filter(Boolean);
      return merged.length > 0 ? merged : ['Lainnya'];
    };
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
  const handleDeleteMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string) => {
      const { runHandleDeleteMasterOption } = await import('../actions/desktopDeferredActions');
      return runHandleDeleteMasterOption(field, value, { getUniqueClasses, getUniqueConservationStatuses, getUniqueHabitats, getUniqueShippingCoverages, masterCategoryContextTab, setDeleteMasterModalData, showToast });
    };
  const handleAddMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', value: string, resetInput: (val: string) => void, productTypeOverride?: ItemCategoryType) => {
      const { runHandleAddMasterOption } = await import('../actions/desktopDeferredActions');
      return runHandleAddMasterOption(field, value, resetInput, productTypeOverride, { checkAuthResponse, getAuthHeaders, loadData, masterCategoryContextTab, setCrudLoading, showToast, syncMasterOptionsFromStore });
    };
  const handleRenameMasterOption = async (field: 'class' | 'habitat' | 'conservation_status' | 'shipping_coverage', oldValue: string, newValue: string) => {
      const { runHandleRenameMasterOption } = await import('../actions/desktopDeferredActions');
      return runHandleRenameMasterOption(field, oldValue, newValue, { checkAuthResponse, getAuthHeaders, loadData, masterCategoryContextTab, setCrudLoading, setRenameMasterModalData, showToast, syncMasterOptionsFromStore });
    };
  const handleExecuteProductDelete = async () => {
      const { runHandleExecuteProductDelete } = await import('../actions/desktopDeferredActions');
      return runHandleExecuteProductDelete({ adminTab, desktopCatalogMetricsLastFetchRef, fetchMyQuota, getAuthHeaders, handleCloseDetail, handleUnauthorized, itemToDelete, loadData, setAdminItemsRefreshKey, setIsDeletingItem, setItemToDelete, settings, showToast, view });
    };
  const fetchDetails = async (id: number) => {
      const { runFetchDetails } = await import('../actions/desktopDeferredActions');
      return runFetchDetails(id, { activeDetailItemIdRef, activeDetailRequestIdRef, faunas, getStoreSlug, handleCloseDetail, serverAdminItems, serverCatalogItems, setActiveImageIndex, setDetailRecommendations, setIsDetailActive, setSelectedFauna, showToast, storeSlug });
    };
  const getRecommendations = (fauna: Fauna) => {
      return resolveRecommendationsList(detailRecommendations, fauna, serverCatalogItems);
    }

  return {
    BROKEN_IMG_FALLBACK,
    coverUploading,
    fetchDetails,
    getCategoryOptionsForType,
    getRecommendations,
    handleAddMasterOption,
    handleBatchImageUpload,
    handleCoverUpload,
    handleDeleteMasterOption,
    handleExecuteProductDelete,
    handleExportCatalog,
    handleFaunaSubmit,
    handleImageUpload,
    handleLogoUpload,
    handleRenameMasterOption,
    handleThemeSelect,
    handleToggleActiveStatus,
    logoUploading,
    normalizeUploadedUrl,
    openArchiveConfirmModal,
    openCreateModal,
    openEditModal,
    parseRupiahInput,
  };
}
