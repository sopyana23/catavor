import React from 'react';
import { Check, Plus, X } from 'lucide-react';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { deriveAutoStoreSlug } from '../../../shared/validation/commonFormValidation';
import { StoreWhatsAppField } from '../../../shared/whatsapp/StoreWhatsAppField';
import type { ReusableStoreWhatsApp } from '../../../shared/whatsapp/quickStoreWhatsApp';
import { getStoreChooserAdminTheme } from '../../../shared/theme/storeChooserTheme';
import { PUBLIC_PALETTES } from '../../../shared/theme/storefrontThemeStudio';

export interface MobileCreateStoreSheetProps {
  titleId: string;
  formId: string;
  idPrefix: string;
  merchantAdminDataTheme?: string | null;
  isSheetDragging: boolean;
  sheetDragY: number;
  handleSheetDragStart: (clientY: number) => void;
  handleSheetDragMove: (clientY: number) => void;
  handleSheetDragEnd: (type: 'create_store') => void;
  onRequestClose: () => void;
  createStoreForm: Record<string, any>;
  setCreateStoreForm: React.Dispatch<React.SetStateAction<any>>;
  createStoreFieldErrors: Record<string, string | undefined>;
  setCreateStoreFieldErrors: React.Dispatch<React.SetStateAction<any>>;
  createStoreError: string | null;
  createStoreLoading: boolean;
  createStoreSlugChecking: boolean;
  createStoreSlugStatus: { available: boolean; message?: string } | null;
  checkCreateStoreSlug: (slug: string) => void;
  handleCreateStoreSubmit: (e: React.FormEvent) => void;
  reusableStoreWA?: ReusableStoreWhatsApp | null;
}

