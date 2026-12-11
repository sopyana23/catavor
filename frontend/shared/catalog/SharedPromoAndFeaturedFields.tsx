import React from 'react';
import { Percent, Star } from 'lucide-react';
import { CatalogFieldError } from './CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from './catalogFieldValidationStyles';
import { formatCatalogPriceInput } from './itemFormValidation';
import { resolveProductPromoDisplay } from './productFocusAndPromo';

export interface SharedPromoAndFeaturedFieldsProps {
  price: number | string;
  compareAtPrice: number | string | null | undefined;
  isFreePrice: boolean;
  isFeatured: boolean;
  compareAtError?: string;
  parseRupiahInput: (raw: string) => number;
  onChangeCompareAtPrice: (nextVal: number | '') => void;
  onToggleFeatured: (nextFeatured: boolean) => void;
  compact?: boolean;
}

/**
 * Shared promo compare-at price + featured priority controls rendered across
 * Desktop, Tablet, and Mobile product create/edit forms.
 */
export const SharedPromoAndFeaturedFields: React.FC<SharedPromoAndFeaturedFieldsProps> = ({
  price,
  compareAtPrice,
  isFreePrice,
  isFeatured,
  compareAtError,
  parseRupiahInput,
  onChangeCompareAtPrice,
  onToggleFeatured,
  compact = false,
}) => {
  const promo = resolveProductPromoDisplay(isFreePrice ? 0 : price, compareAtPrice);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: compact ? '1fr' : 'repeat(2, minmax(0, 1fr))',
        gap: compact ? '0.65rem' : '0.85rem',
        alignItems: 'start',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Harga Coret (Promo) */}
      <div className="form-group" data-field-key="compare_at_price" style={{ marginBottom: 0, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem',
            marginBottom: '0.35rem',
            flexWrap: 'wrap',
          }}
        >
          <label
            className="form-label"
            style={{
              fontWeight: 700,
              fontSize: compact ? '0.78rem' : '0.82rem',
              color: 'var(--text-primary)',
              margin: 0,
            }}
          >
            Harga Coret / Promo (Opsional)
          </label>
          {promo.hasDiscount && !isFreePrice && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
                padding: '0.12rem 0.45rem',
                borderRadius: '999px',
                fontSize: '0.68rem',
                fontWeight: 800,
                backgroundColor: 'rgba(220, 38, 38, 0.12)',
                color: '#b91c1c',
                border: '1px solid rgba(220, 38, 38, 0.25)',
              }}
            >
              <Percent size={10} />
              <span>Hemat {promo.discountPercent}%</span>
            </span>
          )}
        </div>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <span
            style={{
              position: 'absolute',
              left: '0.85rem',
              fontSize: compact ? '0.82rem' : '0.86rem',
              fontWeight: 700,
              color: 'var(--text-secondary)',
              pointerEvents: 'none',
            }}
          >
            Rp
          </span>
          <input
            type="text"
            inputMode="numeric"
            aria-label="Harga Coret Promo"
            className="form-input"
            disabled={isFreePrice}
            placeholder={isFreePrice ? 'Tidak aktif untuk item Gratis' : 'Contoh: 120.000'}
            value={
              isFreePrice || !compareAtPrice || Number(compareAtPrice) <= 0
                ? ''
                : formatCatalogPriceInput(compareAtPrice, false)
            }
            onChange={(e) => {
              if (isFreePrice) return;
              const rawDigits = e.target.value.replace(/\D/g, '');
              if (!rawDigits) {
                onChangeCompareAtPrice('');
                return;
              }
              const parsed = parseRupiahInput(e.target.value);
              onChangeCompareAtPrice(parsed > 0 ? parsed : '');
            }}
            style={{
              width: '100%',
              minHeight: compact ? '44px' : '42px',
              paddingLeft: '2.4rem',
              fontWeight: 600,
              fontSize: compact ? '0.84rem' : '0.88rem',
              opacity: isFreePrice ? 0.65 : 1,
              boxSizing: 'border-box',
              ...(!isFreePrice ? catalogInvalidInputStyle(compareAtError) : undefined),
            }}
          />
        </div>
        {!compareAtError && (
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.28rem', lineHeight: 1.35 }}>
            Harus lebih tinggi dari harga jual aktif agar tampil sebagai harga coret &amp; persentase diskon.
          </div>
        )}
        <CatalogFieldError message={!isFreePrice ? compareAtError : undefined} />
      </div>

      {/* Item Unggulan Toggle */}
      <div className="form-group" style={{ marginBottom: 0, minWidth: 0 }}>
        <label
          className="form-label"
          style={{
            fontWeight: 700,
            fontSize: compact ? '0.78rem' : '0.82rem',
            color: 'var(--text-primary)',
            marginBottom: '0.35rem',
            display: 'block',
          }}
        >
          Prioritas Tampilan Katalog
        </label>
        <button
          type="button"
          role="switch"
          aria-checked={isFeatured}
          onClick={() => onToggleFeatured(!isFeatured)}
          style={{
            width: '100%',
            minHeight: compact ? '46px' : '42px',
            padding: '0.5rem 0.75rem',
            borderRadius: '0.55rem',
            border: isFeatured ? '1.5px solid var(--primary)' : '1px solid var(--border-light)',
            backgroundColor: isFeatured ? 'var(--primary-glow)' : 'var(--bg-deep)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            cursor: 'pointer',
            textAlign: 'left',
            boxSizing: 'border-box',
            transition: 'all 0.15s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
            <Star
              size={16}
              fill={isFeatured ? 'currentColor' : 'none'}
              style={{ color: isFeatured ? 'var(--primary-strong, var(--primary))' : 'var(--text-muted)', flexShrink: 0 }}
            />
            <span style={{ fontSize: compact ? '0.78rem' : '0.82rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Jadikan Item Unggulan
            </span>
          </div>
          <span
            aria-hidden="true"
            style={{
              width: '36px',
              height: '20px',
              borderRadius: '999px',
              backgroundColor: isFeatured ? 'var(--primary)' : 'rgba(148, 163, 184, 0.4)',
              position: 'relative',
              flexShrink: 0,
              transition: 'background-color 0.15s ease',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '2px',
                left: isFeatured ? '18px' : '2px',
                width: '16px',
                height: '16px',
                borderRadius: '999px',
                backgroundColor: '#ffffff',
                boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                transition: 'left 0.15s ease',
              }}
            />
          </span>
        </button>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.28rem', lineHeight: 1.35 }}>
          Ditampilkan di urutan teratas katalog dengan lencana Unggulan.
        </div>
      </div>
    </div>
  );
};
