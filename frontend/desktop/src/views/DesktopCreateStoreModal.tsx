import React from 'react';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { deriveAutoStoreSlug } from '../../../shared/validation/commonFormValidation';
import { StoreWhatsAppField } from '../../../shared/whatsapp/StoreWhatsAppField';
import type { ReusableStoreWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { useMerchantAdminTheme } from '../../../shared/theme/merchantAdminTheme';
import { getStoreChooserAdminTheme } from '../../../shared/theme/storeChooserTheme';
import { PUBLIC_PALETTES } from '../../../shared/theme/storefrontThemeStudio';
import { AlertCircle, Check, Store, X } from 'lucide-react';

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopCreateStoreModalProps {
  checkCreateStoreSlug: any;
  createStoreError: any;
  createStoreFieldErrors: any;
  createStoreForm: any;
  createStoreLoading: any;
  createStoreSlugChecking: any;
  createStoreSlugStatus: any;
  handleCreateStoreSubmit: any;
  reusableStoreWA?: ReusableStoreWhatsApp | null;
  setCreateStoreFieldErrors: FlexibleSetter;
  setCreateStoreForm: FlexibleSetter;
  setShowCreateStoreModal: FlexibleSetter;
}

export const DesktopCreateStoreModal: React.FC<DesktopCreateStoreModalProps> = ({
  checkCreateStoreSlug,
  createStoreError,
  createStoreFieldErrors,
  createStoreForm,
  createStoreLoading,
  createStoreSlugChecking,
  createStoreSlugStatus,
  handleCreateStoreSubmit,
  reusableStoreWA,
  setCreateStoreFieldErrors,
  setCreateStoreForm,
  setShowCreateStoreModal
}) => {
  const { adminDataTheme } = useMerchantAdminTheme(false);
  const adminTheme = getStoreChooserAdminTheme(adminDataTheme);

  return (
    (
        <div
          data-theme={adminTheme.themeId}
          data-create-store-theme={adminTheme.themeId}
          onClick={() => {
            if (!createStoreLoading) setShowCreateStoreModal(false);
          }}
          style={{
            ...(adminTheme.cssVars as React.CSSProperties),
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: adminTheme.isLight ? 'rgba(15, 23, 42, 0.52)' : 'rgba(5, 10, 24, 0.78)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 100005,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            fontFamily: adminTheme.fontFamily,
            animation: 'fadeIn 0.2s ease-out'
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="desktop-create-store-title"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: '1.25rem',
              border: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              padding: '2rem',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--on-primary)' }}>
                  <Store size={20} />
                </div>
                <div>
                  <h3 id="desktop-create-store-title" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                    Buat Profil Katalog Baru
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Tambah katalog untuk lini produk, brand, atau jasa baru di akun Anda
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                disabled={createStoreLoading}
                onClick={() => { if (!createStoreLoading) setShowCreateStoreModal(false); }}
                style={{ background: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: createStoreLoading ? 'not-allowed' : 'pointer', opacity: createStoreLoading ? 0.5 : 1 }}
              >
                <X size={18} />
              </button>
            </div>

            {createStoreError && (
              <div role="alert" aria-live="assertive" style={{ padding: '0.75rem 1rem', borderRadius: '0.6rem', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))', fontSize: '0.82rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{createStoreError}</span>
              </div>
            )}

            <form noValidate onSubmit={handleCreateStoreSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div data-field-key="create_store_store_name">
                <label htmlFor="desktop-create-store-name" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
                  Nama Katalog / Usaha *
                </label>
                <input
                  id="desktop-create-store-name"
                  type="text"
                  aria-invalid={Boolean(createStoreFieldErrors.store_name)}
                  placeholder="Contoh: Studio Foto Kreatif, Toko Roti Enak"
                  value={createStoreForm.store_name}
                  disabled={createStoreLoading}
                  onChange={(e) => {
                    const name = e.target.value;
                    const prevAuto = deriveAutoStoreSlug(createStoreForm.store_name || '');
                    const autoSlug = deriveAutoStoreSlug(name);
                    const shouldSyncSlug = !createStoreForm.store_slug || createStoreForm.store_slug === prevAuto;
                    setCreateStoreForm(prev => ({
                      ...prev,
                      store_name: name,
                      store_slug: shouldSyncSlug ? autoSlug : prev.store_slug
                    }));
                    if (createStoreFieldErrors.store_name || (shouldSyncSlug && createStoreFieldErrors.store_slug)) {
                      setCreateStoreFieldErrors(prev => ({
                        ...prev,
                        store_name: undefined,
                        ...(shouldSyncSlug ? { store_slug: undefined } : {}),
                      }));
                    }
                    if (shouldSyncSlug) {
                      checkCreateStoreSlug(autoSlug);
                    }
                  }}
                  style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.6rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: 'var(--text-primary)', fontSize: '0.9rem', boxSizing: 'border-box', ...catalogInvalidInputStyle(createStoreFieldErrors.store_name) }}
                />
                <CatalogFieldError message={createStoreFieldErrors.store_name} />
              </div>

              <div data-field-key="create_store_store_slug">
                <label htmlFor="desktop-create-store-slug" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
                  Username Link Katalog (Slug URL) *
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 600 }}>
                    catavor.com/
                  </span>
                  <input
                    id="desktop-create-store-slug"
                    type="text"
                    aria-invalid={Boolean(createStoreFieldErrors.store_slug)}
                    placeholder="nama-katalog"
                    value={createStoreForm.store_slug}
                    disabled={createStoreLoading}
                    onChange={(e) => {
                      checkCreateStoreSlug(e.target.value);
                      if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors(prev => ({ ...prev, store_slug: undefined }));
                    }}
                    style={{ width: '100%', padding: '0.75rem 1rem 0.75rem 7.5rem', borderRadius: '0.6rem', backgroundColor: 'var(--bg-deep)', border: `1px solid ${createStoreFieldErrors.store_slug ? 'var(--danger)' : createStoreSlugStatus?.available === true ? 'var(--primary)' : createStoreSlugStatus?.available === false ? 'var(--danger)' : 'var(--border-light)'}`, color: 'var(--text-primary)', fontSize: '0.9rem', boxSizing: 'border-box', ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug) }}
                  />
                  {createStoreSlugChecking && (
                    <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                      Memeriksa...
                    </span>
                  )}
                </div>
                <CatalogFieldError message={createStoreFieldErrors.store_slug} />
                {createStoreSlugStatus && (
                  <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: createStoreSlugStatus.available ? 'var(--status-success-text, var(--status-open-text, #047857))' : 'var(--status-danger-text, var(--status-closed-text, #b91c1c))', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    {createStoreSlugStatus.available ? <Check size={13} style={{ flexShrink: 0 }} /> : <X size={13} style={{ flexShrink: 0 }} />}
                    <span>{createStoreSlugStatus.message}</span>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="desktop-create-store-slogan" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
                  Slogan Singkat (Opsional)
                </label>
                <input
                  id="desktop-create-store-slogan"
                  type="text"
                  placeholder="Contoh: Solusi fotografi profesional dan estetik"
                  value={createStoreForm.store_slogan}
                  onChange={(e) => setCreateStoreForm(prev => ({ ...prev, store_slogan: e.target.value }))}
                  style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.6rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: 'var(--text-primary)', fontSize: '0.9rem', boxSizing: 'border-box' }}
                />
              </div>

              <StoreWhatsAppField
                id="desktop-create-store-whatsapp"
                dataFieldKey="create_store_whatsapp_number"
                surface="themed"
                value={createStoreForm.whatsapp_number || ''}
                onChange={(nextVal) => {
                  setCreateStoreForm(prev => ({ ...prev, whatsapp_number: nextVal }));
                  if (createStoreFieldErrors.whatsapp_number) {
                    setCreateStoreFieldErrors(prev => ({ ...prev, whatsapp_number: undefined }));
                  }
                }}
                error={createStoreFieldErrors.whatsapp_number}
                disabled={createStoreLoading}
                enterKeyHint="done"
                reuseSuggestion={reusableStoreWA}
              />

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
                  Pilihan Tema Visual Katalog
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
                  {PUBLIC_PALETTES.map((t) => {
                    const edge = t.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
                    return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={createStoreForm.store_theme === t.id}
                      onClick={() => setCreateStoreForm(prev => ({ ...prev, store_theme: t.id }))}
                      style={{
                        padding: '0.5rem 0.65rem',
                        borderRadius: '0.5rem',
                        backgroundColor: createStoreForm.store_theme === t.id ? 'var(--primary-glow)' : 'var(--bg-deep)',
                        border: createStoreForm.store_theme === t.id ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                        color: 'var(--text-primary)',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        justifyContent: 'flex-start',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', padding: '2px 3px', borderRadius: '5px', backgroundColor: t.bgDeep, border: `1px solid ${edge}`, flexShrink: 0 }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: t.bgCard, border: `1px solid ${edge}` }} />
                        <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: t.primary }} />
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
                    </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
                <button
                  type="button"
                  disabled={createStoreLoading}
                  onClick={() => { if (!createStoreLoading) setShowCreateStoreModal(false); }}
                  style={{ flex: 1, padding: '0.75rem', borderRadius: '0.65rem', backgroundColor: 'var(--bg-deep)', border: '1px solid var(--border-light)', color: 'var(--text-primary)', fontWeight: 700, fontSize: '0.85rem', cursor: createStoreLoading ? 'not-allowed' : 'pointer', opacity: createStoreLoading ? 0.6 : 1 }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createStoreLoading || (createStoreSlugStatus !== null && !createStoreSlugStatus.available)}
                  className="btn-portal-primary"
                  style={{ flex: 1.5, padding: '0.75rem', borderRadius: '0.65rem', justifyContent: 'center', fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer', backgroundColor: 'var(--primary)', color: 'var(--on-primary)', border: 'none', boxShadow: '0 4px 12px var(--primary-glow)' }}
                >
                  {createStoreLoading ? 'Membuat Profil...' : 'Buat Katalog Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )
  );
};
