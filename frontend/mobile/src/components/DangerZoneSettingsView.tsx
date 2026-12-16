import { PasswordInput } from '../../../shared/auth/PasswordInput';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Trash2, 
  Lock, 
  Store, 
  UserX, 
  FolderMinus,
  CheckCircle2,
  FileSpreadsheet,
  HardDriveDownload
} from 'lucide-react';
import { setupModalBackInterceptor } from '../utils/navigation';
import { GoogleStepUpReauthCard } from '../../../shared/auth/GoogleStepUpReauthCard';
import { evaluateDangerZoneConfirmation } from '../../../shared/auth/dangerZoneConfirmation';

export interface DangerZoneSettingsViewProps {
  currentStore: {
    id: number;
    slug: string;
    store_title?: string;
  } | null;
  currentUser?: {
    id?: number;
    email?: string;
    name?: string;
    has_custom_password?: boolean;
  } | null;
  userStores: Array<{
    id: number;
    slug: string;
    store_title?: string;
  }>;
  token: string;
  apiBase?: string;
  onStoreDeleted: (deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => void;
  onAccountDeleted: () => void;
  showToast?: (type: 'success' | 'error' | 'info', msg: string) => void;
  onExportCatalog?: (format: 'csv' | 'json') => void;
}

export const DangerZoneSettingsView: React.FC<DangerZoneSettingsViewProps> = ({
  currentStore,
  currentUser,
  userStores,
  apiBase = '/api',
  onStoreDeleted,
  onAccountDeleted,
  showToast,
  onExportCatalog
}) => {
  const [showStoreDeleteModal, setShowStoreDeleteModal] = useState<boolean>(false);
  const [showAccountDeleteModal, setShowAccountDeleteModal] = useState<boolean>(false);

  const [storeSlugConfirmation, setStoreSlugConfirmation] = useState<string>('');
  const [storePassword, setStorePassword] = useState<string>('');
  const [storeMfaRequired, setStoreMfaRequired] = useState<boolean>(false);
  const [storeMfaCode, setStoreMfaCode] = useState<string>('');
  const [isDeletingStore, setIsDeletingStore] = useState<boolean>(false);
  const [storeDeleteError, setStoreDeleteError] = useState<string | null>(null);
  const [storeGoogleReauthToken, setStoreGoogleReauthToken] = useState<string>('');

  const [accountPhraseConfirmation, setAccountPhraseConfirmation] = useState<string>('');
  const [accountPassword, setAccountPassword] = useState<string>('');
  const [accountMfaRequired, setAccountMfaRequired] = useState<boolean>(false);
  const [accountMfaCode, setAccountMfaCode] = useState<string>('');
  const [isDeletingAccount, setIsDeletingAccount] = useState<boolean>(false);
  const [accountDeleteError, setAccountDeleteError] = useState<string | null>(null);
  const [accountGoogleReauthToken, setAccountGoogleReauthToken] = useState<string>('');
  const requiresPassword = currentUser?.has_custom_password !== false;

  // Catalog Export State
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const handleExport = async (format: 'csv' | 'json') => {
    if (onExportCatalog) {
      onExportCatalog(format);
      return;
    }
    if (isExporting) return;
    setIsExporting(true);
    if (showToast) showToast('info', `Menyiapkan berkas ekspor ${format.toUpperCase()}...`);
    try {
      const activeSlug = currentStore?.slug || '';
      const queryParams = new URLSearchParams({ format });
      if (activeSlug) queryParams.set('slug', activeSlug);
      const res = await fetch(`${apiBase}/catalog/export?${queryParams.toString()}`, {
        headers: {
          ...(activeSlug ? { 'X-Store-Slug': activeSlug } : {})
        }
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        if (showToast) showToast('error', errJson.message || 'Gagal mengekspor data katalog');
        return;
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get('Content-Disposition');
      let filename = `katalog-${currentStore?.slug || 'export'}-${format === 'csv' ? 'data.csv' : 'backup.json'}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (showToast) showToast('success', `Katalog (${format.toUpperCase()}) berhasil diunduh!`);
    } catch {
      if (showToast) showToast('error', `Gagal mengunduh berkas ${format.toUpperCase()}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Drag-to-dismiss gesture state for Store Delete Bottom Sheet
  const [storeDeleteDragY, setStoreDeleteDragY] = useState(0);
  const [isStoreDeleteDragging, setIsStoreDeleteDragging] = useState(false);
  const storeTouchStartY = useRef(0);
  const storeDraggingRef = useRef(false);
  const storeDragYRef = useRef(0);
  const storeDidDragRef = useRef(false);
  const storeClosingRef = useRef(false);

  const closeStoreDeleteSheetSmooth = useCallback(() => {
    if (isDeletingStore || storeClosingRef.current) return;
    storeClosingRef.current = true;
    storeDraggingRef.current = false;
    setIsStoreDeleteDragging(false);
    const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight, 640) : 720;
    storeDragYRef.current = exitY;
    setStoreDeleteDragY(exitY);
    window.setTimeout(() => {
      setShowStoreDeleteModal(false);
      setStoreSlugConfirmation('');
      setStorePassword('');
      setStoreGoogleReauthToken('');
      setStoreMfaRequired(false);
      setStoreMfaCode('');
      setStoreDeleteError(null);
      storeDragYRef.current = 0;
      setStoreDeleteDragY(0);
      storeClosingRef.current = false;
    }, 240);
  }, [isDeletingStore]);

  const handleStoreDragStart = (clientY: number) => {
    if (isDeletingStore || storeClosingRef.current) return;
    storeTouchStartY.current = clientY;
    storeDraggingRef.current = true;
    storeDragYRef.current = 0;
    storeDidDragRef.current = false;
    setIsStoreDeleteDragging(true);
  };

  const handleStoreDragMove = (clientY: number) => {
    if (!storeDraggingRef.current || isDeletingStore || storeClosingRef.current) return;
    const delta = clientY - storeTouchStartY.current;
    if (Math.abs(delta) > 4) storeDidDragRef.current = true;
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    storeDragYRef.current = nextY;
    setStoreDeleteDragY(nextY);
  };

  const handleStoreDragEnd = () => {
    if (!storeDraggingRef.current) return;
    storeDraggingRef.current = false;
    setIsStoreDeleteDragging(false);
    if (storeDragYRef.current >= 70 && !isDeletingStore) {
      closeStoreDeleteSheetSmooth();
    } else {
      storeDragYRef.current = 0;
      setStoreDeleteDragY(0);
    }
    window.setTimeout(() => { storeDidDragRef.current = false; }, 0);
  };

  // Drag-to-dismiss gesture state for Account Delete Bottom Sheet
  const [accountDeleteDragY, setAccountDeleteDragY] = useState(0);
  const [isAccountDeleteDragging, setIsAccountDeleteDragging] = useState(false);
  const accountTouchStartY = useRef(0);
  const accountDraggingRef = useRef(false);
  const accountDragYRef = useRef(0);
  const accountDidDragRef = useRef(false);
  const accountClosingRef = useRef(false);

  const closeAccountDeleteSheetSmooth = useCallback(() => {
    if (isDeletingAccount || accountClosingRef.current) return;
    accountClosingRef.current = true;
    accountDraggingRef.current = false;
    setIsAccountDeleteDragging(false);
    const exitY = typeof window !== 'undefined' ? Math.max(window.innerHeight, 640) : 720;
    accountDragYRef.current = exitY;
    setAccountDeleteDragY(exitY);
    window.setTimeout(() => {
      setShowAccountDeleteModal(false);
      setAccountPhraseConfirmation('');
      setAccountPassword('');
      setAccountGoogleReauthToken('');
      setAccountMfaRequired(false);
      setAccountMfaCode('');
      setAccountDeleteError(null);
      accountDragYRef.current = 0;
      setAccountDeleteDragY(0);
      accountClosingRef.current = false;
    }, 240);
  }, [isDeletingAccount]);

  const handleAccountDragStart = (clientY: number) => {
    if (isDeletingAccount || accountClosingRef.current) return;
    accountTouchStartY.current = clientY;
    accountDraggingRef.current = true;
    accountDragYRef.current = 0;
    accountDidDragRef.current = false;
    setIsAccountDeleteDragging(true);
  };

  const handleAccountDragMove = (clientY: number) => {
    if (!accountDraggingRef.current || isDeletingAccount || accountClosingRef.current) return;
    const delta = clientY - accountTouchStartY.current;
    if (Math.abs(delta) > 4) accountDidDragRef.current = true;
    const nextY = delta >= 0 ? delta : -24 * (1 - Math.exp(delta / 80));
    accountDragYRef.current = nextY;
    setAccountDeleteDragY(nextY);
  };

  const handleAccountDragEnd = () => {
    if (!accountDraggingRef.current) return;
    accountDraggingRef.current = false;
    setIsAccountDeleteDragging(false);
    if (accountDragYRef.current >= 70 && !isDeletingAccount) {
      closeAccountDeleteSheetSmooth();
    } else {
      accountDragYRef.current = 0;
      setAccountDeleteDragY(0);
    }
    window.setTimeout(() => { accountDidDragRef.current = false; }, 0);
  };

  // Smart Back Interceptors for Mobile Sheets
  useEffect(() => {
    if (showStoreDeleteModal) {
      return setupModalBackInterceptor(() => closeStoreDeleteSheetSmooth());
    }
  }, [showStoreDeleteModal, closeStoreDeleteSheetSmooth]);

  useEffect(() => {
    if (showAccountDeleteModal) {
      return setupModalBackInterceptor(() => closeAccountDeleteSheetSmooth());
    }
  }, [showAccountDeleteModal, closeAccountDeleteSheetSmooth]);

  const expectedStoreSlug = currentStore?.slug || '';
  const storeSlugEval = evaluateDangerZoneConfirmation(storeSlugConfirmation, expectedStoreSlug, 'slug');
  const isStoreSlugMatched = storeSlugEval.matched;

  const REQUIRED_ACCOUNT_PHRASE = 'HAPUS AKUN SAYA';
  const accountPhraseEval = evaluateDangerZoneConfirmation(accountPhraseConfirmation, REQUIRED_ACCOUNT_PHRASE, 'phrase');
  const isAccountPhraseMatched = accountPhraseEval.matched;

  const handleConfirmDeleteStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore) return;

    if (!isStoreSlugMatched) {
      setStoreDeleteError(`Ketik persis slug katalog "${expectedStoreSlug}".`);
      return;
    }

    if (requiresPassword && !storePassword) {
      setStoreDeleteError('Kata sandi akun wajib diisi.');
      return;
    }
    if (!requiresPassword && !storeGoogleReauthToken.trim()) {
      setStoreDeleteError('Verifikasi ulang akun Google wajib diselesaikan.');
      return;
    }

    if (storeMfaRequired && !storeMfaCode.trim()) {
      setStoreDeleteError('Masukkan kode 6 digit authenticator atau kode cadangan untuk konfirmasi akhir.');
      return;
    }

    setIsDeletingStore(true);
    setStoreDeleteError(null);

    try {
      const payload: Record<string, string> = {
        confirm_slug: storeSlugConfirmation.trim(),
        slug: storeSlugConfirmation.trim(),
        password: storePassword
      };
      if (!requiresPassword && storeGoogleReauthToken.trim()) {
        payload.google_reauth_token = storeGoogleReauthToken.trim();
      }
      if (storeMfaCode.trim()) {
        payload.mfa_code = storeMfaCode.trim();
      }
      const res = await fetch(`${apiBase}/stores/${currentStore.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setStoreMfaRequired(true);
        setStoreDeleteError(data.message || 'Masukkan kode 6 digit authenticator atau kode cadangan untuk melanjutkan.');
        return;
      }
      if (res.status === 401 && data.code === 'REAUTH_REQUIRED') {
        setStoreGoogleReauthToken('');
        setStoreDeleteError(data.message || 'Silakan verifikasi ulang dengan Google terlebih dahulu.');
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menghapus profil katalog');
      }

      setShowStoreDeleteModal(false);
      setStoreSlugConfirmation('');
      setStorePassword('');
      setStoreGoogleReauthToken('');
      setStoreMfaRequired(false);
      setStoreMfaCode('');

      if (showToast) {
        showToast('success', `Katalog "${currentStore.store_title || expectedStoreSlug}" telah berhasil dihapus permanen.`);
      }

      const remaining = data.remaining_stores || userStores.filter(s => s.id !== currentStore.id);
      onStoreDeleted(expectedStoreSlug, remaining, Boolean(data.session_rotated));
    } catch (err: any) {
      setStoreDeleteError(err.message || 'Terjadi kesalahan sistem saat menghapus katalog.');
    } finally {
      setIsDeletingStore(false);
    }
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAccountPhraseMatched) {
      setAccountDeleteError(`Ketik persis frasa "${REQUIRED_ACCOUNT_PHRASE}".`);
      return;
    }

    if (requiresPassword && !accountPassword) {
      setAccountDeleteError('Kata sandi akun wajib diisi.');
      return;
    }
    if (!requiresPassword && !accountGoogleReauthToken.trim()) {
      setAccountDeleteError('Verifikasi ulang akun Google wajib diselesaikan.');
      return;
    }

    if (accountMfaRequired && !accountMfaCode.trim()) {
      setAccountDeleteError('Masukkan kode 6 digit authenticator atau kode cadangan untuk konfirmasi akhir.');
      return;
    }

    setIsDeletingAccount(true);
    setAccountDeleteError(null);

    try {
      const payload: Record<string, string> = {
        confirm_phrase: accountPhraseConfirmation.trim(),
        confirmation: accountPhraseConfirmation.trim(),
        password: accountPassword
      };
      if (!requiresPassword && accountGoogleReauthToken.trim()) {
        payload.google_reauth_token = accountGoogleReauthToken.trim();
      }
      if (accountMfaCode.trim()) {
        payload.mfa_code = accountMfaCode.trim();
      }
      const res = await fetch(`${apiBase}/user/account`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.status === 428 && data.code === 'MFA_STEP_UP_REQUIRED') {
        setAccountMfaRequired(true);
        setAccountDeleteError(data.message || 'Masukkan kode 6 digit authenticator atau kode cadangan untuk melanjutkan.');
        return;
      }
      if (res.status === 401 && data.code === 'REAUTH_REQUIRED') {
        setAccountGoogleReauthToken('');
        setAccountDeleteError(data.message || 'Silakan verifikasi ulang dengan Google terlebih dahulu.');
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menghapus akun pengguna');
      }

      setShowAccountDeleteModal(false);
      setAccountPhraseConfirmation('');
      setAccountPassword('');
      setAccountGoogleReauthToken('');
      setAccountMfaRequired(false);
      setAccountMfaCode('');

      if (showToast) {
        showToast('success', 'Akun Anda dan seluruh data katalog berhasil dihapus permanen.');
      }

      onAccountDeleted();
    } catch (err: any) {
      setAccountDeleteError(err.message || 'Terjadi kesalahan saat menghapus akun.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }} className="animate-fade-in">
      {/* Top Banner: Tenang & Profesional */}
      <div style={{
        padding: '0.95rem 1rem',
        borderRadius: '0.85rem',
        background: 'var(--card-bg-gradient, var(--bg-card))',
        border: '1px solid var(--border-light)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.75rem'
      }}>
        <div style={{
          width: '36px',
          height: '36px',
          borderRadius: '8px',
          background: 'var(--btn-secondary-bg, rgba(255,255,255,0.05))',
          border: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          flexShrink: 0
        }}>
          <FolderMinus size={18} />
        </div>
        <div>
          <span style={{
            padding: '2px 6px',
            borderRadius: '4px',
            backgroundColor: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))',
            color: 'var(--text-secondary)',
            fontWeight: 700,
            fontSize: '0.65rem',
            letterSpacing: '0.04em',
            border: '1px solid var(--border-light)'
          }}>
            PENGATURAN LANJUTAN
          </span>
          <h3 style={{ fontSize: '0.95rem', margin: '0.25rem 0 0 0', fontWeight: 800, color: 'var(--text-primary)' }}>
            Penutupan Akun &amp; Katalog
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', margin: '0.2rem 0 0 0', lineHeight: 1.45 }}>
            Opsi lanjutan untuk menghapus profil katalog aktif atau permohonan penutupan akun pengelola secara permanen.
          </p>
        </div>
      </div>

      {/* PANEL 0: CADANGKAN DATA KATALOG SEBELUM PENUTUPAN */}
      <div className="glass-panel" style={{
        borderRadius: '0.85rem',
        border: '1px solid var(--border-light)',
        padding: '1.15rem',
        background: 'var(--card-bg-gradient, var(--bg-card))'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.35rem' }}>
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            background: 'rgba(30, 58, 138, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary)',
            flexShrink: 0
          }}>
            <HardDriveDownload size={15} />
          </div>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Cadangkan Seluruh Data Katalog
          </h4>
        </div>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0 0 0.35rem 0', lineHeight: 1.5 }}>
          Unduh salinan arsip lengkap profil toko, seluruh item produk, varian, kategori, spesifikasi domain, dan kontak resmi sebelum melakukan tindakan penutupan atau penghapusan permanen.
        </p>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.75rem 0', fontStyle: 'italic', lineHeight: 1.45 }}>
          Peringatan Penting: Menghapus katalog ini akan membersihkan seluruh produk dan berkas foto fisik dari server secara permanen. Pastikan Anda telah mengunduh salinan cadangan data produk Anda sebelum melanjutkan.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={isExporting}
            style={{
              minHeight: '44px',
              padding: '0.65rem 1rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
              border: '1px solid var(--border-light)',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              cursor: isExporting ? 'not-allowed' : 'pointer',
              opacity: isExporting ? 0.6 : 1,
              width: '100%'
            }}
          >
            <FileSpreadsheet size={16} style={{ color: 'var(--primary)' }} />
            <span>Unduh Berkas Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            disabled={isExporting}
            style={{
              minHeight: '44px',
              padding: '0.65rem 1rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
              border: '1px solid var(--border-light)',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              cursor: isExporting ? 'not-allowed' : 'pointer',
              opacity: isExporting ? 0.6 : 1,
              width: '100%'
            }}
          >
            <HardDriveDownload size={16} style={{ color: 'var(--primary)' }} />
            <span>Unduh Salinan Lengkap (JSON)</span>
          </button>
        </div>
      </div>

      {/* PANEL 1: HAPUS PROFIL KATALOG AKTIF */}
      <div className="glass-panel" style={{
        borderRadius: '0.85rem',
        border: '1px solid var(--border-light)',
        padding: '1.15rem',
        background: 'var(--card-bg-gradient, var(--bg-card))'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
          <div style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            background: 'var(--btn-secondary-bg, rgba(255,255,255,0.05))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)'
          }}>
            <Store size={15} />
          </div>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Hapus Profil Katalog Ini
          </h4>
        </div>
        <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem 0', lineHeight: 1.45 }}>
          Hapus profil katalog <strong>"{currentStore?.store_title || expectedStoreSlug}"</strong>. Semua produk, banner, dan foto server toko ini akan dibersihkan. Katalog lain dan akun email Anda tetap aktif.
        </p>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          padding: '0.4rem 0.6rem',
          borderRadius: '6px',
          background: 'var(--btn-secondary-bg, rgba(255,255,255,0.04))',
          border: '1px solid var(--border-light)',
          fontSize: '0.7rem',
          color: 'var(--text-secondary)',
          marginBottom: '0.85rem'
        }}>
          <FolderMinus size={13} />
          <span>Katalog lain milik Anda: <strong style={{ color: 'var(--text-primary)' }}>{Math.max(0, userStores.length - 1)} katalog</strong></span>
        </div>

        <button
          type="button"
          onClick={() => {
            setStoreSlugConfirmation('');
            setStorePassword('');
            setStoreDeleteError(null);
            setShowStoreDeleteModal(true);
          }}
          style={{
            width: '100%',
            minHeight: '44px',
            padding: '0.7rem',
            borderRadius: '0.6rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--btn-secondary-bg, rgba(255,255,255,0.05))',
            color: 'var(--text-primary)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            transition: 'all 0.2s ease'
          }}
        >
          <Trash2 size={15} />
          Hapus Katalog Ini
        </button>
      </div>

      {/* PANEL 2: PENUTUPAN AKUN PENGGUNA (GDPR / PDP) */}
      <div className="glass-panel" style={{
        borderRadius: '0.85rem',
        border: '1px solid var(--border-light)',
        padding: '1.15rem',
        background: 'var(--card-bg-gradient, var(--bg-card))'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{
              width: '28px',
              height: '28px',
              borderRadius: '6px',
              background: 'var(--btn-secondary-bg, rgba(255,255,255,0.05))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)'
            }}>
              <UserX size={15} />
            </div>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Penutupan Akun Pengguna
            </h4>
          </div>
          <span style={{
            fontSize: '0.62rem',
            fontWeight: 700,
            padding: '2px 6px',
            borderRadius: '4px',
            backgroundColor: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))',
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-light)'
          }}>
            Privasi &amp; UU PDP
          </span>
        </div>
        <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem 0', lineHeight: 1.45 }}>
          Tutup akun <strong>{currentUser?.email}</strong>. Menghapus akun pengelola, seluruh <strong>{userStores.length} profil katalog</strong>, produk, media server, dan mengakhiri sesi di seluruh perangkat.
        </p>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          padding: '0.4rem 0.6rem',
          borderRadius: '6px',
          background: 'var(--btn-secondary-bg, rgba(255,255,255,0.04))',
          border: '1px solid var(--border-light)',
          fontSize: '0.7rem',
          color: 'var(--text-secondary)',
          marginBottom: '0.85rem'
        }}>
          <CheckCircle2 size={13} style={{ color: 'var(--primary)' }} />
          <span>Email dapat didaftarkan kembali jika dibutuhkan di masa depan.</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setAccountPhraseConfirmation('');
            setAccountPassword('');
            setAccountGoogleReauthToken('');
            setAccountMfaRequired(false);
            setAccountMfaCode('');
            setAccountDeleteError(null);
            setShowAccountDeleteModal(true);
          }}
          style={{
            width: '100%',
            minHeight: '44px',
            padding: '0.75rem',
            borderRadius: '0.6rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--btn-secondary-bg, rgba(255,255,255,0.05))',
            color: 'var(--text-primary)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            transition: 'all 0.2s ease'
          }}
        >
          <UserX size={15} />
          Tutup Akun Pengguna
        </button>
      </div>

      {/* BOTTOM SHEET 1: HAPUS KATALOG */}
      {showStoreDeleteModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(5px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center'
          }}
          onMouseMove={(e) => handleStoreDragMove(e.clientY)}
          onMouseUp={handleStoreDragEnd}
          onTouchMove={(e) => { if (e.touches[0]) handleStoreDragMove(e.touches[0].clientY); }}
          onTouchEnd={handleStoreDragEnd}
          onClick={() => {
            if (storeDidDragRef.current) {
              storeDidDragRef.current = false;
              return;
            }
            if (!isDeletingStore) closeStoreDeleteSheetSmooth();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Hapus Katalog"
            data-bottom-sheet="true"
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90dvh',
              position: 'relative',
              overflow: 'visible',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'var(--bg-surface, #1e293b)',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: '1px solid var(--border-light)',
              transform: `translate3d(0, ${storeDeleteDragY}px, 0)`,
              transition: isStoreDeleteDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
              overscrollBehavior: 'contain'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div
              data-sheet-apron="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '65px',
                backgroundColor: 'var(--bg-surface, #1e293b)',
                pointerEvents: 'none'
              }}
            />
            {/* Sheet Drag Handle + Clean Header (Standard Mobile: No X button) */}
            <div
              data-sheet-drag-handle="true"
              style={{
                flexShrink: 0,
                padding: '0.7rem 1.25rem 0.85rem',
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none'
              }}
              onTouchStart={(e) => handleStoreDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleStoreDragMove(e.touches[0].clientY)}
              onTouchEnd={handleStoreDragEnd}
              onMouseDown={(e) => { e.preventDefault(); handleStoreDragStart(e.clientY); }}
              onMouseMove={(e) => handleStoreDragMove(e.clientY)}
              onMouseUp={handleStoreDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(148, 163, 184, 0.45)',
                  margin: '0 auto 0.8rem'
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Store size={16} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Konfirmasi Hapus Katalog
                  </h4>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    Verifikasi identitas katalog &amp; kata sandi
                  </span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleConfirmDeleteStore}
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: '1 1 auto',
                minHeight: 0,
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  flex: '1 1 auto',
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  padding: '0 1.25rem 1rem'
                }}
              >
                <div style={{
                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.04))',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.65rem',
                  padding: '0.75rem',
                  marginBottom: '1rem',
                  fontSize: '0.72rem',
                  color: 'var(--text-secondary)'
                }}>
                  <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.25rem' }}>
                    Rincian data yang akan dibersihkan:
                  </strong>
                  Semua produk, berkas foto server, dan URL <code style={{ color: 'var(--primary-strong, var(--primary))' }}>/{expectedStoreSlug}</code> akan dinonaktifkan.
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label htmlFor="mobile-delete-store-slug" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                    Ketik persis slug katalog: <span style={{ color: 'var(--status-danger-text, #b91c1c)', fontWeight: 800 }}>{expectedStoreSlug}</span>
                  </label>
                  <input
                    id="mobile-delete-store-slug"
                    type="text"
                    autoComplete="off"
                    value={storeSlugConfirmation}
                    onChange={(e) => setStoreSlugConfirmation(e.target.value)}
                    placeholder={`Ketik ${expectedStoreSlug}`}
                    disabled={isDeletingStore}
                    style={{
                      width: '100%',
                      minHeight: '46px',
                      padding: '0.65rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: `1.5px solid ${storeSlugEval.borderColor}`,
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      boxSizing: 'border-box'
                    }}
                  />
                  {storeSlugEval.hintText && (
                    <p
                      role={storeSlugEval.hintTone === 'error' ? 'alert' : undefined}
                      style={{
                        margin: '0.3rem 0 0 0',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        color: storeSlugEval.hintTone === 'success' ? '#10b981' : 'var(--status-danger-text, #dc2626)'
                      }}
                    >
                      {storeSlugEval.hintText}
                    </p>
                  )}
                </div>

                {requiresPassword ? (
                  <div style={{ marginBottom: '1rem' }}>
                    <label htmlFor="mobile-delete-store-password" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Kata Sandi Akun Anda
                    </label>
                    <div style={{ position: 'relative' }}>
                      <PasswordInput
                        id="mobile-delete-store-password"
                        autoComplete="current-password"
                        value={storePassword}
                        onChange={(e) => setStorePassword(e.target.value)}
                        placeholder="Kata sandi akun"
                        disabled={isDeletingStore}
                        style={{
                          width: '100%',
                          minHeight: '46px',
                          padding: '0.65rem 0.75rem 0.65rem 2.15rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          fontSize: '0.84rem',
                          boxSizing: 'border-box'
                        }}
                      />
                      <Lock size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                ) : (
                  <GoogleStepUpReauthCard
                    compact
                    userEmail={currentUser?.email}
                    apiBase={apiBase}
                    reauthToken={storeGoogleReauthToken}
                    onTokenChange={(tok) => {
                      setStoreGoogleReauthToken(tok);
                      if (tok) setStoreDeleteError(null);
                    }}
                    disabled={isDeletingStore}
                    actionLabel="menghapus profil katalog permanen"
                  />
                )}

                {storeMfaRequired && (
                  <div style={{ marginBottom: '1rem' }}>
                    <label htmlFor="mobile-delete-store-mfa" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Kode Autentikator MFA (6 digit / Kode Cadangan)
                    </label>
                    <input
                      id="mobile-delete-store-mfa"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={storeMfaCode}
                      onChange={(e) => setStoreMfaCode(e.target.value)}
                      placeholder="Masukkan kode 6 digit authenticator"
                      disabled={isDeletingStore}
                      style={{
                        width: '100%',
                        minHeight: '46px',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '0.5rem',
                        border: '1.5px solid #f59e0b',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontSize: '0.84rem',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                )}

                {storeDeleteError && (
                  <div role="alert" style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.5rem',
                    background: 'rgba(239, 68, 68, 0.12)',
                    color: 'var(--status-danger-text, #b91c1c)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    marginBottom: '0.5rem'
                  }}>
                    {storeDeleteError}
                  </div>
                )}
              </div>

              <div
                data-sheet-footer="true"
                style={{
                  flexShrink: 0,
                  display: 'flex',
                  gap: '0.65rem',
                  padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                  borderTop: '1px solid var(--border-light)'
                }}
              >
                <button
                  type="button"
                  onClick={closeStoreDeleteSheetSmooth}
                  disabled={isDeletingStore}
                  style={{
                    flex: 1,
                    minHeight: '46px',
                    padding: '0.7rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: '0.8rem'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isStoreSlugMatched || (requiresPassword ? !storePassword : !storeGoogleReauthToken.trim()) || (storeMfaRequired && !storeMfaCode.trim()) || isDeletingStore}
                  style={{
                    flex: 1.3,
                    minHeight: '46px',
                    padding: '0.7rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    background: (!isStoreSlugMatched || (requiresPassword ? !storePassword : !storeGoogleReauthToken.trim()) || (storeMfaRequired && !storeMfaCode.trim()) || isDeletingStore) ? 'var(--btn-secondary-bg, rgba(255,255,255,0.08))' : '#b91c1c',
                    color: (!isStoreSlugMatched || (requiresPassword ? !storePassword : !storeGoogleReauthToken.trim()) || (storeMfaRequired && !storeMfaCode.trim()) || isDeletingStore) ? 'var(--text-muted)' : '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.8rem'
                  }}
                >
                  {isDeletingStore ? 'Memproses...' : 'Hapus Toko'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BOTTOM SHEET 2: PENUTUPAN AKUN KESELURUHAN */}
      {showAccountDeleteModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center'
          }}
          onMouseMove={(e) => handleAccountDragMove(e.clientY)}
          onMouseUp={handleAccountDragEnd}
          onTouchMove={(e) => { if (e.touches[0]) handleAccountDragMove(e.touches[0].clientY); }}
          onTouchEnd={handleAccountDragEnd}
          onClick={() => {
            if (accountDidDragRef.current) {
              accountDidDragRef.current = false;
              return;
            }
            if (!isDeletingAccount) closeAccountDeleteSheetSmooth();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Penutupan Akun"
            data-bottom-sheet="true"
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90dvh',
              position: 'relative',
              overflow: 'visible',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'var(--bg-surface, #1e293b)',
              borderTopLeftRadius: '1.5rem',
              borderTopRightRadius: '1.5rem',
              border: '1px solid var(--border-light)',
              transform: `translate3d(0, ${accountDeleteDragY}px, 0)`,
              transition: isAccountDeleteDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform',
              overscrollBehavior: 'contain'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div
              data-sheet-apron="true"
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: '-64px',
                height: '65px',
                backgroundColor: 'var(--bg-surface, #1e293b)',
                pointerEvents: 'none'
              }}
            />
            {/* Sheet Drag Handle + Clean Header (Standard Mobile: No X button) */}
            <div
              data-sheet-drag-handle="true"
              style={{
                flexShrink: 0,
                padding: '0.7rem 1.25rem 0.85rem',
                cursor: 'grab',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none'
              }}
              onTouchStart={(e) => handleAccountDragStart(e.touches[0].clientY)}
              onTouchMove={(e) => handleAccountDragMove(e.touches[0].clientY)}
              onTouchEnd={handleAccountDragEnd}
              onMouseDown={(e) => { e.preventDefault(); handleAccountDragStart(e.clientY); }}
              onMouseMove={(e) => handleAccountDragMove(e.clientY)}
              onMouseUp={handleAccountDragEnd}
            >
              <div
                style={{
                  width: '44px',
                  height: '5px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(148, 163, 184, 0.45)',
                  margin: '0 auto 0.8rem'
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <UserX size={16} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Konfirmasi Penutupan Akun
                  </h4>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                    Verifikasi otentikasi &amp; konfirmasi penutupan
                  </span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleConfirmDeleteAccount}
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: '1 1 auto',
                minHeight: 0,
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  flex: '1 1 auto',
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  padding: '0 1.25rem 1rem'
                }}
              >
                <div style={{
                  background: 'var(--btn-secondary-bg, rgba(255,255,255,0.04))',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.65rem',
                  padding: '0.75rem',
                  marginBottom: '1rem',
                  fontSize: '0.72rem',
                  color: 'var(--text-secondary)'
                }}>
                  <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.3rem' }}>
                    Akun email ({currentUser?.email}) dan rincian berikut akan ditutup:
                  </strong>
                  <ul style={{ margin: 0, paddingLeft: '1.05rem', lineHeight: 1.55 }}>
                    <li>Semua profil katalog ({userStores.length} katalog): <strong>{userStores.map(s => s.store_title || s.slug).join(', ') || 'Semua katalog'}</strong></li>
                    <li>Seluruh produk, varian, etalase, dan media dari disk server toko</li>
                    <li>Semua sesi login di seluruh perangkat langsung dikeluarkan</li>
                    <li>Data akun dibersihkan permanen sesuai standar privasi (UU PDP / GDPR)</li>
                  </ul>
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label htmlFor="mobile-delete-account-phrase" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                    Ketik persis kalimat konfirmasi: <span style={{ color: 'var(--status-danger-text, #b91c1c)', fontWeight: 800 }}>{REQUIRED_ACCOUNT_PHRASE}</span>
                  </label>
                  <input
                    id="mobile-delete-account-phrase"
                    type="text"
                    autoComplete="off"
                    value={accountPhraseConfirmation}
                    onChange={(e) => setAccountPhraseConfirmation(e.target.value)}
                    placeholder={`Ketik ${REQUIRED_ACCOUNT_PHRASE}`}
                    disabled={isDeletingAccount}
                    style={{
                      width: '100%',
                      minHeight: '46px',
                      padding: '0.65rem 0.75rem',
                      borderRadius: '0.5rem',
                      border: `1.5px solid ${accountPhraseEval.borderColor}`,
                      backgroundColor: 'var(--bg-deep)',
                      color: 'var(--text-primary)',
                      fontSize: '0.84rem',
                      boxSizing: 'border-box'
                    }}
                  />
                  {accountPhraseEval.hintText && (
                    <p
                      role={accountPhraseEval.hintTone === 'error' ? 'alert' : undefined}
                      style={{
                        margin: '0.3rem 0 0 0',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        color: accountPhraseEval.hintTone === 'success' ? '#10b981' : 'var(--status-danger-text, #dc2626)'
                      }}
                    >
                      {accountPhraseEval.hintText}
                    </p>
                  )}
                </div>

                {requiresPassword ? (
                  <div style={{ marginBottom: '1rem' }}>
                    <label htmlFor="mobile-delete-account-password" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Kata Sandi Akun
                    </label>
                    <div style={{ position: 'relative' }}>
                      <PasswordInput
                        id="mobile-delete-account-password"
                        autoComplete="current-password"
                        value={accountPassword}
                        onChange={(e) => setAccountPassword(e.target.value)}
                        placeholder="Kata sandi akun"
                        disabled={isDeletingAccount}
                        style={{
                          width: '100%',
                          minHeight: '46px',
                          padding: '0.65rem 0.75rem 0.65rem 2.15rem',
                          borderRadius: '0.5rem',
                          border: '1px solid var(--border-light)',
                          backgroundColor: 'var(--bg-deep)',
                          color: 'var(--text-primary)',
                          fontSize: '0.84rem',
                          boxSizing: 'border-box'
                        }}
                      />
                      <Lock size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                ) : (
                  <GoogleStepUpReauthCard
                    compact
                    userEmail={currentUser?.email}
                    apiBase={apiBase}
                    reauthToken={accountGoogleReauthToken}
                    onTokenChange={(tok) => {
                      setAccountGoogleReauthToken(tok);
                      if (tok) setAccountDeleteError(null);
                    }}
                    disabled={isDeletingAccount}
                    actionLabel="menutup akun secara permanen"
                  />
                )}

                {accountMfaRequired && (
                  <div style={{ marginBottom: '1rem' }}>
                    <label htmlFor="mobile-delete-account-mfa" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
                      Kode Autentikator MFA (6 digit / Kode Cadangan)
                    </label>
                    <input
                      id="mobile-delete-account-mfa"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={accountMfaCode}
                      onChange={(e) => setAccountMfaCode(e.target.value)}
                      placeholder="Masukkan kode 6 digit authenticator"
                      disabled={isDeletingAccount}
                      style={{
                        width: '100%',
                        minHeight: '46px',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '0.5rem',
                        border: '1.5px solid #f59e0b',
                        backgroundColor: 'var(--bg-deep)',
                        color: 'var(--text-primary)',
                        fontSize: '0.84rem',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                )}

                {accountDeleteError && (
                  <div role="alert" style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: '0.5rem',
                    background: 'rgba(239, 68, 68, 0.12)',
                    color: 'var(--status-danger-text, #b91c1c)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    marginBottom: '0.5rem'
                  }}>
                    {accountDeleteError}
                  </div>
                )}
              </div>

              <div
                data-sheet-footer="true"
                style={{
                  flexShrink: 0,
                  display: 'flex',
                  gap: '0.65rem',
                  padding: '0.85rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
                  borderTop: '1px solid var(--border-light)'
                }}
              >
                <button
                  type="button"
                  onClick={closeAccountDeleteSheetSmooth}
                  disabled={isDeletingAccount}
                  style={{
                    flex: 1,
                    minHeight: '46px',
                    padding: '0.7rem',
                    borderRadius: '0.55rem',
                    border: '1px solid var(--border-light)',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: '0.8rem'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isAccountPhraseMatched || (requiresPassword ? !accountPassword : !accountGoogleReauthToken.trim()) || (accountMfaRequired && !accountMfaCode.trim()) || isDeletingAccount}
                  style={{
                    flex: 1.3,
                    minHeight: '46px',
                    padding: '0.7rem',
                    borderRadius: '0.55rem',
                    border: 'none',
                    background: (!isAccountPhraseMatched || (requiresPassword ? !accountPassword : !accountGoogleReauthToken.trim()) || (accountMfaRequired && !accountMfaCode.trim()) || isDeletingAccount) ? 'var(--btn-secondary-bg, rgba(255,255,255,0.08))' : '#b91c1c',
                    color: (!isAccountPhraseMatched || (requiresPassword ? !accountPassword : !accountGoogleReauthToken.trim()) || (accountMfaRequired && !accountMfaCode.trim()) || isDeletingAccount) ? 'var(--text-muted)' : '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.8rem'
                  }}
                >
                  {isDeletingAccount ? 'Memproses...' : 'Konfirmasi Tutup Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
