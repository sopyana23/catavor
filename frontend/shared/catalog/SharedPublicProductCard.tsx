import React, { useState } from 'react';
import { Archive, ArrowRight, Compass, Star, Tag } from 'lucide-react';
import {
  formatCatalogCardSpecLine,
  getCatalogStatusBadgeTone,
  type CatalogCardItemLike,
} from './catalogCardHelpers';
import { formatPriceWithUnit } from './measurementHelpers';
import {
  isProductFeatured,
  resolvePrimaryImageFocus,
  resolveProductPromoDisplay,
} from './productFocusAndPromo';
import { toProductCardThumbnailUrl } from '../media/productThumbnailUrl';
import './publicProductCard.css';

export interface SharedPublicProductCardProps<T extends CatalogCardItemLike = CatalogCardItemLike> {
  item: T;
  variant: 'catalog' | 'recommendation';
  formatPrice: (price: number) => string;
  onSelect: (item: T) => void;
  actionSlot?: React.ReactNode;
  className?: string;
  fallbackImageUrl?: string;
  headingLevel?: 'h3' | 'h4';
  dataNav?: boolean;
  imagePriority?: 'high' | 'eager' | 'lazy';
}

/**
 * Single-source-of-truth public product card shared across Desktop, Tablet, and Mobile
 * for both primary catalog listings (variant="catalog") and product detail
 * recommendation strips (variant="recommendation").
 */
