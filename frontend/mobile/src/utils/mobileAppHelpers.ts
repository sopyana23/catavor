import { getClientSessionMarker } from '../../../shared/auth/cookieSession';
import { isTokenExpired } from './mobileAppConstants';
import { clearRegistrationDrafts } from './authSync';
import { clearStoredRegistrationToken } from '../../../shared/auth/registrationOtp';
import {
  clearGoogleRegistrationOnServer,
  clearStorelessGoogleLocalSession,
  createEmptyRegistrationForm,
  hasGoogleRegistrationState,
  readSafeRegistrationDraft,
} from '../../../shared/auth/ephemeralRegistrationCredentials';
import { hasRegistrationCheckoutDraft } from '../../../shared/navigation/portalTabRoute';
import type { ManualMethodId } from '../../../shared/finance/checkoutPaymentUtils';

export const parseModerationCase = (notif: any) => {
    if (!notif) {
      return {
        isModeration: false,
        isAppealEligible: false,
        reportNumber: '',
        targetType: 'item' as 'item' | 'store',
        targetName: '',
        reason: '',
        notes: '',
        statusBadge: '',
        statusColor: '#f43f5e',
        statusHeadline: '',
        actionTaken: '',
        issuedDateStr: 'Baru saja'
      };
    }

    const titleLower = (notif.title || '').toLowerCase();
    const msgLower = (notif.message || '').toLowerCase();
    const actionUrl = notif.action_url || notif.actionUrl || '';
    const detailContent = notif.detail_content || notif.detailContent || '';

    // Informational resubmission acknowledgements / reviews are status notices, not punitive sanction cases
    const isSubmissionAck =
      titleLower.includes('pengajuan ulang') ||
      titleLower.includes('pengajuan perbaikan') ||
      titleLower.includes('perbaikan produk diterima') ||
      titleLower.includes('perbaikan produk terkirim') ||
      msgLower.includes('antrean peninjauan') ||
      msgLower.includes('telah kami terima dan masuk antrean') ||
      msgLower.includes('masuk dalam antrean peninjauan');

    if (isSubmissionAck) {
      return {
        isModeration: false,
        isAppealEligible: false,
        reportNumber: '',
        targetType: 'item' as 'item' | 'store',
        targetName: '',
        reason: '',
        notes: '',
        statusBadge: '',
        statusColor: '#f43f5e',
        statusHeadline: '',
        actionTaken: '',
        issuedDateStr: 'Baru saja'
      };
    }

    const isModeration = notif.category === 'KEAMANAN' ||
      notif.category === 'PERBAIKAN' ||
      notif.category === 'PERINGATAN' ||
      notif.category === 'PEMULIHAN' ||
      notif.category === 'KEPATUHAN' ||
      notif.category === 'BAHAYA' ||
      notif.category === 'DANGER' ||
      notif.type === 'danger' ||
      Boolean(actionUrl && actionUrl.includes('report=')) ||
      Boolean(actionUrl && (actionUrl.includes('action=item_banned') || actionUrl.includes('action=catalog_banned') || actionUrl.includes('action=account_banned'))) ||
      titleLower.includes('penonaktifan') ||
      titleLower.includes('penangguhan') ||
      titleLower.includes('pemblokiran') ||
      titleLower.includes('penghapusan') ||
      titleLower.includes('pembekuan') ||
      titleLower.includes('dihapus') ||
      titleLower.includes('banned') ||
      titleLower.includes('blokir') ||
      titleLower.includes('peringatan') ||
      titleLower.includes('perbaikan') ||
      titleLower.includes('pemulihan');

    let reportNumber = '';
    let parsedTargetType = '';
    let targetName = '';
    let reason = 'Standar Kebijakan & Kepatuhan Komunitas';
    let notes = '';

    if (actionUrl) {
      try {
        const dummy = 'https://catavor.local';
        const url = new URL(actionUrl.startsWith('http') ? actionUrl : `${dummy}${actionUrl.startsWith('/') ? '' : '/'}${actionUrl}`);
        if (url.searchParams.get('report')) reportNumber = url.searchParams.get('report')!;
        if (url.searchParams.get('target_type')) parsedTargetType = url.searchParams.get('target_type')!;
        if (url.searchParams.get('target_name')) targetName = url.searchParams.get('target_name')!;
        if (url.searchParams.get('reason')) reason = url.searchParams.get('reason')!;
        if (url.searchParams.get('notes')) notes = url.searchParams.get('notes')!;
      } catch { }
    }

    if (!notes && (notif.admin_notes || notif.adminNotes || notif.moderation_reason || notif.notes)) {
      notes = String(notif.admin_notes || notif.adminNotes || notif.moderation_reason || notif.notes).trim();
    }

    const combined = `${notif.title || ''}\n${notif.message || ''}\n${detailContent}`;

    if (!reportNumber) {
      const rptMatch = combined.match(/#?(RPT-\d{8}-[A-Za-z0-9]+|RPT-[A-Za-z0-9\-]+)/i);
      if (rptMatch) reportNumber = rptMatch[1];
    }
    if (!targetName) {
      const nameMatch = combined.match(/Item\s+["“]([^"”]+)["”]/i) || combined.match(/Entitas Terkait:\s*\*\*([^\*]+)\*\*/i) || combined.match(/entitas\s+\*\*([^\*]+)\*\*/i) || combined.match(/produk\s+"([^"]+)"/i) || combined.match(/"([^"]+)"/);
      if (nameMatch) targetName = nameMatch[1].trim();
      else if (notif.target_name || notif.targetName) targetName = notif.target_name || notif.targetName;
    }
    if (!reason || reason === 'Standar Kebijakan & Kepatuhan Komunitas') {
      const reasonMatch = combined.match(/Kategori(?:\s+Pelanggaran|\s+Dugaan\s+Pelanggaran|\s+Evaluasi)?\s*:\s*([^\n\r.]+)/i) ||
        combined.match(/Dugaan(?:\s+Pelanggaran)?\s*:\s*([^\n\r.]+)/i) ||
        combined.match(/Alasan\s*:\s*([^\n\r.]+)/i) ||
        combined.match(/Kategori Dugaan Pelanggaran:\s*\*\*([^\*]+)\*\*/i);
      if (reasonMatch) reason = reasonMatch[1].trim();
      else if (combined.includes('satwa dilindungi')) reason = 'Satwa Dilindungi / Regulasi Keanekaragaman Hayati';
      else if (combined.includes('tidak berizin')) reason = 'Izin Usaha / Dokumen Tidak Lengkap';
      else if (combined.includes('spam')) reason = 'Konten Menyesatkan / Spam';
      else reason = 'Pelanggaran Syarat & Ketentuan Layanan';
    }
    if (reason) {
      reason = reason.replace(/\*\*/g, '').replace(/^\*+|\*+$/g, '').trim();
    }
    if (!notes) {
      const notesMatch =
        combined.match(/Pesan Peninjau[:\*]*\s*["“]([\s\S]*?)["”]/i) ||
        combined.match(/Catatan(?:\s+Resmi)?(?:\s+Tim)?(?:\s+Kepatuhan|\s+Peninjau|\s+Admin|\s+Penguji)?[:\*]*\s*(?:>\s*(?:💬\s*)?(?:\*\*Pesan Peninjau:\*\*\s*)?)?["“]([\s\S]*?)["”]/i) ||
        combined.match(/Catatan & Temuan Peninjau[^:]*:\s*>\s*["“]([\s\S]*?)["”]/i) ||
        combined.match(/Catatan Resmi Kepatuhan:\s*<em>"([^"]+)"<\/em>/i) ||
        combined.match(/Catatan(?:\s+Peninjau|\s+Admin|\s+Kepatuhan|\s+Resmi)?\s*:\s*["']([^"'\r\n]+)["']/i);
      if (notesMatch && notesMatch[1] && notesMatch[1].trim()) {
        notes = notesMatch[1].trim();
      }
    }
    if (notes) {
      notes = notes.replace(/\*\*/g, '').replace(/^["'“]+|["'”]+$/g, '').trim();
    }
    if (targetName) {
      targetName = targetName.replace(/\*\*/g, '').replace(/^["'*]+|["'*]+$/g, '').trim();
    }

    const notifCategory = (notif.category || '').toUpperCase();
    const isBannedCase =
      notifCategory === 'BAHAYA' ||
      notifCategory === 'DANGER' ||
      titleLower.includes('banned') ||
      titleLower.includes('blokir') ||
      titleLower.includes('pemblokiran') ||
      titleLower.includes('penghapusan') ||
      titleLower.includes('permanen') ||
      titleLower.includes('dihapus') ||
      msgLower.includes('diblokir secara permanen') ||
      msgLower.includes('dihapus secara permanen') ||
      msgLower.includes('dinonaktifkan secara permanen') ||
      msgLower.includes('telah diblokir') ||
      msgLower.includes('telah dihapus') ||
      (Boolean(actionUrl) && (actionUrl.includes('action=item_banned') || actionUrl.includes('action=catalog_banned') || actionUrl.includes('action=account_banned')));

    const isRestoredCase = !isBannedCase && (
      notifCategory === 'PEMULIHAN' ||
      notifCategory.includes('PULIH') ||
      titleLower.includes('pemulihan') ||
      titleLower.includes('dipulihkan') ||
      titleLower.includes('pulih') ||
      titleLower.includes('aktif kembali') ||
      titleLower.includes('restored') ||
      msgLower.includes('berhasil dipulihkan') ||
      msgLower.includes('resmi dicabut') ||
      msgLower.includes('telah dicabut') ||
      msgLower.includes('telah diaktifkan kembali')
    );

    const hasStoreClues =
      parsedTargetType === 'store' ||
      parsedTargetType === 'catalog' ||
      actionUrl.includes('target_type=catalog') ||
      actionUrl.includes('target_type=store') ||
      titleLower.includes('profil katalog') ||
      titleLower.includes('operasional profil') ||
      titleLower.includes('akun &') ||
      titleLower.includes('akun dan') ||
      titleLower.includes('akun pemilik') ||
      detailContent.toLowerCase().includes('status penonaktifan akun') ||
      detailContent.toLowerCase().includes('status pembekuan operasional');

    const hasItemClues =
      parsedTargetType === 'item' ||
      actionUrl.includes('target_type=item') ||
      titleLower.includes('item') ||
      titleLower.includes('produk') ||
      msgLower.includes('item katalog') ||
      msgLower.includes('produk "') ||
      msgLower.includes('item "') ||
      detailContent.toLowerCase().includes('entitas item') ||
      detailContent.toLowerCase().includes('item katalog **') ||
      detailContent.toLowerCase().includes('item terkait');

    const isExplicitStore = (hasStoreClues && !hasItemClues) || (hasStoreClues && (titleLower.includes('akun &') || titleLower.includes('akun dan') || titleLower.includes('profil katalog')));
    let targetType: 'item' | 'store' = isExplicitStore ? 'store' : 'item';

    const isNeedsFixCase = titleLower.includes('perlu perbaikan') || msgLower.includes('perlu penyesuaian') || titleLower.includes('koreksi');
    const isLockedCase = titleLower.includes('penguncian') || titleLower.includes('terkunci') || titleLower.includes('kebijakan keras');
    const isSuspendedCase = titleLower.includes('penangguhan') || msgLower.includes('penangguhan') || titleLower.includes('suspend') || titleLower.includes('dibekukan');
    const isWarningCase = titleLower.includes('peringatan') || msgLower.includes('peringatan');

    let actionTaken = 'item_hidden';
    let statusBadge = 'ITEM DINONAKTIFKAN';
    let statusHeadline = 'Penonaktifan Sementara Item Katalog';
    let statusColor = '#f43f5e';
    let isAppealEligible = true;

    if (isBannedCase) {
      if (isExplicitStore) {
        actionTaken = 'account_banned';
        targetType = 'store';
        statusBadge = 'AKUN & SELURUH ITEM KATALOG DITANGGUHKAN PERMANEN';
        statusHeadline = 'Penonaktifan Permanen Akun & Seluruh Item Katalog';
        statusColor = '#dc2626';
        isAppealEligible = false;
      } else {
        actionTaken = 'item_banned';
        targetType = 'item';
        statusBadge = 'ITEM DIBLOKIR & DIHAPUS PERMANEN';
        statusHeadline = 'Pemblokiran & Penghapusan Permanen Item Katalog';
        statusColor = '#dc2626';
        isAppealEligible = false;
      }
    } else if (isRestoredCase) {
      if (isExplicitStore) {
        actionTaken = 'catalog_restored';
        targetType = 'store';
        statusBadge = 'KATALOG AKTIF & PULIH';
        statusHeadline = 'Pemulihan Operasional Profil Katalog Berhasil';
      } else {
        actionTaken = 'item_restored';
        targetType = 'item';
        statusBadge = 'ITEM AKTIF KEMBALI';
        statusHeadline = 'Pemulihan Visibilitas Item Katalog';
      }
      statusColor = '#10b981';
      isAppealEligible = false;
    } else if (isNeedsFixCase) {
      actionTaken = 'item_needs_fix';
      targetType = 'item';
      statusBadge = 'PERLU PERBAIKAN ITEM';
      statusHeadline = 'Penyesuaian & Perbaikan Informasi Item';
      statusColor = '#f59e0b';
      isAppealEligible = false;
    } else if (isLockedCase) {
      actionTaken = 'item_locked';
      targetType = 'item';
      statusBadge = 'ITEM TERKUNCI (PELANGGARAN KERAS)';
      statusHeadline = 'Penonaktifan & Penguncian Item Katalog';
      statusColor = '#ef4444';
      isAppealEligible = true;
    } else if (isSuspendedCase) {
      actionTaken = 'catalog_suspended';
      targetType = 'store';
      statusBadge = 'KATALOG DIBEKUKAN SEMENTARA';
      statusHeadline = 'Penangguhan Operasional Profil Katalog';
      statusColor = '#ef4444';
      isAppealEligible = true;
    } else if (isWarningCase) {
      actionTaken = 'warning_issued';
      if (!isExplicitStore) {
        targetType = 'item';
        statusBadge = 'PERINGATAN ITEM KATALOG';
        statusHeadline = 'Peringatan Resmi Kepatuhan Konten Item';
      } else {
        targetType = 'store';
        statusBadge = 'PERINGATAN PROFIL KATALOG';
        statusHeadline = 'Peringatan Resmi Kepatuhan Profil Katalog';
      }
      statusColor = '#f59e0b';
      isAppealEligible = false;
    }

    let issuedDateStr = 'Baru saja';
    let daysRemainingForAppeal = 0;
    const rawDate = notif.created_at || notif.createdAt;
    if (rawDate) {
      try {
        const d = new Date(rawDate);
        if (!isNaN(d.getTime())) {
          issuedDateStr = d.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }) + ' WIB';

          if (actionTaken === 'catalog_suspended' || actionTaken === 'item_hidden') {
            const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
            const expiryTime = d.getTime() + thirtyDaysMs;
            const diffMs = expiryTime - Date.now();
            daysRemainingForAppeal = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
            if (daysRemainingForAppeal <= 0) {
              isAppealEligible = false;
            }
          }
        }
      } catch { }
    }

    return {
      isModeration,
      isAppealEligible,
      isRestored: isRestoredCase,
      isStoreRestored: isRestoredCase && isExplicitStore,
      daysRemainingForAppeal,
      reportNumber,
      targetType,
      targetName,
      reason,
      notes,
      statusBadge,
      statusColor,
      statusHeadline,
      actionTaken,
      issuedDateStr
    };
  };

export const loadSavedRegistrationState = () => {
    try {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/admin')) {
        return {
          tab: 'home' as const,
          step: 1 as const,
          plan: 'free' as const,
          billing: 'monthly' as const,
          form: { name: '', email: '', password: '', store_name: '', store_slug: '' },
          coupon: null,
          paymentMethod: 'bank' as const
        };
      }

      const urlParams = new URLSearchParams(window.location.search);
      const urlPlan = urlParams.get('plan');
      const urlBilling = urlParams.get('billing');

      let pathTab: 'home' | 'login' | 'register' | 'checkout' | 'terms' | 'privacy' | 'acceptable_use' | 'prohibited' | 'subscription' | 'transactions' | 'moderation' | 'help' | 'about' | 'contact' = 'home';
      let pathStep: 1 | 2 | 3 = 1;

      const curToken = getClientSessionMarker();
      const isAuthenticated = Boolean(curToken && !isTokenExpired(curToken));

      if (isAuthenticated) {
        clearRegistrationDrafts();
      }

      if (path === '/dashboard') {
        const savedToken = getClientSessionMarker();
        const savedUserStr = localStorage.getItem('catavor_user');
        const savedStoresStr = localStorage.getItem('catavor_stores');
        let targetSlug = '';
        if (savedUserStr) {
          try {
            const u = JSON.parse(savedUserStr);
            targetSlug = u.store_slug || '';
          } catch { }
        }
        if (!targetSlug && savedStoresStr) {
          try {
            const st = JSON.parse(savedStoresStr);
            if (Array.isArray(st) && st.length > 0) targetSlug = st[0].slug || '';
          } catch { }
        }
        if (savedToken && targetSlug) {
          window.location.replace(`/${targetSlug}/admin`);
        } else {
          pathTab = 'login';
          try {
            sessionStorage.setItem('catavor_auth_redirect', JSON.stringify({ path: window.location.pathname + window.location.search }));
          } catch { }
        }
      } else if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
        pathTab = isAuthenticated ? 'home' : 'login';
      } else if (path === '/checkout') {
        if (isAuthenticated) {
          pathTab = 'home';
        } else {
          const parsedForm = readSafeRegistrationDraft();
          pathTab = 'checkout';
          if (hasRegistrationCheckoutDraft(parsedForm)) {
            pathStep = 3;
          }
        }
      } else if (path === '/register' || path === '/register/step-1') {
        pathTab = isAuthenticated ? 'home' : 'register';
        pathStep = 1;
      } else if (path === '/register/step-2') {
        pathTab = isAuthenticated ? 'home' : 'register';
        pathStep = 2;
      } else if (path === '/register/step-3') {
        pathTab = isAuthenticated ? 'home' : 'register';
        pathStep = 3;
      } else if (
        path === '/terms' || path === '/syarat-ketentuan' || path === '/policies' || path === '/kebijakan' || path === '/legal'
      ) {
        pathTab = 'terms';
      } else if (path === '/subscription' || path === '/ketentuan-langganan') {
        pathTab = 'subscription';
      } else if (path === '/transactions' || path === '/pedoman-transaksi') {
        pathTab = 'transactions';
      } else if (path === '/moderation' || path === '/standar-moderasi') {
        pathTab = 'moderation';
      } else if (path === '/prohibited' || path === '/barang-terlarang') {
        pathTab = 'prohibited';
      } else if (path === '/privacy' || path === '/kebijakan-privasi') {
        pathTab = 'privacy';
      } else if (path === '/acceptable-use' || path === '/acceptable_use' || path === '/ketentuan-penggunaan' || path === '/prohibited' || path === '/barang-terlarang') {
        pathTab = 'acceptable_use';
      } else if (path === '/bantuan' || path === '/help' || path === '/support') {
        pathTab = 'help';
      } else if (path === '/tentang-kami' || path === '/tentang' || path === '/about') {
        pathTab = 'about';
      } else if (path === '/kontak' || path === '/contact') {
        pathTab = 'contact';
      } else {
        const queryTab = urlParams.get('tab');
        const queryStep = urlParams.get('step');
        if (['login', 'register', 'terms', 'privacy', 'acceptable_use', 'help', 'about', 'contact'].includes(queryTab || '')) {
          pathTab = queryTab as any;
          if (queryStep) {
            const stepNum = parseInt(queryStep, 10);
            if (stepNum >= 1 && stepNum <= 3) pathStep = stepNum as 1 | 2 | 3;
          }
        } else {
          const savedTab = sessionStorage.getItem('catavor_portal_tab');
          if (['terms', 'privacy', 'acceptable_use'].includes(savedTab || '')) {
            pathTab = savedTab as any;
          }
        }
      }

      const savedPlan = sessionStorage.getItem('catavor_register_plan');
      const savedBilling = sessionStorage.getItem('catavor_register_billing');
      const savedFormDraft = readSafeRegistrationDraft();
      const savedCoupon = sessionStorage.getItem('catavor_applied_coupon');
      const savedPaymentMethod = sessionStorage.getItem('catavor_payment_method');

      const rawPlan = urlPlan || savedPlan || 'free';
      const finalPlan = (rawPlan === 'pro' ? 'pro_starter' : rawPlan) as 'free' | 'pro_starter' | 'pro_business';
      const finalBilling: 'monthly' | 'annual' = (urlBilling === 'annual' || urlBilling === 'monthly')
        ? (urlBilling as 'monthly' | 'annual')
        : ((savedBilling === 'annual' || savedBilling === 'monthly' ? savedBilling : 'monthly') as 'monthly' | 'annual');
      let finalForm: any = savedFormDraft
        ? { ...createEmptyRegistrationForm(), ...savedFormDraft }
        : createEmptyRegistrationForm();

      const isPolicyReturningToRegister =
        ['terms', 'privacy', 'acceptable_use', 'prohibited', 'subscription', 'transactions', 'moderation'].includes(pathTab) &&
        sessionStorage.getItem('catavor_policy_return_tab') === 'register';
      const isActiveRegisterFlow = pathTab === 'register' || pathTab === 'checkout' || isPolicyReturningToRegister;
      if (hasGoogleRegistrationState(finalForm) && (!isActiveRegisterFlow || (pathTab === 'register' && pathStep === 1))) {
        clearRegistrationDrafts();
        clearStoredRegistrationToken();
        clearStorelessGoogleLocalSession();
        clearGoogleRegistrationOnServer('/api');
        finalForm = createEmptyRegistrationForm();
      }
      const finalCoupon = savedCoupon ? JSON.parse(savedCoupon) : null;
      const finalPaymentMethod: ManualMethodId = (savedPaymentMethod === 'qris' || savedPaymentMethod === 'ewallet' || savedPaymentMethod === 'bank')
        ? (savedPaymentMethod as ManualMethodId)
        : 'bank';

      return {
        tab: pathTab,
        step: pathStep,
        plan: finalPlan,
        billing: finalBilling,
        form: finalForm,
        coupon: finalCoupon,
        paymentMethod: finalPaymentMethod
      };
    } catch {
      return {
        tab: 'home' as const,
        step: 1 as const,
        plan: 'free' as const,
        billing: 'monthly' as const,
        form: { name: '', email: '', password: '', store_name: '', store_slug: '' },
        coupon: null,
        paymentMethod: 'bank' as ManualMethodId
      };
    }
  };

export const getThemeGateStyles = (themeName?: string, isPortalMode: boolean = false) => {
    if (isPortalMode || themeName === 'portal') {
      return {
        bg: '#f8fafc',
        bgGradient: 'radial-gradient(circle at 50% 35%, #eff6ff 0%, #f8fafc 70%)',
        cardBg: '#ffffff',
        logoBoxBg: '#ffffff',
        logoBoxBorder: '1px solid #e2e8f0',
        logoBoxShadow: '0 10px 30px rgba(37, 99, 235, 0.08)',
        titleColor: '#0f172a',
        subtitleColor: '#475569',
        trackBg: 'rgba(37, 99, 235, 0.15)',
        accent: '#2563eb'
      };
    }
    const theme = (themeName || 'navy').toLowerCase();
    switch (theme) {
      case 'nordic':
        return {
          bg: '#0f141a',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(91, 124, 153, 0.22) 0%, rgba(15, 20, 26, 0.98) 70%)',
          cardBg: '#17202a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(142, 176, 204, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(91, 124, 153, 0.25)',
          titleColor: '#f8fafc',
          subtitleColor: '#cbd5e1',
          trackBg: 'rgba(91, 124, 153, 0.18)',
          accent: '#5b7c99'
        };
      case 'cyberpunk':
        return {
          bg: '#0b0716',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(168, 85, 247, 0.22) 0%, rgba(11, 7, 22, 0.98) 70%)',
          cardBg: '#150d2a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(168, 85, 247, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(168, 85, 247, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#e9d5ff',
          trackBg: 'rgba(168, 85, 247, 0.18)',
          accent: '#a855f7'
        };
      case 'ocean':
        return {
          bg: '#081021',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(59, 130, 246, 0.22) 0%, rgba(8, 16, 33, 0.98) 70%)',
          cardBg: '#0f1c38',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(59, 130, 246, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(59, 130, 246, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#bfdbfe',
          trackBg: 'rgba(59, 130, 246, 0.18)',
          accent: '#3b82f6'
        };
      case 'pastel':
        return {
          bg: '#f8fafc',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(225, 29, 72, 0.12) 0%, #f8fafc 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(225, 29, 72, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(225, 29, 72, 0.15)',
          titleColor: '#0f172a',
          subtitleColor: '#475569',
          trackBg: 'rgba(225, 29, 72, 0.15)',
          accent: '#e11d48'
        };
      case 'sage':
        return {
          bg: '#f4f0e8',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(82, 120, 99, 0.14) 0%, #f4f0e8 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(82, 120, 99, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(82, 120, 99, 0.15)',
          titleColor: '#1e2922',
          subtitleColor: '#4a5b50',
          trackBg: 'rgba(82, 120, 99, 0.15)',
          accent: '#527863'
        };
      case 'navy':
      default:
        return {
          bg: '#f8fafc',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(30, 58, 138, 0.12) 0%, #f8fafc 70%)',
          cardBg: '#ffffff',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(30, 58, 138, 0.28)',
          logoBoxShadow: '0 10px 30px rgba(30, 58, 138, 0.15)',
          titleColor: '#0f172a',
          subtitleColor: '#334155',
          trackBg: 'rgba(30, 58, 138, 0.14)',
          accent: '#1e3a8a'
        };
      case 'emerald':
        return {
          bg: '#080c14',
          bgGradient: 'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.22) 0%, rgba(8, 12, 20, 0.98) 70%)',
          cardBg: '#0f172a',
          logoBoxBg: '#ffffff',
          logoBoxBorder: '1px solid rgba(16, 185, 129, 0.35)',
          logoBoxShadow: '0 10px 30px rgba(16, 185, 129, 0.25)',
          titleColor: '#ffffff',
          subtitleColor: '#cbd5e1',
          trackBg: 'rgba(16, 185, 129, 0.18)',
          accent: '#10b981'
        };
    }
  };

