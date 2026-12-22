import React from 'react';
import { AlertCircle, Check, Plus, Store as StoreIcon, X } from 'lucide-react';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { deriveAutoStoreSlug } from '../../../shared/validation/commonFormValidation';
import { StoreWhatsAppField } from '../../../shared/whatsapp/StoreWhatsAppField';
import type { ReusableStoreWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { getStoreChooserAdminTheme } from '../../../shared/theme/storeChooserTheme';
import { PUBLIC_PALETTES } from '../../../shared/theme/storefrontThemeStudio';

export interface TabletCreateStoreModalProps {
  adminDataTheme?: string | null;
  titleId?: string;
  formId?: string;
  createStoreError: string | null;
  createStoreFieldErrors: Record<string, string | undefined>;
  createStoreForm: Record<string, any>;
  createStoreLoading: boolean;
  createStoreSlugChecking: boolean;
  createStoreSlugStatus: { available: boolean; message?: string } | null;
  handleCloseCreateStoreModal: () => void;
  handleCreateStoreSubmit: (e: React.FormEvent) => void;
  setCreateStoreFieldErrors: React.Dispatch<React.SetStateAction<any>>;
  setCreateStoreForm: React.Dispatch<React.SetStateAction<any>>;
  reusableStoreWA?: ReusableStoreWhatsApp | null;
  /** Render inside StoreChooserModal as Pane 1 (single modal, zero stacked backdrop). */
  embedded?: boolean;
}

export const TabletCreateStoreModal: React.FC<TabletCreateStoreModalProps> = ({
  adminDataTheme,
  titleId = 'tablet-create-store-title',
  formId = 'tablet-create-store-form',
  createStoreError,
  createStoreFieldErrors,
  createStoreForm,
  createStoreLoading,
  createStoreSlugChecking,
  createStoreSlugStatus,
  handleCloseCreateStoreModal,
  handleCreateStoreSubmit,
  setCreateStoreFieldErrors,
  setCreateStoreForm,
  reusableStoreWA,
  embedded = false,
}) => {
  const createAdminTheme = getStoreChooserAdminTheme(adminDataTheme);
  const slugUnavailable = createStoreSlugStatus !== null && !createStoreSlugStatus.available;

  const innerContent = (
    <>
      <div
        data-create-store-header="true"
        style={{
          padding: '1.15rem 1.5rem',
          borderBottom: `1px solid ${createAdminTheme.borderLight}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          backgroundColor: createAdminTheme.headerBg,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', minWidth: 0 }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#1d4ed8',
              backgroundImage: createAdminTheme.headerGradient,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0 4px 14px ${createAdminTheme.primaryGlow}`,
              flexShrink: 0,
            }}
          >
            <StoreIcon size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h3
              id={titleId}
              style={{
                margin: 0,
                fontSize: '1.06rem',
                fontWeight: 800,
                color: createAdminTheme.textPrimary,
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              Buat Profil Katalog Baru
            </h3>
            <span style={{ fontSize: '0.76rem', color: createAdminTheme.textMuted }}>
              Tambahkan etalase bisnis baru di bawah akun Anda
            </span>
          </div>
        </div>

        {!embedded && (
          <button
            type="button"
            aria-label="Tutup dialog buat profil katalog"
            disabled={createStoreLoading}
            onClick={() => handleCloseCreateStoreModal()}
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              border: `1px solid ${createAdminTheme.borderLight}`,
              backgroundColor: createAdminTheme.bgCard,
              color: createAdminTheme.textSecondary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: createStoreLoading ? 'not-allowed' : 'pointer',
              opacity: createStoreLoading ? 0.5 : 1,
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      <form
        id={formId}
        noValidate
        onSubmit={handleCreateStoreSubmit}
        className="catavor-modal-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          padding: '1.3rem 1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          overflowY: 'auto',
          backgroundColor: createAdminTheme.bgDeep,
        }}
      >
        {createStoreError && (
          <div
            role="alert"
            aria-live="assertive"
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: '0.65rem',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: 'var(--status-danger-text, var(--status-closed-text, #991b1b))',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{createStoreError}</span>
          </div>
        )}

        <div data-field-key="create_store_store_name">
          <label
            htmlFor="tablet-create-store-name"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}
          >
            Nama Katalog / Toko *
          </label>
          <input
            id="tablet-create-store-name"
            type="text"
            aria-invalid={Boolean(createStoreFieldErrors.store_name)}
            value={createStoreForm.store_name}
            onChange={(e) => {
              const nextName = e.target.value;
              setCreateStoreForm((prev: any) => {
                const prevAuto = deriveAutoStoreSlug(prev.store_name || '');
                const shouldAutoUpdateSlug = !prev.store_slug || prev.store_slug === prevAuto;
                const nextSlug = shouldAutoUpdateSlug ? deriveAutoStoreSlug(nextName) : prev.store_slug;
                return { ...prev, store_name: nextName, store_slug: nextSlug };
              });
              if (createStoreFieldErrors.store_name || createStoreFieldErrors.store_slug) {
                setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_name: undefined, store_slug: undefined }));
              }
            }}
            placeholder="Contoh: Catavor Heritage Nursery"
            disabled={createStoreLoading}
            style={{
              width: '100%',
              minHeight: '46px',
              padding: '0.65rem 0.9rem',
              borderRadius: '0.7rem',
              backgroundColor: createAdminTheme.bgCard,
              border: `1px solid ${createAdminTheme.borderLight}`,
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              boxSizing: 'border-box',
              ...catalogInvalidInputStyle(createStoreFieldErrors.store_name),
            }}
          />
          <CatalogFieldError message={createStoreFieldErrors.store_name} />
        </div>

        <div data-field-key="create_store_store_slug">
          <label
            htmlFor="tablet-create-store-slug"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}
          >
            Link Username Katalog (Slug) *
          </label>
          <input
            id="tablet-create-store-slug"
            type="text"
            aria-invalid={Boolean(createStoreFieldErrors.store_slug)}
            value={createStoreForm.store_slug}
            onChange={(e) => {
              setCreateStoreForm((prev: any) => ({ ...prev, store_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }));
              if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_slug: undefined }));
            }}
            placeholder="contoh: nursery-jakarta"
            disabled={createStoreLoading}
            style={{
              width: '100%',
              minHeight: '46px',
              padding: '0.65rem 0.9rem',
              borderRadius: '0.7rem',
              backgroundColor: createAdminTheme.bgCard,
              border: `1px solid ${createAdminTheme.borderLight}`,
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              boxSizing: 'border-box',
              ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug),
            }}
          />
          <CatalogFieldError message={createStoreFieldErrors.store_slug} />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              marginTop: '0.4rem',
              padding: '0.38rem 0.68rem',
              borderRadius: '0.55rem',
              backgroundColor: createAdminTheme.isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${createAdminTheme.borderLight}`,
              fontSize: '0.73rem',
            }}
          >
            <span style={{ color: 'var(--text-secondary)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              catavor.com/<strong style={{ color: 'var(--text-primary)' }}>{createStoreForm.store_slug || 'nama-katalog'}</strong>
            </span>
            {createStoreSlugChecking && <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>Memeriksa...</span>}
            {!createStoreSlugChecking && createStoreSlugStatus && (
              <span
                style={{
                  fontWeight: 700,
                  color: createStoreSlugStatus.available
                    ? 'var(--status-success-text, var(--status-open-text, #047857))'
                    : 'var(--status-danger-text, var(--status-closed-text, #b91c1c))',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  flexShrink: 0,
                }}
              >
                {createStoreSlugStatus.available ? <Check size={12} strokeWidth={2.5} /> : <X size={12} strokeWidth={2.5} />}
                <span>{createStoreSlugStatus.available ? 'Tersedia' : 'Sudah dipakai'}</span>
              </span>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="tablet-create-store-slogan"
            style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-primary)' }}
          >
            Slogan Katalog (Opsional)
          </label>
          <input
            id="tablet-create-store-slogan"
            type="text"
            value={createStoreForm.store_slogan || ''}
            onChange={(e: any) => setCreateStoreForm((prev: any) => ({ ...prev, store_slogan: e.target.value }))}
            placeholder="Contoh: Koleksi produk pilihan dan layanan terpercaya"
            disabled={createStoreLoading}
            style={{
              width: '100%',
              minHeight: '46px',
              padding: '0.65rem 0.9rem',
              borderRadius: '0.7rem',
              backgroundColor: createAdminTheme.bgCard,
              border: `1px solid ${createAdminTheme.borderLight}`,
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <StoreWhatsAppField
          id="tablet-create-store-whatsapp"
          dataFieldKey="create_store_whatsapp_number"
          surface="themed"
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
          reuseSuggestion={reusableStoreWA}
        />

        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem', color: 'var(--text-primary)' }}>
            Tema Visual Etalase
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
            {PUBLIC_PALETTES.map((th) => {
              const active = (createStoreForm.store_theme || 'navy') === th.id;
              const edge = th.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
              return (
                <button
                  key={th.id}
                  type="button"
                  aria-pressed={active}
                  disabled={createStoreLoading}
                  onClick={() => setCreateStoreForm((prev: any) => ({ ...prev, store_theme: th.id }))}
                  style={{
                    minHeight: '44px',
                    padding: '0.48rem 0.65rem',
                    borderRadius: '0.68rem',
                    border: active ? '1.5px solid var(--primary)' : `1px solid ${createAdminTheme.borderLight}`,
                    backgroundColor: active ? 'var(--primary-glow)' : createAdminTheme.bgCard,
                    color: 'var(--text-primary)',
                    fontSize: '0.74rem',
                    fontWeight: active ? 700 : 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                    cursor: createStoreLoading ? 'not-allowed' : 'pointer',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.42rem', minWidth: 0 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', padding: '2px 3px', borderRadius: '5px', backgroundColor: th.bgDeep, border: `1px solid ${edge}`, flexShrink: 0 }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: th.bgCard, border: `1px solid ${edge}` }} />
                      <span style={{ width: '9px', height: '9px', borderRadius: '9999px', backgroundColor: th.primary }} />
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{th.name}</span>
                  </span>
                  {active && <Check size={13} strokeWidth={2.75} style={{ color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }} />}
                </button>
              );
            })}
          </div>
        </div>
      </form>

      <div
        data-create-store-footer="true"
        style={{
          padding: '1rem 1.5rem',
          borderTop: `1px solid ${createAdminTheme.borderLight}`,
          backgroundColor: createAdminTheme.headerBg,
          boxShadow: createAdminTheme.isLight ? '0 -2px 10px rgba(0, 0, 0, 0.03)' : 'none',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={() => handleCloseCreateStoreModal()}
          disabled={createStoreLoading}
          style={{
            minHeight: '44px',
            padding: '0.65rem 1.3rem',
            borderRadius: '0.68rem',
            border: `1px solid ${createAdminTheme.borderLight}`,
            backgroundColor: createAdminTheme.bgCard,
            color: 'var(--text-primary)',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: createStoreLoading ? 'not-allowed' : 'pointer',
          }}
        >
          Batal
        </button>
        <button
          type="submit"
          form={formId}
          disabled={createStoreLoading || createStoreSlugChecking || slugUnavailable}
          style={{
            minHeight: '44px',
            padding: '0.65rem 1.4rem',
            borderRadius: '0.68rem',
            border: 'none',
            backgroundColor: '#1d4ed8',
            backgroundImage: createAdminTheme.headerGradient,
            color: '#ffffff',
            fontSize: '0.85rem',
            fontWeight: 800,
            cursor: createStoreLoading || createStoreSlugChecking || slugUnavailable ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            boxShadow: `0 4px 14px ${createAdminTheme.primaryGlow}`,
          }}
        >
          <Plus size={16} />
          <span>{createStoreLoading ? 'Membuat...' : 'Buat Katalog'}</span>
        </button>
      </div>
    </>
  );

  if (embedded) {
    return (
      <div
        data-create-store-pane="true"
        data-create-store-theme={createAdminTheme.themeId}
        style={{
          ...(createAdminTheme.cssVars as React.CSSProperties),
          fontFamily: createAdminTheme.fontFamily,
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          height: '100%',
          backgroundColor: createAdminTheme.bgDeep,
        }}
      >
        {innerContent}
      </div>
    );
  }

  return (
    <div
      data-theme={createAdminTheme.themeId}
      data-create-store-theme={createAdminTheme.themeId}
      style={{
        ...(createAdminTheme.cssVars as React.CSSProperties),
        position: 'fixed',
        inset: 0,
        backgroundColor: createAdminTheme.isLight ? 'rgba(15, 23, 42, 0.48)' : 'rgba(5, 10, 24, 0.86)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        fontFamily: createAdminTheme.fontFamily,
        zIndex: 100005,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        animation: 'fadeIn 0.2s ease-out',
      }}
      onClick={() => handleCloseCreateStoreModal()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-create-store-pane="true"
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-light)',
          borderRadius: '1.35rem',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.45)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {innerContent}
      </div>
    </div>
  );
};
