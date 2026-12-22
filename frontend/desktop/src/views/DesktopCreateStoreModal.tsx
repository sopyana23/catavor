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
  /** Render inside StoreChooserModal as Pane 1 (single modal, zero stacked backdrop). */
  embedded?: boolean;
  formId?: string;
  titleId?: string;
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
  setShowCreateStoreModal,
  embedded = false,
  formId = 'desktop-create-store-form',
  titleId = 'desktop-create-store-title',
}) => {
  const { adminDataTheme } = useMerchantAdminTheme(false);
  const adminTheme = getStoreChooserAdminTheme(adminDataTheme);
  const slugUnavailable = createStoreSlugStatus !== null && !createStoreSlugStatus.available;

  const innerContent = (
    <>
      <div
        data-create-store-header="true"
        style={{
          padding: '1.15rem 1.75rem',
          borderBottom: `1px solid ${adminTheme.borderLight}`,
          backgroundColor: adminTheme.headerBg,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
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
              backgroundImage: adminTheme.headerGradient,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: `0 4px 14px ${adminTheme.primaryGlow}`,
              flexShrink: 0,
            }}
          >
            <Store size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h3
              id={titleId}
              style={{
                fontSize: '1.08rem',
                fontWeight: 800,
                color: adminTheme.textPrimary,
                margin: 0,
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              Buat Profil Katalog Baru
            </h3>
            <p style={{ margin: 0, fontSize: '0.76rem', color: adminTheme.textMuted }}>
              Tambah katalog untuk lini produk, brand, atau jasa baru di akun Anda
            </p>
          </div>
        </div>

        {!embedded && (
          <button
            type="button"
            aria-label="Tutup modal"
            disabled={createStoreLoading}
            onClick={() => { if (!createStoreLoading) setShowCreateStoreModal(false); }}
            style={{
              background: adminTheme.bgDeep,
              border: `1px solid ${adminTheme.borderLight}`,
              color: adminTheme.textSecondary,
              width: '36px',
              height: '36px',
              borderRadius: '50%',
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
          overflowY: 'auto',
          padding: '1.35rem 1.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.15rem',
          backgroundColor: adminTheme.bgDeep,
        }}
      >
        {createStoreError && (
          <div
            role="alert"
            aria-live="assertive"
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '0.65rem',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))',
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
              setCreateStoreForm((prev: any) => ({
                ...prev,
                store_name: name,
                store_slug: shouldSyncSlug ? autoSlug : prev.store_slug,
              }));
              if (createStoreFieldErrors.store_name || (shouldSyncSlug && createStoreFieldErrors.store_slug)) {
                setCreateStoreFieldErrors((prev: any) => ({
                  ...prev,
                  store_name: undefined,
                  ...(shouldSyncSlug ? { store_slug: undefined } : {}),
                }));
              }
              if (shouldSyncSlug) {
                checkCreateStoreSlug(autoSlug);
              }
            }}
            style={{
              width: '100%',
              padding: '0.72rem 0.95rem',
              borderRadius: '0.68rem',
              backgroundColor: adminTheme.bgCard,
              border: `1px solid ${adminTheme.borderLight}`,
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              boxSizing: 'border-box',
              ...catalogInvalidInputStyle(createStoreFieldErrors.store_name),
            }}
          />
          <CatalogFieldError message={createStoreFieldErrors.store_name} />
        </div>

        <div data-field-key="create_store_store_slug">
          <label htmlFor="desktop-create-store-slug" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
            Username Link Katalog (Slug URL) *
          </label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: '0.95rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontSize: '0.84rem', fontWeight: 600, pointerEvents: 'none' }}>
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
                if (createStoreFieldErrors.store_slug) setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_slug: undefined }));
              }}
              style={{
                width: '100%',
                padding: '0.72rem 0.95rem 0.72rem 7.35rem',
                borderRadius: '0.68rem',
                backgroundColor: adminTheme.bgCard,
                border: `1px solid ${createStoreFieldErrors.store_slug ? 'var(--danger)' : createStoreSlugStatus?.available === true ? 'var(--primary)' : createStoreSlugStatus?.available === false ? 'var(--danger)' : adminTheme.borderLight}`,
                color: 'var(--text-primary)',
                fontSize: '0.9rem',
                boxSizing: 'border-box',
                ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug),
              }}
            />
            {createStoreSlugChecking && (
              <span style={{ position: 'absolute', right: '0.95rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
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
            onChange={(e) => setCreateStoreForm((prev: any) => ({ ...prev, store_slogan: e.target.value }))}
            style={{
              width: '100%',
              padding: '0.72rem 0.95rem',
              borderRadius: '0.68rem',
              backgroundColor: adminTheme.bgCard,
              border: `1px solid ${adminTheme.borderLight}`,
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <StoreWhatsAppField
          id="desktop-create-store-whatsapp"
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
          <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '0.45rem' }}>
            Pilihan Tema Visual Katalog
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
            {PUBLIC_PALETTES.map((t) => {
              const active = createStoreForm.store_theme === t.id;
              const edge = t.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  disabled={createStoreLoading}
                  onClick={() => setCreateStoreForm((prev: any) => ({ ...prev, store_theme: t.id }))}
                  style={{
                    minHeight: '42px',
                    padding: '0.48rem 0.65rem',
                    borderRadius: '0.65rem',
                    backgroundColor: active ? 'var(--primary-glow)' : adminTheme.bgCard,
                    border: active ? '1.5px solid var(--primary)' : `1px solid ${adminTheme.borderLight}`,
                    color: 'var(--text-primary)',
                    fontSize: '0.74rem',
                    fontWeight: active ? 700 : 600,
                    cursor: createStoreLoading ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    justifyContent: 'space-between',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.42rem', minWidth: 0 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', padding: '2px 3px', borderRadius: '5px', backgroundColor: t.bgDeep, border: `1px solid ${edge}`, flexShrink: 0 }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: t.bgCard, border: `1px solid ${edge}` }} />
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: t.primary }} />
                    </span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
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
          padding: '1rem 1.75rem',
          borderTop: `1px solid ${adminTheme.borderLight}`,
          backgroundColor: adminTheme.headerBg,
          boxShadow: adminTheme.isLight ? '0 -2px 10px rgba(0, 0, 0, 0.03)' : 'none',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          disabled={createStoreLoading}
          onClick={() => { if (!createStoreLoading) setShowCreateStoreModal(false); }}
          style={{
            minWidth: '108px',
            padding: '0.68rem 1.25rem',
            borderRadius: '0.68rem',
            backgroundColor: adminTheme.bgCard,
            border: `1px solid ${adminTheme.borderLight}`,
            color: 'var(--text-primary)',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: createStoreLoading ? 'not-allowed' : 'pointer',
            opacity: createStoreLoading ? 0.6 : 1,
          }}
        >
          Batal
        </button>
        <button
          type="submit"
          form={formId}
          disabled={createStoreLoading || createStoreSlugChecking || slugUnavailable}
          className="btn-portal-primary"
          style={{
            padding: '0.68rem 1.45rem',
            borderRadius: '0.68rem',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '0.85rem',
            cursor: createStoreLoading || createStoreSlugChecking || slugUnavailable ? 'not-allowed' : 'pointer',
            backgroundColor: '#1d4ed8',
            backgroundImage: adminTheme.headerGradient,
            color: '#ffffff',
            border: 'none',
            boxShadow: `0 4px 14px ${adminTheme.primaryGlow}`,
          }}
        >
          {createStoreLoading ? 'Membuat Profil...' : 'Buat Katalog Sekarang'}
        </button>
      </div>
    </>
  );

  if (embedded) {
    return (
      <div
        data-create-store-pane="true"
        data-create-store-theme={adminTheme.themeId}
        style={{
          ...(adminTheme.cssVars as React.CSSProperties),
          fontFamily: adminTheme.fontFamily,
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          height: '100%',
          backgroundColor: adminTheme.bgDeep,
        }}
      >
        {innerContent}
      </div>
    );
  }

  return (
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
        backgroundColor: adminTheme.isLight ? 'rgba(15, 23, 42, 0.45)' : 'rgba(5, 10, 24, 0.86)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        zIndex: 100005,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
        fontFamily: adminTheme.fontFamily,
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-create-store-pane="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderRadius: '1.4rem',
          border: `1px solid ${adminTheme.borderLight}`,
          backgroundColor: adminTheme.bgCard,
          color: adminTheme.textPrimary,
          boxShadow: adminTheme.isLight
            ? '0 25px 70px rgba(0, 0, 0, 0.14)'
            : '0 25px 70px rgba(0, 0, 0, 0.6)',
        }}
      >
        {innerContent}
      </div>
    </div>
  );
};