export const getTicketCategoryMeta = (val?: string) => {
    const c = (val || 'general').toLowerCase();
    switch (c) {
      case 'compliance':
      case 'suspension':
      case 'appeal':
        return {
          label: 'Banding Kepatuhan & Akun',
          shortLabel: 'Kepatuhan & Banding',
          bg: 'rgba(239, 68, 68, 0.12)',
          color: '#dc2626',
          border: '1px solid rgba(239, 68, 68, 0.3)'
        };
      case 'billing':
      case 'payment':
        return {
          label: 'Pembayaran & Paket Pro',
          shortLabel: 'Pembayaran',
          bg: 'rgba(16, 185, 129, 0.12)',
          color: '#059669',
          border: '1px solid rgba(16, 185, 129, 0.3)'
        };
      case 'technical':
        return {
          label: 'Kendala Teknis & Fitur',
          shortLabel: 'Teknis & Fitur',
          bg: 'rgba(99, 102, 241, 0.12)',
          color: '#4f46e5',
          border: '1px solid rgba(99, 102, 241, 0.3)'
        };
      case 'catalog_help':
      case 'catalog':
        return {
          label: 'Bantuan Pengelolaan Katalog',
          shortLabel: 'Bantuan Katalog',
          bg: 'rgba(245, 158, 11, 0.12)',
          color: '#d97706',
          border: '1px solid rgba(245, 158, 11, 0.3)'
        };
      case 'account':
        return {
          label: 'Kendala Akun & Profil',
          shortLabel: 'Akun & Profil',
          bg: 'rgba(236, 72, 153, 0.12)',
          color: '#db2777',
          border: '1px solid rgba(236, 72, 153, 0.3)'
        };
      case 'general':
      default:
        return {
          label: 'Pertanyaan Umum',
          shortLabel: 'Umum',
          bg: 'rgba(14, 165, 233, 0.12)',
          color: '#0284c7',
          border: '1px solid rgba(14, 165, 233, 0.3)'
        };
    }
  };