export const MobileCreateStoreSheet: React.FC<MobileCreateStoreSheetProps> = ({
  titleId,
  formId,
  idPrefix,
  merchantAdminDataTheme,
  isSheetDragging,
  sheetDragY,
  handleSheetDragStart,
  handleSheetDragMove,
  handleSheetDragEnd,
  onRequestClose,
  createStoreForm,
  setCreateStoreForm,
  createStoreFieldErrors,
  setCreateStoreFieldErrors,
  createStoreError,
  createStoreLoading,
  createStoreSlugChecking,
  createStoreSlugStatus,
  checkCreateStoreSlug,
  handleCreateStoreSubmit,
  reusableStoreWA,
}) => {
  const createAdminTheme = getStoreChooserAdminTheme(merchantAdminDataTheme);
  const slugUnavailable = createStoreSlugStatus !== null && !createStoreSlugStatus.available;

  const startTouchDrag = (e: React.TouchEvent) => {
    if (!createStoreLoading && e.touches[0]) {
      handleSheetDragStart(e.touches[0].clientY);
    }
  };
  const moveTouchDrag = (e: React.TouchEvent) => {
    if (!createStoreLoading && e.touches[0]) {
      handleSheetDragMove(e.touches[0].clientY);
    }
  };
  const endDrag = () => handleSheetDragEnd('create_store');
  const startMouseDrag = (e: React.MouseEvent) => {
    if (!createStoreLoading) handleSheetDragStart(e.clientY);
  };
  const moveMouseDrag = (e: React.MouseEvent) => {
    if (!createStoreLoading) handleSheetDragMove(e.clientY);
  };

  return (
    <div
      data-theme={createAdminTheme.themeId}
      data-create-store-theme={createAdminTheme.themeId}
      className="bottom-sheet-backdrop"
      style={{
        ...(createAdminTheme.cssVars as React.CSSProperties),
        fontFamily: createAdminTheme.fontFamily,
        zIndex: 100005,
        backgroundColor: createAdminTheme.isLight ? 'rgba(15, 23, 42, 0.52)' : 'rgba(5, 10, 24, 0.78)',
      }}
      onClick={() => {
        if (!createStoreLoading) onRequestClose();
      }}
      onTouchMove={moveTouchDrag}
      onTouchEnd={endDrag}
      onMouseMove={moveMouseDrag}
      onMouseUp={endDrag}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-bottom-sheet="true"
        data-create-store-sheet="true"
        className={`bottom-sheet-content ${isSheetDragging ? 'is-dragging' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          overflow: 'visible',
          backgroundColor: 'var(--bg-card)',
          borderTopLeftRadius: '1.5rem',
          borderTopRightRadius: '1.5rem',
          maxHeight: '90dvh',
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          transform: `translate3d(0, ${sheetDragY}px, 0)`,
          transition: isSheetDragging ? 'none' : 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          data-sheet-apron="true"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: '-64px',
            height: '66px',
            backgroundColor: 'var(--bg-card)',
            pointerEvents: 'none',
          }}
        />

        {/* Drag Handle + Clean Header (zero X button per mobile sheet standard) */}
        <div
          style={{
            touchAction: 'none',
            borderTopLeftRadius: '1.5rem',
            borderTopRightRadius: '1.5rem',
            backgroundColor: 'var(--bg-card)',
            borderBottom: '1px solid var(--border-light)',
            padding: '0.5rem 1.15rem 0.75rem',
            flexShrink: 0,
          }}
          onTouchStart={startTouchDrag}
          onTouchMove={moveTouchDrag}
          onTouchEnd={endDrag}
          onMouseDown={startMouseDrag}
          onMouseMove={moveMouseDrag}
          onMouseUp={endDrag}
        >
          <div className="bottom-sheet-handle-bar" style={{ touchAction: 'none', paddingBottom: '0.45rem' }}>
            <div className="bottom-sheet-handle" />
          </div>
          <div className="bottom-sheet-title-box" style={{ touchAction: 'none', display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <Plus size={18} style={{ color: 'var(--primary-strong, var(--primary))', flexShrink: 0 }} />
            <h3 id={titleId} className="bottom-sheet-title" style={{ margin: 0, color: 'var(--text-primary)' }}>
              Buat Profil Katalog Baru
            </h3>
          </div>
        </div>

        {createStoreError && (
          <div
            role="alert"
            aria-live="assertive"
            style={{
              margin: '0.75rem 1.15rem 0',
              padding: '0.65rem 0.85rem',
              borderRadius: '0.6rem',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.32)',
              color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))',
              fontSize: '0.76rem',
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {createStoreError}
          </div>
        )}

        {/* Scrollable Form Body */}
        <div
          className="bottom-sheet-scrollable-body"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            padding: '0.85rem 1.15rem',
          }}
        >
          <form id={formId} noValidate onSubmit={handleCreateStoreSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }} data-field-key="create_store_store_name">
              <label
                htmlFor={`${idPrefix}-name`}
                className="form-label"
                style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem', display: 'block' }}
              >
                Nama Katalog / Brand / Usaha *
              </label>
              <input
                id={`${idPrefix}-name`}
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
                    store_slug: nextSlug,
                  }));
                  if (createStoreFieldErrors.store_name || createStoreFieldErrors.store_slug) {
                    setCreateStoreFieldErrors((prev: any) => ({ ...prev, store_name: undefined, store_slug: undefined }));
                  }
                  if (shouldAutoUpdateSlug) checkCreateStoreSlug(nextSlug);
                }}
                style={{
                  minHeight: '46px',
                  fontSize: '0.86rem',
                  padding: '0.68rem 0.85rem',
                  borderRadius: '0.6rem',
                  ...catalogInvalidInputStyle(createStoreFieldErrors.store_name),
                }}
              />
              <CatalogFieldError message={createStoreFieldErrors.store_name} />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }} data-field-key="create_store_store_slug">
              <label
                htmlFor={`${idPrefix}-slug`}
                className="form-label"
                style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem', display: 'block' }}
              >
                Link / URL Katalog *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id={`${idPrefix}-slug`}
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
                    minHeight: '46px',
                    fontSize: '0.86rem',
                    padding: '0.68rem 0.85rem',
                    borderRadius: '0.6rem',
                    borderColor: createStoreFieldErrors.store_slug
                      ? 'var(--danger)'
                      : createStoreSlugStatus?.available === true
                        ? 'var(--primary)'
                        : createStoreSlugStatus?.available === false
                          ? 'var(--danger)'
                          : undefined,
                    ...catalogInvalidInputStyle(createStoreFieldErrors.store_slug),
                  }}
                />
              </div>
              <CatalogFieldError message={createStoreFieldErrors.store_slug} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.3rem', fontSize: '0.7rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>
                  catavor.com/<strong>{createStoreForm.store_slug || 'nama-katalog'}</strong>
                </span>
                {createStoreSlugChecking && <span style={{ color: 'var(--text-secondary)' }}>Mengecek...</span>}
                {!createStoreSlugChecking && createStoreSlugStatus?.available === true && (
                  <span style={{ color: 'var(--status-success-text, var(--status-open-text, #047857))', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                    <Check size={11} />
                    <span>Tersedia</span>
                  </span>
                )}
                {!createStoreSlugChecking && createStoreSlugStatus?.available === false && (
                  <span style={{ color: 'var(--status-danger-text, var(--status-closed-text, #b91c1c))', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                    <X size={11} />
                    <span>Sudah dipakai</span>
                  </span>
                )}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label
                htmlFor={`${idPrefix}-slogan`}
                className="form-label"
                style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.3rem', display: 'block' }}
              >
                Slogan / Deskripsi Singkat
              </label>
              <input
                id={`${idPrefix}-slogan`}
                type="text"
                className="form-input"
                placeholder="Contoh: Jasa Pemotretan & Event Kreatif"
                value={createStoreForm.store_slogan}
                onChange={(e) => setCreateStoreForm((prev: any) => ({ ...prev, store_slogan: e.target.value }))}
                style={{ minHeight: '46px', fontSize: '0.86rem', padding: '0.68rem 0.85rem', borderRadius: '0.6rem' }}
              />
            </div>

            <StoreWhatsAppField
              id={`${idPrefix}-whatsapp`}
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
              reuseSuggestion={reusableStoreWA}
            />

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.35rem', display: 'block' }}>
                Tema Warna Tampilan
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
                {PUBLIC_PALETTES.map((tm) => {
                  const active = createStoreForm.store_theme === tm.id;
                  const edge = tm.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
                  return (
                    <button
                      key={tm.id}
                      type="button"
                      aria-pressed={active}
                      disabled={createStoreLoading}
                      onClick={() => setCreateStoreForm((prev: any) => ({ ...prev, store_theme: tm.id }))}
                      style={{
                        minHeight: '44px',
                        padding: '0.45rem 0.55rem',
                        borderRadius: '0.5rem',
                        border: active ? '2px solid var(--primary)' : '1px solid var(--border-light)',
                        backgroundColor: active ? 'var(--primary-glow)' : 'var(--bg-deep)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        cursor: createStoreLoading ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s ease',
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

        {/* Sticky Footer (never use .bottom-sheet-sticky-footer class; explicit safe-area floor >= 20px) */}
        <div
          data-sheet-footer="true"
          style={{
            padding: '0.8rem 1.15rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
            borderTop: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            gap: '0.65rem',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={() => { if (!createStoreLoading) onRequestClose(); }}
            disabled={createStoreLoading}
            style={{
              flex: 1,
              minHeight: '46px',
              padding: '0.75rem',
              borderRadius: '0.75rem',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: createStoreLoading ? 'not-allowed' : 'pointer',
            }}
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            className="btn-primary"
            disabled={createStoreLoading || createStoreSlugChecking || slugUnavailable}
            style={{
              flex: 2,
              minHeight: '46px',
              padding: '0.75rem',
              borderRadius: '0.75rem',
              fontSize: '0.84rem',
              fontWeight: 800,
              cursor: createStoreLoading || createStoreSlugChecking || slugUnavailable ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 14px var(--primary-glow)',
            }}
          >
            {createStoreLoading ? 'Membuat Profil...' : 'Buat Katalog & Buka'}
          </button>
        </div>
      </div>
    </div>
  );
};

