import { PasswordInput } from '../../../shared/auth/PasswordInput';
import React, { useState } from 'react';
import {
  Trash2,
  Lock,
  Store,
  UserX,
  X,
  HardDriveDownload,
  FileSpreadsheet,
  FolderMinus,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { useModalBackHandler } from '../utils/navigation';
import { GoogleStepUpReauthCard } from '../../../shared/auth/GoogleStepUpReauthCard';
import { evaluateDangerZoneConfirmation } from '../../../shared/auth/dangerZoneConfirmation';

export interface TabletDangerZoneViewProps {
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
  showToast: (msg: string, type?: 'success' | 'error') => void;
  onExportCatalog?: (format: 'csv' | 'json') => void;
  onExportCatalogJSON?: () => void;
}

export const TabletDangerZoneView: React.FC<TabletDangerZoneViewProps> = ({
  currentStore,
  currentUser,
  userStores,
  apiBase = '/api',
  onStoreDeleted,
  onAccountDeleted,
  showToast,
  onExportCatalog,
  onExportCatalogJSON
}) => {
  // Modal dialog states
  const [showStoreDeleteModal, setShowStoreDeleteModal] = useState<boolean>(false);
  const [showAccountDeleteModal, setShowAccountDeleteModal] = useState<boolean>(false);

  // Form states for Store Deletion
  const [storeSlugConfirmation, setStoreSlugConfirmation] = useState<string>('');
  const [storePassword, setStorePassword] = useState<string>('');
  const [storeMfaRequired, setStoreMfaRequired] = useState<boolean>(false);
  const [storeMfaCode, setStoreMfaCode] = useState<string>('');
  const [isDeletingStore, setIsDeletingStore] = useState<boolean>(false);
  const [storeDeleteError, setStoreDeleteError] = useState<string | null>(null);
  const [storeGoogleReauthToken, setStoreGoogleReauthToken] = useState<string>('');

  // Form states for Account Deletion
  const [accountPhraseConfirmation, setAccountPhraseConfirmation] = useState<string>('');
  const [accountPassword, setAccountPassword] = useState<string>('');
  const [accountMfaRequired, setAccountMfaRequired] = useState<boolean>(false);
  const [accountMfaCode, setAccountMfaCode] = useState<string>('');
  const [isDeletingAccount, setIsDeletingAccount] = useState<boolean>(false);
  const [accountDeleteError, setAccountDeleteError] = useState<string | null>(null);
  const [accountGoogleReauthToken, setAccountGoogleReauthToken] = useState<string>('');
  const requiresPassword = currentUser?.has_custom_password !== false;

  // Catalog Export State & Fallback Handler
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const handleExport = async (format: 'csv' | 'json') => {
    if (onExportCatalog) {
      onExportCatalog(format);
      return;
    }
    if (format === 'json' && onExportCatalogJSON) {
      onExportCatalogJSON();
      return;
    }
    if (isExporting) return;
    setIsExporting(true);
    showToast(`Menyiapkan berkas ekspor ${format.toUpperCase()}...`);
    try {
      const targetSlug = currentStore?.slug || '';
      const queryParams = new URLSearchParams({ format });
      if (targetSlug) queryParams.set('slug', targetSlug);

      const res = await fetch(`${apiBase}/catalog/export?${queryParams.toString()}`, {
        headers: targetSlug ? { 'X-Store-Slug': targetSlug } : {}
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson.message || 'Gagal mengekspor data katalog', 'error');
        return;
      }
      const blob = await res.blob();
      const contentDisposition = res.headers.get('Content-Disposition');
      let filename = `katalog-${targetSlug || 'data'}-${format === 'csv' ? 'data.csv' : 'backup.json'}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Katalog berhasil diekspor (${format.toUpperCase()})!`, 'success');
    } catch (err: any) {
      showToast(err.message || `Gagal mengunduh berkas ${format.toUpperCase()}`, 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Smart Back Interceptor for Store Delete Modal
  useModalBackHandler({
    isOpen: showStoreDeleteModal,
    onClose: () => {
      setShowStoreDeleteModal(false);
      setStoreSlugConfirmation('');
      setStorePassword('');
      setStoreGoogleReauthToken('');
      setStoreMfaRequired(false);
      setStoreMfaCode('');
      setStoreDeleteError(null);
    },
    modalId: 'tablet_delete_store_modal'
  });

  // Smart Back Interceptor for Account Delete Modal
  useModalBackHandler({
    isOpen: showAccountDeleteModal,
    onClose: () => {
      setShowAccountDeleteModal(false);
      setAccountPhraseConfirmation('');
      setAccountPassword('');
      setAccountGoogleReauthToken('');
      setAccountMfaRequired(false);
      setAccountMfaCode('');
      setAccountDeleteError(null);
    },
    modalId: 'tablet_delete_account_modal'
  });

  const expectedStoreSlug = currentStore?.slug || '';
  const storeSlugEval = evaluateDangerZoneConfirmation(storeSlugConfirmation, expectedStoreSlug, 'slug');
  const isStoreSlugMatched = storeSlugEval.matched;

  const REQUIRED_ACCOUNT_PHRASE = 'HAPUS AKUN SAYA';
  const accountPhraseEval = evaluateDangerZoneConfirmation(accountPhraseConfirmation, REQUIRED_ACCOUNT_PHRASE, 'phrase');
  const isAccountPhraseMatched = accountPhraseEval.matched;

  // Confirm Single Catalog Deletion
  const handleConfirmDeleteStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore) return;

    if (!isStoreSlugMatched) {
      setStoreDeleteError(`Ketik persis slug katalog "${expectedStoreSlug}" untuk konfirmasi.`);
      return;
    }

    if (requiresPassword && !storePassword) {
      setStoreDeleteError('Kata sandi akun wajib diisi untuk verifikasi keamanan.');
      return;
    }
    if (!requiresPassword && !storeGoogleReauthToken.trim()) {
      setStoreDeleteError('Verifikasi ulang akun Google wajib diselesaikan sebelum menghapus profil katalog.');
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

      showToast(`Profil katalog "${currentStore.store_title || expectedStoreSlug}" telah berhasil dihapus permanen.`, 'success');

      const remaining = data.remaining_stores || userStores.filter(s => s.id !== currentStore.id);
      onStoreDeleted(expectedStoreSlug, remaining, Boolean(data.session_rotated));
    } catch (err: any) {
      setStoreDeleteError(err.message || 'Terjadi kesalahan sistem saat menghapus katalog.');
    } finally {
      setIsDeletingStore(false);
    }
  };

  // Confirm Full Account Deletion
  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAccountPhraseMatched) {
      setAccountDeleteError(`Ketik persis kalimat "${REQUIRED_ACCOUNT_PHRASE}" untuk konfirmasi.`);
      return;
    }

    if (requiresPassword && !accountPassword) {
      setAccountDeleteError('Kata sandi akun wajib diisi untuk otentikasi penghapusan akun.');
      return;
    }
    if (!requiresPassword && !accountGoogleReauthToken.trim()) {
      setAccountDeleteError('Verifikasi ulang akun Google wajib diselesaikan sebelum menutup akun permanen.');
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

      showToast('Akun Anda dan seluruh data katalog berhasil dihapus permanen.', 'success');
      onAccountDeleted();
    } catch (err: any) {
      setAccountDeleteError(err.message || 'Terjadi kesalahan saat menghapus akun.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* PANEL 1: BACKUP / CADANGKAN DATA KATALOG */}
      <div style={{
        backgroundColor: 'var(--card-bg-gradient, var(--bg-card))',
        padding: '1.5rem 1.75rem',
        borderRadius: '1rem',
        border: '1px solid var(--border-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1.25rem',
        flexWrap: 'wrap',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <div style={{ flex: 1, minWidth: '280px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'rgba(30, 58, 138, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--primary)'
            }}>
              <HardDriveDownload size={18} />
            </div>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Cadangkan Seluruh Data Katalog
            </h4>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '0 0 0.35rem 0', lineHeight: 1.5 }}>
            Unduh salinan arsip lengkap profil toko, seluruh item produk, varian, kategori, spesifikasi domain, dan kontak resmi sebelum melakukan tindakan penutupan atau penghapusan permanen.
          </p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>
            Catatan: Berkas ekspor memuat seluruh metadata produk dan spesifikasi 7 domain katalog. Berkas foto fisik pada server toko ini akan dibersihkan permanen saat katalog dihapus.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={isExporting}
            style={{
              minHeight: '44px',
              padding: '0.65rem 1.15rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
              border: '1px solid var(--border-light)',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              cursor: isExporting ? 'not-allowed' : 'pointer',
              opacity: isExporting ? 0.6 : 1,
              transition: 'all 0.2s ease'
            }}
          >
            <FileSpreadsheet size={16} style={{ color: 'var(--primary)' }} />
            <span>Unduh CSV (Excel)</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            disabled={isExporting}
            style={{
              minHeight: '44px',
              padding: '0.65rem 1.15rem',
              borderRadius: '0.65rem',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
              border: '1px solid var(--border-light)',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              cursor: isExporting ? 'not-allowed' : 'pointer',
              opacity: isExporting ? 0.6 : 1,
              transition: 'all 0.2s ease'
            }}
          >
            <HardDriveDownload size={16} style={{ color: 'var(--primary)' }} />
            <span>Unduh JSON (Backup)</span>
          </button>
        </div>
      </div>

      {/* PANEL 2: HAPUS PROFIL KATALOG INI */}
      <div style={{
        borderRadius: '1rem',
        border: '1px solid var(--border-light)',
        background: 'var(--card-bg-gradient, var(--bg-card))',
        padding: '1.5rem 1.75rem',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}>
                <Store size={17} />
              </div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Hapus Profil Katalog Ini
              </h4>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '0 0 0.85rem 0', lineHeight: 1.55 }}>
              Hapus profil katalog <strong style={{ color: 'var(--text-primary)' }}>"{currentStore?.store_title || expectedStoreSlug}"</strong> (slug: <code style={{ background: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))', padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '0.8rem', border: '1px solid var(--border-light)' }}>{expectedStoreSlug}</code>). 
              Produk, varian, etalase, dan berkas foto di server toko ini akan dibersihkan. Akun email Anda dan katalog lainnya ({Math.max(0, userStores.length - 1)} katalog) tetap aktif.
            </p>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.45rem 0.75rem',
              borderRadius: '8px',
              background: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-light)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)'
            }}>
              <FolderMinus size={15} />
              <span>Katalog lain yang Anda miliki: <strong style={{ color: 'var(--text-primary)' }}>{Math.max(0, userStores.length - 1)} katalog</strong></span>
            </div>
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
              minHeight: '44px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '0.65rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              alignSelf: 'center'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
              e.currentTarget.style.color = '#ef4444';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-light)';
              e.currentTarget.style.backgroundColor = 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
          >
            <Trash2 size={16} />
            <span>Hapus Katalog Ini</span>
          </button>
        </div>
      </div>

      {/* PANEL 3: PENUTUPAN AKUN PENGGUNA (GDPR / PDP) */}
      <div style={{
        borderRadius: '1rem',
        border: '1px solid var(--border-light)',
        background: 'var(--card-bg-gradient, var(--bg-card))',
        padding: '1.5rem 1.75rem',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}>
                <UserX size={17} />
              </div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Penutupan Akun Pengguna
              </h4>
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '6px',
                backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.06))',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-light)',
                letterSpacing: '0.03em'
              }}>
                Privasi &amp; UU PDP
              </span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '0 0 0.85rem 0', lineHeight: 1.55 }}>
              Tutup akun <strong style={{ color: 'var(--text-primary)' }}>{currentUser?.email}</strong> secara permanen. Opsi ini akan menghapus akun pengelola, seluruh <strong style={{ color: 'var(--text-primary)' }}>{userStores.length} profil katalog</strong> yang terdaftar, seluruh media, serta mencabut sesi di semua perangkat terhubung.
            </p>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.45rem 0.75rem',
              borderRadius: '8px',
              background: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.04))',
              border: '1px solid var(--border-light)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)'
            }}>
              <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} />
              <span>Setelah ditutup, alamat email dapat digunakan kembali jika Anda ingin mendaftar ulang di kemudian hari.</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setAccountPhraseConfirmation('');
              setAccountPassword('');
              setAccountDeleteError(null);
              setShowAccountDeleteModal(true);
            }}
            style={{
              minHeight: '44px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.65rem 1.25rem',
              borderRadius: '0.65rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              alignSelf: 'center'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
              e.currentTarget.style.color = '#ef4444';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-light)';
              e.currentTarget.style.backgroundColor = 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
          >
            <UserX size={16} />
            <span>Tutup Akun Pengguna</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          MODAL 1: KONFIRMASI HAPUS KATALOG TERTENTU
          ========================================================================= */}
      {showStoreDeleteModal && (
        <div
          onClick={() => {
            if (!isDeletingStore) setShowStoreDeleteModal(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus katalog permanen"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1.15rem',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
          >
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.06))',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <Store size={19} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    Konfirmasi Hapus Profil Katalog
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Verifikasi identitas katalog &amp; kata sandi akun
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal hapus katalog"
                title="Tutup"
                onClick={() => setShowStoreDeleteModal(false)}
                disabled={isDeletingStore}
                style={{
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'none',
                  color: 'var(--text-muted)',
                  cursor: isDeletingStore ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmDeleteStore} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div style={{
                padding: '0.9rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.04))',
                border: '1px solid var(--border-light)',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.55
              }}>
                <p style={{ margin: '0 0 0.45rem 0', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Rincian data yang akan dibersihkan dari server:
                </p>
                <ul style={{ margin: 0, paddingLeft: '1.1rem', lineHeight: 1.6 }}>
                  <li>Semua produk, varian, dan etalase pada katalog <strong style={{ color: 'var(--text-primary)' }}>"{currentStore?.store_title || expectedStoreSlug}"</strong></li>
                  <li>Seluruh berkas media foto di disk penyimpanan toko ini</li>
                  <li>Tautan publik <code style={{ color: 'var(--primary)' }}>/{expectedStoreSlug}</code> akan dinonaktifkan</li>
                </ul>
              </div>

              {storeDeleteError && (
                <div style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: 'var(--status-danger-text, #b91c1c)',
                  fontSize: '0.82rem',
                  fontWeight: 600
                }}>
                  {storeDeleteError}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Ketik persis slug toko: <code style={{ backgroundColor: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-light)', color: 'var(--status-danger-text, #b91c1c)' }}>{expectedStoreSlug}</code>
                </label>
                <input
                  type="text"
                  required
                  value={storeSlugConfirmation}
                  onChange={(e) => setStoreSlugConfirmation(e.target.value)}
                  placeholder={`Ketik "${expectedStoreSlug}" di sini`}
                  disabled={isDeletingStore}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: `1.5px solid ${storeSlugEval.borderColor}`,
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                {storeSlugEval.hintText && (
                  <p
                    role={storeSlugEval.hintTone === 'error' ? 'alert' : undefined}
                    style={{
                      margin: '0.35rem 0 0 0',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: storeSlugEval.hintTone === 'success' ? '#10b981' : 'var(--status-danger-text, #dc2626)'
                    }}
                  >
                    {storeSlugEval.hintText}
                  </p>
                )}
              </div>

              {requiresPassword ? (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                    Kata Sandi Akun Pengelola
                  </label>
                  <div style={{ position: 'relative' }}>
                    <PasswordInput
                      autoComplete="current-password"
                      required
                      value={storePassword}
                      onChange={(e) => setStorePassword(e.target.value)}
                      placeholder="Masukkan kata sandi akun Anda"
                      disabled={isDeletingStore}
                      style={{
                        width: '100%',
                        minHeight: '46px',
                        padding: '0.7rem 2.2rem 0.7rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Lock size={15} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  </div>
                </div>
              ) : (
                <GoogleStepUpReauthCard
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
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                    Kode Autentikator MFA (6 digit / Kode Cadangan)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={storeMfaCode}
                    onChange={(e) => setStoreMfaCode(e.target.value)}
                    placeholder="Masukkan kode 6 digit MFA atau kode cadangan"
                    disabled={isDeletingStore}
                    style={{
                      width: '100%',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1.5px solid #f59e0b',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setShowStoreDeleteModal(false)}
                  disabled={isDeletingStore}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: isDeletingStore ? 'not-allowed' : 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isStoreSlugMatched || (requiresPassword ? !storePassword : !storeGoogleReauthToken.trim()) || (storeMfaRequired && !storeMfaCode.trim()) || isDeletingStore}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.6rem',
                    backgroundColor: '#dc2626',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    cursor: (!isStoreSlugMatched || (requiresPassword ? !storePassword : !storeGoogleReauthToken.trim()) || (storeMfaRequired && !storeMfaCode.trim()) || isDeletingStore) ? 'not-allowed' : 'pointer',
                    opacity: (!isStoreSlugMatched || (requiresPassword ? !storePassword : !storeGoogleReauthToken.trim()) || (storeMfaRequired && !storeMfaCode.trim()) || isDeletingStore) ? 0.6 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  {isDeletingStore ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Menghapus...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={15} />
                      <span>Hapus Profil Katalog</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: KONFIRMASI TUTUP AKUN PENGGUNA
          ========================================================================= */}
      {showAccountDeleteModal && (
        <div
          onClick={() => {
            if (!isDeletingAccount) setShowAccountDeleteModal(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus akun permanen"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '540px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '1.15rem',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
            }}
          >
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--border-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'var(--bg-deep)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.06))',
                  border: '1px solid var(--border-light)',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <UserX size={19} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    Konfirmasi Penutupan Akun
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Verifikasi otentikasi &amp; konfirmasi penutupan data permanen
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal penutupan akun"
                title="Tutup"
                onClick={() => setShowAccountDeleteModal(false)}
                disabled={isDeletingAccount}
                style={{
                  minWidth: '44px',
                  minHeight: '44px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'none',
                  color: 'var(--text-muted)',
                  cursor: isDeletingAccount ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmDeleteAccount} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div style={{
                padding: '0.9rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.04))',
                border: '1px solid var(--border-light)',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.55
              }}>
                <p style={{ margin: '0 0 0.45rem 0', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Akun email (<strong style={{ color: 'var(--text-primary)' }}>{currentUser?.email || 'email terdaftar'}</strong>) dan rincian berikut akan ditutup:
                </p>
                <ul style={{ margin: 0, paddingLeft: '1.1rem', lineHeight: 1.6 }}>
                  <li>Semua profil katalog ({userStores.length} katalog): <strong style={{ color: 'var(--text-primary)' }}>{userStores.map(s => s.store_title || s.slug).join(', ') || 'Semua katalog'}</strong></li>
                  <li>Seluruh produk, varian, etalase, dan media dari disk server toko</li>
                  <li>Semua sesi login di seluruh perangkat (laptop, handphone, tablet) langsung dikeluarkan</li>
                  <li>Data akun dibersihkan permanen sesuai standar hak privasi (UU PDP / GDPR)</li>
                </ul>
              </div>

              {accountDeleteError && (
                <div style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: 'var(--status-danger-text, #b91c1c)',
                  fontSize: '0.82rem',
                  fontWeight: 600
                }}>
                  {accountDeleteError}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                  Ketik persis kalimat konfirmasi: <code style={{ backgroundColor: 'var(--btn-secondary-bg, rgba(255,255,255,0.06))', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid var(--border-light)', color: 'var(--status-danger-text, #b91c1c)' }}>{REQUIRED_ACCOUNT_PHRASE}</code>
                </label>
                <input
                  type="text"
                  required
                  value={accountPhraseConfirmation}
                  onChange={(e) => setAccountPhraseConfirmation(e.target.value)}
                  placeholder={`Ketik "${REQUIRED_ACCOUNT_PHRASE}" di sini`}
                  disabled={isDeletingAccount}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    padding: '0.7rem 0.85rem',
                    borderRadius: '0.55rem',
                    backgroundColor: 'var(--bg-deep)',
                    border: `1.5px solid ${accountPhraseEval.borderColor}`,
                    color: 'var(--text-primary)',
                    fontSize: '0.88rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                {accountPhraseEval.hintText && (
                  <p
                    role={accountPhraseEval.hintTone === 'error' ? 'alert' : undefined}
                    style={{
                      margin: '0.35rem 0 0 0',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: accountPhraseEval.hintTone === 'success' ? '#10b981' : 'var(--status-danger-text, #dc2626)'
                    }}
                  >
                    {accountPhraseEval.hintText}
                  </p>
                )}
              </div>

              {requiresPassword ? (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                    Kata Sandi Akun untuk Otentikasi
                  </label>
                  <div style={{ position: 'relative' }}>
                    <PasswordInput
                      autoComplete="current-password"
                      required
                      value={accountPassword}
                      onChange={(e) => setAccountPassword(e.target.value)}
                      placeholder="Masukkan kata sandi akun Anda"
                      disabled={isDeletingAccount}
                      style={{
                        width: '100%',
                        minHeight: '46px',
                        padding: '0.7rem 2.2rem 0.7rem 0.85rem',
                        borderRadius: '0.55rem',
                        backgroundColor: 'var(--bg-deep)',
                        border: '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.88rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Lock size={15} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  </div>
                </div>
              ) : (
                <GoogleStepUpReauthCard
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
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}>
                    Kode Autentikator MFA (6 digit / Kode Cadangan)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={accountMfaCode}
                    onChange={(e) => setAccountMfaCode(e.target.value)}
                    placeholder="Masukkan kode 6 digit MFA atau kode cadangan"
                    disabled={isDeletingAccount}
                    style={{
                      width: '100%',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '0.55rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1.5px solid #f59e0b',
                      color: 'var(--text-primary)',
                      fontSize: '0.9rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setShowAccountDeleteModal(false)}
                  disabled={isDeletingAccount}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.6rem',
                    backgroundColor: 'var(--btn-secondary-bg, rgba(255, 255, 255, 0.05))',
                    border: '1px solid var(--border-light)',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: isDeletingAccount ? 'not-allowed' : 'pointer'
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isAccountPhraseMatched || (requiresPassword ? !accountPassword : !accountGoogleReauthToken.trim()) || (accountMfaRequired && !accountMfaCode.trim()) || isDeletingAccount}
                  style={{
                    minHeight: '44px',
                    padding: '0.65rem 1.25rem',
                    borderRadius: '0.6rem',
                    backgroundColor: '#dc2626',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    cursor: (!isAccountPhraseMatched || (requiresPassword ? !accountPassword : !accountGoogleReauthToken.trim()) || (accountMfaRequired && !accountMfaCode.trim()) || isDeletingAccount) ? 'not-allowed' : 'pointer',
                    opacity: (!isAccountPhraseMatched || (requiresPassword ? !accountPassword : !accountGoogleReauthToken.trim()) || (accountMfaRequired && !accountMfaCode.trim()) || isDeletingAccount) ? 0.6 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  {isDeletingAccount ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Memproses Penutupan...</span>
                    </>
                  ) : (
                    <>
                      <UserX size={15} />
                      <span>Konfirmasi Tutup Akun</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