export const getTicketPriorityMeta = (priority?: string) => {
    const p = (priority || 'medium').toLowerCase();
    switch (p) {
      case 'urgent':
        return {
          label: 'Mendesak',
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.12)',
          border: 'rgba(239, 68, 68, 0.28)'
        };
      case 'high':
        return {
          label: 'Tinggi',
          color: '#ea580c',
          bg: 'rgba(249, 115, 22, 0.12)',
          border: 'rgba(249, 115, 22, 0.28)'
        };
      case 'low':
        return {
          label: 'Rendah',
          color: '#64748b',
          bg: 'rgba(100, 116, 139, 0.1)',
          border: 'rgba(100, 116, 139, 0.22)'
        };
      case 'medium':
      default:
        return {
          label: 'Sedang',
          color: '#0284c7',
          bg: 'rgba(2, 132, 199, 0.1)',
          border: 'rgba(2, 132, 199, 0.22)'
        };
    }
  };

export const getTicketStatusBadge = (status?: string) => {
    const s = (status || 'open').toLowerCase();
    switch (s) {
      case 'resolved':
        return {
          label: 'Selesai',
          icon: '✓',
          color: '#10b981',
          bg: 'rgba(16, 185, 129, 0.12)',
          border: 'rgba(16, 185, 129, 0.28)'
        };
      case 'in_progress':
        return {
          label: 'Sedang Diproses',
          icon: '●',
          color: '#f59e0b',
          bg: 'rgba(245, 158, 11, 0.12)',
          border: 'rgba(245, 158, 11, 0.28)'
        };
      case 'waiting_agent':
        return {
          label: 'Menunggu CS',
          icon: '●',
          color: '#8b5cf6',
          bg: 'rgba(139, 92, 246, 0.12)',
          border: 'rgba(139, 92, 246, 0.28)'
        };
      case 'waiting_user':
        return {
          label: 'Menunggu Balasan',
          icon: '●',
          color: '#06b6d4',
          bg: 'rgba(6, 182, 212, 0.12)',
          border: 'rgba(6, 182, 212, 0.28)'
        };
      case 'closed':
        return {
          label: 'Ditutup',
          icon: '✕',
          color: '#64748b',
          bg: 'rgba(100, 116, 139, 0.12)',
          border: 'rgba(100, 116, 139, 0.28)'
        };
      case 'open':
      default:
        return {
          label: 'Tiket Baru',
          icon: '●',
          color: '#3b82f6',
          bg: 'rgba(59, 130, 246, 0.12)',
          border: 'rgba(59, 130, 246, 0.28)'
        };
    }
  };