export function SharedPublicProductCard<T extends CatalogCardItemLike = CatalogCardItemLike>({
  item,
  variant,
  formatPrice,
  onSelect,
  actionSlot,
  className,
  fallbackImageUrl,
  headingLevel = 'h3',
  dataNav = false,
  imagePriority = 'lazy',
}: SharedPublicProductCardProps<T>) {
  const originalSrc = (item.image_url || '').trim();
  const preferredSrc = toProductCardThumbnailUrl(originalSrc);
  const hasDistinctThumb = Boolean(preferredSrc && originalSrc && preferredSrc !== originalSrc);
  const [imgSrc, setImgSrc] = useState<string>(preferredSrc);
  const [fallbackStage, setFallbackStage] = useState<'thumb' | 'original' | 'fallback'>(
    hasDistinctThumb ? 'thumb' : 'original',
  );
  const [imgHidden, setImgHidden] = useState<boolean>(!preferredSrc);
  const [imgLoaded, setImgLoaded] = useState<boolean>(false);

  const [prevImgKey, setPrevImgKey] = useState({ preferredSrc, hasDistinctThumb });
  if (prevImgKey.preferredSrc !== preferredSrc || prevImgKey.hasDistinctThumb !== hasDistinctThumb) {
    setPrevImgKey({ preferredSrc, hasDistinctThumb });
    setImgSrc(preferredSrc);
    setFallbackStage(hasDistinctThumb ? 'thumb' : 'original');
    setImgHidden(!preferredSrc);
    setImgLoaded(false);
  }

  const statusTone = getCatalogStatusBadgeTone(item.conservation_status);
  const isArchived = item.is_active === false;
  const isFeatured = isProductFeatured(item);
  const imageFocus = resolvePrimaryImageFocus(item);
  const promo = resolveProductPromoDisplay(item.price, item.compare_at_price);
  const hasAction = variant === 'catalog' && Boolean(actionSlot);
  const specLine = variant === 'catalog' ? formatCatalogCardSpecLine(item) : '';
  const HeadingTag = headingLevel;

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(item);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      data-nav={dataNav ? 'true' : undefined}
      data-card-variant={variant}
      onClick={() => onSelect(item)}
      onKeyDown={handleCardKeyDown}
      className={['catavor-product-card', className].filter(Boolean).join(' ')}
    >
      {/* Media Region: Strict 1:1 Aspect Ratio Across All Form-Factors */}
      <div className="catavor-product-card__media">
        {(imgHidden || !imgSrc) ? (
          <div className="catavor-product-card__fallback" aria-hidden="true">
            <Compass size={24} />
            <span>Tanpa Foto</span>
          </div>
        ) : (
          !imgLoaded && <div className="catavor-product-card__skeleton" aria-hidden="true" />
        )}

        {!imgHidden && imgSrc && (
          <img
            src={imgSrc}
            alt={item.name || 'Item Katalog'}
            width={480}
            height={480}
            loading={imagePriority === 'lazy' ? 'lazy' : 'eager'}
            decoding="async"
            fetchPriority={imagePriority === 'high' ? 'high' : undefined}
            className="catavor-product-card__img"
            style={{ objectPosition: imageFocus }}
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              if (fallbackStage === 'thumb' && originalSrc && imgSrc !== originalSrc) {
                setFallbackStage('original');
                setImgLoaded(false);
                setImgSrc(originalSrc);
              } else if (fallbackImageUrl && fallbackStage !== 'fallback' && imgSrc !== fallbackImageUrl) {
                setFallbackStage('fallback');
                setImgLoaded(false);
                setImgSrc(fallbackImageUrl);
              } else {
                setImgHidden(true);
              }
            }}
          />
        )}

        {(statusTone || isArchived || isFeatured) && (
          <div
            className={
              hasAction
                ? 'catavor-product-card__badges catavor-product-card__badges--with-action'
                : 'catavor-product-card__badges'
            }
          >
            {isFeatured && (
              <div className="catavor-product-card__featured-pill" title="Item Unggulan">
                <Star size={10} fill="currentColor" strokeWidth={2.2} style={{ flexShrink: 0 }} />
                <span>UNGGULAN</span>
              </div>
            )}

            {statusTone && item.conservation_status && (
              <div
                title={item.conservation_status}
                className="catavor-product-card__status-pill"
                data-status-tone={statusTone}
              >
                <span className="catavor-product-card__status-dot" />
                <span className="catavor-product-card__status-text">
                  {item.conservation_status}
                </span>
              </div>
            )}

            {isArchived && (
              <div className="catavor-product-card__archive-pill">
                <Archive size={10} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                <span>ARSIP</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Independent Action Controls (Catalog Variant Only) */}
      {hasAction && (
        <div
          className="catavor-product-card__actions"
          onClick={(e) => e.stopPropagation()}
        >
          {actionSlot}
        </div>
      )}

      {/* Body & Equal-Height Footer */}
      <div className="catavor-product-card__body">
        <div className="catavor-product-card__cat-row">
          <span title={item.class || 'Umum'} className="catavor-product-card__category">
            <Tag size={10} strokeWidth={2.4} style={{ flexShrink: 0, opacity: 0.85 }} />
            <span className="catavor-product-card__category-text">
              {item.class || 'Umum'}
            </span>
          </span>
        </div>

        <HeadingTag className="catavor-product-card__title">
          {item.name}
        </HeadingTag>

        {specLine && (
          <div className="catavor-product-card__spec" title={specLine}>
            {specLine}
          </div>
        )}

        <footer className="catavor-product-card__footer">
          <div className="catavor-product-card__price-wrap">
            {promo.hasDiscount && promo.compareAtPrice ? (
              <div className="catavor-product-card__promo-row">
                <del className="catavor-product-card__compare-price">
                  {formatPrice(promo.compareAtPrice)}
                </del>
                <span className="catavor-product-card__discount-pill">
                  -{promo.discountPercent}%
                </span>
              </div>
            ) : (
              <span className="catavor-product-card__price-label">Harga</span>
            )}
            <span className="catavor-product-card__price">
              {formatPriceWithUnit(Number(item.price || 0), item.attributes?.price_unit, formatPrice)}
            </span>
          </div>

          <span className="catavor-product-card__cta" aria-hidden="true">
            <span className="catavor-product-card__cta-text">Detail</span>
            <ArrowRight size={13} />
          </span>
        </footer>
      </div>
    </article>
  );
}
