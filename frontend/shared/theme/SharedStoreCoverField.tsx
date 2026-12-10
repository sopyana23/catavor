import React from 'react';
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { visibleImageUrlValue } from '../upload/deferredImageUpload';
import {
  STORE_COVER_POSITIONS,
  normalizeStoreCoverPosition,
  resolveCoverObjectPosition,
  type StoreCoverPosition,
} from './storefrontThemeStudio';

export interface SharedStoreCoverFieldProps {
  formFactor: 'desktop' | 'tablet' | 'mobile';
  coverUrl: string;
  coverPosition?: string;
  logoUrl?: string;
  storeTitle?: string;
  uploading?: boolean;
  inputId: string;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUrlChange: (url: string) => void;
  onPositionChange: (pos: StoreCoverPosition) => void;
  onRemove: () => void;
}

const POSITION_ICONS: Record<StoreCoverPosition, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  top: AlignVerticalJustifyStart,
  center: AlignVerticalJustifyCenter,
  bottom: AlignVerticalJustifyEnd,
};

export const SharedStoreCoverField: React.FC<SharedStoreCoverFieldProps> = ({
  formFactor,
  coverUrl,
  coverPosition,
  logoUrl,
  storeTitle,
  uploading = false,
  inputId,
  onFileSelect,
  onUrlChange,
  onPositionChange,
  onRemove,
}) => {
  const isTouch = formFactor !== 'desktop';
  const cleanCover = (coverUrl || '').trim();
  const normalizedPos = normalizeStoreCoverPosition(coverPosition);
  const objectPosition = resolveCoverObjectPosition(normalizedPos);
  const displayTitle = (storeTitle || '').trim() || 'Nama Katalog Anda';
  const initials =
    displayTitle
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'CT';

  return (
    <div
      data-store-cover-field="true"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <label
          htmlFor={inputId}
          className="form-label"
          style={{
            marginBottom: 0,
            fontSize: formFactor === 'tablet' ? '0.85rem' : undefined,
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}
        >
          Foto Sampul Etalase (Opsional)
        </label>
        <p
          style={{
            margin: 0,
            fontSize: '0.74rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.45,
          }}
        >
          Tampil di bagian atas etalase publik dengan gaya Overlap Cover. Disarankan foto landscape rasio 3:1 (mis. 1500x500px, maks. 5MB).
        </p>
      </div>

      {/* Live Overlap Cover Preview */}
      {cleanCover ? (
        <div
          data-cover-preview-card="true"
          style={{
            borderRadius: '0.75rem',
            border: '1px solid var(--border-light)',
            backgroundColor: 'var(--bg-card)',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: formFactor === 'mobile' ? '16 / 6' : '16 / 5',
              maxHeight: formFactor === 'mobile' ? '132px' : '168px',
              backgroundColor: 'var(--bg-deep)',
              overflow: 'hidden',
            }}
          >
            <img
              src={cleanCover}
              alt={`Sampul ${displayTitle}`}
              data-cover-preview-img="true"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition,
                display: 'block',
                transition: 'object-position 0.2s ease',
              }}
            />
            <span
              style={{
                position: 'absolute',
                top: '0.5rem',
                right: '0.5rem',
                fontSize: '0.65rem',
                fontWeight: 700,
                padding: '0.2rem 0.5rem',
                borderRadius: '999px',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-light)',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.14)',
              }}
            >
              Fokus: {STORE_COVER_POSITIONS.find((p) => p.id === normalizedPos)?.label || 'Tengah'}
            </span>
          </div>

          {/* Mini Overlap Avatar + Title Row on solid --bg-card */}
          <div
            style={{
              padding: '0 0.9rem 0.85rem 0.9rem',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
              backgroundColor: 'var(--bg-card)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.65rem', minWidth: 0, flex: 1 }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  marginTop: '-22px',
                  position: 'relative',
                  zIndex: 2,
                  borderRadius: '0.65rem',
                  backgroundColor: 'var(--bg-card)',
                  border: '3px solid var(--bg-card)',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.14)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: 'var(--primary)',
                }}
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={displayTitle}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  initials
                )}
              </div>
              <div style={{ minWidth: 0, paddingTop: '0.35rem' }}>
                <div
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {displayTitle}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  Teks etalase tetap di area solid agar kontras terjaga
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onRemove}
              data-cover-remove-btn="true"
              style={{
                minHeight: isTouch ? '44px' : '36px',
                padding: '0.35rem 0.72rem',
                fontSize: '0.74rem',
                fontWeight: 700,
                borderRadius: '0.45rem',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: 'var(--status-danger-text, #b91c1c)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Trash2 size={13} strokeWidth={1.75} />
              <span>Hapus Sampul</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: '0.9rem 1rem',
            borderRadius: '0.7rem',
            border: '1px dashed var(--border-light)',
            backgroundColor: 'var(--bg-deep)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.7rem',
            color: 'var(--text-secondary)',
            fontSize: '0.76rem',
          }}
        >
          <ImagePlus size={18} strokeWidth={1.75} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <span>Belum ada foto sampul. Etalase tetap tampil bersih menggunakan kanvas dan warna tema pilihan Anda.</span>
        </div>
      )}

      {/* Focal Point Picker */}
      {cleanCover && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Titik Fokus Pemotongan Foto
          </span>
          <div
            role="group"
            aria-label="Titik fokus foto sampul"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '0.45rem',
            }}
          >
            {STORE_COVER_POSITIONS.map((opt) => {
              const active = normalizedPos === opt.id;
              const Icon = POSITION_ICONS[opt.id];
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  data-cover-pos-btn={opt.id}
                  onClick={() => onPositionChange(opt.id)}
                  style={{
                    minHeight: isTouch ? '44px' : '36px',
                    padding: '0.4rem 0.6rem',
                    borderRadius: '0.5rem',
                    border: active ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? 'var(--on-primary, #ffffff)' : 'var(--text-primary)',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Icon size={14} strokeWidth={1.75} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload File Trigger */}
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <input
          type="file"
          accept="image/*"
          onChange={onFileSelect}
          disabled={uploading}
          style={{ display: 'none' }}
          id={inputId}
        />
        <label
          htmlFor={inputId}
          className="btn-secondary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            cursor: uploading ? 'not-allowed' : 'pointer',
            minHeight: isTouch ? '44px' : '38px',
            padding: formFactor === 'mobile' ? '0.65rem 1rem' : '0.6rem 1.2rem',
            fontSize: formFactor === 'mobile' ? '0.82rem' : '0.84rem',
            fontWeight: 700,
            width: formFactor === 'mobile' ? '100%' : 'auto',
            borderRadius: '0.5rem',
            backgroundColor: formFactor === 'tablet' ? 'var(--bg-card)' : undefined,
            border: formFactor === 'tablet' ? '1px solid var(--border-light)' : undefined,
            color: formFactor === 'tablet' ? 'var(--text-primary)' : undefined,
            opacity: uploading ? 0.65 : 1,
          }}
        >
          <ImagePlus size={15} strokeWidth={1.75} style={{ color: 'var(--primary)' }} />
          <span>{uploading ? 'Memproses...' : cleanCover ? 'Ganti Foto Sampul' : 'Pilih Foto Sampul dari Perangkat'}</span>
        </label>
      </div>

      {/* Direct URL Fallback */}
      <input
        type="text"
        aria-label="Tautan URL gambar sampul toko"
        className={formFactor === 'tablet' ? undefined : 'form-input'}
        placeholder="Atau tempel URL gambar sampul langsung..."
        value={visibleImageUrlValue(coverUrl)}
        onChange={(e) => onUrlChange(e.target.value)}
        style={
          formFactor === 'tablet'
            ? {
                width: '100%',
                minHeight: '44px',
                padding: '0.75rem',
                borderRadius: '0.5rem',
                backgroundColor: 'var(--bg-deep)',
                border: '1px solid var(--border-light)',
                color: 'var(--text-primary)',
                fontSize: '0.88rem',
                boxSizing: 'border-box',
              }
            : formFactor === 'mobile'
              ? { fontSize: '0.82rem', minHeight: '44px' }
              : undefined
        }
      />
    </div>
  );
};