export const getMobileTrafficAttribution = (): { source: string; medium: string; campaign: string } => {
    if (typeof window === 'undefined') return { source: 'direct', medium: 'direct', campaign: '' };
    try {
      const cached = sessionStorage.getItem('catavor_attribution');
      if (cached) {
        return JSON.parse(cached);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const utmSource = urlParams.get('utm_source');
      const utmMedium = urlParams.get('utm_medium') || 'referral';
      const utmCampaign = urlParams.get('utm_campaign') || '';

      let source = utmSource || '';
      if (!source && document.referrer) {
        try {
          const refHost = new URL(document.referrer).hostname.toLowerCase();
          if (refHost.includes('instagram.com')) source = 'instagram';
          else if (refHost.includes('tiktok.com')) source = 'tiktok';
          else if (refHost.includes('whatsapp.com') || refHost.includes('wa.me')) source = 'whatsapp';
          else if (refHost.includes('facebook.com') || refHost.includes('fb.com')) source = 'facebook';
          else if (refHost.includes('google.com')) source = 'google';
          else if (refHost.includes('shopee') || refHost.includes('tokopedia') || refHost.includes('lazada')) source = 'marketplace';
          else if (!refHost.includes(window.location.hostname)) source = refHost;
        } catch { }
      }

      if (!source) source = 'direct';

      const attribution = { source, medium: utmMedium, campaign: utmCampaign };
      sessionStorage.setItem('catavor_attribution', JSON.stringify(attribution));
      return attribution;
    } catch {
      return { source: 'direct', medium: 'direct', campaign: '' };
    }
  };
